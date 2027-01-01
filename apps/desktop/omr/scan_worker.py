from __future__ import annotations

import argparse
import base64
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from omrkit import OMRScanner, Template


ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_IMAGE_BYTES = 25 * 1024 * 1024


class ScanError(Exception):
    pass


def read_status(status: str, value: str) -> str:
    if status == "multi_marked":
        return "multiple"
    if status in {"low_confidence", "invalid_checksum"}:
        return "unclear"
    if status == "blank" or not value:
        return "blank"
    return "clear"


def classify_roll_number(
    value: str,
    field_statuses: list[str],
) -> tuple[str, str | None]:
    if "unclear" in field_statuses:
        return "unclear", None
    if "multiple" in field_statuses:
        return "multiple", None
    if "blank" in field_statuses:
        return "blank", None
    if (
        len(value) != 6
        or any(character < "0" or character > "9" for character in value)
    ):
        return "unclear", None
    return "clear", value


def _decode_image(image_bytes: bytes, filename: str) -> np.ndarray:
    if Path(filename).suffix.lower() not in ALLOWED_EXTENSIONS:
        raise ScanError("Select a PNG, JPEG, or WebP image; PDF is not scan input.")
    if not image_bytes or len(image_bytes) > MAX_IMAGE_BYTES:
        raise ScanError("Scan image is empty or exceeds the 25 MB limit.")
    image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise ScanError("The selected file is not a readable image.")
    return image


def _verify_qr(
    token: str,
    public_key_pem: str,
    expected: dict[str, str],
    trusted_key_id: str,
) -> dict[str, str]:
    parts = token.split(".")
    if len(parts) != 3 or not all(parts):
        raise ScanError("The sheet QR token has an invalid format.")
    key_id, encoded_payload, encoded_signature = parts
    if key_id != trusted_key_id:
        raise ScanError("The sheet QR uses an untrusted signing key.")
    try:
        payload_bytes = base64.urlsafe_b64decode(
            encoded_payload + "=" * (-len(encoded_payload) % 4)
        )
        payload = json.loads(payload_bytes)
        signature = base64.urlsafe_b64decode(
            encoded_signature + "=" * (-len(encoded_signature) % 4)
        )
        key = serialization.load_pem_public_key(public_key_pem.encode("utf-8"))
    except (ValueError, TypeError, json.JSONDecodeError) as error:
        raise ScanError("The QR payload or trusted public key is invalid.") from error
    if not isinstance(key, rsa.RSAPublicKey):
        raise ScanError("The trusted QR key must be an RSA public key.")
    try:
        key.verify(
            signature,
            encoded_payload.encode("ascii"),
            padding.PKCS1v15(),
            hashes.SHA256(),
        )
    except InvalidSignature as error:
        raise ScanError("The sheet QR signature is invalid.") from error
    if not isinstance(payload, dict) or payload.get("keyId") != key_id:
        raise ScanError("The sheet QR key identifier does not match its payload.")
    for name, value in expected.items():
        if payload.get(name) != value:
            raise ScanError(f"The sheet QR {name} does not match the expected scan.")
    return payload


def _extract_qr(image: np.ndarray) -> str:
    detector = cv2.QRCodeDetector()
    token, _, _ = detector.detectAndDecode(image)
    if token:
        return token

    orientations = [
        image,
        cv2.rotate(image, cv2.ROTATE_90_CLOCKWISE),
        cv2.rotate(image, cv2.ROTATE_180),
        cv2.rotate(image, cv2.ROTATE_90_COUNTERCLOCKWISE),
    ]
    for oriented in orientations:
        height, width = oriented.shape[:2]
        left = round(width * 151.1 / 210)
        top = round(height * 12.1 / 297)
        side = round(width * 49.5 / 210)
        qr_region = oriented[top:top + side, left:left + side]
        if qr_region.size == 0:
            continue
        grayscale = cv2.cvtColor(qr_region, cv2.COLOR_BGR2GRAY)
        for scale in (2, 3):
            enlarged = cv2.resize(
                grayscale,
                None,
                fx=scale,
                fy=scale,
                interpolation=cv2.INTER_NEAREST,
            )
            binary = cv2.threshold(
                enlarged,
                0,
                255,
                cv2.THRESH_BINARY + cv2.THRESH_OTSU,
            )[1]
            bordered = cv2.copyMakeBorder(
                binary,
                40,
                40,
                40,
                40,
                cv2.BORDER_CONSTANT,
                value=255,
            )
            token, _, _ = cv2.QRCodeDetector().detectAndDecode(bordered)
            if token:
                return token
    raise ScanError("No readable QR code was found on the scanned sheet.")


def _field_result(field: Any) -> dict[str, Any]:
    return {
        "markedLabels": list(field.selected_options),
        "readStatus": read_status(field.status, field.value),
        "confidence": float(field.confidence),
    }


def read_bubbles(
    image: np.ndarray,
    filename: str,
    template: Template,
    grayscale_webp_path: Path | None = None,
) -> dict[str, Any]:
    result, aligned = OMRScanner(template=template, dpi=200).scan_image(
        image,
        source_name=filename,
    )
    if result.error or aligned is None:
        raise ScanError(result.error or "OMRKit could not align the scanned sheet.")

    roll_fields = [
        field for field_id, field in result.fields.items()
        if field_id.startswith("student_id_")
    ]
    detected_roll = result.grouped_values.get("STUDENT_ID", "")
    roll_status, detected_roll = classify_roll_number(
        detected_roll,
        [read_status(field.status, field.value) for field in roll_fields],
    )

    responses = {
        field_id: _field_result(field)
        for field_id, field in result.fields.items()
        if field_id.startswith("q")
    }
    if grayscale_webp_path is not None:
        grayscale = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
        encoded_ok, webp = cv2.imencode(
            ".webp",
            grayscale,
            [cv2.IMWRITE_WEBP_QUALITY, 85],
        )
        if not encoded_ok:
            raise ScanError("Could not encode the archived grayscale WebP.")
        grayscale_webp_path.write_bytes(webp.tobytes())

    return {
        "sourceFilename": filename,
        "detectedRollNo": detected_roll,
        "rollNumberStatus": roll_status,
        "responses": responses,
        "registrationMethod": result.registration_method,
        "registrationConfidence": float(result.registration_score),
        "overallConfidence": float(result.overall_confidence),
        "reviewItems": [
            {
                "fieldId": item.field_id,
                "reason": read_status(item.reason, item.suggested_value),
                "suggestedValue": item.suggested_value,
                "confidence": float(item.confidence),
            }
            for item in result.review_items
        ],
    }


def scan_image(
    image_bytes: bytes,
    filename: str,
    template: Template,
    public_key_pem: str,
    trusted_key_id: str,
    expected: dict[str, str],
    grayscale_webp_path: Path,
) -> dict[str, Any]:
    image = _decode_image(image_bytes, filename)
    token = _extract_qr(image)
    payload = _verify_qr(token, public_key_pem, expected, trusted_key_id)
    reading = read_bubbles(image, filename, template, grayscale_webp_path)
    return {
        "examId": payload["examId"],
        "examSetId": payload["examSetId"],
        "batchId": payload["batchId"],
        "printedPaperId": payload["printedPaperId"],
        "scannedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        **reading,
        "qrToken": token,
        "identity": {
            "examId": payload["examId"],
            "examSetId": payload["examSetId"],
            "batchId": payload["batchId"],
            "printedPaperId": payload["printedPaperId"],
            "serialNo": payload["serialNo"],
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--template", required=True, type=Path)
    parser.add_argument("--webp-output", required=True, type=Path)
    parser.add_argument("--public-key", required=True, type=Path)
    parser.add_argument("--key-id", required=True)
    parser.add_argument("--expected", required=True)
    args = parser.parse_args()

    try:
        template = Template.from_file(args.template)
        result = scan_image(
            args.input.read_bytes(),
            args.input.name,
            template,
            args.public_key.read_text(encoding="utf-8"),
            args.key_id,
            json.loads(args.expected),
            args.webp_output,
        )
    except (OSError, ValueError, ScanError) as error:
        print(str(error), file=sys.stderr)
        return 2
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

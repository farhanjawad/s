from __future__ import annotations

import argparse
import json
import subprocess
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

import cv2
import pypdfium2 as pdfium
from omrkit import SheetGenerator, SheetSpec
from omrkit.generator.presets import IdGridSpec


@dataclass(frozen=True)
class GeneratedPrintPapers:
    question_pdf: bytes
    omr_pdf: bytes
    omr_template: str


def _validate_identity(serial_no: str, qr_token: str) -> None:
    if not serial_no.strip():
        raise ValueError("Reserved paper serial number is required.")
    parts = qr_token.split(".")
    if len(parts) != 3 or not all(parts):
        raise ValueError("Reserved QR token has an invalid format.")


def _qr_png(qr_token: str) -> bytes:
    params = cv2.QRCodeEncoder_Params()
    params.correction_level = cv2.QRCodeEncoder_CORRECT_LEVEL_Q
    image = cv2.QRCodeEncoder_create(params).encode(qr_token)
    if image is None or image.size == 0:
        raise ValueError("Could not encode the reserved QR token.")
    image = cv2.copyMakeBorder(
        image,
        4,
        4,
        4,
        4,
        cv2.BORDER_CONSTANT,
        value=255,
    )
    image = cv2.resize(image, (1200, 1200), interpolation=cv2.INTER_NEAREST)
    encoded, buffer = cv2.imencode(".png", image)
    if not encoded:
        raise ValueError("Could not encode the reserved QR image.")
    return buffer.tobytes()


def _build_omr_background(serial_no: str) -> tuple[bytes, str]:
    spec = SheetSpec(
        preset_id="scientica_phase3",
        title="Scientica OMR Answer Sheet",
        subtitle=f"Serial: {serial_no}",
        dpi=200,
        num_questions=20,
        options=["A", "B", "C", "D"],
        questions_per_column=10,
        include_booklet=False,
        id_grids=[
            IdGridSpec(
                name="REGISTRATION_NO",
                title="Registration Number",
                digits=10,
                validator="digits",
            ),
            IdGridSpec(
                name="STUDENT_ID",
                title="Roll Number",
                digits=6,
                validator="digits",
            ),
        ],
    )
    generated = SheetGenerator().generate(spec)
    page = pdfium.PdfDocument(generated.pdf_bytes)[0]
    image = page.render(scale=200 / 72).to_numpy()
    qr_left = round(153 * 200 / 25.4)
    qr_top = round(13 * 200 / 25.4)
    qr_side = round(44 * 200 / 25.4)
    cv2.rectangle(
        image,
        (qr_left, qr_top),
        (qr_left + qr_side, qr_top + qr_side),
        (255, 255, 255, 255) if image.shape[2] == 4 else (255, 255, 255),
        thickness=-1,
    )
    encoded, buffer = cv2.imencode(".png", image)
    if not encoded:
        raise ValueError("Could not encode the OMR template background.")
    return buffer.tobytes(), generated.template.model_dump_json(indent=2)


def _render_question_pdf(
    serial_no: str,
    question_body: str,
    qr_path: Path,
    background_path: Path,
    template_path: Path,
    output_path: Path,
    typst_binary: Path,
    font_dir: Path,
) -> None:
    source = template_path.read_text(encoding="utf-8")
    replacements = {
        "{{SERIAL_JSON}}": json.dumps(serial_no, ensure_ascii=False),
        "{{QUESTION_BODY_JSON}}": json.dumps(question_body, ensure_ascii=False),
        "{{QR_IMAGE_PATH_JSON}}": json.dumps(qr_path.name, ensure_ascii=False),
        "{{BACKGROUND_IMAGE_PATH_JSON}}": json.dumps(background_path.name, ensure_ascii=False),
    }
    for placeholder in (
        "{{QR_IMAGE_PATH_JSON}}",
        "{{BACKGROUND_IMAGE_PATH_JSON}}",
        "{{SERIAL_JSON}}",
        "{{QUESTION_BODY_JSON}}",
    ):
        value = replacements[placeholder]
        source = source.replace(placeholder, value)
    if any(placeholder in source for placeholder in replacements):
        raise ValueError("Question-paper template has unresolved placeholders.")

    typst_source = output_path.with_suffix(".typ")
    typst_source.write_text(source, encoding="utf-8")
    completed = subprocess.run(
        [
            str(typst_binary),
            "compile",
            "--font-path",
            str(font_dir),
            str(typst_source),
            str(output_path),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    if completed.returncode != 0:
        raise RuntimeError(
            f"Typst rendering failed for {template_path.name}: "
            + (completed.stderr.strip() or f"exit status {completed.returncode}")
        )


def generate_print_papers(
    serial_no: str,
    qr_token: str,
    question_body: str,
    output_dir: Path,
    template_path: Path,
    omr_template_path: Path,
    typst_binary: Path,
    font_dir: Path,
) -> GeneratedPrintPapers:
    _validate_identity(serial_no, qr_token)
    if not question_body.strip():
        raise ValueError("Question-paper content is required.")
    output_dir.mkdir(parents=True, exist_ok=True)

    qr_path = output_dir / "reserved-qr.png"
    encoded = _qr_png(qr_token)
    qr_path.write_bytes(encoded)

    background, template_json = _build_omr_background(serial_no)
    background_path = output_dir / "omr-background.png"
    background_path.write_bytes(background)
    (output_dir / "omr-template.json").write_text(template_json, encoding="utf-8")

    question_pdf_path = output_dir / "question-paper.pdf"
    _render_question_pdf(
        serial_no,
        question_body,
        qr_path,
        background_path,
        template_path,
        question_pdf_path,
        typst_binary,
        font_dir,
    )
    omr_pdf_path = output_dir / "omr-sheet.pdf"
    _render_question_pdf(
        serial_no,
        "",
        qr_path,
        background_path,
        omr_template_path,
        omr_pdf_path,
        typst_binary,
        font_dir,
    )
    return GeneratedPrintPapers(
        question_pdf=question_pdf_path.read_bytes(),
        omr_pdf=omr_pdf_path.read_bytes(),
        omr_template=template_json,
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--serial-no", required=True)
    parser.add_argument("--qr-token", required=True)
    parser.add_argument("--question-body", required=True)
    parser.add_argument("--output-dir", required=True, type=Path)
    parser.add_argument("--question-template", required=True, type=Path)
    parser.add_argument("--omr-template", required=True, type=Path)
    parser.add_argument("--typst-binary", required=True, type=Path)
    parser.add_argument("--font-dir", required=True, type=Path)
    args = parser.parse_args()

    try:
        generated = generate_print_papers(
            args.serial_no,
            args.qr_token,
            args.question_body,
            args.output_dir,
            args.question_template,
            args.omr_template,
            args.typst_binary,
            args.font_dir,
        )
    except (OSError, ValueError, RuntimeError) as error:
        parser.exit(2, f"{error}\n")

    print(json.dumps({
        "questionPdf": str(args.output_dir / "question-paper.pdf"),
        "omrPdf": str(args.output_dir / "omr-sheet.pdf"),
        "omrTemplate": str(args.output_dir / "omr-template.json"),
    }))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

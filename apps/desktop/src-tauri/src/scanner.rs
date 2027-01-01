use serde::Deserialize;
use serde_json::{json, Value};
use std::ffi::OsString;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

use crate::outbox::{archive_scan_at, validate_scan_id};

const SCAN_WORKER: &str = include_str!("../../omr/scan_worker.py");
const OMR_TEMPLATE: &str = include_str!("../../omr/fixtures/phase3_print_omr/template.json");
const MAX_IMAGE_BYTES: usize = 25 * 1024 * 1024;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExpectedIdentity {
    exam_id: String,
    exam_set_id: String,
    batch_id: String,
    printed_paper_id: String,
}

struct WorkDirectory(PathBuf);

impl Drop for WorkDirectory {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn validate_image(filename: &str, bytes: &[u8]) -> Result<&'static str, String> {
    if bytes.is_empty() || bytes.len() > MAX_IMAGE_BYTES {
        return Err("Scan image is empty or exceeds the 25 MB limit".to_string());
    }
    let extension = Path::new(filename)
        .extension()
        .and_then(|extension| extension.to_str())
        .map(str::to_ascii_lowercase);
    match extension.as_deref() {
        Some("png") if bytes.starts_with(b"\x89PNG\r\n\x1a\n") => Ok("png"),
        Some("jpg" | "jpeg") if bytes.starts_with(&[0xff, 0xd8, 0xff]) => Ok("jpg"),
        Some("webp") if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" => {
            Ok("webp")
        }
        Some("pdf") => Err("PDF is not scan input; select a PNG, JPEG, or WebP image".to_string()),
        _ => Err("Select a valid PNG, JPEG, or WebP scan image".to_string()),
    }
}

pub(crate) fn python_executable() -> OsString {
    if let Some(configured) = std::env::var_os("OMR_PYTHON") {
        return configured;
    }
    let manifest = Path::new(env!("CARGO_MANIFEST_DIR")).join("../omr/.venv");
    let local_python = if cfg!(windows) {
        manifest.join("Scripts/python.exe")
    } else {
        manifest.join("bin/python")
    };
    if local_python.exists() {
        return local_python.into_os_string();
    }
    if cfg!(windows) {
        OsString::from("python")
    } else {
        OsString::from("python3")
    }
}

fn run_scan_worker(
    work_dir: &Path,
    image_path: &Path,
    webp_path: &Path,
    public_key_pem: &str,
    trusted_key_id: &str,
    expected: &ExpectedIdentity,
) -> Result<Value, String> {
    let worker_path = work_dir.join("scan_worker.py");
    let template_path = work_dir.join("template.json");
    let public_key_path = work_dir.join("trusted-qr-public-key.pem");
    fs::write(&worker_path, SCAN_WORKER).map_err(|error| error.to_string())?;
    fs::write(&template_path, OMR_TEMPLATE).map_err(|error| error.to_string())?;
    fs::write(&public_key_path, public_key_pem).map_err(|error| error.to_string())?;

    let expected_json = serde_json::to_string(&json!({
        "examId": expected.exam_id,
        "examSetId": expected.exam_set_id,
        "batchId": expected.batch_id,
        "printedPaperId": expected.printed_paper_id,
    }))
    .map_err(|error| error.to_string())?;
    let output = Command::new(python_executable())
        .arg(&worker_path)
        .arg("--input")
        .arg(image_path)
        .arg("--template")
        .arg(&template_path)
        .arg("--webp-output")
        .arg(webp_path)
        .arg("--public-key")
        .arg(&public_key_path)
        .arg("--key-id")
        .arg(trusted_key_id)
        .arg("--expected")
        .arg(expected_json)
        .output()
        .map_err(|error| format!("Could not start the OMRKit Python engine; run `npm run omr:setup`: {error}"))?;

    if !output.status.success() {
        let message = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if message.is_empty() {
            format!("OMR scan failed with status {}", output.status)
        } else {
            format!("OMR scan failed: {message}")
        });
    }
    serde_json::from_slice(&output.stdout)
        .map_err(|error| format!("OMR engine returned invalid JSON: {error}"))
}

fn map_question_responses(
    result: &mut Value,
    ordered_question_ids: &[String],
) -> Result<(), String> {
    let raw_responses = result
        .get("responses")
        .and_then(Value::as_object)
        .ok_or_else(|| "OMR engine omitted its response fields".to_string())?
        .clone();
    if ordered_question_ids.is_empty() || raw_responses.len() != ordered_question_ids.len() {
        return Err("Reserved question order does not match the OMR answer fields".to_string());
    }

    let mut mapped_responses = Vec::with_capacity(ordered_question_ids.len());
    let mut seen_ids = Vec::with_capacity(ordered_question_ids.len());
    for (index, question_id) in ordered_question_ids.iter().enumerate() {
        if question_id.is_empty()
            || !question_id.bytes().all(|byte| byte.is_ascii_digit())
            || question_id.starts_with('0')
            || seen_ids.contains(question_id)
        {
            return Err("Reserved question order contains an invalid question ID".to_string());
        }
        seen_ids.push(question_id.clone());
        let field_id = format!("q{}", index + 1);
        let field = raw_responses
            .get(&field_id)
            .ok_or_else(|| format!("OMR engine omitted answer field {field_id}"))?;
        let marked_labels = field
            .get("markedLabels")
            .and_then(Value::as_array)
            .ok_or_else(|| format!("OMR answer field {field_id} has invalid marked labels"))?;
        let read_status = field
            .get("readStatus")
            .and_then(Value::as_str)
            .ok_or_else(|| format!("OMR answer field {field_id} has invalid read status"))?;
        if !matches!(read_status, "clear" | "blank" | "multiple" | "unclear") {
            return Err(format!("OMR answer field {field_id} has unsupported read status"));
        }
        mapped_responses.push(json!({
            "examSetQuestionId": question_id,
            "markedLabels": marked_labels,
            "readStatus": read_status,
        }));
    }

    let object = result
        .as_object_mut()
        .ok_or_else(|| "OMR engine result must be a JSON object".to_string())?;
    object.insert("detectedResponses".to_string(), Value::Object(raw_responses));
    object.insert("responses".to_string(), Value::Array(mapped_responses));
    object.insert(
        "orderedExamSetQuestionIds".to_string(),
        json!(ordered_question_ids),
    );
    Ok(())
}

#[tauri::command(rename_all = "camelCase")]
pub fn scan_omr_image(
    app: AppHandle,
    scan_id: String,
    file_name: String,
    image_bytes: Vec<u8>,
    public_key_pem: String,
    trusted_key_id: String,
    expected: ExpectedIdentity,
    ordered_exam_set_question_ids: Vec<String>,
) -> Result<Value, String> {
    validate_scan_id(&scan_id)?;
    let extension = validate_image(&file_name, &image_bytes)?;
    let data_dir = app
        .path()
        .app_local_data_dir()
        .map_err(|error| error.to_string())?;
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_nanos();
    let work_dir = data_dir
        .join("omr-processing")
        .join(format!("{scan_id}-{}-{nonce}", std::process::id()));
    fs::create_dir_all(&work_dir).map_err(|error| error.to_string())?;
    let _cleanup = WorkDirectory(work_dir.clone());
    let image_path = work_dir.join(format!("input.{extension}"));
    let webp_path = work_dir.join("grayscale.webp");
    fs::write(&image_path, image_bytes).map_err(|error| error.to_string())?;

    let mut result = run_scan_worker(
        &work_dir,
        &image_path,
        &webp_path,
        &public_key_pem,
        &trusted_key_id,
        &expected,
    )?;
    map_question_responses(&mut result, &ordered_exam_set_question_ids)?;
    let webp = fs::read(&webp_path)
        .map_err(|error| format!("OMR engine did not create archived WebP evidence: {error}"))?;
    if let Some(object) = result.as_object_mut() {
        object.insert("scanId".to_string(), Value::String(scan_id.clone()));
    } else {
        return Err("OMR engine result must be a JSON object".to_string());
    }
    let record = archive_scan_at(&data_dir, &scan_id, &webp, result.clone())?;
    Ok(json!({ "scanResult": result, "outbox": record }))
}

#[cfg(test)]
mod tests {
    use super::{map_question_responses, validate_image};
    use serde_json::json;

    #[test]
    fn scanner_accepts_only_matching_supported_image_headers() {
        assert_eq!(validate_image("sheet.png", b"\x89PNG\r\n\x1a\n"), Ok("png"));
        assert_eq!(validate_image("sheet.jpg", b"\xff\xd8\xff\xdb"), Ok("jpg"));
        assert_eq!(validate_image("sheet.webp", b"RIFF\0\0\0\0WEBP"), Ok("webp"));
        assert!(validate_image("sheet.pdf", b"%PDF-1.7").is_err());
        assert!(validate_image("sheet.jpg", b"%PDF-1.7").is_err());
    }

    #[test]
    fn scanner_maps_bubble_fields_to_reserved_question_ids() {
        let mut result = json!({
            "responses": {
                "q1": { "markedLabels": ["A"], "readStatus": "clear" },
                "q2": { "markedLabels": [], "readStatus": "blank" }
            }
        });
        map_question_responses(&mut result, &["202".to_string(), "101".to_string()])
            .expect("map question IDs");
        assert_eq!(result["responses"][0]["examSetQuestionId"], "202");
        assert_eq!(result["responses"][1]["examSetQuestionId"], "101");
        assert!(result["detectedResponses"]["q1"].is_object());
    }

    #[test]
    fn scanner_rejects_question_order_mismatches_before_archiving() {
        let mut result = json!({
            "responses": {
                "q1": { "markedLabels": ["A"], "readStatus": "clear" }
            }
        });
        assert!(map_question_responses(&mut result, &[]).is_err());
        assert!(result.get("orderedExamSetQuestionIds").is_none());
    }
}

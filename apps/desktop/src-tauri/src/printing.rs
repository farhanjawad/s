use serde::Serialize;
use serde_json::Value;
use std::ffi::OsString;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

const PRINT_WORKER: &str = include_str!("../../omr/generate_print_papers.py");

struct WorkDirectory(PathBuf);

impl Drop for WorkDirectory {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GeneratedPaperPdfs {
    pub serial_no: String,
    pub qr_token: String,
    pub question_pdf: Vec<u8>,
    pub omr_pdf: Vec<u8>,
}

fn resource_or_source(
    app: &AppHandle,
    resource_path: &str,
    source_path: PathBuf,
) -> Result<PathBuf, String> {
    let resource = app
        .path()
        .resolve(resource_path, tauri::path::BaseDirectory::Resource)
        .map_err(|error| error.to_string())?;
    if resource.exists() {
        return Ok(resource);
    }
    if source_path.exists() {
        return Ok(source_path);
    }
    Err(format!(
        "Required print resource is missing: {resource_path}"
    ))
}

fn typst_binary(app: &AppHandle) -> Result<PathBuf, String> {
    if let Some(configured) = std::env::var_os("TYPST_BINARY") {
        let path = PathBuf::from(configured);
        if path.is_file() {
            return Ok(path);
        }
        return Err("TYPST_BINARY does not point to a file.".to_string());
    }

    let source_binary = if cfg!(windows) {
        Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../../packages/pdf/assets/typst-win/typst-x86_64-pc-windows-msvc/typst.exe")
    } else {
        Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../../packages/pdf/assets/typst-linux/typst-x86_64-unknown-linux-musl/typst")
    };
    resource_or_source(
        app,
        if cfg!(windows) {
            "typst/typst.exe"
        } else {
            "typst/typst"
        },
        source_binary,
    )
}

fn python_executable() -> OsString {
    crate::scanner::python_executable()
}

#[tauri::command(rename_all = "camelCase")]
pub fn generate_reserved_paper(
    app: AppHandle,
    serial_no: String,
    qr_token: String,
    question_body: String,
) -> Result<GeneratedPaperPdfs, String> {
    if serial_no.trim().is_empty() {
        return Err("Reserved paper serial number is required.".to_string());
    }
    let token_parts = qr_token.split('.').collect::<Vec<_>>();
    if token_parts.len() != 3 || token_parts.iter().any(|part| part.is_empty()) {
        return Err("Reserved QR token has an invalid format.".to_string());
    }
    if question_body.trim().is_empty() {
        return Err("Question-paper content is required.".to_string());
    }

    let data_dir = app
        .path()
        .app_local_data_dir()
        .map_err(|error| error.to_string())?;
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_nanos();
    let work_dir = data_dir
        .join("print-processing")
        .join(format!("{}-{nonce}", std::process::id()));
    fs::create_dir_all(&work_dir).map_err(|error| error.to_string())?;
    let _cleanup = WorkDirectory(work_dir.clone());

    let worker_path = work_dir.join("generate_print_papers.py");
    fs::write(&worker_path, PRINT_WORKER).map_err(|error| error.to_string())?;
    let manifest = Path::new(env!("CARGO_MANIFEST_DIR"));
    let question_template = resource_or_source(
        &app,
        "templates/question-paper.typ",
        manifest.join("../assets/templates/question-paper.typ"),
    )?;
    let omr_template = resource_or_source(
        &app,
        "templates/omr-sheet.typ",
        manifest.join("../assets/templates/omr-sheet.typ"),
    )?;
    let font_dir = resource_or_source(&app, "fonts", manifest.join("../assets/fonts"))?;
    let typst = typst_binary(&app)?;
    let output = Command::new(python_executable())
        .arg(&worker_path)
        .arg("--serial-no")
        .arg(&serial_no)
        .arg("--qr-token")
        .arg(&qr_token)
        .arg("--question-body")
        .arg(&question_body)
        .arg("--output-dir")
        .arg(&work_dir)
        .arg("--question-template")
        .arg(question_template)
        .arg("--omr-template")
        .arg(omr_template)
        .arg("--typst-binary")
        .arg(typst)
        .arg("--font-dir")
        .arg(font_dir)
        .output()
        .map_err(|error| format!("Could not start the print engine: {error}"))?;
    if !output.status.success() {
        let message = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if message.is_empty() {
            format!("Print generation failed with status {}", output.status)
        } else {
            format!("Print generation failed: {message}")
        });
    }

    let generated: Value = serde_json::from_slice(&output.stdout)
        .map_err(|error| format!("Print engine returned invalid JSON: {error}"))?;
    let question_path = generated
        .get("questionPdf")
        .and_then(Value::as_str)
        .ok_or_else(|| "Print engine omitted the question PDF path.".to_string())?;
    let omr_path = generated
        .get("omrPdf")
        .and_then(Value::as_str)
        .ok_or_else(|| "Print engine omitted the OMR PDF path.".to_string())?;
    let question_pdf = fs::read(question_path)
        .map_err(|error| format!("Could not read the generated question PDF: {error}"))?;
    let omr_pdf = fs::read(omr_path)
        .map_err(|error| format!("Could not read the generated OMR PDF: {error}"))?;

    Ok(GeneratedPaperPdfs {
        serial_no,
        qr_token,
        question_pdf,
        omr_pdf,
    })
}

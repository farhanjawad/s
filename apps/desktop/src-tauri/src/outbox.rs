use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::Serialize;
use serde_json::Value;
#[cfg(unix)]
use std::fs::File;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct OutboxRecord {
    scan_id: String,
    payload: Value,
    archive_ref: String,
    status: String,
}

pub(crate) fn validate_scan_id(scan_id: &str) -> Result<(), String> {
    let valid = scan_id.len() == 36
        && scan_id
            .bytes()
            .enumerate()
            .all(|(index, byte)| match index {
                8 | 13 | 18 | 23 => byte == b'-',
                _ => byte.is_ascii_hexdigit(),
            });
    if !valid {
        return Err("Scan identity must be a UUID".to_string());
    }
    Ok(())
}

fn open_connection(data_dir: &Path) -> Result<Connection, String> {
    fs::create_dir_all(data_dir).map_err(|error| error.to_string())?;
    let connection =
        Connection::open(data_dir.join("omr-outbox.sqlite3")).map_err(|error| error.to_string())?;
    connection
        .busy_timeout(Duration::from_secs(5))
        .map_err(|error| error.to_string())?;
    connection
        .execute_batch(
            "CREATE TABLE IF NOT EXISTS omr_outbox (
                scan_id TEXT PRIMARY KEY,
                payload_json TEXT NOT NULL,
                archive_ref TEXT NOT NULL,
                status TEXT NOT NULL CHECK (status IN ('pending', 'uploading', 'ingesting', 'synced'))
            );",
        )
        .map_err(|error| error.to_string())?;
    Ok(connection)
}

fn write_archive(data_dir: &Path, scan_id: &str, webp: &[u8]) -> Result<PathBuf, String> {
    if webp.len() < 12 || &webp[0..4] != b"RIFF" || &webp[8..12] != b"WEBP" {
        return Err("Archived scan must be a WebP image".to_string());
    }
    let archive_dir = data_dir.join("omr-archive");
    fs::create_dir_all(&archive_dir).map_err(|error| error.to_string())?;
    let destination = archive_dir.join(format!("{scan_id}.webp"));
    if destination.exists() {
        let existing = fs::read(&destination).map_err(|error| error.to_string())?;
        if existing != webp {
            return Err("Scan identity already has different archived evidence".to_string());
        }
        return Ok(destination);
    }

    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_nanos();
    let temporary = archive_dir.join(format!(".{scan_id}-{}-{nonce}.tmp", std::process::id()));
    let write_result = (|| -> Result<(), String> {
        let mut file = OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&temporary)
            .map_err(|error| error.to_string())?;
        file.write_all(webp).map_err(|error| error.to_string())?;
        file.sync_all().map_err(|error| error.to_string())?;
        fs::rename(&temporary, &destination).map_err(|error| error.to_string())?;
        #[cfg(unix)]
        File::open(&archive_dir)
            .and_then(|directory| directory.sync_all())
            .map_err(|error| error.to_string())?;
        Ok(())
    })();
    if let Err(error) = write_result {
        if temporary.exists() {
            fs::remove_file(&temporary).map_err(|cleanup_error| cleanup_error.to_string())?;
        }
        if destination.exists()
            && fs::read(&destination).map_err(|read_error| read_error.to_string())? == webp
        {
            return Ok(destination);
        }
        return Err(error);
    }
    Ok(destination)
}

fn record_from_row(
    scan_id: String,
    payload_json: String,
    archive_ref: String,
    status: String,
) -> Result<OutboxRecord, String> {
    let payload = serde_json::from_str(&payload_json).map_err(|error| error.to_string())?;
    Ok(OutboxRecord {
        scan_id,
        payload,
        archive_ref,
        status,
    })
}

pub(crate) fn archive_scan_at(
    data_dir: &Path,
    scan_id: &str,
    webp: &[u8],
    mut payload: Value,
) -> Result<OutboxRecord, String> {
    validate_scan_id(scan_id)?;
    if payload.get("scanId").and_then(Value::as_str) != Some(scan_id) {
        return Err("Payload scan identity does not match the archive identity".to_string());
    }
    let archive_path = write_archive(data_dir, scan_id, webp)?;
    let archive_ref = archive_path.to_string_lossy().into_owned();
    let payload_object = payload
        .as_object_mut()
        .ok_or_else(|| "Scan payload must be a JSON object".to_string())?;
    payload_object.insert(
        "localArchiveRef".to_string(),
        Value::String(archive_ref.clone()),
    );
    let payload_json = serde_json::to_string(&payload).map_err(|error| error.to_string())?;

    let mut connection = open_connection(data_dir)?;
    let transaction = connection
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|error| error.to_string())?;
    let existing = transaction
        .query_row(
            "SELECT payload_json, archive_ref, status FROM omr_outbox WHERE scan_id = ?1",
            [scan_id],
            |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                ))
            },
        )
        .optional()
        .map_err(|error| error.to_string())?;
    if let Some((stored_payload, stored_archive_ref, status)) = existing {
        if stored_payload != payload_json || stored_archive_ref != archive_ref {
            return Err("Scan identity already has a different outbox payload".to_string());
        }
        transaction.commit().map_err(|error| error.to_string())?;
        return record_from_row(
            scan_id.to_string(),
            stored_payload,
            stored_archive_ref,
            status,
        );
    }

    transaction
        .execute(
            "INSERT INTO omr_outbox (scan_id, payload_json, archive_ref, status)
             VALUES (?1, ?2, ?3, 'pending')",
            params![scan_id, payload_json, archive_ref],
        )
        .map_err(|error| error.to_string())?;
    transaction.commit().map_err(|error| error.to_string())?;
    Ok(OutboxRecord {
        scan_id: scan_id.to_string(),
        payload,
        archive_ref,
        status: "pending".to_string(),
    })
}

fn get_record_at(data_dir: &Path, scan_id: &str) -> Result<Option<OutboxRecord>, String> {
    validate_scan_id(scan_id)?;
    let connection = open_connection(data_dir)?;
    let row = connection
        .query_row(
            "SELECT scan_id, payload_json, archive_ref, status
             FROM omr_outbox WHERE scan_id = ?1",
            [scan_id],
            |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, String>(3)?,
                ))
            },
        )
        .optional()
        .map_err(|error| error.to_string())?;
    row.map(|(id, payload, archive_ref, status)| record_from_row(id, payload, archive_ref, status))
        .transpose()
}

fn list_pending_at(data_dir: &Path) -> Result<Vec<OutboxRecord>, String> {
    let connection = open_connection(data_dir)?;
    let mut statement = connection
        .prepare(
            "SELECT scan_id, payload_json, archive_ref, status
             FROM omr_outbox WHERE status != 'synced' ORDER BY scan_id",
        )
        .map_err(|error| error.to_string())?;
    let rows = statement
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
            ))
        })
        .map_err(|error| error.to_string())?;
    rows.map(|row| {
        let (id, payload, archive_ref, status) = row.map_err(|error| error.to_string())?;
        record_from_row(id, payload, archive_ref, status)
    })
    .collect()
}

fn read_archive_at(data_dir: &Path, scan_id: &str) -> Result<Vec<u8>, String> {
    let record = get_record_at(data_dir, scan_id)?
        .ok_or_else(|| "Outbox record not found".to_string())?;
    let archive_path = data_dir
        .join("omr-archive")
        .join(format!("{scan_id}.webp"));
    if Path::new(&record.archive_ref) != archive_path {
        return Err("Outbox archive reference does not match the scan identity".to_string());
    }
    let webp = fs::read(archive_path).map_err(|error| error.to_string())?;
    if webp.len() < 12 || &webp[0..4] != b"RIFF" || &webp[8..12] != b"WEBP" {
        return Err("Archived scan is not a valid WebP image".to_string());
    }
    Ok(webp)
}

fn update_status_at(data_dir: &Path, scan_id: &str, status: &str) -> Result<OutboxRecord, String> {
    validate_scan_id(scan_id)?;
    if !matches!(status, "pending" | "uploading" | "ingesting" | "synced") {
        return Err("Invalid outbox status".to_string());
    }
    let connection = open_connection(data_dir)?;
    let updated = connection
        .execute(
            "UPDATE omr_outbox SET status = ?1 WHERE scan_id = ?2",
            params![status, scan_id],
        )
        .map_err(|error| error.to_string())?;
    if updated != 1 {
        return Err("Outbox record not found".to_string());
    }
    get_record_at(data_dir, scan_id)?.ok_or_else(|| "Outbox record not found".to_string())
}

fn app_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_local_data_dir()
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn archive_omr_scan(
    app: AppHandle,
    scan_id: String,
    grayscale_webp: Vec<u8>,
    payload_json: String,
) -> Result<OutboxRecord, String> {
    let payload = serde_json::from_str(&payload_json).map_err(|error| error.to_string())?;
    archive_scan_at(&app_data_dir(&app)?, &scan_id, &grayscale_webp, payload)
}

#[tauri::command]
pub fn get_omr_scan(app: AppHandle, scan_id: String) -> Result<Option<OutboxRecord>, String> {
    get_record_at(&app_data_dir(&app)?, &scan_id)
}

#[tauri::command]
pub fn list_pending_omr_scans(app: AppHandle) -> Result<Vec<OutboxRecord>, String> {
    list_pending_at(&app_data_dir(&app)?)
}

#[tauri::command]
pub fn read_omr_scan_archive(app: AppHandle, scan_id: String) -> Result<Vec<u8>, String> {
    read_archive_at(&app_data_dir(&app)?, &scan_id)
}

#[tauri::command]
pub fn update_omr_scan_status(
    app: AppHandle,
    scan_id: String,
    status: String,
) -> Result<OutboxRecord, String> {
    update_status_at(&app_data_dir(&app)?, &scan_id, &status)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_dir() -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system clock")
            .as_nanos();
        let path = std::env::temp_dir().join(format!("scientica-omr-outbox-{nonce}"));
        fs::create_dir_all(&path).expect("create test directory");
        path
    }

    fn test_webp() -> Vec<u8> {
        b"RIFF\0\0\0\0WEBP".to_vec()
    }

    fn payload(scan_id: &str) -> Value {
        serde_json::json!({ "scanId": scan_id, "examId": "10" })
    }

    #[test]
    fn archive_and_outbox_survive_database_reopen() {
        let data_dir = test_dir();
        let scan_id = "550e8400-e29b-41d4-a716-446655440000";
        let webp = test_webp();
        let archived =
            archive_scan_at(&data_dir, scan_id, &webp, payload(scan_id)).expect("archive scan");
        assert_eq!(archived.status, "pending");
        assert_eq!(fs::read(&archived.archive_ref).expect("read archive"), webp);
        assert_eq!(archived.payload["localArchiveRef"], archived.archive_ref);

        let reopened = get_record_at(&data_dir, scan_id)
            .expect("read durable record")
            .expect("record exists after reopen");
        assert_eq!(reopened, archived);
        assert_eq!(
            read_archive_at(&data_dir, scan_id).expect("read archived WebP"),
            webp,
        );
        assert_eq!(list_pending_at(&data_dir).expect("list pending").len(), 1);

        update_status_at(&data_dir, scan_id, "synced").expect("mark synced");
        assert!(list_pending_at(&data_dir).expect("list pending").is_empty());
        fs::remove_dir_all(data_dir).expect("remove test directory");
    }

    #[test]
    fn archive_failure_or_identity_conflict_never_creates_false_outbox_success() {
        let data_dir = test_dir();
        let scan_id = "550e8400-e29b-41d4-a716-446655440000";
        assert!(archive_scan_at(&data_dir, "../bad", &test_webp(), payload(scan_id)).is_err());
        assert!(archive_scan_at(&data_dir, scan_id, b"not-webp", payload(scan_id)).is_err());
        assert!(list_pending_at(&data_dir).expect("list pending").is_empty());

        archive_scan_at(&data_dir, scan_id, &test_webp(), payload(scan_id))
            .expect("initial archive");
        let mut conflicting = payload(scan_id);
        conflicting["examId"] = Value::String("11".to_string());
        assert!(archive_scan_at(&data_dir, scan_id, &test_webp(), conflicting).is_err());
        assert_eq!(list_pending_at(&data_dir).expect("list pending").len(), 1);
        fs::remove_dir_all(data_dir).expect("remove test directory");
    }

    #[test]
    fn sqlite_failure_returns_error_instead_of_a_successful_outbox_record() {
        let data_dir = test_dir();
        fs::create_dir(data_dir.join("omr-outbox.sqlite3")).expect("block sqlite file creation");
        let scan_id = "550e8400-e29b-41d4-a716-446655440000";
        assert!(archive_scan_at(&data_dir, scan_id, &test_webp(), payload(scan_id)).is_err());
        assert!(data_dir
            .join("omr-archive")
            .join(format!("{scan_id}.webp"))
            .exists());
        fs::remove_dir_all(data_dir).expect("remove test directory");
    }
}

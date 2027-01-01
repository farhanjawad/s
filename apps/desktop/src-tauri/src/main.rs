#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod outbox;
mod printing;
mod scanner;

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            outbox::archive_omr_scan,
            outbox::get_omr_scan,
            outbox::list_pending_omr_scans,
            outbox::read_omr_scan_archive,
            outbox::update_omr_scan_status,
            printing::generate_reserved_paper,
            scanner::scan_omr_image,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Scientica desktop application");
}

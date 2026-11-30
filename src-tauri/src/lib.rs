pub mod app;
mod google_auth;
pub mod logging;

pub use app::greet;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_persisted_scope::init())
        .plugin(tauri_plugin_oauth::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_deep_link::init())
        .setup(|app| {
            logging::init(app.handle());
            log::info!("app: setup complete");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app::greet,
            google_auth::google_status,
            google_auth::google_connect,
            google_auth::google_disconnect,
            google_auth::google_access_token,
            logging::log_message
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

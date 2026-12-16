pub mod app;
#[cfg(desktop)]
mod delta_update;
mod google_auth;
pub mod logging;

pub use app::greet;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_persisted_scope::init())
        .plugin(tauri_plugin_oauth::init())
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
            logging::log_message,
            logging::read_launch_log,
            #[cfg(desktop)]
            delta_update::update_check,
            #[cfg(desktop)]
            delta_update::update_install
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

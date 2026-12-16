const LOGGING: pure_logging::LogConfig = pure_logging::LogConfig::new("puredeck", module_path!());

pub fn init<R: tauri::Runtime>(app: &tauri::AppHandle<R>) {
    pure_logging::init(app, &LOGGING);
}

#[tauri::command]
pub fn log_message(level: String, message: String) {
    pure_logging::log_message(&LOGGING, &level, &message);
}

#[tauri::command]
pub async fn read_launch_log() -> Result<Vec<pure_logging::LogRecord>, String> {
    pure_logging::read_launch_log(&LOGGING)
}

pub fn format_google_connect_ok(email: &str, ms: u128) -> String {
    format!("google: connect ok email={email} ({ms}ms)")
}

pub fn format_google_connect_err(error: &str, ms: u128) -> String {
    format!("google: connect failed ({ms}ms): {error}")
}

pub fn format_google_disconnect(ms: u128) -> String {
    format!("google: disconnect ok ({ms}ms)")
}

pub fn format_google_token_err(error: &str, ms: u128) -> String {
    format!("google: access token failed ({ms}ms): {error}")
}

pub fn format_google_status_ok(email: &str, ms: u128) -> String {
    format!("google: status connected email={email} ({ms}ms)")
}

pub fn format_google_status_none(reason: &str, ms: u128) -> String {
    format!("google: status not connected ({ms}ms): {reason}")
}

pub fn format_google_token_ok(ms: u128) -> String {
    format!("google: access token ok ({ms}ms)")
}

pub fn format_google_revoke_failed(detail: &str, ms: u128) -> String {
    format!("google: disconnect revoke failed ({ms}ms): {detail}")
}

pub fn google_error_level(error: &str) -> log::Level {
    if is_neutral_outcome(error) {
        log::Level::Info
    } else {
        log::Level::Error
    }
}

pub fn is_neutral_outcome(error: &str) -> bool {
    error == "unconfigured"
}

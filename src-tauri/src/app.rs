// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
pub fn greet(name: &str) -> String {
    log::info!("app: greet");
    format!("Hello, {}! Welcome to puredeck.", name)
}

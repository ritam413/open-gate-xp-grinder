#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Persistent key-value store for PKCE sessions and offline attempt queues (Stage 5+).
        .plugin(tauri_plugin_store::Builder::default().build())
        // Opens OAuth login pages and external docs in the user's system browser.
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running GATE XP Farmer");
}

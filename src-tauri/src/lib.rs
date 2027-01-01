mod db_ops;
mod image_cache;
mod printer;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[allow(unused_mut)]
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        builder = builder
            .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
                use tauri::Manager;
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.unminimize();
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }))
            .plugin(tauri_plugin_updater::Builder::new().build())
            .plugin(tauri_plugin_process::init());
    }

    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_thermal_printer::init())
        .plugin(tauri_plugin_notification::init())
        .setup(|_app| {
            #[cfg(any(target_os = "linux", all(debug_assertions, windows)))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                let _ = _app.deep_link().register("com.parzello.pos");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            printer::list_system_printers,
            printer::print_escpos_lan,
            printer::print_raw_system,
            db_ops::bulk_save_transactions,
            db_ops::export_transactions_csv,
            db_ops::backup_sqlite_db,
            db_ops::save_text_file,
            image_cache::get_cached_image_path,
            image_cache::write_cached_image,
            image_cache::clear_image_disk_cache,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

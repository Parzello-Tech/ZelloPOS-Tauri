use std::io::Write;
use std::net::{TcpStream, ToSocketAddrs};
use std::process::Command;
use std::time::Duration;

/// Build simple ESC/POS thermal receipt bytes from plain text lines.
fn build_escpos_bytes(text: &str, auto_cut: bool) -> Vec<u8> {
    let mut buf = Vec::new();
    // ESC @ — Initialize printer
    buf.extend_from_slice(&[0x1B, 0x40]);
    // ESC a 1 — Center align title
    buf.extend_from_slice(&[0x1B, 0x61, 0x01]);
    buf.extend_from_slice(text.as_bytes());
    // Feed lines
    buf.extend_from_slice(b"\n\n\n\n");
    if auto_cut {
        // GS V 66 0 — Feed and partial cut
        buf.extend_from_slice(&[0x1D, 0x56, 0x42, 0x00]);
    }
    buf
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

/// List printers installed in the operating system (Windows / macOS / Linux).
#[tauri::command]
fn list_system_printers() -> Result<Vec<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let output = Command::new("powershell")
            .args([
                "-NoProfile",
                "-Command",
                "Get-Printer | Select-Object -ExpandProperty Name",
            ])
            .output()
            .map_err(|e| format!("Gagal membaca daftar printer: {e}"))?;

        if !output.status.success() {
            let err = String::from_utf8_lossy(&output.stderr);
            return Err(format!("PowerShell error: {err}"));
        }

        let printers = String::from_utf8_lossy(&output.stdout)
            .lines()
            .map(|l| l.trim().to_string())
            .filter(|l| !l.is_empty())
            .collect();
        Ok(printers)
    }

    #[cfg(not(target_os = "windows"))]
    {
        let output = Command::new("lpstat")
            .arg("-a")
            .output()
            .map_err(|e| format!("Gagal membaca daftar printer (lpstat): {e}"))?;

        if !output.status.success() {
            let err = String::from_utf8_lossy(&output.stderr);
            return Err(format!("lpstat error: {err}"));
        }

        let printers = String::from_utf8_lossy(&output.stdout)
            .lines()
            .filter_map(|l| l.split_whitespace().next())
            .map(|name| name.to_string())
            .collect();
        Ok(printers)
    }
}

/// Send ESC/POS bytes directly to a LAN/TCP thermal printer (default port 9100).
#[tauri::command]
fn print_escpos_lan(
    ip: String,
    port: u16,
    auto_cut: bool,
    text: String,
) -> Result<(), String> {
    let addr_str = format!("{}:{}", ip.trim(), port);
    let addr = addr_str
        .to_socket_addrs()
        .map_err(|e| format!("Alamat tidak valid ({addr_str}): {e}"))?
        .next()
        .ok_or_else(|| format!("Tidak dapat menyelesaikan alamat {addr_str}"))?;

    let mut stream = TcpStream::connect_timeout(&addr, Duration::from_secs(4))
        .map_err(|e| format!("Gagal terhubung ke printer {addr_str}: {e}"))?;

    stream
        .set_write_timeout(Some(Duration::from_secs(4)))
        .ok();

    let payload = build_escpos_bytes(&text, auto_cut);
    stream
        .write_all(&payload)
        .map_err(|e| format!("Gagal mengirim data cetak: {e}"))?;
    stream.flush().ok();

    Ok(())
}

/// Send receipt text to a system-installed USB/local printer.
#[tauri::command]
fn print_raw_system(printer_name: String, text: String) -> Result<(), String> {
    let name = printer_name.trim();
    if name.is_empty() {
        return Err("Nama printer belum dipilih".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        let escaped_name = name.replace('\'', "''");
        let escaped_text = text.replace('\'', "''");
        let script = format!(
            "'{escaped_text}' | Out-Printer -Name '{escaped_name}'"
        );
        let output = Command::new("powershell")
            .args(["-NoProfile", "-Command", &script])
            .output()
            .map_err(|e| format!("Gagal mencetak: {e}"))?;

        if !output.status.success() {
            let err = String::from_utf8_lossy(&output.stderr);
            return Err(format!("Printer error: {err}"));
        }
        Ok(())
    }

    #[cfg(not(target_os = "windows"))]
    {
        let mut child = Command::new("lp")
            .args(["-d", name, "-o", "raw"])
            .stdin(std::process::Stdio::piped())
            .spawn()
            .map_err(|e| format!("Gagal menjalankan lp: {e}"))?;

        if let Some(mut stdin) = child.stdin.take() {
            let payload = build_escpos_bytes(&text, false);
            stdin
                .write_all(&payload)
                .map_err(|e| format!("Gagal mengirim data ke lp: {e}"))?;
        }

        let status = child
            .wait()
            .map_err(|e| format!("Gagal menunggu proses lp: {e}"))?;
        if !status.success() {
            return Err("Perintah cetak lp gagal".to_string());
        }
        Ok(())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            use tauri::Manager;
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }));
    }

    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_deep_link::init())
        .setup(|app| {
            #[cfg(any(target_os = "linux", all(debug_assertions, windows)))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                let _ = app.deep_link().register("com.parzello.pos");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            list_system_printers,
            print_escpos_lan,
            print_raw_system
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

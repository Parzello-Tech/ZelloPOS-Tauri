use std::io::Write;
use std::net::{TcpStream, ToSocketAddrs};
use std::process::Command;
use std::time::Duration;

/// Build ESC/POS thermal receipt bytes from plain text lines.
fn build_escpos_bytes(text: &str, auto_cut: bool) -> Vec<u8> {
    let mut buf = Vec::with_capacity(text.len() + 32);
    // ESC @ — Initialize printer
    buf.extend_from_slice(&[0x1B, 0x40]);
    // ESC a 1 — Center align
    buf.extend_from_slice(&[0x1B, 0x61, 0x01]);
    buf.extend_from_slice(text.as_bytes());
    buf.extend_from_slice(b"\n\n\n\n");
    if auto_cut {
        // GS V 66 0 — Feed and partial cut
        buf.extend_from_slice(&[0x1D, 0x56, 0x42, 0x00]);
    }
    buf
}

/// Build ESC/POS cash drawer kick pulse bytes.
/// pin = 2 -> m = 0 (drawer pin 2), pin = 5 -> m = 1 (drawer pin 5).
fn build_drawer_pulse_bytes(pin: u8) -> [u8; 5] {
    let m = if pin == 5 { 0x01 } else { 0x00 };
    // ESC p m t1 t2 (t1 = 50ms, t2 = 500ms)
    [0x1B, 0x70, m, 0x19, 0xFA]
}

#[cfg(target_os = "windows")]
mod win_raw_spooler {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use std::ptr;

    #[repr(C)]
    struct DocInfo1W {
        p_doc_name: *const u16,
        p_output_file: *const u16,
        p_data_type: *const u16,
    }

    #[link(name = "winspool")]
    unsafe extern "system" {
        fn OpenPrinterW(
            p_printer_name: *const u16,
            ph_printer: *mut *mut core::ffi::c_void,
            p_default: *const core::ffi::c_void,
        ) -> i32;
        fn StartDocPrinterW(
            h_printer: *mut core::ffi::c_void,
            level: u32,
            p_doc_info: *const DocInfo1W,
        ) -> u32;
        fn StartPagePrinter(h_printer: *mut core::ffi::c_void) -> i32;
        fn WritePrinter(
            h_printer: *mut core::ffi::c_void,
            p_buf: *const u8,
            cb_buf: u32,
            pc_written: *mut u32,
        ) -> i32;
        fn EndPagePrinter(h_printer: *mut core::ffi::c_void) -> i32;
        fn EndDocPrinter(h_printer: *mut core::ffi::c_void) -> i32;
        fn ClosePrinter(h_printer: *mut core::ffi::c_void) -> i32;
    }

    fn to_wide(s: &str) -> Vec<u16> {
        OsStr::new(s).encode_wide().chain(std::iter::once(0)).collect()
    }

    /// Kirim raw ESC/POS bytes langsung melalui Windows Print Spooler API (<50 ms, tanpa PowerShell).
    pub fn write_raw_bytes(printer_name: &str, bytes: &[u8]) -> Result<(), String> {
        if bytes.is_empty() {
            return Ok(());
        }
        let w_name = to_wide(printer_name);
        let w_doc = to_wide("ZelloPOS Receipt");
        let w_type = to_wide("RAW");

        let mut handle: *mut core::ffi::c_void = ptr::null_mut();
        let ok = unsafe { OpenPrinterW(w_name.as_ptr(), &mut handle, ptr::null()) };
        if ok == 0 || handle.is_null() {
            return Err(format!("Gagal membuka printer \"{printer_name}\" (Win32 OpenPrinterW)"));
        }

        let doc_info = DocInfo1W {
            p_doc_name: w_doc.as_ptr(),
            p_output_file: ptr::null(),
            p_data_type: w_type.as_ptr(),
        };

        let result = (|| -> Result<(), String> {
            let job_id = unsafe { StartDocPrinterW(handle, 1, &doc_info) };
            if job_id == 0 {
                return Err("Gagal memulai dokumen cetak (StartDocPrinterW)".to_string());
            }
            if unsafe { StartPagePrinter(handle) } == 0 {
                unsafe { EndDocPrinter(handle) };
                return Err("Gagal memulai halaman cetak (StartPagePrinter)".to_string());
            }
            let mut written: u32 = 0;
            let write_ok = unsafe {
                WritePrinter(
                    handle,
                    bytes.as_ptr(),
                    bytes.len() as u32,
                    &mut written,
                )
            };
            unsafe {
                EndPagePrinter(handle);
                EndDocPrinter(handle);
            }
            if write_ok == 0 {
                return Err("Gagal menulis byte ESC/POS ke printer (WritePrinter)".to_string());
            }
            Ok(())
        })();

        unsafe {
            ClosePrinter(handle);
        }
        result
    }
}

fn send_bytes_lan(ip: &str, port: u16, bytes: &[u8]) -> Result<(), String> {
    let addr_str = format!("{}:{}", ip.trim(), port);
    let addr = addr_str
        .to_socket_addrs()
        .map_err(|e| format!("Alamat tidak valid ({addr_str}): {e}"))?
        .next()
        .ok_or_else(|| format!("Tidak dapat menyelesaikan alamat {addr_str}"))?;

    let mut stream = TcpStream::connect_timeout(&addr, Duration::from_secs(4))
        .map_err(|e| format!("Gagal terhubung ke printer {addr_str}: {e}"))?;

    stream.set_write_timeout(Some(Duration::from_secs(4))).ok();
    stream
        .write_all(bytes)
        .map_err(|e| format!("Gagal mengirim data ke printer: {e}"))?;
    stream.flush().ok();
    Ok(())
}

fn send_bytes_system(printer_name: &str, bytes: &[u8]) -> Result<(), String> {
    let name = printer_name.trim();
    if name.is_empty() {
        return Err("Nama printer belum dipilih".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        return win_raw_spooler::write_raw_bytes(name, bytes);
    }

    #[cfg(not(target_os = "windows"))]
    {
        let mut child = Command::new("lp")
            .args(["-d", name, "-o", "raw"])
            .stdin(std::process::Stdio::piped())
            .spawn()
            .map_err(|e| format!("Gagal menjalankan lp: {e}"))?;

        if let Some(mut stdin) = child.stdin.take() {
            stdin
                .write_all(bytes)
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

/// List printers installed in the operating system (Windows / macOS / Linux).
#[tauri::command]
pub fn list_system_printers() -> Result<Vec<String>, String> {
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
pub fn print_escpos_lan(
    ip: String,
    port: u16,
    auto_cut: bool,
    text: String,
) -> Result<(), String> {
    let payload = build_escpos_bytes(&text, auto_cut);
    send_bytes_lan(&ip, port, &payload)
}

/// Send raw ESC/POS bytes directly to a system-installed USB/local printer.
#[tauri::command]
pub fn print_raw_system(
    printer_name: String,
    text: String,
    auto_cut: Option<bool>,
) -> Result<(), String> {
    let payload = build_escpos_bytes(&text, auto_cut.unwrap_or(true));
    send_bytes_system(&printer_name, &payload)
}

/// Trigger ESC/POS Cash Drawer kick pulse via LAN TCP or USB/system raw printer.
#[tauri::command]
pub fn open_cash_drawer(
    connection: String,
    target: String,
    port: Option<u16>,
    pin: Option<u8>,
) -> Result<(), String> {
    let pulse = build_drawer_pulse_bytes(pin.unwrap_or(2));
    match connection.to_uppercase().as_str() {
        "LAN" => send_bytes_lan(&target, port.unwrap_or(9100), &pulse),
        "USB" => send_bytes_system(&target, &pulse),
        _ => Err("Koneksi laci kas ini belum didukung di native Rust.".to_string()),
    }
}

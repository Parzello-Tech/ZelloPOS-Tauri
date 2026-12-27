use sha2::{Digest, Sha256};
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

fn cache_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| format!("Gagal membaca direktori cache: {e}"))?
        .join("img_cache");
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Gagal membuat folder img_cache: {e}"))?;
    Ok(dir)
}

fn safe_ext(ext: Option<&str>) -> &'static str {
    match ext.unwrap_or("").trim().trim_start_matches('.').to_lowercase().as_str() {
        "png" => "png",
        "jpg" | "jpeg" => "jpg",
        "webp" => "webp",
        "gif" => "gif",
        "svg" => "svg",
        _ => "bin",
    }
}

fn hashed_filename(url: &str, ext: Option<&str>) -> String {
    let mut hasher = Sha256::new();
    hasher.update(url.as_bytes());
    let digest = hex::encode(hasher.finalize());
    format!("{}.{}", &digest[..32], safe_ext(ext))
}

/// Cek apakah gambar untuk URL ini sudah ada di disk cache native; mengembalikan path absolut.
#[tauri::command]
pub fn get_cached_image_path(app: AppHandle, url: String) -> Result<Option<String>, String> {
    let dir = cache_dir(&app)?;
    let mut hasher = Sha256::new();
    hasher.update(url.as_bytes());
    let prefix = hex::encode(hasher.finalize());
    let prefix_short = &prefix[..32];

    for ext in ["webp", "jpg", "png", "gif", "svg", "bin"] {
        let candidate = dir.join(format!("{prefix_short}.{ext}"));
        if candidate.is_file() {
            return Ok(Some(candidate.to_string_lossy().to_string()));
        }
    }
    Ok(None)
}

/// Simpan byte gambar langsung ke disk cache native (atomik via file temp) dan kembalikan path-nya.
#[tauri::command]
pub async fn write_cached_image(
    app: AppHandle,
    url: String,
    bytes: Vec<u8>,
    ext: Option<String>,
) -> Result<String, String> {
    if bytes.is_empty() {
        return Err("Data gambar kosong".to_string());
    }
    let dir = cache_dir(&app)?;
    let filename = hashed_filename(&url, ext.as_deref());
    let target = dir.join(&filename);
    let tmp = dir.join(format!("{filename}.tmp"));

    tokio::fs::write(&tmp, &bytes)
        .await
        .map_err(|e| format!("Gagal menulis cache gambar: {e}"))?;
    tokio::fs::rename(&tmp, &target)
        .await
        .map_err(|e| format!("Gagal memindahkan cache gambar: {e}"))?;

    Ok(target.to_string_lossy().to_string())
}

/// Bersihkan seluruh cache gambar di disk native.
#[tauri::command]
pub async fn clear_image_disk_cache(app: AppHandle) -> Result<(), String> {
    let dir = cache_dir(&app)?;
    if dir.exists() {
        tokio::fs::remove_dir_all(&dir)
            .await
            .map_err(|e| format!("Gagal menghapus cache gambar: {e}"))?;
    }
    Ok(())
}

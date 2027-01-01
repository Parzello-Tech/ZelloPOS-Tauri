# Panduan Aktivasi Desktop Updater (Check for Update)

Fitur **Check for Update** untuk platform Desktop (Windows / macOS / Linux) sudah terpasang di kode. Dokumen ini mencatat status key pair dan langkah yang perlu dilakukan nanti sebelum merilis update pertama melalui GitHub Releases.

## Status Saat Ini
- Plugin Rust & npm sudah terpasang (`tauri-plugin-updater`, `tauri-plugin-process`).
- Capability khusus desktop sudah dibuat di `src-tauri/capabilities/desktop.json`.
- Konfigurasi `plugins.updater` sudah ditambahkan di `src-tauri/tauri.conf.json` (mengarah ke `https://github.com/Parzello-Tech/ZelloPOS-Tauri/releases/latest/download/latest.json`).
- **Signing key pair sudah dibuat** dan `plugins.updater.pubkey` sudah diisi.
- `bundle.createUpdaterArtifacts` **sudah diaktifkan** (`true`).
- Workflow GitHub Actions sudah dibuat di `.github/workflows/release-desktop.yml`.

## Detail Signing Key (Sudah Dibuat)
- **Private key:** `C:\Users\acern\.tauri\zellopos.key` *(disimpan di luar repo Git — jangan di-commit, segera backup ke tempat aman)*
- **Public key file:** `C:\Users\acern\.tauri\zellopos.key.pub`
- **Password private key:** *(tidak ada / kosong)*
- **Public key (sudah dipasang di `tauri.conf.json`):**
  ```
  dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEYwNEE3MDg1OTg4N0QzRkYKUldULzA0ZVloWEJLOEkzMVhNMGRNaFZqSEtwVm9aSGdCOVpMSGlYWnY5QXhhOUJHOGN6T3ZsaEgK
  ```

> **Catatan keamanan:** Jika nanti ingin menambahkan password pada private key **sebelum rilis pertama ke pengguna**, Anda bisa generate ulang dengan:
> ```powershell
> npx tauri signer generate --force -w "$env:USERPROFILE\.tauri\zellopos.key"
> ```
> Lalu perbarui `plugins.updater.pubkey` di `src-tauri/tauri.conf.json` dengan isi `.pub` yang baru.

## Langkah Aktivasi Nanti

### 1. ~~Buat Key Pair Signing Tauri~~ ✅ Selesai

### 2. ~~Aktifkan Updater Artifacts di `src-tauri/tauri.conf.json`~~ ✅ Selesai

### 3. ~~Tambahkan Secrets di GitHub Repository~~ ✅ Selesai
Secret berikut sudah ditambahkan ke `Parzello-Tech/ZelloPOS-Tauri`:
- `TAURI_SIGNING_PRIVATE_KEY`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
*(Tidak perlu `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` karena key dibuat tanpa password.)*

### 4. Cara Merilis Versi Baru (Otomatis via GitHub Actions)
1. Naikkan versi aplikasi di `package.json`, `src-tauri/Cargo.toml`, dan `src-tauri/tauri.conf.json`.
2. Commit perubahan, lalu buat & push tag:
   ```powershell
   git tag v0.1.1
   git push origin main --tags
   ```
3. GitHub Actions (`.github/workflows/release-desktop.yml`) akan otomatis:
   - Membangun installer Windows
   - Menandatangani file update (`.sig`)
   - Membuat `latest.json`
   - Membuat **Draft Release** di GitHub Releases
4. Periksa Draft Release tersebut di GitHub, lalu klik **Publish release**.

### Alternatif: Build Rilis Manual di Lokal
```powershell
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content "$env:USERPROFILE\.tauri\zellopos.key" -Raw
npm run tauri build
```
Lalu unggah installer, file `.sig`, dan `latest.json` secara manual ke GitHub Releases.

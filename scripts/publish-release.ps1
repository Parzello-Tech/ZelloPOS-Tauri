param(
  [string]$Repo = "Parzello-Tech/ZelloPOS-Tauri",
  [string]$Version = "",
  [string]$Notes = "Lihat aset di bawah untuk mengunduh ZelloPOS Desktop & Android.",
  [switch]$Draft
)

$ErrorActionPreference = "Stop"

$RootDir = Resolve-Path (Join-Path $PSScriptRoot "..")
$TauriConfPath = Join-Path $RootDir "src-tauri\tauri.conf.json"

if (-not $Version) {
  $TauriConf = Get-Content $TauriConfPath -Raw | ConvertFrom-Json
  $Version = $TauriConf.version
}

$Tag = if ($Version.StartsWith("v")) { $Version } else { "v$Version" }
$CleanVersion = $Tag.TrimStart("v")

$Assets = @(
  @{ Path = (Join-Path $RootDir "src-tauri\target\release\bundle\nsis\ZelloPOS_${CleanVersion}_x64-setup.exe"); Name = "ZelloPOS_${CleanVersion}_x64-setup.exe" },
  @{ Path = (Join-Path $RootDir "src-tauri\target\release\bundle\nsis\ZelloPOS_${CleanVersion}_x64-setup.exe.sig"); Name = "ZelloPOS_${CleanVersion}_x64-setup.exe.sig" },
  @{ Path = (Join-Path $RootDir "src-tauri\target\release\bundle\msi\ZelloPOS_${CleanVersion}_x64_en-US.msi"); Name = "ZelloPOS_${CleanVersion}_x64_en-US.msi" },
  @{ Path = (Join-Path $RootDir "src-tauri\target\release\bundle\msi\ZelloPOS_${CleanVersion}_x64_en-US.msi.sig"); Name = "ZelloPOS_${CleanVersion}_x64_en-US.msi.sig" },
  @{ Path = (Join-Path $RootDir "src-tauri\target\release\tauri-pos.exe"); Name = "ZelloPOS_${CleanVersion}_x64-portable.exe" },
  @{ Path = (Join-Path $RootDir "src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release.apk"); Name = "ZelloPOS_${CleanVersion}_android-universal.apk" }
)

$ExistingAssets = @($Assets | Where-Object { Test-Path $_.Path })
if ($ExistingAssets.Count -eq 0) {
  throw "Tidak ada file build yang ditemukan untuk versi $CleanVersion."
}

Write-Host "Menyiapkan upload rilis $Tag ke $Repo ($($ExistingAssets.Count) file):" -ForegroundColor Cyan
foreach ($a in $ExistingAssets) {
  $mb = [Math]::Round((Get-Item $a.Path).Length / 1MB, 2)
  Write-Host "  - $($a.Name) ($mb MB)"
}

# Jalur 1: Gunakan GitHub CLI (gh) jika tersedia & sudah login
$ghCmd = Get-Command gh -ErrorAction SilentlyContinue
$ghPath = if ($ghCmd) {
  $ghCmd.Source
} elseif (Test-Path "C:\Program Files\GitHub CLI\gh.exe") {
  "C:\Program Files\GitHub CLI\gh.exe"
} else {
  $null
}
if ($ghPath) {
  $ReleaseExists = $false
  try {
    & $ghPath release view $Tag --repo $Repo *> $null
    if ($LASTEXITCODE -eq 0) { $ReleaseExists = $true }
  } catch { }

  $StageDir = Join-Path $env:TEMP "zellopos-release-stage-$CleanVersion"
  if (Test-Path $StageDir) { Remove-Item $StageDir -Recurse -Force }
  New-Item -ItemType Directory -Path $StageDir | Out-Null

  $FileArgs = @()
  foreach ($a in $ExistingAssets) {
    $dest = Join-Path $StageDir $a.Name
    Copy-Item -Path $a.Path -Destination $dest -Force
    $FileArgs += $dest
  }

  try {
    if ($ReleaseExists) {
      Write-Host "Release $Tag sudah ada, mengunggah & menimpa aset..." -ForegroundColor Yellow
      & $ghPath release upload $Tag @FileArgs --repo $Repo --clobber
    } else {
      Write-Host "Membuat release baru $Tag..." -ForegroundColor Yellow
      $CreateArgs = @("release", "create", $Tag) + $FileArgs + @("--repo", $Repo, "--title", "ZelloPOS $Tag", "--notes", $Notes)
      if ($Draft) { $CreateArgs += "--draft" }
      & $ghPath @CreateArgs
    }
  } finally {
    if (Test-Path $StageDir) { Remove-Item $StageDir -Recurse -Force }
  }
  Write-Host "Selesai! Cek: https://github.com/$Repo/releases/tag/$Tag" -ForegroundColor Green
  exit 0
}

# Jalur 2: Tanpa gh CLI, gunakan GitHub REST API dengan $env:GITHUB_TOKEN
$Token = $env:GITHUB_TOKEN
if (-not $Token) {
  throw "GitHub CLI (gh) belum terpasang dan env GITHUB_TOKEN belum diset. Install gh ('winget install GitHub.cli' lalu 'gh auth login') atau set `$env:GITHUB_TOKEN terlebih dahulu."
}

$Headers = @{
  "Authorization" = "Bearer $Token"
  "Accept"        = "application/vnd.github+json"
  "User-Agent"    = "ZelloPOS-Release-Uploader"
}

$Release = $null
try {
  $Release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/tags/$Tag" -Headers $Headers -Method GET
  Write-Host "Release $Tag sudah ada (ID: $($Release.id))." -ForegroundColor Yellow
} catch {
  if ($_.Exception.Response.StatusCode.value__ -ne 404) { throw }
  Write-Host "Membuat release baru $Tag..." -ForegroundColor Yellow
  $Body = @{
    tag_name   = $Tag
    name       = "ZelloPOS $Tag"
    body       = $Notes
    draft      = [bool]$Draft
    prerelease = $false
  } | ConvertTo-Json
  $Release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases" -Headers $Headers -Method POST -Body $Body -ContentType "application/json"
}

$UploadBase = $Release.upload_url -replace '\{\?name,label\}$', ''
$ExistingRemoteAssets = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/$($Release.id)/assets" -Headers $Headers -Method GET

foreach ($a in $ExistingAssets) {
  $match = $ExistingRemoteAssets | Where-Object { $_.name -eq $a.Name } | Select-Object -First 1
  if ($match) {
    Write-Host "  Menghapus aset lama: $($a.Name)..."
    Invoke-RestMethod -Uri $match.url -Headers $Headers -Method DELETE | Out-Null
  }
  Write-Host "  Mengunggah: $($a.Name)..."
  $UploadUri = "$UploadBase`?name=$([Uri]::EscapeDataString($a.Name))"
  Invoke-RestMethod -Uri $UploadUri -Headers $Headers -Method POST -InFile $a.Path -ContentType "application/octet-stream" | Out-Null
}

Write-Host "Selesai! Cek: $($Release.html_url)" -ForegroundColor Green

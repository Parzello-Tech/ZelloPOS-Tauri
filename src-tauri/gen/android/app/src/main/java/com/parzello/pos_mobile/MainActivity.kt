package com.parzello.pos_mobile

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AlertDialog
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

class MainActivity : TauriActivity() {
  private var appWebView: WebView? = null
  private var startupPermissionsRequested = false

  private fun permissionsForGroup(group: String): Array<String> {
    return when (group.lowercase()) {
      "camera" -> arrayOf(Manifest.permission.CAMERA)
      "notifications" -> {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          arrayOf(Manifest.permission.POST_NOTIFICATIONS)
        } else {
          emptyArray()
        }
      }
      "storage" -> {
        when {
          Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU -> {
            arrayOf(Manifest.permission.READ_MEDIA_IMAGES)
          }
          Build.VERSION.SDK_INT <= Build.VERSION_CODES.P -> {
            arrayOf(
              Manifest.permission.READ_EXTERNAL_STORAGE,
              Manifest.permission.WRITE_EXTERNAL_STORAGE
            )
          }
          else -> arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE)
        }
      }
      "bluetooth" -> {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          arrayOf(
            Manifest.permission.BLUETOOTH_CONNECT,
            Manifest.permission.BLUETOOTH_SCAN
          )
        } else {
          emptyArray()
        }
      }
      else -> emptyArray()
    }
  }

  private fun requiredStartupPermissions(): Array<String> {
    val list = mutableListOf<String>()
    list.addAll(permissionsForGroup("camera"))
    list.addAll(permissionsForGroup("notifications"))
    list.addAll(permissionsForGroup("storage"))
    list.addAll(permissionsForGroup("bluetooth"))
    return list.distinct().toTypedArray()
  }

  private fun missingPermissions(perms: Array<String>): Array<String> {
    return perms.filter {
      ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
    }.toTypedArray()
  }

  private fun emitPermissionResult(group: String, granted: Boolean) {
    val webView = appWebView ?: return
    val safeGroup = group.replace("'", "")
    runOnUiThread {
      webView.evaluateJavascript(
        "window.dispatchEvent(new CustomEvent('zello-permission-result',{detail:{group:'$safeGroup',granted:$granted}}));",
        null
      )
    }
  }

  private fun openAppDetailsSettings() {
    runOnUiThread {
      val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
        data = Uri.fromParts("package", packageName, null)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      startActivity(intent)
    }
  }

  private fun showPermissionSettingsDialog(groupLabel: String) {
    runOnUiThread {
      if (isFinishing) return@runOnUiThread
      AlertDialog.Builder(this)
        .setTitle("Izin $groupLabel Diperlukan")
        .setMessage(
          "Izin $groupLabel sebelumnya ditolak permanen. Silakan aktifkan melalui Pengaturan Aplikasi agar fitur ini dapat digunakan."
        )
        .setNegativeButton("Nanti", null)
        .setPositiveButton("Buka Pengaturan") { _, _ ->
          openAppDetailsSettings()
        }
        .show()
    }
  }

  private fun labelForGroup(group: String): String {
    return when (group.lowercase()) {
      "camera" -> "Kamera"
      "notifications" -> "Notifikasi"
      "storage" -> "Media & Penyimpanan"
      "bluetooth" -> "Bluetooth"
      else -> "Aplikasi"
    }
  }

  private fun requestMissingForGroup(group: String, promptSettingsIfDenied: Boolean) {
    val targetPerms = permissionsForGroup(group)
    if (targetPerms.isEmpty()) {
      emitPermissionResult(group, true)
      return
    }
    val missing = missingPermissions(targetPerms)
    if (missing.isEmpty()) {
      emitPermissionResult(group, true)
      return
    }
    runOnUiThread {
      requestPermissions(missing) { granted ->
        val ok = granted == true || missingPermissions(targetPerms).isEmpty()
        emitPermissionResult(group, ok)
        if (!ok && promptSettingsIfDenied) {
          val anyCanAskAgain = missingPermissions(targetPerms).any {
            ActivityCompat.shouldShowRequestPermissionRationale(this, it)
          }
          if (!anyCanAskAgain) {
            showPermissionSettingsDialog(labelForGroup(group))
          }
        }
      }
    }
  }

  private fun requestAllMissingOnStartup() {
    val missing = missingPermissions(requiredStartupPermissions())
    if (missing.isEmpty()) return
    runOnUiThread {
      requestPermissions(missing) {
        // Tidak memaksa dialog pengaturan saat startup agar tidak mengganggu alur awal;
        // dialog pengaturan akan muncul saat pengguna mencoba fitur terkait yang belum diizinkan.
      }
    }
  }

  private inner class ZelloBridge {
    @JavascriptInterface
    fun exitApp() {
      runOnUiThread {
        finishAffinity()
      }
    }

    @JavascriptInterface
    fun hasPermission(group: String): Boolean {
      val perms = permissionsForGroup(group)
      if (perms.isEmpty()) return true
      return missingPermissions(perms).isEmpty()
    }

    @JavascriptInterface
    fun ensurePermission(group: String): Boolean {
      val perms = permissionsForGroup(group)
      if (perms.isEmpty() || missingPermissions(perms).isEmpty()) {
        emitPermissionResult(group, true)
        return true
      }
      requestMissingForGroup(group, promptSettingsIfDenied = true)
      return false
    }

    @JavascriptInterface
    fun requestAllPermissions() {
      requestAllMissingOnStartup()
    }

    @JavascriptInterface
    fun openAppSettings() {
      openAppDetailsSettings()
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    appWebView = webView
    webView.overScrollMode = View.OVER_SCROLL_NEVER
    webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
    webView.settings.apply {
      setSupportZoom(false)
      builtInZoomControls = false
      displayZoomControls = false
      textZoom = 100
    }
    webView.addJavascriptInterface(ZelloBridge(), "ZelloAndroid")
    // Minta izin yang diperlukan sekali saat aplikasi dibuka
    if (!startupPermissionsRequested) {
      startupPermissionsRequested = true
      webView.postDelayed({
        requestAllMissingOnStartup()
      }, 600)
    }
  }

  private fun showNativeExitDialog() {
    AlertDialog.Builder(this)
      .setTitle("Keluar dari ZelloPOS?")
      .setMessage("Apakah Anda yakin ingin menutup aplikasi?")
      .setNegativeButton("Batal", null)
      .setPositiveButton("Keluar") { _, _ ->
        finishAffinity()
      }
      .show()
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    onBackPressedDispatcher.addCallback(
      this,
      object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
          val webView = appWebView
          if (webView == null) {
            showNativeExitDialog()
            return
          }
          webView.evaluateJavascript(
            "(function(){ return Boolean(window.__zelloHandleBack && window.__zelloHandleBack()); })()"
          ) { result ->
            if (result != "true") {
              runOnUiThread {
                showNativeExitDialog()
              }
            }
          }
        }
      }
    )
  }
}

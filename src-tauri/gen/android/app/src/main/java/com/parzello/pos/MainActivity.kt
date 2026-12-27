package com.parzello.pos

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AlertDialog

class MainActivity : TauriActivity() {
  private var appWebView: WebView? = null

  private inner class ZelloBridge {
    @JavascriptInterface
    fun exitApp() {
      runOnUiThread {
        finishAffinity()
      }
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    appWebView = webView
    webView.addJavascriptInterface(ZelloBridge(), "ZelloAndroid")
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

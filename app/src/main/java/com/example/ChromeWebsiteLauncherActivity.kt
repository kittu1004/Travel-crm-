package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import com.example.ui.components.LocalCrmWebServer

/**
 * Dedicated Android launcher entry ("index.html" with a Chrome icon) that appears right beside
 * the installed FleetCRM app icon on the device home screen / app drawer and opens
 * http://127.0.0.1:8888/index.html directly in Google Chrome.
 */
class ChromeWebsiteLauncherActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    LocalCrmWebServer.ensureStarted(applicationContext)
    LocalCrmWebServer.openInChrome(this)
    finish()
  }
}

package com.example.ui.components

import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FolderZip
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.FileProvider
import com.example.ui.theme.CardBorder
import com.example.ui.theme.KpiAmberBg
import com.example.ui.theme.KpiAmberIcon
import com.example.ui.theme.KpiBlueBg
import com.example.ui.theme.KpiBlueIcon
import com.example.ui.theme.KpiGreenBg
import com.example.ui.theme.KpiGreenIcon
import com.example.ui.theme.NewBookingGreen
import com.example.ui.theme.SidebarActiveBlue
import com.example.ui.theme.SidebarNavy
import com.example.ui.theme.TextPrimaryDark
import com.example.ui.theme.TextSecondarySlate
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

const val GITHUB_REPO_SLUG = "kittu1004/Travel-crm-"
const val GITHUB_DIRECT_APK_URL = "https://github.com/kittu1004/Travel-crm-/releases/latest/download/FleetCRM-debug.apk"
const val GITHUB_RELEASES_PAGE_URL = "https://github.com/kittu1004/Travel-crm-/releases"
const val GITHUB_ACTIONS_PAGE_URL = "https://github.com/kittu1004/Travel-crm-/actions"

val WEBSITE_ASSET_FILES = listOf(
  "index.html" to "text/html",
  "styles.css" to "text/css",
  "app.js" to "application/javascript",
  "README.md" to "text/markdown"
)

private fun buildWebsiteZipBytes(context: Context): ByteArray {
  val baos = ByteArrayOutputStream()
  ZipOutputStream(baos).use { zipOut ->
    for ((fileName, _) in WEBSITE_ASSET_FILES) {
      val entry = ZipEntry("travel-crm-website/$fileName")
      zipOut.putNextEntry(entry)
      context.assets.open("travel-crm-website/$fileName").use { inStream ->
        inStream.copyTo(zipOut)
      }
      zipOut.closeEntry()
    }
  }
  return baos.toByteArray()
}

/**
 * Directly saves both `Downloads/travel-crm-website.zip` AND the unzipped folder
 * `Downloads/travel-crm-website/{index.html, styles.css, app.js, README.md}` into
 * the device's public Downloads folder with zero extra steps on Android 10+ (API 29+).
 */
suspend fun directDownloadWebsiteFolderToDownloads(context: Context): Result<String> = withContext(Dispatchers.IO) {
  runCatching {
    val zipBytes = buildWebsiteZipBytes(context)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val resolver = context.contentResolver

      // 1. Save travel-crm-website.zip into Downloads/
      val zipValues = ContentValues().apply {
        put(MediaStore.Downloads.DISPLAY_NAME, "travel-crm-website.zip")
        put(MediaStore.Downloads.MIME_TYPE, "application/zip")
        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
        put(MediaStore.Downloads.IS_PENDING, 1)
      }
      val zipUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, zipValues)
        ?: error("Unable to create travel-crm-website.zip in Downloads")
      resolver.openOutputStream(zipUri)?.use { out ->
        out.write(zipBytes)
      }
      zipValues.clear()
      zipValues.put(MediaStore.Downloads.IS_PENDING, 0)
      resolver.update(zipUri, zipValues, null, null)

      // 2. Also save individual files directly inside Downloads/travel-crm-website/
      for ((fileName, mimeType) in WEBSITE_ASSET_FILES) {
        val fileValues = ContentValues().apply {
          put(MediaStore.Downloads.DISPLAY_NAME, fileName)
          put(MediaStore.Downloads.MIME_TYPE, mimeType)
          put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/travel-crm-website")
          put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val fileUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, fileValues)
        if (fileUri != null) {
          resolver.openOutputStream(fileUri)?.use { out ->
            context.assets.open("travel-crm-website/$fileName").use { input ->
              input.copyTo(out)
            }
          }
          fileValues.clear()
          fileValues.put(MediaStore.Downloads.IS_PENDING, 0)
          resolver.update(fileUri, fileValues, null, null)
        }
      }
      "Saved directly to Downloads/travel-crm-website/ and Downloads/travel-crm-website.zip!"
    } else {
      val downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
      val targetFolder = File(downloadsDir, "travel-crm-website").apply { mkdirs() }
      val zipFile = File(downloadsDir, "travel-crm-website.zip")
      zipFile.writeBytes(zipBytes)
      for ((fileName, _) in WEBSITE_ASSET_FILES) {
        val outFile = File(targetFolder, fileName)
        context.assets.open("travel-crm-website/$fileName").use { input ->
          outFile.outputStream().use { output -> input.copyTo(output) }
        }
      }
      "Saved directly to Downloads/travel-crm-website/ and Downloads/travel-crm-website.zip!"
    }
  }
}

suspend fun exportWebsiteZipToUri(context: Context, destUri: Uri): Result<Long> = withContext(Dispatchers.IO) {
  runCatching {
    val zipBytes = buildWebsiteZipBytes(context)
    context.contentResolver.openOutputStream(destUri)?.use { rawOut ->
      rawOut.write(zipBytes)
    } ?: error("Unable to open destination stream")
    zipBytes.size.toLong()
  }
}

suspend fun shareWebsiteZipFile(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
  runCatching {
    val cacheDir = File(context.cacheDir, "apks").apply { mkdirs() }
    val zipFile = File(cacheDir, "travel-crm-website.zip")
    FileOutputStream(zipFile).use { out ->
      out.write(buildWebsiteZipBytes(context))
    }
    val uri = FileProvider.getUriForFile(
      context,
      "${context.packageName}.fileprovider",
      zipFile
    )
    withContext(Dispatchers.Main) {
      val shareIntent = Intent(Intent.ACTION_SEND).apply {
        type = "application/zip"
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra(Intent.EXTRA_SUBJECT, "travel-crm-website.zip")
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      context.startActivity(Intent.createChooser(shareIntent, "Save or Share travel-crm-website.zip"))
    }
  }
}

suspend fun copyInstalledApkToUri(context: Context, destUri: Uri): Result<Long> = withContext(Dispatchers.IO) {
  runCatching {
    val sourceApk = File(context.applicationInfo.sourceDir)
    var bytesCopied = 0L
    context.contentResolver.openOutputStream(destUri)?.use { outStream ->
      sourceApk.inputStream().use { inStream ->
        bytesCopied = inStream.copyTo(outStream)
      }
    } ?: error("Unable to open destination file stream")
    bytesCopied
  }
}

suspend fun shareInstalledApkFile(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
  runCatching {
    val sourceApk = File(context.applicationInfo.sourceDir)
    val cacheApkDir = File(context.cacheDir, "apks").apply { mkdirs() }
    val exportedApk = File(cacheApkDir, "FleetCRM-debug.apk")
    sourceApk.copyTo(exportedApk, overwrite = true)

    val uri = FileProvider.getUriForFile(
      context,
      "${context.packageName}.fileprovider",
      exportedApk
    )
    withContext(Dispatchers.Main) {
      val shareIntent = Intent(Intent.ACTION_SEND).apply {
        type = "application/vnd.android.package-archive"
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra(Intent.EXTRA_SUBJECT, "FleetCRM-debug.apk")
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      context.startActivity(Intent.createChooser(shareIntent, "Save or Share FleetCRM-debug.apk"))
    }
  }
}

private suspend fun checkGitHubReleaseAvailable(): Boolean = withContext(Dispatchers.IO) {
  try {
    val url = URL("https://api.github.com/repos/$GITHUB_REPO_SLUG/releases/latest")
    val conn = (url.openConnection() as HttpURLConnection).apply {
      requestMethod = "GET"
      connectTimeout = 4000
      readTimeout = 4000
      setRequestProperty("Accept", "application/vnd.github+json")
    }
    val code = conn.responseCode
    val body = if (code == 200) conn.inputStream.bufferedReader().use { it.readText() } else ""
    conn.disconnect()
    code == 200 && body.contains("FleetCRM-debug.apk")
  } catch (e: Exception) {
    false
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun EmbeddedWebPagePreviewScreen(
  activeMobile: String,
  onSwitchToAndroidApp: () -> Unit,
  onOpenDownloadDialog: () -> Unit,
) {
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  var statusToast by remember { mutableStateOf<String?>(null) }
  var webViewRef by remember { mutableStateOf<WebView?>(null) }
  var activeQuickTab by remember { mutableStateOf("GST_TAX") }

  LaunchedEffect(Unit) {
    LocalCrmWebServer.ensureStarted(context)
  }

  val quickSections = listOf(
    "LOGIN" to "Login Page",
    "DASHBOARD" to "Dashboard",
    "GST_TAX" to "GST Select Tab",
    "BOOKING_HISTORY" to "Booking Form",
    "INVOICES_BILLING" to "Invoice Form",
    "VEHICLES_MAINTENANCE" to "Vehicles Form",
    "DRIVER_ROSTER" to "Driver Form",
    "LEADS" to "Leads Form",
    "CUSTOMERS_ACCOUNTS" to "Customer Form",
    "SYSTEM_SETTINGS" to "Settings & GST"
  )

  fun jumpToWebsiteSection(sectionId: String) {
    activeQuickTab = sectionId
    val mobileToUse = activeMobile.ifBlank { "9999999999" }
    val wv = webViewRef ?: return
    if (sectionId == "LOGIN") {
      wv.evaluateJavascript("if(typeof signOutMobile==='function'){signOutMobile();}", null)
    } else {
      val js = """
        (function(){
          if(typeof getAccounts==='function'){
            var acc = getAccounts();
            if(!acc['$mobileToUse']){ acc['$mobileToUse'] = {password:'1234'}; saveAccounts(acc); }
            if(!state.activeMobile){ completeMobileLogin('$mobileToUse'); }
            selectSection('$sectionId');
          }
        })();
      """.trimIndent()
      wv.evaluateJavascript(js, null)
    }
  }

  Column(modifier = Modifier.fillMaxSize().background(SidebarNavy)) {
    // Top Website Preview Header Bar
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .background(SidebarNavy)
        .padding(horizontal = 10.dp, vertical = 8.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.SpaceBetween
    ) {
      Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier.weight(1f)
      ) {
        Icon(
          imageVector = Icons.Default.Language,
          contentDescription = null,
          tint = Color(0xFF38BDF8),
          modifier = Modifier.size(20.dp)
        )
        Spacer(modifier = Modifier.width(6.dp))
        Column {
          Text(
            text = "Live Web Page Preview (/travel-crm-website/)",
            color = Color.White,
            fontSize = 13.sp,
            fontWeight = FontWeight.ExtraBold
          )
          Text(
            text = statusToast ?: "GST Select Tab + Full-Webpage Forms Enabled",
            color = if (statusToast != null) Color(0xFF4ADE80) else Color(0xFF93C5FD),
            fontSize = 10.5.sp,
            fontWeight = FontWeight.Bold
          )
        }
      }

      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp)
      ) {
        Button(
          onClick = {
            LocalCrmWebServer.openInChrome(context)
            statusToast = "Opening http://127.0.0.1:8888 in Chrome..."
          },
          colors = ButtonDefaults.buttonColors(
            containerColor = SidebarActiveBlue,
            contentColor = Color.White
          ),
          contentPadding = PaddingValues(horizontal = 9.dp, vertical = 6.dp),
          shape = RoundedCornerShape(9.dp),
          modifier = Modifier.testTag("open_in_chrome_button")
        ) {
          Icon(Icons.AutoMirrored.Filled.OpenInNew, contentDescription = null, modifier = Modifier.size(13.dp))
          Spacer(modifier = Modifier.width(4.dp))
          Text("Open in Chrome", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
        }

        Button(
          onClick = {
            scope.launch {
              directDownloadWebsiteFolderToDownloads(context).fold(
                onSuccess = { msg -> statusToast = msg },
                onFailure = { onOpenDownloadDialog() }
              )
            }
          },
          colors = ButtonDefaults.buttonColors(
            containerColor = NewBookingGreen,
            contentColor = Color.White
          ),
          contentPadding = PaddingValues(horizontal = 9.dp, vertical = 6.dp),
          shape = RoundedCornerShape(9.dp),
          modifier = Modifier.testTag("top_bar_direct_download_zip_button")
        ) {
          Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(13.dp))
          Spacer(modifier = Modifier.width(4.dp))
          Text("ZIP", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
        }

        Button(
          onClick = onSwitchToAndroidApp,
          colors = ButtonDefaults.buttonColors(
            containerColor = Color.White,
            contentColor = SidebarActiveBlue
          ),
          contentPadding = PaddingValues(horizontal = 9.dp, vertical = 6.dp),
          shape = RoundedCornerShape(9.dp),
          modifier = Modifier.testTag("switch_to_android_app_button")
        ) {
          Text("App", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
        }
      }
    }

    // Quick Section Jump Pills for inspecting all Website Sections & Expanded Forms
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .background(Color(0xFF102A83))
        .padding(horizontal = 8.dp, vertical = 6.dp),
      horizontalArrangement = Arrangement.spacedBy(6.dp),
      verticalAlignment = Alignment.CenterVertically
    ) {
      androidx.compose.foundation.lazy.LazyRow(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier.fillMaxWidth()
      ) {
        items(quickSections.size) { index ->
          val (secId, label) = quickSections[index]
          val isSelected = activeQuickTab == secId
          Surface(
            color = if (isSelected) Color.White else Color(0xFF1E3A8A),
            shape = RoundedCornerShape(8.dp),
            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.35f)),
            modifier = Modifier
              .clip(RoundedCornerShape(8.dp))
              .background(if (isSelected) Color.White else Color(0xFF1E3A8A))
          ) {
            TextButton(
              onClick = { jumpToWebsiteSection(secId) },
              contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp),
              modifier = Modifier.height(30.dp)
            ) {
              Text(
                text = label,
                color = if (isSelected) SidebarActiveBlue else Color.White,
                fontSize = 11.sp,
                fontWeight = FontWeight.ExtraBold
              )
            }
          }
        }
      }
    }

    // Full-Screen Interactive WebView rendering /travel-crm-website/index.html
    Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
      AndroidView(
        modifier = Modifier.fillMaxSize(),
        factory = { ctx ->
          WebView(ctx).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = true
            settings.allowContentAccess = true
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            webViewClient = object : WebViewClient() {
              override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                val mobileToUse = activeMobile.ifBlank { "9999999999" }
                val initJs = """
                  (function(){
                    if(typeof getAccounts==='function'){
                      var acc = getAccounts();
                      if(!acc['$mobileToUse']){ acc['$mobileToUse'] = {password:'1234'}; saveAccounts(acc); }
                      completeMobileLogin('$mobileToUse');
                      selectSection('BOOKING_HISTORY');
                    }
                  })();
                """.trimIndent()
                view?.evaluateJavascript(initJs, null)
                activeQuickTab = "BOOKING_HISTORY"
              }
            }
            webChromeClient = WebChromeClient()
            loadUrl("file:///android_asset/travel-crm-website/index.html")
            webViewRef = this
          }
        }
      )
    }
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun WebsiteLivePreviewDialog(
  onDismiss: () -> Unit,
  onDirectDownloadSuccess: (String) -> Unit = {},
) {
  Dialog(
    onDismissRequest = onDismiss,
    properties = DialogProperties(usePlatformDefaultWidth = false)
  ) {
    Surface(
      modifier = Modifier.fillMaxSize(),
      color = SidebarNavy
    ) {
      EmbeddedWebPagePreviewScreen(
        activeMobile = "9999999999",
        onSwitchToAndroidApp = onDismiss,
        onOpenDownloadDialog = {}
      )
    }
  }
}

@Composable
fun ApkDownloadCenterDialog(
  onDismiss: () -> Unit,
  onStatusMessage: (String) -> Unit,
) {
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  var isCheckingGitHub by remember { mutableStateOf(true) }
  var isGitHubReleaseLive by remember { mutableStateOf(false) }
  var isExportingLocal by remember { mutableStateOf(false) }
  var isExportingWebsiteZip by remember { mutableStateOf(false) }
  var directDownloadConfirmation by remember { mutableStateOf<String?>(null) }
  var showWebsitePreview by remember { mutableStateOf(false) }

  val saveWebsiteZipLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.CreateDocument("application/zip")
  ) { uri: Uri? ->
    if (uri != null) {
      scope.launch {
        isExportingWebsiteZip = true
        val res = exportWebsiteZipToUri(context, uri)
        isExportingWebsiteZip = false
        res.fold(
          onSuccess = {
            val msg = "Saved travel-crm-website.zip (index.html, styles.css, app.js, README.md) to device!"
            directDownloadConfirmation = msg
            onStatusMessage(msg)
          },
          onFailure = { e ->
            onStatusMessage("Failed to save website ZIP: ${e.localizedMessage}")
          }
        )
      }
    }
  }

  val saveApkLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.CreateDocument("application/vnd.android.package-archive")
  ) { uri: Uri? ->
    if (uri != null) {
      scope.launch {
        isExportingLocal = true
        val res = copyInstalledApkToUri(context, uri)
        isExportingLocal = false
        res.fold(
          onSuccess = { bytes ->
            val sizeMb = String.format("%.1f", bytes / (1024.0 * 1024.0))
            onStatusMessage("Saved FleetCRM-debug.apk ($sizeMb MB) directly to your device!")
            onDismiss()
          },
          onFailure = { e ->
            onStatusMessage("Failed to save APK: ${e.localizedMessage}")
          }
        )
      }
    }
  }

  LaunchedEffect(Unit) {
    isCheckingGitHub = true
    isGitHubReleaseLive = checkGitHubReleaseAvailable()
    isCheckingGitHub = false
  }

  val apkFileSizeMb = remember {
    try {
      val size = File(context.applicationInfo.sourceDir).length()
      String.format("%.1f MB", size / (1024.0 * 1024.0))
    } catch (e: Exception) {
      "Debug APK"
    }
  }

  AlertDialog(
    onDismissRequest = onDismiss,
    title = {
      Column {
        Surface(color = KpiBlueBg, shape = RoundedCornerShape(6.dp)) {
          Text(
            text = "DIRECT DOWNLOAD: TRAVEL CRM WEBSITE FOLDER",
            color = SidebarActiveBlue,
            fontSize = 10.sp,
            fontWeight = FontWeight.ExtraBold,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
          )
        }
        Spacer(modifier = Modifier.height(6.dp))
        Text("Download Travel CRM Website Folder", fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
      }
    },
    text = {
      Column(
        modifier = Modifier
          .fillMaxWidth()
          .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp)
      ) {
        // 0. 1-Tap Direct Download Complete Travel CRM Website Folder
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(KpiBlueBg)
            .border(1.dp, SidebarActiveBlue.copy(alpha = 0.45f), RoundedCornerShape(14.dp))
            .padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
          Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.FolderZip, contentDescription = null, tint = SidebarActiveBlue, modifier = Modifier.size(20.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text(
              text = "Single Folder: travel-crm-website/",
              fontWeight = FontWeight.ExtraBold,
              fontSize = 14.5.sp,
              color = TextPrimaryDark
            )
          }
          Text(
            text = "Includes all 4 files in one folder:\n• index.html\n• styles.css\n• app.js\n• README.md",
            fontSize = 12.sp,
            color = TextPrimaryDark
          )

          if (directDownloadConfirmation != null) {
            Surface(
              color = KpiGreenBg,
              shape = RoundedCornerShape(10.dp),
              border = BorderStroke(1.dp, KpiGreenIcon.copy(alpha = 0.4f)),
              modifier = Modifier.fillMaxWidth()
            ) {
              Text(
                text = directDownloadConfirmation ?: "",
                color = KpiGreenIcon,
                fontSize = 12.sp,
                fontWeight = FontWeight.ExtraBold,
                modifier = Modifier.padding(10.dp)
              )
            }
          }

          // Primary 1-Tap Direct Download to Device Downloads Folder
          Button(
            onClick = {
              scope.launch {
                isExportingWebsiteZip = true
                val res = directDownloadWebsiteFolderToDownloads(context)
                isExportingWebsiteZip = false
                res.fold(
                  onSuccess = { msg ->
                    directDownloadConfirmation = msg
                    onStatusMessage(msg)
                  },
                  onFailure = {
                    // Fallback to document picker if MediaStore fails
                    saveWebsiteZipLauncher.launch("travel-crm-website.zip")
                  }
                )
              }
            },
            enabled = !isExportingWebsiteZip,
            colors = ButtonDefaults.buttonColors(containerColor = SidebarActiveBlue),
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier
              .fillMaxWidth()
              .testTag("direct_download_website_folder_button")
          ) {
            Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(17.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text(
              text = if (isExportingWebsiteZip) "Downloading Folder..." else "1-Tap Direct Download Folder (ZIP)",
              fontSize = 12.5.sp,
              fontWeight = FontWeight.ExtraBold
            )
          }

          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(
              onClick = { saveWebsiteZipLauncher.launch("travel-crm-website.zip") },
              enabled = !isExportingWebsiteZip,
              shape = RoundedCornerShape(10.dp),
              border = BorderStroke(1.dp, SidebarActiveBlue),
              modifier = Modifier
                .weight(1f)
                .testTag("save_website_zip_button")
            ) {
              Icon(Icons.Default.Download, contentDescription = null, tint = SidebarActiveBlue, modifier = Modifier.size(15.dp))
              Spacer(modifier = Modifier.width(4.dp))
              Text("Save ZIP As...", fontSize = 11.5.sp, color = SidebarActiveBlue, fontWeight = FontWeight.Bold)
            }

            OutlinedButton(
              onClick = {
                scope.launch {
                  shareWebsiteZipFile(context)
                }
              },
              shape = RoundedCornerShape(10.dp),
              border = BorderStroke(1.dp, SidebarActiveBlue),
              modifier = Modifier.weight(1f)
            ) {
              Icon(Icons.Default.Share, contentDescription = null, tint = SidebarActiveBlue, modifier = Modifier.size(15.dp))
              Spacer(modifier = Modifier.width(4.dp))
              Text("Share ZIP", fontSize = 11.5.sp, color = SidebarActiveBlue, fontWeight = FontWeight.Bold)
            }
          }

          Button(
            onClick = { LocalCrmWebServer.openInChrome(context) },
            colors = ButtonDefaults.buttonColors(containerColor = NewBookingGreen),
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier
              .fillMaxWidth()
              .testTag("open_website_in_chrome_dialog_button")
          ) {
            Icon(Icons.AutoMirrored.Filled.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text("Open Web Page Preview in Chrome", fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
          }

          OutlinedButton(
            onClick = { showWebsitePreview = true },
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, SidebarActiveBlue),
            modifier = Modifier
              .fillMaxWidth()
              .testTag("open_live_website_preview_button")
          ) {
            Icon(Icons.Default.Language, contentDescription = null, tint = SidebarActiveBlue, modifier = Modifier.size(16.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text("Open In-App Web Page Preview", fontSize = 12.sp, color = SidebarActiveBlue, fontWeight = FontWeight.ExtraBold)
          }
        }

        HorizontalDivider(color = CardBorder)

        // 1. Instant Local APK Save (Never 404s!)
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(KpiGreenBg)
            .border(1.dp, KpiGreenIcon.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
            .padding(14.dp),
          verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
          Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = KpiGreenIcon, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text(
              text = "Android APK Direct Save ($apkFileSizeMb)",
              fontWeight = FontWeight.ExtraBold,
              fontSize = 14.sp,
              color = TextPrimaryDark
            )
          }
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(
              onClick = { saveApkLauncher.launch("FleetCRM-debug.apk") },
              enabled = !isExportingLocal,
              colors = ButtonDefaults.buttonColors(containerColor = NewBookingGreen),
              shape = RoundedCornerShape(10.dp),
              modifier = Modifier
                .weight(1f)
                .testTag("save_local_apk_button")
            ) {
              Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(16.dp))
              Spacer(modifier = Modifier.width(6.dp))
              Text(if (isExportingLocal) "Saving..." else "Save APK", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }

            OutlinedButton(
              onClick = {
                scope.launch {
                  shareInstalledApkFile(context)
                }
              },
              shape = RoundedCornerShape(10.dp),
              border = BorderStroke(1.dp, KpiGreenIcon)
            ) {
              Icon(Icons.Default.Share, contentDescription = null, tint = KpiGreenIcon, modifier = Modifier.size(15.dp))
              Spacer(modifier = Modifier.width(4.dp))
              Text("Share APK", fontSize = 12.sp, color = KpiGreenIcon, fontWeight = FontWeight.Bold)
            }
          }
        }
      }
    },
    confirmButton = {
      TextButton(onClick = onDismiss) {
        Text("Done", fontWeight = FontWeight.Bold)
      }
    }
  )

  if (showWebsitePreview) {
    WebsiteLivePreviewDialog(
      onDismiss = { showWebsitePreview = false },
      onDirectDownloadSuccess = { msg ->
        directDownloadConfirmation = msg
        onStatusMessage(msg)
      }
    )
  }
}

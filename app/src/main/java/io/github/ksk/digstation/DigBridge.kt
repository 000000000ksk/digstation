package io.github.ksk.digstation

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.webkit.JavascriptInterface
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.content.FileProvider
import java.io.File

class DigBridge(private val activity: Activity) {

    @JavascriptInterface
    fun haptic(kind: String?) {
        val ms = when (kind) {
            "heavy" -> 26L
            "medium" -> 14L
            else -> 8L
        }
        val amp = when (kind) {
            "heavy" -> 190
            "medium" -> 120
            else -> 70
        }
        try {
            val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = activity.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                vm?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                activity.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
            if (vibrator != null && vibrator.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createOneShot(ms, amp))
                } else {
                    @Suppress("DEPRECATION")
                    vibrator.vibrate(ms)
                }
            }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun openExternalUrl(url: String?) {
        if (url.isNullOrBlank()) return
        activity.runOnUiThread {
            try {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                activity.startActivity(intent)
            } catch (_: Exception) {
            }
        }
    }

    @JavascriptInterface
    fun openExternalAuth(url: String?) {
        if (url.isNullOrBlank()) return
        activity.runOnUiThread {
            try {
                val customTabsIntent = CustomTabsIntent.Builder()
                    .setShowTitle(true)
                    .build()
                customTabsIntent.launchUrl(activity, Uri.parse(url))
            } catch (_: Exception) {
                openExternalUrl(url)
            }
        }
    }

    @JavascriptInterface
    fun saveOrShareJson(filename: String?, jsonContent: String?): Boolean {
        if (jsonContent.isNullOrEmpty()) return false
        return try {
            val rawName = (filename ?: "digstation_backup.json")
                .replace(Regex("[^A-Za-z0-9._-]"), "_")
            val safeName = if (rawName.endsWith(".json")) rawName else "$rawName.json"
            val dir = File(activity.cacheDir, "exports")
            if (!dir.exists()) dir.mkdirs()
            val outFile = File(dir, safeName)
            outFile.writeText(jsonContent, Charsets.UTF_8)

            val uri = FileProvider.getUriForFile(
                activity,
                "${activity.packageName}.fileprovider",
                outFile
            )
            activity.runOnUiThread {
                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "application/json"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    putExtra(Intent.EXTRA_SUBJECT, safeName)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                val chooser = Intent.createChooser(shareIntent, "JSONバックアップを保存 / 共有")
                activity.startActivity(chooser)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun getDeviceInfo(): String {
        val devName = try {
            Settings.Global.getString(activity.contentResolver, Settings.Global.DEVICE_NAME) ?: ""
        } catch (_: Exception) {
            ""
        }
        val model = Build.MODEL ?: ""
        val brand = Build.BRAND ?: ""
        fun esc(s: String) = s.replace("\\", "\\\\").replace("\"", "\\\"")
        return "{\"name\":\"${esc(devName)}\",\"model\":\"${esc(model)}\",\"brand\":\"${esc(brand)}\"}"
    }
}

package io.github.ksk.digstation

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingSpotifyCode: String? = null
    private var lastInsets = intArrayOf(0, 0, 0, 0)
    private var lastImeBottom = 0

    private val startUrl = "https://appassets.androidplatform.net/assets/digstation/index.html"

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val cb = filePathCallback
            filePathCallback = null
            if (cb == null) return@registerForActivityResult
            if (result.resultCode == RESULT_OK) {
                val data = result.data
                val uris = mutableListOf<Uri>()
                val clip = data?.clipData
                if (clip != null) {
                    for (i in 0 until clip.itemCount) {
                        clip.getItemAt(i).uri?.let { uris.add(it) }
                    }
                } else {
                    data?.data?.let { uris.add(it) }
                }
                cb.onReceiveValue(uris.toTypedArray())
            } else {
                cb.onReceiveValue(null)
            }
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.decorView.setBackgroundColor(Color.parseColor("#0B0C0E"))

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0B0C0E"))
            overScrollMode = WebView.OVER_SCROLL_NEVER
        }
        setContentView(webView)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            builtInZoomControls = false
            displayZoomControls = false
            setSupportZoom(false)
        }

        webView.addJavascriptInterface(DigBridge(this), "DigBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val uri = request.url ?: return false
                val host = uri.host ?: ""
                if (host == "appassets.androidplatform.net") {
                    return false
                }
                if (uri.scheme == "digstation" && host == "callback") {
                    handleSpotifyCallbackUri(uri)
                    return true
                }
                if (uri.scheme == "http" || uri.scheme == "https") {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    } catch (_: Exception) {
                    }
                    return true
                }
                return false
            }

            override fun onPageFinished(view: WebView, url: String?) {
                super.onPageFinished(view, url)
                pushSafeInsetsToJs()
                pendingSpotifyCode?.let { code ->
                    pendingSpotifyCode = null
                    dispatchSpotifyCodeToJs(code)
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                return try {
                    val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                        putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/plain"))
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                    }
                    fileChooserLauncher.launch(Intent.createChooser(intent, "JSONファイルを選択"))
                    true
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback = null
                    false
                }
            }
        }

        ViewCompat.setOnApplyWindowInsetsListener(webView) { _, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val d = resources.displayMetrics.density.coerceAtLeast(1f)
            lastInsets = intArrayOf(
                (bars.top / d).toInt(),
                (bars.bottom / d).toInt(),
                (bars.left / d).toInt(),
                (bars.right / d).toInt()
            )
            lastImeBottom = (ime.bottom / d).toInt().coerceAtLeast(0)
            pushSafeInsetsToJs()
            insets
        }
        ViewCompat.requestApplyInsets(webView)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){return window.digOnAndroidBack ? !!window.digOnAndroidBack() : false;})()"
                ) { res ->
                    if (res == "true") return@evaluateJavascript
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        finish()
                    }
                }
            }
        })

        handleIntent(intent)
        val initialUrl = pendingSpotifyCode?.let { code ->
            "$startUrl?code=${Uri.encode(code)}"
        } ?: startUrl
        webView.loadUrl(initialUrl)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(intent: Intent?) {
        val data = intent?.data ?: return
        if (data.scheme == "digstation" && data.host == "callback") {
            handleSpotifyCallbackUri(data)
        }
    }

    private fun handleSpotifyCallbackUri(uri: Uri) {
        val code = uri.getQueryParameter("code")
        if (!code.isNullOrBlank()) {
            if (::webView.isInitialized && webView.url?.contains("appassets.androidplatform.net") == true) {
                dispatchSpotifyCodeToJs(code)
            } else {
                pendingSpotifyCode = code
            }
        }
    }

    private fun dispatchSpotifyCodeToJs(code: String) {
        val quoted = JSONObject.quote(code)
        webView.post {
            webView.evaluateJavascript(
                "window.__DIG_PENDING_SP_CODE=$quoted;if(window.digOnSpotifyCallback){window.digOnSpotifyCallback($quoted);}",
                null
            )
        }
    }

    private fun pushSafeInsetsToJs() {
        val t = lastInsets[0]
        val b = lastInsets[1]
        val l = lastInsets[2]
        val r = lastInsets[3]
        val imeB = lastImeBottom
        val imeOn = if (imeB > 40) "true" else "false"
        webView.post {
            webView.evaluateJavascript(
                "if(window.digApplySafeInsets){window.digApplySafeInsets($t,$b,$l,$r);}" +
                "document.documentElement.style.setProperty('--ime-bottom','${imeB}px');" +
                "document.documentElement.classList.toggle('ime-open',$imeOn);",
                null
            )
        }
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}

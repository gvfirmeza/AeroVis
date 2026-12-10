package com.aerovis.tv

import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.util.Log
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject

/**
 * WebView that runs the visualizer (the web/ folder packaged into assets) and the
 * bridge with the page: Android -> page via window.AeroVis, page -> Android via
 * window.AeroVisAndroid.
 */
class VisWeb(ctx: Context, page: String, private val onControl: (String) -> Unit) {

    val view: WebView = WebView(ctx)
    private var ready = false
    private var pendingNowPlaying: String? = null

    init {
        if (ctx.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) {
            // allows inspecting from chrome://inspect on a PC, over ADB
            WebView.setWebContentsDebuggingEnabled(true)
        }
        setup(page)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setup(page: String) {
        view.setBackgroundColor(Color.BLACK)
        view.isFocusable = true
        view.isFocusableInTouchMode = true
        view.isVerticalScrollBarEnabled = false
        view.isHorizontalScrollBarEnabled = false
        with(view.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = true
        }
        view.addJavascriptInterface(Bridge(), "AeroVisAndroid")
        view.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(m: ConsoleMessage): Boolean {
                Log.d("AeroVis", "${m.message()} (${m.sourceId()}:${m.lineNumber()})")
                return true
            }
        }
        view.webViewClient = object : WebViewClient() {
            override fun onPageFinished(v: WebView, url: String) {
                ready = true
                pendingNowPlaying?.let { pushNowPlaying(it) }
            }
        }
        view.loadUrl("file:///android_asset/$page")
        view.requestFocus()
    }

    /** sends the track data to the page (JSON for window.AeroVis.setNowPlaying) */
    fun pushNowPlaying(json: String) {
        pendingNowPlaying = json
        if (!ready) return
        view.evaluateJavascript("window.AeroVis&&window.AeroVis.setNowPlaying(${JSONObject.quote(json)})", null)
    }

    /** Back button: the page closes whatever is open; if nothing was, returns false */
    fun back(done: (Boolean) -> Unit) {
        if (!ready) { done(false); return }
        view.evaluateJavascript("(window.AeroVis&&window.AeroVis.back())?'1':'0'") { r -> done(r == "\"1\"") }
    }

    /** simulates a key press in the page (e.g. the remote's Menu button becomes the M key) */
    fun key(key: String) {
        view.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{key:${JSONObject.quote(key)}}))", null)
    }

    fun destroy() {
        view.stopLoading()
        view.destroy()
    }

    inner class Bridge {
        @JavascriptInterface
        fun control(cmd: String) = onControl(cmd)
    }
}

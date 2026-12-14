package com.aicube.logincapture

import android.app.Activity
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.TextView

/** 官方登录页 WebView：白名单域名内跳转，轮询 CookieManager（含 HttpOnly）。 */
class LoginCaptureActivity : Activity() {
    private var webView: WebView? = null
    private val handler = Handler(Looper.getMainLooper())
    private var done = false
    private var ticks = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val url = intent.getStringExtra("url") ?: ""
        val cookieUrl = intent.getStringExtra("cookieUrl") ?: url
        val allowed = intent.getStringArrayListExtra("allowedHosts") ?: arrayListOf()
        val cookieNames = intent.getStringArrayListExtra("cookieNames") ?: arrayListOf()
        val requiredAny = intent.getStringArrayListExtra("requiredAny") ?: arrayListOf()
        val mode = intent.getStringExtra("mode") ?: "value"
        val callbackHost = intent.getStringExtra("callbackHost") ?: ""
        val callbackPath = intent.getStringExtra("callbackPath") ?: ""
        title = intent.getStringExtra("title") ?: "登录"

        // 每次登录前清掉旧 cookie，避免抓到已失效凭据
        CookieManager.getInstance().removeAllCookies(null)
        CookieManager.getInstance().flush()

        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val hint = TextView(this).apply {
            text = "在官方页面登录，成功后自动保存凭据"
            setPadding(32, 20, 32, 20); textSize = 14f
        }
        root.addView(hint)
        val wv = WebView(this)
        webView = wv
        wv.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        wv.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            userAgentString = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
        }
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(wv, true)
        wv.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val u = request?.url ?: return true
                // OAuth 回调拦截：code 一次性，导航前截住不让服务端消费
                if (mode == "callback" && u.host == callbackHost && (u.path ?: "").contains(callbackPath)) {
                    finishWith(u.toString()); return true
                }
                return !hostAllowed(u, allowed)
            }
        }
        root.addView(wv)
        setContentView(root)
        wv.loadUrl(url)

        val poll = object : Runnable {
            override fun run() {
                if (done) return
                ticks++
                if (mode == "callback") {
                    if (ticks >= 300) { finishError("登录超时（5 分钟），请重试"); return }
                    handler.postDelayed(this, 1000); return
                }
                val raw = CookieManager.getInstance().getCookie(cookieUrl) ?: ""
                if (raw.isNotBlank() && credentialReady(raw, mode, cookieNames, requiredAny)) {
                    finishWith(raw); return
                }
                if (ticks >= 300) { finishError("登录超时（5 分钟），请重试"); return }
                handler.postDelayed(this, 1000)
            }
        }
        handler.postDelayed(poll, 1000)
    }

    private fun hostAllowed(u: Uri, allowed: List<String>): Boolean {
        if (u.scheme != "https") return false
        val host = u.host ?: return false
        return allowed.any { host == it || host.endsWith(".$it") }
    }

    private fun credentialReady(raw: String, mode: String, cookieNames: List<String>, requiredAny: List<String>): Boolean {
        val names = raw.split(";").mapNotNull {
            val i = it.indexOf('=')
            if (i > 0 && it.substring(i + 1).trim().isNotEmpty()) it.substring(0, i).trim() else null
        }.toSet()
        return if (mode == "whole") requiredAny.any { it in names } else cookieNames.any { it in names }
    }

    private fun finishWith(cookie: String) {
        if (done) return; done = true
        LoginCapturePlugin.pending?.invoke(cookie, null)
        finish()
    }
    private fun finishError(msg: String) {
        if (done) return; done = true
        LoginCapturePlugin.pending?.invoke(null, msg)
        finish()
    }
    override fun onBackPressed() { finishError("登录窗口已关闭，未抓到凭据，可重试") }
    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        webView?.destroy(); webView = null
        super.onDestroy()
    }
}

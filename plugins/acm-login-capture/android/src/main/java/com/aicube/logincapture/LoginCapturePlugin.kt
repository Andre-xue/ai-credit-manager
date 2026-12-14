package com.aicube.logincapture

import android.app.Activity
import android.content.Intent
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import androidx.activity.result.ActivityResult

@CapacitorPlugin(name = "AcmLoginCapture")
class LoginCapturePlugin : Plugin() {
    @PluginMethod
    fun capture(call: PluginCall) {
        val url = call.getString("url") ?: run { call.reject("缺少登录地址"); return }
        if (!url.startsWith("https://")) { call.reject("只允许 https 登录页"); return }
        val intent = Intent(context, LoginCaptureActivity::class.java).apply {
            putExtra("url", url)
            putExtra("cookieUrl", call.getString("cookieUrl") ?: url)
            putExtra("title", call.getString("title") ?: "登录")
            putExtra("mode", call.getString("mode") ?: "value")
            putStringArrayListExtra("allowedHosts", ArrayList(jsonArrayToList(call, "allowedHosts")))
            putStringArrayListExtra("cookieNames", ArrayList(jsonArrayToList(call, "cookieNames")))
            putStringArrayListExtra("requiredAny", ArrayList(jsonArrayToList(call, "requiredAny")))
        }
        startActivityForResult(call, intent, "captureResult")
    }

    private fun jsonArrayToList(call: PluginCall, key: String): List<String> {
        val arr = call.getArray(key) ?: return emptyList()
        return (0 until arr.length()).mapNotNull { arr.optString(it, "").takeIf { s -> s.isNotBlank() } }
    }

    @ActivityCallback
    fun captureResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        if (result.resultCode == Activity.RESULT_OK) {
            val cookie = result.data?.getStringExtra("cookie") ?: ""
            if (cookie.isBlank()) { call.reject("没抓到登录凭据，请确认已登录成功后重试"); return }
            val ret = JSObject(); ret.put("cookie", cookie); call.resolve(ret)
        } else {
            call.reject(result.data?.getStringExtra("error") ?: "登录窗口已关闭，未抓到凭据，可重试")
        }
    }
}

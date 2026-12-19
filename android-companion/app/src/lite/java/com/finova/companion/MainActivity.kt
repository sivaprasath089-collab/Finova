package com.finova.companion

import android.app.Activity
import android.app.AlertDialog
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.util.concurrent.Executors

/**
 * FINOVA Lite keeps the responsive website as its main UI and adds an optional,
 * user-controlled notification capture panel for supported payment apps.
 */
class MainActivity : Activity() {
    private lateinit var webView: WebView
    private lateinit var progress: ProgressBar
    private lateinit var upiButton: Button
    private val executor = Executors.newSingleThreadExecutor()
    private val prefs by lazy { getSharedPreferences("finova_companion", MODE_PRIVATE) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(16, 17, 15)
        window.navigationBarColor = Color.rgb(16, 17, 15)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.rgb(16, 17, 15))
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16), dp(7), dp(12), dp(7))
            setBackgroundColor(Color.rgb(24, 25, 21))
        }
        val brand = TextView(this).apply {
            text = "FINOVA"
            textSize = 17f
            setTextColor(Color.rgb(244, 235, 221))
            letterSpacing = .12f
        }
        upiButton = Button(this).apply {
            text = "UPI capture"
            isAllCaps = false
            setTextColor(Color.rgb(244, 220, 166))
            setOnClickListener { showUpiControls() }
        }
        header.addView(brand, LinearLayout.LayoutParams(0, dp(42), 1f))
        header.addView(upiButton)

        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progressTintList = android.content.res.ColorStateList.valueOf(Color.rgb(201, 164, 94))
            progressBackgroundTintList = android.content.res.ColorStateList.valueOf(Color.rgb(43, 46, 39))
        }
        webView = WebView(this).apply {
            setBackgroundColor(Color.rgb(16, 17, 15))
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = false
                allowFileAccess = false
                allowContentAccess = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                javaScriptCanOpenWindowsAutomatically = false
                setSupportMultipleWindows(false)
                safeBrowsingEnabled = true
                builtInZoomControls = false
                displayZoomControls = false
            }
            webChromeClient = object : WebChromeClient() {
                override fun onProgressChanged(view: WebView?, newProgress: Int) {
                    progress.progress = newProgress
                    progress.visibility = if (newProgress >= 100) View.GONE else View.VISIBLE
                }
            }
            val trustedHost = Uri.parse(BuildConfig.FINOVA_WEB_URL).host
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val uri = request.url
                    if (uri.scheme == "https" && uri.host == trustedHost) return false
                    if (uri.scheme == "https" || uri.scheme == "mailto" || uri.scheme == "tel") {
                        runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                            .onFailure { Toast.makeText(this@MainActivity, "Cannot open this link.", Toast.LENGTH_SHORT).show() }
                    }
                    return true
                }

                override fun onReceivedSslError(view: WebView?, handler: SslErrorHandler?, error: android.net.http.SslError?) {
                    handler?.cancel()
                }

                override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: WebResourceError?) {
                    if (request?.isForMainFrame == true) {
                        Toast.makeText(this@MainActivity, "FINOVA could not load. Check your connection and try again.", Toast.LENGTH_LONG).show()
                    }
                }
            }
        }

        root.addView(header)
        root.addView(progress, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(2)))
        root.addView(webView, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)
        refreshUpiButton()

        if (savedInstanceState == null) webView.loadUrl(BuildConfig.FINOVA_WEB_URL)
        else webView.restoreState(savedInstanceState)
    }

    private fun showUpiControls() {
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(12), dp(20), dp(8))
        }
        val status = TextView(this).apply {
            textSize = 14f
            setTextColor(Color.rgb(225, 218, 202))
        }
        val email = EditText(this).apply {
            hint = "FINOVA account email"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
        }
        val password = EditText(this).apply {
            hint = "FINOVA password"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
        val signIn = Button(this).apply { text = "Connect FINOVA account"; isAllCaps = false }
        val access = Button(this).apply { text = "Grant Android notification access"; isAllCaps = false }
        val monitor = Button(this).apply { isAllCaps = false }
        val review = Button(this).apply { isAllCaps = false }
        val disconnect = Button(this).apply { text = "Disconnect account"; isAllCaps = false }

        fun updatePanel() {
            val enabled = prefs.getBoolean(CompanionPrefs.KEY_MONITORING_ENABLED, false)
            val accessGranted = hasNotificationAccess()
            status.text = "Account: ${if (SupabaseSync.hasSession(this)) "connected" else "not connected"}\n" +
                "Notification access: ${if (accessGranted) "granted" else "not granted"}\n" +
                "Automatic capture: ${if (enabled) "ON" else "OFF"}\n" +
                "Transactions waiting for your approval: ${SupabaseSync.pendingReview(this).size}"
            monitor.text = if (enabled) "Pause UPI capture" else "Enable UPI capture"
            review.text = "Review captured transactions (${SupabaseSync.pendingReview(this).size})"
            review.isEnabled = SupabaseSync.pendingReview(this).isNotEmpty()
        }
        updatePanel()

        signIn.setOnClickListener {
            val e = email.text.toString().trim()
            val p = password.text.toString()
            if (e.isBlank() || p.isBlank()) {
                status.text = "Enter your FINOVA email and password."
                return@setOnClickListener
            }
            signIn.isEnabled = false
            status.text = "Connecting securely…"
            executor.execute {
                val result = runCatching { SupabaseSync.signIn(this@MainActivity, e, p) }
                runOnUiThread {
                    password.text.clear()
                    signIn.isEnabled = true
                    status.text = result.fold(
                        { "Account connected. You can now enable UPI capture." },
                        { "Sign-in failed: ${it.message ?: "Please try again."}" }
                    )
                    updatePanel()
                    refreshUpiButton()
                }
            }
        }
        access.setOnClickListener {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }
        monitor.setOnClickListener {
            val enabling = !prefs.getBoolean(CompanionPrefs.KEY_MONITORING_ENABLED, false)
            if (enabling && !SupabaseSync.hasSession(this)) {
                status.text = "Connect your FINOVA account before enabling capture."
                return@setOnClickListener
            }
            if (enabling && !hasNotificationAccess()) {
                status.text = "Grant Notification Access in Android settings, then return here."
                startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                return@setOnClickListener
            }
            AlertDialog.Builder(this)
                .setTitle(if (enabling) "Enable UPI capture?" else "Pause UPI capture?")
                .setMessage(
                    if (enabling) "FINOVA will inspect notifications only from Google Pay, PhonePe, Paytm and supported Messages apps. Matching alerts are parsed on this device and held for your review. Nothing is uploaded until you approve it."
                    else "FINOVA will stop processing new payment notifications. Previously captured items remain available for review."
                )
                .setNegativeButton("Cancel", null)
                .setPositiveButton(if (enabling) "Enable" else "Pause") { _, _ ->
                    prefs.edit().putBoolean(CompanionPrefs.KEY_MONITORING_ENABLED, enabling).apply()
                    updatePanel()
                    refreshUpiButton()
                }.show()
        }
        review.setOnClickListener { showPendingReview { updatePanel() } }
        disconnect.setOnClickListener {
            AlertDialog.Builder(this)
                .setTitle("Disconnect FINOVA account?")
                .setMessage("This stops monitoring and removes the saved device session. Captured items awaiting review will be cleared.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Disconnect") { _, _ ->
                    SupabaseSync.signOut(this)
                    updatePanel()
                    refreshUpiButton()
                }.show()
        }

        panel.addView(status)
        panel.addView(email)
        panel.addView(password)
        panel.addView(signIn)
        panel.addView(access)
        panel.addView(monitor)
        panel.addView(review)
        panel.addView(disconnect)
        val scroll = ScrollView(this).apply { addView(panel) }
        AlertDialog.Builder(this)
            .setTitle("UPI notification capture")
            .setView(scroll)
            .setPositiveButton("Close", null)
            .show()
    }

    private fun showPendingReview(onChanged: () -> Unit) {
        val items = SupabaseSync.pendingReview(this)
        if (items.isEmpty()) {
            AlertDialog.Builder(this).setMessage("No transactions are waiting for review.").setPositiveButton("OK", null).show()
            return
        }
        val item = items.first()
        val amount = item.optDouble("amount", 0.0)
        val direction = item.optString("type", "expense")
        val details = "${if (direction == "income") "Money received" else "Money paid"}\n" +
            "Amount: ₹${"%.2f".format(amount)}\n" +
            "Merchant: ${item.optString("merchant_name", "Unknown merchant")}\n" +
            "Category: ${item.optString("category", "Needs review")}\n" +
            "Source: ${item.optString("source")}\n" +
            "UPI reference: ${item.optString("upi_transaction_id").ifBlank { "Not provided" }}\n\n" +
            "Only approve if these details match your payment."
        val key = item.optString("dedupe_key")
        AlertDialog.Builder(this)
            .setTitle("Review transaction (${items.size} left)")
            .setMessage(details)
            .setPositiveButton("Approve & sync") { _, _ ->
                SupabaseSync.approvePayment(this, key)
                onChanged()
                showPendingReview(onChanged)
            }
            .setNegativeButton("Reject") { _, _ ->
                SupabaseSync.rejectPayment(this, key)
                onChanged()
                showPendingReview(onChanged)
            }
            .setNeutralButton("Later", null)
            .show()
    }

    private fun hasNotificationAccess(): Boolean {
        val enabled = Settings.Secure.getString(contentResolver, "enabled_notification_listeners").orEmpty()
        val component = ComponentName(this, PaymentNotificationListener::class.java).flattenToString()
        return enabled.split(':').any { it.equals(component, ignoreCase = true) }
    }

    private fun refreshUpiButton() {
        if (!::upiButton.isInitialized) return
        val enabled = prefs.getBoolean(CompanionPrefs.KEY_MONITORING_ENABLED, false)
        val count = runCatching { SupabaseSync.pendingReview(this).size }.getOrDefault(0)
        upiButton.text = if (enabled) "UPI ON • $count" else "UPI capture"
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onResume() {
        super.onResume()
        refreshUpiButton()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        if (::webView.isInitialized) webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    override fun onDestroy() {
        executor.shutdown()
        if (::webView.isInitialized) {
            webView.stopLoading()
            webView.loadUrl("about:blank")
            webView.removeAllViews()
            webView.destroy()
        }
        super.onDestroy()
    }
}

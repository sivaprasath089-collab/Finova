package com.finova.companion

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val prefs by lazy { getSharedPreferences("finova_companion", MODE_PRIVATE) }
    private val executor = Executors.newSingleThreadExecutor()
    private lateinit var status: TextView
    private lateinit var monitorButton: Button
    private lateinit var accountStatus: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 40, 32, 28)
        }
        fun label(value: String, size: Float = 16f) = TextView(this).apply {
            text = value; textSize = size
        }
        val title = label("FINOVA Companion", 27f)
        val intro = label(
            "Automatically capture supported UPI payment notifications, identify the merchant / UPI reference when present, categorise the payment and sync it to your FINOVA account."
        )
        val email = EditText(this).apply {
            hint = "FINOVA account email"; inputType = 33
        }
        val password = EditText(this).apply {
            hint = "FINOVA password"; inputType = 129
        }
        val signIn = Button(this).apply {
            text = "Sign in to FINOVA"
            setOnClickListener {
                val e = email.text.toString().trim()
                val p = password.text.toString()
                if (e.isBlank() || p.isBlank()) {
                    status.text = "Enter your FINOVA email and password."
                    return@setOnClickListener
                }
                isEnabled = false
                status.text = "Signing in securely…"
                executor.execute {
                    val result = runCatching { SupabaseSync.signIn(this@MainActivity, e, p) }
                    runOnUiThread {
                        password.text.clear()
                        isEnabled = true
                        status.text = result.fold(
                            { "Signed in. Parsed payments will sync to this account." },
                            { "Sign-in failed: ${it.message ?: "Please try again."}" }
                        )
                        refreshState()
                    }
                }
            }
        }
        accountStatus = label("")
        val signOut = Button(this).apply {
            text = "Disconnect FINOVA account"
            setOnClickListener {
                AlertDialog.Builder(this@MainActivity)
                    .setTitle("Disconnect account?")
                    .setMessage("This removes the saved session from this device and stops cloud syncing. Pending unsent events will also be cleared.")
                    .setNegativeButton("Cancel", null)
                    .setPositiveButton("Disconnect") { _, _ ->
                        SupabaseSync.signOut(this@MainActivity)
                        refreshState()
                    }.show()
            }
        }
        status = label("")
        monitorButton = Button(this).apply { setOnClickListener { confirmMonitoringChange() } }
        val settingsButton = Button(this).apply {
            text = "Grant Android notification access"
            setOnClickListener {
                AlertDialog.Builder(this@MainActivity)
                    .setTitle("Before granting notification access")
                    .setMessage(
                        "Android's Notification Access is broad: while enabled, the operating system can deliver notification content from apps on this device to FINOVA Companion. FINOVA's code checks the source first and ignores notifications outside Google Pay, PhonePe, Paytm, Google Messages and Samsung Messages. Supported notifications are parsed on this device. If a payment is recognised, only its amount, income/expense direction, merchant, category, time, source app and UPI reference (when present) are queued and synced to your signed-in FINOVA account. Raw notification text and unrelated app notifications are not intentionally saved or uploaded. Never share your UPI PIN, OTP, passwords or card details. You can revoke access in Android Settings at any time."
                    )
                    .setNegativeButton("Not now", null)
                    .setPositiveButton("Continue to settings") { _, _ ->
                        startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                    }
                    .show()
            }
        }
        val dashboardButton = Button(this).apply {
            text = "Open FINOVA dashboard"
            setOnClickListener { startActivity(Intent(this@MainActivity, DashboardActivity::class.java)) }
        }
        val privacyButton = Button(this).apply {
            text = "Read FINOVA privacy policy"
            setOnClickListener {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(
                    "https://github.com/sivaprasath089-collab/Finova/blob/release/google-play-preparation/PRIVACY.md"
                )))
            }
        }
        val privacy = label(
            "Privacy: Android Notification Access can expose notification content to this app. FINOVA only processes notifications from the listed payment and messaging apps, then applies local payment-pattern and OTP/PIN/password filters. Only parsed transaction fields are queued for sync after sign-in. Raw notification text and unrelated notifications are not intentionally stored or uploaded. SMS fallback depends on your messaging app showing a bank alert as a notification."
        , 13f)
        root.addView(title)
        root.addView(intro)
        root.addView(email, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(password, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(signIn)
        root.addView(accountStatus)
        root.addView(signOut)
        root.addView(status)
        root.addView(monitorButton)
        root.addView(settingsButton)
        root.addView(dashboardButton)
        root.addView(privacyButton)
        root.addView(privacy)
        setContentView(root)
        refreshState()
    }

    override fun onResume() {
        super.onResume()
        if (::status.isInitialized) refreshState()
    }

    private fun hasNotificationAccess(): Boolean {
        val enabledListeners = Settings.Secure.getString(
            contentResolver, "enabled_notification_listeners"
        ).orEmpty()
        return enabledListeners.split(":").any { component ->
            component.equals(
                "$packageName/.PaymentNotificationListener",
                ignoreCase = true
            ) || component.contains("$packageName", ignoreCase = true)
        }
    }

    private fun confirmMonitoringChange() {
        val enabling = !prefs.getBoolean(KEY_MONITORING_ENABLED, false)
        if (enabling && !SupabaseSync.hasSession(this)) {
            status.text = "Sign in to FINOVA before enabling transaction sync."
            return
        }
        if (enabling && !hasNotificationAccess()) {
            // Explain the scope of Android's system-level notification access BEFORE
            // sending the user to Settings to grant it.
            AlertDialog.Builder(this)
                .setTitle("Before granting notification access")
                .setMessage(
                    "Android's Notification Access is broad: while enabled, the operating system can deliver notification content from apps on this device to FINOVA Companion. FINOVA's code immediately ignores notifications outside Google Pay, PhonePe, Paytm, Google Messages and Samsung Messages. Supported notifications are parsed on this device. If a payment is recognised, only its amount, income/expense direction, merchant, category, time, source app and UPI reference (when present) are queued and synced to your signed-in FINOVA account. Raw notification text and unrelated app notifications are not intentionally saved or uploaded. Never share your UPI PIN, OTP, passwords or card details. You can revoke notification access at any time in Android Settings."
                )
                .setNegativeButton("Not now", null)
                .setPositiveButton("Continue to settings") { _, _ ->
                    startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                }
                .show()
            return
        }
        val message = if (enabling) {
            "Notification access is already granted. Turn on payment parsing and syncing for supported payment and messaging apps? FINOVA processes supported notifications on-device and syncs only parsed transaction fields to your signed-in account."
        } else "Pause UPI monitoring on this device? Existing FINOVA records will not be deleted."
        AlertDialog.Builder(this)
            .setTitle(if (enabling) "Enable payment monitoring?" else "Pause monitoring?")
            .setMessage(message)
            .setNegativeButton("Cancel", null)
            .setPositiveButton(if (enabling) "Enable" else "Pause") { _, _ ->
                prefs.edit().putBoolean(KEY_MONITORING_ENABLED, enabling).apply()
                refreshState()
            }.show()
    }

    private fun refreshState() {
        val enabled = prefs.getBoolean(KEY_MONITORING_ENABLED, false)
        val accessGranted = hasNotificationAccess()
        status.text = when {
            !accessGranted -> "Notification access: NOT GRANTED"
            enabled -> "Notification access: granted · UPI monitoring: ON"
            else -> "Notification access: granted · UPI monitoring: OFF"
        }
        monitorButton.text = if (enabled) "Pause UPI monitoring" else "Enable UPI monitoring"
        monitorButton.isEnabled = accessGranted || !enabled
        accountStatus.text = if (SupabaseSync.hasSession(this)) "FINOVA account: connected" else "FINOVA account: not connected"
    }

    override fun onDestroy() {
        executor.shutdown()
        super.onDestroy()
    }

    companion object { const val KEY_MONITORING_ENABLED = "monitoring_enabled" }
}

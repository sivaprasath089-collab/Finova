package com.finova.companion

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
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
            setOnClickListener { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }
        }
        val dashboardButton = Button(this).apply {
            text = "Open FINOVA dashboard"
            setOnClickListener { startActivity(Intent(this@MainActivity, DashboardActivity::class.java)) }
        }
        val privacy = label(
            "Privacy: Notification Access is sensitive. FINOVA filters supported payment apps and parses locally. Only merchant, amount, direction, category, timestamp and reference ID (if found) are synced after sign-in. Raw notification text, OTPs, UPI PINs, passwords and unrelated notifications are not uploaded."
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
        root.addView(privacy)
        setContentView(root)
        refreshState()
    }

    override fun onResume() {
        super.onResume()
        if (::status.isInitialized) refreshState()
    }

    private fun confirmMonitoringChange() {
        val enabling = !prefs.getBoolean(KEY_MONITORING_ENABLED, false)
        if (enabling && !SupabaseSync.hasSession(this)) {
            status.text = "Sign in to FINOVA before enabling transaction sync."
            return
        }
        val message = if (enabling) {
            "Enable monitoring for Google Pay, PhonePe and Paytm? Android Notification Access may expose other notifications to this app. FINOVA filters these three app packages, parses on-device and syncs only the minimum transaction fields."
        } else "Pause UPI monitoring on this device?"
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
        status.text = if (enabled) "UPI monitoring: ${if (enabled) "ON" else "OFF"}" else "UPI monitoring: OFF"
        monitorButton.text = if (enabled) "Pause UPI monitoring" else "Enable UPI monitoring"
        accountStatus.text = if (SupabaseSync.hasSession(this)) "FINOVA account: connected" else "FINOVA account: not connected"
    }

    override fun onDestroy() {
        executor.shutdown()
        super.onDestroy()
    }

    companion object { const val KEY_MONITORING_ENABLED = "monitoring_enabled" }
}

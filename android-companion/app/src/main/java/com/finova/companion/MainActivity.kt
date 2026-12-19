package com.finova.companion

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
 private val prefs by lazy { getSharedPreferences("finova_companion", MODE_PRIVATE) }
 private lateinit var status: TextView
 private lateinit var monitorButton: Button

 override fun onCreate(savedInstanceState: Bundle?) {
  super.onCreate(savedInstanceState)
  val title = TextView(this).apply { text = "FINOVA Companion"; textSize = 26f }
  val intro = TextView(this).apply {
   text = "Optional UPI notification helper for your FINOVA account. Android Notification Access can expose notifications from many apps. FINOVA filters supported payment apps and parses alerts on this device only. Raw notification text is not saved or sent."
   textSize = 16f
  }
  val providers = TextView(this).apply {
   text = "Initial supported apps: Google Pay, PhonePe and Paytm. Other payment apps are not monitored."
   textSize = 14f
  }
  status = TextView(this).apply { textSize = 15f }
  monitorButton = Button(this).apply { setOnClickListener { confirmMonitoringChange() } }
  val settingsButton = Button(this).apply {
   text = "Open Android notification access settings"
   setOnClickListener { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }
  }
  val privacy = TextView(this).apply {
   text = "Privacy: no OTPs, UPI PINs, passwords, card details or unrelated app notifications are intentionally processed. This is not a guaranteed bank ledger. You can switch monitoring off here or revoke Android access in Settings."
   textSize = 13f
  }
  setContentView(LinearLayout(this).apply {
   orientation = LinearLayout.VERTICAL
   setPadding(28, 36, 28, 28)
   addView(title); addView(intro); addView(providers); addView(status)
   addView(monitorButton); addView(settingsButton); addView(privacy)
  })
  refreshState()
 }

 override fun onResume() { super.onResume(); if (::status.isInitialized) refreshState() }

 private fun confirmMonitoringChange() {
  val enabling = !prefs.getBoolean(KEY_MONITORING_ENABLED, false)
  val message = if (enabling) {
   "Enable local parsing of notifications from Google Pay, PhonePe and Paytm? Notification Access is a sensitive Android permission. Raw notification text will not be uploaded or stored."
  } else {
   "Pause FINOVA notification monitoring on this device?"
  }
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
  status.text = if (enabled) "Local monitoring preference: ON" else "Local monitoring preference: OFF"
  monitorButton.text = if (enabled) "Pause local monitoring" else "Enable local monitoring"
 }

 companion object { const val KEY_MONITORING_ENABLED = "monitoring_enabled" }
}

package com.finova.companion

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
 override fun onCreate(savedInstanceState: Bundle?) {
  super.onCreate(savedInstanceState)
  val title = TextView(this).apply { text = "FINOVA Companion"; textSize = 26f }
  val copy = TextView(this).apply { text = "Connect payment notifications to FINOVA. Android controls this permission. FINOVA will process supported payment alerts locally. You can revoke access in Android Settings at any time."; textSize = 16f }
  val button = Button(this).apply { text = "Review notification access"; setOnClickListener { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) } }
  setContentView(LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(28,36,28,28); addView(title); addView(copy); addView(button) })
 }
}

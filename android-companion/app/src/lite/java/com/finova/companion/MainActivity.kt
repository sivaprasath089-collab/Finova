package com.finova.companion

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val executor = Executors.newSingleThreadExecutor()
    private lateinit var status: TextView
    private lateinit var email: EditText
    private lateinit var password: EditText

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 40, 32, 28)
        }
        fun label(value: String, size: Float = 16f) = TextView(this).apply {
            text = value
            textSize = size
        }
        root.addView(label("FINOVA Lite", 28f))
        root.addView(label(
            "Your personal finance dashboard, without notification-reading access. " +
            "Use FINOVA to add and manage transactions manually, review budgets and track spending."
        ))
        email = EditText(this).apply {
            hint = "FINOVA account email"
            inputType = 33
        }
        password = EditText(this).apply {
            hint = "FINOVA password"
            inputType = 129
        }
        root.addView(email, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(password, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(Button(this).apply {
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
                            { "Signed in. Open the dashboard to manage your finances." },
                            { "Sign-in failed: ${it.message ?: "Please try again."}" }
                        )
                    }
                }
            }
        })
        status = label("FINOVA account: sign in to sync your account.")
        root.addView(status)
        root.addView(Button(this).apply {
            text = "Open FINOVA dashboard"
            setOnClickListener { startActivity(Intent(this@MainActivity, DashboardActivity::class.java)) }
        })
        root.addView(Button(this).apply {
            text = "Read FINOVA privacy policy"
            setOnClickListener {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(
                    "https://github.com/sivaprasath089-collab/Finova/blob/release/google-play-preparation/PRIVACY.md"
                )))
            }
        })
        root.addView(label(
            "FINOVA Lite does not read notifications, SMS, OTPs or other app content. " +
            "Automatic UPI notification capture is not included. Add transactions manually in the dashboard. " +
            "You can use the full companion separately if it is approved for distribution."
        , 13f))
        setContentView(root)
    }

    override fun onDestroy() {
        executor.shutdown()
        super.onDestroy()
    }

    companion object {
        const val KEY_MONITORING_ENABLED = "monitoring_enabled"
    }
}

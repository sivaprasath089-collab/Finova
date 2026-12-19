package com.finova.companion

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val executor = Executors.newSingleThreadExecutor()
    private lateinit var status: TextView
    private lateinit var email: EditText
    private lateinit var password: EditText
    private lateinit var signInButton: Button

    private val ink = Color.rgb(17, 24, 39)
    private val muted = Color.rgb(117, 128, 145)
    private val accent = Color.rgb(91, 104, 245)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(12, 17, 31)
        window.navigationBarColor = Color.rgb(12, 17, 31)
        window.decorView.systemUiVisibility = 0

        val page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(24), dp(22), dp(24))
            background = gradient(
                intArrayOf(Color.rgb(12, 17, 31), Color.rgb(24, 31, 55)),
                0f
            )
        }
        val scroll = ScrollView(this).apply {
            isFillViewport = true
            addView(page)
        }

        val brandRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val mark = TextView(this).apply {
            text = "F"
            textSize = 25f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            typeface = Typeface.DEFAULT_BOLD
            background = gradient(intArrayOf(Color.rgb(105, 117, 255), Color.rgb(67, 81, 220)), dp(17))
        }
        brandRow.addView(mark, LinearLayout.LayoutParams(dp(52), dp(52)))
        val brandText = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12), 0, 0, 0)
        }
        brandText.addView(text("FINOVA", 19f, Color.WHITE, true))
        brandText.addView(text("PERSONAL FINANCE", 9f, Color.rgb(169, 180, 208), true))
        brandRow.addView(brandText)
        page.addView(brandRow)

        val intro = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(42), 0, dp(25))
        }
        intro.addView(text("Your money,\nyour clarity.", 34f, Color.WHITE, true))
        intro.addView(text(
            "A smarter space to understand your spending, stay on budget and move towards your goals.",
            15f, Color.rgb(183, 192, 211), false
        ).apply { setPadding(0, dp(12), 0, 0) })
        page.addView(intro)

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(24), dp(22), dp(22))
            background = rounded(Color.rgb(250, 251, 255), dp(24))
            elevation = dp(8).toFloat()
        }
        card.addView(text("Welcome back", 24f, ink, true))
        card.addView(text("Sign in to continue to your FINOVA account.", 13f, muted, false).apply {
            setPadding(0, dp(6), 0, dp(22))
        })

        card.addView(fieldLabel("EMAIL ADDRESS"))
        email = input("name@example.com", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS)
        card.addView(email, fieldParams())

        card.addView(fieldLabel("PASSWORD").apply { setPadding(0, dp(18), 0, dp(8)) })
        password = input("Enter your password", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        card.addView(password, fieldParams())

        signInButton = Button(this).apply {
            text = "Sign in securely"
            textSize = 15f
            isAllCaps = false
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.WHITE)
            background = gradient(intArrayOf(Color.rgb(99, 111, 255), Color.rgb(77, 91, 231)), dp(14))
            setPadding(dp(12), dp(7), dp(12), dp(7))
            setOnClickListener { signIn() }
        }
        val buttonParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(54))
        buttonParams.topMargin = dp(22)
        card.addView(signInButton, buttonParams)

        status = text("Your account is protected. Sign in to sync your FINOVA data.", 12f, muted, false).apply {
            gravity = Gravity.CENTER
            setPadding(0, dp(14), 0, 0)
        }
        card.addView(status)
        page.addView(card)

        val dashboardButton = Button(this).apply {
            text = "Open FINOVA dashboard"
            textSize = 14f
            isAllCaps = false
            setTextColor(Color.WHITE)
            background = rounded(Color.rgb(39, 49, 78), dp(14))
            setOnClickListener { startActivity(Intent(this@MainActivity, DashboardActivity::class.java)) }
        }
        val dashboardParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52))
        dashboardParams.topMargin = dp(18)
        page.addView(dashboardButton, dashboardParams)

        val privacy = text(
            "FINOVA LITE  •  PRIVACY FIRST\nThis edition does not read notifications or SMS. " +
                "UPI transactions are added manually. Your sign-in is used only to access your FINOVA account.",
            11f, Color.rgb(165, 176, 199), false
        ).apply {
            gravity = Gravity.CENTER
            setPadding(dp(8), dp(25), dp(8), dp(8))
        }
        page.addView(privacy)

        val policy = TextView(this).apply {
            text = "Read privacy policy"
            textSize = 12f
            gravity = Gravity.CENTER
            setTextColor(Color.rgb(163, 174, 255))
            setPadding(0, dp(8), 0, dp(8))
            setOnClickListener {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(
                    "https://github.com/sivaprasath089-collab/Finova/blob/release/google-play-preparation/PRIVACY.md"
                )))
            }
        }
        page.addView(policy)
        setContentView(scroll)
    }

    private fun signIn() {
        val e = email.text.toString().trim()
        val p = password.text.toString()
        if (e.isBlank() || p.isBlank()) {
            status.text = "Please enter your email and password."
            status.setTextColor(Color.rgb(190, 65, 65))
            return
        }
        signInButton.isEnabled = false
        signInButton.alpha = 0.7f
        status.setTextColor(muted)
        status.text = "Signing in securely…"
        executor.execute {
            val result = runCatching { SupabaseSync.signIn(this@MainActivity, e, p) }
            runOnUiThread {
                password.text.clear()
                signInButton.isEnabled = true
                signInButton.alpha = 1f
                status.text = result.fold(
                    { "Signed in successfully. Your account is ready." },
                    { "Sign-in failed: ${it.message ?: "Please try again."}" }
                )
                status.setTextColor(if (result.isSuccess) Color.rgb(35, 139, 93) else Color.rgb(190, 65, 65))
            }
        }
    }

    private fun input(hintText: String, type: Int) = EditText(this).apply {
        hint = hintText
        inputType = type
        textSize = 14f
        setSingleLine(true)
        setTextColor(ink)
        setHintTextColor(Color.rgb(151, 160, 176))
        background = rounded(Color.rgb(242, 244, 250), dp(12))
        setPadding(dp(14), 0, dp(14), 0)
    }

    private fun fieldLabel(value: String) = text(value, 10f, Color.rgb(91, 103, 126), true).apply {
        setPadding(0, 0, 0, dp(8))
    }

    private fun fieldParams() = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT, dp(52)
    )

    private fun text(value: String, size: Float, color: Int, bold: Boolean) =
        TextView(this).apply {
            text = value
            textSize = size
            setTextColor(color)
            if (bold) typeface = Typeface.DEFAULT_BOLD
        }

    private fun rounded(color: Int, radius: Int) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = radius.toFloat()
    }

    private fun gradient(colors: IntArray, radius: Int) = GradientDrawable(
        GradientDrawable.Orientation.LEFT_RIGHT, colors
    ).apply {
        cornerRadius = radius.toFloat()
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    override fun onDestroy() {
        executor.shutdown()
        super.onDestroy()
    }

    companion object {
        const val KEY_MONITORING_ENABLED = "monitoring_enabled"
    }
}

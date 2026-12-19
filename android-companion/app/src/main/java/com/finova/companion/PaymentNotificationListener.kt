package com.finova.companion

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class PaymentNotificationListener : NotificationListenerService() {
    private val supportedPackages = setOf(
        "com.google.android.apps.nbu.paisa.user",
        "com.phonepe.app",
        "net.one97.paytm",
        // Notification-only fallback sources; no READ_SMS permission is requested.
        "com.google.android.apps.messaging",
        "com.samsung.android.messaging"
    )

    override fun onListenerConnected() {
        super.onListenerConnected()
        SupabaseSync.schedulePending(this)
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (sbn.packageName !in supportedPackages) return
        if (!getSharedPreferences("finova_companion", MODE_PRIVATE)
                .getBoolean(CompanionPrefs.KEY_MONITORING_ENABLED, false)) return

        val extras = sbn.notification.extras
        val title = extras.getCharSequence("android.title")?.toString().orEmpty()
        val body = listOf(
            extras.getCharSequence("android.text")?.toString(),
            extras.getCharSequence("android.bigText")?.toString(),
            extras.getCharSequence("android.subText")?.toString()
        ).filterNotNull().joinToString(" ")
        // The raw text exists only for this local parse and is never persisted or transmitted.
        val parsed = PaymentParser.parse("$title $body") ?: return
        SupabaseSync.queuePayment(
            this, parsed, sbn.packageName, sbn.postTime
        )
    }
}

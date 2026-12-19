package com.finova.companion

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class PaymentNotificationListener : NotificationListenerService() {
 // Initial allowlist only. Expand after provider-specific test fixtures and user-facing selection exist.
 private val supportedPackages = setOf(
  "com.google.android.apps.nbu.paisa.user",
  "com.phonepe.app",
  "net.one97.paytm"
 )

 override fun onNotificationPosted(sbn: StatusBarNotification) {
  if (sbn.packageName !in supportedPackages) return
  val extras = sbn.notification.extras
  val title = extras.getCharSequence("android.title")?.toString().orEmpty()
  val body = extras.getCharSequence("android.text")?.toString().orEmpty()
  // Parsing is local only. Do not log, persist, or transmit the original notification body.
  PaymentParser.parse(title + " " + body) ?: return
 }
}

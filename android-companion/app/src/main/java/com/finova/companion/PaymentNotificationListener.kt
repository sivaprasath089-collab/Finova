package com.finova.companion

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class PaymentNotificationListener : NotificationListenerService() {
 // Deliberately narrow initial provider allowlist; expand only after real notification fixtures are tested.
 private val supportedPackages = setOf(
  "com.google.android.apps.nbu.paisa.user",
  "com.phonepe.app",
  "net.one97.paytm"
 )

 override fun onNotificationPosted(sbn: StatusBarNotification) {
  if (sbn.packageName !in supportedPackages) return
  if (!getSharedPreferences("finova_companion", MODE_PRIVATE)
    .getBoolean(MainActivity.KEY_MONITORING_ENABLED, false)) return
  val extras = sbn.notification.extras
  val title = extras.getCharSequence("android.title")?.toString().orEmpty()
  val body = extras.getCharSequence("android.text")?.toString().orEmpty()
  // Parsing stays on-device. Never log, persist, or transmit the original notification body.
  PaymentParser.parse(title + " " + body) ?: return
 }
}

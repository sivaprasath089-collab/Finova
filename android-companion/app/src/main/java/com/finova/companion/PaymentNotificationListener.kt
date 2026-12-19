package com.finova.companion

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log

class PaymentNotificationListener : NotificationListenerService() {
 override fun onNotificationPosted(sbn: StatusBarNotification) {
  val extras = sbn.notification.extras
  val title = extras.getCharSequence("android.title")?.toString().orEmpty()
  val body = extras.getCharSequence("android.text")?.toString().orEmpty()
  val parsed = PaymentParser.parse(title + " " + body) ?: return
  // Never log merchant, amount, reference IDs, or original notification text.
  Log.i("FinovaCompanion", "Payment-like alert parsed locally: " + parsed.direction)
 }
}

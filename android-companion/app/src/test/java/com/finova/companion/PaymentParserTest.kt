package com.finova.companion

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PaymentParserTest {
 @Test fun parsesExpenseAndCategorisesFoodMerchant() {
  val payment = PaymentParser.parse("Paid Rs. 245.00 to Swiggy via UPI")
  requireNotNull(payment)
  assertEquals("Swiggy", payment.merchant)
  assertEquals(245.0, payment.amount, 0.001)
  assertEquals("expense", payment.direction)
  assertEquals("Food & dining", payment.category)
 }

 @Test fun parsesIncome() {
  val payment = PaymentParser.parse("INR 1,250.50 credited from Acme")
  requireNotNull(payment)
  assertEquals("income", payment.direction)
  assertEquals(1250.50, payment.amount, 0.001)
 }

 @Test fun rejectsOtpAndSensitiveAlerts() {
  assertNull(PaymentParser.parse("Your UPI OTP is 123456"))
  assertNull(PaymentParser.parse("UPI PIN required for payment of Rs. 200"))
 }

 @Test fun leavesUnknownMerchantForReview() {
  val payment = PaymentParser.parse("You paid Rs. 90 to Local Store using UPI")
  requireNotNull(payment)
  assertEquals("Needs review", payment.category)
 }
}

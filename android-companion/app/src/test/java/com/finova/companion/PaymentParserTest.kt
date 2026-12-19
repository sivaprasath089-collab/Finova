package com.finova.companion

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class PaymentParserTest {
    @Test fun parsesExpenseMerchantCategoryAndUtr() {
        val payment = PaymentParser.parse("Paid Rs. 245.00 to Swiggy via UPI Ref No: 412345678901")
        assertNotNull(payment)
        assertEquals("Swiggy", payment!!.merchant)
        assertEquals(245.0, payment.amount, 0.001)
        assertEquals("expense", payment.direction)
        assertEquals("Food & dining", payment.category)
        assertEquals("412345678901", payment.upiTransactionId)
    }

    @Test fun parsesIncomingPayment() {
        val payment = PaymentParser.parse("INR 1,250.50 credited from Acme UPI transaction ID 987654321012")
        assertNotNull(payment)
        assertEquals("income", payment!!.direction)
        assertEquals("Acme", payment.merchant)
        assertEquals("987654321012", payment.upiTransactionId)
    }

    @Test fun rejectsOtpAndSensitiveAlerts() {
        assertNull(PaymentParser.parse("Your UPI OTP is 123456"))
        assertNull(PaymentParser.parse("UPI PIN required for payment of Rs. 200"))
    }

    @Test fun unknownMerchantNeedsReview() {
        val payment = PaymentParser.parse("You paid Rs. 90 to Local Store using UPI")
        assertNotNull(payment)
        assertEquals("Needs review", payment!!.category)
    }

    @Test fun extractsMerchantWithoutReference() {
        val payment = PaymentParser.parse("You have paid ₹89 to Zomato")
        assertNotNull(payment)
        assertEquals("Zomato", payment!!.merchant)
        assertNull(payment.upiTransactionId)
    }
}

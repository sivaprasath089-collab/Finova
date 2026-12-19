package com.finova.companion

data class ParsedPayment(val merchant: String, val amount: Double, val direction: String, val category: String)

object PaymentParser {
 private val amountRegex = Regex("(?:₹|INR|Rs\\.?\\s*)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)", RegexOption.IGNORE_CASE)
 private val paymentWords = listOf("upi", "paid", "payment", "debited", "credited", "received", "sent", "transferred")
 private val debitWords = listOf("paid", "debited", "sent", "transferred", "spent")
 private val creditWords = listOf("credited", "received")

 fun parse(text: String): ParsedPayment? {
  if (text.length > 1200 || paymentWords.none { text.contains(it, ignoreCase = true) }) return null
  if (listOf("otp", "upi pin", "password", "verification code").any { text.contains(it, ignoreCase = true) }) return null
  val rawAmount = amountRegex.find(text)?.groupValues?.getOrNull(1) ?: return null
  val amount = rawAmount.replace(",", "").toDoubleOrNull() ?: return null
  if (amount <= 0.0 || amount > 100000000.0) return null
  val direction = when { debitWords.any { text.contains(it, ignoreCase = true) } -> "expense"; creditWords.any { text.contains(it, ignoreCase = true) } -> "income"; else -> return null }
  val merchant = extractMerchant(text) ?: return null
  return ParsedPayment(merchant, amount, direction, categorize(merchant))
 }

 private fun extractMerchant(text: String): String? {
  val marker = listOf(" to ", " towards ", " at ", " from ").firstOrNull { text.contains(it, ignoreCase = true) } ?: return null
  val start = text.indexOf(marker, ignoreCase = true) + marker.length
  val candidate = text.substring(start).substringBefore(" via ", text.substring(start)).substringBefore(" ref ", text.substring(start)).trim().trimEnd('.', ',', ';')
  return candidate.takeIf { it.length in 2..80 }
 }

 private fun categorize(merchant: String): String {
  val key = merchant.lowercase()
  return when {
   listOf("swiggy", "zomato", "restaurant", "cafe").any { key.contains(it) } -> "Food & dining"
   listOf("amazon", "flipkart", "meesho", "myntra").any { key.contains(it) } -> "Shopping"
   listOf("uber", "ola", "rapido", "metro", "irctc").any { key.contains(it) } -> "Transport"
   listOf("electricity", "tneb", "bescom", "broadband", "recharge").any { key.contains(it) } -> "Bills"
   else -> "Needs review"
  }
 }
}

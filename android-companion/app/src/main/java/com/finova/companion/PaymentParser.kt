package com.finova.companion

data class ParsedPayment(
    val merchant: String,
    val amount: Double,
    val direction: String,
    val category: String,
    val upiTransactionId: String?
)

object PaymentParser {
    private val amountRegex = Regex("(?:₹|INR|Rs\\.?\\s*)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)", RegexOption.IGNORE_CASE)
    private val transactionIdRegex = Regex(
        "(?:upi\\s*(?:transaction|txn)?\\s*(?:id|ref(?:erence)?(?:\\s*(?:no|number|id))?)|utr(?:\\s*(?:no|number))?|txn\\s*id)\\s*[:#-]?\\s*([A-Z0-9-]{8,35})",
        RegexOption.IGNORE_CASE
    )
    private val debitWords = listOf("paid", "debited", "sent", "transferred", "spent", "payment successful")
    private val creditWords = listOf("credited", "received", "deposited")
    private val paymentWords = debitWords + creditWords + listOf("upi", "payment")

    fun parse(text: String): ParsedPayment? {
        if (text.length > 1600 || paymentWords.none { text.contains(it, ignoreCase = true) }) return null
        if (listOf("otp", "upi pin", "password", "verification code", "login code").any { text.contains(it, ignoreCase = true) }) return null
        val rawAmount = amountRegex.find(text)?.groupValues?.getOrNull(1) ?: return null
        val amount = rawAmount.replace(",", "").toDoubleOrNull() ?: return null
        if (amount <= 0.0 || amount > 100000000.0) return null
        val lower = text.lowercase()
        val direction = when {
            creditWords.any { lower.contains(it) } -> "income"
            debitWords.any { lower.contains(it) } -> "expense"
            else -> return null
        }
        val transactionId = transactionIdRegex.find(text)?.groupValues?.getOrNull(1)
            ?.trim('-', ':', '.', ',')
            ?.takeIf { it.length in 8..35 && it.any(Char::isDigit) }
        val merchant = extractMerchant(text) ?: if (transactionId != null || lower.contains("upi")) "Unknown merchant" else return null
        return ParsedPayment(merchant, amount, direction, categorize(merchant), transactionId)
    }

    private fun extractMerchant(text: String): String? {
        val match = Regex("\\b(?:to|towards|at|from)\\s+(.+?)(?=\\s+(?:via|using|on|upi\\s*(?:ref|txn|transaction)|ref(?:erence)?\\s*(?:no|id)|utr)\\b|[.;,]|$)", RegexOption.IGNORE_CASE).find(text)
        val candidate = match?.groupValues?.getOrNull(1)?.trim()?.trim('"', '\'', ' ')
            ?.replace(Regex("\\s{2,}"), " ")
        return candidate?.takeIf { it.length in 2..80 && !it.matches(Regex("[0-9*Xx -]+")) }
    }

    private fun categorize(merchant: String): String {
        val key = merchant.lowercase()
        return when {
            listOf("swiggy", "zomato", "restaurant", "cafe", "food", "dominos", "pizza").any(key::contains) -> "Food & dining"
            listOf("amazon", "flipkart", "meesho", "myntra", "shopping", "reliance retail").any(key::contains) -> "Shopping"
            listOf("uber", "ola", "rapido", "metro", "irctc", "redbus", "petrol", "fuel").any(key::contains) -> "Transport"
            listOf("electricity", "tneb", "bescom", "broadband", "recharge", "airtel", "jio", "water bill").any(key::contains) -> "Bills"
            listOf("hospital", "pharmacy", "medical", "clinic", "apollo").any(key::contains) -> "Health"
            listOf("netflix", "spotify", "prime video", "hotstar").any(key::contains) -> "Entertainment"
            else -> "Needs review"
        }
    }
}

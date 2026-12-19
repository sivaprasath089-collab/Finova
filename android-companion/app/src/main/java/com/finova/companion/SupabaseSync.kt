package com.finova.companion

import android.content.Context
import android.util.Base64
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

object SupabaseSync {
    private const val PREFS = "finova_secure_session"
    private const val QUEUE = "pending_events"
    private const val REVIEW_QUEUE = "pending_review"
    private const val ACCESS = "access_token"
    private const val REFRESH = "refresh_token"

    private fun securePrefs(context: Context) = EncryptedSharedPreferences.create(
        context,
        PREFS,
        MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
    )

    fun hasSession(context: Context): Boolean =
        !securePrefs(context).getString(ACCESS, null).isNullOrBlank()

    @Synchronized fun signOut(context: Context) {
        securePrefs(context).edit().clear().apply()
        context.getSharedPreferences("finova_companion", Context.MODE_PRIVATE)
            .edit().putBoolean(CompanionPrefs.KEY_MONITORING_ENABLED, false).apply()
    }

    fun signIn(context: Context, email: String, password: String) {
        val payload = JSONObject().put("email", email).put("password", password)
        val response = request(
            "${BuildConfig.SUPABASE_URL}/auth/v1/token?grant_type=password",
            "POST", payload.toString(), null
        )
        if (response.code !in 200..299) throw IllegalStateException(errorMessage(response.body))
        val session = JSONObject(response.body)
        securePrefs(context).edit()
            .putString(ACCESS, session.getString("access_token"))
            .putString(REFRESH, session.getString("refresh_token"))
            .apply()
        schedulePending(context)
    }

    @Synchronized fun queuePayment(context: Context, payment: ParsedPayment, provider: String, postTime: Long) {
        if (!hasSession(context)) return
        val timestamp = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }.format(Date(postTime))
        val identity = payment.upiTransactionId?.let { "$provider:upi:$it" }
            ?: listOf(provider, payment.amount.toString(), payment.merchant.lowercase(), postTime.toString()).joinToString("|")
        val dedupe = sha256(identity)
        val event = JSONObject()
            .put("description", payment.merchant)
            .put("merchant_name", payment.merchant)
            .put("upi_transaction_id", payment.upiTransactionId ?: JSONObject.NULL)
            .put("category", payment.category)
            .put("type", payment.direction)
            .put("amount", payment.amount)
            .put("occurred_at", timestamp)
            .put("source", provider)
            .put("dedupe_key", dedupe)

        // Capture locally first. Each item requires explicit user approval before upload.
        val prefs = securePrefs(context)
        val review = runCatching { JSONArray(prefs.getString(REVIEW_QUEUE, "[]")) }.getOrDefault(JSONArray())
        val uploadQueue = runCatching { JSONArray(prefs.getString(QUEUE, "[]")) }.getOrDefault(JSONArray())
        val exists = (0 until review.length()).any { review.optJSONObject(it)?.optString("dedupe_key") == dedupe } ||
            (0 until uploadQueue.length()).any { uploadQueue.optJSONObject(it)?.optString("dedupe_key") == dedupe }
        if (!exists) {
            review.put(event)
            prefs.edit().putString(REVIEW_QUEUE, review.toString()).apply()
        }
    }

    fun pendingReview(context: Context): List<JSONObject> {
        val review = runCatching {
            JSONArray(securePrefs(context).getString(REVIEW_QUEUE, "[]"))
        }.getOrDefault(JSONArray())
        return (0 until review.length()).mapNotNull { review.optJSONObject(it) }
    }

    @Synchronized fun approvePayment(context: Context, dedupeKey: String) {
        val prefs = securePrefs(context)
        val review = runCatching { JSONArray(prefs.getString(REVIEW_QUEUE, "[]")) }.getOrDefault(JSONArray())
        val queue = runCatching { JSONArray(prefs.getString(QUEUE, "[]")) }.getOrDefault(JSONArray())
        val remaining = JSONArray()
        for (i in 0 until review.length()) {
            val item = review.optJSONObject(i) ?: continue
            if (item.optString("dedupe_key") == dedupeKey) queue.put(item) else remaining.put(item)
        }
        prefs.edit().putString(REVIEW_QUEUE, remaining.toString())
            .putString(QUEUE, queue.toString()).apply()
        schedulePending(context)
    }

    @Synchronized fun rejectPayment(context: Context, dedupeKey: String) {
        val prefs = securePrefs(context)
        val review = runCatching { JSONArray(prefs.getString(REVIEW_QUEUE, "[]")) }.getOrDefault(JSONArray())
        val remaining = JSONArray()
        for (i in 0 until review.length()) {
            val item = review.optJSONObject(i) ?: continue
            if (item.optString("dedupe_key") != dedupeKey) remaining.put(item)
        }
        prefs.edit().putString(REVIEW_QUEUE, remaining.toString()).apply()
    }

    fun schedulePending(context: Context) {
        if (!hasSession(context)) return
        val request = OneTimeWorkRequestBuilder<UpiSyncWorker>()
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork("finova-upi-sync", ExistingWorkPolicy.APPEND_OR_REPLACE, request)
    }

    @Synchronized internal fun syncPending(context: Context): Boolean {
        val prefs = securePrefs(context)
        var access = prefs.getString(ACCESS, null) ?: return true
        val queue = runCatching { JSONArray(prefs.getString(QUEUE, "[]")) }.getOrDefault(JSONArray())
        if (queue.length() == 0) return true

        var index = 0
        while (index < queue.length()) {
            val event = queue.optJSONObject(index)
            if (event == null) {
                index++
                continue
            }
            val userId = jwtSubject(access) ?: return false
            val payload = JSONObject(event.toString()).put("user_id", userId)
            var response = request(
                "${BuildConfig.SUPABASE_URL}/rest/v1/transactions?on_conflict=user_id,dedupe_key",
                "POST", payload.toString(), access,
                "resolution=ignore-duplicates,return=minimal"
            )
            if (response.code == 401) {
                access = refreshSession(context) ?: return false
                response = request(
                    "${BuildConfig.SUPABASE_URL}/rest/v1/transactions?on_conflict=user_id,dedupe_key",
                    "POST", payload.toString(), access,
                    "resolution=ignore-duplicates,return=minimal"
                )
            }
            if (response.code !in 200..299) return false
            index++
        }
        prefs.edit().remove(QUEUE).apply()
        return true
    }

    private fun refreshSession(context: Context): String? {
        val prefs = securePrefs(context)
        val refresh = prefs.getString(REFRESH, null) ?: return null
        val response = request(
            "${BuildConfig.SUPABASE_URL}/auth/v1/token?grant_type=refresh_token",
            "POST", JSONObject().put("refresh_token", refresh).toString(), null
        )
        if (response.code !in 200..299) return null
        val session = JSONObject(response.body)
        prefs.edit().putString(ACCESS, session.getString("access_token"))
            .putString(REFRESH, session.getString("refresh_token")).apply()
        return session.getString("access_token")
    }

    private fun jwtSubject(token: String): String? = runCatching {
        val part = token.split(".")[1]
        JSONObject(String(Base64.decode(part, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)))
            .optString("sub").takeIf { it.isNotBlank() }
    }.getOrNull()

    private fun sha256(value: String): String = MessageDigest.getInstance("SHA-256")
        .digest(value.toByteArray()).joinToString("") { "%02x".format(it) }

    private data class HttpResult(val code: Int, val body: String)

    private fun request(url: String, method: String, body: String, token: String?, prefer: String? = null): HttpResult {
        val connection = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 12000
            readTimeout = 12000
            setRequestProperty("apikey", BuildConfig.SUPABASE_ANON_KEY)
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("Accept", "application/json")
            if (token != null) setRequestProperty("Authorization", "Bearer $token")
            if (prefer != null) setRequestProperty("Prefer", prefer)
            doOutput = true
        }
        return try {
            connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            HttpResult(code, stream?.bufferedReader()?.use { it.readText() }.orEmpty())
        } finally {
            connection.disconnect()
        }
    }

    private fun errorMessage(body: String): String = runCatching {
        val json = JSONObject(body)
        json.optString("msg").ifBlank { json.optString("message") }.ifBlank { "Authentication was rejected." }
    }.getOrDefault("Authentication was rejected.")

    class UpiSyncWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
        override fun doWork(): Result =
            if (syncPending(applicationContext)) Result.success() else Result.retry()
    }
}

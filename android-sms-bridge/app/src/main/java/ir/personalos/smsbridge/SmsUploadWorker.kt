package ir.personalos.smsbridge

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/**
 * ارسال پیامک به سرور با WorkManager:
 * فقط وقتی اینترنت وصل است (NetworkType.CONNECTED) و با backoff نمایی در صورت خطا.
 *
 * بدنه دقیقاً مطابق src/app/api/v1/agent/sms/ingest/route.ts است:
 *   { "text": "...", "sender": "...", "receivedAt": "2026-12-27T08:00:00.000Z" }
 * و کلید در هدر x-api-key فرستاده می‌شود (Scope لازم: finance:write).
 */
class SmsUploadWorker(context: Context, params: WorkerParameters) : Worker(context, params) {

    override fun doWork(): Result {
        val text = inputData.getString(KEY_TEXT) ?: return Result.failure()
        val sender = inputData.getString(KEY_SENDER)
        val receivedAt = inputData.getString(KEY_RECEIVED_AT)

        val url = Prefs.ingestUrl(applicationContext)
        val apiKey = Prefs.getApiKey(applicationContext)
        if (url.isBlank() || apiKey.isBlank()) return Result.failure()

        return try {
            val code = postSms(url, apiKey, text, sender, receivedAt)
            when {
                // 201 پردازش شد، 202 ذخیره و نیازمند بررسی — هر دو یعنی سرور گرفت
                code in 200..299 -> Result.success()
                code >= 500 -> Result.retry()
                else -> Result.failure() // مثلاً 401 کلید اشتباه؛ تلاش دوباره فایده ندارد
            }
        } catch (e: IOException) {
            Result.retry()
        }
    }

    companion object {
        const val KEY_TEXT = "text"
        const val KEY_SENDER = "sender"
        const val KEY_RECEIVED_AT = "receivedAt"

        fun enqueue(context: Context, text: String, sender: String?, receivedAtIso: String) {
            val request = OneTimeWorkRequestBuilder<SmsUploadWorker>()
                .setInputData(
                    workDataOf(
                        KEY_TEXT to text,
                        KEY_SENDER to sender,
                        KEY_RECEIVED_AT to receivedAtIso,
                    ),
                )
                .setConstraints(
                    Constraints.Builder()
                        .setRequiredNetworkType(NetworkType.CONNECTED)
                        .build(),
                )
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
                .addTag("sms-upload")
                .build()
            WorkManager.getInstance(context).enqueue(request)
        }

        /** POST همگام؛ برای تست اتصال در صفحه تنظیمات هم استفاده می‌شود. */
        fun postSms(
            url: String,
            apiKey: String,
            text: String,
            sender: String?,
            receivedAtIso: String?,
            balanceOnly: Boolean = false,
        ): Int {
            val body = JSONObject().apply {
                put("text", text)
                if (!sender.isNullOrBlank()) put("sender", sender)
                if (!receivedAtIso.isNullOrBlank()) put("receivedAt", receivedAtIso)
                if (balanceOnly) put("balanceOnly", true)
            }
            val connection = (URL(url).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15_000
                readTimeout = 15_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                setRequestProperty("x-api-key", apiKey)
            }
            connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val code = connection.responseCode
            connection.disconnect()
            return code
        }
    }
}

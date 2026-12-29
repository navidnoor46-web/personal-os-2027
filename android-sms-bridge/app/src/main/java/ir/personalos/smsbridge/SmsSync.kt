package ir.personalos.smsbridge

import android.content.Context
import android.net.Uri
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.time.Instant
import java.util.concurrent.TimeUnit

data class InboxSms(val sender: String?, val text: String, val dateMs: Long)

/** خواندن صندوق پیامک برای پیدا کردن پیامک‌های بانکی جاافتاده. */
object SmsSync {
    private val BANK_HINTS = listOf(
        "بانک", "مانده", "موجودی", "واریز", "برداشت", "بلوبانک",
        "Bank", "bank", "Pasargad", "Mellat", "Melli", "Sepah", "Blu"
    )

    fun recentInbox(context: Context, limit: Int = 50): List<InboxSms> {
        val out = mutableListOf<InboxSms>()
        try {
            context.contentResolver.query(
                Uri.parse("content://sms/inbox"),
                arrayOf("address", "body", "date"), null, null, "date DESC"
            )?.use { c ->
                while (c.moveToNext() && out.size < limit) {
                    out.add(InboxSms(c.getString(0), c.getString(1) ?: "", c.getLong(2)))
                }
            }
        } catch (e: Exception) { /* بدون مجوز READ_SMS */ }
        return out
    }

    fun isBankSms(context: Context, sms: InboxSms): Boolean {
        val haystack = "${sms.sender ?: ""} ${sms.text}"
        val allowlist = Prefs.getAllowlist(context)
        if (allowlist.isNotEmpty()) return allowlist.any { haystack.contains(it, ignoreCase = true) }
        return BANK_HINTS.any { haystack.contains(it, ignoreCase = true) }
    }

    /** پیامک‌های بانکی اخیر که هنوز ارسال نشده‌اند را می‌فرستد؛ تعداد ارسال‌شده را برمی‌گرداند. */
    fun syncMissed(context: Context): Int {
        if (!Prefs.isEnabled(context)) return 0
        val url = Prefs.ingestUrl(context)
        val apiKey = Prefs.getApiKey(context)
        if (url.isBlank() || apiKey.isBlank()) return 0
        var sent = 0
        for (sms in recentInbox(context).reversed()) {
            if (!isBankSms(context, sms)) continue
            val hash = Prefs.smsHash(sms.sender, sms.text, sms.dateMs)
            if (Prefs.isSent(context, hash)) continue
            try {
                val code = SmsUploadWorker.postSms(
                    url, apiKey, sms.text, sms.sender,
                    Instant.ofEpochMilli(sms.dateMs).toString()
                )
                if (code in 200..299) { Prefs.markSent(context, hash); sent++ }
            } catch (e: Exception) { /* دفعه بعد دوباره تلاش می‌شود */ }
        }
        return sent
    }

    /** آخرین پیامک بانکی را فقط برای بروزرسانی موجودی می‌فرستد (بدون ثبت تراکنش). */
    fun syncLatestBalance(context: Context): String {
        val latest = recentInbox(context).firstOrNull { isBankSms(context, it) }
            ?: return "پیامک بانکی در صندوق پیدا نشد ❌"
        val code = SmsUploadWorker.postSms(
            Prefs.ingestUrl(context), Prefs.getApiKey(context),
            latest.text, latest.sender,
            Instant.ofEpochMilli(latest.dateMs).toString(),
            balanceOnly = true
        )
        return if (code in 200..299) "موجودی با آخرین پیامک بانکی بروز شد ✅"
        else "سرور پاسخ $code داد ❌"
    }
}

/** چک دوره‌ای هر ۱۵ دقیقه برای پیامک جاافتاده. */
class SmsSyncWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        SmsSync.syncMissed(applicationContext)
        return Result.success()
    }

    companion object {
        fun schedule(context: Context) {
            val request = PeriodicWorkRequestBuilder<SmsSyncWorker>(15, TimeUnit.MINUTES)
                .setConstraints(
                    Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
                )
                .build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                "sms-missed-sync", ExistingPeriodicWorkPolicy.KEEP, request
            )
        }
    }
}

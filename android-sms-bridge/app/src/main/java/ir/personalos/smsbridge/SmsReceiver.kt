package ir.personalos.smsbridge

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import java.time.Instant

/**
 * دریافت پیامک بانکی و سپردن آن به WorkManager.
 * اگر اینترنت قطع باشد، WorkManager بعد از وصل شدن خودکار ارسال می‌کند.
 */
class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        if (!Prefs.isEnabled(context)) return
        if (Prefs.getServerUrl(context).isBlank() || Prefs.getApiKey(context).isBlank()) return

        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
        if (messages.isEmpty()) return

        val sender = messages.firstOrNull()?.originatingAddress
        val text = messages.joinToString("") { it.messageBody ?: "" }.trim()
        if (text.isEmpty()) return

        // فیلتر سرشماره/کلمات مجاز؛ اگر خالی باشد همه پیامک‌ها ارسال می‌شوند.
        val allowlist = Prefs.getAllowlist(context)
        if (allowlist.isNotEmpty()) {
            val haystack = "${sender ?: ""} $text"
            val allowed = allowlist.any { haystack.contains(it, ignoreCase = true) }
            if (!allowed) return
        }

        val receivedAt = Instant.ofEpochMilli(messages.first().timestampMillis).toString()
        // ارسال فوری همون لحظه دریافت پیامک؛ اگه نشد، WorkManager بعداً تلاش می‌کنه
        val pending = goAsync()
        val appContext = context.applicationContext
        Thread {
            try {
                val code = SmsUploadWorker.postSms(
                    Prefs.ingestUrl(appContext), Prefs.getApiKey(appContext), text, sender, receivedAt
                )
                if (code in 200..299) {
                    Prefs.markSent(appContext, Prefs.smsHash(sender, text, messages.first().timestampMillis))
                } else SmsUploadWorker.enqueue(appContext, text, sender, receivedAt)
            } catch (e: Exception) {
                SmsUploadWorker.enqueue(appContext, text, sender, receivedAt)
            } finally {
                pending.finish()
            }
        }.start()
    }
}

package ir.personalos.smsbridge

import android.content.Context
import android.content.SharedPreferences

/** تنظیمات پل پیامک؛ کلید API فقط روی خود گوشی نگه داشته می‌شود. */
object Prefs {
    private const val NAME = "sms_bridge"

    private fun prefs(context: Context): SharedPreferences =
        context.getSharedPreferences(NAME, Context.MODE_PRIVATE)

    fun getServerUrl(context: Context): String =
        prefs(context).getString("server_url", "") ?: ""

    fun getApiKey(context: Context): String =
        prefs(context).getString("api_key", "") ?: ""

    fun getAllowlist(context: Context): List<String> =
        (prefs(context).getString("allowlist", "") ?: "")
            .split(",")
            .map { it.trim() }
            .filter { it.isNotEmpty() }

    fun isEnabled(context: Context): Boolean =
        prefs(context).getBoolean("enabled", true)

    fun save(
        context: Context,
        serverUrl: String,
        apiKey: String,
        allowlist: String,
        enabled: Boolean,
    ) {
        prefs(context).edit()
            .putString("server_url", serverUrl.trim().trimEnd('/'))
            .putString("api_key", apiKey.trim())
            .putString("allowlist", allowlist.trim())
            .putBoolean("enabled", enabled)
            .apply()
    }

    /**
     * آدرس کامل اندپوینت دریافت پیامک.
     * کاربر می‌تواند آدرس پایه سرور (https://your-domain.ir) یا آدرس کامل را وارد کند.
     */
    fun smsHash(sender: String?, text: String, dateMs: Long): String =
        (sender ?: "") + "|" + dateMs + "|" + text.hashCode()

    fun isSent(context: Context, hash: String): Boolean =
        (prefs(context).getStringSet("sent_hashes", emptySet()) ?: emptySet()).contains(hash)

    fun markSent(context: Context, hash: String) {
        val set = HashSet(prefs(context).getStringSet("sent_hashes", emptySet()) ?: emptySet())
        set.add(hash)
        val trimmed = if (set.size > 500) set.toList().takeLast(500).toSet() else set
        prefs(context).edit().putStringSet("sent_hashes", trimmed).apply()
    }

    fun ingestUrl(context: Context): String {
        val base = getServerUrl(context).trimEnd('/')
        return if (base.endsWith("/api/v1/agent/sms/ingest")) base
        else "$base/api/v1/agent/sms/ingest"
    }
}

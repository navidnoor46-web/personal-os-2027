package ir.personalos.smsbridge

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import java.time.Instant
import kotlin.concurrent.thread

/**
 * صفحه تنظیمات پل پیامک:
 * آدرس سرور، کلید x-api-key (با Scope ‏finance:write)، سرشماره‌های مجاز و تست اتصال.
 * پیامک‌ها به POST /api/v1/agent/sms/ingest فرستاده می‌شوند.
 */
class MainActivity : Activity() {

    private lateinit var serverInput: EditText
    private lateinit var apiKeyInput: EditText
    private lateinit var allowlistInput: EditText
    private lateinit var enabledSwitch: Switch
    private lateinit var statusText: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestRuntimePermissions()
        requestBatteryExemption()
        SmsSyncWorker.schedule(this)
        setContentView(buildUi())
        loadSettings()
    }

    private fun requestRuntimePermissions() {
        val needed = mutableListOf(Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            needed.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        val missing = needed.filter {
            checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isNotEmpty()) requestPermissions(missing.toTypedArray(), 1001)
    }

    private fun requestBatteryExemption() {
        val pm = getSystemService(POWER_SERVICE) as PowerManager
        if (!pm.isIgnoringBatteryOptimizations(packageName)) {
            try {
                startActivity(
                    Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
                        .setData(Uri.parse("package:$packageName"))
                )
            } catch (e: Exception) { /* بعضی گوشی‌ها این صفحه را ندارند */ }
        }
    }

    private fun label(text: String): TextView = TextView(this).apply {
        this.text = text
        setTextColor(Color.parseColor("#A1A1AA"))
        textSize = 13f
        setPadding(0, 28, 0, 6)
    }

    private fun input(hint: String, ltr: Boolean = false, password: Boolean = false): EditText =
        EditText(this).apply {
            this.hint = hint
            setTextColor(Color.WHITE)
            setHintTextColor(Color.parseColor("#52525B"))
            setBackgroundColor(Color.parseColor("#18181B"))
            setPadding(28, 24, 28, 24)
            if (ltr) {
                gravity = Gravity.START
                textDirection = android.view.View.TEXT_DIRECTION_LTR
            }
            inputType = when {
                password -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
                ltr -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
                else -> InputType.TYPE_CLASS_TEXT
            }
        }

    private fun buildUi(): ScrollView {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 64, 48, 64)
            setBackgroundColor(Color.parseColor("#09090B"))
            layoutDirection = android.view.View.LAYOUT_DIRECTION_RTL
        }

        root.addView(TextView(this).apply {
            text = "پل پیامک بانکی 📩"
            setTextColor(Color.WHITE)
            textSize = 24f
            typeface = android.graphics.Typeface.DEFAULT_BOLD
        })
        root.addView(TextView(this).apply {
            text = "پیامک‌های بانکی این گوشی خودکار به سیستم عامل شخصی‌ات فرستاده می‌شن؛ " +
                "اگر اینترنت قطع بود، بعد از وصل شدن ارسال می‌شن."
            setTextColor(Color.parseColor("#A1A1AA"))
            textSize = 14f
            setPadding(0, 12, 0, 8)
        })

        root.addView(label("آدرس سرور (مسیر نهایی: /api/v1/agent/sms/ingest)"))
        serverInput = input("https://your-domain.ir", ltr = true)
        root.addView(serverInput)

        root.addView(label("کلید ایجنت (x-api-key با دسترسی finance:write)"))
        apiKeyInput = input("agent_...", ltr = true, password = true)
        root.addView(apiKeyInput)

        root.addView(label("سرشماره‌ها/کلمات مجاز بانک‌ها (با کاما جدا کن؛ خالی = همه)"))
        allowlistInput = input("BankMellat, ملت, بلوبانک, 983000")
        root.addView(allowlistInput)

        enabledSwitch = Switch(this).apply {
            text = "پل پیامک فعال باشد"
            setTextColor(Color.WHITE)
            textSize = 16f
            setPadding(0, 36, 0, 8)
        }
        root.addView(enabledSwitch)

        root.addView(Button(this).apply {
            text = "ذخیره تنظیمات"
            setBackgroundColor(Color.parseColor("#22C55E"))
            setTextColor(Color.parseColor("#052E16"))
            setOnClickListener { saveSettings() }
        })

        root.addView(Button(this).apply {
            text = "تست اتصال"
            setBackgroundColor(Color.parseColor("#0EA5E9"))
            setTextColor(Color.parseColor("#082F49"))
            setOnClickListener { testConnection() }
        })

        root.addView(Button(this).apply {
            text = "بروزرسانی موجودی با آخرین پیامک بانکی"
            setBackgroundColor(Color.parseColor("#F59E0B"))
            setTextColor(Color.parseColor("#451A03"))
            setOnClickListener { syncBalance() }
        })

        root.addView(Button(this).apply {
            text = "چک کردن پیامک‌های جاافتاده"
            setBackgroundColor(Color.parseColor("#A855F7"))
            setTextColor(Color.WHITE)
            setOnClickListener { syncMissedNow() }
        })

        statusText = TextView(this).apply {
            setTextColor(Color.parseColor("#D4D4D8"))
            textSize = 14f
            setPadding(0, 28, 0, 0)
        }
        root.addView(statusText)

        return ScrollView(this).apply { addView(root) }
    }

    private fun loadSettings() {
        serverInput.setText(Prefs.getServerUrl(this))
        apiKeyInput.setText(Prefs.getApiKey(this))
        allowlistInput.setText(Prefs.getAllowlist(this).joinToString(", "))
        enabledSwitch.isChecked = Prefs.isEnabled(this)
    }

    private fun saveSettings() {
        Prefs.save(
            this,
            serverInput.text.toString(),
            apiKeyInput.text.toString(),
            allowlistInput.text.toString(),
            enabledSwitch.isChecked,
        )
        Toast.makeText(this, "تنظیمات ذخیره شد ✅", Toast.LENGTH_SHORT).show()
        statusText.text = "مقصد ارسال:\n${Prefs.ingestUrl(this)}"
    }

    /**
     * تست اتصال با همان قالب واقعی اندپوینت:
     * POST {text, sender, receivedAt} با هدر x-api-key.
     * پاسخ 202 یعنی سرور و کلید درست‌اند (پیامک تست در «نیازمند بررسی» می‌نشیند و قابل حذف است).
     */
    private fun syncBalance() {
        saveSettings()
        statusText.text = "در حال بروزرسانی موجودی…"
        thread {
            val message = try { SmsSync.syncLatestBalance(this) }
            catch (e: Exception) { "نشد ❌\n${e.message}" }
            runOnUiThread { statusText.text = message }
        }
    }

    private fun syncMissedNow() {
        saveSettings()
        statusText.text = "در حال چک کردن پیامک‌های جاافتاده…"
        thread {
            val message = try {
                val n = SmsSync.syncMissed(this)
                if (n > 0) "$n پیامک جاافتاده ارسال شد ✅" else "پیامک جاافتاده‌ای نبود ✓"
            } catch (e: Exception) { "نشد ❌\n${e.message}" }
            runOnUiThread { statusText.text = message }
        }
    }

    private fun testConnection() {
        saveSettings()
        statusText.text = "در حال تست اتصال…"
        val url = Prefs.ingestUrl(this)
        val apiKey = Prefs.getApiKey(this)
        thread {
            val message = try {
                val code = SmsUploadWorker.postSms(
                    url = url,
                    apiKey = apiKey,
                    text = "تست اتصال پل پیامک سیستم عامل شخصی",
                    sender = "SMS-Bridge-Test",
                    receivedAtIso = Instant.now().toString(),
                )
                when (code) {
                    201, 202 -> "اتصال موفق ✅ (کد $code)\nپیامک تست در بخش «پیامک‌های نیازمند بررسی» حسابداری دیده می‌شود."
                    401, 403 -> "کلید رد شد ❌ (کد $code)\nکلید ایجنت و دسترسی finance:write را چک کن."
                    else -> "پاسخ غیرمنتظره از سرور: کد $code"
                }
            } catch (e: Exception) {
                "اتصال برقرار نشد ❌\n${e.message}"
            }
            runOnUiThread { statusText.text = message }
        }
    }
}

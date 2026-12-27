# پل پیامک اندروید 📩

اپ سبک Kotlin (Min SDK 26) که پیامک‌های بانکی گوشی را به سیستم عامل شخصی می‌فرستد:

```
POST {server}/api/v1/agent/sms/ingest
Header: x-api-key: agent_...
Body:   { "text": "...", "sender": "...", "receivedAt": "2026-12-27T08:00:00.000Z" }
```

- مجوزها: `RECEIVE_SMS` و `POST_NOTIFICATIONS` در زمان اجرا، `INTERNET` در مانیفست.
- ارسال با WorkManager و شرط `NetworkType.CONNECTED` + backoff نمایی؛ اگر هنگام رسیدن پیامک اینترنت قطع بود، بعد از وصل شدن خودکار ارسال می‌شود.
- در صفحه تنظیمات: آدرس سرور، کلید ایجنت (با Scope ‏`finance:write`)، سرشماره‌ها/کلمات مجاز (جداشده با کاما) و دکمه «تست اتصال».

## گرفتن APK بدون Android Studio

با هر پوش روی `main` که این پوشه را تغییر دهد، ورکفلوی GitHub Actions
(`.github/workflows/build-apk.yml`) APK را می‌سازد و به‌عنوان Artifact با نام
`sms-bridge-apk` آپلود می‌کند: در گیت‌هاب → تب Actions → آخرین اجرا → Artifacts.

APK دیباگ است و برای نصب روی گوشی خودت کافی است (نصب از منابع ناشناس را فعال کن).
برای انتشار عمومی باید با keystore شخصی امضا شود؛ فایل‌های keystore در `.gitignore` هستند و هرگز پوش نمی‌شوند.

# سیستم عامل شخصی ۲۰۲۷ — برنامه‌ریز پروژه‌محور و آماده ایجنت

PWA خودمیزبان فارسی/RTL با اولویت: **پروژه‌ها و انگیزه بصری ← برنامه‌ریزی ← اتوماسیون ایجنت‌ها**.
حسابداری و فیتنس زیرماژول‌های ثانویه‌اند.

## وضعیت فازها
- [x] **فاز ۱ — زیرساخت و اسکیما**: Next.js (App Router, TypeScript) + Tailwind + Prisma/PostgreSQL 16 + Docker Compose + سید داده
- [x] فاز ۲ — داشبورد انگیزشی و پروژه‌های نامحدود (احراز هویت OWNER/PARTNER)
- [x] فاز ۳ — برنامه‌ریز روزانه/هفتگی/ماهانه + API ایجنت‌ها (`/api/v1/agent/*`) + وب‌هوک + فید فعالیت
- [ ] فاز ۴ — حسابداری سبک (پیامک بانکی، اقساط، طلا/نقره/مس/کریپتو) + فیتنس
- [ ] فاز ۵ — PWA، Nginx/SSL پروداکشن، اپ اندروید پل پیامک + GitHub Actions

## اجرای سریع با Docker (پیشنهادی)
```bash
cp .env.example .env
# داخل .env حتماً POSTGRES_PASSWORD و JWT_SECRET و رمزهای سید را عوض کن
docker compose up -d db
docker compose run --rm app npx prisma migrate deploy
docker compose run --rm app npm run db:seed
docker compose up -d app
```
> مایگریشن اولیه (`prisma/migrations/20261227000000_init`) از قبل ساخته شده است.
> اگر دانلود موتور Prisma هنگام `npm install` قطع شد، با آینه نصب کن:
> `PRISMA_ENGINES_MIRROR=https://registry.npmmirror.com/-/binary/prisma npm install`

روی سرور ایران (آروان‌کلاد) اگر پول ایمیج کند بود:
```bash
export NODE_IMAGE=docker.arvancloud.ir/library/node:22-alpine
export POSTGRES_IMAGE=docker.arvancloud.ir/library/postgres:16-alpine
docker compose up -d --build
```

## اجرای لوکال برای توسعه
```bash
cp .env.example .env   # DATABASE_URL لوکال را فعال کن
npm install
npx prisma validate
npx prisma migrate dev --name init
npm run db:seed
npm run dev            # http://localhost:3000
```

## داده سید
- ۲ کاربر: `OWNER` (نوید) و `PARTNER` (همسر) — رمزها از `.env` خوانده می‌شوند.
- ۳ پروژه شروع: دامداری داشتی پرتولید، فروشگاه ایوسا، کانال‌های اتومات تلگرام (با قدم‌های وزن‌دار)
- ۱ پروژه خصوصی مطالعه برای Partner + چند کار نمونه (از جمله MUST_DO)
- ۱ کلید تست ایجنت (`SEED_AGENT_KEY`) — فقط هش آن در دیتابیس ذخیره می‌شود؛ قبل از پروداکشن حذفش کن.

## قوانین ثابت پروژه
- UI صددرصد فارسی، `dir="rtl"`، فونت وزیرمتن، دارک‌مود پیش‌فرض.
- تاریخ شمسی اصلی + میلادی فرعی؛ ذخیره زمان در دیتابیس به‌صورت UTC.
- مبالغ مالی/کریپتو با `Decimal` (هرگز Float) و نمایش با جداکننده هزارگان.
- پروژه‌ها نامحدودند؛ پیشرفت هر پروژه وزن‌دار است: `(وزن قدم‌های انجام‌شده / وزن کل) × ۱۰۰`.
- API ایجنت‌ها از فاز ۳: کلیدهای محدود به Scope، لاگ فعالیت، وب‌هوک و `openapi.json`.

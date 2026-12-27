# سیستم عامل شخصی ۲۰۲۷ — برنامه‌ریز پروژه‌محور و آماده ایجنت

PWA خودمیزبان فارسی/RTL با اولویت: **پروژه‌ها و انگیزه بصری ← برنامه‌ریزی ← اتوماسیون ایجنت‌ها**.
حسابداری و فیتنس زیرماژول‌های ثانویه‌اند.

## وضعیت فازها
- [x] **فاز ۱ — زیرساخت و اسکیما**: Next.js (App Router, TypeScript) + Tailwind + Prisma/PostgreSQL 16 + Docker Compose + سید داده
- [x] فاز ۲ — داشبورد انگیزشی و پروژه‌های نامحدود (احراز هویت OWNER/PARTNER)
- [x] فاز ۳ — برنامه‌ریز روزانه/هفتگی/ماهانه + API ایجنت‌ها (`/api/v1/agent/*`) + وب‌هوک + فید فعالیت
- [x] فاز ۴ — حسابداری سبک (پیامک بانکی، اقساط، طلا/نقره/مس/کریپتو) + فیتنس
- [x] فاز ۵ — PWA، Nginx/SSL پروداکشن، اپ اندروید پل پیامک + GitHub Actions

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

## چک‌لیست دیپلوی گام‌به‌گام روی اوبونتو آروان‌کلاد ✅

### ۱) آماده‌سازی سرور و میرور Docker آروان
```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2 nginx certbot python3-certbot-nginx git
sudo systemctl enable --now docker

# میرور رجیستری آروان‌کلاد برای پول سریع‌تر ایمیج‌ها
sudo mkdir -p /etc/docker
cat <<'JSON' | sudo tee /etc/docker/daemon.json
{ "registry-mirrors": ["https://docker.arvancloud.ir"] }
JSON
sudo systemctl restart docker
```

### ۲) گرفتن کد و ساخت `.env` واقعی
```bash
git clone https://github.com/navidnoor46-web/personal-os-2027.git
cd personal-os-2027
cp .env.example .env
nano .env   # حتماً عوض کن: POSTGRES_PASSWORD، JWT_SECRET (حداقل ۳۲ کاراکتر)، رمزهای سید
```
در `.env` روی سرور ایران این‌ها را هم فعال کن:
```bash
NODE_IMAGE=docker.arvancloud.ir/library/node:22-alpine
POSTGRES_IMAGE=docker.arvancloud.ir/library/postgres:16-alpine
```

### ۳) بالا آوردن دیتابیس و اپ
```bash
docker compose up -d --build
docker compose ps            # هر دو سرویس باید healthy باشند
curl http://127.0.0.1:3000/api/health
```

### ۴) مایگریشن و سید (فقط بار اول)
```bash
docker compose exec app npx prisma migrate deploy
docker compose exec app npm run db:seed
```
> اگر `npx` داخل کانتینر پروداکشن در دسترس نبود، مایگریشن را از روی هاست با
> `DATABASE_URL=postgresql://personal_os:<password>@127.0.0.1:5432/personal_os` اجرا کن.

### ۵) حذف کلید تست ایجنت و امن‌سازی
- وارد اپ شو، از «اتوماسیون و ایجنت‌ها» کلید تست سید (`SEED_AGENT_KEY`) را **حذف** کن و برای هر ایجنت کلید جدا با Scope محدود بساز.
- برای پل پیامک اندروید یک کلید با Scope ‏`finance:write` بساز.
- رمزهای پیش‌فرض سید را اگر عوض نکرده‌ای، همین حالا عوض کن.

### ۶) Nginx و SSL
```bash
sudo cp deploy/nginx/personal-os.conf /etc/nginx/sites-available/personal-os
sudo sed -i 's/your-domain.ir/دامنه-تو.ir/g' /etc/nginx/sites-available/personal-os
sudo ln -s /etc/nginx/sites-available/personal-os /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d دامنه-تو.ir   # گواهی Let's Encrypt + تمدید خودکار
```

### ۷) نصب PWA و پل پیامک
- با موبایل دامنه را باز کن و «Add to Home Screen / نصب اپ» را بزن (اندروید و iOS Safari).
- APK پل پیامک را از GitHub → Actions → Artifact ‏`sms-bridge-apk` بگیر، نصب کن،
  آدرس سرور و کلید `finance:write` را وارد و «تست اتصال» را بزن.

### به‌روزرسانی بعدی
```bash
git pull
docker compose up -d --build
docker compose exec app npx prisma migrate deploy
```

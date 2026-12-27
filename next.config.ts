import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  compress: true,
  experimental: {
    // فقط آیکن‌های استفاده‌شده از lucide وارد باندل شوند تا JS صفحه‌ها سبک‌تر شود.
    optimizePackageImports: ["lucide-react"],
    // کش روتر کلاینت: برگشت به صفحه‌های قبلی فوری از کش باشد؛
    // بعد از اکشن‌های تغییردهنده، revalidatePath سمت سرور داده را تازه می‌کند.
    staleTimes: { dynamic: 30, static: 180 },
  },
  async headers() {
    const immutable = [
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
    ];
    return [
      // فایل‌های ثابت: کش بلندمدت تا جابه‌جایی بین صفحه‌ها دوباره دانلود نشوند.
      { source: "/_next/static/:path*", headers: immutable },
      { source: "/fonts/:path*", headers: immutable },
      { source: "/icons/:path*", headers: immutable },
    ];
  },
};

export default nextConfig;

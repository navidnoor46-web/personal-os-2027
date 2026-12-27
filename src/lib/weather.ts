/** آب‌وهوای شهر (پیش‌فرض کاشمر) از Open-Meteo ـ رایگان، بدون کلید، کش ۳۰ دقیقه‌ای.
 * شهر با WEATHER_CITY_NAME / WEATHER_LAT / WEATHER_LON قابل تغییر است.
 * هر خطایی بی‌صدا null برمی‌گرداند تا صفحه خانه نشکند. */

export type WeatherInfo = {
  city: string;
  temp: number;
  label: string;
  emoji: string;
  tomorrowTemp: number | null;
  tomorrowLabel: string | null;
  tomorrowEmoji: string | null;
};

const CODE_LABEL: Record<number, { label: string; emoji: string }> = {
  0: { label: "صاف", emoji: "☀️" },
  1: { label: "تقریباً صاف", emoji: "🌤️" },
  2: { label: "نیمه‌ابری", emoji: "⛅" },
  3: { label: "ابری", emoji: "☁️" },
  45: { label: "مه‌آلود", emoji: "🌫️" },
  48: { label: "مه‌آلود", emoji: "🌫️" },
  51: { label: "باران نم‌نم", emoji: "🌦️" },
  53: { label: "باران نم‌نم", emoji: "🌦️" },
  55: { label: "باران نم‌نم", emoji: "🌦️" },
  56: { label: "باران یخ‌زده", emoji: "🌧️" },
  57: { label: "باران یخ‌زده", emoji: "🌧️" },
  61: { label: "بارانی", emoji: "🌧️" },
  63: { label: "بارانی", emoji: "🌧️" },
  65: { label: "باران شدید", emoji: "🌧️" },
  66: { label: "باران یخ‌زده", emoji: "🌧️" },
  67: { label: "باران یخ‌زده", emoji: "🌧️" },
  71: { label: "برفی", emoji: "🌨️" },
  73: { label: "برفی", emoji: "🌨️" },
  75: { label: "برف شدید", emoji: "❄️" },
  77: { label: "برفی", emoji: "🌨️" },
  80: { label: "رگبار", emoji: "🌦️" },
  81: { label: "رگبار", emoji: "🌧️" },
  82: { label: "رگبار شدید", emoji: "⛈️" },
  85: { label: "رگبار برف", emoji: "🌨️" },
  86: { label: "رگبار برف", emoji: "🌨️" },
  95: { label: "رعدوبرق", emoji: "⛈️" },
  96: { label: "رعدوبرق و تگرگ", emoji: "⛈️" },
  99: { label: "رعدوبرق و تگرگ", emoji: "⛈️" },
};

function describe(code: unknown): { label: string; emoji: string } {
  return CODE_LABEL[Number(code)] ?? { label: "نامشخص", emoji: "🌡️" };
}

export async function getWeather(): Promise<WeatherInfo | null> {
  const city = process.env.WEATHER_CITY_NAME?.trim() || "کاشمر";
  const lat = process.env.WEATHER_LAT?.trim() || "35.2357";
  const lon = process.env.WEATHER_LON?.trim() || "58.4679";
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
      `&longitude=${encodeURIComponent(lon)}` +
      `&current=temperature_2m,weather_code` +
      `&daily=temperature_2m_max,weather_code&forecast_days=2&timezone=Asia%2FTehran`;
    const res = await fetch(url, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
      daily?: { temperature_2m_max?: number[]; weather_code?: number[] };
    };
    const temp = data.current?.temperature_2m;
    if (typeof temp !== "number") return null;
    const now = describe(data.current?.weather_code);
    const tomorrowTempRaw = data.daily?.temperature_2m_max?.[1];
    const tomorrow =
      typeof tomorrowTempRaw === "number" ? describe(data.daily?.weather_code?.[1]) : null;
    return {
      city,
      temp: Math.round(temp),
      label: now.label,
      emoji: now.emoji,
      tomorrowTemp: typeof tomorrowTempRaw === "number" ? Math.round(tomorrowTempRaw) : null,
      tomorrowLabel: tomorrow?.label ?? null,
      tomorrowEmoji: tomorrow?.emoji ?? null,
    };
  } catch {
    return null;
  }
}

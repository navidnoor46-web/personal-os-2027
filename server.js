'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { URL } = require('node:url');

const { parseBankSms } = require('./scripts/lib/sms-parser');
const { formatIsoDateInTehran, formatJalaliFull } = require('./scripts/lib/jalali');

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_SECURE = String(process.env.COOKIE_SECURE || 'false').toLowerCase() === 'true';
const OWNER_USER = process.env.OWNER_USER || 'navid';
const OWNER_PASS = process.env.OWNER_PASS || 'navid2027';
const PARTNER_USER = process.env.PARTNER_USER || 'partner';
const PARTNER_PASS = process.env.PARTNER_PASS || 'partner2027';
const SEED_SMS_KEY = (process.env.SEED_SMS_KEY || '').trim();
const DEFAULT_USDT_TOMAN = Number(process.env.DEFAULT_USDT_TOMAN || 82000);

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });

// Popular Iranian cities (Kashmar default)
const PRESET_CITIES = [
  { id: 'kashmar', name: 'کاشمر', province: 'خراسان رضوی', lat: 35.2383, lon: 58.4656 },
  { id: 'mashhad', name: 'مشهد', province: 'خراسان رضوی', lat: 36.2972, lon: 59.6067 },
  { id: 'tehran', name: 'تهران', province: 'تهران', lat: 35.6892, lon: 51.3890 },
  { id: 'torbat', name: 'تربت حیدریه', province: 'خراسان رضوی', lat: 35.2740, lon: 59.2195 },
  { id: 'neyshabur', name: 'نیشابور', province: 'خراسان رضوی', lat: 36.2133, lon: 58.7958 },
  { id: 'sabzevar', name: 'سبزوار', province: 'خراسان رضوی', lat: 36.2126, lon: 57.6819 },
  { id: 'birjand', name: 'بیرجند', province: 'خراسان جنوبی', lat: 32.8663, lon: 59.2211 },
  { id: 'isfahan', name: 'اصفهان', province: 'اصفهان', lat: 32.6546, lon: 51.6680 },
  { id: 'shiraz', name: 'شیراز', province: 'فارس', lat: 29.5918, lon: 52.5837 },
  { id: 'tabriz', name: 'تبریز', province: 'آذربایجان شرقی', lat: 38.0962, lon: 46.2738 },
  { id: 'rasht', name: 'رشت', province: 'گیلان', lat: 37.2808, lon: 49.5832 },
  { id: 'karaj', name: 'کرج', province: 'البرز', lat: 35.8400, lon: 50.9391 },
  { id: 'yazd', name: 'یزد', province: 'یزد', lat: 31.8974, lon: 54.3569 },
  { id: 'ahvaz', name: 'اهواز', province: 'خوزستان', lat: 31.3183, lon: 48.6706 },
  { id: 'kish', name: 'کیش', province: 'هرمزگان', lat: 26.5325, lon: 53.9868 }
];

const WMO_FA = {
  0: { label: 'آفتابی و صاف', icon: '☀️', nightIcon: '🌙' },
  1: { label: 'عمدتاً صاف', icon: '🌤️', nightIcon: '🌙' },
  2: { label: 'نیمه‌ابری', icon: '⛅', nightIcon: '☁️' },
  3: { label: 'ابری', icon: '☁️', nightIcon: '☁️' },
  45: { label: 'مه‌آلود', icon: '🌫️', nightIcon: '🌫️' },
  48: { label: 'مه یخ‌زده', icon: '🌫️', nightIcon: '🌫️' },
  51: { label: 'نم‌نم باران', icon: '🌦️', nightIcon: '🌧️' },
  53: { label: 'باران سبک', icon: '🌦️', nightIcon: '🌧️' },
  55: { label: 'باران ریز مداوم', icon: '🌧️', nightIcon: '🌧️' },
  61: { label: 'بارانی سبک', icon: '🌧️', nightIcon: '🌧️' },
  63: { label: 'بارانی', icon: '🌧️', nightIcon: '🌧️' },
  65: { label: 'باران شدید', icon: '🌧️', nightIcon: '🌧️' },
  71: { label: 'برف سبک', icon: '🌨️', nightIcon: '🌨️' },
  73: { label: 'برفی', icon: '❄️', nightIcon: '❄️' },
  75: { label: 'برف سنگین', icon: '❄️', nightIcon: '❄️' },
  80: { label: 'رگبار سبک', icon: '🌦️', nightIcon: '🌧️' },
  81: { label: 'رگبار باران', icon: '🌧️', nightIcon: '🌧️' },
  82: { label: 'رگبار شدید', icon: '⛈️', nightIcon: '⛈️' },
  95: { label: 'رعدوبرق', icon: '⛈️', nightIcon: '⛈️' },
  96: { label: 'رعدوبرق و تگرگ', icon: '⛈️', nightIcon: '⛈️' },
  99: { label: 'طوفان تگرگ', icon: '⛈️', nightIcon: '⛈️' }
};

function uid(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function sha256(str) {
  return crypto.createHash('sha256').update(String(str)).digest('hex');
}

function hashPassword(plain, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(plain), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(plain, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hex] = stored.split(':');
  const derived = crypto.scryptSync(String(plain), salt, 32);
  const target = Buffer.from(hex, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

function signSession(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function createInitialStore() {
  const today = formatIsoDateInTehran();
  const apiKeys = [];
  if (SEED_SMS_KEY) {
    apiKeys.push({
      id: uid('key'),
      name: 'SMS-Bridge',
      prefix: SEED_SMS_KEY.slice(0, 12),
      hash: sha256(SEED_SMS_KEY),
      scopes: ['finance:write'],
      active: true,
      createdAt: new Date().toISOString(),
      lastUsedAt: null
    });
  }

  return {
    version: 2,
    users: [
      {
        id: 'u_owner',
        username: OWNER_USER,
        name: 'نوید',
        role: 'OWNER',
        passwordHash: hashPassword(OWNER_PASS),
        theme: 'burgundy',
        city: PRESET_CITIES[0],
        weightGoal: 76
      },
      {
        id: 'u_partner',
        username: PARTNER_USER,
        name: 'همسر',
        role: 'PARTNER',
        passwordHash: hashPassword(PARTNER_PASS),
        theme: 'burgundy',
        city: PRESET_CITIES[0],
        weightGoal: 60
      }
    ],
    projects: [
      {
        id: 'p_sheep',
        title: 'دامداری داشتی پرتولید',
        icon: '🐑',
        color: '#8b2635',
        category: 'کسب‌وکار',
        visibility: 'SHARED',
        ownerId: 'u_owner',
        budgetGoal: 450000000,
        targetDate: '2027-06-21',
        steps: [
          { id: uid('st'), title: 'بررسی نقشه حصارکشی و انبار علوفه روی زمین ۱۰۰۰ متری', weight: 20, done: true, completedByAgent: null },
          { id: uid('st'), title: 'برآورد هزینه خرید ۴۵ تا ۵۰ راس میش داشتی', weight: 30, done: false, completedByAgent: null },
          { id: uid('st'), title: 'ساخت سرپناه و آبشخور استاندارد', weight: 30, done: false, completedByAgent: null },
          { id: uid('st'), title: 'استقرار گله و ثبت برنامه واکسیناسیون', weight: 20, done: false, completedByAgent: null }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: 'p_yevsa',
        title: 'راه‌اندازی فروشگاه ایوسا (Yevsa.ir)',
        icon: '🛍️',
        color: '#2e5945',
        category: 'دیجیتال',
        visibility: 'SHARED',
        ownerId: 'u_owner',
        budgetGoal: 60000000,
        targetDate: '2027-03-20',
        steps: [
          { id: uid('st'), title: 'آماده‌سازی سرور آروان و پوشه /opt/yevsa-shop', weight: 25, done: true, completedByAgent: null },
          { id: uid('st'), title: 'طراحی صفحه اصلی و سبد خرید سبک', weight: 35, done: false, completedByAgent: null },
          { id: uid('st'), title: 'اتصال درگاه پرداخت و اینماد', weight: 25, done: false, completedByAgent: null },
          { id: uid('st'), title: 'درج ۲۰ محصول اولیه و شروع فروش', weight: 15, done: false, completedByAgent: null }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: 'p_tg',
        title: 'کانال‌های خودکار تلگرام',
        icon: '🤖',
        color: '#264366',
        category: 'اتوماسیون',
        visibility: 'PRIVATE',
        ownerId: 'u_owner',
        budgetGoal: 15000000,
        targetDate: '2027-02-20',
        steps: [
          { id: uid('st'), title: 'انتخاب نیچ و تقویم محتوایی خودکار', weight: 30, done: true, completedByAgent: null },
          { id: uid('st'), title: 'راه‌اندازی ربات ارسال خودکار و اتصال به API', weight: 40, done: false, completedByAgent: null },
          { id: uid('st'), title: 'رسیدن به ۱۰۰۰ عضو فعال اول', weight: 30, done: false, completedByAgent: null }
        ],
        createdAt: new Date().toISOString()
      }
    ],
    tasks: [
      {
        id: uid('tk'),
        title: 'تست ارسال پیامک بانکی از اپ اندروید روی سرور',
        scope: 'DAILY',
        priority: 'MUST_DO',
        dueDate: today,
        projectId: 'p_yevsa',
        visibility: 'SHARED',
        ownerId: 'u_owner',
        done: false,
        waitingFor: '',
        lastFollowUp: null,
        createdAt: new Date().toISOString()
      },
      {
        id: uid('tk'),
        title: 'تمرین باشگاه (دوشنبه و پنج‌شنبه ساعت ۱۶:۳۰)',
        scope: 'WEEKLY',
        priority: 'NORMAL',
        dueDate: today,
        projectId: null,
        visibility: 'PRIVATE',
        ownerId: 'u_owner',
        done: false,
        waitingFor: '',
        lastFollowUp: null,
        createdAt: new Date().toISOString()
      },
      {
        id: uid('tk'),
        title: 'استعلام قیمت مصالح سرپناه دامداری',
        scope: 'MONTHLY',
        priority: 'NORMAL',
        dueDate: today,
        projectId: 'p_sheep',
        visibility: 'SHARED',
        ownerId: 'u_owner',
        done: false,
        waitingFor: 'پیمانکار کاشمر',
        lastFollowUp: new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10),
        createdAt: new Date().toISOString()
      }
    ],
    finance: {
      accounts: [
        { id: 'acc_mellat', name: 'بانک ملت (اصلی)', last4: '1234', sender: '30003333', balance: 24500000, updatedAt: new Date().toISOString() },
        { id: 'acc_blu', name: 'بلوبانک (روزمره)', last4: '5678', sender: 'BlueBank', balance: 8200000, updatedAt: new Date().toISOString() }
      ],
      transactions: [
        { id: uid('tx'), type: 'INCOME', amount: 35000000, category: 'درآمد', accountId: 'acc_mellat', projectId: null, note: 'واریز حقوق ماهانه', date: today, source: 'MANUAL' },
        { id: uid('tx'), type: 'EXPENSE', amount: 1850000, category: 'خوراک و خانه', accountId: 'acc_blu', projectId: null, note: 'خرید سوپرمارکت', date: today, source: 'MANUAL' }
      ],
      installments: [
        { id: uid('ins'), title: 'قسط اسنپ‌پی', provider: 'اسنپ‌پی', monthlyAmount: 2400000, totalCount: 4, paidCount: 1, dueDay: 15, accountId: 'acc_blu' },
        { id: uid('ins'), title: 'قسط دیجی‌پی', provider: 'دیجی‌پی', monthlyAmount: 3100000, totalCount: 6, paidCount: 2, dueDay: 20, accountId: 'acc_mellat' }
      ],
      assets: [
        { id: uid('ast'), type: 'GOLD', title: 'طلای ۱۸ عیار (ذخیره دامداری)', quantity: 12.5, unit: 'گرم', avgBuyPrice: 4800000, projectId: 'p_sheep' },
        { id: uid('ast'), type: 'SILVER', title: 'ساچمه نقره ۹۹۹', quantity: 100, unit: 'گرم', avgBuyPrice: 95000, projectId: 'p_sheep' },
        { id: uid('ast'), type: 'COPPER', title: 'ذخیره مس صنعتی', quantity: 5, unit: 'کیلوگرم', avgBuyPrice: 820000, projectId: 'p_sheep' },
        { id: uid('ast'), type: 'CRYPTO', title: 'تتر (USDT)', quantity: 250, unit: 'تتر', avgBuyPrice: 78000, projectId: 'p_yevsa' }
      ],
      prices: {
        GOLD: 6250000,      // تومان / گرم طلای ۱۸ عیار
        SILVER: 112000,     // تومان / گرم نقره ۹۹۹
        COPPER: 890000,     // تومان / کیلوگرم مس
        CRYPTO: DEFAULT_USDT_TOMAN, // تومان / ۱ تتر
        BTC: 7600000000,    // تومان / ۱ بیت‌کوین
        CASH: 1,            // تومان
        usdtToman: DEFAULT_USDT_TOMAN,
        xauUsd: 0,
        xagUsd: 0,
        copperUsdKg: 0,
        btcUsd: 0,
        autoSync: true,
        lastUpdated: null,
        sources: {}
      },
      smsLogs: []
    },
    fitness: {
      weights: [
        { id: uid('wt'), userId: 'u_owner', date: today, weight: 81.5 }
      ],
      habits: [
        { id: uid('hb'), userId: 'u_owner', date: today, workout: true, nutrition: 'GREEN', water: 6 }
      ],
      customHabits: [],
      habitChecks: []
    },
    agents: {
      apiKeys,
      webhooks: [],
      logs: []
    }
  };
}

let store = null;
function loadStore() {
  if (fs.existsSync(STORE_PATH)) {
    try {
      store = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      // Ensure new fields exist on upgrade
      if (!store.fitness) store.fitness = { weights: [], habits: [] };
      if (!Array.isArray(store.fitness.customHabits)) store.fitness.customHabits = [];
      if (!Array.isArray(store.fitness.habitChecks)) store.fitness.habitChecks = [];
      if (!store.finance.prices.sources) store.finance.prices.sources = {};
      if (store.finance.prices.autoSync === undefined) store.finance.prices.autoSync = true;
      for (const u of store.users) {
        if (!u.city) u.city = PRESET_CITIES[0];
        if (!u.theme) u.theme = 'burgundy';
      }
      return;
    } catch (err) {
      console.error('Failed to parse store.json, creating fresh store:', err.message);
    }
  }
  store = createInitialStore();
  saveStore();
}

let lastBackupDay = '';
function saveStore() {
  const tmp = `${STORE_PATH}.tmp`;
  const serialized = JSON.stringify(store, null, 2);
  fs.writeFileSync(tmp, serialized, 'utf8');
  fs.renameSync(tmp, STORE_PATH);

  // Automatic daily backup rotation (keeps 14 days)
  const day = formatIsoDateInTehran();
  if (day !== lastBackupDay) {
    lastBackupDay = day;
    try {
      const bFile = path.join(BACKUP_DIR, `store-${day}.json`);
      if (!fs.existsSync(bFile)) fs.writeFileSync(bFile, serialized, 'utf8');
      const files = fs.readdirSync(BACKUP_DIR).filter(f => f.startsWith('store-') && f.endsWith('.json')).sort();
      while (files.length > 14) {
        const oldest = files.shift();
        fs.unlinkSync(path.join(BACKUP_DIR, oldest));
      }
    } catch (e) {
      console.error('Backup error:', e.message);
    }
  }
}

loadStore();

// ---------------- Free Live APIs (Metals/Crypto + Weather) ----------------

const marketCache = { ts: 0, promise: null };
const weatherCache = new Map(); // key: "lat,lon" -> { ts, data }

async function fetchJson(url, timeoutMs = 7000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'PersonalOS-Calm/2.0',
        'Accept': 'application/json'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveUsdtToman() {
  // 1. Nobitex (Iranian exchange - super reliable from ArvanCloud)
  try {
    const d = await fetchJson('https://api.nobitex.ir/market/stats?srcCurrency=usdt&dstCurrency=rls', 6000);
    const latest = Number(d?.stats?.['usdt-rls']?.latest);
    if (Number.isFinite(latest) && latest > 100000) {
      return { value: Math.round(latest / 10), source: 'Nobitex' };
    }
  } catch {}

  // 2. Wallex public API fallback
  try {
    const d = await fetchJson('https://api.wallex.ir/v1/markets', 6000);
    const last = Number(d?.result?.symbols?.USDTTMN?.stats?.lastPrice);
    if (Number.isFinite(last) && last > 10000) {
      return { value: Math.round(last), source: 'Wallex' };
    }
  } catch {}

  return { value: Number(store.finance.prices.usdtToman || DEFAULT_USDT_TOMAN), source: 'Cached' };
}

async function fetchLiveBtcToman(usdtToman) {
  try {
    const d = await fetchJson('https://api.nobitex.ir/market/stats?srcCurrency=btc&dstCurrency=rls', 6000);
    const latest = Number(d?.stats?.['btc-rls']?.latest);
    if (Number.isFinite(latest) && latest > 100000000) {
      return { toman: Math.round(latest / 10), usd: Math.round((latest / 10) / usdtToman), source: 'Nobitex' };
    }
  } catch {}

  try {
    const d = await fetchJson('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd', 6000);
    const usd = Number(d?.bitcoin?.usd);
    if (Number.isFinite(usd) && usd > 1000) {
      return { toman: Math.round(usd * usdtToman), usd: Math.round(usd), source: 'CoinGecko' };
    }
  } catch {}

  return null;
}

async function fetchLiveMetalsUsd() {
  let xauUsd = null;
  let xagUsd = null;
  let copperUsdKg = null;
  const sources = {};

  // Primary: gold-api.com (100% free, no API key)
  await Promise.all([
    (async () => {
      try {
        const d = await fetchJson('https://api.gold-api.com/price/XAU', 6000);
        if (Number(d?.price) > 500) { xauUsd = Number(d.price); sources.gold = 'gold-api.com'; }
      } catch {}
    })(),
    (async () => {
      try {
        const d = await fetchJson('https://api.gold-api.com/price/XAG', 6000);
        if (Number(d?.price) > 5) { xagUsd = Number(d.price); sources.silver = 'gold-api.com'; }
      } catch {}
    })(),
    (async () => {
      try {
        const d = await fetchJson('https://api.gold-api.com/price/HG', 6000);
        // HG is USD per lb or per ton depending on provider; spot copper ~ $3.5 - $6.5 / lb (~$8-$14 / kg)
        const p = Number(d?.price);
        if (p > 1 && p < 25) {
          copperUsdKg = p * 2.20462262;
          sources.copper = 'gold-api.com';
        } else if (p >= 4000 && p <= 25000) {
          copperUsdKg = p / 1000;
          sources.copper = 'gold-api.com';
        }
      } catch {}
    })()
  ]);

  // Fallback for Gold & Silver: goldprice.org public feed
  if (!xauUsd || !xagUsd) {
    try {
      const d = await fetchJson('https://data-asg.goldprice.org/dbXRates/USD', 6000);
      const item = d?.items?.[0];
      if (!xauUsd && Number(item?.xauPrice) > 500) { xauUsd = Number(item.xauPrice); sources.gold = 'goldprice.org'; }
      if (!xagUsd && Number(item?.xagPrice) > 5) { xagUsd = Number(item.xagPrice); sources.silver = 'goldprice.org'; }
    } catch {}
  }

  // Fallback for Copper: Yahoo Finance public chart API (COMEX HG=F in USD/lb)
  if (!copperUsdKg) {
    try {
      const d = await fetchJson('https://query1.finance.yahoo.com/v8/finance/chart/HG=F?interval=1d&range=1d', 6000);
      const metaPrice = Number(d?.chart?.result?.[0]?.meta?.regularMarketPrice);
      if (metaPrice > 1 && metaPrice < 25) {
        copperUsdKg = metaPrice * 2.20462262;
        sources.copper = 'Yahoo Finance (HG=F)';
      }
    } catch {}
  }

  return { xauUsd, xagUsd, copperUsdKg, sources };
}

async function refreshMarketPrices(force = false) {
  const TTL = 10 * 60 * 1000; // 10 minutes
  if (!force && Date.now() - marketCache.ts < TTL && store.finance.prices.lastUpdated) {
    return store.finance.prices;
  }
  if (marketCache.promise) return marketCache.promise;

  marketCache.promise = (async () => {
    try {
      const [usdtRes, metals] = await Promise.all([
        fetchLiveUsdtToman(),
        fetchLiveMetalsUsd()
      ]);
      const usdtToman = usdtRes.value;
      const btcRes = await fetchLiveBtcToman(usdtToman);

      const p = store.finance.prices;
      p.usdtToman = usdtToman;
      p.CRYPTO = usdtToman;
      p.sources.usdt = usdtRes.source;

      const TROY_OZ_GRAMS = 31.1034768;
      if (metals.xauUsd) {
        p.xauUsd = Number(metals.xauUsd.toFixed(2));
        // 18K Gold = 75% purity of 24K gram price
        p.GOLD = Math.round((metals.xauUsd / TROY_OZ_GRAMS) * 0.75 * usdtToman);
        p.sources.gold = metals.sources.gold;
      }
      if (metals.xagUsd) {
        p.xagUsd = Number(metals.xagUsd.toFixed(2));
        p.SILVER = Math.round((metals.xagUsd / TROY_OZ_GRAMS) * usdtToman);
        p.sources.silver = metals.sources.silver;
      }
      if (metals.copperUsdKg) {
        p.copperUsdKg = Number(metals.copperUsdKg.toFixed(2));
        p.COPPER = Math.round(metals.copperUsdKg * usdtToman);
        p.sources.copper = metals.sources.copper;
      }
      if (btcRes) {
        p.BTC = btcRes.toman;
        p.btcUsd = btcRes.usd;
        p.sources.btc = btcRes.source;
      }

      p.lastUpdated = new Date().toISOString();
      marketCache.ts = Date.now();
      saveStore();
      return p;
    } finally {
      marketCache.promise = null;
    }
  })();

  return marketCache.promise;
}

async function fetchWeatherForCoords(lat, lon, cityName = 'کاشمر', province = '') {
  const key = `${Number(lat).toFixed(3)},${Number(lon).toFixed(3)}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.ts < 15 * 60 * 1000) {
    return { ...cached.data, cityName, province };
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FTehran&forecast_days=1`;
  const d = await fetchJson(url, 7000);
  const cur = d.current || {};
  const daily = d.daily || {};
  const code = Number(cur.weather_code ?? 0);
  const meta = WMO_FA[code] || { label: 'ملایم', icon: '🌤️', nightIcon: '🌙' };
  const isDay = Number(cur.is_day ?? 1) === 1;

  const data = {
    cityName,
    province,
    lat: Number(lat),
    lon: Number(lon),
    temp: Math.round(Number(cur.temperature_2m ?? 0)),
    feelsLike: Math.round(Number(cur.apparent_temperature ?? cur.temperature_2m ?? 0)),
    humidity: Math.round(Number(cur.relative_humidity_2m ?? 0)),
    wind: Math.round(Number(cur.wind_speed_10m ?? 0)),
    min: daily.temperature_2m_min?.[0] !== undefined ? Math.round(Number(daily.temperature_2m_min[0])) : null,
    max: daily.temperature_2m_max?.[0] !== undefined ? Math.round(Number(daily.temperature_2m_max[0])) : null,
    code,
    label: meta.label,
    icon: isDay ? meta.icon : meta.nightIcon,
    updatedAt: new Date().toISOString(),
    source: 'Open-Meteo'
  };
  weatherCache.set(key, { ts: Date.now(), data });
  return data;
}

// ---------------- Webhooks & Agent Helpers ----------------

function logAgentActivity(agentName, action, detail) {
  store.agents.logs.unshift({
    id: uid('log'),
    agentName,
    action,
    detail,
    createdAt: new Date().toISOString()
  });
  if (store.agents.logs.length > 100) store.agents.logs.length = 100;
}

async function fireWebhooks(eventName, payload) {
  const targets = store.agents.webhooks.filter(w => w.active && w.events.includes(eventName));
  if (!targets.length) return;
  const body = JSON.stringify({ event: eventName, timestamp: new Date().toISOString(), data: payload });
  await Promise.allSettled(targets.map(async (w) => {
    const sig = crypto.createHmac('sha256', w.secret || '').update(body).digest('hex');
    try {
      await fetch(w.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-event': eventName,
          'x-webhook-signature': `sha256=${sig}`
        },
        body
      });
    } catch {}
  }));
}

function calcProjectProgress(project) {
  const steps = project.steps || [];
  if (!steps.length) return 0;
  const totalW = steps.reduce((s, x) => s + (Number(x.weight) || 1), 0);
  const doneW = steps.filter(x => x.done).reduce((s, x) => s + (Number(x.weight) || 1), 0);
  return totalW > 0 ? Math.round((doneW / totalW) * 100) : 0;
}


function validStepWeight(value) {
  const w = Number(value);
  return Number.isFinite(w) && w >= 1 && w <= 100 ? w : null;
}
function validIsoDate(value) {
  const v = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : null;
}
function linkedTasksForStep(project, step) {
  return store.tasks.filter(t => t.stepId === step.id || (step.taskId && t.id === step.taskId));
}
function linkedTaskForStep(project, step) {
  const list = linkedTasksForStep(project, step);
  if (!list.length) { step.taskId = null; return null; }
  const task = list[0];
  // زمان‌بندی دوباره یا داده قدیمی نباید کار تکراری نگه دارد
  if (list.length > 1) {
    const extraIds = new Set(list.slice(1).map(t => t.id));
    store.tasks = store.tasks.filter(t => !extraIds.has(t.id));
  }
  task.stepId = step.id;
  task.projectId = project.id;
  step.taskId = task.id;
  return task;
}
function syncStepToLinkedTask(project, step) {
  const task = linkedTaskForStep(project, step);
  if (task) {
    task.title = step.title;
    task.done = Boolean(step.done);
  }
  return task;
}
function removeLinkedTaskForStep(project, step) {
  const ids = new Set(linkedTasksForStep(project, step).map(t => t.id));
  if (ids.size) store.tasks = store.tasks.filter(t => !ids.has(t.id));
  step.taskId = null;
  return ids.size;
}
function findStepById(stepId) {
  for (const project of store.projects) {
    const step = (project.steps || []).find(x => x.id === stepId);
    if (step) return { project, step };
  }
  return null;
}

function calcNetWorth() {
  const cash = store.finance.accounts.reduce((s, a) => s + Number(a.balance || 0), 0);
  const prices = store.finance.prices;
  const assetsVal = store.finance.assets.reduce((s, a) => {
    const unitPrice = Number(prices[a.type] || 1);
    return s + Number(a.quantity || 0) * unitPrice;
  }, 0);
  return { cash: Math.round(cash), assets: Math.round(assetsVal), total: Math.round(cash + assetsVal) };
}

function processIncomingSms(text, sender, receivedAt, agentName = 'SMS-Bridge', balanceOnly = false) {
  const parsed = parseBankSms(text, sender);
  const rawEntry = {
    id: uid('sms'),
    sender: sender || '',
    text: text || '',
    receivedAt: receivedAt || new Date().toISOString(),
    status: parsed.status,
    parsed,
    matchedAccountId: null,
    createdAt: new Date().toISOString()
  };

  let createdTx = null;
  const dup = !balanceOnly && store.finance.smsLogs.some(e =>
    e.sender === (sender || '') && e.text === (text || '') && e.status === 'PARSED' &&
    Math.abs(new Date(e.receivedAt) - new Date(rawEntry.receivedAt)) < 24 * 3600 * 1000);
  if (dup) {
    rawEntry.status = 'DUPLICATE';
    store.finance.smsLogs.unshift(rawEntry);
    if (store.finance.smsLogs.length > 200) store.finance.smsLogs.length = 200;
    saveStore();
    return { rawEntry, createdTx };
  }
  if (parsed.parsed || (balanceOnly && parsed.balance !== null && parsed.balance !== undefined)) {
    // Match account by last4 or sender or bank name
    let acc = null;
    if (parsed.last4) {
      acc = store.finance.accounts.find(a => a.last4 && a.last4 === parsed.last4);
    }
    if (!acc && sender) {
      const sNorm = String(sender).toLowerCase();
      acc = store.finance.accounts.find(a => a.sender && sNorm.includes(a.sender.toLowerCase()));
    }
    if (!acc && parsed.bankName) {
      acc = store.finance.accounts.find(a => a.name.includes(parsed.bankName.replace('بانک ', '')));
    }

    if (acc) {
      rawEntry.matchedAccountId = acc.id;
      // Golden Balance Rule: sync exact balance if SMS provides it, else add/subtract
      if (parsed.balance !== null && parsed.balance !== undefined) {
        acc.balance = parsed.balance;
      } else {
        acc.balance = Number(acc.balance || 0) + (parsed.type === 'INCOME' ? parsed.amount : -parsed.amount);
      }
      acc.updatedAt = new Date().toISOString();

      if (balanceOnly) {
        rawEntry.status = 'BALANCE_SYNC';
        logAgentActivity(agentName, 'sms.balance_sync', `موجودی ${acc.name} بروز شد`);
      } else {
      createdTx = {
        id: uid('tx'),
        type: parsed.type,
        amount: parsed.amount,
        category: parsed.type === 'INCOME' ? 'واریز بانکی' : 'هزینه بانکی',
        accountId: acc.id,
        projectId: null,
        note: parsed.note,
        counterparty: '',
        categorized: false,
        date: formatIsoDateInTehran(receivedAt ? new Date(receivedAt) : new Date()),
        source: 'SMS'
      };
      store.finance.transactions.unshift(createdTx);
      }
      if (createdTx) { logAgentActivity(agentName, 'sms.parsed', `${parsed.type === 'INCOME' ? '+' : '-'}${parsed.amount.toLocaleString('en-US')} تومان (${acc.name})`); fireWebhooks('sms.parsed', { sms: rawEntry, transaction: createdTx }); }
    } else {
      rawEntry.status = 'NEEDS_REVIEW';
      rawEntry.parsed.reason = 'حساب بانکی منطبق پیدا نشد؛ از بخش پیامک‌های نیازمند بررسی به حساب وصل کنید.';
      logAgentActivity(agentName, 'sms.needs_review', `نیازمند انتساب به حساب (${parsed.bankName || sender || 'نامشخص'})`);
    }
  } else if (parsed.status === 'NEEDS_REVIEW') {
    logAgentActivity(agentName, 'sms.needs_review', parsed.reason || 'پیامک نامشخص');
  }

  store.finance.smsLogs.unshift(rawEntry);
  if (store.finance.smsLogs.length > 200) store.finance.smsLogs.length = 200;
  saveStore();
  return { rawEntry, createdTx };
}

// ---------------- HTTP Utilities ----------------

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

function readBody(req, limitBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const str = Buffer.concat(chunks).toString('utf8');
      if (!str) return resolve({});
      try { resolve(JSON.parse(str)); }
      catch { reject(new Error('INVALID_JSON')); }
    });
    req.on('error', reject);
  });
}

function getAuthUser(req) {
  const cookies = parseCookies(req);
  const payload = verifySession(cookies.pos_session);
  if (!payload) return null;
  return store.users.find(u => u.id === payload.uid) || null;
}

function getAgentByKey(req, requiredScope) {
  let rawKey = req.headers['x-api-key'] || '';
  if (!rawKey && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    rawKey = req.headers.authorization.slice(7).trim();
  }
  if (!rawKey) return { error: 401, message: 'کلید API ارسال نشده است.' };
  const h = sha256(rawKey);
  const found = store.agents.apiKeys.find(k => k.active && k.hash === h);
  if (!found) return { error: 401, message: 'کلید API نامعتبر یا غیرفعال است.' };
  if (requiredScope && !found.scopes.includes('read:all') && !found.scopes.includes(requiredScope)) {
    // Allow read:all only for read endpoints; write scopes must match explicitly
    return { error: 403, message: `دسترسی ${requiredScope} برای این کلید فعال نیست.` };
  }
  if (requiredScope && requiredScope.endsWith(':write') && !found.scopes.includes(requiredScope)) {
    return { error: 403, message: `دسترسی ${requiredScope} برای این کلید فعال نیست.` };
  }
  found.lastUsedAt = new Date().toISOString();
  saveStore();
  return { key: found };
}

function visibleForUser(item, user) {
  if (!item) return false;
  if (item.visibility === 'SHARED') return true;
  return item.ownerId === user.id;
}

function buildUserBootstrap(user) {
  const today = formatIsoDateInTehran();
  for (const project of store.projects) for (const step of project.steps || []) linkedTaskForStep(project, step);
  const projects = store.projects.filter(p => visibleForUser(p, user));
  const tasks = store.tasks.filter(t => visibleForUser(t, user));
  const weights = store.fitness.weights.slice(-160);
  const habits = store.fitness.habits.slice(-160);
  const customHabits = (store.fitness.customHabits || []).map(h => ({ ...h, ownerId: h.ownerId || h.userId }));
  const habitChecks = (store.fitness.habitChecks || []).slice(-2000).map(c => { const value = c.value !== undefined && c.value !== null ? Math.max(0, Math.min(1, Number(c.value) || 0)) : (c.done ? 1 : 0); return { ...c, value, done: value > 0 }; });
  return {
    today,
    todayJalali: formatJalaliFull(today),
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      theme: user.theme || 'burgundy',
      city: user.city || PRESET_CITIES[0],
      weightGoal: user.weightGoal || 75
    },
    users: store.users.map(u => ({ id: u.id, name: u.name, weightGoal: u.weightGoal || 75 })),
    presetCities: PRESET_CITIES,
    projects,
    tasks,
    finance: store.finance,
    netWorth: calcNetWorth(),
    fitness: { weights, habits, customHabits, habitChecks },
    agents: {
      apiKeys: store.agents.apiKeys.map(({ hash, ...safe }) => safe),
      webhooks: store.agents.webhooks,
      logs: store.agents.logs.slice(0, 30)
    }
  };
}

// ---------------- Route Handler ----------------

async function handleRequest(req, res) {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;
  const method = req.method.toUpperCase();

  // 1. Health Check
  if (method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      app: 'personal-os-calm-2027',
      time: new Date().toISOString(),
      uptimeSec: Math.round(process.uptime()),
      memMB: Math.round(process.memoryUsage().rss / 1024 / 1024)
    });
  }

  // 2. OpenAPI spec (public)
  if (method === 'GET' && pathname === '/api/v1/agent/openapi.json') {
    return sendJson(res, 200, {
      openapi: '3.0.3',
      info: { title: 'Personal OS Calm 2027 Agent API', version: '2.0.0' },
      paths: {
        '/api/v1/agent/summary': { get: { summary: 'Get active projects, tasks, and net worth' } },
        '/api/v1/agent/sms/ingest': { post: { summary: 'Ingest Iranian bank SMS ({text, sender, receivedAt})' } },
        '/api/v1/agent/fitness/log': { post: { summary: 'Log weight or daily habit' } },
        '/api/v1/agent/tasks': { post: { summary: 'Create task' } },
        '/api/v1/agent/steps/{id}': { patch: { summary: 'Mark project step completed' } }
      }
    });
  }

  // 3. Auth Routes
  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = await readBody(req);
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    const user = store.users.find(u => u.username.toLowerCase() === username);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return sendJson(res, 401, { error: 'نام کاربری یا رمز عبور اشتباه است.' });
    }
    const token = signSession({ uid: user.id, role: user.role, exp: Date.now() + 30 * 86400000 });
    const cookieParts = [
      `pos_session=${token}`,
      'HttpOnly',
      'Path=/',
      'SameSite=Lax',
      `Max-Age=${30 * 86400}`
    ];
    if (COOKIE_SECURE) cookieParts.push('Secure');
    return sendJson(res, 200, { ok: true, user: { id: user.id, name: user.name, role: user.role } }, {
      'Set-Cookie': cookieParts.join('; ')
    });
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    return sendJson(res, 200, { ok: true }, {
      'Set-Cookie': 'pos_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0'
    });
  }

  // 4. Agent API Routes (/api/v1/agent/*)
  if (pathname.startsWith('/api/v1/agent/')) {
    if (method === 'GET' && pathname === '/api/v1/agent/summary') {
      const auth = getAgentByKey(req, 'read:all');
      if (auth.error) return sendJson(res, auth.error, { error: auth.message });
      const today = formatIsoDateInTehran();
      return sendJson(res, 200, {
        today,
        todayJalali: formatJalaliFull(today),
        netWorth: calcNetWorth(),
        projects: store.projects.map(p => ({ id: p.id, title: p.title, progress: calcProjectProgress(p), nextStep: (p.steps || []).find(s => !s.done)?.title || null })),
        mustDoTasks: store.tasks.filter(t => !t.done && t.priority === 'MUST_DO').map(t => ({ id: t.id, title: t.title, dueDate: t.dueDate })),
        needsReviewSms: store.finance.smsLogs.filter(s => s.status === 'NEEDS_REVIEW').length
      });
    }

    if (method === 'POST' && pathname === '/api/v1/agent/sms/ingest') {
      const auth = getAgentByKey(req, 'finance:write');
      if (auth.error) return sendJson(res, auth.error, { error: auth.message });
      const body = await readBody(req);
      const { text, sender, receivedAt, balanceOnly } = body;
      if (!text) return sendJson(res, 400, { error: 'فیلد text الزامی است.' });
      const result = processIncomingSms(text, sender, receivedAt, auth.key.name, balanceOnly === true);
      const status = result.rawEntry && ['PARSED','BALANCE_SYNC'].includes(result.rawEntry.status) ? 201 : 202;
      return sendJson(res, status, { ok: true, ...result });
    }

    if (method === 'POST' && pathname === '/api/v1/agent/fitness/log') {
      const auth = getAgentByKey(req, 'fitness:write');
      if (auth.error) return sendJson(res, auth.error, { error: auth.message });
      const body = await readBody(req);
      const today = body.date || formatIsoDateInTehran();
      if (body.weight) {
        store.fitness.weights.push({ id: uid('wt'), userId: 'u_owner', date: today, weight: Number(body.weight) });
      }
      if (body.workout !== undefined || body.nutrition || body.water !== undefined) {
        let h = store.fitness.habits.find(x => x.userId === 'u_owner' && x.date === today);
        if (!h) {
          h = { id: uid('hb'), userId: 'u_owner', date: today, workout: false, nutrition: 'GREEN', water: 0 };
          store.fitness.habits.push(h);
        }
        if (body.workout !== undefined) h.workout = Boolean(body.workout);
        if (body.nutrition) h.nutrition = body.nutrition;
        if (body.water !== undefined) h.water = Number(body.water);
      }
      logAgentActivity(auth.key.name, 'fitness.log', `ثبت فیتنس برای ${today}`);
      saveStore();
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'POST' && pathname === '/api/v1/agent/tasks') {
      const auth = getAgentByKey(req, 'tasks:write');
      if (auth.error) return sendJson(res, auth.error, { error: auth.message });
      const body = await readBody(req);
      if (!body.title) return sendJson(res, 400, { error: 'عنوان کار الزامی است.' });
      const task = {
        id: uid('tk'),
        title: String(body.title).trim(),
        scope: body.scope || 'DAILY',
        priority: body.priority || 'NORMAL',
        dueDate: body.dueDate || formatIsoDateInTehran(),
        projectId: body.projectId || null,
        visibility: body.visibility || 'SHARED',
        ownerId: 'u_owner',
        done: false,
        waitingFor: body.waitingFor || '',
        lastFollowUp: body.waitingFor ? formatIsoDateInTehran() : null,
        createdAt: new Date().toISOString()
      };
      store.tasks.unshift(task);
      logAgentActivity(auth.key.name, 'task.created', task.title);
      saveStore();
      return sendJson(res, 201, { ok: true, task });
    }

    const stepMatch = pathname.match(/^\/api\/v1\/agent\/steps\/([^/]+)$/);
    if (method === 'PATCH' && stepMatch) {
      const auth = getAgentByKey(req, 'projects:write');
      if (auth.error) return sendJson(res, auth.error, { error: auth.message });
      const body = await readBody(req);
      for (const p of store.projects) {
        const st = (p.steps || []).find(s => s.id === stepMatch[1]);
        if (st) {
          st.done = body.done !== undefined ? Boolean(body.done) : true;
          st.completedByAgent = st.done ? auth.key.name : null;
          syncStepToLinkedTask(p, st);
          logAgentActivity(auth.key.name, 'step.completed', `${p.title}: ${st.title}`);
          saveStore();
          if (st.done) fireWebhooks('step.completed', { projectId: p.id, step: st });
          return sendJson(res, 200, { ok: true, step: st, progress: calcProjectProgress(p) });
        }
      }
      return sendJson(res, 404, { error: 'قدم پیدا نشد.' });
    }

    return sendJson(res, 404, { error: 'مسیر ایجنت یافت نشد.' });
  }

  // 5. Authenticated User API Routes (/api/*)
  if (pathname.startsWith('/api/')) {
    const user = getAuthUser(req);
    if (!user) return sendJson(res, 401, { error: 'لطفاً وارد حساب کاربری شوید.' });

    // Bootstrap all user state
    if (method === 'GET' && pathname === '/api/bootstrap') {
      // Trigger non-blocking market refresh if stale & autoSync enabled
      if (store.finance.prices.autoSync && (!store.finance.prices.lastUpdated || Date.now() - marketCache.ts > 10 * 60 * 1000)) {
        refreshMarketPrices(false).catch(() => {});
      }
      return sendJson(res, 200, buildUserBootstrap(user));
    }

    // Update user preferences (theme, city, weightGoal, password)
    if (method === 'PATCH' && pathname === '/api/me/prefs') {
      const body = await readBody(req);
      if (body.theme) user.theme = String(body.theme);
      if (body.city && body.city.name && body.city.lat !== undefined && body.city.lon !== undefined) {
        user.city = {
          id: body.city.id || uid('city'),
          name: String(body.city.name).trim(),
          province: String(body.city.province || '').trim(),
          lat: Number(body.city.lat),
          lon: Number(body.city.lon)
        };
      }
      if (body.weightGoal !== undefined) {
        const target = ['u_owner', 'u_partner'].includes(body.userId)
          ? store.users.find(u => u.id === body.userId) || user : user;
        target.weightGoal = Number(body.weightGoal);
      }
      if (body.newPassword && String(body.newPassword).length >= 6) {
        user.passwordHash = hashPassword(String(body.newPassword));
      }
      saveStore();
      return sendJson(res, 200, { ok: true, user: { id: user.id, name: user.name, theme: user.theme, city: user.city, weightGoal: user.weightGoal } });
    }

    // Live Weather API (Open-Meteo, 100% free, no API key)
    if (method === 'GET' && pathname === '/api/weather') {
      const lat = urlObj.searchParams.get('lat') || user.city?.lat || 35.2383;
      const lon = urlObj.searchParams.get('lon') || user.city?.lon || 58.4656;
      const name = urlObj.searchParams.get('name') || user.city?.name || 'کاشمر';
      const province = urlObj.searchParams.get('province') || user.city?.province || '';
      try {
        const w = await fetchWeatherForCoords(lat, lon, name, province);
        return sendJson(res, 200, w);
      } catch (err) {
        return sendJson(res, 502, { error: 'دریافت آب‌وهوا موقتاً در دسترس نیست.', detail: err.message });
      }
    }

    // Free City Search (Preset Iranian cities + Open-Meteo Geocoding)
    if (method === 'GET' && pathname === '/api/weather/search') {
      const q = (urlObj.searchParams.get('q') || '').trim();
      if (!q) return sendJson(res, 200, { results: PRESET_CITIES });
      const localMatches = PRESET_CITIES.filter(c => c.name.includes(q) || c.province.includes(q));
      let remote = [];
      try {
        const d = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=fa&format=json`, 5000);
        remote = (d.results || []).map(r => ({
          id: `om_${r.id}`,
          name: r.name,
          province: [r.admin1, r.country].filter(Boolean).join('، '),
          lat: r.latitude,
          lon: r.longitude
        }));
      } catch {}
      const seen = new Set(localMatches.map(c => c.name));
      const merged = [...localMatches, ...remote.filter(r => !seen.has(r.name))].slice(0, 8);
      return sendJson(res, 200, { results: merged });
    }

    // Live Metals & Crypto Refresh (Free APIs)
    if ((method === 'GET' || method === 'POST') && pathname === '/api/markets/refresh') {
      const force = method === 'POST' || urlObj.searchParams.get('force') === '1';
      try {
        const prices = await refreshMarketPrices(force);
        return sendJson(res, 200, { ok: true, prices, netWorth: calcNetWorth() });
      } catch (err) {
        return sendJson(res, 502, { error: 'بروزرسانی زنده ناموفق بود؛ از آخرین قیمت ذخیره‌شده استفاده می‌شود.', prices: store.finance.prices });
      }
    }

    // ---- Projects CRUD ----
    if (method === 'POST' && pathname === '/api/projects') {
      const b = await readBody(req);
      if (!b.title) return sendJson(res, 400, { error: 'عنوان پروژه الزامی است.' });
      const project = {
        id: uid('p'),
        title: String(b.title).trim(),
        icon: b.icon || '✨',
        color: b.color || '#8b2635',
        category: b.category || 'شخصی',
        visibility: b.visibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED',
        ownerId: user.id,
        budgetGoal: Number(b.budgetGoal || 0),
        targetDate: b.targetDate || '',
        steps: Array.isArray(b.steps) ? b.steps.filter(s => String(s.title || '').trim()).map(s => ({ id: uid('st'), title: String(s.title).trim(), weight: validStepWeight(s.weight) ?? 10, done: false, completedByAgent: null, taskId: null })) : [],
        createdAt: new Date().toISOString()
      };
      store.projects.unshift(project);
      saveStore();
      return sendJson(res, 201, { ok: true, project });
    }

    const projMatch = pathname.match(/^\/api\/projects\/([^/]+)$/);
    if (projMatch) {
      const idx = store.projects.findIndex(p => p.id === projMatch[1] && visibleForUser(p, user));
      if (idx === -1) return sendJson(res, 404, { error: 'پروژه پیدا نشد.' });
      if (method === 'PATCH') {
        const b = await readBody(req);
        const p = store.projects[idx];
        if (b.title !== undefined) p.title = String(b.title).trim();
        if (b.icon !== undefined) p.icon = b.icon;
        if (b.color !== undefined) p.color = b.color;
        if (b.category !== undefined) p.category = b.category;
        if (b.visibility !== undefined) p.visibility = b.visibility;
        if (b.budgetGoal !== undefined) p.budgetGoal = Number(b.budgetGoal || 0);
        if (b.targetDate !== undefined) p.targetDate = b.targetDate;
        saveStore();
        return sendJson(res, 200, { ok: true, project: p });
      }
      if (method === 'DELETE') {
        const project = store.projects[idx];
        for (const step of project.steps || []) removeLinkedTaskForStep(project, step);
        store.projects.splice(idx, 1);
        saveStore();
        return sendJson(res, 200, { ok: true });
      }
    }

    const projStepAdd = pathname.match(/^\/api\/projects\/([^/]+)\/steps$/);
    if (method === 'POST' && projStepAdd) {
      const p = store.projects.find(x => x.id === projStepAdd[1] && visibleForUser(x, user));
      if (!p) return sendJson(res, 404, { error: 'پروژه پیدا نشد.' });
      const b = await readBody(req);
      const title = String(b.title || '').trim();
      if (!title) return sendJson(res, 400, { error: 'عنوان قدم الزامی است.' });
      const weight = b.weight === undefined || b.weight === '' ? 10 : validStepWeight(b.weight);
      if (weight === null) return sendJson(res, 400, { error: 'وزن قدم باید عددی بین ۱ تا ۱۰۰ باشد.' });
      const step = { id: uid('st'), title, weight, done: false, completedByAgent: null, taskId: null };
      p.steps.push(step);
      saveStore();
      return sendJson(res, 201, { ok: true, step });
    }

    const projStepSchedule = pathname.match(/^\/api\/projects\/([^/]+)\/steps\/([^/]+)\/schedule$/);
    if (projStepSchedule && (method === 'POST' || method === 'DELETE')) {
      const p = store.projects.find(x => x.id === projStepSchedule[1] && visibleForUser(x, user));
      if (!p) return sendJson(res, 404, { error: 'پروژه پیدا نشد.' });
      const st = (p.steps || []).find(s => s.id === projStepSchedule[2]);
      if (!st) return sendJson(res, 404, { error: 'قدم پیدا نشد.' });
      if (method === 'DELETE') {
        removeLinkedTaskForStep(p, st);
        saveStore();
        return sendJson(res, 200, { ok: true, step: st, task: null });
      }
      const b = await readBody(req);
      const dueDate = validIsoDate(b.dueDate);
      if (!dueDate) return sendJson(res, 400, { error: 'تاریخ روز خاص نامعتبر است.' });
      const assignee = b.assignee === undefined || b.assignee === '' ? user.id : String(b.assignee);
      if (!store.users.some(u => u.id === assignee)) return sendJson(res, 400, { error: 'شخص انتخاب‌شده نامعتبر است.' });
      let task = linkedTaskForStep(p, st);
      if (!task) {
        task = {
          id: uid('tk'),
          title: st.title,
          scope: 'DAILY',
          priority: 'MUST_DO',
          dueDate,
          projectId: p.id,
          stepId: st.id,
          visibility: p.visibility === 'PRIVATE' && assignee === p.ownerId ? 'PRIVATE' : 'SHARED',
          ownerId: user.id,
          assignee,
          done: Boolean(st.done),
          waitingFor: '',
          lastFollowUp: null,
          createdAt: new Date().toISOString()
        };
        store.tasks.unshift(task);
        st.taskId = task.id;
      } else {
        task.title = st.title;
        task.scope = 'DAILY';
        task.priority = 'MUST_DO';
        task.dueDate = dueDate;
        task.projectId = p.id;
        task.stepId = st.id;
        task.assignee = assignee;
        task.done = Boolean(st.done);
        if (assignee !== task.ownerId) task.visibility = 'SHARED';
      }
      saveStore();
      return sendJson(res, 200, { ok: true, step: st, task });
    }

    const projStepItem = pathname.match(/^\/api\/projects\/([^/]+)\/steps\/([^/]+)$/);
    if (projStepItem) {
      const p = store.projects.find(x => x.id === projStepItem[1] && visibleForUser(x, user));
      if (!p) return sendJson(res, 404, { error: 'پروژه پیدا نشد.' });
      const sIdx = p.steps.findIndex(s => s.id === projStepItem[2]);
      if (sIdx === -1) return sendJson(res, 404, { error: 'قدم پیدا نشد.' });
      if (method === 'PATCH') {
        const b = await readBody(req);
        const st = p.steps[sIdx];
        if (b.title !== undefined) {
          const title = String(b.title).trim();
          if (!title) return sendJson(res, 400, { error: 'عنوان قدم نمی‌تواند خالی باشد.' });
          st.title = title;
        }
        if (b.weight !== undefined) {
          const weight = validStepWeight(b.weight);
          if (weight === null) return sendJson(res, 400, { error: 'وزن قدم باید عددی بین ۱ تا ۱۰۰ باشد.' });
          st.weight = weight;
        }
        if (b.done !== undefined) st.done = Boolean(b.done);
        const task = syncStepToLinkedTask(p, st);
        saveStore();
        if (st.done) {
          fireWebhooks('step.completed', { projectId: p.id, step: st });
          if (calcProjectProgress(p) === 100) fireWebhooks('project.completed', { project: p });
        }
        return sendJson(res, 200, { ok: true, step: st, task, progress: calcProjectProgress(p) });
      }
      if (method === 'DELETE') {
        removeLinkedTaskForStep(p, p.steps[sIdx]);
        p.steps.splice(sIdx, 1);
        saveStore();
        return sendJson(res, 200, { ok: true });
      }
    }

    // ---- Tasks CRUD ----
    if (method === 'POST' && pathname === '/api/tasks') {
      const b = await readBody(req);
      if (!b.title) return sendJson(res, 400, { error: 'عنوان کار الزامی است.' });
      const task = {
        id: uid('tk'),
        title: String(b.title).trim(),
        scope: b.scope || 'DAILY',
        priority: b.priority || 'NORMAL',
        dueDate: b.dueDate || formatIsoDateInTehran(),
        projectId: b.projectId || null,
        visibility: b.visibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED',
        ownerId: user.id,
        assignee: store.users.some(u => u.id === b.assignee) ? b.assignee : user.id,
        done: false,
        waitingFor: String(b.waitingFor || '').trim(),
        lastFollowUp: b.waitingFor ? formatIsoDateInTehran() : null,
        createdAt: new Date().toISOString()
      };
      store.tasks.unshift(task);
      saveStore();
      return sendJson(res, 201, { ok: true, task });
    }

    const taskMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
    if (taskMatch) {
      const idx = store.tasks.findIndex(t => t.id === taskMatch[1] && visibleForUser(t, user));
      if (idx === -1) return sendJson(res, 404, { error: 'کار پیدا نشد.' });
      if (method === 'PATCH') {
        const b = await readBody(req);
        const t = store.tasks[idx];
        for (const k of ['title', 'scope', 'priority', 'dueDate', 'projectId', 'visibility', 'waitingFor', 'lastFollowUp']) {
          if (b[k] !== undefined) t[k] = b[k];
        }
        if (b.assignee !== undefined && store.users.some(u => u.id === b.assignee)) t.assignee = b.assignee;
        if (b.done !== undefined) t.done = Boolean(b.done);
        if (b.followUpToday) t.lastFollowUp = formatIsoDateInTehran();
        if (t.stepId && (b.done !== undefined || b.title !== undefined)) {
          const found = findStepById(t.stepId);
          if (found) {
            if (b.done !== undefined) found.step.done = Boolean(t.done);
            if (b.title !== undefined && String(b.title).trim()) found.step.title = String(b.title).trim();
            found.step.taskId = t.id;
            t.projectId = found.project.id;
          }
        }
        saveStore();
        return sendJson(res, 200, { ok: true, task: t });
      }
      if (method === 'DELETE') {
        const task = store.tasks[idx];
        if (task.stepId) {
          const found = findStepById(task.stepId);
          if (found && found.step.taskId === task.id) found.step.taskId = null;
        }
        store.tasks.splice(idx, 1);
        saveStore();
        return sendJson(res, 200, { ok: true });
      }
    }

    // ---- Finance: Accounts, Transfer, Transactions, Installments, Assets, Prices, SMS ----
    if (method === 'POST' && pathname === '/api/finance/accounts') {
      const b = await readBody(req);
      if (!b.name) return sendJson(res, 400, { error: 'نام حساب الزامی است.' });
      const acc = {
        id: uid('acc'),
        name: String(b.name).trim(),
        last4: String(b.last4 || '').replace(/[^0-9]/g, '').slice(-4),
        sender: String(b.sender || '').trim(),
        balance: Number(b.balance || 0),
        updatedAt: new Date().toISOString()
      };
      store.finance.accounts.push(acc);
      saveStore();
      return sendJson(res, 201, { ok: true, account: acc });
    }

    const accMatch = pathname.match(/^\/api\/finance\/accounts\/([^/]+)$/);
    if (accMatch) {
      const idx = store.finance.accounts.findIndex(a => a.id === accMatch[1]);
      if (idx === -1) return sendJson(res, 404, { error: 'حساب پیدا نشد.' });
      if (method === 'PATCH') {
        const b = await readBody(req);
        const a = store.finance.accounts[idx];
        if (b.name !== undefined) a.name = String(b.name).trim();
        if (b.last4 !== undefined) a.last4 = String(b.last4).replace(/[^0-9]/g, '').slice(-4);
        if (b.sender !== undefined) a.sender = String(b.sender).trim();
        if (b.balance !== undefined) a.balance = Number(b.balance);
        a.updatedAt = new Date().toISOString();
        saveStore();
        return sendJson(res, 200, { ok: true, account: a });
      }
      if (method === 'DELETE') {
        store.finance.accounts.splice(idx, 1);
        saveStore();
        return sendJson(res, 200, { ok: true });
      }
    }

    if (method === 'POST' && pathname === '/api/finance/transfer') {
      const b = await readBody(req);
      const from = store.finance.accounts.find(a => a.id === b.fromId);
      const to = store.finance.accounts.find(a => a.id === b.toId);
      const amount = Number(b.amount || 0);
      if (!from || !to || from.id === to.id || amount <= 0) {
        return sendJson(res, 400, { error: 'حساب مبدا/مقصد یا مبلغ نامعتبر است.' });
      }
      from.balance -= amount;
      to.balance += amount;
      const now = new Date().toISOString();
      from.updatedAt = now; to.updatedAt = now;
      store.finance.transactions.unshift({
        id: uid('tx'),
        type: 'TRANSFER',
        amount,
        category: 'انتقال بین حساب',
        accountId: from.id,
        toAccountId: to.id,
        projectId: null,
        note: b.note || `انتقال از ${from.name} به ${to.name}`,
        date: formatIsoDateInTehran(),
        source: 'MANUAL'
      });
      saveStore();
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'POST' && pathname === '/api/finance/transactions') {
      const b = await readBody(req);
      const amount = Number(b.amount || 0);
      if (amount <= 0) return sendJson(res, 400, { error: 'مبلغ باید بزرگ‌تر از صفر باشد.' });
      const type = b.type === 'INCOME' ? 'INCOME' : 'EXPENSE';
      const acc = store.finance.accounts.find(a => a.id === b.accountId);
      if (acc) {
        acc.balance = Number(acc.balance || 0) + (type === 'INCOME' ? amount : -amount);
        acc.updatedAt = new Date().toISOString();
      }
      const tx = {
        id: uid('tx'),
        type,
        amount,
        category: b.category || (type === 'INCOME' ? 'درآمد' : 'هزینه'),
        accountId: acc ? acc.id : null,
        projectId: b.projectId || null,
        note: String(b.note || '').trim(),
        date: b.date || formatIsoDateInTehran(),
        source: 'MANUAL'
      };
      store.finance.transactions.unshift(tx);
      saveStore();
      return sendJson(res, 201, { ok: true, transaction: tx });
    }

    const txPatch = pathname.match(/^\/api\/finance\/transactions\/([^/]+)$/);
    if (method === 'PATCH' && txPatch) {
      const tx = store.finance.transactions.find(t => t.id === txPatch[1]);
      if (!tx) return sendJson(res, 404, { error: 'تراکنش پیدا نشد.' });
      const b = await readBody(req);
      if (b.category !== undefined) tx.category = String(b.category).trim() || tx.category;
      if (b.counterparty !== undefined) tx.counterparty = String(b.counterparty).trim();
      if (b.note !== undefined) tx.note = String(b.note).trim();
      if (b.projectId !== undefined) tx.projectId = b.projectId || null;
      tx.categorized = true;
      saveStore();
      return sendJson(res, 200, { ok: true, transaction: tx });
    }

    const txDel = pathname.match(/^\/api\/finance\/transactions\/([^/]+)$/);
    if (method === 'DELETE' && txDel) {
      const idx = store.finance.transactions.findIndex(t => t.id === txDel[1]);
      if (idx === -1) return sendJson(res, 404, { error: 'تراکنش پیدا نشد.' });
      store.finance.transactions.splice(idx, 1);
      saveStore();
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'GET' && pathname === '/api/finance/transactions.csv') {
      const rows = [['تاریخ', 'نوع', 'مبلغ (تومان)', 'دسته‌بندی', 'حساب', 'شرح', 'منبع']];
      for (const tx of store.finance.transactions) {
        const acc = store.finance.accounts.find(a => a.id === tx.accountId)?.name || '-';
        const j = formatJalaliFull(tx.date || formatIsoDateInTehran()).short;
        const typeFa = tx.type === 'INCOME' ? 'درآمد' : (tx.type === 'TRANSFER' ? 'انتقال' : 'هزینه');
        rows.push([j, typeFa, tx.amount, tx.category, acc, tx.note, tx.source]);
      }
      const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="personal-os-transactions.csv"'
      });
      return res.end(csv);
    }

    // Manual SMS simulator & Needs-Review approval
    if (method === 'POST' && pathname === '/api/finance/sms/test') {
      const b = await readBody(req);
      if (!b.text) return sendJson(res, 400, { error: 'متن پیامک را وارد کنید.' });
      const result = processIncomingSms(b.text, b.sender || '', b.receivedAt, user.name);
      return sendJson(res, 200, { ok: true, ...result });
    }

    const smsApprove = pathname.match(/^\/api\/finance\/sms\/([^/]+)\/approve$/);
    if (method === 'POST' && smsApprove) {
      const log = store.finance.smsLogs.find(s => s.id === smsApprove[1]);
      if (!log) return sendJson(res, 404, { error: 'پیامک پیدا نشد.' });
      const b = await readBody(req);
      const acc = store.finance.accounts.find(a => a.id === b.accountId);
      const amount = Number(b.amount || log.parsed?.amount || 0);
      const type = b.type || log.parsed?.type || 'EXPENSE';
      if (!acc || amount <= 0) return sendJson(res, 400, { error: 'حساب و مبلغ معتبر را انتخاب کنید.' });
      if (log.parsed?.balance !== null && log.parsed?.balance !== undefined && b.syncBalance !== false) {
        acc.balance = log.parsed.balance;
      } else {
        acc.balance = Number(acc.balance || 0) + (type === 'INCOME' ? amount : -amount);
      }
      acc.updatedAt = new Date().toISOString();
      store.finance.transactions.unshift({
        id: uid('tx'),
        type,
        amount,
        category: b.category || (type === 'INCOME' ? 'واریز بانکی' : 'هزینه بانکی'),
        accountId: acc.id,
        projectId: b.projectId || null,
        note: b.note || log.parsed?.note || 'تایید دستی پیامک',
        counterparty: b.counterparty || '',
        categorized: Boolean(b.category || b.counterparty),
        date: formatIsoDateInTehran(),
        source: 'SMS'
      });
      log.status = 'PARSED';
      log.matchedAccountId = acc.id;
      saveStore();
      return sendJson(res, 200, { ok: true });
    }

    const smsDel = pathname.match(/^\/api\/finance\/sms\/([^/]+)$/);
    if (method === 'DELETE' && smsDel) {
      const idx = store.finance.smsLogs.findIndex(s => s.id === smsDel[1]);
      if (idx !== -1) { store.finance.smsLogs.splice(idx, 1); saveStore(); }
      return sendJson(res, 200, { ok: true });
    }

    // Installments
    if (method === 'POST' && pathname === '/api/finance/installments') {
      const b = await readBody(req);
      if (!b.title || !b.monthlyAmount) return sendJson(res, 400, { error: 'عنوان و مبلغ قسط الزامی است.' });
      const ins = {
        id: uid('ins'),
        title: String(b.title).trim(),
        provider: b.provider || 'وام',
        monthlyAmount: Number(b.monthlyAmount),
        totalCount: Math.max(1, Number(b.totalCount || 1)),
        paidCount: Math.max(0, Number(b.paidCount || 0)),
        dueDay: Math.min(31, Math.max(1, Number(b.dueDay || 1))),
        accountId: b.accountId || (store.finance.accounts[0]?.id || null)
      };
      store.finance.installments.push(ins);
      saveStore();
      return sendJson(res, 201, { ok: true, installment: ins });
    }

    const insPay = pathname.match(/^\/api\/finance\/installments\/([^/]+)\/pay$/);
    if (method === 'POST' && insPay) {
      const ins = store.finance.installments.find(i => i.id === insPay[1]);
      if (!ins) return sendJson(res, 404, { error: 'قسط پیدا نشد.' });
      if (ins.paidCount >= ins.totalCount) return sendJson(res, 400, { error: 'تمامی اقساط پرداخت شده‌اند.' });
      const b = await readBody(req);
      const acc = store.finance.accounts.find(a => a.id === (b.accountId || ins.accountId));
      ins.paidCount += 1;
      if (acc) {
        acc.balance -= Number(ins.monthlyAmount);
        acc.updatedAt = new Date().toISOString();
      }
      store.finance.transactions.unshift({
        id: uid('tx'),
        type: 'EXPENSE',
        amount: Number(ins.monthlyAmount),
        category: 'اقساط و وام',
        accountId: acc ? acc.id : null,
        projectId: null,
        note: `پرداخت قسط ${ins.paidCount} از ${ins.totalCount} (${ins.title})`,
        date: formatIsoDateInTehran(),
        source: 'INSTALLMENT'
      });
      saveStore();
      return sendJson(res, 200, { ok: true, installment: ins });
    }

    const insDel = pathname.match(/^\/api\/finance\/installments\/([^/]+)$/);
    if (method === 'DELETE' && insDel) {
      const idx = store.finance.installments.findIndex(i => i.id === insDel[1]);
      if (idx !== -1) { store.finance.installments.splice(idx, 1); saveStore(); }
      return sendJson(res, 200, { ok: true });
    }

    // Anti-inflation Assets & Prices
    if (method === 'POST' && pathname === '/api/finance/assets') {
      const b = await readBody(req);
      if (!b.title || Number(b.quantity) <= 0) return sendJson(res, 400, { error: 'عنوان و مقدار معتبر وارد کنید.' });
      const unitMap = { GOLD: 'گرم', SILVER: 'گرم', COPPER: 'کیلوگرم', CRYPTO: 'تتر', BTC: 'بیت‌کوین', CASH: 'تومان' };
      const asset = {
        id: uid('ast'),
        type: b.type || 'GOLD',
        title: String(b.title).trim(),
        quantity: Number(b.quantity),
        unit: b.unit || unitMap[b.type] || 'واحد',
        avgBuyPrice: Number(b.avgBuyPrice || store.finance.prices[b.type] || 0),
        projectId: b.projectId || null
      };
      store.finance.assets.push(asset);
      saveStore();
      return sendJson(res, 201, { ok: true, asset });
    }

    const assetDel = pathname.match(/^\/api\/finance\/assets\/([^/]+)$/);
    if (method === 'DELETE' && assetDel) {
      const idx = store.finance.assets.findIndex(a => a.id === assetDel[1]);
      if (idx !== -1) { store.finance.assets.splice(idx, 1); saveStore(); }
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'PATCH' && pathname === '/api/finance/prices') {
      const b = await readBody(req);
      const p = store.finance.prices;
      for (const k of ['GOLD', 'SILVER', 'COPPER', 'CRYPTO', 'BTC', 'usdtToman']) {
        if (b[k] !== undefined && Number(b[k]) > 0) p[k] = Number(b[k]);
      }
      if (b.autoSync !== undefined) p.autoSync = Boolean(b.autoSync);
      p.lastUpdated = new Date().toISOString();
      p.sources.manual = 'ویرایش دستی';
      saveStore();
      return sendJson(res, 200, { ok: true, prices: p });
    }

    // ---- Fitness ----
    if (method === 'POST' && pathname === '/api/fitness/weight') {
      const b = await readBody(req);
      const w = Number(b.weight);
      if (!w || w < 25 || w > 250) return sendJson(res, 400, { error: 'وزن معتبر وارد کنید.' });
      const date = b.date || formatIsoDateInTehran();
      const targetId = ['u_owner', 'u_partner'].includes(b.userId) ? b.userId : user.id;
      const existing = store.fitness.weights.find(x => x.userId === targetId && x.date === date);
      if (existing) existing.weight = w;
      else store.fitness.weights.push({ id: uid('wt'), userId: targetId, date, weight: w });
      store.fitness.weights.sort((a, b2) => a.date.localeCompare(b2.date));
      saveStore();
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'POST' && pathname === '/api/fitness/habit') {
      const b = await readBody(req);
      const date = b.date || formatIsoDateInTehran();
      const targetId = ['u_owner', 'u_partner'].includes(b.userId) ? b.userId : user.id;
      let h = store.fitness.habits.find(x => x.userId === targetId && x.date === date);
      if (!h) {
        h = { id: uid('hb'), userId: targetId, date, workout: false, nutrition: 'GREEN', water: 0 };
        store.fitness.habits.push(h);
      }
      if (b.workout !== undefined) h.workout = Boolean(b.workout);
      if (b.nutrition !== undefined) h.nutrition = b.nutrition;
      if (b.water !== undefined) h.water = Math.max(0, Math.min(20, Number(b.water)));
      saveStore();
      return sendJson(res, 200, { ok: true, habit: h });
    }

    if (method === 'POST' && pathname === '/api/fitness/habits') {
      const b = await readBody(req);
      if (!b.title || !String(b.title).trim()) return sendJson(res, 400, { error: 'عنوان عادت الزامی است.' });
      const habit = {
        id: uid('ch'),
        userId: user.id,
        ownerId: ['u_owner', 'u_partner'].includes(b.ownerId) ? b.ownerId : user.id,
        title: String(b.title).trim(),
        icon: String(b.icon || '🌱').trim() || '🌱',
        color: ['#22c55e','#0ea5e9','#a855f7','#f59e0b','#ef4444','#ec4899','#14b8a6'].includes(b.color) ? b.color : '#22c55e',
        goalText: String(b.goalText || '').trim().slice(0, 80),
        createdAt: new Date().toISOString()
      };
      store.fitness.customHabits.push(habit);
      saveStore();
      return sendJson(res, 201, { ok: true, habit });
    }

    const habitCheckMatch = pathname.match(/^\/api\/fitness\/habits\/([^/]+)\/check$/);
    if (method === 'POST' && habitCheckMatch) {
      const habit = store.fitness.customHabits.find(h => h.id === habitCheckMatch[1]);
      if (!habit) return sendJson(res, 404, { error: 'عادت پیدا نشد.' });
      const b = await readBody(req);
      const today = formatIsoDateInTehran();
      const date = b.date || today;
      const yesterdayDate = new Date(today + 'T00:00:00Z');
      yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
      const yesterday = yesterdayDate.toISOString().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (date !== today && date !== yesterday)) {
        return sendJson(res, 400, { error: 'ثبت نمره عادت فقط برای امروز و دیروز ممکن است.' });
      }
      const value = b.value !== undefined && b.value !== null
        ? Math.max(0, Math.min(1, Number(b.value) || 0))
        : (b.done === false ? 0 : 1);
      const done = value > 0;
      let check = store.fitness.habitChecks.find(c => c.habitId === habit.id && c.date === date);
      if (!check) {
        check = { id: uid('hc'), userId: habit.ownerId || habit.userId, habitId: habit.id, date, done, value };
        store.fitness.habitChecks.push(check);
      } else {
        check.done = done;
        check.value = value;
      }
      saveStore();
      return sendJson(res, 200, { ok: true, check });
    }

    const habitMatch = pathname.match(/^\/api\/fitness\/habits\/([^/]+)$/);
    if (method === 'DELETE' && habitMatch) {
      const idx = store.fitness.customHabits.findIndex(h => h.id === habitMatch[1]);
      if (idx === -1) return sendJson(res, 404, { error: 'عادت پیدا نشد.' });
      store.fitness.customHabits.splice(idx, 1);
      store.fitness.habitChecks = store.fitness.habitChecks.filter(c => c.habitId !== habitMatch[1]);
      saveStore();
      return sendJson(res, 200, { ok: true });
    }

    // ---- Agents & Webhooks UI Management ----
    if (method === 'POST' && pathname === '/api/agents/keys') {
      const b = await readBody(req);
      if (!b.name) return sendJson(res, 400, { error: 'نام کلید الزامی است.' });
      const rawKey = `agent_${crypto.randomBytes(24).toString('hex')}`;
      const keyObj = {
        id: uid('key'),
        name: String(b.name).trim(),
        prefix: rawKey.slice(0, 12),
        hash: sha256(rawKey),
        scopes: Array.isArray(b.scopes) && b.scopes.length ? b.scopes : ['finance:write'],
        active: true,
        createdAt: new Date().toISOString(),
        lastUsedAt: null
      };
      store.agents.apiKeys.unshift(keyObj);
      saveStore();
      const { hash, ...safe } = keyObj;
      return sendJson(res, 201, { ok: true, key: safe, rawKey });
    }

    const keyMatch = pathname.match(/^\/api\/agents\/keys\/([^/]+)$/);
    if (keyMatch) {
      const idx = store.agents.apiKeys.findIndex(k => k.id === keyMatch[1]);
      if (idx === -1) return sendJson(res, 404, { error: 'کلید پیدا نشد.' });
      if (method === 'PATCH') {
        const b = await readBody(req);
        if (b.active !== undefined) store.agents.apiKeys[idx].active = Boolean(b.active);
        saveStore();
        return sendJson(res, 200, { ok: true });
      }
      if (method === 'DELETE') {
        store.agents.apiKeys.splice(idx, 1);
        saveStore();
        return sendJson(res, 200, { ok: true });
      }
    }

    if (method === 'POST' && pathname === '/api/agents/webhooks') {
      const b = await readBody(req);
      if (!b.url) return sendJson(res, 400, { error: 'آدرس وب‌هوک الزامی است.' });
      const wh = {
        id: uid('wh'),
        url: String(b.url).trim(),
        secret: String(b.secret || crypto.randomBytes(12).toString('hex')),
        events: Array.isArray(b.events) && b.events.length ? b.events : ['step.completed', 'sms.parsed'],
        active: true,
        createdAt: new Date().toISOString()
      };
      store.agents.webhooks.unshift(wh);
      saveStore();
      return sendJson(res, 201, { ok: true, webhook: wh });
    }

    const whDel = pathname.match(/^\/api\/agents\/webhooks\/([^/]+)$/);
    if (method === 'DELETE' && whDel) {
      const idx = store.agents.webhooks.findIndex(w => w.id === whDel[1]);
      if (idx !== -1) { store.agents.webhooks.splice(idx, 1); saveStore(); }
      return sendJson(res, 200, { ok: true });
    }

    const whTest = pathname.match(/^\/api\/agents\/webhooks\/([^/]+)\/test$/);
    if (method === 'POST' && whTest) {
      const wh = store.agents.webhooks.find(w => w.id === whTest[1]);
      if (!wh) return sendJson(res, 404, { error: 'وب‌هوک پیدا نشد.' });
      const body = JSON.stringify({ event: 'webhook.test', timestamp: new Date().toISOString(), data: { ok: true, by: user.name } });
      const sig = crypto.createHmac('sha256', wh.secret || '').update(body).digest('hex');
      try {
        const r = await fetch(wh.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-webhook-signature': `sha256=${sig}` },
          body
        });
        return sendJson(res, 200, { ok: r.ok, status: r.status });
      } catch (e) {
        return sendJson(res, 502, { ok: false, error: e.message });
      }
    }

    return sendJson(res, 404, { error: 'مسیر API پیدا نشد.' });
  }

  // 6. Static Assets & SPA Fallback
  let safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  if (safePath === '/' || safePath === '') safePath = '/index.html';
  let filePath = path.join(PUBLIC_DIR, safePath);
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  }
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheHeader = (safePath === '/sw.js' || ext === '.html') ? 'no-cache' : 'public, max-age=604800';
  res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': cacheHeader });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((err) => {
    if (err.message === 'INVALID_JSON') return sendJson(res, 400, { error: 'ساختار JSON نامعتبر است.' });
    if (err.message === 'PAYLOAD_TOO_LARGE') return sendJson(res, 413, { error: 'حجم درخواست بیش از حد مجاز است.' });
    console.error('Unhandled error:', err);
    sendJson(res, 500, { error: 'خطای داخلی سرور' });
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Personal OS Calm 2027 listening on http://0.0.0.0:${PORT}`);
  // Warm up live prices silently on startup
  if (store.finance.prices.autoSync) {
    refreshMarketPrices(false).catch(() => {});
  }
});

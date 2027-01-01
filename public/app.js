'use strict';

// ---------------- Jalali Calendar Helper (Browser) ----------------
const J_BREAKS = [-61,9,38,199,426,686,756,818,1111,1181,1210,1635,2060,2097,2192,2262,2324,2394,2456,3178];
const J_MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const J_DAYS_SHORT = ['ش','ی','د','س','چ','پ','ج'];

function idiv(a, b) { return Math.trunc(a / b); }
function imod(a, b) { return a - idiv(a, b) * b; }
function jalCal(jy) {
  const gy = jy + 621;
  let leapJ = -14, jp = J_BREAKS[0], jump = 0;
  for (let i = 1; i < J_BREAKS.length; i++) {
    const jm = J_BREAKS[i]; jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + idiv(jump, 33) * 8 + idiv(imod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + idiv(n, 33) * 8 + idiv(imod(n, 33) + 3, 4);
  if (imod(jump, 33) === 4 && (jump - n) === 4) leapJ += 1;
  const leapG = idiv(gy, 4) - idiv((idiv(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if ((jump - n) < 6) n = n - jump + idiv(jump + 4, 33) * 33;
  let leap = imod(imod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}
function g2d(gy, gm, gd) {
  let d = idiv((gy + idiv(gm - 8, 6) + 100100) * 1461, 4) + idiv(153 * imod(gm + 9, 12) + 2, 5) + gd - 34840408;
  return d - idiv(idiv(gy + 100100 + idiv(gm - 8, 6), 100) * 3, 4) + 752;
}
function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + idiv(idiv(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = idiv(imod(j, 1461), 4) * 5 + 308;
  const gd = idiv(imod(i, 153), 5) + 1;
  const gm = imod(idiv(i, 153), 12) + 1;
  const gy = idiv(j, 1461) - 100100 + idiv(8 - gm, 6);
  return { gy, gm, gd };
}
function j2d(jy, jm, jd) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - idiv(jm, 7) * (jm - 7) + jd - 1;
}
function d2j(jdn) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  let k = jdn - g2d(gy, 3, r.march);
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + idiv(k, 31), jd: imod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1; k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + idiv(k, 30), jd: imod(k, 30) + 1 };
}
function isoToJalali(iso) {
  if (!iso) return { jy: 1405, jm: 10, jd: 1 };
  const [y, m, d] = iso.split('-').map(Number);
  return d2j(g2d(y, m, d));
}
function jalaliToIso(jy, jm, jd) {
  const g = d2g(j2d(jy, jm, jd));
  return `${g.gy}-${String(g.gm).padStart(2,'0')}-${String(g.gd).padStart(2,'0')}`;
}
function jalaliMonthLen(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return jalCal(jy).leap === 0 ? 30 : 29;
}

// ---------------- Formatting & Helpers ----------------
const FA_DIGITS = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
function fa(v) { return String(v ?? '').replace(/\d/g, d => FA_DIGITS[Number(d)]); }
function toman(n) { return `${fa(Math.round(Number(n || 0)).toLocaleString('en-US'))} تومان`; }
function esc(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function daysBetween(isoA, isoB) {
  if (!isoA || !isoB) return 0;
  const a = new Date(isoA + 'T00:00:00Z').getTime();
  const b = new Date(isoB + 'T00:00:00Z').getTime();
  return Math.floor((b - a) / 86400000);
}
function projectProgress(p) {
  const steps = p.steps || [];
  if (!steps.length) return 0;
  const total = steps.reduce((s, x) => s + (Number(x.weight) || 1), 0);
  const done = steps.filter(x => x.done).reduce((s, x) => s + (Number(x.weight) || 1), 0);
  return total ? Math.round((done / total) * 100) : 0;
}
function projectFundedToman(projectId) {
  const prices = state.data?.finance?.prices || {};
  return (state.data?.finance?.assets || [])
    .filter(a => a.projectId === projectId)
    .reduce((sum, a) => sum + Number(a.quantity || 0) * Number(prices[a.type] || 1), 0);
}

function userName(id) {
  const u = (state.data?.users || []).find(x => x.id === id);
  if (u) return u.name === 'همسر' ? 'مهدیه' : u.name;
  return id === 'u_partner' ? 'مهدیه' : 'نوید';
}
function assigneeBadge(t) {
  const id = t.assignee || t.ownerId || 'u_owner';
  const cls = id === 'u_partner' ? 'badge-gold' : 'badge-accent';
  return `<span class="badge ${cls}">${esc(userName(id))}</span>`;
}
function jalaliDateLabel(iso) {
  if (!iso) return '';
  const j = isoToJalali(iso);
  return `${fa(j.jd)} ${J_MONTHS[j.jm - 1]}`;
}
function linkedTaskForStep(st) {
  return (state.data?.tasks || []).find(t => t.id === st.taskId || t.stepId === st.id) || null;
}
function taskProjectBadge(t) {
  if (!t.projectId) return '';
  const project = (state.data?.projects || []).find(p => p.id === t.projectId);
  if (!project) return '';
  const label = t.stepId ? `🎯 قدم پروژه: ${project.title}` : `🎯 ${project.title}`;
  return `<span class="badge badge-accent badge-ellipsis" title="${esc(label)}">${esc(label)}</span>`;
}
function openStepScheduleModal() {
  const sch = state.stepSchedule;
  if (!sch) return;
  const project = (state.data.projects || []).find(p => p.id === sch.projectId);
  const step = (project?.steps || []).find(x => x.id === sch.stepId);
  if (!project || !step) return;
  const linked = linkedTaskForStep(step);
  const daysInMonth = jalaliMonthLen(sch.jy, sch.jm);
  const firstIso = jalaliToIso(sch.jy, sch.jm, 1);
  const startOffset = (new Date(firstIso + 'T00:00:00Z').getUTCDay() + 1) % 7;
  let cells = '';
  for (let i = 0; i < startOffset; i++) cells += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = jalaliToIso(sch.jy, sch.jm, d);
    cells += `<button type="button" class="cal-day ${iso === state.data.today ? 'today' : ''} ${iso === sch.dueDate ? 'selected' : ''}" data-step-cal-select="${iso}">${fa(d)}</button>`;
  }
  const users = state.data.users || [{ id: 'u_owner', name: 'نوید' }, { id: 'u_partner', name: 'مهدیه' }];
  openModal(linked ? 'تغییر روز خاص قدم' : 'چسباندن قدم به یک روز خاص', `
    <form id="scheduleStepForm" data-project-id="${esc(project.id)}" data-step-id="${esc(step.id)}" class="stack-sm">
      <div>
        <div class="strong">${esc(step.title)}</div>
        <div class="small muted">پروژه: ${esc(project.title)} · این قدم کار حتمی (MUST DO) روز انتخاب‌شده می‌شود.</div>
      </div>
      <div class="row-between">
        <button type="button" class="icon-btn" data-step-cal-nav="-1">→</button>
        <strong>${J_MONTHS[sch.jm - 1]} ${fa(sch.jy)}</strong>
        <button type="button" class="icon-btn" data-step-cal-nav="1">←</button>
      </div>
      <div class="cal-grid">
        ${J_DAYS_SHORT.map(d => `<div class="cal-head">${d}</div>`).join('')}
        ${cells}
      </div>
      <div class="small muted">روز انتخاب‌شده: <strong>${jalaliDateLabel(sch.dueDate)} ${fa(isoToJalali(sch.dueDate).jy)}</strong></div>
      <label class="field"><span>برای چه کسی؟</span>
        <select name="assignee" id="stepScheduleAssignee">${users.map(u => `<option value="${esc(u.id)}" ${u.id === sch.assignee ? 'selected' : ''}>${esc(u.name === 'همسر' ? 'مهدیه' : u.name)}</option>`).join('')}</select>
      </label>
      <button type="submit" class="btn btn-primary">${linked ? 'ذخیره روز جدید' : 'ثبت به‌عنوان کار حتمی این روز 📅'}</button>
      ${linked ? `<button type="button" class="btn btn-danger" data-unschedule-step="${esc(project.id)}:${esc(step.id)}">برداشتن زمان‌بندی (حذف کار حتمی)</button>` : ''}
    </form>
  `);
}
function habitOwnerBadge(h) {
  const id = h.ownerId || h.userId || 'u_owner';
  const cls = id === 'u_partner' ? 'badge-gold' : 'badge-accent';
  return `<span class="badge ${cls}">${esc(userName(id))}</span>`;
}
function ownerSelectHtml() {
  const cur = state.data?.user?.id || 'u_owner';
  return `<select name="ownerId" title="برای چه کسی؟" style="width:auto">
    <option value="u_owner" ${cur === 'u_owner' ? 'selected' : ''}>برای نوید</option>
    <option value="u_partner" ${cur === 'u_partner' ? 'selected' : ''}>برای مهدیه</option>
  </select>`;
}
function habitCheckValue(checks, habitId, date) {
  const c = (checks || []).find(x => x.habitId === habitId && x.date === date);
  if (!c) return 0;
  if (c.value !== undefined && c.value !== null) return Math.max(0, Math.min(1, Number(c.value) || 0));
  return c.done ? 1 : 0;
}
function habitFractionLabel(v) {
  if (v <= 0) return '';
  if (v >= 1) return '✓';
  if (Math.abs(v - 1/3) < 0.04) return '⅓';
  if (Math.abs(v - 0.5) < 0.04) return '½';
  if (Math.abs(v - 2/3) < 0.04) return '⅔';
  return fa(Math.round(v * 100)) + '٪';
}
function habitScoreEditable(date, today) {
  return date === today || date === addDaysIso(today, -1);
}
function habitCellStyle(color, v) {
  if (v <= 0) return '';
  const alpha = Math.round((0.25 + 0.75 * v) * 100);
  return `background:color-mix(in srgb, ${color} ${alpha}%, transparent);border-color:${color};color:#fff`;
}
function addDaysIso(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function weekStartIso(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  const offset = (d.getUTCDay() + 1) % 7; // شنبه = شروع هفته
  return addDaysIso(iso, -offset);
}

// ---------------- Global State ----------------
const state = {
  data: null,
  weather: null,
  view: 'home',
  plannerTab: 'DAILY',
  financeTab: 'accounts',
  analysisRange: 'month',
  habitTab: null,
  fitnessTab: null,
  selectedDate: null,
  stepSchedule: null,
  calJy: 1405,
  calJm: 10,
  citySearchMode: false,
  cityResults: []
};

const THEME_COLORS = {
  burgundy: '#6b1d35',
  night: '#141216',
  forest: '#264a3a',
  navy: '#213756'
};
const THEME_ORDER = ['burgundy', 'night', 'forest', 'navy'];

// ---------------- API Helper & UI Primitives ----------------
async function api(url, opts = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && url !== '/api/auth/login') {
      showLogin();
    }
    throw new Error(json.error || `خطای سرور (${res.status})`);
  }
  return json;
}

let toastTimer = null;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

function openModal(title, html) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = html;
  document.getElementById('modalBackdrop').classList.remove('hidden');
}
function closeModal() {
  document.getElementById('modalBackdrop').classList.add('hidden');
}

function applyTheme(theme, persist = false) {
  const t = THEME_COLORS[theme] ? theme : 'burgundy';
  document.documentElement.setAttribute('data-theme', t);
  document.getElementById('metaThemeColor').setAttribute('content', THEME_COLORS[t]);
  document.querySelectorAll('.theme-dot').forEach(b => b.classList.toggle('active', b.dataset.themeSet === t));
  if (state.data?.user) state.data.user.theme = t;
  if (persist) {
    api('/api/me/prefs', { method: 'PATCH', body: JSON.stringify({ theme: t }) }).catch(() => {});
  }
}

function showLogin() {
  document.getElementById('appShell').classList.add('hidden');
  document.getElementById('loginView').classList.remove('hidden');
}

async function loadBootstrap(alsoWeather = false) {
  const data = await api('/api/bootstrap');
  state.data = data;
  if (!state.selectedDate) {
    state.selectedDate = data.today;
    const j = isoToJalali(data.today);
    state.calJy = j.jy;
    state.calJm = j.jm;
  }
  applyTheme(data.user.theme || 'burgundy', false);
  document.getElementById('sideUserBadge').textContent = `${data.user.name} (${data.user.role === 'OWNER' ? 'مالک' : 'همسر'})`;
  document.getElementById('hdrJalali').textContent = data.todayJalali.label;
  document.getElementById('hdrGreg').textContent = data.todayJalali.gregLabel;
  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('appShell').classList.remove('hidden');
  render();
  if (alsoWeather || !state.weather) {
    loadWeather(data.user.city);
  }
}

async function loadWeather(city) {
  const c = city || state.data?.user?.city || { name: 'کاشمر', province: 'خراسان رضوی', lat: 35.2383, lon: 58.4656 };
  try {
    const q = new URLSearchParams({ lat: c.lat, lon: c.lon, name: c.name, province: c.province || '' });
    state.weather = await api(`/api/weather?${q.toString()}`);
    if (state.view === 'home') render();
  } catch {
    state.weather = { cityName: c.name, province: c.province, error: true };
    if (state.view === 'home') render();
  }
}

async function refreshLivePrices(showToast = true) {
  try {
    if (showToast) toast('در حال دریافت قیمت زنده فلزات و ارز...');
    const res = await api('/api/markets/refresh', { method: 'POST' });
    if (state.data) {
      state.data.finance.prices = res.prices;
      state.data.netWorth = res.netWorth;
    }
    render();
    if (showToast) toast('قیمت طلا، نقره، مس و تتر بروزرسانی شد ✓');
  } catch (e) {
    if (showToast) toast(e.message);
  }
}

function setView(v) {
  state.view = v;
  document.querySelectorAll('[data-view]').forEach(el => {
    el.classList.toggle('active', el.dataset.view === v);
  });
  render();
}

// ---------------- Renderers ----------------
function render() {
  if (!state.data) return;
  const root = document.getElementById('viewContainer');
  if (state.view === 'home') root.innerHTML = renderHome();
  else if (state.view === 'projects') root.innerHTML = renderProjects();
  else if (state.view === 'planner') root.innerHTML = renderPlanner();
  else if (state.view === 'finance') root.innerHTML = renderFinance();
  else if (state.view === 'fitness') root.innerHTML = renderFitness();
  else if (state.view === 'habits') root.innerHTML = renderHabits();
  else if (state.view === 'agents') root.innerHTML = renderAgents();
}

function renderWeatherCard() {
  const userCity = state.data.user.city || state.data.presetCities[0];
  const w = state.weather;
  const presets = state.data.presetCities || [];
  const inPresets = presets.some(c => c.name === userCity.name);

  let bodyHtml = `<div class="muted small">در حال دریافت دمای ${esc(userCity.name)}...</div>`;
  if (w && w.error) {
    bodyHtml = `<div class="muted small">دریافت آب‌وهوای ${esc(userCity.name)} موقتاً ناموفق بود.</div>`;
  } else if (w) {
    bodyHtml = `
      <div class="weather-main">
        <div>
          <div class="weather-temp num">${fa(w.temp)}°</div>
          <div class="small strong">${esc(w.label)}</div>
        </div>
        <div class="weather-icon">${w.icon}</div>
      </div>
      <div class="weather-meta">
        <span>حس واقعی: ${fa(w.feelsLike)}°</span>
        ${w.min !== null ? `<span>کمینه/بیشینه: ${fa(w.min)}° / ${fa(w.max)}°</span>` : ''}
        <span>رطوبت: ${fa(w.humidity)}٪</span>
        <span>باد: ${fa(w.wind)} km/h</span>
      </div>
    `;
  }

  return `
    <div class="card weather-card">
      <div class="row-between">
        <div>
          <div class="card-title">آب‌وهوای ${esc(userCity.name)}</div>
          <div class="small muted">${esc(userCity.province || 'ایران')} · Open-Meteo</div>
        </div>
        <div class="city-picker-bar">
          <select id="cityQuickSelect" style="width:auto;min-width:120px" title="انتخاب سریع شهر">
            ${!inPresets ? `<option value="custom" selected>${esc(userCity.name)}</option>` : ''}
            ${presets.map(c => `<option value="${esc(c.id)}" ${c.name === userCity.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
          <button class="icon-btn" id="toggleCitySearchBtn" title="جستجوی هر شهر دلخواه">🔍</button>
        </div>
      </div>
      ${state.citySearchMode ? `
        <div>
          <input type="text" id="citySearchInput" placeholder="نام شهر را تایپ کنید (مثلاً: خلیل‌آباد، یزد، استانبول)..." />
          <div id="citySearchResults" class="city-search-dropdown hidden"></div>
        </div>
      ` : ''}
      ${bodyHtml}
    </div>
  `;
}

function renderHome() {
  const { projects, tasks, finance, netWorth, fitness, today, user } = state.data;
  const prices = finance.prices || {};
  const overall = projects.length
    ? Math.round(projects.reduce((s, p) => s + projectProgress(p), 0) / projects.length)
    : 0;
  const dashOffset = 226 - (226 * overall) / 100;

  const mustDo = tasks.filter(t => !t.done && t.priority === 'MUST_DO');
  const todayTasks = tasks.filter(t => t.dueDate === today || t.scope === 'DAILY').slice(0, 6);
  const reviewCount = (finance.smsLogs || []).filter(s => s.status === 'NEEDS_REVIEW').length;
  const todayHabit = (fitness.habits || []).find(h => h.date === today && h.userId === user.id) || { workout: false, nutrition: 'GREEN', water: 0 };

  return `
    <div class="stack-lg">
      ${mustDo.length ? `
        <div class="alert-banner row-between">
          <div>
            <strong>کارهای اجباری (MUST DO):</strong>
            ${mustDo.slice(0, 2).map(t => `<span style="margin-right:8px">• ${esc(t.title)}</span>`).join('')}
          </div>
          <button class="btn btn-danger btn-sm" data-goto="planner">مشاهده</button>
        </div>
      ` : ''}

      <div class="grid grid-home-top">
        <div class="card card-accent">
          <div class="ring-wrap">
            <svg class="ring-svg" viewBox="0 0 84 84">
              <circle cx="42" cy="42" r="36" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="7"></circle>
              <circle cx="42" cy="42" r="36" fill="none" stroke="#f9f5f0" stroke-width="7"
                stroke-linecap="round" stroke-dasharray="226" stroke-dashoffset="${dashOffset}"
                transform="rotate(-90 42 42)"></circle>
              <text x="42" y="47" text-anchor="middle" fill="#ffffff" font-size="16" font-weight="800">${fa(overall)}٪</text>
            </svg>
            <div style="flex:1">
              <div class="small muted">چشم‌انداز ۱۴۰۵-۲۰۲۷</div>
              <div style="font-size:19px;font-weight:800;margin:2px 0">سلام ${esc(state.data.user.name)} عزیز ✦</div>
              <div class="small muted">${fa(projects.length)} پروژه فعال · ارزش خالص کل: <strong style="color:#fff">${toman(netWorth.total)}</strong></div>
              <div class="row" style="margin-top:10px">
                <button class="btn btn-sm" style="background:rgba(255,255,255,0.16);color:#fff" data-goto="projects">+ پروژه</button>
                <button class="btn btn-sm" style="background:rgba(255,255,255,0.16);color:#fff" data-goto="finance">
                  حسابداری ${reviewCount ? `(${fa(reviewCount)} بررسی)` : ''}
                </button>
              </div>
            </div>
          </div>
        </div>

        ${renderWeatherCard()}
      </div>

      <!-- Live Free Metals & Currency Strip -->
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">قیمت زنده فلزات و ارز (API رایگان)</h3>
            <div class="small muted">
              ${prices.lastUpdated ? `آخرین بروزرسانی: ${new Date(prices.lastUpdated).toLocaleTimeString('fa-IR', { hour:'2-digit', minute:'2-digit' })}` : 'در حال دریافت...'}
              ${prices.sources?.usdt ? ` · تتر: ${esc(prices.sources.usdt)}` : ''}
              ${prices.sources?.gold ? ` · فلزات: ${esc(prices.sources.gold)}` : ''}
            </div>
          </div>
          <button class="btn btn-soft btn-sm" data-action="refresh-prices">↻ بروزرسانی</button>
        </div>
        <div class="metals-strip">
          <div class="metal-pill">
            <div class="label">طلای ۱۸ عیار (گرم)</div>
            <div class="val num">${toman(prices.GOLD)}</div>
            <div class="sub">${prices.xauUsd ? `اونس: $${fa(prices.xauUsd)}` : 'محاسبه خودکار'}</div>
          </div>
          <div class="metal-pill">
            <div class="label">نقره ۹۹۹ (گرم)</div>
            <div class="val num">${toman(prices.SILVER)}</div>
            <div class="sub">${prices.xagUsd ? `اونس: $${fa(prices.xagUsd)}` : 'محاسبه خودکار'}</div>
          </div>
          <div class="metal-pill">
            <div class="label">مس صنعتی (کیلوگرم)</div>
            <div class="val num">${toman(prices.COPPER)}</div>
            <div class="sub">${prices.copperUsdKg ? `جهانی: $${fa(prices.copperUsdKg)}/kg` : 'محاسبه خودکار'}</div>
          </div>
          <div class="metal-pill">
            <div class="label">تتر (USDT)</div>
            <div class="val num">${toman(prices.CRYPTO)}</div>
            <div class="sub">مبنای تبدیل تومانی</div>
          </div>
        </div>
      </div>

      <!-- Active Projects -->
      <div class="stack-sm">
        <div class="row-between">
          <h3 class="card-title">پروژه‌های فعال</h3>
          <button class="btn btn-ghost btn-sm" data-goto="projects">مدیریت همه ←</button>
        </div>
        <div class="grid grid-3">
          ${projects.map(p => {
            const pct = projectProgress(p);
            const next = (p.steps || []).find(s => !s.done);
            const funded = projectFundedToman(p.id);
            const fundPct = p.budgetGoal > 0 ? Math.min(100, Math.round((funded / p.budgetGoal) * 100)) : 0;
            return `
              <div class="card stack-sm">
                <div class="row-between">
                  <div class="row">
                    <span style="font-size:20px">${esc(p.icon)}</span>
                    <strong>${esc(p.title)}</strong>
                  </div>
                  <span class="badge ${p.visibility === 'PRIVATE' ? 'badge-warn' : 'badge-accent'}">${p.visibility === 'PRIVATE' ? 'خصوصی' : 'مشترک'}</span>
                </div>
                <div class="row-between small muted">
                  <span>پیشرفت وزن‌دار</span>
                  <strong class="num">${fa(pct)}٪</strong>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${esc(p.color || 'var(--accent)')}"></div></div>
                ${p.budgetGoal > 0 ? `
                  <div class="row-between small muted" style="margin-top:4px">
                    <span>تأمین بودجه (دارایی‌ها)</span>
                    <span class="num">${fa(fundPct)}٪</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill progress-fill-gold" style="width:${fundPct}%"></div></div>
                ` : ''}
                ${next ? `
                  <div class="list-item" style="margin-top:6px;padding:8px 10px">
                    <div class="row" style="flex:1;min-width:0">
                      <button class="check-box" data-toggle-step="${esc(p.id)}:${esc(next.id)}:1" title="تیک قدم بعدی">✓</button>
                      <span class="small" style="overflow:hidden;text-overflow:ellipsis">${esc(next.title)}</span>
                    </div>
                  </div>
                ` : `<div class="badge badge-ok">همه قدم‌ها کامل شد 🎉</div>`}
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Today Tasks & Quick Fitness -->
      <div class="grid grid-2">
        <div class="card stack-sm">
          <div class="card-header">
            <h3 class="card-title">کارهای امروز</h3>
            <button class="btn btn-soft btn-sm" data-action="modal-add-task">+ کار جدید</button>
          </div>
          ${todayTasks.length ? todayTasks.map(t => `
            <div class="list-item ${t.done ? 'done' : ''}">
              <div class="row">
                <button class="check-box ${t.done ? 'checked' : ''}" data-toggle-task="${esc(t.id)}:${t.done ? 0 : 1}">${t.done ? '✓' : ''}</button>
                <div>
                  <div class="item-title">${esc(t.title)}</div>
                  <div class="small muted">${t.priority === 'MUST_DO' ? '🔴 اجباری' : 'عادی'} ${taskProjectBadge(t)} ${t.waitingFor ? `· منتظر: ${esc(t.waitingFor)}` : ''}</div>
                </div>
              </div>
            </div>
          `).join('') : '<div class="muted small">برای امروز کاری ثبت نشده است.</div>'}
        </div>

        <div class="card stack-sm">
          <div class="card-header">
            <h3 class="card-title">چک سریع فیتنس امروز</h3>
            <button class="btn btn-ghost btn-sm" data-goto="fitness">جزئیات ←</button>
          </div>
          <div class="row-between list-item">
            <span>ورزش امروز</span>
            <button class="btn btn-sm ${todayHabit.workout ? 'btn-ok' : 'btn-soft'}" data-habit-workout="${todayHabit.workout ? 0 : 1}">
              ${todayHabit.workout ? 'انجام شد ✓' : 'ثبت ورزش'}
            </button>
          </div>
          <div class="row-between list-item">
            <span>تغذیه</span>
            <div class="row">
              ${[['GREEN','سبز'],['YELLOW','زرد'],['RED','قرمز']].map(([k,l]) => `
                <button class="btn btn-sm ${todayHabit.nutrition === k ? 'btn-primary' : 'btn-soft'}" data-habit-nut="${k}">${l}</button>
              `).join('')}
            </div>
          </div>
          <div class="row-between list-item">
            <span>لیوان آب (${fa(todayHabit.water)} / ۸)</span>
            <div class="row">
              <button class="icon-btn" data-habit-water="${Math.max(0, todayHabit.water - 1)}">−</button>
              <button class="icon-btn" data-habit-water="${Math.min(20, todayHabit.water + 1)}">+</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderProjects() {
  const { projects } = state.data;
  return `
    <div class="stack-lg">
      <div class="row-between">
        <div>
          <h2 style="margin:0">پروژه‌های ۱۴۰۵-۲۰۲۷</h2>
          <div class="small muted">مدیریت قدم‌های وزن‌دار، نقاط عطف و بودجه متصل به دارایی‌ها</div>
        </div>
        <button class="btn btn-primary" data-action="modal-add-project">+ پروژه جدید</button>
      </div>

      <div class="grid grid-2">
        ${projects.map(p => {
          const pct = projectProgress(p);
          const funded = projectFundedToman(p.id);
          const fundPct = p.budgetGoal > 0 ? Math.min(100, Math.round((funded / p.budgetGoal) * 100)) : 0;
          return `
            <div class="card stack-md">
              <div class="row-between">
                <div class="row">
                  <span style="font-size:24px">${esc(p.icon)}</span>
                  <div>
                    <div class="strong" style="font-size:16px">${esc(p.title)}</div>
                    <div class="small muted">${esc(p.category)} · ${p.visibility === 'PRIVATE' ? 'خصوصی' : 'مشترک'}</div>
                  </div>
                </div>
                <button class="btn btn-danger btn-sm" data-del-project="${esc(p.id)}">حذف</button>
              </div>

              <div>
                <div class="row-between small">
                  <span>پیشرفت کلی</span>
                  <strong class="num">${fa(pct)}٪</strong>
                </div>
                <div class="progress-track" style="margin-top:6px"><div class="progress-fill" style="width:${pct}%;background:${esc(p.color || 'var(--accent)')}"></div></div>
                <div class="row small muted" style="margin-top:6px">
                  ${[25,50,75,100].map(m => `<span class="badge ${pct >= m ? 'badge-ok' : ''}">${fa(m)}٪</span>`).join('')}
                </div>
              </div>

              ${p.budgetGoal > 0 ? `
                <div class="metal-pill">
                  <div class="row-between small">
                    <span>بودجه هدف: ${toman(p.budgetGoal)}</span>
                    <strong>${fa(fundPct)}٪ (${toman(funded)})</strong>
                  </div>
                  <div class="progress-track" style="margin-top:6px"><div class="progress-fill progress-fill-gold" style="width:${fundPct}%"></div></div>
                </div>
              ` : ''}

              <div class="stack-sm">
                ${(p.steps || []).map(st => {
                  const linked = linkedTaskForStep(st);
                  return `
                  <div class="list-item ${st.done ? 'done' : ''}">
                    <div class="row" style="flex:1;min-width:0;flex-wrap:wrap">
                      <button class="check-box ${st.done ? 'checked' : ''}" data-toggle-step="${esc(p.id)}:${esc(st.id)}:${st.done ? 0 : 1}">${st.done ? '✓' : ''}</button>
                      <span class="item-title">${esc(st.title)}</span>
                      <span class="badge">وزن ${fa(st.weight)}</span>
                      ${linked ? `<span class="badge badge-danger">📅 ${jalaliDateLabel(linked.dueDate)} · حتمی · ${esc(userName(linked.assignee || linked.ownerId))}</span>` : ''}
                    </div>
                    <div class="row" style="flex-shrink:0">
                      <button class="btn btn-soft btn-sm" data-schedule-step="${esc(p.id)}:${esc(st.id)}" title="چسباندن به یک روز خاص">${linked ? '📅 تغییر روز' : '📅 روز خاص'}</button>
                      <button class="icon-btn" data-edit-step="${esc(p.id)}:${esc(st.id)}" title="ویرایش قدم">✏️</button>
                      <button class="icon-btn" data-del-step="${esc(p.id)}:${esc(st.id)}" title="حذف قدم">✕</button>
                    </div>
                  </div>`;
                }).join('')}
                <form class="row" data-add-step-form="${esc(p.id)}">
                  <input type="text" name="title" placeholder="قدم جدید..." required style="flex:1" />
                  <input type="number" name="weight" value="20" min="1" max="100" style="width:76px" title="وزن" />
                  <button type="submit" class="btn btn-soft btn-sm">افزودن</button>
                </form>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderPlanner() {
  const { tasks, today } = state.data;
  const filtered = tasks.filter(t => t.scope === state.plannerTab);
  const waiting = tasks.filter(t => !t.done && t.waitingFor);

  const wStart = weekStartIso(today);
  const wEnd = addDaysIso(wStart, 6);
  const tj = isoToJalali(today);
  const open = tasks.filter(t => !t.done);
  const boxToday = open.filter(t => t.dueDate === today || t.scope === 'DAILY');
  const boxWeek = open.filter(t => t.scope === 'WEEKLY' || (t.dueDate && t.dueDate >= wStart && t.dueDate <= wEnd));
  const boxMonth = open.filter(t => {
    if (t.scope === 'MONTHLY') return true;
    if (!t.dueDate) return false;
    const dj = isoToJalali(t.dueDate);
    return dj.jy === tj.jy && dj.jm === tj.jm;
  });
  const taskBox = (title, list) => `
    <div class="card stack-sm">
      <h3 class="card-title">${title} (${fa(list.length)})</h3>
      ${list.length ? list.map(t => `
        <div class="list-item">
          <div class="row" style="flex:1">
            <button class="check-box" data-toggle-task="${esc(t.id)}:1"></button>
            <div>
              <div class="item-title">${esc(t.title)}</div>
              <div class="small muted">${assigneeBadge(t)} ${t.priority === 'MUST_DO' ? '<span class="badge badge-danger">اجباری</span>' : ''} ${taskProjectBadge(t)}</div>
            </div>
          </div>
        </div>`).join('') : '<div class="muted small">کاری نیست 🎉</div>'}
    </div>`;

  // Build Jalali month calendar
  const daysInMonth = jalaliMonthLen(state.calJy, state.calJm);
  const firstIso = jalaliToIso(state.calJy, state.calJm, 1);
  const firstG = new Date(firstIso + 'T00:00:00Z');
  // Saturday = 0 in Iranian week
  const startOffset = (firstG.getUTCDay() + 1) % 7;
  const taskDates = new Set(tasks.filter(t => !t.done).map(t => t.dueDate));

  let calCells = '';
  for (let i = 0; i < startOffset; i++) calCells += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = jalaliToIso(state.calJy, state.calJm, d);
    const cls = [
      'cal-day',
      iso === today ? 'today' : '',
      iso === state.selectedDate ? 'selected' : ''
    ].join(' ');
    calCells += `<button class="${cls}" data-cal-select="${iso}">${fa(d)}${taskDates.has(iso) ? '<div class="dot"></div>' : ''}</button>`;
  }

  return `
    <div class="stack-lg">
      <div class="row-between">
        <div>
          <h2 style="margin:0">برنامه‌ریز و تقویم شمسی</h2>
          <div class="small muted">مدیریت کارهای روزانه، هفتگی، ماهانه و پیگیری‌ها</div>
        </div>
        <button class="btn btn-primary" data-action="modal-add-task">+ کار جدید</button>
      </div>

      <div class="grid grid-3">
        ${taskBox('📌 کارهای امروز', boxToday)}
        ${taskBox('🗓️ کارهای این هفته', boxWeek)}
        ${taskBox('📅 کارهای این ماه', boxMonth)}
      </div>

      <div class="grid grid-2">
        <div class="card stack-md">
          <div class="row-between">
            <button class="icon-btn" data-cal-nav="-1">→</button>
            <strong>${J_MONTHS[state.calJm - 1]} ${fa(state.calJy)}</strong>
            <button class="icon-btn" data-cal-nav="1">←</button>
          </div>
          <div class="cal-grid">
            ${J_DAYS_SHORT.map(d => `<div class="cal-head">${d}</div>`).join('')}
            ${calCells}
          </div>
          <div class="small muted">تاریخ انتخابی: ${fa(isoToJalali(state.selectedDate).jd)} ${J_MONTHS[isoToJalali(state.selectedDate).jm - 1]} (${state.selectedDate})</div>
        </div>

        <div class="card stack-md">
          <div class="tabs">
            ${[['DAILY','روزانه'],['WEEKLY','هفتگی'],['MONTHLY','ماهانه']].map(([k,l]) => `
              <button class="tab-btn ${state.plannerTab === k ? 'active' : ''}" data-planner-tab="${k}">${l}</button>
            `).join('')}
          </div>
          <div class="stack-sm">
            ${filtered.length ? filtered.map(t => `
              <div class="list-item ${t.done ? 'done' : ''}">
                <div class="row" style="flex:1">
                  <button class="check-box ${t.done ? 'checked' : ''}" data-toggle-task="${esc(t.id)}:${t.done ? 0 : 1}">${t.done ? '✓' : ''}</button>
                  <div>
                    <div class="item-title">${esc(t.title)}</div>
                    <div class="small muted">${assigneeBadge(t)} ${t.priority === 'MUST_DO' ? '<span class="badge badge-danger">اجباری</span>' : ''} ${taskProjectBadge(t)} ${t.dueDate ? fa(isoToJalali(t.dueDate).jd) + ' ' + J_MONTHS[isoToJalali(t.dueDate).jm - 1] : ''}</div>
                  </div>
                </div>
                <button class="icon-btn" data-del-task="${esc(t.id)}">✕</button>
              </div>
            `).join('') : '<div class="muted small">کاری در این تب نیست.</div>'}
          </div>
        </div>
      </div>

      <div class="card stack-sm">
        <h3 class="card-title">منتظر پیگیری (هشدار بالای ۵ روز)</h3>
        ${waiting.length ? waiting.map(t => {
          const days = daysBetween(t.lastFollowUp || today, today);
          const overdue = days >= 5;
          return `
            <div class="list-item">
              <div>
                <div class="strong">${esc(t.title)}</div>
                <div class="small muted">منتظر: ${esc(t.waitingFor)} · آخرین پیگیری: ${fa(days)} روز پیش ${overdue ? '<span class="badge badge-danger">نیاز به پیگیری فوری</span>' : ''}</div>
              </div>
              <button class="btn btn-soft btn-sm" data-followup-task="${esc(t.id)}">ثبت پیگیری امروز</button>
            </div>
          `;
        }).join('') : '<div class="muted small">مورد منتظر پیگیری ندارید.</div>'}
      </div>
    </div>
  `;
}

function renderFinance() {
  const { finance, netWorth, projects } = state.data;
  const prices = finance.prices || {};
  const needsReview = (finance.smsLogs || []).filter(s => s.status === 'NEEDS_REVIEW');

  let tabContent = '';
  if (state.financeTab === 'accounts') {
    tabContent = `
      <div class="grid grid-2">
        <div class="card stack-sm">
          <div class="card-header">
            <h3 class="card-title">حساب‌ها و کارت‌های بانکی</h3>
            <button class="btn btn-primary btn-sm" data-action="modal-add-account">+ حساب جدید</button>
          </div>
          ${finance.accounts.map(a => `
            <div class="list-item">
              <div>
                <div class="strong">${esc(a.name)}</div>
                <div class="small muted">۴ رقم آخر: ${fa(a.last4 || '—')} · سرشماره: ${esc(a.sender || '—')}</div>
              </div>
              <div class="row">
                <strong class="num">${toman(a.balance)}</strong>
                <button class="btn btn-soft btn-sm" data-edit-account="${esc(a.id)}">✏️ ویرایش</button>
                <button class="icon-btn" data-del-account="${esc(a.id)}">✕</button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="card stack-md">
          <h3 class="card-title">انتقال بین حساب‌ها</h3>
          <form id="transferForm" class="stack-sm">
            <label class="field"><span>از حساب</span>
              <select name="fromId">${finance.accounts.map(a => `<option value="${esc(a.id)}">${esc(a.name)} (${toman(a.balance)})</option>`).join('')}</select>
            </label>
            <label class="field"><span>به حساب</span>
              <select name="toId">${finance.accounts.map((a,i) => `<option value="${esc(a.id)}" ${i===1?'selected':''}>${esc(a.name)}</option>`).join('')}</select>
            </label>
            <label class="field"><span>مبلغ (تومان)</span><input type="number" name="amount" min="1000" required /></label>
            <button type="submit" class="btn btn-primary">ثبت انتقال</button>
          </form>
        </div>
      </div>
    `;
  } else if (state.financeTab === 'transactions') {
    tabContent = `
      <div class="stack-md">
        ${needsReview.length ? `
          <div class="card stack-sm" style="border-color:var(--warn)">
            <h3 class="card-title">پیامک‌های نیازمند بررسی (${fa(needsReview.length)})</h3>
            ${needsReview.map(s => `
              <div class="list-item" style="flex-direction:column;align-items:stretch">
                <div class="small muted">فرستنده: ${esc(s.sender || 'نامشخص')} · ${esc(s.parsed?.reason || '')}</div>
                <div class="small" style="white-space:pre-wrap;background:var(--surface-soft);padding:8px;border-radius:10px">${esc(s.text)}</div>
                <form class="row" data-approve-sms="${esc(s.id)}">
                  <select name="accountId" style="flex:1">${finance.accounts.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select>
                  <select name="type" style="width:110px">
                    <option value="EXPENSE" ${s.parsed?.type === 'EXPENSE' ? 'selected' : ''}>هزینه</option>
                    <option value="INCOME" ${s.parsed?.type === 'INCOME' ? 'selected' : ''}>درآمد</option>
                  </select>
                  <input type="number" name="amount" value="${s.parsed?.amount || ''}" placeholder="مبلغ (تومان)" style="width:140px" required />
                  <button type="submit" class="btn btn-ok btn-sm">تایید و ثبت</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-sms="${esc(s.id)}">حذف</button>
                </form>
              </div>
            `).join('')}
          </div>
        ` : ''}


        ${finance.transactions.filter(tx => tx.source === 'SMS' && !tx.categorized).length ? `
          <div class="card stack-sm" style="border-color:var(--accent)">
            <h3 class="card-title">🏷️ تراکنش‌های پیامکی منتظر دسته‌بندی (${fa(finance.transactions.filter(tx => tx.source === 'SMS' && !tx.categorized).length)})</h3>
            <div class="small muted">مشخص کن هر واریز از کجا اومده و هر برداشت کجا خرج شده.</div>
            ${finance.transactions.filter(tx => tx.source === 'SMS' && !tx.categorized).map(tx => {
              const acc = finance.accounts.find(a => a.id === tx.accountId)?.name || '—';
              const cats = tx.type === 'INCOME' ? ['حقوق','فروش','طلب','وام','سود','هدیه','سایر درآمد'] : ['خوراک','خرید خانه','قسط','قبض','حمل‌ونقل','درمان','کسب‌وکار','سایر هزینه'];
              return `
              <div class="list-item" style="flex-direction:column;align-items:stretch">
                <div class="row-between">
                  <div class="strong">${tx.type==='INCOME'?'⬇️ واریز':'⬆️ برداشت'} · ${esc(acc)}</div>
                  <strong class="num" style="color:${tx.type==='INCOME'?'var(--ok)':'var(--danger)'}">${tx.type==='INCOME'?'+':'−'}${toman(tx.amount)}</strong>
                </div>
                <form class="stack-sm" data-categorize-tx="${esc(tx.id)}">
                  <div class="row">
                    <input type="text" name="counterparty" placeholder="${tx.type==='INCOME'?'از طرف چه کسی / از کجا؟':'به چه کسی / کجا خرج شد؟'}" style="flex:2" required />
                    <select name="category" style="flex:1">${cats.map(c => `<option value="${c}">${c}</option>`).join('')}</select>
                  </div>
                  <div class="row">
                    <input type="text" name="note" placeholder="توضیح (اختیاری)" style="flex:2" />
                    <select name="projectId" style="flex:1"><option value="">بدون پروژه</option>${projects.map(pr => `<option value="${esc(pr.id)}">${esc(pr.title)}</option>`).join('')}</select>
                    <button type="submit" class="btn btn-ok btn-sm">ثبت دسته‌بندی ✓</button>
                  </div>
                </form>
              </div>`;
            }).join('')}
          </div>
        ` : ''}

        <div class="grid grid-2">
          <div class="card stack-sm">
            <h3 class="card-title">ثبت تراکنش دستی</h3>
            <form id="txForm" class="stack-sm">
              <div class="row">
                <select name="type" style="flex:1"><option value="EXPENSE">هزینه</option><option value="INCOME">درآمد</option></select>
                <select name="accountId" style="flex:1">${finance.accounts.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select>
              </div>
              <input type="number" name="amount" placeholder="مبلغ به تومان" required />
              <div class="row">
                <input type="text" name="category" placeholder="دسته‌بندی (خوراک، قسط...)" style="flex:1" />
                <select name="projectId" style="flex:1"><option value="">بدون پروژه</option>${projects.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select>
              </div>
              <input type="text" name="note" placeholder="شرح تراکنش" />
              <button type="submit" class="btn btn-primary">ثبت تراکنش</button>
            </form>
          </div>

          <div class="card stack-sm">
            <h3 class="card-title">تست سریع پارسر پیامک بانکی</h3>
            <form id="smsTestForm" class="stack-sm">
              <input type="text" name="sender" placeholder="سرشماره (مثلاً 30003333 یا BlueBank)" />
              <textarea name="text" rows="3" placeholder="متن پیامک بانکی را اینجا پیست کنید تا ریال به تومان تبدیل و مانده همگام شود..."></textarea>
              <button type="submit" class="btn btn-soft">ارسال به پارسر</button>
            </form>
          </div>
        </div>

        <div class="card stack-sm">
          <div class="row-between">
            <h3 class="card-title">آخرین تراکنش‌ها</h3>
            <a class="btn btn-soft btn-sm" href="/api/finance/transactions.csv" download>⬇ خروجی CSV اکسل فارسی</a>
          </div>
          ${finance.transactions.slice(0, 30).map(tx => {
            const acc = finance.accounts.find(a => a.id === tx.accountId)?.name || '—';
            const j = isoToJalali(tx.date);
            return `
              <div class="list-item">
                <div>
                  <div class="strong">${esc(tx.counterparty ? tx.counterparty + ' · ' + tx.category : (tx.note || tx.category))}</div>
                  <div class="small muted">${fa(j.jd)} ${J_MONTHS[j.jm - 1]} · ${esc(acc)} · <span class="badge">${esc(tx.category || 'بدون دسته')}</span> · <span class="badge">${esc(tx.source)}</span>${tx.note && tx.counterparty ? ' · ' + esc(tx.note) : ''}</div>
                </div>
                <div class="row">
                  <strong class="num" style="color:${tx.type==='INCOME'?'var(--ok)':'var(--danger)'}">${tx.type==='INCOME'?'+':'−'}${toman(tx.amount)}</strong>
                  <button class="icon-btn" data-edit-tx="${esc(tx.id)}" title="ویرایش تراکنش">✏️</button>
                  <button class="icon-btn" data-del-tx="${esc(tx.id)}">✕</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else if (state.financeTab === 'installments') {
    tabContent = `
      <div class="card stack-md">
        <div class="row-between">
          <h3 class="card-title">وام‌ها و اقساط ماهانه</h3>
          <button class="btn btn-primary btn-sm" data-action="modal-add-installment">+ قسط جدید</button>
        </div>
        ${finance.installments.map(ins => {
          const done = ins.paidCount >= ins.totalCount;
          const pct = Math.round((ins.paidCount / ins.totalCount) * 100);
          return `
            <div class="list-item" style="flex-direction:column;align-items:stretch">
              <div class="row-between">
                <div>
                  <div class="strong">${esc(ins.title)} <span class="badge">${esc(ins.provider)}</span></div>
                  <div class="small muted">مبلغ هر قسط: ${toman(ins.monthlyAmount)} · سررسید روز ${fa(ins.dueDay)} هر ماه · پرداخت‌شده: ${fa(ins.paidCount)} از ${fa(ins.totalCount)}</div>
                </div>
                <div class="row">
                  ${!done ? `<button class="btn btn-ok btn-sm" data-pay-installment="${esc(ins.id)}">پرداخت قسط این ماه</button>` : `<span class="badge badge-ok">تسویه شد ✓</span>`}
                  <button class="icon-btn" data-del-installment="${esc(ins.id)}">✕</button>
                </div>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else if (state.financeTab === 'assets') {
    tabContent = `
      <div class="stack-md">
        <div class="card stack-sm">
          <div class="row-between">
            <div>
              <h3 class="card-title">قیمت‌های زنده فلزات و ارز (خودکار + قابل ویرایش)</h3>
              <div class="small muted">تتر از Nobitex/Wallex · طلا/نقره/مس از gold-api / Yahoo Finance (۱۰۰٪ رایگان، بدون API Key)</div>
            </div>
            <button class="btn btn-primary btn-sm" data-action="refresh-prices">↻ بروزرسانی زنده الان</button>
          </div>
          <form id="pricesForm" class="grid grid-4" style="margin-top:8px">
            <label class="field"><span>طلا ۱۸ عیار (گرم/تومان)</span><input type="number" name="GOLD" value="${prices.GOLD || 0}" /></label>
            <label class="field"><span>نقره ۹۹۹ (گرم/تومان)</span><input type="number" name="SILVER" value="${prices.SILVER || 0}" /></label>
            <label class="field"><span>مس (کیلوگرم/تومان)</span><input type="number" name="COPPER" value="${prices.COPPER || 0}" /></label>
            <label class="field"><span>تتر USDT (تومان)</span><input type="number" name="CRYPTO" value="${prices.CRYPTO || 0}" /></label>
            <div class="row" style="grid-column:1/-1;justify-content:space-between">
              <label class="row small"><input type="checkbox" name="autoSync" ${prices.autoSync ? 'checked' : ''} style="width:auto" /> بروزرسانی خودکار قیمت‌ها هنگام باز کردن اپ</label>
              <button type="submit" class="btn btn-soft btn-sm">ذخیره اصلاح دستی</button>
            </div>
          </form>
        </div>

        <div class="card stack-sm">
          <div class="row-between">
            <h3 class="card-title">سبد دارایی‌های ضدتورم (${toman(netWorth.assets)})</h3>
            <button class="btn btn-primary btn-sm" data-action="modal-add-asset">+ دارایی جدید</button>
          </div>
          ${finance.assets.map(a => {
            const unitP = Number(prices[a.type] || 1);
            const val = a.quantity * unitP;
            const cost = a.quantity * Number(a.avgBuyPrice || unitP);
            const plPct = cost > 0 ? Math.round(((val - cost) / cost) * 100) : 0;
            const proj = projects.find(p => p.id === a.projectId);
            return `
              <div class="list-item">
                <div>
                  <div class="strong">${esc(a.title)} ${proj ? `<span class="badge badge-gold">${esc(proj.title)}</span>` : ''}</div>
                  <div class="small muted">${fa(a.quantity)} ${esc(a.unit)} × ${toman(unitP)}</div>
                </div>
                <div class="row">
                  <div style="text-align:left">
                    <div class="strong num">${toman(val)}</div>
                    <div class="small ${plPct >= 0 ? 'badge-ok' : 'badge-danger'}" style="padding:1px 6px;border-radius:6px;display:inline-block">${plPct >= 0 ? '+' : ''}${fa(plPct)}٪</div>
                  </div>
                  <button class="icon-btn" data-del-asset="${esc(a.id)}">✕</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else if (state.financeTab === 'analysis') {
    tabContent = renderAnalysis();
  }

  return `
    <div class="stack-lg">
      <div class="grid grid-3">
        <div class="card"><div class="small muted">ارزش خالص کل</div><div style="font-size:20px;font-weight:800" class="num">${toman(netWorth.total)}</div></div>
        <div class="card"><div class="small muted">نقدینگی حساب‌ها</div><div style="font-size:20px;font-weight:800" class="num">${toman(netWorth.cash)}</div></div>
        <div class="card"><div class="small muted">دارایی‌های ضدتورم</div><div style="font-size:20px;font-weight:800" class="num">${toman(netWorth.assets)}</div></div>
      </div>

      <div class="tabs">
        ${[
          ['accounts','حساب‌ها و کارت‌ها'],
          ['transactions', `تراکنش‌ها و پیامک ${needsReview.length ? `(${fa(needsReview.length)})` : ''}`],
          ['installments','وام و اقساط'],
          ['assets','فلزات و دارایی ضدتورم'],
          ['analysis','📊 تحلیل خرج‌ها']
        ].map(([k,l]) => `<button class="tab-btn ${state.financeTab === k ? 'active' : ''}" data-finance-tab="${k}">${l}</button>`).join('')}
      </div>

      ${tabContent}
    </div>
  `;
}

function renderAnalysis() {
  const { finance, projects, today } = state.data;
  const txs = finance.transactions || [];
  const tj = isoToJalali(today);
  const range = state.analysisRange || 'month';
  const monthKey = (jy, jm) => jy * 12 + (jm - 1);
  const curKey = monthKey(tj.jy, tj.jm);
  const inRange = (tx) => {
    if (!tx.date) return range === 'all';
    const j = isoToJalali(tx.date);
    const k = monthKey(j.jy, j.jm);
    if (range === 'month') return k === curKey;
    if (range === 'prev') return k === curKey - 1;
    if (range === '3m') return k > curKey - 3 && k <= curKey;
    return true;
  };
  const list = txs.filter(inRange);
  const income = list.filter(t => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount || 0), 0);
  const expenseTxs = list.filter(t => t.type === 'EXPENSE');
  const expense = expenseTxs.reduce((s, t) => s + Number(t.amount || 0), 0);
  const days = range === 'month' ? Math.max(1, tj.jd)
    : range === 'prev' ? jalaliMonthLen(tj.jm === 1 ? tj.jy - 1 : tj.jy, tj.jm === 1 ? 12 : tj.jm - 1)
    : range === '3m' ? 90 : Math.max(1, Math.round((new Date(today) - new Date(list.reduce((m, t) => t.date && t.date < m ? t.date : m, today))) / 86400000) + 1);
  const COLORS = ['#e11d48','#f59e0b','#10b981','#0ea5e9','#8b5cf6','#ec4899','#14b8a6','#f97316','#64748b'];
  const catLabel = (c) => (!c || c === 'هزینه بانکی' || c === 'واریز بانکی') ? 'دسته‌بندی‌نشده' : c;
  const groupSum = (arr, keyFn) => {
    const m = new Map();
    for (const t of arr) { const k = keyFn(t); m.set(k, (m.get(k) || 0) + Number(t.amount || 0)); }
    return [...m.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  };
  const byCat = groupSum(expenseTxs, t => catLabel(t.category));
  const byParty = groupSum(expenseTxs, t => (t.counterparty || '').trim() || 'نامشخص').slice(0, 5);
  const byProject = groupSum(expenseTxs.filter(t => t.projectId),
    t => (projects.find(p => p.id === t.projectId) || {}).title || 'پروژه حذف‌شده');
  const pct = (v) => expense ? Math.round((v / expense) * 1000) / 10 : 0;

  // Donut: top 7 + سایر
  const donutData = byCat.length > 7
    ? [...byCat.slice(0, 7), { name: 'سایر', amount: byCat.slice(7).reduce((s, c) => s + c.amount, 0) }]
    : byCat;
  const R = 70, CIRC = 2 * Math.PI * R;
  let acc = 0;
  const donutSegs = donutData.map((c, i) => {
    const frac = expense ? c.amount / expense : 0;
    const seg = `<circle cx="90" cy="90" r="${R}" fill="none" stroke="${COLORS[i % COLORS.length]}" stroke-width="26"
      stroke-dasharray="${(frac * CIRC).toFixed(1)} ${CIRC.toFixed(1)}" stroke-dashoffset="${(-acc * CIRC).toFixed(1)}" transform="rotate(-90 90 90)"/>`;
    acc += frac;
    return seg;
  }).join('');

  // روند ۶ ماه اخیر
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const k = curKey - i;
    const jy = Math.floor(k / 12), jm = (k % 12) + 1;
    const mtx = txs.filter(t => { if (!t.date) return false; const j = isoToJalali(t.date); return monthKey(j.jy, j.jm) === k; });
    months.push({
      label: J_MONTHS[jm - 1],
      inc: mtx.filter(t => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount || 0), 0),
      exp: mtx.filter(t => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount || 0), 0)
    });
  }
  const maxMonth = Math.max(1, ...months.flatMap(m => [m.inc, m.exp]));

  const barRow = (name, amount, i) => `
    <div class="analysis-bar-row">
      <div class="row-between"><span class="strong">${esc(name)}</span>
      <span class="num">${toman(amount)} · ${fa(pct(amount))}٪</span></div>
      <div class="analysis-track"><div class="analysis-fill" style="width:${expense ? Math.max(2, (amount / expense) * 100) : 0}%;background:${COLORS[i % COLORS.length]}"></div></div>
    </div>`;

  return `
    <div class="stack-md">
      <div class="tabs">
        ${[['month','این ماه'],['prev','ماه قبل'],['3m','۳ ماه اخیر'],['all','همه']].map(([k, l]) =>
          `<button class="tab-btn ${range === k ? 'active' : ''}" data-analysis-range="${k}">${l}</button>`).join('')}
      </div>
      <div class="grid grid-4">
        <div class="card"><div class="small muted">مجموع درآمد</div><div class="analysis-num" style="color:var(--ok)">${toman(income)}</div></div>
        <div class="card"><div class="small muted">مجموع خرج</div><div class="analysis-num" style="color:var(--danger)">${toman(expense)}</div></div>
        <div class="card"><div class="small muted">تراز (درآمد − خرج)</div><div class="analysis-num" style="color:${income - expense >= 0 ? 'var(--ok)' : 'var(--danger)'}">${toman(income - expense)}</div></div>
        <div class="card"><div class="small muted">میانگین خرج روزانه</div><div class="analysis-num">${toman(expense / days)}</div></div>
      </div>

      ${expense ? `
      <div class="grid grid-2">
        <div class="card stack-sm">
          <h3 class="card-title">💸 بیشترین خرج مربوط به چی بوده؟</h3>
          ${byCat.map((c, i) => barRow(c.name, c.amount, i)).join('')}
        </div>
        <div class="card stack-sm">
          <h3 class="card-title">🍩 سهم دسته‌های خرج</h3>
          <div class="analysis-donut-wrap">
            <svg viewBox="0 0 180 180" class="analysis-donut">${donutSegs}
              <text x="90" y="86" text-anchor="middle" class="analysis-donut-total">${fa(expense.toLocaleString('en-US'))}</text>
              <text x="90" y="106" text-anchor="middle" class="analysis-donut-sub">تومان خرج</text>
            </svg>
            <div class="stack-sm" style="flex:1;min-width:150px">
              ${donutData.map((c, i) => `<div class="row-between"><span><span class="analysis-dot" style="background:${COLORS[i % COLORS.length]}"></span>${esc(c.name)}</span><span class="num">${fa(pct(c.amount))}٪</span></div>`).join('')}
            </div>
          </div>
        </div>
      </div>` : '<div class="card muted">در این بازه خرجی ثبت نشده؛ وقتی تراکنش خرج بیاد نمودارش اینجا میاد 📊</div>'}

      <div class="card stack-sm">
        <h3 class="card-title">📈 روند درآمد و خرج ۶ ماه اخیر</h3>
        <div class="analysis-trend">
          ${months.map(m => `
            <div class="analysis-trend-month">
              <div class="analysis-trend-bars">
                <div class="analysis-trend-col" title="درآمد ${toman(m.inc)}" style="height:${Math.max(2, (m.inc / maxMonth) * 100)}%;background:var(--ok)"></div>
                <div class="analysis-trend-col" title="خرج ${toman(m.exp)}" style="height:${Math.max(2, (m.exp / maxMonth) * 100)}%;background:var(--danger)"></div>
              </div>
              <div class="small strong">${esc(m.label)}</div>
              <div class="small muted num">+${fa(m.inc.toLocaleString('en-US'))}</div>
              <div class="small muted num">−${fa(m.exp.toLocaleString('en-US'))}</div>
            </div>`).join('')}
        </div>
        <div class="small muted"><span class="analysis-dot" style="background:var(--ok)"></span>درآمد
        <span class="analysis-dot" style="background:var(--danger);margin-right:14px"></span>خرج (مبلغ‌ها به تومان)</div>
      </div>

      <div class="grid grid-2">
        <div class="card stack-sm">
          <h3 class="card-title">👥 بیشترین طرف مقابل‌ها (خرج)</h3>
          ${byParty.length ? byParty.map((c, i) => barRow(c.name, c.amount, i)).join('') : '<div class="muted small">داده‌ای نیست.</div>'}
        </div>
        <div class="card stack-sm">
          <h3 class="card-title">🎯 خرج به تفکیک پروژه</h3>
          ${byProject.length ? byProject.map((c, i) => barRow(c.name, c.amount, i)).join('') : '<div class="muted small">خرجی به پروژه‌ای وصل نشده؛ موقع دسته‌بندی تراکنش پروژه رو انتخاب کن.</div>'}
        </div>
      </div>
    </div>`;
}


function renderFitness() {
  const { fitness, user, today } = state.data;
  const profile = state.fitnessTab || user.id;
  const habitOwner = profile;
  const profileName = userName(profile);
  const customHabits = (fitness.customHabits || []).filter(h => (h.ownerId || h.userId) === habitOwner);
  const habitChecks = fitness.habitChecks || [];
  const wStart = weekStartIso(today);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDaysIso(wStart, i));
  const dayNames = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
  const hVal = (habitId, date) => habitCheckValue(habitChecks, habitId, date);
  const todayDone = customHabits.filter(h => hVal(h.id, today) > 0).length;
  const todayPct = customHabits.length ? Math.round((customHabits.reduce((sum, h) => sum + hVal(h.id, today), 0) / customHabits.length) * 100) : 0;
  const elapsedDates = weekDates.filter(d => d <= today);
  const weekTotal = customHabits.length * elapsedDates.length;
  const weekDone = customHabits.reduce((sum, h) => sum + elapsedDates.reduce((a, d) => a + hVal(h.id, d), 0), 0);
  const weekPct = weekTotal ? Math.round((weekDone / weekTotal) * 100) : 0;
  const habitsCard = `
    <div class="card stack-md">
      <div class="row-between">
        <h3 class="card-title">🌱 عادت‌های من</h3>
        <span class="badge badge-accent">امروز ${fa(todayDone)} از ${fa(customHabits.length)} عادت = ${fa(todayPct)}٪</span>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${todayPct}%"></div></div>
      <div class="small muted">درصد انجام این هفته تا امروز: ${fa(weekPct)}٪</div>
      <div class="small muted">🔓 ثبت نمره فقط برای امروز و دیروز ممکن است؛ روزهای قدیمی‌تر قفل‌اند.</div>
      <form id="newHabitForm" class="row">
        <input type="text" name="icon" placeholder="🌱" maxlength="4" style="width:64px;text-align:center" />
        <input type="text" name="title" placeholder="عادت جدید (مثلاً مطالعه، ورزش، نماز...)" required style="flex:1" />
        <input type="text" name="goalText" placeholder="هدف روزانه (مثلاً ۳ ساعت درس)" style="flex:1" />
        <input type="hidden" name="ownerId" value="${habitOwner}" />
        <button type="submit" class="btn btn-primary btn-sm">+ افزودن عادت</button>
      </form>
      ${customHabits.length ? `
      <div style="overflow-x:auto">
        <table class="habit-table">
          <thead><tr><th>عادت</th>${weekDates.map((d, i) => `<th class="${d === today ? 'today-col' : ''}">${dayNames[i]}<br><span class="small muted">${fa(isoToJalali(d).jd)}</span></th>`).join('')}<th></th></tr></thead>
          <tbody>
          ${customHabits.map(h => `<tr>
            <td class="strong">${esc(h.icon || '🌱')} ${esc(h.title)} ${h.goalText ? `<div class="small muted">🎯 ${esc(h.goalText)}</div>` : ''}</td>
            ${weekDates.map(d => {
              const v = hVal(h.id, d);
              const editable = habitScoreEditable(d, today);
              const title = editable ? 'کلیک: چرخه ۰ ← ⅓ ← ½ ← ⅔ ← کامل' : (d > today ? 'روز آینده هنوز نیامده' : 'قفل است؛ ثبت نمره فقط برای امروز و دیروز ممکن است');
              return `<td><button class="habit-cell ${editable ? '' : 'locked'}" style="${habitCellStyle(h.color || '#22c55e', v)}" title="${title}" ${editable ? `data-habit-cycle="${esc(h.id)}:${d}"` : 'disabled'}>${habitFractionLabel(v)}</button></td>`;
            }).join('')}
            <td><button class="icon-btn" data-del-habit="${esc(h.id)}">✕</button></td>
          </tr>`).join('')}
          </tbody>
        </table>
      </div>` : '<div class="muted small">هنوز عادتی نساختی؛ اولین عادتت رو بالا اضافه کن 🌱</div>'}
    </div>`;
  const weights = (fitness.weights || []).filter(w => w.userId === profile);
  const latestW = weights.length ? weights[weights.length - 1].weight : 0;
  const goalW = (state.data.users || []).find(u => u.id === profile)?.weightGoal || user.weightGoal || 75;
  const startW = weights.length ? weights[0].weight : latestW;
  const goalPct = latestW && startW !== goalW
    ? Math.max(0, Math.min(100, Math.round(((startW - latestW) / (startW - goalW)) * 100)))
    : (latestW && Math.abs(latestW - goalW) < 0.05 ? 100 : 0);
  const remainW = latestW ? Math.abs(latestW - goalW) : 0;
  const todayHabit = (fitness.habits || []).find(h => h.date === today && h.userId === profile) || { workout: false, nutrition: 'GREEN', water: 0 };

  // Lightweight pure SVG sparkline for weight trend
  let svgChart = '<div class="muted small">با ثبت حداقل ۲ وزن، نمودار روند نمایش داده می‌شود.</div>';
  if (weights.length >= 2) {
    const vals = weights.map(w => w.weight);
    const min = Math.min(...vals, goalW) - 1;
    const max = Math.max(...vals, goalW) + 1;
    const pts = weights.map((w, i) => {
      const x = 16 + (i / (weights.length - 1)) * 288;
      const y = 104 - ((w.weight - min) / (max - min)) * 88;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    svgChart = `
      <svg viewBox="0 0 320 120" style="width:100%;height:130px;display:block">
        <polyline fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />
      </svg>
    `;
  }

  return `
    <div class="stack-lg">
      <div class="row-between"><h2 style="margin:0">فیتنس و عادت‌های روزانه</h2><button class="btn btn-primary btn-sm" data-goto="habits">هبیت‌ترکر کامل ←</button></div>
      <div class="habit-tabs">
        <button class="habit-tab ${profile === 'u_owner' ? 'active' : ''}" data-fitness-tab="u_owner">🧔 نوید</button>
        <button class="habit-tab ${profile === 'u_partner' ? 'active' : ''}" data-fitness-tab="u_partner">🌸 مهدیه</button>
      </div>
      <div class="grid grid-2">
        <div class="card stack-md">
          <div class="row-between">
            <div>
              <div class="small muted">وزن فعلی / هدف ${esc(profileName)}</div>
              <div style="font-size:24px;font-weight:800" class="num">${fa(latestW)} کیلو <span class="small muted">/ هدف ${fa(goalW)}</span></div>
            </div>
            <button class="btn btn-soft btn-sm" data-action="modal-weight-goal">تغییر هدف</button>
          </div>
          ${svgChart}
          ${latestW ? `<div class="stack-sm">
            <div class="row-between small"><span>پیشرفت به هدف ${esc(profileName)}: <strong>${fa(goalPct)}٪</strong></span><span class="muted">${remainW < 0.05 ? 'به هدف رسیدی 🎉' : fa(remainW.toFixed(1)) + ' کیلو تا هدف'}</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${goalPct}%"></div></div>
          </div>` : ''}
          ${weights.length ? `<div class="small muted">${weights.slice(-5).reverse().map(w => `${fa(isoToJalali(w.date).jd)} ${J_MONTHS[isoToJalali(w.date).jm - 1]}: ${fa(w.weight)} کیلو`).join(' · ')}</div>` : ''}
          <form id="weightForm" class="row">
            <input type="hidden" name="userId" value="${profile}" />
            <input type="number" step="0.1" name="weight" placeholder="ثبت وزن امروز ${esc(profileName)} (مثلاً 80.5)" required style="flex:1" />
            <button type="submit" class="btn btn-primary">ثبت وزن</button>
          </form>
        </div>

        <div class="card stack-md">
          <h3 class="card-title">عادت‌های امروز ${esc(profileName)}</h3>
          <div class="row-between list-item">
            <span>تمرین باشگاه / خانه</span>
            <button class="btn btn-sm ${todayHabit.workout ? 'btn-ok' : 'btn-soft'}" data-habit-workout="${todayHabit.workout ? 0 : 1}" data-fitness-user="${profile}">${todayHabit.workout ? 'انجام شد ✓' : 'ثبت انجام'}</button>
          </div>
          <div class="row-between list-item">
            <span>کیفیت تغذیه</span>
            <div class="row">
              ${[['GREEN','سبز'],['YELLOW','زرد'],['RED','قرمز']].map(([k,l]) => `<button class="btn btn-sm ${todayHabit.nutrition === k ? 'btn-primary' : 'btn-soft'}" data-habit-nut="${k}">${l}</button>`).join('')}
            </div>
          </div>
          <div class="row-between list-item">
            <span>آب نوشیده‌شده: <strong>${fa(todayHabit.water)} لیوان</strong></span>
            <div class="row">
              <button class="icon-btn" data-habit-water="${Math.max(0, todayHabit.water - 1)}">−</button>
              <button class="icon-btn" data-habit-water="${Math.min(20, todayHabit.water + 1)}">+</button>
            </div>
          </div>
        </div>
      </div>
      ${habitsCard}
    </div>
  `;
}


const HABIT_COLORS = ['#22c55e','#0ea5e9','#a855f7','#f59e0b','#ef4444','#ec4899','#14b8a6'];
function renderHabits() {
  const { fitness, today, user } = state.data;
  const tab = state.habitTab || user.id;
  const allHabits = fitness.customHabits || [];
  const habits = allHabits.filter(h => (h.ownerId || h.userId) === tab);
  const checks = fitness.habitChecks || [];
  const val = (id, d) => habitCheckValue(checks, id, d);
  const avgPct = (list, dates) => {
    if (!list.length || !dates.length) return 0;
    const sum = list.reduce((s, h) => s + dates.reduce((a, d) => a + val(h.id, d), 0), 0);
    return Math.round((sum / (list.length * dates.length)) * 100);
  };
  const todayPct = avgPct(habits, [today]);
  const todayActive = habits.filter(h => val(h.id, today) > 0).length;
  const circ = 2 * Math.PI * 52;
  const dayNames = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
  const wStart = weekStartIso(today);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDaysIso(wStart, i));
  const elapsedWeek = weekDates.filter(d => d <= today);
  const j = isoToJalali(today);
  const monthLen = jalaliMonthLen(j.jy, j.jm);
  const monthDates = Array.from({ length: monthLen }, (_, i) => jalaliToIso(j.jy, j.jm, i + 1));
  const elapsedMonth = monthDates.filter(d => d <= today);
  const last30 = Array.from({ length: 30 }, (_, i) => addDaysIso(today, i - 29));
  const last7 = Array.from({ length: 7 }, (_, i) => addDaysIso(today, i - 6));

  function streaks(h) {
    const runFrom = (test) => {
      let cur = 0;
      let d = test(today) ? today : addDaysIso(today, -1);
      while (test(d)) { cur++; d = addDaysIso(d, -1); }
      return cur;
    };
    const cur = runFrom(d => val(h.id, d) > 0);
    const curFull = runFrom(d => val(h.id, d) >= 1);
    let best = 0, run = 0, prev = null;
    const dates = checks.filter(c => c.habitId === h.id && habitCheckValue([c], h.id, c.date) > 0).map(c => c.date).sort();
    for (const dt of dates) {
      run = (prev && daysBetween(prev, dt) === 1) ? run + 1 : 1;
      best = Math.max(best, run); prev = dt;
    }
    return { cur, curFull, best };
  }

  // ---- گزارش ----
  const habitAvg30 = habits.map(h => ({ h, pct: avgPct([h], last30) })).sort((a, b) => b.pct - a.pct);
  const bestHabit = habitAvg30[0];
  const worstHabit = habitAvg30[habitAvg30.length - 1];
  const activeDays = new Set(checks.filter(c => habits.some(h => h.id === c.habitId) && habitCheckValue([c], c.habitId, c.date) > 0).map(c => c.date)).size;
  const reportCard = habits.length ? `
    <div class="card stack-md">
      <h3 class="card-title">📈 گزارش عادت‌های ${esc(userName(tab))}</h3>
      <div class="row" style="flex-wrap:wrap;gap:8px">
        <span class="badge badge-accent">این هفته: ${fa(avgPct(habits, elapsedWeek))}٪</span>
        <span class="badge badge-accent">این ماه: ${fa(avgPct(habits, elapsedMonth))}٪</span>
        <span class="badge badge-accent">۳۰ روز اخیر: ${fa(avgPct(habits, last30))}٪</span>
        <span class="badge">روزهای فعال: ${fa(activeDays)} روز</span>
      </div>
      <div class="grid grid-2">
        <div class="small">🏆 بهترین عادت: <strong>${esc(bestHabit.h.icon || '🌱')} ${esc(bestHabit.h.title)}</strong> (${fa(bestHabit.pct)}٪ در ۳۰ روز)</div>
        <div class="small">🌱 نیازمند توجه: <strong>${esc(worstHabit.h.icon || '🌱')} ${esc(worstHabit.h.title)}</strong> (${fa(worstHabit.pct)}٪ در ۳۰ روز)</div>
      </div>
      <div class="stack-sm">
        <div class="small muted">درصد هر عادت در ۳۰ روز اخیر</div>
        ${habitAvg30.map(({ h, pct }) => `
          <div class="habit-report-row">
            <span class="habit-report-name">${esc(h.icon || '🌱')} ${esc(h.title)}</span>
            <div class="progress-track" style="flex:1"><div class="progress-fill" style="width:${pct}%;background:${h.color || '#22c55e'}"></div></div>
            <strong class="num">${fa(pct)}٪</strong>
          </div>`).join('')}
      </div>
      <div class="stack-sm">
        <div class="small muted">روند ۷ روز اخیر (میانگین روزانه)</div>
        <div class="habit-week-bars">
          ${last7.map(d => {
            const pct = avgPct(habits, [d]);
            const jd = isoToJalali(d);
            return `<div class="habit-week-day ${d === today ? 'today' : ''}"><div class="habit-week-track"><div class="habit-week-fill" style="height:${pct}%"></div></div><small>${fa(jd.jd)} ${J_MONTHS[jd.jm - 1]}</small><small class="muted">${fa(pct)}٪</small></div>`;
          }).join('')}
        </div>
      </div>
    </div>` : '';

  const fractions = [[0, '۰'], [1/3, '⅓'], [0.5, '½'], [2/3, '⅔'], [1, 'کامل ✓']];

  return `
    <div class="stack-lg">
      <div class="habit-tabs">
        ${['u_owner', 'u_partner'].map(oid => {
          const count = allHabits.filter(h => (h.ownerId || h.userId) === oid).length;
          return `<button class="habit-tab ${tab === oid ? 'active' : ''}" data-habit-tab="${oid}">${oid === 'u_partner' ? '🌸' : '🧔'} ${esc(userName(oid))} <span class="small muted">(${fa(count)} عادت)</span></button>`;
        }).join('')}
      </div>

      <div class="card habit-hero">
        <div class="habit-ring-wrap">
          <svg viewBox="0 0 120 120" class="habit-ring">
            <circle cx="60" cy="60" r="52" class="habit-ring-bg" />
            <circle cx="60" cy="60" r="52" class="habit-ring-fg" stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - todayPct / 100)}" />
          </svg>
          <div class="habit-ring-label"><strong>${fa(todayPct)}٪</strong><span>امروز</span></div>
        </div>
        <div>
          <h2 style="margin:0">🌱 عادت‌های ${esc(userName(tab))}</h2>
          <div class="muted">امروز ${fa(todayActive)} از ${fa(habits.length)} عادت شروع شده و میانگین پیشرفتت ${fa(todayPct)}٪ه${todayPct === 100 && habits.length ? ' — آفرین، همه رو کامل زدی! 🎉' : ''}</div>
          <div class="small muted">🔓 ثبت نمره فقط برای امروز و دیروز ممکن است؛ اگه دیروز جا مونده، روی هر کارت بخش «ثبت دیروز» هست. روزهای قدیمی‌تر قفل‌اند.</div>
          <div class="habit-week-bars">
            ${weekDates.map((d, i) => {
              const pct = d <= today ? avgPct(habits, [d]) : 0;
              return `<div class="habit-week-day ${d === today ? 'today' : ''}"><div class="habit-week-track"><div class="habit-week-fill" style="height:${pct}%"></div></div><small>${dayNames[i]}</small><small class="muted">${d <= today ? fa(pct) + '٪' : '—'}</small></div>`;
            }).join('')}
          </div>
        </div>
      </div>

      <div class="card stack-sm">
        <h3 class="card-title">+ عادت جدید برای ${esc(userName(tab))}</h3>
        <form id="newHabitForm" class="row" style="flex-wrap:wrap">
          <input type="text" name="icon" placeholder="🌱" maxlength="4" style="width:64px;text-align:center" />
          <input type="text" name="title" placeholder="مثلاً مطالعه، ورزش، نماز، آب کافی..." required style="flex:1;min-width:150px" />
          <input type="text" name="goalText" placeholder="هدف روزانه (مثلاً ۳ ساعت درس)" style="flex:1;min-width:150px" />
          <input type="hidden" name="ownerId" value="${tab}" />
          <div class="row" style="gap:6px">
            ${HABIT_COLORS.map((c, i) => `<label class="habit-color-dot" style="background:${c}"><input type="radio" name="color" value="${c}" ${i === 0 ? 'checked' : ''} /></label>`).join('')}
          </div>
          <button type="submit" class="btn btn-primary btn-sm">افزودن عادت</button>
        </form>
      </div>

      ${habits.length ? `<div class="grid grid-2">
        ${habits.map(h => {
          const color = h.color || '#22c55e';
          const st = streaks(h);
          const pct30 = avgPct([h], last30);
          const vToday = val(h.id, today);
          const pctToday = Math.round(vToday * 100);
          const yesterday = addDaysIso(today, -1);
          const vYesterday = val(h.id, yesterday);
          const pctYesterday = Math.round(vYesterday * 100);
          return `<div class="card stack-sm habit-card" style="border-top:4px solid ${color}">
            <div class="row-between">
              <div class="strong" style="font-size:17px">${esc(h.icon || '🌱')} ${esc(h.title)}</div>
              <button class="icon-btn" data-del-habit="${esc(h.id)}" title="حذف عادت">✕</button>
            </div>
            ${h.goalText ? `<div class="small muted">🎯 هدف روزانه: ${esc(h.goalText)}</div>` : ''}
            <div class="row" style="flex-wrap:wrap;gap:8px">
              <span class="badge">🔥 استریک: ${fa(st.cur)} روز</span>
              <span class="badge">✓ استریک کامل: ${fa(st.curFull)} روز</span>
              <span class="badge">🏆 بهترین: ${fa(st.best)} روز</span>
              <span class="badge">۳۰ روز اخیر: ${fa(pct30)}٪</span>
            </div>
            <div class="habit-heatmap" title="۳۰ روز اخیر">
              ${last30.map(d => {
                const editable = habitScoreEditable(d, today);
                const cls = `habit-heat ${d === today ? 'today' : ''} ${d === yesterday ? 'yesterday' : ''} ${editable ? 'editable' : 'locked'}`;
                const title = `${d === today ? 'امروز' : d === yesterday ? 'دیروز' : ''} ${fa(Math.round(val(h.id, d) * 100))}٪${editable ? ' — کلیک: چرخه نمره' : ' — قفل'}`.trim();
                return editable
                  ? `<button type="button" class="${cls}" style="${habitCellStyle(color, val(h.id, d))}" title="${title}" data-habit-cycle="${esc(h.id)}:${d}"></button>`
                  : `<span class="${cls}" style="${habitCellStyle(color, val(h.id, d))}" title="${title}"></span>`;
              }).join('')}
            </div>
            <div class="stack-sm">
              <div class="row-between"><strong>امروز: ${fa(pctToday)}٪</strong><span class="small muted">چقدر از هدفت رو انجام دادی؟</span></div>
              <div class="progress-track"><div class="progress-fill" style="width:${pctToday}%;background:${color}"></div></div>
              <div class="row" style="gap:6px;flex-wrap:wrap">
                ${fractions.map(([v, label]) => `<button class="btn btn-sm ${Math.abs(vToday - v) < 0.02 ? 'btn-ok' : 'btn-soft'}" data-habit-value="${esc(h.id)}:${today}:${v}">${label}</button>`).join('')}
              </div>
              <input type="range" min="0" max="100" step="1" value="${pctToday}" data-habit-slider="${esc(h.id)}:${today}" style="width:100%" title="نمره امروز (درصد)" />
            </div>
            <div class="stack-sm habit-yesterday-box">
              <div class="row-between"><strong>ثبت دیروز: ${fa(pctYesterday)}٪</strong><span class="small muted">اگه دیروز جا مونده، تا امروز فرصت داری</span></div>
              <div class="progress-track"><div class="progress-fill" style="width:${pctYesterday}%;background:${color};opacity:.65"></div></div>
              <div class="row" style="gap:6px;flex-wrap:wrap">
                ${fractions.map(([v, label]) => `<button class="btn btn-sm ${Math.abs(vYesterday - v) < 0.02 ? 'btn-ok' : 'btn-soft'}" data-habit-value="${esc(h.id)}:${yesterday}:${v}">${label}</button>`).join('')}
              </div>
              <input type="range" min="0" max="100" step="1" value="${pctYesterday}" data-habit-slider="${esc(h.id)}:${yesterday}" style="width:100%" title="نمره دیروز (درصد)" />
            </div>
          </div>`;
        }).join('')}
      </div>

      ${reportCard}

      <div class="card stack-sm">
        <h3 class="card-title">📅 جدول ${J_MONTHS[j.jm - 1]} ${fa(j.jy)} — ${esc(userName(tab))}</h3>
        <div style="overflow-x:auto">
          <table class="habit-table habit-month-table">
            <thead><tr><th>عادت</th>${monthDates.map((d, i) => `<th class="${d === today ? 'today-col' : d === addDaysIso(today, -1) ? 'yesterday-col' : ''}" title="${d === today ? 'امروز' : d === addDaysIso(today, -1) ? 'دیروز' : ''}">${fa(i + 1)}</th>`).join('')}</tr></thead>
            <tbody>
            ${habits.map(h => `<tr>
              <td class="strong" style="white-space:nowrap">${esc(h.icon || '🌱')} ${esc(h.title)}${h.goalText ? `<div class="small muted">🎯 ${esc(h.goalText)}</div>` : ''}</td>
              ${monthDates.map(d => {
                const v = val(h.id, d);
                const editable = habitScoreEditable(d, today);
                const title = editable ? 'کلیک: ۰ ← ⅓ ← ½ ← ⅔ ← کامل' : (d > today ? 'روز آینده هنوز نیامده' : 'قفل است؛ ثبت نمره فقط برای امروز و دیروز ممکن است');
                return `<td><button class="habit-cell habit-cell-sm ${editable ? '' : 'locked'}" style="${habitCellStyle(h.color || '#22c55e', v)}" title="${title}" ${editable ? `data-habit-cycle="${esc(h.id)}:${d}"` : 'disabled'}>${habitFractionLabel(v)}</button></td>`;
              }).join('')}
            </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div class="small muted">ثبت نمره فقط برای امروز و دیروز ممکن است؛ روی خانه امروز یا دیروز بزن تا نمره چرخه‌ای عوض بشه: ۰ ← ⅓ ← ½ ← ⅔ ← کامل ✓ — خانه‌های قدیمی‌تر قفل‌اند و فقط نمره ثبت‌شده‌شان دیده می‌شود.</div>
      </div>` : `<div class="card muted">${esc(userName(tab))} هنوز عادتی نداره؛ اولین عادت رو بالا اضافه کن 🌱</div>`}
    </div>
  `;
}

function renderAgents() {
  const { agents } = state.data;
  const origin = window.location.origin;
  return `
    <div class="stack-lg">
      <div class="row-between">
        <div>
          <h2 style="margin:0">اتوماسیون، پل پیامک اندروید و ایجنت‌ها</h2>
          <div class="small muted">مسیر پیامک‌خوان: <code>${esc(origin)}/api/v1/agent/sms/ingest</code> با هدر <code>x-api-key</code></div>
        </div>
        <button class="btn btn-primary" data-action="modal-add-key">+ ساخت کلید جدید</button>
      </div>

      <div class="grid grid-2">
        <div class="card stack-sm">
          <h3 class="card-title">کلیدهای API (فقط هش ذخیره می‌شود)</h3>
          ${agents.apiKeys.length ? agents.apiKeys.map(k => `
            <div class="list-item">
              <div>
                <div class="strong">${esc(k.name)} <span class="badge">${esc(k.prefix)}...</span></div>
                <div class="small muted">اسکوپ‌ها: ${esc((k.scopes || []).join(', '))}</div>
              </div>
              <div class="row">
                <button class="btn btn-sm ${k.active ? 'btn-ok' : 'btn-soft'}" data-toggle-key="${esc(k.id)}:${k.active ? 0 : 1}">${k.active ? 'فعال' : 'غیرفعال'}</button>
                <button class="icon-btn" data-del-key="${esc(k.id)}">✕</button>
              </div>
            </div>
          `).join('') : '<div class="muted small">هنوز کلیدی نساخته‌اید. برای اپ پل پیامک اندروید یک کلید با دسترسی finance:write بسازید.</div>'}
        </div>

        <div class="card stack-sm">
          <div class="row-between">
            <h3 class="card-title">وب‌هوک‌های خروجی (HMAC-SHA256)</h3>
            <button class="btn btn-soft btn-sm" data-action="modal-add-webhook">+ وب‌هوک</button>
          </div>
          ${agents.webhooks.length ? agents.webhooks.map(w => `
            <div class="list-item">
              <div style="min-width:0;flex:1">
                <div class="small strong" style="overflow:hidden;text-overflow:ellipsis">${esc(w.url)}</div>
                <div class="small muted">${esc((w.events || []).join(', '))}</div>
              </div>
              <div class="row">
                <button class="btn btn-soft btn-sm" data-test-wh="${esc(w.id)}">تست</button>
                <button class="icon-btn" data-del-wh="${esc(w.id)}">✕</button>
              </div>
            </div>
          `).join('') : '<div class="muted small">وب‌هوکی ثبت نشده است.</div>'}
        </div>
      </div>

      <div class="card stack-sm">
        <h3 class="card-title">فید زنده فعالیت ایجنت‌ها و پیامک‌ها</h3>
        ${agents.logs.length ? agents.logs.map(l => `
          <div class="list-item">
            <div><strong>${esc(l.agentName)}</strong> · <span class="badge">${esc(l.action)}</span> — ${esc(l.detail)}</div>
            <div class="small muted">${new Date(l.createdAt).toLocaleTimeString('fa-IR', { hour:'2-digit', minute:'2-digit' })}</div>
          </div>
        `).join('') : '<div class="muted small">هنوز فعالیتی ثبت نشده است.</div>'}
      </div>
    </div>
  `;
}

// ---------------- Event Delegation ----------------
document.addEventListener('click', async (e) => {
  const navBtn = e.target.closest('[data-view]');
  if (navBtn) return setView(navBtn.dataset.view);

  const gotoBtn = e.target.closest('[data-goto]');
  if (gotoBtn) return setView(gotoBtn.dataset.goto);

  const themeBtn = e.target.closest('[data-theme-set]');
  if (themeBtn) return applyTheme(themeBtn.dataset.themeSet, true);

  if (e.target.closest('#mobileThemeBtn')) {
    const cur = state.data?.user?.theme || 'burgundy';
    const next = THEME_ORDER[(THEME_ORDER.indexOf(cur) + 1) % THEME_ORDER.length];
    return applyTheme(next, true);
  }

  if (e.target.closest('#quickRefreshPricesBtn') || e.target.closest('[data-action="refresh-prices"]')) {
    return refreshLivePrices(true);
  }

  if (e.target.closest('#toggleCitySearchBtn')) {
    state.citySearchMode = !state.citySearchMode;
    render();
    if (state.citySearchMode) document.getElementById('citySearchInput')?.focus();
    return;
  }

  const pickCity = e.target.closest('[data-pick-city]');
  if (pickCity) {
    const city = JSON.parse(pickCity.dataset.pickCity);
    state.citySearchMode = false;
    state.data.user.city = city;
    await api('/api/me/prefs', { method: 'PATCH', body: JSON.stringify({ city }) });
    toast(`شهر روی ${city.name} تنظیم شد`);
    loadWeather(city);
    return;
  }

  if (e.target.closest('#logoutBtn')) {
    await api('/api/auth/logout', { method: 'POST' });
    return showLogin();
  }

  if (e.target.closest('#modalCloseBtn') || e.target === document.getElementById('modalBackdrop')) {
    return closeModal();
  }

  // Tabs
  const pTab = e.target.closest('[data-planner-tab]');
  if (pTab) { state.plannerTab = pTab.dataset.plannerTab; return render(); }

  const fTab = e.target.closest('[data-finance-tab]');
  if (fTab) { state.financeTab = fTab.dataset.financeTab; return render(); }
  const aRange = e.target.closest('[data-analysis-range]');
  if (aRange) { state.analysisRange = aRange.dataset.analysisRange; return render(); }

  // Calendar nav & select
  const calNav = e.target.closest('[data-cal-nav]');
  if (calNav) {
    const d = Number(calNav.dataset.calNav);
    state.calJm += d;
    if (state.calJm < 1) { state.calJm = 12; state.calJy -= 1; }
    if (state.calJm > 12) { state.calJm = 1; state.calJy += 1; }
    return render();
  }
  const calSel = e.target.closest('[data-cal-select]');
  if (calSel) { state.selectedDate = calSel.dataset.calSelect; return render(); }

  // Step & Task toggles
  const stToggle = e.target.closest('[data-toggle-step]');
  if (stToggle) {
    const [pid, sid, done] = stToggle.dataset.toggleStep.split(':');
    try {
      await api(`/api/projects/${pid}/steps/${sid}`, { method: 'PATCH', body: JSON.stringify({ done: done === '1' }) });
      return loadBootstrap();
    } catch (err) { return toast(err.message); }
  }
  const stEdit = e.target.closest('[data-edit-step]');
  if (stEdit) {
    const [pid, sid] = stEdit.dataset.editStep.split(':');
    const project = (state.data.projects || []).find(p => p.id === pid);
    const step = (project?.steps || []).find(x => x.id === sid);
    if (!step) return;
    openModal('ویرایش قدم پروژه', `
      <form id="editStepForm" data-project-id="${esc(pid)}" data-step-id="${esc(sid)}" class="stack-sm">
        <label class="field"><span>عنوان قدم</span><input name="title" value="${esc(step.title)}" required /></label>
        <label class="field"><span>وزن قدم (۱ تا ۱۰۰)</span><input type="number" name="weight" min="1" max="100" value="${esc(step.weight)}" required /></label>
        <div class="small muted">با تغییر وزن، درصد پیشرفت پروژه خودکار به‌روز می‌شود.</div>
        <button type="submit" class="btn btn-primary">ذخیره تغییرات</button>
      </form>
    `);
    return;
  }
  const stSchedule = e.target.closest('[data-schedule-step]');
  if (stSchedule) {
    const [pid, sid] = stSchedule.dataset.scheduleStep.split(':');
    const project = (state.data.projects || []).find(p => p.id === pid);
    const step = (project?.steps || []).find(x => x.id === sid);
    if (!step) return;
    const linked = linkedTaskForStep(step);
    const dueDate = linked?.dueDate || state.data.today;
    const j = isoToJalali(dueDate);
    state.stepSchedule = { projectId: pid, stepId: sid, dueDate, jy: j.jy, jm: j.jm, assignee: linked?.assignee || state.data.user.id };
    openStepScheduleModal();
    return;
  }
  const stCalNav = e.target.closest('[data-step-cal-nav]');
  if (stCalNav && state.stepSchedule) {
    const sel = document.getElementById('stepScheduleAssignee');
    if (sel) state.stepSchedule.assignee = sel.value;
    state.stepSchedule.jm += Number(stCalNav.dataset.stepCalNav);
    if (state.stepSchedule.jm < 1) { state.stepSchedule.jm = 12; state.stepSchedule.jy -= 1; }
    if (state.stepSchedule.jm > 12) { state.stepSchedule.jm = 1; state.stepSchedule.jy += 1; }
    openStepScheduleModal();
    return;
  }
  const stCalSel = e.target.closest('[data-step-cal-select]');
  if (stCalSel && state.stepSchedule) {
    const sel = document.getElementById('stepScheduleAssignee');
    if (sel) state.stepSchedule.assignee = sel.value;
    state.stepSchedule.dueDate = stCalSel.dataset.stepCalSelect;
    openStepScheduleModal();
    return;
  }
  const stUnschedule = e.target.closest('[data-unschedule-step]');
  if (stUnschedule && confirm('زمان‌بندی این قدم برداشته و کار حتمی‌اش حذف شود؟')) {
    const [pid, sid] = stUnschedule.dataset.unscheduleStep.split(':');
    try {
      await api(`/api/projects/${pid}/steps/${sid}/schedule`, { method: 'DELETE' });
      closeModal(); toast('زمان‌بندی قدم برداشته شد'); return loadBootstrap();
    } catch (err) { return toast(err.message); }
  }
  const stDel = e.target.closest('[data-del-step]');
  if (stDel) {
    const [pid, sid] = stDel.dataset.delStep.split(':');
    const project = (state.data.projects || []).find(p => p.id === pid);
    const step = (project?.steps || []).find(x => x.id === sid);
    const linked = step ? linkedTaskForStep(step) : null;
    if (!confirm(linked ? 'این قدم و کار حتمی لینک‌شده‌اش حذف شوند؟' : 'این قدم حذف شود؟')) return;
    try {
      await api(`/api/projects/${pid}/steps/${sid}`, { method: 'DELETE' });
      return loadBootstrap();
    } catch (err) { return toast(err.message); }
  }
  const pDel = e.target.closest('[data-del-project]');
  if (pDel && confirm('این پروژه حذف شود؟')) {
    await api(`/api/projects/${pDel.dataset.delProject}`, { method: 'DELETE' });
    return loadBootstrap();
  }

  const tkToggle = e.target.closest('[data-toggle-task]');
  if (tkToggle) {
    const [tid, done] = tkToggle.dataset.toggleTask.split(':');
    await api(`/api/tasks/${tid}`, { method: 'PATCH', body: JSON.stringify({ done: done === '1' }) });
    return loadBootstrap();
  }
  const tkDel = e.target.closest('[data-del-task]');
  if (tkDel) {
    await api(`/api/tasks/${tkDel.dataset.delTask}`, { method: 'DELETE' });
    return loadBootstrap();
  }
  const tkFollow = e.target.closest('[data-followup-task]');
  if (tkFollow) {
    await api(`/api/tasks/${tkFollow.dataset.followupTask}`, { method: 'PATCH', body: JSON.stringify({ followUpToday: true }) });
    toast('پیگیری امروز ثبت شد ✓');
    return loadBootstrap();
  }

  // Finance deletions & installment pay
  const accDel = e.target.closest('[data-del-account]');
  if (accDel && confirm('حساب حذف شود؟')) {
    await api(`/api/finance/accounts/${accDel.dataset.delAccount}`, { method: 'DELETE' });
    return loadBootstrap();
  }
  const txDel = e.target.closest('[data-del-tx]');
  if (txDel) {
    await api(`/api/finance/transactions/${txDel.dataset.delTx}`, { method: 'DELETE' });
    return loadBootstrap();
  }
  const smsDel = e.target.closest('[data-del-sms]');
  if (smsDel) {
    await api(`/api/finance/sms/${smsDel.dataset.delSms}`, { method: 'DELETE' });
    return loadBootstrap();
  }
  const insPay = e.target.closest('[data-pay-installment]');
  if (insPay) {
    await api(`/api/finance/installments/${insPay.dataset.payInstallment}/pay`, { method: 'POST', body: '{}' });
    toast('قسط پرداخت و از حساب کسر شد ✓');
    return loadBootstrap();
  }
  const insDel = e.target.closest('[data-del-installment]');
  if (insDel) {
    await api(`/api/finance/installments/${insDel.dataset.delInstallment}`, { method: 'DELETE' });
    return loadBootstrap();
  }
  const astDel = e.target.closest('[data-del-asset]');
  if (astDel) {
    await api(`/api/finance/assets/${astDel.dataset.delAsset}`, { method: 'DELETE' });
    return loadBootstrap();
  }

  // Fitness quick actions
  const hw = e.target.closest('[data-habit-workout]');
  if (hw) {
    await api('/api/fitness/habit', { method: 'POST', body: JSON.stringify({ workout: hw.dataset.habitWorkout === '1', userId: hw.dataset.fitnessUser || (state.view === 'fitness' ? (state.fitnessTab || state.data.user.id) : state.data.user.id) }) });
    return loadBootstrap();
  }
  const hn = e.target.closest('[data-habit-nut]');
  if (hn) {
    await api('/api/fitness/habit', { method: 'POST', body: JSON.stringify({ nutrition: hn.dataset.habitNut, userId: state.view === 'fitness' ? (state.fitnessTab || state.data.user.id) : state.data.user.id }) });
    return loadBootstrap();
  }
  const hwt = e.target.closest('[data-habit-water]');
  if (hwt) {
    await api('/api/fitness/habit', { method: 'POST', body: JSON.stringify({ water: Number(hwt.dataset.habitWater), userId: state.view === 'fitness' ? (state.fitnessTab || state.data.user.id) : state.data.user.id }) });
    return loadBootstrap();
  }

  const fitnessTabBtn = e.target.closest('[data-fitness-tab]');
  if (fitnessTabBtn) {
    state.fitnessTab = fitnessTabBtn.dataset.fitnessTab;
    render();
    return;
  }
  const habitTabBtn = e.target.closest('[data-habit-tab]');
  if (habitTabBtn) {
    state.habitTab = habitTabBtn.dataset.habitTab;
    render();
    return;
  }
  const habitValueBtn = e.target.closest('[data-habit-value]');
  if (habitValueBtn) {
    const [hid, date, v] = habitValueBtn.dataset.habitValue.split(':');
    await api(`/api/fitness/habits/${hid}/check`, { method: 'POST', body: JSON.stringify({ date, value: Number(v) }) });
    return loadBootstrap();
  }
  const habitCycle = e.target.closest('[data-habit-cycle]');
  if (habitCycle) {
    const [hid, date] = habitCycle.dataset.habitCycle.split(':');
    const cur = habitCheckValue(state.data.fitness.habitChecks || [], hid, date);
    const steps = [0, 1/3, 0.5, 2/3, 1];
    const next = steps.find(v => v > cur + 0.02) ?? 0;
    await api(`/api/fitness/habits/${hid}/check`, { method: 'POST', body: JSON.stringify({ date, value: next }) });
    return loadBootstrap();
  }
  const habitCheck = e.target.closest('[data-habit-check]');
  if (habitCheck) {
    const [hid, date, done] = habitCheck.dataset.habitCheck.split(':');
    await api(`/api/fitness/habits/${hid}/check`, { method: 'POST', body: JSON.stringify({ date, done: done === '1' }) });
    return loadBootstrap();
  }
  const habitDel = e.target.closest('[data-del-habit]');
  if (habitDel && confirm('این عادت و تیک‌هایش حذف شود؟')) {
    await api(`/api/fitness/habits/${habitDel.dataset.delHabit}`, { method: 'DELETE' });
    return loadBootstrap();
  }
  const txEdit = e.target.closest('[data-edit-tx]');
  if (txEdit) {
    const tx = (state.data.finance.transactions || []).find(x => x.id === txEdit.dataset.editTx);
    if (!tx) return;
    const cats = tx.type === 'INCOME' ? ['حقوق','فروش','طلب','وام','سود','هدیه','سایر درآمد'] : ['خوراک','خرید خانه','قسط','قبض','حمل‌ونقل','درمان','کسب‌وکار','سایر هزینه'];
    const projects = state.data.projects || [];
    openModal('ویرایش تراکنش', `
      <form id="editTxForm" data-tx-id="${esc(tx.id)}" class="stack-sm">
        <div class="small muted">${tx.type === 'INCOME' ? '⬇️ واریز' : '⬆️ برداشت'} · ${toman(tx.amount)} (مبلغ و حساب ثابت می‌مونن)</div>
        <label class="field"><span>${tx.type === 'INCOME' ? 'از طرف چه کسی / از کجا؟' : 'به چه کسی / کجا خرج شد؟'}</span>
          <input name="counterparty" value="${esc(tx.counterparty || '')}" placeholder="مثلاً فروشگاه، حقوق شرکت، اجاره..." /></label>
        <label class="field"><span>دسته‌بندی</span>
          <input name="category" list="txCats" value="${esc(tx.category || '')}" placeholder="انتخاب یا تایپ کن" />
          <datalist id="txCats">${cats.map(c => `<option value="${c}"></option>`).join('')}</datalist></label>
        <label class="field"><span>توضیح</span><input name="note" value="${esc(tx.note || '')}" /></label>
        <label class="field"><span>پروژه مرتبط</span>
          <select name="projectId"><option value="">بدون پروژه</option>
          ${projects.map(pr => `<option value="${esc(pr.id)}" ${tx.projectId === pr.id ? 'selected' : ''}>${esc(pr.title)}</option>`).join('')}</select></label>
        <button type="submit" class="btn btn-primary">ذخیره تغییرات</button>
      </form>
    `);
    return;
  }
  const accEdit = e.target.closest('[data-edit-account]');
  if (accEdit) {
    const a = (state.data.finance.accounts || []).find(x => x.id === accEdit.dataset.editAccount);
    if (!a) return;
    openModal('ویرایش حساب بانکی', `
      <form id="editAccountForm" data-account-id="${esc(a.id)}" class="stack-sm">
        <label class="field"><span>نام حساب / بانک</span><input name="name" value="${esc(a.name)}" required /></label>
        <div class="row">
          <label class="field" style="flex:1"><span>۴ رقم آخر کارت/حساب</span><input name="last4" maxlength="4" value="${esc(a.last4 || '')}" /></label>
          <label class="field" style="flex:1"><span>سرشماره پیامک</span><input name="sender" value="${esc(a.sender || '')}" /></label>
        </div>
        <label class="field"><span>موجودی (تومان)</span><input type="number" name="balance" value="${Number(a.balance || 0)}" /></label>
        <button type="submit" class="btn btn-primary">ذخیره تغییرات</button>
      </form>
    `);
    return;
  }

  // Agents
  const kTog = e.target.closest('[data-toggle-key]');
  if (kTog) {
    const [id, active] = kTog.dataset.toggleKey.split(':');
    await api(`/api/agents/keys/${id}`, { method: 'PATCH', body: JSON.stringify({ active: active === '1' }) });
    return loadBootstrap();
  }
  const kDel = e.target.closest('[data-del-key]');
  if (kDel) {
    await api(`/api/agents/keys/${kDel.dataset.delKey}`, { method: 'DELETE' });
    return loadBootstrap();
  }
  const wTest = e.target.closest('[data-test-wh]');
  if (wTest) {
    const r = await api(`/api/agents/webhooks/${wTest.dataset.testWh}/test`, { method: 'POST' });
    return toast(r.ok ? 'وب‌هوک با موفقیت ارسال شد ✓' : 'ارسال وب‌هوک ناموفق بود');
  }
  const wDel = e.target.closest('[data-del-wh]');
  if (wDel) {
    await api(`/api/agents/webhooks/${wDel.dataset.delWh}`, { method: 'DELETE' });
    return loadBootstrap();
  }

  // Modals
  const act = e.target.closest('[data-action]')?.dataset.action;
  if (act === 'modal-add-project') {
    openModal('پروژه جدید', `
      <form id="newProjectForm" class="stack-sm">
        <label class="field"><span>عنوان پروژه</span><input name="title" required /></label>
        <div class="row">
          <label class="field" style="flex:1"><span>آیکون</span><input name="icon" value="🌱" /></label>
          <label class="field" style="flex:1"><span>رنگ</span><input type="color" name="color" value="#6b1d35" /></label>
        </div>
        <div class="row">
          <label class="field" style="flex:1"><span>دسته‌بندی</span><input name="category" value="کسب‌وکار" /></label>
          <label class="field" style="flex:1"><span>دسترسی</span><select name="visibility"><option value="SHARED">مشترک</option><option value="PRIVATE">خصوصی</option></select></label>
        </div>
        <label class="field"><span>بودجه هدف (تومان، اختیاری)</span><input type="number" name="budgetGoal" value="0" /></label>
        <button type="submit" class="btn btn-primary">ساخت پروژه</button>
      </form>
    `);
  } else if (act === 'modal-add-task') {
    const projs = state.data.projects || [];
    const users = state.data.users || [{ id: 'u_owner', name: 'نوید' }, { id: 'u_partner', name: 'مهدیه' }];
    openModal('کار جدید', `
      <form id="newTaskForm" class="stack-sm">
        <label class="field"><span>عنوان کار</span><input name="title" required /></label>
        <div class="row">
          <label class="field" style="flex:1"><span>بازه</span><select name="scope"><option value="DAILY">روزانه</option><option value="WEEKLY">هفتگی</option><option value="MONTHLY">ماهانه</option></select></label>
          <label class="field" style="flex:1"><span>اولویت</span><select name="priority"><option value="NORMAL">عادی</option><option value="MUST_DO">اجباری (MUST DO)</option></select></label>
        </div>
        <div class="row">
          <label class="field" style="flex:1"><span>پروژه</span><select name="projectId"><option value="">بدون پروژه</option>${projs.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select></label>
          <label class="field" style="flex:1"><span>دسترسی</span><select name="visibility"><option value="SHARED">مشترک</option><option value="PRIVATE">خصوصی</option></select></label>
        </div>
        <label class="field"><span>برای چه کسی؟</span><select name="assignee">${users.map(u => `<option value="${esc(u.id)}" ${u.id === state.data.user.id ? 'selected' : ''}>${esc(u.name === 'همسر' ? 'مهدیه' : u.name)}</option>`).join('')}</select></label>
        <label class="field"><span>منتظر پیگیری از (اختیاری)</span><input name="waitingFor" placeholder="مثلاً: تامین‌کننده یا پیمانکار" /></label>
        <button type="submit" class="btn btn-primary">افزودن کار</button>
      </form>
    `);
  } else if (act === 'modal-add-account') {
    openModal('حساب بانکی جدید', `
      <form id="newAccountForm" class="stack-sm">
        <label class="field"><span>نام حساب / بانک</span><input name="name" placeholder="مثلاً بانک ملت" required /></label>
        <div class="row">
          <label class="field" style="flex:1"><span>۴ رقم آخر کارت/حساب</span><input name="last4" maxlength="4" placeholder="1234" /></label>
          <label class="field" style="flex:1"><span>سرشماره پیامک</span><input name="sender" placeholder="30003333" /></label>
        </div>
        <label class="field"><span>موجودی اولیه (تومان)</span><input type="number" name="balance" value="0" /></label>
        <button type="submit" class="btn btn-primary">ذخیره حساب</button>
      </form>
    `);
  } else if (act === 'modal-add-installment') {
    const accs = state.data.finance.accounts || [];
    openModal('قسط یا وام جدید', `
      <form id="newInstallmentForm" class="stack-sm">
        <label class="field"><span>عنوان</span><input name="title" placeholder="مثلاً قسط اسنپ‌پی" required /></label>
        <div class="row">
          <label class="field" style="flex:1"><span>ارائه‌دهنده</span><input name="provider" value="اسنپ‌پی" /></label>
          <label class="field" style="flex:1"><span>مبلغ ماهانه (تومان)</span><input type="number" name="monthlyAmount" required /></label>
        </div>
        <div class="row">
          <label class="field" style="flex:1"><span>تعداد کل اقساط</span><input type="number" name="totalCount" value="4" min="1" /></label>
          <label class="field" style="flex:1"><span>روز سررسید</span><input type="number" name="dueDay" value="15" min="1" max="31" /></label>
        </div>
        <label class="field"><span>برداشت از حساب</span><select name="accountId">${accs.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></label>
        <button type="submit" class="btn btn-primary">ذخیره قسط</button>
      </form>
    `);
  } else if (act === 'modal-add-asset') {
    const projs = state.data.projects || [];
    openModal('دارایی ضدتورم جدید', `
      <form id="newAssetForm" class="stack-sm">
        <label class="field"><span>نوع دارایی</span>
          <select name="type">
            <option value="GOLD">طلای ۱۸ عیار (گرم)</option>
            <option value="SILVER">نقره ۹۹۹ (گرم)</option>
            <option value="COPPER">مس (کیلوگرم)</option>
            <option value="CRYPTO">تتر USDT</option>
            <option value="CASH">نقد (تومان)</option>
          </select>
        </label>
        <label class="field"><span>عنوان</span><input name="title" placeholder="مثلاً سکه پارسیان / طلای آبشده" required /></label>
        <div class="row">
          <label class="field" style="flex:1"><span>مقدار (اعشار مجاز)</span><input type="number" step="0.001" name="quantity" required /></label>
          <label class="field" style="flex:1"><span>میانگین قیمت خرید (تومان)</span><input type="number" name="avgBuyPrice" /></label>
        </div>
        <label class="field"><span>اتصال به بودجه پروژه (اختیاری)</span><select name="projectId"><option value="">آزاد</option>${projs.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select></label>
        <button type="submit" class="btn btn-primary">افزودن به سبد</button>
      </form>
    `);
  } else if (act === 'modal-weight-goal') {
    const goalProfile = state.fitnessTab || state.data.user.id;
    const goalVal = (state.data.users || []).find(u => u.id === goalProfile)?.weightGoal || state.data.user.weightGoal || 75;
    openModal('تغییر وزن هدف ' + userName(goalProfile), `
      <form id="weightGoalForm" class="stack-sm">
        <input type="hidden" name="userId" value="${goalProfile}" />
        <label class="field"><span>وزن هدف ${esc(userName(goalProfile))} (کیلوگرم)</span><input type="number" step="0.1" name="weightGoal" value="${goalVal}" required /></label>
        <button type="submit" class="btn btn-primary">ذخیره هدف</button>
      </form>
    `);
  } else if (act === 'modal-add-key') {
    openModal('ساخت کلید جدید ایجنت / پل پیامک', `
      <form id="newKeyForm" class="stack-sm">
        <label class="field"><span>نام کلید</span><input name="name" value="SMS-Bridge" required /></label>
        <div class="stack-sm small">
          <label class="row"><input type="checkbox" name="scopes" value="finance:write" checked style="width:auto" /> finance:write (پل پیامک بانکی)</label>
          <label class="row"><input type="checkbox" name="scopes" value="read:all" style="width:auto" /> read:all (خواندن خلاصه)</label>
          <label class="row"><input type="checkbox" name="scopes" value="projects:write" style="width:auto" /> projects:write</label>
          <label class="row"><input type="checkbox" name="scopes" value="tasks:write" style="width:auto" /> tasks:write</label>
          <label class="row"><input type="checkbox" name="scopes" value="fitness:write" style="width:auto" /> fitness:write</label>
        </div>
        <button type="submit" class="btn btn-primary">ساخت کلید</button>
      </form>
    `);
  } else if (act === 'modal-add-webhook') {
    openModal('افزودن وب‌هوک خروجی', `
      <form id="newWebhookForm" class="stack-sm">
        <label class="field"><span>آدرس URL</span><input type="url" name="url" placeholder="https://..." required /></label>
        <label class="field"><span>کلید مخفی امضا (اختیاری)</span><input name="secret" placeholder="خودکار ساخته می‌شود" /></label>
        <button type="submit" class="btn btn-primary">ذخیره وب‌هوک</button>
      </form>
    `);
  }
});

// Quick city select dropdown on Home
document.addEventListener('change', async (e) => {
  if (e.target.id === 'cityQuickSelect') {
    const id = e.target.value;
    const city = (state.data.presetCities || []).find(c => c.id === id);
    if (!city) return;
    state.data.user.city = city;
    await api('/api/me/prefs', { method: 'PATCH', body: JSON.stringify({ city }) });
    toast(`آب‌وهوای ${city.name} انتخاب شد`);
    loadWeather(city);
  }
});

// Live custom city search input on Home
let cityDebounce = null;
document.addEventListener('input', (e) => {
  if (e.target.id !== 'citySearchInput') return;
  const q = e.target.value.trim();
  clearTimeout(cityDebounce);
  cityDebounce = setTimeout(async () => {
    const box = document.getElementById('citySearchResults');
    if (!box) return;
    if (q.length < 2) { box.classList.add('hidden'); return; }
    try {
      const res = await api(`/api/weather/search?q=${encodeURIComponent(q)}`);
      if (!res.results.length) {
        box.innerHTML = '<div class="small muted" style="padding:8px 12px">شهری پیدا نشد.</div>';
      } else {
        box.innerHTML = res.results.map(c => `
          <button type="button" class="city-search-item" data-pick-city='${esc(JSON.stringify(c))}'>
            <strong>${esc(c.name)}</strong>
            <span class="small muted">${esc(c.province || '')}</span>
          </button>
        `).join('');
      }
      box.classList.remove('hidden');
    } catch {}
  }, 300);
});

// Form submissions
document.addEventListener('submit', async (e) => {
  const f = e.target;
  e.preventDefault();
  const fd = new FormData(f);

  try {
    if (f.id === 'loginForm') {
      const errEl = document.getElementById('loginError');
      errEl.classList.add('hidden');
      try {
        await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            username: document.getElementById('loginUser').value,
            password: document.getElementById('loginPass').value
          })
        });
        await loadBootstrap(true);
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
      return;
    }

    if (f.id === 'newProjectForm') {
      await api('/api/projects', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      closeModal(); toast('پروژه ساخته شد ✓'); return loadBootstrap();
    }
    if (f.dataset.addStepForm) {
      await api(`/api/projects/${f.dataset.addStepForm}/steps`, { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      toast('قدم اضافه شد ✓'); return loadBootstrap();
    }
    if (f.id === 'editStepForm') {
      await api(`/api/projects/${f.dataset.projectId}/steps/${f.dataset.stepId}`, { method: 'PATCH', body: JSON.stringify(Object.fromEntries(fd)) });
      closeModal(); toast('قدم ویرایش شد ✓'); return loadBootstrap();
    }
    if (f.id === 'scheduleStepForm') {
      await api(`/api/projects/${f.dataset.projectId}/steps/${f.dataset.stepId}/schedule`, {
        method: 'POST',
        body: JSON.stringify({ dueDate: state.stepSchedule?.dueDate, assignee: fd.get('assignee') })
      });
      closeModal(); toast('قدم به‌عنوان کار حتمی آن روز ثبت شد 📅'); return loadBootstrap();
    }
    if (f.id === 'newTaskForm') {
      const payload = Object.fromEntries(fd);
      payload.dueDate = state.selectedDate || state.data.today;
      await api('/api/tasks', { method: 'POST', body: JSON.stringify(payload) });
      closeModal(); toast('کار اضافه شد ✓'); return loadBootstrap();
    }
    if (f.id === 'newAccountForm') {
      await api('/api/finance/accounts', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      closeModal(); toast('حساب ثبت شد ✓'); return loadBootstrap();
    }
    if (f.id === 'editAccountForm') {
      await api(`/api/finance/accounts/${f.dataset.accountId}`, { method: 'PATCH', body: JSON.stringify(Object.fromEntries(fd)) });
      closeModal(); toast('حساب ویرایش شد ✓'); return loadBootstrap();
    }
    if (f.id === 'editTxForm') {
      await api(`/api/finance/transactions/${f.dataset.txId}`, { method: 'PATCH', body: JSON.stringify(Object.fromEntries(fd)) });
      closeModal(); toast('تراکنش ویرایش شد ✓'); return loadBootstrap();
    }
    if (f.id === 'newHabitForm') {
      await api('/api/fitness/habits', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      toast('عادت اضافه شد 🌱'); return loadBootstrap();
    }
    if (f.id === 'transferForm') {
      await api('/api/finance/transfer', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      toast('انتقال ثبت شد ✓'); return loadBootstrap();
    }
    if (f.id === 'txForm') {
      await api('/api/finance/transactions', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      toast('تراکنش ثبت شد ✓'); return loadBootstrap();
    }
    if (f.id === 'smsTestForm') {
      const res = await api('/api/finance/sms/test', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      toast(res.rawEntry.status === 'PARSED' ? 'پیامک پردازش و مانده همگام شد ✓' : `وضعیت پیامک: ${res.rawEntry.status}`);
      return loadBootstrap();
    }
    if (f.dataset.categorizeTx) {
      await api(`/api/finance/transactions/${f.dataset.categorizeTx}`, { method: 'PATCH', body: JSON.stringify(Object.fromEntries(fd)) });
      toast('دسته‌بندی ثبت شد ✓'); return loadBootstrap();
    }
    if (f.dataset.approveSms) {
      await api(`/api/finance/sms/${f.dataset.approveSms}/approve`, { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      toast('پیامک تایید و ثبت شد ✓'); return loadBootstrap();
    }
    if (f.id === 'newInstallmentForm') {
      await api('/api/finance/installments', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      closeModal(); toast('قسط اضافه شد ✓'); return loadBootstrap();
    }
    if (f.id === 'newAssetForm') {
      await api('/api/finance/assets', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      closeModal(); toast('دارایی به سبد اضافه شد ✓'); return loadBootstrap();
    }
    if (f.id === 'pricesForm') {
      const payload = Object.fromEntries(fd);
      payload.autoSync = f.querySelector('[name="autoSync"]').checked;
      await api('/api/finance/prices', { method: 'PATCH', body: JSON.stringify(payload) });
      toast('قیمت‌ها ذخیره شد ✓'); return loadBootstrap();
    }
    if (f.id === 'weightForm') {
      await api('/api/fitness/weight', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      toast('وزن ثبت شد ✓'); return loadBootstrap();
    }
    if (f.id === 'weightGoalForm') {
      await api('/api/me/prefs', { method: 'PATCH', body: JSON.stringify(Object.fromEntries(fd)) });
      closeModal(); toast('هدف وزن ذخیره شد ✓'); return loadBootstrap();
    }
    if (f.id === 'newKeyForm') {
      const scopes = fd.getAll('scopes');
      const res = await api('/api/agents/keys', { method: 'POST', body: JSON.stringify({ name: fd.get('name'), scopes }) });
      openModal('کلید جدید ساخته شد (فقط همین یک‌بار نمایش داده می‌شود)', `
        <div class="stack-md">
          <div class="small muted">این کلید را همین الان کپی و در اپ اندروید پل پیامک یا ایجنت وارد کنید:</div>
          <input type="text" readonly value="${esc(res.rawKey)}" onclick="this.select()" style="direction:ltr;font-family:monospace" />
          <button type="button" class="btn btn-primary" onclick="navigator.clipboard?.writeText('${esc(res.rawKey)}');this.textContent='کپی شد ✓'">کپی کلید</button>
        </div>
      `);
      return loadBootstrap();
    }
    if (f.id === 'newWebhookForm') {
      await api('/api/agents/webhooks', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      closeModal(); toast('وب‌هوک ذخیره شد ✓'); return loadBootstrap();
    }
  } catch (err) {
    toast(err.message);
  }
});

document.addEventListener('change', async (e) => {
  const slider = e.target.closest('[data-habit-slider]');
  if (!slider) return;
  const [hid, date] = slider.dataset.habitSlider.split(':');
  try {
    await api(`/api/fitness/habits/${hid}/check`, { method: 'POST', body: JSON.stringify({ date, value: Number(slider.value) / 100 }) });
    toast('نمره امروز ثبت شد ✓');
    loadBootstrap();
  } catch (err) { toast(err.message); }
});

// Boot
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
loadBootstrap(true).catch(() => showLogin());

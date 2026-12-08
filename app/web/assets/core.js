/* Nexa Social Suite — Core: state, i18n, icons, API, helpers, charts */
'use strict';

const NX = {
  lang: localStorage.getItem('nexa.lang') || 'fa',
  theme: localStorage.getItem('nexa.theme') || 'light',
  user: null,
  token: localStorage.getItem('nexa.token') || null,
  route: window.location.hash || '#dashboard',
  state: {}
};

/* ------------------------------------------------------------------ */
/* i18n — every key exists in both languages                          */
/* ------------------------------------------------------------------ */
const I18N = {
  fa: {
    dashboard: 'داشبورد', inbox: 'صندوق پیام', accounts: 'کانال‌ها', studio: 'استودیو',
    schedule: 'تقویم', automations: 'اتوماسیون', analytics: 'تحلیل', team: 'تیم',
    settings: 'تنظیمات', login: 'ورود', email: 'ایمیل', password: 'رمز عبور',
    login_btn: 'ورود', invite_btn: 'دعوت کاربر', reply: 'پاسخ شما', send: 'ارسال',
    publish: 'انتشار', schedule_btn: 'زمان‌بندی', welcome: 'خوش آمدید',
    loading: 'در حال بارگذاری...', error: 'خطا', success: 'موفقیت', save: 'ذخیره',
    cancel: 'لغو', confirm: 'تأیید', search: 'جستجو', filter: 'فیلتر',
    kpi_followers: 'دنبال‌کنندگان', kpi_reach: 'رسید', kpi_engagement: 'تعامل', kpi_messages: 'پیام‌ها',
    users: 'کاربران', platform: 'پلتفرم', title: 'عنوان', handle: 'هندل', status: 'وضعیت',
    role: 'نقش', generate: 'تولید', just_now: 'همین حالا', minutes_ago: 'دقیقه پیش',
    hours_ago: 'ساعت پیش', copied: 'کپی شد', name: 'نام', activity: 'فعالیت‌های اخیر',
    logout: 'خروج', theme: 'پوسته', connected: 'متصل', disconnected: 'ناموفق',
    post_title: 'عنوان پست', post_body: 'متن پست...', no_data: 'داده‌ای موجود نیست',
    scheduled: 'زمان‌بندی‌شده', published: 'منتشرشده', draft: 'پیش‌نویس', failed: 'ناموفق',
    rule_name: 'نام قانون', keywords: 'کلیدواژه‌ها (با ویرگول)', reply_text: 'متن پاسخ',
    add_rule: 'قانون جدید', test: 'تست اتصال', invite_link: 'لینک دعوت',
    ai_settings: 'تنظیمات هوش مصنوعی', welcome_text: 'متن خوش‌آمدگویی',
    full_name: 'نام و نام خانوادگی', create_invite: 'ایجاد دعوت‌نامه', save_settings: 'ذخیره تنظیمات', select_conversation: 'یک گفتگو را انتخاب کنید'
  },
  en: {
    dashboard: 'Dashboard', inbox: 'Inbox', accounts: 'Accounts', studio: 'Studio',
    schedule: 'Schedule', automations: 'Automations', analytics: 'Analytics', team: 'Team',
    settings: 'Settings', login: 'Login', email: 'Email', password: 'Password',
    login_btn: 'Sign in', invite_btn: 'Invite user', reply: 'Your reply', send: 'Send',
    publish: 'Publish', schedule_btn: 'Schedule', welcome: 'Welcome',
    loading: 'Loading...', error: 'Error', success: 'Success', save: 'Save',
    cancel: 'Cancel', confirm: 'Confirm', search: 'Search', filter: 'Filter',
    kpi_followers: 'Followers', kpi_reach: 'Reach', kpi_engagement: 'Engagement', kpi_messages: 'Messages',
    users: 'Users', platform: 'Platform', title: 'Title', handle: 'Handle', status: 'Status',
    role: 'Role', generate: 'Generate', just_now: 'just now', minutes_ago: 'min ago',
    hours_ago: 'hours ago', copied: 'Copied', name: 'Name', activity: 'Recent activity',
    logout: 'Log out', theme: 'Theme', connected: 'Connected', disconnected: 'Failed',
    post_title: 'Post title', post_body: 'Post body...', no_data: 'No data yet',
    scheduled: 'Scheduled', published: 'Published', draft: 'Draft', failed: 'Failed',
    rule_name: 'Rule name', keywords: 'Keywords (comma-separated)', reply_text: 'Reply text',
    add_rule: 'New rule', test: 'Test connection', invite_link: 'Invite link',
    ai_settings: 'AI settings', welcome_text: 'Welcome message',
    full_name: 'Full name', create_invite: 'Create invite', save_settings: 'Save settings', select_conversation: 'Select a conversation'
  }
};

function t(key, params = {}) {
  const dict = I18N[NX.lang] || I18N.fa;
  const str = dict[key] || key;
  return str.replace(/\{(\w+)\}/g, (m, p) => params[p] || '');
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ------------------------------------------------------------------ */
/* SVG icons                                                          */
/* ------------------------------------------------------------------ */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18v12H3z"/><path d="M9 21V9"/>',
  inbox: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
  accounts: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><path d="M12 16v2M8 18h8"/>',
  studio: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L8 18l-4 1 1-4L16.5 3.5z"/>',
  schedule: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  automations: '<circle cx="12" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M12 8.5 7 15.8M12 8.5l5 7.3M8.5 18h7"/>',
  analytics: '<path d="M3 3v18h18"/><path d="M5 19v-8h4v8H5z"/><path d="M10 19v-12h4v12h-4z"/><path d="M15 19v-4h4v4h-4z"/>',
  team: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M15 3.13a4 4 0 0 1 0 7.75"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.38a2 2 0 0 1-1.82 2.48l-.51.08a2 2 0 0 1-2.41-1.78l-.12-.52a1.65 1.65 0 0 0-1.82-.33l-.38-.06a2 2 0 0 1-2.48 1.82l-.51.08a2 2 0 0 1-2.41-1.78l-.12-.52a1.65 1.65 0 0 0-1.82-.33l-.38-.06a2 2 0 0 1-2.48 1.82l-.51.08a2 2 0 0 1-2.41-1.78l-.12-.52a1.65 1.65 0 0 0-1.82-.33l-.38-.06a2 2 0 0 1-2.48 1.82l-.51.08a2 2 0 0 1-1.78 2.41l-.52.12a1.65 1.65 0 0 0-.33 1.82l-.06.38a2 2 0 0 1 1.82 2.48l.51.08a2 2 0 0 1 2.41-1.78l.52-.12a1.65 1.65 0 0 0 1.82.33l.38.06a2 2 0 0 1 2.48-1.82l.51-.08a2 2 0 0 1 1.78 2.41l.12.52a1.65 1.65 0 0 0 1.82.33l.38.06a2 2 0 0 1 1.82-2.48l.51-.08a2 2 0 0 1 1.78 2.41l.52.12"/>',
  search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/>',
  check: '<polyline points="20 6 9 17 4 10"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'
};

function icon(name, size = 18) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.dashboard}</svg>`;
}

const LOGO = `<svg viewBox="0 0 48 48" width="30" height="30" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="12" fill="#6366f1"/><path d="M14 30V18l10 12 10-12v12" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ------------------------------------------------------------------ */
/* API wrapper with 401 handling                                      */
/* ------------------------------------------------------------------ */
async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (opts.body !== undefined && !(opts.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (NX.token) headers['Authorization'] = `Bearer ${NX.token}`;
  const res = await fetch(`/api${path}`, {
    method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: opts.body === undefined ? undefined : (opts.body instanceof FormData ? opts.body : JSON.stringify(opts.body))
  });
  if (res.status === 401) {
    localStorage.removeItem('nexa.token');
    NX.token = null;
    if (typeof renderLogin === 'function') renderLogin();
    throw new Error('Unauthorized');
  }
  let data = null;
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
  return data;
}

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */
function nf(n) { return new Intl.NumberFormat(NX.lang === 'fa' ? 'fa-IR' : 'en-US').format(n ?? 0); }
function compact(n) {
  n = Number(n) || 0;
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n);
}
function fmtDate(d) { return d ? new Date(d).toLocaleString(NX.lang === 'fa' ? 'fa-IR' : 'en-GB') : ''; }
function relTime(d) {
  if (!d) return '';
  const diff = (Date.now() - new Date(d).getTime()) / 1000;
  if (diff < 60) return t('just_now');
  if (diff < 3600) return Math.floor(diff / 60) + ' ' + t('minutes_ago');
  if (diff < 86400) return Math.floor(diff / 3600) + ' ' + t('hours_ago');
  return fmtDate(d);
}

/* ------------------------------------------------------------------ */
/* Toast / modal / clipboard                                           */
/* ------------------------------------------------------------------ */
function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.setAttribute('role', 'status');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function closeModal(el) {
  el.remove();
}

/* Modal with a real callback — no inline-handler string hacks. */
function modal(title, bodyHtml, onConfirm, confirmLabel) {
  const el = document.createElement('div');
  el.className = 'modal';
  el.innerHTML = `
    <div class="modal-backdrop" data-close></div>
    <div class="modal-content" role="dialog" aria-modal="true">
      <div class="modal-header"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="${esc(t('cancel'))}">${icon('x', 16)}</button></div>
      <div class="modal-body">${bodyHtml}</div>
      <div class="modal-footer">
        <button class="btn btn-ghost" data-close>${esc(t('cancel'))}</button>
        <button class="btn btn-primary" id="modal-confirm">${esc(confirmLabel || t('confirm'))}</button>
      </div>
    </div>`;
  el.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', () => el.remove()));
  // Prevent native form submission inside the modal from reloading the page.
  el.querySelectorAll('form').forEach(form => form.addEventListener('submit', e => {
    e.preventDefault();
    el.remove();
    if (onConfirm) onConfirm();
  }));
  el.querySelector('#modal-confirm').addEventListener('click', () => {
    el.remove();
    if (onConfirm) onConfirm();
  });
  document.body.appendChild(el);
  const firstInput = el.querySelector('input, textarea, select');
  if (firstInput) firstInput.focus();
  return el;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast(t('copied'));
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast(t('copied'));
  }
}

/* ------------------------------------------------------------------ */
/* Charts (hand-made SVG, no CDN)                                     */
/* ------------------------------------------------------------------ */
function sparkline(data, w = 120, h = 36) {
  if (!data || data.length < 2) return `<svg width="${w}" height="${h}"></svg>`;
  const max = Math.max(...data) || 1;
  const min = Math.min(...data);
  const range = (max - min) || 1;
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 4 - ((v - min) / range) * (h - 8)).toFixed(1)}`);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="var(--primary)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

function areaChart(data, w = 280, h = 110) {
  if (!data || data.length < 2) return `<svg width="${w}" height="${h}"></svg>`;
  const max = Math.max(...data) || 1;
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 2 - (v / max) * (h - 18)).toFixed(1)}`);
  return `<svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${h} ${pts.join(' ')} ${w},${h}" fill="var(--primary)" fill-opacity="0.15"/><polyline points="${pts.join(' ')}" fill="none" stroke="var(--primary)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

function donut(percent, w = 90, h = 90) {
  const r = 32, cx = w / 2, cy = h / 2;
  const circ = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, percent || 0));
  const offset = circ - (p / 100) * circ;
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${p.toFixed(0)}%"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--border)" stroke-width="8"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--primary)" stroke-width="8" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" stroke-linecap="round" transform="rotate(-90 ${cx} ${cy})"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="15" font-weight="700" fill="var(--text)">${p.toFixed(0)}%</text></svg>`;
}

/* ------------------------------------------------------------------ */
/* Persisted UI state                                                  */
/* ------------------------------------------------------------------ */
function saveState() {
  localStorage.setItem('nexa.lang', NX.lang);
  localStorage.setItem('nexa.theme', NX.theme);
  if (NX.token) localStorage.setItem('nexa.token', NX.token);
}

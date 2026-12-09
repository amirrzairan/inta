/* ============================================================
   ARST · UI 2.0 — "Aurora Cockpit" runtime
   Vanilla JS, no build. Talks to the same /api (state at /api/v2/state)
   endpoints as the classic UI, and runs on a local demo
   dataset when no auth token exists.
   ============================================================ */
'use strict';

const V2_VERSION = '2.4.0';

const V2 = {
  lang: localStorage.getItem('arst2.lang') || 'fa',
  theme: localStorage.getItem('arst2.theme') || 'dark',
  accent: localStorage.getItem('arst2.accent') || 'indigo',
  token: localStorage.getItem('nexa.token') || null,
  user: null,
  demo: true,
  mode: 'boot',
  route: (location.hash || '#cockpit').split('?')[0],
  unread: 0
};

/* ------------------------------------------------------------------ */
/* Utilities                                                           */
/* ------------------------------------------------------------------ */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const nf = (n) => new Intl.NumberFormat(V2.lang === 'fa' ? 'fa-IR' : 'en-US').format(Number(n) || 0);
const compact = (n) => { n = Number(n) || 0; if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(1) + 'M'; if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(1) + 'K'; return String(Math.round(n)); };
const pct = (v) => `${(Number(v) || 0).toFixed(1)}%`;

/* Jalali date (no dependency) */
function toJalali(gy, gm, gd) {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy = gy <= 1600 ? 0 : 979, gy2 = gy <= 1600 ? gy - 621 : gy - 1600;
  const gy3 = gm > 2 ? gy2 + 1 : gy2;
  let days = 365 * gy2 + Math.floor((gy3 + 3) / 4) - Math.floor((gy3 + 99) / 100) + Math.floor((gy3 + 399) / 400) - 80 + gd + g_d_m[gm - 1];
  jy += 33 * Math.floor(days / 12053); days %= 12053;
  jy += 4 * Math.floor(days / 1461); days %= 1461;
  if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { y: jy, m: jm, d: jd };
}
const FA_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateLabel(d = new Date(), withWeekday = true) {
  if (V2.lang === 'fa') {
    const j = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const wd = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' }).format(d);
    return `${withWeekday ? wd + '، ' : ''}${j.d} ${FA_MONTHS[j.m - 1]} ${j.y}`;
  }
  return `${withWeekday ? new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(d) + ', ' : ''}${d.getDate()} ${EN_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
function timeLabel(d) { return new Date(d).toLocaleTimeString(V2.lang === 'fa' ? 'fa-IR' : 'en-GB', { hour: '2-digit', minute: '2-digit' }); }
function fmtDateTime(d) {
  if (!d) return '—';
  const dt = new Date(d);
  const j = toJalali(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  const day = V2.lang === 'fa' ? `${j.d} ${FA_MONTHS[j.m - 1]}` : `${dt.getDate()} ${EN_MONTHS[dt.getMonth()]}`;
  return `${day} · ${timeLabel(dt)}`;
}
function relTime(d) {
  if (!d) return '';
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  const L = V2.lang === 'fa';
  if (s < 60) return L ? 'همین حالا' : 'just now';
  if (s < 3600) return L ? `${Math.floor(s / 60)} دقیقه پیش` : `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return L ? `${Math.floor(s / 3600)} ساعت پیش` : `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return L ? `${Math.floor(s / 86400)} روز پیش` : `${Math.floor(s / 86400)}d ago`;
  return fmtDateTime(d);
}

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */
const I = {
  cockpit: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  inbox: '<path d="M21 12h-5l-1.5 3h-5L8 12H3"/><path d="M5.5 5.1 3 12v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6l-2.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1z"/>',
  studio: '<path d="m12 19 7-7 3 3-7 7-3-3z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="m2 2 7.6 7.6"/><circle cx="11" cy="11" r="2"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/>',
  flows: '<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><circle cx="18" cy="12" r="2.6"/><path d="M8.4 7.2 15.5 10.9M8.4 16.8 15.5 13.1"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  channels: '<path d="M9 17.5a4.5 4.5 0 0 0 6.8.5l2.7-2.7a4.5 4.5 0 0 0-6.4-6.4l-1.5 1.5"/><path d="M15 6.5a4.5 4.5 0 0 0-6.8-.5L5.5 8.7a4.5 4.5 0 0 0 6.4 6.4l1.5-1.5"/>',
  team: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  search: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.3-4.3"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19"/><path d="M12 2.5a15 15 0 0 1 0 19 15 15 0 0 1 0-19z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  spark: '<path d="m12 3 2.2 5.6L20 11l-5.8 2.4L12 19l-2.2-5.6L4 11l5.8-2.4z"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  chevronL: '<path d="m15 18-6-6 6-6"/>',
  chevronR: '<path d="m9 18 6-6-6-6"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3.5 2"/>',
  filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  edit: '<path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  tag: '<path d="M20.6 13.4 12 22l-9-9V4a2 2 0 0 1 2-2h9z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
  play: '<path d="M6 3.5v17l14-8.5z"/>',
  pause: '<path d="M8 4v16M16 4v16"/>',
  megaphone: '<path d="m3 11 16-6v14L3 13z"/><path d="M11 12.5V19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  logo: '<path d="M12.5 33.5 24 12l11.5 21.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><path d="M17.2 26.4h13.6" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><circle cx="24" cy="38.6" r="1.7" fill="currentColor" stroke="none"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor"/>',
  telegram: '<path d="m21.5 4.5-3 15.5-5.4-4-3 2.9.4-4.7 8.5-7.7-10.4 6.3-4.6-1.6z"/>',
  whatsapp: '<path d="M20.5 3.5a10 10 0 0 0-15 12L3 21l5.5-2.4A10 10 0 1 0 20.5 3.5z"/><path d="M8.6 8.2c-.3.7 0 1.7.6 2.6.7 1.1 1.9 2.2 3 2.6 1 .4 1.9.5 2.5.2.4-.2.9-.9.9-1.3 0-.2-.1-.4-.4-.6l-1.5-.8c-.2-.1-.4 0-.6.2l-.5.6c-.1.2-.3.2-.5.1a6 6 0 0 1-2.4-2.4c-.1-.2 0-.4.1-.5l.6-.6c.2-.2.2-.3.1-.5l-.8-1.5c-.1-.3-.3-.4-.5-.4z" fill="currentColor" stroke="none"/>',
  facebook: '<path d="M14.5 21v-7.5H17l.5-3.2h-3V8.3c0-.9.3-1.5 1.6-1.5H18V3.9c-.4 0-1.6-.1-3-.1-3 0-5 1.8-5 5.2v1.3H7.5v3.2H10V21z"/>',
  discord: '<path d="M8.5 4.5c-2-.4-3.6.2-3.6.2L3 18s2 1.6 4.3 2l.6-1s-1.7-.6-2.3-1.6c0 0 .5.3 1.5.7 2.3.9 5 .8 6.9.1.9-.3 1.6-.7 1.6-.7-.6 1.1-2.4 1.6-2.4 1.6l.6 1C16 19.7 18 18 18 18l-1.9-13.3s-1.6-.6-3.6-.2l-.4.9a12 12 0 0 0-4.2 0z"/><circle cx="9.3" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="14.7" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
  slack: '<rect x="3.5" y="10" width="7" height="3.2" rx="1.6"/><rect x="10.5" y="3.5" width="3.2" height="7" rx="1.6"/><rect x="13.5" y="10.8" width="7" height="3.2" rx="1.6"/><rect x="10.3" y="13.5" width="3.2" height="7" rx="1.6"/>',
  bale: '<circle cx="12" cy="12" r="9"/><path d="M8 10.5c1.2 3 2.6 4.2 4.6 4.6M15.2 8.6l.4 4.3"/>',
  rubika: '<path d="M12 2.5 21 8v8l-9 5.5L3 16V8z"/><path d="M8 12.5 12 9l4 3.5-4 3.5z"/>',
  eitaa: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8M13 8.5 16.5 12 13 15.5"/>',
  soroush: '<path d="M4 12a8 8 0 1 1 16 0 8 8 0 0 1-8 8"/><path d="M12 8v4l3 2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'
};
function ic(name, size = 18, extra = '') {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${I[name] || I.grid}</svg>`;
}

/* ------------------------------------------------------------------ */
/* i18n — UI 2.0 strings                                               */
/* ------------------------------------------------------------------ */
const T = {
  fa: {
    cockpit: 'کابین', inbox: 'اینباکس', studio: 'استودیو', calendar: 'تقویم', flows: 'اتوماسیون', analytics: 'تحلیل', channels: 'کانال‌ها', team: 'تیم', settings: 'تنظیمات',
    workspace: 'فضای کاری', navigate: 'پیمایش', good_morning: 'صبح بخیر', good_afternoon: 'وقت بخیر', good_evening: 'شب بخیر',
    hero_title: 'همه‌چیز در یک نگاه', hero_sub: 'وضعیت کانال‌ها، صف انتشار و گفتگوهای امروز — زنده و یکجا.',
    new_post: 'پست جدید', open_inbox: 'رفتن به اینباکس', reply_all: 'پاسخ‌های باقی‌مانده', quick: 'اقدام سریع',
    followers: 'دنبال‌کننده', reach: 'ریچ ۳۰ روز', engagement: 'نرخ تعامل', unread: 'پیام خوانده‌نشده',
    reach_trend: 'روند ریچ و تعامل', channel_health: 'سلامت کانال‌ها', activity: 'جریان فعالیت', queue: 'صف انتشار', ai_insights: 'بینش هوش مصنوعی',
    suggest_new_post: 'تا ساعت طلایی امشب یک پست منتشر کن', ai_sug1: 'بهترین بازه انتشار امروز: ۲۱:۰۰ تا ۲۲:۳۰', ai_sug2: '۳ گفتگوی بی‌پاسخ بیش از ۶ ساعت — پاسخ بده', ai_sug3: 'محتوای ویدیویی ۲.۴ برابر ریچ بیشتری داشته',
    go: 'برو', apply: 'اعمال', dismiss: 'بستن', loading: 'در حال بارگذاری…', no_data: 'داده‌ای نیست', today: 'امروز',
    search_ph: 'جستجوی گفتگو، پست، قانون…', search_all: 'جستجوی سریع', theme: 'تم', language: 'زبان', accent: 'رنگ برند', logout: 'خروج',
    all: 'همه', open: 'باز', pending: 'در انتظار', closed: 'بسته', subscribers: 'مشترکین', select_conv: 'یک گفتگو انتخاب کنید',
    composer_ph: 'پاسخ خود را بنویسید…  (Ctrl+Enter برای ارسال)', send: 'ارسال', snippets: 'پاسخ سریع', contact: 'مخاطب', channel: 'کانال', status: 'وضعیت', tags: 'برچسب‌ها', msg_count: 'پیام‌ها', last_seen: 'آخرین فعالیت',
    new_rule: 'قانون جدید', flow_trigger: 'رویداد شروع', flow_cond: 'شرط', flow_action: 'اقدام', live: 'زنده', hits: 'اجرا',
    title_ph: 'عنوان پست', body_ph: 'متن پست…', ai_write: 'نوشتن با AI', preview: 'پیش‌نمایش زنده', targets: 'کانال مقصد', schedule: 'زمان‌بندی', publish_now: 'انتشار فوری',
    add_media: 'افزودن رسانه (کشیدن و رها کردن)', quality: 'امتیاز محتوا', tip: 'پیشنهاد', chars: 'کاراکتر', draft_saved: 'پیش‌نویس ذخیره شد', all_channels: 'همه کانال‌ها',
    month: 'ماه', week: 'هفته', agenda: 'دستور کار', add_event: 'رویداد جدید', today_posts: 'پست‌های امروز', upcoming: 'پیش‌رو',
    reach_by_platform: 'ریچ به تفکیک کانال', funnel: 'قیف تبدیل محتوا', posts_table: 'عملکرد پست‌ها', export: 'خروجی', period: 'بازه', vs_prev: 'نسبت به دوره قبل',
    connect_new: 'اتصال کانال جدید', test: 'آزمون', disconnect: 'قطع', connected: 'متصل', disconnected: 'قطع', official: 'رسمی', bridge: 'بریج',
    invite: 'دعوت عضو', add_member: 'افزودن عضو', role: 'نقش', owner: 'مالک', admin: 'مدیر', member: 'عضو',
    appearance: 'ظاهر', a11y: 'دسترس‌پذیری', density: 'چیدمان فشرده', motion: 'انیمیشن', security: 'امنیت', change_pw: 'تغییر رمز', save: 'ذخیره', saved: 'ذخیره شد',
    demo_title: 'حالت نمایشی', demo_body: 'این نسخه از UI 2.0 بدون ورود اجرا می‌شود و داده‌های نمونه نشان می‌دهد. برای دادهٔ واقعی، از پنل اصلی وارد شوید.', open_classic: 'پنل کلاسیک', sign_in: 'ورود با دادهٔ واقعی',
    mark_open: 'بازگشایی', mark_pending: 'در انتظار', mark_closed: 'بستن', view_contact: 'مشاهده مخاطب',
    week_days: 'ش ی د س چ پ ج', planner: 'برنامه‌ریز', today_view: 'نمای امروز', scheduled: 'زمان‌بندی', published: 'منتشرشده', draft: 'پیش‌نویس', failed: 'ناموفق',
    node_message: 'پیام ورودی', node_keyword: 'کلیدواژه', node_reply: 'پاسخ خودکار', node_ai: 'پاسخ هوش مصنوعی', node_tag: 'برچسب مشترک', node_assign: 'واگذاری به تیم', inactive: 'غیرفعال', active: 'فعال',
    connected_short: 'متصل', needs_attention: 'نیاز به رسیدگی', healthy: 'سالم', trend_score: 'روند', best_time: 'بهترین زمان', audience: 'مخاطبان', avg_response: 'میانگین پاسخ'
  },
  en: {
    cockpit: 'Cockpit', inbox: 'Inbox', studio: 'Studio', calendar: 'Calendar', flows: 'Automations', analytics: 'Analytics', channels: 'Channels', team: 'Team', settings: 'Settings',
    workspace: 'Workspace', navigate: 'Navigate', good_morning: 'Good morning', good_afternoon: 'Good afternoon', good_evening: 'Good evening',
    hero_title: 'Everything at a glance', hero_sub: 'Channel health, publishing queue and today’s conversations — live, in one place.',
    new_post: 'New post', open_inbox: 'Open inbox', reply_all: 'Pending replies', quick: 'Quick action',
    followers: 'Followers', reach: 'Reach · 30d', engagement: 'Engagement', unread: 'Unread messages',
    reach_trend: 'Reach & engagement', channel_health: 'Channel health', activity: 'Activity stream', queue: 'Publishing queue', ai_insights: 'AI insights',
    suggest_new_post: 'Ship one post inside tonight’s golden hour', ai_sug1: 'Best publishing window today: 21:00–22:30', ai_sug2: '3 conversations unanswered for 6h+ — reply now', ai_sug3: 'Video content is earning 2.4× more reach',
    go: 'Go', apply: 'Apply', dismiss: 'Dismiss', loading: 'Loading…', no_data: 'Nothing here yet', today: 'Today',
    search_ph: 'Search conversations, posts, rules…', search_all: 'Quick search', theme: 'Theme', language: 'Language', accent: 'Brand accent', logout: 'Log out',
    all: 'All', open: 'Open', pending: 'Pending', closed: 'Closed', subscribers: 'Subscribers', select_conv: 'Select a conversation',
    composer_ph: 'Write a reply…  (Ctrl+Enter to send)', send: 'Send', snippets: 'Quick replies', contact: 'Contact', channel: 'Channel', status: 'Status', tags: 'Tags', msg_count: 'Messages', last_seen: 'Last active',
    new_rule: 'New rule', flow_trigger: 'Trigger', flow_cond: 'Condition', flow_action: 'Action', live: 'Live', hits: 'runs',
    title_ph: 'Post title', body_ph: 'Post body…', ai_write: 'Write with AI', preview: 'Live preview', targets: 'Target channels', schedule: 'Schedule', publish_now: 'Publish now',
    add_media: 'Add media (drop files here)', quality: 'Content score', tip: 'Tip', chars: 'chars', draft_saved: 'Draft saved', all_channels: 'All channels',
    month: 'Month', week: 'Week', agenda: 'Agenda', add_event: 'New event', today_posts: 'Today', upcoming: 'Upcoming',
    reach_by_platform: 'Reach by channel', funnel: 'Content funnel', posts_table: 'Post performance', export: 'Export', period: 'Period', vs_prev: 'vs previous',
    connect_new: 'Connect new channel', test: 'Test', disconnect: 'Disconnect', connected: 'Connected', disconnected: 'Down', official: 'Official', bridge: 'Bridge',
    invite: 'Invite member', add_member: 'Add member', role: 'Role', owner: 'Owner', admin: 'Admin', member: 'Member',
    appearance: 'Appearance', a11y: 'Accessibility', density: 'Compact density', motion: 'Animations', security: 'Security', change_pw: 'Change password', save: 'Save', saved: 'Saved',
    demo_title: 'Demo mode', demo_body: 'This UI 2.0 preview runs without sign-in on sample data. For live data, use the classic panel.', open_classic: 'Classic panel', sign_in: 'Sign in for live data',
    mark_open: 'Reopen', mark_pending: 'Pending', mark_closed: 'Close', view_contact: 'View contact',
    week_days: 'Sat Sun Mon Tue Wed Thu Fri', planner: 'Planner', today_view: 'Today', scheduled: 'Scheduled', published: 'Published', draft: 'Draft', failed: 'Failed',
    node_message: 'Inbound message', node_keyword: 'Keyword match', node_reply: 'Auto reply', node_ai: 'AI answer', node_tag: 'Tag subscriber', node_assign: 'Assign to team', inactive: 'Inactive', active: 'Active',
    connected_short: 'Connected', needs_attention: 'Needs attention', healthy: 'Healthy', trend_score: 'Trend', best_time: 'Best time', audience: 'Audience', avg_response: 'Avg response'
  }
};
const t = (k) => (T[V2.lang] || T.fa)[k] || k;

/* Brand / platform meta */
const PLAT = {
  instagram: { c: '#e1306c', label: 'Instagram', icon: 'instagram' },
  telegram: { c: '#2aabee', label: 'Telegram', icon: 'telegram' },
  whatsapp: { c: '#25d366', label: 'WhatsApp', icon: 'whatsapp' },
  facebook: { c: '#1877f2', label: 'Facebook', icon: 'facebook' },
  discord: { c: '#5865f2', label: 'Discord', icon: 'discord' },
  slack: { c: '#a855f7', label: 'Slack', icon: 'slack' },
  bale: { c: '#22c55e', label: 'Bale', icon: 'bale' },
  rubika: { c: '#8b5cf6', label: 'Rubika', icon: 'rubika' },
  eitaa: { c: '#f97316', label: 'Eitaa', icon: 'eitaa' },
  soroush: { c: '#0ea5e9', label: 'Soroush', icon: 'soroush' }
};
const platMeta = (p) => PLAT[p] || { c: '#64748b', label: p || '—', icon: 'grid' };
const platPill = (p) => { const m = platMeta(p); return `<span class="pill" style="color:${m.c};border-color:color-mix(in srgb,${m.c} 40%,transparent);background:color-mix(in srgb,${m.c} 12%,transparent)"><span class="dot"></span>${esc(m.label)}</span>`; };
const statusPill = (s) => {
  const map = { connected: 'ok', ok: 'ok', active: 'ok', published: 'ok', scheduled: 'info', pending: 'warn', open: 'warn', draft: '', closed: '', failed: 'bad', error: 'bad', disconnected: 'bad', inactive: '' };
  return `<span class="pill ${map[s] || ''}"><span class="dot"></span>${esc(s)}</span>`;
};
const avatar = (name, size = 34, color) => {
  const initial = esc((name || '?').trim().charAt(0).toUpperCase() || '?');
  return `<span class="av" style="width:${size}px;height:${size}px;font-size:${Math.round(size * .42)}px;${color ? `background:${color}` : ''}">${initial}</span>`;
};
const delta = (v) => {
  if (v === null || v === undefined || !isFinite(v)) return `<span class="delta flat">—</span>`;
  const up = v >= 0;
  return `<span class="delta ${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${Math.abs(v).toFixed(1)}%</span>`;
};

/* ------------------------------------------------------------------ */
/* Charts (SVG, no deps)                                               */
/* ------------------------------------------------------------------ */
function lineChart(series, opts = {}) {
  const w = opts.w || 720, h = opts.h || 230, pad = { t: 14, r: 10, b: 22, l: 34 };
  const all = series.flatMap(s => s.data);
  if (!all.length) return `<div class="empty">${t('no_data')}</div>`;
  const max = Math.max(...all) * 1.12 || 1;
  const n = series[0].data.length;
  const x = (i) => pad.l + (i / Math.max(1, n - 1)) * (w - pad.l - pad.r);
  const y = (v) => h - pad.b - (v / max) * (h - pad.t - pad.b);
  const gridY = [0, .25, .5, .75, 1].map(f => {
    const yy = h - pad.b - f * (h - pad.t - pad.b);
    return `<line class="grid-line" x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${w - pad.r}" y2="${yy.toFixed(1)}"/><text class="axis-label" x="${pad.l - 6}" y="${(yy + 3).toFixed(1)}" text-anchor="end">${compact(max * f)}</text>`;
  }).join('');
  const paths = series.map((s, si) => {
    const pts = s.data.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    const line = `<polyline points="${pts.join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
    const area = s.fill === false ? '' : `<polygon points="${pad.l},${h - pad.b} ${pts.join(' ')} ${w - pad.r},${h - pad.b}" fill="url(#g${si})" opacity=".9"/>`;
    const dots = s.data.map((v, i) => i % Math.ceil(n / 8) === 0 ? `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.6" fill="${s.color}"/>` : '').join('');
    return `<defs><linearGradient id="g${si}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".32"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs>${area}${line}${dots}`;
  }).join('');
  const labels = (opts.labels || []).map((lb, i) => `<text class="axis-label" x="${x(i).toFixed(1)}" y="${h - 6}" text-anchor="middle">${esc(lb)}</text>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none" role="img">${gridY}${paths}${labels}</svg>`;
}
function bars(values, opts = {}) {
  const w = opts.w || 720, h = opts.h || 180, pad = { t: 10, r: 8, b: 22, l: 8 };
  const max = Math.max(...values) * 1.1 || 1;
  const n = values.length, gap = 7;
  const bw = Math.max(5, (w - pad.l - pad.r - gap * (n - 1)) / n);
  const barsHtml = values.map((v, i) => {
    const bh = (v / max) * (h - pad.t - pad.b);
    const x = pad.l + i * (bw + gap), y = h - pad.b - bh;
    const color = opts.colorAt ? opts.colorAt(i) : 'var(--accent)';
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2, bh).toFixed(1)}" rx="3" fill="${color}" opacity="${opts.highlight === i ? 1 : .82}"><title>${esc(nf(Math.round(v)))}</title></rect>`;
  }).join('');
  const labels = (opts.labels || []).map((lb, i) => `<text class="axis-label" x="${(pad.l + i * (bw + gap) + bw / 2).toFixed(1)}" y="${h - 5}" text-anchor="middle">${esc(lb)}</text>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none" role="img">${barsHtml}${labels}</svg>`;
}
function donut(segments, size = 140) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = 48, c = size / 2, circ = 2 * Math.PI * r;
  let off = 0;
  const arcs = segments.map(s => {
    const len = (s.value / total) * circ;
    const el = `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${s.color}" stroke-width="14" stroke-dasharray="${len.toFixed(1)} ${(circ - len).toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 ${c} ${c})" stroke-linecap="butt"><title>${esc(s.label)}: ${esc(nf(s.value))}</title></circle>`;
    off += len;
    return el;
  }).join('');
  return `<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img">${arcs}<circle cx="${c}" cy="${c}" r="30" fill="var(--bg-2)"/><text x="${c}" y="${c + 5}" text-anchor="middle" fill="var(--txt)" font-size="15" font-weight="800">${compact(total)}</text></svg>
    <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:130px">
      ${segments.map(s => `<div style="display:flex;align-items:center;gap:7px;font-size:11.4px;color:var(--txt-2)"><i style="width:8px;height:8px;border-radius:2px;background:${s.color}"></i>${esc(s.label)}<b style="margin-inline-start:auto;color:var(--txt)">${Math.round((s.value / total) * 100)}%</b></div>`).join('')}
    </div></div>`;
}
function spark(values, color = 'var(--accent)', w = 92, h = 30) {
  if (!values || values.length < 2) return `<svg width="${w}" height="${h}"></svg>`;
  const max = Math.max(...values), min = Math.min(...values), range = (max - min) || 1;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - min) / range) * (h - 6)).toFixed(1)}`);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

/* ------------------------------------------------------------------ */
/* Toasts, sheets, palette                                             */
/* ------------------------------------------------------------------ */
function toast(msg, kind = 'ok') {
  let wrap = $('.toast-wrap');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = `<span class="t-ico">${ic(kind === 'bad' ? 'x' : kind === 'warn' ? 'bell' : 'check', 16)}</span><span>${esc(msg)}</span>`;
  wrap.appendChild(el);
  setTimeout(() => { el.classList.add('leaving'); setTimeout(() => el.remove(), 220); }, 3400);
}
function closeSheet() { $$('.sheet, .palette').forEach(el => el.remove()); }
function sheet(title, bodyHtml, footerHtml = '') {
  closeSheet();
  const el = document.createElement('div');
  el.className = 'sheet';
  el.innerHTML = `<div class="sheet-box" role="dialog" aria-modal="true"><div class="sheet-hd"><h3>${esc(title)}</h3><button class="icon-btn" data-close>${ic('x', 17)}</button></div><div class="sheet-bd">${bodyHtml}</div>${footerHtml ? `<div class="sheet-ft">${footerHtml}</div>` : ''}</div>`;
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-close]')) el.remove(); });
  document.body.appendChild(el);
  return el;
}

/* ------------------------------------------------------------------ */
/* API layer (with demo fallback)                                      */
/* ------------------------------------------------------------------ */
async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (V2.token) headers.Authorization = `Bearer ${V2.token}`;
  const res = await fetch(`/api${path}`, {
    method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body)
  });
  let data = null;
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) throw new Error(data?.detail || `HTTP ${res.status}`);
  return data;
}

/* Demo stores live in /api/v2/state when the server is reachable */
const demo = { accounts: [], convs: [], posts: [], rules: [], metrics: [], activity: [] };

function seedDemo() {
  const now = Date.now();
  demo.accounts = [
    { id: 1, platform: 'instagram', title: 'ARST Brand', handle: '@arst.brand', status: 'connected', followers: 48210, mode: 'official' },
    { id: 2, platform: 'telegram', title: 'ARST Channel', handle: '@arst_channel', status: 'connected', followers: 21430, mode: 'official' },
    { id: 3, platform: 'whatsapp', title: 'ARST Support', handle: '+98 912 ••••', status: 'connected', followers: 8420, mode: 'official' },
    { id: 4, platform: 'discord', title: 'ARST Community', handle: '#general', status: 'pending', followers: 3260, mode: 'official' },
    { id: 5, platform: 'bale', title: 'ARST Bale', handle: '@arst', status: 'error', followers: 1180, mode: 'bridge' }
  ];
  const names = [['سارا محمدی', 'sara.m', 'instagram', 'سلام، قیمت پکیج ماهانه چنده؟'], ['Reza Ahmadi', 'reza.dev', 'telegram', 'دموی محصول رو می‌تونم ببینم؟'], ['Nika Karimi', 'nika.k', 'whatsapp', 'سفارش من کی ارسال می‌شه؟'], ['Mohammad R.', 'm.rahimi', 'instagram', 'Where can I find the pricing table?'], ['Elena S.', 'elena.ux', 'discord', 'Can you add dark mode to the reports page?'], ['Ali Tabatabai', 'ali.t', 'telegram', '/start'], ['Fateme H.', 'fateme.h', 'bale', 'ممنون از پشتیبانی سریع 🙏'], ['Omid N.', 'omid.n', 'whatsapp', 'لینک فاکتور رو دوباره بفرستید']];
  demo.convs = names.map(([name, username, platform, snip], i) => {
    const acc = demo.accounts.find(a => a.platform === platform) || demo.accounts[0];
    return {
      id: i + 1, name, username, platform, account_id: acc.id, account_title: acc.title,
      status: i % 3 === 0 ? 'open' : i % 3 === 1 ? 'pending' : 'open',
      unread: i < 3 ? 2 - (i % 2) : 0,
      tags: i === 0 ? ['subscriber', 'vip'] : i < 4 ? ['subscriber'] : [],
      last: snip, at: new Date(now - (i * 37 + 4) * 60000).toISOString(),
      messages: [
        { dir: 'in', body: snip, at: new Date(now - (i * 37 + 8) * 60000).toISOString() },
        ...(i % 2 === 0 ? [{ dir: 'out', body: V2.lang === 'fa' ? 'سلام! همین الان در خدمتم — جزئیات را برایتان می‌فرستم.' : 'Hey! Happy to help — sending the details right over.', at: new Date(now - (i * 37 + 6) * 60000).toISOString(), buttons: V2.lang === 'fa' ? ['مشاهده پکیج‌ها', 'صحبت با کارشناس'] : ['See plans', 'Talk to sales'] }] : []),
        ...(i < 2 ? [{ dir: 'in', body: V2.lang === 'fa' ? 'عالی، منتظرم 🙏' : 'Great, waiting 🙏', at: new Date(now - (i * 37 + 3) * 60000).toISOString() }] : [])
      ]
    };
  });
  demo.posts = [
    { id: 1, title: V2.lang === 'fa' ? 'انتشار نسخه ۲.۰ — کابین جدید' : 'v2.0 launch — the new cockpit', body: V2.lang === 'fa' ? 'نسخهٔ جدید ARST با کابین داده‌محور منتشر شد.' : 'The new ARST cockpit is live — glass, rails, and real-time insight.', status: 'published', at: new Date(now - 3 * 3600e3).toISOString(), platforms: ['instagram', 'telegram'], reach: 18400, engagement: 6.8 },
    { id: 2, title: V2.lang === 'fa' ? 'تیزر ویدیویی اتوماسیون' : 'Automation teaser', body: '...', status: 'scheduled', at: new Date(now + 5 * 3600e3).toISOString(), platforms: ['instagram'], reach: 0, engagement: 0 },
    { id: 3, title: V2.lang === 'fa' ? 'پشت صحنه تیم' : 'Team behind the scenes', body: '...', status: 'scheduled', at: new Date(now + 27 * 3600e3).toISOString(), platforms: ['instagram', 'whatsapp'], reach: 0, engagement: 0 },
    { id: 4, title: V2.lang === 'fa' ? 'چک‌لیست تعامل' : 'Engagement checklist', body: '...', status: 'draft', at: new Date(now - 3600e3).toISOString(), platforms: [], reach: 0, engagement: 0 },
    { id: 5, title: V2.lang === 'fa' ? 'گزارش هفتگی' : 'Weekly report', body: '...', status: 'failed', at: new Date(now - 26 * 3600e3).toISOString(), platforms: ['discord'], reach: 0, engagement: 0 }
  ];
  demo.rules = [
    { id: 1, name: V2.lang === 'fa' ? 'قیمت و پکیج' : 'Pricing & plans', trigger: 'keyword', keywords: ['قیمت', 'price', 'تعرفه'], reply: V2.lang === 'fa' ? 'پکیج‌ها از ۱.۲ میلیون تومان شروع می‌شود. لینک را می‌فرستم.' : 'Plans start at $29/mo — sending the link.', active: true, hits: 342, ai: false },
    { id: 2, name: V2.lang === 'fa' ? 'خوش‌آمدگویی' : 'Welcome', trigger: 'welcome', keywords: ['/start'], reply: V2.lang === 'fa' ? 'خوش آمدید 👋 چطور کمک کنیم؟' : 'Welcome 👋 how can we help?', active: true, hits: 1204, ai: false },
    { id: 3, name: V2.lang === 'fa' ? 'پاسخ هوشمند' : 'AI fallback', trigger: 'keyword', keywords: [], reply: '', active: true, hits: 887, ai: true },
    { id: 4, name: V2.lang === 'fa' ? 'لغو اشتراک' : 'Unsubscribe', trigger: 'keyword', keywords: ['/stop'], reply: V2.lang === 'fa' ? 'لغو شد.' : 'Unsubscribed.', active: false, hits: 61, ai: false }
  ];
  demo.metrics = Array.from({ length: 30 }, (_, i) => {
    const base = 12000 + i * 320;
    return { day: i, reach: Math.round(base + Math.sin(i / 3) * 2600 + (i % 7 === 5 ? 4800 : 0)), engagement: 820 + Math.round(Math.cos(i / 4) * 180) + i * 9, followers: 78000 + i * 210 };
  });
  demo.activity = [
    { act: 'post.publish', detail: V2.lang === 'fa' ? 'پست «کابین جدید» در اینستاگرام منتشر شد' : 'Post "new cockpit" published to Instagram', level: 'ok', at: new Date(now - 3 * 3600e3).toISOString() },
    { act: 'automation.hit', detail: V2.lang === 'fa' ? 'قانون «قیمت و پکیج» ۱۴ بار اجرا شد' : 'Rule "Pricing" fired 14 times', level: 'info', at: new Date(now - 5 * 3600e3).toISOString() },
    { act: 'channel.test', detail: V2.lang === 'fa' ? 'کانال بله خطا داد — توکن بریج منقضی شده' : 'Bale channel failed — bridge token expired', level: 'bad', at: new Date(now - 7 * 3600e3).toISOString() },
    { act: 'inbox.reply', detail: V2.lang === 'fa' ? 'پاسخ به سارا محمدی ارسال شد' : 'Reply sent to Sara Mohammadi', level: 'ok', at: new Date(now - 9 * 3600e3).toISOString() },
    { act: 'team.invite', detail: V2.lang === 'fa' ? 'دعوت‌نامه برای مینا ارسال شد' : 'Invite sent to Mina', level: 'info', at: new Date(now - 26 * 3600e3).toISOString() }
  ];
}

async function loadState() {
  // Try the shared live state first (same DB as the classic panel)
  try {
    const st = await fetch('/api/v2/state', { headers: V2.token ? { Authorization: `Bearer ${V2.token}` } : {} });
    if (st.status === 401) {
      // Stale token: drop it and fall back to demo instead of silently showing fake data
      localStorage.removeItem('nexa.token');
      V2.token = null;
    }
    if (st.ok) {
      const data = await st.json();
      V2.mode = 'live';
      V2.demo = !!(data.demo || !V2.token);
      V2.user = data.user || { name: V2.lang === 'fa' ? 'امیررضا صالحی' : 'Amirreza Salehi', email: 'amirrza2000@yahoo.com', role: 'owner' };
      if (data.accounts) demo.accounts = data.accounts;
      if (data.conversations) demo.convs = data.conversations;
      if (data.posts) demo.posts = data.posts;
      if (data.rules) demo.rules = data.rules;
      if (data.metrics) demo.metrics = data.metrics;
      if (data.activity) demo.activity = data.activity;
      return;
    }
  } catch { /* server endpoint missing → local demo */ }
  V2.mode = 'demo';
  V2.demo = true;
  V2.user = { name: V2.lang === 'fa' ? 'امیررضا صالحی' : 'Amirreza Salehi', email: 'amirrza2000@yahoo.com', role: 'owner' };
  seedDemo();
}

/* ------------------------------------------------------------------ */
/* Derived data                                                        */
/* ------------------------------------------------------------------ */
function kpis() {
  const followers = demo.accounts.reduce((a, x) => a + (x.followers || 0), 0);
  const reach = demo.metrics.reduce((a, x) => a + (x.reach || 0), 0);
  const eng = demo.metrics.reduce((a, x) => a + (x.engagement || 0), 0);
  const unread = demo.convs.reduce((a, c) => a + (c.unread || 0), 0);
  return [
    { key: 'followers', label: t('followers'), value: followers, format: compact, d: 4.8, tone: 'var(--acc-1)', spark: demo.metrics.slice(-14).map(m => m.followers), icon: 'user' },
    { key: 'reach', label: t('reach'), value: reach, format: compact, d: 12.4, tone: 'var(--acc-2)', spark: demo.metrics.slice(-14).map(m => m.reach), icon: 'eye' },
    { key: 'engagement', label: t('engagement'), value: reach ? (eng / reach) * 100 : 0, format: v => pct(v), d: 1.7, tone: 'var(--acc-3)', spark: demo.metrics.slice(-14).map(m => m.engagement), icon: 'bolt' },
    { key: 'unread', label: t('unread'), value: unread, format: nf, d: -8.2, tone: 'var(--warn)', spark: demo.metrics.slice(-14).map((m, i) => 12 + (i % 5) * 3), icon: 'inbox' }
  ];
}
function healthScore(a) {
  if (a.status === 'connected') return 96 - (a.platform === 'discord' ? 6 : 0);
  if (a.status === 'pending') return 62;
  return 24;
}
function greeting() {
  const h = new Date().getHours();
  return h < 12 ? t('good_morning') : h < 18 ? t('good_afternoon') : t('good_evening');
}

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */
const NAV = [
  { id: 'cockpit', icon: 'cockpit', group: 'main', hash: '#cockpit' },
  { id: 'inbox', icon: 'inbox', group: 'main', hash: '#inbox', badge: () => demo.convs.reduce((a, c) => a + (c.unread || 0), 0) },
  { id: 'studio', icon: 'studio', group: 'main', hash: '#studio' },
  { id: 'calendar', icon: 'calendar', group: 'main', hash: '#calendar' },
  { id: 'flows', icon: 'flows', group: 'growth', hash: '#flows' },
  { id: 'analytics', icon: 'chart', group: 'growth', hash: '#analytics' },
  { id: 'channels', icon: 'channels', group: 'manage', hash: '#channels' },
  { id: 'team', icon: 'team', group: 'manage', hash: '#team' },
  { id: 'settings', icon: 'settings', group: 'manage', hash: '#settings' }
];
const SIDE_META = {
  cockpit: { titleKey: 'cockpit', sub: () => dateLabel(), items: () => [{ id: 'tomorrow', label: t('planner'), icon: 'calendar' }] },
};
function sideItems(route) {
  const common = [
    { id: 'all-channels', label: t('all_channels'), icon: 'layers', count: demo.accounts.length }
  ];
  if (route === 'inbox') {
    return [
      { group: t('navigate'), items: [
        { id: 'f-unread', label: t('unread'), icon: 'inbox', count: demo.convs.reduce((a, c) => a + (c.unread || 0), 0) },
        { id: 'f-open', label: t('open'), icon: 'message' },
        { id: 'f-pending', label: t('pending'), icon: 'clock' },
        { id: 'f-subscribers', label: t('subscribers'), icon: 'user' }
      ] },
      { group: t('channels'), items: demo.accounts.map(a => ({ id: `ch-${a.id}`, label: a.title, icon: platMeta(a.platform).icon, count: a.followers ? compact(a.followers) : '' })) }
    ];
  }
  if (route === 'analytics') {
    return [{ group: t('navigate'), items: [
      { id: 'a-overview', label: t('reach_trend'), icon: 'chart' }, { id: 'a-channels', label: t('reach_by_platform'), icon: 'layers' },
      { id: 'a-posts', label: t('posts_table'), icon: 'studio' }, { id: 'a-funnel', label: t('funnel'), icon: 'filter' }
    ] }];
  }
  if (route === 'flows') {
    return [{ group: t('navigate'), items: demo.rules.map(r => ({ id: `rule-${r.id}`, label: r.name, icon: r.ai ? 'spark' : 'bolt', count: r.active ? '' : '—' })) },
      { group: '', items: [{ id: 'new-rule', label: t('new_rule'), icon: 'plus' }] }];
  }
  if (route === 'calendar') {
    return [{ group: t('navigate'), items: [{ id: 'today', label: t('today_view'), icon: 'calendar' }, { id: 'upcoming', label: t('upcoming'), icon: 'clock' }, { id: 'drafts', label: t('draft'), icon: 'edit' }] }];
  }
  return [{ group: t('workspace'), items: [
    { id: 'w-cockpit', label: t('cockpit'), icon: 'cockpit' },
    ...common,
    { id: 'w-demo', label: t('demo_title'), icon: 'shield', count: V2.demo ? 'ON' : 'OFF' }
  ] }];
}

function renderShell() {
  const root = document.getElementById('app');
  const route = V2.route.replace('#', '') || 'cockpit';
  const nav = (id) => NAV.find(n => n.id === id) || NAV[0];
  const cur = nav(route);

  root.innerHTML = `
    <div class="ambient"></div>
    <div class="app">
      <aside class="rail" aria-label="Primary">
        <a class="rail-logo" href="/" title="${V2.lang === 'fa' ? 'سایت ARST' : 'ARST website'}" aria-label="${V2.lang === 'fa' ? 'بازگشت به سایت ARST' : 'Back to ARST website'}">${ic('logo', 22)}</a>
        ${NAV.map(n => {
          const badge = n.badge ? n.badge() : 0;
          return `<button class="rail-btn ${n.id === cur.id ? 'active' : ''}" data-nav="${n.hash}" aria-label="${esc(t(n.icon in T.fa ? n.icon : n.id))}">
            ${ic(n.icon, 20)}<span class="tip">${esc(t(n.id))}</span>${badge ? `<span class="dot"></span>` : ''}
          </button>`;
        }).join('')}
        <div class="rail-spacer"></div>
        <button class="rail-btn" id="rail-help" aria-label="Demo">${ic('shield', 18)}<span class="tip">${V2.demo ? t('demo_title') : 'Live'}</span></button>
        <div class="rail-avatar" id="rail-user" title="${esc(V2.user?.name || '')}">${esc((V2.user?.name || 'A').charAt(0))}</div>
      </aside>

      <aside class="side" id="side">
        <div class="side-head">
          <div>
            <div class="side-title">${esc(t(cur.id))}</div>
            <div class="side-sub">${esc(dateLabel())}</div>
          </div>
          <button class="icon-btn" id="side-toggle" aria-label="Toggle">${ic('chevronL', 16)}</button>
        </div>
        <div class="side-body">
          ${sideItems(route).map(g => `
            ${g.group ? `<div class="side-group-label" style="margin-top:12px">${esc(g.group)}</div>` : ''}
            ${g.items.map(it => `<button class="side-item" data-side="${esc(it.id)}">${ic(it.icon, 16)}<span>${esc(it.label)}</span>${it.count !== undefined && it.count !== '' ? `<span class="count">${esc(it.count)}</span>` : ''}</button>`).join('')}
          `).join('')}
          <div class="side-card">
            <h4>${V2.demo ? t('demo_title') : t('live')}</h4>
            <p>${V2.demo ? t('demo_body') : (V2.lang === 'fa' ? 'داده‌ها از پنل اصلی و همان دیتابیس خوانده می‌شوند.' : 'Reading live data from the classic panel and the same database.')}</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <a class="mini-btn" href="/classic">${ic('layers', 13)} ${esc(t('open_classic'))}</a>
              ${V2.demo ? `<a class="mini-btn" href="/classic">${ic('user', 13)} ${esc(t('sign_in'))}</a>` : ''}
            </div>
          </div>
        </div>
      </aside>

      <div class="main">
        <header class="topbar">
          <button class="icon-btn" id="side-open" aria-label="Menu">${ic('menu', 18)}</button>
          <div class="crumbs"><span>ARST</span><span class="sep">/</span><b>${esc(t(cur.id))}</b></div>
          <div class="topbar-spacer"></div>
          <button class="search-trigger" id="search-btn">${ic('search', 15)}<span>${esc(t('search_ph'))}</span><kbd>⌘K</kbd></button>
          <button class="icon-btn" id="lang-btn" title="FA/EN">${ic('globe', 17)}</button>
          <button class="icon-btn" id="theme-btn" title="${esc(t('theme'))}">${ic(V2.theme === 'dark' ? 'sun' : 'moon', 17)}</button>
          <button class="icon-btn" id="bell-btn" title="${esc(t('activity'))}">${ic('bell', 17)}${demo.convs.some(c => c.unread) ? '<span class="badge" id="bell-badge">' + demo.convs.reduce((a, c) => a + (c.unread || 0), 0) + '</span>' : ''}</button>
          <button class="top-avatar" id="avatar-btn">
            ${avatar(V2.user?.name || 'A', 30)}
            <span class="who"><b>${esc((V2.user?.name || 'Owner').split(' ')[0])}</b><span>${esc(V2.user?.role || 'owner')}</span></span>
          </button>
        </header>
        <main class="canvas" id="canvas"></main>
      </div>
    </div>`;

  // wire shell
  $$('[data-nav]').forEach(b => b.addEventListener('click', () => go(b.dataset.nav)));
  $('#lang-btn').onclick = () => { V2.lang = V2.lang === 'fa' ? 'en' : 'fa'; save(); boot(); };
  $('#theme-btn').onclick = () => { V2.theme = V2.theme === 'dark' ? 'light' : 'dark'; save(); boot(); };
  $('#search-btn').onclick = openPalette;
  $('#bell-btn').onclick = openActivitySheet;
  $('#avatar-btn').onclick = () => go('#settings');
  $('#rail-user').onclick = () => go('#settings');
  $('#rail-help').onclick = () => sheet(t('demo_title'), `<p class="muted" style="font-size:12.4px;line-height:1.8">${esc(t('demo_body'))}</p>`);
  $('#side-open').onclick = () => $('#side')?.classList.toggle('open');
  $('#side-toggle').onclick = () => $('#side')?.classList.toggle('open');
  $$('[data-side]').forEach(b => b.addEventListener('click', () => onSide(b.dataset.side)));

  renderRoute();
}

function go(hash) { location.hash = hash; }

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */
const VIEWS = {};
function renderRoute() {
  const key = (V2.route || '#cockpit').replace('#', '');
  const view = VIEWS[key] || VIEWS.cockpit;
  const canvas = $('#canvas');
  if (!canvas) return;
  canvas.innerHTML = `<div class="page-enter">${view.render()}</div>`;
  $$('.rail-btn[data-nav]').forEach(b => b.classList.toggle('active', b.dataset.nav === `#${key}`));
  const crumb = $('.crumbs b');
  if (crumb) crumb.textContent = t(key);
  if (view.wire) view.wire();
}

function onSide(id) {
  if (id === 'new-rule') return openRuleSheet();
  if (id.startsWith('ch-')) { go('#inbox'); const accId = Number(id.slice(3)); setTimeout(() => { const c = demo.convs.find(c => c.account_id === accId); if (c) openConv(c.id); }, 60); return; }
  if (id.startsWith('rule-')) { flowState.selected = Number(id.slice(5)); renderRoute(); return; }
  if (id === 'f-unread' || id === 'f-open' || id === 'f-pending' || id === 'f-subscribers') { inbox.filter = id.slice(2); renderRoute(); return; }
  const map = { 'w-cockpit': '#cockpit', today: '#calendar', upcoming: '#calendar', drafts: '#calendar', 'a-overview': '#analytics', 'a-channels': '#analytics', 'a-posts': '#analytics', 'a-funnel': '#analytics', 'w-demo': '#settings', 'all-channels': '#channels' };
  if (map[id]) go(map[id]);
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

/* ---------- Cockpit ---------- */
const kpiEl = (k) => `
  <article class="card kpi" style="--tone:${k.tone}">
    <div class="kpi-top"><span class="chip-ico">${ic(k.icon, 15)}</span>${esc(k.label)}</div>
    <div class="val">${k.format(k.value)}</div>
    <div class="foot">${delta(k.d)}${spark(k.spark, k.tone)}</div>
  </article>`;

VIEWS.cockpit = {
  render() {
    const convs = demo.convs.filter(c => c.unread > 0).length;
    const queue = demo.posts.filter(p => p.status === 'scheduled').sort((a, b) => new Date(a.at) - new Date(b.at));
    const totalFollowers = demo.accounts.reduce((a, x) => a + (x.followers || 0), 0);
    const reach30 = demo.metrics.reduce((a, x) => a + (x.reach || 0), 0);
    return `
      ${V2.demo ? `<div class="demo-banner">${ic('shield', 14)} <b>${esc(t('demo_title'))}</b> — ${esc(t('demo_body'))}</div>` : ''}
      <div class="hero-card">
        <div class="hc-main">
          <div class="hc-eyebrow">${esc(greeting())}</div>
          <h2>${esc(V2.user?.name || 'ARST')} 👋</h2>
          <p>${esc(t('hero_sub'))}</p>
          <div class="hc-actions">
            <button class="btn primary" data-go="#studio">${ic('plus', 15)} ${esc(t('new_post'))}</button>
            <button class="btn" data-go="#inbox">${ic('inbox', 15)} ${esc(t('open_inbox'))}${convs ? ` <span class="pill bad" style="margin-inline-start:4px">${nf(demo.convs.reduce((a, c) => a + c.unread, 0))}</span>` : ''}</button>
            <button class="btn ghost" data-go="#analytics">${ic('chart', 15)} ${esc(t('analytics'))}</button>
          </div>
        </div>
        <div class="hero-stats">
          <div class="hero-stat"><b>${compact(totalFollowers)}</b><span>${esc(t('followers'))}</span></div>
          <div class="hero-stat"><b>${compact(reach30)}</b><span>${esc(t('reach'))}</span></div>
          <div class="hero-stat"><b>${demo.accounts.filter(a => a.status === 'connected').length}/${demo.accounts.length}</b><span>${esc(t('healthy'))}</span></div>
        </div>
      </div>

      <div class="grid g-kpi">${kpis().map(kpiEl).join('')}</div>

      <div class="grid g-main-side" style="margin-top:14px">
        <div class="grid" style="gap:14px">
          <section class="card">
            <div class="card-hd">
              <h3>${ic('chart', 16)} ${esc(t('reach_trend'))}</h3>
              <div class="chart-legend"><span><i style="background:var(--acc-1)"></i>${esc(t('reach'))}</span><span><i style="background:var(--acc-3)"></i>${esc(t('engagement'))}</span></div>
            </div>
            ${lineChart([
              { data: demo.metrics.map(m => m.reach), color: 'var(--acc-1)' },
              { data: demo.metrics.map(m => m.engagement * 8), color: 'var(--acc-3)', fill: false }
            ], { labels: demo.metrics.filter((_, i) => i % 5 === 0).map(m => V2.lang === 'fa' ? nf(m.day + 1) : String(m.day + 1)) })}
          </section>
          <section class="card">
            <div class="card-hd"><h3>${ic('activity', 16)} ${esc(t('activity'))}</h3><a class="link" href="#settings">${esc(t('open'))} →</a></div>
            <div class="timeline">
              ${demo.activity.slice(0, 5).map(a => `
                <div class="tl-item">
                  <span class="tl-ico ${a.level === 'ok' ? 'ok' : a.level === 'bad' ? 'bad' : a.level === 'warn' ? 'warn' : ''}">${ic(a.act.startsWith('automation') ? 'bolt' : a.act.startsWith('post') ? 'megaphone' : a.act.startsWith('channel') ? 'channels' : a.act.startsWith('inbox') ? 'inbox' : 'user', 14)}</span>
                  <div class="tl-body"><b>${esc(a.act)}</b><span>${esc(a.detail)}</span></div>
                  <span class="tl-time">${esc(relTime(a.at))}</span>
                </div>`).join('')}
            </div>
          </section>
        </div>

        <div class="grid" style="gap:14px">
          <section class="card">
            <div class="card-hd"><h3>${ic('channels', 16)} ${esc(t('channel_health'))}</h3><a class="link" href="#channels">${esc(t('channels'))} →</a></div>
            ${demo.accounts.map(a => {
              const m = platMeta(a.platform), score = healthScore(a);
              return `<div class="health-row">
                <span class="health-name" style="color:${m.c}">${ic(m.icon, 14)} <span style="color:var(--txt-2)">${esc(m.label)}</span></span>
                <div class="health-track"><div class="health-fill" style="width:${score}%;--c:${score > 80 ? 'var(--ok)' : score > 50 ? 'var(--warn)' : 'var(--bad)'}"></div></div>
                <span class="health-val">${score}%</span>
              </div>`;
            }).join('')}
          </section>

          <section class="card ai-card">
            <div class="card-hd"><h3>${ic('spark', 16)} ${esc(t('ai_insights'))}</h3><span class="pill info">${esc(t('live'))}</span></div>
            ${[t('ai_sug1'), t('ai_sug2'), t('ai_sug3')].map((s, i) => `
              <div class="ai-row"><span class="ai-bullet">${ic(i === 1 ? 'inbox' : i === 2 ? 'layers' : 'clock', 12)}</span><p>${esc(s)}</p></div>`).join('')}
            <div style="display:flex;gap:6px;margin-top:10px"><button class="mini-btn" data-act="ai-post">${ic('spark', 13)} ${esc(t('suggest_new_post'))}</button></div>
          </section>

          <section class="card">
            <div class="card-hd"><h3>${ic('calendar', 16)} ${esc(t('queue'))}</h3><a class="link" href="#calendar">${esc(t('calendar'))} →</a></div>
            ${queue.length ? queue.map(p => `
              <div class="tl-item" style="padding:7px 2px">
                <span class="tl-ico">${ic('clock', 13)}</span>
                <div class="tl-body"><b>${esc(p.title)}</b><span>${esc(fmtDateTime(p.at))}</span></div>
                <span class="tl-time">${p.platforms.map(pl => `<span style="color:${platMeta(pl).c}">${ic(platMeta(pl).icon, 13)}</span>`).join(' ')}</span>
              </div>`).join('') : `<div class="empty">${ic('calendar', 26)}<span>${esc(t('no_data'))}</span></div>`}
          </section>
        </div>
      </div>

      <div class="section-title"><h2>${esc(t('quick'))}</h2><span class="rule"></span></div>
      <div class="quick-grid">
        ${[['studio', 'plus', t('new_post')], ['inbox', 'inbox', t('open_inbox')], ['analytics', 'chart', t('analytics')], ['flows', 'flows', t('flows')], ['calendar', 'calendar', t('calendar')], ['channels', 'channels', t('channels')]]
          .map(([h, i, l]) => `<button class="qa" data-go="#${h}"><span class="qa-ico">${ic(i, 16)}</span><b>${esc(l)}</b><span>${esc(dateLabel(new Date(), false))}</span></button>`).join('')}
      </div>`;
  },
  wire() {
    $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
    $$('[data-act="ai-post"]').forEach(b => b.onclick = () => go('#studio'));
  }
};

/* ---------- Inbox ---------- */
const inbox = { filter: 'all', q: '', active: demo.convs[0]?.id || null };
const quickSnippets = () => demo.rules.filter(r => r.active && r.reply);

VIEWS.inbox = {
  render() {
    const list = demo.convs.filter(c => {
      if (inbox.filter === 'unread' && !c.unread) return false;
      if (inbox.filter === 'open' && c.status !== 'open') return false;
      if (inbox.filter === 'pending' && c.status !== 'pending') return false;
      if (inbox.filter === 'subscribers' && !(c.tags || []).includes('subscriber')) return false;
      if (inbox.q) {
        const hay = `${c.name} ${c.username} ${c.last}`.toLowerCase();
        if (!hay.includes(inbox.q.toLowerCase())) return false;
      }
      return true;
    });
    return `
      <div class="inbox-layout">
        <section class="panel inbox-pane-list">
          <div class="panel-hd">
            <div class="searchbox">${ic('search', 15)}<input id="conv-q" placeholder="${esc(t('search_ph'))}" value="${esc(inbox.q)}"></div>
            <button class="icon-btn" id="inbox-filter-btn" title="${esc(t('filter'))}">${ic('filter', 16)}</button>
          </div>
          <div class="chips" id="conv-chips">
            ${[['all', t('all')], ['unread', t('unread')], ['open', t('open')], ['pending', t('pending')], ['subscribers', t('subscribers')]].map(([k, l]) => `<button class="chip ${inbox.filter === k ? 'active' : ''}" data-f="${k}">${esc(l)}</button>`).join('')}
          </div>
          <div class="panel-body" id="conv-list">
            ${list.map(c => convRow(c)).join('') || `<div class="empty">${ic('inbox', 28)}<span>${esc(t('no_data'))}</span></div>`}
          </div>
        </section>
        <section class="panel" id="chat-panel">${this.chat()}</section>
        <section class="panel inbox-side-contact" id="contact-panel">${this.contact()}</section>
      </div>`;
  },
  chat() {
    const c = demo.convs.find(x => x.id === inbox.active);
    if (!c) return `<div class="empty" style="margin:auto">${ic('inbox', 34)}<span>${esc(t('select_conv'))}</span></div>`;
    const m = platMeta(c.platform);
    return `
      <div class="chat-hd">
        <div class="conv-av" style="position:relative">${avatar(c.name, 34, m.c)}</div>
        <div>
          <div class="ch-title">${esc(c.name)}</div>
          <div class="ch-sub">${platPill(c.platform)} ${statusPill(c.status)} <span class="mono">@${esc(c.username)}</span></div>
        </div>
        <div class="ch-actions">
          <button class="icon-btn" data-conv-status="open" title="${esc(t('mark_open'))}">${ic('inbox', 15)}</button>
          <button class="icon-btn" data-conv-status="pending" title="${esc(t('mark_pending'))}">${ic('clock', 15)}</button>
          <button class="icon-btn" data-conv-status="closed" title="${esc(t('mark_closed'))}">${ic('check', 15)}</button>
          <button class="icon-btn" id="conv-more" title="More">${ic('more', 15)}</button>
        </div>
      </div>
      <div class="thread" id="thread">
        ${(c.messages || []).map(msg => `
          <div class="msg ${msg.dir}">
            <div class="bubble">${esc(msg.body)}</div>
            ${msg.buttons ? `<div class="kbd-btns">${msg.buttons.map(b => `<span>${ic('bolt', 11)} ${esc(b)}</span>`).join('')}</div>` : ''}
            <div class="meta">${esc(msg.dir === 'out' ? (V2.user?.name || 'You').split(' ')[0] : c.name)} · ${relTime(msg.at)}</div>
          </div>`).join('')}
      </div>
      <div class="suggest" id="suggest">
        ${quickSnippets().slice(0, 4).map(r => `<button class="sug" data-snippets="${r.id}">${ic('bolt', 11)} ${esc(r.name)}</button>`).join('')}
        <button class="sug" data-snippets="ai">${ic('spark', 11)} ${V2.lang === 'fa' ? 'پیش‌نویس با AI' : 'AI draft'}</button>
      </div>
      <div class="composer-bar">
        <textarea id="reply-box" rows="1" placeholder="${esc(t('composer_ph'))}"></textarea>
        <button class="send-fab" id="send-btn" title="${esc(t('send'))}">${ic('send', 17)}</button>
      </div>`;
  },
  contact() {
    const c = demo.convs.find(x => x.id === inbox.active);
    if (!c) return `<div class="empty" style="margin:auto">${ic('user', 30)}<span>${esc(t('contact'))}</span></div>`;
    const m = platMeta(c.platform);
    return `
      <div class="panel-hd"><h3>${esc(t('contact'))}</h3></div>
      <div class="panel-body" style="padding:16px">
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;margin-bottom:16px;text-align:center">
          ${avatar(c.name, 62, m.c)}
          <div><b style="font-size:13.6px">${esc(c.name)}</b><div class="faint mono" style="font-size:11px">@${esc(c.username)}</div></div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:center">${platPill(c.platform)}${(c.tags || []).map(tg => `<span class="tag">${esc(tg)}</span>`).join('')}</div>
        </div>
        <div class="kv"><span>${esc(t('channel'))}</span><b>${esc(c.account_title || '—')}</b></div>
        <div class="kv"><span>${esc(t('status'))}</span>${statusPill(c.status)}</div>
        <div class="kv"><span>${esc(t('msg_count'))}</span><b>${nf((c.messages || []).length)}</b></div>
        <div class="kv"><span>${esc(t('last_seen'))}</span><b>${esc(relTime(c.at))}</b></div>
        <div class="kv"><span>${esc(t('avg_response'))}</span><b>${V2.lang === 'fa' ? '۳ دقیقه' : '3 min'}</b></div>
        <div style="display:flex;gap:6px;margin-top:14px">
          <button class="btn sm" style="flex:1">${ic('tag', 13)} ${esc(t('tags'))}</button>
          <button class="btn sm" style="flex:1">${ic('user', 13)} ${esc(t('view_contact'))}</button>
        </div>
      </div>`;
  },
  wire() {
    $$('[data-f]').forEach(b => b.onclick = () => { inbox.filter = b.dataset.f; renderRoute(); });
    const q = $('#conv-q');
    if (q) q.oninput = (e) => { inbox.q = e.target.value; const l = $('#conv-list'); l.innerHTML = demo.convs.filter(c => !inbox.q || `${c.name} ${c.username} ${c.last}`.toLowerCase().includes(inbox.q.toLowerCase())).map(convRow).join('') || `<div class="empty">${esc(t('no_data'))}</div>`; $$('[data-conv]', l).forEach(b => b.onclick = () => openConv(Number(b.dataset.conv))); };
    $$('[data-conv]').forEach(b => b.onclick = () => openConv(Number(b.dataset.conv)));
    $$('[data-conv-status]').forEach(b => b.onclick = () => setConvStatus(b.dataset.convStatus));
    $$('[data-snippets]').forEach(b => b.onclick = () => fillSnippet(b.dataset.snippets));
    const send = $('#send-btn'), box = $('#reply-box');
    if (send) send.onclick = sendReply;
    if (box) {
      box.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || !e.shiftKey)) { e.preventDefault(); sendReply(); } };
      box.focus();
    }
    const th = $('#thread'); if (th) th.scrollTop = th.scrollHeight;
  }
};
function convRow(c) {
  const m = platMeta(c.platform);
  return `<button class="conv ${c.unread ? 'unread' : ''} ${inbox.active === c.id ? 'active' : ''}" data-conv="${c.id}">
    <span class="cv-av">${avatar(c.name, 38, m.c)}<span class="cv-plat" style="--pl:${m.c}" title="${esc(m.label)}">${ic(m.icon, 10)}</span></span>
    <span class="cv-body">
      <span class="cv-top"><span class="cv-name">${esc(c.name)}</span><span class="cv-time">${relTime(c.at)}</span></span>
      <span class="cv-snip">${esc(c.last)}</span>
      <span class="cv-tags">${(c.tags || []).slice(0, 2).map(tg => `<span class="tag">${esc(tg)}</span>`).join('')}</span>
    </span>
    ${c.unread ? `<span class="unread-dot">${nf(c.unread)}</span>` : ''}
  </button>`;
}
function openConv(id) {
  inbox.active = id;
  const c = demo.convs.find(x => x.id === id);
  if (c) c.unread = 0;
  if (V2.token) api(`/inbox/conversations/${id}`).catch(() => {});
  renderRoute();
}
function setConvStatus(s) {
  const c = demo.convs.find(x => x.id === inbox.active);
  if (c) c.status = s;
  if (V2.token) api(`/inbox/conversations/${inbox.active}/status`, { method: 'POST', body: { status: s } }).catch(() => {});
  toast(`${t('status')}: ${s}`);
  renderRoute();
}
function fillSnippet(id) {
  const box = $('#reply-box');
  if (!box) return;
  if (id === 'ai') {
    box.value = V2.lang === 'fa'
      ? 'سلام 👋 ممنون از پیامتون. برای اینکه دقیق راهنمایی‌تون کنم، می‌خواید چند دقیقه صحبت کنیم؟'
      : 'Hey 👋 thanks for reaching out. Want to hop on a quick call so I can point you to the right plan?';
  } else {
    const r = demo.rules.find(x => String(x.id) === String(id));
    if (r) box.value = r.reply;
  }
  box.focus();
}
function sendReply() {
  const box = $('#reply-box');
  const body = (box?.value || '').trim();
  if (!body) return;
  const c = demo.convs.find(x => x.id === inbox.active);
  if (!c) return;
  c.messages.push({ dir: 'out', body, at: new Date().toISOString() });
  c.last = body.slice(0, 60);
  c.at = new Date().toISOString();
  if (V2.token) api(`/inbox/conversations/${c.id}/reply`, { method: 'POST', body: { body } }).catch(() => toast(t('demo_body'), 'warn'));
  box.value = '';
  toast(t('send') + ' ✓');
  renderRoute();
}

/* ---------- Studio ---------- */
const studio = { title: '', body: '', mode: 'now', targets: new Set(), media: 0, schedule: '' };
VIEWS.studio = {
  render() {
    const len = studio.body.length;
    const limits = { instagram: 2200, telegram: 4096, whatsapp: 1024 };
    const score = Math.min(100, Math.round(len / 12) + (studio.media ? 18 : 0) + (studio.title ? 10 : 0) + (studio.targets.size * 6));
    const grade = score > 80 ? { c: 'var(--ok)', l: V2.lang === 'fa' ? 'عالی' : 'Excellent' } : score > 50 ? { c: 'var(--warn)', l: V2.lang === 'fa' ? 'قابل قبول' : 'Good' } : { c: 'var(--bad)', l: V2.lang === 'fa' ? 'نیاز به کار' : 'Needs work' };
    return `
      <div class="hero">
        <div><h1>${esc(t('studio'))} <em>·</em> ${esc(t('composer_ph').split('…')[0])}</h1><p>${esc(dateLabel())}</p></div>
        <div style="display:flex;gap:8px">
          <button class="btn" data-st="draft">${ic('edit', 14)} ${esc(t('draft'))}</button>
          <button class="btn primary" data-st="publish">${ic('send', 14)} ${esc(t('publish_now'))}</button>
        </div>
      </div>
      <div class="studio-layout">
        <div class="grid" style="gap:14px">
          <section class="card">
            <div class="card-hd"><h3>${ic('studio', 16)} ${esc(t('new_post'))}</h3>
              <div class="tabs"><button data-mode="now" class="${studio.mode === 'now' ? 'active' : ''}">${esc(t('publish_now'))}</button><button data-mode="later" class="${studio.mode === 'later' ? 'active' : ''}">${esc(t('schedule'))}</button></div>
            </div>
            <div class="field"><label>${esc(t('title_ph'))}</label><input class="input" id="st-title" value="${esc(studio.title)}" placeholder="${esc(t('title_ph'))}"></div>
            <div class="field">
              <label><span>${esc(t('body_ph'))}</span><span class="charcount ${len > 2200 ? 'over' : ''}">${nf(len)} / 2,200 ${esc(t('chars'))}</span></label>
              <textarea class="input" id="st-body" rows="8" placeholder="${esc(t('body_ph'))}">${esc(studio.body)}</textarea>
            </div>
            <div class="field">
              <label>${esc(t('targets'))}</label>
              <div class="targets" id="st-targets">
                ${demo.accounts.map(a => { const m = platMeta(a.platform); return `<button class="target ${studio.targets.has(a.id) ? 'on' : ''}" style="--pl:${m.c}" data-target="${a.id}"><span class="t-dot"></span>${esc(m.label)}</button>`; }).join('')}
              </div>
            </div>
            ${studio.mode === 'later' ? `<div class="field"><label>${esc(t('schedule'))}</label><input class="input" type="datetime-local" id="st-when" value="${esc(studio.schedule)}"></div>` : ''}
            <div class="dropzone" id="drop">${ic('image', 20)} &nbsp; ${esc(t('add_media'))}</div>
            <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
              <button class="btn" id="st-ai">${ic('spark', 14)} ${esc(t('ai_write'))}</button>
              <button class="btn ghost" id="st-clear">${ic('x', 14)} ${esc(t('dismiss'))}</button>
            </div>
          </section>

          <section class="card ai-panel">
            <div class="card-hd"><h3>${ic('spark', 16)} ${esc(t('quality'))}</h3><span class="pill" style="color:${grade.c};border-color:${grade.c}">${esc(grade.l)} · ${score}</span></div>
            <div class="health-track" style="height:8px"><div class="health-fill" style="width:${score}%;--c:${grade.c}"></div></div>
            <div class="ai-row" style="margin-top:8px"><span class="ai-bullet">${ic('clock', 12)}</span><p>${esc(t('ai_sug1'))}</p></div>
            <div class="ai-row"><span class="ai-bullet">${ic('layers', 12)}</span><p>${V2.lang === 'fa' ? 'افزودن یک ویدیوی ۱۵ ثانیه‌ای تعامل را تا ۳۴٪ بالا می‌برد.' : 'Adding a 15s video typically lifts engagement by ~34%.'}</p></div>
            <div class="ai-row"><span class="ai-bullet">${ic('tag', 12)}</span><p>${V2.lang === 'fa' ? 'پیشنهاد هشتگ: #arst #socialops #automation' : 'Suggested tags: #arst #socialops #automation'}</p></div>
          </section>
        </div>

        <div class="grid" style="gap:14px">
          <div class="preview-shell">
            <div class="preview-top"><span class="dots"><i></i><i></i><i></i></span><span class="url">${esc((demo.accounts.find(a => studio.targets.has(a.id))?.handle) || '@arst.brand')}</span>${ic('refresh', 13)}</div>
            <div class="preview-body">
              <div class="pv-head">${avatar(V2.user?.name || 'A', 36)}<div><b>${esc((V2.user?.name || 'ARST Brand'))}</b><span>${esc(Array.from(studio.targets).map(id => platMeta(demo.accounts.find(a => a.id === id)?.platform).label).filter(Boolean).join(' · ') || (V2.lang === 'fa' ? 'کانالی انتخاب نشده' : 'no channel selected'))}</span></div></div>
              <div class="pv-text" id="pv-text">${esc(studio.body) || `<span class="faint">${esc(studio.title || t('body_ph'))}</span>`}</div>
              <div class="pv-media">${studio.media ? `${ic('image', 26)} ${studio.media} media` : ic('image', 26)}</div>
              <div class="pv-foot"><span>♡ ${nf(Math.round(len * 1.7))}</span><span>💬 ${nf(Math.round(len * .4))}</span><span>↗ ${nf(Math.round(len * .9))}</span></div>
            </div>
          </div>
          <section class="card">
            <div class="card-hd"><h3>${ic('calendar', 16)} ${esc(t('queue'))}</h3><a class="link" href="#calendar">${esc(t('calendar'))} →</a></div>
            ${demo.posts.filter(p => p.status === 'scheduled').map(p => `<div class="agenda-item"><span class="agenda-time">${timeLabel(p.at)}</span><div class="agenda-body"><b>${esc(p.title)}</b><span>${esc(fmtDateTime(p.at))}</span></div></div>`).join('') || `<div class="empty">${esc(t('no_data'))}</div>`}
          </section>
        </div>
      </div>`;
  },
  wire() {
    const title = $('#st-title'), body = $('#st-body');
    const sync = () => {
      studio.title = title.value; studio.body = body.value;
      const pv = $('#pv-text'); if (pv) pv.innerHTML = esc(studio.body) || `<span class="faint">${esc(studio.title || t('body_ph'))}</span>`;
      const cc = $('.charcount'); if (cc) { cc.textContent = `${nf(studio.body.length)} / 2,200 ${t('chars')}`; cc.classList.toggle('over', studio.body.length > 2200); }
    };
    title.oninput = sync; body.oninput = sync;
    $$('[data-mode]').forEach(b => b.onclick = () => { studio.mode = b.dataset.mode; renderRoute(); });
    $$('[data-target]').forEach(b => b.onclick = () => {
      const id = Number(b.dataset.target);
      studio.targets.has(id) ? studio.targets.delete(id) : studio.targets.add(id);
      b.classList.toggle('on');
    });
    const when = $('#st-when'); if (when) when.onchange = () => studio.schedule = when.value;
    $('#drop').onclick = () => { studio.media = (studio.media || 0) + 1; toast(V2.lang === 'fa' ? 'رسانه اضافه شد (نمایشی)' : 'Media attached (demo)'); renderRoute(); };
    $('#st-ai').onclick = () => {
      body.value = V2.lang === 'fa'
        ? '🚀 نسخهٔ ۲.۰ ARST آمد.\n\nکابین جدید، اینباکس یکپارچه و اتوماسیون بصری — همه در یک پنل.\n\n#arst #socialops'
        : '🚀 ARST v2.0 is here.\n\nThe new cockpit, unified inbox and visual automations — one panel for everything.\n\n#arst #socialops';
      sync(); toast(t('saved'));
    };
    $('#st-clear').onclick = () => { studio.title = ''; studio.body = ''; renderRoute(); };
    $$('[data-st]').forEach(b => b.onclick = () => {
      const st = b.dataset.st;
      const post = { id: Date.now(), title: studio.title || (V2.lang === 'fa' ? '(بدون عنوان)' : '(untitled)'), body: studio.body, status: st === 'draft' ? 'draft' : studio.mode === 'later' ? 'scheduled' : 'published', at: studio.mode === 'later' && studio.schedule ? new Date(studio.schedule).toISOString() : new Date().toISOString(), platforms: Array.from(studio.targets).map(id => demo.accounts.find(a => a.id === id)?.platform).filter(Boolean), reach: 0, engagement: 0 };
      demo.posts.unshift(post);
      if (V2.token && st !== 'draft') api('/posts', { method: 'POST', body: { title: post.title, body: post.body, targets: post.platforms.map(p => ({ platform: p })), scheduled_at: post.status === 'scheduled' ? post.at : null } }).catch(() => {});
      toast(st === 'draft' ? t('draft_saved') : post.status === 'scheduled' ? t('scheduled') : t('published'));
      studio.title = ''; studio.body = ''; studio.media = 0;
      renderRoute();
    });
  }
};

/* ---------- Calendar ---------- */
const cal = { offset: 0 };
VIEWS.calendar = {
  render() {
    const base = new Date();
    const view = new Date(base.getFullYear(), base.getMonth() + cal.offset, 1);
    const first = new Date(view);
    const startOffset = (first.getDay() + 1) % 7; // Saturday-first
    const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startOffset; i++) {
      const d = new Date(view.getFullYear(), view.getMonth(), i - startOffset + 1);
      cells.push({ d, out: true });
    }
    for (let i = 1; i <= daysInMonth; i++) cells.push({ d: new Date(view.getFullYear(), view.getMonth(), i), out: false });
    while (cells.length % 7 !== 0) { const d = new Date(view.getFullYear(), view.getMonth() + 1, cells.length - startOffset - daysInMonth + 1); cells.push({ d, out: true }); }
    const jNow = toJalali(view.getFullYear(), view.getMonth() + 1, 1);
    const monthLabel = V2.lang === 'fa' ? `${FA_MONTHS[jNow.m - 1]} ${jNow.y}` : `${EN_MONTHS[view.getMonth()]} ${view.getFullYear()}`;
    const dayKey = (d) => d.toISOString().slice(0, 10);
    const postsByDay = {};
    demo.posts.forEach(p => { if (p.at) (postsByDay[dayKey(new Date(p.at))] ||= []).push(p); });
    const todayKey = dayKey(new Date());
    const wds = (V2.lang === 'fa' ? ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] : ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    const upcoming = demo.posts.filter(p => new Date(p.at) >= new Date(Date.now() - 3600e3)).sort((a, b) => new Date(a.at) - new Date(b.at)).slice(0, 7);
    return `
      <div class="hero">
        <div><h1>${esc(t('calendar'))} <em>·</em> ${esc(monthLabel)}</h1><p>${esc(t('planner'))} — ${esc(t('today'))}: ${esc(dateLabel())}</p></div>
        <div style="display:flex;gap:8px;align-items:center">
          <button class="icon-btn" data-cal="-1">${ic('chevronL', 16)}</button>
          <button class="btn sm" data-cal="0">${esc(t('today'))}</button>
          <button class="icon-btn" data-cal="1">${ic('chevronR', 16)}</button>
          <button class="btn primary" data-cal-new>${ic('plus', 14)} ${esc(t('add_event'))}</button>
        </div>
      </div>
      <div class="cal-wrap">
        <section class="card">
          <div class="cal-grid" style="margin-bottom:6px">${wds.map(w => `<div class="cal-wd">${esc(w)}</div>`).join('')}</div>
          <div class="cal-grid">
            ${cells.map(({ d, out }) => {
              const k = dayKey(d);
              const jd = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
              const evs = postsByDay[k] || [];
              return `<div class="cal-cell ${out ? 'out' : ''} ${k === todayKey ? 'today' : ''}">
                <div class="d"><span>${V2.lang === 'fa' ? nf(jd.d) : d.getDate()}</span>${evs.length ? `<span class="faint" style="font-size:9px">${evs.length}</span>` : ''}</div>
                ${evs.slice(0, 3).map(p => `<div class="cal-ev" style="--pl:${platMeta(p.platforms[0]).c}" title="${esc(p.title)}">${esc(p.title)}</div>`).join('')}
                ${evs.length > 3 ? `<div class="faint" style="font-size:9px">+${evs.length - 3}</div>` : ''}
              </div>`;
            }).join('')}
          </div>
        </section>
        <div class="grid" style="gap:14px;align-content:start">
          <section class="card">
            <div class="card-hd"><h3>${ic('clock', 16)} ${esc(t('agenda'))}</h3><span class="pill info">${esc(t('upcoming'))}</span></div>
            ${upcoming.map(p => `<div class="agenda-item"><span class="agenda-time">${timeLabel(p.at)}</span><div class="agenda-body"><b>${esc(p.title)}</b><span>${esc(fmtDateTime(p.at))} · ${statusPill(p.status)}</span></div></div>`).join('') || `<div class="empty">${esc(t('no_data'))}</div>`}
          </section>
          <section class="card">
            <div class="card-hd"><h3>${ic('layers', 16)} ${esc(t('channels'))}</h3></div>
            ${demo.accounts.slice(0, 5).map(a => `<div class="kv"><span style="display:flex;align-items:center;gap:6px;color:${platMeta(a.platform).c}">${ic(platMeta(a.platform).icon, 13)} ${esc(a.title)}</span><b>${demo.posts.filter(p => p.platforms.includes(a.platform)).length}</b></div>`).join('')}
          </section>
        </div>
      </div>`;
  },
  wire() {
    $$('[data-cal]').forEach(b => b.onclick = () => { const v = Number(b.dataset.cal); cal.offset = v === 0 ? 0 : cal.offset + v; renderRoute(); });
    const nb = $('[data-cal-new]'); if (nb) nb.onclick = () => go('#studio');
  }
};

/* ---------- Automations (flow canvas) ---------- */
const flowState = { selected: demo.rules[0]?.id || null };
VIEWS.flows = {
  render() {
    const rule = demo.rules.find(r => r.id === flowState.selected) || demo.rules[0];
    return `
      <div class="hero">
        <div><h1>${esc(t('flows'))} <em>·</em> ${esc(t('live'))}</h1><p>${V2.lang === 'fa' ? 'منطق پیام‌ها را بصری بسازید؛ بدون کدنویسی.' : 'Build message logic visually — no code.'}</p></div>
        <button class="btn primary" id="new-rule-btn">${ic('plus', 14)} ${esc(t('new_rule'))}</button>
      </div>
      <div class="flow-wrap">
        <section class="panel" style="max-height:calc(100vh - 230px)">
          <div class="panel-hd"><h3>${esc(t('flows'))}</h3><span class="pill">${nf(demo.rules.length)}</span></div>
          <div class="panel-body" style="padding:8px">
            ${demo.rules.map(r => `
              <button class="rule-item ${r.id === rule?.id ? 'active' : ''}" data-rule="${r.id}">
                <b>${esc(r.name)}</b><span>${esc(r.trigger)} · ${nf(r.hits)} ${esc(t('hits'))}</span>
                <span class="rv">${r.ai ? `<span class="pill info">${ic('spark', 10)} AI</span>` : ''}<span class="pill ${r.active ? 'ok' : ''}"><span class="dot"></span>${r.active ? t('active') : t('inactive')}</span></span>
              </button>`).join('')}
          </div>
        </section>

        <section class="canvas-flow">
          <div class="node sel"><span class="n-ico">${ic('inbox', 15)}</span><div><b>${esc(t('node_message'))}</b><span>${V2.lang === 'fa' ? 'هر پیام ورودی به هر کانال' : 'Any inbound message, any channel'}</span></div><span class="n-badge">trigger</span></div>
          <div class="flow-link"></div>
          <div class="node"><span class="n-ico warn">${ic('bolt', 15)}</span><div><b>${esc(t('node_keyword'))}</b><span>${esc((rule?.keywords || []).join(' ، ') || (V2.lang === 'fa' ? 'بدون کلیدواژه — همه پیام‌ها' : 'no keywords — all messages'))}</span></div><span class="n-badge">if</span></div>
          <div class="flow-link"></div>
          <div class="node"><span class="n-ico ok">${ic(rule?.ai ? 'spark' : 'send', 15)}</span><div><b>${esc(rule?.ai ? t('node_ai') : t('node_reply'))}</b><span>${esc((rule?.reply || '').slice(0, 90) || (V2.lang === 'fa' ? 'اشتراک در تنظیمات هوش مصنوعی' : 'configured in AI settings'))}</span></div><span class="n-badge">action</span></div>
          <div class="flow-link"></div>
          <div class="node"><span class="n-ico">${ic('tag', 15)}</span><div><b>${esc(t('node_tag'))}</b><span>subscriber</span></div><span class="n-badge">state</span></div>
          <button class="flow-add" id="flow-add" title="${esc(t('plus'))}">${ic('plus', 15)}</button>
          <div class="faint" style="font-size:10.6px;margin-top:14px;text-align:center;max-width:360px;line-height:1.7">${V2.lang === 'fa' ? 'روی هر گره کلیک کنید تا در پنل کنار ویرایش شود. ترتیب گره‌ها منطق اجرای قانون است.' : 'Click a node to edit it in the inspector. Node order is the rule’s execution logic.'}</div>
        </section>

        <aside class="flow-inspector">
          <section class="card">
            <div class="card-hd"><h3>${ic('settings', 16)} ${V2.lang === 'fa' ? 'ویرایشگر' : 'Inspector'}</h3>
              <span class="switch ${rule?.active ? 'on' : ''}" id="rule-switch" role="switch" aria-checked="${rule?.active}"></span>
            </div>
            <div class="field"><label>${V2.lang === 'fa' ? 'نام قانون' : 'Rule name'}</label><input class="input" id="rule-name" value="${esc(rule?.name || '')}"></div>
            <div class="field"><label>${esc(t('flow_trigger'))}</label><select class="input" id="rule-trigger">${['keyword', 'welcome', 'comment'].map(o => `<option value="${o}" ${rule?.trigger === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
            <div class="field"><label>${esc(t('flow_cond'))} — ${V2.lang === 'fa' ? 'کلیدواژه‌ها' : 'keywords'}</label><input class="input" id="rule-kw" value="${esc((rule?.keywords || []).join(', '))}"></div>
            <div class="field"><label>${V2.lang === 'fa' ? 'متن پاسخ' : 'Reply text'}</label><textarea class="input" id="rule-reply" rows="4">${esc(rule?.reply || '')}</textarea></div>
            <div class="set-row"><div class="sr-label"><b>${V2.lang === 'fa' ? 'پاسخ هوش مصنوعی' : 'AI answer'}</b><span>${V2.lang === 'fa' ? 'وقتی کلیدواژه پیدا نشد' : 'fallback when no keyword'}</span></div><span class="switch ${rule?.ai ? 'on' : ''}" id="rule-ai"></span></div>
            <div style="display:flex;gap:6px;margin-top:12px"><button class="btn sm primary" style="flex:1" id="rule-save">${esc(t('save'))}</button><button class="btn sm danger" id="rule-del">${ic('trash', 13)}</button></div>
          </section>
          <section class="card" style="margin-top:14px">
            <div class="card-hd"><h3>${ic('chart', 16)} ${V2.lang === 'fa' ? 'عملکرد' : 'Performance'}</h3></div>
            ${bars([12, 20, 14, 26, 30, 24, 34], { h: 90, labels: (V2.lang === 'fa' ? ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] : ['S', 'S', 'M', 'T', 'W', 'T', 'F']) })}
            <div class="kv" style="margin-top:8px"><span>${V2.lang === 'fa' ? 'اجرا امروز' : 'Runs today'}</span><b>${nf(rule?.hits || 0)}</b></div>
          </section>
        </aside>
      </div>`;
  },
  wire() {
    $$('[data-rule]').forEach(b => b.onclick = () => { flowState.selected = Number(b.dataset.rule); renderRoute(); });
    const newBtn = $('#new-rule-btn'); if (newBtn) newBtn.onclick = openRuleSheet;
    const sw = $('#rule-switch'); if (sw) sw.onclick = () => { const r = demo.rules.find(r => r.id === flowState.selected); r.active = !r.active; sw.classList.toggle('on', r.active); toast(r.active ? t('active') : t('inactive')); };
    const ai = $('#rule-ai'); if (ai) ai.onclick = () => { const r = demo.rules.find(r => r.id === flowState.selected); r.ai = !r.ai; ai.classList.toggle('on', r.ai); };
    const save = $('#rule-save'); if (save) save.onclick = () => {
      const r = demo.rules.find(r => r.id === flowState.selected);
      if (!r) return;
      r.name = $('#rule-name').value; r.trigger = $('#rule-trigger').value;
      r.keywords = $('#rule-kw').value.split(',').map(s => s.trim()).filter(Boolean);
      r.reply = $('#rule-reply').value;
      if (V2.token) api('/automations', { method: 'POST', body: { name: r.name, trigger_type: r.trigger, keywords: r.keywords, reply: r.reply, active: r.active, ai_enabled: r.ai } }).catch(() => {});
      toast(t('saved')); renderRoute();
    };
    const del = $('#rule-del'); if (del) del.onclick = () => { demo.rules = demo.rules.filter(r => r.id !== flowState.selected); flowState.selected = demo.rules[0]?.id || null; toast(t('trash')); renderRoute(); };
    const fa = $('#flow-add'); if (fa) fa.onclick = openRuleSheet;
  }
};
function openRuleSheet() {
  const el = sheet(t('new_rule'), `
    <div class="field"><label>${V2.lang === 'fa' ? 'نام قانون' : 'Rule name'}</label><input class="input" id="nr-name" placeholder="${V2.lang === 'fa' ? 'مثلاً پشتیبانی قیمت' : 'e.g. Pricing support'}"></div>
    <div class="field"><label>${V2.lang === 'fa' ? 'رویداد' : 'Trigger'}</label><select class="input" id="nr-trigger"><option value="keyword">keyword</option><option value="welcome">welcome</option><option value="comment">comment</option></select></div>
    <div class="field"><label>${V2.lang === 'fa' ? 'کلیدواژه‌ها (با کاما)' : 'Keywords (comma)'}</label><input class="input" id="nr-kw" placeholder="price, قیمت, تعرفه"></div>
    <div class="field"><label>${V2.lang === 'fa' ? 'متن پاسخ' : 'Reply'}</label><textarea class="input" id="nr-reply" rows="3"></textarea></div>
  `, `<button class="btn ghost" data-close>${esc(t('dismiss'))}</button><button class="btn primary" id="nr-save">${esc(t('save'))}</button>`);
  el.querySelector('#nr-save').onclick = () => {
    const rule = { id: Date.now(), name: el.querySelector('#nr-name').value || 'New rule', trigger: el.querySelector('#nr-trigger').value, keywords: el.querySelector('#nr-kw').value.split(',').map(s => s.trim()).filter(Boolean), reply: el.querySelector('#nr-reply').value, active: true, hits: 0, ai: false };
    demo.rules.unshift(rule); flowState.selected = rule.id;
    if (V2.token) api('/automations', { method: 'POST', body: { name: rule.name, trigger_type: rule.trigger, keywords: rule.keywords, reply: rule.reply } }).catch(() => {});
    el.remove(); toast(t('saved')); renderRoute();
  };
}

/* ---------- Analytics ---------- */
const analyticsState = { range: 30 };
VIEWS.analytics = {
  render() {
    const metrics = demo.metrics.slice(-analyticsState.range);
    const byPlatform = demo.accounts.map(a => ({ label: platMeta(a.platform).label, value: Math.round((a.followers || 0) * (1.2 + (a.platform === 'instagram' ? .8 : 0))), color: platMeta(a.platform).c }));
    const funnel = [
      { l: V2.lang === 'fa' ? 'نمایش' : 'Impressions', v: 412000 },
      { l: V2.lang === 'fa' ? 'ریچ' : 'Reach', v: 286000 },
      { l: V2.lang === 'fa' ? 'تعامل' : 'Engagement', v: 32400 },
      { l: V2.lang === 'fa' ? 'کلیک' : 'Clicks', v: 9800 },
      { l: V2.lang === 'fa' ? 'تبدیل' : 'Conversions', v: 1240 }
    ];
    const maxF = funnel[0].v;
    return `
      <div class="hero">
        <div><h1>${esc(t('analytics'))} <em>·</em> ${nf(analyticsState.range)} ${V2.lang === 'fa' ? 'روز' : 'days'}</h1><p>${esc(t('vs_prev'))}</p></div>
        <div style="display:flex;gap:8px;align-items:center">
          <div class="tabs">${[7, 30].map(r => `<button data-range="${r}" class="${analyticsState.range === r ? 'active' : ''}">${nf(r)}d</button>`).join('')}</div>
          <button class="btn" id="export-btn">${ic('download', 14)} ${esc(t('export'))}</button>
        </div>
      </div>
      <div class="grid g-3" style="margin-bottom:14px">
        <section class="card"><div class="card-hd"><h3>${esc(t('reach'))}</h3>${delta(12.4)}</div><div class="val" style="font-size:26px;font-weight:800">${compact(metrics.reduce((a, m) => a + m.reach, 0))}</div>${spark(metrics.map(m => m.reach), 'var(--acc-1)', 240, 44)}</section>
        <section class="card"><div class="card-hd"><h3>${esc(t('engagement'))}</h3>${delta(6.1)}</div><div class="val" style="font-size:26px;font-weight:800">${pct(metrics.reduce((a, m) => a + m.reach, 0) ? (metrics.reduce((a, m) => a + m.engagement, 0) / metrics.reduce((a, m) => a + m.reach, 0)) * 100 : 0)}</div>${spark(metrics.map(m => m.engagement), 'var(--acc-3)', 240, 44)}</section>
        <section class="card"><div class="card-hd"><h3>${esc(t('followers'))}</h3>${delta(3.2)}</div><div class="val" style="font-size:26px;font-weight:800">${compact(metrics[metrics.length - 1]?.followers || 0)}</div>${spark(metrics.map(m => m.followers), 'var(--ok)', 240, 44)}</section>
      </div>
      <div class="grid g-main-side">
        <section class="card">
          <div class="card-hd"><h3>${ic('chart', 16)} ${esc(t('reach_trend'))}</h3><div class="chart-legend"><span><i style="background:var(--acc-1)"></i>${esc(t('reach'))}</span><span><i style="background:var(--acc-3)"></i>${esc(t('engagement'))}</span></div></div>
          ${lineChart([{ data: metrics.map(m => m.reach), color: 'var(--acc-1)' }, { data: metrics.map(m => m.engagement * 8), color: 'var(--acc-3)', fill: false }], { h: 260, labels: metrics.filter((_, i) => i % Math.ceil(metrics.length / 6) === 0).map(m => V2.lang === 'fa' ? nf(m.day + 1) : String(m.day + 1)) })}
        </section>
        <section class="card">
          <div class="card-hd"><h3>${ic('layers', 16)} ${esc(t('reach_by_platform'))}</h3></div>
          ${donut(byPlatform)}
        </section>
      </div>
      <div class="grid g-main-side" style="margin-top:14px">
        <section class="card">
          <div class="card-hd"><h3>${ic('studio', 16)} ${esc(t('posts_table'))}</h3><a class="link" href="#studio">${esc(t('studio'))} →</a></div>
          <table class="data"><thead><tr><th>${esc(t('title_ph'))}</th><th>${esc(t('status'))}</th><th>${esc(t('channels'))}</th><th>${esc(t('reach'))}</th><th>${esc(t('engagement'))}</th></tr></thead><tbody>
            ${demo.posts.slice(0, 6).map(p => `<tr>
              <td><b>${esc(p.title)}</b><div class="faint" style="font-size:10.6px">${esc(fmtDateTime(p.at))}</div></td>
              <td>${statusPill(p.status)}</td>
              <td style="display:flex;gap:5px">${p.platforms.map(pl => `<span style="color:${platMeta(pl).c}">${ic(platMeta(pl).icon, 14)}</span>`).join('') || '—'}</td>
              <td>${p.reach ? compact(p.reach) : '—'}</td>
              <td>${p.engagement ? pct(p.engagement) : '—'}</td>
            </tr>`).join('')}
          </tbody></table>
        </section>
        <section class="card">
          <div class="card-hd"><h3>${ic('filter', 16)} ${esc(t('funnel'))}</h3></div>
          <div class="funnel">
            ${funnel.map(f => `<div class="funnel-row"><span class="funnel-label">${esc(f.l)}</span><div class="funnel-bar" style="width:${Math.max(18, (f.v / maxF) * 100)}%">${compact(f.v)}</div></div>`).join('')}
          </div>
          <div class="kv" style="margin-top:12px"><span>${esc(t('best_time'))}</span><b>21:00 – 22:30</b></div>
          <div class="kv"><span>${esc(t('avg_response'))}</span><b>3m 12s</b></div>
        </section>
      </div>`;
  },
  wire() {
    $$('[data-range]').forEach(b => b.onclick = () => { analyticsState.range = Number(b.dataset.range); renderRoute(); });
    const ex = $('#export-btn'); if (ex) ex.onclick = () => {
      const rows = ['day,reach,engagement,followers', ...demo.metrics.map(m => `${m.day + 1},${m.reach},${m.engagement},${m.followers}`)].join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([rows], { type: 'text/csv' }));
      a.download = 'arst-analytics.csv'; a.click(); toast(t('export'));
    };
  }
};

/* ---------- Channels ---------- */
VIEWS.channels = {
  render() {
    return `
      <div class="hero">
        <div><h1>${esc(t('channels'))} <em>·</em> ${demo.accounts.filter(a => a.status === 'connected').length}/${demo.accounts.length}</h1><p>${V2.lang === 'fa' ? 'همهٔ پلتفرم‌ها از یک پنل — رسمی و بریج.' : 'Every platform from one panel — official and bridge.'}</p></div>
        <button class="btn primary" id="connect-btn">${ic('plus', 14)} ${esc(t('connect_new'))}</button>
      </div>
      <div class="grid g-3">
        ${demo.accounts.map(a => {
          const m = platMeta(a.platform);
          return `<article class="card chan-card ${a.status !== 'connected' ? 'chan-off' : ''}" style="--pl:${m.c}">
            <div class="cc-top">
              <span class="cc-ico" style="background:${m.c}">${ic(m.icon, 18)}</span>
              <div style="flex:1"><div class="cc-name">${esc(a.title)}</div><div class="cc-handle mono">${esc(a.handle)}</div></div>
              ${statusPill(a.status)}
            </div>
            <div class="cc-stats">
              <div class="cc-stat"><b>${compact(a.followers)}</b><span>${esc(t('followers'))}</span></div>
              <div class="cc-stat"><b>${healthScore(a)}%</b><span>${esc(t('healthy'))}</span></div>
              <div class="cc-stat"><b>${a.mode === 'bridge' ? esc(t('bridge')) : esc(t('official'))}</b><span>mode</span></div>
            </div>
            <div style="margin-bottom:12px">${spark(Array.from({ length: 14 }, (_, i) => (a.followers || 100) * (.9 + Math.sin(i / 2.2) * .05 + i * .008)), m.c, 220, 30)}</div>
            <div class="cc-foot"><button class="btn sm" data-test="${a.id}">${ic('check', 13)} ${esc(t('test'))}</button><button class="btn sm ghost" data-edit="${a.id}">${ic('edit', 13)}</button><button class="btn sm ghost" data-del="${a.id}">${ic('trash', 13)}</button></div>
          </article>`;
        }).join('')}
        <button class="card" id="connect-tile" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:200px;border-style:dashed;color:var(--txt-3)">
          <span style="width:42px;height:42px;border-radius:14px;border:1px dashed var(--stroke-2);display:grid;place-items:center">${ic('plus', 18)}</span>
          <b style="font-size:12.4px;color:var(--txt-2)">${esc(t('connect_new'))}</b>
          <span style="font-size:10.8px">${V2.lang === 'fa' ? 'تلگرام، اینستاگرام، واتساپ، دیسکورد، بله…' : 'Telegram, Instagram, WhatsApp, Discord, Bale…'}</span>
        </button>
      </div>`;
  },
  wire() {
    const openConnect = () => sheet(t('connect_new'), `
      <p class="muted" style="font-size:11.6px;line-height:1.8;margin-bottom:13px">${V2.lang === 'fa' ? 'پلتفرم را انتخاب کنید؛ مرحلهٔ امن واردکردن شناسه و توکن در پنل اتصال باز می‌شود.' : 'Choose a platform; the secure credential setup opens in the connection panel.'}</p>
      <div class="grid g-2" style="gap:9px">
        ${Object.entries(PLAT).map(([k, m]) => `<button class="qa" data-conn="${k}" style="flex-direction:row;align-items:center;gap:10px;text-align:start"><span class="qa-ico" style="background:color-mix(in srgb,${m.c} 18%,transparent);color:${m.c}">${ic(m.icon, 16)}</span><span style="display:flex;flex-direction:column"><b>${esc(m.label)}</b><small class="faint" style="font-size:9.5px">${['bale','rubika','eitaa','soroush'].includes(k) ? 'Bridge' : (V2.lang === 'fa' ? 'API رسمی' : 'Official API')}</small></span>${ic('chevronL', 13)}</button>`).join('')}
      </div>`, `<button class="btn ghost" data-close>${esc(t('dismiss'))}</button>`);
    let sheetEl = null;
    const openDialog = () => { sheetEl = openConnect(); $$('[data-conn]', sheetEl).forEach(b => b.onclick = () => { window.location.href = `/classic?connect=${encodeURIComponent(b.dataset.conn)}#accounts`; }); };
    $$('#connect-btn, #connect-tile').forEach(b => b.onclick = openDialog);
    $$('[data-test]').forEach(b => b.onclick = () => toast(`${esc(t('test'))} ✓ ${platMeta(demo.accounts.find(a => a.id === Number(b.dataset.test))?.platform).label}`));
    $$('[data-del]').forEach(b => b.onclick = () => { demo.accounts = demo.accounts.filter(a => a.id !== Number(b.dataset.del)); toast(t('trash')); renderRoute(); });
    $$('[data-edit]').forEach(b => b.onclick = () => { const a = demo.accounts.find(x => x.id === Number(b.dataset.edit)); sheet(a.title, `<div class="field"><label>${esc(t('title_ph'))}</label><input class="input" value="${esc(a.title)}"></div><div class="field"><label>${esc(t('handle'))}</label><input class="input" value="${esc(a.handle)}"></div>`, `<button class="btn ghost" data-close>${esc(t('dismiss'))}</button><button class="btn primary" data-close>${esc(t('save'))}</button>`); });
  }
};

/* ---------- Team ---------- */
const teamMembers = [
  { name: 'Amirreza Salehi', email: 'amirrza2000@yahoo.com', role: 'owner', active: true, color: '#7c6bff' },
  { name: 'Mina Rad', email: 'mina@arst.io', role: 'admin', active: true, color: '#22d3ee' },
  { name: 'Sina Karimi', email: 'sina@arst.io', role: 'member', active: true, color: '#f472b6' },
  { name: 'Sara M.', email: 'sara@arst.io', role: 'member', active: false, color: '#fbbf24' }
];
VIEWS.team = {
  render() {
    return `
      <div class="hero">
        <div><h1>${esc(t('team'))} <em>·</em> ${nf(teamMembers.length)}</h1><p>${V2.lang === 'fa' ? 'نقش‌ها، دعوت‌نامه‌ها و دسترسی‌ها.' : 'Roles, invites and access.'}</p></div>
        <button class="btn primary" id="invite-btn">${ic('plus', 14)} ${esc(t('invite'))}</button>
      </div>
      <div class="grid g-3" style="margin-bottom:14px">
        <section class="card kpi"><div class="kpi-top"><span class="chip-ico">${ic('user', 15)}</span>${esc(t('team'))}</div><div class="val">${nf(teamMembers.length)}</div></section>
        <section class="card kpi" style="--tone:var(--acc-2)"><div class="kpi-top"><span class="chip-ico">${ic('check', 15)}</span>${esc(t('active'))}</div><div class="val">${nf(teamMembers.filter(m => m.active).length)}</div></section>
        <section class="card kpi" style="--tone:var(--warn)"><div class="kpi-top"><span class="chip-ico">${ic('clock', 15)}</span>${esc(t('pending'))}</div><div class="val">1</div></section>
      </div>
      <section class="card">
        <div class="card-hd"><h3>${ic('team', 16)} ${V2.lang === 'fa' ? 'اعضای فضای کاری' : 'Workspace members'}</h3></div>
        <table class="data"><thead><tr><th>${esc(t('contact'))}</th><th>${esc(t('role'))}</th><th>${esc(t('status'))}</th><th></th></tr></thead><tbody>
          ${teamMembers.map((m, i) => `<tr>
            <td style="display:flex;align-items:center;gap:9px">${avatar(m.name, 32, m.color)}<div><b>${esc(m.name)}</b><div class="faint" style="font-size:10.8px">${esc(m.email)}</div></div></td>
            <td><span class="pill ${m.role === 'owner' ? 'info' : ''}">${esc(t(m.role))}</span></td>
            <td>${m.active ? `<span class="pill ok"><span class="dot"></span>${esc(t('active'))}</span>` : `<span class="pill"><span class="dot"></span>${esc(t('inactive'))}</span>`}</td>
            <td style="text-align:end">${m.role === 'owner' ? '<span class="faint" style="font-size:10.6px">—</span>' : `<button class="icon-btn" data-rm="${i}">${ic('trash', 14)}</button>`}</td>
          </tr>`).join('')}
        </tbody></table>
      </section>`;
  },
  wire() {
    $('#invite-btn').onclick = () => {
      const el = sheet(t('invite'), `<div class="field"><label>${esc(t('contact'))}</label><input class="input" placeholder="name@company.com"></div><div class="field"><label>${esc(t('role'))}</label><select class="input"><option>member</option><option>admin</option></select></div>`, `<button class="btn ghost" data-close>${esc(t('dismiss'))}</button><button class="btn primary" data-close>${esc(t('invite'))}</button>`);
      el.querySelector('.btn.primary').onclick = () => toast(`${t('invite')} ✓`);
    };
    $$('[data-rm]').forEach(b => b.onclick = () => { teamMembers.splice(Number(b.dataset.rm), 1); toast(t('trash')); renderRoute(); });
  }
};

/* ---------- Settings ---------- */
const ACCENTS = [['indigo', '#7c6bff'], ['cyan', '#22d3ee'], ['emerald', '#34d399'], ['rose', '#fb7185'], ['amber', '#fbbf24'], ['violet', '#a78bfa']];
VIEWS.settings = {
  render() {
    return `
      <div class="hero"><div><h1>${esc(t('settings'))}</h1><p>${esc(V2.user?.email || '')}</p></div></div>
      <div class="grid g-2" style="align-items:start">
        <section class="card">
          <div class="card-hd"><h3>${ic('sun', 16)} ${esc(t('appearance'))}</h3></div>
          <div class="set-row"><div class="sr-label"><b>${esc(t('theme'))}</b><span>dark / light</span></div>
            <div class="tabs"><button data-theme-set="dark" class="${V2.theme === 'dark' ? 'active' : ''}">${ic('moon', 13)}</button><button data-theme-set="light" class="${V2.theme === 'light' ? 'active' : ''}">${ic('sun', 13)}</button></div>
          </div>
          <div class="set-row"><div class="sr-label"><b>${esc(t('language'))}</b><span>فارسی / English · RTL/LTR</span></div>
            <div class="tabs"><button data-lang-set="fa" class="${V2.lang === 'fa' ? 'active' : ''}">فا</button><button data-lang-set="en" class="${V2.lang === 'en' ? 'active' : ''}">EN</button></div>
          </div>
          <div class="set-row"><div class="sr-label"><b>${esc(t('accent'))}</b><span>${esc(V2.accent)}</span></div>
            <div class="swatches">${ACCENTS.map(([k, c]) => `<button class="swatch ${V2.accent === k ? 'on' : ''}" style="background:${c}" data-accent-set="${k}" aria-label="${k}"></button>`).join('')}</div>
          </div>
        </section>

        <section class="card">
          <div class="card-hd"><h3>${ic('user', 16)} ${esc(t('contact'))}</h3></div>
          <div class="field"><label>${V2.lang === 'fa' ? 'نام' : 'Name'}</label><input class="input" value="${esc(V2.user?.name || '')}"></div>
          <div class="field"><label>Email</label><input class="input" value="${esc(V2.user?.email || '')}" disabled></div>
          <div class="field"><label>${esc(t('role'))}</label><input class="input" value="${esc(V2.user?.role || '')}" disabled></div>
          <div style="display:flex;gap:8px"><button class="btn primary" data-save>${esc(t('save'))}</button><button class="btn" data-pw>${esc(t('change_pw'))}</button></div>
        </section>

        <section class="card">
          <div class="card-hd"><h3>${ic('shield', 16)} ${esc(t('security'))}</h3><span class="pill ok"><span class="dot"></span>TLS</span></div>
          <div class="set-row"><div class="sr-label"><b>${V2.lang === 'fa' ? 'ورود دومرحله‌ای' : 'Two-factor auth'}</b><span>${V2.lang === 'fa' ? 'TOTP (نسخه ۲.۱)' : 'TOTP (planned 2.1)'}</span></div><span class="switch"></span></div>
          <div class="set-row"><div class="sr-label"><b>${V2.lang === 'fa' ? 'نشست‌های فعال' : 'Active sessions'}</b><span>1</span></div><button class="btn sm">${esc(t('logout'))}</button></div>
          <div class="set-row"><div class="sr-label"><b>${V2.lang === 'fa' ? 'لاگ فعالیت' : 'Activity log'}</b><span>${esc(t('activity'))}</span></div><button class="btn sm" id="log-btn">${esc(t('open'))}</button></div>
        </section>

        <section class="card">
          <div class="card-hd"><h3>${ic('layers', 16)} ${esc(t('cockpit'))}</h3></div>
          <div class="set-row"><div class="sr-label"><b>${esc(t('demo_title'))}</b><span>${V2.demo ? 'ON' : 'OFF'}</span></div><span class="switch ${V2.demo ? 'on' : ''}"></span></div>
          <div class="set-row"><div class="sr-label"><b>${esc(t('density'))}</b><span>${V2.lang === 'fa' ? 'فشرده‌سازی فاصله‌ها' : 'Tighter spacing'}</span></div><span class="switch" id="density-sw"></span></div>
          <div class="set-row"><div class="sr-label"><b>UI 2.0</b><span>${esc(V2_VERSION)}</span></div><a class="btn sm" href="/classic">${ic('layers', 13)} ${esc(t('open_classic'))}</a></div>
          <div class="set-row"><div class="sr-label"><b>${V2.lang === 'fa' ? 'صفحه‌ساز سایت' : 'Site builder'}</b><span>${V2.lang === 'fa' ? 'لندینگ، وبلاگ، تماس و حریم خصوصی' : 'Landing, blog, contact and privacy'}</span></div><a class="btn sm" href="/classic#site-builder">${ic('edit', 13)} ${esc(t('open'))}</a></div>
          <div class="set-row"><div class="sr-label"><b>API</b><span class="mono">/api · /api/v2/state</span></div><span class="pill ok"><span class="dot"></span>${esc(t('live'))}</span></div>
        </section>
      </div>`;
  },
  wire() {
    $$('[data-theme-set]').forEach(b => b.onclick = () => { V2.theme = b.dataset.themeSet; save(); boot(); });
    $$('[data-lang-set]').forEach(b => b.onclick = () => { V2.lang = b.dataset.langSet; save(); boot(); });
    $$('[data-accent-set]').forEach(b => b.onclick = () => { V2.accent = b.dataset.accentSet; save(); document.documentElement.dataset.accent = V2.accent; renderRoute(); });
    $$('[data-save]').forEach(b => b.onclick = () => toast(t('saved')));
    $$('[data-pw]').forEach(b => b.onclick = () => sheet(t('change_pw'), `<div class="field"><label>${V2.lang === 'fa' ? 'رمز فعلی' : 'Current'}</label><input class="input" type="password"></div><div class="field"><label>${V2.lang === 'fa' ? 'رمز جدید' : 'New password'}</label><input class="input" type="password"></div>`, `<button class="btn ghost" data-close>${esc(t('dismiss'))}</button><button class="btn primary" data-close>${esc(t('save'))}</button>`));
    const log = $('#log-btn'); if (log) log.onclick = openActivitySheet;
    const d = $('#density-sw'); if (d) d.onclick = () => { d.classList.toggle('on'); document.documentElement.classList.toggle('compact'); };
  }
};

/* ------------------------------------------------------------------ */
/* Palette / activity                                                  */
/* ------------------------------------------------------------------ */
function openPalette() {
  closeSheet();
  const el = document.createElement('div');
  el.className = 'palette';
  el.innerHTML = `<div class="palette-box" role="dialog" aria-modal="true">
    <div class="palette-input">${ic('search', 18)}<input id="pal-in" placeholder="${esc(t('search_ph'))}" autocomplete="off"><kbd style="font-size:10px;border:1px solid var(--stroke-2);padding:1px 6px;border-radius:5px;color:var(--txt-3)">ESC</kbd></div>
    <div class="palette-list" id="pal-list"></div>
  </div>`;
  el.addEventListener('click', e => { if (e.target === el) el.remove(); });
  document.body.appendChild(el);
  const input = el.querySelector('#pal-in');
  const list = el.querySelector('#pal-list');
  const actions = [
    { label: t('new_post'), icon: 'plus', run: () => go('#studio') },
    { label: t('open_inbox'), icon: 'inbox', run: () => go('#inbox') },
    { label: t('analytics'), icon: 'chart', run: () => go('#analytics') },
    { label: t('calendar'), icon: 'calendar', run: () => go('#calendar') },
    { label: t('new_rule'), icon: 'flows', run: openRuleSheet },
    { label: t('connect_new'), icon: 'channels', run: () => go('#channels') },
    { label: t('invite'), icon: 'team', run: () => go('#team') },
    { label: t('theme'), icon: V2.theme === 'dark' ? 'sun' : 'moon', run: () => { V2.theme = V2.theme === 'dark' ? 'light' : 'dark'; save(); boot(); } },
    { label: t('open_classic'), icon: 'layers', run: () => location.href = '/classic' }
  ];
  const render = (q) => {
    const query = (q || '').toLowerCase();
    const nav = NAV.filter(n => !query || t(n.id).toLowerCase().includes(query)).map(n => ({ label: t(n.id), icon: n.icon, run: () => go(n.hash), grp: 'nav' }));
    const acts = actions.filter(a => !query || a.label.toLowerCase().includes(query)).map(a => ({ ...a, grp: 'action' }));
    const convs = !query ? [] : demo.convs.filter(c => `${c.name} ${c.username}`.toLowerCase().includes(query)).slice(0, 4).map(c => ({ label: c.name, icon: 'message', run: () => { go('#inbox'); setTimeout(() => openConv(c.id), 60); }, grp: 'inbox' }));
    const all = [...nav, ...acts, ...convs];
    list.innerHTML = all.map((a, i) => `<button class="pal-item ${i === 0 ? 'sel' : ''}" data-i="${i}">${ic(a.icon, 16)}<span>${esc(a.label)}</span><span class="p-grp">${esc(a.grp)}</span></button>`).join('') || `<div class="empty">${esc(t('no_data'))}</div>`;
    $$('.pal-item', list).forEach(b => b.onclick = () => { const a = all[Number(b.dataset.i)]; el.remove(); a.run(); });
    return all;
  };
  let current = render('');
  input.oninput = () => { current = render(input.value); };
  input.onkeydown = (e) => {
    const items = $$('.pal-item', list);
    const idx = items.findIndex(i => i.classList.contains('sel'));
    if (e.key === 'Escape') el.remove();
    else if (e.key === 'Enter') { const a = current[idx >= 0 ? idx : 0]; if (a) { el.remove(); a.run(); } }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.max(0, Math.min(items.length - 1, idx + (e.key === 'ArrowDown' ? 1 : -1)));
      items.forEach(i => i.classList.remove('sel')); items[next]?.classList.add('sel'); items[next]?.scrollIntoView({ block: 'nearest' });
    }
  };
  input.focus();
}
function openActivitySheet() {
  const el = sheet(t('activity'), `
    <div class="timeline">
      ${demo.activity.map(a => `<div class="tl-item"><span class="tl-ico ${a.level === 'ok' ? 'ok' : a.level === 'bad' ? 'bad' : ''}">${ic('bolt', 13)}</span><div class="tl-body"><b>${esc(a.act)}</b><span>${esc(a.detail)}</span></div><span class="tl-time">${esc(relTime(a.at))}</span></div>`).join('')}
    </div>`, `<button class="btn ghost" data-close>${esc(t('dismiss'))}</button><button class="btn primary" data-close>${esc(t('open_inbox'))}</button>`);
  el.querySelector('.btn.primary').onclick = () => { el.remove(); go('#inbox'); };
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */
function save() {
  localStorage.setItem('arst2.lang', V2.lang);
  localStorage.setItem('arst2.theme', V2.theme);
  localStorage.setItem('arst2.accent', V2.accent);
}
function applyChrome() {
  const html = document.documentElement;
  html.setAttribute('lang', V2.lang);
  html.setAttribute('dir', V2.lang === 'fa' ? 'rtl' : 'ltr');
  html.setAttribute('data-theme', V2.theme);
  html.dataset.accent = V2.accent;
  document.title = `ARST · ${t('cockpit')} — ${V2.lang === 'fa' ? 'کاری از امیررضا صالحی' : 'by Amirreza Salehi'}`;
}
async function boot() {
  applyChrome();
  await loadState();
  // selections made at module load can predate the data — re-seat them
  if (!demo.convs.some(c => c.id === inbox.active)) inbox.active = demo.convs[0]?.id || null;
  if (!demo.rules.some(r => r.id === flowState.selected)) flowState.selected = demo.rules[0]?.id || null;
  renderShell();
}

window.addEventListener('hashchange', () => {
  V2.route = (location.hash || '#cockpit').split('?')[0];
  if (!document.querySelector('.app')) return boot();
  renderRoute();
  // keep the side panel in sync with the route
  const sideBody = $('.side-body');
  if (sideBody) {
    const route = V2.route.replace('#', '') || 'cockpit';
    const titleEl = $('.side-title'); if (titleEl) titleEl.textContent = t(route);
    sideBody.innerHTML = sideItems(route).map(g => `
      ${g.group ? `<div class="side-group-label" style="margin-top:12px">${esc(g.group)}</div>` : ''}
      ${g.items.map(it => `<button class="side-item" data-side="${esc(it.id)}">${ic(it.icon, 16)}<span>${esc(it.label)}</span>${it.count !== undefined && it.count !== '' ? `<span class="count">${esc(it.count)}</span>` : ''}</button>`).join('')}
    `).join('');
    $$('[data-side]').forEach(b => b.addEventListener('click', () => onSide(b.dataset.side)));
  }
});
document.addEventListener('keydown', e => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openPalette(); }
  else if (e.key === 'Escape') closeSheet();
  else if (mod && e.key === '/') { e.preventDefault(); openPalette(); }
  // g-sequences: g then i / s / a / c
  if (!mod && !e.target.matches('input, textarea, select')) {
    if (window._prefix === 'g') {
      window._prefix = null;
      const map = { i: '#inbox', s: '#studio', a: '#analytics', c: '#calendar', k: '#cockpit', f: '#flows' };
      if (map[e.key]) go(map[e.key]);
    } else if (e.key === 'g') window._prefix = 'g';
    else if (e.key === '/') { e.preventDefault(); openPalette(); }
  }
});
document.addEventListener('DOMContentLoaded', boot);

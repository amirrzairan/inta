/* ARST — Core: state · i18n · icons · API · charts · helpers */
'use strict';

const APP_VERSION = '2.4.0';

const NX = {
  lang: localStorage.getItem('nexa.lang') || 'fa',
  theme: localStorage.getItem('nexa.theme') || 'light',
  accent: localStorage.getItem('nexa.accent') || 'indigo',
  user: null,
  token: localStorage.getItem('nexa.token') || null,
  route: window.location.hash || '#start',
  state: {}
};

/* ------------------------------------------------------------------ */
/* i18n — FA/EN, every key in both languages                          */
/* ------------------------------------------------------------------ */
const I18N = {
  fa: {
    start: 'شروع سریع', dashboard: 'داشبورد', hub: 'هاب عملیات', inbox: 'صندوق پیام', accounts: 'کانال‌ها', studio: 'استودیو',
    schedule: 'زمان‌بندی', automations: 'اتوماسیون', analytics: 'تحلیل', team: 'تیم',
    settings: 'تنظیمات', 'site-builder': 'صفحه‌ساز سایت', profile: 'پروفایل من', login: 'ورود', email: 'ایمیل', password: 'رمز عبور',
    login_btn: 'ورود به پنل', invite_btn: 'دعوت کاربر', reply: 'پاسخ شما…', send: 'ارسال',
    publish: 'انتشار', schedule_btn: 'زمان‌بندی', welcome: 'خوش آمدید',
    loading: 'در حال بارگذاری…', error: 'خطا', success: 'انجام شد', save: 'ذخیره',
    cancel: 'انصراف', confirm: 'تأیید', search: 'جستجو', filter: 'فیلتر',
    users: 'کاربران', platform: 'پلتفرم', title: 'عنوان', handle: 'هندل', status: 'وضعیت', actions: 'عملیات',
    role: 'نقش', generate: 'تولید با هوش مصنوعی', just_now: 'همین حالا', minutes_ago: 'دقیقه پیش',
    hours_ago: 'ساعت پیش', copied: 'کپی شد', name: 'نام', activity: 'فعالیت‌های اخیر',
    logout: 'خروج', theme: 'پوسته', connected: 'متصل', disconnected: 'قطع',
    post_title: 'عنوان پست', post_body: 'متن پست…', no_data: 'داده‌ای موجود نیست',
    scheduled: 'زمان‌بندی‌شده', published: 'منتشر شده', draft: 'پیش‌نویس', failed: 'ناموفق',
    rule_name: 'نام قانون', keywords: 'کلیدواژه‌ها (با ویرگول)', reply_text: 'متن پاسخ',
    add_rule: 'قانون جدید', test: 'آزمون اتصال', invite_link: 'لینک دعوت',
    ai_settings: 'تنظیمات هوش مصنوعی', welcome_text: 'متن خوش‌آمدگویی',
    full_name: 'نام و نام خانوادگی', create_invite: 'ایجاد دعوت‌نامه', save_settings: 'ذخیره تنظیمات', select_conversation: 'یک گفتگو را انتخاب کنید',
    overview: 'نمای کلی', operations: 'عملیات', content: 'محتوا', growth: 'رشد', system: 'سیستم',
    kpi_followers: 'دنبال‌کنندگان', kpi_reach: 'ریچ (۳۰ روز)', kpi_engagement: 'تعامل', kpi_messages: 'پیام‌های خوانده‌نشده',
    channels_health: 'سلامت کانال‌ها', reach_trend: 'روند ریچ — ۳۰ روز', recent_posts: 'آخرین پست‌ها',
    today: 'امروز', api_status: 'وضعیت سرویس', operational: 'عملیاتی', version: 'نسخه', storage: 'ذخیره‌سازی',
    production: 'تولید', notifications: 'اعلان‌ها', view_all: 'مشاهده همه', no_activity: 'فعالیت قابل‌نمایشی نیست',
    export_csv: 'خروجی CSV', engagement: 'تعامل', followers: 'دنبال‌کننده', reach: 'ریچ', day: 'روز', messages: 'پیام',
    all: 'همه', unread: 'خوانده‌نشده', open: 'باز', pending: 'در انتظار', closed: 'بسته',
    mark_open: 'بازگشایی', mark_pending: 'در انتظار', mark_closed: 'بستن گفتگو',
    contact_info: 'اطلاعات مخاطب', username: 'نام کاربری', account: 'کانال', messages_count: 'تعداد پیام',
    automation_hits: 'اجراها', active_rules: 'قوانین فعال', ai_enabled: 'هوش مصنوعی', total_rules: 'کل قوانین',
    member_email: 'ایمیل عضو', member_role: 'نقش', member_status: 'وضعیت', remove: 'حذف', active_label: 'فعال', inactive_label: 'غیرفعال',
    admin_only: 'این بخش مخصوص مدیر/مالک است',
    about: 'درباره سیستم', appearance: 'ظاهر و زبان', light: 'روشن', dark: 'تیره', language: 'زبان',
    change_password: 'تغییر رمز عبور', new_password: 'رمز عبور جدید', password_changed: 'رمز عبور تغییر کرد',
    danger_zone: 'حریم و امنیت', security_note: 'رمز عبور شما هرگز در کد یا لاگ‌ها ذخیره نمی‌شود. کلیدها در data/secrets.env نگه‌داری می‌شوند.',
    hub_subtitle: 'مرکز فرماندهی یک‌پارچهٔ عملیات شبکه‌های اجتماعی',
    quick_actions: 'میان‌برها', jump_to: 'رفتن به بخش',
    queue: 'صف انتشار', live_preview: 'پیش‌نمایش زنده', character_count: 'کاراکتر',
    publish_now: 'انتشار فوری', schedule_for: 'زمان انتشار',
    plan_usage: 'بهره‌برداری سیستم',
    add_user: 'افزودن کاربر', create_account: 'ساخت حساب جدید',
    register_title: 'ساخت حساب', register_sub: 'بعد از ساخت حساب، فوراً وارد پنل می‌شوید.',
    register_btn: 'ساخت حساب و ورود', register_note: 'حساب جدید با نقش «کاربر» ساخته می‌شود؛ دسترسی مدیریت کانال ندارد.',
    have_account: 'قبلاً حساب ساخته‌اید؟ ورود', no_account: 'حساب ندارید؟ ثبت‌نام',
    instagram: 'پیش‌نمایش اینستاگرام',
    subscribers: 'مشترکین', subscriber: 'مشترک',
    rule_buttons: 'دکمه‌های شیشه‌ای (Inline)', welcome_buttons: 'دکمه‌های پیام خودکار',
    button_label: 'متن دکمه', button_type: 'نوع', button_url: 'لینک (URL)', button_data: 'شناسهٔ پاسخ (Callback)',
    add_button: 'افزودن دکمه', add_row: 'ردیف جدید', remove: 'حذف',
    kbd_hint: '«لینک» → باز کردن URL · «پاسخ» → شناسهٔ callback به ربات برمی‌گردد تا قانون/اتومیشن را فعال کند',
    quick_replies: 'پاسخ‌های سریع', no_buttons: 'بدون دکمه', buttons_sent: 'دکمه‌های این پیام',
  },
  en: {
    start: 'Quick start', dashboard: 'Dashboard', hub: 'Operations Hub', inbox: 'Inbox', accounts: 'Channels', studio: 'Studio',
    schedule: 'Schedule', automations: 'Automations', analytics: 'Analytics', team: 'Team',
    settings: 'Settings', 'site-builder': 'Site builder', profile: 'My Profile', login: 'Sign in', email: 'Email', password: 'Password',
    login_btn: 'Sign in to panel', invite_btn: 'Invite user', reply: 'Your reply…', send: 'Send',
    publish: 'Publish', schedule_btn: 'Schedule', welcome: 'Welcome',
    loading: 'Loading…', error: 'Error', success: 'Done', save: 'Save',
    cancel: 'Cancel', confirm: 'Confirm', search: 'Search', filter: 'Filter',
    users: 'Users', platform: 'Platform', title: 'Title', handle: 'Handle', status: 'Status', actions: 'Actions',
    role: 'Role', generate: 'Generate with AI', just_now: 'just now', minutes_ago: 'min ago',
    hours_ago: 'hours ago', copied: 'Copied', name: 'Name', activity: 'Recent activity',
    logout: 'Log out', theme: 'Theme', connected: 'Connected', disconnected: 'Disconnected',
    post_title: 'Post title', post_body: 'Post body…', no_data: 'No data yet',
    scheduled: 'Scheduled', published: 'Published', draft: 'Draft', failed: 'Failed',
    rule_name: 'Rule name', keywords: 'Keywords (comma-separated)', reply_text: 'Reply text',
    add_rule: 'New rule', test: 'Test connection', invite_link: 'Invite link',
    ai_settings: 'AI settings', welcome_text: 'Welcome message',
    full_name: 'Full name', create_invite: 'Create invite', save_settings: 'Save settings', select_conversation: 'Select a conversation',
    overview: 'Overview', operations: 'Operations', content: 'Content', growth: 'Growth', system: 'System',
    kpi_followers: 'Followers', kpi_reach: 'Reach (30d)', kpi_engagement: 'Engagement', kpi_messages: 'Unread messages',
    channels_health: 'Channel health', reach_trend: 'Reach trend — 30 days', recent_posts: 'Recent posts',
    today: 'Today', api_status: 'Service status', operational: 'Operational', version: 'Version', storage: 'Storage',
    production: 'Production', notifications: 'Notifications', view_all: 'View all', no_activity: 'No activity to show',
    export_csv: 'Export CSV', engagement: 'Engagement', followers: 'Followers', reach: 'Reach', day: 'Day', messages: 'Messages',
    all: 'All', unread: 'Unread', open: 'Open', pending: 'Pending', closed: 'Closed',
    mark_open: 'Reopen', mark_pending: 'Pending', mark_closed: 'Close conversation',
    contact_info: 'Contact info', username: 'Username', account: 'Channel', messages_count: 'Messages',
    automation_hits: 'Hits', active_rules: 'Active rules', ai_enabled: 'AI enabled', total_rules: 'Total rules',
    member_email: 'Member email', member_role: 'Role', member_status: 'Status', remove: 'Remove', active_label: 'Active', inactive_label: 'Inactive',
    admin_only: 'Admin/owner access required',
    about: 'About this system', appearance: 'Appearance & language', light: 'Light', dark: 'Dark', language: 'Language',
    change_password: 'Change password', new_password: 'New password', password_changed: 'Password changed',
    danger_zone: 'Privacy & security', security_note: 'Your password is never stored in code or logs. Keys live in data/secrets.env.',
    hub_subtitle: 'Unified command center for social operations',
    quick_actions: 'Quick actions', jump_to: 'Jump to section',
    queue: 'Publishing queue', live_preview: 'Live preview', character_count: 'characters',
    publish_now: 'Publish now', schedule_for: 'Publish at',
    plan_usage: 'System footprint',
    add_user: 'Add user', create_account: 'Create account',
    register_title: 'Create your account', register_sub: 'You will be signed in right away.',
    register_btn: 'Create account & sign in', register_note: 'New accounts get the member role — no channel-admin access.',
    have_account: 'Already have an account? Sign in', no_account: "No account? Create one",
    instagram: 'Instagram preview',
    subscribers: 'Subscribers', subscriber: 'Subscriber',
    rule_buttons: 'Inline buttons', welcome_buttons: 'Welcome buttons',
    button_label: 'Button label', button_type: 'Type', button_url: 'Link (URL)', button_data: 'Callback payload',
    add_button: 'Add button', add_row: 'Add row', remove: 'Remove',
    kbd_hint: 'Link → opens a URL · Callback → payload returns to the bot to trigger a rule/automation',
    quick_replies: 'Quick replies', no_buttons: 'No buttons', buttons_sent: 'Buttons in this message',
  }
};

function t(key, params = {}) {
  const dict = I18N[NX.lang] || I18N.fa;
  let str = dict[key] || (I18N.fa[key] || key);
  return str.replace(/\{(\w+)\}/g, (m, p) => params[p] || '');
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ------------------------------------------------------------------ */
/* Icons (stroke SVG, 24px grid, currentColor)                        */
/* ------------------------------------------------------------------ */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  hub: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>',
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  accounts: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  studio: '<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/>',
  schedule: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  automations: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  analytics: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  team: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  settings: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  profile: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  check: '<polyline points="20 6 9 17 4 10"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  edit: '<path d="M17 3a2.83 2.83 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
  save: '<path d="M4 3h13l3 3v15H4z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  chevron_down: '<polyline points="6 9 12 15 18 9"/>',
  chevron_up: '<polyline points="18 15 12 9 6 15"/>',
  chevron_left: '<polyline points="15 18 9 12 15 6"/>',
  chevron_right: '<polyline points="9 18 15 12 9 6"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  activity: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/>',
  trending_up: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
  trending_down: '<polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/>',
  menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
  spark: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  message: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 6 8.38 8.38 0 0 1-3.8-.9L3 21l1.6-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 6-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  check_circle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  x_circle: '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
  rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
  mail: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
  at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 11.91a16 16 0 0 0 6 6l3.27-1.27a2 2 0 0 1 2.11.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.5" r="1.1" fill="currentColor" stroke="none"/>',
  telegram: '<path d="M21 3 3 10.6c-1 .4-.9 1.8.1 2.1l4.6 1.5 2 6.2c.3.9 1.5 1.1 2.2.4l2.7-2.8 4.6 3.4c.8.6 2 .2 2.2-.8L23 4.4C23.3 3.3 22.2 2.5 21 3z"/><path d="M8.2 14.6 16 7.4"/>',
  whatsapp: '<path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.7-1.2A9 9 0 1 0 12 3z"/><path d="M9.5 9.3c.4 2.4 2.8 4.6 5.1 5.1l.9-1c.3-.4.9-.6 1.3-.3l1 .8c.4.3.5.9.2 1.3-.7 1-2 1.5-3.3 1-2.6-.9-5.5-3.8-6.4-6.4-.4-1.2 0-2.4 1-3 .4-.3 1-.2 1.3.2l.8 1c.3.4.2 1-.3 1.3l-1 1z"/>',
  facebook: '<path d="M15 3h-2a4 4 0 0 0-4 4v3H6v4h3v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
  discord: '<path d="M5 8.5C7.5 6.8 10 6 12 6s4.5.8 7 2.5c1.2 1.9 1.8 4 1.9 6.1-1.6 1.3-3.3 2.1-5.2 2.4l-.8-1.6c1.3-.4 2.4-1.1 3.2-2-2-.8-4.4-.8-7.2-.8s-5.2.2-7.2.8c.8.9 1.9 1.6 3.2 2L6.9 17c-1.9-.3-3.6-1.1-5.2-2.4.1-2.1.7-4.2 1.9-6.1z"/><circle cx="9.5" cy="13.2" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="13.2" r="1" fill="currentColor" stroke="none"/>',
  slack: '<path d="M9 4a2 2 0 0 0-2 2v3h6V6a2 2 0 0 0-2-2H9z"/><path d="M9 12H4a2 2 0 0 0 0 4h5z"/><path d="M15 20a2 2 0 0 0 2-2v-3h-6v6a2 2 0 0 0 2 2h2z"/><path d="M15 12h5a2 2 0 0 0 0-4h-5z"/>',
  'grid-3': '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  film: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M7 6v12M12 6v12M17 6v12"/>',
  'user-tag': '<circle cx="10" cy="8" r="3.4"/><path d="M4.5 20c.8-3.6 2.9-5.4 5.5-5.4s4.7 1.8 5.5 5.4"/><path d="M15.5 4.5h5v5"/><path d="M20.5 4.5 17 8"/>',
  'more-horizontal': '<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  lock: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  wifi: '<path d="M2 9.5C6 5.6 9 4 12 4s6 1.6 10 5.5"/><path d="M5.5 13c2.9-2.6 4.4-3.6 6.5-3.6s3.6 1 6.5 3.6"/><path d="M9 16.5c1.6-1.4 2.2-1.8 3-1.8s1.4.4 3 1.8"/><circle cx="12" cy="19.4" r="1" fill="currentColor" stroke="none"/>'
};

function icon(name, size = 18) {
  const paths = ICONS[name] || ICONS.dashboard;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

const LOGO = `<svg viewBox="0 0 48 48" width="30" height="30" aria-hidden="true"><defs><linearGradient id="alg" x1="4" y1="2" x2="44" y2="46"><stop offset="0" stop-color="#818cf8"/><stop offset=".42" stop-color="#6366f1"/><stop offset="1" stop-color="#4338ca"/></linearGradient></defs><rect x="1.5" y="1.5" width="45" height="45" rx="12.5" fill="url(#alg)"/><path d="M12.5 33.5 24 12 35.5 33.5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M17.2 26.4 H30.8" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><circle cx="24" cy="38.6" r="1.7" fill="#22d3ee"/></svg>`;

/* ------------------------------------------------------------------ */
/* API wrapper with 401 handling                                      */
/* ------------------------------------------------------------------ */
function apiErrorMessage(data, fallback) {
  const detail = data?.detail;
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const messages = detail.map(item => item?.msg || item?.message || '').filter(Boolean);
    if (messages.length) return messages.join(' · ');
  }
  if (detail && typeof detail === 'object') return detail.message || fallback;
  return fallback;
}

async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  const isFormData = typeof FormData !== 'undefined' && opts.body instanceof FormData;
  if (opts.body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (NX.token) headers['Authorization'] = `Bearer ${NX.token}`;
  const res = await fetch(`/api${path}`, {
    method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: opts.body === undefined ? undefined : (isFormData ? opts.body : JSON.stringify(opts.body))
  });
  if (res.status === 401) {
    if (opts.skipAuthHandler) {
      let data = null;
      try { data = await res.json(); } catch { data = {}; }
      throw new Error(apiErrorMessage(data, 'Invalid credentials'));
    }
    localStorage.removeItem('nexa.token');
    NX.token = null;
    if (typeof renderLogin === 'function') renderLogin();
    throw new Error('Unauthorized');
  }
  let data = null;
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) throw new Error(apiErrorMessage(data, `HTTP ${res.status}`));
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
  return String(Math.round(n));
}
function fmtDate(d) { return d ? new Date(d).toLocaleString(NX.lang === 'fa' ? 'fa-IR' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; }
function fmtDay(d) { return d ? new Date(d).toLocaleDateString(NX.lang === 'fa' ? 'fa-IR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''; }
function relTime(d) {
  if (!d) return '';
  const diff = (Date.now() - new Date(d).getTime()) / 1000;
  if (diff < 60) return t('just_now');
  if (diff < 3600) return Math.floor(diff / 60) + ' ' + t('minutes_ago');
  if (diff < 86400) return Math.floor(diff / 3600) + ' ' + t('hours_ago');
  return fmtDate(d);
}
function pctDelta(curr, prev) {
  if (!prev) return null;
  return ((curr - prev) / Math.abs(prev)) * 100;
}
function deltaHtml(value) {
  if (value === null || value === undefined || !isFinite(value)) return '<span class="delta neutral">—</span>';
  const up = value >= 0;
  const arrow = up ? '▲' : '▼';
  const cls = up ? 'up' : 'down';
  return `<span class="delta ${cls}">${arrow} ${Math.abs(value).toFixed(1)}%</span>`;
}

/* ------------------------------------------------------------------ */
/* Toast / modal / confirm / clipboard                                */
/* ------------------------------------------------------------------ */
function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="toast-icon">${icon(type === 'danger' ? 'alert' : type === 'warning' ? 'alert' : type === 'info' ? 'info' : 'check_circle', 16)}</span><span>${esc(msg)}</span>`;
  document.body.appendChild(el);
  setTimeout(() => { el.classList.add('leaving'); setTimeout(() => el.remove(), 200); }, 3600);
}

function modal(title, bodyHtml, onConfirm, confirmLabel, opts = {}) {
  const el = document.createElement('div');
  el.className = 'modal';
  el.innerHTML = `
    <div class="modal-backdrop" data-close></div>
    <div class="modal-content ${opts.wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-header"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="${esc(t('cancel'))}">${icon('x', 16)}</button></div>
      <div class="modal-body">${bodyHtml}</div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-close>${esc(t('cancel'))}</button>
        <button class="btn btn-primary" id="modal-confirm">${esc(confirmLabel || t('confirm'))}</button>
      </div>
    </div>`;
  const collectValues = () => {
    const values = {};
    el.querySelectorAll('[id]').forEach(node => {
      if (node.type === 'checkbox') values[node.id] = node.checked;
      else if ('value' in node) values[node.id] = node.value;
    });
    return values;
  };
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    const values = collectValues();
    el.remove();
    if (onConfirm) onConfirm(values);
  };
  const forms = [...el.querySelectorAll('form')];
  el.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', () => el.remove()));
  forms.forEach(form => form.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    finish();
  }));
  el.querySelector('#modal-confirm').addEventListener('click', () => {
    if (!forms[0]) return finish();
    if (typeof forms[0].requestSubmit === 'function') forms[0].requestSubmit();
    else if (forms[0].reportValidity()) finish();
  });
  document.body.appendChild(el);
  const firstInput = el.querySelector('input, textarea, select');
  if (firstInput) firstInput.focus();
  return el;
}

function confirmModal(message, onConfirm) {
  modal(t('confirm'), `<p class="confirm-text">${esc(message)}</p>`, onConfirm, t('confirm'));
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
/* Charts (hand-made SVG, RTL-safe, printable)                        */
/* ------------------------------------------------------------------ */
function sparkline(data, w = 120, h = 36, tone = 'var(--primary)') {
  if (!data || data.length < 2) return `<svg width="${w}" height="${h}" role="img" aria-hidden="true"></svg>`;
  const max = Math.max(...data) || 1, min = Math.min(...data);
  const range = (max - min) || 1;
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - min) / range) * (h - 6)).toFixed(1)}`);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="${tone}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

function areaChart(data, w = 640, h = 160) {
  if (!data || data.length < 2) return `<div class="chart-empty">${esc(t('no_data'))}</div>`;
  const max = Math.max(...data) || 1;
  const step = w / (data.length - 1);
  const pts = data.map((v, i) => `${(i * step).toFixed(1)},${(h - 6 - (v / max) * (h - 24)).toFixed(1)}`);
  const grid = [0.25, 0.5, 0.75, 1].map(f => {
    const y = (h - 6 - f * (h - 24)).toFixed(1);
    return `<line x1="0" y1="${y}" x2="${w}" y2="${y}" class="chart-grid"/>`;
  }).join('');
  return `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img">${grid}<polygon points="0,${h} ${pts.join(' ')} ${w},${h}" fill="url(#areaFill)" fill-opacity="0.9"/><polyline points="${pts.join(' ')}" fill="none" stroke="var(--primary)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--primary)" stop-opacity="0.28"/><stop offset="1" stop-color="var(--primary)" stop-opacity="0.02"/></linearGradient></defs></svg>`;
}

function barChart(data, w = 640, h = 180) {
  if (!data || !data.length) return `<div class="chart-empty">${esc(t('no_data'))}</div>`;
  const max = Math.max(...data) || 1;
  const n = data.length;
  const gap = 6, bw = Math.max(6, (w - gap * (n - 1)) / n);
  const bars = data.map((v, i) => {
    const bh = (v / max) * (h - 26);
    const x = i * (bw + gap), y = h - 18 - bh;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, bh).toFixed(1)}" rx="3" class="chart-bar"><title>${esc(nf(v))}</title></rect>`;
  }).join('');
  const axis = `<line x1="0" y1="${h - 17.5}" x2="${w}" y2="${h - 17.5}" class="chart-grid"/>`;
  return `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img">${bars}${axis}</svg>`;
}

function hbar(label, value, max, right) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return `<div class="hbar-row"><span class="hbar-label">${esc(label)}</span><div class="hbar-track"><div class="hbar-fill" style="width:${pct.toFixed(1)}%"></div></div><span class="hbar-value">${esc(right ?? compact(value))}</span></div>`;
}

function donut(segments, size = 132) {
  const total = segments.reduce((a, s) => a + (s.value || 0), 0);
  const r = 44, cx = size / 2, cy = size / 2, circ = 2 * Math.PI * r;
  let offset = 0;
  const arcs = segments.map(s => {
    const frac = total ? (s.value || 0) / total : 0;
    const len = frac * circ;
    const arc = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="16" stroke-dasharray="${len.toFixed(1)} ${(circ - len).toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"><title>${esc(s.label)}: ${esc(nf(s.value))}</title></circle>`;
    offset += len;
    return arc;
  }).join('');
  const legend = segments.map(s => `<div class="legend-item"><span class="legend-dot" style="background:${s.color}"></span><span class="legend-label">${esc(s.label)}</span><span class="legend-value">${total ? Math.round(((s.value || 0) / total) * 100) : 0}%</span></div>`).join('');
  return `<div class="donut-wrap"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img">${arcs}<circle cx="${cx}" cy="${cy}" r="26" fill="var(--surface)"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" class="donut-total">${esc(compact(total))}</text></svg><div class="donut-legend">${legend}</div></div>`;
}

/* ------------------------------------------------------------------ */
/* Persisted UI state                                                  */
/* ------------------------------------------------------------------ */
function saveState() {
  localStorage.setItem('nexa.lang', NX.lang);
  localStorage.setItem('nexa.theme', NX.theme);
  localStorage.setItem('nexa.accent', NX.accent);
  if (NX.token) localStorage.setItem('nexa.token', NX.token);
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', NX.theme);
  applyAccent();
}

/* Accent palette (persisted in localStorage as nexa.accent) */
function applyAccent() {
  document.documentElement.setAttribute('data-accent', NX.accent || 'indigo');
}

function applyLangDir() {
  document.documentElement.setAttribute('lang', NX.lang);
  document.documentElement.setAttribute('dir', NX.lang === 'fa' ? 'rtl' : 'ltr');
}

/* Ease-out count-up for KPI numbers (used by the dashboard) */
function animateNumber(el, target, fmt, duration) {
  if (!el) return;
  const value = Number(target);
  const format = typeof fmt === 'function' ? fmt : (n) => compact(n);
  if (!isFinite(value)) { el.textContent = format(0); return; }
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = format(value); return; }
  const dur = duration || 900;
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = format(Math.round(value * eased));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

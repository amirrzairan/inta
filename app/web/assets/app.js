/* App shell: sidebar nav · topbar · router · login · palette · boot */
'use strict';

const LOGIN_PREFILL_EMAIL = '';

/* ---------------- Shell ---------------- */
const NAV_GROUPS = [
  { id: 'overview', labelKey: 'overview' },
  { id: 'operations', labelKey: 'operations' },
  { id: 'content', labelKey: 'content' },
  { id: 'system', labelKey: 'system' }
];

function currentRoute() {
  return ROUTES.find(r => r.hash === NX.route) || ROUTES[0];
}

function routeDescription(route) {
  const fa = NX.lang === 'fa';
  const descriptions = {
    '#start': fa ? 'راه‌اندازی مرحله‌ای کانال‌ها' : 'Guided channel setup',
    '#dashboard': fa ? 'خلاصهٔ وضعیت و عملکرد' : 'Performance at a glance',
    '#hub': fa ? 'کارهای امروز در یک نما' : 'Today’s operations in one view',
    '#inbox': fa ? 'گفتگوها و پاسخ‌گویی تیم' : 'Team conversations and replies',
    '#accounts': fa ? 'اتصال و سلامت پیام‌رسان‌ها' : 'Channel setup and health',
    '#studio': fa ? 'ساخت و انتشار محتوای جدید' : 'Create and publish content',
    '#schedule': fa ? 'تقویم و صف انتشار' : 'Calendar and publishing queue',
    '#automations': fa ? 'پاسخ‌ها و جریان‌های خودکار' : 'Automated replies and flows',
    '#analytics': fa ? 'تحلیل روند و خروجی داده' : 'Trends and data exports',
    '#team': fa ? 'اعضا، نقش‌ها و دسترسی' : 'Members, roles and access',
    '#site-builder': fa ? 'ویرایش سایت عمومی' : 'Edit the public website',
    '#settings': fa ? 'تنظیمات فنی فضای کاری' : 'Workspace configuration',
    '#profile': fa ? 'حساب و ظاهر پنل' : 'Account and appearance',
  };
  return descriptions[route.hash] || '';
}

function renderShell() {
  const appEl = document.getElementById('app');
  const current = currentRoute();
  applyLangDir();
  applyTheme();

  const isStaff = ['owner', 'admin'].includes(NX.user?.role);
  const navHtml = NAV_GROUPS.map(group => {
    const items = ROUTES.filter(r => r.group === group.id && (!r.adminOnly || isStaff));
    if (!items.length) return '';
    return `<div class="nav-group-label">${esc(t(group.labelKey))}</div>` + items.map(r => {
      const badge = r.hash === '#inbox' && window._unreadCount ? `<span class="nav-badge" id="nav-inbox-badge">${nf(window._unreadCount)}</span>` : (r.hash === '#inbox' ? '<span class="nav-badge hidden" id="nav-inbox-badge"></span>' : '');
      return `<button class="nav-item ${r.hash === current.hash ? 'active' : ''}" data-nav="${r.hash}">${icon(r.icon, 17)}<span class="nav-text">${esc(t(r.icon === 'profile' ? 'profile' : r.hash.slice(1)))}</span>${badge}</button>`;
    }).join('');
  }).join('');

  const user = NX.user || { email: '', role: '' };
  appEl.innerHTML = `
    <div class="shell">
      <aside class="sidebar" id="sidebar" aria-label="Main navigation">
        <div class="sidebar-brand"><a class="sidebar-brand-home" href="/" title="${NX.lang === 'fa' ? 'بازگشت به سایت ARST' : 'Back to ARST website'}">${LOGO}<span class="brand-wrap"><span class="brand-name">ARST</span><span class="brand-byline">کاری از امیررضا صالحی</span></span></a>
          <button class="icon-btn sidebar-close" id="sidebar-close" aria-label="${esc(t('cancel'))}">${icon('x', 18)}</button>
        </div>
        <nav class="sidebar-nav">${navHtml}</nav>
        <div class="sidebar-quick">
          <button type="button" onclick="navigate('#start')">${icon('telegram', 17)}<span><b>${NX.lang === 'fa' ? 'اتصال تلگرام' : 'Connect Telegram'}</b><small>${NX.lang === 'fa' ? 'راه‌اندازی مرحله‌ای' : 'Guided setup'}</small></span>${icon('chevron_left', 14)}</button>
          <div><a href="/v2/">${icon('spark', 14)} Aurora</a><a href="/">${icon('external', 14)} ${NX.lang === 'fa' ? 'سایت' : 'Website'}</a></div>
        </div>
        <div class="sidebar-user">
          ${avatarHtml(user.name || user.email, user.avatar_color, 38)}
          <div class="sidebar-user-meta"><span class="sidebar-user-name">${esc(user.name || user.email)}</span><span class="sidebar-user-role">${esc(user.role || '')}</span></div>
          <button class="icon-btn" id="logout-btn" title="${esc(t('logout'))}" aria-label="${esc(t('logout'))}">${icon('logout', 18)}</button>
        </div>
      </aside>
      <div class="sidebar-backdrop" id="sidebar-backdrop"></div>
      <div class="main-col">
        <header class="topbar">
          <div class="topbar-start">
            <button class="icon-btn sidebar-toggle" id="sidebar-toggle" aria-label="Menu">${icon('menu', 20)}</button>
            <div class="page-context"><b>${esc(t(current.icon === 'profile' ? 'profile' : current.hash.slice(1)))}</b><small>${esc(routeDescription(current))}</small></div>
          </div>
          <div class="topbar-end">
            <button class="topbar-search" id="topbar-search" aria-label="${esc(t('search'))}">${icon('search', 15)}<span>${esc(t('search'))}…</span><kbd>Ctrl K</kbd></button>
            <button class="icon-btn" id="lang-btn" title="FA/EN">${icon('globe', 18)}</button>
            <button class="icon-btn" id="theme-btn" title="${esc(t('theme'))}">${icon(NX.theme === 'dark' ? 'sun' : 'moon', 18)}</button>
            <button class="icon-btn bell" id="bell-btn" aria-label="${esc(t('notifications'))}">${icon('bell', 18)}<span class="bell-dot hidden" id="bell-dot"></span></button>
            <div class="notif-panel hidden" id="notif-panel" role="dialog" aria-label="${esc(t('notifications'))}">
              <div class="notif-head"><strong>${esc(t('notifications'))}</strong><a href="#dashboard" class="card-link">${esc(t('view_all'))}</a></div>
              <div class="notif-list" id="notif-list">${esc(t('loading'))}</div>
            </div>
            <button class="user-chip" id="user-chip" title="${esc(t('profile'))}">${avatarHtml(user.name || user.email, user.avatar_color, 30)}<span class="user-chip-meta"><span class="user-chip-email">${esc(user.email)}</span></span></button>
          </div>
        </header>
        <main class="page" id="page-content" tabindex="-1"></main>
        <footer class="statusbar"><span class="statusbar-item"><span class="status-dot ok"></span>${NX.lang === 'fa' ? 'سرویس در دسترس' : 'Service available'}</span><span class="statusbar-sep">·</span><span class="statusbar-item">ARST v${APP_VERSION}</span><span class="statusbar-item statusbar-kbd"><kbd>Ctrl</kbd> <kbd>K</kbd></span><span class="statusbar-item statusbar-end mono" id="statusbar-clock"></span></footer>
      </div>
    </div>`;

  document.querySelectorAll('[data-nav]').forEach(btn => btn.addEventListener('click', () => navigate(btn.getAttribute('data-nav'))));
  document.getElementById('logout-btn')?.addEventListener('click', logout);
  document.getElementById('sidebar-toggle')?.addEventListener('click', () => document.getElementById('sidebar')?.classList.toggle('open'));
  document.getElementById('sidebar-close')?.addEventListener('click', () => document.getElementById('sidebar')?.classList.remove('open'));
  document.getElementById('sidebar-backdrop')?.addEventListener('click', () => document.getElementById('sidebar')?.classList.remove('open'));
  document.getElementById('lang-btn')?.addEventListener('click', () => { NX.lang = NX.lang === 'fa' ? 'en' : 'fa'; saveState(); boot(); });
  document.getElementById('theme-btn')?.addEventListener('click', () => { NX.theme = NX.theme === 'dark' ? 'light' : 'dark'; saveState(); boot(); });
  document.getElementById('topbar-search')?.addEventListener('click', openCommandPalette);
  document.getElementById('user-chip')?.addEventListener('click', () => navigate('#profile'));
  document.getElementById('bell-btn')?.addEventListener('click', toggleNotifications);

  startClock();
  loadUnreadBadge();
  clearInterval(window._unreadTimer);
  window._unreadTimer = setInterval(loadUnreadBadge, 20000);
  route();
}

function navigate(hash) {
  NX.route = hash;
  // location.hash assignment fires 'hashchange'; route() there to avoid double render.
  // Same-hash re-clicks render directly since no hashchange will fire.
  if (window.location.hash === hash) {
    route();
  } else {
    window.location.hash = hash;
  }
  document.getElementById('sidebar')?.classList.remove('open');
}

function route() {
  const content = document.getElementById('page-content');
  if (!content) return;
  let route = currentRoute();
  if (route.adminOnly && !['owner', 'admin'].includes(NX.user?.role)) {
    toast(t('admin_only'), 'warning');
    NX.route = '#dashboard';
    window.location.hash = '#dashboard';
    route = currentRoute();
  }
  content.innerHTML = route.view();
  content.classList.remove('fade-in');
  void content.offsetWidth;
  content.classList.add('fade-in');
  document.querySelectorAll('[data-nav]').forEach(btn => btn.classList.toggle('active', btn.getAttribute('data-nav') === route.hash));
  const pageContext = document.querySelector('.page-context');
  if (pageContext) pageContext.innerHTML = `<b>${esc(t(route.icon === 'profile' ? 'profile' : route.hash.slice(1)))}</b><small>${esc(routeDescription(route))}</small>`;
  if (typeof route.after === 'function') route.after();
  if (typeof route.load === 'function') { try { route.load(); } catch (err) { console.error(err); } }
  wirePageForms(content);
  content.focus({ preventScroll: true });
}

/* Bind forms/inputs that live inside the re-rendered page content */
function wirePageForms(content) {
  content.querySelector('#reply-form')?.addEventListener('submit', sendReplyFromForm);
  content.querySelector('#settings-form')?.addEventListener('submit', saveSettingsForm);
  content.querySelector('#password-form')?.addEventListener('submit', changePasswordFromForm);
  const search = content.querySelector('#conv-search');
  if (search) {
    search.value = window._inboxQuery || '';
    search.addEventListener('input', e => { window._inboxQuery = e.target.value; renderConversationList(); });
  }
  content.querySelectorAll('#conv-filters .chip').forEach(chip => chip.addEventListener('click', () => {
    window._inboxFilter = chip.getAttribute('data-filter');
    content.querySelectorAll('#conv-filters .chip').forEach(c => c.classList.toggle('active', c === chip));
    renderConversationList();
  }));
}

/* ---------------- Unread badge + notifications ---------------- */
async function loadUnreadBadge() {
  try {
    const data = await api('/inbox/conversations');
    const list = Array.isArray(data) ? data : [];
    const unread = list.reduce((a, c) => a + (c.unread || 0), 0);
    const prev = window._unreadCount;
    window._unreadCount = unread;
    document.title = unread > 0 ? `(${unread}) ARST` : 'ARST — کاری از امیررضا صالحی';
    const badge = document.getElementById('nav-inbox-badge');
    if (badge) {
      badge.textContent = unread > 0 ? nf(unread) : '';
      badge.classList.toggle('hidden', unread === 0);
    }
    const dot = document.getElementById('bell-dot');
    if (dot) dot.classList.toggle('hidden', unread === 0);
    if (prev !== undefined && unread > prev) onNewMessages(list);
  } catch { /* non-fatal */ }
}

/* A message arrived somewhere: toast + optional browser notification + live-refresh the inbox */
function onNewMessages(list) {
  const latest = (list || [])
    .filter(c => c.unread > 0)
    .sort((a, b) => String(b.last_message_at || '').localeCompare(String(a.last_message_at || '')))[0] || list[0];
  const plat = latest?.account?.platform;
  const platLabel = (typeof PLATFORM_META !== 'undefined' && plat && PLATFORM_META[plat]?.label) || plat || '';
  const snippet = latest ? `${latest.contact?.name || latest.contact?.username || ''}${latest.last_snippet ? ': ' + latest.last_snippet : ''}`.trim() : '';
  const head = NX.lang === 'fa' ? 'پیام جدید' : 'New message';
  toast(`${head}${platLabel ? ' · ' + platLabel : ''}${snippet ? ' — ' + snippet : ''}`, 'info');
  try {
    if (window.Notification && Notification.permission === 'granted') {
      new Notification(`ARST — ${head}${platLabel ? ' · ' + platLabel : ''}`, { body: snippet || head, icon: 'assets/brand/logo.svg', tag: 'arst-unread' });
    }
  } catch { /* notification not allowed */ }
  if (NX.route === '#inbox' && typeof loadConversations === 'function') {
    try { loadConversations(); } catch { /* non-fatal */ }
  }
}

async function toggleNotifications() {
  const panel = document.getElementById('notif-panel');
  if (!panel) return;
  const willShow = panel.classList.contains('hidden');
  panel.classList.toggle('hidden');
  if (!willShow) return;
  const list = document.getElementById('notif-list');
  try {
    const logs = await api('/auth/activity');
    list.innerHTML = (logs || []).slice(0, 6).map(l => `
      <div class="notif-item"><span class="dot dot-${esc(l.level)}"></span>
        <div class="notif-body"><div class="notif-action">${esc(l.action)}</div><div class="notif-detail">${esc(l.detail)}</div></div>
        <time>${esc(relTime(l.created_at))}</time>
      </div>`).join('') || `<div class="notif-empty">${esc(t('no_activity'))}</div>`;
  } catch (err) {
    list.innerHTML = `<div class="notif-empty">${esc(err.message)}</div>`;
  }
}

function closeNotifOnOutside(e) {
  const panel = document.getElementById('notif-panel');
  if (!panel || panel.classList.contains('hidden')) return;
  if (!panel.contains(e.target) && !document.getElementById('bell-btn')?.contains(e.target)) panel.classList.add('hidden');
}
document.addEventListener('click', closeNotifOnOutside);

let _clockTimer = null;
function startClock() {
  clearInterval(_clockTimer);
  const el = () => document.getElementById('statusbar-clock');
  const tick = () => { const node = el(); if (node) node.textContent = new Date().toLocaleTimeString(NX.lang === 'fa' ? 'fa-IR' : 'en-GB'); };
  tick();
  _clockTimer = setInterval(tick, 1000);
}

/* ---------------- Logout ---------------- */
function logout() {
  localStorage.removeItem('nexa.token');
  NX.token = null;
  NX.user = null;
  clearInterval(window._unreadTimer);
  window._unreadTimer = null;
  document.title = 'ARST — کاری از امیررضا صالحی';
  renderLogin();
}

/* ---------------- Login (split screen) ---------------- */
function renderLogin() {
  const appEl = document.getElementById('app');
  applyLangDir();
  applyTheme();
  appEl.innerHTML = `
    <div class="login-shell">
      <div class="login-brand-panel auth-visual">
        <div class="auth-overlay"></div>
        <div class="lb-top">${LOGO}<span class="lb-name">ARST <em>Amirreza Salehi</em></span></div>
        <div class="lb-bottom">
          <div class="lb-badge">${icon('spark', 14)} ARST v${APP_VERSION} · insta.amirrezasalehi.ir</div>
          <h1 class="lb-headline">${NX.lang === 'fa' ? 'همهٔ عملیات شبکه‌های اجتماعی، در یک مرکز فرماندهی' : 'All your social operations in one command center'}</h1>
          <div class="auth-chips"><span class="auth-chip" style="animation-delay:.1s">${icon('telegram', 13)} Telegram</span><span class="auth-chip" style="animation-delay:.25s">${icon('message', 13)} ${NX.lang === 'fa' ? 'پاسخ‌گویی یکپارچه' : 'Unified replies'}</span><span class="auth-chip" style="animation-delay:.4s">${icon('shield', 13)} ${NX.lang === 'fa' ? 'اتصال امن' : 'Secure connection'}</span></div>
          <ul class="lb-points">
            <li>${icon('check_circle', 17)} ${NX.lang === 'fa' ? 'صندوق یکپارچه پیام با اتوماسیون هوشمند' : 'Unified inbox with smart automation'}</li>
            <li>${icon('check_circle', 17)} ${NX.lang === 'fa' ? 'انتشار زمان‌بندی‌شده و استودیو تولید محتوا' : 'Scheduled publishing and content studio'}</li>
            <li>${icon('check_circle', 17)} ${NX.lang === 'fa' ? 'تحلیل عملکرد و گزارش‌گیری در لحظه' : 'Live analytics and reporting'}</li>
          </ul>
        </div>
      </div>
      <div class="login-form-panel">
        <div class="login-lang-row"><button class="icon-btn" id="login-lang" title="FA/EN">${icon('globe', 18)}<span class="login-lang-text">${NX.lang === 'fa' ? 'EN' : 'فا'}</span></button></div>
        <div class="login-card auth-card">
          <h2 class="login-heading">${esc(t('login'))}</h2>
          <p class="login-sub">${NX.lang === 'fa' ? 'برای ورود به پنل مدیریت، مشخصات خود را وارد کنید.' : 'Enter your credentials to access the panel.'}</p>
          <form id="login-form" class="login-form" autocomplete="on">
            <label class="field"><span>${esc(t('email'))}</span><input id="login-email" class="input input-lg" type="email" value="${esc(LOGIN_PREFILL_EMAIL)}" required autocomplete="username" spellcheck="false"></label>
            <label class="field"><span>${esc(t('password'))}</span><input id="login-password" class="input input-lg" type="password" placeholder="••••••••" required autocomplete="current-password"></label>
            <button class="btn btn-primary btn-block btn-lg btn-shimmer" type="submit" id="login-submit"><span class="btn-label">${esc(t('login_btn'))}</span>${icon('chevron_left', 16)}</button>
            <p class="login-error" id="login-error" role="alert"></p>
            <div class="login-hint hidden" id="login-hint" role="note">
              ${NX.lang === 'fa'
                ? 'اگر رمز را فراموش کرده‌اید، روی سرور و با ایمیل مدیر اجرا کنید:<br><code>sudo /opt/nexa/scripts/reset-admin.sh &lt;admin-email&gt;</code>'
                : 'Forgot the password? Run this on the server with the owner email:<br><code>sudo /opt/nexa/scripts/reset-admin.sh &lt;admin-email&gt;</code>'}
            </div>
          </form>
          <p class="auth-switch"><button class="link-btn" id="to-register">${esc(t('no_account'))}</button></p>
          <p class="login-foot">${icon('shield', 13)} ${NX.lang === 'fa' ? 'اتصال امن · رمزنگاری پایان‌به‌پایان در انتقال' : 'Secure connection · TLS in transit'}</p>
        </div>
        <div class="login-credit"><span class="login-credit-line"></span><span class="login-credit-text">${icon('rocket', 13)} کاری از <strong>امیررضا صالحی</strong> — ARST</span><span class="login-credit-line"></span></div>
      </div>
    </div>`;

  document.getElementById('login-lang')?.addEventListener('click', () => { NX.lang = NX.lang === 'fa' ? 'en' : 'fa'; saveState(); renderLogin(); });
  document.getElementById('to-register')?.addEventListener('click', () => { window.location.hash = '#register'; renderRegisterPage(); });
  document.getElementById('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const errEl = document.getElementById('login-error');
    errEl.textContent = '';
    const submit = document.getElementById('login-submit');
    const label = submit.querySelector('.btn-label');
    submit.disabled = true;
    if (label) label.textContent = NX.lang === 'fa' ? 'در حال ورود…' : 'Signing in…';
    try {
      const res = await api('/auth/login', { method: 'POST', skipAuthHandler: true, body: { email: document.getElementById('login-email').value.trim(), password: document.getElementById('login-password').value } });
      NX.token = res.token;
      NX.user = res.user;
      saveState();
      try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch { /* ignored */ }
      renderShell();
    } catch (err) {
      const hint = document.getElementById('login-hint');
      if (hint) hint.classList.remove('hidden');
      const msg = String(err?.message || err);
      const isNetwork = /Failed to fetch|NetworkError|fetch|timeout|HTTP 5/i.test(msg);
      errEl.textContent = isNetwork
        ? (NX.lang === 'fa' ? 'اتصال به سرور برقرار نشد — لطفاً چند لحظه دیگر تلاش کنید.' : 'Cannot reach the server — please try again shortly.')
        : (NX.lang === 'fa' ? 'ورود ناموفق بود — ایمیل یا رمز عبور را بررسی کنید.' : 'Sign-in failed — check your credentials.');
      submit.disabled = false;
      if (label) label.textContent = t('login_btn');
    }
  });
}

/* Invite page: same split layout, accept flow */
function renderRegisterPage() {
  const appEl = document.getElementById('app');
  applyLangDir();
  applyTheme();
  if (!document.title) document.title = 'ARST';
  appEl.innerHTML = `<div id="register-view">${viewRegister()}</div>`;
  const bind = () => {
    document.getElementById('to-login')?.addEventListener('click', () => { window.location.hash = ''; renderLogin(); });
    const form = document.getElementById('register-form');
    const errEl = document.getElementById('register-error');
    const submit = document.getElementById('register-submit');
    const label = submit?.querySelector('.btn-label');
    form?.addEventListener('submit', async e => {
      e.preventDefault();
      errEl.textContent = '';
      submit.disabled = true;
      if (label) label.textContent = NX.lang === 'fa' ? 'در حال ساخت حساب…' : 'Creating account…';
      try {
        const res = await api('/auth/register', { method: 'POST', skipAuthHandler: true, body: { name: document.getElementById('register-name').value.trim(), email: document.getElementById('register-email').value.trim(), password: document.getElementById('register-password').value } });
        NX.token = res.token;
        NX.user = res.user;
        window.location.hash = '';
        saveState();
        renderShell();
      } catch (err) {
        const msg = String(err?.message || err);
        errEl.textContent = /fetch|NetworkError|timeout|HTTP 5/i.test(msg) ? (NX.lang === 'fa' ? 'اتصال به سرور برقرار نشد — چند لحظه دیگر تلاش کنید.' : 'Cannot reach the server — please try again shortly.')
          : (NX.lang === 'fa' ? 'ساخت حساب ممکن نشد — ایمیل قبلاً ثبت شده یا رمز ضعیف است.' : 'Could not create the account — email already used, or the password is too weak.');
        submit.disabled = false;
        if (label) label.textContent = t('register_btn');
      }
    });
  };
  bind();
}

function renderInvitePage() {
  const appEl = document.getElementById('app');
  applyLangDir();
  applyTheme();
  appEl.innerHTML = viewInvite();
  document.getElementById('invite-accept-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const token = new URLSearchParams(window.location.search).get('invite');
    try {
      const res = await api(`/users/invites/${token}/accept`, { method: 'POST', body: { name: document.getElementById('invite-name').value.trim(), password: document.getElementById('invite-password').value } });
      NX.token = res.token;
      NX.user = res.user;
      saveState();
      window.location.replace(window.location.pathname);
      renderShell();
    } catch (err) {
      toast(err.message, 'danger');
    }
  });
}

/* ---------------- Command palette ---------------- */
function openCommandPalette() {
  const existing = document.querySelector('.palette');
  if (existing) { existing.remove(); return; }
  const el = document.createElement('div');
  el.className = 'palette';
  el.innerHTML = `
    <div class="palette-backdrop" data-close></div>
    <div class="palette-box" role="dialog" aria-modal="true">
      <div class="palette-input-row">${icon('search', 17)}<input id="palette-input" class="palette-input" autocomplete="off" placeholder="${esc(t('search'))}…"><kbd>ESC</kbd></div>
      <div class="palette-list" id="palette-list"></div>
    </div>`;
  el.querySelector('[data-close]').addEventListener('click', () => el.remove());
  const input = el.querySelector('#palette-input');
  const list = el.querySelector('#palette-list');
  const renderMatches = q => {
    const query = q.trim().toLowerCase();
    const isStaff = ['owner', 'admin'].includes(NX.user?.role);
    const matches = ROUTES.filter(r => !r.hidden && (!r.adminOnly || isStaff) && (!query || t(r.icon === 'profile' ? 'profile' : r.hash.slice(1)).toLowerCase().includes(query) || r.hash.includes(query)));
    list.innerHTML = matches.map(r => `<button class="palette-item" data-hash="${r.hash}">${icon(r.icon, 17)}<span>${esc(t(r.icon === 'profile' ? 'profile' : r.hash.slice(1)))}</span><kbd>${esc(r.hash)}</kbd></button>`).join('') || `<div class="muted palette-empty">${esc(t('no_data'))}</div>`;
    list.querySelectorAll('.palette-item').forEach(btn => btn.addEventListener('click', () => { el.remove(); navigate(btn.dataset.hash); }));
  };
  input.addEventListener('input', e => renderMatches(e.target.value));
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') el.remove();
    if (e.key === 'Enter') { const first = list.querySelector('.palette-item'); if (first) { el.remove(); navigate(first.dataset.hash); } }
  });
  renderMatches('');
  document.body.appendChild(el);
  input.focus();
}

/* ---------------- Boot ---------------- */
function boot() {
  applyTheme();
  applyLangDir();
  if (window.location.hash === '#register') { renderRegisterPage(); return; }
  if (new URLSearchParams(window.location.search).get('invite')) { renderInvitePage(); return; }
  if (!NX.token) { renderLogin(); return; }
  api('/auth/me').then(u => { NX.user = u; renderShell(); }).catch(() => { localStorage.removeItem('nexa.token'); NX.token = null; renderLogin(); });
}

window.addEventListener('hashchange', () => {
  if (window.location.hash === '#register') { renderRegisterPage(); return; }
  if (!document.getElementById('page-content') && !NX.token) { renderLogin(); return; }
  NX.route = window.location.hash || '#start';
  if (document.getElementById('page-content')) route();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && NX.token) loadUnreadBadge();
});
document.addEventListener('keydown', e => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (NX.token) openCommandPalette(); }
  else if (mod && e.key === '/') { e.preventDefault(); if (NX.token) openCommandPalette(); }
  else if (e.key === 'Escape') { document.querySelectorAll('.palette, .modal, .notif-panel').forEach(el => el.classList.add('hidden')); document.querySelectorAll('.palette, .modal').forEach(el => el.remove()); }
});
document.addEventListener('DOMContentLoaded', boot);

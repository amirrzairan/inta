/* App shell: routing, login, command palette, shortcuts, boot */
'use strict';

function renderShell() {
  const appEl = document.getElementById('app');
  const dir = NX.lang === 'fa' ? 'rtl' : 'ltr';
  document.documentElement.setAttribute('lang', NX.lang);
  document.documentElement.setAttribute('dir', dir);
  appEl.innerHTML = `
    <div class="shell">
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-brand">${LOGO}<span class="brand-name">Nexa<em>Suite</em></span><button class="icon-btn sidebar-toggle" id="sidebar-toggle" aria-label="menu">≡</button></div>
        <nav class="sidebar-nav" id="sidebar-nav" aria-label="Main navigation"></nav>
        <div class="sidebar-user" id="sidebar-user"></div>
      </aside>
      <div class="main-col">
        <header class="topbar">
          <div class="topbar-left"><h1 id="page-title"></h1></div>
          <div class="topbar-actions">
            <button class="icon-btn" onclick="openCommandPalette()" title="Ctrl/Cmd+K">${icon('search', 18)}</button>
            <button class="icon-btn" onclick="toggleLang()" title="FA/EN">🌐</button>
            <button class="icon-btn" onclick="toggleTheme()" title="${esc(t('theme'))}">${NX.theme === 'light' ? '🌙' : '☀️'}</button>
            <button class="icon-btn" onclick="logout()" title="${esc(t('logout'))}">⏻</button>
          </div>
        </header>
        <main class="page" id="page-content" tabindex="-1"></main>
      </div>
    </div>`;
  document.getElementById('sidebar-toggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
  document.getElementById('sidebar-user').innerHTML = `
    <span class="avatar" style="background:${esc(NX.user?.avatar_color || '#6366f1')}">${esc((NX.user?.name || NX.user?.email || '?').charAt(0).toUpperCase())}</span>
    <span class="sidebar-user-meta"><span class="sidebar-user-name">${esc(NX.user?.name || '')}</span><span class="sidebar-user-email">${esc(NX.user?.email || '')}</span></span>`;
  renderNav();
  route();
}

function renderNav() {
  const nav = document.getElementById('sidebar-nav');
  if (!nav) return;
  const groups = {};
  ROUTES.forEach(r => { (groups[r.group] = groups[r.group] || []).push(r); });
  const groupLabels = NX.lang === 'fa'
    ? { workspace: 'فضای کار', content: 'مدیریت محتوا', growth: 'رشد و خودکارسازی', system: 'مدیریت سامانه' }
    : { workspace: 'Workspace', content: 'Content', growth: 'Growth', system: 'System' };
  nav.innerHTML = Object.entries(groups).map(([g, rs]) => `
    <div class="nav-group">${esc(groupLabels[g] || g)}</div>
    ${rs.map(r => `<button class="nav-item ${NX.route === r.hash ? 'active' : ''}" data-hash="${r.hash}">${icon(r.icon, 18)}<span>${esc(t(r.hash.slice(1)))}</span></button>`).join('')}`).join('');
  nav.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => navigate(btn.dataset.hash)));
}

function route() {
  const content = document.getElementById('page-content');
  const title = document.getElementById('page-title');
  if (!content || !title) return;
  NX.route = window.location.hash || '#dashboard';
  const current = ROUTES.find(r => r.hash === NX.route) || ROUTES[0];
  title.textContent = t(current.hash.slice(1));
  content.innerHTML = `<div class="fade-in">${current.view()}</div>`;
  // Wire forms that depend on page markup
  const replyForm = document.getElementById('reply-form');
  if (replyForm) replyForm.addEventListener('submit', sendReplyFromForm);
  const settingsForm = document.getElementById('settings-form');
  if (settingsForm) settingsForm.addEventListener('submit', saveSettingsForm);
  renderNav();
  window.currentConvId = null;
  if (current.load) current.load();
}

function navigate(hash) {
  if (window.location.hash !== hash) window.location.hash = hash;
  else route();
}

function toggleTheme() {
  NX.theme = NX.theme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', NX.theme);
  saveState();
  renderShell();
}

function toggleLang() {
  NX.lang = NX.lang === 'fa' ? 'en' : 'fa';
  saveState();
  renderShell();
}

function logout() {
  localStorage.removeItem('nexa.token');
  NX.token = null;
  NX.user = null;
  renderLogin();
}

// Deployment pre-fill — set the login email on page load. This is the ONLY
// credential hint the frontend may know; the password is never stored here.
const LOGIN_PREFILL_EMAIL = 'amirrza2000@yahoo.com';

function renderLogin() {
  const appEl = document.getElementById('app');
  document.documentElement.setAttribute('lang', NX.lang);
  document.documentElement.setAttribute('dir', NX.lang === 'fa' ? 'rtl' : 'ltr');
  appEl.innerHTML = `
    <div class="login-wrap">
      <div class="login-card">
        <div class="login-brand">${LOGO}<div><div class="login-title">Nexa</div><div class="login-tag">Social Suite</div></div></div>
        <p class="login-domain">insta.amirrezasalehi.ir</p>
        <p class="login-sub">${esc(NX.lang === 'fa' ? 'مدیریت هوشمند شبکه‌های اجتماعی در یک پنل' : 'Every channel. One panel.')}</p>
        <form id="login-form" class="login-form" autocomplete="on">
          <input id="login-email" class="input" type="email" placeholder="${esc(t('email'))}" value="${esc(LOGIN_PREFILL_EMAIL)}" required autocomplete="username">
          <input id="login-password" class="input" type="password" placeholder="${esc(t('password'))}" required autocomplete="current-password">
          <button class="btn btn-primary btn-block" type="submit" id="login-submit">${esc(t('login_btn'))}</button>
          <p class="login-error" id="login-error" role="alert"></p>
        </form>
      </div>
      <button class="icon-btn login-lang" onclick="toggleLangLogin()">🌐</button>
    </div>`;
  document.getElementById('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const errEl = document.getElementById('login-error');
    errEl.textContent = '';
    const submit = document.getElementById('login-submit');
    submit.disabled = true;
    try {
      const res = await api('/auth/login', { method: 'POST', body: { email: document.getElementById('login-email').value.trim(), password: document.getElementById('login-password').value } });
      NX.token = res.token;
      NX.user = res.user;
      saveState();
      renderShell();
    } catch (err) {
      errEl.textContent = NX.lang === 'fa' ? 'ورود ناموفق بود — ایمیل یا رمز عبور اشتباه است.' : 'Sign-in failed — check your credentials.';
    } finally {
      submit.disabled = false;
    }
  });
}

function toggleLangLogin() {
  NX.lang = NX.lang === 'fa' ? 'en' : 'fa';
  saveState();
  renderLogin();
}

function renderInvitePage() {
  const appEl = document.getElementById('app');
  document.documentElement.setAttribute('lang', NX.lang);
  document.documentElement.setAttribute('dir', NX.lang === 'fa' ? 'rtl' : 'ltr');
  appEl.innerHTML = viewInvite();
  document.getElementById('invite-accept-form').addEventListener('submit', async e => {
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
      <input id="palette-input" class="input palette-input" autocomplete="off" placeholder="${esc(t('search'))} — ${NX.lang === 'fa' ? 'نام صفحه' : 'page name'}…">
      <div class="palette-list" id="palette-list"></div>
    </div>`;
  el.querySelector('[data-close]').addEventListener('click', () => el.remove());
  document.body.appendChild(el);
  const input = el.querySelector('#palette-input');
  const list = el.querySelector('#palette-list');
  const renderMatches = q => {
    const query = q.trim().toLowerCase();
    const matches = ROUTES.filter(r => !query || t(r.hash.slice(1)).toLowerCase().includes(query) || r.hash.includes(query));
    list.innerHTML = matches.map(r => `<button class="palette-item" data-hash="${r.hash}">${icon(r.icon, 16)}<span>${esc(t(r.hash.slice(1)))}</span></button>`).join('') || `<div class="muted palette-empty">${esc(t('no_data'))}</div>`;
    list.querySelectorAll('.palette-item').forEach(btn => btn.addEventListener('click', () => { el.remove(); navigate(btn.dataset.hash); }));
  };
  input.addEventListener('input', e => renderMatches(e.target.value));
  input.addEventListener('keydown', e => { if (e.key === 'Escape') el.remove(); if (e.key === 'Enter') { const first = list.querySelector('.palette-item'); if (first) { el.remove(); navigate(first.dataset.hash); } } });
  renderMatches('');
  input.focus();
}

function openNotifications() { toast(NX.lang === 'fa' ? 'اعلان جدیدی نیست' : 'No new notifications'); }
function shortcutsModal() { modal(NX.lang === 'fa' ? 'میان‌برها' : 'Shortcuts', '<p class="shortcuts"><kbd>Ctrl/⌘ K</kbd> — ' + (NX.lang === 'fa' ? 'پالت دستورات' : 'command palette') + '<br><kbd>Ctrl/⌘ /</kbd> — ' + (NX.lang === 'fa' ? 'جستجو' : 'search') + '</p>', null, t('confirm')); }
function passwordModal() {
  const current = NX.user;
  if (!current) return;
  modal(t('password'), `<form id="pwd-form" class="form-grid"><label class="wide">${esc(t('password'))}<input id="pwd-new" type="password" minlength="8" required></label></form>`, async () => {
    try { await api(`/users/${current.id}/password`, { method: 'POST', body: { password: document.getElementById('pwd-new').value } }); toast(t('success')); }
    catch (err) { toast(err.message, 'danger'); }
  }, t('save'));
}

/* ---------------- Boot ---------------- */
function boot() {
  document.documentElement.setAttribute('data-theme', NX.theme);
  if (new URLSearchParams(window.location.search).get('invite')) { renderInvitePage(); return; }
  if (!NX.token) { renderLogin(); return; }
  api('/auth/me').then(u => { NX.user = u; renderShell(); }).catch(() => { localStorage.removeItem('nexa.token'); NX.token = null; renderLogin(); });
}

window.addEventListener('hashchange', () => { if (document.getElementById('page-content')) route(); });
document.addEventListener('keydown', e => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openCommandPalette(); }
  else if (mod && e.key === '/') { e.preventDefault(); openCommandPalette(); }
  else if (e.key === 'Escape') { document.querySelectorAll('.palette, .modal').forEach(el => el.remove()); }
});
document.addEventListener('DOMContentLoaded', boot);

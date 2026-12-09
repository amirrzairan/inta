/* Views: 12 pages. Router lives in app.js. All data from the live API. */
'use strict';

const PLATFORM_META = {
  instagram: { color: '#e1306c', label: 'Instagram' },
  telegram: { color: '#229ed9', label: 'Telegram' },
  whatsapp: { color: '#25d366', label: 'WhatsApp' },
  facebook: { color: '#1877f2', label: 'Facebook' },
  discord: { color: '#5865f2', label: 'Discord' },
  slack: { color: '#4a154b', label: 'Slack' },
  bale: { color: '#22c55e', label: 'Bale' },
  rubika: { color: '#8b5cf6', label: 'Rubika' },
  eitaa: { color: '#f97316', label: 'Eitaa' },
  soroush: { color: '#0ea5e9', label: 'Soroush' }
};
const STATUS_PILL = { connected: 'ok', ok: 'ok', active: 'ok', disconnected: 'bad', failed: 'bad', error: 'bad', pending: 'warn', scheduled: 'warn', draft: 'neutral', published: 'ok', open: 'warn', closed: 'neutral' };

function platformIcon(p) { return (typeof ICONS !== 'undefined' && ICONS[p]) ? p : 'message'; }
function convAvatar(name, platform, size) {
  const meta = PLATFORM_META[platform] || { color: '#64748b' };
  const big = size >= 48 ? ' conv-platform-lg' : '';
  return `<span class="conv-avatar">${avatarHtml(name, meta.color, size)}<span class="conv-platform${big}" style="background:${meta.color}" title="${esc(meta.label || platform || '')}">${icon(platformIcon(platform), big ? 12 : 10)}</span></span>`;
}

function platformPill(p) {
  const meta = PLATFORM_META[p] || { color: '#64748b', label: p || '?' };
  return `<span class="platform-pill"><span class="platform-dot" style="background:${meta.color}"></span>${esc(meta.label)}</span>`;
}
function statusPill(s) {
  const cls = STATUS_PILL[(s || '').toLowerCase()] || 'neutral';
  return `<span class="status-pill ${cls}">${esc(s || '—')}</span>`;
}
function avatarHtml(name, color, size = 40) {
  const initial = esc((name || '?').trim().charAt(0).toUpperCase() || '?');
  return `<span class="avatar" style="background:${esc(color || '#4f46e5')};width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px">${initial}</span>`;
}
function emptyState(iconName, text) {
  return `<div class="empty-state">${icon(iconName, 40)}<p>${esc(text)}</p></div>`;
}
function skeletonRows(cols, rows = 5) {
  return Array.from({ length: rows }, () => `<tr>${'<td><span class="skeleton-line"></span></td>'.repeat(cols)}</tr>`).join('');
}

/* ================================================================== */
/* Dashboard                                                           */
/* ================================================================== */
function viewDashboard() {
  return `
    <div class="kpi-grid" id="kpi-grid">${'<div class="kpi-card skeleton"></div>'.repeat(4)}</div>
    <div class="quick-actions" aria-label="${esc(t('quick_actions'))}">
      <button class="qa-btn" onclick="navigate('#studio')">${icon('studio', 17)}<span>${NX.lang === 'fa' ? 'پست جدید' : 'New post'}</span></button>
      <button class="qa-btn" onclick="navigate('#inbox')">${icon('inbox', 17)}<span>${NX.lang === 'fa' ? 'صندوق پیام' : 'Inbox'}</span></button>
      <button class="qa-btn" onclick="navigate('#accounts')">${icon('accounts', 17)}<span>${NX.lang === 'fa' ? 'افزودن کانال' : 'Add channel'}</span></button>
      <button class="qa-btn" onclick="navigate('#schedule')">${icon('schedule', 17)}<span>${NX.lang === 'fa' ? 'زمان‌بندی' : 'Schedule'}</span></button>
      <button class="qa-btn" onclick="navigate('#automations')">${icon('automations', 17)}<span>${NX.lang === 'fa' ? 'اتوماسیون' : 'Automation'}</span></button>
      <button class="qa-btn" onclick="navigate('#analytics')">${icon('analytics', 17)}<span>${NX.lang === 'fa' ? 'تحلیل عملکرد' : 'Analytics'}</span></button>
    </div>
    <div class="dash-strip" id="dash-strip" aria-label="${NX.lang === 'fa' ? 'خلاصهٔ امروز' : 'Today at a glance'}">
      <span class="dash-strip-title">${NX.lang === 'fa' ? 'خلاصهٔ امروز' : 'Today'}</span>
      <div class="dash-strip-items">
        <span class="dash-strip-item"><span class="strip-ic strip-green">${icon('check_circle', 14)}</span>${NX.lang === 'fa' ? 'منتشرشده' : 'Published'} <b id="dash-today-published">—</b></span>
        <span class="dash-strip-item"><span class="strip-ic strip-indigo">${icon('schedule', 14)}</span>${NX.lang === 'fa' ? 'در صف زمان‌بندی' : 'Scheduled'} <b id="dash-today-scheduled">—</b></span>
        <span class="dash-strip-item"><span class="strip-ic strip-amber">${icon('message', 14)}</span>${NX.lang === 'fa' ? 'پیام خوانده‌نشده' : 'Unread'} <b id="dash-today-unread">—</b></span>
        <span class="dash-strip-item"><span class="strip-ic strip-cyan">${icon('trending_up', 14)}</span>${NX.lang === 'fa' ? 'ریچ آخرین روز' : 'Last-day reach'} <b id="dash-today-reach">—</b></span>
      </div>
      <span class="dash-strip-side"><span class="muted dash-updated" id="dash-updated-at"></span>
        <button class="icon-btn dash-refresh" id="dash-refresh" onclick="refreshDashboard()" title="${NX.lang === 'fa' ? 'به‌روزرسانی داده‌ها' : 'Refresh data'}" aria-label="${NX.lang === 'fa' ? 'به‌روزرسانی' : 'Refresh'}">${icon('refresh', 16)}</button>
      </span>
    </div>
    <div id="dash-onboard"></div>
    <div class="dash-grid">
      <div class="card">
        <div class="card-header"><div class="card-title">${icon('analytics', 16)}<h3>${esc(t('reach_trend'))}</h3></div><a class="card-link" href="#analytics">${esc(t('analytics'))} ${icon('chevron_left', 14)}</a></div>
        <div class="chart-big" id="dash-chart">${esc(t('loading'))}</div>
        <div class="chart-foot" id="dash-chart-foot"></div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">${icon('accounts', 16)}<h3>${esc(t('channels_health'))}</h3></div><a class="card-link" href="#accounts">${esc(t('accounts'))} ${icon('chevron_left', 14)}</a></div>
        <div class="health-list" id="dash-accounts">${esc(t('loading'))}</div>
      </div>
    </div>
    <div class="dash-grid">
      <div class="card">
        <div class="card-header"><div class="card-title">${icon('activity', 16)}<h3>${esc(t('activity'))}</h3></div></div>
        <div class="activity-list" id="dash-activity">${esc(t('loading'))}</div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">${icon('studio', 16)}<h3>${esc(t('recent_posts'))}</h3></div><a class="card-link" href="#studio">${esc(t('studio'))} ${icon('chevron_left', 14)}</a></div>
        <div class="table-wrap"><table class="table table-dense" id="dash-posts"><thead><tr><th>${esc(t('title'))}</th><th>${esc(t('status'))}</th><th>${esc(t('day'))}</th></tr></thead><tbody>${skeletonRows(3, 4)}</tbody></table></div>
      </div>
    </div>`;
}

async function loadDashboard() {
  const [overviewR, activityR, analyticsR, postsR, accountsR] = await Promise.allSettled([
    api('/auth/overview'), api('/auth/activity'), api('/analytics'), api('/posts'), api('/accounts')
  ]);
  const overview = overviewR.status === 'fulfilled' ? overviewR.value : null;
  const activity = activityR.status === 'fulfilled' ? activityR.value : [];
  const analytics = analyticsR.status === 'fulfilled' ? analyticsR.value : { metrics: [], accounts: [] };
  const posts = postsR.status === 'fulfilled' ? postsR.value : [];
  const accounts = accountsR.status === 'fulfilled' ? accountsR.value : [];

  const metrics = (analytics.metrics || []).slice().reverse();
  const reachSeries = metrics.map(m => m.reach || 0);
  const engSeries = metrics.map(m => m.engagement || 0);
  const last7 = reachSeries.slice(-7).reduce((a, b) => a + b, 0);
  const prev7 = reachSeries.slice(-14, -7).reduce((a, b) => a + b, 0);
  const engLast7 = engSeries.slice(-7).reduce((a, b) => a + b, 0);
  const engPrev7 = engSeries.slice(-14, -7).reduce((a, b) => a + b, 0);
  const followersDelta = metrics.length > 1 ? metrics[metrics.length - 1].followers - metrics[0].followers : null;

  // Today at a glance
  const todayStr = new Date().toDateString();
  const publishedToday = posts.filter(p => p.status === 'published' && p.published_at && new Date(p.published_at).toDateString() === todayStr).length;
  const scheduledCount = posts.filter(p => p.status === 'scheduled').length;
  const lastDayReach = metrics.length ? (metrics[metrics.length - 1].reach || 0) : 0;
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('dash-today-published', nf(publishedToday));
  setTxt('dash-today-scheduled', nf(scheduledCount));
  setTxt('dash-today-unread', nf(overview ? (overview.unread_messages || 0) : 0));
  setTxt('dash-today-reach', compact(lastDayReach));
  const updatedEl = document.getElementById('dash-updated-at');
  if (updatedEl) updatedEl.textContent = (NX.lang === 'fa' ? 'به‌روزرسانی: ' : 'Updated: ') + new Date().toLocaleTimeString(NX.lang === 'fa' ? 'fa-IR' : 'en-GB', { hour: '2-digit', minute: '2-digit' });

  // Onboarding CTA when no channels are connected yet
  const onboardEl = document.getElementById('dash-onboard');
  if (onboardEl) {
    onboardEl.innerHTML = accounts.length ? '' : `
      <div class="onboard-card">
        <span class="onboard-rocket">${icon('rocket', 26)}</span>
        <div class="onboard-text">
          <h3>${NX.lang === 'fa' ? 'هنوز هیچ کانالی وصل نکرده‌اید' : 'No channels connected yet'}</h3>
          <p>${NX.lang === 'fa' ? 'از تلگرام شروع کنید؛ ARST توکن، هویت بات و وبهوک را مرحله‌به‌مرحله بررسی می‌کند.' : 'Start with Telegram; ARST verifies the token, bot identity, and webhook step by step.'}</p>
        </div>
        <div class="onboard-actions">
          <button class="btn btn-primary btn-sm" onclick="openTelegramWizard()">${icon('telegram', 15)} ${NX.lang === 'fa' ? 'اتصال تلگرام' : 'Connect Telegram'}</button>
          <button class="btn btn-ghost btn-sm onboard-ghost" onclick="navigate('#studio')">${icon('studio', 15)} ${NX.lang === 'fa' ? 'ساخت پست' : 'Create post'}</button>
        </div>
      </div>`;
  }

  const kpiEl = document.getElementById('kpi-grid');
  if (kpiEl && overview) {
    const cards = [
      { icon: 'team', tone: 'indigo', label: t('kpi_followers'), raw: overview.followers, fmt: 'compact', sub: `${nf(overview.accounts)} ${t('accounts')}`, delta: followersDelta, deltaRaw: followersDelta, spark: metrics.map(m => m.followers) },
      { icon: 'trending_up', tone: 'green', label: t('kpi_reach'), raw: overview.reach_30d, fmt: 'compact', sub: '30d', delta: pctDelta(last7, prev7), spark: reachSeries },
      { icon: 'spark', tone: 'amber', label: t('kpi_engagement'), raw: engLast7, fmt: 'compact', sub: NX.lang === 'fa' ? '۷ روز اخیر' : 'last 7d', delta: pctDelta(engLast7, engPrev7), spark: engSeries },
      { icon: 'message', tone: 'rose', label: t('kpi_messages'), raw: overview.unread_messages, fmt: 'nf', sub: `${nf(overview.open_conversations)} ${t('open')}` }
    ];
    kpiEl.innerHTML = cards.map(k => `
      <div class="kpi-card tone-${k.tone}">
        <div class="kpi-top"><span class="kpi-icon">${icon(k.icon, 18)}</span>${k.delta !== undefined ? deltaHtml(typeof k.delta === 'number' ? k.delta : null) : ''}</div>
        <div class="kpi-value" data-count="${k.raw || 0}" data-fmt="${k.fmt}">0</div>
        <div class="kpi-label">${esc(k.label)}</div>
        <div class="kpi-sub">${esc(k.sub)}</div>
        ${Array.isArray(k.spark) && k.spark.length >= 2 ? `<div class="kpi-spark">${sparkline(k.spark.slice(-14), 96, 26)}</div>` : ''}
      </div>`).join('');
    kpiEl.querySelectorAll('.kpi-value[data-count]').forEach(el => {
      animateNumber(el, Number(el.dataset.count), el.dataset.fmt === 'nf' ? nf : compact, 900);
    });
  } else if (kpiEl) {
    kpiEl.innerHTML = `<div class="card danger-card">${esc(t('error'))}</div>`;
  }

  const chartEl = document.getElementById('dash-chart');
  if (chartEl) {
    chartEl.innerHTML = areaChart(reachSeries.length ? reachSeries : [0, 0], 640, 168);
    const foot = document.getElementById('dash-chart-foot');
    if (foot) foot.innerHTML = `<span class="muted">${esc(t('reach'))}: <strong>${esc(compact(reachSeries.reduce((a, b) => a + b, 0)))}</strong></span>${sparkline(reachSeries, 150, 40)}`;
  }

  const accEl = document.getElementById('dash-accounts');
  if (accEl) {
    accEl.innerHTML = accounts.map(a => `
      <div class="health-item">${platformPill(a.platform)}
        <div class="health-meta"><div class="health-name">${esc(a.title)}</div><div class="health-handle">${esc(a.handle || '—')} · ${esc(compact(a.followers))} ${esc(t('followers'))}</div></div>
        ${statusPill(a.status)}
      </div>`).join('') || `<p class="muted">${esc(t('no_data'))}</p>`;
  }

  const actEl = document.getElementById('dash-activity');
  if (actEl) {
    actEl.innerHTML = (Array.isArray(activity) ? activity : []).slice(0, 12).map(l => `
      <div class="activity-item"><span class="dot dot-${esc(l.level)}"></span>
        <div class="activity-body"><div class="activity-action">${esc(l.action)}</div><div class="activity-detail">${esc(l.detail)}</div></div>
        <time>${esc(relTime(l.created_at))}</time>
      </div>`).join('') || `<p class="muted">${esc(t('no_activity'))}</p>`;
  }

  const postsBody = document.querySelector('#dash-posts tbody');
  if (postsBody) {
    postsBody.innerHTML = posts.slice(0, 6).map(p => `
      <tr><td class="cell-title">${esc(p.title || '(بدون عنوان)')}</td><td>${statusPill(p.status)}</td><td class="num">${esc(fmtDate(p.scheduled_at || p.published_at || p.created_at))}</td></tr>`).join('')
      || `<tr><td colspan="3" class="muted">${esc(t('no_data'))}</td></tr>`;
  }
}

async function refreshDashboard() {
  const btn = document.getElementById('dash-refresh');
  if (btn) btn.classList.add('spinning');
  try { await loadDashboard(); } finally { const b = document.getElementById('dash-refresh'); if (b) b.classList.remove('spinning'); }
}

/* ================================================================== */
/* Hub — command center                                                */
/* ================================================================== */
function viewHub() {
  return `
    <div class="hub-hero">
      <div class="hub-hero-text">
        <h2>${esc(t('hub'))}</h2>
        <p>${esc(t('hub_subtitle'))}</p>
      </div>
      <div class="hub-hero-actions">
        <button class="btn btn-primary" onclick="navigate('#studio')">${icon('plus', 16)} ${esc(t('publish_now'))}</button>
        <button class="btn btn-secondary" onclick="navigate('#inbox')">${icon('message', 16)} ${esc(t('inbox'))}</button>
      </div>
    </div>
    <div class="hub-section">${esc(t('operations'))}</div>
    <div class="hub-grid" id="hub-ops">${'<div class="hub-card skeleton"></div>'.repeat(3)}</div>
    <div class="hub-section">${esc(t('content'))}</div>
    <div class="hub-grid" id="hub-content">${'<div class="hub-card skeleton"></div>'.repeat(2)}</div>
    <div class="hub-section">${esc(t('system'))}</div>
    <div class="hub-grid" id="hub-system">${'<div class="hub-card skeleton"></div>'.repeat(2)}</div>`;
}

function hubCard({ iconName, tone, title, desc, metric, hash }) {
  return `<button class="hub-card" onclick="navigate('${esc(hash)}')">
    <span class="hub-icon tone-${tone}">${icon(iconName, 22)}</span>
    <span class="hub-body"><span class="hub-title">${esc(title)}</span><span class="hub-desc">${esc(desc)}</span></span>
    <span class="hub-metric">${esc(String(metric ?? '—'))}</span>
  </button>`;
}

async function loadHub() {
  const [overviewR, accountsR, automationsR, calendarR, postsR] = await Promise.allSettled([
    api('/auth/overview'), api('/accounts'), api('/automations'), api('/calendar'), api('/posts')
  ]);
  const overview = overviewR.status === 'fulfilled' ? overviewR.value : {};
  const accounts = accountsR.status === 'fulfilled' ? accountsR.value : [];
  const rules = automationsR.status === 'fulfilled' ? automationsR.value : [];
  const calendar = calendarR.status === 'fulfilled' ? calendarR.value : [];

  const connected = accounts.filter(a => a.status === 'connected').length;
  const totalHits = rules.reduce((a, r) => a + (r.hits || 0), 0);
  const upcoming = calendar.filter(c => c.status === 'scheduled').length;

  const ops = [
    { iconName: 'message', tone: 'indigo', title: t('inbox'), desc: NX.lang === 'fa' ? 'گفتگوهای خوانده‌نشده' : 'Unread conversations', metric: nf(overview.unread_messages ?? 0), hash: '#inbox' },
    { iconName: 'accounts', tone: 'green', title: t('accounts'), desc: NX.lang === 'fa' ? 'کانال‌های متصل' : 'Connected channels', metric: `${connected}/${accounts.length}`, hash: '#accounts' },
    { iconName: 'team', tone: 'amber', title: t('team'), desc: NX.lang === 'fa' ? 'اعضای فعال تیم' : 'Active team members', metric: nf(overview.users ?? 0), hash: '#team' }
  ];
  const content = [
    { iconName: 'schedule', tone: 'indigo', title: t('schedule'), desc: NX.lang === 'fa' ? 'پست‌های زمان‌بندی‌شده' : 'Scheduled posts', metric: nf(upcoming), hash: '#schedule' },
    { iconName: 'automations', tone: 'green', title: t('automations'), desc: NX.lang === 'fa' ? 'مجموع اجرای قوانین' : 'Total rule hits', metric: nf(totalHits), hash: '#automations' }
  ];
  const system = [
    { iconName: 'shield', tone: 'green', title: t('api_status'), desc: NX.lang === 'fa' ? 'سلامت سرویس و دیتابیس' : 'Service and database health', metric: t('operational'), hash: '#settings' },
    { iconName: 'settings', tone: 'amber', title: t('settings'), desc: NX.lang === 'fa' ? 'هوش مصنوعی، کلیدها و ذخیره‌سازی' : 'AI, keys and storage', metric: `v${APP_VERSION}`, hash: '#settings' }
  ];
  const set = (id, items) => { const el = document.getElementById(id); if (el) el.innerHTML = items.map(hubCard).join(''); };
  set('hub-ops', ops); set('hub-content', content); set('hub-system', system);
}

/* ================================================================== */
/* Inbox — 3-pane                                                      */
/* ================================================================== */
function viewInbox() {
  return `
    <div class="inbox-wrap">
      <aside class="inbox-pane inbox-list-pane">
        <div class="inbox-tools">
          <div class="inbox-search">${icon('search', 15)}<input id="conv-search" type="text" placeholder="${esc(t('search'))}…" autocomplete="off"></div>
          <div class="filter-chips" id="conv-filters">
            <button class="chip active" data-filter="all">${esc(t('all'))}</button>
            <button class="chip" data-filter="unread">${esc(t('unread'))}</button>
            <button class="chip" data-filter="open">${esc(t('open'))}</button>
            <button class="chip" data-filter="pending">${esc(t('pending'))}</button>
            <button class="chip" data-filter="closed">${esc(t('closed'))}</button>
            <button class="chip" data-filter="subscriber">${esc(t('subscribers'))}</button>
          </div>
        </div>
        <div class="conv-list" id="conv-list"><div class="list-loading">${esc(t('loading'))}</div></div>
      </aside>
      <section class="inbox-pane inbox-chat-pane">
        <div class="chat-head" id="chat-head">
          <div class="chat-head-meta"><span class="chat-title" id="conv-title">—</span><span id="conv-status"></span><span id="conv-platform" class="chat-platform"></span></div>
          <div class="chat-head-actions" id="conv-status-actions"></div>
        </div>
        <div class="chat-messages" id="chat-messages"><div class="empty-state">${icon('message', 40)}<p>${esc(t('select_conversation'))}</p></div></div>
        <div class="quick-chips" id="quick-chips"></div>
        <form class="reply-bar" id="reply-form">
          <input type="text" id="reply-input" placeholder="${esc(t('reply'))}" autocomplete="off" maxlength="4000">
          <button type="submit" class="btn btn-primary">${icon('send', 16)} ${esc(t('send'))}</button>
        </form>
      </section>
      <aside class="inbox-pane inbox-contact-pane" id="contact-pane">
        <div class="contact-empty">${icon('profile', 40)}<p class="muted">${esc(t('contact_info'))}</p></div>
      </aside>
    </div>`;
}

window._inboxFilter = 'all';
window._inboxQuery = '';
window._allConversations = [];

async function loadConversations() {
  const listEl = document.getElementById('conv-list');
  if (!listEl) return;
  try {
    const data = await api('/inbox/conversations');
    window._allConversations = data || [];
    renderConversationList();
    if (!window.currentConvId && window._allConversations[0]) openConversation(window._allConversations[0].id);
  } catch (err) {
    listEl.innerHTML = `<p class="list-error">${esc(err.message)}</p>`;
  }
}

function renderConversationList() {
  const listEl = document.getElementById('conv-list');
  if (!listEl) return;
  const q = (window._inboxQuery || '').trim().toLowerCase();
  const filter = window._inboxFilter || 'all';
  const items = (window._allConversations || []).filter(c => {
    if (filter === 'unread' && !(c.unread > 0)) return false;
    if (filter === 'subscriber' && !(((c.contact && c.contact.tags) || []).includes('subscriber'))) return false;
    if (filter !== 'all' && filter !== 'unread' && filter !== 'subscriber' && c.status !== filter) return false;
    if (q) {
      const hay = `${c.contact?.name || ''} ${c.contact?.username || ''} ${c.last_snippet || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  listEl.innerHTML = items.map(c => `
    <button class="conv-item ${c.unread > 0 ? 'unread' : ''} ${window.currentConvId === c.id ? 'active' : ''}" onclick="openConversation(${c.id})">
      ${convAvatar(c.contact?.name || c.contact?.username, c.account?.platform, 38)}
      <span class="conv-meta"><span class="conv-name-row"><span class="conv-name">${esc(c.contact?.name || c.contact?.username || '?')}</span><time>${esc(relTime(c.last_message_at))}</time></span>
        <span class="conv-snippet">${esc(c.last_snippet || '')}</span></span>
      ${c.unread > 0 ? `<span class="unread-badge">${nf(c.unread)}</span>` : ''}
    </button>`).join('') || `<div class="empty-state small">${icon('inbox', 32)}<p>${esc(t('no_data'))}</p></div>`;
}

async function loadQuickChips() {
  const host = document.getElementById('quick-chips');
  if (!host) return;
  try {
    const rules = (await api('/automations')).filter(r => r.active && (r.reply || '').trim());
    window._quickRules = rules;
    host.innerHTML = rules.length
      ? `<span class="quick-chips-label">${esc(t('quick_replies'))}</span>` + rules.slice(0, 10).map(r => `<button type="button" class="quick-chip" onclick="quickReply(${r.id})" title="${esc((r.reply || '').slice(0, 80))}">${esc(r.name)}</button>`).join('')
      : '';
  } catch { host.innerHTML = ''; }
}

async function quickReply(ruleId) {
  const rule = (window._quickRules || []).find(r => r.id === ruleId);
  if (!rule || !window.currentConvId) return;
  try {
    const res = await api(`/inbox/conversations/${window.currentConvId}/reply`, { method: 'POST', body: { body: rule.reply, buttons: rule.keyboard || [] } });
    toast(res.ok ? t('success') : String(res.detail || t('failed')), res.ok ? 'success' : 'warning');
    openConversation(window.currentConvId);
  } catch (err) { toast(err.message, 'danger'); }
}

async function openConversation(id) {
  window.currentConvId = id;
  renderConversationList();
  loadQuickChips();
  try {
    const data = await api(`/inbox/conversations/${id}`);
    const contact = data.contact || {};
    document.getElementById('conv-title').textContent = contact.name || contact.username || '—';
    const statusEl = document.getElementById('conv-status');
    if (statusEl) statusEl.innerHTML = statusPill(data.status);
    const platEl = document.getElementById('conv-platform');
    if (platEl) platEl.innerHTML = data.account ? platformPill(data.account.platform) : '';
    const actionsEl = document.getElementById('conv-status-actions');
    if (actionsEl) {
      actionsEl.innerHTML = `
        <button class="btn btn-secondary btn-sm" onclick="setConversationStatus(${id}, 'open')">${esc(t('mark_open'))}</button>
        <button class="btn btn-secondary btn-sm" onclick="setConversationStatus(${id}, 'pending')">${esc(t('mark_pending'))}</button>
        <button class="btn btn-secondary btn-sm" onclick="setConversationStatus(${id}, 'closed')">${esc(t('mark_closed'))}</button>`;
    }
    const box = document.getElementById('chat-messages');
    box.innerHTML = (data.messages || []).map(m => `
      <div class="message ${m.direction === 'out' ? 'out' : 'in'}">
        <div class="message-author">${esc(m.author)} · ${esc(relTime(m.created_at))}</div>
        <div class="message-body">${esc(m.body)}</div>
        ${msgButtonsHtml(m.meta && m.meta.buttons)}
      </div>`).join('') || `<p class="muted center">${esc(t('no_data'))}</p>`;
    box.scrollTop = box.scrollHeight;
    const pane = document.getElementById('contact-pane');
    if (pane) {
      pane.innerHTML = `
        <div class="contact-head">${convAvatar(contact.name, data.account?.platform, 64)}
          <div class="contact-name">${esc(contact.name || '—')}</div>
          <div class="contact-handle">${ICONS.at ? icon('at', 13) : ''} @${esc(contact.username || '—')}</div>
          ${data.account ? platformPill(data.account.platform) : ''}
          ${(contact.tags || []).includes('subscriber') ? `<span class="subscriber-pill">${icon('check_circle', 12)} ${esc(t('subscriber'))}</span>` : ''}
        </div>
        <div class="contact-stats">
          <div class="contact-stat"><span class="contact-stat-value">${nf((data.messages || []).length)}</span><span class="contact-stat-label">${esc(t('messages_count'))}</span></div>
          <div class="contact-stat"><span class="contact-stat-value">${esc(t(data.status === 'closed' ? 'closed' : data.status === 'pending' ? 'pending' : 'open'))}</span><span class="contact-stat-label">${esc(t('status'))}</span></div>
        </div>
        <div class="contact-section-title">${esc(t('account'))}</div>
        <div class="contact-account">${esc(data.account?.title || '—')}</div>`;
    }
    loadConversations();
  } catch (err) {
    toast(err.message, 'danger');
  }
}

async function setConversationStatus(id, status) {
  try {
    await api(`/inbox/conversations/${id}/status`, { method: 'POST', body: { status } });
    toast(t('success'));
    openConversation(id);
  } catch (err) { toast(err.message, 'danger'); }
}

async function sendReplyFromForm(e) {
  e.preventDefault();
  const input = document.getElementById('reply-input');
  if (!input || !input.value.trim() || !window.currentConvId) return;
  const body = input.value.trim();
  input.value = '';
  try {
    const res = await api(`/inbox/conversations/${window.currentConvId}/reply`, { method: 'POST', body: { body } });
    toast(res.ok ? t('success') : String(res.detail || t('failed')), res.ok ? 'success' : 'warning');
    openConversation(window.currentConvId);
  } catch (err) { toast(err.message, 'danger'); }
}

/* ================================================================== */
/* Accounts                                                            */
/* ================================================================== */
const CONNECTABLE = [
  { p: 'telegram', mode: 'official' }, { p: 'whatsapp', mode: 'official' }, { p: 'instagram', mode: 'official' }, { p: 'facebook', mode: 'official' },
  { p: 'discord', mode: 'official' }, { p: 'slack', mode: 'official' },
  { p: 'bale', mode: 'bridge' }, { p: 'rubika', mode: 'bridge' }, { p: 'eitaa', mode: 'bridge' }, { p: 'soroush', mode: 'bridge' }
];
function viewAccounts() {
  const fa = NX.lang === 'fa';
  const isAdmin = ['owner', 'admin'].includes(NX.user?.role);
  const otherConnections = CONNECTABLE.filter(item => item.p !== 'telegram').map(({ p, mode }) => {
    const meta = PLATFORM_META[p];
    const ic = ['bale','rubika','eitaa','soroush'].includes(p) ? 'message' : p;
    return `<button class="channel-choice" onclick="openGuideModal('${p}')" type="button"><span style="--channel-color:${meta.color}">${icon(ic, 18)}</span><div><b>${esc(meta.label)}</b><small>${mode === 'official' ? (fa ? 'اتصال رسمی' : 'Official API') : 'Bridge'}</small></div>${icon('chevron_left', 14)}</button>`;
  }).join('');
  return `
    <section class="channels-hero">
      <div><span class="channels-kicker">${icon('accounts', 14)} ${fa ? 'مرکز اتصال' : 'Connection center'}</span><h1>${fa ? 'کانال‌ها را ساده و مطمئن وصل کنید' : 'Connect channels with confidence'}</h1><p>${fa ? 'از تلگرام شروع کنید؛ ARST توکن، هویت بات، وبهوک و تحویل پیام را مرحله‌به‌مرحله بررسی می‌کند.' : 'Start with Telegram. ARST verifies identity, webhook delivery, and real message sending step by step.'}</p></div>
      <button class="btn btn-primary btn-lg" type="button" onclick="openTelegramWizard()" ${!isAdmin ? 'disabled' : ''}>${icon('telegram', 17)} ${fa ? 'اتصال تلگرام' : 'Connect Telegram'}</button>
    </section>
    <div class="kpi-grid kpi-4" id="accounts-kpis">${'<div class="kpi-card skeleton"></div>'.repeat(4)}</div>
    <section class="connection-layout">
      <article class="telegram-feature-card">
        <div class="telegram-feature-icon">${icon('telegram', 28)}</div><div><span>${fa ? 'پیشنهاد برای شروع' : 'Recommended first'}</span><h2>Telegram Bot API</h2><p>${fa ? 'فقط توکن BotFather را وارد کنید. نام بات خودکار خوانده می‌شود و در صورت آماده‌بودن HTTPS، وبهوک همان لحظه فعال خواهد شد.' : 'Paste a BotFather token. Bot identity is read automatically and the webhook is enabled when HTTPS is ready.'}</p><ul><li>${icon('check',12)} ${fa ? 'توکن رمزنگاری‌شده' : 'Encrypted token'}</li><li>${icon('check',12)} ${fa ? 'پیام ورودی به اینباکس' : 'Inbox delivery'}</li><li>${icon('check',12)} ${fa ? 'تست ارسال واقعی' : 'Real send test'}</li></ul></div><button class="btn btn-primary" onclick="openTelegramWizard()" ${!isAdmin ? 'disabled' : ''}>${fa ? 'شروع راه‌اندازی' : 'Start setup'} ${icon('chevron_left',14)}</button>
      </article>
      <article class="other-channels-card card"><div class="card-header"><div class="card-title">${icon('grid-3',16)}<h3>${fa ? 'سایر پیام‌رسان‌ها' : 'Other channels'}</h3></div><small>${fa ? 'راهنمای مخصوص هر سرویس' : 'Platform-specific guides'}</small></div><div class="channel-choice-grid">${otherConnections}</div></article>
    </section>
    <section class="connected-channels card">
      <div class="card-header"><div class="card-title">${icon('check_circle',16)}<h3>${fa ? 'اتصال‌های فضای کاری' : 'Workspace connections'}</h3><span class="channel-count" id="channel-count">…</span></div><button class="btn btn-secondary btn-sm" onclick="openAccountModal('whatsapp')" ${!isAdmin ? 'disabled' : ''}>${icon('plus',14)} ${fa ? 'اتصال سرویس دیگر' : 'Other service'}</button></div>
      <div class="channel-list" id="accounts-list">${'<div class="channel-row skeleton"></div>'.repeat(3)}</div>
    </section>`;
}

async function loadAccounts() {
  const kpisEl = document.getElementById('accounts-kpis');
  const list = document.getElementById('accounts-list');
  try {
    const data = await api('/accounts');
    window._accountsCache = data;
    const connected = data.filter(account => account.status === 'connected').length;
    const pending = data.filter(account => account.status === 'pending').length;
    const needsAttention = data.filter(account => account.status === 'error').length;
    if (kpisEl) {
      const cards = [
        { label: NX.lang === 'fa' ? 'کل اتصال‌ها' : 'Connections', value: nf(data.length), icon: 'accounts', tone: 'indigo' },
        { label: NX.lang === 'fa' ? 'کاملاً آماده' : 'Ready', value: nf(connected), icon: 'check_circle', tone: 'green' },
        { label: NX.lang === 'fa' ? 'در حال تکمیل' : 'Pending', value: nf(pending), icon: 'clock', tone: 'amber' },
        { label: NX.lang === 'fa' ? 'نیازمند بررسی' : 'Needs attention', value: nf(needsAttention), icon: 'alert', tone: 'rose' }
      ];
      kpisEl.innerHTML = cards.map(card => `<div class="kpi-card tone-${card.tone}"><div class="kpi-top"><span class="kpi-icon">${icon(card.icon,18)}</span></div><div class="kpi-value">${esc(card.value)}</div><div class="kpi-label">${esc(card.label)}</div></div>`).join('');
    }
    const count = document.getElementById('channel-count'); if (count) count.textContent = nf(data.length);
    if (list) {
      list.innerHTML = data.map(account => {
        const meta = PLATFORM_META[account.platform] || { label: account.platform, color: '#64748b' };
        const ic = ['bale','rubika','eitaa','soroush'].includes(account.platform) ? 'message' : account.platform;
        const telegram = account.platform === 'telegram';
        const statusText = account.status === 'connected' ? (NX.lang === 'fa' ? 'آماده' : 'Ready') : account.status === 'pending' ? (NX.lang === 'fa' ? 'نیازمند تکمیل' : 'Setup pending') : (NX.lang === 'fa' ? 'خطای اتصال' : 'Connection error');
        return `<article class="channel-row ${account.status}">
          <span class="channel-row-icon" style="--channel-color:${meta.color}">${icon(ic,20)}</span>
          <div class="channel-row-main"><div><b>${esc(account.title)}</b><span>${esc(account.handle || meta.label)}</span></div><small>${account.mode === 'bridge' ? 'Bridge' : (NX.lang === 'fa' ? 'API رسمی' : 'Official API')} · ${account.external_id ? esc(account.external_id) : (telegram ? (NX.lang === 'fa' ? 'بدون مقصد پیش‌فرض' : 'No default destination') : '—')}</small></div>
          <span class="channel-health ${account.status}"><i></i>${esc(statusText)}</span>
          <div class="channel-row-actions">
            ${telegram ? `<button class="btn btn-primary btn-sm" onclick="openTelegramBotSettings(${account.id})">${icon('settings',13)} ${NX.lang === 'fa' ? 'تنظیمات ربات' : 'Bot settings'}</button><button class="btn btn-secondary btn-sm" onclick="openTelegramTest(${account.id})">${icon('send',13)} ${NX.lang === 'fa' ? 'تست ارسال' : 'Send test'}</button><button class="btn btn-ghost btn-sm" onclick="checkTelegramSetup(${account.id})">${icon('refresh',13)} ${NX.lang === 'fa' ? 'بررسی' : 'Check'}</button>${account.status !== 'connected' ? `<button class="btn btn-ghost btn-sm" onclick="activateTelegramWebhook(${account.id})">${icon('zap',13)} ${NX.lang === 'fa' ? 'فعال‌سازی وبهوک' : 'Enable webhook'}</button>` : ''}` : `<button class="btn btn-secondary btn-sm" onclick="testAccount(${account.id}, '${account.platform}')">${icon('refresh',13)} ${NX.lang === 'fa' ? 'آزمون اتصال' : 'Test'}</button>`}
            <button class="icon-btn" onclick="openEditAccountModal(${account.id})" title="${NX.lang === 'fa' ? 'ویرایش' : 'Edit'}">${icon('edit',15)}</button><button class="icon-btn danger-text" onclick="deleteAccount(${account.id})" title="${esc(t('remove'))}">${icon('trash',15)}</button>
          </div>
        </article>`;
      }).join('') || `<div class="channels-empty"><span>${icon('accounts',34)}</span><h3>${NX.lang === 'fa' ? 'هنوز کانالی متصل نیست' : 'No channel connected yet'}</h3><p>${NX.lang === 'fa' ? 'برای شروع، بات تلگرام را در چند مرحلهٔ کوتاه وصل کنید.' : 'Start by connecting a Telegram bot in a few clear steps.'}</p><button class="btn btn-primary" onclick="openTelegramWizard()">${icon('telegram',15)} ${NX.lang === 'fa' ? 'اتصال تلگرام' : 'Connect Telegram'}</button></div>`;
    }
  } catch (err) {
    if (list) list.innerHTML = `<div class="channels-empty danger-text">${icon('alert',30)}<p>${esc(err.message)}</p></div>`;
  }
  maybeOpenRequestedConnector();
}

function openAccountModal(initialPlatform = 'whatsapp') {
  if (initialPlatform === 'telegram') return openTelegramWizard();
  const fa = NX.lang === 'fa';
  const dialog = modal(fa ? 'اتصال کانال جدید' : 'Connect a new channel', `
    <div class="connector-intro">
      <div class="connector-intro-icon">${icon('accounts', 20)}</div>
      <div><strong>${fa ? 'کانال را به فضای کاری ARST متصل کنید' : 'Connect a channel to your ARST workspace'}</strong><p>${fa ? 'اطلاعات اتصال رمزنگاری می‌شود و توکن‌ها بعد از ذخیره دوباره نمایش داده نخواهند شد.' : 'Connection data is encrypted and stored tokens are never displayed again.'}</p></div>
    </div>
    <form id="account-form" class="form-grid connector-form">
      <div class="form-section wide"><span class="form-section-number">۱</span><span><b>${fa ? 'پلتفرم و روش اتصال' : 'Platform & connection method'}</b><small>${fa ? 'ابتدا سرویس مقصد را انتخاب کنید.' : 'Choose the destination service first.'}</small></span></div>
      <label><span>${fa ? 'پلتفرم' : 'Platform'} <em>*</em></span><select class="input" id="acc-platform" required onchange="syncAccountForm()"><optgroup label="${fa ? 'سرویس‌های جهانی' : 'International'}"><option value="whatsapp">WhatsApp</option><option value="instagram">Instagram</option><option value="facebook">Facebook</option><option value="discord">Discord</option><option value="slack">Slack</option></optgroup><optgroup label="${fa ? 'پیام‌رسان‌های ایرانی (Bridge)' : 'Iranian messengers (Bridge)'}"><option value="bale">Bale</option><option value="rubika">Rubika</option><option value="eitaa">Eitaa</option><option value="soroush">Soroush</option></optgroup></select></label>
      <label><span>${fa ? 'روش اتصال' : 'Connection mode'}</span><select class="input" id="acc-mode" disabled><option value="official">${fa ? 'API رسمی' : 'Official API'}</option><option value="bridge">Bridge</option></select></label>
      <div class="connection-summary wide" id="connection-summary" aria-live="polite"></div>

      <div class="form-section wide"><span class="form-section-number">۲</span><span><b>${fa ? 'مشخصات کانال' : 'Channel identity'}</b><small>${fa ? 'نامی انتخاب کنید که برای اعضای تیم واضح باشد.' : 'Use a name your whole team will recognize.'}</small></span></div>
      <label><span>${esc(t('title'))} <em>*</em></span><input class="input" id="acc-title" required maxlength="160" placeholder="${fa ? 'مثلاً کانال فروش' : 'e.g. Sales channel'}"></label>
      <label><span>${esc(t('handle'))}</span><input class="input ltr-field" id="acc-handle" maxlength="160" placeholder="@handle" spellcheck="false"></label>
      <label class="wide"><span>${fa ? 'شناسه کانال' : 'External ID'} <em>*</em></span><input class="input ltr-field" id="acc-ext" maxlength="255" placeholder="chat_id / channel_id" required></label>
      <p class="field-help wide" id="external-id-help">${fa ? 'شناسه را از تنظیمات پلتفرم یا راهنمای اتصال همان سرویس بردارید.' : 'Copy this identifier from the platform settings or its connection guide.'}</p>

      <div class="form-section wide"><span class="form-section-number">۳</span><span><b>${fa ? 'اعتبارنامهٔ امن' : 'Secure credentials'}</b><small id="credential-section-help">${fa ? 'توکن API رسمی سرویس را وارد کنید.' : 'Enter the platform official API token.'}</small></span></div>
      <label class="wide official-field"><span>${fa ? 'توکن دسترسی' : 'Access token'} <em>*</em></span><div class="secret-input"><input class="input ltr-field" id="acc-token" type="password" autocomplete="new-password" spellcheck="false" placeholder="••••••••••••••••" required><button type="button" class="secret-toggle" data-secret-toggle="acc-token" aria-label="${fa ? 'نمایش توکن' : 'Show token'}">${icon('eye', 15)}</button></div></label>
      <label class="bridge-field"><span>Bridge URL <em>*</em></span><input class="input ltr-field" id="acc-bridge-url" type="url" placeholder="http://127.0.0.1:9099" spellcheck="false"></label>
      <label class="bridge-field"><span>Bridge Token <em>*</em></span><div class="secret-input"><input class="input ltr-field" id="acc-bridge-token" type="password" autocomplete="new-password" spellcheck="false" placeholder="••••••••••••••••"><button type="button" class="secret-toggle" data-secret-toggle="acc-bridge-token" aria-label="${fa ? 'نمایش توکن' : 'Show token'}">${icon('eye', 15)}</button></div></label>
      <p class="secure-note wide">${icon('shield', 15)} <span>${fa ? 'توکن‌ها پیش از ذخیره رمزنگاری می‌شوند. ARST هیچ توکنی را در رابط کاربری بازخوانی نمی‌کند.' : 'Tokens are encrypted before storage. ARST never reads stored tokens back into the UI.'}</span></p>
    </form>`, async (values) => {
    const payload = {
      platform: values['acc-platform'],
      mode: values['acc-mode'],
      title: values['acc-title'],
      handle: values['acc-handle'],
      external_id: values['acc-ext'],
      access_token: values['acc-token'],
      bridge_url: values['acc-bridge-url'],
      bridge_token: values['acc-bridge-token'],
      meta: {}
    };
    try { await api('/accounts', { method: 'POST', body: payload }); toast(fa ? 'کانال با موفقیت اضافه شد' : 'Channel connected'); loadAccounts(); }
    catch (err) { toast(err.message, 'danger'); }
  }, fa ? 'ذخیره و اتصال' : 'Save & connect', { wide: true });

  if (initialPlatform && CONNECTABLE.some(item => item.p === initialPlatform)) {
    const select = dialog.querySelector('#acc-platform');
    if (select) select.value = initialPlatform;
  }
  dialog.querySelectorAll('[data-secret-toggle]').forEach(button => button.addEventListener('click', () => {
    const input = dialog.querySelector(`#${button.dataset.secretToggle}`);
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    button.classList.toggle('active', input.type === 'text');
  }));
  syncAccountForm();
  return dialog;
}

function syncAccountForm() {
  const platform = document.getElementById('acc-platform')?.value || 'whatsapp';
  const iranian = ['bale', 'rubika', 'eitaa', 'soroush'].includes(platform);
  const mode = document.getElementById('acc-mode');
  if (mode) mode.value = iranian ? 'bridge' : 'official';

  document.querySelectorAll('.official-field').forEach(el => el.classList.toggle('hidden', iranian));
  document.querySelectorAll('.bridge-field').forEach(el => el.classList.toggle('hidden', !iranian));
  const officialToken = document.getElementById('acc-token');
  const bridgeUrl = document.getElementById('acc-bridge-url');
  const bridgeToken = document.getElementById('acc-bridge-token');
  if (officialToken) officialToken.required = !iranian;
  if (bridgeUrl) bridgeUrl.required = iranian;
  if (bridgeToken) bridgeToken.required = iranian;

  const hints = {
    instagram: ['ig-user-id (17841400000000000)', 'شناسه عددی حساب حرفه‌ای Instagram Graph API'],
    whatsapp: ['phone_number_id', 'شناسه شماره تلفن در Meta Business'],
    telegram: ['chat_id یا @channel', 'شناسه عددی گفتگو یا نام کاربری کانال'],
    facebook: ['page_id', 'شناسه عددی صفحه Facebook'],
    discord: ['channel_id', 'شناسه کانال با Developer Mode'],
    slack: ['C0123456789', 'شناسه کانال Slack'],
    bale: ['chat_id', 'شناسه مقصد در Bridge بله'],
    rubika: ['chat_id', 'شناسه مقصد در Bridge روبیکا'],
    eitaa: ['chat_id', 'شناسه مقصد در Bridge ایتا'],
    soroush: ['chat_id', 'شناسه مقصد در Bridge سروش']
  };
  const ext = document.getElementById('acc-ext');
  const help = document.getElementById('external-id-help');
  if (ext) ext.placeholder = hints[platform]?.[0] || 'external id';
  if (help) help.textContent = NX.lang === 'fa' ? (hints[platform]?.[1] || 'شناسه مقصد') : `Destination identifier for ${PLATFORM_META[platform]?.label || platform}`;

  const meta = PLATFORM_META[platform] || { label: platform, color: '#64748b' };
  const summary = document.getElementById('connection-summary');
  if (summary) summary.innerHTML = `<span class="connection-platform" style="--platform:${esc(meta.color)}"><i></i>${esc(meta.label)}</span><span>${iranian ? (NX.lang === 'fa' ? 'اتصال از طریق Bridge تحت کنترل شما' : 'Connection through your managed Bridge') : (NX.lang === 'fa' ? 'اتصال مستقیم با API رسمی پلتفرم' : 'Direct connection through the official API')}</span><b>${iranian ? 'Bridge' : (NX.lang === 'fa' ? 'رسمی' : 'Official')}</b>`;
  const credentialHelp = document.getElementById('credential-section-help');
  if (credentialHelp) credentialHelp.textContent = iranian ? (NX.lang === 'fa' ? 'آدرس و توکن سرویس Bridge خودتان را وارد کنید.' : 'Enter your own Bridge service URL and token.') : (NX.lang === 'fa' ? 'توکن API رسمی سرویس را وارد کنید.' : 'Enter the platform official API token.');
}

function maybeOpenRequestedConnector() {
  const params = new URLSearchParams(window.location.search);
  const platform = params.get('connect');
  if (!platform || !CONNECTABLE.some(item => item.p === platform) || document.querySelector('.modal')) return;
  params.delete('connect');
  const query = params.toString();
  history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash || '#accounts'}`);
  setTimeout(() => openAccountModal(platform), 0);
}

async function openEditAccountModal(id) {
  let account = null;
  try {
    const data = await api('/accounts');
    account = (data || []).find(a => String(a.id) === String(id)) || null;
  } catch (err) { toast(err.message, 'danger'); return; }
  if (!account) { toast(NX.lang === 'fa' ? 'کانال پیدا نشد' : 'Channel not found', 'warning'); return; }

  const fa = NX.lang === 'fa';
  const isBridge = account.mode === 'bridge';
  const blankHint = fa ? 'خالی بگذارید تا مقدار فعلی حفظ شود' : 'Leave blank to keep the current value';
  const meta = PLATFORM_META[account.platform] || { label: account.platform, color: '#64748b' };
  const dialog = modal(fa ? 'ویرایش اتصال کانال' : 'Edit channel connection', `
    <div class="connector-intro">
      <div class="connector-intro-icon" style="color:${esc(meta.color)}">${icon(['bale','rubika','eitaa','soroush'].includes(account.platform) ? 'message' : account.platform, 20)}</div>
      <div><strong>${esc(account.title || meta.label)}</strong><p>${esc(meta.label)} · ${isBridge ? 'Bridge' : (fa ? 'API رسمی' : 'Official API')} · ${fa ? 'پلتفرم و روش اتصال برای محافظت از داده قابل تغییر نیست.' : 'Platform and mode are locked to protect connection data.'}</p></div>
    </div>
    <form id="account-edit-form" class="form-grid connector-form">
      <div class="form-section wide"><span class="form-section-number">۱</span><span><b>${fa ? 'مشخصات اتصال' : 'Connection identity'}</b><small>${fa ? 'نام نمایشی و شناسه مقصد را به‌روزرسانی کنید.' : 'Update the display name and destination identifier.'}</small></span></div>
      <label><span>${fa ? 'پلتفرم' : 'Platform'}</span><input class="input" id="edit-platform" value="${esc(meta.label)}" disabled></label>
      <label><span>${fa ? 'روش اتصال' : 'Mode'}</span><input class="input" value="${esc(isBridge ? 'Bridge' : (fa ? 'API رسمی' : 'Official API'))}" disabled></label>
      <label><span>${esc(t('title'))} <em>*</em></span><input class="input" id="edit-title" value="${esc(account.title || '')}" maxlength="160" required></label>
      <label><span>${esc(t('handle'))}</span><input class="input ltr-field" id="edit-handle" value="${esc(account.handle || '')}" maxlength="160" placeholder="@handle"></label>
      <label class="wide"><span>${fa ? 'شناسه کانال' : 'External ID'}</span><input class="input ltr-field" id="edit-ext" value="${esc(account.external_id || '')}" maxlength="255" placeholder="ig-user-id / chat_id / channel_id"></label>

      <div class="form-section wide"><span class="form-section-number">۲</span><span><b>${fa ? 'اعتبارنامه‌ها' : 'Credentials'}</b><small>${blankHint}</small></span></div>
      ${!isBridge ? `<label class="wide"><span>${fa ? 'توکن دسترسی' : 'Access token'} ${account.has_access_token ? '<i class="saved-badge">✓ ' + (fa ? 'ذخیره شده' : 'Saved') + '</i>' : ''}</span><div class="secret-input"><input class="input ltr-field" id="edit-token" type="password" autocomplete="new-password" placeholder="${esc(blankHint)}"><button type="button" class="secret-toggle" data-secret-toggle="edit-token" aria-label="${fa ? 'نمایش توکن' : 'Show token'}">${icon('eye', 15)}</button></div></label>` : '<input id="edit-token" type="hidden" value="">'}
      ${isBridge ? `<label><span>Bridge URL <em>*</em></span><input class="input ltr-field" id="edit-bridge-url" type="url" value="${esc(account.bridge_url || '')}" placeholder="http://127.0.0.1:9099" required></label><label><span>Bridge Token ${account.has_bridge_token ? '<i class="saved-badge">✓ ' + (fa ? 'ذخیره شده' : 'Saved') + '</i>' : ''}</span><div class="secret-input"><input class="input ltr-field" id="edit-bridge-token" type="password" autocomplete="new-password" placeholder="${esc(blankHint)}"><button type="button" class="secret-toggle" data-secret-toggle="edit-bridge-token" aria-label="${fa ? 'نمایش توکن' : 'Show token'}">${icon('eye', 15)}</button></div></label>` : '<input id="edit-bridge-url" type="hidden" value=""><input id="edit-bridge-token" type="hidden" value="">'}
      <p class="secure-note wide">${icon('shield', 15)} <span>${fa ? 'توکن فعلی هرگز نمایش داده نمی‌شود و فقط با وارد کردن یک مقدار جدید جایگزین خواهد شد.' : 'The current token is never displayed and is replaced only when you enter a new value.'}</span></p>
    </form>`, async (values) => {
    const payload = {
      title: values['edit-title'],
      handle: values['edit-handle'],
      external_id: values['edit-ext'],
      bridge_url: values['edit-bridge-url']
    };
    if ((values['edit-token'] || '').trim()) payload.access_token = values['edit-token'].trim();
    if ((values['edit-bridge-token'] || '').trim()) payload.bridge_token = values['edit-bridge-token'].trim();
    try {
      await api(`/accounts/${id}`, { method: 'PUT', body: payload });
      toast(fa ? 'تغییرات کانال ذخیره شد' : 'Channel changes saved');
      loadAccounts();
    } catch (err) { toast(err.message, 'danger'); }
  }, t('save'), { wide: true });

  dialog.querySelectorAll('[data-secret-toggle]').forEach(button => button.addEventListener('click', () => {
    const input = dialog.querySelector(`#${button.dataset.secretToggle}`);
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    button.classList.toggle('active', input.type === 'text');
  }));
}

const CONNECTOR_GUIDES = {
  telegram: { fa: ['به @BotFather در تلگرام پیام دهید و /newbot بزنید؛ نام بات و username را انتخاب کنید.', 'Token دریافتی را کپی کنید (مثل 123456789:AAH…) و در فیلد Access Token بگذارید.', 'برای انتشار در کانال: بات را ادمین کانال کنید و external_id را chat_id کانال (مثل -100xxxx یا @channel) بگذارید.', 'برای پیام خصوصی: بات را /start کنید؛ پیام‌ها از طریق webhook به همین سایت می‌رسند.'], en: ['Open @BotFather in Telegram, send /newbot, pick name + username.', 'Copy the returned token (123456789:AAH…) into the Access Token field.', 'To post in a channel: add the bot as admin and set external_id = channel chat_id (e.g. -100xxxx or @channel).', 'For direct messages: /start the bot; messages reach this site via the webhook.'], links: [{ label: '@BotFather', href: 'https://t.me/BotFather' }, { label: 'Bot API', href: 'https://core.telegram.org/bots/api' }] },
  whatsapp: { fa: ['به business.facebook.com/settings بروید و یک Business Portfolio بسازید.', 'در developers.facebook.com اپ بسازید و محصول WhatsApp را اضافه کنید.', 'شمارهٔ تست رایگان می‌گیرید؛ برای تولید، شمارهٔ کسب‌وکار تأییدشده لازم است.', 'از بخش System Users توکن دائمی بسازید (توکن موقت 24 ساعته است) و phone_number_id را در external_id بگذارید.'], en: ['Create a Business Portfolio at business.facebook.com.', 'Create an app at developers.facebook.com and add the WhatsApp product.', 'You get a free test number; production needs a verified business + number.', 'Create a permanent System User token; set phone_number_id as external_id.'], links: [{ label: 'Meta Business', href: 'https://business.facebook.com/settings/business-info' }, { label: 'Meta for Developers', href: 'https://developers.facebook.com/apps/' }] },
  instagram: { fa: ['اکانت باید Business/Creator باشد و به یک Facebook Page لینک شود.', 'در همان اپ Meta، محصول Instagram Graph API را اضافه کنید.', 'DM نیازمند دسترسی instagram_manage_messages و انتشار نیازمند instagram_content_publish است (نیاز به App Review).', 'توکن بلندمدت بسازید و ig-user-id عددی (مثل 178414…) را در external_id بگذارید.'], en: ['The account must be Business/Creator, linked to a Facebook Page.', 'In the same Meta app, add the Instagram Graph API product.', 'DMs need instagram_manage_messages; publishing needs instagram_content_publish (App Review).', 'Create a long-lived token; set the numeric ig-user-id (e.g. 178414…) as external_id.'], links: [{ label: 'Instagram Platform docs', href: 'https://developers.facebook.com/docs/instagram-platform/' }, { label: 'راهنمای فارسی', href: 'https://github.com/amirrzairan/inta/blob/main/docs/CONNECTORS.md' }] },
  facebook: { fa: ['در developers.facebook.com اپ بسازید و Pages API را فعال کنید.', 'اپ باید در حالت Live باشد (Development به کاربران واقعی تحویل نمی‌دهد).', 'از me/accounts یک page access token بلندمدت بسازید.', 'page_id را در external_id بگذارید؛ ارسال Messenger با همان توکن کار می‌کند.'], en: ['Create an app on developers.facebook.com and enable Pages API.', 'The app must be in Live mode to reach real users.', 'Create a long-lived page access token (me/accounts).', 'Set page_id as external_id; Messenger DMs use the same token.'], links: [{ label: 'Pages API docs', href: 'https://developers.facebook.com/docs/pages-api/' }] },
  discord: { fa: ['در discord.com/developers/applications اپ بسازید و Bot اضافه کنید.', 'دکمهٔ Reset Token را بزنید و توکن را در Access Token بگذارید.', 'با scope=bot و دسترسی Send Messages بات را به سرور دعوت کنید (OAuth2 → URL Generator).', 'Developer Mode را روشن کنید؛ راست‌کلیک روی کانال → Copy Channel ID — در external_id.'], en: ['Create an app at discord.com/developers/applications and add a Bot.', 'Reset/copy the token into the Access Token field.', 'Invite the bot with scope=bot + Send Messages (OAuth2 URL Generator).', 'Enable Developer Mode; right-click a channel → Copy Channel ID into external_id.'], links: [{ label: 'Discord Developer Portal', href: 'https://discord.com/developers/applications' }, { label: 'Discord API docs', href: 'https://discord.com/developers/docs/intro' }] },
  slack: { fa: ['در api.slack.com/apps «Create New App» → From scratch بزنید.', 'OAuth & Permissions: scopeهای chat:write و channel:read را اضافه کنید.', 'اپ را روی Workspace نصب کنید و Bot User OAuth Token (xoxb-…) را کپی کنید.', 'بات را به کانال اضافه کنید؛ Channel ID را (راست‌کلیک کانال → View channel details) در external_id بگذارید.'], en: ['At api.slack.com/apps, Create New App → from scratch.', 'OAuth & Permissions: add chat:write + channel:read scopes.', 'Install the app to your workspace; copy the Bot User OAuth Token (xoxb-…).', 'Invite the bot; set the channel id (channel details → About) as external_id.'], links: [{ label: 'Slack API', href: 'https://api.slack.com/apps' }] },
  bale: { fa: ['در بله به @BotFather پیام دهید و بات بسازید و token بگیرید.', 'API رسمی انتشار عمومی وجود ندارد؛ اتصال از طریق bridge خودتان انجام می‌شود.', 'Bridge را روی سرور/سیستم‌تان روی پورت 9099 بالا بیاورید (پوشهٔ bridge در همین ریپو).', 'Mode را Bridge بگذارید، bridge_url و bridge_token را وارد کنید.'], en: ['Open @BotFather in Bale, create a bot and copy the token.', 'There is no public official publishing API — this goes through your own bridge.', 'Run the bridge on your server/machine on port 9099 (see /bridge in this repo).', 'Set Mode = Bridge and fill bridge_url + bridge_token.'], links: [{ label: 'bridge/README.md', href: 'https://github.com/amirrzairan/inta/blob/main/bridge/README.md' }] },
  rubika: { fa: ['بات/کانال در روبیکا بسازید؛ اگر روبیکا اطلاعات اتصال بدهد همان را استفاده کنید.', 'API رسمی انتشار عمومی وجود ندارد؛ از طریق bridge محلی صحبت می‌شود.', 'Bridge را روی پورت 9099 اجرا کنید (پوشهٔ bridge در همین ریپو).', 'Mode را Bridge بگذارید؛ bridge_url و bridge_token را پر کنید.'], en: ['Create your bot/channel in Rubika; use the credentials Rubika provides.', 'No public official publishing API — communication goes through your local bridge.', 'Run the bridge on port 9099 (/bridge in this repo).', 'Set Mode = Bridge; fill bridge_url + bridge_token.'], links: [{ label: 'bridge/README.md', href: 'https://github.com/amirrzairan/inta/blob/main/bridge/README.md' }] },
  eitaa: { fa: ['کانال ایتا را بسازید؛ انتشار رسمی عمومی ندارد — از طریق bridge.', 'Bridge را بالا بیاورید (پوشهٔ bridge، پورت 9099).', 'Mode را Bridge بگذارید و bridge_url + bridge_token را وارد کنید.'], en: ['Create your Eitaa channel; no official public publish API — via bridge.', 'Start the bridge (/bridge, port 9099).', 'Set Mode = Bridge and fill bridge_url + bridge_token.'], links: [{ label: 'bridge/README.md', href: 'https://github.com/amirrzairan/inta/blob/main/bridge/README.md' }] },
  soroush: { fa: ['کانال/بات سروش را بسازید؛ مسیر رسمی انتشار برای عموم نداریم.', 'از طریق bridge محلی روی پورت 9099 وصل می‌شود.', 'Mode = Bridge؛ bridge_url و bridge_token را پر کنید.'], en: ['Create your Soroush channel/bot; no public official publish API.', 'Connects via your local bridge on port 9099.', 'Set Mode = Bridge; fill bridge_url + bridge_token.'], links: [{ label: 'bridge/README.md', href: 'https://github.com/amirrzairan/inta/blob/main/bridge/README.md' }] }
};

function openGuideModal(platform) {
  if (platform === 'telegram') return openTelegramWizard();
  const guide = CONNECTOR_GUIDES[platform];
  if (!guide) return;
  const meta = PLATFORM_META[platform] || { label: platform, color: '#64748b' };
  const steps = (NX.lang === 'fa' ? guide.fa : guide.en).map(step => `<li>${esc(step)}</li>`).join('');
  const links = (guide.links || []).map(l => `<a class="btn btn-secondary btn-sm" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' ');
  modal(`${meta.label} — ${NX.lang === 'fa' ? 'راهنمای اتصال' : 'Connection guide'}`, `
    <ol class="guide-steps">${steps}</ol>
    <div class="btn-row">${links}</div>
    <div class="btn-row"><button class="btn btn-primary" onclick="closeGuideAndAdd('${platform}')">${icon('plus', 15)} ${NX.lang === 'fa' ? 'افزودن این کانال' : 'Add this channel'}</button></div>
  `, null, NX.lang === 'fa' ? 'بستن' : 'Close', { wide: true });
}

function closeGuideAndAdd(platform) {
  document.querySelectorAll('.modal').forEach(el => el.remove());
  if (platform === 'telegram') return openTelegramWizard();
  openAccountModal(platform);
  const select = document.getElementById('acc-platform');
  if (select) { select.value = platform; syncAccountForm(); }
}

async function testAccount(id) {
  try { const res = await api(`/accounts/${id}/test`, { method: 'POST' }); toast(res.ok ? t('connected') : String(res.detail || t('disconnected')), res.ok ? 'success' : 'warning'); loadAccounts(); }
  catch (err) { toast(err.message, 'danger'); }
}

function deleteAccount(id) {
  confirmModal(NX.lang === 'fa' ? 'این کانال حذف شود؟ توکن‌های ذخیره‌شده پاک می‌شوند.' : 'Delete this channel? Stored tokens will be removed.', async () => {
    try { await api(`/accounts/${id}`, { method: 'DELETE' }); toast(t('success')); loadAccounts(); } catch (err) { toast(err.message, 'danger'); }
  });
}

/* ================================================================== */
/* Studio — composer + live preview + queue                            */
/* ================================================================== */
function viewStudio() {
  return `
    <div class="studio-grid">
      <div class="card composer-card">
        <div class="card-header"><div class="card-title">${icon('studio', 16)}<h3>${esc(t('studio'))}</h3></div><span class="char-counter" id="char-counter">0 ${esc(t('character_count'))}</span></div>
        <input id="post-title" class="input input-lg" placeholder="${esc(t('post_title'))}" maxlength="200">
        <textarea id="post-body" class="input" rows="9" placeholder="${esc(t('post_body'))}"></textarea>
        <div class="composer-row">
          <button class="btn btn-secondary" id="btn-ai-generate" onclick="generatePost()">${icon('spark', 16)} ${esc(t('generate'))}</button>
          <div class="publish-toggle" role="tablist">
            <button class="pt-btn active" id="pt-now" onclick="setPublishMode('now')">${esc(t('publish_now'))}</button>
            <button class="pt-btn" id="pt-later" onclick="setPublishMode('later')">${esc(t('schedule_for'))}</button>
          </div>
        </div>
        <div class="schedule-row hidden" id="schedule-row">
          <label class="schedule-label">${icon('clock', 15)} ${esc(t('schedule_for'))}<input type="datetime-local" id="post-schedule-at" class="input"></label>
        </div>
        <div class="btn-row">
          <button class="btn btn-primary" id="btn-publish" onclick="createPost('publish')">${icon('send', 16)} ${esc(t('publish'))}</button>
          <button class="btn btn-secondary" id="btn-schedule" onclick="createPost('schedule')">${icon('schedule', 16)} ${esc(t('schedule_btn'))}</button>
        </div>
      </div>
      <div class="studio-side">
        <div class="card preview-card">
          <div class="card-header"><div class="card-title">${icon('profile', 16)}<h3>${esc(t('live_preview'))}</h3></div></div>
          <div class="preview-phone">
            <div class="preview-head"><span class="avatar" style="background:#4f46e5;width:34px;height:34px;font-size:15px">A</span><div><div class="preview-name">insta.amirrezasalehi.ir</div><div class="preview-handle">ARST · ${esc(t('production'))}</div></div></div>
            <div class="preview-body" id="preview-body"><span class="muted">${esc(t('post_body'))}</span></div>
            <div class="preview-foot"><span>${icon('message', 14)} 0</span><span>${icon('analytics', 14)}</span><span>${icon('send', 14)}</span></div>
          </div>
        </div>
        <div class="card queue-card">
          <div class="card-header"><div class="card-title">${icon('schedule', 16)}<h3>${esc(t('queue'))}</h3></div><a class="card-link" href="#schedule">${esc(t('schedule'))} ${icon('chevron_left', 14)}</a></div>
          <div class="queue-list" id="studio-queue">${esc(t('loading'))}</div>
        </div>
      </div>
    </div>`;
}

window._publishMode = 'now';

function setPublishMode(mode) {
  window._publishMode = mode;
  document.getElementById('pt-now')?.classList.toggle('active', mode === 'now');
  document.getElementById('pt-later')?.classList.toggle('active', mode === 'later');
  document.getElementById('schedule-row')?.classList.toggle('hidden', mode === 'now');
}

function bindStudioPreview() {
  const body = document.getElementById('post-body');
  const title = document.getElementById('post-title');
  const counter = document.getElementById('char-counter');
  const preview = document.getElementById('preview-body');
  const update = () => {
    const text = body?.value || '';
    if (counter) counter.textContent = `${nf(text.length)} ${t('character_count')}`;
    if (preview) preview.innerHTML = (title?.value ? `<div class="preview-title">${esc(title.value)}</div>` : '') + (text ? `<div class="preview-text">${esc(text)}</div>` : `<span class="muted">${esc(t('post_body'))}</span>`);
  };
  body?.addEventListener('input', update);
  title?.addEventListener('input', update);
  update();
}

async function generatePost() {
  const title = document.getElementById('post-title');
  if (!title?.value.trim()) { toast(t('post_title'), 'warning'); return; }
  const btn = document.getElementById('btn-ai-generate');
  btn.disabled = true;
  try {
    const res = await api('/studio/generate', { method: 'POST', body: { topic: title.value.trim() } });
    const body = document.getElementById('post-body');
    if (body) body.value = res.body || '';
    body?.dispatchEvent(new Event('input'));
    toast(t('success'));
  } catch (err) { toast(err.message, 'danger'); }
  finally { btn.disabled = false; }
}

async function createPost(mode) {
  const title = document.getElementById('post-title').value.trim();
  const body = document.getElementById('post-body').value.trim();
  if (!body) { toast(t('post_body'), 'warning'); return; }
  let scheduled_at = null;
  if (mode === 'schedule') {
    const when = document.getElementById('post-schedule-at')?.value;
    if (!when) { toast(t('schedule_for'), 'warning'); return; }
    scheduled_at = new Date(when).toISOString();
  }
  try {
    const post = await api('/posts', { method: 'POST', body: { title, body, targets: [], scheduled_at } });
    if (mode === 'publish') {
      const res = await api(`/posts/${post.id}/publish`, { method: 'POST' });
      toast(res.ok ? t('success') : t('failed'), res.ok ? 'success' : 'warning');
    } else {
      toast(t('success'));
    }
    document.getElementById('post-title').value = '';
    document.getElementById('post-body').value = '';
    document.getElementById('post-body').dispatchEvent(new Event('input'));
    loadScheduleSidebar();
  } catch (err) { toast(err.message, 'danger'); }
}

async function loadScheduleSidebar() {
  const el = document.getElementById('studio-queue');
  if (!el) return;
  try {
    const data = await api('/calendar');
    const upcoming = data.filter(p => p.status === 'scheduled').slice(0, 6);
    el.innerHTML = upcoming.map(p => `
      <div class="queue-item"><span class="queue-status scheduled"></span>
        <div class="queue-meta"><div class="queue-title">${esc(p.title || '(untitled)')}</div><div class="queue-date">${esc(fmtDate(p.scheduled_at))}</div></div>
      </div>`).join('') || `<p class="muted">${esc(t('no_data'))}</p>`;
  } catch (err) { el.innerHTML = `<p class="muted">${esc(err.message)}</p>`; }
}

/* ================================================================== */
/* Schedule — month calendar + agenda                                  */
/* ================================================================== */
const CAL_WD = { fa: ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'], en: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'] };

function calKey(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

/* ---- Solar Hijri (Shamsi) calendar math — native Intl, no dependencies ---- */
let _persianFmt = null;
function persianFmt() {
  if (!_persianFmt) _persianFmt = new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric', month: 'numeric', day: 'numeric' });
  return _persianFmt;
}
function shamsiParts(d) {
  const parts = {};
  for (const part of persianFmt().formatToParts(d)) parts[part.type] = part.value;
  return { y: +parts.year, m: +parts.month, d: +parts.day };
}
function cmpShamsi(p, y, m, d) { return (p.y - y) || (p.m - m) || (p.d - d); }
function shamsiToGregorian(y, m, d) {
  let loT = new Date(y + 620, 0, 1, 12).getTime();
  let hiT = new Date(y + 622, 11, 31, 12).getTime();
  while (hiT - loT > 86400000) {
    const midT = Math.floor((loT + hiT) / 2);
    if (cmpShamsi(shamsiParts(new Date(midT)), y, m, d) < 0) loT = midT; else hiT = midT;
  }
  let date = new Date(hiT);
  while (cmpShamsi(shamsiParts(date), y, m, d) !== 0) date = new Date(date.getTime() - 86400000);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
}
function daysInShamsiMonth(y, m) {
  const first = shamsiToGregorian(y, m, 1);
  const next = m < 12 ? shamsiToGregorian(y, m + 1, 1) : shamsiToGregorian(y + 1, 1, 1);
  return Math.round((next - first) / 86400000);
}

function viewSchedule() {
  return `
    <div class="cal-layout">
      <div class="card cal-card">
        <div class="card-header cal-toolbar">
          <button class="icon-btn" onclick="calNav(-1)" aria-label="prev">${icon('chevron_right', 18)}</button>
          <h3 id="cal-title" class="cal-title"></h3>
          <button class="icon-btn" onclick="calNav(1)" aria-label="next">${icon('chevron_left', 18)}</button>
          <button class="btn btn-secondary btn-sm" onclick="calToday()">${esc(t('today'))}</button>
        </div>
        <div class="cal-weekdays">${(CAL_WD[NX.lang] || CAL_WD.fa).map(d => `<span>${esc(d)}</span>`).join('')}</div>
        <div class="cal-grid" id="cal-grid"></div>
      </div>
      <aside class="card cal-agenda">
        <div class="card-header"><div class="card-title">${icon('clock', 16)}<h3 id="cal-agenda-title">—</h3></div></div>
        <div id="cal-agenda-list" class="agenda-list"></div>
      </aside>
    </div>`;
}

async function loadSchedule() {
  const now = new Date();
  const sp = shamsiParts(now);
  window._cal = window._cal || { y: sp.y, m: sp.m, selected: calKey(now) };
  try {
    const data = await api('/calendar');
    window._calEvents = {};
    (data || []).forEach(p => {
      const d = p.scheduled_at ? new Date(p.scheduled_at) : null;
      if (!d) return;
      const k = calKey(d);
      (window._calEvents[k] = window._calEvents[k] || []).push(p);
    });
  } catch (err) { window._calEvents = {}; toast(err.message, 'danger'); }
  calRender();
}

function calNav(dir) {
  const c = window._cal;
  if (!c) return;
  c.m += dir;
  if (c.m < 0) { c.m = 11; c.y -= 1; }
  if (c.m > 11) { c.m = 0; c.y += 1; }
  calRender();
}

function calToday() {
  const now = new Date();
  const sp = shamsiParts(now);
  window._cal = { y: sp.y, m: sp.m, selected: calKey(now) };
  calRender();
}

function calSelect(key) {
  window._cal.selected = key;
  calRender();
}

function calRender() {
  const c = window._cal;
  const grid = document.getElementById('cal-grid');
  const titleEl = document.getElementById('cal-title');
  if (!grid || !c) return;
  const events = window._calEvents || {};
  const first = shamsiToGregorian(c.y, c.m, 1);
  titleEl.textContent = first.toLocaleDateString(NX.lang === 'fa' ? 'fa-IR' : 'en-GB-u-ca-persian', { month: 'long', year: 'numeric', calendar: 'persian' });

  const offset = (first.getDay() + 1) % 7; // week starts Saturday
  const daysInMonth = daysInShamsiMonth(c.y, c.m);
  const todayKey = calKey(new Date());

  let cells = '';
  for (let i = 0; i < offset; i++) cells += '<span class="cal-cell empty"></span>';
  for (let d = 1; d <= daysInMonth; d++) {
    const date = shamsiToGregorian(c.y, c.m, d);
    const key = calKey(date);
    const dayEvents = events[key] || [];
    const dots = dayEvents.slice(0, 3).map(ev => `<span class="cal-dot ${esc(ev.status)}"></span>`).join('');
    const cls = ['cal-cell'];
    if (key === todayKey) cls.push('today');
    if (key === c.selected) cls.push('selected');
    if (dayEvents.length) cls.push('has-events');
    cells += `<button class="${cls.join(' ')}" onclick="calSelect('${key}')"><span class="cal-day">${nf(d)}</span><span class="cal-dots">${dots}</span></button>`;
  }
  grid.innerHTML = cells;

  const agendaTitle = document.getElementById('cal-agenda-title');
  const agendaList = document.getElementById('cal-agenda-list');
  const selDate = new Date(c.selected + 'T00:00:00');
  if (agendaTitle) agendaTitle.textContent = fmtDay(selDate);
  const dayEvents = events[c.selected] || [];
  if (agendaList) {
    agendaList.innerHTML = dayEvents.map(p => `
      <div class="agenda-item">${statusPill(p.status)}
        <div class="agenda-meta"><div class="agenda-title">${esc(p.title || '(untitled)')}</div>
        <div class="agenda-time">${icon('clock', 12)} ${esc(p.scheduled_at ? new Date(p.scheduled_at).toLocaleTimeString(NX.lang === 'fa' ? 'fa-IR' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) : '—')}</div></div>
      </div>`).join('') || `<div class="empty-state small">${icon('schedule', 32)}<p>${esc(t('no_data'))}</p></div>`;
  }
}

/* ================================================================== */
/* Automations                                                         */
/* ================================================================== */
function viewAutomations() {
  return `
    <div class="kpi-grid kpi-4" id="auto-kpis">${'<div class="kpi-card skeleton"></div>'.repeat(4)}</div>
    <div class="card">
      <div class="card-header"><div class="card-title">${icon('automations', 16)}<h3>${esc(t('automations'))}</h3></div><button class="btn btn-primary" onclick="openRuleModal()">${icon('plus', 16)} ${esc(t('add_rule'))}</button></div>
      <div class="table-wrap"><table class="table" id="rules-table"><thead><tr><th>${esc(t('rule_name'))}</th><th>Trigger</th><th>${esc(t('keywords'))}</th><th class="num">${esc(t('automation_hits'))}</th><th>AI</th><th>${esc(t('status'))}</th><th>${esc(t('actions'))}</th></tr></thead><tbody>${skeletonRows(7, 4)}</tbody></table></div>
    </div>`;
}

async function loadAutomations() {
  const tbody = document.querySelector('#rules-table tbody');
  const kpisEl = document.getElementById('auto-kpis');
  try {
    const rules = await api('/automations');
    const totalHits = rules.reduce((a, r) => a + (r.hits || 0), 0);
    const active = rules.filter(r => r.active).length;
    const ai = rules.filter(r => r.ai_enabled).length;
    if (kpisEl) {
      const cards = [
        { label: t('total_rules'), value: nf(rules.length), icon: 'automations', tone: 'indigo' },
        { label: t('active_rules'), value: nf(active), icon: 'check_circle', tone: 'green' },
        { label: t('automation_hits'), value: nf(totalHits), icon: 'activity', tone: 'amber' },
        { label: t('ai_enabled'), value: nf(ai), icon: 'spark', tone: 'rose' }
      ];
      kpisEl.innerHTML = cards.map(k => `<div class="kpi-card tone-${k.tone}"><div class="kpi-top"><span class="kpi-icon">${icon(k.icon, 18)}</span></div><div class="kpi-value">${esc(k.value)}</div><div class="kpi-label">${esc(k.label)}</div></div>`).join('');
    }
    if (tbody) {
      tbody.innerHTML = rules.map(r => `
        <tr class="${r.active ? '' : 'row-muted'}">
          <td class="cell-title">${esc(r.name)}${(r.keyboard || []).length ? ` <span class="kbd-count">${(r.keyboard || []).reduce((a, row) => a + row.length, 0)} 🔘</span>` : ''}<div class="cell-sub" title="${esc(r.reply)}">${esc((r.reply || '').slice(0, 64))}${(r.reply || '').length > 64 ? '…' : ''}</div></td>
          <td><span class="pill">${esc(r.trigger_type)}</span></td>
          <td class="cell-keywords">${esc((r.keywords || []).join('، ') || '—')}</td>
          <td class="num">${nf(r.hits)}</td>
          <td>${r.ai_enabled ? icon('spark', 15) : '—'}</td>
          <td>${r.active ? statusPill('active') : statusPill('closed')}</td>
          <td class="row-actions"><button class="icon-btn" onclick="toggleRule(${r.id}, ${r.active ? 'false' : 'true'})" title="${r.active ? '⏸' : '▶'}">${r.active ? icon('x_circle', 16) : icon('check_circle', 16)}</button>
          <button class="icon-btn danger-text" onclick="deleteRule(${r.id})" aria-label="${esc(t('remove'))}">${icon('trash', 16)}</button></td>
        </tr>`).join('') || `<tr><td colspan="7" class="muted">${esc(t('no_data'))}</td></tr>`;
    }
  } catch (err) { if (tbody) tbody.innerHTML = `<tr><td colspan="7" class="muted">${esc(err.message)}</td></tr>`; }
}

function openRuleModal() {
  kbdInit('rule-kbd', []);
  modal(t('add_rule'), `
    <form id="rule-form" class="form-grid">
      <div class="form-section wide">${NX.lang === 'fa' ? 'تعریف قانون' : 'Rule definition'}</div>
      <label class="wide">${esc(t('rule_name'))}<input id="rule-name" required placeholder="${NX.lang === 'fa' ? 'مثال: پاسخ قیمت' : 'e.g. Price reply'}"></label>
      <label>Trigger<select id="rule-trigger"><option value="keyword">Keyword</option><option value="welcome">Welcome</option><option value="comment">Comment</option></select></label>
      <label class="check wide"><input type="checkbox" id="rule-ai"> ${esc(t('ai_enabled'))}</label>
      <label class="wide">${esc(t('keywords'))}<input id="rule-keywords" placeholder="قیمت, price, cost"></label>
      <label class="wide">${esc(t('reply_text'))}<textarea id="rule-reply" rows="3" required></textarea></label>
      <div class="form-section wide">${esc(t('rule_buttons'))}</div>
      <div class="wide">${keyboardEditorHtml('rule-kbd', t('kbd_hint'))}</div>
    </form>`, async (values) => {
    const keywords = String(values['rule-keywords'] || '').split(/[,،]/).map(x => x.trim()).filter(Boolean);
    const payload = { name: String(values['rule-name'] || '').trim(), trigger_type: values['rule-trigger'], keywords, reply: String(values['rule-reply'] || '').trim(), ai_enabled: !!values['rule-ai'], keyboard: collectKeyboard('rule-kbd') };
    try { await api('/automations', { method: 'POST', body: payload }); toast(t('success')); loadAutomations(); }
    catch (err) { toast(err.message, 'danger'); }
  }, t('save'), { wide: true });
}

async function toggleRule(id, active) {
  try { await api(`/automations/${id}`, { method: 'PUT', body: { active: active === true || active === 'true' } }); loadAutomations(); } catch (err) { toast(err.message, 'danger'); }
}

function deleteRule(id) {
  confirmModal(NX.lang === 'fa' ? 'این قانون حذف شود؟' : 'Delete this rule?', async () => {
    try { await api(`/automations/${id}`, { method: 'DELETE' }); toast(t('success')); loadAutomations(); } catch (err) { toast(err.message, 'danger'); }
  });
}

/* ================================================================== */
/* Analytics                                                           */
/* ================================================================== */
const DONUT_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6'];

function viewAnalytics() {
  return `
    <div class="kpi-grid kpi-4" id="analytics-kpis">${'<div class="kpi-card skeleton"></div>'.repeat(4)}</div>
    <div class="analytics-grid">
      <div class="card">
        <div class="card-header"><div class="card-title">${icon('analytics', 16)}<h3>${esc(t('reach_trend'))}</h3></div>
          <button class="btn btn-secondary btn-sm" onclick="exportAnalyticsCsv()">${icon('download', 15)} ${esc(t('export_csv'))}</button></div>
        <div class="chart-big" id="analytics-bars">${esc(t('loading'))}</div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">${icon('accounts', 16)}<h3>${esc(t('followers'))}</h3></div></div>
        <div id="analytics-donut">${esc(t('loading'))}</div>
        <div id="analytics-accounts" style="margin-top:.75rem"></div>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><div class="card-title">${icon('activity', 16)}<h3>${esc(t('analytics'))}</h3></div></div>
      <div class="table-wrap"><table class="table table-dense"><thead><tr><th>${esc(t('day'))}</th><th class="num">${esc(t('followers'))}</th><th class="num">${esc(t('reach'))}</th><th class="num">${esc(t('engagement'))}</th><th class="num">${esc(t('messages'))}</th></tr></thead><tbody id="analytics-rows">${skeletonRows(5, 8)}</tbody></table></div>
    </div>`;
}

async function loadAnalytics() {
  const barsEl = document.getElementById('analytics-bars');
  const donutEl = document.getElementById('analytics-donut');
  const accEl = document.getElementById('analytics-accounts');
  const rowsEl = document.getElementById('analytics-rows');
  const kpisEl = document.getElementById('analytics-kpis');
  try {
    const data = await api('/analytics');
    const metrics = (data.metrics || []).slice().reverse(); // oldest → newest
    const accounts = data.accounts || [];
    window._analyticsRows = [...metrics].reverse();

    const reachSeries = metrics.slice(-30).map(m => m.reach || 0);
    const totalReach = metrics.reduce((a, m) => a + (m.reach || 0), 0);
    const totalEng = metrics.reduce((a, m) => a + (m.engagement || 0), 0);
    const totalMsg = metrics.reduce((a, m) => a + (m.messages || 0), 0);
    const last7r = reachSeries.slice(-7).reduce((a, b) => a + b, 0);
    const prev7r = reachSeries.slice(-14, -7).reduce((a, b) => a + b, 0);
    const engRate = totalReach ? (totalEng / totalReach) * 100 : 0;

    if (kpisEl) {
      const cards = [
        { label: t('kpi_reach'), value: compact(totalReach), icon: 'trending_up', tone: 'green', delta: pctDelta(last7r, prev7r) },
        { label: t('kpi_engagement'), value: compact(totalEng), icon: 'spark', tone: 'amber' },
        { label: NX.lang === 'fa' ? 'نرخ تعامل' : 'Engagement rate', value: engRate.toFixed(2) + '%', icon: 'activity', tone: 'indigo' },
        { label: t('messages'), value: nf(totalMsg), icon: 'message', tone: 'rose' }
      ];
      kpisEl.innerHTML = cards.map(k => `<div class="kpi-card tone-${k.tone}"><div class="kpi-top"><span class="kpi-icon">${icon(k.icon, 18)}</span>${k.delta !== undefined ? deltaHtml(k.delta) : ''}</div><div class="kpi-value">${esc(k.value)}</div><div class="kpi-label">${esc(k.label)}</div></div>`).join('');
    }

    if (barsEl) barsEl.innerHTML = barChart(reachSeries, 640, 190);

    const maxFollowers = Math.max(1, ...accounts.map(a => a.followers || 0));
    if (donutEl) {
      const segments = accounts.map((a, i) => ({ label: a.title || `#${a.id}`, value: a.followers || 0, color: DONUT_COLORS[i % DONUT_COLORS.length] }));
      donutEl.innerHTML = segments.length ? donut(segments, 150) : `<p class="muted">${esc(t('no_data'))}</p>`;
    }
    if (accEl) {
      accEl.innerHTML = accounts.map(a => hbar(a.title || a.platform, a.followers || 0, maxFollowers)).join('');
    }
    if (rowsEl) {
      rowsEl.innerHTML = (data.metrics || []).slice(0, 20).map(m => `<tr><td class="mono">${esc(m.day)}</td><td class="num">${nf(m.followers)}</td><td class="num">${nf(m.reach)}</td><td class="num">${nf(m.engagement)}</td><td class="num">${nf(m.messages)}</td></tr>`).join('') || `<tr><td colspan="5" class="muted">${esc(t('no_data'))}</td></tr>`;
    }
  } catch (err) {
    if (barsEl) barsEl.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
  }
}

function exportAnalyticsCsv() {
  const rows = window._analyticsRows || [];
  if (!rows.length) { toast(t('no_data'), 'warning'); return; }
  const csv = [['day', 'followers', 'reach', 'engagement', 'messages'].join(','),
    ...rows.map(r => [r.day, r.followers ?? 0, r.reach ?? 0, r.engagement ?? 0, r.messages ?? 0].join(','))].join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'arst-analytics.csv';
  a.click();
  URL.revokeObjectURL(url);
  toast(t('success'));
}

/* ================================================================== */
/* Team                                                                */
/* ================================================================== */
function viewTeam() {
  return `
    <div class="card">
      <div class="card-header"><div class="card-title">${icon('team', 16)}<h3>${esc(t('team'))}</h3></div>
        <div class="btn-row" style="margin-top:0"><button class="btn btn-primary" onclick="openCreateUserModal()">${icon('plus', 16)} ${esc(t('add_user'))}</button><button class="btn btn-secondary" onclick="openInviteLinkModal()">${icon('link', 16)} ${esc(t('create_invite'))}</button></div></div>
      <div class="table-wrap"><table class="table" id="team-table"><thead><tr><th>${esc(t('member_email'))}</th><th>${esc(t('member_role'))}</th><th>${esc(t('member_status'))}</th><th>${esc(t('actions'))}</th></tr></thead><tbody>${skeletonRows(4, 4)}</tbody></table></div>
    </div>`;
}

async function loadTeam() {
  const tbody = document.querySelector('#team-table tbody');
  if (!tbody) return;
  try {
    const data = await api('/users');
    tbody.innerHTML = data.map(u => `
      <tr><td><div class="cell-user">${avatarHtml(u.name || u.email, u.avatar_color, 32)}<span class="cell-title">${esc(u.name || u.email)}<span class="cell-sub">${esc(u.email)}</span></span></div></td>
        <td><span class="pill pill-role-${esc(u.role)}">${esc(u.role)}</span></td>
        <td>${u.is_active ? `<span class="status-pill ok">${esc(t('active_label'))}</span>` : `<span class="status-pill bad">${esc(t('inactive_label'))}</span>`}</td>
        <td class="row-actions">${u.role !== 'owner' ? `<button class="icon-btn danger-text" onclick="removeMember(${u.id})" aria-label="${esc(t('remove'))}">${icon('trash', 15)}</button>` : '<span class="muted">—</span>'}</td>
      </tr>`).join('') || `<tr><td colspan="4" class="muted">${esc(t('no_data'))}</td></tr>`;
  } catch (err) {
    const msg = /403|Forbidden/i.test(err.message) ? t('admin_only') : err.message;
    tbody.innerHTML = `<tr><td colspan="4"><div class="empty-state small">${icon('shield', 32)}<p>${esc(msg)}</p></div></td></tr>`;
  }
}

function openCreateUserModal() {
  modal(t('create_account'), `
    <form id="create-user-form" class="form-grid">
      <label>${esc(t('full_name'))}<input id="new-user-name" placeholder="${NX.lang === 'fa' ? 'نام و نام خانوادگی' : 'Full name'}" autocomplete="name"></label>
      <label>${esc(t('role'))}<select id="new-user-role"><option value="member">member</option><option value="admin">admin</option></select></label>
      <label class="wide">${esc(t('email'))}<input id="new-user-email" type="email" required placeholder="name@example.com" autocomplete="off"></label>
      <label class="wide">${esc(t('password'))}<input id="new-user-password" type="password" required minlength="8" autocomplete="new-password" placeholder="••••••••"></label>
    </form>`, async (values) => {
    const email = String(values['new-user-email'] || '').trim().toLowerCase();
    const name = String(values['new-user-name'] || '').trim();
    try {
      await api('/users', { method: 'POST', body: { email, name, role: values['new-user-role'] || 'member', password: values['new-user-password'] } });
      toast(t('success'));
      loadTeam();
    } catch (err) { toast(err.message, 'danger'); }
  }, t('create_account'), { wide: true });
}

function openInviteLinkModal() {
  modal(t('create_invite'), `
    <form id="invite-form" class="form-grid">
      <label class="wide">${esc(t('email'))}<input id="invite-email" type="email" required placeholder="name@example.com"></label>
      <label>${esc(t('role'))}<select id="invite-role"><option value="member">member</option><option value="admin">admin</option></select></label>
    </form>`, async (values) => {
    const email = String(values['invite-email'] || '').trim();
    const role = values['invite-role'] || 'member';
    try {
      const res = await api('/users/invites', { method: 'POST', body: { email, role } });
      const link = `${window.location.origin}/classic?invite=${res.invite_token}`;
      copyText(link);
      loadTeam();
    } catch (err) { toast(err.message, 'danger'); }
  }, t('confirm'));
}

function removeMember(id) {
  confirmModal(NX.lang === 'fa' ? 'این عضو از تیم حذف شود؟' : 'Remove this member from the team?', async () => {
    try { await api(`/users/${id}`, { method: 'DELETE' }); toast(t('success')); loadTeam(); } catch (err) { toast(err.message, 'danger'); }
  });
}


/* ---------- Inline keyboard editor (دکمه‌های شیشه‌ای) ---------- */
const _kbdState = {};
function kbdInit(id, rows) { _kbdState[id] = JSON.parse(JSON.stringify(rows || [])); }
function kbdRows(id) { return (_kbdState[id] ||= []); }
function kbdRowsHtml(id, rows) {
  return rows.map((row, ri) => `
    <div class="kbd-row">
      ${row.map((btn, bi) => `
        <span class="kbd-btn">
          <input class="kbd-text" value="${esc(btn.text || '')}" placeholder="${esc(t('button_label'))}" maxlength="64" autocomplete="off">
          <select class="kbd-kind">
            <option value="data"${btn.url ? '' : ' selected'}>${esc(t('button_data'))}</option>
            <option value="url"${btn.url ? ' selected' : ''}>${esc(t('button_url'))}</option>
          </select>
          <input class="kbd-value" value="${esc(btn.url ? btn.url : (btn.data || ''))}" placeholder="${btn.url ? 'https://…' : 'price'}" maxlength="512" autocomplete="off">
          <button type="button" class="kbd-del" onclick="removeKbdButton('${id}', ${ri}, ${bi})" title="${esc(t('remove'))}">×</button>
        </span>`).join('')}
      <button type="button" class="kbd-del" onclick="addKbdButton('${id}', ${ri})" title="${esc(t('add_button'))}">+</button>
      <button type="button" class="kbd-del danger" onclick="removeKbdRow('${id}', ${ri})" title="${esc(t('remove'))}">−</button>
    </div>`).join('')
    + `<button type="button" class="btn btn-secondary btn-sm kbd-add-row" onclick="addKbdRow('${id}')">${icon('plus', 13)} ${esc(t('add_row'))}</button>`;
}
function keyboardEditorHtml(id, hint) {
  return `<div class="kbd-editor" id="${id}">${kbdRowsHtml(id, kbdRows(id))}</div>`
    + (hint ? `<p class="field-hint">${esc(hint)}</p>` : '');
}
function kbdRender(id) {
  const host = document.getElementById(id);
  if (host) host.innerHTML = kbdRowsHtml(id, kbdRows(id));
}
function kbdCollect(id) {
  const host = document.getElementById(id);
  if (host) {
    const rows = [];
    host.querySelectorAll('.kbd-row').forEach(rowEl => {
      const btns = [];
      rowEl.querySelectorAll('.kbd-btn').forEach(btnEl => {
        const text = (btnEl.querySelector('.kbd-text')?.value || '').trim();
        const kind = btnEl.querySelector('.kbd-kind')?.value || 'data';
        const value = (btnEl.querySelector('.kbd-value')?.value || '').trim();
        if (!text) return;
        btns.push(kind === 'url' ? { text, url: value } : { text, data: value || text });
      });
      if (btns.length) rows.push(btns);
    });
    _kbdState[id] = rows;
  }
  return kbdRows(id);
}
function collectKeyboard(id) { return kbdCollect(id); }
function addKbdRow(id) { const rows = kbdCollect(id); if (rows.length < 8) rows.push([{ text: '', data: '' }]); kbdRender(id); }
function addKbdButton(id, ri) { const rows = kbdCollect(id); rows[ri] = rows[ri] || []; if (rows[ri].length < 8) rows[ri].push({ text: '', data: '' }); kbdRender(id); }
function removeKbdRow(id, ri) { const rows = kbdCollect(id); rows.splice(ri, 1); kbdRender(id); }
function removeKbdButton(id, ri, bi) { const rows = kbdCollect(id); if (rows[ri]) { rows[ri].splice(bi, 1); if (!rows[ri].length) rows.splice(ri, 1); } kbdRender(id); }
function msgButtonsHtml(buttons) {
  const rows = Array.isArray(buttons) ? buttons : [];
  if (!rows.length) return '';
  return `<div class="msg-kbd">${rows.map(row => `<div class="msg-kbd-row">${row.map(b => `<span class="msg-kbd-btn" title="${esc(b.url ? b.url : 'callback: ' + (b.data || ''))}">${esc(b.text)}${b.url ? ' ↗' : ''}</span>`).join('')}</div>`).join('')}</div>`;
}

/* ================================================================== */
/* Settings                                                            */
/* ================================================================== */
function viewSettings() {
  return `
    <div class="settings-grid">
      <div class="card">
        <div class="card-header"><div class="card-title">${icon('spark', 16)}<h3>${esc(t('ai_settings'))}</h3></div></div>
        <form id="settings-form" class="form-grid">
          <label class="wide">AI Base URL<input id="set-base-url" placeholder="https://api.openai.com/v1"></label>
          <label class="wide">AI API Key<input id="set-api-key" type="password" autocomplete="off" placeholder="sk-…"></label>
          <label class="wide">Model<input id="set-model" placeholder="gpt-4o-mini"></label>
          <label class="wide">System Prompt<textarea id="set-system" rows="3"></textarea></label>
          <label class="wide">${esc(t('welcome_text'))}<textarea id="set-welcome" rows="2"></textarea></label>
          <div class="form-section wide">${esc(t('welcome_buttons'))}</div>
          <div class="wide">${keyboardEditorHtml('welcome-kbd', t('kbd_hint'))}</div>
          <div class="wide"><button type="submit" class="btn btn-primary">${icon('check', 16)} ${esc(t('save_settings'))}</button></div>
        </form>
      </div>
      <div class="settings-side">
        <div class="card about-card">
          <div class="about-head">${LOGO}
            <div><div class="about-name">ARST <span>Amirreza Salehi</span></div><div class="about-tag">${NX.lang === 'fa' ? 'مرکز فرماندهی شبکه‌های اجتماعی' : 'Social command center'}</div></div>
          </div>
          <p class="about-desc">${NX.lang === 'fa' ? 'داشبورد، اینباکس یکپارچه، انتشار زمان‌بندی‌شده، اتوماسیون و گزارش‌گیری — همهٔ کانال‌هایتان از یک سایت.' : 'Dashboard, unified inbox, scheduled publishing, automation and analytics — every channel from one site.'}</p>
          <div class="about-chips"><span>FastAPI</span><span>SQLAlchemy</span><span>SQLite</span><span>Vanilla SPA</span><span>RTL/FA</span></div>
          <dl class="about-list">
            <div><dt>${esc(t('version'))}</dt><dd class="mono">v${APP_VERSION}</dd></div>
            <div><dt>${esc(t('storage'))}</dt><dd class="mono">data/nexa.db</dd></div>
            <div><dt>${esc(t('api_status'))}</dt><dd id="about-health">…</dd></div>
            <div><dt>${esc(t('role'))}</dt><dd id="about-role">…</dd></div>
          </dl>
          <div class="about-foot">${icon('rocket', 14)} ${NX.lang === 'fa' ? 'طراحی و توسعه:' : 'Designed & built by'} <strong>${NX.lang === 'fa' ? 'امیررضا صالحی' : 'Amirreza Salehi'}</strong> — ARST<br><a class="card-link" href="https://insta.amirrezasalehi.ir" target="_blank" rel="noopener">${icon('external', 12)} insta.amirrezasalehi.ir</a></div>
        </div>
        ${['owner', 'admin'].includes(NX.user?.role) ? `<div class="card website-messages-card">
          <div class="card-header"><div class="card-title">${icon('message', 16)}<h3>${NX.lang === 'fa' ? 'درخواست‌های سایت' : 'Website requests'}</h3><span class="website-message-count" id="website-message-count">…</span></div><div class="row-actions"><button class="icon-btn" type="button" onclick="loadWebsiteMessages()" title="${esc(t('refresh'))}">${icon('refresh', 14)}</button><a class="card-link" href="/contact" target="_blank">${NX.lang === 'fa' ? 'صفحه تماس' : 'Contact page'} ${icon('external', 12)}</a></div></div>
          <div class="website-message-filters" id="website-message-filters">
            <button class="chip active" data-message-filter="all">${NX.lang === 'fa' ? 'همه' : 'All'}</button>
            <button class="chip" data-message-filter="new">${NX.lang === 'fa' ? 'جدید' : 'New'}</button>
            <button class="chip" data-message-filter="read">${NX.lang === 'fa' ? 'خوانده‌شده' : 'Read'}</button>
            <button class="chip" data-message-filter="closed">${NX.lang === 'fa' ? 'بسته' : 'Closed'}</button>
          </div>
          <div class="website-messages" id="website-messages"><div class="muted center">${esc(t('loading'))}</div></div>
        </div>` : ''}
        <div class="card">
          <div class="card-header"><div class="card-title">${icon('shield', 16)}<h3>${esc(t('danger_zone'))}</h3></div></div>
          <p class="settings-note">${icon('shield', 15)} ${esc(t('security_note'))}</p>
        </div>
      </div>
    </div>`;
}

async function loadSettings() {
  try {
    const s = await api('/settings');
    const set = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.value = v; };
    set('set-base-url', s.ai_base_url); set('set-api-key', s.ai_api_key); set('set-model', s.ai_model);
    set('set-system', s.ai_system_prompt); set('set-welcome', s.welcome_text);
    kbdInit('welcome-kbd', Array.isArray(s.welcome_keyboard) ? s.welcome_keyboard : []);
    kbdRender('welcome-kbd');
  } catch (err) { toast(err.message, 'danger'); }
  fetch('/healthz').then(r => r.json()).then(h => {
    const el = document.getElementById('about-health');
    if (el) el.innerHTML = `<span class="status-pill ok">${esc(t('operational'))}</span>`;
  }).catch(() => {
    const el = document.getElementById('about-health');
    if (el) el.innerHTML = `<span class="status-pill bad">${esc(t('disconnected'))}</span>`;
  });
  const me = NX.user;
  const roleEl = document.getElementById('about-role');
  if (roleEl && me) roleEl.textContent = me.role || '—';

  if (document.getElementById('website-messages')) loadWebsiteMessages();
}

let _websiteMessages = [];
let _websiteMessageFilter = 'all';

function renderWebsiteMessages() {
  const messagesEl = document.getElementById('website-messages');
  if (!messagesEl) return;
  const fa = NX.lang === 'fa';
  const topics = fa
    ? { demo: 'دمو', sales: 'راه‌اندازی', support: 'پشتیبانی', partnership: 'همکاری', other: 'سایر' }
    : { demo: 'Demo', sales: 'Sales', support: 'Support', partnership: 'Partnership', other: 'Other' };
  const statuses = fa
    ? { new: 'جدید', read: 'خوانده‌شده', closed: 'بسته' }
    : { new: 'New', read: 'Read', closed: 'Closed' };
  const visible = _websiteMessageFilter === 'all' ? _websiteMessages : _websiteMessages.filter(item => item.status === _websiteMessageFilter);
  const count = document.getElementById('website-message-count');
  if (count) count.textContent = nf(_websiteMessages.filter(item => item.status === 'new').length);
  document.querySelectorAll('[data-message-filter]').forEach(button => button.classList.toggle('active', button.dataset.messageFilter === _websiteMessageFilter));
  messagesEl.innerHTML = visible.map(item => `<article class="website-message ${item.status === 'new' ? 'is-new' : ''}">
    <div class="website-message-head"><span class="status-pill ${item.status === 'new' ? 'info' : item.status === 'closed' ? 'ok' : 'neutral'}">${esc(statuses[item.status] || item.status)}</span><time>${esc(relTime(item.created_at))}</time></div>
    <strong>${esc(item.name)}</strong><a href="mailto:${encodeURIComponent(item.email)}">${esc(item.email)}</a>
    <p>${esc(item.message)}</p>
    <small>${esc(topics[item.topic] || item.topic)}${item.company ? ` · ${esc(item.company)}` : ''}</small>
    <div class="website-message-actions">
      <a class="btn btn-secondary btn-sm" href="mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent('پاسخ به درخواست ARST')}">${icon('send', 12)} ${fa ? 'پاسخ' : 'Reply'}</a>
      ${item.status === 'new' ? `<button class="btn btn-ghost btn-sm" type="button" onclick="setWebsiteMessageStatus(${item.id}, 'read')">${icon('check', 12)} ${fa ? 'خواندم' : 'Mark read'}</button>` : ''}
      ${item.status !== 'closed' ? `<button class="btn btn-ghost btn-sm" type="button" onclick="setWebsiteMessageStatus(${item.id}, 'closed')">${fa ? 'بستن' : 'Close'}</button>` : `<button class="btn btn-ghost btn-sm" type="button" onclick="setWebsiteMessageStatus(${item.id}, 'read')">${fa ? 'بازگشایی' : 'Reopen'}</button>`}
      <button class="icon-btn danger-text" type="button" onclick="deleteWebsiteMessage(${item.id})" title="${esc(t('remove'))}">${icon('trash', 13)}</button>
    </div>
  </article>`).join('') || `<div class="empty-state small">${icon('message', 28)}<p>${fa ? 'درخواستی در این وضعیت وجود ندارد.' : 'No requests in this state.'}</p></div>`;
}

async function loadWebsiteMessages() {
  const messagesEl = document.getElementById('website-messages');
  if (!messagesEl) return;
  messagesEl.innerHTML = `<div class="muted center">${esc(t('loading'))}</div>`;
  try {
    _websiteMessages = await api('/public/contact/messages?limit=30');
    document.querySelectorAll('[data-message-filter]').forEach(button => button.onclick = () => {
      _websiteMessageFilter = button.dataset.messageFilter;
      renderWebsiteMessages();
    });
    renderWebsiteMessages();
  } catch (err) {
    messagesEl.innerHTML = `<div class="muted center">${esc(err.message)}</div>`;
  }
}

async function setWebsiteMessageStatus(id, status) {
  try {
    const updated = await api(`/public/contact/messages/${id}`, { method: 'PATCH', body: { status } });
    _websiteMessages = _websiteMessages.map(item => item.id === id ? updated : item);
    renderWebsiteMessages();
    toast(NX.lang === 'fa' ? 'وضعیت درخواست به‌روز شد' : 'Request status updated');
  } catch (err) { toast(err.message, 'danger'); }
}

function deleteWebsiteMessage(id) {
  confirmModal(NX.lang === 'fa' ? 'این درخواست برای همیشه حذف شود؟' : 'Permanently delete this request?', async () => {
    try {
      await api(`/public/contact/messages/${id}`, { method: 'DELETE' });
      _websiteMessages = _websiteMessages.filter(item => item.id !== id);
      renderWebsiteMessages();
      toast(NX.lang === 'fa' ? 'درخواست حذف شد' : 'Request deleted');
    } catch (err) { toast(err.message, 'danger'); }
  });
}

async function saveSettingsForm(e) {
  e.preventDefault();
  const val = id => (document.getElementById(id)?.value || '').trim();
  try {
    await api('/settings', { method: 'PUT', body: { ai_base_url: val('set-base-url'), ai_api_key: val('set-api-key'), ai_model: val('set-model'), ai_system_prompt: val('set-system'), welcome_text: val('set-welcome'), welcome_keyboard: collectKeyboard('welcome-kbd') } });
    toast(t('success'));
  } catch (err) { toast(err.message, 'danger'); }
}

/* ================================================================== */
/* Profile — account + appearance + password                           */
/* ================================================================== */
function viewProfile() {
  const u = NX.user || {};
  return `
    <div class="profile-grid">
      <div class="card profile-card">
        <div class="profile-hero">${avatarHtml(u.name || u.email, u.avatar_color, 88)}
          <div><div class="profile-name">${esc(u.name || '—')}</div><div class="profile-email">${esc(u.email || '')}</div><span class="pill pill-role-${esc(u.role || 'member')}">${esc(u.role || 'member')}</span></div>
        </div>
        <div class="profile-meta">
          <div><span class="muted">${esc(t('version'))}</span><span class="mono">ARST v${APP_VERSION}</span></div>
          <div><span class="muted">${esc(t('api_status'))}</span><span class="status-pill ok">${esc(t('operational'))}</span></div>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">${icon('profile', 16)}<h3>${esc(t('appearance'))}</h3></div></div>
        <div class="appearance-rows">
          <div class="appearance-row"><span>${esc(t('theme'))}</span>
            <div class="segmented">
              <button class="seg-btn ${NX.theme === 'light' ? 'active' : ''}" onclick="setThemePref('light')">${icon('sun', 15)} ${esc(t('light'))}</button>
              <button class="seg-btn ${NX.theme === 'dark' ? 'active' : ''}" onclick="setThemePref('dark')">${icon('moon', 15)} ${esc(t('dark'))}</button>
            </div>
          </div>
          <div class="appearance-row"><span>${NX.lang === 'fa' ? 'رنگ اصلی' : 'Accent color'}</span>
            <div class="accent-swatches" id="accent-swatches"></div>
          </div>
          <div class="appearance-row"><span>${esc(t('language'))}</span>
            <div class="segmented">
              <button class="seg-btn ${NX.lang === 'fa' ? 'active' : ''}" onclick="setLangPref('fa')">فارسی</button>
              <button class="seg-btn ${NX.lang === 'en' ? 'active' : ''}" onclick="setLangPref('en')">English</button>
            </div>
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">${icon('shield', 16)}<h3>${esc(t('change_password'))}</h3></div></div>
        <form id="password-form" class="form-grid">
          <label class="wide">${esc(t('new_password'))}<input id="pwd-new" type="password" minlength="8" required autocomplete="new-password" placeholder="••••••••"></label>
          <div class="wide"><button type="submit" class="btn btn-primary">${icon('check', 16)} ${esc(t('save'))}</button></div>
        </form>
      </div>
    </div>`;
}

async function changePasswordFromForm(e) {
  e.preventDefault();
  const val = document.getElementById('pwd-new')?.value || '';
  if (val.length < 8) { toast(NX.lang === 'fa' ? 'رمز باید حداقل ۸ کاراکتر باشد' : 'Password must be at least 8 characters', 'warning'); return; }
  try {
    await api(`/users/${NX.user?.id}/password`, { method: 'POST', body: { password: val } });
    document.getElementById('pwd-new').value = '';
    toast(t('password_changed'));
  } catch (err) { toast(err.message, 'danger'); }
}

function setThemePref(theme) { NX.theme = theme; saveState(); applyTheme(); renderShell(); navigate('#profile'); }
function setLangPref(lang) { NX.lang = lang; saveState(); applyLangDir(); boot(); }
const ACCENTS = [
  { id: 'indigo', color: '#6366f1', label: 'Indigo' },
  { id: 'violet', color: '#8b5cf6', label: 'Violet' },
  { id: 'cyan',   color: '#06b6d4', label: 'Cyan' },
  { id: 'emerald', color: '#10b981', label: 'Emerald' },
  { id: 'amber',  color: '#f59e0b', label: 'Amber' },
  { id: 'rose',   color: '#f43f5e', label: 'Rose' }
];
function renderAccentSwatches() {
  const host = document.getElementById('accent-swatches');
  if (!host) return;
  host.innerHTML = ACCENTS.map(a => `<button class="accent-swatch ${NX.accent === a.id ? 'active' : ''}" style="--sw:${a.color}" data-accent="${a.id}" title="${a.label}" aria-label="${a.label}" aria-pressed="${NX.accent === a.id}"></button>`).join('');
  host.querySelectorAll('.accent-swatch').forEach(btn => btn.addEventListener('click', () => setAccentPref(btn.getAttribute('data-accent'))));
}
function setAccentPref(accent) { NX.accent = accent; saveState(); applyAccent(); renderAccentSwatches(); }

/* ================================================================== */
/* Register (public self-signup → member)                              */
/* ================================================================== */
function viewRegister() {
  return `
    <div class="login-shell">
      <div class="login-brand-panel auth-visual">
        <div class="auth-overlay"></div>
        <div class="lb-top">${LOGO}<span class="lb-name">ARST <em>Amirreza Salehi</em></span></div>
        <div class="lb-bottom">
          <div class="lb-badge">${icon('spark', 14)} ARST v${APP_VERSION} · insta.amirrezasalehi.ir</div>
          <h1 class="lb-headline">${NX.lang === 'fa' ? 'همهٔ عملیات شبکه‌های اجتماعی، در یک مرکز فرماندهی' : 'All your social operations in one command center'}</h1>
          <div class="auth-chips"><span class="auth-chip" style="animation-delay:.1s">${icon('telegram', 13)} Telegram</span><span class="auth-chip" style="animation-delay:.25s">${icon('message', 13)} ${NX.lang === 'fa' ? 'پاسخ‌گویی یکپارچه' : 'Unified replies'}</span><span class="auth-chip" style="animation-delay:.4s">${icon('shield', 13)} ${NX.lang === 'fa' ? 'اتصال امن' : 'Secure connection'}</span></div>
        </div>
      </div>
      <div class="login-form-panel">
        <div class="login-card auth-card">
          <h2 class="login-heading">${esc(t('register_title'))}</h2>
          <p class="login-sub">${esc(t('register_sub'))}</p>
          <form id="register-form" class="login-form" autocomplete="on">
            <label class="field"><span>${esc(t('full_name'))}</span><input id="register-name" class="input input-lg" type="text" autocomplete="name" placeholder="${NX.lang === 'fa' ? 'نام شما' : 'Your name'}"></label>
            <label class="field"><span>${esc(t('email'))}</span><input id="register-email" class="input input-lg" type="email" required autocomplete="username" spellcheck="false" placeholder="name@example.com"></label>
            <label class="field"><span>${esc(t('password'))}</span><input id="register-password" class="input input-lg" type="password" required minlength="8" autocomplete="new-password" placeholder="••••••••"></label>
            <button class="btn btn-primary btn-block btn-lg btn-shimmer" type="submit" id="register-submit"><span class="btn-label">${esc(t('register_btn'))}</span>${icon('chevron_left', 16)}</button>
            <p class="login-error" id="register-error" role="alert"></p>
            <p class="login-note">${icon('shield', 12)} ${esc(t('register_note'))}</p>
          </form>
          <p class="auth-switch"><button class="link-btn" id="to-login">${esc(t('have_account'))}</button></p>
        </div>
        <div class="login-credit"><span class="login-credit-line"></span><span class="login-credit-text">${icon('rocket', 13)} کاری از <strong>امیررضا صالحی</strong> — ARST</span><span class="login-credit-line"></span></div>
      </div>
    </div>`;
}

/* ================================================================== */
/* Invite (public)                                                     */
/* ================================================================== */
function viewInvite() {
  return `
    <div class="login-shell">
      <div class="login-brand-panel">
        <div class="lb-top">${LOGO}<span class="lb-name">ARST <em>Amirreza Salehi</em></span></div>
        <div class="lb-bottom"><div class="lb-badge">${icon('spark', 14)} ARST v${APP_VERSION}</div><h1 class="lb-headline">${NX.lang === 'fa' ? 'عملیات شبکه‌های اجتماعی در یک مرکز واحد' : 'All your social operations in one command center'}</h1></div>
      </div>
      <div class="login-form-panel">
        <div class="login-card">
          <h2 class="login-heading">${esc(t('welcome'))}</h2>
          <p class="login-sub">${NX.lang === 'fa' ? 'برای فعال‌سازی حساب خود، نام و رمز عبور را وارد کنید.' : 'Set your name and password to activate your account.'}</p>
          <form id="invite-accept-form" class="login-form">
            <label class="field"><span>${esc(t('full_name'))}</span><input id="invite-name" class="input" required autocomplete="name" placeholder="${NX.lang === 'fa' ? 'نام شما' : 'Your name'}"></label>
            <label class="field"><span>${esc(t('password'))}</span><input id="invite-password" class="input" type="password" required minlength="8" autocomplete="new-password" placeholder="••••••••"></label>
            <button class="btn btn-primary btn-block btn-lg" type="submit">${esc(t('confirm'))} ${icon('chevron_left', 16)}</button>
          </form>
        </div>
      </div>
    </div>`;
}

/* ================================================================== */
/* Routes registry                                                     */
/* ================================================================== */
const ROUTES = [
  { hash: '#start', view: viewStart, load: loadStart, group: 'overview', icon: 'rocket' },
  { hash: '#dashboard', view: viewDashboard, load: loadDashboard, group: 'overview', icon: 'dashboard' },
  { hash: '#hub', view: viewHub, load: loadHub, group: 'hidden', icon: 'hub', hidden: true },
  { hash: '#inbox', view: viewInbox, load: loadConversations, group: 'operations', icon: 'inbox' },
  { hash: '#accounts', view: viewAccounts, load: loadAccounts, group: 'operations', icon: 'accounts' },
  { hash: '#analytics', view: viewAnalytics, load: loadAnalytics, group: 'operations', icon: 'analytics' },
  { hash: '#team', view: viewTeam, load: loadTeam, group: 'system', icon: 'team', adminOnly: true },
  { hash: '#instagram', view: viewInstagram, load: loadInstagram, group: 'hidden', icon: 'instagram', hidden: true },
  { hash: '#studio', view: viewStudio, load: loadScheduleSidebar, group: 'content', icon: 'studio', after: () => bindStudioPreview() },
  { hash: '#schedule', view: viewSchedule, load: loadSchedule, group: 'content', icon: 'schedule' },
  { hash: '#automations', view: viewAutomations, load: loadAutomations, group: 'content', icon: 'automations' },
  { hash: '#site-builder', view: viewSiteBuilder, load: loadSiteBuilder, group: 'system', icon: 'site-builder', adminOnly: true },
  { hash: '#settings', view: viewSettings, load: loadSettings, group: 'system', icon: 'settings' },
  { hash: '#profile', view: viewProfile, load: () => setTimeout(renderAccentSwatches, 0), group: 'system', icon: 'profile' }
];

/* ================================================================== */
/* Instagram — phone-frame profile preview (local data, live feel)      */
/* ================================================================== */
function viewInstagram() {
  return `
    <div class="ig-layout">
      <div class="ig-phone card" dir="ltr">
        <div class="ig-statusbar"><span>9:41</span><span class="ig-status-icons">${icon('wifi', 12)} 5G ${icon('shield', 12)}</span></div>
        <div class="ig-topbar">${icon('chevron_left', 18)}<b id="ig-handle-top">instagram</b>${icon('lock', 12)}${icon('more-horizontal', 16)}</div>
        <div class="ig-profile">
          <div class="ig-avatar-ring">${avatarHtml('?', '#e1306c', 74)}</div>
          <div class="ig-profile-meta">
            <div class="ig-stats"><div><b id="ig-posts-count">0</b><span>${NX.lang === 'fa' ? 'پست' : 'posts'}</span></div><div><b id="ig-followers">0</b><span>${NX.lang === 'fa' ? 'فالوور' : 'followers'}</span></div><div><b id="ig-reach">0</b><span>${NX.lang === 'fa' ? 'بازدید ۳۰ روز' : 'reach 30d'}</span></div></div>
          </div>
        </div>
        <div class="ig-id"><b id="ig-name">—</b><span class="ig-handle-sub" id="ig-handle">@—</span></div>
        <p class="ig-bio" id="ig-bio"></p>
        <div class="ig-cta-row"><button class="ig-btn ig-btn-primary" id="ig-follow-btn" onclick="igToggleFollow()">Follow</button><button class="ig-btn" id="ig-message-btn">Message</button><button class="ig-btn ig-btn-icon" onclick="igCopyLink()" aria-label="copy link">${icon('link', 15)}</button></div>
        <div class="ig-highlights"><div class="ig-highlight"><span class="ig-highlight-circle">${icon('spark', 15)}</span>${NX.lang === 'fa' ? 'تازه‌ها' : 'New'}</div><div class="ig-highlight"><span class="ig-highlight-circle">${icon('trending_up', 15)}</span>${NX.lang === 'fa' ? 'محصولات' : 'Products'}</div><div class="ig-highlight"><span class="ig-highlight-circle">${icon('message', 15)}</span>${NX.lang === 'fa' ? 'سوالات' : 'FAQ'}</div></div>
        <div class="ig-tabs">${icon('grid-3', 17)}${icon('film', 17)}${icon('user-tag', 17)}</div>
        <div class="ig-grid" id="ig-grid">${'<div class="ig-tile ig-tile-skeleton"></div>'.repeat(9)}</div>
      </div>
      <div class="ig-side">
        <div class="card">
          <div class="card-header"><div class="card-title">${icon('instagram', 16)}<h3>${NX.lang === 'fa' ? 'وضعیت اتصال' : 'Connection status'}</h3></div><span id="ig-status-pill"></span></div>
          <p class="card-note" id="ig-status-note">${esc(t('loading'))}</p>
          <div class="btn-row"><button class="btn btn-secondary btn-sm" id="ig-test-btn">${icon('check_circle', 15)} ${esc(t('test'))}</button><button class="btn btn-ghost btn-sm" onclick="navigate('#accounts')">${icon('accounts', 15)} ${esc(t('accounts'))}</button></div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">${icon('zap', 16)}<h3>${NX.lang === 'fa' ? 'اتصال واقعی به اینستاگرام' : 'Connect real Instagram'}</h3></div></div>
          <ol class="ig-steps">
            <li>${NX.lang === 'fa' ? 'اکانت Business/Creator + لینک به Facebook Page' : 'Business/Creator account + linked Facebook Page'}</li>
            <li>${NX.lang === 'fa' ? 'اپ Meta + Instagram Graph API + توکن بلندمدت' : 'Meta app + Instagram Graph API + long-lived token'}</li>
            <li>${NX.lang === 'fa' ? 'در «مرکز اتصال» ثبت و «تست» بزنید' : 'Add it in the Connection center and hit “Test”'}</li>
          </ol>
          <div class="btn-row"><button class="btn btn-secondary btn-sm" onclick="navigate('#accounts')">${icon('chevron_left', 15)} ${NX.lang === 'fa' ? 'مرکز اتصال' : 'Connection center'}</button><button class="btn btn-ghost btn-sm" onclick="navigate('#studio')">${icon('studio', 15)} ${esc(t('studio'))}</button></div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">${icon('activity', 16)}<h3>${NX.lang === 'fa' ? 'آخرین پست‌ها' : 'Latest posts'}</h3></div></div>
          <div id="ig-latest" class="ig-latest">${esc(t('loading'))}</div>
        </div>
      </div>
    </div>`;
}

let igState = { account: null, handle: '' };
function igToggleFollow() {
  const btn = document.getElementById('ig-follow-btn');
  if (!btn) return;
  const on = btn.classList.toggle('is-following');
  btn.textContent = on ? (NX.lang === 'fa' ? 'دنبال می‌کنید' : 'Following') : 'Follow';
}
function igCopyLink() { if (igState.handle) { copyText('https://www.instagram.com/' + igState.handle + '/'); toast(t('copied')); } }
function normalizeIgHandle(h) { return String(h || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '').replace(/^@/, ''); }
function igTileHue(i) { return [265, 330, 15, 200, 160, 285, 45, 230, 0][i % 9]; }
async function loadInstagram() {
  const grid = document.getElementById('ig-grid');
  const latest = document.getElementById('ig-latest');
  const [accountsR, postsR, analyticsR] = await Promise.allSettled([api('/accounts'), api('/posts'), api('/analytics')]);
  const accounts = accountsR.status === 'fulfilled' ? accountsR.value : [];
  const posts = postsR.status === 'fulfilled' ? postsR.value : [];
  const analytics = analyticsR.status === 'fulfilled' ? analyticsR.value : { metrics: [] };
  const igAccounts = accounts.filter(a => a.platform === 'instagram');
  const account = igAccounts.find(a => a.status === 'connected') || igAccounts[0] || null;
  // refresh the avatar initial from the connected account
  const ring = document.querySelector('.ig-avatar-ring .avatar');
  if (ring) ring.textContent = esc((account?.title || account?.handle || 'A').trim().charAt(0).toUpperCase());
  igState.account = account;
  const handle = account ? normalizeIgHandle(account.handle || account.title) : 'instagram';
  igState.handle = handle;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('ig-handle-top', handle || 'instagram'); set('ig-handle', '@' + (handle || '—')); set('ig-name', account?.title || (NX.lang === 'fa' ? 'کانال اینستاگرام' : 'Instagram channel'));
  set('ig-bio', account?.meta?.bio || (NX.lang === 'fa' ? 'بیو هنوز تنظیم نشده — در Meta پروفایل اینستاگرام ثبت و همگام‌سازی کنید.' : 'No bio yet — connect the Instagram account to sync your profile.'));
  const igPosts = posts.filter(p => String(p.account_id) === String(account?.id) || (Array.isArray(p.targets) && p.targets.some(t => String(t?.account_id) === String(account?.id) || t?.platform === 'instagram')));
  const igPublished = igPosts.filter(p => p.status === 'published');
  set('ig-posts-count', nf(account ? Math.max(igPublished.length, 0) : 0));
  set('ig-followers', compact(account?.followers || 0));
  const reach30d = (analytics.metrics || []).slice(-30).reduce((a, m) => a + (m.reach || 0), 0);
  set('ig-reach', compact(reach30d));
  // status pill + note
  const pill = document.getElementById('ig-status-pill');
  if (pill) pill.innerHTML = account ? statusPill(account.status) : `<span class="status-pill bad">${esc(t('disconnected'))}</span>`;
  const note = document.getElementById('ig-status-note');
  if (note) note.textContent = account
    ? (account.status === 'connected' ? (NX.lang === 'fa' ? 'اتصال برقرار است. داده‌های این صفحه از پنل خوانده می‌شود.' : 'Connected. This page renders live data from the panel.') : (NX.lang === 'fa' ? 'اتصال خراب است — دکمهٔ «آزمون اتصال» را بزنید.' : 'Connection is broken — hit “Test connection”.'))
    : (NX.lang === 'fa' ? 'هنوز هیچ کانال اینستاگرامی ثبت نشده. از «مرکز اتصال» یکی اضافه کنید.' : 'No Instagram channel yet — add one in the Connection center.');
  const testBtn = document.getElementById('ig-test-btn');
  if (testBtn) testBtn.onclick = () => account ? testAccount(account.id) : navigate('#accounts');
  const msgBtn = document.getElementById('ig-message-btn');
  if (msgBtn) msgBtn.onclick = () => window.open('https://www.instagram.com/' + handle + '/', '_blank', 'noopener');
  // grid tiles
  const tiles = igPosts.slice(0, 9);
  if (grid) {
    grid.innerHTML = tiles.length
      ? tiles.map((p, i) => {
          const img = Array.isArray(p.media) && p.media.length ? (typeof p.media[0] === 'string' ? p.media[0] : (p.media[0]?.url || p.media[0]?.src || '')) : '';
          const caption = esc((p.body || p.title || '').slice(0, 90));
          return `<button class="ig-tile" style="background:linear-gradient(150deg,hsl(${igTileHue(i)},60%,42%),hsl(${(igTileHue(i)+38)%360},62%,22%))" onclick="igOpenPost(${p.id})" type="button">
            ${img ? `<img src="${esc(img)}" alt="${caption}" loading="lazy" onerror="this.remove()">` : icon('instagram', 26)}
            <span class="ig-tile-status">${icon(p.status === 'published' ? 'check_circle' : p.status === 'scheduled' ? 'schedule' : 'edit', 12)}</span>
            <span class="ig-tile-caption">${caption || '—'}</span>
          </button>`;
        }).join('')
      : `<div class="ig-empty">${icon('instagram', 34)}<p>${NX.lang === 'fa' ? 'هنوز پستی برای این کانال ثبت نشده' : 'No posts for this channel yet'}</p></div>`;
  }
  if (latest) {
    latest.innerHTML = igPosts.slice(0, 4).map(p => `
      <button class="ig-latest-item" onclick="igOpenPost(${p.id})" type="button">
        <span class="ig-latest-title">${esc((p.title || p.body || '—').slice(0, 80))}</span>
        <span class="ig-latest-meta">${esc(p.status)} · ${esc(relTime(p.published_at || p.created_at))}</span>
      </button>`).join('') || `<p class="muted">${esc(t('no_data'))}</p>`;
  }
}
function igOpenPost(id) {
  api('/posts').then(posts => {
    const p = posts.find(x => String(x.id) === String(id));
    if (!p) return;
    modal(NX.lang === 'fa' ? 'جزئیات پست' : 'Post details', `
      <div class="ig-post-modal"><div class="ig-post-meta"><span class="status-pill ${p.status === 'published' ? 'ok' : 'warn'}">${esc(p.status)}</span><time>${esc(p.published_at ? new Date(p.published_at).toLocaleString(NX.lang === 'fa' ? 'fa-IR' : 'en-GB') : '—')}</time></div>
      <div class="ig-post-body">${esc(p.title ? p.title + '\n' : '')}${esc(p.body || '')}</div></div>`, null, NX.lang === 'fa' ? 'بستن' : 'Close');
  }).catch(err => toast(err.message, 'danger'));
}

/* Views: 10 pages + modals + invite page. No routing logic here — see app.js. */
'use strict';

/* ---------------- Dashboard ---------------- */
function viewDashboard() {
  return `
    <div class="kpi-grid" id="kpi-grid">${'<div class="kpi skeleton"></div>'.repeat(4)}</div>
    <div class="grid-2">
      <div class="card"><div class="card-header"><h3>${esc(t('analytics'))}</h3></div><div id="dash-chart">${esc(t('loading'))}</div></div>
      <div class="card"><div class="card-header"><h3>${esc(t('activity'))}</h3></div><div class="activity-list" id="dash-activity">${esc(t('loading'))}</div></div>
    </div>`;
}

async function loadDashboard() {
  try {
    const [overview, activity, analytics] = await Promise.all([
      api('/auth/overview'),
      api('/auth/activity'),
      api('/analytics')
    ]);
    const kpis = [
      { label: t('kpi_followers'), value: compact(overview.followers), sub: `${nf(overview.accounts)} ${t('accounts')}` },
      { label: t('kpi_messages'), value: nf(overview.unread_messages), sub: `${nf(overview.open_conversations)} open` },
      { label: t('kpi_reach'), value: compact(overview.reach_30d), sub: '30d' },
      { label: t('users'), value: nf(overview.users), sub: overview.role }
    ];
    document.getElementById('kpi-grid').innerHTML = kpis.map(k => `
      <div class="kpi"><div class="kpi-value">${k.value}</div><div class="kpi-label">${esc(k.label)}</div><div class="kpi-sub">${esc(k.sub)}</div></div>`).join('');

    const reachSeries = (analytics.metrics || []).slice().reverse().map(m => m.reach || 0);
    const reachTotal = reachSeries.reduce((a, b) => a + b, 0);
    document.getElementById('dash-chart').innerHTML = `
      <div class="chart-big">${areaChart(reachSeries, 560, 140)}</div>
      <div class="chart-foot"><span>${compact(reachTotal)} reach</span>${sparkline(reachSeries, 140, 40)}</div>`;

    document.getElementById('dash-activity').innerHTML = (activity.slice(0, 12).map(l => `
      <div class="activity-item"><span class="dot dot-${esc(l.level)}"></span>
        <div><div class="activity-action">${esc(l.action)}</div><div class="activity-detail">${esc(l.detail)}</div></div>
        <time>${esc(relTime(l.created_at))}</time>
      </div>`).join('')) || `<p class="muted">${esc(t('no_data'))}</p>`;
  } catch (err) {
    document.getElementById('kpi-grid').innerHTML = `<div class="card danger">${esc(t('error'))}: ${esc(err.message)}</div>`;
  }
}

/* ---------------- Inbox ---------------- */
function viewInbox() {
  return `
    <div class="inbox-wrap">
      <aside class="inbox-list" id="conv-list">${esc(t('loading'))}</aside>
      <section class="inbox-detail">
        <div class="inbox-detail-head"><h3 id="conv-title">—</h3><span class="badge" id="conv-status"></span></div>
        <div class="chat-messages" id="chat-messages"><p class="muted center">${esc(t('select_conversation') || '...')}</p></div>
        <form class="reply-bar" id="reply-form">
          <input type="text" id="reply-input" placeholder="${esc(t('reply'))}" autocomplete="off">
          <button type="submit" class="btn btn-primary">${esc(t('send'))}</button>
        </form>
      </section>
    </div>`;
}

async function loadConversations() {
  const listEl = document.getElementById('conv-list');
  if (!listEl) return;
  try {
    const data = await api('/inbox/conversations');
    if (!data.length) { listEl.innerHTML = `<p class="muted center">${esc(t('no_data'))}</p>`; return; }
    listEl.innerHTML = data.map(c => `
      <button class="conv-item ${c.unread > 0 ? 'unread' : ''}" onclick="openConversation(${c.id})">
        <span class="avatar" style="background:${c.platform === 'instagram' ? '#e1306c' : c.platform === 'telegram' ? '#229ed9' : '#25d366'}">${esc((c.contact.name || c.contact.username || '?').trim().charAt(0).toUpperCase())}</span>
        <span class="conv-meta"><span class="conv-name">${esc(c.contact.name || c.contact.username || '?')}</span>
          <span class="conv-snippet">${esc(c.last_snippet || '')}</span></span>
        ${c.unread > 0 ? `<span class="unread-badge">${nf(c.unread)}</span>` : ''}
      </button>`).join('');
    if (!window.currentConvId && data[0]) openConversation(data[0].id);
  } catch (err) { listEl.innerHTML = `<p class="muted center">${esc(err.message)}</p>`; }
}

async function openConversation(id) {
  window.currentConvId = id;
  try {
    const data = await api(`/inbox/conversations/${id}`);
    document.getElementById('conv-title').textContent = data.contact.name || data.contact.username || '—';
    const badge = document.getElementById('conv-status');
    if (badge) badge.textContent = data.status;
    document.getElementById('chat-messages').innerHTML = data.messages.map(m => `
      <div class="message ${m.direction}">
        <div class="message-author">${esc(m.author)} · ${esc(relTime(m.created_at))}</div>
        <div class="message-body">${esc(m.body)}</div>
      </div>`).join('');
    const box = document.getElementById('chat-messages');
    box.scrollTop = box.scrollHeight;
    loadConversations._skip = true;
    loadConversations();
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
    toast(res.ok ? t('success') : `${res.detail}`, res.ok ? 'success' : 'warning');
    openConversation(window.currentConvId);
  } catch (err) { toast(err.message, 'danger'); }
}

/* ---------------- Accounts ---------------- */
function viewAccounts() {
  return `
    <div class="card">
      <div class="card-header"><h3>${esc(t('accounts'))}</h3><button class="btn btn-primary" onclick="openAccountModal()">+ ${esc(t('accounts'))}</button></div>
      <div class="table-wrap"><table class="table" id="accounts-table"><thead><tr><th>${esc(t('platform'))}</th><th>${esc(t('title'))}</th><th>${esc(t('handle'))}</th><th>${esc(t('status'))}</th><th></th></tr></thead><tbody><tr><td colspan="5">${esc(t('loading'))}</td></tr></tbody></table></div>
    </div>`;
}

async function loadAccounts() {
  const tbody = document.querySelector('#accounts-table tbody');
  if (!tbody) return;
  try {
    const data = await api('/accounts');
    tbody.innerHTML = data.map(a => `
      <tr><td><span class="pill pill-${esc(a.platform)}">${esc(a.platform)}</span></td><td>${esc(a.title)}</td><td>${esc(a.handle)}</td>
        <td><span class="status ${a.status === 'connected' ? 'ok' : 'bad'}">${esc(a.status)}</span></td>
        <td class="row-actions"><button class="btn btn-ghost btn-sm" onclick="testAccount(${a.id})">${esc(t('test'))}</button>
        <button class="btn btn-ghost btn-sm danger-text" onclick="deleteAccount(${a.id})">${esc(t('cancel'))}</button></td></tr>`).join('') || `<tr><td colspan="5">${esc(t('no_data'))}</td></tr>`;
  } catch (err) { tbody.innerHTML = `<tr><td colspan="5">${esc(err.message)}</td></tr>`; }
}

function openAccountModal() {
  modal(t('accounts'), `
    <form id="account-form" class="form-grid">
      <label>Platform<select id="acc-platform" required><option value="instagram">Instagram</option><option value="whatsapp">WhatsApp</option><option value="telegram">Telegram</option></select></label>
      <label>Mode<select id="acc-mode"><option value="official">Official API</option><option value="bridge">Bridge</option></select></label>
      <label>${esc(t('title'))}<input id="acc-title" required></label>
      <label>${esc(t('handle'))}<input id="acc-handle" placeholder="@handle"></label>
      <label>External ID<input id="acc-ext" placeholder="ig_user_id / chat_id / phone_number_id"></label>
      <label>Access Token<input id="acc-token" type="password" autocomplete="off" placeholder="${NX.lang === 'fa' ? 'رمزگشایی و ذخیره می‌شود' : 'stored encrypted'}"></label>
      <label>Bridge URL<input id="acc-bridge-url" placeholder="http://127.0.0.1:9099"></label>
      <label>Bridge Token<input id="acc-bridge-token" type="password" autocomplete="off"></label>
    </form>`, async () => {
    const payload = {
      platform: document.getElementById('acc-platform').value,
      mode: document.getElementById('acc-mode').value,
      title: document.getElementById('acc-title').value,
      handle: document.getElementById('acc-handle').value,
      external_id: document.getElementById('acc-ext').value,
      access_token: document.getElementById('acc-token').value,
      bridge_url: document.getElementById('acc-bridge-url').value,
      bridge_token: document.getElementById('acc-bridge-token').value,
      meta: {}
    };
    try { await api('/accounts', { method: 'POST', body: payload }); toast(t('success')); loadAccounts(); }
    catch (err) { toast(err.message, 'danger'); }
  }, t('save'));
}

async function testAccount(id) {
  try { const res = await api(`/accounts/${id}/test`, { method: 'POST' }); toast(res.ok ? t('connected') : res.detail, res.ok ? 'success' : 'warning'); loadAccounts(); }
  catch (err) { toast(err.message, 'danger'); }
}

async function deleteAccount(id) {
  if (!confirm('Delete this account?')) return;
  try { await api(`/accounts/${id}`, { method: 'DELETE' }); toast(t('success')); loadAccounts(); } catch (err) { toast(err.message, 'danger'); }
}

/* ---------------- Studio ---------------- */
function viewStudio() {
  return `
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><h3>${esc(t('studio'))}</h3></div>
        <input id="post-title" class="input" placeholder="${esc(t('post_title'))}" style="margin-bottom:.6rem">
        <textarea id="post-body" class="input" rows="6" placeholder="${esc(t('post_body'))}"></textarea>
        <div class="btn-row">
          <button class="btn btn-ghost" onclick="generatePost()">✨ ${esc(t('generate'))}</button>
          <button class="btn btn-primary" onclick="createPost('publish')">${esc(t('publish'))}</button>
          <button class="btn btn-ghost" onclick="createPost('schedule')">${esc(t('schedule_btn'))}</button>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h3>${esc(t('schedule'))}</h3></div>
        <div id="calendar-list" class="calendar-list">${esc(t('loading'))}</div>
      </div>
    </div>`;
}

async function generatePost() {
  const title = document.getElementById('post-title');
  if (!title.value.trim()) { toast(t('post_title'), 'warning'); return; }
  try { const res = await api('/studio/generate', { method: 'POST', body: { topic: title.value.trim() } }); document.getElementById('post-body').value = res.body; }
  catch (err) { toast(err.message, 'danger'); }
}

async function createPost(mode) {
  const title = document.getElementById('post-title').value.trim();
  const body = document.getElementById('post-body').value.trim();
  if (!body) { toast(t('post_body'), 'warning'); return; }
  let scheduled_at = null;
  if (mode === 'schedule') {
    const when = prompt(NX.lang === 'fa' ? 'زمان انتشار (مثال: 2026-12-10T09:00)' : 'Publish at (e.g. 2026-12-10T09:00)', '');
    if (!when) return;
    scheduled_at = new Date(when).toISOString();
  }
  try {
    const post = await api('/posts', { method: 'POST', body: { title, body, targets: [], scheduled_at } });
    if (mode === 'publish') {
      const res = await api(`/posts/${post.id}/publish`, { method: 'POST' });
      toast(res.ok ? t('success') : t('failed'), res.ok ? 'success' : 'warning');
    } else toast(t('success'));
    loadCalendar();
  } catch (err) { toast(err.message, 'danger'); }
}

async function loadCalendar() {
  const el = document.getElementById('calendar-list');
  if (!el) return;
  try {
    const data = await api('/calendar');
    el.innerHTML = data.slice(0, 15).map(p => `
      <div class="cal-item"><span class="pill pill-${esc(p.status)}">${esc(p.status)}</span>
        <div><div class="cal-title">${esc(p.title || '(untitled)')}</div><div class="cal-date">${esc(fmtDate(p.scheduled_at || p.published_at))}</div></div>
      </div>`).join('') || `<p class="muted">${esc(t('no_data'))}</p>`;
  } catch (err) { el.innerHTML = `<p class="muted">${esc(err.message)}</p>`; }
}

/* ---------------- Schedule ---------------- */
function viewSchedule() {
  return `<div class="card"><div class="card-header"><h3>${esc(t('schedule'))}</h3></div><div id="schedule-list" class="calendar-list">${esc(t('loading'))}</div></div>`;
}

async function loadSchedule() {
  const el = document.getElementById('schedule-list');
  if (!el) return;
  try {
    const data = await api('/calendar');
    el.innerHTML = data.map(p => `
      <div class="cal-item"><span class="pill pill-${esc(p.status)}">${esc(t(p.status) || p.status)}</span>
        <div><div class="cal-title">${esc(p.title || '(untitled)')}</div><div class="cal-date">${esc(fmtDate(p.scheduled_at))}</div></div>
      </div>`).join('') || `<p class="muted">${esc(t('no_data'))}</p>`;
  } catch (err) { el.innerHTML = `<p class="muted">${esc(err.message)}</p>`; }
}

/* ---------------- Automations ---------------- */
function viewAutomations() {
  return `
    <div class="card">
      <div class="card-header"><h3>${esc(t('automations'))}</h3><button class="btn btn-primary" onclick="openRuleModal()">+ ${esc(t('add_rule'))}</button></div>
      <div id="rules-list" class="rules-list">${esc(t('loading'))}</div>
    </div>`;
}

async function loadAutomations() {
  const el = document.getElementById('rules-list');
  if (!el) return;
  try {
    const rules = await api('/automations');
    el.innerHTML = rules.map(r => `
      <div class="rule-item ${r.active ? '' : 'disabled'}">
        <div class="rule-main"><div class="rule-name">${esc(r.name)} <span class="pill">${esc(r.trigger_type)}</span></div>
          <div class="rule-keywords">${esc((r.keywords || []).join('، ') || '—')}</div>
          <div class="rule-reply">${esc(r.reply)}</div></div>
        <div class="rule-side"><div class="hits">${nf(r.hits)} hits</div>
          <button class="btn btn-ghost btn-sm" onclick="toggleRule(${r.id}, ${r.active ? 'false' : 'true'})">${r.active ? '⏸' : '▶'}</button>
          <button class="btn btn-ghost btn-sm danger-text" onclick="deleteRule(${r.id})">✕</button></div>
      </div>`).join('') || `<p class="muted">${esc(t('no_data'))}</p>`;
  } catch (err) { el.innerHTML = `<p class="muted">${esc(err.message)}</p>`; }
}

function openRuleModal() {
  modal(t('add_rule'), `
    <form id="rule-form" class="form-grid">
      <label>${esc(t('rule_name'))}<input id="rule-name" required></label>
      <label>Trigger<select id="rule-trigger"><option value="keyword">Keyword</option><option value="welcome">Welcome</option><option value="comment">Comment</option></select></label>
      <label class="wide">${esc(t('keywords'))}<input id="rule-keywords" placeholder="قیمت, price, cost"></label>
      <label class="wide">${esc(t('reply_text'))}<textarea id="rule-reply" rows="3" required></textarea></label>
      <label class="check wide"><input type="checkbox" id="rule-ai"> AI enabled</label>
    </form>`, async () => {
    const keywords = document.getElementById('rule-keywords').value.split(/[,،]/).map(s => s.trim()).filter(Boolean);
    const payload = { name: document.getElementById('rule-name').value.trim(), trigger_type: document.getElementById('rule-trigger').value, keywords, reply: document.getElementById('rule-reply').value.trim(), ai_enabled: document.getElementById('rule-ai').checked };
    try { await api('/automations', { method: 'POST', body: payload }); toast(t('success')); loadAutomations(); }
    catch (err) { toast(err.message, 'danger'); }
  }, t('save'));
}

async function toggleRule(id, active) {
  try { await api(`/automations/${id}`, { method: 'PUT', body: { active: active === true || active === 'true' } }); loadAutomations(); } catch (err) { toast(err.message, 'danger'); }
}

async function deleteRule(id) {
  if (!confirm('Delete rule?')) return;
  try { await api(`/automations/${id}`, { method: 'DELETE' }); loadAutomations(); } catch (err) { toast(err.message, 'danger'); }
}

/* ---------------- Analytics ---------------- */
function viewAnalytics() {
  return `<div class="card"><div class="card-header"><h3>${esc(t('analytics'))}</h3></div><div id="analytics-data">${esc(t('loading'))}</div></div>`;
}

async function loadAnalytics() {
  const el = document.getElementById('analytics-data');
  if (!el) return;
  try {
    const data = await api('/analytics');
    const byAccount = {};
    (data.metrics || []).slice().reverse().forEach(m => { (byAccount[m.account_id] = byAccount[m.account_id] || []).push(m.reach || 0); });
    const accounts = data.accounts || [];
    el.innerHTML = `
      <div class="kpi-grid">${accounts.map(a => `
        <div class="kpi"><div class="kpi-value">${compact(a.followers)}</div><div class="kpi-label">${esc(a.platform)} · ${esc(a.title)}</div>${sparkline(byAccount[a.id] || [], 120, 30)}</div>`).join('')}
      </div>
      <div class="table-wrap"><table class="table"><thead><tr><th>Day</th><th>Followers</th><th>Reach</th><th>Engagement</th><th>Messages</th></tr></thead><tbody>
        ${(data.metrics || []).slice(0, 20).map(m => `<tr><td>${esc(m.day)}</td><td>${nf(m.followers)}</td><td>${nf(m.reach)}</td><td>${nf(m.engagement)}</td><td>${nf(m.messages)}</td></tr>`).join('')}
      </tbody></table></div>`;
  } catch (err) { el.innerHTML = `<p class="muted">${esc(err.message)}</p>`; }
}

/* ---------------- Settings ---------------- */
function viewSettings() {
  return `
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><h3>${esc(t('ai_settings'))}</h3></div>
        <form id="settings-form" class="form-grid">
          <label class="wide">AI Base URL<input id="set-base-url" placeholder="https://api.openai.com/v1"></label>
          <label class="wide">AI API Key<input id="set-api-key" type="password" placeholder="sk-..."></label>
          <label class="wide">Model<input id="set-model" placeholder="gpt-4o-mini"></label>
          <label class="wide">System Prompt<textarea id="set-system" rows="3"></textarea></label>
          <label class="wide">${esc(t('welcome_text'))}<textarea id="set-welcome" rows="2"></textarea></label>
          <button type="submit" class="btn btn-primary wide">${esc(t('save_settings'))}</button>
        </form>
      </div>
      <div class="card">
        <div class="card-header"><h3>${esc(t('settings'))}</h3></div>
        <div class="settings-info"><p>${esc(NX.lang === 'fa' ? 'نسخه ۱.۱.۰ — داده‌ها در data/nexa.db ذخیره می‌شوند. رازها در data/secrets.env نگهداری می‌شوند.' : 'v1.1.0 — data lives in data/nexa.db, secrets in data/secrets.env.')}</p></div>
      </div>
    </div>`;
}

async function loadSettings() {
  try {
    const s = await api('/settings');
    const set = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.value = v; };
    set('set-base-url', s.ai_base_url); set('set-api-key', s.ai_api_key); set('set-model', s.ai_model);
    set('set-system', s.ai_system_prompt); set('set-welcome', s.welcome_text);
  } catch (err) { toast(err.message, 'danger'); }
}

async function saveSettingsForm(e) {
  e.preventDefault();
  const val = id => (document.getElementById(id)?.value || '').trim();
  try {
    await api('/settings', { method: 'PUT', body: { ai_base_url: val('set-base-url'), ai_api_key: val('set-api-key'), ai_model: val('set-model'), ai_system_prompt: val('set-system'), welcome_text: val('set-welcome') } });
    toast(t('success'));
  } catch (err) { toast(err.message, 'danger'); }
}

/* ---------------- Team ---------------- */
function viewTeam() {
  return `
    <div class="card">
      <div class="card-header"><h3>${esc(t('team'))}</h3><button class="btn btn-primary" onclick="openInviteLinkModal()">+ ${esc(t('create_invite'))}</button></div>
      <div class="table-wrap"><table class="table" id="team-table"><thead><tr><th>${esc(t('email'))}</th><th>${esc(t('role'))}</th><th>${esc(t('status'))}</th></tr></thead><tbody><tr><td colspan="3">${esc(t('loading'))}</td></tr></tbody></table></div>
    </div>`;
}

async function loadTeam() {
  const tbody = document.querySelector('#team-table tbody');
  if (!tbody) return;
  try {
    const data = await api('/users');
    tbody.innerHTML = data.map(u => `<tr><td>${esc(u.email)}</td><td><span class="pill">${esc(u.role)}</span></td><td>${u.is_active ? '✓' : '—'}</td></tr>`).join('');
  } catch (err) { tbody.innerHTML = `<tr><td colspan="3">${esc(err.message)}</td></tr>`; }
}

function openInviteLinkModal() {
  modal(t('create_invite'), `
    <form id="invite-form" class="form-grid">
      <label class="wide">${esc(t('email'))}<input id="invite-email" type="email" required></label>
      <label>${esc(t('role'))}<select id="invite-role"><option value="member">member</option><option value="admin">admin</option></select></label>
    </form>`, async () => {
    const email = document.getElementById('invite-email').value.trim();
    const role = document.getElementById('invite-role').value;
    try {
      const res = await api('/users/invites', { method: 'POST', body: { email, role } });
      const link = `${window.location.origin}/?invite=${res.invite_token}`;
      copyText(link);
      loadTeam();
    } catch (err) { toast(err.message, 'danger'); }
  }, t('confirm'));
}

/* ---------------- Invite (public) ---------------- */
function viewInvite() {
  return `
    <div class="login-wrap"><div class="login-card">
      <div class="login-brand">${LOGO}<div><div class="login-title">Nexa</div><div class="login-tag">Social Suite</div></div></div>
      <h2>${esc(t('welcome'))}</h2>
      <form id="invite-accept-form" class="login-form">
        <input id="invite-name" class="input" placeholder="${esc(t('full_name'))}" required>
        <input id="invite-password" class="input" type="password" placeholder="${esc(t('password'))}" required minlength="8">
        <button class="btn btn-primary btn-block" type="submit">${esc(t('confirm'))}</button>
      </form>
    </div></div>`;
}

/* ---------------- Routes registry ---------------- */
const ROUTES = [
  { hash: '#dashboard', view: viewDashboard, load: loadDashboard, group: 'workspace', icon: 'dashboard' },
  { hash: '#inbox', view: viewInbox, load: loadConversations, group: 'workspace', icon: 'inbox' },
  { hash: '#accounts', view: viewAccounts, load: loadAccounts, group: 'content', icon: 'accounts' },
  { hash: '#studio', view: viewStudio, load: loadCalendar, group: 'content', icon: 'studio' },
  { hash: '#schedule', view: viewSchedule, load: loadSchedule, group: 'content', icon: 'schedule' },
  { hash: '#automations', view: viewAutomations, load: loadAutomations, group: 'growth', icon: 'automations' },
  { hash: '#analytics', view: viewAnalytics, load: loadAnalytics, group: 'growth', icon: 'analytics' },
  { hash: '#team', view: viewTeam, load: loadTeam, group: 'system', icon: 'team' },
  { hash: '#settings', view: viewSettings, load: loadSettings, group: 'system', icon: 'settings' }
];

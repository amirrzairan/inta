/* ARST guided start + Telegram-first setup. No credential is persisted in the browser. */
'use strict';

let _startAccounts = [];
let _telegramSetup = null;

function viewStart() {
  const fa = NX.lang === 'fa';
  return `
    <div class="start-page">
      <section class="start-hero">
        <div class="start-hero-copy">
          <span class="start-kicker">${icon('spark', 14)} ${fa ? 'شروع ساده و مرحله‌ای' : 'Simple guided start'}</span>
          <h1>${fa ? 'اول تلگرام را درست وصل کنیم.' : 'Let’s connect Telegram first.'}</h1>
          <p>${fa ? 'فقط توکن BotFather را نیاز دارید. ARST اعتبار توکن، هویت بات و وبهوک پیام‌های ورودی را خودش بررسی و تنظیم می‌کند.' : 'You only need a BotFather token. ARST verifies the bot identity and configures inbound delivery for you.'}</p>
          <div class="start-hero-actions">
            <button class="btn btn-primary btn-lg" type="button" onclick="openTelegramWizard()">${icon('telegram', 17)} ${fa ? 'اتصال تلگرام' : 'Connect Telegram'}</button>
            <a class="btn btn-secondary btn-lg" href="https://t.me/BotFather" target="_blank" rel="noopener">${icon('external', 15)} ${fa ? 'باز کردن BotFather' : 'Open BotFather'}</a>
          </div>
          <div class="start-trust"><span>${icon('shield', 13)} ${fa ? 'توکن رمزنگاری می‌شود' : 'Encrypted token storage'}</span><span>${icon('check_circle', 13)} ${fa ? 'اعتبارسنجی واقعی Bot API' : 'Real Bot API verification'}</span><span>${icon('zap', 13)} ${fa ? 'وبهوک خودکار' : 'Automatic webhook'}</span></div>
        </div>
        <div class="start-status-panel" id="start-status-panel">
          <div class="start-status-head"><span>${fa ? 'آمادگی فضای کاری' : 'Workspace readiness'}</span><b id="start-progress-label">۰٪</b></div>
          <div class="start-progress"><i id="start-progress-bar"></i></div>
          <div class="start-status-body" id="start-status-body"><span class="skeleton-line"></span><span class="skeleton-line"></span><span class="skeleton-line"></span></div>
        </div>
      </section>

      <div class="start-section-head"><div><span>${fa ? 'مسیر پیشنهادی' : 'Recommended path'}</span><h2>${fa ? 'چهار قدم تا شروع کار واقعی' : 'Four steps to real operations'}</h2></div><small>${fa ? 'هر مرحله فقط یک کار مشخص دارد.' : 'One clear action per step.'}</small></div>
      <section class="start-steps" id="start-steps">
        ${[1,2,3,4].map(() => '<article class="start-step skeleton"></article>').join('')}
      </section>

      <section class="start-help-grid">
        <article><span class="start-help-icon">${icon('info', 18)}</span><div><b>${fa ? 'توکن تلگرام چیست؟' : 'What is a Telegram token?'}</b><p>${fa ? 'رمزی است که BotFather بعد از ساخت بات می‌دهد. آن را برای هیچ‌کس نفرستید؛ فقط در فرم امن ARST وارد کنید.' : 'BotFather gives it to you after creating a bot. Never share it; only paste it into the encrypted ARST setup.'}</p></div></article>
        <article><span class="start-help-icon">${icon('message', 18)}</span><div><b>${fa ? 'پیام خصوصی چطور می‌رسد؟' : 'How do direct messages arrive?'}</b><p>${fa ? 'کاربر یک‌بار روی Start بات می‌زند؛ سپس پیام با وبهوک امن وارد اینباکس ARST می‌شود.' : 'A user starts the bot once; secure webhook updates then flow into the ARST inbox.'}</p></div></article>
        <article><span class="start-help-icon">${icon('send', 18)}</span><div><b>${fa ? 'انتشار در کانال' : 'Publishing to a channel'}</b><p>${fa ? 'بات را ادمین کانال کنید و @username کانال یا chat_id را به‌عنوان مقصد پیش‌فرض بنویسید.' : 'Make the bot a channel admin and use the channel @username or chat_id as the default destination.'}</p></div></article>
      </section>
    </div>`;
}

async function loadStart() {
  try {
    _startAccounts = await api('/accounts');
    renderStartProgress();
  } catch (error) {
    const body = document.getElementById('start-status-body');
    if (body) body.innerHTML = `<span class="danger-text">${esc(error.message)}</span>`;
  }
}

function renderStartProgress() {
  const fa = NX.lang === 'fa';
  const telegram = _startAccounts.find(account => account.platform === 'telegram');
  const connected = _startAccounts.filter(account => account.status === 'connected').length;
  const complete = [Boolean(telegram), telegram?.status === 'connected', Boolean(telegram?.meta?.last_test_ok), Boolean(connected)].filter(Boolean).length;
  const progress = complete * 25;
  const label = document.getElementById('start-progress-label');
  const bar = document.getElementById('start-progress-bar');
  const statusBody = document.getElementById('start-status-body');
  if (label) label.textContent = `${nf(progress)}٪`;
  if (bar) bar.style.width = `${progress}%`;
  if (statusBody) statusBody.innerHTML = `
    <div><span class="start-dot ${telegram ? 'ok' : ''}"></span><b>${fa ? 'بات تلگرام' : 'Telegram bot'}</b><em>${telegram ? esc(telegram.handle || telegram.title) : (fa ? 'متصل نشده' : 'Not connected')}</em></div>
    <div><span class="start-dot ${telegram?.status === 'connected' ? 'ok' : telegram ? 'warn' : ''}"></span><b>${fa ? 'پیام ورودی' : 'Inbound messages'}</b><em>${telegram?.status === 'connected' ? (fa ? 'آماده' : 'Ready') : telegram ? (fa ? 'نیازمند تکمیل وبهوک' : 'Webhook needs attention') : '—'}</em></div>
    <div><span class="start-dot ${connected ? 'ok' : ''}"></span><b>${fa ? 'کانال عملیاتی' : 'Operational channels'}</b><em>${nf(connected)}</em></div>`;

  const root = document.getElementById('start-steps');
  if (!root) return;
  const isAdmin = ['owner', 'admin'].includes(NX.user?.role);
  const steps = [
    {
      done: Boolean(telegram), icon: 'telegram', title: fa ? 'اتصال بات تلگرام' : 'Connect a Telegram bot',
      text: telegram ? (fa ? `${telegram.handle || telegram.title} به فضای کاری اضافه شده است.` : `${telegram.handle || telegram.title} is in your workspace.`) : (fa ? 'توکن BotFather را اعتبارسنجی و امن ذخیره کنید.' : 'Verify and securely store a BotFather token.'),
      action: `<button class="btn ${telegram ? 'btn-secondary' : 'btn-primary'} btn-sm" ${!isAdmin ? 'disabled' : ''} onclick="openTelegramWizard()">${telegram ? (fa ? 'اتصال بات دیگر' : 'Add another bot') : (fa ? 'شروع اتصال' : 'Start setup')}</button>`,
    },
    {
      done: telegram?.status === 'connected', icon: 'zap', title: fa ? 'فعال‌سازی پیام‌های ورودی' : 'Enable inbound messages',
      text: telegram?.status === 'connected' ? (fa ? 'وبهوک امن فعال است و پیام‌ها وارد اینباکس می‌شوند.' : 'Secure webhook is active and messages reach the inbox.') : (fa ? 'ARST وبهوک را روی آدرس HTTPS سرور ثبت می‌کند.' : 'ARST registers a webhook on your public HTTPS address.'),
      action: telegram ? `<button class="btn btn-secondary btn-sm" onclick="checkTelegramSetup(${telegram.id})">${fa ? 'بررسی وضعیت' : 'Check status'}</button>` : `<button class="btn btn-ghost btn-sm" disabled>${fa ? 'بعد از اتصال' : 'After connection'}</button>`,
    },
    {
      done: Boolean(telegram?.meta?.last_test_ok), icon: 'send', title: fa ? 'ارسال پیام آزمایشی' : 'Send a test message',
      text: fa ? 'بات را در یک چت Start کنید یا ادمین کانال کنید، سپس تحویل واقعی را تست کنید.' : 'Start the bot in a chat or make it channel admin, then test real delivery.',
      action: telegram ? `<button class="btn btn-secondary btn-sm" onclick="openTelegramTest(${telegram.id})">${fa ? 'ارسال تست' : 'Send test'}</button>` : `<button class="btn btn-ghost btn-sm" disabled>${fa ? 'بعد از اتصال' : 'After connection'}</button>`,
    },
    {
      done: Boolean(connected), icon: 'inbox', title: fa ? 'شروع کار با اینباکس' : 'Start using the inbox',
      text: fa ? 'گفتگوهای واقعی را ببینید، پاسخ دهید و وضعیت پیگیری را مشخص کنید.' : 'See real conversations, reply, and track their status.',
      action: `<button class="btn btn-secondary btn-sm" onclick="navigate('#inbox')">${fa ? 'باز کردن اینباکس' : 'Open inbox'}</button>`,
    },
  ];
  root.innerHTML = steps.map((step, index) => `<article class="start-step ${step.done ? 'is-done' : ''}"><span class="start-step-number">${step.done ? icon('check', 15) : nf(index + 1)}</span><span class="start-step-icon">${icon(step.icon, 20)}</span><div><h3>${esc(step.title)}</h3><p>${esc(step.text)}</p></div><div class="start-step-action">${step.action}</div></article>`).join('');
}

function telegramFriendlyError(message) {
  const fa = NX.lang === 'fa';
  const value = String(message || '');
  if (/already connected/i.test(value)) return fa ? 'این بات قبلاً به ARST متصل شده است.' : value;
  if (/token|unauthorized|verified/i.test(value)) return fa ? 'توکن معتبر نیست. توکن جدید را دقیقاً از BotFather کپی کنید.' : value;
  if (/BASE_URL|HTTPS/i.test(value)) return fa ? 'برای پیام‌های ورودی باید BASE_URL سرور یک آدرس عمومی HTTPS باشد.' : value;
  return value;
}

function openTelegramWizard() {
  if (!['owner', 'admin'].includes(NX.user?.role)) return toast(t('admin_only'), 'warning');
  document.querySelector('.telegram-wizard-modal')?.remove();
  _telegramSetup = { step: 1, token: '', bot: null, title: '', chatId: '', result: null, busy: false };
  const modalEl = document.createElement('div');
  modalEl.className = 'modal telegram-wizard-modal';
  modalEl.innerHTML = `<div class="modal-backdrop" data-tg-close></div><div class="modal-content telegram-wizard" role="dialog" aria-modal="true" aria-label="Telegram setup"><div class="modal-header"><div><span class="tg-modal-kicker">Telegram Bot API</span><h3>${NX.lang === 'fa' ? 'اتصال تلگرام' : 'Connect Telegram'}</h3></div><button class="icon-btn" data-tg-close>${icon('x',16)}</button></div><div class="telegram-wizard-body" id="telegram-wizard-body"></div></div>`;
  modalEl.querySelectorAll('[data-tg-close]').forEach(node => node.addEventListener('click', closeTelegramWizard));
  document.body.appendChild(modalEl);
  renderTelegramWizard();
}

function closeTelegramWizard() {
  if (_telegramSetup) _telegramSetup.token = '';
  _telegramSetup = null;
  document.querySelector('.telegram-wizard-modal')?.remove();
}

function telegramWizardSteps() {
  const fa = NX.lang === 'fa';
  return `<div class="tg-stepper"><span class="${_telegramSetup.step >= 1 ? 'active' : ''} ${_telegramSetup.step > 1 ? 'done' : ''}"><i>${_telegramSetup.step > 1 ? '✓' : '۱'}</i><b>${fa ? 'توکن' : 'Token'}</b></span><em></em><span class="${_telegramSetup.step >= 2 ? 'active' : ''} ${_telegramSetup.step > 2 ? 'done' : ''}"><i>${_telegramSetup.step > 2 ? '✓' : '۲'}</i><b>${fa ? 'تنظیم' : 'Configure'}</b></span><em></em><span class="${_telegramSetup.step >= 3 ? 'active' : ''}"><i>۳</i><b>${fa ? 'آماده' : 'Ready'}</b></span></div>`;
}

function renderTelegramWizard() {
  const root = document.getElementById('telegram-wizard-body');
  if (!root || !_telegramSetup) return;
  const fa = NX.lang === 'fa';
  let content = '';
  if (_telegramSetup.step === 1) content = `
    <div class="tg-wizard-copy"><span class="tg-illustration">${icon('telegram',30)}</span><div><h4>${fa ? 'توکن بات را وارد کنید' : 'Paste your bot token'}</h4><p>${fa ? 'در تلگرام به @BotFather پیام دهید، /newbot را بزنید و توکنی شبیه 123456:AA… را اینجا قرار دهید.' : 'Message @BotFather, use /newbot, and paste the token that looks like 123456:AA… here.'}</p></div></div>
    <form id="telegram-token-form" class="tg-form"><label><span>${fa ? 'Bot Token' : 'Bot token'}</span><div class="secret-input"><input class="input ltr-field" id="tg-token" type="password" required autocomplete="off" spellcheck="false" placeholder="123456789:AA…"><button type="button" class="secret-toggle" id="tg-token-toggle" aria-label="show">${icon('eye',15)}</button></div><small>${icon('shield',12)} ${fa ? 'توکن فقط برای اعتبارسنجی ارسال می‌شود و بعد از اتصال رمزنگاری خواهد شد.' : 'The token is verified first and encrypted only after you connect.'}</small></label><div class="tg-inline-error" id="tg-error" role="alert"></div><div class="tg-wizard-actions"><a class="btn btn-secondary" href="https://t.me/BotFather" target="_blank" rel="noopener">${icon('external',14)} BotFather</a><button class="btn btn-primary" id="tg-verify" type="submit">${icon('check_circle',15)} ${fa ? 'بررسی توکن' : 'Verify token'}</button></div></form>`;
  if (_telegramSetup.step === 2) content = `
    <div class="tg-bot-found"><span>${icon('check_circle',22)}</span><div><small>${fa ? 'بات معتبر پیدا شد' : 'Verified bot found'}</small><b>${esc(_telegramSetup.bot?.first_name || 'Telegram Bot')}</b><em>@${esc(_telegramSetup.bot?.username || '')}</em></div></div>
    <form id="telegram-config-form" class="tg-form"><label><span>${fa ? 'نام نمایشی در ARST' : 'Display name in ARST'}</span><input class="input" id="tg-title" maxlength="160" value="${esc(_telegramSetup.title || _telegramSetup.bot?.first_name || '')}" required><small>${fa ? 'نامی کوتاه و واضح برای اعضای تیم.' : 'A short, clear name for your team.'}</small></label><label><span>${fa ? 'مقصد پیش‌فرض انتشار' : 'Default publish destination'} <i>${fa ? 'اختیاری' : 'Optional'}</i></span><input class="input ltr-field" id="tg-chat-id" maxlength="255" value="${esc(_telegramSetup.chatId)}" placeholder="@channel یا -100…"><small>${fa ? 'برای کانال: بات را ادمین کنید. برای پیام خصوصی می‌توانید فعلاً خالی بگذارید.' : 'For a channel, make the bot admin. You can leave this blank for direct-message inbox only.'}</small></label><div class="tg-readiness ${_telegramSetup.webhookReady ? 'ok' : 'warn'}">${icon(_telegramSetup.webhookReady ? 'check_circle' : 'alert',16)}<div><b>${_telegramSetup.webhookReady ? (fa ? 'HTTPS آماده است' : 'HTTPS is ready') : (fa ? 'فقط ارسال خروجی آماده می‌شود' : 'Outbound-only for now')}</b><span>${_telegramSetup.webhookReady ? (fa ? 'وبهوک پیام‌های ورودی خودکار ثبت می‌شود.' : 'Inbound webhook will be registered automatically.') : (fa ? 'BASE_URL عمومی HTTPS تنظیم نیست؛ بعداً از وضعیت اتصال آن را فعال کنید.' : 'A public HTTPS BASE_URL is not configured; enable it later from connection status.')}</span></div></div><div class="tg-inline-error" id="tg-error" role="alert"></div><div class="tg-wizard-actions"><button class="btn btn-secondary" type="button" id="tg-back">${fa ? 'بازگشت' : 'Back'}</button><button class="btn btn-primary" id="tg-connect" type="submit">${icon('zap',15)} ${fa ? 'اتصال امن بات' : 'Connect bot securely'}</button></div></form>`;
  if (_telegramSetup.step === 3) {
    const account = _telegramSetup.result?.account || {};
    const webhook = _telegramSetup.result?.telegram?.webhook || {};
    content = `<div class="tg-success"><span class="tg-success-icon">${icon('check',30)}</span><h4>${fa ? 'بات تلگرام متصل شد' : 'Telegram bot connected'}</h4><p><b>${esc(account.title || '')}</b> <span>${esc(account.handle || '')}</span></p><div class="tg-result-grid"><div><span>${icon('check_circle',15)}</span><b>${fa ? 'توکن' : 'Token'}</b><small>${fa ? 'معتبر و رمزنگاری‌شده' : 'Verified and encrypted'}</small></div><div class="${webhook.ok ? '' : 'warn'}"><span>${icon(webhook.ok ? 'check_circle' : 'alert',15)}</span><b>${fa ? 'پیام ورودی' : 'Inbound messages'}</b><small>${webhook.ok ? (fa ? 'وبهوک فعال' : 'Webhook active') : (fa ? 'نیازمند HTTPS' : 'HTTPS required')}</small></div><div><span>${icon('send',15)}</span><b>${fa ? 'ارسال خروجی' : 'Outbound send'}</b><small>${fa ? 'آماده تست' : 'Ready to test'}</small></div></div>${!webhook.ok ? `<div class="tg-final-warning">${icon('info',15)} ${esc(telegramFriendlyError(webhook.detail))}</div>` : ''}<div class="tg-wizard-actions"><button class="btn btn-secondary" type="button" id="tg-finish">${fa ? 'بستن' : 'Close'}</button><button class="btn btn-primary" type="button" id="tg-send-test">${icon('send',15)} ${fa ? 'ارسال پیام آزمایشی' : 'Send a test message'}</button></div></div>`;
  }
  root.innerHTML = `${telegramWizardSteps()}<div class="tg-step-content">${content}</div>`;
  bindTelegramWizard();
}

function bindTelegramWizard() {
  const tokenForm = document.getElementById('telegram-token-form');
  if (tokenForm) {
    document.getElementById('tg-token-toggle')?.addEventListener('click', () => {
      const input = document.getElementById('tg-token'); input.type = input.type === 'password' ? 'text' : 'password';
    });
    tokenForm.addEventListener('submit', inspectTelegramToken);
  }
  document.getElementById('tg-back')?.addEventListener('click', () => { _telegramSetup.step = 1; renderTelegramWizard(); });
  document.getElementById('telegram-config-form')?.addEventListener('submit', connectTelegramBot);
  document.getElementById('tg-finish')?.addEventListener('click', () => { closeTelegramWizard(); refreshAfterTelegramChange(); });
  document.getElementById('tg-send-test')?.addEventListener('click', () => {
    const account = _telegramSetup?.result?.account; closeTelegramWizard(); refreshAfterTelegramChange(); if (account) openTelegramTest(account.id, account.external_id || '');
  });
}

async function inspectTelegramToken(event) {
  event.preventDefault();
  const input = document.getElementById('tg-token');
  const error = document.getElementById('tg-error');
  const button = document.getElementById('tg-verify');
  _telegramSetup.token = input.value.trim();
  if (!_telegramSetup.token) return;
  button.disabled = true; button.innerHTML = `${icon('refresh',15)} ${NX.lang === 'fa' ? 'در حال بررسی…' : 'Verifying…'}`;
  error.textContent = '';
  try {
    const result = await api('/accounts/telegram/inspect', { method: 'POST', body: { bot_token: _telegramSetup.token } });
    _telegramSetup.bot = result.bot; _telegramSetup.title = result.bot.first_name || ''; _telegramSetup.webhookReady = result.webhook_ready; _telegramSetup.step = 2; renderTelegramWizard();
  } catch (err) {
    error.textContent = telegramFriendlyError(err.message); button.disabled = false; button.innerHTML = `${icon('check_circle',15)} ${NX.lang === 'fa' ? 'بررسی دوباره' : 'Verify again'}`;
  }
}

async function connectTelegramBot(event) {
  event.preventDefault();
  const error = document.getElementById('tg-error');
  const button = document.getElementById('tg-connect');
  _telegramSetup.title = document.getElementById('tg-title').value.trim();
  _telegramSetup.chatId = document.getElementById('tg-chat-id').value.trim();
  button.disabled = true; button.innerHTML = `${icon('refresh',15)} ${NX.lang === 'fa' ? 'در حال اتصال…' : 'Connecting…'}`; error.textContent = '';
  try {
    _telegramSetup.result = await api('/accounts/telegram/connect', { method: 'POST', body: { bot_token: _telegramSetup.token, title: _telegramSetup.title, default_chat_id: _telegramSetup.chatId } });
    _telegramSetup.token = ''; _telegramSetup.step = 3; renderTelegramWizard();
  } catch (err) {
    error.textContent = telegramFriendlyError(err.message); button.disabled = false; button.innerHTML = `${icon('zap',15)} ${NX.lang === 'fa' ? 'تلاش دوباره' : 'Try again'}`;
  }
}

function refreshAfterTelegramChange() {
  if (NX.route === '#start') loadStart();
  if (NX.route === '#accounts' && typeof loadAccounts === 'function') loadAccounts();
}

async function checkTelegramSetup(id) {
  try {
    const result = await api(`/accounts/${id}/telegram/status`);
    if (result.code === 'ready') toast(NX.lang === 'fa' ? 'تلگرام و وبهوک کاملاً آماده‌اند.' : 'Telegram and webhook are ready.');
    else toast(telegramFriendlyError(result.detail), 'warning');
    refreshAfterTelegramChange();
  } catch (error) { toast(telegramFriendlyError(error.message), 'danger'); }
}

async function activateTelegramWebhook(id) {
  try {
    const result = await api(`/accounts/${id}/telegram/webhook`, { method: 'POST' });
    toast(result.ok ? (NX.lang === 'fa' ? 'وبهوک تلگرام فعال شد.' : 'Telegram webhook activated.') : telegramFriendlyError(result.detail), result.ok ? 'success' : 'warning');
    refreshAfterTelegramChange();
  } catch (error) { toast(telegramFriendlyError(error.message), 'danger'); }
}

function openTelegramTest(id, defaultTo = '') {
  const fa = NX.lang === 'fa';
  defaultTo ||= (_startAccounts.find(account => account.id === id)?.external_id || '');
  modal(fa ? 'ارسال آزمایشی تلگرام' : 'Telegram delivery test', `<div class="test-message-intro">${icon('telegram',22)}<div><b>${fa ? 'تحویل واقعی با Bot API' : 'Real Bot API delivery'}</b><p>${fa ? 'برای چت خصوصی، ابتدا در تلگرام روی Start بات بزنید. برای کانال، بات باید ادمین باشد.' : 'For a direct chat, start the bot first. For a channel, the bot must be an admin.'}</p></div></div><form id="telegram-test-form" class="form-grid"><label class="wide"><span>${fa ? 'مقصد' : 'Destination'} <em>*</em></span><input class="input ltr-field" id="tg-test-to" value="${esc(defaultTo)}" required placeholder="@channel یا chat_id"></label><label class="wide"><span>${fa ? 'پیام آزمایشی' : 'Test message'} <em>*</em></span><textarea class="input" id="tg-test-text" maxlength="500" required>${fa ? 'سلام! اتصال تلگرام ARST با موفقیت برقرار شد ✅' : 'Hello! Your ARST Telegram connection is working ✅'}</textarea></label></form>`, async values => {
    try {
      const result = await api(`/accounts/${id}/send-test`, { method: 'POST', body: { to: values['tg-test-to'], text: values['tg-test-text'] } });
      toast(result.ok ? (fa ? 'پیام با موفقیت تحویل شد.' : 'Message delivered successfully.') : telegramFriendlyError(result.detail), result.ok ? 'success' : 'warning');
      refreshAfterTelegramChange();
    } catch (error) { toast(telegramFriendlyError(error.message), 'danger'); }
  }, fa ? 'ارسال پیام' : 'Send message', { wide: true });
}

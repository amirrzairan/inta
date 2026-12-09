/* ARST visual website page builder · draft/publish workflow + same-origin preview */
'use strict';

const _siteBuilder = {
  pages: [],
  page: null,
  content: {},
  tab: 'content',
  device: 'desktop',
  dirty: false,
  loading: false,
  previewTimer: null,
};

function viewSiteBuilder() {
  const fa = NX.lang === 'fa';
  return `
    <div class="site-builder-page">
      <header class="builder-heading">
        <div><div class="builder-kicker">${icon('grid-3', 14)} ${fa ? 'مدیریت سایت عمومی' : 'Public website'}</div><h1>${fa ? 'صفحه‌ساز ARST' : 'ARST Site Builder'}</h1><p>${fa ? 'متن، ترتیب بخش‌ها، SEO و رنگ صفحات را ویرایش کنید؛ تغییرات تا زمان انتشار روی سایت اصلی دیده نمی‌شوند.' : 'Edit content, section order, SEO and page color. Changes stay private until you publish.'}</p></div>
        <div class="builder-heading-actions">
          <span class="builder-save-state" id="builder-save-state">${fa ? 'همه تغییرات ذخیره شده‌اند' : 'All changes saved'}</span>
          <button class="btn btn-secondary" type="button" onclick="discardSiteBuilderDraft()">${icon('x', 14)} ${fa ? 'لغو پیش‌نویس' : 'Discard draft'}</button>
          <button class="btn btn-secondary" id="builder-save" type="button" onclick="saveSiteBuilderDraft()">${icon('save', 14)} ${fa ? 'ذخیره پیش‌نویس' : 'Save draft'}</button>
          <button class="btn btn-primary" id="builder-publish" type="button" onclick="publishSiteBuilderPage()">${icon('rocket', 14)} ${fa ? 'انتشار' : 'Publish'}</button>
        </div>
      </header>
      <div class="builder-page-tabs" id="builder-page-tabs" role="tablist"><span class="muted">${esc(t('loading'))}</span></div>
      <div class="builder-workspace">
        <section class="builder-editor card" id="builder-editor"><div class="builder-loading">${icon('refresh', 24)}<span>${esc(t('loading'))}</span></div></section>
        <section class="builder-preview card">
          <div class="builder-preview-bar">
            <div><b>${fa ? 'پیش‌نمایش زنده' : 'Live preview'}</b><span id="builder-preview-path">—</span></div>
            <div class="builder-device-switch" role="group" aria-label="${fa ? 'اندازه پیش‌نمایش' : 'Preview size'}">
              <button class="icon-btn active" data-builder-device="desktop" onclick="setSiteBuilderDevice('desktop')" title="Desktop">${icon('dashboard', 15)}</button>
              <button class="icon-btn" data-builder-device="mobile" onclick="setSiteBuilderDevice('mobile')" title="Mobile">${icon('phone', 15)}</button>
              <button class="icon-btn" onclick="reloadSiteBuilderPreview()" title="${esc(t('refresh'))}">${icon('refresh', 15)}</button>
              <a class="icon-btn" id="builder-open-page" href="/" target="_blank" rel="noopener" title="${fa ? 'باز کردن صفحه' : 'Open page'}">${icon('external', 15)}</a>
            </div>
          </div>
          <div class="builder-preview-stage" id="builder-preview-stage">
            <iframe id="builder-preview-frame" title="${fa ? 'پیش‌نمایش صفحه سایت' : 'Website page preview'}" sandbox="allow-scripts allow-same-origin"></iframe>
          </div>
        </section>
      </div>
    </div>`;
}

async function loadSiteBuilder() {
  try {
    _siteBuilder.loading = true;
    _siteBuilder.pages = await api('/site/pages');
    renderSiteBuilderPageTabs();
    const wanted = _siteBuilder.page?.slug || _siteBuilder.pages[0]?.slug;
    if (wanted) await selectSiteBuilderPage(wanted);
  } catch (error) {
    const editor = document.getElementById('builder-editor');
    if (editor) editor.innerHTML = `<div class="empty-state">${icon('alert', 34)}<p>${esc(error.message)}</p><button class="btn btn-secondary" onclick="loadSiteBuilder()">${esc(t('refresh'))}</button></div>`;
  } finally { _siteBuilder.loading = false; }
}

function renderSiteBuilderPageTabs() {
  const root = document.getElementById('builder-page-tabs');
  if (!root) return;
  root.innerHTML = _siteBuilder.pages.map(page => `
    <button type="button" role="tab" class="builder-page-tab ${page.slug === _siteBuilder.page?.slug ? 'active' : ''}" aria-selected="${page.slug === _siteBuilder.page?.slug}" onclick="selectSiteBuilderPage('${page.slug}')">
      <span class="builder-page-tab-icon">${icon(page.slug === 'home' ? 'dashboard' : page.slug === 'blog' ? 'studio' : page.slug === 'contact' ? 'message' : 'shield', 16)}</span>
      <span><b>${esc(page.name)}</b><small>${esc(page.path)}</small></span>
      ${page.status === 'draft' ? `<i>${NX.lang === 'fa' ? 'پیش‌نویس' : 'Draft'}</i>` : ''}
    </button>`).join('');
}

async function selectSiteBuilderPage(slug) {
  if (_siteBuilder.loading && _siteBuilder.page) return;
  if (_siteBuilder.dirty && slug !== _siteBuilder.page?.slug) {
    const proceed = window.confirm(NX.lang === 'fa' ? 'تغییرات ذخیره‌نشده از بین می‌روند. صفحه عوض شود؟' : 'Unsaved changes will be lost. Switch page?');
    if (!proceed) return;
  }
  _siteBuilder.loading = true;
  const editor = document.getElementById('builder-editor');
  if (editor) editor.innerHTML = `<div class="builder-loading">${icon('refresh', 24)}<span>${esc(t('loading'))}</span></div>`;
  try {
    _siteBuilder.page = await api(`/site/pages/${slug}`);
    _siteBuilder.content = JSON.parse(JSON.stringify(_siteBuilder.page.content || {}));
    _siteBuilder.tab = 'content';
    _siteBuilder.dirty = false;
    const index = _siteBuilder.pages.findIndex(page => page.slug === slug);
    if (index >= 0) _siteBuilder.pages[index] = { ..._siteBuilder.pages[index], ..._siteBuilder.page };
    renderSiteBuilderPageTabs();
    renderSiteBuilderEditor();
    updateSiteBuilderToolbar();
    loadSiteBuilderPreviewPath();
  } catch (error) { toast(error.message, 'danger'); }
  finally { _siteBuilder.loading = false; }
}

function renderSiteBuilderEditor() {
  const root = document.getElementById('builder-editor');
  const page = _siteBuilder.page;
  if (!root || !page) return;
  const fa = NX.lang === 'fa';
  const tabs = [
    ['content', fa ? 'محتوا' : 'Content'],
    ['sections', fa ? 'بخش‌ها' : 'Sections'],
    ['seo', 'SEO'],
    ['design', fa ? 'طراحی' : 'Design'],
  ];
  root.innerHTML = `
    <div class="builder-editor-head">
      <div><div class="card-title">${icon('edit', 16)}<h3>${esc(page.name)}</h3></div><p>${esc(page.description)}</p></div>
      <span class="status-pill ${page.status === 'draft' ? 'warn' : 'ok'}" id="builder-status-pill">${page.status === 'draft' ? (fa ? 'پیش‌نویس' : 'Draft') : (fa ? 'منتشرشده' : 'Published')}</span>
    </div>
    <div class="builder-editor-tabs" role="tablist">${tabs.map(([id, label]) => `<button type="button" class="${_siteBuilder.tab === id ? 'active' : ''}" onclick="setSiteBuilderTab('${id}')">${label}</button>`).join('')}</div>
    <div class="builder-editor-body" id="builder-editor-body">${siteBuilderTabHtml()}</div>
    <footer class="builder-editor-foot"><span>${fa ? 'نسخه انتشار' : 'Published revision'} <b id="builder-revision">${nf(page.revision)}</b></span><button class="builder-reset-link" type="button" onclick="restoreSiteBuilderDefaults()">${fa ? 'بازگردانی محتوای اولیه' : 'Restore defaults'}</button><span>${page.updated_at ? `${fa ? 'آخرین تغییر' : 'Last update'}: ${esc(fmtDate(page.updated_at))}` : ''}</span></footer>`;
  bindSiteBuilderInputs();
}

function setSiteBuilderTab(tab) {
  _siteBuilder.tab = tab;
  renderSiteBuilderEditor();
}

function siteBuilderTabHtml() {
  if (!_siteBuilder.page) return '';
  if (_siteBuilder.tab === 'sections') return siteBuilderSectionsHtml();
  const fields = _siteBuilder.page.fields.filter(field => (field.group || 'content') === _siteBuilder.tab);
  if (!fields.length) return `<div class="empty-state small">${icon('info', 28)}<p>${NX.lang === 'fa' ? 'تنظیمی در این بخش نیست.' : 'No settings in this section.'}</p></div>`;
  return `<div class="builder-fields">${fields.map(field => siteBuilderFieldHtml(field)).join('')}</div>`;
}

function siteBuilderFieldHtml(field) {
  const value = _siteBuilder.content[field.key] ?? field.default ?? '';
  const count = String(value).length;
  const wide = field.type === 'textarea' ? 'wide' : '';
  if (field.type === 'textarea') return `<label class="builder-field ${wide}"><span>${esc(field.label)} <small data-builder-count="${esc(field.key)}">${nf(count)} / ${nf(field.limit)}</small></span><textarea class="input" rows="${field.group === 'seo' ? 3 : 4}" maxlength="${field.limit}" data-builder-field="${esc(field.key)}">${esc(value)}</textarea></label>`;
  if (field.type === 'color') return `<label class="builder-field builder-color-field"><span>${esc(field.label)}</span><div><input type="color" value="${esc(value)}" data-builder-field="${esc(field.key)}"><input class="input ltr-field" value="${esc(value)}" maxlength="7" pattern="#[0-9a-fA-F]{6}" data-builder-color-text="${esc(field.key)}"></div></label>`;
  return `<label class="builder-field ${wide}"><span>${esc(field.label)} <small data-builder-count="${esc(field.key)}">${nf(count)} / ${nf(field.limit)}</small></span><input class="input ${field.type === 'url' ? 'ltr-field' : ''}" type="${field.type === 'url' ? 'text' : 'text'}" value="${esc(value)}" maxlength="${field.limit}" data-builder-field="${esc(field.key)}"></label>`;
}

function siteBuilderSectionsHtml() {
  const fa = NX.lang === 'fa';
  const order = Array.isArray(_siteBuilder.content._sections) ? _siteBuilder.content._sections : _siteBuilder.page.sections.map(s => s.id);
  const hidden = new Set(_siteBuilder.content._hidden_sections || []);
  const labels = new Map(_siteBuilder.page.sections.map(section => [section.id, section.label]));
  return `<div class="builder-sections-note">${icon('info', 15)}<span>${fa ? 'ترتیب بخش‌ها را تغییر دهید یا بخش غیرضروری را موقتاً پنهان کنید. هدر و فوتر همیشه نمایش داده می‌شوند.' : 'Reorder sections or temporarily hide one. Header and footer remain visible.'}</span></div><ol class="builder-section-list">${order.map((id, index) => `
    <li class="${hidden.has(id) ? 'is-hidden' : ''}">
      <span class="builder-drag-handle">${icon('menu', 16)}</span><span class="builder-section-number">${nf(index + 1)}</span><b>${esc(labels.get(id) || id)}</b>
      <div><button class="icon-btn" type="button" onclick="moveSiteBuilderSection('${id}', -1)" ${index === 0 ? 'disabled' : ''} title="${fa ? 'بالاتر' : 'Move up'}">${icon('chevron_up', 14)}</button><button class="icon-btn" type="button" onclick="moveSiteBuilderSection('${id}', 1)" ${index === order.length - 1 ? 'disabled' : ''} title="${fa ? 'پایین‌تر' : 'Move down'}">${icon('chevron_down', 14)}</button><button class="btn btn-ghost btn-sm" type="button" onclick="toggleSiteBuilderSection('${id}')">${hidden.has(id) ? (fa ? 'نمایش' : 'Show') : (fa ? 'پنهان' : 'Hide')}</button></div>
    </li>`).join('')}</ol>`;
}

function bindSiteBuilderInputs() {
  document.querySelectorAll('[data-builder-field]').forEach(input => {
    input.addEventListener('input', () => {
      _siteBuilder.content[input.dataset.builderField] = input.value;
      const count = document.querySelector(`[data-builder-count="${input.dataset.builderField}"]`);
      if (count) count.textContent = `${nf(input.value.length)} / ${nf(input.maxLength)}`;
      const colorText = document.querySelector(`[data-builder-color-text="${input.dataset.builderField}"]`);
      if (input.type === 'color' && colorText) colorText.value = input.value;
      markSiteBuilderDirty();
    });
  });
  document.querySelectorAll('[data-builder-color-text]').forEach(input => {
    input.addEventListener('input', () => {
      const key = input.dataset.builderColorText;
      if (/^#[0-9a-f]{6}$/i.test(input.value)) {
        _siteBuilder.content[key] = input.value;
        const picker = document.querySelector(`[data-builder-field="${key}"]`);
        if (picker) picker.value = input.value;
        markSiteBuilderDirty();
      }
    });
  });
}

function markSiteBuilderDirty() {
  _siteBuilder.dirty = true;
  updateSiteBuilderToolbar();
  clearTimeout(_siteBuilder.previewTimer);
  _siteBuilder.previewTimer = setTimeout(sendSiteBuilderPreview, 100);
}

function updateSiteBuilderToolbar() {
  const state = document.getElementById('builder-save-state');
  const save = document.getElementById('builder-save');
  if (state) {
    state.textContent = _siteBuilder.dirty
      ? (NX.lang === 'fa' ? 'تغییر ذخیره‌نشده' : 'Unsaved change')
      : (NX.lang === 'fa' ? 'همه تغییرات ذخیره شده‌اند' : 'All changes saved');
    state.classList.toggle('is-dirty', _siteBuilder.dirty);
  }
  if (save) save.disabled = !_siteBuilder.dirty || _siteBuilder.loading;
}

function moveSiteBuilderSection(id, delta) {
  const order = [...(_siteBuilder.content._sections || [])];
  const index = order.indexOf(id), next = index + delta;
  if (index < 0 || next < 0 || next >= order.length) return;
  [order[index], order[next]] = [order[next], order[index]];
  _siteBuilder.content._sections = order;
  markSiteBuilderDirty();
  renderSiteBuilderEditor();
}

function toggleSiteBuilderSection(id) {
  const hidden = new Set(_siteBuilder.content._hidden_sections || []);
  hidden.has(id) ? hidden.delete(id) : hidden.add(id);
  _siteBuilder.content._hidden_sections = [...hidden];
  markSiteBuilderDirty();
  renderSiteBuilderEditor();
}

async function saveSiteBuilderDraft(silent = false) {
  if (!_siteBuilder.page) return null;
  _siteBuilder.loading = true;
  updateSiteBuilderToolbar();
  try {
    const page = await api(`/site/pages/${_siteBuilder.page.slug}`, { method: 'PUT', body: { content: _siteBuilder.content } });
    _siteBuilder.page = page;
    _siteBuilder.content = JSON.parse(JSON.stringify(page.content));
    _siteBuilder.dirty = false;
    syncSiteBuilderPageSummary();
    renderSiteBuilderEditor();
    updateSiteBuilderToolbar();
    if (!silent) toast(NX.lang === 'fa' ? 'پیش‌نویس ذخیره شد؛ سایت اصلی هنوز تغییر نکرده است.' : 'Draft saved; the live site is unchanged.');
    return page;
  } catch (error) { toast(error.message, 'danger'); return null; }
  finally { _siteBuilder.loading = false; updateSiteBuilderToolbar(); }
}

async function publishSiteBuilderPage() {
  if (!_siteBuilder.page || _siteBuilder.loading) return;
  if (_siteBuilder.dirty && !await saveSiteBuilderDraft(true)) return;
  _siteBuilder.loading = true;
  try {
    const page = await api(`/site/pages/${_siteBuilder.page.slug}/publish`, { method: 'POST' });
    _siteBuilder.page = page;
    _siteBuilder.content = JSON.parse(JSON.stringify(page.content));
    _siteBuilder.dirty = false;
    syncSiteBuilderPageSummary();
    renderSiteBuilderEditor();
    updateSiteBuilderToolbar();
    reloadSiteBuilderPreview();
    toast(NX.lang === 'fa' ? 'صفحه با موفقیت روی سایت منتشر شد.' : 'Page published to the live site.');
  } catch (error) { toast(error.message, 'danger'); }
  finally { _siteBuilder.loading = false; }
}

function discardSiteBuilderDraft() {
  if (!_siteBuilder.page) return;
  confirmModal(NX.lang === 'fa' ? 'پیش‌نویس حذف و آخرین نسخه منتشرشده برگردانده شود؟' : 'Discard the draft and restore the published version?', async () => {
    try {
      const page = await api(`/site/pages/${_siteBuilder.page.slug}/discard`, { method: 'POST' });
      _siteBuilder.page = page; _siteBuilder.content = JSON.parse(JSON.stringify(page.content)); _siteBuilder.dirty = false;
      syncSiteBuilderPageSummary(); renderSiteBuilderEditor(); updateSiteBuilderToolbar(); sendSiteBuilderPreview();
      toast(NX.lang === 'fa' ? 'پیش‌نویس لغو شد.' : 'Draft discarded.');
    } catch (error) { toast(error.message, 'danger'); }
  });
}

function restoreSiteBuilderDefaults() {
  if (!_siteBuilder.page) return;
  confirmModal(NX.lang === 'fa' ? 'مقادیر اولیه این صفحه در پیش‌نویس بارگذاری شود؟ سایت اصلی تا انتشار تغییر نمی‌کند.' : 'Load repository defaults into the draft? The live site will not change until publish.', async () => {
    try {
      const page = await api(`/site/pages/${_siteBuilder.page.slug}/defaults`, { method: 'POST' });
      _siteBuilder.page = page; _siteBuilder.content = JSON.parse(JSON.stringify(page.content)); _siteBuilder.dirty = false;
      syncSiteBuilderPageSummary(); renderSiteBuilderEditor(); updateSiteBuilderToolbar(); sendSiteBuilderPreview();
      toast(NX.lang === 'fa' ? 'مقادیر اولیه در پیش‌نویس بارگذاری شد.' : 'Defaults loaded into the draft.');
    } catch (error) { toast(error.message, 'danger'); }
  });
}

function syncSiteBuilderPageSummary() {
  const index = _siteBuilder.pages.findIndex(item => item.slug === _siteBuilder.page.slug);
  if (index >= 0) _siteBuilder.pages[index] = { ..._siteBuilder.pages[index], ..._siteBuilder.page };
  renderSiteBuilderPageTabs();
}

function loadSiteBuilderPreviewPath() {
  const page = _siteBuilder.page;
  if (!page) return;
  const frame = document.getElementById('builder-preview-frame');
  const path = document.getElementById('builder-preview-path');
  const open = document.getElementById('builder-open-page');
  if (path) path.textContent = page.path;
  if (open) open.href = page.path;
  if (frame) {
    frame.onload = () => { sendSiteBuilderPreview(); setTimeout(sendSiteBuilderPreview, 250); };
    frame.src = `${page.path}${page.path.includes('?') ? '&' : '?'}builder_preview=${Date.now()}`;
  }
}

function sendSiteBuilderPreview() {
  const frame = document.getElementById('builder-preview-frame');
  if (!frame?.contentWindow) return;
  frame.contentWindow.postMessage({ type: 'arst-site-preview', content: _siteBuilder.content }, window.location.origin);
}

function reloadSiteBuilderPreview() { loadSiteBuilderPreviewPath(); }

function setSiteBuilderDevice(device) {
  _siteBuilder.device = device === 'mobile' ? 'mobile' : 'desktop';
  document.getElementById('builder-preview-stage')?.classList.toggle('is-mobile', _siteBuilder.device === 'mobile');
  document.querySelectorAll('[data-builder-device]').forEach(button => button.classList.toggle('active', button.dataset.builderDevice === _siteBuilder.device));
}

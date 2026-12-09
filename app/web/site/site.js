/* ARST public website interactions */
'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function faNumber(value) {
  return Number(value || 0).toLocaleString('fa-IR');
}

function safeSiteUrl(value) {
  if (typeof value !== 'string') return null;
  if ((value.startsWith('/') && !value.startsWith('//')) || value.startsWith('#') || value.startsWith('mailto:')) return value;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? value : null;
  } catch { return null; }
}

function applySiteContent(payload) {
  const content = payload?.content;
  if (!content || typeof content !== 'object') return;
  $$('[data-site-field]').forEach(node => {
    const key = node.dataset.siteField;
    if (typeof content[key] === 'string') node.textContent = content[key];
  });
  $$('[data-site-href]').forEach(node => {
    const value = safeSiteUrl(content[node.dataset.siteHref]);
    if (value) node.setAttribute('href', value);
  });

  if (typeof content.seo_title === 'string' && content.seo_title) {
    document.title = content.seo_title;
    const ogTitle = $('meta[property="og:title"]');
    if (ogTitle) ogTitle.content = content.seo_title;
  }
  const description = $('meta[name="description"]');
  if (description && typeof content.seo_description === 'string') description.content = content.seo_description;
  const ogDescription = $('meta[property="og:description"]');
  if (ogDescription && typeof content.seo_description === 'string') ogDescription.content = content.seo_description;
  if (/^#[0-9a-f]{6}$/i.test(content.accent || '')) {
    document.documentElement.style.setProperty('--violet', content.accent);
    document.documentElement.style.setProperty('--violet-2', content.accent);
  }

  const sections = $$('[data-site-section]');
  const byId = new Map(sections.map(section => [section.dataset.siteSection, section]));
  const order = Array.isArray(content._sections) ? content._sections : [];
  order.forEach(id => {
    const section = byId.get(id);
    if (section?.parentElement) section.parentElement.appendChild(section);
  });
  const hidden = new Set(Array.isArray(content._hidden_sections) ? content._hidden_sections : []);
  sections.forEach(section => { section.hidden = hidden.has(section.dataset.siteSection); });

  const submitLabel = $('.submit-label');
  if (submitLabel) submitLabel.dataset.idleLabel = submitLabel.textContent;
  document.body.dataset.siteRevision = String(payload.revision || 'preview');
  document.body.classList.add('site-content-ready');
}

async function initSiteContent() {
  const slug = document.body.dataset.page;
  if (!slug) return;
  try {
    const response = await fetch(`/api/public/site/pages/${encodeURIComponent(slug)}`);
    if (!response.ok) throw new Error('page content unavailable');
    applySiteContent(await response.json());
  } catch (error) {
    // Repository HTML remains the safe, crawlable fallback.
    console.warn('[ARST site]', error.message);
    document.body.classList.add('site-content-ready');
  }
}

window.addEventListener('message', event => {
  if (event.origin !== window.location.origin || event.data?.type !== 'arst-site-preview') return;
  applySiteContent({ content: event.data.content, revision: 'preview' });
});

function initHeader() {
  const header = $('#site-header');
  const toggle = $('.nav-toggle');
  const nav = $('#site-nav');
  if (!header) return;

  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 18);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  if (!toggle || !nav) return;
  const close = () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('nav-open');
  };
  toggle.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('nav-open', open);
  });
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) close();
  });
  document.addEventListener('click', event => {
    if (nav.classList.contains('open') && !nav.contains(event.target) && !toggle.contains(event.target)) close();
  });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') close();
  });
}

function initReveal() {
  const nodes = $$('.reveal');
  if (!nodes.length) return;
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    nodes.forEach(node => node.classList.add('visible'));
    return;
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -40px', threshold: .08 });
  nodes.forEach((node, index) => {
    node.style.transitionDelay = `${Math.min(index % 4, 3) * 55}ms`;
    observer.observe(node);
  });
}

function initTheme() {
  const actions = $('.nav-actions');
  if (!actions || $('.theme-toggle')) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'theme-toggle';
  button.innerHTML = `
    <svg class="theme-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41"></path></svg>
    <svg class="theme-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"></path></svg>`;
  actions.prepend(button);
  const update = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    button.setAttribute('aria-label', dark ? 'فعال‌کردن حالت روشن' : 'فعال‌کردن حالت تاریک');
    button.title = dark ? 'حالت روشن' : 'حالت تاریک';
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#07111f' : '#ffffff';
  };
  button.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('arst.site.theme', next); } catch { /* storage may be disabled */ }
    update();
  });
  update();
}

function initProductTour() {
  const tabs = $$('[data-tour]');
  const panels = $$('[data-tour-panel]');
  if (!tabs.length || !panels.length) return;
  const order = tabs.map(tab => tab.dataset.tour);
  let current = order[0];
  let timer = null;
  let paused = false;

  const activate = name => {
    if (!order.includes(name)) return;
    current = name;
    tabs.forEach(tab => {
      const active = tab.dataset.tour === name;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    panels.forEach(panel => {
      const active = panel.dataset.tourPanel === name;
      panel.hidden = !active;
      panel.classList.toggle('active', active);
    });
    $$('.tour-progress i').forEach((dot, index) => dot.classList.toggle('active', order[index] === name));
  };
  const advance = () => {
    if (paused || document.hidden) return;
    activate(order[(order.indexOf(current) + 1) % order.length]);
  };
  const restart = () => {
    clearInterval(timer);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(advance, 7000);
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => { activate(tab.dataset.tour); restart(); });
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const delta = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
      const next = tabs[(index + delta + tabs.length) % tabs.length];
      activate(next.dataset.tour);
      next.focus();
      restart();
    });
  });
  const shell = $('.tour-shell');
  shell?.addEventListener('mouseenter', () => { paused = true; });
  shell?.addEventListener('mouseleave', () => { paused = false; });
  shell?.addEventListener('focusin', () => { paused = true; });
  shell?.addEventListener('focusout', () => { paused = false; });
  activate(current);
  restart();
}

function initHealthStatus() {
  const footer = $('.footer-bottom');
  if (!footer) return;
  const status = document.createElement('span');
  status.className = 'public-status';
  status.innerHTML = '<i></i><span>در حال بررسی وضعیت سرویس…</span>';
  footer.appendChild(status);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  fetch('/healthz', { signal: controller.signal })
    .then(response => {
      if (!response.ok) throw new Error('offline');
      return response.json();
    })
    .then(() => {
      status.classList.add('online');
      status.querySelector('span').textContent = 'سرویس اصلی در دسترس است';
    })
    .catch(() => {
      status.classList.add('offline');
      status.querySelector('span').textContent = 'وضعیت سرویس در دسترس نیست';
    })
    .finally(() => clearTimeout(timeout));
}

function initFaq() {
  $$('.faq-grid details').forEach(item => {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      $$('.faq-grid details').forEach(other => {
        if (other !== item) other.open = false;
      });
    });
  });
}

function initContactForm() {
  const form = $('#contact-form');
  if (!form) return;
  const status = $('#form-status');
  const submit = $('#contact-submit');
  const formHeading = $('.form-heading');
  const success = $('#form-success');
  const message = form.elements.message;
  const count = $('[data-message-count]');

  const updateCount = () => { if (count) count.textContent = faNumber(message.value.length); };
  message.addEventListener('input', updateCount);
  updateCount();

  const messages = {
    name: 'لطفاً نام خود را وارد کنید.',
    email: 'یک ایمیل معتبر وارد کنید.',
    message: 'لطفاً درخواست خود را با حداقل ۱۲ نویسه توضیح دهید.',
    consent: 'برای ارسال فرم، تأیید نگهداری اطلاعات لازم است.'
  };

  const clearErrors = () => {
    $$('[aria-invalid="true"]', form).forEach(field => field.removeAttribute('aria-invalid'));
    $$('.field-error', form).forEach(node => { node.textContent = ''; });
    status.textContent = '';
  };

  const validate = () => {
    clearErrors();
    let firstInvalid = null;
    ['name', 'email', 'message'].forEach(name => {
      const field = form.elements[name];
      if (!field.checkValidity()) {
        field.setAttribute('aria-invalid', 'true');
        const error = $(`[data-error="${name}"]`, form);
        if (error) error.textContent = messages[name];
        firstInvalid ||= field;
      }
    });
    if (!form.elements.consent.checked) {
      form.elements.consent.setAttribute('aria-invalid', 'true');
      status.textContent = messages.consent;
      firstInvalid ||= form.elements.consent;
    }
    if (firstInvalid) firstInvalid.focus();
    return !firstInvalid;
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!validate()) return;

    const payload = {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      company: form.elements.company.value.trim(),
      topic: form.elements.topic.value,
      message: form.elements.message.value.trim(),
      consent: form.elements.consent.checked,
      website: form.elements.website.value
    };

    submit.disabled = true;
    submit.querySelector('.submit-label').textContent = 'در حال ارسال…';
    submit.querySelector('.submit-arrow').textContent = '···';
    try {
      const response = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      let data = {};
      try { data = await response.json(); } catch { /* response body is optional */ }
      if (!response.ok) {
        if (response.status === 429) throw new Error('تعداد پیام‌های ارسالی زیاد است؛ لطفاً کمی بعد دوباره تلاش کنید.');
        throw new Error(typeof data.detail === 'string' ? data.detail : 'ارسال پیام انجام نشد. لطفاً دوباره تلاش کنید.');
      }
      form.hidden = true;
      if (formHeading) formHeading.hidden = true;
      success.hidden = false;
      success.focus?.();
    } catch (error) {
      status.textContent = error.message || 'ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.';
    } finally {
      submit.disabled = false;
      const label = submit.querySelector('.submit-label');
      label.textContent = label.dataset.idleLabel || 'ارسال درخواست';
      submit.querySelector('.submit-arrow').textContent = '←';
    }
  });

  $('#send-another')?.addEventListener('click', () => {
    form.reset();
    clearErrors();
    updateCount();
    success.hidden = true;
    if (formHeading) formHeading.hidden = false;
    form.hidden = false;
    form.elements.name.focus();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  $$('[data-year]').forEach(node => { node.textContent = faNumber(new Date().getFullYear()); });
  initSiteContent();
  initTheme();
  initHeader();
  initReveal();
  initProductTour();
  initHealthStatus();
  initFaq();
  initContactForm();
});

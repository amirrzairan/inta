/* ARST public website interactions */
'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function faNumber(value) {
  return Number(value || 0).toLocaleString('fa-IR');
}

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
      submit.querySelector('.submit-label').textContent = 'ارسال درخواست';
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
  initHeader();
  initReveal();
  initFaq();
  initContactForm();
});

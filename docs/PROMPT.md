# پرامپت مادر — بازتولید Nexa Social Suite v1.1.0

> این سند برای بازتولید کامل پروژه از صفر با یک LLM توانمند است. هر بخش به‌تنهایی کافی است تا همان معماری، همان فایل‌ها و همان کیفیت را بازسازی کنید. برای معماری دقیق به [STRUCTURE.md](STRUCTURE.md) و برای اجرا به [DEPLOYMENT.md](DEPLOYMENT.md) مراجعه کنید.

---

## ۳.۱ نقش و هدف

شما یک تیم کامل (architect + backend + frontend + DevOps + QA) هستید. یک اپ **self-hosted** به نام **Nexa Social Suite** بسازید: مدیریت یکپارچهٔ **اینستاگرام (Graph + Private Web API)، واتساپ (Cloud API + companion) و تلگرام (Bot API + MTProto bridge)** با inbox یکپارچه، اتوماسیون AI، زمان‌بندی انتشار و تحلیل.

## ۳.۲ پشته و محدودیت‌ها (الزامی)

- **Backend**: Python 3.11+ · FastAPI · SQLAlchemy 2 (Declarative) · SQLite پیش‌فرض (PostgreSQL سازگار) · APScheduler · PyJWT · cryptography (Fernet) · httpx.
- **Frontend**: SPA تک‌صفحه‌ای **بدون build** — vanilla ES2020 + CSS دستی · RTL/LTR · تم دارک/لایت · دو زبان FA/EN · بدون CDN (آیکون‌ها و نمودارها SVG درون‌خطی).
- **Proxy**: Nginx (TLS/HSTS/gzip/30MB) + Let's Encrypt.
- **Deploy**: systemd (`install.sh`) و Docker (Dockerfile غیر‌روت + compose).
- **صفر وابستگی فرانت** — هیچ npm install در زمان اجرا لازم نیست.
- رازهای JWT/Fernet در اولین boot ساخته و در `data/secrets.env` (chmod 600) ذخیره می‌شوند.

## ۳.۳ ساختار فایل (عیناً همین)

`app/` (config, db, seed, main, api_auth, api_users, api_accounts, api_inbox, api_content, api_webhooks, connectors/, services/automation.py, services/publisher.py, services/webhooks.py, web/{index.html, assets/{core.js, views.js, app.js, app.css, brand/}}) · `bridge/` (bridge.py, adapters/{base,instagram,telegram,whatsapp}.py, sessions.json.example, README.md) · `deploy/` (nginx.conf, nginx-host.conf, nexa.service, nexa-bridge.service) · `install.sh`, `install-from-github.sh`, `update.sh`, `deploy-to-github.sh`, `publish-to-github.sh` · `Dockerfile`, `docker-compose.yml` · `.github/workflows/{ci.yml, release.yml}` · `docs/` · `data/` (gitignore).
در هر فایل **نقش آن در کامنت بالای فایل** نوشته شود.

## ۳.۴ مشخصات کارکردی (باید همه وجود داشته باشند)

1. **Auth**: login PBKDF2 (240k) → JWT (۱۲ ساعت) · دعوت یک‌بارمصرف ۷ روزه برای اعضای تیم · RBAC سه‌سطحی owner/admin/member با رتبه‌بندی سمت سرور (admin نمی‌تواند owner را ویرایش کند).
2. **Channels**: اتصال اکانت‌های پلتفرم‌ها (mode: official|bridge) · توکن‌ها Fernet-encrypted · تست اتصال با دکمهٔ «تست».
3. **Inbox**: لیست گفتگوها (+unread badge) · نمایش thread · پاسخ از همان پنل (تحویل از طریق کانکتور همان پلتفرم) · تغییر وضعیت open/pending/closed · unread=0 بعد از بازکردن.
4. **Studio**: تولید پست با AI (هر endpoint سازگار OpenAI؛ بدون کلید → قالب محلی) · انتشار فوری یا زمان‌بندی · لیست تقویم از `/api/calendar`.
5. **Automations**: قوانین keyword/welcome/comment · امتیازدهی کلیدواژه (طولانی‌تر = امتیاز بیشتر) · toggle فعال/غیرفعال · شمارنده hits.
6. **Analytics**: سری روزانه (followers/reach/engagement/messages) · sparkline/areaChart/donut دست‌ساز SVG.
7. **Settings**: کلیدهای AI (base_url, api_key, model, system_prompt) · welcome_text · ذخیره در جدول settings.
8. **Bridge (اختیاری ولی کامل)**: سرویس لوپ‌بک 127.0.0.1:9099 با `X-Bridge-Token` · سه آداپتور کامل (Instagram Private Web API با کوکی مرورگر · Telegram MTProto/Telethon · WhatsApp via whatsapp-web.js companion) · token-bucket rate-limit · retry با backoff · کدهای خطای پایدار (`session_expired`, `checkpoint_required`, `flood_wait`, ...) · README راهنمای دریافت سشن برای هر سه پلتفرم با هشدار ریسک ToS.
9. **وبهوک‌ها**: تلگرام (secret_token) · متا (HMAC-SHA256 روی raw body) · Bridge → Contact/Conversation upsert + پیام ورودی + اجرای اتوماسیون + تحویل پاسخ.
10. **Scheduler**: `run_due_posts` هر ۲۰ ثانیه (انتشار چندکاناله) · `refresh_metrics` هر ۶ ساعت.

## ۳.۵ مشخصات غیرکارکردی

- امنیت: Fernet برای توکن‌ها · PBKDF2 · HMAC · هدرهای Nginx (HSTS, X-Frame-Options, nosniff, Referrer-Policy) · `esc()` برای هر رندر کاربر · `.gitignore` برای `.env/data/sessions.json`.
- فرانت: تم‌ها با `[data-theme]` · RTL/LTR با `dir` + logical properties · `prefers-reduced-motion` محترم شمرده شود · focus-visible outline · command palette با Ctrl/Cmd+K.
- کد: بدون TODO/placeholder الکی · همهٔ فرم‌ها واقعاً به API وصل‌اند · خطای API با toast به کاربر نشان داده شود.

## ۳.۶ چک‌لیست پذیرش (Acceptance — ۸ سناریو)

1. `uvicorn app.main:app` بدون خطا بالا می‌آید؛ `GET /healthz` → `{"status":"ok"}`.
2. لاگین با owner اولیه (از `ADMIN_EMAIL/ADMIN_PASSWORD` اولین boot) → JWT معتبر.
3. `/api/auth/overview` آماردهی واقعی برمی‌گرداند (users/accounts/followers/unread).
4. پاسخ از inbox: `POST /api/inbox/conversations/1/reply` → `ok:false` با `detail:"Missing access token"` در حالت دمو (بدون crash) — با توکن واقعی `ok:true`.
5. `POST /api/posts` + `POST /api/posts/{id}/publish` → نتیجه در `posts.result` ثبت می‌شود.
6. دعوت: `POST /api/users/invites` → accept با توکن → حساب فعال + auto-login.
7. CI: `python -m compileall -q app bridge` + `node --check` + boot smoke تمام اندپوینت‌ها 200.
8. Docker: `docker build -t nexa .` موفق و کانتینر healthcheck سبز.

## ۳.۷ خروجی‌های تولیدی

کل مخزن Git آمادهٔ push (`.github/workflows`) + `VERSION=1.1.0` + README با screenshots + `docs/` (STRUCTURE/DEPLOYMENT/PROMPT/GITHUB-PUBLISH/PUSH-NOW) + `LICENSE` MIT + `CHANGELOG.md`.

## ۳.۸ دستور نهایی به تیم

> همین حالا کل را بسازید، اجرا کنید و تست کنید — نه بخشی از آن را. اگر چیزی شکست خورد، لاگ را بخوانید و همان‌جا اصلاح کنید؛ هرگز چیزی را «بعداً درست می‌کنیم» رها نکنید.

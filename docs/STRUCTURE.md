# ساختار کامل برنامه — ARST (کاری از امیررضا صالحی) v1.7.0

سند مرجع معماری: نمای کلی، درخت فایل‌ها، نقش هر ماژول، مدل داده، API، جریان‌های داده، فرانت‌اند، امنیت، استقرار و آمار کد. برای پرامپت بازتولید به [PROMPT.md](PROMPT.md) و برای استقرار به [DEPLOYMENT.md](DEPLOYMENT.md) مراجعه کنید.

## ۱) نمای کلی (۵ لایه)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  مرورگر — SPA تک‌صفحه‌ای (بدون build)                                        │
│  index.html → core.js (i18n/آیکون/API/نمودار/modal) → views.js (12 صفحه + ثبت‌نام عمومی) → app.js (پوسته/روت) │
│  فونت/آیکون/نمودار همه داخلی (SVG دست‌ساز، بدون CDN)                           │
└───────────────────────────────┬──────────────────────────────────────────────┘
                                │ HTTPS · JWT (Bearer)
┌───────────────────────────────▼──────────────────────────────────────────────┐
│  لایه پروکسی: Nginx  (TLS/HSTS/gzip/۳۰MB upload) + Let's Encrypt             │
└───────────────────────────────┬──────────────────────────────────────────────┘
┌───────────────────────────────▼──────────────────────────────────────────────┐
│  اپلیکیشن: FastAPI + Uvicorn  (127.0.0.1:8080)                                │
│  روترها: auth · users · accounts · inbox · content · webhooks                 │
│  سرویس‌ها: automation · publisher (APScheduler) · webhooks                     │
│  کانکتورها: Instagram Graph · WhatsApp Cloud · Telegram Bot · Bridge          │
└───────────────────────────────┬──────────────────────────────────────────────┘
┌───────────────────────────────▼──────────────────────────────────────────────┐
│  داده: SQLAlchemy 2 → SQLite (پیش‌فرض) یا PostgreSQL                          │
│  فایل: data/nexa.db · data/media/* · data/secrets.env                          │
└──────────────────────────────────────────────────────────────────────────────┘
        ▲                                                    ▲
        │ وبهوک (تلگرام / متا)                                │ Bridge (loopback 9099)
┌───────┴──────────────┐                          ┌──────────┴─────────────────┐
│ Telegram · Meta (IG/WA) │                        │ bridge/bridge.py (اختیاری) │
└────────────────────────┘                          └────────────────────────────┘
```

## ۲) درخت فایل‌ها (با نقش هر فایل)

```
nexa/
├── app/
│   ├── main.py                ساخت اپ، CORS، mount استاتیک/مدیا، SPA fallback، lifespan، /healthz ریشه
│   ├── config.py              مسیرها، بوت‌استرپ JWT/Fernet در data/secrets.env، current_claims، encrypt/decrypt
│   ├── db.py                  Base + مدل‌ها + utcnow + get_db + ensure_schema (مهاجرت سبک additive)
│   ├── seed.py                PBKDF2 (۲۴۰هزار دور) + verify + init_db + داده دمو
│   │
│   ├── api_auth.py            login، me، overview (آمار واقعی)، activity، /api/healthz
│   ├── api_users.py           CRUD کاربران، دعوت‌نامه، تغییر رمز، RBAC با رتبه‌بندی
│   ├── api_accounts.py        CRUD کانال‌ها، تست اتصال، حذف+لاگ
│   ├── api_inbox.py           گفتگوها/پیام‌ها/پاسخ/وضعیت/مخاطبین
│   ├── api_content.py         پست/زمان‌بندی/تقویم، اتوماسیون CRUD، آپلود مدیا، تحلیل، تنظیمات، استودیو AI
│   ├── api_webhooks.py        هندلرهای تلگرام/متا/Bridge + نرمال‌سازی به مخاطب/گفتگو/اتوماسیون
│   ├── api_public.py          فرم تماس سایت عمومی + ضداسپم/rate limit + دسترسی مدیریتی پیام‌ها
│   │
│   ├── connectors/__init__.py ۴ کانکتور + SendResult + for_account() (Strategy)
│   ├── services/automation.py match_rules()، ai_reply()، generate_post()، welcome_text()
│   ├── services/publisher.py  APScheduler: run_due_posts هر ۲۰ثانیه + refresh_metrics هر ۶ساعت
│   ├── services/webhooks.py   نرمال‌سازی وبهوک‌ها → upsert مخاطب/گفتگو + پاسخ خودکار
│   │
│   └── web/
│       ├── index.html         پوسته پنل کلاسیک در `/classic`
│       ├── site/              سایت عمومی `/` + وبلاگ `/blog` + تماس `/contact` (HTML/CSS/JS بدون build)
│       ├── v2/                کابین Aurora در `/v2/`
│       └── assets/
│           ├── core.js        NX (state)، I18N (~۱۲۰ کلید × ۲ زبان)، icon() (۴۰+ SVG آیکون)، esc()،
│           │                  api() با مدیریت 401، toast/modal/confirmModal/copyText، فرمت عدد/تاریخ،
│           │                  نمودارها: sparkline/areaChart/barChart/hbar/donut
│           ├── views.js       12 صفحه + ROUTES (+ صفحه ثبت‌نام عمومی `#register` و صفحه دعوت)
│           ├── app.js         renderShell (سایدبار navy + topbar + statusbar)، route/navigate،
│           │                  renderLogin (split-screen)، openCommandPalette (Ctrl/Cmd+K)،
│           │                  پنل اعلان‌ها، unread badge سایدبار، میان‌برها، boot()
│           ├── app.css        دیزاین‌سیستم enterprise: توکن‌های تم ([data-theme])، سایدبار navy،
│           │                  KPIهای data-driven متراکم، جداول zebra، RTL/LTR، media queries،
│           │                  prefers-reduced-motion
│           └── brand/         logo.svg · logo-mono.svg · logo-512.png
│
├── bridge/
│   ├── bridge.py              سرویس HTTP اختیاری (127.0.0.1:9099) با X-Bridge-Token، endpoints:
│   │                          /health · /sessions · /send · /publish · /adapters/{p}/health
│   ├── adapters/
│   │   ├── base.py            BaseAdapter: sessions.json، TokenBucket rate-limit، retry/backoff، AdapterResult
│   │   ├── instagram.py       Private Web API (i.instagram.com): DM + انتشار مدیا، کشف username→user_id
│   │   ├── telegram.py        MTProto از طریق Telethon: StringSession، send/publish به کانال، FLOOD_WAIT
│   │   └── whatsapp.py        whatsapp-web.js companion محلی (127.0.0.1:3001) + broadcast_list
│   ├── sessions.json.example  الگوی سشن‌ها (فایل واقعی gitignore شده)
│   ├── README.md              راهنمای کامل دریافت سشن هر سه پلتفرم + کدهای خطا + هشدار ریسک
│   └── requirements-bridge.txt (telethon)
│
├── deploy/
│   ├── nginx.conf             Docker (HTTP→HTTPS، هدرهای امنیتی)
│   ├── nginx-host.conf        نصب بدون داکر (systemd)
│   ├── nexa.service           unit سرویس اپ (user=nexa، ProtectSystem=strict)
│   └── nexa-bridge.service    unit سرویس Bridge
│
├── .github/
│   ├── workflows/ci.yml       compile + node --check + shellcheck + boot smoke (healthz + ۹ اندپوینت) + docker build
│   ├── workflows/release.yml  روی تگ v* → zip + SHA256 + ایمیج ghcr.io + GitHub Release
│   ├── ISSUE_TEMPLATE/bug_report.yml
│   └── PULL_REQUEST_TEMPLATE.md
│
├── docs/
│   ├── DEPLOYMENT.md          مرجع کامل استقرار، API، امنیت، بکاپ
│   ├── GITHUB-PUBLISH.md      انتشار گام‌به‌گام
│   ├── PUSH-NOW.md            انتشار یک‌دستوری با توکن + رفع خطا
│   ├── PROMPT.md              پرامپت مادر (بازتولید پروژه)
│   ├── STRUCTURE.md           ← همین سند
│   ├── brand/                 logo.svg · logo-512.png
│   └── screenshots/           ۴ پیش‌نمایش (FA dark · EN light · inbox · analytics dark)
│
├── install.sh                 نصب systemd+Nginx+Let's Encrypt+UFW (Ubuntu/Debian)
├── install-from-github.sh     نصب/به‌روزرسانی از مخزن
├── deploy-to-github.sh        ساخت ریپو + push + تگ + بررسی Actions
├── publish-to-github.sh       push ساده + تگ
├── update.sh                  بکاپ → fetch → pip → restart → health check
├── Dockerfile                 ایمیج غیر‌روت (uid 10001)، healthcheck، curl
├── docker-compose.yml         nexa + nginx + پروفایل‌های bridge/certbot
├── requirements.txt · .env.example · VERSION (1.1.0)
├── README.md · CHANGELOG.md · CONTRIBUTING.md · LICENSE (MIT)
└── data/                      (خارج از گیت) nexa.db · media/ · secrets.env · بکاپ‌ها
```

آمار کد (تقریبی): **~۹۰ فایل** · Python ≈ ۳٬۰۰۰ خط / ۱۷ فایل · JavaScript ≈ ۱٬۴۰۰ خط / ۳ فایل · CSS ≈ ۵۴۵ خط · Shell ۵ فایل · Bridge ≈ ۷۰۰ خط.

## ۳) بک‌اند — نقش ماژول‌ها

### ۳.۱ چرخه راه‌اندازی (main.py + config.py)
`lifespan` → `init_db()` (ساخت جداول + owner اولیه + دمو) → `ensure_schema()` (افزودن ستون‌های جدید به دیتابیس موجود، additive-only) → `start_scheduler()`.
کلیدهای JWT/Fernet اگر نباشند یک‌بار ساخته و در `data/secrets.env` (chmod 600) ذخیره می‌شوند تا نشست‌ها و توکن‌های رمزنگاری‌شده بعد از ری‌استارت معتبر بمانند.

### ۳.۲ لایه API (۷ روتر)
| روتر | پیشوند | مسئولیت | گارد |
|---|---|---|---|
| `api_auth` | `/api` | ورود، هویت، داشبورد، لاگ فعالیت، health | عمومی/احراز‌شده |
| `api_users` | `/api/users` | کاربران، دعوت، نقش، رمز | admin (با رتبه‌بندی) |
| `api_accounts` | `/api/accounts` | اتصال/تست/حذف کانال | احراز‌شده |
| `api_inbox` | `/api/inbox` | گفتگو، پیام، پاسخ، وضعیت، مخاطبین | احراز‌شده |
| `api_content` | `/api` | استودیو، پست، تقویم، اتوماسیون، تحلیل، تنظیمات، آپلود | احراز‌شده |
| `api_webhooks` | `/api/webhooks` | هندلرهای رویداد تلگرام/متا/Bridge | secret/امضا |
| `main` | `/`, `/healthz` | SPA + health ریشه | عمومی |

### ۳.۳ سرویس‌ها
- **automation.py** — `match_rules()` با امتیازدهی کلیدواژه، `ai_reply()` (LLM سازگار OpenAI)، `generate_post()` با fallback قالب محلی، `record_automation_hit()`.
- **publisher.py** — دو job: `run_due_posts` هر ۲۰ ثانیه (انتشار چندکاناله + ثبت نتیجه در `posts.result` + ActivityLog) و `refresh_metrics` هر ۶ ساعت (آمار اینستاگرام در صورت توکن واقعی).
- **webhooks.py** — `upsert_conversation()` (ساخت/به‌روزرسانی Contact و Conversation)، نرمال‌سازی وبهوک تلگرام/اینستاگرام/واتساپ/Bridge → پیام ورودی + اجرای اتوماسیون + تحویل.

### ۳.۴ کانکتورها (الگوی Strategy)
```
for_account(account) ── mode=bridge ──▶ BridgeConnector      (HTTP + X-Bridge-Token)
                     └─ mode=official ─▶ InstagramConnector  (Graph: messages / media_publish / insights)
                                         WhatsAppConnector   (Cloud API: /{phone_id}/messages)
                                         TelegramConnector   (Bot API: sendMessage / getMe / setWebhook)
```
همه یک قرارداد دارند: `send()` و در صورت پشتیبانی `publish()`/`broadcast()`/`status()` با خروجی یکسان `SendResult{ok, detail, raw}`. لایه‌های بالاتر از پلتفرم بی‌خبرند.

## ۴) مدل داده
| جدول | ستون‌های کلیدی | نکته |
|---|---|---|
| users | id, email, name, password_hash, role, is_active, avatar_color, invite_token, invite_expires, last_login, created_by, created_at | رمز PBKDF2؛ توکن دعوت یک‌بارمصرف |
| accounts | id, platform, mode, title, handle, external_id, access_token*, bridge_url, bridge_token*, meta(JSON), status, followers, created_at | *رمزنگاری‌شده با Fernet |
| contacts | id, account_id→, platform, external_id, name, username, avatar, tags, last_seen | یکتا بر اساس (account, external_id) |
| conversations | id, account_id→, contact_id→, platform, subject, status, unread, assignee, last_message_at, last_snippet | گفتگوی باز برای هر (account, contact) |
| messages | id, conversation_id→, direction, author, body, kind, meta, created_at | kind: text/automation |
| posts | id, account_id→?, title, body, media(JSON), targets(JSON), status, scheduled_at, published_at, result(JSON), created_by, created_at | status: draft/scheduled/published/failed |
| automations | id, name, account_id→?, trigger_type, keywords, reply, ai_enabled, active, hits, created_at | trigger: keyword/welcome/comment |
| metrics | id, account_id→, day, followers, reach, engagement, messages | سری زمانی روزانه، یکتا (account, day) |
| activity_log | id, actor, action, detail, level, created_at | سطح: info/success/warning |
| settings | key, value | کلید-مقدار |
| website_messages | id, name, email, company, topic, message, status, ip_hash, user_agent, created_at | درخواست‌های فرم تماس سایت؛ IP فقط به‌صورت hash نگهداری می‌شود |

## ۵) جریان‌های داده (Sequence)
### ۵.۱ پیام ورودی ← پاسخ خودکار
```
پلتفرم ──webhook──▶ api_webhooks
   ├─ تلگرام: تطبیق secret_token  │ متا: verify_meta_signature(X-Hub-Signature-256)
   ▼
services.webhooks.handle_*
   ├─ upsert_conversation()  → Contact/Conversation ساخته یا به‌روز می‌شود (+unread)
   ├─ automation.match_rules()  → قانون برنده (امتیاز کلیدواژه)
   ├─ reply = rule.reply | ai_reply() | welcome_text()
   ├─ Message(direction=out, kind=automation) ثبت می‌شود
   └─ connectors.for_account().send()  → تحویل واقعی (نتیجه در پاسخ وبهوک)
```
### ۵.۲ پاسخ کارشناس از پنل
```
UI → POST /api/inbox/conversations/{id}/reply
   ├─ تحویل از طریق کانکتور همان گفتگو (نتیجه: ok/detail)
   ├─ Message(out, author=email) + last_snippet + unread=0
   └─ لاگ activity
```
### ۵.۳ انتشار محتوا
```
UI → POST /api/posts (publish_now | scheduled_at)
   ├─ فوری: publisher.publish_post() → برای هر target کانکتور مربوطه → result{platform:{ok,detail}}
   └─ زمان‌بندی: status=scheduled → APScheduler هر ۲۰s → run_due_posts() → published|failed + ActivityLog
```
### ۵.۴ احراز هویت و دعوت
```
POST /api/auth/login → verify_password(PBKDF2) → JWT{sub,email,role,exp} + last_login
UI: localStorage['nexa.token'] → هر درخواست: Authorization: Bearer
دعوت: POST /api/users/invites → invite_token(۷ روز) → صفحه /?invite=TOKEN
      → POST /api/users/invites/{token}/accept → رمز تنظیم، توکن باطل، حساب فعال
```

## ۶) فرانت‌اند — معماری SPA بدون build
### ۶.۱ فایل‌ها و مسئولیت‌ها
| فایل | محتوا |
|---|---|
| core.js | NX (state)، I18N (~۱۲۰ کلید × دو زبان)، `ICONS`+`icon()`، `esc()`، `api()` با مدیریت 401، `toast/modal/confirmModal/copyText`، فرمت اعداد/تاریخ، `sparkline/areaChart/barChart/hbar/donut` |
| views.js | `viewDashboard/loadDashboard` (KPI با دلتای ۷روزه) · `viewHub/loadHub` · `viewInbox/loadConversations/openConversation/setConversationStatus/sendReplyFromForm` (فیلتر/جستجو/پنل مخاطب) · `viewAccounts/loadAccounts/openAccountModal/testAccount/deleteAccount` · `viewStudio/generatePost/createPost/bindStudioPreview/loadScheduleSidebar` · `viewSchedule/loadSchedule/calNav/calToday/calSelect/calRender` (تقویم ماهانه) · `viewAutomations/loadAutomations/openRuleModal/toggleRule/deleteRule` · `viewAnalytics/loadAnalytics/exportAnalyticsCsv` · `viewTeam/loadTeam/openInviteLinkModal/removeMember` · `viewSettings/loadSettings/saveSettingsForm` · `viewProfile/changePasswordFromForm/setThemePref/setLangPref` · `viewInvite` + رجیستری `ROUTES` |
| app.js | `renderShell/route/navigate/currentRoute/wirePageForms`، سایدبار + topbar + statusbar + پنل اعلان‌ها + unread badge، `renderLogin` (split-screen)، `openCommandPalette` (Ctrl/Cmd+K)، میان‌برها، `boot()` |

### ۶.۲ مسیرها (hash-based)
گروه منو | مسیرها
---|---
نمای کلی | `#dashboard` · `#hub`
عملیات | `#inbox` · `#accounts` · `#team`
محتوا | `#studio` · `#schedule`
رشد | `#automations` · `#analytics`
سیستم | `#settings` · `#profile`
ویژه | `/?invite=TOKEN` (صفحه تعیین رمز)

### ۶.۳ وضعیت UI
`NX = {lang, theme, user, token, route}` — زبان و تم در localStorage (`nexa.lang`, `nexa.theme`)، توکن در `nexa.token`. حالت‌ها با رفرش صفحه پایدار می‌مانند. تم دارک/لایت با متغیرهای CSS و `[data-theme]`؛ آرایش RTL/LTR با `dir` و CSS logical properties.

## ۷) امنیت — نقشه کنترل‌ها
| تهدید | کنترل | محل |
|---|---|---|
| افشای توکن پلتفرم | رمزنگاری Fernet + کلید در secrets.env (600) | config.py, api_accounts.py |
| حدس رمز | PBKDF2-SHA256 ۲۴۰هزار دور + salt + compare_digest | seed.py |
| جعل وبهوک متا | HMAC-SHA256 روی بدنه خام (X-Hub-Signature-256) | webhooks.verify_meta_signature |
| جعل وبهوک تلگرام | تطبیق secret_token در Query/هدر | api_webhooks |
| افزایش سطح دسترسی | رتبه‌بندی نقش سمت سرور، ممنوعیت تغییر هم‌سطح/بالاتر | api_users._require/_get_managed |
| سرقت لینک دعوت | یک‌بارمصرف + انقضای ۷ روزه + باطل‌شدن پس از استفاده | api_users.accept_invite |
| XSS/Clickjacking | رندر با `esc()`، هدرهای Nginx (X-Frame-Options, nosniff, HSTS, Referrer-Policy) | core.js, deploy/nginx*.conf |
| نشت Bridge به اینترنت | bind روی 127.0.0.1 + هدر توکن + README هشدار ریسک | bridge/bridge.py |
| لو رفتن راز در گیت | `.gitignore` برای .env/data/sessions.json، `.dockerignore` | repo hygiene |
| اسرار پیش‌فرض | بوت‌استرپ خودکار JWT/Fernet در اولین اجرا | config.py |

## ۸) استقرار (۳ مسیر)
| مسیر | فایل | چه می‌کند |
|---|---|---|
| Ubuntu + systemd | `install.sh` | deps، venv، .env با رمز تصادفی، nexa.service، Nginx، certbot، UFW |
| از GitHub | `install-from-github.sh` | clone/به‌روزرسانی، حفظ .env و data، همان مراحل نصب |
| Docker | `Dockerfile` + `docker-compose.yml` | ایمیج غیر‌روت (uid 10001)، volume /srv/nexa/data، healthcheck، پروفایل‌های bridge/certbot/nginx |

انتشار: `deploy-to-github.sh` (ساخت ریپو + push + تگ + بررسی Actions) · به‌روزرسانی سرور: `update.sh` (بکاپ → fetch → pip → restart → health check).

## ۹) کیفیت و تست
| نوع | ابزار | پوشش |
|---|---|---|
| Syntax | `python -m compileall`, `node --check` | همه فایل‌های Python/JS |
| Boot smoke (CI) | uvicorn + curl | `/healthz` + ۹ اندپوینت با کد ۲۰۰ |
| Docker (CI) | build | ایمیج مستقل |
| دستی | چک‌لیست ۸ سناریویی | در [PROMPT.md](PROMPT.md) §۳.۶ |

## ۱۰) چه چیزهایی عمداً بیرون مانده‌اند (گام‌های بعدی)
| قابلیت | چرا الان نیست | نقطه اتصال آماده |
|---|---|---|
| 2FA / SSO / ورود با گوگل | نیاز به زیرساخت خارجی | `api_auth.login` |
| تیکتینگ چندنفره با SLA و یادداشت داخلی | فاز ۲ محصول | مدل `Conversation.assignee` موجود است |
| ارسال انبوه با قالب‌های تأییدشده واتساپ | نیاز به Template مصوب متا | `WhatsAppConnector.send/publish` |
| صف توزیع‌شده (Celery/Redis) | برای مقیاس تک‌سروری لازم نیست | `services/publisher` |
| گزارش PDF/Excel و ایمیل زمان‌بندی‌شده | فاز تحلیل | `/api/analytics` |
| آداپتور واقعی Bridge در ابعاد تجاری | ریسک حقوقی/بلاک | `bridge/adapters/*` — پیاده‌سازی کامل موجود است |

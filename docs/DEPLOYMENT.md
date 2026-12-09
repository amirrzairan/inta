# ARST — مرجع استقرار و API (کاری از امیررضا صالحی)

> آخرین بروزرسانی: v1.7.0 · سرویس systemd و مسیر /opt/nexa و دیتابیس nexa.db عمداً همان‌ها می‌مانند (پایداری استقرار) — برند نمایشی ARST است. · هدف: Ubuntu 22.04/24.04 LTS (یا Debian 12) · دامنهٔ عمومی با TLS معتبر

## ۰) پیش‌نیازها

- سرور: 1 vCPU / 1GB RAM کافی است؛ برای بار بیشتر: 2 vCPU / 2GB.
- دامنه‌ای که A/AAAA رکورد آن به IP سرور اشاره کند.
- پورت‌های باز: 22 (SSH)، 80، 443 (UFW در اسکریپت نصب تنظیم می‌شود).
- دسترسی root یا sudo.

## ۱) مسیر الف — نصب با یک دستور (پیشنهادی)

```bash
git clone https://github.com/amirrzairan/inta.git nexa
cd nexa
sudo ./install.sh insta.amirrezasalehi.ir admin@insta.amirrezasalehi.ir
```

اسکریپت دقیقاً این کارها را انجام می‌دهد:

1. نصب بسته‌ها: `python3, venv, nginx, certbot, ufw, rsync`.
2. ساخت کاربر سیستمی `nexa` (بدون شل).
3. کپی پروژه به `/opt/nexa` (بدون `data/`، `.env`، `.venv`).
4. ساخت venv و نصب `requirements.txt`.
5. ساخت `.env` با رمز مدیر تصادفی + `JWT_SECRET` + `FERNET_KEY` (اگر وجود نداشته باشد؛ **هرگز روی فایل موجود بازنویسی نمی‌شود**).
6. نصب و فعال‌سازی `nexa.service` (uvicorn روی `127.0.0.1:8080`، ۲ worker).
7. Nginx: سرو عمومی HTTP ← گرفتن گواهی با `certbot --nginx` ← فعال‌سازی کانفیگ HTTPS کامل (HSTS، gzip، ۳۰MB).
8. UFW: فقط SSH و Nginx Full.

در پایان: `https://insta.amirrezasalehi.ir` — لاگین با ایمیلی که نصب چاپ می‌کند. **رمز را عوض کنید** (تیم ← تعویض رمز یا پروفایل).

### به‌روزرسانی سرور

```bash
sudo /opt/nexa/update.sh
```
بکاپ داده در `data/backups/` ← `git fetch + reset --hard` ← `pip install -r requirements.txt` ← `systemctl restart nexa` ← health check.

> سرویس همیشه از **`/opt/nexa`** اجرا می‌شود (نه از `~/nexa`). `git pull` در پوشهٔ خانگی فرونت‌اند/بک‌اند در حال اجرا را به‌روز نمی‌کند.

### به‌روزرسانی کاملاً خودکار (پیشنهادی) — Arst Auto-Update

به‌جای اجرای دستی `update.sh` بعد از هر انتشار از Arena/گیت‌هاب، یک **systemd timer** روی سرور هر ۵ دقیقه `origin/main` را چک می‌کند؛ اگر کد جدیدی منتشر شده باشد همان مراحل (بکاپ ← reset ← pip در صورت تغییر requirements ← ری‌استارت ← health check) را خودبه‌خود انجام می‌دهد. هیچ کلید/secret در گیت‌هاب لازم نیست — سرور فقط pull می‌کند.

نصب یک‌باره (روی سرور، داخل همان clone):

```bash
cd /opt/nexa && git fetch && git reset --hard origin/main
sudo bash deploy/auto-update/install.sh
```

و بعد نیازی به هیچ دستور دیگری نیست — هر merge/push روی `main` (از Arena یا گیت‌هاب، از جمله انتشار v2.x) حداکثر ظرف ~۵ دقیقه روی سرور می‌نشیند.

| دستور | کار |
|---|---|
| `journalctl -u arst-auto-update -f` | تماشای لاگ بررسی/استقرار |
| `sudo systemctl start arst-auto-update.service` | اجرای فوری (بدون انتظار ۵ دقیقه) |
| `systemctl list-timers arst-auto-update.timer` | زمان اجرای بعدی |
| `sudo systemctl disable --now arst-auto-update.timer` | غیرفعال‌کردن آپدیت خودکار |

جزئیات: فایل‌ها در `deploy/auto-update/` (اسکریپت + سرویس + تایمر). اسکریپت قفل `flock` دارد (دو نمونهٔ هم‌زمان اجرا نمی‌شوند)، قبل از هر استقرار از `data/backups/` بکاپ می‌گیرد و فقط وقتی `requirements.txt` تغییر کرده باشد pip را اجرا می‌کند. شکست health check در لاگ `journalctl -t arst-auto-update` ثبت می‌شود.

> جایگزین: اگر ترجیح می‌دهید استقرار با هر push فوراً و از طریق گیت‌هاب اکشن انجام شود (به‌جای پولینگ)، یک workflow با کلید SSH خصوصی در GitHub Secrets لازم است. پولینگ پیشنهادی ماست چون هیچ secret جدیدی نمی‌سازد و حتی پشت firewall/NAT هم کار می‌کند.

### اگر «ورود» کار نمی‌کند یا رمز را فراموش کردید — بازیابی کامل

قدم اول، تشخیص خودکار (permission نمی‌خواهد root لازم نیست مگر همین‌طور که هست):

```bash
sudo /opt/nexa/scripts/doctor.sh
```

خروجی PASS/FAIL برای ۶ چیز می‌دهد: نسخهٔ کد در حال اجرا در مقایسه با `origin/main`، وضعیت `nexa.service`، `/healthz` محلی، مسیر proxy در nginx، این‌که `index.html` واقعاً دارایی‌های **v1.3.1** را سرو می‌کند یا نسخهٔ قدیمی در جا دارد، و فهرست حساب‌های دیتابیس (فقط ایمیل/نقش، بدون رمز).

قدم دوم — به‌روزرسانی از مسیر درست + ریست رمز مالک:

```bash
sudo /opt/nexa/update.sh
sudo /opt/nexa/scripts/reset-admin.sh owner@example.com "$(openssl rand -base64 24)"
```

(نکته: اگر رمز فراموش‌شده/ناشناخته است، می‌توانید دو آرگومان دوم را حذف کنید تا یک رمز تصادفی چاپ شود.)

قدم سوم: مرورگر را کاملاً سخت‌رفش کنید یا پنجرهٔ ناشناس باز کنید (`Ctrl+Shift+R` / Incognito).

اگر باز هم نشد، خروجی این سه دستور را برای دیباگ بفرستید:

```bash
sudo systemctl status nexa --no-pager
sudo journalctl -u nexa -n 50 --no-pager
sudo /opt/nexa/scripts/doctor.sh
```

### نصب/به‌روزرسانی از GitHub

```bash
curl -fsSL https://raw.githubusercontent.com/amirrzairan/inta/main/install-from-github.sh | sudo bash -s -- insta.amirrezasalehi.ir admin@insta.amirrezasalehi.ir
```

## ۲) مسیر ب — Docker

```bash
cp .env.example .env
# .env را ویرایش کنید: ADMIN_PASSWORD، BASE_URL، DATABASE_URL در صورت نیاز
docker compose up -d --build                     # فقط اپ (اپ لایو روی 8080 داخلی)
# یا با Nginx + گواهی Let's Encrypt:
docker compose --profile nginx --profile certbot up -d
# یا با Bridge (فقط در همان میزبان):
docker compose --profile bridge up -d
```

نکات Docker:
- دادهٔ دائمی در volume `nexa-data` (مسیر داخل کانتینر `/srv/nexa/data`).
- اگر دیتابیس PostgreSQL می‌خواهید: `DATABASE_URL=postgresql+psycopg://user:pass@host:5432/nexa` (نیازمند اضافه کردن `psycopg[binary]` به requirements).
- کانتینر با uid **10001** اجرا می‌شود (غیر‌روت).

## ۳) متغیرهای محیطی (`.env`)

| کلید | پیش‌فرض | توضیح |
|---|---|---|
| `HOST` / `PORT` | `127.0.0.1` / `8080` | آدرس bind سرویس اپ |
| `DATABASE_URL` | `sqlite:///./data/nexa.db` | هر SQLAlchemy URL |
| `BASE_URL` | — | آدرس عمومی (برای لینک وبهوک) |
| `JWT_SECRET` | خودکار | اگر نباشد در `data/secrets.env` ساخته می‌شود |
| `FERNET_KEY` | خودکار | کلید رمزنگاری توکن‌های پلتفرم |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | ایمیل محلی / رمز تصادفی | فقط اولین boot؛ اگر رمز تنظیم نشده باشد در `data/initial-admin-password.txt` با دسترسی `0600` ساخته و پس از تغییر رمز مالک حذف می‌شود |
| `META_WEBHOOK_SECRET` | خالی | secret امضای وبهوک متا؛ اگر خالی باشد inbound متا با 503 غیرفعال است. با `openssl rand -hex 32` تنظیم کنید |
| `META_VERIFY_TOKEN` | خالی | برای handshake اولیهٔ متا (hub.challenge)؛ اگر خالی باشد GET وبهوک 503 می‌دهد |
| `SLACK_SIGNING_SECRET` | خالی | secret رسمی Slack App؛ اگر خالی باشد inbound اسلاک با 503 غیرفعال است و در همهٔ درخواست‌ها HMAC اجباری است |
| `NEXA_DATA_DIR` | `./data` | مسیر داده (دیتابیس، مدیا، secrets) |
| `NEXA_SEED_DEMO` | `0` | فقط برای دیتابیس ایزولهٔ نمایشی روی `1`؛ production خالی و واقعی می‌ماند |

## ۳.۱ نصب کاملاً آفلاین (wheelhouse اختیاری در مخزن)

پکیج‌های سیستمی (`nginx`، `certbot`، `python3`…) از مخازن apt می‌آیند و برای نصب بدون اینترنت باید خود apt با mirror داخلی پیکربندی شود. ولی وابستگی‌های Python را می‌توان واقعاً داخل مخزن commit کرد تا نصب بدون PyPI انجام شود:

```bash
# روی سیستمی با همان معماری و نسخه پایتون (مثلاً Ubuntu 24.04 / Python 3.12):
mkdir -p vendor/wheels
.venv/bin/pip download -r requirements.txt -d vendor/wheels
git add vendor/wheels && git commit -m "chore: add offline wheelhouse"
```

از آن پس `install.sh` به‌صورت خودکار `vendor/wheels/` را با `--find-links ... --no-index` نصب می‌کند (یا با متغیر `NEXA_PIP_FIND_LINKS=/path/to/wheels`). توجه: اندازۀٔ تقریبی ۵۰ تا ۸۰ مگابایت است و wheelها مختص همان پلتفرم/نسخهٔ پایتون‌اند؛ در صورت تردید از PyPI معمولی استفاده کنید.

## ۴) مرجع API (v2.4.0)

احراز هویت: همهٔ مسیرها به‌جز `/api/auth/login`، `/api/auth/register`، `POST /api/public/contact`، `GET /api/public/site/pages/{slug}` و `/healthz` نیازمند `Authorization: Bearer <jwt>` هستند. JWT ۱۲ ساعته.

> **ثبت‌نام عمومی (self-signup)** از `/register` یا API فعال است؛ هر حساب جدید با نقش `member` ساخته می‌شود. برای غیرفعال‌سازی در `.env` خط `NEXA_OPEN_SIGNUP=0` را بگذارید و `sudo systemctl restart nexa` کنید.

### Auth — `/api`
| متد | مسیر | توضیح |
|---|---|---|
| POST | `/api/auth/login` | `{email, password}` → `{token, user}` |
| POST | `/api/auth/register` | `{email, password, name?}` ← ثبت‌نام عمومی (member)؛ ۱۰ بار در ساعت به ازای هر IP |
| GET | `/api/auth/me` | هویت کاربر جاری |
| GET | `/api/auth/overview` | KPIهای داشبورد (users/accounts/open_conversations/unread/followers/reach_30d) |
| GET | `/api/auth/activity` | ۵۰ فعالیت آخر |
| GET | `/healthz` و `/api/healthz` | liveness |

### Users — `/api/users` (گارد: owner/admin)
| متد | مسیر | توضیح |
|---|---|---|
| GET | `/api/users` | لیست کاربران |
| POST | `/api/users` | ساخت کاربر `{email, name?, role, password?}` |
| POST | `/api/users/invites` | دعوت `{email, role}` → `{invite_token, expires}` (۷ روز) |
| POST | `/api/users/invites/{token}/accept` | تعیین رمز با توکن — عمومی |
| PUT | `/api/users/{id}` | ویرایش (name/role[owner]/is_active[owner]/avatar_color) |
| POST | `/api/users/{id}/password` | تغییر رمز |
| DELETE | `/api/users/{id}` | حذف (owner/admin، نه owner) |

### Accounts — `/api/accounts`
| متد | مسیر | توضیح |
|---|---|---|
| GET/POST | `/api/accounts` | لیست/ساخت کانال‌های غیرتلگرام (توکن‌ها Fernet-encrypted) |
| POST | `/api/accounts/telegram/inspect` | اعتبارسنجی موقت token با `getMe`، بدون ذخیره |
| POST | `/api/accounts/telegram/connect` | اعتبارسنجی، ذخیرهٔ رمزگذاری‌شده، هویت بات و ثبت خودکار webhook |
| GET | `/api/accounts/{id}/telegram/status` | بررسی زندهٔ token و `getWebhookInfo` |
| GET | `/api/accounts/{id}/telegram/diagnostics` | بررسی زندهٔ فرمان‌ها، پروفایل، menu button، Privacy Mode و دسترسی مقصد |
| PUT | `/api/accounts/{id}/telegram/settings` | اعمال توضیحات، command menu، default admin rights و allowlist مدیران |
| POST | `/api/accounts/{id}/telegram/admin-link` | ساخت فرمان `/link CODE` یک‌بارمصرف برای پیوند نقش owner/admin با Telegram ID |
| DELETE | `/api/accounts/{id}/telegram/admin-links/{telegram_user_id}` | لغو فوری یک پیوند مدیریتی تلگرام |
| POST | `/api/accounts/{id}/telegram/webhook` | ثبت/بازیابی webhook امن account |
| POST | `/api/accounts/{id}/send-test` | تحویل واقعی پیام آزمایشی |
| PUT/DELETE | `/api/accounts/{id}` | ویرایش/حذف؛ مقدار credential خالی secret ذخیره‌شده را حفظ می‌کند |
| POST | `/api/accounts/{id}/test` | تست اتصال (status کانکتور) |

### Inbox — `/api/inbox`
| متد | مسیر | توضیح |
|---|---|---|
| GET | `/api/inbox/conversations` | ۵۰ گفتگوی آخر با contact+account |
| GET | `/api/inbox/conversations/{id}` | پیام‌ها (خوانده‌شده ← unread=0) |
| POST | `/api/inbox/conversations/{id}/reply` | `{body}` → تحویل از کانکتور |
| POST | `/api/inbox/conversations/{id}/status` | `{status: open|pending|closed, assignee?}` |
| GET | `/api/inbox/contacts` | ۱۰۰ مخاطب آخر |

### Content — `/api`
| متد | مسیر | توضیح |
|---|---|---|
| POST | `/api/posts` | ساخت پست `{title, body, media[], targets[{account_id, platform}], scheduled_at?}` |
| GET | `/api/posts` | لیست پست‌ها |
| POST | `/api/posts/{id}/publish` | انتشار فوری |
| GET | `/api/calendar` | پست‌های scheduled/published/failed |
| POST | `/api/studio/generate` | `{topic, tone?}` → متن پست (AI با fallback محلی) |
| GET/POST/PUT/DELETE | `/api/automations[/{id}]` | مدیریت قوانین automation |
| POST | `/api/uploads` | آپلود مدیا (multipart، سقف ۳۰MB، پسوند مجاز) |
| GET | `/api/analytics` | accounts + سری metrics اخیر |
| GET/PUT | `/api/settings` | تنظیمات کلید-مقدار (کلیدهای AI در اینجا) |

### Public website — `/api/public`
| متد | مسیر | توضیح |
|---|---|---|
| POST | `/api/public/contact` | فرم عمومی تماس؛ validation + honeypot + rate limit، ذخیره در `website_messages` |
| GET | `/api/public/contact/messages` | پیام‌های تماس اخیر (فقط owner/admin) |
| PATCH | `/api/public/contact/messages/{id}` | تغییر وضعیت به `new` / `read` / `closed` (فقط owner/admin) |
| DELETE | `/api/public/contact/messages/{id}` | حذف دائمی درخواست تماس (فقط owner/admin) |
| GET | `/api/public/site/pages/{slug}` | محتوای منتشرشدهٔ صفحهٔ عمومی |
| GET | `/api/site/pages` | فهرست صفحات قابل مدیریت (owner/admin) |
| GET / PUT | `/api/site/pages/{slug}` | خواندن یا ذخیرهٔ پیش‌نویس صفحه (owner/admin) |
| POST | `/api/site/pages/{slug}/publish` | انتشار صریح پیش‌نویس (owner/admin) |
| POST | `/api/site/pages/{slug}/discard` | لغو پیش‌نویس و بازگشت به نسخه منتشرشده |
| POST | `/api/site/pages/{slug}/defaults` | بارگذاری محتوای اولیه در پیش‌نویس |

### Webhooks — عمومی با راز
| متد | مسیر | تأیید |
|---|---|---|
| POST | `/api/webhooks/telegram/{account_id}` | انتخاب account صحیح + تطبیق اجباری secret اختصاصی در `X-Telegram-Bot-Api-Secret-Token` |
| POST | `/api/webhooks/meta` | `X-Hub-Signature-256` (HMAC-SHA256 روی بدنه خام) |
| GET | `/api/webhooks/meta` | verification challenge متا (`hub.challenge`) |
| POST | `/api/webhooks/bridge/{token}` | توکن bridge |
| POST | `/api/webhooks/slack` | Events API اسلاک (`url_verification` + `event_callback`)؛ `SLACK_SIGNING_SECRET` و HMAC همیشه اجباری |
| POST | `/api/webhooks/relay/{bridge_token}` | رلهٔ companion برای پلتفرم‌های Gateway (دیسکورد) — همان bridge_token کانال |

ثبت وبهوک تلگرام: در پنل ← «شروع سریع» یا «کانال‌ها» ← «اتصال تلگرام». ARST بعد از `getMe` یک secret تصادفی اختصاصی می‌سازد، مسیر `<BASE_URL>/api/webhooks/telegram/<account_id>` را با `setWebhook` ثبت و نتیجه را با `getWebhookInfo` بررسی می‌کند؛ ثبت دستی توصیه نمی‌شود.

## ۵) امنیت — چک‌لیست پیش از production

- [ ] `ADMIN_PASSWORD` را عوض کرده‌اید
- [ ] `META_WEBHOOK_SECRET` و `META_VERIFY_TOKEN` را با `openssl rand -hex 32` تنظیم کرده‌اید
- [ ] `SLACK_SIGNING_SECRET` را از Slack App → Basic Information کپی کرده‌اید (اگر اسلاک دارید)
- [ ] گواهی Let's Encrypt فعال است (`curl -I https://insta.amirrezasalehi.ir` → 200 + HSTS)
- [ ] پورت 8080 از بیرون بسته است (فقط Nginx)
- [ ] `data/secrets.env` و `data/nexa.db` دسترسی 600/640 دارند و خارج از git‌اند
- [ ] بکاپ خودکار روزانه از `data/` (نمونه: cron روزانه `tar -czf /backup/nexa-$(date +\%F).tar.gz /opt/nexa/data`)
- [ ] لاگ‌ها: `journalctl -u nexa -f` و دسترسی فقط برای root/adm
- [ ] Bridge اگر فعال است، فقط لوپ‌بک (9099) و `X-Bridge-Token` قوی

## ۶) تنظیم یا بازیابی رمز مدیر

دو راه پشتیبانی‌شده (رمز هرگز داخل کد یا ریپو نیست):

### الف) با `.env` روی سرور (ریست در اولین boot)
```bash
sudo nano /opt/nexa/.env
```
این سه خط را اضافه کنید:
```
ADMIN_EMAIL=owner@example.com
ADMIN_PASSWORD=<رمز-قوی-تولیدشده-خارج-از-ریپو>
NEXA_OWNER_RESET_ON_BOOT=1
```
بعد: `sudo systemctl restart nexa` → وارد شوید → **فوراً این سه خط را از `.env` پاک کنید** و دوباره `sudo systemctl restart nexa` بزنید. (این مکانیزم یک‌بارمصرف است و فقط با فلگ `NEXA_OWNER_RESET_ON_BOOT=1` فعال می‌شود.)

> نکته: `.env` فقط برای root/readable مالک سرویس است (chmod 600). بعد از ریست، رمز داخل آن نماند.

### ب) با اسکریپت `scripts/reset-admin.sh` (بدون نیاز به ریستارت env)
اگر رمز را گم کردید:

```bash
# رمز تصادفی جدید می‌سازد و روی همان ایمیل owner تنظیم می‌کند:
sudo /opt/nexa/scripts/reset-admin.sh admin@insta.amirrezasalehi.ir

# یا یک رمز دلخواه تنظیم کنید:
sudo /opt/nexa/scripts/reset-admin.sh admin@insta.amirrezasalehi.ir 'NewStrongPassword123!'
```

رفتار اسکریپت (`scripts/reset-admin.sh`):
- اگر کاربر وجود داشته باشد: رمزش را عوض می‌کند، حسابش را فعال (`is_active=1`) و توکن‌های دعوت را باطل می‌کند.
- اگر وجود نداشته باشد: یک حساب `owner` تازه با همان ایمیل می‌سازد.
- رمز تصادفی وقتی آرگومان دوم داده نشود یا `--create` باشد تولید می‌شود.
- مسیر دیتابیس پیش‌فرض `/opt/nexa/data/nexa.db` است؛ با `NEXA_DB=/path/to/nexa.db` قابل تغییر است.
- در پایان سرویس `nexa` به‌صورت خودکار ری‌استارت می‌شود.

**چند دقیقه‌ای بدون ریپو:** اگر به همین دکمهٔ یک‌خطی نیاز دارید، همین سه خط روی سرور کافی است:

```bash
sudo /opt/nexa/.venv/bin/python -c "import sqlite3,hashlib,secrets; s=secrets.token_bytes(16); dk=hashlib.pbkdf2_hmac('sha256', b'NewStrongPassword123!', s, 240000); print(f'pbkdf2_sha256\$240000\${s.hex()}\${dk.hex()}')"
# خروجی را بردارید و در جدول users جایگزین کنید:
sudo sqlite3 /opt/nexa/data/nexa.db "UPDATE users SET password_hash='<خروجی-بالا>', is_active=1 WHERE email='admin@insta.amirrezasalehi.ir';"
sudo systemctl restart nexa
```

## ۶.۱) بکاپ و بازیابی

```bash
# بکاپ
tar -czf nexa-backup-$(date +%F).tar.gz -C /opt/nexa data .env
# بازیابی (روی سرور تازه)
mkdir -p /opt/nexa && tar -xzf nexa-backup-YYYY-MM-DD.tar.gz -C /opt/nexa
sudo chown -R nexa:nexa /opt/nexa
sudo systemctl restart nexa
```

## ۷) مانیتورینگ

- `GET /healthz` برای uptime monitor (UptimeRobot/…)
- `journalctl -u nexa -f` برای لاگ زنده
- `journalctl -u nexa-bridge -f` برای bridge
- Activity Log داخل پنل (احراز‌شده)

## ۸) عیب‌یابی رایج

| علامت | علت | راه‌حل |
|---|---|---|
| nginx.service is not active, cannot reload | nginx تازه نصب شده یا نیفتاده | از v1.1.1 نصب‌کننده خودش `enable --now nginx` می‌زند؛ روی نسخه‌های قدیمی‌تر: `sudo systemctl start nginx && sudo ./install.sh ...` |
| Some challenges have failed (certbot) | دامنهٔ پِلیس‌هولدر (مثلاً `yourdomain.com`) یا DNS دامنهٔ شما به این سرور اشاره نمی‌کند | `dig +short A insta.amirrezasalehi.ir` را با `curl https://api.ipify.org` مقایسه کنید؛ v1.1.2 دامنه‌های پِلیس‌هولدر را رد و DNS را چک می‌کند |
| 502 Bad Gateway | اپ نیفتاده (مثلاً سرویس بعد از تغییر `.env` ریست نشده یا کراش کرده) | `sudo systemctl status nexa` → `journalctl -u nexa -n 50 --no-pager` — از v1.1.5 بوت‌استرپ مالک هرگز اپ را نمی‌خواباند؛ با این حال اگر سرویس خطا دارد، لاگ را بفرستید |
| «ورود» هیچ کاری نمی‌کند / دکمه بی‌اثر است | کش مرورگر فایل‌های قدیمی `/assets/` را نگه داشته (immutable) | Ctrl+Shift+R (یا تب ناشناس) امتحان کنید. از v1.1.5 آدرس‌های assets با `?v=` نسخه می‌خورند و خودِ HTML با `no-cache` سرو می‌شود؛ حداقل یک‌بار کش مرورگر را خالی کنید |
| صفحهٔ ورود می‌آید ولی بعد از زدن دکمه هیچ اتفاقی نمی‌افتد و خطایی هم نمی‌بینید | اپ پشت nginx نیفتاده ولی صفحه از کش قدیمی لود شده — یا درخواست `/api/auth/login` به ۵۰۲ می‌خورد | کنسول مرورگر (F12 → Console) را باز کنید و خط را بفرستید؛ و این را روی سرور: `curl -s http://127.0.0.1:8080/healthz` و `journalctl -u nexa -n 50 --no-pager` |
| لاگین خطای 401 | رمز عوض شده یا دیتابیس تازه | اگر admin ندارید: `sqlite3 data/nexa.db "select email,role from users"` — رمز را با `sudo ./scripts/reset-admin.sh <email>` ریست کنید |
| وبهوک تلگرام نمی‌رسد | URL/secret اشتباه یا فایروال | `getWebhookInfo` تلگرام را چک کنید؛ 443 باز باشد |
| مدیا آپلود 413 | Nginx یا اپ | هر دو ۳۰MB تنظیم شده‌اند؛ فایل بزرگتر رد می‌شود |
| پست‌های زمان‌بندی‌شده منتشر نمی‌شوند | Scheduler | `journalctl -u nexa` برای `run_due_posts` خطاها را ببینید |
| توکن پلتفرم بعد از ریستارت کار نمی‌کند | FERNET_KEY عوض شده | کلید را از `data/secrets.env` برنگردانید؛ هرگز عوض نکنید |

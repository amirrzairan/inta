# ARST — کاری از امیررضا صالحی

> مرکز فرماندهی شبکه‌های اجتماعی با داشبورد، اینباکس یکپارچه، انتشار زمان‌بندی‌شده، اتوماسیون و گزارش‌گیری — تمام پلتفرم‌ها از یک سایت.

> مدیریت حرفه‌ای شبکه‌های اجتماعی — اینستاگرام، واتساپ و تلگرام — در یک پنل Self-hosted.
> FastAPI + SQLAlchemy + SPA بدون build · تم دارک/لایت · RTL فارسی/انگلیسی · اتوماسیون هوشمند AI

![version](https://img.shields.io/badge/version-2.1.0-indigo)
![license](https://img.shields.io/badge/license-MIT-green)
![python](https://img.shields.io/badge/python-3.11%2B-blue)

| نمای تاریک | نمای روشن |
|---|---|
| ![Dashboard dark](docs/screenshots/dashboard-dark.png) | ![Dashboard light](docs/screenshots/dashboard-light.png) |

## جدید در v2.1.0 — داشبورد اصلی = کابین Aurora + اصلاح کش و دادهٔ واقعی

- `/` حالا مستقیماً به `/v2/` هدایت می‌شود (داشبورد اصلی = همان «Aurora Cockpit»).
- پنل کلاسیک به `/classic` منتقل شد (همان رابط قبلی با همهٔ مسیرهای هش).
- باگ مسیر دادهٔ UI 2.0 رفع شد: v2.js مسیر ناموجود `/v2/state` (پاسخ 404 از StaticFiles) را می‌خواند و همیشه به دادهٔ نمایشی برمی‌گشت — حالا `/api/v2/state` را می‌خواند؛ با 401 توکن منقضی پاک می‌شود.
- همهٔ پاسخ‌های HTML/CSS/JS با `Cache-Control: no-cache` سرو می‌شوند (مدیا: ۱ ساعت) — دیگر بعد از هر آپدیت، مرورگر نسخهٔ کهنه را نشان نمی‌دهد.
- سازگاری Safari: `-webkit-backdrop-filter` در کنار نسخهٔ استاندارد.

## جدید در v2.0.0 — رابط کاربری ۲ «Aurora Cockpit» در `/v2/`

- **یک رابط دوم کامل** — بدون build، بدون وابستگی، روی همان دیتابیس و همان APIها: ناوبری ریل + پنل زمینه‌مند، تم dark-first شیشه‌ای با ۶ رنگ برند، تاریخ شمسی بومی، fa/en کامل با RTL/LTR.
- **صفحه‌ها**: کابین داده‌محور · اینباکس سه‌ستونی با پاسخ سریع/AI · استودیو با پیش‌نمایش زنده و امتیاز کیفیت · تقویم شمسی · اتوماسیون بصری (flow canvas) · تحلیل با قیف تبدیل · کانال‌ها · تیم · تنظیمات.
- **Command palette** (`⌘K`) با صفحات + اقدام‌ها + جستجوی گفتگو؛ میان‌برهای `g→i/s/a/c/f`.
- **`GET /api/v2/state`** — یک snapshot تجمیعی برای کابین؛ بدون ورود، حالت نمایشی با دادهٔ نمونه.
- بررسی کامل محصول + فهرست امکانات پیشنهادی + نقشه‌راه ۶ماهه: **[docs/UI2.md](docs/UI2.md)**

> از v2.1.0 رابط کلاسیک به `/classic` منتقل شد و `/` به `/v2/` هدایت می‌شود؛ دکمهٔ «UI 2.0» در نوار بالای پنل کلاسیک همچنان برقرار است.

> 🛠 **استقرار خودکار روی سرور**: با یک systemd timer هر ۵ دقیقه `main` چک می‌شود و بعد از هر انتشار (از Arena یا گیت‌هاب) خودکار روی سرور می‌نشیند — بخش «به‌روزرسانی کاملاً خودکار» در [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

> 🌐 **آدرس نمونه ( production واقعی):** [https://insta.amirrezasalehi.ir/](https://insta.amirrezasalehi.ir/)

## جدید در v1.7.0 — دکمه‌های شیشه‌ای تلگرام در هر پیام‌رسان + مشترکین خودکار

- **Inline keyboard (دکمه‌های شیشه‌ای)** روی قوانین اتوماسیون و پیام خوش‌آمدگویی؛ رندر بومی در تلگرام/فیسبوک/واتساپ/اسلاک/دیسکورد و fallback متنی در اینستاگرام/Iranian bridges.
- **مشترکین خودکار**: هرکس پیام بدهد تگ `subscriber` می‌گیرد؛ `/start` عضویت + خوش‌آمدگویی (با دکمه)، `/stop` لغو عضویت؛ چیپ فیلتر «مشترکین» در اینباکس.
- **پاسخ‌های سریع قابل‌کلیک** بالای کادر نوشتن اینباکس (همهٔ پلتفرم‌ها) + نمایش دکمه‌ها داخل حباب پیام + مستقل از تلگرام.
- تلگرام: کلیک دکمه (`callback_query`) هم به automation می‌خورد؛ اسلاک: Interactivity روی همان endpoint؛ دیسکورد: کلیک دکمه از طریق companion relay.

<details><summary>اگر از v1.6.0 به بالا می‌آی…</summary>

## جدید در v1.6.0 — پیام ورودی از همهٔ پیام‌رسان‌ها + تاریخ شمسی

- **Inbound یکپارچه**: فیسبوک (Messenger) و اسلاک (Events API با امضای HMAC) اضافه شدند؛ تلگرام/اینستاگرام/واتساپ/فیسبوک/اسلاک/ایرانی (bridge) و **دیسکورد** از طریق `bridge/discord_relay.py` (companion با Gateway) همگی به اینباکس وصل می‌شوند و automation اجرا می‌شود.
- **اعلان لحظه‌ای پیام جدید**: toast با نام پلتفرم + Notification مرورگر + رفرش زندهٔ اینباکس + badge روی عنوان تب؛ **لوگوی هر پیام‌رسان کنار آواتار** در لیست مکالمات، پنل مخاطب و هدر چت.
- **تاریخ شمسی (تقویم جلالی)** در همه‌جا — شامل بازنویسی کامل گرید تقویم زمان‌بندی به Solar Hijri (هفته از شنبه).

</details>

<details><summary>اگر از v1.5.0 به بالا می‌آی…</summary>

- **ویرایش کانال** در صفحهٔ کانال‌ها: عنوان/هندل/external_id/bridge_url قابل ویرایش — توکن ذخیره‌شده هرگز نمایش داده نمی‌شود و فیلد خالی یعنی «بدون تغییر».
- **خلاصهٔ امروز** روی داشبورد (منتشرشدهٔ امروز · صف زمان‌بندی · پیام خوانده‌نشده · ریچ آخرین روز) + دکمهٔ به‌روزرسانی دستی.
- **اسپارک‌لاین ۱۴ نقطه‌ای** در KPI های دنبال‌کننده/ریچ/تعامل + کارت onboarding وقتی هنوز کانالی متصل نشده است.

</details>

<details><summary>اگر از v1.4.0 به بالا می‌آی…</summary>

- **ARST — کاری از امیررضا صالحی**: لوگوی هندسی جدید، اسپلش بوت متحرک (halo + progress shimmer)، aurora پس‌زمینه، accent system با ۶ رنگ قابل انتخاب (Profile → رنگ اصلی)، quick actions در داشبورد، کارت «دربارهٔ ARST» در تنظیمات.
- **مرکز اتصال** در صفحهٔ کانال‌ها: ۱۰ پلتفرم (۶ رسمی: تلگرام/واتساپ/اینستاگرام/فیسبوک/دیسکورد/اسلاک + ۴ ایرانی از طریق bridge) با راهنمای فارسی/انگلیسی مرحله‌به‌مرحله داخل اپ — [docs/CONNECTORS.md](docs/CONNECTORS.md).
- **پیش‌نمایش اینستاگرام** (`#instagram`): نمای پروفایل Business با داده‌های محلی، grid پست‌ها، KPI و تست اتصال.
- **ارسال پیام آزمایشی** واقعی برای هر کانال رسمی (`POST /api/accounts/{id}/send-test`).

</details>

## قابلیت‌ها

- **صندوق پیام یکپارچه** — همهٔ دایرکت‌های اینستاگرام، تلگرام و پیام‌های واتساپ در یک inbox، با پاسخ از همان پنل (تحویل واقعی از طریق API رسمی یا Bridge).
- **اتوماسیون هوشمند** — قوانین keyword/welcome/comment با امتیازدهی کلیدواژه، پاسخ AI (هر LLM سازگار با OpenAI)، و ثبت خودکار hit.
- **زمان‌بندی انتشار** — انتشار آنی یا زمان‌بندی‌شدهٔ چندکاناله؛ Scheduler هر ۲۰ ثانیه پست‌های موعددار را منتشر می‌کند.
- **تحلیل** — سری زمانی روزانهٔ دنبال‌کننده/رسید/تعامل/پیام + نمودارهای SVG دست‌ساز.
- **تیم و دعوت‌نامه** — RBAC سه‌سطحی (owner/admin/member) با رتبه‌بندی سمت سرور، دعوت یک‌بارمصرف ۷ روزه.
- **کانکتور Bridge** (اختیاری) — سشن‌های غیررسمی از طریق سرویس لوپ‌بک `bridge/` برای اکانت شخصی (ریسک بالا — `bridge/README.md` را بخوانید).
- **امنیت** — PBKDF2 240k، JWT، رمزنگاری Fernet برای توکن‌های پلتفرم، HMAC-SHA256 برای وبهوک متا، هدرهای امنیتی Nginx.

## نصب سریع (اوبونتو/دبیان)

```bash
git clone https://github.com/amirrzairan/inta.git nexa
cd nexa
sudo ./install.sh insta.amirrezasalehi.ir admin@insta.amirrezasalehi.ir
```

اسکریپت: نصب بسته‌ها ← ساخت `nexa` user ← venv ← `.env` با رازهای تصادفی ← systemd ← Nginx ← گواهی Let's Encrypt ← UFW. آدرس: `https://insta.amirrezasalehi.ir` — لاگین پیش‌فرض `admin@insta.amirrezasalehi.ir` (رمز در خروجی نصب؛ **بلافاصله عوض کنید**).

جزئیات کامل: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** · معماری: **[docs/STRUCTURE.md](docs/STRUCTURE.md)** · اجرای محلی: **[CONTRIBUTING.md](CONTRIBUTING.md)**

## اجرا با داکر

```bash
cp .env.example .env   # و مقدارها را تنظیم کنید
docker compose up -d               # فقط اپ (پشت reverse proxy شما)
docker compose --profile nginx --profile certbot up -d   # با Nginx و گواهی
```

## اجرا برای توسعه (لوکال)

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8080
# http://127.0.0.1:8080  — دمو: admin@nexa.local / ChangeMe123!
```

## Bridge (اختیاری — سشن غیررسمی)

```bash
pip install -r requirements-bridge.txt
cd bridge && python3 bridge.py    # 127.0.0.1:9099 · X-Bridge-Token
```

آداپتورهای کامل اینستاگرام (Private Web API)، تلگرام (MTProto/Telethon) و واتس‌اپ (whatsapp-web.js companion) با ریتم‌لیمیتر، retry و کدهای خطای پایدار — راهنما: **[bridge/README.md](bridge/README.md)**. استفاده از آن‌ها ممکن است خلاف ToS پلتفرم باشد؛ مسئولیت با شماست.

## مجوز

MIT — [LICENSE](LICENSE)

---
**ARST — کاری از امیررضا صالحی** · [insta.amirrezasalehi.ir](https://insta.amirrezasalehi.ir/)

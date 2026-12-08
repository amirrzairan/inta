# Nexa Social Suite

> مدیریت حرفه‌ای شبکه‌های اجتماعی — اینستاگرام، واتساپ و تلگرام — در یک پنل Self-hosted.
> FastAPI + SQLAlchemy + SPA بدون build · تم دارک/لایت · RTL فارسی/انگلیسی · اتوماسیون هوشمند AI

![version](https://img.shields.io/badge/version-1.2.2-indigo)
![license](https://img.shields.io/badge/license-MIT-green)
![python](https://img.shields.io/badge/python-3.11%2B-blue)

| نمای تاریک | نمای روشن |
|---|---|
| ![Dashboard dark](docs/screenshots/dashboard-dark.png) | ![Dashboard light](docs/screenshots/dashboard-light.png) |

> 🌐 **آدرس نمونه ( production واقعی):** [https://insta.amirrezasalehi.ir/](https://insta.amirrezasalehi.ir/)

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

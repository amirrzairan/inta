# Nexa Bridge — راهنمای کامل آداپتورها

> ⚠️ **هشدار ریسک** — این سرویس از **سشن‌های غیررسمی** کاربر استفاده می‌کند. استفاده از آن ممکن است خلاف شرایط استفاده‌ی پلتفرم‌ها (Instagram/WhatsApp/Telegram ToS) باشد و باعث محدودیت یا بن شدن حساب شود. مسئولیت استفاده کاملاً با شماست. برای استفاده‌ی تجاری/جدی از **API رسمی** (کانکتورهای `official` در Nexa) استفاده کنید. Bridge فقط برای سناریوهایی است که API رسمی کافی نیست.

---

## ۰) دریافت پیام دیسکورد (discord_relay.py)

دیسکورد «webhook ورودی» برای پیام‌های معمولی ندارد؛ بات باید به Gateway وصل باشد. فایل مستقل `bridge/discord_relay.py` این کار را می‌کند و پیام‌ها را به `POST /api/webhooks/relay/{bridge_token}` اپ می‌فرستد تا در اینباکس یکپارچه ذخیره و automation اجرا شود:

```bash
pip install discord.py httpx
DISCORD_BOT_TOKEN=<bot token> ARST_RELAY_URL=http://127.0.0.1:8080 ARST_RELAY_TOKEN=<bridge_token کانال> \
  python3 bridge/discord_relay.py
```

پیش‌نیازها: Bot Portal → نصب intent های `Message Content` و `DM messages`؛ در پنل یک کانال Discord بسازید (Mode=Bridge، bridge_token یک رشته تصادفی). ارسال پاسخ همچنان از طریق کانکتور رسمی دیسکورد انجام می‌شود.

## ۱) معماری

```
Nexa app (127.0.0.1:8080)
   │  HTTP + X-Bridge-Token
   ▼
bridge/bridge.py  (127.0.0.1:9099)   ← فقط لوپ‌بک، هرگز بیرون!
   │
   ├─ adapters/instagram.py   Private Web API (i.instagram.com) — کوکی sessionid از مرورگر
   ├─ adapters/telegram.py    MTProto از طریق Telethon — StringSession
   └─ adapters/whatsapp.py    whatsapp-web.js companion محلی روی 127.0.0.1:3001
```

همه‌ی آداپتورها یک قرارداد یکسان دارند: `send()` / `publish()` / `health()` → `AdapterResult{ok, detail, code, raw}`. کدهای خطای پایدار:

| code | معنی |
|---|---|
| `session_missing` | سشن این پلتفرم در `sessions.json` نیست |
| `session_invalid` | فیلدهای لازم سشن کامل نیست |
| `session_expired` | سشن باطل شده — کوکی/StringSession را دوباره بسازید |
| `checkpoint_required` | اینستاگرام اکانت را محدود کرده |
| `action_blocked` | اینستاگرام موقتاً اکشن را بسته |
| `flood_wait` | تلگرام: محدودیت نرخ — `detail` شامل ثانیه‌هاست |
| `rate_limited` | باکت نرخ داخلی bridge خالی شد |
| `companion_unreachable` | whatsapp-web.js بالا نیست |
| `companion_not_linked` | QR واتس‌اپ اسکن نشده |
| `partial_delivery` | ارسال دسته‌ای: برخی موفق، برخی نه |

## ۲) نصب

```bash
cd bridge
python3 -m venv .venv && source .venv/bin/activate
pip install -r ../requirements-bridge.txt
cp sessions.json.example sessions.json   # سپس پر کنید
chmod 600 sessions.json
export NEXA_BRIDGE_TOKEN="$(openssl rand -hex 32)"
python3 bridge.py
```

در Nexa (پنل ← تنظیمات یا `.env`):

```
NEXA_BRIDGE_TOKEN=<همان توکن>
```

و در پنل برای هر اکانت Bridge mode را انتخاب کنید + `Bridge URL = http://127.0.0.1:9099` و `Bridge Token = همان توکن`.

سرویس systemd: `deploy/nexa-bridge.service` (بعد از کپی به `/etc/systemd/system/` و `systemctl enable --now nexa-bridge`).

## ۳) دریافت سشن — اینستاگرام (Private Web API)

1. با همان حساب در مرورگر وارد instagram.com شوید.
2. DevTools → **Application → Cookies → https://www.instagram.com**
3. سه مقدار را در `sessions.json → instagram.default` کپی کنید: `sessionid`، `ds_user_id`، `csrftoken`.
4. تست: `curl -H "X-Bridge-Token: $NEXA_BRIDGE_TOKEN" http://127.0.0.1:9099/adapters/instagram/health`

نکات:
- سشن‌های اینستاگرام **منقضی** می‌شوند؛ عندالأقدام `session_expired` برگردانده می‌شود — کوکی‌ها را تازه کنید.
- اکشن‌ها با نرخ معقول انجام می‌شوند (token bucket داخلی؛ پیش‌فرض ~۱۵/دقیقه). زیادتر از آن = بلاک شدن اکانت.
- انتشار (publish) حداقل یک مدیا URL می‌خواهد — انتشار فقط-متن در Private Web API پشتیبانی نمی‌شود.
- برای پیام مستقیم باید اکانت شما اجازه‌ی DM داشته باشد و گیرنده پیام‌های اکانت‌های غیرفالو را بپذیرد.

## ۴) دریافت سشن — تلگرام (MTProto / Telethon)

1. به [my.telegram.org](https://my.telegram.org) بروید → **API development tools** → `api_id` و `api_hash` بگیرید.
2. یک بار StringSession بسازید (روی همان سرور یا سیستم خودتان):

```bash
pip install telethon
python3 - <<'PY'
from telethon.sync import TelegramClient
from telethon.sessions import StringSession
API_ID, API_HASH = 12345678, "your_api_hash"
with TelegramClient(StringSession(), API_ID, API_HASH) as client:
    print(client.session.save())
PY
```

3. خروجی را در `sessions.json → telegram.default.string_session` قرار دهید + `api_id`/`api_hash`.
4. برای انتشار در کانال، `telegram.default.channel = "@channelname"` (حساب باید ادمین کانال باشد).
5. تست: `curl -H "X-Bridge-Token: $NEXA_BRIDGE_TOKEN" http://127.0.0.1:9099/adapters/telegram/health`

## ۵) دریافت سشن — واتس‌اپ (whatsapp-web.js companion)

WhatsApp API عمومیِ پایدار برای اکانت شخصی ندارد؛ الگوی پیشنهادی یک companion محلی است:

```bash
mkdir wa-companion && cd wa-companion && npm init -y && npm install whatsapp-web.js express
```

`server.js` (حداقل، اجرا روی 127.0.0.1:3001):

```js
const { Client, LocalAuth } = require('whatsapp-web.js');
const express = require('express');
const TOKEN = process.env.WA_TOKEN || 'companion-shared-secret';
const app = express();
app.use(express.json());
const client = new Client({ authStrategy: new LocalAuth() });
client.on('qr', () => console.log('QR ready — check logs / scan with phone'));
client.on('ready', () => console.log('whatsapp linked'));
app.get('/health', (req, res) => {
  if (req.headers['x-companion-token'] !== TOKEN) return res.status(401).json({ error: 'bad token' });
  res.json({ ok: true, linked: client.info != null });
});
app.post('/send', async (req, res) => {
  if (req.headers['x-companion-token'] !== TOKEN) return res.status(401).json({ error: 'bad token' });
  const { to, body } = req.body || {};
  try {
    const msg = await client.sendMessage(to, body);
    res.json({ ok: true, id: msg.id._serialized });
  } catch (err) {
    const notLinked = /not linked|session/i.test(String(err));
    res.status(notLinked ? 409 : 500).json({ error: String(err) });
  }
});
client.initialize().catch(e => { console.error(e); process.exit(1); });
app.listen(3001, '127.0.0.1');
```

اجرا کنید: `WA_TOKEN=companion-shared-secret node server.js` → QR را با گوشی اسکن کنید (WhatsApp → تنظیمات → **دستگاه‌های متصل** → **اتصال دستگاه**).

سپس `sessions.json → whatsapp.default`:

```json
{ "endpoint": "http://127.0.0.1:3001", "token": "companion-shared-secret", "broadcast_list": ["+491701234567"] }
```

## ۶) قرارداد API سرویس Bridge

همه‌ی اندپوینت‌ها به `X-Bridge-Token` نیاز دارند.

| مسیر | متد | بدنه | خروجی |
|---|---|---|---|
| `/health` | GET | — | `{ok, platforms: {instagram: [...], ...}}` |
| `/sessions` | GET | — | `{ok, sessions: {platform: [names]}}` (بدون اسرار) |
| `/send` | POST | `{platform, to, text, session?}` | `{ok, detail, code, raw}` |
| `/publish` | POST | `{platform, text, media?: [], session?}` | `{ok, detail, code, raw}` |
| `/adapters/{platform}/health` | GET | — | `{ok, detail, code, raw}` |

نمونه:

```bash
curl -X POST http://127.0.0.1:9099/send \
  -H "X-Bridge-Token: $NEXA_BRIDGE_TOKEN" -H "Content-Type: application/json" \
  -d '{"platform":"telegram","to":"@mychannel","text":"سلام از bridge"}'
```

## ۷) امنیت

- همیشه روی **127.0.0.1** بایند کنید. هرگز پورت 9099 را در فایروال باز نکنید.
- `NEXA_BRIDGE_TOKEN` را با `openssl rand -hex 32` بسازید و در `data/secrets.env` / systemd unit نگه دارید.
- `sessions.json` را `chmod 600` کنید و **هرگز** کامیت نکنید (`.gitignore` از قبل `data/` و `bridge/sessions.json` را پوشش می‌دهد — نمونهٔ آن `sessions.json.example` است).
- برای هر اکانت اکشن‌ها را محدود کنید؛ اکانت‌های واقعی با رفتار رباتیک در معرض محدودیت هستند.

## ۸) رفع اشکال

| علامت | علت محتمل | راه‌حل |
|---|---|---|
| `401 invalid bridge token` | توکن Nexa و bridge یکی نیست | هر دو را یکسان کنید و سرویس را ری‌استارت کنید |
| `session_expired` | کوکی/StringSession باطل است | دوباره export کنید |
| `checkpoint_required` | اینستاگرام اکانت را قفل کرده | از اپلیکیشن رسمی اینستاگرام چک‌پوینت را رفع کنید |
| `flood_wait` | تلگرام محدودیت نرخ گذاشته | `NEXA` ارسال را متوقف می‌کند؛ صبر کنید |
| `companion_unreachable` | whatsapp-web.js اجرا نیست | companion را بالا بیاورید و QR را اسکن کنید |
| پیام‌ها ارسال می‌شوند ولی در پنل نمی‌آیند | وبهوک اکانت Bridge در Nexa تنظیم نشده | در پنل ← کانال‌ها ← ثبت وبهوک |

## ۲) کلیک دکمه‌های ARST در دیسکورد (interactions)

اگر از داخل ARST (قانون اتوماسیون یا پیام خوش‌آمدگویی) پیام با دکمهٔ callback در دیسکورد ارسال کنید، کلیک روی دکمه به `bridge/discord_relay.py` می‌رسد (`on_interaction`) و با `kind="callback"` به `POST /api/webhooks/relay/{bridge_token}` فرستاده می‌شود تا automation بتواند روی `data` دکمه تطبیق بدهد. دکمه‌های لینک نیازی به این مرحله ندارند (مستقل باز می‌شوند). برای واتساپ/تلگرام/فیسبوک/اسلاک هم کلیک دکمه مستقیماً به وبهوک همان پلتفرم برمی‌گردد.

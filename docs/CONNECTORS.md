# راهنمای اتصال کانال‌ها — ARST (کاری از امیررضا صالحی)

این سند، همان راهنمای داخل اپ («مرکز اتصال» در صفحهٔ کانال‌ها) را خلاصه می‌کند: چطور برای هر پلتفرم credential بگیرید و آن را در ARST ثبت کنید. هیچ کلید/رمزی در ریپو ذخیره نمی‌شود؛ مقادیر فقط در دیتابیس محلی سرور (`data/nexa.db`) نگهداری می‌شوند.

> صداقت فنی: پلتفرم‌های خارجی (تلگرام، واتساپ، اینستاگرام، فیسبوک، دیسکورد، اسلاک) از API رسمی استفاده می‌کنند. پلتفرم‌های ایرانی (بله، روبیکا، ایتا، سروش) **API رسمی انتشار عمومی ندارند**؛ ارتباط از طریق `bridge` اختصاصی خودتان روی همان سرور انجام می‌شود.

## تلگرام (Telegram) — API رسمی بات
1. به **@BotFather** پیام دهید و `/newbot` بزنید؛ نام و username بات را انتخاب کنید.
2. توکن دریافتی (مثل `123456789:AAH…`) را در فیلد **Access Token** بگذارید.
3. انتشار در کانال: بات را ادمین کانال کنید و `external_id` = شناسهٔ چت کانال (مثل `-100xxxx` یا `@channelusername`).
4. پیام خصوصی: کاربر بات را `/start` می‌کند؛ پیام‌ها از طریق webhook همان سایت به ARST می‌رسد.

## واتساپ (WhatsApp Business Cloud API)
1. به **business.facebook.com** بروید و یک Business Portfolio بسازید.
2. در **developers.facebook.com** اپ بسازید و محصول **WhatsApp** را اضافه کنید.
3. شمارهٔ تست رایگان داده می‌شود؛ برای تولید، شمارهٔ کسب‌وکار تأییدشده لازم است.
4. از بخش **System Users** توکن دائمی بسازید (توکن موقت ۲۴ ساعته است)؛ `phone_number_id` را در `external_id` بگذارید.

## اینستاگرام (Instagram Graph API)
1. اکانت باید **Business/Creator** باشد و به یک Facebook Page لینک شده باشد.
2. همان اپ Meta، محصول **Instagram Graph API** را فعال کنید.
3. DM نیازمند دسترسی `instagram_manage_messages` و انتشار نیازمند `instagram_content_publish` است — نیاز به **App Review**.
4. توکن بلندمدت بسازید؛ `ig-user-id` عددی (مثل `178414…`) را در `external_id` بگذارید.

## فیسبوک (Pages API / Messenger)
1. اپ بسازید و **Pages API** را فعال کنید؛ اپ باید در حالت **Live** باشد.
2. از `me/accounts` یک page access token بلندمدت بسازید.
3. `page_id` را در `external_id` بگذارید؛ پیام‌های Messenger با همان توکن ارسال می‌شوند.

## دیسکورد (Discord Bot)
1. در **discord.com/developers/applications** اپ بسازید و **Bot** اضافه کنید.
2. توکن بات را در **Access Token** بگذارید.
3. با scope `bot` و دسترسی Send Messages بات را به سرور دعوت کنید (OAuth2 → URL Generator).
4. Developer Mode را روشن کنید؛ راست‌کلیک روی کانال → **Copy Channel ID** → در `external_id`.

## اسلاک (Slack)
1. در **api.slack.com/apps** «Create New App» → From scratch.
2. OAuth & Permissions: scope های `chat:write` و `channel:read` را اضافه کنید.
3. اپ را نصب کنید و **Bot User OAuth Token** (`xoxb-…`) را کپی کنید.
4. بات را به کانال اضافه کنید؛ Channel ID را در `external_id` بگذارید.

## پلتفرم‌های ایرانی (بله / روبیکا / ایتا / سروش) — از طریق bridge
هیچ‌کدام از این سرویس‌ها API عمومی انتشار ندارند؛ هرگونه ادعای اتصال «رسمی» برای آن‌ها نادرست است. ARST این‌جا از یک **bridge اختصاصی** استفاده می‌کند:
1. پوشهٔ `bridge/` همین ریپو را ببینید (شامل `README.md` و اجرا روی پورت پیش‌فرض **9099**).
2. bridge را روی همان سرور (یا سیستم خودتان) بالا بیاورید.
3. در «افزودن کانال»، **Mode = Bridge** انتخاب کنید و `bridge_url` و `bridge_token` را وارد کنید.
4. دکمهٔ **«تست»** اتصال را بررسی می‌کند؛ **«ارسال پیام آزمایشی»** یک پیام واقعی می‌فرستد تا قبل از اتصال خودکار مطمئن شوید.

## دریافت پیام (Inbound) — صندوق پیام یکپارچه

ARST از طریق Webhook پیام ورودی را ثبت می‌کند، automation را اجرا می‌کند و در اینباکس نشان می‌دهد. در UI، کنار آواتار هر مکالمه **لوگوی همان پیام‌رسان** نمایش داده می‌شود و با هر پیام جدید، badge در سایدبار/عنوان تب/اعلان مرورگر به‌روز می‌شود (پولینگ ۲۰ ثانیه‌ای؛ با بازگشت به تب هم چک می‌شود).

| پلتفرم | مسیر دریافت | نکته |
|---|---|---|
| تلگرام | `POST /api/webhooks/telegram/{token}` | `setWebhook` به همین آدرس؛ هدر `X-Telegram-Bot-Api-Secret-Token` اگر `TELEGRAM_WEBHOOK_SECRET` ست باشد |
| اینستاگرام | `POST /api/webhooks/meta` (`object: instagram`) | نیازمند App Review برای `instagram_manage_messages` |
| واتساپ | `POST /api/webhooks/meta` (`object: whatsapp_business_account`) | توکن System User دائمی |
| فیسبوک | `POST /api/webhooks/meta` (`object: page`) | توکن صفحه؛ اپ در حالت Live |
| اسلاک | `POST /api/webhooks/slack` (Events API + `url_verification`) | اگر `SLACK_SIGNING_SECRET` ست باشد، HMAC اجباری است |
| دیسکورد | `bridge/discord_relay.py` ← `POST /api/webhooks/relay/{bridge_token}` | آداپتر companion برای Gateway (دیسکورد webhook معمولی ندارد)؛ همان مانیفست‌های DMs/mentions |
| ایرانی (بله/روبیکا/ایتا/سروش) | `POST /api/webhooks/bridge/{bridge_token}` | از طریق bridge محلی |

امضای Meta (HMAC-SHA256) وقتی `META_WEBHOOK_SECRET` ست باشد اجباری است؛ در نبود آن، وبهوک در حالت demo بدون اعتبارسنجی امضا کار می‌کند و در لاگ هشدار می‌دهد. هیچ secret پیش‌فرضی در کد نیست.

## تست اتصال
بعد از ثبت هر کانال، از ستون عملیات‌ها **«تست»** (بررسی credential) و در صورت نیاز **«ارسال پیام آزمایشی»** را بزنید. نتیجه در «فعالیت‌های اخیر» هم ثبت می‌شود.

---

# Connector guide (English summary)
Foreign platforms (Telegram, WhatsApp, Instagram, Facebook, Discord, Slack) use their official APIs — see the in-app **Connection center** (`#accounts`) for step-by-step fa/en guides and token fields. Iranian platforms (Bale, Rubika, Eitaa, Soroush) have **no public official publish API**; they connect through your own `bridge/` on port **9099** (`Mode = Bridge`). After adding a channel use **Test** (credential check) and **Send test message** in the channel list. Never commit tokens; they live only in the server's local `data/nexa.db`.

# راهنمای اتصال کانال‌ها — ARST (کاری از امیررضا صالحی)

این سند، همان راهنمای داخل اپ («مرکز اتصال» در صفحهٔ کانال‌ها) را خلاصه می‌کند: چطور برای هر پلتفرم credential بگیرید و آن را در ARST ثبت کنید. هیچ کلید/رمزی در ریپو ذخیره نمی‌شود؛ مقادیر فقط در دیتابیس محلی سرور (`data/nexa.db`) نگهداری می‌شوند.

> صداقت فنی: پلتفرم‌های خارجی (تلگرام، واتساپ، اینستاگرام، فیسبوک، دیسکورد، اسلاک) از API رسمی استفاده می‌کنند. پلتفرم‌های ایرانی (بله، روبیکا، ایتا، سروش) **API رسمی انتشار عمومی ندارند**؛ ارتباط از طریق `bridge` اختصاصی خودتان روی همان سرور انجام می‌شود.

## تلگرام (Telegram) — API رسمی بات
1. به **@BotFather** پیام دهید و `/newbot` بزنید؛ نام و username بات را انتخاب کنید.
2. در پنل، «شروع سریع» یا «کانال‌ها ← اتصال تلگرام» را باز کنید و توکن را در Wizard وارد کنید.
3. ARST با `getMe` توکن و هویت بات را **واقعاً اعتبارسنجی** می‌کند؛ تا قبل از تأیید نهایی چیزی ذخیره نمی‌شود.
4. در صورت تنظیم `BASE_URL` عمومی HTTPS، ARST وبهوک و secret اختصاصی همان account را خودکار ثبت و سپس با `getWebhookInfo` بررسی می‌کند. بدون HTTPS، بات صادقانه در وضعیت «فقط ارسال خروجی» می‌ماند.
5. انتشار در کانال: بات را ادمین کانال کنید و مقصد پیش‌فرض را `-100xxxx` یا `@channelusername` بگذارید. برای پیام خصوصی، کاربر ابتدا `/start` می‌زند.
6. در مرحلهٔ پایانی «ارسال پیام آزمایشی» را بزنید تا تحویل واقعی Bot API بررسی شود. توکن در دیتابیس Fernet-encrypted است و هرگز دوباره در UI نمایش داده نمی‌شود.
7. از «تنظیمات ربات» توضیحات BotFather، منوی فرمان‌ها، دسترسی مقصد و Telegram User IDهای مدیر را ببینید یا دوباره اعمال کنید. ARST فرمان‌های `/start`، `/help`، `/status`، `/id`، `/stop` و `/link` را ثبت می‌کند.
8. برای فرمان حساس `/admin_status` یا User ID را در allowlist بگذارید، یا در پنل یک کد یک‌بارمصرف بسازید و `/link CODE` را ظرف ۱۰ دقیقه در **چت خصوصی** همان ربات بفرستید. کد به‌صورت digest ذخیره و پس از یک بار استفاده حذف می‌شود؛ غیرفعال‌شدن یا تنزل نقش owner/admin دسترسی لینک‌شده را خودکار قطع می‌کند و پیوند نیز از پنل قابل لغو است.

> ARST با `setMyDefaultAdministratorRights` فقط دسترسی پیشنهادی امن را هنگام افزودن ربات اعلام می‌کند؛ ربات نمی‌تواند خودش را ادمین کند. مالک گروه/کانال باید دسترسی واقعی را در Telegram تأیید کند. همچنین Privacy Mode گروه فقط از BotFather (`/setprivacy`) قابل تغییر است.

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
| تلگرام | `POST /api/webhooks/telegram/{account_id}` | مسیر اختصاصی account؛ هدر `X-Telegram-Bot-Api-Secret-Token` با secret تصادفی اختصاصی همان بات همیشه اجباری است |
| اینستاگرام | `POST /api/webhooks/meta` (`object: instagram`) | نیازمند App Review برای `instagram_manage_messages` |
| واتساپ | `POST /api/webhooks/meta` (`object: whatsapp_business_account`) | توکن System User دائمی |
| فیسبوک | `POST /api/webhooks/meta` (`object: page`) | توکن صفحه؛ اپ در حالت Live |
| اسلاک | `POST /api/webhooks/slack` (Events API + `url_verification`) | `SLACK_SIGNING_SECRET` و HMAC معتبر اجباری است؛ endpoint بدون secret پاسخ 503 می‌دهد |
| دیسکورد | `bridge/discord_relay.py` ← `POST /api/webhooks/relay/{bridge_token}` | آداپتر companion برای Gateway (دیسکورد webhook معمولی ندارد)؛ همان مانیفست‌های DMs/mentions |
| ایرانی (بله/روبیکا/ایتا/سروش) | `POST /api/webhooks/bridge/{bridge_token}` | از طریق bridge محلی |

امضای Meta (`X-Hub-Signature-256`) همیشه بررسی می‌شود و `META_WEBHOOK_SECRET` باید تنظیم باشد؛ در نبود secret، endpoint ورودی پاسخ 503 می‌دهد. هیچ secret پیش‌فرض یا fallback ناامن در کد نیست.

## مشترکین ربات (auto-subscribers)

هر کاربری که به هر کانال وصل‌شده پیام بدهد به‌صورت خودکار تگ `subscriber` می‌گیرد (همان مخاطب از قبل در `contacts` ساخته می‌شود). دستورهای `/start` (عضویت دوباره + پیام خوش‌آمدگویی) و `/stop` (لغو عضویت + تایید) همین تگ را مدیریت می‌کنند. در اینباکس چیپ فیلتر **«مشترکین»** مکالمات همهٔ مشترکین تگ‌شده را نشان می‌دهد.

## دکمه‌های شیشه‌ای (Inline buttons) و پیام خودکار

دکمه‌ها در همهٔ پلتفرم‌ها با یک مدل JSON ذخیره می‌شوند: ردیف‌ها از دکمه `{text, url?}` (لینک) یا `{text, data?}` (پاسخ/callback). فیلد خالی `data` یعنی متن خود دکمه. حداکثر ۸×۸ دکمه؛ متن ۶۴ کاراکتر.

| مقصد | نحوهٔ ارسال | کلیک دکمه |
|---|---|---|
| تلگرام | `reply_markup.inline_keyboard` واقعی | `callback_query` به وبهوک برمی‌گردد؛ automation با `data` تطبیق می‌یابد |
| فیسبوک (Messenger) | quick replies (دکمه‌های `data`) + لینک‌های URL در متن | postback به وبهوک متا |
| واتساپ | interactive reply buttons (حداکثر ۳ دکمهٔ `data`)؛ URL به متن ضمیمه می‌شود | پاسخ interactive به وبهوک متا |
| اینستاگرام | دکمه‌ها پشتیبانی نمی‌شود → فهرست شماره‌دار در متن | — |
| اسلاک | Block Kit `actions` (url باز می‌شود؛ `action_id` به اینتر‌اکتیویتی URL می‌رود) | Interactivity Request URL = `/api/webhooks/slack` |
| دیسکورد | components واقعی (link style ۵ / primary style ۱) از طریق بات | `on_interaction` در `bridge/discord_relay.py` → relay با `kind=callback` |
| ایرانی (bridge) | کلید `buttons` در `POST /send` به bridge پاس داده می‌شود | bridge باید آن‌ها را رندر کند؛ وگرنه دکمه‌ها دیده نمی‌شوند |

کجا تنظیم کنیم؟
- **قانون اتوماسیون**: فرم قانون ← بخش «دکمه‌های شیشه‌ای (Inline)» — هر پاسخ کلیدواژه‌ای می‌تواند دکمه داشته باشد.
- **پیام خودکار (خوش‌آمدگویی)**: تنظیمات ← تنظیمات هوش مصنوعی ← «دکمه‌های پیام خودکار».
- **اینباکس**: چیپ‌های «پاسخ‌های سریع» بالای کادر نوشتن؛ با کلیک، پاسخ + دکمه‌های قانون فعال ارسال می‌شود. دکمه‌هایی که با هر پیام out ارسال می‌شوند در همان حباب نمایش داده می‌شوند.

## تست اتصال
بعد از ثبت هر کانال، از ستون عملیات‌ها **«تست»** (بررسی credential) و در صورت نیاز **«ارسال پیام آزمایشی»** را بزنید. نتیجه در «فعالیت‌های اخیر» هم ثبت می‌شود.

---

# Connector guide (English summary)
Subscribers: everyone who messages a connected channel is auto-tagged `subscriber`; `/start` subscribes (welcome + buttons) and `/stop` unsubscribes. Buttons: one JSON model (rows of `{text,url}` link buttons or `{text,data}` callback buttons) rendered natively on Telegram/Facebook/WhatsApp/Slack/Discord, numbered-text fallback on Instagram, and passed to the bridge on Iranian platforms. Configure them on automation rules, on the welcome message (Settings → AI), or click-to-send from the inbox quick-reply chips.

Foreign platforms (Telegram, WhatsApp, Instagram, Facebook, Discord, Slack) use their official APIs — see the in-app **Connection center** (`#accounts`) for step-by-step fa/en guides and token fields. Iranian platforms (Bale, Rubika, Eitaa, Soroush) have **no public official publish API**; they connect through your own `bridge/` on port **9099** (`Mode = Bridge`). After adding a channel use **Test** (credential check) and **Send test message** in the channel list. Never commit tokens; they live only in the server's local `data/nexa.db`.

# Changelog

## Unreleased — Telegram-first setup and clearer operations UX

### Added
- Guided «Quick start» page and three-step Telegram wizard: token inspection via `getMe`, verified bot identity, encrypted persistence, optional default destination, automatic webhook registration, status diagnostics and real delivery test.
- Account-specific Telegram webhook route (`/api/webhooks/telegram/{account_id}`) with a random per-bot `X-Telegram-Bot-Api-Secret-Token`.
- Telegram setup/status/send-test integration coverage plus webhook security, Slack HMAC and Meta fail-closed tests.
- Secure bot configuration center: automatic Bot API profile/commands/menu/default-rights setup, live destination permission diagnostics, numeric admin allowlist and one-time ARST administrator linking.

### Changed
- Simplified navigation and rebuilt the connection center around a primary Telegram path, clear readiness states and platform-specific guides.
- Demo seed is opt-in (`NEXA_SEED_DEMO=1`); untouched legacy placeholders are removed conservatively, and Aurora no longer bundles or falls back to fabricated operational data.
- Meta and Slack inbound webhooks now fail closed when their verification secrets are absent; Slack signatures are mandatory for URL verification, events and interactions.
- Secret fields remain encrypted and are never echoed; an empty credential update keeps the stored value.

## [2.4.0] — 2026-12-08

### Added — visual public-site page builder
- Owner/admin page builder for the landing, blog, contact and privacy pages, available from the classic panel system navigation.
- Draft-only editing, same-origin desktop/mobile preview, explicit publish, discard-draft and restore-default workflows.
- Editable copy, CTA URLs, SEO metadata and page accent, plus section visibility and ordering controls.
- `WebsitePage` persistence with separate draft/published JSON documents, revision tracking, editor attribution and activity-log events.
- Authenticated `/api/site/pages` management API and read-only `/api/public/site/pages/{slug}` published-content API.

### Changed
- Managed public text and SEO metadata are injected server-side for crawlable output, then progressively enhanced by the public runtime; repository HTML remains a complete fallback.
- Fixed owner seed password removed; first boot now creates a random credential handoff file under gitignored `data/` when `ADMIN_PASSWORD` is absent. CI also generates an ephemeral credential at runtime.
- Version bumped to 2.4.0 and static assets cache-busted.

## [2.3.0] — 2026-12-08

### Added — richer public product experience
- Interactive four-view product tour (cockpit, unified inbox, content studio, analytics) with keyboard-accessible tabs, responsive mock interfaces, reduced-motion support and paused auto-rotation while the user interacts.
- Persistent light/dark public-site theme initialized from the OS preference without a flash; live `/healthz` status in every public footer.
- Public privacy page (`/privacy`), branded browser 404, `robots.txt`, `sitemap.xml`, Web App Manifest, canonical metadata and SoftwareApplication JSON-LD.

### Changed — website request operations
- Contact requests now have an admin lifecycle (`new`, `read`, `closed`) through authenticated PATCH, plus permanent DELETE; every change is written to the activity log.
- The classic settings panel now provides filters, unread count, reply-by-email, read/close/reopen actions, refresh and confirmed deletion instead of a read-only six-item list.
- Version bumped to 2.3.0 and all static asset URLs cache-busted.

## [2.2.0] — 2026-12-08

### Added — public website
- **Professional RTL landing at `/`**: responsive product hero, live cockpit preview, platform coverage, feature/workflow/security sections, blog previews, CTAs and complete footer/navigation. Dashboard access remains explicit at `/v2/` (`/dashboard` alias) and login/classic panel at `/classic` (`/login` alias).
- **Blog at `/blog`**: three practical long-form guides covering unified inbox operations, Official API vs Bridge, and human-friendly automation.
- **Contact page at `/contact`**: accessible, validated form connected to `POST /api/public/contact`; submissions are spam-trapped, rate-limited, privacy-hashed and persisted in the new `website_messages` SQLite table. Owner/admin retrieval endpoint: `GET /api/public/contact/messages`.

### Changed — channel connection UX
- Rebuilt add/edit channel dialogs with proper styled controls, staged information architecture, dynamic per-platform ID guidance, Official/Bridge summaries, relevant-field visibility, secure token reveal controls and responsive bottom-sheet behavior on phones.
- Modal confirmation now uses native form validation; required fields can no longer be bypassed by clicking the footer button.
- Aurora's channel picker now opens the real secure connector form in the classic operations panel instead of showing a success-like demo toast.
- Dashboard logos link back to the public website. Version bumped to 2.2.0.

## [2.1.0] — 2026-12-08

### Fixed — main dashboard (UI 2.0 "Aurora Cockpit") data, cache & routing
- **`/v2/state` → `/api/v2/state`**: UI 2.0 fetched a non-existent path (404 from the `/v2` static mount) and silently fell back to demo data for everyone — now it reads the live aggregated snapshot (same SQLite as the classic panel) and renders real accounts, conversations, posts, rules, metrics and activity.
- **Stale token handling**: a `401` from the state endpoint now clears `localStorage.nexa.token` and falls back to honest demo mode instead of showing fake data as if it were live.
- **`/` redirects to `/v2/`**: the main dashboard is the Aurora Cockpit; the classic panel is served at **`/classic/` (`/classic`)** with all hash routes intact. Cross-links updated (v2 sidebar/settings/palette → `/classic`; classic topbar keeps its «UI 2.0» button).
- **Cache-Control everywhere**: responses without explicit cache headers now get `no-cache` (uploads under `/media` get `public, max-age=3600`) — browsers no longer show a stale front-end after updates (the recurring post-deploy breakage).
- **Safari compat**: `-webkit-backdrop-filter` added alongside the standard property in both themes.

### Docs
- README badge/sections and this file. Version bumped to 2.1.0.

## [2.0.0] — 2026-12-08

### Added — ARST 2.0 · UI 2 (Aurora Cockpit)
- **رابط کاربری دوم و کامل در `/v2/`** — بازنویسی کامل لایهٔ ارائه بدون build و بدون وابستگی: ناوبری ریل + پنل زمینه‌مند + بوم داده، تم dark-first شیشه‌ای با ۶ پالت برند، تاریخ شمسی بومی، i18n کامل fa/en (RTL/LTR).
- **صفحه‌ها**: کابین (KPI اسپارک‌دار، نمودار، سلامت کانال، بینش AI، صف انتشار)، اینباکس سه‌ستونی (پاسخ سریع، پیش‌نویس AI، دکمه‌های inline، پنل مخاطب)، استودیو (پرپلتفرم، امتیاز کیفیت محتوا، پیش‌نمایش زنده)، تقویم شمسی، اتوماسیون بصری (flow canvas + ویرایشگر)، تحلیل (نمودار چندسری، دونات، قیف تبدیل، جدول پست‌ها، خروجی CSV)، کانال‌ها، تیم، تنظیمات.
- **Command palette** (`⌘K`/`Ctrl+K`/`/`) با صفحات + اقدام‌ها + جستجوی گفتگو، میان‌برهای `g`-sequence، sheet/toast شیشه‌ای، `prefers-reduced-motion`.
- **`GET /api/v2/state`** (`app/api_v2.py`): یک payload تجمیعی از همان SQLite برای کابین (accounts، conversations+messages، posts، rules، metrics، activity) + `/api/v2/health`.
- **حالت نمایشی**: بدون توکن، UI 2.0 با دادهٔ نمونهٔ درون‌مرورگر بالا می‌آید و صادقانه بانر «حالت نمایشی» نشان می‌دهد؛ در حالت لاگین کنش‌ها به همان APIهای موجود می‌روند.
- دکمهٔ «UI 2.0» در نوار بالای رابط کلاسیک.

### Docs
- `docs/UI2.md`: نقد نسخهٔ ۱.۷ (داده/عملیات/UX)، فهرست امکانات ضروری و تمایزآفرین، مستندات رابط دوم و نقشه‌راه ۶ماهه.

### Notes
- هر دو رابط روی یک دیتابیس و یک مجموعه API کار می‌کنند؛ مهاجرت می‌تواند صفحه‌به‌صفحه باشد. پرچم‌ها و مسیرهای قبلی بدون تغییرند.

## [1.7.1] — 2026-12-08

### Added — fully automatic server deploys (Arst Auto-Update)
- `deploy/auto-update/`: a systemd timer that polls `origin/main` every 5 minutes and deploys automatically when it moved (backup to `data/backups/` → `git reset --hard origin/main` → `pip install` only when requirements changed → `systemctl restart nexa` → `/healthz` loop, `flock`-guarded, logs to `journalctl -t arst-auto-update`).
- One-command installer: `sudo bash deploy/auto-update/install.sh` — no GitHub secrets or inbound ports needed. After installing, every merge/push to `main` (from Arena or GitHub) lands on the server within ~5 minutes.
- CI now shellchecks the new scripts; deployment doc extended with the new section ([docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

## [1.7.0] — 2026-12-08

### Added — bot-grade automation for every messenger
- **Inline keyboards (دکمه‌های شیشه‌ای)** everywhere: automation rules and the welcome message can now carry rows of buttons — `{text, url}` link buttons and `{text, data}` callback buttons — stored as a single normalized JSON model (`Automation.keyboard`, auto-migrated column; `welcome_keyboard` setting). Per-platform rendering: Telegram (`reply_markup.inline_keyboard` + `callback_query` answers), Facebook (quick_replies), WhatsApp (interactive reply buttons, max 3), Slack (Block Kit actions; Interactivity Request URL = `/api/webhooks/slack`), Discord (real components via Bot token; clicks → `kind=callback` relay from `bridge/discord_relay.py` `on_interaction`), Iranian bridges (`buttons` key on `/send` payload), Instagram (numbered-text fallback).
- **Auto-subscribers**: anyone who messages a connected channel is automatically tagged `subscriber` (no manual add); `/start` subscribes (welcome + buttons), `/stop` (or «لغو») unsubscribes with confirmation. Inbox gets a «مشترکین» filter chip; contacts pane shows a subscriber badge.
- **Clickable quick replies in the inbox**: chips above the compose bar send the matching rule's reply (with its buttons) instantly — every platform. Buttons attached to any outgoing message render inside the chat bubble.
- **Slack interactivity**: `POST /api/webhooks/slack` now also accepts form-encoded Interactivity payloads (`block_actions`), HMAC-verified like Events API; button clicks feed the automation engine as callbacks.
- Discord companion (`bridge/discord_relay.py`) now also relays button clicks (`kind: callback`).

### Changed
- `BaseConnector.send()` signature is `send(external_id, text, buttons=None)`; inbox reply endpoint accepts optional `buttons`.
- Automations list API returns `keyboard`; conversation payloads include `contact.tags`.
- Buttons sent out are persisted on the message (`meta.buttons`) so the inbox shows exactly what the user saw.

### Notes
Production deploy: `sudo /opt/nexa/update.sh` then `sudo /opt/nexa/scripts/doctor.sh`. Set `SLACK_SIGNING_SECRET` for Events + Interactivity and register the Interactivity Request URL as `/api/webhooks/slack`. Current ARST releases generate Telegram webhook secrets per account; no shared Telegram environment secret is used.

## [1.6.0] — 2026-12-08

### Added — inbound messages from every messenger, live in the unified inbox
- Facebook Messenger (Pages) handler added (`object: page` via the Meta webhook, same HMAC path). Slack Events API endpoint added (`POST /api/webhooks/slack`, `url_verification` challenge + `event_callback`; HMAC-SHA256 v0 mandatory when `SLACK_SIGNING_SECRET` is set).
- Discord inbound via a new companion `bridge/discord_relay.py` (discord.py Gateway → authenticated `POST /api/webhooks/relay/{bridge_token}`). Relay accepts any account whose decrypted `bridge_token` matches; works for DMs and mentions (guilds opt-in via `DISCORD_RELAY_GUILDS=1`). Iranian platforms continue via `/api/webhooks/bridge/{token}`.
- All webhook handlers now funnel through one shared `_process_inbound` (persist message → keyword rules → welcome → AI reply → send) — Facebook/Slack/Bridge/Telegram/Instagram/WhatsApp behave identically; automation fires for every platform.
- **Live notifications**: the app polls unread every 20s (and on tab refocus); on increase it shows a toast with the platform name + latest snippet, fires a browser Notification (with permission, requested at login), refreshes the inbox list live, badges the tab title `(N) ARST`, and updates the sidebar/bell dots.
- **Platform logo next to the avatar** everywhere a conversation is shown: conversation list, contact pane, and a platform pill in the chat header (10/10 platforms, official brand glyphs for Telegram/WhatsApp/Instagram/Facebook/Discord/Slack, colored dot for Iranian ones).

### Changed — Shamsi (Solar Hijri) dates everywhere
- Calendar is now a true Solar Hijri calendar (grid, month names in fa/en, digits via `nf()`, Iranian week Saturday-first) — replaces the broken Gregorian grid under a Shamsi title. Conversation/message/post timestamps were already locale-aware; now the calendar matches.
- Title badge resets on logout.

### Security
- Removed the hardcoded Meta webhook HMAC fallback secret (`nexa_demo_secret`); signature verification is now active only when `META_WEBHOOK_SECRET` is set, otherwise the app logs a loud demo-mode warning (same honest pattern as Slack). No secrets in the repo.

### Notes
Production deploy: `sudo /opt/nexa/update.sh` then `sudo /opt/nexa/scripts/doctor.sh`. Set `META_WEBHOOK_SECRET` and `SLACK_SIGNING_SECRET` in `.env`; current ARST releases generate and verify a different Telegram webhook secret per connected account.

## [1.5.0] — 2026-12-08

### Added — channel editing in the connection section
- Every channel row in **Channels** now has **«ویرایش / Edit»**: editable title, handle, external_id, bridge_url — platform and mode are locked (safe). Stored tokens are never displayed; leaving the token field blank keeps the current one (placeholder shows "✓ ذخیره شده / saved" when set).
- `GET/POST/PUT /api/accounts{,/{id}}` responses now include `bridge_url` and non-secret `has_access_token` / `has_bridge_token` flags.

### Fixed — credential wipe on empty token fields
- `PUT /api/accounts/{id}` previously encrypted and stored an **empty** token when the form submitted a blank `access_token`/`bridge_token`, silently breaking the connection. Blank now means "keep stored token" (verified: encrypted token unchanged across a blank PUT).
- `external_id` is now editable via PUT (previously ignored).

### Changed — dashboard improvements
- **«خلاصهٔ امروز / Today at a glance»** strip: published today · scheduled queue · unread messages · last-day reach, plus a manual **refresh** button with spinner and an "Updated at HH:MM" stamp.
- **KPI sparklines**: followers / reach / engagement cards now render a 14-point trend line.
- **Onboarding card**: when no channels are connected, a prominent CTA points to the Connection center and Studio (hidden once a channel exists).

### Notes
No credentials in the repo. Production deploy: `sudo /opt/nexa/update.sh` then `sudo /opt/nexa/scripts/doctor.sh`.

## [1.4.0] — 2026-12-08

### Changed — rebrand: **ARST** (کاری از امیررضا صالحی)
Product rebranded from "Nexa Social Suite" to **ARST — Amirreza Salehi Social Tooling**. New geometric logo (`app/web/assets/brand/logo.svg`, regenerated `logo-512.png`), new boot splash, updated `<title>`, login/register/sidebar/statusbar/settings bylines ("کاری از امیررضا صالحی — ARST"). Operational identifiers intentionally unchanged for production stability: `nexa.service`, `/opt/nexa`, `data/nexa.db`, `NEXA_*` env vars, `localStorage['nexa.*']` keys.

### Added — v1.4.0 redesign layer + features
- **Boot splash v2**: conic-gradient halo ring, breathing gradient logo tile with inline SVG, shimmer progress bar, fa byline.
- **Accent system**: 6 selectable accent palettes (indigo/violet/cyan/emerald/amber/rose) — `data-accent` on `<html>`, persisted in `localStorage['nexa.accent']`, switcher in Profile → appearance (swatch buttons).
- **Dashboard quick actions**: one-tap shortcuts to Studio/Inbox/Channels/Schedule/Automations/Analytics.
- **About ARST card** (Settings): logo, tagline, stack chips, version/storage/health/role, byline + site link.
- **Motion/polish**: aurora radial background on pages, card entrance rise, hover glow borders, KPI gradient numerals, nav-item active gradient bar, badge pulse, themed scrollbars, topbar gradient hairline, `prefers-reduced-motion` respected.
- **Connect providers**: Facebook (Pages/Messenger) and Discord + Slack bots (send message, status check) join the official connector set; `POST /api/accounts/{id}/send-test` sends a real test message; 6 accent-aware connector icons.
- **Connection center** on the Channels page: all 10 platforms (official API vs. bridge), fa/en step-by-step setup guides in modals with official portal links.
- **Instagram preview page** (`#instagram`): phone-frame profile mock rendered from local data (followers/reach KPIs, post grid, status pill, connect hints).
- `docs/CONNECTORS.md`: fa/en connection guide (BotFather, Meta Business/Graph, Discord/Slack portals, bridge for Iranian platforms).

### Fixed
- `views.js` profile page showed stale "Nexa v" version label.

### Notes
No default/seed credentials in the repo. Production continues to run as `nexa.service` from `/opt/nexa` — update via `sudo /opt/nexa/update.sh`.

## [1.3.1] — 2026-12-08

### Fixed — root cause of the production 502 (`table users already exists`)
The service runs uvicorn with **2 workers** that boot simultaneously; both ran `ensure_schema()` and the owner/demo seed at startup. Both saw an empty database, both issued `CREATE TABLE users (...)`, one won and the other crashed with `sqlite3.OperationalError: table users already exists`; uvicorn then stops the parent when any worker fails to start, leaving nginx serving **502 Bad Gateway** to everyone. (Same check-then-act race existed in `_ensure_owner` and `_seed_demo`.)

Fix: an inter-process exclusive `flock` (`DATA_DIR/.bootstrap.lock`, auto-released on exit, POSIX; no-op fallback elsewhere) now serializes DDL and seeding. Column-add migrations also tolerate `duplicate column` defensively. Verified: 6 concurrent `ensure_schema()` processes against a fresh DB all succeed; three consecutive 2-worker cold boots healthy; restart against an existing DB healthy; `/healthz` 200; wrong password still 401.

If the service was left in `failed` state: `sudo systemctl start nexa` after this update.

## [1.3.0] — 2026-12-08

### Added — public self-signup (member role)
- `POST /api/auth/register` (`app/api_auth.py`): open registration, always creates a **member** (least privilege). Validates email + min-8 password, 10-per-hour per-IP in-memory rate limit, duplicate-email → 400, logs `auth.register` to the activity feed. Guarded by **`NEXA_OPEN_SIGNUP=0`** in `.env` to switch it off (default: on, since the product decision was made).
- Public **`#register`** page (same split-screen shell as login) + login↔register links; auto-signs in after signup.

### Fixed — modal forms were silently broken
- `modal()` removed its element BEFORE calling the confirm handler, so every `getElementById` inside those handlers returned null and **channel creation, automation-rule creation, and invite creation all silently no-op’d** (unhandled rejection). `modal()` now collects values (incl. checkboxes) and passes them to the handler; all call sites updated. This bug turned the earlier "panels don’t work" reports into a mystery — it was one line in `core.js`.

### Added — Team management
- Direct **Add user** modal on the Team page (`POST /api/users`): name, email, role (member/admin), password. Invite-link flow unchanged. Team nav item + route are now staff-only (owner/admin) — members are redirected to dashboard with a notice; command palette obeys the same rule.

### Changed — "professional + animated" redesign (v1.3.0)
- **Auth screens**: generated hero artwork (`app/web/assets/img/login-hero.jpg`) with Ken-Burns zoom, gradient overlay, gradient-text headline, floating glass KPI chips (float animation), staggered field entrance + card slide-up.
- **Atmosphere**: ambient indigo/cyan radial glows behind the app (light & dark), gradient hairline under the topbar, navy gradient sidebar with hover slide-in nav items.
- **Cards**: hover lift; **Buttons**: gradient primary + shimmer sweep on hover + press-scale; **KPIs**: ease-out count-up (`animateNumber`, respects `prefers-reduced-motion`); **Modals**: backdrop fade + pop-in; **live dots & bell**: pulse rings; focus-visible outlines for a11y.
- `APP_VERSION` = 1.3.0; assets `?v=1.3.0`; hero shipped as a local asset (no external CDN).

### Security note
No default/hardcoded credentials exist anywhere in the repo (nor should they ever). Set yours on the server: `sudo /opt/nexa/scripts/reset-admin.sh <email> '<password>'`. `.env.example`’s weak example owner creds were replaced with comments.

## [1.2.3] — 2026-12-08

### Fixed
- **`scripts/reset-admin.sh` could not create a missing account**: the raw `INSERT INTO users ...` omitted `created_at`, which has only a client-side (SQLAlchemy) default, so SQLite rejected it (`NOT NULL constraint failed: users.created_at`) — exactly the user's situation (owner account never existed on the VPS). The script now sets `created_at` in SQLAlchemy's naive-UTC format, matching existing rows.

### Verified (full recovery rehearsal on a scratch instance)
- Reproduced the production symptom: fresh install, credentials unknown → `POST /api/auth/login` → **HTTP 401**.
- `reset-admin.sh amirrza2000@yahoo.com '<password>'` → account created; login → **200**, `/auth/me` returns the owner; wrong password still → **401**.
- `reset-admin.sh <new-email> --create` → random password printed; login with it → **200**.
- Note: this script path is the only recovery for the "ورود ناموفق" symptom; the frontend cannot bypass a 401.

## [1.2.2] — 2026-12-08

### Changed / Added (login recovery — screenshot showed persistent "Sign-in failed" with the new build)
- **Login screen now tells you how to recover**: on any failed attempt an inline hint appears — `sudo /opt/nexa/scripts/reset-admin.sh <email> '<password>'` (omit password for a printed random one). This is a single-operator tool; the hint fits.
- `scripts/doctor.sh` gains step **6/7 Login API probe**: POST bad credentials to `127.0.0.1:8080/api/auth/login` and expect **401**. 401 ⇒ auth path healthy ⇒ the password simply doesn't match (use reset-admin). 5xx/hang ⇒ backend problem (`journalctl -u nexa`). Step numbering updated (1/7…7/7).
- Fixed `APP_VERSION` still reading `1.2.0` (statusbar showed a stale version); now tracks `1.2.2`.
- Asset URLs → `?v=1.2.2`; docs header updated.

### Note (diagnostics behind the reported symptom)
The red error in the screenshot is genuine: the backend returns 401 "Invalid credentials" (no rate limiting in play), i.e. the typed password does not match the stored owner hash on the production DB. Until the password is reset on the server (`reset-admin.sh`), no frontend change can let anyone in — that is the intended behavior.

## [1.2.1] — 2026-12-08

### Fixed (login UX — silent failure on bad credentials)
- The global 401 handler re-rendered the login page on **any** 401 — including the login attempt itself. With wrong credentials, the form was silently wiped and rebuilt with no error shown: exactly the symptom "press login, nothing happens". The login request now opts out (`skipAuthHandler`) and the form shows the real error message; authenticated 401s elsewhere still redirect to login.
- Login error message now distinguishes an unreachable server ("اتصال به سرور برقرار نشد") from bad credentials ("ورود ناموفق بود").
- `api()` no longer references `FormData` unguardedly (`typeof` check) — POST helpers can never crash outside browsers.
- Asset URLs bumped to `?v=1.2.1`.

### Verification
- Headless-DOM test against a live server: boot renders login; wrong password → visible error, form preserved; correct password → panel renders, token stored. i18n coverage re-checked (0 missing both languages).

## [1.2.0] — 2026-12-08

### Changed (full frontend rebuild — UI/UX only, backend untouched)
- **Design system rewritten** for a dense, data-driven enterprise SaaS feel: dark-navy sidebar (#0f1b2e) with active-rail + section groups, compact topbar with breadcrumb / Ctrl+K search / production pill / notifications bell / user chip, bottom statusbar (version · API status · clock), 1px borders over shadows, tabular numerals, zebra tables, uppercase micro-labels.
- **Login**: split-screen (brand panel with headline + feature points + domain badge, form panel) with loading state and language toggle; same split layout for the public invite flow.
- **12 pages** rebuilt: dashboard (4 KPI cards with 7-day deltas + 30d reach area chart + channel health rail + activity + recent posts), hub (new — command center with live counters per section), inbox (3-pane: searchable/filterable conversation list, chat, contact detail panel; status transitions open/pending/closed; Ctrl+Enter-style reply), channels (KPI strip + dense table + sectioned add-channel modal), studio (composer with character counter + AI generate + publish-now/schedule toggle + **live preview** card + queue rail), schedule (real month calendar with per-day dots + agenda sidebar), automations (KPI strip + dense table), analytics (delta KPIs, bar chart, platform share donut, CSV export), team (dense table, invite, remove), settings (sectioned AI form + about/health card), profile (new — identity card, appearance: theme/language segmented controls, change password).
- 40+ stroke SVG icons, FA/EN i18n expanded to ~120 keys (coverage-checked programmatically in both languages), charts remain dependency-free hand-made SVG.
- Asset URLs carry `?v=1.2.0`; SPA HTML is `no-cache` (see 1.1.5).

### Fixed
- `renderShell()` shadowed the global `route()` with a local `const route` — authenticated boot crashed and the panel never rendered. Found via new headless-DOM smoke test (vm-based) that boots the SPA, logs in against a live server, and visits all 12 routes.

### Verification
- `node --check` on all three JS files; i18n key coverage (120/120 both langs); handler/id reference checks; headless boot smoke test: login OK, shell OK, all 12 routes render **and** load live API data without unhandled rejections.

## [1.1.5] — 2026-12-08

### Fixed
- Owner bootstrap can no longer crash app boot: `_sync_owner_from_env` failure (bad `.env`, unreadable DB, schema drift) is caught and logged; the app always starts.
- Login email is normalized (`strip` + `lower`) server-side; the UI already trimmed.
- Static assets are cache-busted (`?v=<version>` on CSS/JS in `index.html`) and the SPA HTML is served with `Cache-Control: no-cache` — releases no longer risk users running a stale 7-day `immutable` asset mix where the login form silently does nothing. Hard refresh (Ctrl+Shift+R) once after upgrade.
- `scripts/reset-admin.sh`: DB file (and WAL/SHM sidecars) re-owned to the `nexa` service user with `chmod 660` after the root-run reset, so the service never ends up unable to read/write its own database.

### Troubleshooting
- `docs/DEPLOYMENT.md` §8 gains rows for "login button does nothing" (hard refresh + missing/502 app) and unreachable-service diagnostics (`curl 127.0.0.1:8080/healthz`, `journalctl -u nexa`).

## [1.1.4] — 2026-12-08

### Added
- One-time owner bootstrap from `.env`: set `ADMIN_EMAIL` + `ADMIN_PASSWORD` + `NEXA_OWNER_RESET_ON_BOOT=1`, restart `nexa`, log in, then remove the flag — the app now resets/creates the owner account on boot when explicitly flagged (no silent behavior; warns loudly in logs and Activity Log).
- Login page customization: pre-filled owner email (`LOGIN_PREFILL_EMAIL` constant in `app/web/assets/app.js` — the only credential hint the frontend knows) and the deployment domain badge shown on the login card. Passwords are never stored in the frontend or repository.
- `.env.example`: documented `NEXA_OWNER_RESET_ON_BOOT`.

## [1.1.3] — 2026-12-08

### Added
- `scripts/reset-admin.sh`: recover/reset the owner account on a running server — updates password, re-activates the account, clears stale invite tokens, or creates an owner if none exists; generates a random 20-char password when none is supplied; restarts the `nexa` service. Documented in `docs/DEPLOYMENT.md` §6 ("بازیابی رمز مدیر") including a no-repo one-liner.

## [1.1.2] — 2026-12-08

### Fixed
- `install.sh` refuses placeholder/example domains (`yourdomain.com`, `example.com`…) — using them made Certbot request a certificate for someone else's site, failing the HTTP-01 challenge.
- `install.sh` now prints this server's public IP and warns when the domain's A record doesn't point here (the exact reason "Some challenges have failed" occurs).
- Deployment docs: explicit troubleshooting entry for failed Certbot challenges.

## [1.1.1] — 2026-12-08

### Fixed
- `install.sh`: nginx is now started/enabled (`systemctl enable --now nginx`) right after package install and before any config reload; `reload nginx` replaced with `reload-or-restart` via a guarded `nginx_up()` helper — fixes "nginx.service is not active, cannot reload" on fresh/minimal Ubuntu images.
- Added `openssl` and `ca-certificates` to the apt package list (used for random secret generation).
- Installer waits for `127.0.0.1:8080/healthz` and prints `journalctl` hint if the app fails to boot.
- Clear ERR trap with actionable diagnostics; fail fast with a helpful message when systemd is unavailable (Docker).
- Optional offline install: if `vendor/wheels/` exists in the repo (or `NEXA_PIP_FIND_LINKS` is set), pip installs from that wheelhouse instead of PyPI.

## [1.1.0] — 2026-12-08

### Added
- Complete backend: FastAPI app with routers for auth, users (RBAC + invites), accounts, inbox, content (studio/posts/calendar/automations/analytics/settings/uploads), webhooks (Telegram / Meta / Bridge).
- Strategy-pattern connectors for Instagram Graph, WhatsApp Cloud, Telegram Bot API, and the optional Bridge.
- Services: keyword/AI automation engine, APScheduler publisher (due posts every 20s + Instagram metrics refresh every 6h), inbound webhook normalization (Contact/Conversation upsert + auto-reply).
- Frontend SPA (no build step): FA/EN i18n, light/dark themes, RTL/LTR, command palette (Ctrl/Cmd+K), hash routing, SVG charts.
- Bridge service (`bridge/`): loopback-only FastAPI on 127.0.0.1:9099, `X-Bridge-Token` auth, adapters for Instagram (Private Web API), Telegram (MTProto via Telethon), WhatsApp (whatsapp-web.js companion) with token-bucket rate limiting, retries, stable error codes, sample sessions file.
- Deployment: systemd units, Nginx (host + Docker) with HSTS/CSP headers, Dockerfile (non-root uid 10001), docker-compose (nexa + nginx + bridge/certbot profiles), install/update/publish scripts.
- CI/CD: GitHub Actions (compile + boot smoke + Docker build) and tag-triggered release workflow.
- Docs: STRUCTURE, DEPLOYMENT, PROMPT, GITHUB-PUBLISH, PUSH-NOW.

### Security
- Platform tokens at rest encrypted with Fernet; JWT/Fernet keys bootstrapped into `data/secrets.env` (chmod 600).
- Passwords: PBKDF2-SHA256, 240k iterations.
- Meta webhooks: HMAC-SHA256 signature verification.
- Invite tokens: single-use, 7-day expiry, bound to unregistered emails.

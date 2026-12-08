# انتشار Nexa روی GitHub — گام‌به‌گام

## روش ۱: ساخت ریپو و push خودکار با `deploy-to-github.sh`

```bash
# یک‌بار: احراز هویت
gh auth login

# ساخت ریپو + push + تگ v1.1.0 + بررسی Actions
./deploy-to-github.sh <github-username> inta v1.1.0
```

خروجی: ریپوی عمومی `github-username/inta` با تمام فایل‌ها + تگ + workflowهای CI/Release.

## روش ۲: push ساده (ریپو از قبل وجود دارد)

```bash
git init                     # اگر هنوز git repo نیست
git add -A
git commit -m "Nexa Social Suite v1.1.0"
git branch -M main
git remote add origin https://github.com/<username>/inta.git
./publish-to-github.sh v1.1.0
```

## روش ۳: از طریق GitHub CLI مستقیم

```bash
gh repo create inta --public --source=. --remote=origin --push
git tag -a v1.1.0 -m "Nexa Social Suite v1.1.0"
git push origin v1.1.0
```

## بعد از push

1. **Actions**: `ci.yml` باید سبز شود (compile + smoke + docker build).
2. **Release**: با پوش‌کردن تگ `v*`، `release.yml` اجرا می‌شود → ساخت zip + ایمیج `ghcr.io/<user>/inta:v1.1.0` + GitHub Release با SHA256.
3. **README badges**: در صورت تمایل، badge وضعیت workflow را در README قرار دهید:
   `![CI](https://github.com/<user>/inta/actions/workflows/ci.yml/badge.svg)`

## نکات امنیتی پیش از انتشار

- [ ] `git status` چیزی از `data/`، `.env`، `bridge/sessions.json` نشان ندهد
- [ ] هیچ توکنی در هیچ فایلی نمانده باشد: `grep -rniE "(sk-|xox|AIza|bearer [A-Za-z0-9])" --exclude-dir=.git .`
- [ ] `.env.example` فقط placeholder دارد
- [ ] تاریخچهٔ کامیت‌ها پاک است (repo تازه) یا secrets در آن نبوده‌اند
- [ ] اگر ریپو قبلاً token لو رفته دارد: توکن را **revoke** کنید (rewrite تاریخ کافی نیست)

## ساختار ریلیز

تگ `v1.1.0` → workflow `release.yml`:
- `nexa-social-suite-v1.1.0.zip` + `.sha256` به عنوان asset ریلیز
- ایمیج Docker به `ghcr.io`
- Release notes خودکار (generate_release_notes)

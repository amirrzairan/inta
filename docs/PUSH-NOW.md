# انتشار یک‌دستوری (PUSH-NOW)

اگر فقط می‌خواهید همین کد را همین حالا به GitHub بفرستید:

```bash
export GH_TOKEN=ghp_xxx   # یا gh auth login انجام داده‌اید
./deploy-to-github.sh <github-username> inta v1.1.0
```

یا به‌صورت دستی، چهار دستور:

```bash
git add -A && git commit -m "Nexa Social Suite v1.1.0"
git remote add origin https://github.com/<username>/inta.git   # فقط بار اول
git push -u origin HEAD
git tag -a v1.1.0 -m "v1.1.0" && git push origin v1.1.0
```

## خطاهای رایج و رفع آن‌ها

| خطا | علت | راه‌حل |
|---|---|---|
| `remote: Repository not found` | ریپو وجود ندارد یا نام اشتباه | اول بسازید: `gh repo create inta --public` |
| `Authentication failed` | توکن نامعتبر/منقضی | `gh auth login` یا توکن جدید با scope `repo` بسازید |
| `failed to push some refs` | ریپو مقصد جلوتر است | `git pull --rebase origin main` و دوباره push |
| `GH013: Repository rule violations` | شاخهٔ main محافظت شده | روی شاخهٔ `arena/...` پوش کنید و PR باز کنید |
| `refusing to allow a Personal Access Token...` | SSO روی سازمان فعال است | توکن را authorize کنید یا از SSH استفاده کنید |
| `large files ... exceeds GitHub limit` | فایلی > 100MB کامیت شده | `git rm --cached <file>` + اضافه کردن به `.gitignore` |
| CI قرمز است | شکست compile/smoke/docker | لاگ همان job را ببینید؛ معمولاً یک endpoint اشتباه است |

## چک‌لیست نهایی

- [ ] `git status` پاک است (هیچ فایل ناخواسته‌ای stage نشده)
- [ ] هیچ سکرتی در diff نیست: `git diff --cached | grep -iE "(password|secret|token|api[_-]?key)"`
- [ ] `VERSION` برابر تگ است (۱.۱.۰ → `v1.1.0`)
- [ ] CI روی شاخه سبز شده قبل از تگ زدن

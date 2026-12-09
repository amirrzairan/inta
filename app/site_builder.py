"""Schema and validation helpers for the public-site page builder.

The public pages keep accessible, crawlable HTML defaults in the repository.
Published values from the database are applied as a small progressive enhancement,
so a database outage never turns the landing page into a blank screen.
"""
from __future__ import annotations

import re
from copy import deepcopy
from urllib.parse import urlparse

from fastapi import HTTPException

_HEX_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def _field(key: str, label: str, value: str, *, group: str = "content", field_type: str = "text", limit: int = 240) -> dict:
    return {"key": key, "label": label, "default": value, "group": group, "type": field_type, "limit": limit}


SITE_PAGES: dict[str, dict] = {
    "home": {
        "name": "صفحه اصلی و لندینگ",
        "path": "/",
        "description": "قهرمان صفحه، معرفی محصول، تور، امکانات و دعوت نهایی",
        "sections": [
            {"id": "hero", "label": "معرفی اصلی"},
            {"id": "platforms", "label": "کانال‌های پشتیبانی‌شده"},
            {"id": "tour", "label": "تور تعاملی محصول"},
            {"id": "features", "label": "امکانات"},
            {"id": "workflow", "label": "نحوه راه‌اندازی"},
            {"id": "security", "label": "امنیت و داده"},
            {"id": "blog-preview", "label": "پیش‌نمایش وبلاگ"},
            {"id": "final-cta", "label": "دعوت نهایی"},
        ],
        "fields": [
            _field("seo_title", "عنوان مرورگر و SEO", "ARST — مرکز فرماندهی شبکه‌های اجتماعی", group="seo", limit=70),
            _field("seo_description", "توضیحات موتور جستجو", "ARST؛ پنل یکپارچه مدیریت شبکه‌های اجتماعی برای انتشار، اینباکس، اتوماسیون و تحلیل. کاری از امیررضا صالحی.", group="seo", field_type="textarea", limit=180),
            _field("accent", "رنگ اصلی صفحه", "#7767ff", group="design", field_type="color", limit=7),
            _field("hero_eyebrow", "برچسب بالای عنوان", "مرکز عملیات یکپارچهٔ شبکه‌های اجتماعی"),
            _field("hero_title", "عنوان اصلی", "همهٔ کانال‌ها، محتوا و گفتگوها؛", limit=100),
            _field("hero_highlight", "بخش برجسته عنوان", "در یک قاب.", limit=60),
            _field("hero_lead", "متن معرفی", "ARST تیم شما را از جابه‌جایی بین ابزارها خلاص می‌کند؛ انتشار و زمان‌بندی، اینباکس یکپارچه، اتوماسیون و تحلیل زنده روی سرور خودتان.", field_type="textarea", limit=360),
            _field("primary_label", "متن دکمه اصلی", "دیدن دموی زنده", limit=50),
            _field("primary_url", "لینک دکمه اصلی", "/v2/", field_type="url", limit=500),
            _field("secondary_label", "متن دکمه دوم", "درخواست راه‌اندازی", limit=50),
            _field("secondary_url", "لینک دکمه دوم", "/contact", field_type="url", limit=500),
            _field("tour_eyebrow", "برچسب تور محصول", "تور تعاملی محصول"),
            _field("tour_title", "عنوان تور محصول", "قبل از ورود، فضای کار را ببینید", limit=100),
            _field("tour_description", "توضیح تور محصول", "بین چهار بخش اصلی جابه‌جا شوید و ببینید ARST چطور کار روزانهٔ تیم را یکپارچه می‌کند.", field_type="textarea", limit=280),
            _field("features_eyebrow", "برچسب امکانات", "یک فضای کاری واقعی"),
            _field("features_title", "عنوان امکانات", "از اولین پیام تا آخرین گزارش", limit=100),
            _field("features_description", "توضیح امکانات", "ابزارهای ضروری تیم محتوا و پشتیبانی، با یک تجربهٔ منسجم و دادهٔ مشترک.", field_type="textarea", limit=280),
            _field("workflow_eyebrow", "برچسب راه‌اندازی", "راه‌اندازی شفاف"),
            _field("workflow_title", "عنوان راه‌اندازی", "سه قدم تا مرکز فرماندهی شما", limit=100),
            _field("workflow_description", "توضیح راه‌اندازی", "اتصال‌ها بر اساس محدودیت واقعی هر پلتفرم طراحی شده‌اند؛ API رسمی برای سرویس‌های جهانی و Bridge کنترل‌شده برای پیام‌رسان‌های ایرانی.", field_type="textarea", limit=320),
            _field("security_title", "عنوان امنیت", "زیرساخت خودتان، داده‌های خودتان", limit=100),
            _field("security_description", "توضیح امنیت", "توکن کانال‌ها رمزنگاری می‌شود، نشست‌ها زمان انقضا دارند و استقرار Self-hosted یعنی مسیر داده زیر کنترل تیم شما باقی می‌ماند.", field_type="textarea", limit=320),
            _field("blog_title", "عنوان پیش‌نمایش وبلاگ", "راهنمای عملی برای تیم‌های اجتماعی", limit=100),
            _field("final_eyebrow", "برچسب دعوت نهایی", "آماده برای شروع؟"),
            _field("final_title", "عنوان دعوت نهایی", "عملیات شبکه‌های اجتماعی را یکپارچه کنید.", limit=110),
            _field("final_description", "متن دعوت نهایی", "دموی زنده را ببینید یا برای راه‌اندازی متناسب با کانال‌های خودتان پیام بفرستید.", field_type="textarea", limit=260),
        ],
    },
    "blog": {
        "name": "وبلاگ و راهنماها",
        "path": "/blog",
        "description": "معرفی وبلاگ، مقاله‌ها و دعوت پایانی",
        "sections": [
            {"id": "hero", "label": "معرفی وبلاگ"},
            {"id": "articles", "label": "مقاله‌ها"},
            {"id": "final-cta", "label": "دعوت نهایی"},
        ],
        "fields": [
            _field("seo_title", "عنوان مرورگر و SEO", "وبلاگ ARST — راهنمای عملیات شبکه‌های اجتماعی", group="seo", limit=70),
            _field("seo_description", "توضیحات موتور جستجو", "راهنماهای عملی ARST درباره مدیریت گفتگو، اتصال امن کانال‌ها و اتوماسیون شبکه‌های اجتماعی.", group="seo", field_type="textarea", limit=180),
            _field("accent", "رنگ اصلی صفحه", "#7767ff", group="design", field_type="color", limit=7),
            _field("hero_eyebrow", "برچسب صفحه", "وبلاگ ARST"),
            _field("hero_title", "عنوان اصلی", "راهنمای روشن برای عملیات", limit=100),
            _field("hero_highlight", "بخش برجسته عنوان", "بهتر", limit=50),
            _field("hero_description", "توضیح صفحه", "تجربه‌های عملی دربارهٔ مدیریت گفتگو، اتصال امن کانال‌ها و اتوماسیونی که واقعاً به تیم کمک می‌کند.", field_type="textarea", limit=300),
            _field("article_1_meta", "مقاله اول — دسته و زمان", "عملیات · ۶ دقیقه مطالعه"),
            _field("article_1_title", "مقاله اول — عنوان", "چطور یک اینباکس یکپارچه، زمان پاسخ‌گویی تیم را کم می‌کند؟", limit=150),
            _field("article_1_lead", "مقاله اول — مقدمه", "مشکل اغلب تیم‌ها کمبود کانال نیست؛ پراکندگی زمینه است. یک گفتگو در اینستاگرام شروع می‌شود، پاسخ همکار در تلگرام است و وضعیت پیگیری جایی ثبت نشده. اینباکس یکپارچه قرار نیست فقط پیام‌ها را در یک فهرست بریزد؛ باید زمینهٔ هر گفتگو را حفظ کند.", field_type="textarea", limit=600),
            _field("article_2_meta", "مقاله دوم — دسته و زمان", "اتصال‌ها · ۸ دقیقه مطالعه"),
            _field("article_2_title", "مقاله دوم — عنوان", "API رسمی یا Bridge؛ کدام اتصال برای هر پلتفرم درست است؟", limit=150),
            _field("article_2_lead", "مقاله دوم — مقدمه", "همهٔ شبکه‌ها مسیر اتصال یکسانی ندارند. تلاش برای پنهان‌کردن این تفاوت معمولاً به وعده‌های غیرواقعی یا اتصال ناامن منجر می‌شود. انتخاب درست از شناخت محدودیت پلتفرم شروع می‌شود.", field_type="textarea", limit=600),
            _field("article_3_meta", "مقاله سوم — دسته و زمان", "اتوماسیون · ۵ دقیقه مطالعه"),
            _field("article_3_title", "مقاله سوم — عنوان", "اتوماسیون مفید با پاسخ رباتی چه تفاوتی دارد؟", limit=150),
            _field("article_3_lead", "مقاله سوم — مقدمه", "اتوماسیون خوب باید اصطکاک را کم کند، نه این‌که مخاطب را در حلقهٔ پاسخ‌های نامرتبط نگه دارد. بهترین نقطهٔ شروع، کارهای پرتکرار و کم‌ابهام است.", field_type="textarea", limit=600),
            _field("final_title", "عنوان دعوت نهایی", "برای کانال‌های خودتان یک مسیر روشن بسازید.", limit=120),
            _field("final_description", "متن دعوت نهایی", "نیازتان را بگویید تا دربارهٔ اتصال و استقرار مناسب صحبت کنیم.", field_type="textarea", limit=260),
        ],
    },
    "contact": {
        "name": "ارتباط با ما",
        "path": "/contact",
        "description": "معرفی صفحه تماس، راهنمای فرم و پرسش‌های رایج",
        "sections": [
            {"id": "hero", "label": "معرفی تماس"},
            {"id": "contact-form", "label": "فرم و راهنما"},
            {"id": "faq", "label": "پرسش‌های رایج"},
        ],
        "fields": [
            _field("seo_title", "عنوان مرورگر و SEO", "ارتباط با ARST — دمو و راه‌اندازی", group="seo", limit=70),
            _field("seo_description", "توضیحات موتور جستجو", "برای دموی ARST، بررسی اتصال کانال‌ها یا راه‌اندازی Self-hosted با ما در ارتباط باشید.", group="seo", field_type="textarea", limit=180),
            _field("accent", "رنگ اصلی صفحه", "#7767ff", group="design", field_type="color", limit=7),
            _field("hero_eyebrow", "برچسب صفحه", "ارتباط با ما"),
            _field("hero_title", "عنوان اصلی", "دربارهٔ مسیر بعدی", limit=100),
            _field("hero_highlight", "بخش برجسته عنوان", "صحبت کنیم", limit=50),
            _field("hero_description", "توضیح صفحه", "برای دموی اختصاصی، بررسی کانال‌ها یا راه‌اندازی روی زیرساخت خودتان، فرم را تکمیل کنید.", field_type="textarea", limit=300),
            _field("aside_title", "عنوان راهنمای کنار فرم", "چه کمکی نیاز دارید؟", limit=100),
            _field("aside_description", "توضیح راهنمای کنار فرم", "جزئیات کانال‌ها، اندازهٔ تیم و هدف اصلی را بنویسید تا پاسخ دقیق‌تری دریافت کنید.", field_type="textarea", limit=320),
            _field("form_kicker", "برچسب فرم", "فرم تماس", limit=50),
            _field("form_title", "عنوان فرم", "کمی دربارهٔ نیازتان بگویید", limit=100),
            _field("form_description", "توضیح فرم", "فیلدهای ستاره‌دار الزامی هستند.", limit=160),
            _field("submit_label", "متن دکمه ارسال", "ارسال درخواست", limit=50),
            _field("success_title", "عنوان ثبت موفق", "پیام شما ثبت شد", limit=100),
            _field("success_description", "متن ثبت موفق", "از وقتی که گذاشتید ممنونیم. درخواست شما برای بررسی در صف قرار گرفت.", field_type="textarea", limit=260),
            _field("faq_eyebrow", "برچسب پرسش‌ها", "پرسش‌های رایج"),
            _field("faq_title", "عنوان پرسش‌ها", "پیش از شروع بدانید", limit=100),
        ],
    },
    "privacy": {
        "name": "حریم خصوصی",
        "path": "/privacy",
        "description": "شفافیت داده، خلاصه سیاست و بندهای حریم خصوصی",
        "sections": [
            {"id": "hero", "label": "معرفی حریم خصوصی"},
            {"id": "policy", "label": "متن سیاست"},
        ],
        "fields": [
            _field("seo_title", "عنوان مرورگر و SEO", "حریم خصوصی ARST", group="seo", limit=70),
            _field("seo_description", "توضیحات موتور جستجو", "سیاست حریم خصوصی وب‌سایت ARST و نحوه نگهداری درخواست‌های تماس.", group="seo", field_type="textarea", limit=180),
            _field("accent", "رنگ اصلی صفحه", "#7767ff", group="design", field_type="color", limit=7),
            _field("hero_eyebrow", "برچسب صفحه", "شفافیت داده"),
            _field("hero_title", "عنوان اصلی", "حریم خصوصی،", limit=100),
            _field("hero_highlight", "بخش برجسته عنوان", "روشن و کوتاه", limit=60),
            _field("hero_description", "توضیح صفحه", "این صفحه توضیح می‌دهد هنگام استفاده از سایت عمومی ARST چه داده‌ای دریافت می‌شود و چگونه تحت کنترل شما باقی می‌ماند.", field_type="textarea", limit=320),
            _field("summary_title", "عنوان خلاصه", "خلاصه", limit=80),
            _field("summary_description", "متن خلاصه", "ARST ردیاب تبلیغاتی ندارد. اطلاعات فرم تماس برای پاسخ‌گویی ذخیره می‌شود و مدیر سیستم می‌تواند آن را ببندد یا برای همیشه حذف کند.", field_type="textarea", limit=420),
            _field("policy_1_title", "بند ۱ — عنوان", "چه اطلاعاتی دریافت می‌شود؟", limit=120),
            _field("policy_1_body", "بند ۱ — متن", "اگر فرم ارتباط با ما را ارسال کنید، نام، ایمیل، نام مجموعه در صورت ورود، موضوع و متن درخواست ذخیره می‌شود. برای کنترل سوءاستفاده، یک هش غیرقابل‌بازگشت از IP و خلاصهٔ User-Agent مرورگر نیز نگهداری می‌شود؛ IP خام در جدول پیام‌ها ذخیره نمی‌شود.", field_type="textarea", limit=900),
            _field("policy_2_title", "بند ۲ — عنوان", "چرا این اطلاعات لازم است؟", limit=120),
            _field("policy_2_body", "بند ۲ — متن", "داده فقط برای پاسخ‌گویی به درخواست، هماهنگی دمو، پشتیبانی فنی یا بررسی همکاری استفاده می‌شود. ARST این اطلاعات را برای تبلیغات رفتاری، پروفایل‌سازی یا فروش به شخص ثالث استفاده نمی‌کند.", field_type="textarea", limit=900),
            _field("policy_3_title", "بند ۳ — عنوان", "اطلاعات کجا نگهداری می‌شود؟", limit=120),
            _field("policy_3_body", "بند ۳ — متن", "درخواست در دیتابیس SQLite همان نصب ARST ذخیره می‌شود. در استقرار Self-hosted، کنترل سرور، نسخهٔ پشتیبان و دسترسی مدیران بر عهدهٔ مالک همان نصب است. توکن‌های اتصال کانال‌ها جداگانه و با Fernet رمزنگاری می‌شوند.", field_type="textarea", limit=900),
            _field("policy_4_title", "بند ۴ — عنوان", "کنترل و حذف", limit=120),
            _field("policy_4_body", "بند ۴ — متن", "مدیر یا مالک فضای کاری می‌تواند وضعیت درخواست را از «جدید» به «خوانده‌شده» و «بسته» تغییر دهد یا پیام را برای همیشه حذف کند. برای درخواست اصلاح یا حذف پیام خود، از صفحهٔ تماس و همان ایمیلی که در فرم ثبت کرده‌اید استفاده کنید.", field_type="textarea", limit=900),
            _field("policy_5_title", "بند ۵ — عنوان", "مرورگر و ذخیره‌سازی محلی", limit=120),
            _field("policy_5_body", "بند ۵ — متن", "سایت عمومی برای تبلیغات Cookie نمی‌گذارد. انتخاب حالت روشن یا تاریک فقط در Local Storage مرورگر شما ذخیره می‌شود. پنل مدیریت برای نشست ورود از توکن محلی استفاده می‌کند.", field_type="textarea", limit=900),
            _field("policy_6_title", "بند ۶ — عنوان", "امنیت و محدودیت‌ها", limit=120),
            _field("policy_6_body", "بند ۶ — متن", "اعتبارسنجی ورودی، Honeypot، محدودیت نرخ ارسال و کنترل نقش مدیر برای پیام‌های تماس فعال است. با این حال هیچ سامانه‌ای امنیت مطلق ندارد؛ به‌روزرسانی سرویس، TLS و محافظت از دسترسی سرور برای استقرار Production ضروری است.", field_type="textarea", limit=900),
        ],
    },
}


def page_schema(slug: str) -> dict:
    page = SITE_PAGES.get(slug)
    if not page:
        raise HTTPException(status_code=404, detail="Website page not found")
    return page


def default_content(slug: str) -> dict:
    page = page_schema(slug)
    return {
        **{field["key"]: field["default"] for field in page["fields"]},
        "_sections": [section["id"] for section in page["sections"]],
        "_hidden_sections": [],
    }


def _valid_url(value: str) -> bool:
    if value.startswith(("/", "#", "mailto:")):
        return not value.startswith("//")
    parsed = urlparse(value)
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)


def validate_content(slug: str, incoming: dict) -> dict:
    """Return a complete, normalized page document; unknown keys are dropped."""
    if not isinstance(incoming, dict):
        raise HTTPException(status_code=422, detail="Page content must be an object")
    page = page_schema(slug)
    defaults = default_content(slug)
    result: dict = {}
    for field in page["fields"]:
        key = field["key"]
        raw = incoming.get(key, defaults[key])
        if not isinstance(raw, str):
            raise HTTPException(status_code=422, detail=f"Field '{key}' must be text")
        value = raw.strip()
        if len(value) > field["limit"]:
            raise HTTPException(status_code=422, detail=f"Field '{key}' is too long")
        if field["type"] == "url" and value and not _valid_url(value):
            raise HTTPException(status_code=422, detail=f"Field '{key}' has an invalid URL")
        if field["type"] == "color" and not _HEX_RE.match(value):
            raise HTTPException(status_code=422, detail=f"Field '{key}' must be a hex color")
        result[key] = value

    section_ids = [section["id"] for section in page["sections"]]
    order = incoming.get("_sections", section_ids)
    hidden = incoming.get("_hidden_sections", [])
    if not isinstance(order, list) or not isinstance(hidden, list):
        raise HTTPException(status_code=422, detail="Section settings must be arrays")
    # Missing sections are appended so a schema update cannot silently lose content.
    normalized_order = [item for item in order if item in section_ids]
    normalized_order = list(dict.fromkeys(normalized_order))
    normalized_order.extend(item for item in section_ids if item not in normalized_order)
    result["_sections"] = normalized_order
    result["_hidden_sections"] = list(dict.fromkeys(item for item in hidden if item in section_ids))
    return result


def public_page_payload(slug: str, content: dict, revision: int = 1) -> dict:
    page = page_schema(slug)
    return {
        "slug": slug,
        "path": page["path"],
        "revision": revision,
        "content": deepcopy(content),
    }

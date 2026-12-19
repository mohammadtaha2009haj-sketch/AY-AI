# AY AI — Cloudflare backend starter

این نسخه، خروجی Build فرانت‌اند Claude را حفظ می‌کند و یک Worker مستقل به آن اضافه می‌کند. فایل‌های React سورس اصلی در ZIP اولیه وجود نداشتند؛ بنابراین رابط کاربری اصلی بازنویسی نشده و فقط چند اتصال محدود در bundle موجود برای استفاده از API اضافه شده است.

## وضعیت این نسخه

### پیاده‌سازی شده در کد
- Cloudflare Worker با Static Assets و مسیرهای `/api/*`
- اتصال Workers AI از طریق binding به‌جای قرار دادن API Key در مرورگر
- فهرست ۴۸ مدل قابل استفاده با سهمیه رایگان در حساب Cloudflare متصل، از Snapshot کاتالوگ حساب در 2026-12-19؛ چهار مدل از Snapshot حساب با پرچم Paid و دو مدل نیازمند درخواست دسترسی از فهرست کنار گذاشته شده‌اند. همچنین تمام ۹ شناسه‌ای که مستندات قیمت‌گذاری Cloudflare به‌عنوان Paid-only معرفی می‌کنند، در فهرست AY AI وجود ندارند.
- چت متنی با مدل‌های مجاز فهرست
- تحلیل تصویر با Moondream از طریق مسیر چت
- تولید تصویر با FLUX.1 Schnell
- ثبت‌نام و ورود ایمیل/رمز عبور با PBKDF2 و Cookie نشست HttpOnly
- شروع و Callback ورود گوگل؛ فقط پس از تنظیم OAuth credentials فعال می‌شود
- آپلود فایل کوچک با محدودیت ۱ مگابایت و ذخیره BLOB در D1 (حالت اولیه بدون R2)
- Knowledge Base متنی، URL و فایل متنی
- Embedding با BGE-M3 و بازیابی معنایی با cosine similarity در D1
- مدیریت فهرست، ویرایش و حذف اسناد Knowledge Base
- تولید خروجی Markdown و CSV
- محدودیت تخمینی مصرف AI در سطح خود AY AI
- هدرهای امنیتی پایه و CSP

### محدودیت‌های عمدی
- ویدیو: در این نسخه غیرفعال است؛ مدل تولید ویدیوی رایگان و قابل استفاده در کاتالوگ فعلی تأیید نشده است.
- PDF و DOCX: استخراج متن آن‌ها هنوز پیاده‌سازی نشده است. برای Knowledge Base از TXT، MD، CSV یا JSON استفاده کن.
- تولید فایل: PDF و DOCX هنوز فعال نیستند؛ فقط Markdown و CSV.
- تاریخچه گفتگوها و تنظیمات ظاهری هنوز عمدتاً در LocalStorage فرانت‌اند نگهداری می‌شوند؛ ذخیره کامل گفتگو در D1 هنوز تکمیل نشده است.
- فهرست ۴۸ مدل از کاتالوگ زنده حساب متصل در تاریخ 2026-12-19 استخراج شده است؛ این Snapshot خودکار به‌روزرسانی نمی‌شود و باید با تغییرات Cloudflare بازبینی شود.
- Google OAuth به Client ID، Client Secret و Redirect URI واقعی نیاز دارد.

## معماری

- Workers: API و منطق سمت سرور
- Workers AI: inference
- D1: حساب‌ها، نشست‌ها، فایل‌های کوچک به‌صورت BLOB و Knowledge Base
- R2: در نسخه فعلی فعال نیست؛ برای فایل‌های بزرگ‌تر در فاز بعدی اضافه می‌شود
- D1-stored embeddings: بازیابی معنایی اولیه بدون نیاز به Vectorize

Vectorize عمداً در این نسخه استفاده نشده تا وابستگی به طرح یا هزینه‌ای خارج از محدودیت رایگان ایجاد نشود.

## هزینه و سهمیه

این پروژه برای **Workers Free** طراحی شده است. Workers AI در مستندات Cloudflare دارای سهمیه رایگان روزانه ۱۰٬۰۰۰ Neurons است. AY AI برای درخواست‌های خودش یک سقف محافظه‌کارانه تخمینی ۷٬۰۰۰ Neurons در روز دارد تا بخشی از سهمیه برای حاشیه امن باقی بماند.

این تخمین حسابداری دقیق Cloudflare نیست و مصرف سایر Workerها یا پروژه‌های همان حساب را کنترل نمی‌کند. اگر حساب روی Workers Paid باشد یا منابع حساب از سهمیه رایگان عبور کنند، احتمال هزینه وجود دارد. برای حفظ شرط صفر هزینه، طرح رایگان را نگه دار، سرویس پولی را فعال نکن و قبل از Deploy وضعیت Billing را بررسی کن.

D1 در Workers Free شامل ۵ میلیون ردیف خوانده‌شده در روز، ۱۰۰ هزار ردیف نوشته‌شده در روز و ۵۰۰ مگابایت سقف برای هر دیتابیس است. نسخه فعلی برای جلوگیری از نیاز به فعال‌سازی R2، فایل‌ها را در D1 نگه می‌دارد: سقف هر فایل ۱ مگابایت، سقف هر حساب ۲۰ مگابایت و سقف ذخیره‌سازی AY AI برابر ۳۵۰ مگابایت است. این سقف‌ها برای باقی ماندن در محدوده رایگان طراحی شده‌اند؛ مصرف سایر پروژه‌های حساب جداگانه است. در فاز بعدی، پس از فعال‌سازی R2، ذخیره‌سازی فایل‌های بزرگ‌تر به R2 منتقل خواهد شد.

## نیازمندی محیط توسعه

- Node.js نسخه 22.19 یا بالاتر
- Cloudflare Vite plugin نسخه ۲ و Vite 8 (از طریق `npm install`)
- npm
- حساب Cloudflare روی Workers Free
- CLI رسمی Cloudflare به نام `cf`

## اجرای محلی

۱. پوشه پروژه را روی رایانه باز کن.

۲. نصب ابزارها:

```bash
npm install
npm install --global cf
```

برای متغیرهای Google OAuth در توسعه محلی، فایل `.dev.vars.example` را به `.dev.vars` کپی کن و فقط در صورت داشتن OAuth credentials مقادیر را وارد کن. فایل `.dev.vars` در Git نادیده گرفته می‌شود.

۳. ورود به Cloudflare:

```bash
cf auth login
```

۴. اجرای محلی:

```bash
cf dev
```

نکته: binding مربوط به Workers AI در توسعه محلی به Cloudflare واقعی متصل می‌شود و مصرف آن از سهمیه روزانه واقعی حساب کم می‌شود.

## راه‌اندازی منابع

فایل `cloudflare.config.ts` این Bindingها را تعریف می‌کند:
- `AI`
- `DB` با نام `ay-ai-db`
- `ASSETS` برای فرانت‌اند

Migration اصلی در `migrations/0001_init.sql` قرار دارد. دیتابیس `ay-ai-db` در حساب متصل ایجاد شده و SQL آن اعمال و با Query واقعی بررسی شده است. چون SQL اولیه از طریق API اجرا شده، برای ثبت Migration در جدول bookkeeping رسمی D1 و استفاده در دفعات بعدی این دستور را اجرا کن:

```bash
cf d1 migrations apply 59566236-21fe-46e3-95fd-da7e841da79b
```

تمام دستورهای ساخت جدول و Index در Migration از `IF NOT EXISTS` استفاده می‌کنند؛ بنابراین اجرای مجدد آن‌ها ساختار موجود را تخریب نمی‌کند. اگر پروژه را روی حساب دیگری اجرا می‌کنی، ابتدا دیتابیس جدید بساز و UUID آن را در `cloudflare.config.ts` جایگزین کن.

## انتشار

پس از آماده شدن منابع و اعمال Migration:

```bash
cf deploy
```

این دستور Worker و Static Assets را منتشر می‌کند. Deploy قبل از تنظیم Google OAuth قابل انجام است؛ ورود ایمیل/رمز عبور مستقل است.

## Google OAuth

در Google Cloud Console یک OAuth Client از نوع Web Application ایجاد کن و Redirect URI را دقیقاً برابر این آدرس قرار بده:

`https://YOUR-WORKER-DOMAIN/api/auth/google/callback`

سپس مقادیر زیر را به‌عنوان Secret در محیط Worker تنظیم کن؛ مقدار واقعی را داخل Git یا فایل عمومی قرار نده:
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI`

## مسیرهای API

| Method | Path | شرح |
|---|---|---|
| GET | `/api/health` | سلامت Worker |
| GET | `/api/models` | فهرست مدل‌ها و وظایف |
| POST | `/api/auth/signup` | ثبت‌نام |
| POST | `/api/auth/login` | ورود |
| POST | `/api/auth/logout` | خروج |
| GET | `/api/auth/me` | نشست جاری |
| GET | `/api/auth/google` | شروع OAuth گوگل |
| GET | `/api/auth/google/callback` | بازگشت OAuth |
| POST | `/api/upload` | آپلود فایل |
| POST | `/api/chat` | چت و تحلیل تصویر |
| GET/POST | `/api/knowledge` | فهرست و افزودن Knowledge |
| PUT/DELETE | `/api/knowledge/:id` | ویرایش و حذف Knowledge |
| POST | `/api/image` | تولید تصویر |
| POST | `/api/file` | تولید Markdown یا CSV |
| POST | `/api/video` | غیرفعال با پاسخ صریح 501 |
| GET | `/api/usage` | مصرف تخمینی روزانه AY AI |
| GET | `/api/download/:id` | دریافت فایل متعلق به کاربر |

## تست‌های انجام‌شده در بسته

- بررسی Syntax فایل JavaScript فرانت‌اند با Node.js
- بررسی TypeScript فایل Worker با `tsc --noEmit`
- اعتبارسنجی ساختار SQL Migration با SQLite محلی
- Smoke test مسیرهای Health و Model Catalog با Mock Worker bindings

این تست‌ها جایگزین تست زنده روی حساب Cloudflare و اجرای واقعی inference نیستند.

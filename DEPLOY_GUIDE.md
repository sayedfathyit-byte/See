# دليل رفع وتشغيل SEEChat على الإنترنت (خطوة بخطوة)

هذا الدليل يشرح بالتفصيل كيفية إنشاء الحسابات المجانية على كل منصة، واستخراج المفاتيح المطلوبة، ورفع المشروع من المجلد `D:\See` حتى يعمل الشات فعلياً أمام المستخدمين.

---

## الخطوة 0: تجهيز المجلد قبل الرفع
1. افتح المجلد `D:\See`.
2. احذف ملف **`backend.rar`** (حجمه ~95 ميجابايت ولا يُستخدم في التشغيل).
3. اختيارياً انقل مجلدي **`خطط الشات`** و **`livekit`** خارج المجلد لأن السحابة لا تحتاجها.
4. تأكد من وجود ملف **`.gitignore`** داخل `D:\See` (موجود بالفعل ليمنع رفع `node_modules` و `.env` و `*.db`).

---

## الخطوة 1: إنشاء حساب GitHub ورفع الكود
1. ادخل إلى [github.com](https://github.com) واضغط **Sign up** لإنشاء حساب جديد (أو سجّل دخولك).
2. بعد الدخول، اضغط على علامة **`+`** في الأعلى ثم **New repository**.
3. اكتب اسم المستودع مثلاً: `seechat-app`.
4. اختر **Private** (خاص لحماية كودك)، ولا تضف README أو gitignore، ثم اضغط **Create repository**.
5. انسخ رابط المستودع الذي سيظهر لك (شكله: `https://github.com/اسمك/seechat-app.git`).
6. افتح **PowerShell** أو **Terminal** داخل `D:\See` ونفّذ الأوامر التالية بالترتيب:
   ```powershell
   cd D:\See
   git add .
   git commit -m "Initial SEEChat production setup"
   git branch -M main
   git remote add origin https://github.com/اسمك/seechat-app.git
   git push -u origin main
   ```
   *(إذا طلب تسجيل الدخول، سيفتح متصفح GitHub للموافقة التلقائية).*

---

## الخطوة 2: إنشاء قاعدة البيانات المجانية على Neon.tech
1. ادخل إلى [neon.tech](https://neon.tech) واضغط **Sign Up** ← سجّل بحساب GitHub مباشرة (أسرع خطوة).
2. اضغط **Create a project**:
   - **Project name:** `seechat-db`
   - **Region:** اختر أقرب منطقة لمستخدميك (مثلاً Europe `Frankfurt` للدول العربية).
   - اضغط **Create project**.
3. ستظهر لك نافذة فيها **Connection string** (تبدأ بـ `postgresql://...`).
4. اضغط **Copy** واحفظ هذا الرابط جانباً؛ هذا هو قيمة **`DATABASE_URL`**.

---

## الخطوة 3: إنشاء حساب الصوت والمايك المجاني على LiveKit Cloud
1. ادخل إلى [cloud.livekit.io](https://cloud.livekit.io) واضغط **Sign Up** (يمكن التسجيل بحساب GitHub أو Google).
2. أنشئ مشروعاً جديداً (مثلاً باسم `seechat-voice`).
3. من قائمة المشروع، افتح **Settings** ← **Keys** (أو **Project Overview**).
4. انسخ الثلاث قيم التالية واحفظها:
   - **`LIVEKIT_URL`** (شكله: `wss://xxxx.livekit.cloud`)
   - **`LIVEKIT_API_KEY`**
   - **`LIVEKIT_API_SECRET`**

---

## الخطوة 4: رفع الخلفية (Backend) مجاناً على Koyeb
> *(ملاحظة: Koyeb ممتازة لأنها تدعم Docker و WebSockets/Socket.IO مجاناً بدون سكون سريع مثل Render).*

1. ادخل إلى [app.koyeb.com](https://app.koyeb.com) واضغط **Sign up** ← سجّل بحساب **GitHub**.
2. اضغط **Create Web Service**.
3. اختر **GitHub** ثم اختر المستودع `seechat-app` (إذا لم يظهر، اضغط Configure GitHub App وامنحه الصلاحية للمستودع).
4. في إعدادات البناء:
   - **Branch:** `main`
   - **Work directory / Root directory:** اكتب **`backend`**
   - **Builder:** اختر **Dockerfile**
5. في قسم **Environment variables** أضف المتغيرات التالية واحداً تلو الآخر:
   - `DATABASE_URL` = *(الرابط الذي نسخته من Neon)*
   - `JWT_SECRET` = *(اكتب أي نص سري طويل وعشوائي من 40-64 حرفاً)*
   - `NODE_ENV` = `production`
   - `PORT` = `3000`
   - `LIVEKIT_URL` = *(من LiveKit Cloud)*
   - `LIVEKIT_API_KEY` = *(من LiveKit Cloud)*
   - `LIVEKIT_API_SECRET` = *(من LiveKit Cloud)*
   - `UPLOAD_DIR` = `/app/uploads`، واربط هذا المسار بتخزين دائم من إعدادات المنصة حتى لا تضيع صور الملفات بعد إعادة النشر.
   - `CORS_ORIGINS` = رابط واجهة الشات ولوحة الإدارة بعد إنشائهما في الخطوة 5، مفصولين بفاصلة.
6. في **Exposed ports** تأكد أن المنفذ **`3000`** مضبوط (HTTP).
7. اختر الخطة المجانية (**Free / Nano**) ثم اضغط **Deploy**.
8. انسخ رابط الخدمة (شكله: `https://seechat-xxxx.koyeb.app`)؛ سيصبح فحص الصحة ناجحاً بعد ضبط `CORS_ORIGINS` في الخطوة 6.
9. اختبره بعد ذلك بفتح:
   `https://seechat-xxxx.koyeb.app/api/v1/health`
   إذا ظهر `{"ok":true,"status":"healthy",...}` فالخلفية تعمل بنجاح!

### (بديل اختياري: Render.com)
إذا أردت استخدام **Render** بدلاً من Koyeb:
- سجّل في [render.com](https://render.com) بحساب GitHub ← **New +** ← **Web Service**.
- اختر المستودع ← **Root Directory:** `backend` ← **Language:** `Docker` ← الخطة **Free**.
- أضف نفس المتغيرات الـ 7 بالأعلى واضغط **Create Web Service**.

---

## الخطوة 5: رفع واجهة الشات + لوحة الإدارة على Cloudflare Pages (أو Vercel)

### الخيار أ: Cloudflare Pages (مجاني تماماً وسريع)
1. سجّل دخولاً في [dash.cloudflare.com](https://dash.cloudflare.com) ← من القائمة اليسرى اختر **Workers & Pages** ← **Create** ← **Pages** ← **Connect to Git**.
2. **رفع واجهة الشات (`web-app`):**
   - اختر المستودع `seechat-app`.
   - **Root directory (Path):** `frontend/web-app`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - في **Environment variables** أضف:
     - `VITE_API_URL` = `https://رابط-الخلفية/api/v1`
     - `VITE_WS_URL` = `https://رابط-الخلفية`
   - اضغط **Save and Deploy** ← ستحصل على رابط الشات (مثلاً: `https://seechat-web.pages.dev`).
3. **رفع لوحة الإدارة (`admin-panel`):**
   - كرّر نفس الخطوات لإنشاء مشروع Pages ثانٍ من نفس المستودع:
   - **Root directory:** `frontend/admin-panel`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - في **Environment variables** أضف:
     - `VITE_API_URL` = `https://رابط-الخلفية/api/v1`
   - اضغط **Save and Deploy** ← ستحصل على رابط لوحة الإدارة (مثلاً: `https://seechat-admin.pages.dev`).

### الخيار ب: Vercel (بديل سهل جداً)
1. ادخل إلى [vercel.com](https://vercel.com) وسجّل بحساب GitHub.
2. اضغط **Add New Project** ← اختر `seechat-app`:
   - **Root Directory:** `frontend/web-app`
   - **Framework Preset:** `Vite`
   - أضف `VITE_API_URL` و `VITE_WS_URL` ثم **Deploy**.
3. أضف مشروعاً ثانياً بنفس الطريقة مع **Root Directory:** `frontend/admin-panel` ومتغير `VITE_API_URL`.

---

## الخطوة 6: تأمين `CORS` والتشغيل النهائي
1. ارجع إلى لوحة **Koyeb** (أو Render) لخدمة الخلفية (`backend`).
2. حدّث **`CORS_ORIGINS`** ليحتوي رابط الشات ورابط لوحة الإدارة مفصولين بفاصلة (بدون `/` في النهاية). هذا المتغير مطلوب في الإنتاج، والخلفية ترفض البدء إذا كان فارغاً:
   ```text
   https://seechat-web.pages.dev,https://seechat-admin.pages.dev
   ```
3. اضغط **Redeploy** لتطبيق الإعداد، وانتظر ظهور حالة **Healthy**.

---

## الخطوة 7: إنشاء حساب الأدمن الأول واختبار الشات
1. نفّذ عملية الـ Seed مرة واحدة. لا توجد كلمة مرور أدمن افتراضية؛ عيّن كلمة فريدة قبل إنشاء الأدمن لأول مرة:
   ```powershell
   # لتشغيل seed على قاعدة Neon من جهازك (مرة واحدة فقط):
   cd D:\See\backend
   $env:DATABASE_URL="رابط-قاعدة-Neon-الخاص-بك"
   $env:SEED_ADMIN_PASSWORD="كلمة-مرور-فريدة-بطول-12-حرفاً-على-الأقل"
   npx ts-node prisma/seed.ts
   ```
2. افتح رابط **لوحة الإدارة** وسجّل الدخول باسم `admin` وكلمة المرور التي عيّنتها، ثم احتفظ بها في مكان آمن.
3. أنشئ أول غرفة وملف، وافتح رابط **واجهة الشات** وجرّب المايك والهدايا والتأثيرات!

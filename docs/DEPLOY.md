# نشر BARBERX على الإنترنت (عشان اللجنة تفتحه من الموبايل)

المشروع **تطبيق واحد**: الـ API والواجهة بيطلعوا من نفس السيرفر، فبتنشره مرة وحدة. بتحتاج:
1. استضافة **ASP.NET Core** بتدعم **.NET 10**
2. قاعدة **SQL Server** على الإنترنت

> أول ما يشتغل، المشروع بينشئ الجداول ويعبّي البيانات التجريبية لحاله (نفس اللي بيصير على جهازك).

---

## الخيار 1: MonsterASP.NET (مجاني، الأسهل)

1. سجّل حساب على **monsterasp.net** واعمل **Website** جديد (الخطة المجانية).
2. من لوحة التحكم اعمل **MSSQL Database** وانسخ الـ **Connection string**.
3. من إعدادات الموقع نزّل **Publish profile** (Web Deploy).
4. بـ Visual Studio: كليك يمين على `BarberX.Api` ← **Publish** ← **Import Profile** ← اختار الملف اللي نزّلته.
5. قبل الـ Publish: انسخ الملف `src/BarberX.Api/appsettings.Production.example.json` باسم **`appsettings.Production.json`** بنفس المجلد، وعبّي فيه:
   ```json
   "ConnectionStrings": { "Default": "<connection string من MonsterASP>" },
   "Jwt": { "Key": "<أي نص عشوائي طويل أكثر من 32 حرف>" }
   ```
   > هالملف **ما بينرفع على GitHub** (موجود بـ `.gitignore`)، فالأسرار بتضل على جهازك وعلى السيرفر بس. لا تحط المفتاح بـ `appsettings.json` أبداً.
6. اضغط **Publish**. الموقع بيصير على رابط زي `https://barberx.runasp.net`.

> إذا الاستضافة لسا ما بتدعم .NET 10: غيّر في `BarberX.Api.csproj` الـ `net10.0` لـ `net9.0`، وأرقام الحزم من `10.0.*` لـ `9.0.*`.

## الخيار 2: Microsoft Azure (اشتراك الطلاب مجاني)

1. فعّل **Azure for Students** بإيميل الجامعة.
2. اعمل **Azure SQL Database** (Serverless / Free offer) وانسخ الـ connection string (ADO.NET).
   - من **Networking** فعّل *Allow Azure services and resources to access this server*.
3. اعمل **App Service** (Runtime: .NET 10، Windows أو Linux، خطة F1/B1).
4. بـ App Service ← **Environment variables** ضيف:
   | Name | Value |
   |---|---|
   | `ConnectionStrings__Default` | connection string تبع Azure SQL |
   | `Jwt__Key` | نص عشوائي طويل (32+ حرف) |
   | `ASPNETCORE_ENVIRONMENT` | `Production` |
5. بـ Visual Studio: **Publish** ← **Azure** ← **Azure App Service** ← اختار الموقع ← **Publish**.

## بعد النشر — Checklist
- [ ] افتح `/api/health` لازم يرجع `{"status":"ok","app":"BarberX"}`.
- [ ] الواجهة بتبيّن **● LIVE API** فوق.
- [ ] سجّل دخول بـ `customer@barberx.demo` / `Barber123!` واعمل حجز.
- [ ] غيّر كلمات سر الحسابات التجريبية أو احذفهم لو الموقع رح يكون عام.
- [ ] مجلد `wwwroot/uploads` لازم يكون قابل للكتابة (صور الحلاقين).

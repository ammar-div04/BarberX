# BARBERX — منصة حجز الحلاقين (Full-Stack .NET)

مشروع تخرج كامل مبني على واجهة **BARBERX PREMIUM** نفسها (نفس الصفحات والألوان والتصميم)، بس صار شغّال على سيرفر حقيقي:

| الطبقة | التقنية |
|---|---|
| قاعدة البيانات | **SQL Server** (LocalDB افتراضياً) + سكربت SQL كامل `database/BarberX.sql` (جداول، قيود، Views، Stored Procedures، بيانات) |
| الباك إند | **ASP.NET Core 10 Web API بلغة C#** + Entity Framework Core 10 + JWT + SignalR + Background worker |
| الفرونت إند | HTML / CSS / JavaScript (SPA) + **Three.js** لمشهد ثلاثي الأبعاد (كرسي حلاقة + عمود + مراية) — يخدمه نفس السيرفر |

---

## 1) التشغيل (Windows)

1. ثبّت **.NET 10 SDK** و **Visual Studio 2026** (بيجي معه **SQL Server LocalDB**).
2. فك الضغط، واعمل دبل كليك على **`run-barberx.bat`** — أو افتح `BarberX.sln` واضغط **Run** (البروفايل `https`).
3. الموقع بيفتح على `https://localhost:7180` — وتوثيق الـ API التفاعلي على `https://localhost:7180/scalar`.

> أول تشغيل بينشئ قاعدة البيانات **BarberXDb** لحاله ويعبّيها ببيانات تجريبية واقعية (3 صالونات، 3 حلاقين، 5 خدمات، 80 زبون، 6 أسابيع حجوزات وتقييمات).
> فوق على اليمين بيظهر **● LIVE API** لما الواجهة تكون متصلة بالسيرفر وSQL Server. لو فتحت `index.html` لحاله بيظهر **DEMO DATA** (نسخة تجريبية داخل المتصفح بنفس الـ API).

### بدائل
```bash
dotnet run --project src/BarberX.Api     # سطر الأوامر
add-migration.bat                        # إنشاء EF Core Migration (مرة وحدة)
dotnet test                              # كل الاختبارات (الخوارزمية، الولاء، ومنع الحجز المزدوج على SQL Server حقيقي)
docker compose up --build                # SQL Server + الموقع على http://localhost:8080
```

## 2) الحسابات التجريبية — كلمة المرور لكل الحسابات: `Barber123!`

| الدور | الإيميل |
|---|---|
| عميل | customer@barberx.demo |
| حلاق | barber1@barberx.demo (أحمد خالد) · barber2 (عمر ناصر) · barber3 (ليث حداد) |
| مالك صالون | owner@barberx.demo (ذا برونز روم) · owner2 · owner3 |
| مدير المنصة | admin@barberx.demo |

## 3) قاعدة البيانات — طريقتين

- **(الأسهل)** شغّل المشروع: EF Core بينشئ كل شي تلقائياً.
- **(للتقرير / SSMS)** افتح `database/BarberX.sql` في SQL Server Management Studio واعمل Execute. بينشئ:
  - **14 جدول**: Users, Salons, Barbers, BarberServices, Services, WorkingHours, TimeOffs, Appointments, Reviews, FavoriteBarbers, Messages, Notifications, BarberPhotos, WaitlistEntries
  - Primary/Foreign keys، Check constraints، Unique indexes، و**Filtered unique index** يمنع الحجز المزدوج
  - Views: `vw_BarberRatings`, `vw_AppointmentDetails`, `vw_SalonMonthlyRevenue`
  - Stored Procedures: `sp_GetFreeSlots`, `sp_BookAppointment` (Serializable transaction), `sp_RespondToRequest`, `sp_BarberDashboard`
  - بيانات تجريبية بكلمات مرور مشفّرة بنفس طريقة ASP.NET (PBKDF2)
- **تقارير جاهزة** في `database/Reports.sql`: الحجوزات حسب الحالة، إيراد وتقييم كل حلاق، جدول اليوم، أكثر الخدمات طلباً، أكثر ساعات الضغط، الزبائن الدائمين، نسبة عدم الحضور، الرسائل والإشعارات غير المقروءة.

لتغيير السيرفر عدّل `ConnectionStrings:Default` في `src/BarberX.Api/appsettings.json`، مثلاً SQL Server Express:
`Server=.\SQLEXPRESS;Database=BarberXDb;Trusted_Connection=True;TrustServerCertificate=True`

### ERD
```mermaid
erDiagram
  User ||--o| Barber : "حساب الحلاق"
  User ||--o| Salon : "يملك"
  Salon ||--o{ Barber : "يعمل فيه"
  Barber ||--o{ BarberService : "يقدّم"
  Service ||--o{ BarberService : ""
  Barber ||--o{ WorkingHour : "ساعات الدوام"
  Barber ||--o{ TimeOff : "إجازات"
  User ||--o{ Appointment : "يحجز"
  Barber ||--o{ Appointment : "يستقبل"
  Service ||--o{ Appointment : "الخدمة"
  Appointment ||--o| Review : "تقييم"
  Appointment ||--o{ Message : "محادثة"
  User ||--o{ Notification : "إشعارات"
```

## 4) الصفحات والأدوار

| الدور | شو بيقدر يعمل |
|---|---|
| **عميل** | يتصفح الحلاقين (بحث بالاسم/الصالون/المدينة + فلترة بالخدمة) → يحجز: حلاق، خدمة، يوم، وقت فاضي، ملاحظة → يتابع "مواعيدي" (الكل/القادمة/السابقة/قيد الانتظار) → يلغي، يوافق/يرفض الوقت المقترح، يقيّم الزيارة، يراسل الحلاق |
| **حلاق** | لوحة: حجوزات اليوم، طلبات معلّقة، أرباح 7 أيام، التقييم، العميل القادم (مع شارة "زبون دائم") → **يقبل / يرفض / يقترح وقت ثاني** → يسجّل "مكتمل" أو "لم يحضر" → يعدّل نبذته وخدماته **وساعات دوامه واستراحته لكل يوم** |
| **مالك صالون** | لوحة الصالون: حجوزات اليوم، الإيراد الشهري، العملاء، إيراد 7 أيام، الحلاقين وأداؤهم → **يوافق على الحلاقين الجدد** أو يخفيهم → يشوف كل حجوزات الصالون |
| **مدير** | إحصائيات المنصة + تفعيل/إخفاء أي حلاق، إدارة الخدمات والأسعار (API)، رفع صور الحلاقين |

**التسجيل**: عميل، أو حلاق (يختار الصالون — بيظهر للعملاء بعد موافقة المالك)، أو مالك صالون (بينشئ صالونه).

## 5) ميزات إضافية
- **صفحة لكل حلاق**: صورته، نبذته، خدماته وأسعارها، ساعات دوامه، **معرض أعماله** (صور بيرفعها الحلاق من لوحته)، وكل **التقييمات مع التعليقات** وتوزيع النجوم.
- **برنامج الولاء**: كل زيارة عاشرة **مجانية تلقائياً** — لما يكون عند الزبون 9 زيارات مكتملة، الحجز الجاي بينحفظ بسعر 0 (`Appointments.IsReward`). الزبون التجريبي عنده 9 زيارات، فجرّب تحجز فيه.
- **قائمة الانتظار**: إذا اليوم مليان، الزبون بيضغط "بلغني إذا انفتح وقت". أول ما حدا يلغي أو الحلاق يرفض، بيوصله إشعار (وواتساب إذا مفعّل).
- **WhatsApp / SMS** عبر Twilio: تأكيد الحجز، تذكير قبل الموعد بساعة، وقائمة الانتظار — شوف `docs/INTEGRATIONS.md`.
- **تسجيل الدخول بـ Google** — بس حط الـ Client ID (`docs/INTEGRATIONS.md`).
- **إدارة الخدمات والأسعار** من لوحة المدير (إضافة، تعديل، تفعيل/إيقاف).
- **النشر على الإنترنت**: دليل خطوة بخطوة لـ MonsterASP و Azure في `docs/DEPLOY.md`.

## 6) نظام الحجز

1. **الأوقات الفاضية** = دوام الحلاق لهذا اليوم − الاستراحة − الحجوزات − الإجازات، على شبكة كل 30 دقيقة.
2. الوقت بيظهر **فقط إذا الخدمة كاملة بتنحط** بدون تداخل وقبل نهاية الدوام (خدمة 45 دقيقة ما بتنحط بفراغ 30).
3. الحجز بيصير **طلب (Pending)** ← الحلاق يوافق (Confirmed) أو يرفض (Declined) أو يقترح وقت ← الزبون يوافق على الوقت الجديد أو يرفضه. الطلب المعلّق بيحجز الوقت لحد ما ينرد عليه.
4. **منع الحجز المزدوج** على 3 طبقات: Serializable transaction + Filtered unique index `(BarberId, StartsAt) WHERE Status NOT IN (Cancelled, Declined)` + منع الزبون من موعدين بنفس الوقت.
5. الإلغاء مسموح قبل الموعد بساعتين (`Shop:CancelHours`). تذكير تلقائي قبل الموعد بساعة (ReminderWorker).
6. كل حجز إله **محادثة خاصة** بين الزبون والحلاق + إشعارات لكل حدث (طلب، قبول، رفض، اقتراح، رسالة، إلغاء، موافقة على حلاق).
7. تحديث مباشر: SignalR hub على `/hubs/slots`، والواجهة بتحدّث الصفحة لحالها لما يوصل إشعار جديد.

## 7) الأمان
- كلمات المرور: `PasswordHasher` (PBKDF2-SHA512 + Salt). JWT موقّع، وصلاحيات حسب الدور: `Customer` / `Barber` / `SalonOwner` / `Admin`.
- Rate limiting على الدخول والتسجيل، Validation على كل الطلبات، أخطاء موحّدة (ProblemDetails + `code`).
- **المفتاح السرّي (`Jwt:Key`) مش موجود بـ `appsettings.json`.** على الجهاز بيجي من `appsettings.Development.json` (مفتاح تجريبي) أو من User Secrets: `dotnet user-secrets set "Jwt:Key" "..." --project src/BarberX.Api`. وعلى السيرفر من متغيّر البيئة `Jwt__Key` أو من `appsettings.Production.json` اللي ما بينرفع على GitHub. إذا المفتاح ناقص، السيرفر ما بيشتغل وبيطلع رسالة بتشرح شو لازم تعمل.

### السجلات (Logging — Serilog)
- كل طلب بينكتب بسطر واحد: النوع، الرابط، النتيجة، والوقت اللي أخذه.
- السجلات بتطلع على الشاشة، وبتنحفظ كمان بملف لكل يوم بمجلد `src/BarberX.Api/logs` (آخر 14 يوم).

### الاختبارات و CI
- `SlotCalculatorTests` و `LoyaltyAndPhoneTests`: اختبارات Unit للخوارزمية والولاء.
- **`DoubleBookingTests`**: اختبار Integration على SQL Server حقيقي. 8 زباين بيحجزوا نفس الحلاق بنفس الوقت وبنفس اللحظة، ولازم ينجح حجز واحد بس. القاعدة التجريبية بتنعمل للاختبار وبتنحذف بعده. على Windows بيستخدم LocalDB.
- **GitHub Actions** (`.github/workflows/ci.yml`): مع كل Push بيبني المشروع وبيشغّل كل الاختبارات، مع SQL Server حقيقي جنب الـ Build.

## 8) الـ API (أهم المسارات)

| Method | Route | الوصف | صلاحية |
|---|---|---|---|
| POST | /api/auth/register · /api/auth/login | تسجيل / دخول → JWT | عام |
| GET | /api/auth/me | بياناتي (الدور، الإشعارات غير المقروءة، عدد الزيارات) | مسجّل |
| GET | /api/services · /api/salons | الخدمات والصالونات | عام |
| GET | /api/barbers?serviceId&salonId&q | الحلاقين + الصالون + التقييم + أقرب موعد + خدماته | عام |
| GET | /api/barbers/{id}/slots?serviceId&date | أوقات يوم معيّن (free/taken/break/mine) | عام |
| POST | /api/appointments | طلب حجز | عميل |
| GET | /api/appointments/mine?scope=all\|upcoming\|past | مواعيدي | عميل |
| POST | /api/appointments/{id}/cancel · /suggestion · /review | إلغاء / رد على وقت مقترح / تقييم | عميل |
| GET/POST | /api/appointments/{id}/messages | المحادثة | طرفا الحجز |
| GET | /api/conversations | صندوق الرسائل | مسجّل |
| GET/POST | /api/notifications · /{id}/read · /read-all | الإشعارات | مسجّل |
| GET | /api/barber-panel/appointments · /pending · /schedule · /summary | لوحة الحلاق | حلاق |
| PATCH | /api/barber-panel/appointments/{id}/respond | accept / decline / suggest | حلاق |
| PATCH | /api/barber-panel/appointments/{id}/status | Completed / NoShow | حلاق |
| GET/PUT | /api/barber-panel/profile · /hours | النبذة والخدمات · ساعات الدوام | حلاق |
| GET | /api/owner/dashboard | لوحة الصالون | مالك صالون |
| PATCH | /api/owner/barbers/{id}/active | موافقة / إخفاء حلاق | مالك صالون |
| GET | /api/admin/stats · /barbers · /salons | إدارة المنصة | مدير |
| POST/PUT | /api/admin/services | إدارة الخدمات | مدير |
| POST | /api/admin/barbers/{id}/photo | رفع صورة حلاق | مدير |
| GET | /api/barbers/{id} | صفحة الحلاق: الملف، الصور، التقييمات وتوزيعها | عام |
| POST/DELETE | /api/barber-panel/photos · /avatar | معرض الأعمال وصورة الحلاق | حلاق |
| GET/POST/DELETE | /api/waitlist · /mine · /{id} | قائمة الانتظار | عميل |
| GET | /api/auth/config · POST /api/auth/google | تسجيل الدخول بـ Google | عام |

## 9) هيكلة المشروع — Clean Architecture

المشروع مقسوم لـ **4 طبقات**، وكل طبقة بتعتمد بس على اللي تحتها:

```
BarberX.Api  ──►  BarberX.Application  ──►  BarberX.Domain
     │                    ▲
     └──►  BarberX.Infrastructure ──┘
```

| المشروع | شو فيه | بيعتمد على |
|---|---|---|
| **BarberX.Domain** | الكيانات (User, Salon, Barber, Service, Appointment, Review, Message, ...) والـ enums | ولا إشي |
| **BarberX.Application** | قواعد العمل: `BookingService` (الحجز ومنع التعارض)، `AvailabilityService` و `SlotCalculator` (الأوقات الفاضية)، `Loyalty`، `WaitlistNotifier`، `NotificationService`، الـ DTOs والـ Validation، والواجهات `IAppDbContext`، `ISlotNotifier`، `ITokenService`، `IOutboundMessenger` | Domain |
| **BarberX.Infrastructure** | `AppDbContext` (EF Core + SQL Server)، الـ **Migrations**، البيانات التجريبية، `TokenService` (JWT)، `TwilioMessenger` (واتساب/SMS)، `ReminderWorker` (تذكير تلقائي) | Application |
| **BarberX.Api** | الـ Controllers (REST)، `SlotsHub` (SignalR)، الأمان (JWT, Roles, Rate limiting)، معالجة الأخطاء، والواجهة `wwwroot` | Application + Infrastructure |
| **BarberX.Tests** | xUnit: خوارزمية الأوقات، قاعدة الزيارة العاشرة، تحويل أرقام الهواتف | Application + Infrastructure |

**ليش هيك؟**
- **Dependency Inversion**: طبقة Application ما بتعرف SQL Server ولا SignalR ولا Twilio — بتعرف بس واجهات (`IAppDbContext`, `ISlotNotifier`, ...). بنقدر نغيّر قاعدة البيانات أو مزود الرسائل بدون ما نلمس قواعد العمل.
- **Repository / Unit of Work**: `DbContext` في EF Core هو أصلاً Unit of Work، وكل `DbSet` هو Repository، فالخدمات بتشتغل على `IAppDbContext` بدل ما نكرر طبقة Repository فوق EF.
- كل طبقة بتسجّل خدماتها بنفسها: `AddApplication()` و `AddInfrastructure(config)` في `Program.cs`.

### EF Core Migrations
```bash
add-migration.bat                 # أول مرة: بيعمل InitialCreate
add-migration.bat AddSomething    # بعد أي تعديل على الكيانات
```
أو يدوياً:
`dotnet ef migrations add InitialCreate --project src/BarberX.Infrastructure --startup-project src/BarberX.Api --output-dir Data/Migrations`

السيرفر بيطبّق أي Migration جديد تلقائياً عند التشغيل (`Database.MigrateAsync`). و`run-barberx.bat` بيعمل `InitialCreate` لحاله أول مرة إذا ما كان موجود. وإذا لقى قاعدة `BarberXDb` قديمة معمولة قبل الـ Migrations (بوضع Development بس)، بيعيد بناءها مرة وحدة عن طريق الـ Migrations.

## 10) التصميم
- نفس واجهة BARBERX PREMIUM (الأسود والبرونزي، Playfair Display / DM Sans / Cairo، عربي/إنجليزي مع RTL).
- **عمق 3D ثابت وأقوى**: بطاقات مرفوعة بإضاءة علوية وظلال متعددة الطبقات، أرقام بارزة (Extruded)، ميداليات ذهبية للحلاقين، تقويم ثلاثي الأبعاد لكل موعد، أزرار قابلة للضغط، ومشهد Three.js حقيقي (كرسي حلاقة جلد وكروم، عمود حلاق، مراية نحاسية على منصة رخام).
- **بدون حركات**: شلنا الدوائر الدوّارة وميلان البطاقات مع الماوس؛ المشهد الثلاثي الأبعاد ثابت (بيترسم مرة وحدة).
- إذا عندك صورة حقيقية للمحل حطها في `wwwroot/images/shop.jpg` وبتظهر تلقائياً خلفية للصفحة الرئيسية وصفحة الدخول. بدونها بيظهر مشهد كرسي الحلاقة ثلاثي الأبعاد.

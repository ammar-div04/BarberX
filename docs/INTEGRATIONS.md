# تفعيل Google و WhatsApp / SMS

الميزتين **مبنيين وجاهزين**، بس بدهم مفاتيح من حسابك (مجانية للتجربة). بدون المفاتيح الموقع بيشتغل عادي:
زر Google ما بيظهر، ورسائل الواتساب بتنكتب في الـ Log بدل ما تنبعث.

## 1) تسجيل الدخول بـ Google
1. ادخل **console.cloud.google.com** ← اعمل Project.
2. **APIs & Services ← OAuth consent screen**: اختار External وعبّي الاسم والإيميل.
3. **Credentials ← Create credentials ← OAuth client ID ← Web application**.
4. بـ **Authorized JavaScript origins** ضيف:
   - `https://localhost:7180`
   - رابط موقعك بعد النشر (مثلاً `https://barberx.runasp.net`)
5. انسخ الـ **Client ID** وحطه في `appsettings.json`:
   ```json
   "Google": { "ClientId": "1234-xxxx.apps.googleusercontent.com" }
   ```
6. شغّل المشروع: بصفحة تسجيل الدخول بيطلع زر **Continue with Google**. أول مرة بيعمل حساب عميل جديد تلقائياً.

## 2) تذكير المواعيد على WhatsApp أو SMS (Twilio)
بيوصل للزبون: تأكيد الحلاق للحجز، تذكير قبل الموعد بساعة، وإشعار "انفتح وقت" لقائمة الانتظار.

1. سجّل على **twilio.com** (فيه رصيد تجريبي).
2. للواتساب: **Messaging ← Try it out ← Send a WhatsApp message** ← فعّل الـ Sandbox
   (كل رقم بدك تجرب عليه لازم يبعت كلمة الانضمام `join xxxx` لرقم الـ sandbox مرة وحدة).
3. انسخ **Account SID** و **Auth Token** وحطهم في `appsettings.json`:
   ```json
   "Messaging": {
     "Provider": "Twilio",
     "Channel": "whatsapp",
     "AccountSid": "ACxxxxxxxx",
     "AuthToken": "xxxxxxxx",
     "From": "+14155238886",
     "CountryCode": "+962"
   }
   ```
   - لـ SMS بدل واتساب: `"Channel": "sms"` و `"From"` = رقم Twilio تبعك.
4. أرقام الزبائن المحلية (مثل `0791234567`) بتتحول تلقائياً لـ `+962791234567`.

> ⚠️ لا تحط الـ AuthToken في GitHub. استخدم `dotnet user-secrets set "Messaging:AuthToken" "..."` أو متغيرات البيئة على الاستضافة.

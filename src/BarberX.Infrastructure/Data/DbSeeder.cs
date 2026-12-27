using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BarberX.Infrastructure.Data;

/// <summary>
/// Fills an empty database with the BARBERX demo: 3 salons, 3 barbers, 5 services, demo accounts,
/// ~6 weeks of realistic history (with reviews) and a clearly-labelled sample history for the demo customer.
/// All demo accounts use the password  Barber123!
/// </summary>
public static class DbSeeder
{
    public const string DemoPassword = "Barber123!";

    public static async Task SeedAsync(IServiceProvider sp)
    {
        var db = sp.GetRequiredService<AppDbContext>();
        var hasher = sp.GetRequiredService<IPasswordHasher<User>>();
        var clock = sp.GetRequiredService<IShopClock>();
        if (await db.Users.AnyAsync()) return;

        User U(string name, string email, UserRole role, string? phone = null, string password = DemoPassword, string lang = "en")
        {
            var u = new User { FullName = name, Email = email, Role = role, Phone = phone, PreferredLanguage = lang };
            u.PasswordHash = hasher.HashPassword(u, password);
            return u;
        }

        // ---------------- accounts ----------------
        var admin = U("BARBERX Admin", "admin@barberx.demo", UserRole.Admin);
        var owner1 = U("Sami Haddad", "owner@barberx.demo", UserRole.SalonOwner, "0791112233");
        var owner2 = U("Fadi Naser", "owner2@barberx.demo", UserRole.SalonOwner, "0782223344");
        var owner3 = U("Rami Khoury", "owner3@barberx.demo", UserRole.SalonOwner, "0773334455");
        var demo = U("Demo Customer", "customer@barberx.demo", UserRole.Customer, "0790000000");
        string[] first = ["Khaled", "Yazan", "Mohammad", "Saif", "Abdullah", "Zaid", "Hamza", "Malek", "Fares", "Iyad", "Tareq", "Bilal", "Murad", "Qusai", "Anas", "Moath", "Odai", "Samer", "Jood", "Hashem"];
        string[] last = ["Al-Omari", "Al-Zoubi", "Nuaimat", "Al-Khatib", "Hourani", "Abbadi", "Al-Sharif", "Masri"];
        var customers = Enumerable.Range(0, 80)
            .Select(i => U($"{first[i % first.Length]} {last[i / first.Length % last.Length]}", $"customer{i + 1}@example.com", UserRole.Customer,
                $"07{9 - i % 3}{1000000 + i * 7919 % 9000000}", "Pass@123"))
            .ToArray();
        db.Users.AddRange(admin, owner1, owner2, owner3, demo);
        db.Users.AddRange(customers);

        // ---------------- salons ----------------
        var bronze = new Salon { NameEn = "The Bronze Room", NameAr = "ذا برونز روم", CityEn = "Amman", CityAr = "عمّان",
            AddressEn = "Abdoun, Cairo St. 14", AddressAr = "عبدون، شارع القاهرة 14", Phone = "065001122", FoundedYear = 2016, Owner = owner1 };
        var gentlemen = new Salon { NameEn = "Gentlemen Studio", NameAr = "جنتلمان ستوديو", CityEn = "Irbid", CityAr = "إربد",
            AddressEn = "University St., near Yarmouk University", AddressAr = "شارع الجامعة، قرب جامعة اليرموك", Phone = "027002233", FoundedYear = 2019, Owner = owner2 };
        var royal = new Salon { NameEn = "Royal Cut", NameAr = "رويال كت", CityEn = "Amman", CityAr = "عمّان",
            AddressEn = "Sweifieh, Wakalat St.", AddressAr = "الصويفية، شارع الوكالات", Phone = "065003344", FoundedYear = 2021, Owner = owner3 };
        db.Salons.AddRange(bronze, gentlemen, royal);

        // ---------------- services (JOD) ----------------
        var classic = new Service { NameEn = "Classic Haircut", NameAr = "قصّة كلاسيكية", DurationMinutes = 30, Price = 10, Icon = "scissors", SortOrder = 1,
            DescriptionEn = "Consultation, precision cut, wash and finish", DescriptionAr = "استشارة، قص دقيق، غسيل وتصفيف" };
        var beard = new Service { NameEn = "Beard Trim", NameAr = "تهذيب اللحية", DurationMinutes = 20, Price = 7, Icon = "beard", SortOrder = 2,
            DescriptionEn = "Shape-up, razor line and beard oil", DescriptionAr = "تحديد بالموس وتهذيب مع زيت اللحية" };
        var combo = new Service { NameEn = "Hair & Beard", NameAr = "قص الشعر واللحية", DurationMinutes = 45, Price = 15, Icon = "combo", SortOrder = 3,
            DescriptionEn = "The full grooming package", DescriptionAr = "باقة العناية الكاملة" };
        var fade = new Service { NameEn = "Skin Fade", NameAr = "تدرّج سكين فيد", DurationMinutes = 40, Price = 12, Icon = "fade", SortOrder = 4,
            DescriptionEn = "Seamless skin fade with foil finish", DescriptionAr = "تدرّج ناعم حتى البشرة بلمسة نهائية" };
        var styling = new Service { NameEn = "Hair Styling", NameAr = "تصفيف الشعر", DurationMinutes = 25, Price = 8, Icon = "style", SortOrder = 5,
            DescriptionEn = "Blow-dry and styling for events", DescriptionAr = "سشوار وتصفيف للمناسبات" };
        var services = new[] { classic, beard, combo, fade, styling };
        db.Services.AddRange(services);

        // ---------------- barbers ----------------
        var ahmad = new Barber
        {
            NameEn = "Ahmad Khaled", NameAr = "أحمد خالد", Salon = bronze, YearsExperience = 11, AvatarColor = "#d6a15f",
            SpecialtyEn = "Precision fades & beards", SpecialtyAr = "تدرجات دقيقة ولحى",
            BioEn = "Precision fades, classic cuts and beard styling.", BioAr = "متخصص في التدرجات الدقيقة والقصات الكلاسيكية وتنسيق اللحية.",
            User = U("Ahmad Khaled", "barber1@barberx.demo", UserRole.Barber, "0795556677"),
        };
        var omar = new Barber
        {
            NameEn = "Omar Naser", NameAr = "عمر ناصر", Salon = gentlemen, YearsExperience = 7, AvatarColor = "#a66c35",
            SpecialtyEn = "Modern styles & skin fades", SpecialtyAr = "قصات عصرية وسكين فيد",
            BioEn = "Modern styles and clean skin fades.", BioAr = "متخصص في القصات العصرية وتدرجات البشرة النظيفة.",
            User = U("Omar Naser", "barber2@barberx.demo", UserRole.Barber, "0786667788"),
        };
        var laith = new Barber
        {
            NameEn = "Laith Haddad", NameAr = "ليث حداد", Salon = royal, YearsExperience = 9, AvatarColor = "#8c6a4a",
            SpecialtyEn = "Premium grooming & styling", SpecialtyAr = "عناية فاخرة وتصفيف",
            BioEn = "Premium grooming and styling specialist.", BioAr = "خبير العناية الرجالية والتصفيف الاحترافي.",
            User = U("Laith Haddad", "barber3@barberx.demo", UserRole.Barber, "0777778899"),
        };
        var plan = new (Barber Barber, Service[] Offers, int BreakStart, double FiveStar)[]
        {
            (ahmad, [classic, beard, combo], 15, 0.90),
            (omar, [classic, beard, fade], 14, 0.82),
            (laith, [classic, combo, styling], 16, 0.74),
        };
        foreach (var (barber, offers, breakStart, _) in plan)
        {
            foreach (var s in offers) barber.Services.Add(new BarberService { Service = s });
            foreach (var day in Enum.GetValues<DayOfWeek>())
                barber.WorkingHours.Add(new WorkingHour
                {
                    DayOfWeek = day, OpenTime = new TimeOnly(day == DayOfWeek.Friday ? 12 : 10, 0), CloseTime = new TimeOnly(22, 0),
                    BreakStart = new TimeOnly(breakStart, 0), BreakEnd = new TimeOnly(breakStart + 1, 0),
                });
            db.Barbers.Add(barber);
        }
        await db.SaveChangesAsync();

        var now = clock.Now;
        var today = clock.Today;
        var taken = new HashSet<(Barber, DateTime)>();
        bool Free(Barber b, DateTime start, int minutes)
        {
            for (var t = start; t < start.AddMinutes(minutes); t = t.AddMinutes(30 - t.Minute % 30))
                if (taken.Contains((b, new DateTime(t.Year, t.Month, t.Day, t.Hour, t.Minute - t.Minute % 30, 0)))) return false;
            return true;
        }
        void Hold(Barber b, DateTime start, int minutes)
        {
            for (var t = new DateTime(start.Year, start.Month, start.Day, start.Hour, start.Minute - start.Minute % 30, 0); t < start.AddMinutes(minutes); t = t.AddMinutes(30))
                taken.Add((b, t));
        }

        // ---------------- the demo customer's sample history (same as the BARBERX preview) ----------------
        Appointment Mine(Barber b, Service s, int days, int hour, int minute, AppointmentStatus st, string? note, string? reply)
        {
            var start = today.AddDays(days).ToDateTime(new TimeOnly(hour, minute));
            Hold(b, start, s.DurationMinutes);
            var a = new Appointment
            {
                Customer = demo, Barber = b, Service = s, StartsAt = start, EndsAt = start.AddMinutes(s.DurationMinutes), Price = s.Price,
                Status = st, Notes = note, ResponseNote = reply, ReminderSent = start < now,
                CreatedAt = DateTime.UtcNow.AddDays(Math.Min(days, 0) - 2),
                CancelledAt = st == AppointmentStatus.Cancelled ? DateTime.UtcNow.AddDays(days - 1) : null,
            };
            db.Appointments.Add(a);
            return a;
        }
        // older visits: the demo customer is a regular with 9 completed visits, so his NEXT booking is free (loyalty programme)
        var older = new (Barber B, Service S, int Days, int H)[]
        {
            (ahmad, classic, -95, 12), (omar, fade, -86, 18), (ahmad, combo, -77, 13), (laith, styling, -68, 19),
            (ahmad, classic, -59, 12), (omar, beard, -52, 17), (ahmad, combo, -45, 14),
        };
        foreach (var o in older)
        {
            var oa = Mine(o.B, o.S, o.Days, o.H, 0, AppointmentStatus.Completed, null, "Thank you for visiting BARBERX.");
            oa.Review = new Review { Rating = o.Days % 2 == 0 ? 5 : 4, CreatedAt = oa.StartsAt.AddHours(3) };
        }
        var d1 = Mine(ahmad, combo, -24, 11, 0, AppointmentStatus.Completed, "Classic low fade", "Thank you for visiting BARBERX.");
        d1.Review = new Review { Rating = 5, Comment = "Clean fade, great service.", CreatedAt = d1.StartsAt.AddHours(3) };
        Mine(omar, fade, -15, 16, 30, AppointmentStatus.Completed, "Clean skin fade", "Your appointment was completed.");
        Mine(laith, beard, -7, 13, 0, AppointmentStatus.Cancelled, null, "This appointment was cancelled.");
        var d4 = Mine(ahmad, classic, 3, 12, 30, AppointmentStatus.Confirmed, "Low taper, please", "Your appointment is confirmed. We look forward to seeing you.");
        var d5 = Mine(omar, combo, 8, 17, 0, AppointmentStatus.Pending, "Please advise on style", null);

        // ---------------- six weeks of shop life for every barber ----------------
        var rnd = new Random(2026);
        string[] comments =
        [
            "Best fade I've had in Amman.", "Very professional and on time.", "Clean shop, great conversation, sharp result.",
            "تجربة ممتازة والحلاق دقيق جداً", "الموعد بوقته بالزبط، ما استنيت ولا دقيقة", "أفضل تهذيب لحية عملته، أنصح فيه",
            "Took his time with the details. Will come back.", "خدمة راقية ونظافة عالية", "Great value for the price.",
            "شغل نظيف وأسلوب محترم", "Exactly the style I asked for.", "Friendly and skilled — highly recommended.",
        ];
        var pendingForAhmad = 0;
        for (var offset = -42; offset <= 10; offset++)
        {
            var date = today.AddDays(offset);
            foreach (var (barber, offers, breakStart, fiveStar) in plan)
            {
                var wh = barber.WorkingHours.First(w => w.DayOfWeek == date.DayOfWeek);
                var cursor = wh.OpenTime.Hour * 60;
                var close = wh.CloseTime.Hour * 60;
                while (cursor < close)
                {
                    var svc = offers[rnd.Next(offers.Length)];
                    var end = cursor + svc.DurationMinutes;
                    if (end > close) break;
                    if (cursor < (breakStart + 1) * 60 && end > breakStart * 60) { cursor = (breakStart + 1) * 60; continue; }
                    var start = date.ToDateTime(new TimeOnly(cursor / 60, cursor % 60));
                    var busyness = offset >= 0 ? 0.28 - offset * 0.015 : 0.42;
                    if (rnd.NextDouble() < busyness && Free(barber, start, svc.DurationMinutes))
                    {
                        var isPast = start.AddMinutes(svc.DurationMinutes) <= now;
                        var status = !isPast
                            ? (barber == ahmad && start > now.AddHours(3) && pendingForAhmad < 3 ? AppointmentStatus.Pending : AppointmentStatus.Confirmed)
                            : rnd.NextDouble() switch { < 0.88 => AppointmentStatus.Completed, < 0.94 => AppointmentStatus.Cancelled, _ => AppointmentStatus.NoShow };
                        if (status == AppointmentStatus.Pending) pendingForAhmad++;
                        var a = new Appointment
                        {
                            Customer = customers[(int)(Math.Pow(rnd.NextDouble(), 1.5) * customers.Length)],
                            Barber = barber, Service = svc, StartsAt = start, EndsAt = start.AddMinutes(svc.DurationMinutes),
                            Price = svc.Price, Status = status, ReminderSent = isPast,
                            CreatedAt = DateTime.UtcNow.AddDays(offset - 1 - rnd.Next(4)),
                            ResponseNote = status == AppointmentStatus.Confirmed ? "Confirmed — see you soon." : null,
                        };
                        if (status == AppointmentStatus.Completed && rnd.NextDouble() < 0.65)
                        {
                            var stars = rnd.NextDouble() < fiveStar ? 5 : rnd.NextDouble() < 0.85 ? 4 : 3;
                            a.Review = new Review
                            {
                                Rating = stars,
                                Comment = stars >= 4 && rnd.NextDouble() < 0.35 ? comments[rnd.Next(comments.Length)] : null,
                                CreatedAt = start.AddHours(2),
                            };
                        }
                        db.Appointments.Add(a);
                        Hold(barber, start, svc.DurationMinutes);
                        cursor = (end + 29) / 30 * 30;
                    }
                    else cursor += 30;
                }
            }
        }

        // ---------------- conversations ----------------
        var ahmadUser = ahmad.User!;
        var omarUser = omar.User!;
        db.Messages.AddRange(
            new Message { Appointment = d4, Sender = ahmadUser, Body = "Hello! Thank you for booking with BARBERX. How can I help you?", CreatedAt = DateTime.UtcNow.AddHours(-26), IsRead = true },
            new Message { Appointment = d4, Sender = demo, Body = "Hi Ahmad, can we keep the top a bit longer this time?", CreatedAt = DateTime.UtcNow.AddHours(-25), IsRead = true },
            new Message { Appointment = d4, Sender = ahmadUser, Body = "Of course — low taper on the sides and we keep the length on top. See you then 👍", CreatedAt = DateTime.UtcNow.AddHours(-24) },
            new Message { Appointment = d5, Sender = demo, Body = "Hi Omar, I'm open to a new style. Any suggestions?", CreatedAt = DateTime.UtcNow.AddHours(-5), IsRead = false });

        // ---------------- notifications ----------------
        Notification N(User u, NotificationType t, string ta, string te, string ba, string be, int hoursAgo, bool read = false) =>
            new() { UserId = u.Id, Type = t, TitleAr = ta, TitleEn = te, BodyAr = ba, BodyEn = be, CreatedAt = DateTime.UtcNow.AddHours(-hoursAgo), IsRead = read };
        db.Notifications.AddRange(
            N(demo, NotificationType.Welcome, "أهلاً بك في BARBERX", "Welcome to BARBERX", "احجز موعدك الأول خلال ثوانٍ.", "Book your first appointment in seconds.", 24 * 30, true),
            N(demo, NotificationType.Accepted, "تم تأكيد موعدك", "Your booking was accepted",
                $"أحمد خالد أكّد موعد قصّة كلاسيكية يوم {d4.StartsAt:yyyy-MM-dd} الساعة 12:30", $"Ahmad Khaled confirmed your Classic Haircut on {d4.StartsAt:yyyy-MM-dd} at 12:30", 26),
            N(demo, NotificationType.Message, "رسالة جديدة من Ahmad Khaled", "New message from Ahmad Khaled",
                "Of course — low taper on the sides…", "Of course — low taper on the sides…", 24),
            N(demo, NotificationType.Booked, "تم إرسال طلبك", "Request sent",
                $"بانتظار موافقة عمر ناصر على قص الشعر واللحية يوم {d5.StartsAt:yyyy-MM-dd} الساعة 17:00", $"Waiting for Omar Naser to accept Hair & Beard on {d5.StartsAt:yyyy-MM-dd} at 17:00", 6),
            N(ahmadUser, NotificationType.Request, "طلبات حجز جديدة", "New booking requests",
                "وافق أو اعتذر أو اقترح وقتاً آخر من صفحة المواعيد.", "Accept, decline or suggest another time from your appointments page.", 3),
            N(omarUser, NotificationType.Request, "طلب حجز جديد", "New booking request",
                $"Demo Customer طلب قص الشعر واللحية يوم {d5.StartsAt:yyyy-MM-dd} الساعة 17:00", $"Demo Customer requested Hair & Beard on {d5.StartsAt:yyyy-MM-dd} at 17:00", 6),
            N(owner1, NotificationType.Welcome, "لوحة الصالون جاهزة", "Your salon dashboard is ready",
                "تابع حلاقي ذا برونز روم وحجوزاتهم من لوحة التحكم.", "Follow The Bronze Room's barbers and bookings from the dashboard.", 48));

        await db.SaveChangesAsync();
    }
}

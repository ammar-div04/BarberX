/* BARBERX API client
   - live : the page is served by the ASP.NET Core backend  -> real HTTP calls to /api/... (SQL Server behind it)
   - demo : the page is opened on its own (file / preview)  -> an in-browser copy of the SAME routes and JSON shapes
            runs on localStorage, so every screen works without the server. Data is clearly marked as sample data. */
window.Api = (() => {
  const TOKEN = 'bx_token', DBKEY = 'bx_demo_db', DBV = 5;
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } },
  };
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const hm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const at = (date, min) => { const d = parseIso(date); d.setMinutes(min); return d; };
  const todayIso = () => iso(new Date());

  class ApiError extends Error { constructor(status, code, msg) { super(msg || code); this.status = status; this.code = code; } }
  const fail = (status, code, msg) => { throw new ApiError(status, code, msg); };

  let mode = 'demo';
  let token = LS.get(TOKEN, null);
  const listeners = new Set();
  const changed = () => listeners.forEach(f => { try { f(); } catch (e) { } });

  /* ===================================================== demo backend ===================================================== */
  const OPT = { step: 30, lead: 20, maxDays: 30, cancelHours: 2 };
  function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function seed() {
    const db = { v: DBV, seq: { user: 0, appt: 0, note: 0, msg: 0, salon: 0, photo: 0, wait: 0 }, users: [], salons: [], services: [], barbers: [], hours: {}, appts: [], msgs: [], notes: [], photos: [], waitlist: [] };
    const now = new Date(), utc = h => new Date(now.getTime() - h * 3600e3).toISOString();
    const U = (fullName, email, role, phone, password = 'Barber123!') => { const u = { id: ++db.seq.user, fullName, email, password, role, phone: phone || null, language: 'en' }; db.users.push(u); return u; };
    U('BARBERX Admin', 'admin@barberx.demo', 'Admin');
    const o1 = U('Sami Haddad', 'owner@barberx.demo', 'SalonOwner', '0791112233');
    const o2 = U('Fadi Naser', 'owner2@barberx.demo', 'SalonOwner', '0782223344');
    const o3 = U('Rami Khoury', 'owner3@barberx.demo', 'SalonOwner', '0773334455');
    const demo = U('Demo Customer', 'customer@barberx.demo', 'Customer', '0790000000');
    const FN = ['Khaled', 'Yazan', 'Mohammad', 'Saif', 'Abdullah', 'Zaid', 'Hamza', 'Malek', 'Fares', 'Iyad', 'Tareq', 'Bilal', 'Murad', 'Qusai', 'Anas', 'Moath', 'Odai', 'Samer', 'Jood', 'Hashem'];
    const LN = ['Al-Omari', 'Al-Zoubi', 'Nuaimat', 'Al-Khatib', 'Hourani', 'Abbadi', 'Al-Sharif', 'Masri'];
    const cust = Array.from({ length: 80 }, (_, i) => U(FN[i % FN.length] + ' ' + LN[Math.floor(i / FN.length) % LN.length], `customer${i + 1}@example.com`, 'Customer', '07' + (9 - i % 3) + String(1000000 + i * 7919 % 9000000), 'Pass@123'));

    const SAL = (nameEn, nameAr, cityEn, cityAr, addressEn, addressAr, phone, ownerId, foundedYear) => { const s = { id: ++db.seq.salon, nameEn, nameAr, cityEn, cityAr, addressEn, addressAr, phone, ownerId, foundedYear, isActive: true }; db.salons.push(s); return s; };
    SAL('The Bronze Room', 'ذا برونز روم', 'Amman', 'عمّان', 'Abdoun, Cairo St. 14', 'عبدون، شارع القاهرة 14', '065001122', o1.id, 2016);
    SAL('Gentlemen Studio', 'جنتلمان ستوديو', 'Irbid', 'إربد', 'University St., near Yarmouk University', 'شارع الجامعة، قرب جامعة اليرموك', '027002233', o2.id, 2019);
    SAL('Royal Cut', 'رويال كت', 'Amman', 'عمّان', 'Sweifieh, Wakalat St.', 'الصويفية، شارع الوكالات', '065003344', o3.id, 2021);

    const SV = (id, nameEn, nameAr, durationMinutes, price, icon, descriptionEn, descriptionAr) => db.services.push({ id, nameEn, nameAr, durationMinutes, price, icon, descriptionEn, descriptionAr, isActive: true });
    SV(1, 'Classic Haircut', 'قصّة كلاسيكية', 30, 10, 'scissors', 'Consultation, precision cut, wash and finish', 'استشارة، قص دقيق، غسيل وتصفيف');
    SV(2, 'Beard Trim', 'تهذيب اللحية', 20, 7, 'beard', 'Shape-up, razor line and beard oil', 'تحديد بالموس وتهذيب مع زيت اللحية');
    SV(3, 'Hair & Beard', 'قص الشعر واللحية', 45, 15, 'combo', 'The full grooming package', 'باقة العناية الكاملة');
    SV(4, 'Skin Fade', 'تدرّج سكين فيد', 40, 12, 'fade', 'Seamless skin fade with foil finish', 'تدرّج ناعم حتى البشرة بلمسة نهائية');
    SV(5, 'Hair Styling', 'تصفيف الشعر', 25, 8, 'style', 'Blow-dry and styling for events', 'سشوار وتصفيف للمناسبات');

    const B = [
      ['Ahmad Khaled', 'أحمد خالد', 1, 'Precision fades & beards', 'تدرجات دقيقة ولحى', 'Precision fades, classic cuts and beard styling.', 'متخصص في التدرجات الدقيقة والقصات الكلاسيكية وتنسيق اللحية.', 11, '#d6a15f', [1, 2, 3], 15, .9, '0795556677'],
      ['Omar Naser', 'عمر ناصر', 2, 'Modern styles & skin fades', 'قصات عصرية وسكين فيد', 'Modern styles and clean skin fades.', 'متخصص في القصات العصرية وتدرجات البشرة النظيفة.', 7, '#a66c35', [1, 2, 4], 14, .82, '0786667788'],
      ['Laith Haddad', 'ليث حداد', 3, 'Premium grooming & styling', 'عناية فاخرة وتصفيف', 'Premium grooming and styling specialist.', 'خبير العناية الرجالية والتصفيف الاحترافي.', 9, '#8c6a4a', [1, 3, 5], 16, .74, '0777778899'],
    ];
    const five = {};
    B.forEach(([nameEn, nameAr, salonId, specialtyEn, specialtyAr, bioEn, bioAr, yearsExperience, avatarColor, serviceIds, bs, fs, phone], i) => {
      const u = U(nameEn, `barber${i + 1}@barberx.demo`, 'Barber', phone);
      const id = i + 1;
      db.barbers.push({ id, userId: u.id, salonId, nameEn, nameAr, specialtyEn, specialtyAr, bioEn, bioAr, yearsExperience, avatarColor, photoUrl: null, isActive: true, serviceIds });
      db.hours[id] = [0, 1, 2, 3, 4, 5, 6].map(d => ({ open: (d === 5 ? 12 : 10) * 60, close: 22 * 60, bs: bs * 60, be: (bs + 1) * 60 }));
      five[id] = fs;
    });
    const svc = id => db.services.find(s => s.id === id);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const A = (customerId, barberId, serviceId, date, start, status, extra = {}) => {
      const s = svc(serviceId);
      const a = { id: ++db.seq.appt, customerId, barberId, serviceId, date, start, dur: s.durationMinutes, price: s.price, status, notes: null, responseNote: null, suggested: null, rating: null, createdAt: utc(48), ...extra };
      db.appts.push(a); return a;
    };
    const busy = (b, date, s, e) => db.appts.some(a => a.barberId === b && a.date === date && !['Cancelled', 'Declined'].includes(a.status) && a.start < e && a.start + a.dur > s);

    // the demo customer's sample history (same rows as the BARBERX preview)
    const D = (b, s, days, h, m, st, notes, responseNote, rating, comment) => A(demo.id, b, s, iso(addDays(today, days)), h * 60 + m, st, { notes, responseNote, rating: rating || null, comment: comment || null, createdAt: utc(Math.max(-days, 0) * 24 + 50) });
    // older visits: the demo customer is a regular with 9 completed visits, so his next booking is free (loyalty)
    [[1, 1, -95, 12], [2, 4, -86, 18], [1, 3, -77, 13], [3, 5, -68, 19], [1, 1, -59, 12], [2, 2, -52, 17], [1, 3, -45, 14]]
      .forEach(([b, s, d, h]) => D(b, s, d, h, 0, 'Completed', null, 'Thank you for visiting BARBERX.', d % 2 === 0 ? 5 : 4));
    D(1, 3, -24, 11, 0, 'Completed', 'Classic low fade', 'Thank you for visiting BARBERX.', 5, 'Clean fade, great service.');
    D(2, 4, -15, 16, 30, 'Completed', 'Clean skin fade', 'Your appointment was completed.');
    D(3, 2, -7, 13, 0, 'Cancelled', null, 'This appointment was cancelled.');
    const d4 = D(1, 1, 3, 12, 30, 'Confirmed', 'Low taper, please', 'Your appointment is confirmed. We look forward to seeing you.');
    const d5 = D(2, 3, 8, 17, 0, 'Pending', 'Please advise on style', null);

    // six weeks of shop life
    const r = rng(2026);
    const CM = ["Best fade I've had in Amman.", 'Very professional and on time.', 'Clean shop, great conversation, sharp result.', 'تجربة ممتازة والحلاق دقيق جداً', 'الموعد بوقته بالزبط، ما استنيت ولا دقيقة', 'أفضل تهذيب لحية عملته، أنصح فيه',
      'Took his time with the details. Will come back.', 'خدمة راقية ونظافة عالية', 'Great value for the price.', 'شغل نظيف وأسلوب محترم', 'Exactly the style I asked for.', 'Friendly and skilled — highly recommended.'];
    let pend = 0;
    for (let off = -42; off <= 10; off++) {
      const d = addDays(today, off), ds = iso(d);
      for (const b of db.barbers) {
        const h = db.hours[b.id][d.getDay()];
        let cur = h.open;
        while (cur < h.close) {
          const s = svc(b.serviceIds[Math.floor(r() * b.serviceIds.length)]), end = cur + s.durationMinutes;
          if (end > h.close) break;
          if (cur < h.be && end > h.bs) { cur = h.be; continue; }
          const p = off >= 0 ? .28 - off * .015 : .42;
          if (r() < p && !busy(b.id, ds, cur, end)) {
            const past = at(ds, end) <= now;
            let status = !past ? 'Confirmed' : (x => x < .88 ? 'Completed' : x < .94 ? 'Cancelled' : 'NoShow')(r());
            if (!past && b.id === 1 && at(ds, cur) > new Date(now.getTime() + 3 * 3600e3) && pend < 3) { status = 'Pending'; pend++; }
            const stars = status === 'Completed' && r() < .65 ? (r() < five[b.id] ? 5 : r() < .85 ? 4 : 3) : null;
            A(cust[Math.floor(Math.pow(r(), 1.5) * cust.length)].id, b.id, s.id, ds, cur, status, {
              rating: stars, comment: stars >= 4 && r() < .35 ? CM[Math.floor(r() * CM.length)] : null,
              responseNote: status === 'Confirmed' ? 'Confirmed — see you soon.' : null, createdAt: utc(Math.max(-off, 0) * 24 + 30),
            });
            cur = Math.ceil(end / 30) * 30;
          } else cur += 30;
        }
      }
    }
    const M = (a, from, body, hAgo, isRead) => db.msgs.push({ id: ++db.seq.msg, apptId: a.id, senderId: from, body, createdAt: utc(hAgo), isRead });
    M(d4, 6, 'Hello! Thank you for booking with BARBERX. How can I help you?', 26, true);
    M(d4, demo.id, 'Hi Ahmad, can we keep the top a bit longer this time?', 25, true);
    M(d4, 6, 'Of course — low taper on the sides and we keep the length on top. See you then 👍', 24, false);
    M(d5, demo.id, "Hi Omar, I'm open to a new style. Any suggestions?", 5, false);
    const N = (userId, type, titleAr, titleEn, bodyAr, bodyEn, hAgo, isRead = false) => db.notes.push({ id: ++db.seq.note, userId, type, titleAr, titleEn, bodyAr, bodyEn, isRead, createdAt: utc(hAgo) });
    N(demo.id, 'Welcome', 'أهلاً بك في BARBERX', 'Welcome to BARBERX', 'احجز موعدك الأول خلال ثوانٍ.', 'Book your first appointment in seconds.', 720, true);
    N(demo.id, 'Accepted', 'تم تأكيد موعدك', 'Your booking was accepted', `أحمد خالد أكّد موعد قصّة كلاسيكية يوم ${d4.date} الساعة 12:30`, `Ahmad Khaled confirmed your Classic Haircut on ${d4.date} at 12:30`, 26);
    N(demo.id, 'Message', 'رسالة جديدة من أحمد خالد', 'New message from Ahmad Khaled', 'Of course — low taper on the sides…', 'Of course — low taper on the sides…', 24);
    N(demo.id, 'Booked', 'تم إرسال طلبك', 'Request sent', `بانتظار موافقة عمر ناصر على قص الشعر واللحية يوم ${d5.date} الساعة 17:00`, `Waiting for Omar Naser to accept Hair & Beard on ${d5.date} at 17:00`, 6);
    N(6, 'Request', 'طلبات حجز جديدة', 'New booking requests', 'وافق أو اعتذر أو اقترح وقتاً آخر من صفحة المواعيد.', 'Accept, decline or suggest another time from your appointments page.', 3);
    N(7, 'Request', 'طلب حجز جديد', 'New booking request', `Demo Customer طلب قص الشعر واللحية يوم ${d5.date} الساعة 17:00`, `Demo Customer requested Hair & Beard on ${d5.date} at 17:00`, 6);
    N(o1.id, 'Welcome', 'لوحة الصالون جاهزة', 'Your salon dashboard is ready', 'تابع حلاقي ذا برونز روم وحجوزاتهم من لوحة التحكم.', "Follow The Bronze Room's barbers and bookings from the dashboard.", 48);
    return db;
  }

  let DB = null;
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('barberx-demo') : null;
  if (chan) chan.onmessage = () => { DB = null; changed(); };
  function load() {
    if (DB) return DB;
    const d = LS.get(DBKEY, null);
    DB = d && d.v === DBV ? d : seed();
    if (!d || d.v !== DBV) LS.set(DBKEY, DB);
    return DB;
  }
  const save = () => { LS.set(DBKEY, DB); if (chan) chan.postMessage(1); };

  const tok = u => 'demo.' + u.id + '.' + Math.random().toString(36).slice(2);
  const userFromToken = t => { if (!t || !t.startsWith('demo.')) return null; const id = +t.split('.')[1]; return load().users.find(u => u.id === id) || null; };

  function note(userId, type, titleAr, titleEn, bodyAr, bodyEn) {
    if (!userId) return;
    DB.notes.push({ id: ++DB.seq.note, userId, type, titleAr, titleEn, bodyAr, bodyEn, isRead: false, createdAt: new Date().toISOString() });
  }
  const svcOf = id => DB.services.find(s => s.id === id);
  const barberOf = id => DB.barbers.find(b => b.id === id);
  const salonOf = id => DB.salons.find(s => s.id === id);
  const active = a => a.status !== 'Cancelled' && a.status !== 'Declined';
  const rewardDue = uid => visitsOf(uid) % 10 === 9 && !DB.appts.some(a => a.customerId === uid && a.isReward && ['Pending', 'Confirmed'].includes(a.status));
  function notifyWaitlist(barberId, date, exceptId) {
    const x = barberOf(barberId);
    DB.waitlist.filter(w => w.barberId === barberId && w.date === date && !w.notifiedAt && w.customerId !== exceptId).forEach(w => {
      w.notifiedAt = new Date().toISOString();
      note(w.customerId, 'Waitlist', 'انفتح وقت عند حلاقك!', 'A time just opened up!', `صار في وقت فاضي عند ${x.nameAr} يوم ${date}. احجزه قبل ما يروح.`, `${x.nameEn} has a free time on ${date}. Book it before it's gone.`);
    });
  }
  const visitsOf = uid => DB.appts.filter(a => a.customerId === uid && a.status === 'Completed').length;

  function userDto(u) {
    const b = DB.barbers.find(x => x.userId === u.id);
    const salonId = b ? b.salonId : (DB.salons.find(s => s.ownerId === u.id) || {}).id || null;
    return { id: u.id, fullName: u.fullName, email: u.email, phone: u.phone, role: u.role, language: u.language, barberId: b ? b.id : null,
      unreadNotifications: DB.notes.filter(n => n.userId === u.id && !n.isRead).length, visits: visitsOf(u.id), salonId, rewardAvailable: u.role === 'Customer' && rewardDue(u.id) };
  }
  function apptDto(a, withCustomer) {
    const b = barberOf(a.barberId), s = svcOf(a.serviceId), sal = salonOf(b.salonId) || {}, c = DB.users.find(u => u.id === a.customerId) || {};
    const startsAt = at(a.date, a.start);
    return {
      id: a.id, barberId: a.barberId, barberNameAr: b.nameAr, barberNameEn: b.nameEn, serviceId: a.serviceId, serviceNameAr: s.nameAr, serviceNameEn: s.nameEn,
      date: a.date, time: hm(a.start), endTime: hm(a.start + a.dur), durationMinutes: a.dur, price: a.price, status: a.status,
      canCancel: ['Confirmed', 'Pending'].includes(a.status) && startsAt - new Date() >= OPT.cancelHours * 3600e3,
      canReview: a.status === 'Completed' && !a.rating, rating: a.rating, notes: a.notes,
      customerName: withCustomer ? c.fullName : null, customerPhone: withCustomer ? c.phone : null, customerVisits: withCustomer ? visitsOf(a.customerId) : null,
      suggestedTime: a.suggested != null ? hm(a.suggested) : null, responseNote: a.responseNote,
      salonNameAr: sal.nameAr || null, salonNameEn: sal.nameEn || null, cityAr: sal.cityAr || null, cityEn: sal.cityEn || null, createdAt: a.createdAt, isReward: !!a.isReward,
    };
  }
  function ratingOf(bid) {
    const r = DB.appts.filter(a => a.barberId === bid && a.rating);
    return { rating: r.length ? Math.round(r.reduce((x, a) => x + a.rating, 0) / r.length * 10) / 10 : 0, reviewsCount: r.length };
  }
  function barberDto(b, uid) {
    const sal = salonOf(b.salonId) || {}, offered = b.serviceIds.map(svcOf).filter(s => s && s.isActive);
    const h = DB.hours[b.id];
    return { id: b.id, nameAr: b.nameAr, nameEn: b.nameEn, specialtyAr: b.specialtyAr, specialtyEn: b.specialtyEn, yearsExperience: b.yearsExperience,
      avatarColor: b.avatarColor, hairStyle: 0, photoUrl: b.photoUrl, ...ratingOf(b.id), isFavorite: false, isActive: b.isActive, next: nextFree(b.id, 30, uid),
      week: h.map((x, d) => x && { day: d, open: hm(x.open), close: hm(x.close) }).filter(Boolean),
      salonId: b.salonId, salonNameAr: sal.nameAr, salonNameEn: sal.nameEn, cityAr: sal.cityAr, cityEn: sal.cityEn, bioAr: b.bioAr, bioEn: b.bioEn,
      serviceIds: offered.map(s => s.id), minPrice: offered.length ? Math.min(...offered.map(s => s.price)) : null };
  }

  /* slot engine — same rules as SlotCalculator.cs */
  function day(bid, date, dur, uid, ignoreId) {
    const d = parseIso(date), h = DB.hours[bid] && DB.hours[bid][d.getDay()];
    if (!h) return { date, isOff: true, open: null, close: null, slots: [] };
    const blocks = DB.appts.filter(a => a.barberId === bid && a.date === date && active(a) && a.id !== ignoreId)
      .map(a => ({ s: a.start, e: a.start + a.dur, st: a.customerId === uid ? 'mine' : 'taken' }));
    if (h.bs != null) blocks.push({ s: h.bs, e: h.be, st: 'break' });
    const now = new Date(), notBefore = date === todayIso() ? now.getHours() * 60 + now.getMinutes() + OPT.lead : (date < todayIso() ? 99999 : -1);
    const slots = [];
    for (let m = h.open; m + dur <= h.close; m += OPT.step) {
      if (m < notBefore) continue;
      let st = null;
      for (const b of blocks) if (m < b.e && m + dur > b.s) { if (b.st === 'mine') { st = 'mine'; break; } st = st || b.st; }
      slots.push({ time: hm(m), state: st || 'free' });
    }
    return { date, isOff: false, open: hm(h.open), close: hm(h.close), slots };
  }
  function nextFree(bid, dur, uid) {
    const t = new Date();
    for (let i = 0; i < 14; i++) { const ds = iso(addDays(t, i)), f = day(bid, ds, dur, uid).slots.find(s => s.state === 'free'); if (f) return { date: ds, time: f.time }; }
    return null;
  }

  function me(user) { if (!user) fail(401, 'unauthorized', 'Please sign in'); return user; }
  function myBarber(user) { const b = DB.barbers.find(x => x.userId === me(user).id); if (!b) fail(403, 'not_barber'); return b; }
  function mySalon(user) { const s = DB.salons.find(x => x.ownerId === me(user).id); if (!s) fail(403, 'not_owner'); return s; }
  const sum7 = list => Array.from({ length: 7 }, (_, i) => { const d = iso(addDays(new Date(), i - 6)); return { date: d, amount: list.filter(a => a.date === d).reduce((x, a) => x + a.price, 0) }; });

  const routes = [
    ['POST', /^\/api\/auth\/login$/, (u, b) => {
      const x = DB.users.find(v => v.email === String(b.email || '').trim().toLowerCase() && v.password === b.password);
      if (!x) fail(401, 'invalid_credentials', 'Email or password is incorrect');
      return { token: tok(x), user: userDto(x) };
    }],
    ['POST', /^\/api\/auth\/register$/, (u, b) => {
      const email = String(b.email || '').trim().toLowerCase();
      if (!b.fullName || b.fullName.trim().length < 2) fail(400, 'validation', 'Full name is required');
      if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'validation', 'Email is not valid');
      if (!b.password || b.password.length < 6) fail(400, 'validation', 'Password must be at least 6 characters');
      if (DB.users.some(v => v.email === email)) fail(409, 'email_taken', 'This email is already registered');
      const type = b.accountType || 'customer';
      let salon = null;
      if (type === 'barber') { salon = DB.salons.find(s => s.id === +b.salonId && s.isActive); if (!salon) fail(400, 'salon_required', 'Choose the salon you work in'); }
      if (type === 'owner' && (!b.salonName || !b.city)) fail(400, 'salon_details_required', 'Salon name and city are required');
      const x = { id: ++DB.seq.user, fullName: b.fullName.trim(), email, password: b.password, role: type === 'barber' ? 'Barber' : type === 'owner' ? 'SalonOwner' : 'Customer', phone: b.phone || null, language: 'en' };
      DB.users.push(x);
      if (type === 'owner') DB.salons.push({ id: ++DB.seq.salon, nameEn: b.salonName.trim(), nameAr: b.salonName.trim(), cityEn: b.city.trim(), cityAr: b.city.trim(), addressEn: null, addressAr: null, phone: x.phone, ownerId: x.id, foundedYear: new Date().getFullYear(), isActive: true });
      if (type === 'barber') {
        const id = Math.max(...DB.barbers.map(v => v.id)) + 1;
        DB.barbers.push({ id, userId: x.id, salonId: salon.id, nameEn: x.fullName, nameAr: x.fullName, specialtyEn: b.specialty || '', specialtyAr: b.specialty || '', bioEn: null, bioAr: null,
          yearsExperience: +b.yearsExperience || 0, avatarColor: '#a66c35', photoUrl: null, isActive: false, serviceIds: DB.services.map(s => s.id) });
        DB.hours[id] = [0, 1, 2, 3, 4, 5, 6].map(d => ({ open: (d === 5 ? 14 : 10) * 60, close: 22 * 60, bs: 15 * 60, be: 16 * 60 }));
        [1, salon.ownerId].forEach(a => note(a, 'Approval', 'حلاق جديد بانتظار الموافقة', 'New barber waiting for approval',
          `${x.fullName} انضم إلى ${salon.nameAr} كحلاق. فعّله من لوحة التحكم.`, `${x.fullName} joined ${salon.nameEn} as a barber. Approve them from the dashboard.`));
      }
      note(x.id, 'Welcome', 'أهلاً بك في BARBERX', 'Welcome to BARBERX', 'احجز موعدك الأول خلال ثوانٍ.', 'Book your first appointment in seconds.');
      save();
      return { token: tok(x), user: userDto(x) };
    }],
    ['GET', /^\/api\/auth\/me$/, u => userDto(me(u))],
    ['GET', /^\/api\/services$/, () => DB.services.filter(s => s.isActive)],
    ['GET', /^\/api\/salons$/, () => DB.salons.filter(s => s.isActive).map(s => ({ ...s, barbersCount: DB.barbers.filter(b => b.salonId === s.id && b.isActive).length }))],
    ['GET', /^\/api\/barbers$/, (u, b, q) => DB.barbers.filter(x => x.isActive && (!+q.serviceId || x.serviceIds.includes(+q.serviceId))).map(x => barberDto(x, u && u.id))],
    ['GET', /^\/api\/auth\/config$/, () => ({ googleClientId: null })],
    ['GET', /^\/api\/barbers\/(\d+)$/, (u, b, q, m) => {
      const x = barberOf(+m[1]); if (!x || !x.isActive) fail(404, 'barber_not_found');
      const rv = DB.appts.filter(a => a.barberId === x.id && a.rating).sort((p, q2) => (q2.date + hm(q2.start)).localeCompare(p.date + hm(p.start)));
      const short = n => { const p = String(n || '').split(' ').filter(Boolean); return p.length > 1 ? `${p[0]} ${p[1][0]}.` : n; };
      return {
        barber: barberDto(x, u && u.id),
        reviews: rv.slice(0, 30).map(a => { const s = svcOf(a.serviceId); return { id: a.id, rating: a.rating, comment: a.comment || null, customerName: short((DB.users.find(v => v.id === a.customerId) || {}).fullName), serviceNameAr: s.nameAr, serviceNameEn: s.nameEn, createdAt: a.reviewAt || at(a.date, a.start + a.dur + 120).toISOString() }; }),
        breakdown: [5, 4, 3, 2, 1].map(n => rv.filter(a => a.rating === n).length),
        photos: DB.photos.filter(p => p.barberId === x.id).sort((p, q2) => q2.id - p.id).map(({ id, url, caption }) => ({ id, url, caption })),
        completedVisits: DB.appts.filter(a => a.barberId === x.id && a.status === 'Completed').length,
      };
    }],
    ['GET', /^\/api\/waitlist\/mine$/, u => {
      u = me(u); const t = todayIso();
      return DB.waitlist.filter(w => w.customerId === u.id && w.date >= t).sort((p, q2) => p.date.localeCompare(q2.date)).map(w => { const x = barberOf(w.barberId), s = svcOf(w.serviceId);
        return { id: w.id, barberId: w.barberId, barberNameAr: x.nameAr, barberNameEn: x.nameEn, serviceId: w.serviceId, serviceNameAr: s.nameAr, serviceNameEn: s.nameEn, date: w.date, notified: !!w.notifiedAt }; });
    }],
    ['POST', /^\/api\/waitlist$/, (u, b) => {
      u = me(u); if (u.role !== 'Customer') fail(403, 'forbidden');
      if (!b.date || b.date < todayIso()) fail(400, 'past_date', 'Date is in the past');
      const x = barberOf(+b.barberId), s = svcOf(+b.serviceId); if (!x || !s) fail(404, 'barber_not_found');
      let w = DB.waitlist.find(v => v.customerId === u.id && v.barberId === x.id && v.date === b.date);
      if (!w) { w = { id: ++DB.seq.wait, customerId: u.id, barberId: x.id, serviceId: s.id, date: b.date, createdAt: new Date().toISOString(), notifiedAt: null }; DB.waitlist.push(w); }
      else { w.serviceId = s.id; w.notifiedAt = null; }
      save(); return { id: w.id, barberId: x.id, barberNameAr: x.nameAr, barberNameEn: x.nameEn, serviceId: s.id, serviceNameAr: s.nameAr, serviceNameEn: s.nameEn, date: w.date, notified: false };
    }],
    ['DELETE', /^\/api\/waitlist\/(\d+)$/, (u, b, q, m) => { u = me(u); DB.waitlist = DB.waitlist.filter(w => !(w.id === +m[1] && w.customerId === u.id)); save(); return null; }],
    ['POST', /^\/api\/barber-panel\/photos$/, (u, b) => {
      const x = myBarber(u);
      if (DB.photos.filter(p => p.barberId === x.id).length >= 12) fail(409, 'too_many_photos', 'Up to 12 photos');
      if (!/^data:image\//.test(b.dataUrl || '')) fail(400, 'bad_image', 'Upload a JPEG, PNG or WebP image');
      const p = { id: ++DB.seq.photo, barberId: x.id, url: b.dataUrl, caption: (b.caption || '').trim().slice(0, 120) || null };
      DB.photos.push(p); save(); return { id: p.id, url: p.url, caption: p.caption };
    }],
    ['DELETE', /^\/api\/barber-panel\/photos\/(\d+)$/, (u, b, q, m) => { const x = myBarber(u); DB.photos = DB.photos.filter(p => !(p.id === +m[1] && p.barberId === x.id)); save(); return null; }],
    ['POST', /^\/api\/barber-panel\/avatar$/, (u, b) => { const x = myBarber(u); if (!/^data:image\//.test(b.dataUrl || '')) fail(400, 'bad_image'); x.photoUrl = b.dataUrl; save(); return { photoUrl: x.photoUrl }; }],
    ['GET', /^\/api\/admin\/services$/, u => { if (me(u).role !== 'Admin') fail(403, 'forbidden'); return DB.services; }],
    ['POST', /^\/api\/admin\/services$/, (u, b) => {
      if (me(u).role !== 'Admin') fail(403, 'forbidden'); svcCheck(b);
      const s = { id: Math.max(0, ...DB.services.map(v => v.id)) + 1, icon: b.icon || 'scissors', isActive: b.isActive !== false, nameAr: b.nameAr.trim(), nameEn: b.nameEn.trim(), descriptionAr: b.descriptionAr || null, descriptionEn: b.descriptionEn || null, durationMinutes: +b.durationMinutes, price: +b.price };
      DB.services.push(s); save(); return s;
    }],
    ['PUT', /^\/api\/admin\/services\/(\d+)$/, (u, b, q, m) => {
      if (me(u).role !== 'Admin') fail(403, 'forbidden'); svcCheck(b);
      const s = svcOf(+m[1]); if (!s) fail(404, 'service_not_found');
      Object.assign(s, { nameAr: b.nameAr.trim(), nameEn: b.nameEn.trim(), descriptionAr: b.descriptionAr || null, descriptionEn: b.descriptionEn || null, durationMinutes: +b.durationMinutes, price: +b.price, icon: b.icon || s.icon, isActive: b.isActive !== false });
      save(); return s;
    }],
    ['GET', /^\/api\/barbers\/(\d+)\/slots$/, (u, b, q, m) => {
      const x = barberOf(+m[1]); if (!x || !x.isActive) fail(404, 'barber_not_found');
      const s = svcOf(+q.serviceId); return day(x.id, q.date, s ? s.durationMinutes : 30, u && u.id);
    }],
    ['POST', /^\/api\/appointments$/, (u, b) => {
      u = me(u);
      const x = barberOf(+b.barberId), s = svcOf(+b.serviceId);
      if (!x || !x.isActive) fail(404, 'barber_not_found', 'Barber not found');
      if (!s || !x.serviceIds.includes(s.id)) fail(400, 'service_not_offered', 'This barber does not offer this service');
      if (b.date > iso(addDays(new Date(), OPT.maxDays))) fail(400, 'too_far', 'Date is too far ahead');
      const sl = day(x.id, b.date, s.durationMinutes, u.id).slots.find(v => v.time === b.time);
      if (!sl || sl.state !== 'free') fail(409, 'slot_taken', 'This time is no longer available');
      const start = toMin(b.time);
      if (DB.appts.some(a => a.customerId === u.id && ['Confirmed', 'Pending'].includes(a.status) && a.date === b.date && a.start < start + s.durationMinutes && a.start + a.dur > start))
        fail(409, 'overlap_own', 'You already have an appointment at this time');
      const reward = rewardDue(u.id);
      const a = { id: ++DB.seq.appt, customerId: u.id, barberId: x.id, serviceId: s.id, date: b.date, start, dur: s.durationMinutes, price: reward ? 0 : s.price, status: 'Pending', isReward: reward,
        notes: (b.notes || '').trim() || null, responseNote: null, suggested: null, rating: null, createdAt: new Date().toISOString() };
      DB.appts.push(a);
      DB.waitlist = DB.waitlist.filter(w => !(w.customerId === u.id && w.barberId === x.id && w.date === b.date));
      if (reward) note(u.id, 'Reward', 'زيارتك العاشرة مجانية 🎁', 'Your 10th visit is on us 🎁', 'شكراً لولائك! هذا الحجز مجاني.', 'Thanks for your loyalty! This booking is free.');
      note(x.userId, 'Request', 'طلب حجز جديد', 'New booking request', `${u.fullName} طلب ${s.nameAr} يوم ${a.date} الساعة ${b.time}`, `${u.fullName} requested ${s.nameEn} on ${a.date} at ${b.time}`);
      note(u.id, 'Booked', 'تم إرسال طلبك', 'Request sent', `بانتظار موافقة ${x.nameAr} على ${s.nameAr} يوم ${a.date} الساعة ${b.time}`, `Waiting for ${x.nameEn} to accept ${s.nameEn} on ${a.date} at ${b.time}`);
      save(); return apptDto(a);
    }],
    ['GET', /^\/api\/appointments\/mine$/, (u, b, q) => {
      u = me(u); const now = new Date();
      let list = DB.appts.filter(a => a.customerId === u.id);
      const live = a => at(a.date, a.start + a.dur) > now && ['Confirmed', 'Pending'].includes(a.status);
      if (q.scope === 'upcoming') list = list.filter(live); else if (q.scope === 'past') list = list.filter(a => !live(a));
      return list.sort((x, y) => (y.date + hm(y.start)).localeCompare(x.date + hm(x.start))).slice(0, 100).map(a => apptDto(a));
    }],
    ['POST', /^\/api\/appointments\/(\d+)\/cancel$/, (u, b, q, m) => {
      u = me(u); const a = DB.appts.find(x => x.id === +m[1]);
      if (!a) fail(404, 'appointment_not_found'); if (a.customerId !== u.id && u.role !== 'Admin') fail(403, 'not_yours');
      if (!['Confirmed', 'Pending'].includes(a.status)) fail(409, 'not_cancellable', 'Appointment is not active');
      if (u.role !== 'Admin' && at(a.date, a.start) - new Date() < OPT.cancelHours * 3600e3) fail(409, 'too_late_to_cancel', `Cancel at least ${OPT.cancelHours} hours before`);
      a.status = 'Cancelled'; a.suggested = null;
      const s = svcOf(a.serviceId), x = barberOf(a.barberId);
      note(a.customerId, 'Cancelled', 'تم إلغاء موعدك', 'Appointment cancelled', `ألغي موعد ${s.nameAr} الساعة ${hm(a.start)}`, `Your ${s.nameEn} at ${hm(a.start)} was cancelled`);
      notifyWaitlist(a.barberId, a.date, a.customerId);
      note(x.userId, 'Cancelled', 'تم إلغاء حجز', 'Booking cancelled', `ألغي موعد ${s.nameAr} يوم ${a.date} الساعة ${hm(a.start)}`, `${s.nameEn} on ${a.date} at ${hm(a.start)} was cancelled`);
      save(); return apptDto(a);
    }],
    ['POST', /^\/api\/appointments\/(\d+)\/suggestion$/, (u, b, q, m) => {
      u = me(u); const a = DB.appts.find(x => x.id === +m[1] && x.customerId === u.id);
      if (!a) fail(404, 'appointment_not_found'); if (a.status !== 'Pending' || a.suggested == null) fail(409, 'no_suggestion', 'There is no suggestion to answer');
      const x = barberOf(a.barberId), s = svcOf(a.serviceId);
      if (b.accept) {
        const sl = day(a.barberId, a.date, a.dur, u.id, a.id).slots.find(v => v.time === hm(a.suggested));
        if (!sl || sl.state !== 'free') fail(409, 'slot_taken', 'That time was just taken');
        a.start = a.suggested; a.status = 'Confirmed';
      } else { a.status = 'Cancelled'; notifyWaitlist(a.barberId, a.date, a.customerId); }
      a.suggested = null;
      note(x.userId, b.accept ? 'Accepted' : 'Declined', b.accept ? 'الزبون وافق على الوقت المقترح' : 'الزبون رفض الوقت المقترح', b.accept ? 'Customer accepted your time' : 'Customer declined your time', `${s.nameAr} ${a.date} ${hm(a.start)}`, `${s.nameEn} ${a.date} ${hm(a.start)}`);
      save(); return apptDto(a);
    }],
    ['POST', /^\/api\/appointments\/(\d+)\/review$/, (u, b, q, m) => {
      u = me(u); const a = DB.appts.find(x => x.id === +m[1] && x.customerId === u.id);
      if (!a) fail(404, 'appointment_not_found'); if (a.status !== 'Completed') fail(409, 'not_completed', 'You can rate only completed visits');
      if (a.rating) fail(409, 'already_reviewed', 'Already rated');
      a.rating = Math.max(1, Math.min(5, +b.rating || 5)); a.comment = String(b.comment || '').trim().slice(0, 500) || null; a.reviewAt = new Date().toISOString(); save(); return apptDto(a);
    }],
    ['GET', /^\/api\/appointments\/(\d+)\/messages$/, (u, b, q, m) => {
      u = me(u); const a = access(u, +m[1]);
      let dirty = false;
      DB.msgs.forEach(x => { if (x.apptId === a.id && x.senderId !== u.id && !x.isRead) { x.isRead = true; dirty = true; } });
      if (dirty) save();
      return DB.msgs.filter(x => x.apptId === a.id).sort((x, y) => x.createdAt.localeCompare(y.createdAt))
        .map(x => ({ id: x.id, mine: x.senderId === u.id, senderName: (DB.users.find(v => v.id === x.senderId) || {}).fullName, body: x.body, createdAt: x.createdAt }));
    }],
    ['POST', /^\/api\/appointments\/(\d+)\/messages$/, (u, b, q, m) => {
      u = me(u); const a = access(u, +m[1]);
      const body = String(b.body || '').trim(); if (!body) fail(400, 'validation', 'Message is empty');
      const x = { id: ++DB.seq.msg, apptId: a.id, senderId: u.id, body: body.slice(0, 1000), createdAt: new Date().toISOString(), isRead: false };
      DB.msgs.push(x);
      const other = a.customerId === u.id ? barberOf(a.barberId).userId : a.customerId;
      const short = body.length > 80 ? body.slice(0, 80) + '…' : body;
      note(other, 'Message', `رسالة جديدة من ${u.fullName}`, `New message from ${u.fullName}`, short, short);
      save(); return { id: x.id, mine: true, senderName: u.fullName, body: x.body, createdAt: x.createdAt };
    }],
    ['GET', /^\/api\/conversations$/, u => {
      u = me(u);
      const mine = DB.appts.filter(a => a.customerId === u.id || barberOf(a.barberId).userId === u.id);
      return mine.map(a => {
        const ms = DB.msgs.filter(x => x.apptId === a.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt)), x = barberOf(a.barberId), s = svcOf(a.serviceId);
        const other = a.customerId === u.id ? x.nameEn : (DB.users.find(v => v.id === a.customerId) || {}).fullName;
        return { appointmentId: a.id, otherName: other, serviceNameAr: s.nameAr, serviceNameEn: s.nameEn, barberNameAr: x.nameAr, barberNameEn: x.nameEn,
          date: a.date, time: hm(a.start), status: a.status, lastMessage: ms[0] ? ms[0].body : null, lastAt: ms[0] ? ms[0].createdAt : null,
          unread: ms.filter(v => v.senderId !== u.id && !v.isRead).length, _k: a.date + hm(a.start) };
      }).filter(c => c.lastMessage || ['Pending', 'Confirmed'].includes(c.status))
        .sort((p, q2) => (q2.lastAt || '').localeCompare(p.lastAt || '') || q2._k.localeCompare(p._k)).slice(0, 60).map(({ _k, ...c }) => c);
    }],
    ['GET', /^\/api\/notifications$/, u => DB.notes.filter(n => n.userId === me(u).id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 40)],
    ['POST', /^\/api\/notifications\/(\d+)\/read$/, (u, b, q, m) => { const n = DB.notes.find(x => x.id === +m[1] && x.userId === me(u).id); if (n) { n.isRead = true; save(); } return null; }],
    ['POST', /^\/api\/notifications\/read-all$/, u => { DB.notes.forEach(n => { if (n.userId === me(u).id) n.isRead = true; }); save(); return null; }],

    // ---- barber panel ----
    ['GET', /^\/api\/barber-panel\/appointments$/, u => {
      const x = myBarber(u), from = iso(addDays(new Date(), -60));
      return DB.appts.filter(a => a.barberId === x.id && a.date >= from).sort((p, q) => (q.date + hm(q.start)).localeCompare(p.date + hm(p.start))).slice(0, 200).map(a => apptDto(a, true));
    }],
    ['GET', /^\/api\/barber-panel\/summary$/, u => {
      const x = myBarber(u), t = todayIso(), wk = iso(addDays(new Date(), -6)), mine = DB.appts.filter(a => a.barberId === x.id);
      const todays = mine.filter(a => a.date === t && active(a));
      return { todayCount: todays.length, todayRevenue: todays.filter(a => a.status !== 'NoShow').reduce((s, a) => s + a.price, 0),
        weekCompleted: mine.filter(a => a.status === 'Completed' && a.date >= wk).length, ...ratingOf(x.id),
        pendingCount: mine.filter(a => a.status === 'Pending' && at(a.date, a.start) > new Date()).length, approved: x.isActive,
        earnings7: sum7(mine.filter(a => a.status === 'Completed')) };
    }],
    ['PATCH', /^\/api\/barber-panel\/appointments\/(\d+)\/respond$/, (u, b, q, m) => {
      const x = myBarber(u), a = DB.appts.find(v => v.id === +m[1] && v.barberId === x.id);
      if (!a) fail(404, 'appointment_not_found'); if (a.status !== 'Pending') fail(409, 'not_pending', 'This request was already answered');
      a.responseNote = (b.note || '').trim() || null;
      const when = `${a.date} ${hm(a.start)}`;
      if (b.action === 'accept') {
        a.status = 'Confirmed'; a.suggested = null;
        a.responseNote = a.responseNote || 'Your appointment is confirmed. See you soon!';
        note(a.customerId, 'Accepted', 'الحلاق وافق على حجزك', 'Your booking was accepted', `${x.nameAr} أكّد موعدك ${when}`, `${x.nameEn} confirmed your appointment on ${when}`);
      } else if (b.action === 'decline') {
        a.status = 'Declined'; a.suggested = null; notifyWaitlist(a.barberId, a.date, a.customerId);
        a.responseNote = a.responseNote || 'Sorry, this time is not available. Please choose another slot.';
        note(a.customerId, 'Declined', 'الحلاق اعتذر عن الموعد', 'Your request was declined', `${x.nameAr} لا يستطيع موعد ${when}. جرّب وقتاً آخر.`, `${x.nameEn} can't make ${when}. Please pick another time.`);
      } else {
        if (!/^\d\d:\d\d$/.test(b.time || '')) fail(400, 'bad_time', 'Pick a time to suggest');
        const sl = day(x.id, a.date, a.dur, a.customerId, a.id).slots.find(v => v.time === b.time);
        if (toMin(b.time) === a.start) fail(400, 'same_time', 'Suggest a different time');
        if (!sl || sl.state !== 'free') fail(409, 'slot_taken', 'That time is not available');
        a.suggested = toMin(b.time);
        a.responseNote = a.responseNote || 'I can offer you another time. Please confirm.';
        note(a.customerId, 'Suggested', 'الحلاق اقترح وقتاً آخر', 'The barber suggested another time', `${x.nameAr} يقترح الساعة ${b.time} بدل ${hm(a.start)}`, `${x.nameEn} suggests ${b.time} instead of ${hm(a.start)}`);
      }
      save(); return apptDto(a, true);
    }],
    ['PATCH', /^\/api\/barber-panel\/appointments\/(\d+)\/status$/, (u, b, q, m) => {
      const x = myBarber(u), a = DB.appts.find(v => v.id === +m[1] && v.barberId === x.id);
      if (!a) fail(404, 'appointment_not_found'); if (!['Completed', 'NoShow'].includes(b.status)) fail(400, 'bad_status');
      if (a.status !== 'Confirmed') fail(409, 'not_active', 'Appointment is not active');
      if (at(a.date, a.start) > new Date()) fail(409, 'not_started', 'This appointment has not started yet');
      a.status = b.status;
      if (b.status === 'Completed') note(a.customerId, 'Completed', 'نعيماً! قيّم زيارتك', 'Looking sharp! Rate your visit', `كيف كانت تجربتك عند ${x.nameAr}؟`, `How was your visit with ${x.nameEn}?`);
      save(); return apptDto(a, true);
    }],
    ['GET', /^\/api\/barber-panel\/profile$/, u => { const x = myBarber(u); return { specialtyAr: x.specialtyAr, specialtyEn: x.specialtyEn, bioAr: x.bioAr, bioEn: x.bioEn, serviceIds: x.serviceIds.slice() }; }],
    ['PUT', /^\/api\/barber-panel\/profile$/, (u, b) => {
      const x = myBarber(u), ids = (b.serviceIds || []).map(Number).filter(id => svcOf(id));
      if (!ids.length) fail(400, 'services_required', 'Choose at least one service');
      Object.assign(x, { specialtyAr: b.specialtyAr || '', specialtyEn: b.specialtyEn || '', bioAr: b.bioAr || null, bioEn: b.bioEn || null, serviceIds: ids });
      save(); return null;
    }],
    ['GET', /^\/api\/barber-panel\/hours$/, u => {
      const x = myBarber(u);
      return DB.hours[x.id].map((h, d) => h ? { day: d, off: false, open: hm(h.open), close: hm(h.close), breakStart: h.bs != null ? hm(h.bs) : null, breakEnd: h.be != null ? hm(h.be) : null }
        : { day: d, off: true, open: null, close: null, breakStart: null, breakEnd: null });
    }],
    ['PUT', /^\/api\/barber-panel\/hours$/, (u, b) => {
      const x = myBarber(u);
      DB.hours[x.id] = [0, 1, 2, 3, 4, 5, 6].map(d => {
        const r = (b || []).find(v => v.day === d); if (!r || r.off) return null;
        const o = toMin(r.open), c = toMin(r.close); if (!(c > o)) fail(400, 'bad_hours', 'Closing time must be after opening time');
        let bs = r.breakStart ? toMin(r.breakStart) : null, be = r.breakEnd ? toMin(r.breakEnd) : null;
        if (bs == null || be == null || be <= bs || bs < o || be > c) { bs = null; be = null; }
        return { open: o, close: c, bs, be };
      });
      save(); return null;
    }],

    // ---- salon owner ----
    ['GET', /^\/api\/owner\/dashboard$/, u => {
      const s = mySalon(u), ids = DB.barbers.filter(b => b.salonId === s.id).map(b => b.id), mine = DB.appts.filter(a => ids.includes(a.barberId));
      const t = todayIso(), now = new Date(), month = t.slice(0, 8) + '01', from30 = iso(addDays(now, -29));
      return {
        salon: { ...s, barbersCount: DB.barbers.filter(b => b.salonId === s.id && b.isActive).length },
        todayCount: mine.filter(a => a.date === t && active(a)).length,
        pendingCount: mine.filter(a => a.status === 'Pending' && at(a.date, a.start) > now).length,
        revenueMonth: mine.filter(a => a.status === 'Completed' && a.date >= month).reduce((x, a) => x + a.price, 0),
        customers: new Set(mine.map(a => a.customerId)).size,
        revenue7: sum7(mine.filter(a => a.status === 'Completed')),
        barbers: DB.barbers.filter(b => b.salonId === s.id).map(b => ({ id: b.id, nameAr: b.nameAr, nameEn: b.nameEn, photoUrl: b.photoUrl, avatarColor: b.avatarColor, isActive: b.isActive,
          completed30: mine.filter(a => a.barberId === b.id && a.status === 'Completed' && a.date >= from30).length,
          upcoming: mine.filter(a => a.barberId === b.id && ['Confirmed', 'Pending'].includes(a.status) && at(a.date, a.start) > now).length,
          rating: ratingOf(b.id).rating, email: (DB.users.find(x => x.id === b.userId) || {}).email || '' })),
        upcoming: mine.filter(a => a.date >= t && ['Confirmed', 'Pending'].includes(a.status)).sort((p, q) => (p.date + hm(p.start)).localeCompare(q.date + hm(q.start))).slice(0, 25).map(a => apptDto(a, true)),
      };
    }],
    ['PATCH', /^\/api\/owner\/barbers\/(\d+)\/active$/, (u, b, q, m) => {
      const s = mySalon(u), x = DB.barbers.find(v => v.id === +m[1] && v.salonId === s.id); if (!x) fail(404, 'barber_not_found');
      if (!x.isActive && b.isActive) note(x.userId, 'Approval', 'تم تفعيل حسابك', 'Your profile is live', `وافق ${s.nameAr} على انضمامك. الزبائن يستطيعون الحجز عندك الآن.`, `${s.nameEn} approved you. Customers can now book with you.`);
      x.isActive = !!b.isActive; save(); return null;
    }],

    // ---- admin ----
    ['GET', /^\/api\/admin\/stats$/, u => {
      if (me(u).role !== 'Admin') fail(403, 'forbidden');
      const t = todayIso(), now = new Date(), month = t.slice(0, 8) + '01';
      return { customers: DB.users.filter(x => x.role === 'Customer').length, appointmentsToday: DB.appts.filter(a => a.date === t && active(a)).length,
        upcoming: DB.appts.filter(a => a.status === 'Confirmed' && at(a.date, a.start) > now).length,
        revenueMonth: DB.appts.filter(a => a.status === 'Completed' && a.date >= month).reduce((x, a) => x + a.price, 0), noShowRate: 0,
        revenue7: sum7(DB.appts.filter(a => a.status === 'Completed')), topServices: [], barbers: [] };
    }],
    ['GET', /^\/api\/admin\/barbers$/, u => {
      if (me(u).role !== 'Admin') fail(403, 'forbidden');
      return DB.barbers.map(b => ({ id: b.id, nameAr: b.nameAr, nameEn: b.nameEn, photoUrl: b.photoUrl, avatarColor: b.avatarColor, isActive: b.isActive,
        completed30: DB.appts.filter(a => a.barberId === b.id && a.status === 'Completed').length, upcoming: DB.appts.filter(a => a.barberId === b.id && ['Confirmed', 'Pending'].includes(a.status)).length,
        rating: ratingOf(b.id).rating, email: (DB.users.find(x => x.id === b.userId) || {}).email || '' }));
    }],
    ['PATCH', /^\/api\/admin\/barbers\/(\d+)\/active$/, (u, b, q, m) => {
      if (me(u).role !== 'Admin') fail(403, 'forbidden');
      const x = barberOf(+m[1]); if (!x) fail(404, 'barber_not_found'); x.isActive = !!b.isActive; save(); return null;
    }],
  ];
  function svcCheck(b) {
    if (!b.nameAr || !b.nameEn) fail(400, 'validation', 'Name is required');
    if (!(+b.durationMinutes >= 5 && +b.durationMinutes <= 240)) fail(400, 'validation', 'Duration must be 5–240 minutes');
    if (!(+b.price >= 0 && +b.price <= 999)) fail(400, 'validation', 'Price must be 0–999');
  }
  function access(u, id) {
    const a = DB.appts.find(x => x.id === id); if (!a) fail(404, 'appointment_not_found');
    if (a.customerId === u.id || barberOf(a.barberId).userId === u.id || u.role === 'Admin') return a;
    fail(403, 'not_yours');
  }

  async function demoCall(method, path, body) {
    load();
    const [p, qs] = path.split('?');
    const q = Object.fromEntries(new URLSearchParams(qs || ''));
    const user = userFromToken(token);
    for (const [m, re, fn] of routes) {
      const mt = m === method && p.match(re);
      if (mt) { await new Promise(r => setTimeout(r, 60)); const out = fn(user, body || {}, q, mt); return out == null ? null : JSON.parse(JSON.stringify(out)); }
    }
    fail(404, 'not_found', 'Route not found');
  }

  /* ===================================================== live backend ===================================================== */
  async function liveCall(method, path, body) {
    const res = await fetch(path, {
      method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body == null ? undefined : JSON.stringify(body),
    });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 401 && token && !path.startsWith('/api/auth/')) { setToken(null); }
      const errs = data && data.errors ? Object.values(data.errors).flat().join(' ') : null;
      throw new ApiError(res.status, (data && data.code) || (res.status === 429 ? 'rate_limited' : 'error'), errs || (data && (data.detail || data.title)) || res.statusText);
    }
    return data;
  }

  function setToken(t) { token = t; if (t) LS.set(TOKEN, t); else LS.del(TOKEN); startHub(); }

  /* live mode: a SignalR connection to /hubs/slots pushes every change the moment it happens
     (a booking, a cancellation, an answer, a message). Polling below stays as a safety net. */
  let hub = null, hubToken = null, watching = null;
  function stopHub() { if (hub) hub.stop().catch(() => { }); hub = null; hubToken = null; }
  function startHub() {
    if (mode !== 'live') return;
    if (hub && hubToken === token) return;
    stopHub();
    if (!token) return;
    const connect = () => {
      if (!window.signalR || hub) return;
      hubToken = token;
      hub = new signalR.HubConnectionBuilder().withUrl('/hubs/slots', { accessTokenFactory: () => token }).withAutomaticReconnect().build();
      hub.on('changed', () => changed());          // something of mine changed: a request, an answer, a cancellation, a message
      hub.on('slotsChanged', () => changed());     // the barber I am looking at got booked or freed
      const join = () => { if (watching) hub.invoke('JoinBarber', watching).catch(() => { }); };
      hub.onreconnected(join);
      hub.start().then(join).catch(() => { });
    };
    if (window.signalR) connect();
    else if (!document.getElementById('signalr-js')) {
      const s = document.createElement('script');
      s.id = 'signalr-js'; s.src = 'https://cdn.jsdelivr.net/npm/@microsoft/signalr@8.0.7/dist/browser/signalr.min.js';
      s.onload = connect; document.head.appendChild(s);
    }
  }
  function watchBarber(id) {   // receive slot changes for the barber on screen (booking page, barber's own schedule)
    if (!id || watching === id) return;
    const old = watching; watching = id;
    if (hub && hub.state === 'Connected') { if (old) hub.invoke('LeaveBarber', old).catch(() => { }); hub.invoke('JoinBarber', id).catch(() => { }); }
  }

  let pollTimer = null, lastUnread = null;
  function startPolling() {   // live mode: refresh the open page when something new arrives (the API also exposes a SignalR hub at /hubs/slots)
    clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      if (!token || document.hidden) return;
      try { const u = await liveCall('GET', '/api/auth/me'); if (lastUnread != null && u.unreadNotifications !== lastUnread) changed(); lastUnread = u.unreadNotifications; } catch (e) { }
    }, 15000);
  }

  return {
    ApiError,
    get mode() { return mode; },
    get token() { return token; },
    async init() {
      const local = location.protocol === 'http:' || location.protocol === 'https:';
      if (local) {
        try {
          const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 1800);
          const r = await fetch('/api/health', { signal: ctl.signal }); clearTimeout(t);
          const j = r.ok ? await r.json() : null;
          if (j && j.app === 'BarberX') mode = 'live';
        } catch (e) { }
      }
      if (mode === 'demo' && token && !token.startsWith('demo.')) setToken(null);
      if (mode === 'live' && token && token.startsWith('demo.')) setToken(null);
      if (mode === 'live') { startPolling(); startHub(); }
      return mode;
    },
    call(method, path, body) { return mode === 'live' ? liveCall(method, path, body) : demoCall(method, path, body); },
    get(p) { return this.call('GET', p); },
    post(p, b) { return this.call('POST', p, b); },
    put(p, b) { return this.call('PUT', p, b); },
    patch(p, b) { return this.call('PATCH', p, b); },
    del(p) { return this.call('DELETE', p); },
    /** Upload an image: multipart to the real API; in demo mode it is shrunk and stored as a data URL. */
    async upload(path, file, fields = {}) {
      if (mode === 'live') {
        const fd = new FormData(); fd.append('file', file); Object.entries(fields).forEach(([k, v]) => v != null && fd.append(k, v));
        const res = await fetch(path, { method: 'POST', headers: token ? { Authorization: 'Bearer ' + token } : {}, body: fd });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new ApiError(res.status, (data && data.code) || 'error', (data && (data.detail || data.title)) || res.statusText);
        return data;
      }
      const dataUrl = await new Promise((ok, bad) => {
        const img = new Image(), url = URL.createObjectURL(file);
        img.onload = () => { const k = Math.min(1, 640 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .8)); };
        img.onerror = () => bad(new ApiError(400, 'bad_image', 'Upload a JPEG, PNG or WebP image'));
        img.src = url;
      });
      return demoCall('POST', path, { dataUrl, ...fields });
    },
    async googleLogin(credential) { const r = await this.post('/api/auth/google', { credential }); setToken(r.token); return r.user; },
    async login(email, password) { const r = await this.post('/api/auth/login', { email, password }); setToken(r.token); return r.user; },
    async register(body) { const r = await this.post('/api/auth/register', body); setToken(r.token); return r.user; },
    logout() { setToken(null); },
    watchBarber,
    get liveConnected() { return !!(hub && hub.state === 'Connected'); },
    resetDemo() { LS.del(DBKEY); DB = null; if (chan) chan.postMessage(1); },
    onChange(f) { listeners.add(f); },
  };
})();

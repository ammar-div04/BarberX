/* BARBERX, single-page frontend. Same pages and look as the BARBERX PREMIUM preview,
   now driven by the ASP.NET Core API (window.Api) instead of hard-coded localStorage arrays. */
(() => {
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICONS = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    message: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 21a2 2 0 0 0 4 0"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9"/><path d="M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5M12 8s1.5-5 4-5a2.5 2.5 0 0 1 0 5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    store: '<path d="M3 9l2-5h14l2 5"/><path d="M4 9v11h16V9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M10 20v-5h4v5"/>',
    pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/>',
    tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    hourglass: '<path d="M6 2h12M6 22h12M7 2c0 6 10 6 10 10S7 16 7 22M17 2c0 6-10 6-10 10s10 4 10 10"/>',
    dot: '<circle cx="12" cy="12" r="4" fill="currentColor"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/><path d="M6 6V4h11v2"/>',
    beard: '<path d="M6 4v6a6 6 0 0 0 12 0V4"/><path d="M9 14c1 1.5 5 1.5 6 0"/><path d="M8 19c2 2 6 2 8 0"/>',
    combo: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20"/><path d="M15 4h5v5"/>',
    fade: '<path d="M4 20h16"/><path d="M6 20V10M10 20V7M14 20V5M18 20V3"/>',
    comb: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v9M8 9v6M11 9v9M14 9v6M17 9v9M20 9v6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  };
  /** Inline SVG icon (stroke style, inherits the text colour). */
  const I = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;
  /** Icons written as \u2063name\u2063 tokens inside strings are swapped for SVGs when the page is drawn. */
  const iconize = html => html.replace(/\u2063(\w+)\u2063/g, (m, n) => I(n));
  const LS = { get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };

  const S = {
    lang: LS.get('bx_lang', 'ar'), page: 'home', user: null, role: 'Customer', apFilter: 'all',
    barber: null, service: null, view: +LS.get('bx_view', 0) || 0, gcid: undefined, date: today(), time: null, chatId: 0, q: '', svcFilter: 0,
    cat: null, data: {}, loading: false, suggest: null, authError: '', showPw: false,
  };

  /* ---------------- language + formatting ---------------- */
  const isAR = () => S.lang === 'ar';
  const tx = (en, ar) => isAR() ? ar : en;
  const nm = (o, base) => o ? (isAR() ? (o[base + 'Ar'] || o[base + 'En']) : (o[base + 'En'] || o[base + 'Ar'])) || '' : '';
  const loc = () => isAR() ? 'ar-JO' : 'en-GB';
  const dt = d => new Date(d + 'T12:00:00');
  const dateLabel = d => new Intl.DateTimeFormat(loc(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(dt(d));
  const timeLabel = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return new Intl.DateTimeFormat(isAR() ? 'ar-JO' : 'en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(2020, 0, 1, h, m)); };
  const ago = s => { const d = new Date(s); return new Intl.DateTimeFormat(isAR() ? 'ar-JO' : 'en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(d); };
  const jod = n => `${Number(n).toLocaleString(isAR() ? 'ar-JO' : 'en-US', { maximumFractionDigits: 2 })} ${tx('JOD', 'د.أ')}`;
  const initials = name => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  const two = n => String(n).padStart(2, '0');
  const statusName = s => ({ Pending: tx('Pending', 'بانتظار الموافقة'), Confirmed: tx('Confirmed', 'مؤكد'), Completed: tx('Completed', 'مكتمل'), Cancelled: tx('Cancelled', 'ملغي'), Declined: tx('Declined', 'مرفوض'), NoShow: tx('No-show', 'لم يحضر') })[s] || s;
  const statusClass = s => s === 'Confirmed' || s === 'Completed' ? 'green' : s === 'Cancelled' || s === 'Declined' || s === 'NoShow' ? 'red' : 'blue';
  const roleName = r => ({ Customer: tx('Customer', 'عميل'), Barber: tx('Barber', 'حلاق'), SalonOwner: tx('Salon owner', 'مالك صالون'), Admin: tx('Administrator', 'مدير') })[r] || r;
  const medal = (name, photo, cls = '') => `<div class="medal ${cls}">${photo ? `<img src="${esc(photo)}" alt="">` : `<span>${esc(initials(name))}</span>`}</div>`;
  const ERR = {
    invalid_credentials: ['Account not found. Check your email and password.', 'لم يتم العثور على الحساب. تحقق من البريد الإلكتروني وكلمة المرور.'],
    email_taken: ['Email already exists', 'هذا البريد الإلكتروني مسجل مسبقاً'],
    slot_taken: ['This time slot is no longer available.', 'هذا الموعد لم يعد متاحاً.'],
    overlap_own: ['You already have an appointment at this time.', 'لديك موعد آخر في هذا الوقت.'],
    too_late_to_cancel: ['It is too late to cancel this appointment.', 'فات وقت إلغاء هذا الموعد.'],
    service_not_offered: ['This barber does not offer this service.', 'هذا الحلاق لا يقدم هذه الخدمة.'],
    salon_required: ['Choose the salon you work in.', 'اختر الصالون الذي تعمل فيه.'],
    salon_details_required: ['Salon name and city are required.', 'اسم الصالون والمدينة مطلوبان.'],
    rate_limited: ['Too many attempts. Wait a minute and try again.', 'محاولات كثيرة. انتظر دقيقة وحاول مجدداً.'],
    not_started: ['This appointment has not started yet.', 'هذا الموعد لم يبدأ بعد.'],
  };
  // Arabic for the stock sentences used by the seed data and the API's default replies
  const AR_TEXT = {
    'Thank you for visiting BARBERX.': 'شكراً لزيارتك BARBERX.', 'Your appointment was completed.': 'تمت زيارتك بنجاح.',
    'This appointment was cancelled.': 'تم إلغاء هذا الموعد.', 'Your appointment is confirmed. We look forward to seeing you.': 'تم تأكيد موعدك، نتطلع إلى زيارتك.',
    'Your appointment is confirmed. See you soon!': 'تم تأكيد موعدك. نراك قريباً!', 'Confirmed, see you soon.': 'تم التأكيد, نراك قريباً.',
    'Sorry, this time is not available. Please choose another slot.': 'نعتذر، هذا الوقت غير متاح. يرجى اختيار موعد آخر.',
    'I can offer you another time. Please confirm.': 'يمكنني اقتراح وقت بديل. يرجى التأكيد.',
    'Classic low fade': 'تدرّج كلاسيكي منخفض', 'Clean skin fade': 'تدرّج سكين فيد نظيف', 'Low taper, please': 'أفضّل تدرّجاً منخفضاً', 'Please advise on style': 'أرجو اقتراح ستايل مناسب',
  };
  const say = t => isAR() && AR_TEXT[t] ? AR_TEXT[t] : t;
  const errText = e => ERR[e && e.code] ? tx(...ERR[e.code]) : (e && e.message) || tx('Something went wrong', 'حدث خطأ ما');

  /* ---------------- toast ---------------- */
  const toast = (m, bad) => { const d = document.createElement('div'); d.className = 'toast' + (bad ? ' bad' : ''); d.setAttribute('role', 'status'); d.textContent = m; document.body.append(d); setTimeout(() => d.remove(), 2800); };

  /* ---------------- data ---------------- */
  async function catalog(force) {
    if (S.cat && !force) return S.cat;
    const [services, barbers, salons] = await Promise.all([Api.get('/api/services'), Api.get('/api/barbers'), Api.get('/api/salons')]);
    S.cat = { services, barbers, salons };
    return S.cat;
  }
  const svc = id => (S.cat?.services || []).find(s => s.id === id);
  const barberById = id => (S.cat?.barbers || []).find(b => b.id === id);
  const role = () => S.user?.role;

  async function loadPage() {
    const p = S.page, d = {};
    await catalog();
    if (p === 'barber') { if (!S.view) S.view = (S.cat.barbers[0] || {}).id; d.details = await Api.get(`/api/barbers/${S.view}`); }
    if (!S.user) { S.data = d; return; }
    const r = role();
    if (p === 'appointments' || (p === 'dashboard' && r === 'Customer')) {
      if (r === 'Customer') d.list = await Api.get('/api/appointments/mine?scope=all');
      else if (r === 'Barber') d.list = await Api.get('/api/barber-panel/appointments');
      else if (r === 'SalonOwner') d.owner = await Api.get('/api/owner/dashboard');
    }
    if (p === 'dashboard') {
      if (r === 'Barber') [d.summary, d.list, d.profile, d.hours] = await Promise.all([Api.get('/api/barber-panel/summary'), Api.get('/api/barber-panel/appointments'), Api.get('/api/barber-panel/profile'), Api.get('/api/barber-panel/hours')]);
      if (r === 'SalonOwner') d.owner = await Api.get('/api/owner/dashboard');
      if (r === 'Admin') [d.stats, d.barbers] = await Promise.all([Api.get('/api/admin/stats'), Api.get('/api/admin/barbers')]);
    }
    if (p === 'messages') {
      d.convs = await Api.get('/api/conversations');
      if (!S.chatId && d.convs.length) S.chatId = d.convs[0].appointmentId;
      if (S.chatId) { try { d.msgs = await Api.get(`/api/appointments/${S.chatId}/messages`); } catch (e) { d.msgs = []; } }
    }
    if (p === 'notifications') d.notes = await Api.get('/api/notifications');
    if (p === 'booking' && r === 'Customer') { await loadSlots(d); d.wait = await Api.get('/api/waitlist/mine'); }
    if (p === 'dashboard' && r === 'Barber' && S.user.barberId) { d.details = await Api.get(`/api/barbers/${S.user.barberId}`).catch(() => null); if (Api.watchBarber) Api.watchBarber(S.user.barberId); }
    if (p === 'dashboard' && r === 'Admin') [d.services, d.salons] = await Promise.all([Api.get('/api/admin/services'), Api.get('/api/admin/salons').catch(() => [])]);
    try { S.user = await Api.get('/api/auth/me'); } catch (e) { }
    S.data = d;
  }
  async function loadSlots(d = S.data) {
    const bs = S.cat.barbers;
    if (!bs.length) return;
    if (!barberById(S.barber)) S.barber = bs[0].id;
    const b = barberById(S.barber);
    if (!b.serviceIds.includes(S.service)) S.service = b.serviceIds[0];
    if (S.date < today()) S.date = today();
    d.day = await Api.get(`/api/barbers/${S.barber}/slots?serviceId=${S.service}&date=${S.date}`);
    if (Api.watchBarber) Api.watchBarber(S.barber);
    if (!d.day.slots.some(s => s.time === S.time && s.state === 'free')) S.time = (d.day.slots.find(s => s.state === 'free') || {}).time || null;
  }

  async function go(page, opts = {}) {
    const auth = ['login', 'register'].includes(page);
    if (!auth && page !== 'barber' && ['appointments', 'messages', 'dashboard', 'notifications'].includes(page) && !S.user) page = 'login';
    S.page = page;
    if (location.hash !== '#/' + page) history.replaceState(null, '', '#/' + page);
    if (!opts.quiet) { S.loading = true; render(); }
    try {
      if (!auth) await loadPage();
      else { await catalog(); if (S.gcid === undefined) S.gcid = (await Api.get('/api/auth/config').catch(() => ({}))).googleClientId || null; }
    }
    catch (e) { if (e.status === 401) { Api.logout(); S.user = null; S.page = 'login'; } else toast(errText(e), true); }
    S.loading = false;
    render();
    if (!opts.keepScroll) scrollTo(0, 0);
  }
  window.go = go;
  window.S_user = () => S.user;

  /* ---------------- chrome ---------------- */
  function header() {
    return `<header class="top"><button class="logo" onclick="go('home')" aria-label="BARBERX home"><span class="mark">⁣scissors⁣</span><div>BARBER<span>X</span><small>${tx('Barber booking · Jordan', 'حجز مواعيد الحلاقة')}</small></div></button>
    <nav class="topnav" aria-label="${tx('Site', 'الموقع')}">${[['services', tx('Services', 'الخدمات')], ['barbers', tx('Barbers', 'الحلاقون')], ['about', tx('About BARBERX', 'عن BARBERX')], ['contact', tx('Contact us', 'تواصل معنا')]].map(([k, l]) => `<button onclick="goSec('${k}')">${l}</button>`).join('')}</nav>
    <div class="topright">
    <button class="btn lang-switch" onclick="toggleLang()">${isAR() ? 'English' : 'العربية'}</button>
    ${S.user ? `<span class="tag user-tag">${esc(S.user.fullName)} · ${roleName(S.user.role)}</span><button class="btn" onclick="logout()">${tx('Sign out', 'تسجيل الخروج')}</button>`
      : `<button class="btn" onclick="go('login')">${tx('Sign in', 'تسجيل الدخول')}</button><button class="btn gold" onclick="go('register')">${tx('Join now', 'إنشاء حساب')}</button>`}${!S.user || role() === 'Customer' ? `<button class="btn gold book-top" onclick="go('booking')">${tx('Book', 'احجز موعدك')}</button>` : ''}</div></header>`;
  }
  function nav() {
    const r = role();
    const all = {
      home: ['⁣home⁣', tx('Home', 'الرئيسية')], explore: ['⁣search⁣', tx('Find a barber', 'اكتشف الحلاقين')], booking: ['⁣plus⁣', tx('Book appointment', 'احجز موعداً')],
      appointments: ['⁣calendar⁣', r === 'Barber' ? tx('Requests & bookings', 'الطلبات والحجوزات') : r === 'SalonOwner' ? tx('Salon bookings', 'حجوزات الصالون') : tx('My appointments', 'مواعيدي')],
      messages: ['⁣message⁣', tx('Messages', 'الرسائل')], dashboard: ['⁣layout⁣', r === 'SalonOwner' ? tx('Salon dashboard', 'لوحة الصالون') : tx('Dashboard', 'لوحة التحكم')], notifications: ['⁣bell⁣', tx('Notifications', 'الإشعارات')],
    };
    const keys = !S.user ? ['home', 'explore', 'booking']
      : r === 'Barber' ? ['home', 'dashboard', 'appointments', 'messages', 'notifications', 'explore']
        : r === 'SalonOwner' ? ['home', 'dashboard', 'appointments', 'explore', 'notifications']
          : r === 'Admin' ? ['home', 'dashboard', 'explore', 'notifications']
            : ['home', 'explore', 'booking', 'appointments', 'messages', 'dashboard', 'notifications'];
    const unread = S.user?.unreadNotifications || 0;
    return `<aside><div class="aside-label">${tx('WORKSPACE', 'مساحة العمل')}</div>${keys.map(p => `<button class="nav ${S.page === p ? 'active' : ''}" onclick="go('${p}')"><span class="nav-icon">${all[p][0]}</span>${all[p][1]}${p === 'notifications' && unread ? `<span class="count">${unread}</span>` : ''}</button>`).join('')}
    <div class="aside-label">BARBERX</div>${[['services', '⁣tag⁣', tx('Services & prices', 'الخدمات والأسعار')], ['about', '⁣store⁣', tx('About us', 'من نحن')], ['contact', '⁣phone⁣', tx('Branches & contact', 'الفروع والتواصل')]].map(([k, i, l]) => `<button class="nav" onclick="goSec('${k}')"><span class="nav-icon">${i}</span>${l}</button>`).join('')}
    <div class="aside-label">${tx('ACCOUNT', 'الحساب')}</div>${S.user ? `<button class="nav" onclick="logout()"><span class="nav-icon">⁣logout⁣</span>${tx('Sign out', 'تسجيل الخروج')}</button>` : `<button class="nav" onclick="go('login')"><span class="nav-icon">⁣logout⁣</span>${tx('Sign in', 'تسجيل الدخول')}</button>`}</aside>`;
  }
  const shell = body => `${header()}<div class="shell">${nav()}<main class="content" id="main">${S.loading ? '<div class="loading"><div class="spinner" aria-label="Loading"></div></div>' : body}</main></div>`;
  const needSignIn = msg => `<div class="card empty"><div class="empty-mark">⁣logout⁣</div><h2>${msg}</h2><button class="btn gold" onclick="go('login')">${tx('Sign in', 'تسجيل الدخول')}</button></div>`;

  /* ---------------- barber cards ---------------- */
  function cardBarbers(list) {
    if (!list.length) return `<div class="card empty"><div class="empty-mark">⁣search⁣</div><h3>${tx('No barbers match your search', 'لا يوجد حلاقون مطابقون للبحث')}</h3></div>`;
    return `<div class="grid cols barber-grid">${list.map(b => `<article class="card barber premium-card">
      <div class="barber-topline"><span class="years">${b.yearsExperience} ${tx('yrs', 'سنة خبرة')}</span><span class="stars">★ ${b.rating ? b.rating.toFixed(1) : tx('New', 'جديد')} <small>(${b.reviewsCount} ${tx('reviews', 'تقييم')})</small></span></div>
      <button class="barber-art initials-art" onclick="openBarber(${b.id})" aria-label="${esc(nm(b, 'name'))}">${medal(b.nameEn, b.photoUrl)}<i class="floor"></i></button>
      <div class="barber-info"><h3>${esc(nm(b, 'name'))}</h3><p class="barber-meta">${esc(nm(b, 'salonName'))} · ${esc(nm(b, 'city'))}</p>
      <p class="muted">${esc(nm(b, 'bio'))}</p>
      <div class="barber-facts"><span>${b.yearsExperience} ${tx('yrs experience', 'سنوات خبرة')}</span>${b.serviceIds.map(id => `<span>${esc(nm(svc(id), 'name'))}</span>`).join('')}${b.next ? `<span>⁣clock⁣ ${tx('Next free', 'أقرب موعد')}: ${b.next.date === today() ? tx('Today', 'اليوم') : dateLabel(b.next.date)} ${timeLabel(b.next.time)}</span>` : ''}</div>
      <div class="sectionhead"><span class="price">${b.minPrice != null ? `${tx('From', 'ابتداءً من')} ${jod(b.minPrice)}` : ''}</span><span style="display:flex;gap:8px"><button class="btn" onclick="openBarber(${b.id})">${tx('Profile', 'الملف')}</button>${role() === 'Barber' || role() === 'SalonOwner' || role() === 'Admin' ? '' : `<button class="btn gold" onclick="chooseBarber(${b.id})">${tx('Book now', 'احجز الآن')}</button>`}</span></div></div></article>`).join('')}</div>`;
  }

  /* ---------------- pages ---------------- */
  function home() {
    const c = S.cat || { barbers: [], services: [], salons: [] };
    const rated = c.barbers.filter(b => b.rating), avg = rated.length ? (rated.reduce((s, b) => s + b.rating, 0) / rated.length).toFixed(1) : null;
    return shell(`<section class="hero">
      <div class="hero-copy">
        <h1>${tx('Your style.<br><span>Your barber.</span><br>Your time.', 'أناقتك.<br><span>حلاقك.</span><br>وقتك.')}</h1>
        <p>${tx('Pick a barber in Amman or Irbid, see his real free times and book in under a minute. He confirms, and you get a reminder before your visit.', 'اختار حلاقك في عمّان أو إربد، شوف أوقاته الفاضية الحقيقية واحجز بأقل من دقيقة. الحلاق بيأكد، وبيوصلك تذكير قبل موعدك.')}</p>
        <div class="hero-actions"><button class="btn gold" onclick="go(S_user() ? 'booking' : 'explore')">${tx('Book an appointment', 'احجز موعد')}</button><button class="btn" onclick="goSec('barbers')">${tx('Our barbers', 'حلاقينا')}</button></div>
        <ul class="hero-facts"><li><b>${c.salons.length}</b> ${tx('salons', 'صالونات')}</li><li><b>${c.barbers.length}</b> ${tx('barbers', 'حلاقين')}</li>${avg ? `<li><b>${avg}</b> ${tx('average rating', 'متوسط التقييم')}</li>` : ''}<li><b>${c.services.length}</b> ${tx('services', 'خدمات')}</li></ul>
      </div>
      <div class="stage3d" aria-hidden="true"><div class="plinth"></div></div></section>

      <section id="sec-barbers" class="info-sec"><div class="sectionhead"><div><h2>${tx('Our barbers', 'حلاقينا')}</h2><p class="muted sub">${tx('Every barber is approved by his salon. Ratings come only from customers who actually visited.', 'كل حلاق معتمد من صالونه، والتقييمات بس من زبائن زاروه فعلاً.')}</p></div><button class="btn" onclick="go('explore')">${tx('Search & filter', 'بحث وفلترة')}</button></div>
      ${cardBarbers(c.barbers)}</section>
      ${servicesSection()}
      ${aboutSection()}
      ${contactSection()}
      <section class="cta-banner card"><div><h2>${tx('Not just a haircut,', 'مش مجرد حلاقة،')} <em class="gold-em">${tx('it’s your identity.', 'هذه هويتك.')}</em></h2><p class="muted">${tx('Choose a time that suits you. Payment is at the salon.', 'اختار الوقت اللي بناسبك، والدفع بالصالون.')}</p></div><button class="btn gold" onclick="go(S_user() ? 'booking' : 'register')">${tx('Book now', 'احجز الآن')}</button></section>
      ${footer()}`);
  }

  /* ---------------- public info: services, about, branches & contact, footer ---------------- */
  const SVC_ICON = { scissors: 'scissors', beard: 'beard', combo: 'combo', fade: 'fade', style: 'comb' };
  function servicesSection() {
    const list = S.cat?.services || [];
    return `<section id="sec-services" class="info-sec"><div class="sectionhead"><div><h2>${tx('Services & prices', 'الخدمات والأسعار')}</h2><p class="muted sub">${tx('Prices are in Jordanian dinars and are the same at every branch.', 'الأسعار بالدينار الأردني ونفسها بكل الفروع.')}</p></div></div>
      <div class="price-list card">${list.map(x => `<div class="price-row"><span class="svc-ico">${I(SVC_ICON[x.icon] || 'scissors')}</span><div class="pr-main"><b>${esc(nm(x, 'name'))}</b><small class="muted">${esc(nm(x, 'description'))}</small></div><span class="pr-min">${I('clock')} ${x.durationMinutes} ${tx('min', 'د')}</span><b class="price">${jod(x.price)}</b>${role() && role() !== 'Customer' ? '' : `<button class="btn sm" onclick="bookService(${x.id})">${tx('Book', 'احجز')}</button>`}</div>`).join('')}</div></section>`;
  }
  function aboutSection() {
    const c = S.cat || { salons: [], barbers: [] };
    const years = c.salons.map(x => x.foundedYear).filter(Boolean), since = years.length ? Math.min(...years) : null;
    const rules = [
      ['check', tx('The barber confirms', 'الحلاق بيأكد الحجز'), tx('Your booking is a request until the barber accepts it, or he suggests another time.', 'حجزك طلب لحد ما الحلاق يقبله، أو بيقترح عليك وقت ثاني.')],
      ['x', tx('Free cancellation', 'إلغاء مجاني'), tx('Cancel up to 2 hours before the appointment, no questions asked.', 'بتقدر تلغي لحد ساعتين قبل الموعد، بدون أي رسوم.')],
      ['gift', tx('Every 10th visit is free', 'كل زيارة عاشرة مجانية'), tx('Applied automatically to your booking. No cards, no codes.', 'بتنطبق تلقائياً على حجزك، بدون كروت أو كودات.')],
      ['wallet', tx('Pay at the salon', 'الدفع بالصالون'), tx('Cash or CliQ after your visit. The app never asks for your card.', 'كاش أو CliQ بعد الزيارة. الموقع ما بيطلب بطاقتك أبداً.')],
    ];
    return `<section id="sec-about" class="info-sec"><div class="card about-card"><div class="about-copy">
      <h2>${tx('About BARBERX', 'عن BARBERX')}</h2>
      <p>${tx(`BARBERX is a booking platform for barbershops in Jordan${since ? `, working with salons that opened as early as ${since}` : ''}. Each salon manages its own barbers, prices and working hours, and customers book directly from the barber’s real calendar.`, `BARBERX منصة حجز لصالونات الحلاقة في الأردن${since ? `، وبنشتغل مع صالونات فاتحة من سنة ${since}` : ''}. كل صالون بيدير حلاقينه وأسعاره وساعات دوامه، والزبون بيحجز مباشرة من جدول الحلاق الحقيقي.`)}</p>
      <p class="muted">${tx('No phone calls and no waiting in line: you see which times are free, send a request, and chat with your barber if you want something specific.', 'بدون اتصالات وبدون انتظار دور: بتشوف الأوقات الفاضية، بتبعث طلب، وبتحكي مع حلاقك إذا بدك إشي معيّن.')}</p></div>
      <div class="rules"><h3>${tx('How booking works', 'كيف بيشتغل الحجز')}</h3>${rules.map(([i, t, d]) => `<div class="value"><span class="svc-ico">${I(i)}</span><div><b>${t}</b><p class="muted">${d}</p></div></div>`).join('')}</div></div></section>`;
  }
  function salonHours(salonId) {
    const week = {};
    (S.cat?.barbers || []).filter(b => b.salonId === salonId).forEach(b => (b.week || []).forEach(w => {
      const d = week[w.day]; week[w.day] = d ? { open: w.open < d.open ? w.open : d.open, close: w.close > d.close ? w.close : d.close } : { open: w.open, close: w.close };
    }));
    const order = [6, 0, 1, 2, 3, 4, 5], dn = d => new Intl.DateTimeFormat(isAR() ? 'ar-JO' : 'en-US', { weekday: 'short' }).format(new Date(2026, 0, 4 + d));
    const groups = [];
    order.forEach(d => { const v = week[d] ? `${timeLabel(week[d].open)} – ${timeLabel(week[d].close)}` : tx('Closed', 'مغلق'), g = groups[groups.length - 1]; if (g && g.v === v) g.to = d; else groups.push({ from: d, to: d, v }); });
    return groups.map(g => `<div class="summary-row"><span>${dn(g.from)}${g.to !== g.from ? ' – ' + dn(g.to) : ''}</span><b>${g.v}</b></div>`).join('');
  }
  function contactSection() {
    const salons = S.cat?.salons || [];
    return `<section id="sec-contact" class="info-sec"><div class="sectionhead"><div><h2>${tx('Branches & contact', 'الفروع والتواصل')}</h2></div></div>
      <div class="grid branch-grid">${salons.map(x => `<article class="card branch"><div class="branch-head"><div><h3>${esc(nm(x, 'name'))}</h3><p class="barber-meta">${esc(nm(x, 'city'))}${x.foundedYear ? ` · ${tx('since', 'منذ')} ${x.foundedYear}` : ''}</p></div><span class="tag">${x.barbersCount === 1 ? tx('1 barber', 'حلاق واحد') : `${x.barbersCount} ${tx('barbers', 'حلاقين')}`}</span></div>
        ${nm(x, 'address') ? `<p class="muted addr">${I('pin')} ${esc(nm(x, 'address'))}</p>` : ''}
        <div class="hours-h">${tx('Opening hours', 'ساعات العمل')}</div>${salonHours(x.id)}
        <div class="branch-actions">${x.phone ? `<a class="btn sm" href="tel:${esc(x.phone)}">${I('phone')} <span class="ltr-num">${esc(x.phone)}</span></a>` : ''}<a class="btn sm" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((x.nameEn || '') + ' ' + (x.addressEn || '') + ' ' + (x.cityEn || '') + ' Jordan')}">${I('pin')} ${tx('Directions', 'الاتجاهات')}</a>${role() && role() !== 'Customer' ? '' : `<button class="btn gold sm" onclick="bookSalon(${x.id})">${tx('Book here', 'احجز هنا')}</button>`}</div></article>`).join('')}
      <article class="card branch contact-card"><div class="cc-text"><h3>${tx('Contact us', 'تواصل معنا')}</h3><p class="muted">${tx('For questions, or to add your salon to BARBERX.', 'لأي استفسار، أو إذا بدك تضيف صالونك على BARBERX.')}</p></div>
        <div class="summary-row"><span>${I('mail')} ${tx('Email', 'الإيميل')}</span><a href="mailto:hello@barberx.jo" class="ltr-num">hello@barberx.jo</a></div>
        <div class="summary-row"><span>${I('phone')} ${tx('Phone', 'الهاتف')}</span><a href="tel:+96265001122" class="ltr-num">+962 6 500 1122</a></div>
        <div class="summary-row"><span>${I('instagram')} Instagram</span><span class="ltr-num">@barberx.jo</span></div>
        ${S.user ? '' : `<button class="btn gold sm" onclick="setRole('Salon Owner');go('register')">${tx('Register your salon', 'سجّل صالونك')}</button>`}</article></div></section>`;
  }
  function footer() {
    return `<footer class="site-foot"><div><div class="logo" style="font-size:18px"><span class="mark">${I('scissors')}</span><div>BARBER<span>X</span></div></div><p class="muted">${tx('Barber booking in Amman and Irbid.', 'حجز مواعيد الحلاقة في عمّان وإربد.')}</p></div>
      <div class="foot-links">${[['barbers', tx('Barbers', 'الحلاقون')], ['services', tx('Services', 'الخدمات')], ['about', tx('About', 'من نحن')], ['contact', tx('Contact', 'تواصل معنا')]].map(([k, l]) => `<button onclick="goSec('${k}')">${l}</button>`).join('')}</div>
      <small class="muted">© ${new Date().getFullYear()} BARBERX</small></footer>`;
  }

  function filteredBarbers() {
    const q = S.q.trim().toLocaleLowerCase();
    return (S.cat?.barbers || []).filter(b => (!S.svcFilter || b.serviceIds.includes(S.svcFilter)) &&
      (!q || [b.nameEn, b.nameAr, b.salonNameEn, b.salonNameAr, b.cityEn, b.cityAr, b.specialtyEn, b.specialtyAr].join(' ').toLocaleLowerCase().includes(q)));
  }
  function explore() {
    return shell(`<div class="eyebrow">${tx('Discover professionals', 'اكتشف الخبراء')}</div><h1 class="heading">${tx('Find your', 'اعثر على')} <em>${tx('barber', 'حلاقك')}</em></h1>
      <p class="muted">${tx('Compare verified barbers, services, ratings and locations.', 'قارن بين الحلاقين المعتمدين والخدمات والتقييمات والمواقع.')}</p>
      <div class="field search-field" style="max-width:460px"><input id="search" value="${esc(S.q)}" placeholder="${tx('Search by barber, salon or city...', 'ابحث باسم الحلاق أو الصالون أو المدينة...')}" oninput="filterBarbers(this.value)" aria-label="${tx('Search', 'بحث')}"></div>
      <div class="chips" style="margin:6px 0 18px"><button class="chip ${!S.svcFilter ? 'active' : ''}" onclick="setSvcFilter(0)">${tx('All services', 'كل الخدمات')}</button>${(S.cat?.services || []).map(s => `<button class="chip ${S.svcFilter === s.id ? 'active' : ''}" onclick="setSvcFilter(${s.id})">${esc(nm(s, 'name'))} · ${jod(s.price)}</button>`).join('')}</div>
      <div id="barbercards">${cardBarbers(filteredBarbers())}</div>`);
  }

  function booking() {
    if (!S.user) return shell(needSignIn(tx('Sign in to book an appointment', 'سجّل الدخول لحجز موعد')));
    if (role() !== 'Customer') return shell(`<div class="card empty"><div class="empty-mark">⁣scissors⁣</div><h2>${tx('Booking is for customer accounts', 'الحجز متاح لحسابات العملاء')}</h2><button class="btn gold" onclick="go('dashboard')">${tx('Open dashboard', 'افتح لوحة التحكم')}</button></div>`);
    const bs = S.cat.barbers; if (!bs.length) return shell(`<div class="card empty">${tx('No barbers available yet.', 'لا يوجد حلاقون متاحون حالياً.')}</div>`);
    const b = barberById(S.barber) || bs[0], s = svc(S.service) || svc(b.serviceIds[0]), day = S.data.day || { slots: [] };
    const days = Array.from({ length: 14 }, (_, i) => addDays(today(), i));
    const wd = d => new Intl.DateTimeFormat(isAR() ? 'ar-JO' : 'en-US', { weekday: 'short' }).format(dt(d));
    return shell(`<div class="eyebrow">${tx('Booking flow · choose your slot', 'خطوات الحجز · اختر موعدك')}</div><h1 class="heading">${tx('Book your', 'احجز')} <em>${tx('appointment', 'موعدك')}</em></h1>
    <div class="grid booking-grid"><section class="card depth-card">
      <div class="step-h"><b>01</b><h3>${tx('Select professional', 'اختر الحلاق')}</h3></div>
      <div class="field"><select id="barberSelect" onchange="pickBarber(+this.value)" aria-label="${tx('Barber', 'الحلاق')}">${bs.map(x => `<option value="${x.id}" ${x.id === b.id ? 'selected' : ''}>${esc(nm(x, 'name'))}, ${esc(nm(x, 'salonName'))}</option>`).join('')}</select></div>
      <div class="picked">${medal(b.nameEn, b.photoUrl)}<div><b>${esc(nm(b, 'name'))}</b><div class="barber-meta">${esc(nm(b, 'salonName'))} · ${esc(nm(b, 'city'))}</div><div class="stars">★ ${b.rating ? b.rating.toFixed(1) : '—'} <small>(${b.reviewsCount})</small></div></div></div>
      <div class="step-h"><b>02</b><h3>${tx('Choose service', 'اختر الخدمة')}</h3></div>
      <div class="field"><select id="serviceSelect" onchange="pickService(+this.value)" aria-label="${tx('Service', 'الخدمة')}">${b.serviceIds.map(id => svc(id)).filter(Boolean).map(x => `<option value="${x.id}" ${x.id === s.id ? 'selected' : ''}>${esc(nm(x, 'name'))} · ${x.durationMinutes} ${tx('min', 'دقيقة')} · ${jod(x.price)}</option>`).join('')}</select></div>
      <p class="hint-sm">${esc(nm(s, 'description'))}</p>
      <div class="notice">${tx('Your request is sent to the barber. The barber can confirm, decline or propose another time.', 'سيصل طلبك إلى الحلاق، ويمكنه تأكيد الموعد أو رفضه أو اقتراح وقت بديل.')}</div>
      <div class="summary-row"><span>${tx('Service', 'الخدمة')}</span><b>${esc(nm(s, 'name'))}</b></div>
      <div class="summary-row"><span>${tx('Date & time', 'التاريخ والوقت')}</span><b>${dateLabel(S.date)}${S.time ? ' · ' + timeLabel(S.time) : ''}</b></div>
      <div class="summary-row"><span>${tx('Price', 'السعر')}</span><b>${S.user.rewardAvailable ? `<s class="muted">${jod(s.price)}</s> ${tx('FREE', 'مجاناً')} ⁣gift⁣` : jod(s.price)}</b></div>
      ${S.user.rewardAvailable ? `<div class="notice green">⁣gift⁣ ${tx('This is your 10th visit, it’s on us! The price will be 0.', 'هاي زيارتك العاشرة, علينا! السعر رح يكون صفر.')}</div>` : ''}
      ${(S.data.wait || []).length ? `<div class="eyebrow" style="margin-top:14px">${tx('Your waitlist', 'قائمة الانتظار')}</div>${S.data.wait.map(w => `<div class="summary-row"><span>${esc(nm(w, 'barberName'))} · ${dateLabel(w.date)}<br><small class="muted">${w.notified ? tx('A time opened, book it now!', 'انفتح وقت, احجزه الآن!') : tx('We’ll notify you if a time opens', 'رح نبلغك إذا انفتح وقت')}</small></span><button class="btn sm red" onclick="leaveWait(${w.id})">${tx('Leave', 'إلغاء')}</button></div>`).join('')}` : ''}
    </section><section class="card depth-card">
      <div class="step-h"><b>03</b><h3>${tx('Pick a date', 'اختر التاريخ')}</h3></div>
      <div class="days">${days.slice(0, 7).map(d => `<button class="dayb ${d === S.date ? 'active' : ''}" onclick="pickDate('${d}')"><small>${wd(d)}</small><strong>${Number(d.slice(8))}</strong></button>`).join('')}</div>
      <div class="field"><input type="date" min="${today()}" max="${addDays(today(), 30)}" value="${S.date}" onchange="pickDate(this.value)" aria-label="${tx('Date', 'التاريخ')}"></div>
      <div class="step-h"><b>04</b><h3>${tx('Available time', 'الأوقات المتاحة')}</h3></div>
      ${day.isOff ? `<div class="notice">${tx('Day off, choose another date.', 'يوم عطلة, اختر تاريخاً آخر.')}</div>` : !day.slots.length ? `<div class="notice">${tx('No times left on this day.', 'لا توجد أوقات متبقية في هذا اليوم.')}</div>` : `
      <div class="slots">${day.slots.map(x => { const free = x.state === 'free'; const cls = x.state === 'taken' ? 'busy' : x.state; return `<button class="slot ${free && S.time === x.time ? 'active' : ''} ${free ? '' : cls}" ${free ? '' : 'disabled'} onclick="pickTime('${x.time}')" title="${free ? '' : x.state === 'mine' ? tx('Your booking', 'حجزك') : x.state === 'break' ? tx('Break', 'استراحة') : tx('Booked', 'محجوز')}">${timeLabel(x.time)}</button>`; }).join('')}</div>
      <div class="legend"><span><i></i>${tx('Free', 'متاح')}</span><span><i class="t"></i>${tx('Booked / break', 'محجوز / استراحة')}</span><span><i class="m"></i>${tx('Your booking', 'حجزك')}</span></div>`}
      <div class="field"><label for="notes">${tx('Notes for your barber (optional)', 'ملاحظات للحلاق (اختياري)')}</label><textarea id="notes" maxlength="300" placeholder="${tx('Preferred style or special request...', 'الستايل المفضل أو أي طلب خاص...')}"></textarea></div>
      ${!day.isOff && !day.slots.some(x => x.state === 'free') ? `<div class="notice">${tx('This day is full.', 'هذا اليوم ممتلئ.')} ${(S.data.wait || []).some(w => w.barberId === b.id && w.date === S.date) ? tx('You are on the waitlist ⁣check⁣', 'أنت على قائمة الانتظار ⁣check⁣') : `<button class="btn gold sm" onclick="joinWait(this)">${tx('Notify me if a time opens', 'بلغني إذا انفتح وقت')}</button>`}</div>` : ''}
      <button class="btn gold block" ${S.time ? '' : 'disabled'} onclick="createBooking(this)">${tx('Send booking request', 'إرسال طلب الحجز')}</button>
    </section></div>`);
  }

  function apptCard(x) {
    const r = role(), barberView = r === 'Barber' || r === 'SalonOwner';
    const b = barberById(x.barberId);
    const started = new Date(x.date + 'T' + x.time) <= new Date();
    let actions = '';
    if (r === 'Customer') {
      if (x.status === 'Pending' && x.suggestedTime) actions += `<button class="btn gold sm" onclick="answerSuggestion(${x.id},true,this)">${tx('Accept', 'موافقة على')} ${timeLabel(x.suggestedTime)}</button><button class="btn sm" onclick="answerSuggestion(${x.id},false,this)">${tx('Decline time', 'رفض الوقت')}</button>`;
      if (x.canCancel) actions += `<button class="btn red sm" onclick="cancelAppt(${x.id},this)">${x.status === 'Pending' ? tx('Cancel request', 'إلغاء الطلب') : tx('Cancel', 'إلغاء الموعد')}</button>`;
      if (x.canReview) actions += `<small class="completed-mark">${tx('Rate your visit', 'قيّم زيارتك')}</small><input class="input" id="rc-${x.id}" maxlength="500" placeholder="${tx('A word about your visit (optional)', 'كلمة عن زيارتك (اختياري)')}" style="padding:8px;font-size:12px"><div class="rate" role="group" aria-label="${tx('Rate your visit', 'قيّم زيارتك')}">${[1, 2, 3, 4, 5].map(n => `<button onclick="rate(${x.id},${n})" aria-label="${n}">★</button>`).join('')}</div>`;
      else if (x.status === 'Completed') actions += `<span class="completed-mark">⁣check⁣ ${tx('Visit completed', 'تمت الزيارة')}${x.rating ? ' · ' + '★'.repeat(x.rating) : ''}</span>`;
      if (['Cancelled', 'Declined'].includes(x.status) && b && b.id) actions += `<button class="btn gold sm" onclick="chooseBarber(${x.barberId})">⁣calendar⁣ ${tx('Book another time', 'احجز وقت ثاني')}</button>`;
    }
    if (r === 'Barber') {
      if (x.status === 'Pending') {
        if (S.suggest && S.suggest.id === x.id) actions += `<div class="inline-suggest"><select id="sg-${x.id}" aria-label="${tx('New time', 'الوقت الجديد')}">${S.suggest.times.map(t => `<option value="${t}">${timeLabel(t)}</option>`).join('') || `<option value="">${tx('No free time', 'لا يوجد وقت')}</option>`}</select><button class="btn gold sm" onclick="sendSuggestion(${x.id},this)">${tx('Send', 'إرسال')}</button></div>`;
        else actions += `<button class="btn green sm" onclick="respond(${x.id},'accept',this)">⁣check⁣ ${tx('Accept', 'قبول')}</button><button class="btn red sm" onclick="respond(${x.id},'decline',this)">⁣x⁣ ${tx('Decline', 'رفض')}</button>${x.suggestedTime ? '' : `<button class="btn sm" onclick="openSuggest(${x.id})">⁣clock⁣ ${tx('Suggest time', 'اقتراح وقت')}</button>`}`;
      }
      if (x.status === 'Confirmed' && !started) actions += `<button class="btn red sm" onclick="barberCancel(${x.id},this)">⁣x⁣ ${tx('Cancel appointment', 'إلغاء الموعد')}</button>`;
      if (x.status === 'Confirmed' && started) actions += `<button class="btn green sm" onclick="setStatus(${x.id},'Completed',this)">⁣check⁣ ${tx('Completed', 'مكتمل')}</button><button class="btn red sm" onclick="setStatus(${x.id},'NoShow',this)">${tx('No-show', 'لم يحضر')}</button>`;
      if (x.status === 'Completed') actions += `<span class="completed-mark">⁣check⁣ ${tx('Visit completed', 'تمت الزيارة')}${x.rating ? ' · ' + '★'.repeat(x.rating) : ''}</span>`;
    }
    if (r !== 'SalonOwner' && !['Cancelled', 'Declined'].includes(x.status)) actions += `<button class="btn sm" onclick="openChat(${x.id})">⁣message⁣ ${tx('Open conversation', 'فتح المحادثة')}</button>`;
    const reply = x.responseNote;
    return `<article class="appointment-card depth-card"><div class="appointment-date"><span>${new Intl.DateTimeFormat(isAR() ? 'ar-JO' : 'en-US', { month: 'short' }).format(dt(x.date))}</span><strong>${two(dt(x.date).getDate())}</strong><small>${new Intl.DateTimeFormat(isAR() ? 'ar-JO' : 'en-US', { weekday: 'short' }).format(dt(x.date))}</small></div>
      <div class="appointment-main"><div class="appointment-title-row"><div><span class="eyebrow">#${String(x.id).padStart(5, '0')}</span><h3>${esc(nm(x, 'serviceName'))}</h3></div><span style="display:flex;gap:6px">${x.isReward ? `<span class="tag gold">⁣gift⁣ ${tx('Free visit', 'زيارة مجانية')}</span>` : ''}<span class="tag ${statusClass(x.status)}">${statusName(x.status)}</span></span></div>
      <div class="appointment-meta"><span>⁣clock⁣ ${timeLabel(x.time)} – ${timeLabel(x.endTime)}</span>${barberView ? `<span>⁣user⁣ ${esc(x.customerName)}${x.customerVisits >= 3 ? `<span class="regular">★ ${tx('Regular', 'زبون دائم')} · ${x.customerVisits}</span>` : x.customerVisits === 0 ? ` <span class="tag blue">${tx('First visit', 'أول زيارة')}</span>` : ''}</span>` : ''}${r !== 'Barber' ? `<span>⁣scissors⁣ ${esc(nm(x, 'barberName'))}</span>` : ''}<span>⁣pin⁣ ${esc(nm(x, 'salonName') || nm(b, 'salonName'))} · ${esc(nm(x, 'city') || nm(b, 'city'))}</span><span>⁣tag⁣ ${jod(x.price)}</span>${barberView && x.customerPhone ? `<span class="ltr-num">⁣phone⁣ ${esc(x.customerPhone)}</span>` : ''}</div>
      ${x.notes ? `<p class="appointment-note">${r === 'Customer' ? tx('Your note:', 'ملاحظتك:') : tx('Customer note:', 'ملاحظة العميل:')} ${esc(say(x.notes))}</p>` : ''}
      ${x.suggestedTime && x.status === 'Pending' ? `<div class="sugg">⁣clock⁣ ${r === 'Customer' ? tx('Your barber suggests', 'حلاقك يقترح') : tx('You suggested', 'اقترحت')} <b>${timeLabel(x.suggestedTime)}</b> ${tx('instead of', 'بدلاً من')} ${timeLabel(x.time)}</div>` : ''}
      ${reply ? `<div class="barber-reply"><b>${tx('Barber response', 'رد الحلاق')}</b><span>${esc(say(reply))}</span></div>` : ''}</div>
      <div class="appointment-actions">${actions}</div></article>`;
  }

  function appointments() {
    if (!S.user) return shell(needSignIn(tx('Please sign in to view appointments.', 'يرجى تسجيل الدخول لعرض المواعيد.')));
    const r = role();
    if (r === 'SalonOwner') return ownerBookings();
    if (r === 'Admin') return shell(`<div class="card empty">${tx('Use the dashboard to manage the platform.', 'استخدم لوحة التحكم لإدارة المنصة.')}</div>`);
    const list = (S.data.list || []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const now = new Date(), isUp = x => new Date(x.date + 'T' + x.endTime) > now && ['Confirmed', 'Pending'].includes(x.status);
    const upcoming = list.filter(isUp), past = list.filter(x => !isUp(x)).reverse();
    const confirmed = list.filter(x => x.status === 'Confirmed').length, pending = list.filter(x => x.status === 'Pending').length, completed = list.filter(x => x.status === 'Completed').length;
    const filtered = S.apFilter === 'upcoming' ? upcoming : S.apFilter === 'past' ? past : S.apFilter === 'pending' ? list.filter(x => x.status === 'Pending') : [...upcoming, ...past];
    const barber = r === 'Barber';
    return shell(`<div class="page-intro"><div><div class="eyebrow">${barber ? tx('Requests & schedule', 'الطلبات والجدول') : tx('Your bookings', 'حجوزاتك')}</div><h1 class="heading">${barber ? `${tx('Client', '')} <em>${tx('bookings', 'حجوزات العملاء')}</em>` : `${tx('My', '')} <em>${tx('appointments', 'مواعيدي')}</em>`}</h1>
      <p class="muted">${barber ? tx('Accept, decline or suggest another time, the customer is notified instantly.', 'اقبل أو ارفض أو اقترح وقتاً آخر, يصل الإشعار للعميل فوراً.') : tx('A clear view of your upcoming visits and previous appointments.', 'تابع مواعيدك القادمة وسجل زياراتك السابقة بكل سهولة.')}</p></div>${barber ? '' : `<button class="btn gold" onclick="go('explore')">⁣plus⁣ ${tx('Book appointment', 'احجز موعداً')}</button>`}</div>
      <div class="stats appointment-stats">
        <div class="card stat depth-card"><small>${tx('Total appointments', 'إجمالي المواعيد')}</small><strong>${two(list.length)}</strong><span class="stat-note">${barber ? tx('Last 60 days + upcoming', 'آخر 60 يوماً + القادمة') : tx('All records', 'كل السجلات')}</span></div>
        <div class="card stat depth-card"><small>${tx('Confirmed', 'مؤكدة')}</small><strong>${two(confirmed)}</strong><span class="stat-note">${tx('Ready to visit', 'جاهزة للزيارة')}</span></div>
        <div class="card stat depth-card"><small>${tx('Awaiting response', 'بانتظار الرد')}</small><strong>${two(pending)}</strong><span class="stat-note">${tx('Requests in progress', 'طلبات قيد المعالجة')}</span></div>
        <div class="card stat depth-card"><small>${tx('Completed visits', 'زيارات مكتملة')}</small><strong>${two(completed)}</strong><span class="stat-note">${tx('Previous visits', 'زيارات سابقة')}</span></div></div>
      <div class="appointment-toolbar"><div class="filter-tabs" role="tablist">
        ${[['all', tx('All', 'الكل'), list.length], ['upcoming', tx('Upcoming', 'القادمة'), upcoming.length], ['past', tx('History', 'السابقة'), past.length], ['pending', tx('Pending', 'قيد الانتظار'), pending]]
        .map(([k, l, n]) => `<button role="tab" aria-selected="${S.apFilter === k}" class="filter-tab ${S.apFilter === k ? 'active' : ''}" onclick="setFilter('${k}')">${l} <b>${n}</b></button>`).join('')}
      </div></div>
      <div class="appointment-list">${filtered.length ? filtered.slice(0, 60).map(apptCard).join('') : `<div class="empty depth-card card"><div class="empty-mark">⁣calendar⁣</div><h3>${tx('No appointments in this section', 'لا توجد مواعيد في هذا القسم')}</h3>${barber ? '' : `<p>${tx('Choose a barber and book your next visit.', 'اختر حلاقاً واحجز زيارتك القادمة.')}</p><button class="btn gold" onclick="go('explore')">${tx('Find a barber', 'اكتشف الحلاقين')}</button>`}</div>`}</div>`);
  }

  function ownerBookings() {
    const o = S.data.owner; if (!o) return shell('');
    return shell(`<div class="eyebrow">${esc(nm(o.salon, 'name'))}</div><h1 class="heading">${tx('Salon', '')} <em>${tx('bookings', 'حجوزات الصالون')}</em></h1>
      <div class="appointment-list">${o.upcoming.length ? o.upcoming.map(apptCard).join('') : `<div class="card empty">${tx('No upcoming bookings.', 'لا توجد حجوزات قادمة.')}</div>`}</div>`);
  }

  function messages() {
    if (!S.user) return shell(needSignIn(tx('Sign in to view messages.', 'سجّل الدخول لعرض الرسائل.')));
    const convs = S.data.convs || [], cur = convs.find(c => c.appointmentId === S.chatId), msgs = S.data.msgs || [];
    const other = c => role() === 'Customer' ? nm(c, 'barberName') : c.otherName;
    return shell(`<div class="eyebrow">${tx('Booking conversations', 'محادثات الحجوزات')}</div><h1 class="heading">${tx('Your', '')} <em>${tx('messages', 'رسائلك')}</em></h1>
      ${convs.length ? `<div class="card chatlayout"><div class="chatlist" role="list">${convs.map(c => `<button role="listitem" class="chatitem ${c.appointmentId === S.chatId ? 'active' : ''}" onclick="openChat(${c.appointmentId})"><div class="row1"><b>${esc(other(c))}</b>${c.unread ? `<span class="unread">${c.unread}</span>` : `<span class="tag ${statusClass(c.status)}">${statusName(c.status)}</span>`}</div><small>${esc(nm(c, 'serviceName'))} · ${dateLabel(c.date)} · ${timeLabel(c.time)}</small><small>${esc(c.lastMessage || tx('No messages yet', 'لا توجد رسائل بعد'))}</small></button>`).join('')}</div>
      <div class="chatbody">${cur ? `<div class="chathead"><div><b>${esc(other(cur))}</b><div class="hint-sm">${esc(nm(cur, 'serviceName'))} · ${dateLabel(cur.date)} · ${timeLabel(cur.time)}</div></div><span class="tag ${statusClass(cur.status)}">${statusName(cur.status)}</span></div>
      <div class="messages" id="msgs">${msgs.length ? msgs.map(m => `<div class="bubble ${m.mine ? 'mine' : ''}">${esc(m.body)}<small>${m.mine ? tx('You', 'أنت') : esc(m.senderName)} · ${ago(m.createdAt)}</small></div>`).join('') : `<div class="empty">${tx('Say hello to start the conversation.', 'ابدأ المحادثة برسالة.')}</div>`}</div>
      <form class="sendbar" onsubmit="sendMessage(event)"><input id="messageText" maxlength="1000" autocomplete="off" placeholder="${tx('Write a message...', 'اكتب رسالة...')}" aria-label="${tx('Message', 'الرسالة')}"><button class="btn gold">${tx('Send', 'إرسال')}</button></form>` : ''}</div></div>`
        : `<div class="card empty"><div class="empty-mark">⁣message⁣</div><h3>${tx('No conversations yet', 'لا توجد محادثات بعد')}</h3><p>${tx('Every booking opens a private chat with your barber.', 'كل حجز يفتح محادثة خاصة مع حلاقك.')}</p></div>`}`);
  }

  function notificationsPage() {
    if (!S.user) return shell(needSignIn(tx('Sign in to view notifications.', 'سجّل الدخول لعرض الإشعارات.')));
    const list = S.data.notes || [];
    const icon = t => ({ Message: '⁣message⁣', Accepted: '⁣check⁣', Declined: '⁣x⁣', Cancelled: '⁣x⁣', Suggested: '⁣clock⁣', Request: '⁣plus⁣', Booked: '⁣calendar⁣', Completed: '★', Reminder: '⁣clock⁣', Approval: '⁣check⁣', Waitlist: '⁣hourglass⁣', Reward: '⁣gift⁣', NewSalon: '⁣store⁣', SalonStatus: '⁣store⁣', Review: '★', NoShow: '⁣x⁣' })[t] || '⁣bell⁣';
    return shell(`<div class="page-intro"><div><div class="eyebrow">${tx('Activity center', 'مركز النشاط')}</div><h1 class="heading">${tx('Your', '')} <em>${tx('notifications', 'إشعاراتك')}</em></h1></div>${list.some(n => !n.isRead) ? `<button class="btn" onclick="readAll()">${tx('Mark all as read', 'تحديد الكل كمقروء')}</button>` : ''}</div>
      <div class="grid">${list.map(n => `<div class="card depth-card notif ${n.isRead ? 'read' : ''}"><span class="ico ${n.isRead ? 'read' : ''}">${icon(n.type)}</span><div class="body"><div class="appointment-title-row"><b>${esc(nm(n, 'title'))}</b><span class="tag ${n.isRead ? '' : 'blue'}">${n.isRead ? tx('Read', 'مقروء') : tx('New', 'جديد')}</span></div><p class="muted">${esc(nm(n, 'body'))}</p><small class="muted">${ago(n.createdAt)}</small></div>${n.isRead ? '' : `<button class="btn sm" onclick="markRead(${n.id})">${tx('Mark as read', 'تحديد كمقروء')}</button>`}</div>`).join('') || `<div class="card empty"><div class="empty-mark">⁣bell⁣</div>${tx('No notifications yet.', 'لا توجد إشعارات حالياً.')}</div>`}</div>`);
  }

  function bars(list) {
    const max = Math.max(1, ...list.map(x => x.amount));
    return `<div class="bars">${list.map(x => `<div class="bar"><b>${x.amount ? Math.round(x.amount) : ''}</b><div class="col" style="height:${Math.max(2, x.amount / max * 120)}px"></div><small>${new Intl.DateTimeFormat(isAR() ? 'ar-JO' : 'en-US', { weekday: 'short' }).format(dt(x.date))}</small></div>`).join('')}</div>`;
  }

  function dashboard() {
    if (!S.user) return shell(`<div class="card"><h2>${tx('Welcome to BARBERX', 'أهلاً بك في BARBERX')}</h2><p class="muted">${tx('Create an account or sign in to open your personal workspace.', 'أنشئ حساباً أو سجّل الدخول لفتح مساحة العمل الخاصة بك.')}</p><button class="btn gold" onclick="go('login')">${tx('Sign in', 'تسجيل الدخول')}</button></div>`);
    const r = role();
    if (r === 'Barber') return barberDashboard();
    if (r === 'SalonOwner') return ownerDashboard();
    if (r === 'Admin') return adminDashboard();
    const list = S.data.list || [], pending = list.filter(x => x.status === 'Pending').length, confirmed = list.filter(x => x.status === 'Confirmed').length, completed = list.filter(x => x.status === 'Completed').length;
    const now = new Date(), next = list.filter(x => new Date(x.date + 'T' + x.time) > now && ['Confirmed', 'Pending'].includes(x.status)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
    const visits = S.user.visits || 0;
    return shell(`<div class="dashboard-welcome"><div><div class="eyebrow">${tx('Personal workspace', 'مساحة العمل الشخصية')}</div><h1 class="heading">${tx('Welcome,', 'مرحباً،')} <em>${esc(S.user.fullName)}</em></h1><p class="muted">${tx('Your grooming schedule, all in one place.', 'مواعيد العناية الخاصة بك، كلها في مكان واحد.')}</p></div>${visits >= 3 ? `<span class="tag gold">★ ${tx('Regular customer', 'زبون دائم')}</span>` : ''}</div>
      <div class="stats"><div class="card stat depth-card"><small>${tx('Total appointments', 'إجمالي المواعيد')}</small><strong>${list.length}</strong></div><div class="card stat depth-card"><small>${tx('Pending requests', 'طلبات معلّقة')}</small><strong>${pending}</strong></div><div class="card stat depth-card"><small>${tx('Confirmed', 'مؤكدة')}</small><strong>${confirmed}</strong></div><div class="card stat depth-card"><small>${tx('Completed visits', 'زيارات مكتملة')}</small><strong>${completed}</strong><span class="stat-note">${tx('Every 10th visit is on the house', 'كل زيارة عاشرة مجانية')} · ${visits % 10}/10</span></div></div>
      ${next ? `<section class="card next-appointment depth-card"><div><div class="eyebrow">${tx('Your next appointment', 'موعدك القادم')}</div><h2>${esc(nm(next, 'serviceName'))}</h2><p>${dateLabel(next.date)} · ${timeLabel(next.time)}</p><span>${tx('With', 'مع')} ${esc(nm(next, 'barberName'))} · ${esc(nm(next, 'salonName'))}</span></div><div class="next-time"><strong>${timeLabel(next.time)}</strong><span class="tag ${statusClass(next.status)}">${statusName(next.status)} · ${jod(next.price)}</span><button class="btn gold" onclick="go('appointments')">${tx('View details', 'عرض التفاصيل')}</button></div></section>` : ''}
      <section class="card loyalty"><div><div class="eyebrow">BARBERX Rewards</div><h3>${S.user.rewardAvailable ? tx('Your next visit is FREE ⁣gift⁣', 'زيارتك الجاية مجانية ⁣gift⁣') : tx(`${9 - visits % 10} more visit${9 - visits % 10 === 1 ? '' : 's'} to a free cut`, `باقي ${9 - visits % 10} زيارات للحلاقة المجانية`)}</h3><p class="muted">${tx('Every 10th visit is on the house, it is applied automatically when you book.', 'كل زيارة عاشرة مجانية, بتنطبق تلقائياً لما تحجز.')}</p></div>
        <div class="punch">${Array.from({ length: 10 }, (_, i) => `<span class="${i < visits % 10 ? 'on' : ''} ${i === 9 ? 'gift' : ''}">${i === 9 ? '⁣gift⁣' : i < visits % 10 ? '⁣scissors⁣' : ''}</span>`).join('')}</div></section>
      <div class="grid cols"><div class="card depth-card"><div class="eyebrow">${tx('Quick action', 'إجراء سريع')}</div><h3>${tx('Find your next cut', 'احجز إطلالتك القادمة')}</h3><p class="muted">${tx('Choose a professional and reserve a time.', 'اختر حلاقاً محترفاً وحدد الوقت المناسب.')}</p><button class="btn gold" onclick="go('explore')">${tx('Find a barber', 'اكتشف الحلاقين')}</button></div>
      <div class="card depth-card"><div class="eyebrow">${tx('Communication', 'التواصل')}</div><h3>${tx('Talk directly', 'تواصل مباشرة')}</h3><p class="muted">${tx('Keep every booking conversation in one place.', 'احتفظ بجميع محادثات الحجوزات في مكان واحد.')}</p><button class="btn" onclick="go('messages')">${tx('Open messages', 'فتح الرسائل')}</button></div></div>
      <div class="sectionhead"><h3>${tx('Recent activity', 'النشاط الأخير')}</h3><button class="btn" onclick="go('appointments')">${tx('All appointments', 'كل المواعيد')}</button></div>
      <div class="card tablewrap depth-card"><table class="table"><thead><tr><th>${tx('SERVICE', 'الخدمة')}</th><th>${tx('BARBER', 'الحلاق')}</th><th>${tx('DATE', 'التاريخ')}</th><th>${tx('STATUS', 'الحالة')}</th></tr></thead><tbody>${list.slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 5).map(x => `<tr><td>${esc(nm(x, 'serviceName'))}</td><td>${esc(nm(x, 'barberName'))}</td><td>${dateLabel(x.date)} · ${timeLabel(x.time)}</td><td><span class="tag ${statusClass(x.status)}">${statusName(x.status)}</span></td></tr>`).join('') || `<tr><td colspan="4">${tx('No activity yet.', 'لا يوجد نشاط حتى الآن.')}</td></tr>`}</tbody></table></div>`);
  }

  /** Photo grid of a barber's work. own = the barber's own dashboard (can add / delete). */
  function portfolio(photos, own) {
    const add = own && photos.length < 12 ? `<label class="port port-add"><span>+</span><small>${tx('Add a photo', 'أضف صورة')}</small><input type="file" accept="image/jpeg,image/png,image/webp" onchange="addPhoto(this)" hidden></label>` : '';
    if (!photos.length && !add) return `<div class="empty-port"><span>⁣scissors⁣</span><p class="muted">${tx('No photos yet.', 'لا توجد صور بعد.')}</p></div>`;
    return `<div class="port-grid">${photos.map(p => `<figure class="port"><img src="${esc(p.url)}" alt="${esc(p.caption || '')}" loading="lazy">${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ''}${own ? `<button class="port-del" onclick="deletePhoto(${p.id})" aria-label="${tx('Delete photo', 'حذف الصورة')}">⁣x⁣</button>` : ''}</figure>`).join('')}${add}</div>`;
  }

  /** A barber's public page: profile, services, hours, work photos and reviews. */
  function barberPage() {
    const d = S.data.details;
    if (!d || !d.barber) return shell(`<div class="card empty"><h2>${tx('Barber not found', 'الحلاق غير موجود')}</h2><button class="btn gold" onclick="go('explore')">${tx('All barbers', 'كل الحلاقين')}</button></div>`);
    const b = d.barber, total = (d.breakdown || []).reduce((a, x) => a + x, 0);
    const revs = S.allReviews ? d.reviews : d.reviews.slice(0, 5);
    const dn = n => new Intl.DateTimeFormat(isAR() ? 'ar-JO' : 'en-US', { weekday: 'long' }).format(new Date(2026, 0, 4 + n));
    const canBook = !S.user || role() === 'Customer';
    const services = b.serviceIds.map(svc).filter(Boolean);
    return shell(`<button class="btn sm" onclick="go('explore')">${tx('← All barbers', 'كل الحلاقين →')}</button>
      <section class="card profile-hero depth-card"><div class="profile-medal">${medal(b.nameEn, b.photoUrl)}</div><div>
        <div class="eyebrow">${esc(nm(b, 'salonName'))} · ${esc(nm(b, 'city'))}</div><h1 class="heading">${esc(nm(b, 'name'))}</h1>
        <p class="muted">${esc(nm(b, 'specialty'))}</p>${nm(b, 'bio') ? `<p>${esc(nm(b, 'bio'))}</p>` : ''}
        <div class="profile-nums"><div><strong>${b.rating ? b.rating.toFixed(1) : '—'}</strong><small>${tx('Rating', 'التقييم')}</small></div><div><strong>${b.reviewsCount}</strong><small>${tx('Reviews', 'تقييم')}</small></div><div><strong>${b.yearsExperience}</strong><small>${tx('Years', 'سنوات خبرة')}</small></div><div><strong>${d.completedVisits}</strong><small>${tx('Visits', 'زيارة')}</small></div></div>
        ${canBook ? `<button class="btn gold" onclick="chooseBarber(${b.id})">${tx('Book now', 'احجز الآن')}</button>` : ''}</div></section>
      <div class="grid cols2" style="margin-top:16px"><div class="card depth-card"><div class="eyebrow">${tx('Menu', 'القائمة')}</div><h3>${tx('Services & prices', 'الخدمات والأسعار')}</h3>
        ${services.map(s => `<div class="summary-row"><span><b>${esc(nm(s, 'name'))}</b><br><small class="muted">${s.durationMinutes} ${tx('min', 'دقيقة')}</small></span><b class="price">${jod(s.price)}</b></div>`).join('') || `<p class="muted">—</p>`}</div>
        <div class="card depth-card"><div class="eyebrow">${tx('Availability', 'أوقات العمل')}</div><h3>${tx('Working hours', 'ساعات العمل')}</h3>
        ${(b.week || []).map(w => `<div class="summary-row"><span>${dn(w.day)}</span><b>${timeLabel(w.open)} – ${timeLabel(w.close)}</b></div>`).join('') || `<p class="muted">—</p>`}</div></div>
      <section class="card depth-card" style="margin-top:16px"><div class="eyebrow">${tx('Portfolio', 'معرض الأعمال')}</div><h3>${tx('Recent work', 'آخر الأعمال')}</h3>${portfolio(d.photos || [], false)}</section>
      <div class="grid reviews-grid" style="margin-top:16px"><div class="card rating-box depth-card"><strong>${b.rating ? b.rating.toFixed(1) : '—'}</strong><span class="stars">★★★★★</span><small class="muted">${total} ${tx('reviews', 'تقييم')}</small>
        ${(d.breakdown || []).map((c, i) => `<div class="rbar"><span>${5 - i}★</span><i><b style="width:${total ? Math.round(c / total * 100) : 0}%"></b></i><span>${c}</span></div>`).join('')}</div>
        <div class="card depth-card"><div class="eyebrow">${tx('What customers say', 'آراء الزبائن')}</div>
        ${revs.map(r => `<div class="review"><div class="summary-row" style="padding:0;border:0"><b>${esc(r.customerName)}</b><span class="stars">${'★'.repeat(r.rating)}</span></div><small class="muted">${esc(nm(r, 'serviceName'))} · ${dateLabel(r.createdAt.slice(0, 10))}</small>${r.comment ? `<p>${esc(say(r.comment))}</p>` : ''}</div>`).join('') || `<p class="muted">${tx('No reviews yet.', 'لا توجد تقييمات بعد.')}</p>`}
        ${!S.allReviews && d.reviews.length > 5 ? `<button class="btn sm" onclick="S_allReviews()">${tx('Show all reviews', 'عرض كل التقييمات')}</button>` : ''}</div></div>`);
  }

  function barberDashboard() {
    const s = S.data.summary || {}, list = S.data.list || [], p = S.data.profile || { serviceIds: [] }, hours = S.data.hours || [];
    const now = new Date(), next = list.filter(x => x.status === 'Confirmed' && new Date(x.date + 'T' + x.time) > now).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
    const pend = list.filter(x => x.status === 'Pending' && new Date(x.date + 'T' + x.time) > now).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const dn = d => new Intl.DateTimeFormat(isAR() ? 'ar-JO' : 'en-US', { weekday: 'long' }).format(new Date(2026, 0, 4 + d));
    return shell(`<div class="dashboard-welcome"><div><div class="eyebrow">${tx('Barber workspace', 'مساحة عمل الحلاق')}</div><h1 class="heading">${tx('Welcome,', 'مرحباً،')} <em>${esc(S.user.fullName)}</em></h1><p class="muted">${tx('Your chair, your requests and your week.', 'كرسيك وطلباتك وأسبوعك.')}</p></div></div>
      ${s.approved === false ? `<div class="notice">⁣hourglass⁣ ${tx('Your profile is waiting for the salon owner to approve it. Customers will see you once approved.', 'حسابك بانتظار موافقة مالك الصالون. سيظهر للعملاء بعد الموافقة.')}</div>` : ''}
      <div class="stats"><div class="card stat depth-card"><span class="stat-ico">⁣calendar⁣</span><small>${tx('Today', 'اليوم')}</small><strong>${s.todayCount ?? 0}</strong><span class="stat-note">${jod(s.todayRevenue || 0)}</span></div>
      <div class="card stat depth-card"><span class="stat-ico">⁣plus⁣</span><small>${tx('Pending requests', 'طلبات معلّقة')}</small><strong>${s.pendingCount ?? 0}</strong><span class="stat-note">${tx('Waiting for your answer', 'بانتظار ردك')}</span></div>
      <div class="card stat depth-card"><span class="stat-ico">⁣check⁣</span><small>${tx('Completed this week', 'مكتملة هذا الأسبوع')}</small><strong>${s.weekCompleted ?? 0}</strong></div>
      <div class="card stat depth-card"><span class="stat-ico">★</span><small>${tx('Rating', 'التقييم')}</small><strong>${s.rating ? s.rating.toFixed(1) : '—'}</strong><span class="stat-note">${s.reviewsCount || 0} ${tx('reviews', 'تقييم')}</span></div></div>
      ${next ? `<section class="card next-appointment depth-card"><div><div class="eyebrow">${tx('Next client', 'العميل القادم')}</div><h2>${esc(next.customerName)}${next.customerVisits >= 3 ? ` <span class="regular">★ ${tx('Regular', 'زبون دائم')}</span>` : ''}</h2><p>${esc(nm(next, 'serviceName'))} · ${dateLabel(next.date)}</p>${next.notes ? `<span>“${esc(next.notes)}”</span>` : ''}</div><div class="next-time"><strong>${timeLabel(next.time)}</strong><button class="btn" onclick="openChat(${next.id})">⁣message⁣ ${tx('Message', 'مراسلة')}</button></div></section>` : ''}
      <div class="grid cols2"><div class="card depth-card"><div class="sectionhead" style="margin-top:0"><div><div class="eyebrow">${tx('Earnings', 'الأرباح')}</div><h3>${tx('Last 7 days', 'آخر 7 أيام')}</h3></div><b class="price">${jod((s.earnings7 || []).reduce((a, x) => a + x.amount, 0))}</b></div>${bars(s.earnings7 || [])}</div>
      <div class="card depth-card"><div class="sectionhead" style="margin-top:0"><div><div class="eyebrow">${tx('Requests', 'الطلبات')}</div><h3>${tx('Waiting for you', 'بانتظارك')}</h3></div><button class="btn sm" onclick="setFilter('pending');go('appointments')">${tx('Open all', 'عرض الكل')}</button></div>
        ${pend.length ? pend.slice(0, 4).map(x => `<div class="summary-row"><span class="person">${medal(x.customerName)}<span><b>${esc(x.customerName)}</b><br><small class="muted">${esc(nm(x, 'serviceName'))} · ${dateLabel(x.date)} · ${timeLabel(x.time)}</small></span></span><span style="display:flex;gap:6px;align-items:center"><button class="btn green sm" onclick="respond(${x.id},'accept',this)" aria-label="${tx('Accept', 'قبول')}">⁣check⁣</button><button class="btn red sm" onclick="respond(${x.id},'decline',this)" aria-label="${tx('Decline', 'رفض')}">⁣x⁣</button></span></div>`).join('') : `<p class="muted">${tx('No pending requests.', 'لا توجد طلبات معلّقة.')}</p>`}</div></div>
      <div class="grid" style="margin-top:16px">
      <div class="card depth-card"><div class="eyebrow">${tx('Your week', 'أسبوعك')}</div><h3>${tx('Upcoming schedule', 'الجدول القادم')}</h3>${list.filter(x => ['Confirmed', 'Pending'].includes(x.status) && new Date(x.date + 'T' + x.time) > now).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 8).map(x => `<div class="summary-row"><span><b>${timeLabel(x.time)}</b> · ${esc(x.customerName)}<br><small class="muted">${dateLabel(x.date)} · ${esc(nm(x, 'serviceName'))}</small></span><span style="display:flex;gap:6px;align-items:center"><span class="tag ${statusClass(x.status)}">${statusName(x.status)}</span>${x.status === 'Confirmed' ? `<button class="btn red sm" onclick="barberCancel(${x.id},this)" aria-label="${tx('Cancel appointment', 'إلغاء الموعد')}">⁣x⁣</button>` : ''}</span></div>`).join('') || `<p class="muted">${tx('Nothing booked yet.', 'لا توجد حجوزات بعد.')}</p>`}</div></div>
      <section class="card depth-card" style="margin-top:16px"><div class="sectionhead" style="margin-top:0"><div><div class="eyebrow">${tx('Portfolio', 'معرض الأعمال')}</div><h3>${tx('Your photos & work', 'صورك وأعمالك')}</h3><p class="hint-sm">${tx('Customers see these on your public profile. Up to 12 photos (JPEG/PNG/WebP, 3 MB).', 'بيشوفها الزبائن على صفحتك. لحد 12 صورة (JPEG/PNG/WebP، 3 ميغا).')}</p></div>
        <span class="person" style="gap:8px">${medal(S.user.fullName, (S.data.details || {}).barber ? S.data.details.barber.photoUrl : null)}<label class="btn sm">${tx('Change profile photo', 'غيّر صورتك')}<input type="file" accept="image/jpeg,image/png,image/webp" onchange="uploadAvatar(this)" hidden></label><button class="btn sm" onclick="openBarber(${S.user.barberId})">${tx('View my public page', 'شوف صفحتي')}</button></span></div>
        ${portfolio((S.data.details || {}).photos || [], true)}</section>
      <form class="card depth-card" style="margin-top:16px" onsubmit="saveHours(event)"><div class="eyebrow">${tx('Availability', 'أوقات العمل')}</div><h3>${tx('Weekly working hours', 'ساعات العمل الأسبوعية')}</h3><p class="hint-sm">${tx('Customers only see free times inside these hours. Existing bookings are kept.', 'يرى العملاء الأوقات المتاحة ضمن هذه الساعات فقط. الحجوزات الحالية تبقى كما هي.')}</p>
        <div class="hours"><div class="hrow head"><span>${tx('DAY', 'اليوم')}</span><span>${tx('OPEN', 'دوام')}</span><span>${tx('FROM', 'من')}</span><span>${tx('TO', 'إلى')}</span><span class="brk">${tx('BREAK', 'استراحة')}</span><span class="brk">${tx('UNTIL', 'حتى')}</span></div>
        ${hours.map(h => `<div class="hrow" data-day="${h.day}"><b>${dn(h.day)}</b><button type="button" class="toggle ${h.off ? '' : 'on'}" role="switch" aria-checked="${!h.off}" aria-label="${dn(h.day)}" onclick="this.classList.toggle('on');this.setAttribute('aria-checked',this.classList.contains('on'))"></button><input type="time" step="1800" name="open" value="${h.open || '10:00'}"><input type="time" step="1800" name="close" value="${h.close || '22:00'}"><input class="brk" type="time" step="1800" name="bs" value="${h.breakStart || ''}"><input class="brk" type="time" step="1800" name="be" value="${h.breakEnd || ''}"></div>`).join('')}</div>
        <button class="btn gold" style="margin-top:12px">${tx('Save hours', 'حفظ الساعات')}</button></form>`);
  }

  function ownerDashboard() {
    const o = S.data.owner; if (!o) return shell('');
    return shell(`<div class="dashboard-welcome"><div><div class="eyebrow">${tx('Salon owner', 'مالك الصالون')} · ${esc(nm(o.salon, 'city'))}</div><h1 class="heading"><em>${esc(nm(o.salon, 'name'))}</em></h1><p class="muted">${esc(nm(o.salon, 'address') || '')}</p></div></div>
      ${o.salon.isActive === false ? `<div class="card depth-card role-banner warn"><b>⏳ ${tx('Your salon is waiting for BARBERX approval', 'صالونك بانتظار موافقة إدارة BARBERX')}</b><p class="muted">${tx('Customers can’t see it yet. You will be notified as soon as it is approved.', 'الزبائن ما بيشوفوه لسا. رح يوصلك إشعار أول ما توافق الإدارة.')}</p></div>` : ''}
      <div class="role-scope">${tx('You manage', 'صلاحياتك')}: <span>⁣scissors⁣ ${tx('your barbers', 'حلاقين صالونك')}</span><span>⁣store⁣ ${tx('your salon details', 'معلومات صالونك')}</span><span>⁣calendar⁣ ${tx('your salon’s bookings', 'حجوزات صالونك')}</span><span>⁣bell⁣ ${tx('alerts: bookings, cancellations, no-shows, low ratings', 'تنبيهات: حجوزات، إلغاءات، عدم حضور، تقييمات منخفضة')}</span></div>
      <div class="stats"><div class="card stat depth-card"><span class="stat-ico">⁣calendar⁣</span><small>${tx('Bookings today', 'حجوزات اليوم')}</small><strong>${o.todayCount}</strong></div><div class="card stat depth-card"><span class="stat-ico">⁣plus⁣</span><small>${tx('Pending requests', 'طلبات معلّقة')}</small><strong>${o.pendingCount}</strong></div><div class="card stat depth-card"><span class="stat-ico">⁣tag⁣</span><small>${tx('Revenue this month', 'إيراد هذا الشهر')}</small><strong>${Math.round(o.revenueMonth)}</strong><span class="stat-note">${tx('JOD', 'د.أ')}</span></div><div class="card stat depth-card"><span class="stat-ico">⁣user⁣</span><small>${tx('Customers served', 'عملاء الصالون')}</small><strong>${o.customers}</strong></div></div>
      <div class="grid cols2"><div class="card depth-card"><div class="eyebrow">${tx('Revenue', 'الإيرادات')}</div><h3>${tx('Last 7 days', 'آخر 7 أيام')}</h3>${bars(o.revenue7)}</div>
      <div class="card depth-card"><div class="eyebrow">${tx('Team', 'الفريق')}</div><h3>${tx('Your barbers', 'حلاقو الصالون')}</h3>${o.barbers.map(b => `<div class="summary-row"><span class="person">${medal(b.nameEn, b.photoUrl)}<span><b>${esc(nm(b, 'name'))}</b><br><small class="muted">★ ${b.rating || '—'} · ${b.completed30} ${tx('visits / 30 days', 'زيارة / 30 يوماً')} · ${b.upcoming} ${tx('upcoming', 'قادمة')}</small></span></span><span style="display:flex;align-items:center;gap:8px"><small class="muted">${b.isActive ? tx('Visible', 'ظاهر') : tx('Awaiting approval', 'بانتظار الموافقة')}</small><button type="button" class="toggle ${b.isActive ? 'on' : ''}" role="switch" aria-checked="${b.isActive}" aria-label="${esc(nm(b, 'name'))}" onclick="setBarberActive(${b.id},${!b.isActive},'owner')"></button></span></div>`).join('')}</div></div>
      <div class="sectionhead"><h3>${tx('Upcoming bookings', 'الحجوزات القادمة')}</h3><button class="btn" onclick="go('appointments')">${tx('All bookings', 'كل الحجوزات')}</button></div>
      <div class="card tablewrap depth-card"><table class="table"><thead><tr><th>${tx('CUSTOMER', 'العميل')}</th><th>${tx('SERVICE', 'الخدمة')}</th><th>${tx('BARBER', 'الحلاق')}</th><th>${tx('DATE', 'التاريخ')}</th><th>${tx('STATUS', 'الحالة')}</th></tr></thead><tbody>${o.upcoming.slice(0, 8).map(x => `<tr><td>${esc(x.customerName)}</td><td>${esc(nm(x, 'serviceName'))}</td><td>${esc(nm(x, 'barberName'))}</td><td>${dateLabel(x.date)} · ${timeLabel(x.time)}</td><td><span class="tag ${statusClass(x.status)}">${statusName(x.status)}</span></td></tr>`).join('') || `<tr><td colspan="5">${tx('No upcoming bookings.', 'لا توجد حجوزات قادمة.')}</td></tr>`}</tbody></table></div>`);
  }

  function adminDashboard() {
    const s = S.data.stats || {}, bs = S.data.barbers || [];
    return shell(`<div class="dashboard-welcome"><div><div class="eyebrow">${tx('Platform admin', 'إدارة المنصة')}</div><h1 class="heading">BARBER<em>X</em> ${tx('control', 'التحكم')}</h1></div></div>
      <div class="role-scope">${tx('You manage', 'صلاحياتك')}: <span>⁣store⁣ ${tx('all salons', 'كل الصالونات')}</span><span>⁣tag⁣ ${tx('services & prices', 'الخدمات والأسعار')}</span><span>⁣shield⁣ ${tx('any barber on the platform', 'أي حلاق بالمنصة')}</span><span>⁣bell⁣ ${tx('alerts: new salons, 1★ complaints', 'تنبيهات: صالونات جديدة، شكاوى 1★')}</span></div>
      <div class="stats"><div class="card stat depth-card"><small>${tx('Customers', 'العملاء')}</small><strong>${s.customers ?? 0}</strong></div><div class="card stat depth-card"><small>${tx('Bookings today', 'حجوزات اليوم')}</small><strong>${s.appointmentsToday ?? 0}</strong></div><div class="card stat depth-card"><small>${tx('Upcoming confirmed', 'القادمة المؤكدة')}</small><strong>${s.upcoming ?? 0}</strong></div><div class="card stat depth-card"><small>${tx('Revenue this month', 'إيراد الشهر')}</small><strong>${Math.round(s.revenueMonth || 0)}</strong><span class="stat-note">${tx('JOD', 'د.أ')}</span></div></div>
      <div class="grid cols2"><div class="card depth-card"><div class="eyebrow">${tx('Revenue', 'الإيرادات')}</div><h3>${tx('Last 7 days', 'آخر 7 أيام')}</h3>${bars(s.revenue7 || [])}</div>
      <div class="card depth-card"><div class="eyebrow">${tx('Barbers', 'الحلاقون')}</div><h3>${tx('Approve & manage', 'الموافقة والإدارة')}</h3>${bs.map(b => `<div class="summary-row"><span class="person">${medal(b.nameEn, b.photoUrl)}<span><b>${esc(nm(b, 'name'))}</b><br><small class="muted">${esc(b.email)} · ★ ${b.rating || '—'}</small></span></span><button type="button" class="toggle ${b.isActive ? 'on' : ''}" role="switch" aria-checked="${b.isActive}" aria-label="${esc(nm(b, 'name'))}" onclick="setBarberActive(${b.id},${!b.isActive},'admin')"></button></div>`).join('')}</div></div>
      <section class="card depth-card" style="margin-top:16px"><div class="eyebrow">${tx('Salons', 'الصالونات')}</div><h3>${tx('Approve & suspend salons', 'الموافقة على الصالونات وإيقافها')}</h3><p class="hint-sm">${tx('New salons wait here for your approval. A suspended salon and its barbers disappear from the site, and its owner is notified.', 'الصالونات الجديدة بتستنى موافقتك هون. الصالون الموقوف بيختفي هو وحلاقينه من الموقع، وبيوصل مالكه إشعار.')}</p>
        ${(S.data.salons || []).map(x => `<div class="summary-row"><span class="person"><span class="salon-ico">⁣store⁣</span><span><b>${esc(nm(x, 'name'))}</b><br><small class="muted">${esc(nm(x, 'city'))} · ${x.barbersCount} ${tx('barbers', 'حلاقين')}</small></span></span><span style="display:flex;align-items:center;gap:8px">${x.isActive ? `<small class="muted">${tx('Live', 'ظاهر')}</small>` : `<span class="tag red">${tx('Waiting / suspended', 'بانتظار الموافقة أو موقوف')}</span>`}<button type="button" class="toggle ${x.isActive ? 'on' : ''}" role="switch" aria-checked="${x.isActive}" aria-label="${esc(nm(x, 'name'))}" onclick="setSalonActive(${x.id},${!x.isActive},this)"></button></span></div>`).join('') || `<p class="muted">—</p>`}</section>
      <section class="card depth-card" style="margin-top:16px"><div class="eyebrow">${tx('Services & prices', 'الخدمات والأسعار')}</div><h3>${tx('Manage services', 'إدارة الخدمات')}</h3><p class="hint-sm">${tx('Changes apply to new bookings; existing bookings keep their price.', 'التعديل بينطبق على الحجوزات الجديدة؛ الحجوزات القديمة بتحافظ على سعرها.')}</p>
        <div class="tablewrap"><table class="table svc-table"><thead><tr><th>${tx('NAME (EN)', 'الاسم (EN)')}</th><th>${tx('NAME (AR)', 'الاسم (عربي)')}</th><th>${tx('MINUTES', 'الدقائق')}</th><th>${tx('PRICE (JOD)', 'السعر (د.أ)')}</th><th>${tx('ACTIVE', 'فعّالة')}</th><th></th></tr></thead><tbody>
        ${[...(S.data.services || []), { id: 0, nameEn: '', nameAr: '', durationMinutes: 30, price: 10, isActive: true }].map(x => `<tr data-svc="${x.id}"><td><input class="input" name="nameEn" value="${esc(x.nameEn)}" placeholder="${x.id ? '' : tx('New service…', 'خدمة جديدة…')}"></td><td><input class="input" dir="rtl" name="nameAr" value="${esc(x.nameAr)}"></td><td><input class="input" type="number" min="5" max="240" step="5" name="durationMinutes" value="${x.durationMinutes}"></td><td><input class="input" type="number" min="0" max="999" step="0.5" name="price" value="${x.price}"></td><td><input type="checkbox" name="isActive" ${x.isActive ? 'checked' : ''} aria-label="${tx('Active', 'فعّالة')}"></td><td><button class="btn ${x.id ? '' : 'gold'} sm" onclick="saveService(${x.id},this)">${x.id ? tx('Save', 'حفظ') : tx('Add', 'إضافة')}</button></td></tr>`).join('')}</tbody></table></div></section>`);
  }

  // Sign-in / sign-up: the BARBERX scene (the barber pushing the sign-in card). The real form is mapped onto the
  // card in the picture with a CSS perspective transform, so it looks like he is holding our actual form.
  const CARD_QUAD = { tl: [734, 113], tr: [1238, 85], bl: [706, 766], br: [1242, 772] };   // card corners in the 1672x941 picture
  const HOT = [   // clickable areas drawn in the picture: [x, y, w, h, action]
    [92, 10, 262, 152, "go('home')"], [88, 245, 280, 58, "go('booking')"], [88, 323, 274, 58, "go('explore')"],
    [88, 402, 258, 58, "goSec('services')"], [88, 483, 266, 58, "go('appointments')"], [1322, 36, 157, 42, 'toggleLang()'],
  ];
  const SVG = {
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 3v3M16 3v3M7.5 13.5h.01M12 13.5h.01M16.5 13.5h.01M7.5 17h.01M12 17h.01"/></svg>',
    enter: '<svg class="flip" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h3a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-3M10 17l5-5-5-5M15 12H3"/></svg>',
  };
  function auth() {
    const reg = S.page === 'register', r = S.role, salons = S.cat?.salons || [];
    const demo = [['customer@barberx.demo', tx('Customer', 'العميل'), 'user', 'g'], ['barber1@barberx.demo', tx('Barber', 'الحلاق'), 'scissors', 'r'], ['owner@barberx.demo', tx('Salon owner', 'مالك الصالون'), 'store', 'r'], ['admin@barberx.demo', tx('Admin', 'المدير'), 'shield', 'g']];
    const nav = [[tx('Book Appointments', 'احجز موعدك'), "go('booking')", SVG.cal], [tx('Choose Your Barber', 'اختر حلاقك'), "go('explore')", I('user')],
      [tx('Explore Services', 'تصفّح الخدمات'), "goSec('services')", I('scissors')], [tx('Track Your Bookings', 'تابع حجوزاتك'), "go('appointments')", I('clock')]];
    const lang = extra => `<div class="bxl-lang ${extra}" role="group" aria-label="${tx('Language', 'اللغة')}"><button type="button" class="${isAR() ? '' : 'on'}" ${isAR() ? 'onclick="toggleLang()"' : 'aria-current="true"'}>EN</button><button type="button" class="${isAR() ? 'on' : ''}" ${isAR() ? 'aria-current="true"' : 'onclick="toggleLang()"'}>عربي</button></div>`;
    const ctl = (icon, input) => `<div class="bxl-control">${icon}${input}</div>`;
    return `<div class="bxl"><div class="bxl-stage" id="authStage">
      <img class="bxl-img" src="images/barberx-login.jpg" alt="${tx('A barber pushing the BARBERX sign-in card in a barbershop', 'حلاق بيدفع بطاقة تسجيل الدخول في صالون BARBERX')}">
      <button class="bxl-logo" onclick="go('home')" aria-label="BARBERX"></button>
      ${lang('stage')}
      <nav class="bxl-side" aria-label="${tx('Shortcuts', 'اختصارات')}">${nav.map(([l, act, ic]) => `<button type="button" onclick="${act}">${ic}<span>${l}</span></button>`).join('')}</nav>
      <div class="bxl-wrap"><main class="bxl-card${reg ? ' reg' : ''}${S.authError ? ' shake' : ''}" id="authBox">
        ${lang('mobile')}
        <div class="bxl-head"><div class="bxl-badge">${I('scissors')}</div>
          <h1>${reg ? tx('Create <em>account</em>', 'إنشاء <em>حساب</em>') : tx('Welcome <em>Back</em>', 'مرحباً <em>بعودتك</em>')}</h1>
          <p class="bxl-sub">${reg ? tx('It takes less than a minute.', 'ما بياخذ أكثر من دقيقة.') : tx('Sign in to manage your appointments and messages.', 'سجّل الدخول لإدارة مواعيدك ورسائلك.')}</p></div>
        ${reg ? `<div class="rolepick bxl-roles" role="radiogroup">${[['Customer', '⁣user⁣', tx('Customer', 'عميل')], ['Barber', '⁣scissors⁣', tx('Barber', 'حلاق')], ['Salon Owner', '⁣store⁣', tx('Salon Owner', 'مالك صالون')]].map(([k, i, l]) => `<button type="button" role="radio" aria-checked="${r === k}" class="${r === k ? 'active' : ''}" onclick="setRole('${k}')">${i} ${l}</button>`).join('')}</div>` : ''}
        <form class="bxl-form" onsubmit="${reg ? 'register(event)' : 'login(event)'}" novalidate>
          ${reg ? `<div class="bxl-field"><label for="name">${tx('Full name', 'الاسم الكامل')}</label>${ctl(I('user'), '<input id="name" autocomplete="name" required>')}</div>` : ''}
          <div class="bxl-field"><label for="email">${tx('Email address', 'البريد الإلكتروني')}</label>${ctl(SVG.mail, '<input id="email" type="email" dir="ltr" autocomplete="email" placeholder="name@barberx.demo" required>')}</div>
          <div class="bxl-field"><label for="password">${tx('Password', 'كلمة المرور')}</label>${ctl(SVG.lock, `<input id="password" type="${S.showPw ? 'text' : 'password'}" dir="ltr" minlength="6" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="••••••••" required><button type="button" class="bxl-eye" onclick="togglePw()" aria-label="${tx('Show password', 'إظهار كلمة المرور')}">${S.showPw ? '⁣eyeoff⁣' : '⁣eye⁣'}</button>`)}</div>
          ${reg ? `<div class="bxl-field"><label for="confirm">${tx('Confirm password', 'تأكيد كلمة المرور')}</label>${ctl(SVG.lock, '<input id="confirm" type="password" dir="ltr" autocomplete="new-password" required>')}</div>
          ${r === 'Barber' ? `<div class="bxl-field"><label for="salonId">${tx('Your salon', 'الصالون الذي تعمل فيه')}</label>${ctl(I('store'), `<select id="salonId">${salons.map(s => `<option value="${s.id}">${esc(nm(s, 'name'))}, ${esc(nm(s, 'city'))}</option>`).join('')}</select>`)}</div>
            <div class="bxl-row2"><div class="bxl-field"><label for="spec">${tx('Specialty', 'التخصص')}</label>${ctl('', `<input id="spec" maxlength="120" placeholder="${tx('e.g. Skin fades', 'مثال: سكين فيد')}">`)}</div><div class="bxl-field"><label for="years">${tx('Years of experience', 'سنوات الخبرة')}</label>${ctl('', '<input id="years" type="number" min="0" max="60" value="1">')}</div></div>
            <p class="bxl-hint">${tx('The salon owner approves your profile before customers can book you.', 'يوافق مالك الصالون على ملفك قبل أن يتمكن العملاء من الحجز عندك.')}</p>` : ''}
          ${r === 'Salon Owner' ? `<div class="bxl-row2"><div class="bxl-field"><label for="salonName">${tx('Salon name', 'اسم الصالون')}</label>${ctl('', '<input id="salonName" maxlength="100">')}</div><div class="bxl-field"><label for="city">${tx('City', 'المدينة')}</label>${ctl('', `<input id="city" maxlength="60" placeholder="${tx('Amman', 'عمّان')}">`)}</div></div>` : ''}` : ''}
          <div class="err bxl-err" role="alert">${esc(S.authError)}</div>
          <button class="bxl-btn">${SVG.enter}<span>${reg ? tx('Create account', 'إنشاء الحساب') : tx('Sign in', 'تسجيل الدخول')}</span></button>
        </form>
        ${S.gcid ? `<div class="or"><span>${tx('or', 'أو')}</span></div><div id="gbtn" class="gbtn"></div>` : ''}
        ${reg ? '' : `<section class="bxl-demo"><div class="bxl-demo-head"><b>${tx('Demo accounts · tap to fill in', 'حسابات تجريبية · اضغط لتعبئة البيانات')}</b><span class="bxl-pill">Barber123!</span></div>
          <div class="bxl-accounts">${demo.map(([e, l, ic, c]) => `<button type="button" class="bxl-acc" onclick="fillDemo('${e}')"><span class="bxl-ico ${c}">${I(ic)}</span><span class="bxl-acc-t"><strong>${l}</strong><small>${e}</small></span></button>`).join('')}</div></section>`}
        <p class="bxl-foot">${reg ? tx('Already registered?', 'لديك حساب بالفعل؟') : tx('New to BARBERX?', 'جديد في BARBERX؟')} <a href="#" onclick="event.preventDefault();go('${reg ? 'login' : 'register'}')">${reg ? tx('Sign in', 'تسجيل الدخول') : tx('Create account', 'إنشاء حساب')}</a></p>
      </main></div>
    </div></div>`;
  }
  /** Maps the 520x660 form box onto the card's four corners (homography -> CSS matrix3d). */
  function fitAuthCard() {
    const st = $('#authStage'), card = $('#authCard');
    if (!st || !card) return;
    if (matchMedia('(max-width: 760px)').matches) { card.style.transform = ''; return; }
    const k = st.clientWidth / 1672, P = n => CARD_QUAD[n].map(v => v * k);
    const W = 520, H = 660;
    const adj = m => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
    const mm = (a, b) => { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let v = 0; for (let q = 0; q < 3; q++) v += a[3 * i + q] * b[3 * q + j]; c[3 * i + j] = v; } return c; };
    const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
    const basis = (p1, p2, p3, p4) => { const m = [p1[0], p2[0], p3[0], p1[1], p2[1], p3[1], 1, 1, 1], v = mv(adj(m), [p4[0], p4[1], 1]); return mm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
    const t = mm(basis(P('tl'), P('tr'), P('bl'), P('br')), adj(basis([0, 0], [W, 0], [0, H], [W, H]))).map((v, _, a) => v / a[8]);
    card.style.transform = `matrix3d(${t[0]},${t[3]},0,${t[6]},${t[1]},${t[4]},0,${t[7]},0,0,1,0,${t[2]},${t[5]},0,${t[8]})`;
  }
  window.addEventListener('resize', fitAuthCard);

  /* Google sign-in (only when Google:ClientId is set in appsettings.json) */
  function mountGoogle() {
    const draw = () => {
      if (!window.google?.accounts?.id || !$('#gbtn')) return;
      google.accounts.id.initialize({ client_id: S.gcid, callback: async r => {
        try { S.user = await Api.googleLogin(r.credential); toast(tx('Welcome ', 'أهلاً ') + S.user.fullName); go('dashboard'); } catch (e) { S.authError = errText(e); render(); }
      } });
      google.accounts.id.renderButton($('#gbtn'), { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: S.lang, width: 300 });
    };
    if (window.google?.accounts?.id) return draw();
    if (!document.getElementById('gsi')) { const sc = document.createElement('script'); sc.id = 'gsi'; sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true; sc.onload = draw; document.head.appendChild(sc); }
  }

  /* ---------------- render ---------------- */
  function render() {
    app.className = isAR() ? 'app rtl' : 'app';
    app.dir = isAR() ? 'rtl' : 'ltr';
    document.documentElement.lang = S.lang; document.documentElement.dir = isAR() ? 'rtl' : 'ltr';
    const p = S.page;
    app.innerHTML = iconize(['login', 'register'].includes(p) ? auth() : p === 'explore' ? explore() : p === 'booking' ? booking() : p === 'appointments' ? appointments()
      : p === 'messages' ? messages() : p === 'dashboard' ? dashboard() : p === 'notifications' ? notificationsPage() : p === 'barber' ? barberPage() : home());
    const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight;
    if ($('#gbtn')) mountGoogle();
    if ($('#authStage')) fitAuthCard();
    const st = $('.stage3d'); if (st && window.BX3D) window.BX3D.mount(st);
  }
  window.addEventListener('bx3d-ready', () => { const st = $('.stage3d'); if (st) window.BX3D.mount(st); });

  /* ---------------- actions ---------------- */
  const busy = async (btn, fn) => { if (btn) btn.disabled = true; try { await fn(); } catch (e) { toast(errText(e), true); if (btn) btn.disabled = false; } };
  const refresh = () => go(S.page, { quiet: true, keepScroll: true });
  Object.assign(window, {
    toggleLang() { S.lang = isAR() ? 'en' : 'ar'; LS.set('bx_lang', S.lang); render(); },
    logout() { Api.logout(); S.user = null; S.data = {}; S.chatId = 0; go('home'); toast(tx('Signed out', 'تم تسجيل الخروج')); },
    setRole(r) { S.role = r; S.authError = ''; render(); },
    togglePw() { const v = { e: $('#email')?.value, p: $('#password')?.value, n: $('#name')?.value }; S.showPw = !S.showPw; render(); if ($('#email')) $('#email').value = v.e || ''; if ($('#password')) $('#password').value = v.p || ''; if ($('#name')) $('#name').value = v.n || ''; },
    fillDemo(e) { $('#email').value = e; $('#password').value = 'Barber123!'; $('#password').focus(); },
    async login(e) {
      e.preventDefault(); S.authError = '';
      const email = $('#email').value.trim(), pw = $('#password').value;
      if (!email || !pw) { S.authError = tx('Enter your email and password.', 'أدخل البريد الإلكتروني وكلمة المرور.'); return render(); }
      try { S.user = await Api.login(email, pw); toast(tx('Welcome back ', 'مرحباً بعودتك ') + S.user.fullName); go('dashboard'); }
      catch (err) { S.authError = errText(err); render(); $('#email').value = email; }
    },
    async register(e) {
      e.preventDefault(); S.authError = '';
      const v = id => ($('#' + id)?.value || '').trim();
      if (v('password') !== $('#confirm').value) { S.authError = tx('Passwords do not match', 'كلمتا المرور غير متطابقتين'); return render(); }
      if (v('password').length < 6) { S.authError = tx('Password must be at least 6 characters', 'كلمة المرور 6 أحرف على الأقل'); return render(); }
      const body = { fullName: v('name'), email: v('email'), password: $('#password').value, phone: null,
        accountType: S.role === 'Barber' ? 'barber' : S.role === 'Salon Owner' ? 'owner' : 'customer',
        salonId: S.role === 'Barber' ? +v('salonId') : null, specialty: v('spec') || null, yearsExperience: S.role === 'Barber' ? +v('years') || 0 : null,
        salonName: v('salonName') || null, city: v('city') || null };
      try { S.user = await Api.register(body); S.cat = null; toast(tx('Account created', 'تم إنشاء الحساب بنجاح')); go('dashboard'); }
      catch (err) { S.authError = errText(err); const keep = { n: body.fullName, e: body.email }; render(); if ($('#name')) $('#name').value = keep.n; $('#email').value = keep.e; }
    },
    chooseBarber(id) { S.barber = id; S.time = null; go(S.user ? 'booking' : 'login'); if (!S.user) toast(tx('Sign in to book an appointment', 'سجّل الدخول لحجز موعد')); },
    S_allReviews() { S.allReviews = true; render(); },
    openBarber(id) { S.allReviews = false; S.view = id; LS.set('bx_view', id); go('barber'); },
    S_book(barberId, serviceId) { S.barber = barberId; S.service = serviceId; S.time = null; go(S.user ? 'booking' : 'login'); },
    async joinWait(btn) { await busy(btn, async () => { await Api.post('/api/waitlist', { barberId: S.barber, serviceId: S.service, date: S.date }); toast(tx('You’ll be notified if a time opens.', 'رح نبلغك إذا انفتح وقت.')); refresh(); }); },
    async leaveWait(id) { try { await Api.del(`/api/waitlist/${id}`); refresh(); } catch (e) { toast(errText(e), true); } },
    async addPhoto(inp) {
      const f = inp.files && inp.files[0]; if (!f) return;
      const caption = prompt(tx('Caption (optional):', 'وصف الصورة (اختياري):'), '') || '';
      try { await Api.upload('/api/barber-panel/photos', f, { caption }); toast(tx('Photo added.', 'تمت إضافة الصورة.')); refresh(); } catch (e) { toast(errText(e), true); }
    },
    async deletePhoto(id) { try { await Api.del(`/api/barber-panel/photos/${id}`); refresh(); } catch (e) { toast(errText(e), true); } },
    async uploadAvatar(inp) { const f = inp.files && inp.files[0]; if (!f) return; try { await Api.upload('/api/barber-panel/avatar', f); S.cat = null; toast(tx('Profile photo updated.', 'تم تحديث صورتك.')); refresh(); } catch (e) { toast(errText(e), true); } },
    async saveService(id, btn) {
      const row = btn.closest('tr'), v = n => row.querySelector(`[name=${n}]`);
      const body = { nameEn: v('nameEn').value.trim(), nameAr: v('nameAr').value.trim(), durationMinutes: +v('durationMinutes').value, price: +v('price').value, isActive: v('isActive').checked };
      if (!body.nameEn || !body.nameAr) return toast(tx('Enter the name in English and Arabic.', 'اكتب الاسم بالإنجليزي والعربي.'), true);
      const old = (S.data.services || []).find(x => x.id === id) || {};
      await busy(btn, async () => { if (id) await Api.put(`/api/admin/services/${id}`, { ...old, ...body }); else await Api.post('/api/admin/services', body); S.cat = null; toast(tx('Service saved.', 'تم حفظ الخدمة.')); refresh(); });
    },
    async goSec(k) {
      if (S.page !== 'home') await go('home');
      const el = document.getElementById('sec-' + k); if (el) el.scrollIntoView({ block: 'start' });
    },
    bookService(id) { S.svcFilter = id; S.service = id; go('explore'); },
    bookSalon(id) { const x = (S.cat?.salons || []).find(v => v.id === id); S.q = x ? nm(x, 'name') : ''; S.svcFilter = 0; go('explore'); },
    filterBarbers(q) { S.q = q; const el = $('#barbercards'); if (el) el.innerHTML = iconize(cardBarbers(filteredBarbers())); },
    setSvcFilter(id) { S.svcFilter = id; render(); },
    async pickBarber(id) { S.barber = id; S.time = null; await loadSlots(); render(); },
    async pickService(id) { S.service = id; await loadSlots(); render(); },
    async pickDate(d) { if (!d) return; S.date = d; S.time = null; await loadSlots(); render(); },
    pickTime(t) { S.time = t; render(); },
    async createBooking(btn) {
      await busy(btn, async () => {
        const a = await Api.post('/api/appointments', { barberId: S.barber, serviceId: S.service, date: S.date, time: S.time, notes: $('#notes').value });
        toast(tx('Your request was sent to the barber.', 'تم إرسال طلبك إلى الحلاق.')); S.apFilter = 'all'; S.time = null; S.cat = null; S.chatId = a.id; go('appointments');
      });
    },
    setFilter(k) { S.apFilter = k; if (S.page === 'appointments') render(); },
    async cancelAppt(id, btn) { await busy(btn, async () => { await Api.post(`/api/appointments/${id}/cancel`); toast(tx('Appointment cancelled.', 'تم إلغاء الموعد.')); S.cat = null; refresh(); }); },
    async answerSuggestion(id, accept, btn) { await busy(btn, async () => { await Api.post(`/api/appointments/${id}/suggestion`, { accept }); toast(accept ? tx('New time confirmed.', 'تم تأكيد الوقت الجديد.') : tx('Request cancelled.', 'تم إلغاء الطلب.')); refresh(); }); },
    async rate(id, n) { try { await Api.post(`/api/appointments/${id}/review`, { rating: n, comment: ($('#rc-' + id)?.value || '').trim() || null }); toast(tx('Thanks for rating!', 'شكراً على تقييمك!')); S.cat = null; refresh(); } catch (e) { toast(errText(e), true); } },
    async respond(id, action, btn) { await busy(btn, async () => { await Api.patch(`/api/barber-panel/appointments/${id}/respond`, { action }); toast(tx('The customer has been notified.', 'تم إشعار العميل.')); refresh(); }); },
    async openSuggest(id) {
      const x = (S.data.list || []).find(a => a.id === id); if (!x) return;
      try {
        const d = await Api.get(`/api/barbers/${x.barberId}/slots?serviceId=${x.serviceId}&date=${x.date}`);
        S.suggest = { id, times: d.slots.filter(s => s.state === 'free' && s.time !== x.time).map(s => s.time) }; render();
      } catch (e) { toast(errText(e), true); }
    },
    async sendSuggestion(id, btn) { const t = $('#sg-' + id)?.value; if (!t) return; await busy(btn, async () => { await Api.patch(`/api/barber-panel/appointments/${id}/respond`, { action: 'suggest', time: t }); S.suggest = null; toast(tx('Suggestion sent to the customer.', 'تم إرسال الاقتراح للعميل.')); refresh(); }); },
    async setSalonActive(id, active, btn) {
      try { await Api.patch(`/api/admin/salons/${id}/active`, { isActive: active }); S.cat = null; toast(active ? tx('Salon approved. Its owner has been notified.', 'تمت الموافقة على الصالون وإشعار مالكه.') : tx('Salon suspended. Its owner has been notified.', 'تم إيقاف الصالون وإشعار مالكه.')); refresh(); }
      catch (e) { toast(errText(e)); }
    },
    async barberCancel(id, btn) {
      const reason = prompt(tx('Cancel this appointment? The customer will be notified.\nReason (optional):', 'متأكد بدك تلغي هالموعد؟ رح يوصل الزبون إشعار.\nالسبب (اختياري):'), '');
      if (reason === null) return;
      await busy(btn, async () => { await Api.patch(`/api/barber-panel/appointments/${id}/cancel`, { reason: reason.trim() || null }); toast(tx('Appointment cancelled. The customer has been notified.', 'تم إلغاء الموعد وإشعار الزبون.')); refresh(); });
    },
    async setStatus(id, status, btn) { await busy(btn, async () => { await Api.patch(`/api/barber-panel/appointments/${id}/status`, { status }); toast(tx('Saved.', 'تم الحفظ.')); refresh(); }); },
    openChat(id) { S.chatId = id; go('messages'); },
    async sendMessage(e) {
      e.preventDefault(); const inp = $('#messageText'), body = inp.value.trim(); if (!body) return;
      inp.disabled = true;
      try { await Api.post(`/api/appointments/${S.chatId}/messages`, { body }); await refresh(); setTimeout(() => $('#messageText')?.focus(), 0); }
      catch (err) { toast(errText(err), true); inp.disabled = false; }
    },
    async markRead(id) { await Api.post(`/api/notifications/${id}/read`); refresh(); },
    async readAll() { await Api.post('/api/notifications/read-all'); refresh(); },
    async saveProfile(e) {
      e.preventDefault();
      const ids = [...document.querySelectorAll('input[name=psvc]:checked')].map(i => +i.value);
      if (!ids.length) return toast(tx('Choose at least one service.', 'اختر خدمة واحدة على الأقل.'), true);
      try { await Api.put('/api/barber-panel/profile', { specialtyEn: $('#pSpecEn').value, specialtyAr: $('#pSpecAr').value, bioEn: $('#pBioEn').value, bioAr: $('#pBioAr').value, serviceIds: ids }); S.cat = null; toast(tx('Profile saved.', 'تم حفظ الملف.')); refresh(); }
      catch (err) { toast(errText(err), true); }
    },
    async saveHours(e) {
      e.preventDefault();
      const days = [...document.querySelectorAll('.hrow[data-day]')].map(r => {
        const q = n => r.querySelector(`[name=${n}]`).value || null;
        return { day: +r.dataset.day, off: !r.querySelector('.toggle').classList.contains('on'), open: q('open'), close: q('close'), breakStart: q('bs'), breakEnd: q('be') };
      });
      try { await Api.put('/api/barber-panel/hours', days); S.cat = null; toast(tx('Working hours saved.', 'تم حفظ ساعات العمل.')); refresh(); }
      catch (err) { toast(errText(err), true); }
    },
    async setBarberActive(id, active, who) {
      try { await Api.patch(`/api/${who === 'owner' ? 'owner' : 'admin'}/barbers/${id}/active`, { isActive: active }); S.cat = null; toast(active ? tx('Barber approved, now visible to customers.', 'تمت الموافقة, الحلاق ظاهر للعملاء الآن.') : tx('Barber hidden from customers.', 'تم إخفاء الحلاق عن العملاء.')); refresh(); }
      catch (err) { toast(errText(err), true); }
    },
  });

  /* live refresh: another tab (demo) or new activity (live API) */
  Api.onChange(() => {
    const a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.value) return;
    if (['login', 'register'].includes(S.page)) return;
    S.cat = null; refresh();
  });

  /* ---------------- boot ---------------- */
  (async () => {
    { const im = new Image(); im.onload = () => document.body.classList.add('has-photo'); im.src = 'images/shop.jpg'; }   // a real shop photo, if provided
    await Api.init();
    if (Api.token) { try { S.user = await Api.get('/api/auth/me'); } catch (e) { Api.logout(); } }
    const h = (location.hash.match(/^#\/(\w+)/) || [])[1];
    const pages = ['barber', 'home', 'explore', 'booking', 'appointments', 'messages', 'dashboard', 'notifications', 'login', 'register'];
    await go(pages.includes(h) ? h : 'home');
  })();
  window.addEventListener('hashchange', () => { const h = (location.hash.match(/^#\/(\w+)/) || [])[1]; if (h && h !== S.page) go(h); });
})();

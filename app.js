/* =========================================================
   قتبان — نظام إدارة مخزن المطعم
   تطبيق صفحة واحدة (بدون إطار عمل) — البيانات محفوظة في المتصفح
   ========================================================= */
'use strict';

/* ---------------- أدوات عامة ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const fmtN = (n, d = 2) => Number(round(n, d)).toLocaleString('en-US', { maximumFractionDigits: d });
const pad = n => String(n).padStart(2, '0');
const fmtDate = ts => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fmtTime = ts => { const d = new Date(ts), h = d.getHours(); return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'ص' : 'م'}`; };
const dayKey = ts => fmtDate(ts);
const isToday = ts => dayKey(ts) === dayKey(Date.now());
const todayStr = () => dayKey(Date.now());
// تاريخ مكتمل وصحيح (سنة من 4 أرقام ≥ 2000) — حتى لا يُطبَّق التاريخ وأنت ما زلت تكتب السنة
const dayOk = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && v >= '2000-01-01' && !isNaN(new Date(v + 'T12:00:00'));
const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const arDate = s => { const d = new Date(s + 'T12:00:00'); return isNaN(d) ? s : `${AR_DAYS[d.getDay()]} ${d.getDate()} ${AR_MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

const CURRENCIES = { EGP: { label: 'الجنيه المصري', sym: 'ج.م' }, YER: { label: 'الريال اليمني', sym: 'ر.ي' }, SAR: { label: 'الريال السعودي', sym: 'ر.س' }, AED: { label: 'الدرهم الإماراتي', sym: 'د.إ' }, USD: { label: 'الدولار الأمريكي', sym: '$' } };
const money = n => `<span class="nowrap"><span class="num">${fmtN(n)}</span> ${CURRENCIES[db.settings.currency]?.sym || ''}</span>`;
const moneyTxt = n => `${fmtN(n)} ${CURRENCIES[db.settings.currency]?.sym || ''}`;

const ROLES = { owner: 'مالك النظام', admin: 'مدير', storekeeper: 'أمين مخزن', chef: 'رئيس الطهاة' };
const PERMS = { view: 'العرض', edit: 'التعديل', manage: 'الإدارة', reports: 'التقارير' };
const PERM_HELP = { view: 'رؤية المخزون ولوحة التحكم', edit: 'تسجيل الوارد والصرف وتعديل الوصفات', manage: 'الأصناف والموردين والمستخدمين والإعدادات', reports: 'سجل النشاطات والتقارير والرسوم' };

const ICONS = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  recipe: '<path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/>',
  truck: '<path d="M1 6h13v10H1z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="5.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4a4 4 0 0 1 0 8M22 21c0-3-2-5-5-5.6"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  log: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M17.9 17.9A10 10 0 0 1 12 20C5 20 1 12 1 12a18 18 0 0 1 5.1-5.9M9.9 4.2A9 9 0 0 1 12 4c7 0 11 8 11 8a18 18 0 0 1-2.2 3.2M14.1 14.1a3 3 0 1 1-4.2-4.2M1 1l22 22"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  in: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
  out: '<path d="M12 21V9M7 14l5-5 5 5"/><path d="M5 3h14"/>',
  alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M9 15v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-5c0-1.7-2.7-3-6-3"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;

function logoSVG() {
  if (db?.settings?.logo) return `<img src="${esc(db.settings.logo)}" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover">`;
  return `<svg viewBox="0 0 100 100" style="width:100%;height:100%"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E6C55A"/><stop offset="1" stop-color="#A9831A"/></linearGradient></defs>
    <circle cx="50" cy="50" r="47" fill="#1B1A17" stroke="url(#lg)" stroke-width="4"/><circle cx="50" cy="50" r="39" fill="none" stroke="#C9A227" stroke-width="1" stroke-dasharray="2 3"/>
    <path d="M30 60h40l-4 8H34z" fill="url(#lg)"/><path d="M34 58c0-12 7-20 16-20s16 8 16 20z" fill="url(#lg)"/><circle cx="50" cy="35" r="3" fill="#E6C55A"/>
    <text x="50" y="84" text-anchor="middle" font-size="11" font-weight="800" fill="#E6C55A" font-family="Cairo">قتبان</text></svg>`;
}

/* ---------------- قاعدة البيانات (localStorage) ---------------- */
const OWNER_PHONE = '+201093657829'; // رقم مالك النظام لإعادة تعيين كلمة المرور
const DB_KEY = 'qatban_inventory_v1';
const SESSION_KEY = 'qatban_session';
let db;

function seed() {
  const now = Date.now(), D = 864e5;
  const users = [
    { id: 'u1', name: 'مالك المطعم', username: 'owner', password: 'owner123', role: 'owner', phone: OWNER_PHONE, active: true, perms: { view: true, edit: true, manage: true, reports: true }, lastLogin: now - 3600e3 },
    { id: 'u2', name: 'أحمد سالم', username: 'admin', password: 'admin123', role: 'admin', phone: '+201000000002', active: true, perms: { view: true, edit: true, manage: true, reports: true }, lastLogin: now - D },
    { id: 'u3', name: 'محمد عبدالله', username: 'store', password: 'store123', role: 'storekeeper', phone: '+201000000003', active: true, perms: { view: true, edit: true, manage: false, reports: false }, lastLogin: now - 2 * D },
    { id: 'u4', name: 'خالد الحضرمي', username: 'chef', password: 'chef123', role: 'chef', phone: '+201000000004', active: true, perms: { view: true, edit: false, manage: false, reports: false }, lastLogin: now - 3 * D },
    { id: 'u5', name: 'سامي ناصر', username: 'sami', password: 'sami123', role: 'storekeeper', phone: '+201000000005', active: false, perms: { view: true, edit: false, manage: false, reports: false }, lastLogin: now - 20 * D },
  ];
  const suppliers = [
    { id: 's1', name: 'مزارع الوادي للحوم', contact: 'حسن مراد', phone: '+201112223334', email: 'sales@wadi-meat.example', category: 'لحوم', active: true },
    { id: 's2', name: 'شركة النيل للأرز والحبوب', contact: 'منى فاروق', phone: '+201223334445', email: 'info@nile-grains.example', category: 'حبوب', active: true },
    { id: 's3', name: 'بهارات حضرموت', contact: 'عمر باوزير', phone: '+201334445556', email: 'order@hadramout-spice.example', category: 'بهارات', active: true },
    { id: 's4', name: 'خضار السوق المركزي', contact: 'إبراهيم علي', phone: '+201445556667', email: '', category: 'خضروات', active: true },
    { id: 's5', name: 'ألبان المراعي الخضراء', contact: 'ياسر حمدي', phone: '+201556667778', email: 'dairy@green.example', category: 'ألبان', active: false },
  ];
  const items = [
    { id: 'i1', name: 'لحم ضأن', category: 'لحوم', unit: 'كجم', qty: 42, min: 20, cost: 420, supplierId: 's1' },
    { id: 'i2', name: 'دجاج كامل', category: 'لحوم', unit: 'كجم', qty: 12, min: 25, cost: 110, supplierId: 's1' },
    { id: 'i3', name: 'أرز بسمتي', category: 'حبوب', unit: 'كجم', qty: 85, min: 40, cost: 65, supplierId: 's2' },
    { id: 'i4', name: 'سمن بلدي', category: 'زيوت', unit: 'كجم', qty: 6, min: 10, cost: 280, supplierId: 's5' },
    { id: 'i5', name: 'بهارات مندي', category: 'بهارات', unit: 'كجم', qty: 4.5, min: 2, cost: 350, supplierId: 's3' },
    { id: 'i6', name: 'بصل', category: 'خضروات', unit: 'كجم', qty: 30, min: 15, cost: 18, supplierId: 's4' },
    { id: 'i7', name: 'طماطم', category: 'خضروات', unit: 'كجم', qty: 9, min: 15, cost: 22, supplierId: 's4' },
    { id: 'i8', name: 'خبز ملوح', category: 'مخبوزات', unit: 'حبة', qty: 120, min: 60, cost: 4, supplierId: '' },
    { id: 'i9', name: 'عسل دوعني', category: 'حلويات', unit: 'كجم', qty: 3, min: 2, cost: 900, supplierId: 's3' },
    { id: 'i10', name: 'حليب طازج', category: 'ألبان', unit: 'لتر', qty: 0, min: 10, cost: 30, supplierId: 's5' },
    { id: 'i11', name: 'دقيق أبيض', category: 'حبوب', unit: 'كجم', qty: 50, min: 25, cost: 24, supplierId: 's2' },
  ];
  const recipes = [
    { id: 'r1', dish: 'مندي لحم', price: 380, ingredients: [{ itemId: 'i1', qty: 0.4 }, { itemId: 'i3', qty: 0.25 }, { itemId: 'i5', qty: 0.01 }, { itemId: 'i4', qty: 0.02 }, { itemId: 'i6', qty: 0.05 }] },
    { id: 'r2', dish: 'مندي دجاج', price: 220, ingredients: [{ itemId: 'i2', qty: 0.6 }, { itemId: 'i3', qty: 0.25 }, { itemId: 'i5', qty: 0.01 }, { itemId: 'i6', qty: 0.05 }] },
    { id: 'r3', dish: 'سلتة يمنية', price: 140, ingredients: [{ itemId: 'i1', qty: 0.12 }, { itemId: 'i7', qty: 0.15 }, { itemId: 'i6', qty: 0.08 }, { itemId: 'i8', qty: 2 }] },
    { id: 'r4', dish: 'بنت الصحن', price: 160, ingredients: [{ itemId: 'i11', qty: 0.3 }, { itemId: 'i4', qty: 0.08 }, { itemId: 'i9', qty: 0.05 }] },
  ];
  // حركات تجريبية لآخر 7 أيام
  const movements = [];
  const r = (a, b) => Math.round((a + Math.random() * (b - a)) * 10) / 10;
  for (let d = 6; d >= 0; d--) {
    const t = now - d * D;
    ['i1', 'i3', 'i6'].forEach(id => movements.push({ id: uid(), type: 'out', itemId: id, qty: r(3, 9), date: t - 3600e3 * 4, userId: 'u3', note: 'استهلاك المطبخ' }));
    if (d % 2 === 0) movements.push({ id: uid(), type: 'in', itemId: ['i1', 'i3', 'i2'][d % 3], qty: r(15, 30), date: t - 3600e3 * 8, userId: 'u3', note: 'توريد', supplierId: 's1' });
  }
  const audit = [
    { id: uid(), userId: 'u3', action: 'تسجيل وارد', date: now - 3600e3 * 5, item: 'أرز بسمتي', before: 60, after: 85, status: 'ناجحة' },
    { id: uid(), userId: 'u3', action: 'صرف بضاعة', date: now - 3600e3 * 3, item: 'لحم ضأن', before: 48, after: 42, status: 'ناجحة' },
    { id: uid(), userId: 'u2', action: 'تعديل مورد', date: now - 3600e3 * 26, item: 'بهارات حضرموت', before: '', after: '', status: 'ناجحة' },
    { id: uid(), userId: 'u4', action: 'محاولة صرف', date: now - 3600e3 * 30, item: 'حليب طازج', before: 0, after: 0, status: 'مرفوضة' },
    { id: uid(), userId: 'u1', action: 'تعديل صلاحيات', date: now - 3600e3 * 50, item: 'سامي ناصر', before: '', after: '', status: 'ناجحة' },
  ];
  return {
    settings: { name: 'مطعم قتبان', tagline: 'أصل المذاق اليمني', logo: '', currency: 'EGP', units: ['كجم', 'جرام', 'لتر', 'مل', 'حبة', 'علبة', 'كرتونة'], categories: ['لحوم', 'حبوب', 'زيوت', 'بهارات', 'خضروات', 'مخبوزات', 'حلويات', 'ألبان'], alertLowStock: true, alertDaily: true, alertTime: '22:00', alertEmails: [] },
    users, suppliers, items, recipes, movements, audit,
  };
}
function load() {
  try { const raw = localStorage.getItem(DB_KEY); if (raw) return JSON.parse(raw); } catch (e) { }
  return seed();
}
let saveWarned = false;
function save() {
  if (CLOUD) return cloudSave();
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
  catch (e) { if (!saveWarned) { saveWarned = true; setTimeout(() => toast('تعذر الحفظ في المتصفح — التغييرات مؤقتة حتى إغلاق الصفحة', 'bad')); } }
}
db = CLOUD ? cloudEmptyDb() : load();
if (!CLOUD) {
// ترحيل البيانات إلى نظام المخزنين (بدر / المطعم) — يعمل مع البيانات الجديدة والمحفوظة سابقاً
(function migrateWarehouses() {
  const now = Date.now();
  db.items.forEach(i => { if (!i.warehouse) i.warehouse = 'restaurant'; });
  if (!db.items.some(i => i.warehouse === 'badr')) {
    [['b1', 'أرز بسمتي', 'حبوب', 'كجم', 250, 100, 62], ['b2', 'دقيق أبيض', 'حبوب', 'كجم', 180, 80, 23], ['b3', 'سكر', 'حبوب', 'كجم', 90, 40, 30],
     ['b4', 'زيت نباتي', 'زيوت', 'لتر', 60, 30, 75], ['b5', 'طماطم معلبة', 'خضروات', 'علبة', 48, 24, 18], ['b6', 'لحم ضأن مجمد', 'لحوم', 'كجم', 35, 20, 390]]
      .forEach(([id, name, category, unit, qty, min, cost]) => db.items.push({ id, warehouse: 'badr', name, category, unit, qty, min, cost, supplierId: '' }));
    db.movements.push({ id: uid(), warehouse: 'badr', type: 'in', itemId: 'b1', qty: 50, unitCost: 62, date: now - 3600e3, userId: 'u2', note: 'توريد' });
  }
  db.movements.forEach(m => {
    if (!m.warehouse) m.warehouse = (db.items.find(i => i.id === m.itemId)?.warehouse) || 'restaurant';
    if (!m.day) m.day = dayKey(m.date);
  });
  db.users.forEach(u => { if (u.role === 'storekeeper' && !u.warehouse) u.warehouse = u.username === 'sami' ? 'badr' : 'restaurant'; });
  if (!db.users.some(u => u.username === 'badr')) db.users.push({ id: 'u6', name: 'سعيد مبارك', username: 'badr', password: 'badr123', role: 'storekeeper', warehouse: 'badr', phone: '+201000000006', active: true, perms: { view: true, edit: true, manage: false, reports: false }, lastLogin: 0 });
})();
// ربط حساب المالك برقم إعادة تعيين كلمة المرور (يُحدِّث البيانات المحفوظة سابقاً أيضاً)
{ const o = db.users.find(u => u.id === 'u1' && u.role === 'owner'); if (o && ['+201000000001', '+201036465059'].includes(o.phone)) o.phone = OWNER_PHONE; }
save();
}

/* ---------------- الجلسة والصلاحيات ---------------- */
let session = null;
try { session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { }
const me = () => session && db.users.find(u => u.id === session.uid && u.active);
const can = p => { const u = me(); return !!u && (u.role === 'owner' || !!u.perms[p]); };
const isOwner = () => me()?.role === 'owner';
// أمين المخزن: لا يسجّل الوارد ولا يرى التكلفة أو القيمة
const isStorekeeper = () => me()?.role === 'storekeeper';
const canReceive = () => can('edit') && !isStorekeeper();
const canSeeCost = () => !isStorekeeper();
// مسح الباركود: للمالك والمدير والموظف (أمين المخزن) فقط
const canScan = () => ["owner", "admin", "storekeeper"].includes(me()?.role);
const userName = id => db.users.find(u => u.id === id)?.name || '—';
const itemById = id => db.items.find(i => i.id === id);

function audit(action, item, before = '', after = '', status = 'ناجحة') {
  db.audit.unshift({ id: uid(), userId: me()?.id || '', action, date: Date.now(), item, before, after, status });
  if (!CLOUD && db.audit.length > 2000) db.audit.length = 2000;
  save();
}

/* ---------------- واجهات مساعدة ---------------- */
function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`; el.textContent = msg;
  // النافذة المنبثقة تكون في الطبقة العليا — ننقل التنبيهات داخلها حتى تظهر فوقها
  let box = $('#toasts'); const m = $('#modal');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.className = 'toasts'; }
  const host = m.open ? m : document.body;
  if (box.parentElement !== host) host.appendChild(box);
  box.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}
function openModal({ title, body, submit = 'حفظ', danger = false, onSubmit, onMount }) {
  const m = $('#modal');
  const tb = $('#toasts'); if (tb && tb.parentElement === m) document.body.appendChild(tb);
  m.onclose = () => { const t = $('#toasts'); if (t && t.parentElement === m) document.body.appendChild(t); };
  m.innerHTML = `<form method="dialog" id="mform">
    <div class="modal-h"><h3>${title}</h3><button type="button" class="icon-btn" data-close>${icon('x')}</button></div>
    <div class="modal-b">${body}</div>
    <div class="modal-f"><button class="btn ${danger ? 'btn-danger' : 'btn-gold'}" type="submit">${submit}</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button></div>
  </form>`;
  $$('[data-close]', m).forEach(b => b.onclick = () => m.close());
  $('#mform').onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const ok = onSubmit?.(data, e.target);
    if (ok !== false) { save(); m.close(); render(); }
  };
  m.showModal();
  onMount?.(m);
}
/* ---------- قائمة اختيار تظهر بالضغط وتبحث أثناء الكتابة ----------
   بديل لـ <datalist> لأن Safari (وتطبيق سطح المكتب والجوال) لا يعرضها عند الضغط على الخانة.
   يعمل تلقائياً مع أي خانة فيها list="..." — ويقرأ الخيارات من الـ datalist لحظة الفتح */
const acNorm = s => String(s || '').trim().toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ');
const AC = { inp: null, pop: null, opts: [], hi: -1 };
function acOptions(inp) {
  const dl = document.getElementById(inp.dataset.list);
  return dl ? [...dl.options].map(o => ({ v: o.value, d: o.textContent && o.textContent !== o.value ? o.textContent : '' })).filter(o => o.v) : [];
}
function acHide() { AC.pop?.remove(); AC.pop = null; AC.inp = null; AC.hi = -1; }
function acShow(inp) {
  const all = acOptions(inp), q = acNorm(inp.value);
  let list = q ? all.filter(o => acNorm(o.v).includes(q)) : all;
  list.sort((a, b) => q ? (acNorm(b.v).startsWith(q) - acNorm(a.v).startsWith(q)) : 0);
  if (list.length === 1 && acNorm(list[0].v) === q) list = [];
  AC.opts = list.slice(0, 300); AC.hi = -1;
  if (!AC.pop || AC.inp !== inp) { acHide(); AC.pop = document.createElement('div'); AC.pop.className = 'ac-pop'; const host = inp.parentElement; host.classList.add('ac-host'); host.appendChild(AC.pop); AC.inp = inp; }
  AC.pop.style.top = (inp.offsetTop + inp.offsetHeight + 4) + 'px';
  AC.pop.innerHTML = AC.opts.length
    ? AC.opts.map((o, i) => `<div class="ac-item" data-i="${i}">${esc(o.v)}${o.d ? `<span class="muted small"> — ${esc(o.d)}</span>` : ''}</div>`).join('')
    : `<div class="ac-empty">${inp.dataset.empty ? esc(inp.dataset.empty) : all.length ? 'لا يوجد صنف بهذا الاسم — سيُضاف كصنف جديد' : 'لا توجد أصناف هنا بعد — اكتب اسم الصنف الجديد'}</div>`;
  AC.pop.querySelectorAll('.ac-item').forEach(el => el.onmousedown = e => { e.preventDefault(); acPick(+el.dataset.i); });
}
function acPick(i) {
  const o = AC.opts[i], inp = AC.inp; if (!o || !inp) return;
  inp.value = o.v; acHide();
  inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
  acHide();
}
function acMark() { AC.pop?.querySelectorAll('.ac-item').forEach((el, i) => el.classList.toggle('on', i === AC.hi)); AC.pop?.querySelector('.ac-item.on')?.scrollIntoView({ block: 'nearest' }); }
document.addEventListener('focusin', e => {
  const inp = e.target;
  if (!(inp instanceof HTMLInputElement)) return;
  if (inp.hasAttribute('list')) { inp.dataset.list = inp.getAttribute('list'); inp.removeAttribute('list'); inp.autocomplete = 'off'; }
  if (inp.dataset.list && !inp.readOnly) acShow(inp);
});
document.addEventListener('input', e => { const inp = e.target; if (inp instanceof HTMLInputElement && inp.dataset.list && document.activeElement === inp) acShow(inp); });
document.addEventListener('click', e => { const inp = e.target; if (inp instanceof HTMLInputElement && inp.dataset.list && !inp.readOnly && !AC.pop) acShow(inp); });
document.addEventListener('focusout', e => { if (e.target === AC.inp) setTimeout(() => { if (document.activeElement !== AC.inp) acHide(); }, 120); });
document.addEventListener('keydown', e => {
  if (!AC.pop || e.target !== AC.inp) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); AC.hi = Math.min(AC.opts.length - 1, AC.hi + 1); acMark(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); AC.hi = Math.max(0, AC.hi - 1); acMark(); }
  else if (e.key === 'Enter' && AC.hi >= 0) { e.preventDefault(); acPick(AC.hi); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); acHide(); }
}, true);

const confirmBox = (title, text, onYes) => openModal({ title, body: `<p style="margin:0">${text}</p>`, submit: 'تأكيد', danger: true, onSubmit: onYes });
const badgeStock = it => it.qty <= 0 ? '<span class="badge b-bad">نفد</span>' : it.qty < it.min ? '<span class="badge b-warn">منخفض</span>' : '<span class="badge b-ok">متوفر</span>';
const statusBadge = a => a ? '<span class="badge b-ok">نشط</span>' : '<span class="badge b-mute">معطّل</span>';
const opt = (v, l, sel) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`;
const phoneOk = p => /^\+?\d{8,15}$/.test(String(p).replace(/[\s-]/g, ''));
const cleanPhone = p => String(p).replace(/[\s-]/g, '');

/* ---------------- التوجيه والتبويبات (مثل الموقع المرجعي) ---------------- */
const WAREHOUSES = { badr: 'مخزن بدر', restaurant: 'مخزن المطعم' };
const WH_KEYS = Object.keys(WAREHOUSES);
const myWarehouse = () => me()?.warehouse || 'restaurant';
const roleLabel = u => u.role === 'storekeeper' ? `عامل ${WAREHOUSES[u.warehouse || 'restaurant']}` : ROLES[u.role];

// التبويبات حسب الدور — لوحة التحكم تبقى أول تبويب للإدارة
function navFor() {
  const u = me(); if (!u) return [];
  if (u.role === 'storekeeper') {
    const w = myWarehouse();
    return [
      { id: 'sections', label: 'أقسام الأصناف', icon: 'recipe' },
      { id: `stock-${w}`, label: 'المخزن', icon: 'box' },
      { id: `out-${w}`, label: 'صرف اليوم', icon: 'out' },
      { id: `today-${w}`, label: 'ملخص اليوم', icon: 'dash' },
      { id: 'history', label: 'السجل السابق', icon: 'log' },
      { id: 'stocktake', label: 'جرد بداية الشهر', icon: 'recipe' },
      { id: 'labels', label: 'طباعة الباركود', icon: 'recipe' },
    ];
  }
  const list = [];
  if (can('view')) {
    list.push({ id: 'sections', label: 'أقسام الأصناف', icon: 'recipe' });
    list.push({ id: 'dashboard', label: 'لوحة التحكم', icon: 'dash' });
    WH_KEYS.forEach(w => list.push({ id: `stock-${w}`, label: WAREHOUSES[w], icon: 'box' }));
    WH_KEYS.forEach(w => list.push({ id: `today-${w}`, label: `ملخص ${WAREHOUSES[w].replace('مخزن ', '')} اليوم`, icon: 'in' }));
    list.push({ id: 'history', label: 'السجل السابق', icon: 'log' });
    list.push({ id: 'stocktake', label: 'جرد بداية الشهر', icon: 'recipe' });
    list.push({ id: 'labels', label: 'طباعة الباركود', icon: 'recipe' });
  }
  if (can('manage')) list.push({ id: 'users', label: 'المستخدمون', icon: 'users' });
  if (can('view')) list.push({ id: 'recipes', label: 'بطاقات الأصناف', icon: 'recipe' });
  if (can('manage')) list.push({ id: 'suppliers', label: 'الموردين', icon: 'truck' });
  if (isOwner()) list.push({ id: 'permissions', label: 'الصلاحيات', icon: 'shield' });
  if (can('reports')) list.push({ id: 'audit', label: 'سجل النشاطات', icon: 'log' });
  if (can('manage')) list.push({ id: 'settings', label: 'الإعدادات', icon: 'gear' });
  return list;
}
const allowed = r => navFor().some(n => n.id === r);
const route = () => (location.hash.replace('#/', '') || '').split('?')[0];
window.addEventListener('hashchange', render);

// "stock-badr" ← { kind:'stock', wh:'badr' }
const parseRoute = r => { const m = /^(stock|out|today)-(badr|restaurant)$/.exec(r); return m ? { kind: m[1], wh: m[2] } : { kind: r }; };

function render() {
  const r = route();
  applyTheme();
  const app = $('#app');
  if (cloudRender(app, r)) return;
  if (r === 'reset') { app.innerHTML = viewReset(); bindReset(); return; }
  if (!me()) { if (r !== 'login') { location.hash = '#/login'; return; } app.innerHTML = viewLogin(); bindLogin(); return; }
  const nav = navFor();
  if (r === 'login' || !allowed(r)) { const first = nav[0]; if (first && first.id !== r) { location.hash = '#/' + first.id; return; } }
  const p = parseRoute(r);
  const V = p.wh ? WH_VIEWS[p.kind] : VIEWS[p.kind];
  if (!V) return;
  const n = nav.find(x => x.id === r) || nav[0];
  const keepY = render.lastRoute === r ? window.scrollY : null; render.lastRoute = r;
  app.innerHTML = shell(n, V.html(p.wh));
  V.bind?.(p.wh);
  bindShell();
  if (keepY) window.scrollTo(0, keepY);
}

function shell(n, inner) {
  const u = me();
  const nav = navFor();
  return `<div class="app-wrap">
    <header class="app-header no-print">
      <div class="ah-brand"><div class="logo">${logoSVG()}</div><div><b>${esc(db.settings.name)}</b><span>نظام مخزن المطعم</span></div></div>
      <div class="ah-user">
        <span class="ah-pill">📅 ${esc(arDate(todayStr()))}</span>
        ${CLOUD ? '<span class="ah-pill" id="syncPill">☁️ محفوظ</span>' : ''}
        <span class="ah-name">${esc(u.name)}</span>
        <span class="ah-pill">${esc(roleLabel(u))}</span>
        <button class="ah-logout" id="appUpdate" title="تحديث نظام مخزن قتبان لآخر نسخة">🔄 تحديث</button>
        <button class="ah-logout" id="logout">${icon('logout')} خروج</button>
      </div>
    </header>
    <nav class="tabs no-print" id="tabs">${nav.map(x => `<a href="#/${x.id}" class="tab ${x.id === n.id ? 'active' : ''}">${x.label}</a>`).join('')}</nav>
    <div class="content">${inner}</div>
    <div id="printArea" class="print-area"></div>
    ${canScan() ? `<button type="button" class="scan-fab no-print" id="scanBtn" title="امسح باركود صنف بالكاميرا">📷 <span>امسح باركود</span></button>` : ''}
  </div>`;
}
/* ---------- تحديث النظام: يحفظ كل شيء ثم يجلب آخر نسخة من البرنامج والبيانات ---------- */
const APP_VERSION = +((document.querySelector('script[src*="app.js"]')?.src || '').match(/[?&]v=(\d+)/)?.[1] || 0);
// كل خطوة لها حد أقصى للانتظار — التحديث لا يعلق أبداً
const withTimeout = (p, ms) => Promise.race([Promise.resolve(p).catch(() => { }), new Promise(r => setTimeout(r, ms))]);
async function updateApp(btn) {
  if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ التحديث…'; }
  toast('⏳ جارٍ تحديث نظام مخزن قتبان…');
  setTimeout(() => location.reload(), 12000); // أمان إضافي: إعادة تحميل مهما حدث
  try { if (CLOUD) await withTimeout(cloudFlush(), 5000); else save(); } catch (e) { }
  let latest = 0;
  try {
    const res = await withTimeout(fetch(location.pathname + '?nc=' + Date.now(), { cache: 'no-store' }), 4000);
    const html = res ? await withTimeout(res.text(), 2000) : '';
    latest = +((html || '').match(/app\.js\?v=(\d+)/)?.[1] || 0);
  } catch (e) { }
  await withTimeout((async () => { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); })(), 2000);
  await withTimeout((async () => { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); })(), 2000);
  try { sessionStorage.setItem('qatban_updated', JSON.stringify({ from: APP_VERSION, to: latest })); } catch (e) { }
  const q = new URLSearchParams(location.search); q.set('u', Date.now());
  location.replace(location.pathname + '?' + q + location.hash);
}
// بعد التحديث: إزالة ?u= من الرابط وإظهار رسالة
(() => {
  const q = new URLSearchParams(location.search);
  if (q.has('u')) { q.delete('u'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }
  let info; try { info = JSON.parse(sessionStorage.getItem('qatban_updated') || 'null'); sessionStorage.removeItem('qatban_updated'); } catch (e) { }
  if (info) setTimeout(() => toast(info.to && info.to > info.from ? `✅ تم تحديث النظام إلى النسخة ${info.to}` : '✅ تم التحديث — النظام على آخر نسخة', 'ok'), 1200);
})();
function bindShell() {
  $('#appUpdate').onclick = e => updateApp(e.currentTarget);
  if ($('#scanBtn')) $('#scanBtn').onclick = () => typeof openScanner === 'function' ? openScanner() : toast('حدّث الصفحة', 'bad');
  $('#logout').onclick = () => { if (CLOUD) return cloudLogout(); audit('تسجيل خروج', me().name); session = null; try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { } location.hash = '#/login'; render(); };
  if (CLOUD) cloudSyncPill();
  const a = $('#tabs .tab.active'); if (a) a.scrollIntoView({ block: 'nearest', inline: 'center' });
}

/* =========================================================
   1) تسجيل الدخول
   ========================================================= */
const pwField = (name, ph = '••••••••', id = '') => `<div class="pw-wrap"><input class="input" type="password" name="${name}" ${id ? `id="${id}"` : ''} placeholder="${ph}" required autocomplete="current-password"><button type="button" class="pw-toggle" aria-label="إظهار كلمة المرور">${icon('eye')}</button></div>`;
function bindPwToggles() {
  $$('.pw-toggle').forEach(b => b.onclick = () => {
    const i = b.previousElementSibling; const show = i.type === 'password';
    i.type = show ? 'text' : 'password'; b.innerHTML = icon(show ? 'eyeOff' : 'eye');
    b.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
  });
}
function viewLogin() {
  return `<div class="auth"><form class="auth-card" id="loginForm" autocomplete="on">
    <div class="brand"><div class="logo">${logoSVG()}</div><h1>${esc(db.settings.name)} — ${esc(db.settings.tagline)}</h1><div class="sub">نظام إدارة المخزن</div></div>
    <label>اسم المستخدم</label><input class="input" name="username" required autocomplete="username" placeholder="أدخل اسم المستخدم">
    <label>كلمة المرور</label>${pwField('password')}
    <div class="row-between"><a href="#/reset">نسيت كلمة المرور؟</a></div>
    <button class="btn btn-gold btn-block" type="submit">تسجيل الدخول</button>
    <div class="foot">© ${new Date().getFullYear()} ${esc(db.settings.name)} — جميع الحقوق محفوظة</div>
  </form></div>`;
}
function bindLogin() {
  bindPwToggles();
  $('#loginForm').onsubmit = e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (CLOUD) { const b = e.target.querySelector('[type=submit]'); b.disabled = true; cloudLogin(f.username.trim(), f.password).then(ok => { if (!ok && b.isConnected) b.disabled = false; }); return; }
    const u = db.users.find(x => x.username.toLowerCase() === f.username.trim().toLowerCase());
    if (!u || u.password !== f.password) { toast('اسم المستخدم أو كلمة المرور غير صحيحة', 'bad'); return; }
    if (!u.active) { toast('هذا الحساب معطّل — تواصل مع مالك النظام', 'bad'); return; }
    session = { uid: u.id }; try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) { }
    u.lastLogin = Date.now(); audit('تسجيل دخول', u.name);
    location.hash = '#/dashboard'; render();
    toast(`أهلاً ${u.name}`, 'ok');
  };
}

/* =========================================================
   2) إعادة تعيين كلمة المرور
   ========================================================= */
let resetState = { code: null, userId: null, expires: 0 };
function viewReset() {
  return `<div class="auth"><form class="auth-card" id="resetForm">
    <div class="brand"><div class="logo">${logoSVG()}</div><h1>إعادة تعيين كلمة المرور</h1><div class="sub">سنرسل رمز تحقق إلى رقم هاتفك المسجّل</div></div>
    <label>رقم الهاتف</label>
    <div class="phone-row">
      <select class="input" id="cc">${[['+20', '🇪🇬 +20'], ['+967', '🇾🇪 +967'], ['+966', '🇸🇦 +966'], ['+971', '🇦🇪 +971'], ['+965', '🇰🇼 +965'], ['+974', '🇶🇦 +974']].map(([v, l]) => opt(v, l, '+20')).join('')}</select>
      <input class="input" id="phone" inputmode="tel" placeholder="1000000001" required>
    </div>
    <button class="btn btn-dark btn-block" type="button" id="sendCode" style="margin-top:12px">إرسال رمز التحقق</button>
    <div id="step2" class="step-off">
      <label>رمز التحقق (6 أرقام)</label>
      <div class="otp">${'<input class="input" maxlength="1" inputmode="numeric">'.repeat(6)}</div>
      <label>كلمة المرور الجديدة</label>${pwField('pw1', 'ثمانية أحرف على الأقل')}
      <label>تأكيد كلمة المرور الجديدة</label>${pwField('pw2', 'أعد كتابة كلمة المرور')}
      <button class="btn btn-gold btn-block" type="submit">حفظ كلمة المرور الجديدة</button>
    </div>
    <div class="row-between" style="justify-content:center;margin-top:14px"><a href="#/login">العودة لتسجيل الدخول</a></div>
  </form></div>`;
}
function bindReset() {
  bindPwToggles();
  const otp = $$('.otp input');
  otp.forEach((inp, i) => {
    inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 1); if (inp.value && otp[i + 1]) otp[i + 1].focus(); };
    inp.onkeydown = e => { if (e.key === 'Backspace' && !inp.value && otp[i - 1]) otp[i - 1].focus(); };
    inp.onpaste = e => { const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (t.length > 1) { e.preventDefault(); t.split('').forEach((c, j) => otp[j] && (otp[j].value = c)); otp[Math.min(t.length, 5)].focus(); } };
  });
  $('#sendCode').onclick = () => {
    const raw = $('#phone').value.replace(/\D/g, '').replace(/^0+/, '');
    if (raw.length < 6) { toast('أدخل رقم هاتف صحيح', 'bad'); return; }
    const full = $('#cc').value + raw;
    const u = db.users.find(x => cleanPhone(x.phone) === full);
    if (!u) { toast('لا يوجد حساب مرتبط بهذا الرقم', 'bad'); return; }
    resetState = { code: String(Math.floor(100000 + Math.random() * 900000)), userId: u.id, expires: Date.now() + 10 * 60e3 };
    $('#step2').classList.remove('step-off'); otp[0].focus();
    $('#sendCode').textContent = 'إعادة إرسال الرمز';
    // لا توجد خدمة رسائل حقيقية بعد — نعرض الرمز للتجربة
    toast(`(وضع تجريبي) رمز التحقق المرسل: ${resetState.code}`);
  };
  $('#resetForm').onsubmit = e => {
    e.preventDefault();
    const code = otp.map(i => i.value).join('');
    const f = Object.fromEntries(new FormData(e.target));
    if (!resetState.code) return toast('اطلب رمز التحقق أولاً', 'bad');
    if (Date.now() > resetState.expires) return toast('انتهت صلاحية الرمز، أعد الإرسال', 'bad');
    if (code !== resetState.code) return toast('رمز التحقق غير صحيح', 'bad');
    if ((f.pw1 || '').length < 8) return toast('كلمة المرور يجب أن تكون 8 أحرف على الأقل', 'bad');
    if (f.pw1 !== f.pw2) return toast('كلمتا المرور غير متطابقتين', 'bad');
    const u = db.users.find(x => x.id === resetState.userId);
    u.password = f.pw1;
    db.audit.unshift({ id: uid(), userId: u.id, action: 'إعادة تعيين كلمة المرور', date: Date.now(), item: u.name, before: '', after: '', status: 'ناجحة' });
    save(); resetState = { code: null };
    toast('تم حفظ كلمة المرور الجديدة', 'ok');
    location.hash = '#/login';
  };
}

/* =========================================================
   3) لوحة التحكم
   ========================================================= */
const dash = {
  html() {
    const totalItems = db.items.length;
    const totalValue = db.items.reduce((s, i) => s + i.qty * i.cost, 0);
    const todayIn = db.movements.filter(m => m.type === 'in' && isToday(m.date));
    const todayOut = db.movements.filter(m => m.type === 'out' && isToday(m.date));
    const val = list => list.reduce((s, m) => s + m.qty * (m.unitCost ?? itemById(m.itemId)?.cost ?? 0), 0);
    const low = db.items.filter(i => i.qty < i.min).sort((a, b) => a.qty / a.min - b.qty / b.min);
    return `
    <div class="grid kpis">
      ${kpi('box', 'إجمالي الأصناف في المخزن', `<span class="num">${totalItems}</span>`, `${db.settings.categories.length} فئات`)}
      ${kpi('coins', 'القيمة الإجمالية للمخزون', money(totalValue), 'حسب آخر سعر تكلفة', 'ok')}
      ${kpi('in', 'مشتريات اليوم', money(val(todayIn)), `${todayIn.length} عملية وارد`, 'info')}
      ${kpi('out', 'صرف اليوم', money(val(todayOut)), `${todayOut.length} عملية صرف`)}
      ${kpi('alert', 'تنبيهات المخزون المنخفض', `<span class="num">${low.length}</span>`, low.length ? 'تحتاج إعادة طلب' : 'كل الأصناف متوفرة', 'bad')}
    </div>
    <div class="grid two mt">
      <div class="card">
        <div class="card-h"><h3>${icon('dash')} حركة المخزون — آخر 7 أيام</h3><div class="grow"></div>
          <div class="legend"><span><i style="background:#C9A227"></i>الوارد</span><span><i style="background:#2A2823"></i>المصروف</span></div></div>
        <div class="card-b chart">${can('reports') || can('view') ? chart7() : ''}</div>
      </div>
      <div class="card">
        <div class="card-h"><h3 style="color:var(--bad)">${icon('alert')} أصناف منخفضة المخزون</h3></div>
        ${low.length ? `<ul class="alert-list">${low.map(i => `<li><div class="g"><b>${esc(i.name)}</b>
          <span class="small muted">المتوفر <span class="num">${fmtN(i.qty)}</span> ${esc(i.unit)} — الحد الأدنى <span class="num">${fmtN(i.min)}</span></span>
          <div class="meter"><i style="width:${Math.min(100, i.qty / i.min * 100)}%"></i></div></div>${badgeStock(i)}</li>`).join('')}</ul>`
        : '<div class="empty">لا توجد تنبيهات 👌</div>'}
      </div>
    </div>
    <div class="card mt">
      <div class="card-h"><h3>${icon('log')} آخر العمليات</h3><div class="grow"></div>${can('reports') ? '<a class="btn btn-ghost btn-sm" href="#/audit">عرض السجل الكامل</a>' : ''}</div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>النوع</th><th>الصنف</th><th>الكمية</th><th>القيمة</th><th>بواسطة</th><th>التاريخ</th></tr></thead><tbody>
      ${db.movements.slice().sort((a, b) => b.date - a.date).slice(0, 6).map(m => { const it = itemById(m.itemId) || { name: '(محذوف)', unit: '', cost: 0 }; return `<tr>
        <td>${m.type === 'in' ? '<span class="badge b-ok">وارد</span>' : '<span class="badge b-warn">صرف</span>'}</td><td>${esc(it.name)}</td>
        <td><span class="num">${fmtN(m.qty)}</span> ${esc(it.unit)}</td><td>${money(m.qty * (m.unitCost ?? it.cost))}</td><td>${esc(userName(m.userId))}</td>
        <td class="num">${fmtDate(m.date)} ${fmtTime(m.date)}</td></tr>`; }).join('')}
      </tbody></table></div>
    </div>`;
  },
};
function kpi(ic, lbl, val, hint, tone = '') {
  return `<div class="card kpi"><div class="ic ${tone}">${icon(ic)}</div><div><div class="lbl">${lbl}</div><div class="val">${val}</div><div class="hint">${hint}</div></div></div>`;
}
function chart7() {
  const days = [...Array(7)].map((_, i) => dayKey(Date.now() - (6 - i) * 864e5));
  const names = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const data = days.map(d => {
    const ms = db.movements.filter(m => dayKey(m.date) === d);
    const v = t => ms.filter(m => m.type === t).reduce((s, m) => s + m.qty * (m.unitCost ?? itemById(m.itemId)?.cost ?? 0), 0);
    return { d, in: v('in'), out: v('out') };
  });
  const max = Math.max(1, ...data.flatMap(x => [x.in, x.out]));
  const W = 640, H = 260, pl = 10, pr = 60, pt = 14, pb = 40, cw = (W - pl - pr) / 7, bw = Math.min(22, cw / 3.2);
  const y = v => pt + (H - pt - pb) * (1 - v / max);
  const ticks = [0, .25, .5, .75, 1].map(t => max * t);
  // RTL: أقدم يوم على اليمين
  const x0 = i => W - pr - (i + 1) * cw + cw / 2;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="حركة المخزون">
    ${ticks.map(t => `<line x1="${pl}" x2="${W - pr}" y1="${y(t)}" y2="${y(t)}" stroke="#EEE8D8"/><text x="${W - pr + 8}" y="${y(t) + 4}" font-size="10" fill="#9A917B" text-anchor="start" font-family="Cairo">${fmtN(t / 1000, 1)}k</text>`).join('')}
    ${data.map((v, i) => { const cx = x0(i); return `
      <rect x="${cx + 2}" y="${y(v.in)}" width="${bw}" height="${Math.max(0, H - pb - y(v.in))}" rx="4" fill="#C9A227"><title>وارد: ${moneyTxt(v.in)}</title></rect>
      <rect x="${cx - bw - 2}" y="${y(v.out)}" width="${bw}" height="${Math.max(0, H - pb - y(v.out))}" rx="4" fill="#2A2823"><title>صرف: ${moneyTxt(v.out)}</title></rect>
      <text x="${cx}" y="${H - pb + 18}" font-size="11" fill="#7A7363" text-anchor="middle" font-family="Cairo">${names[new Date(v.d + 'T12:00:00').getDay()]}</text>
      <text x="${cx}" y="${H - pb + 32}" font-size="9.5" fill="#B0A893" text-anchor="middle">${v.d.slice(5)}</text>`; }).join('')}
  </svg>`;
}

/* =========================================================
   4) المخازن (بدر / المطعم) — المخزن، صرف اليوم، ملخص اليوم، السجل السابق
   ========================================================= */
const itemsOf = wh => db.items.filter(i => (i.warehouse || 'restaurant') === wh).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
const dayOf = m => m.day || dayKey(m.date);
const txOf = (wh, day) => db.movements.filter(m => m.warehouse === wh && (!day || dayOf(m) === day)).sort((a, b) => b.date - a.date);
const isAdminUser = () => can('manage');
const qtyCls = it => it.qty <= 0 ? 'stock-low' : it.qty < it.min ? 'stock-warn' : 'stock-ok';
const dateBar = (d = todayStr()) => `<div class="today-date-bar">📅 ${esc(arDate(d))}</div>`;
const sumCards = cards => `<div class="summary-cards">${cards.map(([n, l]) => `<div class="s-card"><div class="n num">${n}</div><div class="l">${l}</div></div>`).join('')}</div>`;

// تسجيل حركة واحدة (وارد/صرف) وتحديث المخزون والسجل
function recordMove(wh, it, type, qty, note = '', opts = {}) {
  const before = it.qty;
  if (type === 'in') {
    const unitCost = opts.unitCost ?? it.cost;
    it.cost = round(it.qty + qty > 0 && it.qty >= 0 ? (it.qty * it.cost + qty * unitCost) / (it.qty + qty) : unitCost, 4);
    it.qty = round(it.qty + qty, 3);
  } else it.qty = round(it.qty - qty, 3);
  const day = opts.day || todayStr();
  const date = opts.day && opts.day !== todayStr() ? new Date(opts.day + 'T12:00:00').getTime() : Date.now();
  db.movements.push({ id: uid(), warehouse: wh, type, itemId: it.id, qty, unitCost: opts.unitCost ?? it.cost, date, day, userId: me().id, note, supplierId: opts.supplierId || '', section: it.section || '' });
  audit(type === 'in' ? 'إضافة بضاعة' : 'صرف بضاعة', `${it.name} — ${WAREHOUSES[wh]}`, before, it.qty, opts.status || 'ناجحة');
  // تنبيه عند الوصول لحد الطلب أو النزول تحته (مرة عند عبور الحد، وإلا مرة واحدة في اليوم لكل صنف)
  if (type === 'out' && it.min > 0 && it.qty <= it.min) lowStockAlert(it, before > it.min);
}
// عكس أثر حركة على المخزون (عند الحذف أو التعديل)
function undoMove(m) { const it = itemById(m.itemId); if (it) it.qty = round(it.qty - (m.type === 'in' ? m.qty : -m.qty), 3); }
const alertEmails = () => (db.settings.alertEmails || []).filter(Boolean);
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
// تنبيه نزول صنف تحت الحد الأدنى — يُرسل إيميلاً لكل العناوين المسجلة في الإعدادات
function lowStockAlert(it, force = false) {
  if (!db.settings.alertLowStock || !(it.min > 0)) return;
  const key = `${it.name} — ${WAREHOUSES[it.warehouse || 'restaurant']}`, t0 = new Date(todayStr() + 'T00:00:00').getTime();
  // لا نكرر الإيميل لنفس الصنف في نفس اليوم إلا إذا عبر الحد من جديد
  if (!force && db.audit.some(a => a.action === 'تنبيه مخزون منخفض' && a.item === key && a.date >= t0)) return;
  const n = alertEmails().length;
  audit('تنبيه مخزون منخفض', key, it.min, it.qty);
  if (!n) { toast(`⚠️ «${it.name}» وصل لحد الطلب (${fmtN(it.min)}) — لا يوجد إيميل مسجل لاستقبال التنبيهات (الإعدادات)`, 'bad'); return; }
  toast(`⚠️ «${it.name}» وصل لحد الطلب (${fmtN(it.qty)} من ${fmtN(it.min)} ${it.unit}) — جارٍ إرسال تنبيه إلى ${n} إيميل`, 'bad');
  if (CLOUD) setTimeout(() => sendAlertEmail({ itemId: it.id }), 0); // بعد حفظ الحركة في قاعدة البيانات
}
async function sendAlertEmail(body) {
  if (!CLOUD || !sb) { toast('إرسال الإيميل يعمل فقط في النسخة المتصلة بقاعدة البيانات', 'bad'); return false; }
  await cloudFlush();
  try {
    const { data, error } = await sb.functions.invoke('low-stock-alert', { body });
    if (error) {
      let msg = error.message || '';
      try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch (e) { }
      if (/not found|404|Failed to send a request/i.test(msg)) msg = 'خدمة الإيميل غير مفعّلة بعد في Supabase';
      throw new Error(msg);
    }
    if (data?.sent) toast(`📧 تم إرسال الإيميل إلى ${data.sent} عنوان`, 'ok');
    else if (data?.skipped) toast('📧 لم يُرسل الإيميل: ' + (data.reason || ''), 'bad');
    return true;
  } catch (e) { toast('📧 تعذّر إرسال الإيميل: ' + (e.message || e), 'bad'); return false; }
}
function findOrCreateItem(wh, name, unit) {
  let it = db.items.find(i => (i.warehouse || 'restaurant') === wh && i.name === name);
  if (!it) {
    it = { id: uid(), warehouse: wh, name, unit: unit || 'حبة', category: db.settings.categories[0] || '', qty: 0, min: 0, cost: 0, supplierId: '', createdAt: Date.now() };
    db.items.push(it); audit('إضافة صنف', `${name} — ${WAREHOUSES[wh]}`, 0, 0);
  }
  return it;
}

/* ---------- جداول مشتركة ---------- */
function itemsTable(items, admin, print = false) {
  if (!items.length) return '<div class="empty">لا توجد منتجات بعد.</div>';
  const cost = admin && canSeeCost() && !print;
  return `<div class="tbl-wrap"><table class="tbl numbered"><thead><tr><th>المنتج</th><th>الكمية</th><th>الوحدة</th>${cost ? '<th>الحد الأدنى</th><th>تكلفة الوحدة</th><th>القيمة</th>' : ''}${print ? '' : '<th>الحالة</th>'}${admin && !print ? '<th>إجراء</th>' : ''}</tr></thead><tbody>
  ${items.map(i => `<tr><td><b>${esc(i.name)}</b></td><td class="${qtyCls(i)} num">${fmtN(i.qty)}</td><td>${esc(i.unit)}</td>
    ${cost ? `<td class="num">${fmtN(i.min)}</td><td>${money(i.cost)}</td><td>${money(i.qty * i.cost)}</td>` : ''}${print ? '' : `<td>${badgeStock(i)}</td>`}
    ${admin && !print ? `<td class="acts"><button class="btn btn-ghost btn-sm" data-iedit="${i.id}">تعديل</button> <button class="btn btn-danger btn-sm" data-idel="${i.id}">حذف</button></td>` : ''}</tr>`).join('')}
  </tbody></table></div>`;
}
function txTable(txs, admin, print = false) {
  if (!txs.length) return '<div class="empty">لا يوجد</div>';
  return `<div class="tbl-wrap"><table class="tbl numbered desc"><thead><tr><th>الوقت</th><th>المنتج</th><th>الكمية</th><th>ملاحظة</th><th>بواسطة</th>${admin && !print ? '<th>إجراء</th>' : ''}</tr></thead><tbody style="counter-reset:rn ${txs.length + 1}">
  ${txs.map(t => { const it = itemById(t.itemId) || { name: t.itemName || '(محذوف)', unit: t.unit || '' }; return `<tr>
    <td class="num">${fmtTime(t.date)}</td><td>${esc(it.name)}</td><td><span class="num">${fmtN(t.qty)}</span> ${esc(it.unit)}</td><td>${esc(t.note || '')}</td><td>${esc(userName(t.userId))}</td>
    ${admin && !print ? `<td class="acts"><button class="btn btn-ghost btn-sm" data-tedit="${t.id}">تعديل</button> <button class="btn btn-danger btn-sm" data-tdel="${t.id}">حذف</button></td>` : ''}</tr>`; }).join('')}
  </tbody></table></div>`;
}
// أزرار التعديل/الحذف داخل الجداول (للمدير فقط)
function bindAdminRows(wh) {
  $$('[data-iedit]').forEach(b => b.onclick = () => itemModal(itemById(b.dataset.iedit), wh));
  $$('[data-idel]').forEach(b => b.onclick = () => {
    const it = itemById(b.dataset.idel);
    confirmBox('حذف منتج', `حذف «<b>${esc(it.name)}</b>» نهائياً؟ سيُحذف من جميع الحركات أيضاً.`, () => {
      db.movements.forEach(m => { if (m.itemId === it.id) { m.itemName = it.name; m.unit = it.unit; m.itemId = null; } });
      db.items = db.items.filter(x => x.id !== it.id);
      db.recipes.forEach(r => r.ingredients = r.ingredients.filter(g => g.itemId !== it.id));
      audit('حذف صنف', it.name, it.qty, 0); toast('تم الحذف');
    });
  });
  $$('[data-tedit]').forEach(b => b.onclick = () => txModal(db.movements.find(m => m.id === b.dataset.tedit)));
  $$('[data-tdel]').forEach(b => b.onclick = () => {
    const m = db.movements.find(x => x.id === b.dataset.tdel); const it = itemById(m.itemId);
    confirmBox('حذف حركة', 'حذف هذه الحركة؟ سيتم تعديل المخزون.', () => {
      const before = it?.qty; undoMove(m); db.movements = db.movements.filter(x => x.id !== m.id);
      audit('حذف حركة', it ? it.name : (m.itemName || '—'), before ?? '', it?.qty ?? ''); toast('تم الحذف');
    });
  });
}
function txModal(m) {
  const it = itemById(m.itemId) || { name: m.itemName || '—', unit: m.unit || '' };
  openModal({
    title: `تعديل ${m.type === 'in' ? 'إضافة' : 'صرف'}`,
    body: `<p class="muted" style="margin:0 0 12px">المنتج: <b>${esc(it.name)}</b> — ${esc(arDate(dayOf(m)))}</p><div class="form-grid">
      <div class="field"><label>الكمية (${esc(it.unit)})</label><input class="input" name="qty" type="number" step="any" min="0.001" value="${m.qty}" required></div>
      <div class="field"><label>ملاحظة</label><input class="input" name="note" value="${esc(m.note || '')}"></div>
      <div class="full help small muted">💡 سيتم تعديل المخزون تلقائياً وفق الفرق.</div></div>`,
    onSubmit(f) {
      const q = num(f.qty); if (q <= 0) { toast('أدخل كمية صحيحة', 'bad'); return false; }
      const item = itemById(m.itemId); const before = item?.qty;
      undoMove(m); m.qty = q; m.note = f.note.trim();
      if (item) item.qty = round(item.qty + (m.type === 'in' ? q : -q), 3);
      audit('تعديل حركة', it.name, before ?? '', item?.qty ?? ''); toast('✅ تم التعديل', 'ok');
    },
  });
}

/* ---------- تبويب: المخزن ---------- */
let stockQ = '';
const whStock = {
  html(wh) {
    const admin = isAdminUser();
    const items = itemsOf(wh).filter(i => !stockQ || i.name.includes(stockQ));
    return `<section class="panel">
      <h2><span>📦 ${WAREHOUSES[wh]} — الكميات الحالية</span><span class="actions">
        ${canReceive() ? `<button class="btn btn-gold" id="addGoods">${icon('plus')} إضافة بضاعة</button>` : ''}
        ${can('edit') && !isStorekeeper() ? `<button class="btn btn-dark" id="outGoods">${icon('out')} صرف بضاعة</button>` : ''}
        <button class="btn btn-ghost" id="printStock">🖨️ طباعة</button></span></h2>
      <div class="search" style="max-width:320px;margin-bottom:12px">${icon('search')}<input class="input" id="sq" placeholder="بحث عن منتج..." value="${esc(stockQ)}"></div>
      ${itemsTable(items, admin)}
    </section>`;
  },
  bind(wh) {
    $('#sq').oninput = e => { stockQ = e.target.value; const p = e.target.selectionStart; render(); const q = $('#sq'); q.focus(); q.setSelectionRange(p, p); };
    $('#addGoods') && ($('#addGoods').onclick = () => addGoodsModal(wh));
    $('#outGoods') && ($('#outGoods').onclick = () => outModal(wh));
    $('#printStock').onclick = () => printOut(`📦 ${WAREHOUSES[wh]} — الكميات الحالية`, arDate(todayStr()), itemsTable(itemsOf(wh), false, true));
    bindAdminRows(wh);
  },
};
// إضافة بضاعة (للمدير) — منتج موجود يُضاف لكميته، أو منتج جديد يُنشأ
function addGoodsModal(wh) {
  const items = itemsOf(wh);
  openModal({
    title: `إضافة بضاعة — ${WAREHOUSES[wh]}`,
    body: `<div class="form-grid">
      <div class="field full"><label>اسم المنتج <span class="muted small">(اختر من القائمة أو اكتب اسم جديد)</span></label><input class="input" name="name" id="agName" list="agList" autocomplete="off" required placeholder="مثال: طماطم">
        <datalist id="agList">${items.map(i => `<option value="${esc(i.name)}">`).join('')}</datalist></div>
      <div class="field"><label>الكمية</label><input class="input" name="qty" type="number" step="any" min="0.001" required></div>
      <div class="field"><label>الوحدة</label><input class="input" name="unit" id="agUnit" list="unitList" placeholder="كجم، لتر، حبة..."><datalist id="unitList">${db.settings.units.map(u => `<option value="${esc(u)}">`).join('')}</datalist></div>
      ${canSeeCost() ? `<div class="field"><label>تكلفة الوحدة (${CURRENCIES[db.settings.currency].sym}) <span class="muted small">اختياري</span></label><input class="input" name="unitCost" id="agCost" type="number" step="any" min="0"></div>
      <div class="field"><label>المورد</label><select class="input" name="supplierId"><option value="">بدون</option>${db.suppliers.filter(s => s.active).map(s => opt(s.id, s.name, '')).join('')}</select></div>` : ''}
      <div class="field full"><label>القسم <span class="muted small">(للصنف الجديد)</span></label><select class="input" name="section" id="agSec">${secOptions(wh, secV.wh === wh && secV.sec !== '_none' ? secV.sec : '')}</select></div>
      <div class="field full"><label>ملاحظة (اختيارية)</label><input class="input" name="note"></div>
      <div class="full help small muted">💡 لو المنتج موجود من قبل سيُضاف للكمية الموجودة.</div></div>`,
    onMount() { $('#agName').oninput = () => { const f = items.find(i => i.name === $('#agName').value.trim()); if (f) { $('#agUnit').value = f.unit; if ($('#agCost')) $('#agCost').placeholder = fmtN(f.cost); } }; },
    onSubmit(f) {
      const name = f.name.trim(), q = num(f.qty);
      if (!name) { toast('أدخل اسم المنتج', 'bad'); return false; }
      if (q <= 0) { toast('أدخل كمية صحيحة', 'bad'); return false; }
      const it = findOrCreateItem(wh, name, f.unit.trim());
      if (f.section && !it.section && isAdminUser()) it.section = f.section;
      recordMove(wh, it, 'in', q, f.note.trim(), { unitCost: f.unitCost ? num(f.unitCost) : undefined, supplierId: f.supplierId });
      toast(`✅ تمت إضافة ${fmtN(q)} ${it.unit} من ${it.name}`, 'ok');
    },
  });
}
// صرف بضاعة عبر نافذة (للمدير من شاشة المخزن)
function outModal(wh, itemId = '', sec = '') {
  openModal({
    title: `صرف بضاعة — ${WAREHOUSES[wh]}`, submit: 'صرف',
    body: `<div class="form-grid">
      <div class="field full"><label>القسم</label><select class="input" id="omSec"><option value="">كل الأقسام</option>${sectionsOf(wh).map(s => opt(s.id, s.name, sec)).join('')}${itemsOfSec(wh, '_none').length ? opt('_none', 'بدون قسم', sec) : ''}</select></div>
      <div class="field full"><label>المنتج</label><select class="input" name="itemId" id="omItem" required></select></div>
      <div class="field"><label>الكمية</label><input class="input" name="qty" type="number" step="any" min="0.001" required></div>
      <div class="field"><label>ملاحظة (اختيارية)</label><input class="input" name="note"></div></div>`,
    onMount() {
      const fill = () => { const sc = $('#omSec').value, its = sc ? itemsOfSec(wh, sc) : itemsOf(wh); $('#omItem').innerHTML = '<option value="">اختر المنتج...</option>' + its.map(i => opt(i.id, `${i.name} (${fmtN(i.qty)} ${i.unit})`, itemId)).join(''); };
      $('#omSec').onchange = () => { itemId = ''; fill(); }; fill();
    },
    onSubmit(f) {
      const it = itemById(f.itemId), q = num(f.qty);
      if (!it) { toast('اختر المنتج', 'bad'); return false; }
      if (q <= 0) { toast('أدخل كمية صحيحة', 'bad'); return false; }
      if (q > it.qty) { toast(`الكمية المتوفرة (${fmtN(it.qty)}) أقل من المطلوب`, 'bad'); return false; }
      recordMove(wh, it, 'out', q, f.note.trim()); toast(`✅ تم تسجيل صرف ${fmtN(q)} ${it.unit} من ${it.name}`, 'ok');
    },
  });
}

/* ---------- تبويب: صرف اليوم (للعامل) ---------- */
let outSecSel = '';
const whOut = {
  html(wh) {
    const outs = txOf(wh, todayStr()).filter(t => t.type === 'out');
    return `<section class="panel">
      <h2><span>➖ تسجيل صرف اليوم — ${WAREHOUSES[wh]}</span>${isStorekeeper() ? `<span class="actions"><button class="btn btn-dark" id="printReceipt" type="button">🧾 طباعة فاتورة</button></span>` : ''}</h2>
      ${dateBar()}
      <form class="form-row four" id="outForm">
        <div class="field-ac"><input class="input" id="outItem" list="outItems" placeholder="اختر المنتج أو اكتب اسمه..." autocomplete="off" data-empty="لا يوجد منتج بهذا الاسم في المخزن"><datalist id="outItems">${itemsOf(wh).map(i => `<option value="${esc(i.name)}">${fmtN(i.qty)} ${esc(i.unit)}</option>`).join('')}</datalist></div>
        <input class="input" name="qty" type="number" step="any" min="0" placeholder="الكمية">
        <input class="input" id="outUnit" placeholder="الوحدة" readonly>
        <input class="input" name="note" placeholder="ملاحظة (اختيارية)">
        <button class="btn btn-gold" type="submit">صرف</button>
      </form>
      <p class="hint">⚠️ بعد التسجيل لا تستطيع الحذف. فقط المدير يقدر.</p>
      <h2 class="sub"><span>صرف اليوم</span></h2>
      ${outs.length ? txTable(outs, false) : '<div class="empty">لم يُسجَّل صرف اليوم بعد</div>'}
    </section>`;
  },
  bind(wh) {
    $('#printReceipt') && ($('#printReceipt').onclick = () => printReceipt(wh));
    // المنتج: اختيار من القائمة أو كتابة الاسم — الصنف يُصرف تلقائياً من قسمه
    const pickOut = () => { const v = acNorm($('#outItem').value); return v ? (itemsOf(wh).find(i => acNorm(i.name) === v) || null) : null; };
    $('#outItem').oninput = $('#outItem').onchange = () => { const it = pickOut(); $('#outUnit').value = it ? it.unit : ''; };
    $('#outForm').onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target)); const it = pickOut(); const q = num(f.qty);
      if (!it) return toast($('#outItem').value.trim() ? 'هذا المنتج غير موجود في المخزن — اختره من القائمة' : 'اختر المنتج', 'bad');
      if (q <= 0) return toast('أدخل كمية صحيحة', 'bad');
      const go = () => { recordMove(wh, it, 'out', q, f.note.trim(), { status: q > it.qty ? 'تجاوز المتوفر' : 'ناجحة' }); toast(`✅ تم تسجيل صرف ${fmtN(q)} ${it.unit} من ${it.name}`, 'ok'); render(); };
      if (it.qty < q) confirmBox('الكمية غير كافية', `⚠️ الكمية المتوفرة (${fmtN(it.qty)}) أقل من المطلوب (${fmtN(q)}). متابعة؟`, () => { go(); });
      else go();
    };
  },
};

/* ---------- فاتورة صرف يومية (طابعة كاشير حرارية 80 مم) — للموظف فقط ---------- */
function receiptHtml(wh, day = todayStr()) {
  const outs = txOf(wh, day).filter(t => t.type === 'out').sort((a, b) => a.date - b.date);
  // نجمع صرف كل صنف في سطر واحد
  const rows = new Map();
  outs.forEach(m => { const it = itemById(m.itemId); const k = m.itemId; const r = rows.get(k) || { name: it ? it.name : '(صنف محذوف)', unit: it ? it.unit : '', qty: 0, it }; r.qty = round(r.qty + m.qty, 3); rows.set(k, r); });
  const list = [...rows.values()], low = list.filter(r => r.it && r.it.min > 0 && r.it.qty <= r.it.min), now = Date.now();
  return `<div class="rc">
    <div class="rc-head"><b>${esc(db.settings.name || 'مطعم قتبان')}</b><div>فاتورة صرف يومية — ${esc(WAREHOUSES[wh])}</div></div>
    <div class="rc-meta"><div><span>التاريخ:</span> ${esc(arDate(day))}</div><div><span>الساعة:</span> ${esc(fmtTime(now))}</div><div><span>الموظف:</span> ${esc(me().name)}</div></div>
    <table class="rc-tbl numbered"><thead><tr><th>الصنف</th><th>العدد</th><th>الوحدة</th></tr></thead><tbody>
      ${list.length ? list.map(r => `<tr><td>${esc(r.name)}</td><td class="rc-n">${fmtN(r.qty)}</td><td>${esc(r.unit)}</td></tr>`).join('') : '<tr class="no-n"><td colspan="3" class="rc-empty">لا يوجد صرف في هذا اليوم</td></tr>'}
    </tbody></table>
    <div class="rc-sum"><div><span>عدد الأصناف المصروفة:</span> <b>${list.length}</b></div><div><span>عدد عمليات الصرف:</span> <b>${outs.length}</b></div></div>
    ${low.length ? `<div class="rc-low"><b>⚠️ أصناف وصلت حد الطلب:</b>${low.map(r => `<div>• ${esc(r.name)} (${fmtN(r.it.qty)} من ${fmtN(r.it.min)} ${esc(r.unit)})</div>`).join('')}</div>` : ''}
    <div class="rc-sign"><div>توقيع الموظف: ....................</div><div>توقيع المستلم: ....................</div></div>
    <div class="rc-foot">نظام مخزن ${esc(db.settings.name || 'مطعم قتبان')}</div>
  </div>`;
}
function printReceipt(wh) {
  if (!isStorekeeper()) return;
  let host = document.getElementById('receiptHost'); if (!host) { host = document.createElement('div'); host.id = 'receiptHost'; document.body.appendChild(host); }
  host.innerHTML = receiptHtml(wh);
  const pg = document.createElement('style'); pg.textContent = '@page{margin:0}'; document.head.appendChild(pg);
  document.documentElement.classList.add('printing-receipt');
  const done = () => { document.documentElement.classList.remove('printing-receipt'); pg.remove(); host.innerHTML = ''; removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  audit('طباعة فاتورة صرف يومية', WAREHOUSES[wh]);
  setTimeout(() => { window.print(); setTimeout(() => { if (document.documentElement.classList.contains('printing-receipt') && !matchMedia('print').matches) done(); }, 1500); }, 60);
}

/* ---------- تبويب: ملخص اليوم ---------- */
const whToday = {
  html(wh) {
    const admin = isAdminUser(); const items = itemsOf(wh); const tx = txOf(wh, todayStr());
    const ins = tx.filter(t => t.type === 'in'), outs = tx.filter(t => t.type === 'out');
    return `<section class="panel">
      <h2><span>📊 ملخص اليوم — ${WAREHOUSES[wh]}</span><span class="actions"><button class="btn btn-ghost" id="printToday">🖨️ طباعة الملخص</button></span></h2>
      ${dateBar()}
      ${sumCards([[items.length, 'منتج في المخزن'], [ins.length, 'عملية إضافة اليوم'], [outs.length, 'عملية صرف اليوم']])}
      <h2 class="sub"><span>📦 الكميات الحالية</span></h2>${itemsTable(items, admin)}
      <h2 class="sub"><span>➕ بضاعة مضافة اليوم</span></h2>${txTable(ins, admin)}
      <h2 class="sub"><span>➖ صرف اليوم</span></h2>${txTable(outs, admin)}
    </section>`;
  },
  bind(wh) {
    $('#printToday').onclick = () => {
      const tx = txOf(wh, todayStr());
      printOut(`📊 ملخص يوم ${arDate(todayStr())}`, WAREHOUSES[wh], `<h3>📦 الكميات الحالية</h3>${itemsTable(itemsOf(wh), false, true)}<h3>➕ بضاعة مضافة</h3>${txTable(tx.filter(t => t.type === 'in'), false, true)}<h3>➖ صرف اليوم</h3>${txTable(tx.filter(t => t.type === 'out'), false, true)}`);
    };
    bindAdminRows(wh);
  },
};

/* ---------- تبويب: السجل السابق ---------- */
let hist = { wh: null, day: null, shown: false };
const historyView = {
  html() {
    const admin = isAdminUser();
    const wh = admin ? (hist.wh || 'badr') : myWarehouse(); const day = hist.day || todayStr();
    let body = '<div class="empty">اختر التاريخ والمخزن واضغط عرض.</div>';
    if (hist.shown) {
      const tx = txOf(wh, day), ins = tx.filter(t => t.type === 'in'), outs = tx.filter(t => t.type === 'out');
      body = tx.length ? `${sumCards([[ins.length, 'عملية إضافة'], [outs.length, 'عملية صرف']])}
        <h2 class="sub"><span>➕ المضاف في ${esc(arDate(day))}</span></h2>${txTable(ins, admin)}
        <h2 class="sub"><span>➖ المصروف في ${esc(arDate(day))}</span></h2>${txTable(outs, admin)}`
        : `<div class="empty"><p>📭 لا توجد حركات في ${esc(arDate(day))}</p>${admin ? '<button class="btn btn-gold" id="addPastHere">➕ إضافة حركة لهذا اليوم</button>' : ''}</div>`;
    }
    return `<section class="panel">
      <h2><span>📅 السجل السابق</span><span class="actions">
        ${admin ? `<button class="btn btn-dark" id="addPast">${icon('plus')} إضافة حركة لتاريخ سابق</button>` : ''}
        <button class="btn btn-ghost" id="printHist">🖨️ طباعة السجل</button></span></h2>
      <div class="form-row hist-row">
        ${admin ? `<div class="field"><label>المخزن</label><select class="input" id="histWh">${WH_KEYS.map(w => opt(w, WAREHOUSES[w], wh)).join('')}</select></div>` : ''}
        <div class="field"><label>التاريخ (اختر أي يوم)</label><input class="input" type="date" id="histDate" max="${todayStr()}" value="${day}"></div>
        <div class="field"><label>&nbsp;</label><button class="btn btn-gold" id="histShow" style="width:100%">عرض</button></div>
      </div>
      <div id="histBody">${body}</div>
    </section>`;
  },
  bind() {
    const read = () => { hist.wh = $('#histWh')?.value || hist.wh; hist.day = $('#histDate').value; };
    $('#histShow').onclick = () => { read(); if (!dayOk(hist.day)) return toast('اكتب التاريخ كاملاً (اليوم/الشهر/السنة)', 'bad'); if (hist.day > todayStr()) return toast('لا يمكن اختيار تاريخ في المستقبل', 'bad'); hist.shown = true; render(); };
    $('#addPast') && ($('#addPast').onclick = () => { read(); pastTxModal(); });
    $('#addPastHere') && ($('#addPastHere').onclick = () => pastTxModal());
    $('#printHist').onclick = () => {
      read(); if (!dayOk(hist.day)) return toast('اكتب التاريخ كاملاً أولاً', 'bad');
      const wh = isAdminUser() ? (hist.wh || 'badr') : myWarehouse(); const tx = txOf(wh, hist.day);
      printOut(`📅 سجل يوم ${arDate(hist.day)}`, WAREHOUSES[wh], `<h3>➕ المضاف</h3>${txTable(tx.filter(t => t.type === 'in'), false, true)}<h3>➖ المصروف</h3>${txTable(tx.filter(t => t.type === 'out'), false, true)}`);
    };
    bindAdminRows(hist.wh || 'badr');
  },
};
function pastTxModal() {
  const wh0 = hist.wh || 'badr', day0 = hist.day || todayStr();
  openModal({
    title: '➕ إضافة حركة لتاريخ سابق',
    body: `<div class="form-grid">
      <div class="field"><label>المخزن</label><select class="input" name="wh" id="ptWh">${WH_KEYS.map(w => opt(w, WAREHOUSES[w], wh0)).join('')}</select></div>
      <div class="field"><label>التاريخ</label><input class="input" type="date" name="day" value="${day0}" max="${todayStr()}" required></div>
      <div class="field"><label>نوع الحركة</label><select class="input" name="type">${opt('in', '➕ إضافة بضاعة')}${opt('out', '➖ صرف بضاعة')}</select></div>
      <div class="field"><label>الكمية</label><input class="input" name="qty" type="number" step="any" min="0.001" required></div>
      <div class="field full"><label>اسم المنتج <span class="muted small">(اختر من القائمة أو اكتب اسم جديد)</span></label><input class="input" name="name" id="ptName" list="ptList" autocomplete="off" required><datalist id="ptList"></datalist></div>
      <div class="field"><label>الوحدة <span class="muted small">(للمنتج الجديد)</span></label><input class="input" name="unit" id="ptUnit" placeholder="كجم، حبة، علبة..."></div>
      <div class="field"><label>ملاحظة (اختيارية)</label><input class="input" name="note"></div>
      <div class="full help small muted">💡 المخزون سيتعدّل تلقائياً. لو المنتج موجود من قبل سيُستخدم نفسه.</div></div>`,
    onMount() {
      const fill = () => { $('#ptList').innerHTML = itemsOf($('#ptWh').value).map(i => `<option value="${esc(i.name)}">`).join(''); };
      $('#ptWh').onchange = fill; fill();
      $('#ptName').oninput = () => { const f = itemsOf($('#ptWh').value).find(i => i.name === $('#ptName').value.trim()); if (f) $('#ptUnit').value = f.unit; };
    },
    onSubmit(f) {
      const name = f.name.trim(), q = num(f.qty);
      if (!dayOk(f.day)) { toast('اكتب التاريخ كاملاً (اليوم/الشهر/السنة)', 'bad'); return false; }
      if (f.day > todayStr()) { toast('لا يمكن تسجيل حركة في تاريخ مستقبلي', 'bad'); return false; }
      if (!name) { toast('أدخل اسم المنتج', 'bad'); return false; }
      if (q <= 0) { toast('أدخل كمية صحيحة', 'bad'); return false; }
      const it = findOrCreateItem(f.wh, name, f.unit.trim());
      recordMove(f.wh, it, f.type, q, f.note.trim(), { day: f.day });
      hist = { wh: f.wh, day: f.day, shown: true };
      toast('✅ تمت إضافة الحركة', 'ok');
    },
  });
}

/* ---------- تعديل منتج (للمدير) — يشمل تعديل الكمية يدوياً ---------- */
function itemModal(it, wh) {
  openModal({
    title: '✏️ تعديل المنتج',
    body: `<div class="form-grid">
      <div class="field"><label>اسم المنتج</label><input class="input" name="name" value="${esc(it.name)}" required></div>
      <div class="field"><label>الوحدة</label><input class="input" name="unit" value="${esc(it.unit)}" list="unitList2"><datalist id="unitList2">${db.settings.units.map(u => `<option value="${esc(u)}">`).join('')}</datalist></div>
      <div class="field"><label>الكمية الحالية في المخزن</label><input class="input" name="qty" type="number" step="any" value="${it.qty}"></div>
      <div class="field"><label>الحد الأدنى للتنبيه</label><input class="input" name="min" type="number" step="any" min="0" value="${it.min}"></div>
      <div class="field"><label>القسم</label><select class="input" name="section">${secOptions(it.warehouse || 'restaurant', it.section)}</select></div>
      <div class="field"><label>الفئة</label><select class="input" name="category">${db.settings.categories.map(c => opt(c, c, it.category)).join('')}</select></div>
      <div class="field"><label>تكلفة الوحدة (${CURRENCIES[db.settings.currency].sym})</label><input class="input" name="cost" type="number" step="any" min="0" value="${it.cost}"></div>
      <div class="full help small muted">⚠️ تعديل الكمية يدوياً يغيّر المخزون مباشرة بدون تسجيل حركة (يُسجَّل في سجل النشاطات).</div></div>`,
    onSubmit(f) {
      const name = f.name.trim(); if (!name) return false;
      if (db.items.some(x => x.id !== it.id && x.name === name && (x.warehouse || 'restaurant') === (it.warehouse || 'restaurant'))) { toast('يوجد منتج بنفس الاسم في هذا المخزن', 'bad'); return false; }
      const before = it.qty;
      Object.assign(it, { name, unit: f.unit.trim() || 'حبة', qty: num(f.qty), min: num(f.min), category: f.category, cost: num(f.cost), section: f.section || '' });
      audit('تعديل منتج', `${it.name} — ${WAREHOUSES[it.warehouse || 'restaurant']}`, before, it.qty); toast('✅ تم التعديل', 'ok');
    },
  });
}

/* ---------- الطباعة ---------- */
function printOut(title, sub, html) {
  const area = $('#printArea');
  area.innerHTML = `<div class="print-header"><h2>${esc(title)}</h2><div>${esc(sub)}</div><div class="small">${esc(db.settings.name)}</div></div>${html}`;
  window.print();
}

/* ---------- مكتبة Excel — تُحمَّل في الخلفية، ولو لم تجهز بعد نحمّلها وقت الحاجة ---------- */
let xlsxWait = null;
function needXlsx(then) {
  if (typeof XLSX !== 'undefined') return true;
  toast('⏳ جارٍ تجهيز ملف Excel…');
  xlsxWait = xlsxWait || new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
  xlsxWait.then(() => then()).catch(() => { xlsxWait = null; toast('مكتبة Excel لم تُحمَّل — تأكد من الاتصال بالإنترنت', 'bad'); });
  return false;
}
/* ---------- النسخة الاحتياطية (ملف Excel بعدة أوراق) ---------- */
function downloadBackup() {
  if (!can('manage')) return toast('غير مصرح', 'bad');
  if (!needXlsx(downloadBackup)) return;
  const fmtTs = ts => ts ? `${fmtDate(ts)} ${fmtTime(ts)}` : '';
  const whSheet = wh => [['اسم المنتج', 'الوحدة', 'الكمية الحالية', 'الحد الأدنى', 'تكلفة الوحدة', 'القيمة', 'الفئة'],
    ...itemsOf(wh).map(i => [i.name, i.unit, i.qty, i.min, i.cost, round(i.qty * i.cost), i.category || ''])];
  const all = db.movements.slice().sort((a, b) => b.date - a.date);
  const sheets = {
    'معلومات': [['نسخة احتياطية — ' + db.settings.name], [], ['تاريخ النسخة', fmtTs(Date.now())],
      ...WH_KEYS.map(w => [`عدد المنتجات في ${WAREHOUSES[w]}`, itemsOf(w).length]), ['إجمالي الحركات', all.length], ['عدد المستخدمين', db.users.length], [],
      ['ملاحظة: هذا الملف يحتوي على نسخة كاملة من البيانات حتى لحظة التصدير.']],
    ...Object.fromEntries(WH_KEYS.map(w => [WAREHOUSES[w], whSheet(w)])),
    'كل الحركات': [['التاريخ', 'الوقت', 'المخزن', 'النوع', 'المنتج', 'الكمية', 'الوحدة', 'ملاحظة', 'المستخدم'],
      ...all.map(t => { const it = itemById(t.itemId) || { name: t.itemName || '(محذوف)', unit: t.unit || '' }; return [dayOf(t), fmtTime(t.date), WAREHOUSES[t.warehouse] || '', t.type === 'in' ? 'إضافة' : 'صرف', it.name, t.qty, it.unit, t.note || '', userName(t.userId)]; })],
    ...stocktakeSheets(WH_KEYS),
    'المستخدمون': [['اسم المستخدم', 'الاسم الكامل', 'الدور', 'الهاتف', 'الحالة'], ...db.users.map(u => [u.username, u.name, roleLabel(u), u.phone, u.active ? 'نشط' : 'معطّل'])],
    'سجل النشاطات': [['المستخدم', 'العملية', 'التاريخ', 'الصنف', 'قبل', 'بعد', 'الحالة'], ...db.audit.map(a => [userName(a.userId), a.action, fmtTs(a.date), a.item, a.before, a.after, a.status])],
  };
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
  for (const [name, rows] of Object.entries(sheets)) { const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = (rows[0] || []).map(() => ({ wch: 20 })); XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31)); }
  XLSX.writeFile(wb, `qatban_backup_${todayStr()}.xlsx`);
  audit('تحميل نسخة احتياطية', 'Excel');
  toast('✅ تم تنزيل النسخة الاحتياطية', 'ok');
}

/* ---------- مراقب منتصف الليل: اليوم الجديد ينقل بيانات أمس للسجل السابق تلقائياً ---------- */
let lastSeenDay = todayStr();
setInterval(() => {
  const now = todayStr();
  if (now !== lastSeenDay) { const prev = lastSeenDay; lastSeenDay = now; toast(`📅 بدأ يوم جديد: ${arDate(now)} — بيانات ${arDate(prev)} انتقلت إلى «السجل السابق» تلقائياً`); if (me() && !$('#modal').open) render(); }
}, 30000);

/* ---------- تبويب: جرد بداية الشهر (ثابت — الصرف لا ينقص منه) ---------- */
const monthKey = ts => fmtDate(ts).slice(0, 7);
const monthStart = mk => new Date(mk + '-01T00:00:00').getTime();
const nextMonth = mk => { let [y, m] = mk.split('-').map(Number); m++; if (m > 12) { m = 1; y++; } return `${y}-${pad(m)}`; };
const monthLabel = mk => { const [y, m] = mk.split('-').map(Number); return `شهر ${m} — ${AR_MONTHS[m - 1]} ${y}`; };

// رصيد كل منتج في أول لحظة من الشهر = الرصيد الحالي − صافي الحركات منذ بداية الشهر
function buildStocktake(wh, mk) {
  const start = monthStart(mk);
  const items = itemsOf(wh).filter(i => !i.createdAt || i.createdAt < start);
  return {
    id: `${wh}-${mk}`, wh, month: mk, date: start, createdAt: Date.now(), auto: true,
    items: items.map(i => {
      const net = db.movements.filter(m => m.itemId === i.id && m.date >= start).reduce((s, m) => s + (m.type === 'in' ? m.qty : -m.qty), 0);
      return { itemId: i.id, name: i.name, unit: i.unit, qty: round(i.qty - net, 3) };
    }),
  };
}
// يُنشئ جرد كل شهر تلقائياً (من أول شهر فيه حركات حتى الشهر الحالي) ولا يغيّر جرداً موجوداً
function ensureStocktakes() {
  db.stocktakes = db.stocktakes || [];
  const cur = monthKey(Date.now());
  let mk = monthKey(db.movements.reduce((a, m) => Math.min(a, m.date), Date.now()));
  let added = false;
  for (; mk <= cur; mk = nextMonth(mk)) for (const wh of WH_KEYS) {
    if (!db.stocktakes.some(s => s.wh === wh && s.month === mk)) { db.stocktakes.push(buildStocktake(wh, mk)); added = true; }
  }
  if (added) save();
}
// حركات الشهر لصنف معيّن
function monthFlow(itemId, mk) {
  const a = monthStart(mk), b = monthStart(nextMonth(mk));
  const ms = db.movements.filter(m => m.itemId === itemId && m.date >= a && m.date < b);
  return { in: ms.filter(m => m.type === 'in').reduce((s, m) => s + m.qty, 0), out: ms.filter(m => m.type === 'out').reduce((s, m) => s + m.qty, 0) };
}
const stocktakesOf = wh => (db.stocktakes || []).filter(s => s.wh === wh).sort((a, b) => b.month.localeCompare(a.month));
function stkRows(st) {
  const isCur = st.month === monthKey(Date.now());
  // حركات الشهر كلها مرة واحدة (بدل البحث في كل الحركات لكل صنف)
  const a = monthStart(st.month), b = monthStart(nextMonth(st.month)), flow = new Map();
  for (const m of db.movements) if (m.date >= a && m.date < b) { const f = flow.get(m.itemId) || { in: 0, out: 0 }; if (m.type === 'in') f.in += m.qty; else if (m.type === 'out') f.out += m.qty; flow.set(m.itemId, f); }
  return st.items.map(g => { const f = flow.get(g.itemId) || { in: 0, out: 0 }; return { ...g, in: f.in, out: f.out, bal: round(g.qty + f.in - f.out, 3), isCur }; });
}
function stkTable(st, print = false) {
  const rows = stkRows(st); const isCur = st.month === monthKey(Date.now());
  if (!rows.length) return '<div class="empty">لا توجد منتجات في هذا الجرد</div>';
  return `<div class="tbl-wrap"><table class="tbl numbered"><thead><tr><th>المنتج</th><th>جرد بداية الشهر 🔒</th><th>الوحدة</th><th>وارد الشهر</th><th>صرف الشهر</th><th>${isCur ? 'الرصيد الحالي' : 'رصيد نهاية الشهر'}</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td><b>${esc(r.name)}</b></td><td class="num stk-fixed">${fmtN(r.qty, 3)}</td><td>${esc(r.unit)}</td>
    <td class="num stock-ok">${r.in ? '+' + fmtN(r.in, 3) : '—'}</td><td class="num stock-low">${r.out ? '−' + fmtN(r.out, 3) : '—'}</td><td class="num"><b>${fmtN(r.bal, 3)}</b></td></tr>`).join('')}
  </tbody></table></div>`;
}
let stk = { wh: null, month: null };
const stocktakeView = {
  html() {
    ensureStocktakes();
    const admin = isAdminUser();
    const wh = admin ? (stk.wh || 'badr') : myWarehouse();
    const list = stocktakesOf(wh);
    const st = list.find(s => s.month === stk.month) || list[0];
    return `<section class="panel">
      <h2><span>📋 جرد بداية الشهر — ${WAREHOUSES[wh]}</span><span class="actions">
        ${admin && st ? `<button class="btn btn-dark" id="stkEdit">${icon('edit')} تعديل الجرد</button>` : ''}
        <button class="btn btn-gold" id="stkXlsx">${icon('download')} تحميل Excel</button>
        <button class="btn btn-ghost" id="stkPrint">🖨️ طباعة</button></span></h2>
      <div class="form-row hist-row">
        ${admin ? `<div class="field"><label>المخزن</label><select class="input" id="stkWh">${WH_KEYS.map(w => opt(w, WAREHOUSES[w], wh)).join('')}</select></div>` : ''}
        <div class="field"><label>الشهر</label><select class="input" id="stkMonth">${list.map(s => opt(s.month, monthLabel(s.month), st?.month)).join('')}</select></div>
      </div>
      ${st ? `<div class="today-date-bar">📅 تاريخ الجرد: ${esc(arDate(fmtDate(st.date)))}</div>
        <div class="notice" style="margin-bottom:12px"><span>🔒 الجرد ثابت: كميات «جرد بداية الشهر» لا تنقص عند الصرف. الصرف والوارد يظهران في أعمدة منفصلة.${st.editedAt ? ` <b>(عُدِّل يدوياً بواسطة ${esc(userName(st.editedBy))} — ${esc(fmtDate(st.editedAt))})</b>` : ''}</span></div>
        ${sumCards([[st.items.length, 'منتج في الجرد'], [fmtN(stkRows(st).reduce((s, r) => s + r.out, 0), 2), 'إجمالي المصروف خلال الشهر']])}
        ${stkTable(st)}` : '<div class="empty">لا يوجد جرد بعد</div>'}
    </section>`;
  },
  bind() {
    $('#stkWh') && ($('#stkWh').onchange = e => { stk = { wh: e.target.value, month: null }; render(); });
    $('#stkMonth').onchange = e => { stk.month = e.target.value; render(); };
    const cur = () => { const wh = isAdminUser() ? (stk.wh || 'badr') : myWarehouse(); const l = stocktakesOf(wh); return l.find(s => s.month === stk.month) || l[0]; };
    $('#stkPrint').onclick = () => { const st = cur(); if (!st) return; printOut(`📋 جرد بداية ${monthLabel(st.month)}`, `${WAREHOUSES[st.wh]} — ${arDate(fmtDate(st.date))}`, stkTable(st, true)); };
    $('#stkXlsx').onclick = () => downloadStocktakes(isAdminUser() ? WH_KEYS : [myWarehouse()]);
    $('#stkEdit') && ($('#stkEdit').onclick = () => stkEditModal(cur()));
  },
};
// تصحيح كميات الجرد يدوياً بعد العدّ الفعلي (للمدير فقط)
function stkEditModal(st) {
  openModal({
    title: `✏️ تعديل جرد ${monthLabel(st.month)} — ${WAREHOUSES[st.wh]}`,
    body: `<p class="muted small" style="margin:0 0 10px">أدخل الكميات الفعلية بعد العدّ. هذه الكميات ثابتة ولا تتأثر بالصرف.</p>
      <div class="tbl-wrap"><table class="tbl numbered" style="min-width:0"><thead><tr><th>المنتج</th><th>الكمية</th><th>الوحدة</th></tr></thead><tbody>
      ${st.items.map((g, i) => `<tr><td>${esc(g.name)}</td><td><input class="input num" name="q${i}" type="number" step="any" value="${g.qty}" style="max-width:130px"></td><td>${esc(g.unit)}</td></tr>`).join('')}
      </tbody></table></div>`,
    onSubmit(f) {
      st.items.forEach((g, i) => { g.qty = num(f['q' + i]); });
      st.editedAt = Date.now(); st.editedBy = me().id; st.auto = false;
      audit('تعديل جرد بداية الشهر', `${monthLabel(st.month)} — ${WAREHOUSES[st.wh]}`); toast('✅ تم حفظ الجرد', 'ok');
    },
  });
}
// أوراق Excel: كل شهر في ورقة مستقلة
function stocktakeSheets(whs) {
  const out = {};
  for (const wh of whs) for (const st of stocktakesOf(wh).slice().reverse()) {
    const [y, m] = st.month.split('-');
    const name = `جرد ${WAREHOUSES[wh].replace('مخزن ', '')} ${+m}-${y}`;
    out[name] = [['جرد بداية الشهر — ' + WAREHOUSES[wh]], ['الشهر', monthLabel(st.month)], ['تاريخ الجرد', arDate(fmtDate(st.date))], [],
      ['المنتج', 'جرد بداية الشهر (ثابت)', 'الوحدة', 'وارد الشهر', 'صرف الشهر', st.month === monthKey(Date.now()) ? 'الرصيد الحالي' : 'رصيد نهاية الشهر'],
      ...stkRows(st).map(r => [r.name, r.qty, r.unit, r.in, r.out, r.bal])];
  }
  return out;
}
function writeXlsx(sheets, file) {
  if (typeof XLSX === 'undefined') { toast('مكتبة Excel لم تُحمَّل — تأكد من الاتصال بالإنترنت', 'bad'); return false; }
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
  for (const [name, rows] of Object.entries(sheets)) { const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = [{ wch: 24 }, { wch: 22 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 18 }]; XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31)); }
  XLSX.writeFile(wb, file); return true;
}
function downloadStocktakes(whs) {
  if (!needXlsx(() => downloadStocktakes(whs))) return;
  ensureStocktakes();
  if (writeXlsx(stocktakeSheets(whs), `qatban_jard_${todayStr()}.xlsx`)) { audit('تحميل جرد بداية الشهر', 'Excel'); toast('✅ تم تنزيل ملف الجرد', 'ok'); }
}

const WH_VIEWS = { stock: whStock, out: whOut, today: whToday };

/* =========================================================
   5) بطاقات الأصناف وحاسبة التكلفة
   ========================================================= */
const recipeCalc = r => {
  // المادة إما مرتبطة بمنتج في المخزن (itemId) أو مكتوبة يدوياً (name + unit + cost)
  const rows = r.ingredients.map(g => {
    const it = g.itemId ? itemById(g.itemId) : null;
    const name = it ? it.name : (g.name || ''), unit = it ? it.unit : (g.unit || ''), unitCost = it ? it.cost : num(g.cost);
    return { g, it, name, unit, cost: num(g.qty) * unitCost };
  }).filter(x => x.name);
  const cost = rows.reduce((s, x) => s + x.cost, 0);
  const margin = r.price - cost; const pct = r.price > 0 ? margin / r.price * 100 : 0;
  return { rows, cost, margin, pct };
};
const pctTone = p => p >= 60 ? 'b-ok' : p >= 40 ? 'b-warn' : 'b-bad';
const recipes = {
  html() {
    const all = db.recipes.map(r => ({ r, c: recipeCalc(r) }));
    const avg = all.length ? all.reduce((s, x) => s + x.c.pct, 0) / all.length : 0;
    return `
    <div class="grid kpis">
      ${kpi('recipe', 'عدد الأطباق', `<span class="num">${all.length}</span>`, 'بطاقات وصفات مسجلة')}
      ${kpi('coins', 'متوسط هامش الربح', `<span class="num">${fmtN(avg, 1)}%</span>`, 'لجميع الأطباق', 'ok')}
      ${kpi('alert', 'أطباق هامشها أقل من 40%', `<span class="num">${all.filter(x => x.c.pct < 40).length}</span>`, 'راجع التسعير', 'bad')}
    </div>
    <div class="card-h" style="padding:16px 0 10px;border:0"><div class="notice">${icon('coins')} التكلفة تُحسب تلقائياً من سعر تكلفة كل مادة في المخزن × كمية الحصة لكل وجبة.</div><div class="grow"></div>
      ${can('edit') ? `<button class="btn btn-gold" id="addRecipe">${icon('plus')} بطاقة صنف جديدة</button>` : ''}</div>
    <div class="grid recipes">
    ${all.map(({ r, c }) => `<div class="card rc">
      <div class="rc-top"><div style="flex:1"><h3>${esc(r.dish)}</h3><div class="small muted">سعر البيع في المنيو: <span class="price">${money(r.price)}</span></div></div>
        <span class="badge ${pctTone(c.pct)} num">${fmtN(c.pct, 1)}%</span>
        ${can('edit') ? `<button class="icon-btn" data-edit="${r.id}" title="تعديل">${icon('edit')}</button><button class="icon-btn danger" data-del="${r.id}" title="حذف">${icon('trash')}</button>` : ''}</div>
      <table><thead><tr><th>المادة (الصنف)</th><th>استهلاك الحصة</th><th>التكلفة</th></tr></thead><tbody>
        ${c.rows.map(x => `<tr><td>${esc(x.name)}${x.it ? '' : ' <span class="badge b-mute" title="مادة مكتوبة يدوياً — ليست من المخزن">يدوي</span>'}</td><td><span class="num">${fmtN(x.g.qty, 3)}</span> ${esc(x.unit)}</td><td>${money(x.cost)}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">لا توجد مكونات</td></tr>'}
      </tbody></table>
      <div class="sum"><div><div class="l">تكلفة الوصفة</div><div class="v">${money(c.cost)}</div></div>
        <div><div class="l">هامش الربح</div><div class="v ${c.margin >= 0 ? 'delta-up' : 'delta-down'}">${money(c.margin)}</div></div>
        <div><div class="l">نسبة الربح</div><div class="v num">${fmtN(c.pct, 1)}%</div></div></div>
      <div class="bar" title="نسبة التكلفة من سعر البيع"><i style="width:${Math.max(0, Math.min(100, 100 - c.pct))}%"></i></div>
    </div>`).join('') || '<div class="card empty">لا توجد بطاقات أصناف بعد</div>'}
    </div>`;
  },
  bind() {
    $('#addRecipe') && ($('#addRecipe').onclick = () => recipeModal());
    $$('.rc [data-edit]').forEach(b => b.onclick = () => recipeModal(db.recipes.find(r => r.id === b.dataset.edit)));
    $$('.rc [data-del]').forEach(b => b.onclick = () => { const r = db.recipes.find(x => x.id === b.dataset.del); confirmBox('حذف بطاقة صنف', `حذف بطاقة <b>${esc(r.dish)}</b>؟`, () => { db.recipes = db.recipes.filter(x => x.id !== r.id); audit('حذف وصفة', r.dish); }); });
  },
};
function recipeModal(r) {
  const e = r ? JSON.parse(JSON.stringify(r)) : { dish: '', price: 0, ingredients: [{ name: '', qty: '' }] };
  const stock = itemsOf('restaurant');
  const findStock = name => { const n = String(name || '').trim(); return n ? stock.find(i => i.name === n) : null; };
  // المادة: اكتب أي اسم — إذا طابق منتجاً في مخزن المطعم تُملأ الوحدة والتكلفة تلقائياً
  const row = g => {
    const it = g.itemId ? itemById(g.itemId) : null;
    const name = it ? it.name : (g.name || ''), unit = it ? it.unit : (g.unit || ''), cost = it ? it.cost : (g.cost ?? '');
    return `<div class="ing-row">
      <input class="input ing-name" name="ing_name" list="ingList" placeholder="اكتب المادة أو اخترها" value="${esc(name)}" autocomplete="off">
      <input class="input ing-qty" type="number" step="any" min="0" placeholder="الكمية" value="${esc(g.qty)}">
      <input class="input ing-unit" list="unitList" placeholder="الوحدة" value="${esc(unit)}" ${it ? 'readonly' : ''}>
      <input class="input ing-price" type="number" step="any" min="0" placeholder="سعر الوحدة" value="${esc(cost)}" ${it ? 'readonly' : ''} title="تكلفة الوحدة الواحدة">
      <span class="small muted ing-cost num">—</span>
      <button type="button" class="icon-btn danger" data-rm>${icon('x')}</button></div>`;
  };
  openModal({
    title: r ? `تعديل بطاقة: ${esc(r.dish)}` : 'بطاقة صنف جديدة',
    body: `<div class="form-grid">
      <div class="field"><label>اسم الطبق</label><input class="input" name="dish" value="${esc(e.dish)}" required></div>
      <div class="field"><label>سعر البيع في المنيو (${CURRENCIES[db.settings.currency].sym})</label><input class="input" name="price" id="rPrice" type="number" step="any" min="0" value="${e.price}" required></div>
      <div class="field full"><label>المكونات — استهلاك الحصة لكل وجبة</label>
        <div class="small muted" style="margin-bottom:6px">اكتب اسم أي مادة. إذا كانت موجودة في مخزن المطعم تُحسب تكلفتها تلقائياً، وإلا أدخل الوحدة وسعر الوحدة بنفسك.</div>
        <div class="ing-head small muted"><span>المادة</span><span>الكمية</span><span>الوحدة</span><span>سعر الوحدة</span><span>التكلفة</span><span></span></div>
        <div id="ings">${e.ingredients.map(row).join('')}</div>
        <datalist id="ingList">${stock.map(i => `<option value="${esc(i.name)}">${esc(i.unit)}</option>`).join('')}</datalist>
        <datalist id="unitList">${db.settings.units.map(u => `<option value="${esc(u)}">`).join('')}</datalist>
        <button type="button" class="btn btn-ghost btn-sm" id="addIng">${icon('plus')} إضافة مادة</button></div>
      <div class="full calc-box"><div><div class="l">تكلفة الوصفة</div><div class="v" id="cCost">0</div></div><div><div class="l">سعر البيع</div><div class="v" id="cPrice">0</div></div>
        <div><div class="l">هامش الربح</div><div class="v" id="cMargin">0</div></div><div><div class="l">نسبة الربح</div><div class="v" id="cPct">0%</div></div></div>
    </div>`,
    onMount(m) {
      const calc = () => {
        let cost = 0;
        $$('.ing-row', m).forEach(rw => {
          const it = findStock($('.ing-name', rw).value);
          const u = $('.ing-unit', rw), pr = $('.ing-price', rw);
          if (it) { u.value = it.unit; pr.value = it.cost; u.readOnly = pr.readOnly = true; rw.classList.add('linked'); }
          else if (rw.classList.contains('linked')) { u.readOnly = pr.readOnly = false; rw.classList.remove('linked'); }
          const named = $('.ing-name', rw).value.trim();
          const c = named ? num($('.ing-qty', rw).value) * num(pr.value) : 0; cost += c;
          $('.ing-cost', rw).textContent = named ? moneyTxt(c) : '—';
        });
        const p = num($('#rPrice').value); const mg = p - cost;
        $('#cCost').textContent = moneyTxt(cost); $('#cPrice').textContent = moneyTxt(p);
        $('#cMargin').textContent = moneyTxt(mg); $('#cPct').textContent = (p > 0 ? fmtN(mg / p * 100, 1) : 0) + '%';
      };
      const wire = () => { $$('[data-rm]', m).forEach(b => b.onclick = () => { b.parentElement.remove(); calc(); }); };
      m.addEventListener('input', calc); m.addEventListener('change', calc);
      $('#addIng').onclick = () => { $('#ings').insertAdjacentHTML('beforeend', row({ name: '', qty: '' })); wire(); $$('.ing-name', m).pop().focus(); };
      wire(); calc();
    },
    onSubmit(f, form) {
      const ings = $$('.ing-row', form).map(rw => {
        const name = $('.ing-name', rw).value.trim(), qty = num($('.ing-qty', rw).value), it = findStock(name);
        return it ? { itemId: it.id, qty } : { name, unit: $('.ing-unit', rw).value.trim(), cost: num($('.ing-price', rw).value), qty };
      }).filter(g => (g.itemId || g.name) && g.qty > 0);
      if (!ings.length) { toast('أضف مادة واحدة على الأقل مع الكمية', 'bad'); return false; }
      const data = { dish: f.dish.trim(), price: num(f.price), ingredients: ings };
      if (r) { Object.assign(r, data); audit('تعديل وصفة', r.dish); } else { db.recipes.push({ id: uid(), ...data }); audit('إضافة وصفة', data.dish); }
      toast('تم حفظ البطاقة', 'ok');
    },
  });
}

/* =========================================================
   6) إدارة الموردين
   ========================================================= */
let supQ = '';
const suppliers = {
  html() {
    const list = db.suppliers.filter(s => !supQ || (s.name + s.contact + s.phone).includes(supQ));
    return `<div class="card">
      <div class="card-h"><div class="search">${icon('search')}<input class="input" id="sq" placeholder="بحث بالاسم أو الهاتف..." value="${esc(supQ)}"></div>
        <span class="badge b-gold">${db.suppliers.filter(s => s.active).length} نشط من ${db.suppliers.length}</span><div class="grow"></div>
        <button class="btn btn-gold" id="addSup">${icon('plus')} إضافة مورد جديد</button></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>اسم المورد</th><th>المسؤول</th><th>الهاتف</th><th>البريد الإلكتروني</th><th>الفئة</th><th>الأصناف</th><th>الحالة</th><th></th></tr></thead><tbody>
      ${list.map(s => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.contact)}</td><td class="num">${esc(s.phone)}</td><td class="num small">${esc(s.email || '—')}</td>
        <td>${s.category ? `<span class="badge b-gold">${esc(s.category)}</span>` : '<span class="muted">—</span>'}</td><td class="num">${db.items.filter(i => i.supplierId === s.id).length}</td><td>${s.status ? `<span class="badge ${s.active ? 'b-ok' : 'b-mute'}">${esc(s.status)}</span>` : statusBadge(s.active)}</td>
        <td class="acts"><button class="icon-btn" data-edit="${s.id}" title="تعديل">${icon('edit')}</button><button class="icon-btn" data-tog="${s.id}" title="${s.active ? 'تعطيل' : 'تفعيل'}">${icon(s.active ? 'ban' : 'check')}</button><button class="icon-btn danger" data-del="${s.id}" title="حذف">${icon('trash')}</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">لا يوجد موردون</td></tr>'}
      </tbody></table></div></div>`;
  },
  bind() {
    $('#sq').oninput = e => { supQ = e.target.value; const p = e.target.selectionStart; render(); const q = $('#sq'); q.focus(); q.setSelectionRange(p, p); };
    $('#addSup').onclick = () => supModal();
    $$('[data-edit]').forEach(b => b.onclick = () => supModal(db.suppliers.find(s => s.id === b.dataset.edit)));
    $$('[data-tog]').forEach(b => b.onclick = () => { const s = db.suppliers.find(x => x.id === b.dataset.tog); s.active = !s.active; s.status = ''; audit(s.active ? 'تفعيل مورد' : 'تعطيل مورد', s.name); render(); });
    $$('[data-del]').forEach(b => b.onclick = () => { const s = db.suppliers.find(x => x.id === b.dataset.del); confirmBox('حذف مورد', `حذف المورد <b>${esc(s.name)}</b>؟`, () => { db.suppliers = db.suppliers.filter(x => x.id !== s.id); db.items.forEach(i => { if (i.supplierId === s.id) i.supplierId = ''; }); audit('حذف مورد', s.name); toast('تم حذف المورد'); }); });
  },
};
function supModal(s) {
  const e = s || { name: '', contact: '', phone: '', email: '', category: '', active: true };
  // الفئة وحالة الحساب: اختيار من القائمة أو كتابة حرّة — وكلاهما اختياري
  const cats = [...new Set([...(db.settings.categories || []), ...db.suppliers.map(x => x.category)].map(c => String(c || '').trim()).filter(Boolean))];
  const stNow = e.status || (e.active === false ? 'معطّل' : 'نشط');
  openModal({
    title: s ? 'تعديل مورد' : 'إضافة مورد جديد',
    body: `<div class="form-grid">
      <div class="field"><label>اسم المورد / الشركة</label><input class="input" name="name" value="${esc(e.name)}" required></div>
      <div class="field"><label>الشخص المسؤول</label><input class="input" name="contact" value="${esc(e.contact)}"></div>
      <div class="field"><label>رقم الهاتف</label><input class="input num" name="phone" value="${esc(e.phone)}" placeholder="+20..." required></div>
      <div class="field"><label>البريد الإلكتروني</label><input class="input num" type="email" name="email" value="${esc(e.email)}"></div>
      <div class="field"><label>الفئة <span class="muted small">(اختياري — اختر أو اكتب)</span></label><input class="input" name="category" list="supCats" value="${esc(e.category || '')}" placeholder="اختر الفئة أو اكتبها..." autocomplete="off" data-empty="فئة جديدة — ستُحفظ كما كتبتها"><datalist id="supCats">${cats.map(c => `<option value="${esc(c)}"></option>`).join('')}</datalist></div>
      <div class="field"><label>حالة الحساب <span class="muted small">(اختياري — اختر أو اكتب)</span></label><input class="input" name="status" list="supStatus" value="${esc(stNow)}" placeholder="نشط / معطّل أو اكتب حالة..." autocomplete="off" data-empty="حالة جديدة — ستُحفظ كما كتبتها"><datalist id="supStatus"><option value="نشط"></option><option value="معطّل"></option></datalist></div>
    </div>`,
    onSubmit(f) {
      if (!phoneOk(f.phone)) { toast('رقم الهاتف غير صالح', 'bad'); return false; }
      const st = String(f.status || '').trim(), off = /معط|موقوف|متوقف|ملغ|غير نشط/.test(acNorm(st).replace(/ّ/g, ''));
      const d = { name: f.name.trim(), contact: f.contact.trim(), phone: cleanPhone(f.phone), email: f.email.trim(), category: String(f.category || '').trim(), active: !off, status: st && !['نشط', 'معطل', 'معطّل'].includes(st) ? st : '' };
      if (s) { Object.assign(s, d); audit('تعديل مورد', s.name); } else { db.suppliers.push({ id: uid(), ...d }); audit('إضافة مورد', d.name); }
      toast('تم الحفظ', 'ok');
    },
  });
}

/* =========================================================
   7) إدارة المستخدمين والأدمن
   ========================================================= */
const users = {
  html() {
    return `<div class="card">
      <div class="card-h"><h3>${icon('users')} المستخدمون</h3><span class="badge b-gold">${db.users.filter(u => u.active).length} نشط</span><div class="grow"></div>
        <button class="btn btn-gold" id="addUser">${icon('plus')} إضافة مستخدم</button>
        <button class="btn btn-dark" id="usersBackup">💾 تحميل نسخة احتياطية</button></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>الاسم</th><th>اسم المستخدم</th><th>الدور</th><th>الهاتف</th><th>آخر دخول</th><th>الحالة</th><th></th></tr></thead><tbody>
      ${db.users.map(u => `<tr><td><div style="display:flex;gap:10px;align-items:center"><div class="avatar" style="width:32px;height:32px">${esc(u.name.trim()[0])}</div><b>${esc(u.name)}</b></div></td>
        <td class="num">${esc(u.username)}</td><td><span class="badge ${u.role === 'owner' ? 'b-gold' : u.role === 'admin' ? 'b-info' : 'b-mute'}">${esc(roleLabel(u))}</span></td>
        <td class="num">${esc(u.phone)}</td><td class="num small">${u.lastLogin ? fmtDate(u.lastLogin) + ' ' + fmtTime(u.lastLogin) : '—'}</td><td>${statusBadge(u.active)}</td>
        <td class="acts">${editableUser(u) ? `<button class="btn btn-ghost btn-sm" data-pass="${u.id}">كلمة المرور</button> ` : ''}${editableUser(u) ? `<button class="icon-btn" data-edit="${u.id}" title="تعديل">${icon('edit')}</button>` : ''}
          ${u.role !== 'owner' && u.id !== me().id && editableUser(u) ? `<button class="icon-btn" data-tog="${u.id}" title="${u.active ? 'تعطيل الحساب' : 'تفعيل الحساب'}">${icon(u.active ? 'ban' : 'check')}</button>
          <button class="icon-btn danger" data-del="${u.id}" title="حذف">${icon('trash')}</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="card-b small muted">💡 لتغيير كلمة مرور مستخدم استخدم زر «كلمة المرور» بجانبه.<br>💾 النسخة الاحتياطية تحفظ كل المنتجات والحركات والمستخدمين في ملف Excel على جهازك. يُنصح بعملها مرة كل أسبوع.</div></div>`;
  },
  bind() {
    $('#addUser').onclick = () => userModal();
    $('#usersBackup').onclick = downloadBackup;
    $$('[data-pass]').forEach(b => b.onclick = () => passModal(db.users.find(u => u.id === b.dataset.pass)));
    $$('[data-edit]').forEach(b => b.onclick = () => userModal(db.users.find(u => u.id === b.dataset.edit)));
    $$('[data-tog]').forEach(b => b.onclick = () => { const u = db.users.find(x => x.id === b.dataset.tog); u.active = !u.active; audit(u.active ? 'تفعيل حساب' : 'تعطيل حساب', u.name); render(); });
    $$('[data-del]').forEach(b => b.onclick = () => { const u = db.users.find(x => x.id === b.dataset.del); confirmBox('حذف مستخدم', `حذف حساب <b>${esc(u.name)}</b> نهائياً؟ يُفضّل التعطيل للحفاظ على السجل.`, () => { db.users = db.users.filter(x => x.id !== u.id); audit('حذف مستخدم', u.name); }); });
  },
};
// تغيير كلمة مرور مستخدم (مثل زر «كلمة المرور» في الموقع المرجعي)
function passModal(u) {
  openModal({
    title: '🔑 تغيير كلمة المرور',
    body: `<p class="muted" style="margin:0 0 12px">المستخدم: <b>${esc(u.name)}</b> (${esc(u.username)})</p>
      <div class="field"><label>كلمة المرور الجديدة</label>${pwField('np', '6 أحرف على الأقل')}</div>`,
    onMount: bindPwToggles,
    onSubmit(f) {
      if ((f.np || '').length < 6) { toast('كلمة المرور: 6 أحرف على الأقل', 'bad'); return false; }
      u.password = f.np; audit('تغيير كلمة المرور', u.name); toast('✅ تم تغيير كلمة المرور', 'ok');
    },
  });
}
// المدير لا يعدّل حساب المالك
const editableUser = u => isOwner() || u.role !== 'owner';
const ROLE_DEFAULTS = { admin: { view: true, edit: true, manage: true, reports: true }, storekeeper: { view: true, edit: true, manage: false, reports: false }, chef: { view: true, edit: false, manage: false, reports: false } };
function userModal(u) {
  const e = u || { name: '', username: '', role: 'storekeeper', phone: '', active: true, warehouse: 'restaurant' };
  const roles = Object.entries(ROLES).filter(([k]) => k !== 'owner' || e.role === 'owner');
  openModal({
    title: u ? 'تعديل بيانات المستخدم' : 'إضافة مستخدم جديد',
    body: `<div class="form-grid">
      <div class="field"><label>الاسم الكامل</label><input class="input" name="name" value="${esc(e.name)}" required></div>
      <div class="field"><label>اسم المستخدم</label><input class="input num" name="username" value="${esc(e.username)}" required pattern="[A-Za-z0-9_.]{3,}" title="أحرف إنجليزية وأرقام، 3 على الأقل"></div>
      <div class="field"><label>الدور</label><select class="input" name="role" ${e.role === 'owner' ? 'disabled' : ''}>${roles.map(([k, l]) => opt(k, l, e.role)).join('')}</select></div>
      <div class="field" id="whField"><label>المخزن (لعامل المخزن)</label><select class="input" name="warehouse">${WH_KEYS.map(w => opt(w, WAREHOUSES[w], e.warehouse || 'restaurant')).join('')}</select></div>
      <div class="field"><label>رقم الهاتف (لاستعادة كلمة المرور)</label><input class="input num" name="phone" value="${esc(e.phone)}" placeholder="+20..." required></div>
      <div class="field full"><label>${u ? 'كلمة مرور جديدة (اتركها فارغة للإبقاء)' : 'كلمة المرور'}</label>${pwField('password', 'ثمانية أحرف على الأقل').replace(' required', u ? '' : ' required')}</div>
    </div>`,
    onMount(m) { bindPwToggles(); const sel = $('[name=role]', m), wf = $('#whField', m); const sync = () => { wf.style.display = sel.value === 'storekeeper' ? '' : 'none'; }; sel.onchange = sync; sync(); },
    onSubmit(f) {
      const username = f.username.trim();
      if (db.users.some(x => x.username.toLowerCase() === username.toLowerCase() && x.id !== u?.id)) { toast('اسم المستخدم مستخدم مسبقاً', 'bad'); return false; }
      if (!phoneOk(f.phone)) { toast('رقم الهاتف غير صالح', 'bad'); return false; }
      if (f.password && f.password.length < 8) { toast('كلمة المرور 8 أحرف على الأقل', 'bad'); return false; }
      const d = { name: f.name.trim(), username, phone: cleanPhone(f.phone), warehouse: f.warehouse || 'restaurant' };
      if (f.password) d.password = f.password;
      if (u) {
        if (u.role !== 'owner' && f.role && f.role !== u.role) { d.role = f.role; d.perms = { ...ROLE_DEFAULTS[f.role] }; }
        Object.assign(u, d); audit('تعديل مستخدم', u.name);
      } else {
        db.users.push({ id: CLOUD ? cloudUuid() : uid(), ...d, role: f.role, active: true, perms: { ...ROLE_DEFAULTS[f.role] }, lastLogin: 0 });
        audit('إضافة مستخدم', d.name);
      }
      toast('تم الحفظ', 'ok');
    },
  });
}

/* =========================================================
   8) إدارة الصلاحيات (للمالك فقط)
   ========================================================= */
const perms = {
  html() {
    return `<div class="notice">${icon('shield')} بصفتك مالك النظام، يمكنك تفعيل أو إيقاف كل صلاحية لكل مستخدم بشكل مستقل. تُطبَّق التغييرات فوراً.</div>
    <div class="card mt"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>المستخدم</th><th>الدور</th>
      ${Object.entries(PERMS).map(([k, l]) => `<th style="text-align:center">${l}<div class="small" style="font-weight:400">${PERM_HELP[k]}</div></th>`).join('')}</tr></thead><tbody>
      ${db.users.map(u => `<tr><td><b>${esc(u.name)}</b> ${u.active ? '' : '<span class="badge b-mute">معطّل</span>'}</td><td>${esc(roleLabel(u))}</td>
        ${Object.keys(PERMS).map(k => `<td style="text-align:center"><label class="switch" title="${u.role === 'owner' ? 'المالك يملك كل الصلاحيات' : ''}"><input type="checkbox" data-u="${u.id}" data-p="${k}" ${u.role === 'owner' || u.perms[k] ? 'checked' : ''} ${u.role === 'owner' ? 'disabled' : ''}><span></span></label></td>`).join('')}</tr>`).join('')}
    </tbody></table></div></div>`;
  },
  bind() {
    $$('[data-p]').forEach(cb => cb.onchange = () => {
      const u = db.users.find(x => x.id === cb.dataset.u); u.perms[cb.dataset.p] = cb.checked;
      if (cb.dataset.p !== 'view' && cb.checked && !u.perms.view) { u.perms.view = true; }
      audit('تعديل صلاحيات', u.name, '', `${PERMS[cb.dataset.p]}: ${cb.checked ? 'مفعّلة' : 'موقوفة'}`);
      toast(`${u.name}: صلاحية ${PERMS[cb.dataset.p]} ${cb.checked ? 'مفعّلة' : 'موقوفة'}`, 'ok');
      render();
    });
  },
};

/* =========================================================
   9) سجل نشاطات المستخدمين
   ========================================================= */
let auF = { user: '', action: '', from: '', to: '' };
const auditView = {
  list() {
    return db.audit.filter(a => (!auF.user || a.userId === auF.user) && (!auF.action || a.action === auF.action) && (!auF.from || dayKey(a.date) >= auF.from) && (!auF.to || dayKey(a.date) <= auF.to));
  },
  html() {
    const list = this.list(); const actions = [...new Set(db.audit.map(a => a.action))];
    const st = s => s === 'ناجحة' ? 'b-ok' : s === 'مرفوضة' ? 'b-bad' : 'b-warn';
    const delta = a => { if (a.before === '' || typeof a.before !== 'number' || typeof a.after !== 'number') return ''; const d = round(a.after - a.before, 3); return d ? `<span class="${d > 0 ? 'delta-up' : 'delta-down'} num small">${d > 0 ? '+' : ''}${fmtN(d, 3)}</span>` : ''; };
    return `<div class="card">
      <div class="card-h"><div class="toolbar">
        <select class="input" id="fu"><option value="">كل المستخدمين</option>${db.users.map(u => opt(u.id, u.name, auF.user)).join('')}</select>
        <select class="input" id="fa"><option value="">كل العمليات</option>${actions.map(a => opt(a, a, auF.action)).join('')}</select>
        <label class="small">من <input class="input" type="date" id="ff" value="${auF.from}" style="min-width:0"></label>
        <label class="small">إلى <input class="input" type="date" id="ft" value="${auF.to}" style="min-width:0"></label>
      </div><div class="grow"></div><span class="badge b-gold num" id="auCount">${list.length}</span>
      <button class="btn btn-ghost" id="csv">${icon('download')} تصدير CSV</button></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>المستخدم</th><th>نوع العملية</th><th>التاريخ والوقت</th><th>الصنف المتأثر</th><th>الكمية قبل</th><th>الكمية بعد</th><th>حالة العملية</th></tr></thead><tbody id="auBody">
      ${this.rows(list)}
      </tbody></table></div></div>`;
  },
  rows(list) {
    const st = s => s === 'ناجحة' ? 'b-ok' : s === 'مرفوضة' ? 'b-bad' : 'b-warn';
    const delta = a => { if (a.before === '' || typeof a.before !== 'number' || typeof a.after !== 'number') return ''; const d = round(a.after - a.before, 3); return d ? `<span class="${d > 0 ? 'delta-up' : 'delta-down'} num small">${d > 0 ? '+' : ''}${fmtN(d, 3)}</span>` : ''; };
    return `${list.slice(0, 300).map(a => `<tr><td><b>${esc(userName(a.userId))}</b></td><td>${esc(a.action)}</td><td class="num small">${fmtDate(a.date)} ${fmtTime(a.date)}</td>
        <td>${esc(a.item)}</td><td class="num">${a.before === '' ? '—' : esc(typeof a.before === 'number' ? fmtN(a.before, 3) : a.before)}</td>
        <td><span class="num">${a.after === '' ? '—' : esc(typeof a.after === 'number' ? fmtN(a.after, 3) : a.after)}</span> ${delta(a)}</td>
        <td><span class="badge ${st(a.status)}">${esc(a.status)}</span></td></tr>`).join('') || '<tr><td colspan="7" class="empty">لا توجد نشاطات مطابقة</td></tr>'}`;
  },
  refresh() { const l = this.list(); $('#auBody').innerHTML = this.rows(l); $('#auCount').textContent = l.length; },
  bind() {
    $('#fu').onchange = e => { auF.user = e.target.value; auditView.refresh(); };
    $('#fa').onchange = e => { auF.action = e.target.value; auditView.refresh(); };
    // التاريخ: يُطبَّق فقط عند اكتماله (أو مسحه) — والخانة لا يُعاد رسمها فتكمل كتابة السنة براحتك
    const dateF = (id, k) => { const el = $(id); el.oninput = el.onchange = () => { const v = el.value; if (!v || dayOk(v)) { if (auF[k] !== v) { auF[k] = v; auditView.refresh(); } } }; };
    dateF('#ff', 'from'); dateF('#ft', 'to');
    $('#csv').onclick = () => {
      const rows = [['المستخدم', 'العملية', 'التاريخ', 'الوقت', 'الصنف', 'قبل', 'بعد', 'الحالة'], ...auditView.list().map(a => [userName(a.userId), a.action, fmtDate(a.date), fmtTime(a.date), a.item, a.before, a.after, a.status])];
      const csv = '﻿' + rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `سجل-النشاطات-${fmtDate(Date.now())}.csv`; a.click();
    };
  },
};

/* =========================================================
   10) إعدادات النظام
   ========================================================= */
/* ---------- لوحة التحكم: ألوان وخطوط النظام ---------- */
const THEME_DEFAULT = { gold: '#C9A227', char: '#1B1A17', bg: '#F7F4EC', text: '#24211B', font: 'Cairo', size: 14 };
const THEME_FONTS = ['Cairo', 'Tajawal', 'Almarai', 'IBM Plex Sans Arabic', 'Noto Kufi Arabic', 'Readex Pro', 'Changa', 'El Messiri'];
const THEME_PRESETS = [
  ['الذهبي الأصلي', THEME_DEFAULT],
  ['زيتوني', { gold: '#7A8B3C', char: '#1E241A', bg: '#F4F5EC', text: '#22261C' }],
  ['عنّابي', { gold: '#A3343F', char: '#221416', bg: '#F8F1EF', text: '#2A1C1E' }],
  ['أزرق ليلي', { gold: '#2F6FB0', char: '#121A26', bg: '#F1F4F8', text: '#1A2230' }],
  ['نحاسي', { gold: '#B8692E', char: '#1F1812', bg: '#F8F2EA', text: '#2A2119' }],
];
const THEME_SIZES = [[13, 'صغير'], [14, 'متوسط'], [15, 'كبير'], [16, 'كبير جداً']];
const hexMix = (a, b, t) => {
  const p = h => { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) || 0); };
  const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
const curTheme = () => ({ ...THEME_DEFAULT, ...(db?.settings?.theme || {}) });
const loadedFonts = new Set(['Cairo']);
function applyTheme(t = curTheme()) {
  const st = document.documentElement.style;
  const set = (k, v) => st.setProperty(k, v);
  set('--gold', t.gold); set('--gold-d', hexMix(t.gold, '#000000', .22)); set('--gold-l', hexMix(t.gold, '#ffffff', .7)); set('--gold-xl', hexMix(t.gold, '#ffffff', .9));
  set('--char', t.char); set('--char-2', hexMix(t.char, '#ffffff', .08)); set('--char-3', hexMix(t.char, '#ffffff', .15));
  set('--bg', t.bg); set('--text', t.text); set('--muted', hexMix(t.text, t.bg, .45)); set('--line', hexMix(t.bg, t.text, .1));
  if (t.font && !loadedFonts.has(t.font) && THEME_FONTS.includes(t.font)) {
    loadedFonts.add(t.font);
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(t.font).replace(/%20/g, '+')}:wght@400;600;700;800&display=swap`;
    document.head.appendChild(l);
  }
  document.body.style.fontFamily = `'${t.font}','Cairo','Tajawal',system-ui,sans-serif`;
  document.body.style.fontSize = (+t.size || 14) + 'px';
}
function themePanel() {
  const t = curTheme();
  const color = (k, label, hint) => `<label class="th-color"><input type="color" data-th="${k}" value="${esc(t[k])}"><span><b>${label}</b><small class="muted">${hint}</small></span></label>`;
  return `<div class="card mt" id="themeCard"><div class="card-h"><h3>🎛️ لوحة التحكم — الألوان والخطوط</h3></div><div class="card-b">
    <div class="small muted" style="margin-bottom:10px">غيّر شكل النظام كما تحب. التغيير يظهر فوراً للمعاينة، ولا يُحفظ إلا بعد الضغط على «حفظ الشكل»، ويُطبَّق بعدها على كل الأجهزة.</div>
    <label class="th-label">ألوان جاهزة</label>
    <div class="th-presets">${THEME_PRESETS.map(([n, p], i) => `<button type="button" class="th-preset" data-preset="${i}" title="${esc(n)}"><i style="background:${p.gold}"></i><i style="background:${p.char}"></i><i style="background:${p.bg}"></i><span>${esc(n)}</span></button>`).join('')}</div>
    <label class="th-label">الألوان</label>
    <div class="th-colors">
      ${color('gold', 'اللون الأساسي', 'الأزرار والعناوين')}
      ${color('char', 'اللون الداكن', 'الشريط العلوي')}
      ${color('bg', 'لون الخلفية', 'خلفية الصفحات')}
      ${color('text', 'لون النص', 'الكتابة')}
    </div>
    <div class="form-grid" style="margin-top:12px">
      <div class="field"><label>نوع الخط</label><select class="input" data-th="font">${THEME_FONTS.map(f => `<option value="${esc(f)}" ${f === t.font ? 'selected' : ''} style="font-family:'${esc(f)}'">${esc(f)}</option>`).join('')}</select></div>
      <div class="field"><label>حجم الخط</label><select class="input" data-th="size">${THEME_SIZES.map(([v, l]) => opt(v, l, t.size)).join('')}</select></div>
    </div>
    <div class="th-preview" id="thPreview"><b>معاينة: مطعم قتبان — أصل المذاق اليمني</b><span>أرز بسمتي — ١٢٥ كجم</span><button type="button" class="btn btn-gold btn-sm">زر تجريبي</button></div>
    <div class="actions" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
      <button type="button" class="btn btn-gold" id="thSave">💾 حفظ الشكل</button>
      <button type="button" class="btn btn-ghost" id="thReset">↺ الشكل الأصلي</button>
    </div>
  </div></div>`;
}
function bindThemePanel() {
  const card = $('#themeCard'); if (!card) return;
  const read = () => { const t = curTheme(); $$('[data-th]', card).forEach(el => { t[el.dataset.th] = el.dataset.th === 'size' ? +el.value : el.value; }); return t; };
  const fill = t => $$('[data-th]', card).forEach(el => { el.value = t[el.dataset.th]; });
  card.addEventListener('input', () => applyTheme(read()));
  card.addEventListener('change', () => applyTheme(read()));
  $$('[data-preset]', card).forEach(b => b.onclick = () => { const t = { ...read(), ...THEME_PRESETS[b.dataset.preset][1] }; fill(t); applyTheme(t); });
  $('#thSave').onclick = () => { db.settings.theme = read(); audit('تعديل الإعدادات', 'ألوان وخطوط النظام'); save(); toast('✅ تم حفظ شكل النظام', 'ok'); render(); };
  $('#thReset').onclick = () => { fill(THEME_DEFAULT); applyTheme(THEME_DEFAULT); toast('اضغط «حفظ الشكل» لاعتماد الشكل الأصلي'); };
}
/* ---------- قفل لوحة التحكم: اسم مستخدم وكلمة مرور خاصة بها ---------- */
let panelOpen = false;
window.addEventListener('hashchange', () => { if (!/settings/.test(location.hash)) panelOpen = false; });
async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const panelHash = (lock, user, pw) => sha256(`${lock.salt}|${String(user).trim().toLowerCase()}|${pw}`);
function closePanelModal() { const m = $('#modal'); if (m.open) m.close(); }
function openPanelGate() {
  const lock = db.settings.panelLock;
  if (!lock || !lock.hash) {
    openModal({
      title: '🎛️ إنشاء دخول لوحة التحكم', submit: 'إنشاء والدخول',
      body: `<div class="notice small" style="margin-bottom:12px"><span>اختر اسم مستخدم وكلمة مرور خاصة بلوحة التحكم. بعدها لن تُفتح إلا بهما.</span></div>
        <div class="field"><label>اسم المستخدم</label><input class="input num" name="user" dir="ltr" required minlength="3" autocomplete="off"></div>
        <div class="field"><label>كلمة المرور (6 أحرف على الأقل)</label>${pwField('pw', '••••••', 'pnPw').replace('autocomplete="current-password"', 'autocomplete="new-password" minlength="6"')}</div>
        <div class="field"><label>تأكيد كلمة المرور</label>${pwField('pw2', '••••••').replace('autocomplete="current-password"', 'autocomplete="new-password"')}</div>`,
      onMount: () => bindPwToggles(),
      onSubmit: d => {
        if (d.user.trim().length < 3) { toast('اسم المستخدم 3 أحرف على الأقل', 'bad'); return false; }
        if (d.pw.length < 6) { toast('كلمة المرور 6 أحرف على الأقل', 'bad'); return false; }
        if (d.pw !== d.pw2) { toast('كلمتا المرور غير متطابقتين', 'bad'); return false; }
        (async () => {
          const l = { salt: uid() + uid(), user: d.user.trim().toLowerCase() };
          l.hash = await panelHash(l, l.user, d.pw);
          db.settings.panelLock = l; audit('تعديل الإعدادات', 'إنشاء دخول لوحة التحكم');
          panelOpen = true; closePanelModal(); render(); toast('✅ تم إنشاء دخول لوحة التحكم', 'ok');
          setTimeout(() => $('#themeCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
        })();
        return false;
      },
    });
    return;
  }
  openModal({
    title: '🔒 لوحة التحكم', submit: 'دخول',
    body: `<div class="field"><label>اسم المستخدم</label><input class="input num" name="user" dir="ltr" required autocomplete="off"></div>
      <div class="field"><label>كلمة المرور</label>${pwField('pw', '••••••')}</div>
      ${isOwner() ? '<button type="button" class="link-btn small muted" id="pnForgot" style="margin-top:6px">نسيت؟ إعادة تعيين (للمالك)</button>' : ''}`,
    onMount: () => { bindPwToggles(); $('#pnForgot') && ($('#pnForgot').onclick = () => { closePanelModal(); resetPanelLock(); }); },
    onSubmit: d => {
      (async () => {
        const ok = (await panelHash(lock, d.user, d.pw)) === lock.hash && d.user.trim().toLowerCase() === lock.user;
        if (!ok) { toast('اسم المستخدم أو كلمة المرور غير صحيحة', 'bad'); return; }
        panelOpen = true; closePanelModal(); render();
        setTimeout(() => $('#themeCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
      })();
      return false;
    },
  });
}
// المالك نسي دخول لوحة التحكم: يؤكد بكلمة مرور حسابه ثم يُمسح القفل ويُنشئ دخولاً جديداً
function resetPanelLock() {
  openModal({
    title: 'إعادة تعيين دخول لوحة التحكم', submit: 'تأكيد', danger: true,
    body: `<p style="margin:0 0 10px">للتأكيد اكتب <b>كلمة مرور حسابك</b> (التي تدخل بها النظام).</p>${pwField('pw', '••••••••')}`,
    onMount: () => bindPwToggles(),
    onSubmit: d => {
      (async () => {
        let ok;
        if (CLOUD) ok = !(await sb.auth.signInWithPassword({ email: qMail(me().username), password: d.pw })).error;
        else ok = me().password === d.pw;
        if (!ok) { toast('كلمة مرور الحساب غير صحيحة', 'bad'); return; }
        delete db.settings.panelLock; audit('تعديل الإعدادات', 'إعادة تعيين دخول لوحة التحكم'); save();
        closePanelModal(); toast('تم — أنشئ اسم مستخدم وكلمة مرور جديدة', 'ok'); openPanelGate();
      })();
      return false;
    },
  });
}
const settings = {
  html() {
    const s = db.settings;
    const chipList = (arr, kind) => `<div class="chips">${arr.map((v, i) => `<span class="chip ${kind === 'em' ? 'num' : ''}" ${kind === 'em' ? 'dir="ltr"' : ''}>${esc(v)}<button type="button" data-rm-${kind}="${i}" title="حذف">${icon('x')}</button></span>`).join('') || '<span class="muted small">لا يوجد</span>'}</div>`;
    return `<div class="grid two">
      <div>
        <div class="card"><div class="card-h"><h3>${icon('gear')} بيانات المطعم</h3></div><div class="card-b">
          <form id="genForm" class="form-grid">
            <div class="field"><label>اسم المطعم</label><input class="input" name="name" value="${esc(s.name)}" required></div>
            <div class="field"><label>الشعار النصي</label><input class="input" name="tagline" value="${esc(s.tagline)}"></div>
            <div class="field full"><label>شعار المطعم</label><div class="logo-box"><div class="prev">${s.logo ? `<img src="${esc(s.logo)}" alt="">` : logoSVG()}</div>
              <div><input type="file" id="logoFile" accept="image/*" hidden><button type="button" class="btn btn-ghost btn-sm" id="pickLogo">رفع شعار</button>
              ${s.logo ? '<button type="button" class="btn btn-danger btn-sm" id="rmLogo">إزالة</button>' : ''}<div class="help small muted">PNG أو JPG — حتى 500 كيلوبايت</div></div></div></div>
            <div class="field full"><label>العملة</label><select class="input" name="currency">${Object.entries(CURRENCIES).map(([k, v]) => opt(k, `${v.label} (${v.sym})`, s.currency)).join('')}</select></div>
            <div class="full"><button class="btn btn-gold" type="submit">حفظ البيانات</button></div>
          </form></div></div>
        <div class="card mt"><div class="card-h"><h3>${icon('box')} وحدات القياس</h3></div><div class="card-b">
          ${chipList(s.units, 'unit')}
          <div class="inline-add"><input class="input" id="newUnit" placeholder="مثال: صندوق"><button class="btn btn-dark" id="addUnit">${icon('plus')} إضافة</button></div></div></div>
        <div class="card mt"><div class="card-h"><h3>${icon('recipe')} فئات الأصناف</h3></div><div class="card-b">
          ${chipList(s.categories, 'cat')}
          <div class="inline-add"><input class="input" id="newCat" placeholder="مثال: مشروبات"><button class="btn btn-dark" id="addCat">${icon('plus')} إضافة</button></div></div></div>
      </div>
      <div>
        <div class="card"><div class="card-h"><h3>${icon('alert')} إعدادات التنبيهات</h3></div><div class="card-b">
          <div class="set-row"><div class="t"><b>تنبيه المخزون المنخفض</b><span>عند نزول أي صنف تحت الحد الأدنى</span></div><label class="switch"><input type="checkbox" id="aLow" ${s.alertLowStock ? 'checked' : ''}><span></span></label></div>
          <div class="set-row"><div class="t"><b>التقرير اليومي بالإيميل</b><span>قريباً — غير مفعّل حالياً. التقرير اليومي متاح الآن من «ملخص اليوم» ← طباعة الملخص</span></div><span class="badge b-mute">قريباً</span></div>
        </div></div>
        <div class="card mt"><div class="card-h"><h3>📧 إيميلات استقبال التنبيهات</h3></div><div class="card-b">
          ${chipList(alertEmails(), 'em')}
          <div class="inline-add"><input class="input num" id="newEm" type="email" dir="ltr" placeholder="name@gmail.com" inputmode="email" autocomplete="off"><button class="btn btn-dark" id="addEm">${icon('plus')} إضافة إيميل</button></div>
          <div class="notice mt small">${icon('alert')} <span>عند نزول أي منتج تحت <b>الحد الأدنى</b> الخاص به يُرسل إيميل تنبيه إلى كل العناوين أعلاه. الحد الأدنى لكل منتج تغيّره من زر التعديل ✏️ بجانب المنتج في المخزن (مثلاً: العدس 5 كيلو).</span></div>
          <button class="btn btn-ghost btn-sm mt" id="testEm" type="button">📨 إرسال إيميل تجريبي</button>
        </div></div>
        ${CLOUD && isOwner() ? `<div class="card mt"><div class="card-h"><h3>🔑 إيميل استرجاع كلمة مرور المالك</h3></div><div class="card-b">
          <div class="inline-add"><input class="input num" id="recEm" type="email" dir="ltr" placeholder="name@gmail.com" inputmode="email" autocomplete="off" value="${esc(me().recoveryEmail || '')}"><button class="btn btn-dark" id="saveRecEm">حفظ</button></div>
          <div class="notice mt small">${icon('shield')} <span>إذا نسيت كلمة المرور، اضغط «نسيت كلمة المرور؟» في صفحة الدخول فيصلك رابط التغيير على هذا الإيميل. لا يستطيع أحد غيرك تعديله.</span></div>
        </div></div>` : ''}
        <div class="card mt"><div class="card-h"><h3 style="color:var(--bad)">${icon('trash')} بيانات النظام</h3></div><div class="card-b">
          <div class="set-row"><div class="t"><b>🔄 تحديث نظام مخزن قتبان</b><span>يحفظ كل شيء ثم يجلب آخر نسخة من البرنامج والبيانات${APP_VERSION ? ` — النسخة الحالية ${APP_VERSION}` : ''}</span></div><button class="btn btn-gold btn-sm" id="updateApp2" type="button">تحديث النظام</button></div>
          <div class="set-row"><div class="t"><b>نسخة احتياطية Excel</b><span>المنتجات والحركات والمستخدمون في ملف Excel بعدة أوراق</span></div><button class="btn btn-gold btn-sm" id="backupXlsx">${icon('download')} Excel</button></div>
          <div class="set-row"><div class="t"><b>نسخة احتياطية JSON</b><span>نسخة كاملة يمكن استرجاعها</span></div><button class="btn btn-ghost btn-sm" id="backup">${icon('download')} تنزيل</button></div>
          ${isOwner() && !CLOUD ? `<div class="set-row"><div class="t"><b>إعادة ضبط البيانات التجريبية</b><span>يحذف كل البيانات الحالية</span></div><button class="btn btn-danger btn-sm" id="resetDb">إعادة ضبط</button></div>` : ''}
        </div></div>
      </div>
    </div>
    <div class="panel-gate"><button type="button" class="panel-link" id="openPanel">لوحة التحكم</button></div>
    ${panelOpen ? themePanel() : ''}`;
  },
  bind() {
    bindThemePanel();
    $('#updateApp2').onclick = e => updateApp(e.currentTarget);
    $('#openPanel').onclick = () => { if (panelOpen) { panelOpen = false; render(); } else openPanelGate(); };
    const s = db.settings;
    $('#genForm').onsubmit = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); Object.assign(s, { name: f.name.trim(), tagline: f.tagline.trim(), currency: f.currency }); audit('تعديل الإعدادات', 'بيانات المطعم'); toast('تم حفظ الإعدادات', 'ok'); render(); };
    $('#pickLogo').onclick = () => $('#logoFile').click();
    $('#logoFile').onchange = e => { const file = e.target.files[0]; if (!file) return; if (file.size > 500e3) return toast('حجم الصورة أكبر من 500 كيلوبايت', 'bad'); const rd = new FileReader(); rd.onload = () => { s.logo = rd.result; audit('تعديل الإعدادات', 'الشعار'); render(); }; rd.readAsDataURL(file); };
    $('#rmLogo') && ($('#rmLogo').onclick = () => { s.logo = ''; save(); render(); });
    const addTo = (inputId, arr, label, validate) => () => { const v = $(inputId).value.trim(); if (!v) return; if (validate && !validate(v)) return; if (arr.includes(v)) return toast('موجود مسبقاً', 'bad'); arr.push(v); audit('تعديل الإعدادات', `${label}: ${v}`); render(); };
    $('#addUnit').onclick = addTo('#newUnit', s.units, 'إضافة وحدة');
    $('#addCat').onclick = addTo('#newCat', s.categories, 'إضافة فئة');
    $('#addEm').onclick = () => {
      const v = $('#newEm').value.trim().toLowerCase(); if (!v) return;
      if (!emailOk(v)) return toast('الإيميل غير صحيح — مثال: name@gmail.com', 'bad');
      s.alertEmails = alertEmails();
      if (s.alertEmails.includes(v)) return toast('هذا الإيميل مضاف مسبقاً', 'bad');
      s.alertEmails.push(v); audit('تعديل الإعدادات', `إضافة إيميل تنبيهات: ${v}`); toast('✅ تمت إضافة الإيميل', 'ok'); render();
    };
    $('#testEm').onclick = async e => {
      if (!alertEmails().length) return toast('أضف إيميلاً واحداً على الأقل أولاً', 'bad');
      const b = e.currentTarget; b.disabled = true; b.textContent = '⏳ جارٍ الإرسال…';
      await sendAlertEmail({ test: true });
      if (b.isConnected) { b.disabled = false; b.textContent = '📨 إرسال إيميل تجريبي'; }
    };
    $('#saveRecEm') && ($('#saveRecEm').onclick = () => {
      const v = $('#recEm').value.trim().toLowerCase();
      if (v && !emailOk(v)) return toast('الإيميل غير صحيح — مثال: name@gmail.com', 'bad');
      me().recoveryEmail = v; audit('تعديل الإعدادات', v ? `إيميل استرجاع كلمة المرور: ${v}` : 'حذف إيميل استرجاع كلمة المرور');
      toast(v ? '✅ تم حفظ إيميل الاسترجاع' : 'تم حذف إيميل الاسترجاع', 'ok'); render();
    });
    $('#recEm') && ($('#recEm').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#saveRecEm').click(); } });
    [['#newUnit', '#addUnit'], ['#newCat', '#addCat'], ['#newEm', '#addEm']].forEach(([i, b]) => $(i).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $(b).click(); } });
    $$('[data-rm-unit]').forEach(b => b.onclick = () => { const u = s.units[b.dataset.rmUnit]; if (db.items.some(i => i.unit === u)) return toast(`الوحدة «${u}» مستخدمة في أصناف`, 'bad'); s.units.splice(b.dataset.rmUnit, 1); audit('تعديل الإعدادات', `حذف وحدة: ${u}`); render(); });
    $$('[data-rm-cat]').forEach(b => b.onclick = () => { const c = s.categories[b.dataset.rmCat]; if (db.items.some(i => i.category === c)) return toast(`الفئة «${c}» مستخدمة في أصناف`, 'bad'); s.categories.splice(b.dataset.rmCat, 1); audit('تعديل الإعدادات', `حذف فئة: ${c}`); render(); });
    $$('[data-rm-em]').forEach(b => b.onclick = () => { s.alertEmails = alertEmails(); const w = s.alertEmails[b.dataset.rmEm]; s.alertEmails.splice(b.dataset.rmEm, 1); audit('تعديل الإعدادات', `حذف إيميل تنبيهات: ${w}`); render(); });
    $('#aLow').onchange = e => { s.alertLowStock = e.target.checked; audit('تعديل الإعدادات', 'تنبيه المخزون المنخفض', '', e.target.checked ? 'مفعّل' : 'موقوف'); };
    $('#backupXlsx').onclick = downloadBackup;
    $('#backup').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' })); a.download = `qatban-backup-${fmtDate(Date.now())}.json`; a.click(); };
    $('#resetDb') && ($('#resetDb').onclick = () => confirmBox('إعادة ضبط البيانات', 'سيتم حذف جميع البيانات واستعادة البيانات التجريبية. لا يمكن التراجع.', () => { const keep = me().id; db = seed(); save(); if (!db.users.some(u => u.id === keep)) { session = null; } toast('تمت إعادة الضبط'); }));
  },
};

/* ---------------- تشغيل ---------------- */

/* =========================================================
   أقسام الأصناف — لكل مخزن 5 أقسام (أسماؤها قابلة للتعديل)
   كل صنف ينتمي لقسم، والصرف يتم من داخل القسم وينقص من نفس المخزن
   ========================================================= */
const SEC_DEFAULT = ['المواد الغذائية', 'البهارات والتوابل', 'المشروبات', 'أدوات التغليف والتقديم', 'المنظفات والمستلزمات'];
// أقسام المخزن — بدون تعديل البيانات (لو لم تُحفظ بعد تُستخدم الأسماء الافتراضية)
function sectionsOf(wh) {
  const s = db.settings.sections && db.settings.sections[wh];
  return Array.isArray(s) && s.length ? s : SEC_DEFAULT.map((n, i) => ({ id: `${wh}-s${i + 1}`, name: n }));
}
// حفظ أقسام المخزن في الإعدادات (للمدير فقط)
function saveSections(wh, list) {
  db.settings.sections = { ...(db.settings.sections || {}), [wh]: list };
}
const secName = (wh, id) => sectionsOf(wh).find(s => s.id === id)?.name || 'بدون قسم';
const itemsOfSec = (wh, sec) => itemsOf(wh).filter(i => sec === '_none' ? !sectionsOf(wh).some(s => s.id === i.section) : i.section === sec);
const secOptions = (wh, sel = '', none = 'بدون قسم') => `<option value="">${none}</option>${sectionsOf(wh).map(s => opt(s.id, s.name, sel)).join('')}`;

// إضافة أصناف من المخزن إلى القسم — اختيار فقط، والصنف يُضاف بوحدته وكميته وكل بياناته
function addToSectionModal(wh, sec) {
  const others = itemsOf(wh).filter(i => i.section !== sec);
  if (!others.length) return toast('كل أصناف المخزن موجودة في هذا القسم', 'ok');
  // ترتيب: أصناف بدون قسم أولاً، ثم حسب أقسامها
  const groups = [['', 'أصناف بدون قسم'], ...sectionsOf(wh).filter(x => x.id !== sec).map(x => [x.id, 'من قسم: ' + x.name])]
    .map(([id, label]) => [label, others.filter(i => id ? i.section === id : !sectionsOf(wh).some(x => x.id === i.section))]).filter(g => g[1].length);
  openModal({
    title: `➕ إضافة صنف إلى «${secName(wh, sec)}»`, submit: 'إضافة للقسم',
    body: `<p class="help small muted" style="margin-top:0">اختر الأصناف من ${WAREHOUSES[wh]} (اضغط على الصنف لتحديده). تنتقل بكميتها ووحدتها كما هي.</p>
      <div class="sec-add-bar"><select class="input" id="saGroup"><option value="">📋 كل الأصناف (${others.length})</option>${groups.map(([l, its], k) => opt(String(k), `${l} (${its.length})`, '')).join('')}</select><span class="badge b-ok" id="saCount">0 محدد</span></div>
      <div class="sec-add-list" id="saList">${groups.map(([l, its], k) => `<div class="sa-group" data-g="${k}"><div class="sa-h">${esc(l)}</div>${its.map(i => `<label class="sa-row"><input type="checkbox" name="pick" value="${i.id}"><b>${esc(i.name)}</b><span class="sa-q num">${fmtN(i.qty)}</span><span class="sa-u">${esc(i.unit)}</span></label>`).join('')}</div>`).join('')}</div>`,
    onMount() {
      const count = () => { $('#saCount').textContent = `${$$('#saList input:checked').length} محدد`; };
      $$('#saList input').forEach(c => c.onchange = count);
      $('#saGroup').onchange = e => $$('#saList .sa-group').forEach(g => g.hidden = e.target.value !== '' && g.dataset.g !== e.target.value);
    },
    onSubmit(f, form) {
      const ids = [...form.querySelectorAll('input[name=pick]:checked')].map(c => c.value);
      if (!ids.length) { toast('اختر صنفاً واحداً على الأقل', 'bad'); return false; }
      if (!(db.settings.sections && db.settings.sections[wh]) && isAdminUser()) saveSections(wh, sectionsOf(wh));
      ids.forEach(id => { const it = itemById(id); if (it) it.section = sec; });
      audit('إضافة أصناف لقسم', `${ids.length} صنف ← ${secName(wh, sec)} — ${WAREHOUSES[wh]}`, '', ids.length);
      secV.q = ''; toast(`✅ تمت إضافة ${ids.length} صنف إلى «${secName(wh, sec)}»`, 'ok');
    },
  });
}
// حركة الأصناف في يوم معيّن: رصيد أول اليوم، الوارد، الصرف، المتبقي آخر اليوم
function dayFlow(wh, day) {
  const inDay = new Map(), after = new Map();
  for (const t of db.movements) {
    if ((t.warehouse || 'restaurant') !== wh) continue;
    const d = dayOf(t), sgn = t.type === 'in' ? 1 : -1;
    if (d === day) { const f = inDay.get(t.itemId) || { in: 0, out: 0 }; if (t.type === 'in') f.in += t.qty; else f.out += t.qty; inDay.set(t.itemId, f); }
    else if (d > day) after.set(t.itemId, (after.get(t.itemId) || 0) + sgn * t.qty);
  }
  return it => { const f = inDay.get(it.id) || { in: 0, out: 0 }, end = round(it.qty - (after.get(it.id) || 0), 3);
    return { in: round(f.in, 3), out: round(f.out, 3), end, start: round(end - f.in + f.out, 3) }; };
}
// حالة الصنف: نفد / اطلب (وصل لحد الطلب) / متوفر
const needOf = (it, bal = it.qty) => bal <= 0 ? 'out' : (it.min > 0 && bal <= it.min) ? 'low' : '';
const needBadge = (it, bal) => { const n = needOf(it, bal); return n === 'out' ? '<span class="badge b-bad">نفد — اطلب</span>' : n === 'low' ? '<span class="badge b-warn">⚠️ اطلب</span>' : '<span class="badge b-ok">متوفر</span>'; };
// نص قائمة النواقص (للنسخ أو الإرسال للمدير)
function shortageText(wh, secIds) {
  const lines = [`📝 نواقص ${WAREHOUSES[wh]} — ${arDate(todayStr())}`];
  let n = 0;
  for (const sid of secIds) {
    const its = itemsOfSec(wh, sid).filter(i => needOf(i)); if (!its.length) continue;
    lines.push('', `🗂️ ${sid === '_none' ? 'بدون قسم' : secName(wh, sid)}:`);
    its.forEach(i => { n++; lines.push(`- ${i.name}: المتبقي ${fmtN(i.qty)} ${i.unit}${i.min > 0 ? ` (حد الطلب ${fmtN(i.min)})` : ''}`); });
  }
  return n ? lines.join('\n') : '';
}
function shortageModal(wh, secIds, title) {
  const txt = shortageText(wh, secIds);
  if (!txt) return toast('✅ لا توجد نواقص — كل الأصناف فوق حد الطلب', 'ok');
  const groups = secIds.map(sid => [sid, itemsOfSec(wh, sid).filter(i => needOf(i))]).filter(g => g[1].length);
  openModal({
    title, submit: '📋 نسخ القائمة',
    body: `<p class="help small muted" style="margin-top:0">الأصناف التي نفدت أو وصلت لحد الطلب. انسخ القائمة وأرسلها للمدير.</p>
      ${groups.map(([sid, its]) => `<div class="sh-sec"><div class="sa-h">🗂️ ${esc(sid === '_none' ? 'بدون قسم' : secName(wh, sid))} (${its.length})</div>
        <div class="tbl-wrap"><table class="tbl numbered"><thead><tr><th>الصنف</th><th>المتبقي</th><th>الوحدة</th><th>حد الطلب</th><th>الحالة</th></tr></thead><tbody>
        ${its.map(i => `<tr><td><b>${esc(i.name)}</b></td><td class="num ${i.qty <= 0 ? 'stock-low' : 'stock-warn'}">${fmtN(i.qty)}</td><td>${esc(i.unit)}</td><td class="num">${i.min > 0 ? fmtN(i.min) : '—'}</td><td>${needBadge(i)}</td></tr>`).join('')}
        </tbody></table></div></div>`).join('')}
      <div class="sh-actions"><a class="btn btn-ghost btn-sm" id="shWa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">📲 إرسال واتساب</a><button type="button" class="btn btn-ghost btn-sm" id="shPrint">🖨️ طباعة</button></div>`,
    onMount() { $('#shPrint').onclick = () => { $('#modal').close(); printOut(title, `${WAREHOUSES[wh]} — ${arDate(todayStr())}`, `<pre style="font-family:inherit;white-space:pre-wrap;font-size:15px">${esc(txt)}</pre>`); }; },
    onSubmit() {
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('✅ تم نسخ قائمة النواقص', 'ok'), () => toast('تعذّر النسخ — استخدم زر الطباعة أو الواتساب', 'bad'));
      return false;
    },
  });
}
let secV = { wh: 'badr', sec: '', q: '', day: '' };
const sectionsView = {
  html() {
    const admin = isAdminUser();
    const wh = isStorekeeper() ? myWarehouse() : (secV.wh || 'badr');
    const secs = sectionsOf(wh);
    const none = itemsOfSec(wh, '_none');
    if (secV.sec && secV.sec !== '_none' && !secs.some(s => s.id === secV.sec)) secV.sec = '';
    const today = txOf(wh, todayStr()).filter(t => t.type === 'out');
    const card = (id, name, editable) => {
      const its = itemsOfSec(wh, id), low = its.filter(i => needOf(i)).length;
      const outs = today.filter(t => (t.section || itemById(t.itemId)?.section) === id).length;
      return `<div class="sec-card ${secV.sec === id ? 'on' : ''}" data-sec="${id}" role="button" tabindex="0">
        <div class="sec-top"><b>${esc(name)}</b>${editable ? `<button class="icon-btn sec-rename" data-ren="${id}" title="تعديل اسم القسم">${icon('edit')}</button>` : ''}</div>
        <div class="sec-n num">${its.length}</div><div class="sec-l">صنف</div>
        <div class="sec-meta">${low ? `<span class="badge b-bad">⚠️ نواقص: ${low}</span>` : '<span class="badge b-ok">لا نواقص</span>'}</div>
      </div>`;
    };
    let list = '';
    if (secV.sec) {
      const its = itemsOfSec(wh, secV.sec);
      const canOut = can('edit');
      const day = secV.day && dayOk(secV.day) && secV.day <= todayStr() ? secV.day : todayStr(), isToday = day === todayStr();
      const fl = dayFlow(wh, day), rows = its.map(i => ({ i, f: fl(i) }));
      const outN = rows.filter(r => r.f.out > 0).length, lowN = its.filter(i => needOf(i)).length;
      list = `<section class="panel mt" id="secList">
        <h2><span>🗂️ ${esc(secV.sec === '_none' ? 'أصناف بدون قسم' : secName(wh, secV.sec))} — ${WAREHOUSES[wh]}</span><span class="actions">
          ${canOut && secV.sec !== '_none' ? `<button class="btn btn-gold" id="secAdd">${icon('plus')} إضافة صنف للقسم</button>` : ''}
          ${its.length ? `<button class="btn ${lowN ? 'btn-danger' : 'btn-ghost'}" id="secShort">📝 النواقص (${lowN})</button>` : ''}
          <button class="btn btn-ghost" id="secPrint">🖨️ طباعة القسم</button></span></h2>
        ${its.length ? `<div class="sec-day no-print"><label>📅 اليوم</label><input class="input" type="date" id="secDay" value="${day}" max="${todayStr()}">${isToday ? '' : '<button type="button" class="btn btn-ghost btn-sm" id="secToday">اليوم</button>'}
          <span class="badge b-warn">صرف ${isToday ? 'اليوم' : 'هذا اليوم'}: ${outN} صنف</span>${lowN ? `<span class="badge b-bad">نواقص الآن: ${lowN}</span>` : '<span class="badge b-ok">لا نواقص</span>'}</div>` : ''}
        ${its.length ? `<div class="sec-pick"><select class="input" id="secQ"><option value="">📋 اضغط هنا لاختيار صنف من القسم (${its.length} صنف)</option>${its.map(i => opt(i.id, `${i.name} — ${fmtN(i.qty)} ${i.unit}`, secV.q)).join('')}</select>${secV.q ? '<button type="button" class="btn btn-ghost btn-sm" id="secClear">عرض كل الأصناف</button>' : ''}</div>` : ''}
        ${admin ? `<div class="sec-move no-print"><label class="small"><input type="checkbox" id="secAll"> تحديد الكل</label>
          <span class="small muted">نقل المحدد إلى:</span><select class="input" id="secTo" style="max-width:220px">${secOptions(wh, '', 'اختر القسم...')}</select>
          <button class="btn btn-gold btn-sm" id="secMove">نقل</button></div>` : ''}
        ${its.length ? `<div class="tbl-wrap"><table class="tbl numbered"><thead><tr>${admin ? '<th style="width:34px"></th>' : ''}<th>المنتج</th><th>الوحدة</th><th>رصيد أول ${isToday ? 'اليوم' : 'اليوم المحدد'}</th><th>وارد</th><th>${isToday ? 'المتبقي الآن' : 'المتبقي آخر اليوم'}</th><th>حد الطلب</th><th>الحالة</th>${canOut ? '<th>حفظ</th>' : ''}${admin ? '<th>القسم</th>' : ''}</tr></thead><tbody>
          ${rows.map(({ i, f }) => `<tr data-id="${i.id}" class="${needOf(i, f.end) ? 'need-row' : ''}">${admin ? `<td><input type="checkbox" class="sec-chk" value="${i.id}"></td>` : ''}<td><b>${esc(i.name)}</b></td><td>${esc(i.unit)}</td>
            <td class="num">${fmtN(f.start)}</td><td class="num stock-ok">${f.in ? '+' + fmtN(f.in) : '—'}</td>
            <td class="num"><b class="${needOf(i, f.end) === 'out' ? 'stock-low' : needOf(i, f.end) ? 'stock-warn' : ''}">${fmtN(f.end)}</b></td>
            <td>${canOut ? `<input class="input input-sm min-in" type="number" min="0" step="any" data-min="${i.id}" value="${i.min || ''}" placeholder="حدد" title="لما يوصل المتبقي لهذا الرقم يظهر «اطلب»">` : `<span class="num">${i.min > 0 ? fmtN(i.min) : '—'}</span>`}</td>
            <td class="need-cell">${needBadge(i, f.end)}</td>${canOut ? `<td><button type="button" class="btn btn-ghost btn-sm min-save" data-msave="${i.id}" disabled>💾 حفظ</button></td>` : ''}
            ${admin ? `<td><select class="input input-sm" data-smove="${i.id}">${secOptions(wh, i.section)}</select></td>` : ''}</tr>`).join('')}
        </tbody></table></div><div class="empty" id="secNone" hidden>لا يوجد صنف بهذا الاسم في القسم</div>` : `<div class="empty">${'لا توجد أصناف في هذا القسم بعد'}${admin && secV.sec !== '_none' ? ' — انقل أصنافاً إليه من الأقسام الأخرى أو من «بدون قسم»' : ''}</div>`}
      </section>`;
    }
    return `<section class="panel">
      <h2><span>🗂️ أقسام الأصناف — ${WAREHOUSES[wh]}</span><span class="actions"><button class="btn btn-ghost" id="allShort">📝 نواقص كل الأقسام</button></span></h2>
      ${isStorekeeper() ? '' : `<div class="seg-tabs no-print">${WH_KEYS.map(w => `<button class="seg ${w === wh ? 'on' : ''}" data-swh="${w}">أقسام ${WAREHOUSES[w].replace('مخزن ', '')}</button>`).join('')}</div>`}
      <p class="hint">اضغط على أي قسم لترى أصنافه: رصيد أول اليوم، والوارد، والمتبقي، والنواقص. الصرف يكون من صفحة «صرف اليوم»، وأي صرف من ${WAREHOUSES[wh]} (من أي صفحة) ينحسب على قسم الصنف تلقائياً. حدّد «حد الطلب» لكل صنف ليظهر «اطلب» لما يقرب يخلص.${admin ? ' ✏️ لتغيير اسم القسم اضغط القلم.' : ''}</p>
      <div class="sec-grid">${secs.map(s => card(s.id, s.name, admin)).join('')}${none.length ? card('_none', 'بدون قسم', false) : ''}</div>
    </section>${list}`;
  },
  bind() {
    const wh = isStorekeeper() ? myWarehouse() : (secV.wh || 'badr');
    $$('[data-swh]').forEach(b => b.onclick = () => { secV = { wh: b.dataset.swh, sec: '', q: '', day: '' }; render(); });
    $('#allShort').onclick = () => shortageModal(wh, [...sectionsOf(wh).map(x => x.id), '_none'], `📝 نواقص كل الأقسام — ${WAREHOUSES[wh]}`);
    $$('.sec-card').forEach(c => {
      const open = () => { secV.sec = secV.sec === c.dataset.sec ? '' : c.dataset.sec; secV.q = ''; render(); setTimeout(() => $('#secList')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };
      c.onclick = e => { if (!e.target.closest('.sec-rename')) open(); };
      c.onkeydown = e => { if (e.key === 'Enter') open(); };
    });
    $$('[data-ren]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      const list = sectionsOf(wh).map(s => ({ ...s })), s = list.find(x => x.id === b.dataset.ren);
      openModal({
        title: '✏️ تعديل اسم القسم',
        body: `<div class="field"><label>اسم القسم — ${WAREHOUSES[wh]}</label><input class="input" name="name" value="${esc(s.name)}" maxlength="40" required></div>`,
        onSubmit(f) {
          const n = f.name.trim(); if (!n) { toast('اكتب اسم القسم', 'bad'); return false; }
          if (list.some(x => x.id !== s.id && x.name === n)) { toast('يوجد قسم بنفس الاسم', 'bad'); return false; }
          const old = s.name; s.name = n; saveSections(wh, list);
          audit('تعديل الإعدادات', `اسم قسم في ${WAREHOUSES[wh]}`, old, n); toast('✅ تم تغيير اسم القسم', 'ok');
        },
      });
    });
    if (!$('#secList')) return;
    // البحث داخل القسم: يُخفي الصفوف غير المطابقة بدون إعادة رسم (حتى تبقى القائمة مفتوحة)
    // اختيار صنف من القائمة: يظهر هذا الصنف فقط (بدون كتابة)
    if (secV.q && !itemsOfSec(wh, secV.sec).some(i => i.id === secV.q)) secV.q = '';
    const filterRows = () => {
      let n = 0;
      $$('#secList tbody tr').forEach(tr => { const show = !secV.q || tr.dataset.id === secV.q; tr.hidden = !show; if (show) n++; else { const c = tr.querySelector('.sec-chk'); if (c) c.checked = false; } });
      if ($('#secNone')) $('#secNone').hidden = n > 0;
      if ($('#secAll')) $('#secAll').checked = false;
    };
    $('#secQ') && ($('#secQ').onchange = e => { secV.q = e.target.value; render(); });
    $('#secClear') && ($('#secClear').onclick = () => { secV.q = ''; render(); });
    filterRows();
    $('#secAdd') && ($('#secAdd').onclick = () => addToSectionModal(wh, secV.sec));
    $('#secShort') && ($('#secShort').onclick = () => shortageModal(wh, [secV.sec], `📝 نواقص قسم ${secV.sec === '_none' ? 'بدون قسم' : secName(wh, secV.sec)}`));
    const dIn = $('#secDay');
    if (dIn) { const apply = () => { const v = dIn.value; if (!v || (dayOk(v) && v <= todayStr())) { secV.day = v; render(); } else if (dayOk(v)) toast('لا يمكن اختيار يوم في المستقبل', 'bad'); }; dIn.onchange = apply; }
    $('#secToday') && ($('#secToday').onclick = () => { secV.day = ''; render(); });
    // حد الطلب: لما يوصل المتبقي له يظهر «اطلب»
    // حد الطلب: تكتب الرقم ثم تضغط «حفظ» (أو Enter) — الصفحة تبقى مكانها
    const minBtn = id => $(`[data-msave="${id}"]`);
    $$('[data-min]').forEach(inp => {
      const mark = () => { const it = itemById(inp.dataset.min), b = minBtn(inp.dataset.min); if (!it || !b) return; const v = inp.value === '' ? 0 : num(inp.value);
        const dirty = v !== (it.min || 0); b.disabled = !dirty; b.classList.toggle('btn-gold', dirty); b.classList.toggle('btn-ghost', !dirty); };
      inp.oninput = mark;
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); minBtn(inp.dataset.min)?.click(); } };
    });
    $$('[data-msave]').forEach(b => b.onclick = () => {
      const it = itemById(b.dataset.msave), inp = $(`[data-min="${b.dataset.msave}"]`); if (!it || !inp) return;
      const v = inp.value === '' ? 0 : num(inp.value);
      if (!(v >= 0)) { inp.value = it.min || ''; return toast('أدخل رقماً صحيحاً', 'bad'); }
      if (v === (it.min || 0)) return;
      const old = it.min; it.min = v; audit('تعديل حد الطلب', `${it.name} — ${WAREHOUSES[wh]}`, old, v); save();
      if (v > 0 && it.qty <= v) lowStockAlert(it);
      // تحديث الصف في مكانه فقط
      const tr = b.closest('tr'), bal = dayFlow(wh, secV.day && dayOk(secV.day) ? secV.day : todayStr())(it).end;
      tr.classList.toggle('need-row', !!needOf(it, bal)); tr.querySelector('.need-cell').innerHTML = needBadge(it, bal);
      b.disabled = true; b.classList.remove('btn-gold'); b.classList.add('btn-ghost'); b.textContent = '✅ تم';
      setTimeout(() => { if (b.isConnected) b.textContent = '💾 حفظ'; }, 1500);
      const lowN = itemsOfSec(wh, secV.sec).filter(i => needOf(i)).length, sb = $('#secShort'); if (sb) { sb.textContent = `📝 النواقص (${lowN})`; sb.className = `btn ${lowN ? 'btn-danger' : 'btn-ghost'}`; }
      toast(v ? `✅ تم حفظ حد الطلب لـ ${it.name}: ${fmtN(v)} ${it.unit}` : `تم إلغاء حد الطلب لـ ${it.name}`, 'ok');
    });
    $('#secOut') && ($('#secOut').onclick = () => outModal(wh, '', secV.sec));
    $$('[data-sout]').forEach(b => b.onclick = () => outModal(wh, b.dataset.sout, secV.sec));
    $('#secPrint').onclick = () => {
      const day = secV.day && dayOk(secV.day) ? secV.day : todayStr(), fl = dayFlow(wh, day);
      printOut(`🗂️ ${secV.sec === '_none' ? 'أصناف بدون قسم' : secName(wh, secV.sec)}`, `${WAREHOUSES[wh]} — ${arDate(day)}`, `<div class="tbl-wrap"><table class="tbl numbered"><thead><tr><th>الصنف</th><th>الوحدة</th><th>رصيد أول اليوم</th><th>وارد</th><th>المتبقي</th><th>حد الطلب</th><th>الحالة</th></tr></thead><tbody>
        ${itemsOfSec(wh, secV.sec).map(i => { const f = fl(i); return `<tr><td><b>${esc(i.name)}</b></td><td>${esc(i.unit)}</td><td class="num">${fmtN(f.start)}</td><td class="num">${f.in ? fmtN(f.in) : '—'}</td><td class="num"><b>${fmtN(f.end)}</b></td><td class="num">${i.min > 0 ? fmtN(i.min) : '—'}</td><td>${needBadge(i, f.end)}</td></tr>`; }).join('')}
      </tbody></table></div>`);
    };
    // نقل الأصناف بين الأقسام (للمدير)
    const ensureSaved = () => { if (!(db.settings.sections && db.settings.sections[wh])) saveSections(wh, sectionsOf(wh)); };
    const move = (ids, to) => {
      ensureSaved(); let n = 0;
      ids.forEach(id => { const it = itemById(id); if (it && (it.section || '') !== to) { it.section = to; n++; } });
      if (n) { audit('نقل أصناف بين الأقسام', `${n} صنف ← ${to ? secName(wh, to) : 'بدون قسم'} — ${WAREHOUSES[wh]}`, '', n); toast(`✅ تم نقل ${n} صنف إلى «${to ? secName(wh, to) : 'بدون قسم'}»`, 'ok'); }
      render();
    };
    $$('[data-smove]').forEach(s => s.onchange = () => move([s.dataset.smove], s.value));
    $('#secAll') && ($('#secAll').onchange = e => $$('.sec-chk').forEach(c => c.checked = e.target.checked && !c.closest('tr').hidden));
    $('#secMove') && ($('#secMove').onclick = () => {
      const ids = $$('.sec-chk').filter(c => c.checked).map(c => c.value), to = $('#secTo').value;
      if (!ids.length) return toast('حدّد الأصناف أولاً', 'bad');
      if (!to) return toast('اختر القسم', 'bad');
      move(ids, to);
    });
  },
};

const VIEWS = { sections: sectionsView, labels: labelsView, dashboard: dash, history: historyView, stocktake: stocktakeView, recipes, suppliers, users, permissions: perms, audit: auditView, settings };
CLOUD ? cloudBoot() : render();

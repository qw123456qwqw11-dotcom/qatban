/* =========================================================
   ربط النظام بقاعدة بيانات Supabase (حفظ سحابي + دخول حقيقي + تحديث فوري)
   — المفتاح هنا هو المفتاح العام (publishable) فقط، وهو مصمَّم ليكون في المتصفح.
     الحماية الفعلية في قواعد قاعدة البيانات (supabase/schema.sql).
   — لتشغيل النسخة المحلية القديمة بدون قاعدة بيانات: أضف ?local=1 إلى الرابط.
   ========================================================= */
const SUPABASE_URL = 'https://ewhfyrlnmvckmmuskoxh.supabase.co';
const SUPABASE_KEY = 'sb_publishable_unuItPJTtNrR6VmJe5foBA_hIG2oDcn';
const CLOUD = !!SUPABASE_URL && !/[?&]local=1\b/.test(location.search);
const CLOUD_COLS = ['users', 'suppliers', 'items', 'recipes', 'movements', 'audit', 'stocktakes'];
const CLOUD_SETTINGS_KEY = 'qatban_cloud_settings';
const qMail = u => String(u).trim().toLowerCase() + '@qatban.local';
const cloudUuid = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)));

let sb = null;
try { if (CLOUD && window.supabase) sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'qatban_auth' } }); } catch (e) { console.error(e); }

const cloudState = { booting: CLOUD, offline: false, hasOwner: true, ready: false, snap: new Map(), queue: Promise.resolve(), pending: 0, channel: null, renderTimer: null, importLocal: false };

// JSON بمفاتيح مرتّبة — للمقارنة مع ما في الخادم (jsonb يعيد ترتيب المفاتيح)
function stableStr(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return '[' + v.map(x => x === undefined || typeof x === 'function' ? 'null' : stableStr(x)).join(',') + ']';
  return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined && typeof v[k] !== 'function').map(k => JSON.stringify(k) + ':' + stableStr(v[k])).join(',') + '}';
}
const cloudMsg = e => (e && (e.message || e.error_description || e.msg)) || String(e || 'خطأ غير معروف');

function cloudDefaultSettings() {
  let s = null; try { s = JSON.parse(localStorage.getItem(CLOUD_SETTINGS_KEY) || 'null'); } catch (e) { }
  return { ...seed().settings, ...(s || {}) };
}
function cloudEmptyDb() {
  const d = { settings: cloudDefaultSettings() };
  CLOUD_COLS.forEach(c => d[c] = []);
  return d;
}
function cloudCacheSettings() { try { const { logo, ...s } = db.settings; localStorage.setItem(CLOUD_SETTINGS_KEY, JSON.stringify(s.name ? { ...s, logo: (logo || '').length < 150e3 ? logo : '' } : s)); } catch (e) { } }

/* ---------- الحفظ: مقارنة البيانات بآخر نسخة من الخادم وإرسال المتغيّر فقط ---------- */
let cloudSaveQueued = false;
function cloudSave() {
  if (!cloudState.ready || !sb || cloudSaveQueued) return;
  cloudSaveQueued = true;
  Promise.resolve().then(cloudSaveNow);
}
function cloudSaveNow() {
  cloudSaveQueued = false;
  if (!cloudState.ready || !sb) return;
  cloudCacheSettings();
  const ops = [], seen = new Set(), snap = cloudState.snap;
  const consider = (col, id, obj) => {
    const k = col + '/' + id; seen.add(k);
    const s = stableStr(obj), prev = snap.get(k);
    if (prev === s) return;
    let delta = null;
    if (col === 'items' && prev !== undefined) { try { delta = round((+obj.qty || 0) - (+JSON.parse(prev).qty || 0), 6); } catch (e) { } }
    snap.set(k, s);
    ops.push({ type: 'save', col, id, data: JSON.parse(s), delta });
  };
  consider('settings', 'main', db.settings);
  for (const c of CLOUD_COLS) for (const r of (db[c] || [])) if (r && r.id != null) consider(c, String(r.id), r);
  for (const k of [...snap.keys()]) if (!seen.has(k)) {
    snap.delete(k); const i = k.indexOf('/');
    ops.push({ type: 'del', col: k.slice(0, i), id: k.slice(i + 1) });
  }
  if (ops.length) cloudRun(ops);
}
function cloudRun(ops) {
  cloudState.pending++; cloudSyncPill();
  cloudState.queue = cloudState.queue.then(async () => {
    // كل سجل مستقل عن الآخر، فنرسلها معاً (دفعات من 8) — أسرع بكثير من إرسالها واحداً واحداً
    let firstErr = null;
    for (let i = 0; i < ops.length; i += 8) {
      await Promise.all(ops.slice(i, i + 8).map(async op => {
        const { data, error } = op.type === 'save'
          ? await sb.rpc('save_record', { p_col: op.col, p_id: op.id, p_data: op.data, p_qty_delta: op.delta })
          : await sb.rpc('delete_record', { p_col: op.col, p_id: op.id });
        if (error) { firstErr = firstErr || error; return; }
        if (op.type === 'save' && data) cloudApply(op.col, op.id, data, false);
      }));
    }
    if (firstErr) throw firstErr;
  }).catch(async err => {
    console.error('cloud save', err);
    toast('⚠️ لم يُحفظ التغيير: ' + cloudMsg(err), 'bad');
    try { await cloudReload(); } catch (e) { cloudState.offline = true; }
  }).finally(() => { cloudState.pending--; cloudSyncPill(); });
}
async function cloudFlush() { if (cloudSaveQueued) cloudSaveNow(); try { await cloudState.queue; } catch (e) { } }

// تطبيق نسخة الخادم على البيانات المحلية (بعد الحفظ أو من التحديث الفوري)
function cloudApply(col, id, data, remote) {
  const k = col + '/' + id, s = stableStr(data);
  if (cloudState.snap.get(k) === s && !remote) return false;
  const changed = cloudState.snap.get(k) !== s;
  cloudState.snap.set(k, s);
  if (col === 'settings') {
    if (stableStr(db.settings) !== s) { db.settings = data; cloudCacheSettings(); cloudLater(); return true; }
    return false;
  }
  const arr = db[col]; if (!arr) return false;
  const rec = arr.find(r => String(r.id) === String(id));
  if (rec) {
    if (stableStr(rec) === s) return false;
    Object.keys(rec).forEach(key => { if (!(key in data)) delete rec[key]; });
    Object.assign(rec, data);
  } else if (remote && changed) {
    if (col === 'audit') arr.unshift(data); else arr.push(data);
  } else return false;
  cloudLater();
  return true;
}
function cloudRemove(col, id) {
  const k = col + '/' + id;
  if (!cloudState.snap.has(k)) return;
  cloudState.snap.delete(k);
  const arr = db[col]; if (!arr) return;
  const i = arr.findIndex(r => String(r.id) === String(id));
  if (i >= 0) { arr.splice(i, 1); cloudLater(); }
}
// إعادة الرسم بعد تغيّر من جهاز آخر — تنتظر إن كان المستخدم يكتب أو نافذة مفتوحة
function cloudLater() {
  clearTimeout(cloudState.renderTimer);
  cloudState.renderTimer = setTimeout(function tick() {
    const a = document.activeElement, busy = $('#modal')?.open || (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && a.closest('#app'));
    if (busy) { cloudState.renderTimer = setTimeout(tick, 1500); return; }
    if (cloudState.ready && session && !me()) { toast('تم إيقاف حسابك أو حذفه', 'bad'); cloudLogout(true); return; }
    if (cloudState.ready) render();
  }, 250);
}
function cloudSyncPill() {
  const p = document.getElementById('syncPill'); if (!p) return;
  p.textContent = cloudState.offline ? '⚠️ غير متصل' : cloudState.pending ? '⏳ يحفظ…' : '☁️ محفوظ';
  p.title = cloudState.offline ? 'تعذّر الاتصال بقاعدة البيانات' : 'البيانات محفوظة في قاعدة البيانات';
}

/* ---------- تحميل كل البيانات من الخادم ---------- */
async function cloudFetchAll() {
  const page = from => sb.from('records').select('collection,id,data', from ? undefined : { count: 'exact' }).order('collection').order('id').range(from, from + 999);
  const first = await page(0);
  if (first.error) throw first.error;
  const rows = [...first.data];
  if (first.data.length < 1000) return rows;
  // باقي الصفحات تُطلب معاً (أسرع بكثير عندما تكبر الحركات وسجل النشاطات)
  const total = first.count || 0, froms = [];
  for (let f = 1000; f < total + 1000; f += 1000) froms.push(f);
  const res = await Promise.all(froms.map(page));
  for (const r of res) { if (r.error) throw r.error; rows.push(...r.data); }
  // احتياط: لو زادت السجلات أثناء التحميل نكمل الباقي
  let more = res.length && res[res.length - 1].data.length === 1000;
  for (let f = 1000 + froms.length * 1000; more; f += 1000) {
    const r = await page(f); if (r.error) throw r.error; rows.push(...r.data); more = r.data.length === 1000;
  }
  const seen = new Set();
  return rows.filter(r => { const k = r.collection + '/' + r.id; if (seen.has(k)) return false; seen.add(k); return true; });
}
async function cloudReload() {
  const rows = await cloudFetchAll();
  const d = cloudEmptyDb(), snap = new Map();
  for (const r of rows) {
    // سجلات داخلية للخادم (مثل meta) لا تدخل في المقارنة حتى لا يحاول الحفظ حذفها
    if (r.collection !== 'settings' && !CLOUD_COLS.includes(r.collection)) continue;
    snap.set(r.collection + '/' + r.id, stableStr(r.data));
    if (r.collection === 'settings' && r.id === 'main') d.settings = r.data;
    else if (d[r.collection]) d[r.collection].push(r.data);
  }
  d.movements.sort((a, b) => (a.date || 0) - (b.date || 0));
  d.audit.sort((a, b) => (b.date || 0) - (a.date || 0));
  d.users.sort((a, b) => (b.role === 'owner') - (a.role === 'owner'));
  db = d; cloudState.snap = snap; cloudState.offline = false;
  cloudCacheSettings();
  if (cloudState.ready) cloudLater();
}

/* ---------- الدخول والخروج ---------- */
// حارس: إذا بقيت شاشة «جارٍ الاتصال» أكثر من 25 ثانية تظهر «إعادة المحاولة» بدل الدوران بلا نهاية
function cloudBootWatchdog() {
  clearTimeout(cloudState.bootTimer);
  cloudState.bootTimer = setTimeout(() => {
    if (cloudState.booting) { console.warn('boot timeout'); cloudState.booting = false; cloudState.offline = true; render(); }
  }, 25000);
}
async function cloudBoot() {
  if (!sb) { cloudState.booting = false; cloudState.offline = true; render(); return; }
  cloudBootWatchdog();
  render();
  // رابط «تغيير كلمة المرور» القادم من الإيميل: ?rt=...
  const rt = new URLSearchParams(location.search).get('rt');
  if (rt) {
    history.replaceState(null, '', location.pathname + '#/new-password');
    try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { }
    const { error } = await sb.auth.verifyOtp({ token_hash: rt, type: 'recovery' });
    cloudState.booting = false; cloudState.hasOwner = true;
    if (error) { location.hash = '#/login'; render(); toast('الرابط منتهي أو استُخدم من قبل — اطلب رابطاً جديداً من «نسيت كلمة المرور؟»', 'bad'); return; }
    cloudState.recovery = true; render(); return;
  }
  try {
    const { data: { session: s } } = await sb.auth.getSession();
    if (s) { await cloudAfterAuth(); render(); return; }
    const { data, error } = await sb.rpc('has_owner');
    if (error) throw error;
    cloudState.hasOwner = !!data;
  } catch (e) { console.error(e); cloudState.offline = true; cloudState.notSetup = e && (e.code === 'PGRST202' || /schema cache/.test(e.message || '')); }
  cloudState.booting = false;
  render();
}
async function cloudAfterAuth() {
  cloudState.booting = true; cloudBootWatchdog(); render();
  try {
    cloudState.ready = false;
    const [{ data: { user } }] = await Promise.all([sb.auth.getUser(), cloudReload()]);
    if (!user) throw new Error('انتهت الجلسة — سجّل الدخول من جديد');
    const u = db.users.find(x => x.id === user.id);
    if (!u || !u.active) { await sb.auth.signOut(); db = cloudEmptyDb(); cloudState.booting = false; render(); toast(u ? 'هذا الحساب معطّل — تواصل مع مالك النظام' : 'الحساب غير موجود في النظام', 'bad'); return false; }
    session = { uid: u.id }; try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) { }
    cloudState.ready = true; cloudState.hasOwner = true;
    if (cloudState.importLocal) { cloudState.importLocal = false; cloudImportLocal(); }
    cloudSave(); // ينشئ الإعدادات في الخادم عند أول تشغيل
    cloudSubscribe();
    cloudState.booting = false;
    return u;
  } catch (e) {
    console.error(e); cloudState.booting = false; cloudState.offline = true;
    toast('تعذّر الاتصال بقاعدة البيانات: ' + cloudMsg(e), 'bad'); render(); return false;
  }
}
// إعادة تحميل كاملة من الخادم (بدون مقاطعة حفظ جارٍ)
let cloudResyncAt = Date.now(), cloudRtCount = 0, cloudRtTimer = null;
function cloudResync() {
  if (!cloudState.ready || cloudState.pending) return;
  cloudResyncAt = Date.now();
  cloudReload().catch(() => { });
}
// التحديث الفوري قد يُسقط بعض الأحداث عند وصول دفعة كبيرة (مثل إدخال عشرات الأصناف مرة واحدة)
// لذلك بعد أي دفعة كبيرة نعيد تحميل كل البيانات من الخادم حتى تتطابق الشاشة مع قاعدة البيانات
function cloudRtTick() {
  cloudRtCount++;
  clearTimeout(cloudRtTimer);
  cloudRtTimer = setTimeout(() => { if (cloudRtCount >= 10) cloudResync(); cloudRtCount = 0; }, 2000);
}
// عند الرجوع للتطبيق بعد غياب (مثل تطبيق سطح المكتب أو الجوال) نجلب آخر نسخة
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - cloudResyncAt > 60000) cloudResync();
});
// لو انقطع الاتصال («غير متصل»): نحاول كل 20 ثانية نجلب كل البيانات ونعيد الاشتراك بالتحديث الفوري
// حتى لا تبقى الشاشة على بيانات قديمة أو ناقصة
async function cloudReconnect() {
  if (!cloudState.ready || !cloudState.offline || cloudState.pending || !navigator.onLine) return;
  try { cloudResyncAt = Date.now(); await cloudReload(); cloudSubscribe(); cloudSyncPill(); cloudLater(); } catch (e) { }
}
setInterval(cloudReconnect, 20000);
addEventListener('online', () => setTimeout(cloudReconnect, 1500));
function cloudSubscribe() {
  if (cloudState.channel) sb.removeChannel(cloudState.channel);
  cloudState.channel = sb.channel('qatban-records')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, p => {
      if (p.eventType === 'DELETE') { const o = p.old || {}; if (o.collection && cloudState.snap.has(o.collection + '/' + o.id)) { cloudRtTick(); cloudRemove(o.collection, o.id); } }
      else if (p.new && p.new.collection) {
        const r = p.new;
        if (cloudApply(r.collection, r.id, r.data, true)) cloudRtTick();
      }
    })
    .subscribe(status => {
      if (status === 'SUBSCRIBED' && cloudState.offline) { cloudState.offline = false; cloudReload().catch(() => { }); }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') cloudState.offline = true;
      cloudSyncPill();
    });
}
async function cloudLogin(username, password) {
  const { error } = await sb.auth.signInWithPassword({ email: qMail(username), password });
  if (error) {
    toast(/invalid/i.test(error.message) ? 'اسم المستخدم أو كلمة المرور غير صحيحة' : 'تعذّر تسجيل الدخول: ' + cloudMsg(error), 'bad');
    return false;
  }
  const u = await cloudAfterAuth();
  if (!u) return false;
  u.lastLogin = Date.now(); audit('تسجيل دخول', u.name);
  location.hash = '#/dashboard'; render();
  toast(`أهلاً ${u.name}`, 'ok');
  return true;
}
async function cloudLogout(silent) {
  if (!silent && me()) audit('تسجيل خروج', me().name);
  await cloudFlush();
  if (cloudState.channel) { sb.removeChannel(cloudState.channel); cloudState.channel = null; }
  cloudState.ready = false; cloudState.snap = new Map();
  try { await sb.auth.signOut(); } catch (e) { }
  session = null; try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { }
  db = cloudEmptyDb();
  location.hash = '#/login'; render();
}

/* ---------- أول تشغيل: إنشاء حساب المالك ---------- */
function cloudLoadingView() {
  return `<div class="auth"><div class="auth-card" style="text-align:center">
    <div class="brand"><div class="logo">${logoSVG()}</div><h1>${esc(db.settings.name)}</h1><div class="sub">جارٍ الاتصال بقاعدة البيانات…</div></div>
    <div class="cloud-spin"></div></div></div>`;
}
function cloudOfflineView() {
  return `<div class="auth"><div class="auth-card" style="text-align:center">
    <div class="brand"><div class="logo">${logoSVG()}</div>${cloudState.notSetup ? '<h1>قاعدة البيانات لم تُجهَّز بعد</h1><div class="sub">شغّل ملف supabase/schema.sql في Supabase ← SQL Editor ثم اضغط «إعادة المحاولة»</div></div>' : '<h1>تعذّر الاتصال بقاعدة البيانات</h1><div class="sub">تأكد من اتصال الإنترنت ثم أعد المحاولة</div></div>'}
    <button class="btn btn-gold btn-block" id="cloudRetry">إعادة المحاولة</button></div></div>`;
}
function cloudSetupView() {
  const hasLocal = (() => { try { return !!localStorage.getItem(DB_KEY); } catch (e) { return false; } })();
  return `<div class="auth"><form class="auth-card" id="setupForm" autocomplete="off">
    <div class="brand"><div class="logo">${logoSVG()}</div><h1>مرحباً بك — إعداد النظام لأول مرة</h1><div class="sub">أنشئ حساب مالك المطعم. بعدها تضيف العمال من «المستخدمون».</div></div>
    <label>اسم المالك</label><input class="input" name="name" required placeholder="مثال: مالك المطعم" value="مالك المطعم">
    <label>اسم المستخدم (إنجليزي)</label><input class="input num" name="username" required pattern="[A-Za-z0-9_.]{3,32}" title="أحرف إنجليزية وأرقام، 3 على الأقل" placeholder="owner" value="owner" autocomplete="username">
    <label>كلمة المرور (8 أحرف على الأقل)</label>${pwField('password', '••••••••').replace('autocomplete="current-password"', 'autocomplete="new-password" minlength="8"')}
    <label>تأكيد كلمة المرور</label>${pwField('password2', '••••••••').replace('autocomplete="current-password"', 'autocomplete="new-password"')}
    <label>رقم الهاتف</label><input class="input num" name="phone" value="${esc(OWNER_PHONE)}" inputmode="tel">
    ${hasLocal ? `<label class="chk" style="display:flex;gap:8px;align-items:flex-start;margin:12px 0 4px;font-weight:600"><input type="checkbox" name="importLocal" value="1" style="margin-top:5px">
      <span>نقل البيانات الموجودة على هذا الجهاز (المنتجات، الموردين، الوصفات، الحركات، الجرد، الإعدادات) إلى قاعدة البيانات<br><small class="muted">اتركه فارغاً للبدء بنظام فارغ</small></span></label>` : ''}
    <button class="btn btn-gold btn-block" type="submit">إنشاء حساب المالك والدخول</button>
  </form></div>`;
}
function bindCloudSetup() {
  bindPwToggles();
  $('#setupForm').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (f.password.length < 8) return toast('كلمة المرور 8 أحرف على الأقل', 'bad');
    if (f.password !== f.password2) return toast('كلمتا المرور غير متطابقتين', 'bad');
    const btn = e.target.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'جارٍ الإنشاء…';
    const { error } = await sb.rpc('setup_owner', { p_username: f.username.trim(), p_password: f.password, p_name: f.name.trim(), p_phone: cleanPhone(f.phone || '') });
    if (error) { btn.disabled = false; btn.textContent = 'إنشاء حساب المالك والدخول'; toast(cloudMsg(error), 'bad'); if (/مسبقاً/.test(error.message)) { cloudState.hasOwner = true; render(); } return; }
    cloudState.hasOwner = true; cloudState.importLocal = f.importLocal === '1';
    if (await cloudLogin(f.username.trim(), f.password)) toast('✅ تم إنشاء حساب المالك', 'ok');
  };
}
// نقل بيانات النسخة المحلية (بدون المستخدمين وكلمات المرور) إلى قاعدة البيانات
function cloudImportLocal() {
  let local; try { local = JSON.parse(localStorage.getItem(DB_KEY) || 'null'); } catch (e) { }
  if (!local) return;
  if (local.settings) db.settings = { ...db.settings, ...local.settings };
  for (const c of ['suppliers', 'items', 'recipes', 'movements', 'stocktakes']) {
    for (const r of (local[c] || [])) {
      if (!r || r.id == null || db[c].some(x => String(x.id) === String(r.id))) continue;
      const rec = { ...r }; if (c === 'movements') rec.userId = rec.userId ? me().id : ''; db[c].push(rec);
    }
  }
  audit('نقل البيانات إلى قاعدة البيانات', `${db.items.length} منتج، ${db.movements.length} حركة`);
  toast('⏳ جارٍ رفع البيانات إلى قاعدة البيانات…');
}
function cloudResetView() {
  return `<div class="auth"><form class="auth-card" id="resetForm" autocomplete="off">
    <div class="brand"><div class="logo">${logoSVG()}</div><h1>نسيت كلمة المرور؟</h1></div>
    <div class="notice" style="margin-bottom:14px"><span>📧 <b>هذه الخدمة لحساب المالك فقط.</b><br>
      اكتب <b>اسم المستخدم</b> الذي تدخل به (وليس الإيميل)، وسيصلك رابط تغيير كلمة المرور على <b>إيميل الاسترجاع</b> المسجّل في «الإعدادات».<br>
      📥 افحص «البريد الوارد» وأيضاً «الرسائل غير المرغوب فيها (Spam)».<br><br>
      • <b>المدير أو أمين المخزن:</b> اطلب من المالك تغيير كلمة مرورك من «المستخدمون ← كلمة المرور».</span></div>
    <label>اسم المستخدم <span class="muted small">(نفس اسم الدخول — ليس الإيميل)</span></label><input class="input num" name="username" required dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="اسم المستخدم">
    <button class="btn btn-gold btn-block" type="submit">إرسال رابط التغيير على الإيميل</button>
    <a class="btn btn-ghost btn-block" href="#/login" style="margin-top:8px">العودة لتسجيل الدخول</a></form></div>`;
}
function bindCloudReset() {
  $('#resetForm').onsubmit = async e => {
    e.preventDefault();
    const btn = e.target.querySelector('[type=submit]'), label = btn.textContent;
    const un = e.target.username.value.trim();
    if (un.includes('@')) return toast('اكتب اسم المستخدم الذي تدخل به (مثل ما تكتبه في صفحة الدخول)، وليس الإيميل — الرابط يُرسل للإيميل تلقائياً', 'bad');
    if (!/^[A-Za-z0-9_.]{3,32}$/.test(un)) return toast('اسم المستخدم أحرف إنجليزية وأرقام فقط — تأكد أن لوحة المفاتيح على الإنجليزي', 'bad');
    btn.disabled = true; btn.textContent = '⏳ جارٍ الإرسال…';
    try {
      const { data, error } = await sb.functions.invoke('password-reset', { body: { username: un } });
      if (error) { let m = ''; try { m = (await error.context.json()).error; } catch (x) { } throw new Error(m || cloudMsg(error)); }
      if (data && data.error) throw new Error(data.error);
      toast(((data && data.message) || 'تم الإرسال') + ' — افحص البريد الوارد والرسائل غير المرغوب فيها (Spam). لا يمكن طلب رابط جديد قبل دقيقتين.', 'ok');
      e.target.reset();
    } catch (err) { console.error(err); toast('تعذّر الإرسال: ' + cloudMsg(err), 'bad'); }
    btn.disabled = false; btn.textContent = label;
  };
}
function cloudNewPasswordView() {
  return `<div class="auth"><form class="auth-card" id="newPwForm" autocomplete="off">
    <div class="brand"><div class="logo">${logoSVG()}</div><h1>كلمة مرور جديدة</h1><div class="sub">اكتب كلمة المرور الجديدة لحساب المالك</div></div>
    <label>كلمة المرور الجديدة (8 أحرف على الأقل)</label>${pwField('password', '••••••••').replace('autocomplete="current-password"', 'autocomplete="new-password" minlength="8"')}
    <label>تأكيد كلمة المرور</label>${pwField('password2', '••••••••').replace('autocomplete="current-password"', 'autocomplete="new-password"')}
    <button class="btn btn-gold btn-block" type="submit">حفظ كلمة المرور والدخول</button></form></div>`;
}
function bindCloudNewPassword() {
  bindPwToggles();
  $('#newPwForm').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (f.password.length < 8) return toast('كلمة المرور 8 أحرف على الأقل', 'bad');
    if (f.password !== f.password2) return toast('كلمتا المرور غير متطابقتين', 'bad');
    const btn = e.target.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'جارٍ الحفظ…';
    const { error } = await sb.auth.updateUser({ password: f.password });
    if (error) { btn.disabled = false; btn.textContent = 'حفظ كلمة المرور والدخول'; return toast('تعذّر الحفظ: ' + cloudMsg(error), 'bad'); }
    cloudState.recovery = false;
    const u = await cloudAfterAuth();
    if (!u) return;
    audit('تغيير كلمة المرور عبر رابط الإيميل', u.name);
    location.hash = '#/dashboard'; render();
    toast('✅ تم تغيير كلمة المرور', 'ok');
  };
}
// يُستدعى من render() — يرجع true إذا تولّى عرض الصفحة
function cloudRender(app, r) {
  if (!CLOUD) return false;
  if (cloudState.booting) { app.innerHTML = cloudLoadingView(); return true; }
  if (cloudState.offline && !cloudState.ready) { app.innerHTML = cloudOfflineView(); $('#cloudRetry').onclick = () => location.reload(); return true; }
  if (cloudState.recovery) { app.innerHTML = cloudNewPasswordView(); bindCloudNewPassword(); return true; }
  if (r === 'reset') { app.innerHTML = cloudResetView(); bindCloudReset(); return true; }
  if (!cloudState.ready && !cloudState.hasOwner) { app.innerHTML = cloudSetupView(); bindCloudSetup(); return true; }
  if (cloudState.ready && session && !me()) { cloudLogout(true); return true; }
  return false;
}

/* =========================================================
   الباركود — مطعم قتبان
   1) رمز لكل صنف + رسم باركود Code128 (بدون مكتبات)
   2) «امسح باركود»: الكاميرا من المتصفح على أي جوال — بدون اشتراك ولا حد للأجهزة
   3) «طباعة الباركود»: ليبلات على ورق استيكر A4 بأي طابعة عادية
   كل عملية (صرف/إضافة) تُسجَّل في سجل النشاطات باسم المستخدم كالمعتاد.
   ========================================================= */

/* ---------------- 1) رمز الصنف ---------------- */
// رمز الصنف: باركود المصنع إن رُبط بالصنف، وإلا رمز داخلي ثابت من رقم الصنف (لا يحتاج حفظ أي شيء)
const itemCode = it => String(it.barcode || ('Q' + it.id));
function itemByCode(code) {
  const c = String(code || '').trim(); if (!c) return null;
  const byBar = db.items.find(i => i.barcode && String(i.barcode) === c);
  if (byBar) return byBar;
  if (/^q/i.test(c)) return itemById(c.slice(1)) || db.items.find(i => ('q' + i.id).toLowerCase() === c.toLowerCase()) || null;
  return null;
}

// Code128 (مجموعة B) ← رسم SVG
const C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];
function code128Svg(text, { height = 40, color = '#000' } = {}) {
  const s = String(text).replace(/[^\x20-\x7e]/g, '');
  const codes = [104, ...[...s].map(ch => ch.charCodeAt(0) - 32)];
  let sum = 104; codes.slice(1).forEach((v, i) => sum += v * (i + 1));
  codes.push(sum % 103, 106);
  let x = 10, bars = ''; // 10 وحدات هامش هادئ
  for (const c of codes) {
    const p = C128[c];
    for (let k = 0; k < p.length; k++) { const w = +p[k]; if (k % 2 === 0) bars += `M${x} 0h${w}v${height}h-${w}z`; x += w; }
  }
  const W = x + 10;
  return `<svg class="bc-svg" viewBox="0 0 ${W} ${height}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><path d="${bars}" fill="${color}"/></svg>`;
}

/* ---------------- 2) المسح بالكاميرا ---------------- */
const ZXING_URL = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
let zxWait = null;
const loadZxing = () => zxWait = zxWait || new Promise((ok, bad) => {
  if (window.ZXing) return ok();
  const s = document.createElement('script'); s.src = ZXING_URL; s.onload = ok; s.onerror = () => { zxWait = null; bad(new Error('zxing')); }; document.head.appendChild(s);
});
const SC = { el: null, stream: null, raf: 0, timer: 0, busy: false, paused: false, detector: null, reader: null, canvas: null, last: '', lastAt: 0, torch: false };

function scanBeep() {
  try { navigator.vibrate && navigator.vibrate(60); } catch (e) { }
  try { const A = window.AudioContext || window.webkitAudioContext; const a = SC.ac || (SC.ac = new A()); const o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 1500; g.gain.setValueAtTime(.18, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .12); o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .13); } catch (e) { }
}
function scanStop() {
  clearTimeout(SC.timer); cancelAnimationFrame(SC.raf);
  if (SC.stream) SC.stream.getTracks().forEach(t => t.stop());
  SC.stream = null;
}
function scanClose() { scanStop(); SC.el?.remove(); SC.el = null; document.documentElement.classList.remove('scan-open'); }
function scanStatus(t, bad) { const s = SC.el && SC.el.querySelector('.sc-status'); if (s) { s.textContent = t; s.classList.toggle('bad', !!bad); } }

async function openScanner() {
  if (SC.el || !canScan()) return;
  SC.el = document.createElement('div'); SC.el.id = 'scanner';
  SC.el.innerHTML = `<div class="sc-top"><b>📷 امسح باركود الصنف</b><button type="button" class="sc-x" aria-label="إغلاق">✕</button></div>
    <div class="sc-cam"><video playsinline muted autoplay></video><div class="sc-frame"><i></i></div><div class="sc-status">جارٍ تشغيل الكاميرا…</div></div>
    <div class="sc-tools"><button type="button" class="btn btn-ghost btn-sm sc-torch" hidden>🔦 الإضاءة</button><button type="button" class="btn btn-ghost btn-sm sc-pick">📋 اختيار الصنف من القائمة</button></div>
    <div class="sc-card" hidden></div>`;
  document.body.appendChild(SC.el); document.documentElement.classList.add('scan-open');
  SC.el.querySelector('.sc-x').onclick = scanClose;
  SC.el.querySelector('.sc-pick').onclick = scanPickFromList;
  SC.paused = false; SC.last = '';
  const video = SC.el.querySelector('video');
  if (!navigator.mediaDevices?.getUserMedia) { scanStatus('هذا المتصفح لا يدعم الكاميرا — استخدم «اختيار الصنف من القائمة»', true); return; }
  try {
    SC.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch (e) {
    scanStatus(e && e.name === 'NotAllowedError' ? '⚠️ لم يُسمح باستخدام الكاميرا — اسمح للموقع بالكاميرا من إعدادات المتصفح ثم أعد المحاولة' : '⚠️ تعذّر تشغيل الكاميرا — ' + (e && e.message || ''), true); return;
  }
  if (!SC.el) { scanStop(); return; }
  video.srcObject = SC.stream; try { await video.play(); } catch (e) { }
  // زر الإضاءة (إن كان الجوال يدعمه)
  const track = SC.stream.getVideoTracks()[0], caps = track.getCapabilities ? track.getCapabilities() : {};
  if (caps.torch) { const b = SC.el.querySelector('.sc-torch'); b.hidden = false; b.onclick = () => { SC.torch = !SC.torch; track.applyConstraints({ advanced: [{ torch: SC.torch }] }).catch(() => { }); }; }
  // القارئ: المدمج في المتصفح إن وُجد (أسرع)، وإلا مكتبة ZXing
  SC.detector = null;
  if ('BarcodeDetector' in window) {
    try { const f = await BarcodeDetector.getSupportedFormats(); if (f && f.length) SC.detector = new BarcodeDetector({ formats: f.filter(x => ['code_128', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_39', 'itf', 'qr_code'].includes(x)) }); } catch (e) { SC.detector = null; }
  }
  if (!SC.detector) {
    try { await loadZxing(); } catch (e) { scanStatus('⚠️ تعذّر تحميل قارئ الباركود — تأكد من الإنترنت', true); return; }
    const Z = window.ZXing, hints = new Map();
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.CODE_128, Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E, Z.BarcodeFormat.CODE_39, Z.BarcodeFormat.ITF, Z.BarcodeFormat.QR_CODE]);
    hints.set(Z.DecodeHintType.TRY_HARDER, true);
    SC.reader = new Z.MultiFormatReader(); SC.reader.setHints(hints);
    SC.canvas = document.createElement('canvas');
  }
  scanStatus('وجّه الكاميرا على الباركود');
  scanLoop(video);
}
function scanLoop(video) {
  if (!SC.el) return;
  const next = () => { SC.timer = setTimeout(() => scanLoop(video), SC.detector ? 120 : 180); };
  if (SC.paused || SC.busy || video.readyState < 2) return next();
  SC.busy = true;
  (async () => {
    let text = '';
    try {
      if (SC.detector) { const r = await SC.detector.detect(video); if (r && r[0]) text = r[0].rawValue; }
      else {
        // نقرأ الجزء الأوسط من الصورة فقط (أسرع وأدق)
        const vw = video.videoWidth, vh = video.videoHeight, cw = Math.min(vw, 960), ch = Math.round(vh * .5 * cw / vw);
        const c = SC.canvas; c.width = cw; c.height = ch; const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(video, 0, vh * .25, vw, vh * .5, 0, 0, cw, ch);
        const Z = window.ZXing, bmp = new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c)));
        try { text = SC.reader.decode(bmp).getText(); } catch (e) { text = ''; }
      }
    } catch (e) { }
    SC.busy = false;
    if (text && !(text === SC.last && Date.now() - SC.lastAt < 2500)) { SC.last = text; SC.lastAt = Date.now(); scanBeep(); scanFound(text); }
    next();
  })();
}

// بطاقة الصنف بعد المسح
function scanFound(code) {
  const it = itemByCode(code);
  if (it) return scanShowItem(it);
  SC.paused = true;
  const card = SC.el.querySelector('.sc-card'); card.hidden = false;
  card.innerHTML = `<div class="sc-unknown"><b>❓ باركود غير مسجّل</b><div class="muted small" dir="ltr">${esc(code)}</div>
    <p class="small">هذا الباركود غير مربوط بأي صنف في النظام.</p>
    <div class="sc-acts">${can('edit') ? '<button type="button" class="btn btn-gold" id="scLink">🔗 ربطه بصنف</button>' : ''}<button type="button" class="btn btn-ghost" id="scAgain">📷 مسح مرة ثانية</button></div></div>`;
  card.querySelector('#scAgain').onclick = scanResume;
  card.querySelector('#scLink') && (card.querySelector('#scLink').onclick = () => scanLinkModal(code));
}
const scanWh = () => isStorekeeper() ? [myWarehouse()] : WH_KEYS;
function scanShowItem(it) {
  SC.paused = true;
  const wh = it.warehouse || 'restaurant', mine = scanWh().includes(wh);
  const card = SC.el.querySelector('.sc-card'); card.hidden = false;
  const sec = (sectionsOf(wh).find(s => s.id === it.section) || {}).name || 'بدون قسم';
  card.innerHTML = `<div class="sc-item">
      <div class="sc-name">${esc(it.name)}</div>
      <div class="sc-meta"><span>🏬 ${esc(WAREHOUSES[wh])}</span><span>🗂️ ${esc(sec)}</span></div>
      <div class="sc-qty"><b class="num">${fmtN(it.qty)}</b> <span>${esc(it.unit)}</span> ${typeof needBadge === 'function' ? needBadge(it) : ''}</div>
      ${it.min > 0 ? `<div class="muted small">حد الطلب: ${fmtN(it.min)} ${esc(it.unit)}</div>` : ''}
      ${mine ? '' : `<div class="notice small" style="margin-top:8px">هذا الصنف في ${esc(WAREHOUSES[wh])} — ليس من مخزنك</div>`}
      <div class="sc-acts">
        ${mine && can('edit') ? `<button type="button" class="btn btn-dark" id="scOut">➖ صرف</button>` : ''}
        ${mine && canReceive() ? `<button type="button" class="btn btn-gold" id="scIn">➕ إضافة كمية</button>` : ''}
        <button type="button" class="btn btn-ghost" id="scAgain">📷 مسح صنف آخر</button>
      </div></div>`;
  card.querySelector('#scAgain').onclick = scanResume;
  card.querySelector('#scOut') && (card.querySelector('#scOut').onclick = () => { outModal(wh, it.id); scanAfterModal(it); });
  card.querySelector('#scIn') && (card.querySelector('#scIn').onclick = () => {
    addGoodsModal(wh); const n = $('#agName'); if (n) { n.value = it.name; n.dispatchEvent(new Event('input', { bubbles: true })); n.blur(); } setTimeout(() => $('#modal [name=qty]')?.focus(), 50); scanAfterModal(it);
  });
}
// بعد إغلاق نافذة الصرف/الإضافة: نحدّث بطاقة الصنف بالكمية الجديدة
function scanAfterModal(it) {
  const m = $('#modal'); const prev = m.onclose;
  m.onclose = (...a) => { try { prev && prev.apply(m, a); } catch (e) { } m.onclose = prev; if (SC.el) scanShowItem(itemById(it.id) || it); };
}
function scanResume() { if (!SC.el) return; const c = SC.el.querySelector('.sc-card'); c.hidden = true; c.innerHTML = ''; SC.last = ''; SC.paused = false; scanStatus('وجّه الكاميرا على الباركود'); }
// بديل بدون كاميرا: اختيار من القائمة (بدون كتابة)
function scanPickFromList() {
  const its = scanWh().flatMap(w => itemsOf(w));
  openModal({
    title: '📋 اختيار صنف', submit: 'عرض الصنف',
    body: `<div class="field"><label>الصنف</label><select class="input" name="id" required><option value="">اختر الصنف...</option>${scanWh().map(w => `<optgroup label="${esc(WAREHOUSES[w])}">${itemsOf(w).map(i => opt(i.id, `${i.name} — ${fmtN(i.qty)} ${i.unit}`, '')).join('')}</optgroup>`).join('')}</select></div>`,
    onSubmit(f) { const it = itemById(f.id); if (!it) { toast('اختر الصنف', 'bad'); return false; } setTimeout(() => scanShowItem(it), 0); },
  });
  if (!its.length) toast('لا توجد أصناف', 'bad');
}
// ربط باركود المصنع (مثل باركود علبة الكاتشب) بصنف موجود
function scanLinkModal(code) {
  openModal({
    title: '🔗 ربط الباركود بصنف', submit: 'ربط',
    body: `<p class="small muted" style="margin-top:0">الباركود: <b dir="ltr">${esc(code)}</b> — بعد الربط، أي مسح لهذا الباركود يفتح الصنف مباشرة.</p>
      <div class="field"><label>الصنف</label><select class="input" name="id" required><option value="">اختر الصنف...</option>${scanWh().map(w => `<optgroup label="${esc(WAREHOUSES[w])}">${itemsOf(w).map(i => opt(i.id, `${i.name} — ${fmtN(i.qty)} ${i.unit}${i.barcode ? ' (له باركود)' : ''}`, '')).join('')}</optgroup>`).join('')}</select></div>`,
    onSubmit(f) {
      const it = itemById(f.id); if (!it) { toast('اختر الصنف', 'bad'); return false; }
      const other = db.items.find(i => i.barcode === code && i.id !== it.id);
      if (other) { toast(`هذا الباركود مربوط بالفعل بـ «${other.name}»`, 'bad'); return false; }
      const old = it.barcode || ''; it.barcode = code;
      audit('ربط باركود بصنف', `${it.name} — ${WAREHOUSES[it.warehouse || 'restaurant']}`, old, code);
      toast(`✅ تم ربط الباركود بـ «${it.name}»`, 'ok');
      setTimeout(() => scanShowItem(it), 0);
    },
  });
}

/* ---------------- 3) طباعة الليبلات على A4 ---------------- */
// مقاسات ورق الاستيكر الشائعة (بالمليمتر): أعمدة × صفوف، عرض/ارتفاع الليبل، الهامش العلوي/الجانبي، والمسافة بين الليبلات
const LABEL_SHEETS = [
  { id: '21', name: '21 ليبل (3×7) — 70×42.3 مم — بدون هوامش', cols: 3, rows: 7, w: 70, h: 42.3, top: 0.2, left: 0, gx: 0, gy: 0 },
  { id: '24', name: '24 ليبل (3×8) — 70×37 مم', cols: 3, rows: 8, w: 70, h: 37, top: 0.5, left: 0, gx: 0, gy: 0 },
  { id: '40', name: '40 ليبل (4×10) — 52.5×29.7 مم', cols: 4, rows: 10, w: 52.5, h: 29.7, top: 0, left: 0, gx: 0, gy: 0 },
  { id: '65', name: '65 ليبل (5×13) — 38.1×21.2 مم', cols: 5, rows: 13, w: 38.1, h: 21.2, top: 10.7, left: 4.7, gx: 2.5, gy: 0 },
  { id: '14', name: '14 ليبل (2×7) — 99.1×38.1 مم', cols: 2, rows: 7, w: 99.1, h: 38.1, top: 15.1, left: 4.7, gx: 2.5, gy: 0 },
  { id: '21b', name: '21 ليبل (3×7) — 63.5×38.1 مم — بهوامش', cols: 3, rows: 7, w: 63.5, h: 38.1, top: 15.1, left: 7.2, gx: 2.5, gy: 0 },
];
let LB = null;
function lbState() {
  if (LB) return LB;
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('qatban_labels') || '{}'); } catch (e) { }
  LB = { sheet: saved.sheet || '21', dx: +saved.dx || 0, dy: +saved.dy || 0, wh: isStorekeeper() ? myWarehouse() : 'badr', sec: '', skip: 0, showQty: false, picks: {} };
  return LB;
}
const lbSave = () => { try { localStorage.setItem('qatban_labels', JSON.stringify({ sheet: LB.sheet, dx: LB.dx, dy: LB.dy })); } catch (e) { } };
function labelHtml(it, sh) {
  const wh = it.warehouse || 'restaurant', small = sh.h < 25;
  return `<div class="lb-in${small ? ' sm' : ''}"><div class="lb-name">${esc(it.name)}</div>${code128Svg(itemCode(it), { height: 40 })}<div class="lb-code" dir="ltr">${esc(itemCode(it))}${small ? '' : ` · ${esc(it.unit)}`}</div></div>`;
}
function labelSheetsHtml(list, sh, skip, dx, dy) {
  const per = sh.cols * sh.rows, cells = [...Array(skip).fill(null), ...list], pages = [];
  for (let p = 0; p < cells.length; p += per) pages.push(cells.slice(p, p + per));
  return pages.map(pg => `<div class="lb-page">${pg.map((it, k) => {
    if (!it) return '';
    const c = k % sh.cols, r = Math.floor(k / sh.cols);
    // ترتيب الليبلات من اليمين لليسار (عربي)
    const x = sh.left + (sh.cols - 1 - c) * (sh.w + sh.gx) + dx, y = sh.top + r * (sh.h + sh.gy) + dy;
    return `<div class="lb" style="left:${x}mm;top:${y}mm;width:${sh.w}mm;height:${sh.h}mm">${labelHtml(it, sh)}</div>`;
  }).join('')}</div>`).join('');
}
const labelsView = {
  html() {
    const s = lbState(), sh = LABEL_SHEETS.find(x => x.id === s.sheet) || LABEL_SHEETS[0];
    const whs = isStorekeeper() ? [myWarehouse()] : WH_KEYS; if (!whs.includes(s.wh)) s.wh = whs[0];
    const secs = sectionsOf(s.wh), its = s.sec ? itemsOfSec(s.wh, s.sec) : itemsOf(s.wh);
    const total = Object.entries(s.picks).reduce((a, [id, n]) => a + (itemById(id) ? n : 0), 0);
    const per = sh.cols * sh.rows, pages = Math.ceil((total + s.skip) / per) || 0;
    return `<section class="panel">
      <h2><span>🏷️ طباعة الباركود (ليبلات)</span><span class="actions"><button class="btn btn-gold" id="lbPrint" ${total ? '' : 'disabled'}>🖨️ طباعة ${total ? `(${total} ليبل — ${pages} ورقة)` : ''}</button></span></h2>
      <p class="hint">اختر الأصناف وعدد الليبلات، ثم اضغط «طباعة». في نافذة الطباعة اختر: الحجم <b>A4</b>، المقياس <b>100% (الحجم الفعلي)</b>، وبدون هوامش أو رؤوس صفحات.</p>
      <div class="lb-opts">
        <div class="field"><label>مقاس ورق الاستيكر</label><select class="input" id="lbSheet">${LABEL_SHEETS.map(x => opt(x.id, x.name, s.sheet)).join('')}</select></div>
        <div class="field"><label>ابدأ من ليبل رقم <span class="muted small">(لو الورقة مستخدمة جزئياً)</span></label><select class="input" id="lbSkip">${Array.from({ length: per }, (_, k) => opt(String(k), String(k + 1), String(s.skip))).join('')}</select></div>
        <div class="field"><label>ضبط الطباعة <span class="muted small">(لو الطباعة مزاحة)</span></label><div class="lb-adj">
          <label>يمين/يسار <select class="input input-sm" id="lbDx">${[-4, -3, -2, -1.5, -1, -.5, 0, .5, 1, 1.5, 2, 3, 4].map(v => opt(String(v), (v > 0 ? '+' : '') + v + ' مم', String(s.dx))).join('')}</select></label>
          <label>أعلى/أسفل <select class="input input-sm" id="lbDy">${[-4, -3, -2, -1.5, -1, -.5, 0, .5, 1, 1.5, 2, 3, 4].map(v => opt(String(v), (v > 0 ? '+' : '') + v + ' مم', String(s.dy))).join('')}</select></label></div></div>
      </div>
      ${whs.length > 1 ? `<div class="seg-tabs no-print">${whs.map(w => `<button class="seg ${w === s.wh ? 'on' : ''}" data-lbwh="${w}">${esc(WAREHOUSES[w])}</button>`).join('')}</div>` : ''}
      <div class="lb-bar"><select class="input" id="lbSec" style="max-width:300px"><option value="">🗂️ كل الأقسام (${itemsOf(s.wh).length})</option>${secs.map(x => opt(x.id, `🗂️ ${x.name} (${itemsOfSec(s.wh, x.id).length})`, s.sec)).join('')}</select>
        <button class="btn btn-ghost btn-sm" id="lbAll">✔️ تحديد الظاهر (ليبل لكل صنف)</button><button class="btn btn-ghost btn-sm" id="lbNone">✖️ إلغاء الكل</button></div>
      ${its.length ? `<div class="tbl-wrap"><table class="tbl lb-tbl numbered"><thead><tr><th style="width:40px"></th><th>الصنف</th><th>الوحدة</th><th>الرمز</th><th>عدد الليبلات</th></tr></thead><tbody>
        ${its.map(i => { const n = s.picks[i.id] || 0; return `<tr class="${n ? 'on' : ''}"><td><input type="checkbox" class="lb-chk" data-id="${i.id}" ${n ? 'checked' : ''}></td><td><b>${esc(i.name)}</b></td><td>${esc(i.unit)}</td><td class="num small" dir="ltr">${esc(itemCode(i))}</td>
          <td><select class="input input-sm lb-n" data-id="${i.id}">${[0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 24, 30].map(v => opt(String(v), v ? String(v) : '—', String(n))).join('')}</select></td></tr>`; }).join('')}
      </tbody></table></div>` : '<div class="empty">لا توجد أصناف</div>'}
      <h2 class="sub"><span>👁️ معاينة أول ورقة</span></h2>
      <div class="lb-preview">${total ? labelSheetsHtml(lbList(s).slice(0, Math.max(0, per - s.skip)), sh, s.skip, 0, 0) : '<div class="empty">اختر أصنافاً لتظهر المعاينة</div>'}</div>
    </section>`;
  },
  bind() {
    const s = lbState();
    const keep = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
    $('#lbSheet').onchange = e => { s.sheet = e.target.value; s.skip = 0; lbSave(); keep(); };
    $('#lbSkip').onchange = e => { s.skip = +e.target.value; keep(); };
    $('#lbDx').onchange = e => { s.dx = +e.target.value; lbSave(); };
    $('#lbDy').onchange = e => { s.dy = +e.target.value; lbSave(); };
    $('#lbSec').onchange = e => { s.sec = e.target.value; keep(); };
    $$('[data-lbwh]').forEach(b => b.onclick = () => { s.wh = b.dataset.lbwh; s.sec = ''; keep(); });
    $$('.lb-chk').forEach(c => c.onchange = () => { if (c.checked) s.picks[c.dataset.id] = s.picks[c.dataset.id] || 1; else delete s.picks[c.dataset.id]; keep(); });
    $$('.lb-n').forEach(c => c.onchange = () => { const n = +c.value; if (n) s.picks[c.dataset.id] = n; else delete s.picks[c.dataset.id]; keep(); });
    $('#lbAll').onclick = () => { (s.sec ? itemsOfSec(s.wh, s.sec) : itemsOf(s.wh)).forEach(i => { s.picks[i.id] = s.picks[i.id] || 1; }); keep(); };
    $('#lbNone').onclick = () => { s.picks = {}; keep(); };
    $('#lbPrint').onclick = () => printLabels();
  },
};
function lbList(s) {
  const out = [];
  // بترتيب الأقسام ثم الاسم
  WH_KEYS.forEach(w => itemsOf(w).forEach(i => { const n = s.picks[i.id] || 0; for (let k = 0; k < n; k++) out.push(i); }));
  return out;
}
function printLabels() {
  const s = lbState(), sh = LABEL_SHEETS.find(x => x.id === s.sheet) || LABEL_SHEETS[0], list = lbList(s);
  if (!list.length) return toast('اختر أصنافاً للطباعة', 'bad');
  let host = document.getElementById('labelSheets'); if (!host) { host = document.createElement('div'); host.id = 'labelSheets'; document.body.appendChild(host); }
  host.innerHTML = labelSheetsHtml(list, sh, s.skip, s.dx, s.dy);
  const pg = document.createElement('style'); pg.id = 'lbPage'; pg.textContent = '@page{size:A4 portrait;margin:0}'; document.head.appendChild(pg);
  document.documentElement.classList.add('printing-labels');
  const done = () => { document.documentElement.classList.remove('printing-labels'); pg.remove(); host.innerHTML = ''; removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  audit('طباعة ليبلات باركود', `${list.length} ليبل`, '', list.length);
  setTimeout(() => { window.print(); setTimeout(() => { if (document.documentElement.classList.contains('printing-labels') && !matchMedia('print').matches) done(); }, 1500); }, 60);
}




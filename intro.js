/* =========================================================
   مقدمة نظام مخزن قتبان — الإصدار الثاني (≈ 8.8 ثوانٍ، كل مرة يُفتح فيها النظام)
   1) ظلام + شبكة مخطط هندسي تظهر ببطء مع همهمة منخفضة
   2) تُبنى رفوف المخزن بخطوط ذهبية (صوت معدن)
   3) تنزل الكراتين على الرفوف واحدة واحدة (دقّات) والعداد يعبّي حتى 100%
   4) خط ماسح ضوئي يمرّ على الرفوف ← «تم الجرد ✓» (صوت باركود)
   5) الكراتين تنسحب للمركز وتنضغط ← وميض ← يظهر الشعار بحلقة ذهبية وشرر
   6) الاسم + أقسام النظام ← صفحة الدخول
   الصوت مُولَّد داخل المتصفح (بدون ملفات صوتية). النسخة الأولى محفوظة في intro-v1.js
   ========================================================= */
(function () {
  const q = new URLSearchParams(location.search);
  // تظهر كل مرة يُفتح فيها النظام. لا تظهر فقط: بعد زر «تحديث»، أو رابط تغيير كلمة المرور، أو النسخة المحلية
  if (!q.has('intro') && (q.has('u') || q.has('rt') || q.has('local') || q.has('nointro'))) return;
  const reduce = matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // التوقيتات (بالمللي ثانية)
  const T = { grid: 150, posts: 550, beams: 950, boxes: 1650, step: 95, drop: 520, scan: 3850, scanDur: 1000,
    conv: 5250, impact: 6050, text: 6550, chips: 7050, end: 8800 };

  const css = `
  #qIntro{position:fixed;inset:0;z-index:99999;background:radial-gradient(ellipse at 50% 45%,#15130f 0%,#0a0908 55%,#000 100%);overflow:hidden;font-family:Cairo,system-ui,sans-serif;color:#E6C55A;transition:opacity .9s ease;-webkit-tap-highlight-color:transparent;user-select:none;direction:rtl}
  #qIntro.out{opacity:0;pointer-events:none}
  #qIntro canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}
  #qIntro .qi-grid{position:absolute;inset:-2px;opacity:0;pointer-events:none;
    background-image:linear-gradient(rgba(230,197,90,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(230,197,90,.07) 1px,transparent 1px),linear-gradient(rgba(230,197,90,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(230,197,90,.035) 1px,transparent 1px);
    background-size:80px 80px,80px 80px,16px 16px,16px 16px;background-position:center;
    -webkit-mask:radial-gradient(ellipse at center,#000 15%,transparent 70%);mask:radial-gradient(ellipse at center,#000 15%,transparent 70%)}
  #qIntro .qi-world{position:absolute;inset:0;display:grid;place-items:center}
  #qIntro .qi-scene{grid-area:1/1;display:flex;flex-direction:column;align-items:center;gap:clamp(12px,2.5vh,22px);width:min(88vw,580px)}
  #qIntro .qi-hud{width:100%;display:flex;align-items:baseline;justify-content:space-between;gap:10px;opacity:0;font-size:clamp(12px,3.2vw,14px);color:#8f856b;letter-spacing:.5px}
  #qIntro .qi-hud b{font-size:clamp(15px,4vw,19px);color:#E6C55A;font-variant-numeric:tabular-nums;min-width:4ch;text-align:left;direction:ltr}
  #qIntro .qi-hud .lbl{transition:color .3s}
  #qIntro .qi-hud.ok .lbl{color:#9fd49a}
  #qIntro .qi-bar{width:100%;height:3px;background:rgba(230,197,90,.12);border-radius:3px;overflow:hidden;opacity:0;margin-top:-6px}
  #qIntro .qi-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#A9831A,#F5DC86);box-shadow:0 0 10px rgba(245,220,134,.6);transition:width .25s ease-out;margin-inline-start:auto}
  #qIntro .qi-stage{position:relative;width:100%;aspect-ratio:1.62}
  #qIntro .qi-post,#qIntro .qi-beam{position:absolute;background:linear-gradient(180deg,#F5DC86,#C9A227 45%,#7d6114);border-radius:2px;box-shadow:0 0 12px rgba(230,197,90,.35)}
  #qIntro .qi-post{top:3%;bottom:4%;width:1.3%;transform-origin:50% 100%;transform:scaleY(0)}
  #qIntro .qi-beam{left:3.5%;right:3.5%;height:2%;transform:scaleX(0)}
  #qIntro .qi-beam::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 22px,rgba(0,0,0,.35) 22px 24px);border-radius:inherit}
  #qIntro .qi-box{position:absolute;border-radius:3px;transform-origin:50% 100%;opacity:0;will-change:transform,opacity;
    background:linear-gradient(160deg,var(--c1),var(--c2));box-shadow:inset 0 -3px 0 rgba(0,0,0,.25),inset 0 1px 0 rgba(255,235,190,.25),0 2px 6px rgba(0,0,0,.5)}
  #qIntro .qi-box::before{content:"";position:absolute;top:0;left:42%;width:16%;height:38%;background:rgba(255,236,190,.22);border-radius:0 0 2px 2px}
  #qIntro .qi-box::after{content:"";position:absolute;right:9%;bottom:12%;width:34%;height:20%;border-radius:1px;
    background:repeating-linear-gradient(90deg,#2a241a 0 1px,transparent 1px 2.5px,#2a241a 2.5px 3px,transparent 3px 4.5px) 2px 2px/calc(100% - 4px) calc(100% - 4px) no-repeat,#efe4cb}
  #qIntro .qi-scan{position:absolute;left:1%;right:1%;top:0;height:2px;opacity:0;pointer-events:none;background:#F5DC86;
    box-shadow:0 0 8px 2px rgba(245,220,134,.8),0 0 30px 6px rgba(230,197,90,.35)}
  #qIntro .qi-scan::after{content:"";position:absolute;left:0;right:0;bottom:2px;height:46px;background:linear-gradient(0deg,rgba(245,220,134,.18),transparent)}
  #qIntro .qi-brand{grid-area:1/1;display:flex;flex-direction:column;align-items:center;pointer-events:none;transform:translateY(-2vh)}
  #qIntro .qi-logo{position:relative;width:min(42vw,200px);aspect-ratio:1;opacity:0;will-change:transform,opacity}
  #qIntro .qi-logo img{width:100%;height:100%;display:block;border-radius:50%;position:relative;z-index:1}
  #qIntro .qi-logo svg{position:absolute;inset:-12%;width:124%;height:124%;overflow:visible}
  #qIntro .qi-logo .ring{fill:none;stroke:#E6C55A;stroke-width:1.1;stroke-linecap:round;stroke-dasharray:302;stroke-dashoffset:302;filter:drop-shadow(0 0 3px rgba(245,220,134,.8))}
  #qIntro .qi-logo .ticks{fill:none;stroke:rgba(230,197,90,.45);stroke-width:2.2;stroke-dasharray:.6 4.6;opacity:0;transform-origin:50px 50px;animation:qiSpin 14s linear infinite}
  #qIntro .qi-glow{position:absolute;inset:-55%;border-radius:50%;background:radial-gradient(circle,rgba(230,197,90,.28),rgba(230,197,90,.06) 45%,transparent 68%);opacity:0}
  #qIntro .qi-title{margin-top:clamp(18px,3.5vh,30px);text-align:center;opacity:0;transform:translateY(14px)}
  #qIntro .qi-title b{display:block;font-size:clamp(30px,7.5vw,46px);font-weight:800;line-height:1.25;letter-spacing:1px;background:linear-gradient(90deg,#A9831A,#F5DC86,#C9A227,#F5DC86,#A9831A);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:qiShine 2.6s linear infinite}
  #qIntro .qi-title span{display:inline-flex;align-items:center;gap:10px;margin-top:2px;font-size:clamp(13px,3.6vw,17px);color:#cdb77a;letter-spacing:.5px}
  #qIntro .qi-title span::before,#qIntro .qi-title span::after{content:"";width:28px;height:1px;background:linear-gradient(90deg,transparent,#8f7a3e)}
  #qIntro .qi-title span::after{transform:scaleX(-1)}
  #qIntro .qi-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:clamp(14px,2.6vh,22px);max-width:92vw}
  #qIntro .qi-chips i{font-style:normal;font-size:clamp(11.5px,3vw,13px);color:#d9c58a;padding:5px 12px;border:1px solid rgba(230,197,90,.28);border-radius:999px;background:rgba(230,197,90,.06);opacity:0}
  #qIntro .qi-flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 46%,#fff6dc,rgba(245,220,134,.5) 30%,transparent 70%);opacity:0;pointer-events:none;z-index:4}
  #qIntro .qi-skip{position:absolute;bottom:18px;inset-inline-start:18px;z-index:6;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);color:#bdb39a;font:inherit;font-size:13px;padding:6px 14px;border-radius:999px;cursor:pointer;opacity:0;transition:opacity .6s}
  #qIntro.run .qi-skip{opacity:.7}
  #qIntro .qi-gate{position:absolute;inset:0;display:grid;place-items:center;cursor:pointer;background:#000;z-index:7;transition:opacity .5s}
  #qIntro .qi-gate.hide{opacity:0;pointer-events:none}
  #qIntro .qi-gate div{display:flex;flex-direction:column;align-items:center;gap:14px;font-size:15px;font-weight:600;color:#8f856b;letter-spacing:1px;animation:qiBlink 1.8s ease-in-out infinite}
  #qIntro .qi-gate img{width:54px;height:54px;border-radius:50%;filter:grayscale(1) brightness(.5)}
  @keyframes qiShine{to{background-position:-200% 0}}
  @keyframes qiBlink{0%,100%{opacity:.35}50%{opacity:.9}}
  @keyframes qiSpin{to{transform:rotate(360deg)}}
  @keyframes qiShake{0%{transform:translate(0,0)}12%{transform:translate(-10px,7px)}24%{transform:translate(9px,-7px)}36%{transform:translate(-7px,4px)}50%{transform:translate(5px,-3px)}66%{transform:translate(-3px,2px)}82%{transform:translate(1px,-1px)}100%{transform:translate(0,0)}}
  #qIntro.shake .qi-world{animation:qiShake .6s cubic-bezier(.36,.07,.19,.97)}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------------- تخطيط الرفوف والكراتين (بالنسبة المئوية من مساحة الرف) ---------------- */
  const BEAMS = [32, 64, 94];               // مكان كل رف من الأعلى
  const ROWS = [                            // [عرض، ارتفاع] لكل كرتون — من الرف السفلي للأعلى
    [[14, 25], [11, 18], [13, 23], [10, 15], [14, 25], [11, 19]],
    [[12, 21], [13, 25], [10, 16], [12, 22], [11, 17], [13, 24]],
    [[11, 18], [13, 22], [12, 20], [10, 14], [13, 23], [12, 19]],
  ];
  const TONES = [['#c49a5a', '#8d6533'], ['#b38548', '#7a5427'], ['#d0a868', '#9a7240']];
  let boxesHTML = '', order = 0;
  ROWS.forEach((row, r) => {
    const beamTop = BEAMS[2 - r], sum = row.reduce((a, b) => a + b[0], 0), gap = (88 - sum) / (row.length + 1);
    let x = 6 + gap;
    row.forEach(([w, h], i) => {
      const [c1, c2] = TONES[(i + r) % 3];
      boxesHTML += `<div class="qi-box" data-o="${order++}" style="left:${x.toFixed(2)}%;bottom:${(100 - beamTop).toFixed(2)}%;width:${w}%;height:${h}%;--c1:${c1};--c2:${c2}"></div>`;
      x += w + gap;
    });
  });
  const NBOX = order;

  const LOGO = 'icon-512.png';
  const el = document.createElement('div'); el.id = 'qIntro';
  el.innerHTML = `<div class="qi-grid"></div>
    <div class="qi-world">
      <div class="qi-scene">
        <div class="qi-hud"><span class="lbl">جارٍ تجهيز المخزن…</span><b class="pct">0%</b></div>
        <div class="qi-bar"><i></i></div>
        <div class="qi-stage">
          <div class="qi-post" style="left:3.5%"></div><div class="qi-post" style="right:3.5%"></div>
          ${BEAMS.map(t => `<div class="qi-beam" style="top:${t}%"></div>`).join('')}
          ${boxesHTML}
          <div class="qi-scan"></div>
        </div>
      </div>
      <div class="qi-brand">
        <div class="qi-logo"><div class="qi-glow"></div><img src="${LOGO}" alt="قتبان">
          <svg viewBox="0 0 100 100"><circle class="ticks" cx="50" cy="50" r="49"/><circle class="ring" cx="50" cy="50" r="48" transform="rotate(-90 50 50)"/></svg></div>
        <div class="qi-title"><b>مخزن قتبان</b><span>نظام إدارة المخزن</span></div>
        <div class="qi-chips"><i>المخزون</i><i>الصرف اليومي</i><i>الجرد</i><i>الموردين</i><i>لوحة التحكم</i></div>
      </div>
    </div>
    <canvas></canvas>
    <div class="qi-flash"></div>
    <button class="qi-skip" type="button">تخطي ›</button>`;
  (document.body || document.documentElement).appendChild(el);
  const $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];
  const grid = $('.qi-grid'), hud = $('.qi-hud'), pct = $('.pct'), bar = $('.qi-bar'), barFill = $('.qi-bar i'), stage = $('.qi-stage'),
    scan = $('.qi-scan'), logo = $('.qi-logo'), glow = $('.qi-glow'), ring = $('.ring'), ticks = $('.ticks'), title = $('.qi-title'), flash = $('.qi-flash');
  const posts = $$('.qi-post'), beams = $$('.qi-beam'), boxes = $$('.qi-box'), chips = $$('.qi-chips i');
  const cv = $('canvas'), cx = cv.getContext('2d');

  /* ---------------- الصوت (Web Audio) ---------------- */
  let ac = null, master = null, verb = null;
  function audioInit() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = ac || new AC();
      if (!master) {
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
        master = ac.createGain(); master.gain.value = .85; master.connect(comp); comp.connect(ac.destination);
        verb = ac.createConvolver(); const len = ac.sampleRate * 2.8, ir = ac.createBuffer(2, len, ac.sampleRate);
        for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
        verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .45; verb.connect(vg); vg.connect(master);
      }
      return ac;
    } catch (e) { return null; }
  }
  const bufs = {};
  function noiseBuf(sec, brown) {
    const key = sec + (brown ? 'b' : 'w'); if (bufs[key]) return bufs[key];
    const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    let last = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return (bufs[key] = b);
  }
  function env(g, t, pts) { g.gain.setValueAtTime(0.0001, t); for (const [dt, v, lin] of pts) lin ? g.gain.linearRampToValueAtTime(v, t + dt) : g.gain.exponentialRampToValueAtTime(Math.max(v, .0001), t + dt); }
  const out = (node, wet, pan) => {
    let n = node; if (pan !== undefined && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; node.connect(p); n = p; }
    n.connect(master); if (wet) n.connect(verb);
  };
  function tone(t, type, f0, f1, dur, peak, wet, pan, atk = .005) {
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain(); env(g, t, [[atk, peak, 1], [dur, .0001]]); o.connect(g); out(g, wet, pan); o.start(t); o.stop(t + dur + .05);
  }
  function noise(t, dur, ftype, fq0, fq1, Q, peak, wet, pan, atk = .005, brown) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf(Math.ceil(dur + .2), brown); const f = ac.createBiquadFilter(); f.type = ftype; f.Q.value = Q;
    f.frequency.setValueAtTime(fq0, t); if (fq1 !== fq0) f.frequency.exponentialRampToValueAtTime(fq1, t + dur);
    const g = ac.createGain(); env(g, t, [[atk, peak, 1], [dur, .0001]]); s.connect(f); f.connect(g); out(g, wet, pan); s.start(t); s.stop(t + dur + .05);
  }
  function playSound() {
    if (!ac || ac.state !== 'running') return;
    const t0 = ac.currentTime + .05, S = ms => t0 + ms / 1000;
    // 1) همهمة منخفضة مستمرة تكبر حتى لحظة الشعار
    { const o = ac.createOscillator(), o2 = ac.createOscillator(); o.type = 'sine'; o2.type = 'sine'; o.frequency.value = 55; o2.frequency.value = 82.5;
      const g = ac.createGain(); env(g, S(T.grid), [[1.5, .16, 1], [(T.conv - T.grid) / 1000, .26, 1], [(T.impact - T.grid) / 1000, .32, 1], [(T.impact - T.grid) / 1000 + .15, .0001]]);
      o.connect(g); o2.connect(g); out(g); o.start(S(T.grid)); o2.start(S(T.grid)); o.stop(S(T.impact + 300)); o2.stop(S(T.impact + 300)); }
    noise(S(T.grid), (T.impact - T.grid) / 1000, 'lowpass', 180, 420, .7, .22, false, undefined, 1.2, true);
    // 2) بناء الرفوف: طرقات معدنية
    [[T.posts, -.6], [T.posts + 120, .6], [T.beams + 250, 0], [T.beams + 400, 0], [T.beams + 550, 0]].forEach(([ms, pan], i) => {
      const t = S(ms + 380);
      noise(t, .18, 'bandpass', 2600 + i * 200, 2600 + i * 200, 9, .35, true, pan, .002);
      tone(t, 'triangle', 620 + i * 45, 600 + i * 45, .55, .09, true, pan, .002);
      tone(t, 'sine', 140, 90, .2, .25, false, pan, .002);
    });
    // 3) الكراتين: دقّة لكل كرتون عند ملامسة الرف
    for (let k = 0; k < NBOX; k++) {
      const t = S(T.boxes + k * T.step + T.drop * .7), pan = ((k % 6) / 5 - .5) * -1.2;
      tone(t, 'sine', 170 - (k % 3) * 15, 55, .16, .5, false, pan, .002);
      noise(t, .09, 'lowpass', 1400, 300, .8, .28, false, pan, .002);
    }
    // 4) الماسح: نغمة تكتسح + نقرة لكل رف + بيب الباركود النهائي
    noise(S(T.scan), T.scanDur / 1000, 'bandpass', 900, 3600, 3, .07, true, undefined, .1);
    tone(S(T.scan), 'sine', 900, 1800, T.scanDur / 1000, .03, true, undefined, .1);
    BEAMS.forEach(b => tone(S(T.scan + T.scanDur * b / 100 - 60), 'square', 2400, 2400, .04, .05, false));
    tone(S(T.scan + T.scanDur + 30), 'square', 1568, 1568, .09, .09, true);
    tone(S(T.scan + T.scanDur + 150), 'square', 2093, 2093, .14, .09, true);
    // 5) الانسحاب للمركز: ووش صاعد + صاعد نغمي
    noise(S(T.conv), (T.impact - T.conv) / 1000, 'bandpass', 300, 4200, 1.2, .3, true, undefined, .6);
    { const t = S(T.conv - 200), dur = (T.impact - T.conv + 200) / 1000, o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(440, t + dur);
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3000, t + dur);
      const g = ac.createGain(); env(g, t, [[dur - .04, .07, 1], [dur, .0001]]); o.connect(f); f.connect(g); out(g, true); o.start(t); o.stop(t + dur + .05); }
    // 6) الشعار: ضربة عميقة + انفجار ناعم + وتر ذهبي يرنّ
    const I = S(T.impact);
    tone(I, 'sine', 110, 32, 1.8, 1.1, true, undefined, .006);
    noise(I, 1.1, 'lowpass', 5000, 220, .7, .8, true, undefined, .003);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      tone(I + .03 + i * .045, 'sine', f, f, 3.2, .085 - i * .008, true, (i - 2) * .3, .02);
      tone(I + .03 + i * .045, 'triangle', f * 2, f * 2, 1.4, .018, true, (i - 2) * .3, .02);
    });
    // 7) ظهور أقسام النظام: نقرات خفيفة + ووش الخروج
    chips.forEach((_, i) => tone(S(T.chips + i * 110), 'sine', 1760 + i * 220, 1760 + i * 220, .25, .035, true, (i - 2) * .35, .003));
    noise(S(T.end - 250), .9, 'bandpass', 2200, 350, .9, .12, true, undefined, .25);
  }

  /* ---------------- الشرر (Canvas) ---------------- */
  let W = 0, H = 0, DPR = Math.min(2, window.devicePixelRatio || 1), parts = [], waves = [], raf = 0, last = 0;
  const size = () => { W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0); };
  size(); addEventListener('resize', size);
  const rnd = (a, b) => a + Math.random() * (b - a);
  function burst() {
    const r = logo.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, R = r.width / 2;
    for (let i = 0; i < 140; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(3, 13);
      parts.push({ k: 'spark', x: x + Math.cos(a) * R * .7, y: y + Math.sin(a) * R * .7, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(.6, 1.5), t: 0, w: rnd(.8, 2), h: rnd(40, 55) }); }
    for (let i = 0; i < 70; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(.5, 3);
      parts.push({ k: 'mote', x: x + Math.cos(a) * R * rnd(.6, 1.4), y: y + Math.sin(a) * R * rnd(.6, 1.4), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - .4, life: rnd(1.5, 3), t: 0, r: rnd(.6, 1.8), h: rnd(42, 52) }); }
    waves.push({ x, y, r: R * .9, t: 0, life: .9, R: Math.max(W, H) * .55 }, { x, y, r: R * .9, t: -.12, life: 1.1, R: Math.max(W, H) * .38 });
  }
  function frame(ts) {
    const dt = Math.min(.05, (ts - (last || ts)) / 1000); last = ts;
    cx.clearRect(0, 0, W, H);
    waves = waves.filter(w => (w.t += dt) < w.life);
    for (const w of waves) { if (w.t < 0) continue; const k = w.t / w.life, e = 1 - Math.pow(1 - k, 3);
      cx.strokeStyle = `rgba(245,220,134,${(1 - k) * .55})`; cx.lineWidth = 2.5 * (1 - k) + .5; cx.beginPath(); cx.arc(w.x, w.y, w.r + (w.R - w.r) * e, 0, Math.PI * 2); cx.stroke(); }
    parts = parts.filter(p => (p.t += dt) < p.life);
    cx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const k = 1 - p.t / p.life;
      if (p.k === 'spark') {
        p.vx *= .94; p.vy = p.vy * .94 + .12; const x0 = p.x; const y0 = p.y; p.x += p.vx; p.y += p.vy;
        cx.strokeStyle = `hsla(${p.h},90%,${60 + k * 25}%,${k})`; cx.lineWidth = p.w; cx.beginPath(); cx.moveTo(x0 - p.vx * 1.5, y0 - p.vy * 1.5); cx.lineTo(p.x, p.y); cx.stroke();
      } else {
        p.vx *= .97; p.vy *= .97; p.x += p.vx; p.y += p.vy;
        cx.fillStyle = `hsla(${p.h},85%,70%,${k * Math.min(1, p.t * 4) * .8})`; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, Math.PI * 2); cx.fill();
      }
    }
    cx.globalCompositeOperation = 'source-over';
    raf = requestAnimationFrame(frame);
  }

  /* ---------------- تسلسل الحركة ---------------- */
  let done = false; const timers = [];
  const at = (ms, f) => timers.push(setTimeout(f, ms));
  const anim = (node, kf, opt) => node.animate(kf, Object.assign({ fill: 'forwards' }, opt));
  function finish() {
    if (done) return; done = true; timers.forEach(clearTimeout);
    el.classList.add('out');
    if (master && ac) try { master.gain.setTargetAtTime(0, ac.currentTime, .3); } catch (e) { }
    setTimeout(() => { cancelAnimationFrame(raf); el.remove(); st.remove(); removeEventListener('resize', size); if (ac) setTimeout(() => ac.close().catch(() => { }), 700); }, 950);
  }
  function showBrand(fast) {
    const d = fast ? 0 : 1;
    anim(logo, [{ opacity: 0, transform: 'scale(.25)' }, { opacity: 1, transform: 'scale(1.14)', offset: .55 }, { opacity: 1, transform: 'scale(1)' }], { duration: 700 * d + 1, easing: 'cubic-bezier(.2,.9,.3,1)' });
    anim(ring, [{ strokeDashoffset: 302 }, { strokeDashoffset: 0 }], { duration: 1100 * d + 1, delay: 120 * d, easing: 'cubic-bezier(.6,0,.2,1)' });
    anim(ticks, [{ opacity: 0 }, { opacity: 1 }], { duration: 900 * d + 1, delay: 600 * d });
    anim(glow, [{ opacity: 0 }, { opacity: .9, offset: .35 }, { opacity: .55 }], { duration: 1800 * d + 1, easing: 'ease-out' });
  }
  function showText(fast) {
    const d = fast ? 0 : 1;
    anim(title, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 900 * d + 1, easing: 'cubic-bezier(.2,.8,.3,1)' });
    chips.forEach((c, i) => anim(c, [{ opacity: 0, transform: 'translateY(8px) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 450 * d + 1, delay: ((T.chips - T.text) + i * 110) * d, easing: 'cubic-bezier(.2,.9,.3,1.3)' }));
  }
  function run() {
    el.classList.add('run');
    if (reduce) { $('.qi-scene').style.display = 'none'; ring.style.strokeDashoffset = 0; showBrand(true); showText(true); at(2200, finish); return; }
    playSound();
    raf = requestAnimationFrame(frame);
    const SH = stage.getBoundingClientRect().height || 300;

    // 1) الشبكة
    at(T.grid, () => anim(grid, [{ opacity: 0 }, { opacity: 1 }], { duration: 1400, easing: 'ease-out' }));
    // 2) الرفوف
    posts.forEach((p, i) => at(T.posts + i * 120, () => anim(p, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 480, easing: 'cubic-bezier(.3,.9,.3,1)' })));
    beams.forEach((b, i) => at(T.beams + i * 150, () => anim(b, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 420, easing: 'cubic-bezier(.3,.9,.3,1)' })));
    at(T.beams + 200, () => { anim(hud, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }); anim(bar, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }); });
    // 3) الكراتين
    boxes.forEach((b, k) => {
      at(T.boxes + k * T.step, () => anim(b, [
        { opacity: 0, transform: `translateY(${-SH * 1.1}px) rotate(${rnd(-8, 8)}deg)`, easing: 'cubic-bezier(.55,0,1,.45)' },
        { opacity: 1, offset: .2 },
        { opacity: 1, transform: 'translateY(0) scale(1.08,.88)', offset: .7, easing: 'ease-out' },
        { opacity: 1, transform: 'translateY(-3px) scale(.97,1.04)', offset: .85 },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ], { duration: T.drop }));
      at(T.boxes + k * T.step + T.drop * .7, () => { const v = Math.round((k + 1) / NBOX * 100); pct.textContent = v + '%'; barFill.style.width = v + '%'; });
    });
    // 4) الماسح
    at(T.scan, () => {
      anim(scan, [{ opacity: 0, top: '-2%' }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .9 }, { opacity: 0, top: '100%' }], { duration: T.scanDur, easing: 'cubic-bezier(.45,0,.55,1)' });
      hud.querySelector('.lbl').textContent = 'جارٍ الجرد…';
      const sr = stage.getBoundingClientRect();
      boxes.forEach(b => { const r = b.getBoundingClientRect(), f = (r.top + r.height / 2 - sr.top) / sr.height;
        at(T.scanDur * Math.max(0, Math.min(1, f)) - 40, () => b.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.75) drop-shadow(0 0 6px rgba(245,220,134,.9))' }, { filter: 'brightness(1)' }], { duration: 420 })); });
    });
    at(T.scan + T.scanDur, () => { hud.classList.add('ok'); hud.querySelector('.lbl').textContent = 'تم الجرد ✓'; });
    // 5) الانسحاب للمركز
    at(T.conv, () => {
      const vr = { x: innerWidth / 2, y: logo.getBoundingClientRect().top + logo.getBoundingClientRect().height / 2 };
      boxes.forEach(b => { const r = b.getBoundingClientRect(), dx = vr.x - (r.left + r.width / 2), dy = vr.y - (r.top + r.height / 2), dist = Math.hypot(dx, dy);
        anim(b, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: `translate(${dx * .15}px,${dy * .15 - 10}px) rotate(${rnd(-15, 15)}deg) scale(1.05)`, offset: .25 }, { opacity: 0, transform: `translate(${dx}px,${dy}px) rotate(${rnd(-200, 200)}deg) scale(.08)` }],
          { duration: 620, delay: Math.max(0, 200 - dist * .35), easing: 'cubic-bezier(.6,0,.9,.6)' }); });
      [...posts, ...beams].forEach(n => anim(n, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.6)' }], { duration: 500, delay: 250, easing: 'ease-in' }));
      [hud, bar].forEach(n => anim(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }));
      anim(grid, [{ opacity: 1 }, { opacity: .3 }], { duration: 800 });
    });
    // 6) الشعار
    at(T.impact, () => {
      flash.animate([{ opacity: .85 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
      showBrand(); burst();
    });
    // 7) الاسم وأقسام النظام
    at(T.text, () => showText());
    at(T.end, finish);
  }

  $('.qi-skip').onclick = e => { e.stopPropagation(); finish(); };
  el.addEventListener('dblclick', finish);

  // المتصفحات تمنع الصوت قبل أول لمسة: لو مُنع تظهر شاشة «اضغط للدخول» ثم تبدأ الحركة بالصوت
  let started = false;
  const go = () => { if (started || done) return; started = true; const g = $('.qi-gate'); if (g) { g.classList.add('hide'); setTimeout(() => g.remove(), 550); } setTimeout(run, g ? 300 : 0); };
  const showGate = () => {
    if (started || done || $('.qi-gate')) return;
    const g = document.createElement('div'); g.className = 'qi-gate'; g.innerHTML = `<div><img src="${LOGO}" alt="">اضغط للدخول</div>`;
    g.addEventListener('pointerdown', () => { const ctx = audioInit(); if (ctx) { const p = ctx.resume(); if (p && p.then) p.then(() => setTimeout(go, 40), go); else go(); } else go(); }, { once: true });
    el.appendChild(g);
  };
  const a = audioInit();
  if (!a) go();
  else {
    try { const p = a.resume(); if (p && p.then) p.then(() => { }, () => { }); } catch (e) { }
    setTimeout(() => { if (a.state === 'running') go(); else showGate(); }, 160);
  }
  // أمان: لو بقيت شاشة «اضغط للدخول» 20 ثانية بدون لمس يدخل مباشرة
  setTimeout(() => { if (!started && !done) finish(); }, 20000);
})();

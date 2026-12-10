/* =========================================================
   حركة الدخول — مطعم قتبان (≈ 7.5 ثوانٍ، مرة واحدة عند فتح النظام)
   1) شاشة سوداء تماماً + صوت فقط
   2) الشعار يدخل من الجنب داكناً «قديماً» عليه غبار ويمشي للنص وهو يلف
   3) يدور في النص… ثم ينضرب على الشاشة: غبار وتراب يتطاير
   4) يتحوّل الشعار لجديد بألوانه الحقيقية ← يظهر الاسم ← صفحة الدخول
   الصوت مُولَّد داخل المتصفح (بدون ملفات صوتية).
   ========================================================= */
(function () {
  const q = new URLSearchParams(location.search);
  let seen = false; try { seen = sessionStorage.getItem('qatban_intro') === '1'; } catch (e) { }
  // لا تظهر: بعد زر «تحديث»، أو رابط تغيير كلمة المرور، أو النسخة المحلية، أو إن ظهرت في نفس الجلسة
  if (seen || q.has('u') || q.has('rt') || q.has('local') || q.has('nointro')) return;
  const reduce = matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // التوقيتات (بالمللي ثانية)
  const T = { logoIn: 1300, slideDur: 1500, spinDur: 1250, impact: 4300, text: 5500, end: 7300 };

  const css = `
  #qIntro{position:fixed;inset:0;z-index:99999;background:#000;overflow:hidden;display:grid;place-items:center;font-family:Cairo,system-ui,sans-serif;color:#E6C55A;transition:opacity .9s ease;-webkit-tap-highlight-color:transparent;user-select:none}
  #qIntro.out{opacity:0;pointer-events:none}
  #qIntro canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  #qIntro canvas.front{z-index:2}
  #qIntro .qi-stage{position:relative;width:min(56vw,300px);aspect-ratio:1;perspective:1000px;z-index:1}
  #qIntro .qi-shake{width:100%;height:100%}
  #qIntro .qi-logo{position:relative;width:100%;height:100%;border-radius:50%;opacity:0;transform-style:preserve-3d;will-change:transform,opacity}
  #qIntro .qi-logo img{width:100%;height:100%;display:block;border-radius:50%}
  /* الشكل القديم: داكن، باهت، بني، عليه غبار وخدوش */
  #qIntro .qi-logo .old{filter:grayscale(.85) sepia(.75) brightness(.28) contrast(1.25)}
  #qIntro .qi-dirt,#qIntro .qi-dust-top{position:absolute;inset:0;border-radius:50%;background-size:cover;pointer-events:none;-webkit-mask:url(icon-512.png) center/cover no-repeat;mask:url(icon-512.png) center/cover no-repeat}
  #qIntro .qi-dirt{mix-blend-mode:multiply;opacity:.95}
  #qIntro .qi-dust-top{mix-blend-mode:screen;opacity:.4}
  #qIntro .qi-new{position:absolute;inset:0;opacity:0}
  #qIntro .qi-glow{position:absolute;inset:-30%;border-radius:50%;background:radial-gradient(circle,rgba(230,197,90,.30),rgba(230,197,90,.06) 45%,transparent 68%);opacity:0;pointer-events:none}
  #qIntro .qi-flash{position:absolute;inset:0;background:#d9cbb0;opacity:0;pointer-events:none;z-index:3}
  #qIntro .qi-text{position:absolute;left:0;right:0;bottom:max(12vh,70px);text-align:center;opacity:0;transform:translateY(14px);transition:opacity 1s ease,transform 1s ease;z-index:3}
  #qIntro .qi-text b{display:block;font-size:clamp(26px,6vw,40px);font-weight:800;letter-spacing:1px;background:linear-gradient(90deg,#A9831A,#F5DC86,#C9A227,#F5DC86,#A9831A);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:qiShine 2.6s linear infinite}
  #qIntro .qi-text span{display:block;margin-top:4px;font-size:clamp(13px,3.4vw,17px);color:#cdb77a;letter-spacing:.5px}
  #qIntro.show-text .qi-text{opacity:1;transform:none}
  #qIntro .qi-skip{position:absolute;bottom:18px;inset-inline-start:18px;z-index:4;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);color:#bdb39a;font:inherit;font-size:13px;padding:6px 14px;border-radius:999px;cursor:pointer;opacity:0;transition:opacity .6s}
  #qIntro.run .qi-skip{opacity:.7}
  #qIntro .qi-gate{position:absolute;inset:0;display:grid;place-items:center;cursor:pointer;background:#000;z-index:5;transition:opacity .5s}
  #qIntro .qi-gate.hide{opacity:0;pointer-events:none}
  #qIntro .qi-gate div{font-size:15px;font-weight:600;color:#8f856b;letter-spacing:1px;animation:qiBlink 1.8s ease-in-out infinite}
  @keyframes qiShine{to{background-position:-200% 0}}
  @keyframes qiBlink{0%,100%{opacity:.35}50%{opacity:.9}}
  @keyframes qiShake{0%{transform:translate(0,0)}10%{transform:translate(-16px,10px) rotate(-1.4deg)}20%{transform:translate(14px,-11px) rotate(1.1deg)}30%{transform:translate(-11px,7px)}40%{transform:translate(9px,-6px) rotate(.6deg)}55%{transform:translate(-6px,4px)}70%{transform:translate(4px,-2px)}85%{transform:translate(-2px,1px)}100%{transform:translate(0,0)}}
  #qIntro.shake .qi-shake{animation:qiShake .75s cubic-bezier(.36,.07,.19,.97)}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // نسيج غبار/خدوش يُرسم مرة واحدة ويوضع فوق الشعار القديم
  function texture(light) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    if (!light) { x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); }
    for (let i = 0; i < 2600; i++) { const v = light ? 200 + Math.random() * 55 : 40 + Math.random() * 120, a = light ? Math.random() * .35 : Math.random() * .5;
      x.fillStyle = `rgba(${v},${v * .92 | 0},${v * .8 | 0},${a})`; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, Math.random() * (light ? 1.4 : 2.2), 0, 7); x.fill(); }
    // بقع غبار كبيرة
    for (let i = 0; i < (light ? 14 : 22); i++) { const px = Math.random() * 256, py = Math.random() * 256, r = 10 + Math.random() * 40, g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, light ? 'rgba(210,195,165,.35)' : 'rgba(90,70,45,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
    // خدوش
    x.lineCap = 'round';
    for (let i = 0; i < (light ? 16 : 26); i++) { x.strokeStyle = light ? `rgba(235,225,200,${.15 + Math.random() * .3})` : `rgba(40,30,20,${.2 + Math.random() * .4})`; x.lineWidth = .4 + Math.random() * 1.1;
      const sx = Math.random() * 256, sy = Math.random() * 256, l = 15 + Math.random() * 70, a = Math.random() * Math.PI; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); x.stroke(); }
    return c.toDataURL();
  }

  const LOGO = 'icon-512.png';
  const el = document.createElement('div'); el.id = 'qIntro';
  el.innerHTML = `<canvas class="back"></canvas>
    <div class="qi-stage"><div class="qi-glow"></div><div class="qi-shake"><div class="qi-logo">
      <img class="old" src="${LOGO}" alt="قتبان"><div class="qi-dirt"></div><div class="qi-dust-top"></div>
      <div class="qi-new"><img src="${LOGO}" alt=""></div></div></div></div>
    <canvas class="front"></canvas>
    <div class="qi-text"><b>مطعم قتبان</b><span>أصل المذاق اليمني</span></div>
    <div class="qi-flash"></div>
    <button class="qi-skip" type="button">تخطي ›</button>`;
  (document.body || document.documentElement).appendChild(el);
  const $ = s => el.querySelector(s);
  const logo = $('.qi-logo'), glow = $('.qi-glow'), flash = $('.qi-flash'), dirt = $('.qi-dirt'), dustTop = $('.qi-dust-top'), fresh = $('.qi-new');
  dirt.style.backgroundImage = `url(${texture(false)})`; dustTop.style.backgroundImage = `url(${texture(true)})`;
  const cvB = $('canvas.back'), cvF = $('canvas.front'), cB = cvB.getContext('2d'), cF = cvF.getContext('2d');

  /* ---------------- الصوت (Web Audio) ---------------- */
  let ac = null, master = null, verb = null;
  function audioInit() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = ac || new AC();
      if (!master) {
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
        master = ac.createGain(); master.gain.value = .9; master.connect(comp); comp.connect(ac.destination);
        verb = ac.createConvolver(); const len = ac.sampleRate * 3.2, ir = ac.createBuffer(2, len, ac.sampleRate);
        for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4); }
        verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .5; verb.connect(vg); vg.connect(master);
      }
      return ac;
    } catch (e) { return null; }
  }
  function noiseBuf(sec, brown) {
    const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    let last = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  function env(g, t, pts) { g.gain.setValueAtTime(0.0001, t); for (const [dt, v, lin] of pts) lin ? g.gain.linearRampToValueAtTime(v, t + dt) : g.gain.exponentialRampToValueAtTime(Math.max(v, .0001), t + dt); }
  function playSound() {
    if (!ac || ac.state !== 'running') return;
    const t0 = ac.currentTime + .05, S = ms => t0 + ms / 1000, IMPACT = S(T.impact);
    const out = (node, wet) => { node.connect(master); if (wet) node.connect(verb); };
    // 1) في الظلام: ضربة سينمائية منخفضة تفتح المشهد + هدير
    { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(70, S(150)); o.frequency.exponentialRampToValueAtTime(38, S(1600));
      const g = ac.createGain(); env(g, S(150), [[.04, .7, 1], [1.6, .0001]]); o.connect(g); out(g, true); o.start(S(150)); o.stop(S(1900)); }
    { const s = ac.createBufferSource(); s.buffer = noiseBuf(8, true); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 170; const g = ac.createGain();
      env(g, S(100), [[1.2, .35, 1], [T.impact / 1000 - .2, .6, 1], [T.impact / 1000 + .1, .15, 1], [7.4, .0001]]); s.connect(f); f.connect(g); out(g); s.start(S(100)); s.stop(S(8000)); }
    // 2) دخول الشعار من الجنب: ووش طويل يمر من جهة لجهة
    { const t = S(T.logoIn), s = ac.createBufferSource(); s.buffer = noiseBuf(1.8); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
      f.frequency.setValueAtTime(250, t); f.frequency.exponentialRampToValueAtTime(1800, t + 1.2); const g = ac.createGain();
      let p = null; try { p = ac.createStereoPanner(); p.pan.setValueAtTime(-.9, t); p.pan.linearRampToValueAtTime(0, t + 1.4); } catch (e) { }
      env(g, t, [[.9, .32, 1], [1.7, .0001]]); s.connect(f); f.connect(g); if (p) { g.connect(p); out(p, true); } else out(g, true); s.start(t); s.stop(t + 1.8); }
    // 3) دوران في النص: ووشات تتسارع
    [0, .38, .7, .93, 1.1].forEach((dt, i) => {
      const t = S(T.logoIn + T.slideDur) + dt, s = ac.createBufferSource(); s.buffer = noiseBuf(.6); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
      f.frequency.setValueAtTime(500 + i * 150, t); f.frequency.exponentialRampToValueAtTime(2800 + i * 300, t + .35);
      const g = ac.createGain(); env(g, t, [[.18, .16 + i * .05, 1], [.5, .0001]]); s.connect(f); f.connect(g); out(g, true); s.start(t); s.stop(t + .6);
    });
    // 4) صاعد قبل الضربة
    { const t = S(T.logoIn + T.slideDur - 300); const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(60, t); o.frequency.exponentialRampToValueAtTime(420, IMPACT);
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(250, t); f.frequency.exponentialRampToValueAtTime(2600, IMPACT);
      const g = ac.createGain(); env(g, t, [[IMPACT - t - .05, .08, 1], [IMPACT - t, .0001]]); o.connect(f); f.connect(g); out(g, true); o.start(t); o.stop(IMPACT + .05); }
    // 5) الضربة: بوم عميق + طرقة + تراب يتطاير
    { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(120, IMPACT); o.frequency.exponentialRampToValueAtTime(30, IMPACT + 1.3);
      const g = ac.createGain(); env(g, IMPACT, [[.01, 1.15, 1], [2, .0001]]); o.connect(g); out(g, true); o.start(IMPACT); o.stop(IMPACT + 2.1); }
    { const s = ac.createBufferSource(); s.buffer = noiseBuf(1.3); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(4500, IMPACT); f.frequency.exponentialRampToValueAtTime(250, IMPACT + .9);
      const g = ac.createGain(); env(g, IMPACT, [[.005, .95, 1], [1, .0001]]); s.connect(f); f.connect(g); out(g, true); s.start(IMPACT); s.stop(IMPACT + 1.3); }
    { const s = ac.createBufferSource(); s.buffer = noiseBuf(3); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .5; const g = ac.createGain();
      env(g, IMPACT + .04, [[.2, .22, 1], [2.8, .0001]]); s.connect(f); f.connect(g); out(g, true); s.start(IMPACT + .04); s.stop(IMPACT + 3); }
    // 6) ووش ناعم عند الانتقال لصفحة الدخول
    { const t = S(T.end - 250), s = ac.createBufferSource(); s.buffer = noiseBuf(1); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .9;
      f.frequency.setValueAtTime(2200, t); f.frequency.exponentialRampToValueAtTime(350, t + .8); const g = ac.createGain();
      env(g, t, [[.25, .13, 1], [.85, .0001]]); s.connect(f); f.connect(g); out(g, true); s.start(t); s.stop(t + 1); }
  }

  /* ---------------- الغبار والتراب (Canvas) ---------------- */
  let W = 0, H = 0, DPR = Math.min(2, window.devicePixelRatio || 1), parts = [], raf = 0;
  const size = () => { W = innerWidth; H = innerHeight; for (const [cv, cx] of [[cvB, cB], [cvF, cF]]) { cv.width = W * DPR; cv.height = H * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0); } };
  size(); addEventListener('resize', size);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const DUST = () => { const v = rnd(.75, 1.15); return [118 * v, 102 * v, 82 * v]; }; // ألوان تراب: بيج/رمادي/بني
  function trail(x, y) { // أثر غبار خفيف خلف الشعار وهو يمشي
    for (let i = 0; i < 3; i++) parts.push({ k: 'puff', front: false, x: x + rnd(-20, 20), y: y + rnd(-30, 30), vx: rnd(-.6, .2), vy: rnd(-.3, .3), r: rnd(14, 30), gr: rnd(.3, .7), a: rnd(.08, .16), life: rnd(1.2, 2), t: 0, c: DUST() });
  }
  function burst() {
    const r = logo.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, R = r.width / 2;
    // سحابة غبار كبيرة خلف الشعار
    for (let i = 0; i < 30; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(.8, 3.4);
      parts.push({ k: 'puff', front: false, x: x + Math.cos(a) * R * .55, y: y + Math.sin(a) * R * .55, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .75, r: rnd(R * .35, R * .75), gr: rnd(.5, 1.2), a: rnd(.22, .4), life: rnd(2, 3.2), t: 0, c: DUST() }); }
    // غبار أمام الشعار (أقل كثافة) ليعطي إحساس أنه انضرب في التراب
    for (let i = 0; i < 16; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(1.5, 4.5);
      parts.push({ k: 'puff', front: true, x: x + Math.cos(a) * R * .8, y: y + Math.sin(a) * R * .8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .7, r: rnd(R * .25, R * .5), gr: rnd(.6, 1.2), a: rnd(.12, .22), life: rnd(1.4, 2.2), t: 0, c: DUST() }); }
    // حبيبات تراب ناعمة تتطاير وتنزل (بدون لمعان)
    for (let i = 0; i < 260; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(2, 11);
      parts.push({ k: 'grain', front: Math.random() < .3, x: x + Math.cos(a) * R * .9, y: y + Math.sin(a) * R * .9, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .8 - rnd(0, 1.5), r: rnd(.6, 2.1), a: rnd(.35, .75), life: rnd(1.4, 3.2), t: 0, c: DUST() }); }
    // موجة غبار أرضية تنتشر يمين ويسار
    for (let i = 0; i < 16; i++) { const dir = i % 2 ? 1 : -1;
      parts.push({ k: 'puff', front: false, x: x + dir * R * .6, y: y + R * rnd(.5, 1), vx: dir * rnd(3, 8), vy: rnd(-.6, .2), r: rnd(R * .3, R * .55), gr: rnd(.7, 1.5), a: rnd(.18, .32), life: rnd(1.8, 2.8), t: 0, c: DUST() }); }
  }
  let last = 0;
  function draw(cx, front, dt) {
    cx.clearRect(0, 0, W, H);
    for (const p of parts) {
      if (p.front !== front) continue;
      const k = 1 - p.t / p.life;
      if (p.k === 'puff') {
        const [r, g, b] = p.c, al = p.a * Math.min(1, p.t * 5) * k * k, gr = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        gr.addColorStop(0, `rgba(${r | 0},${g | 0},${b | 0},${al})`); gr.addColorStop(.55, `rgba(${r | 0},${g | 0},${b | 0},${al * .45})`); gr.addColorStop(1, `rgba(${r | 0},${g | 0},${b | 0},0)`);
        cx.fillStyle = gr; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, Math.PI * 2); cx.fill();
      } else { const [r, g, b] = p.c; cx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${p.a * k})`; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, Math.PI * 2); cx.fill(); }
    }
  }
  function frame(ts) {
    const dt = Math.min(.05, (ts - (last || ts)) / 1000); last = ts;
    parts = parts.filter(p => (p.t += dt) < p.life);
    for (const p of parts) {
      const drag = p.k === 'puff' ? .975 : .955; p.vx *= drag; p.vy *= drag; p.x += p.vx; p.y += p.vy;
      if (p.k === 'grain') p.vy += .05; else { p.r += p.gr; p.vy -= .004; }
    }
    draw(cB, false, dt); draw(cF, true, dt);
    if (trailOn) { const r = logo.getBoundingClientRect(); if (r.width) trail(r.left + r.width / 2, r.top + r.height / 2); }
    raf = requestAnimationFrame(frame);
  }
  let trailOn = false;

  /* ---------------- تسلسل الحركة ---------------- */
  let done = false; const timers = [];
  const at = (ms, f) => timers.push(setTimeout(f, ms));
  function finish() {
    if (done) return; done = true; timers.forEach(clearTimeout);
    try { sessionStorage.setItem('qatban_intro', '1'); } catch (e) { }
    el.classList.add('out');
    if (master && ac) try { master.gain.setTargetAtTime(0, ac.currentTime, .3); } catch (e) { }
    setTimeout(() => { cancelAnimationFrame(raf); el.remove(); st.remove(); removeEventListener('resize', size); if (ac) setTimeout(() => ac.close().catch(() => { }), 700); }, 950);
  }
  function run() {
    el.classList.add('run');
    if (reduce) { logo.style.opacity = 1; fresh.style.opacity = 1; el.classList.add('show-text'); at(1800, finish); return; }
    playSound();
    raf = requestAnimationFrame(frame);
    const side = Math.max(innerWidth, 600) * .75; // يبدأ خارج الشاشة من الجنب
    // 1) الشاشة سوداء… ثم يدخل الشعار القديم الداكن من الجنب ويتدحرج للنص
    at(T.logoIn, () => { trailOn = true; logo.animate([
      { opacity: 0, transform: `translateX(${-side}px) rotate(-540deg) scale(.7)` },
      { opacity: 1, transform: `translateX(${-side * .6}px) rotate(-320deg) scale(.72)`, offset: .2 },
      { opacity: 1, transform: 'translateX(0) rotate(0deg) scale(.75)' },
    ], { duration: T.slideDur, easing: 'cubic-bezier(.22,.7,.3,1)', fill: 'forwards' }); });
    at(T.logoIn + T.slideDur, () => { trailOn = false; });
    // 2) يدور في النص (لفات حول نفسه) ويرجع للخلف استعداداً للضربة
    at(T.logoIn + T.slideDur, () => logo.animate([
      { transform: 'translateX(0) rotate(0deg) scale(.75) rotateY(0deg)' },
      { transform: 'translateX(0) rotate(0deg) scale(.72) rotateY(720deg)', offset: .8 },
      { transform: 'translateX(0) rotate(0deg) scale(.6) rotateY(720deg)' },
    ], { duration: T.spinDur, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' }));
    // 3) ينضرب على الشاشة
    at(T.impact - 260, () => logo.animate([
      { transform: 'scale(.6) rotateY(720deg)' }, { transform: 'scale(1.85) rotateY(720deg)', offset: .78 }, { transform: 'scale(1) rotateY(720deg)' },
    ], { duration: 420, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' }));
    // 4) لحظة الضربة: اهتزاز + غبار وتراب + يتحول الشعار لجديد
    at(T.impact, () => {
      flash.animate([{ opacity: .35 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
      burst();
      // الغبار يتساقط عن الشعار ويظهر بألوانه الجديدة
      dustTop.animate([{ opacity: .4 }, { opacity: .8, offset: .15 }, { opacity: 0 }], { duration: 1500, easing: 'ease-out', fill: 'forwards' });
      dirt.animate([{ opacity: .95 }, { opacity: 0 }], { duration: 1400, easing: 'ease-out', fill: 'forwards' });
      fresh.animate([{ opacity: 0, filter: 'brightness(1.8) saturate(.6)' }, { opacity: 1, filter: 'brightness(1.25) saturate(1)', offset: .4 }, { opacity: 1, filter: 'brightness(1) saturate(1)' }], { duration: 1500, easing: 'ease-out', fill: 'forwards' });
      glow.animate([{ opacity: 0 }, { opacity: .75, offset: .4 }, { opacity: .5 }], { duration: 1800, easing: 'ease-out', fill: 'forwards' });
      fresh.querySelector('img').animate([{ filter: 'drop-shadow(0 0 0 rgba(230,197,90,0))' }, { filter: 'drop-shadow(0 0 22px rgba(230,197,90,.55))' }], { duration: 1600, delay: 300, fill: 'forwards' });
    });
    // 5) الاسم
    at(T.text, () => el.classList.add('show-text'));
    at(T.end, finish);
  }

  $('.qi-skip').onclick = e => { e.stopPropagation(); finish(); };
  el.addEventListener('dblclick', finish);

  // المتصفحات تمنع الصوت قبل أول لمسة: لو مُنع تظهر شاشة سوداء «اضغط للدخول» ثم تبدأ الحركة بالصوت
  let started = false;
  const go = () => { if (started || done) return; started = true; const g = $('.qi-gate'); if (g) { g.classList.add('hide'); setTimeout(() => g.remove(), 550); } setTimeout(run, g ? 300 : 0); };
  const showGate = () => {
    if (started || done || $('.qi-gate')) return;
    const g = document.createElement('div'); g.className = 'qi-gate'; g.innerHTML = '<div>اضغط للدخول</div>';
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

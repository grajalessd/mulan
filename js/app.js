/* Mulan v2 · "El hilo rojo" */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wait = ms => new Promise(r => setTimeout(r, ms));
const mod = (a, n) => ((a % n) + n) % n;
async function stay(ms, st) { let t = 0; while (t < ms) { await wait(100); if (cur === st && !secretOpen && !lbOpen) t += 100; } }
let W = innerWidth, H = innerHeight;
const desk = () => W >= 900;
const IMG = 'assets/v2/img/', VID = 'assets/v2/vid/';
gsap.registerPlugin(Observer);

/* ================= PUNTERO ================= */
const P = { x: W / 2, y: H * .6, down: false, mouse: false, t: 0, vx: 0, vy: 0 };
addEventListener('pointermove', e => {
  const now = performance.now(), dt = Math.max(8, now - P.t);
  P.vx = (e.clientX - P.x) / dt; P.vy = (e.clientY - P.y) / dt;
  P.x = e.clientX; P.y = e.clientY; P.t = now; P.mouse = e.pointerType === 'mouse';
}, { passive: true });
addEventListener('pointerdown', e => { P.x = e.clientX; P.y = e.clientY; P.down = true; P.mouse = e.pointerType === 'mouse'; P.t = performance.now(); }, { passive: true, capture: true });
addEventListener('pointerup', () => { P.down = false; }, { capture: true });
addEventListener('pointercancel', () => { P.down = false; }, { capture: true });
document.documentElement.addEventListener('mouseleave', () => { P.mouse = false; });

/* ================= HILO (cuerda Verlet) ================= */
const rc = $('#rope'), rx = rc.getContext('2d');
const N = 36;
const R = { pts: [], len: 400, ax: W / 2, ay: -14, mode: 'follow', tx: 0, ty: 0, follow: .3, alpha: 1, grav: .5 };
function ropeReset(x, y, len) {
  R.ax = x; R.ay = y; R.len = len; R.pts = [];
  for (let i = 0; i < N; i++) { const yy = y + len * .5 * i / (N - 1); R.pts.push({ x, y: yy, px: x, py: yy }); }
}
function hasTarget() {
  if (R.mode === 'script') return true;
  if (R.mode === 'grab') return P.down;
  if (R.mode === 'free') return false;
  return P.down || P.mouse;
}
function ropeStep() {
  const p = R.pts, seg = Math.max(.01, R.len / (N - 1)), ht = hasTarget();
  const tx = R.mode === 'script' ? R.tx : P.x, ty = R.mode === 'script' ? R.ty : P.y;
  const last = ht ? N - 1 : N;
  for (let i = 1; i < last; i++) {
    const q = p[i], vx = (q.x - q.px) * .982, vy = (q.y - q.py) * .982;
    q.px = q.x; q.py = q.y; q.x += vx; q.y += vy + R.grav;
  }
  if (ht) { const t = p[N - 1], ox = t.x, oy = t.y; t.x += (tx - t.x) * R.follow; t.y += (ty - t.y) * R.follow; t.px = ox; t.py = oy; }
  for (let k = 0; k < 16; k++) {
    p[0].x = R.ax; p[0].y = R.ay;
    for (let i = 0; i < N - 1; i++) {
      const a = p[i], b = p[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4;
      const ia = i === 0 ? 0 : 1, ib = (i === N - 2 && ht) ? 0 : 1, s = ia + ib;
      if (!s) continue;
      const c = (d - seg) / d / s;
      a.x += dx * c * ia; a.y += dy * c * ia; b.x -= dx * c * ib; b.y -= dy * c * ib;
    }
  }
}
function ropeDraw() {
  rx.setTransform(DPR, 0, 0, DPR, 0, 0); rx.clearRect(0, 0, W, H);
  if (R.alpha < .01 || R.len < 1.5) return;
  const p = R.pts;
  rx.globalAlpha = R.alpha; rx.lineCap = 'round'; rx.lineJoin = 'round';
  rx.beginPath(); rx.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < N - 1; i++) rx.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2);
  rx.lineTo(p[N - 1].x, p[N - 1].y);
  rx.strokeStyle = 'rgba(208,20,44,.16)'; rx.lineWidth = 10; rx.stroke();
  rx.strokeStyle = 'rgba(240,38,63,.38)'; rx.lineWidth = 4; rx.stroke();
  rx.strokeStyle = '#FF4058'; rx.lineWidth = 1.7; rx.stroke();
  const t = p[N - 1];
  rx.beginPath(); rx.arc(t.x, t.y, 3.6, 0, 6.3); rx.fillStyle = '#FF5A6E'; rx.fill();
  rx.globalAlpha = 1;
}
function segX(a, b, c, d) {
  const d1 = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), d2 = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
  const d3 = (d.x - c.x) * (a.y - c.y) - (d.y - c.y) * (a.x - c.x), d4 = (d.x - c.x) * (b.y - c.y) - (d.y - c.y) * (b.x - c.x);
  return d1 * d2 < 0 && d3 * d4 < 0;
}
function crossings() { const p = R.pts; let c = 0; for (let i = 0; i < N - 1; i++) for (let j = i + 2; j < N - 1; j++) if (segX(p[i], p[i + 1], p[j], p[j + 1])) c++; return c; }
function tension() { const t = R.pts[N - 1]; return Math.hypot(t.x - R.ax, t.y - R.ay) / R.len; }
function sizeCanvas() { W = innerWidth; H = innerHeight; rc.width = W * DPR; rc.height = H * DPR; }
sizeCanvas();

/* ================= PALABRA ESCRITA POR EL HILO ================= */
function makeWord(cv, text, maxW, maxFs) {
  const ctx = cv.getContext('2d'), font = fs => `${fs}px "Ms Madi"`;
  ctx.font = font(100);
  const m = ctx.measureText(text).width / 100;
  const fs = Math.min(maxFs, maxW / (m * 1.2)), pad = fs * .3;
  const w = Math.ceil(m * fs + pad * 2), h = Math.ceil(fs * 1.45), base = Math.round(h * .7);
  cv.width = w * DPR; cv.height = h * DPR; cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const off = document.createElement('canvas'); off.width = w; off.height = h;
  const o = off.getContext('2d', { willReadFrequently: true });
  o.font = font(fs); o.fillStyle = '#000'; o.fillText(text, pad, base);
  const data = o.getImageData(0, 0, w, h).data, prof = [];
  let prev = base - fs * .25;
  for (let x = 0; x < w; x += 2) {
    const runs = []; let s = -1;
    for (let y = 0; y < h; y++) {
      const a = data[(y * w + x) * 4 + 3] > 80;
      if (a && s < 0) s = y; else if (!a && s >= 0) { runs.push((s + y) / 2); s = -1; }
    }
    if (s >= 0) runs.push((s + h) / 2);
    if (runs.length) { let b = runs[0]; for (const r of runs) if (Math.abs(r - prev) < Math.abs(b - prev)) b = r; prev = b; prof.push([x, b]); }
  }
  if (!prof.length) prof.push([pad, base], [w - pad, base]);
  return { cv, ctx, w, h, pad, base, text, prof, font: font(fs), p: 0 };
}
function paintWord(wd, p, color) {
  const { ctx, w, h } = wd; wd.p = p; wd.color = color;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, w, h);
  if (p <= 0) return;
  const x0 = wd.prof[0][0], x1 = wd.prof[wd.prof.length - 1][0], cut = x0 + (x1 - x0) * p;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, p >= 1 ? w : cut + 1, h); ctx.clip();
  ctx.font = wd.font; ctx.fillStyle = color; ctx.shadowColor = 'rgba(240,38,63,.55)'; ctx.shadowBlur = 16;
  ctx.fillText(wd.text, wd.pad, wd.base); ctx.restore();
}
function penAt(wd, p) {
  const pr = wd.prof, x0 = pr[0][0], x1 = pr[pr.length - 1][0], cut = x0 + (x1 - x0) * p;
  let i = 0; while (i < pr.length - 1 && pr[i][0] < cut) i++;
  const r = wd.cv.getBoundingClientRect();
  return { x: r.left + pr[i][0] * (r.width / wd.w), y: r.top + pr[i][1] * (r.height / wd.h) };
}
function writeWord(wd, dur, color) {
  return new Promise(res => {
    const o = { p: 0 }; R.mode = 'script'; R.follow = .5;
    gsap.to(o, { p: 1, duration: dur, ease: 'power1.inOut', onUpdate() { paintWord(wd, o.p, color); const q = penAt(wd, o.p); R.tx = q.x; R.ty = q.y; }, onComplete: res });
  });
}

/* ================= MÚSICA ================= */
const song = $('#song'), musicBtn = $('#musicBtn');
let actx = null, gain = null, musicOn = false, musicStarted = false;
function audioInit() {
  if (actx) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    const src = actx.createMediaElementSource(song); gain = actx.createGain(); gain.gain.value = 0;
    src.connect(gain).connect(actx.destination);
  } catch (e) { actx = null; gain = null; }
}
function fadeTo(v, sec) {
  if (gain) { const t = actx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(v, t + sec); }
  else gsap.to(song, { volume: v, duration: sec });
}
function startMusic() {
  if (!musicOn || musicStarted) return;
  musicStarted = true; audioInit(); actx && actx.resume();
  if (!gain) song.volume = 0;
  song.play().catch(() => {}); fadeTo(.7, 5);
}
function setMusic(on) {
  musicOn = on; musicBtn.setAttribute('aria-pressed', on); $('#musicState').textContent = on ? 'sí' : 'no';
  if (on) {
    audioInit(); actx && actx.resume();
    if (musicStarted) { song.play().catch(() => {}); fadeTo(.7, 2.5); }
    else if (cur >= 2) startMusic();
  } else if (musicStarted) { fadeTo(0, 1); setTimeout(() => { if (!musicOn) song.pause(); }, 1100); }
}
musicBtn.addEventListener('click', () => setMusic(!musicOn));

/* ================= RECORRIDO ================= */
const ST = $$('.st'), ui = $('#ui'), knots = $('#knots'), nextBtn = $('#nextBtn'), prevBtn = $('#prevBtn');
let cur = 0, busy = false, lastNav = 0, lbOpen = false, letterOpen = false, secretOpen = false, inSpace = false;
ST.forEach((s, i) => { if (i) { const li = document.createElement('li'); li.innerHTML = '<i></i>'; knots.appendChild(li); } });
/* [ancla x (fracción del ancho), largo del hilo (fracción del alto)] */
const ANCH = [[.5, .62], [.86, .5], [.5, .82], [.1, .5], [.9, .44], [.5, .38], [.14, .5], [.5, .5]];
function ropeTo(i, instant) {
  const [fx, fl] = ANCH[i];
  gsap.to(R, { ax: W * fx, ay: -14, len: H * fl, duration: instant ? 0 : 1.4, ease: 'power3.inOut', overwrite: 'auto' });
}
function updateUI() {
  $('#uiName').textContent = ST[cur].dataset.name;
  $$('li', knots).forEach((li, k) => { li.classList.toggle('on', k + 1 === cur); li.classList.toggle('done', k + 1 < cur); });
  prevBtn.disabled = cur <= 1; nextBtn.disabled = cur >= ST.length - 1;
  nextBtn.classList.remove('ready');
}
const ready = () => nextBtn.classList.add('ready');
const S = [];
function go(i) {
  if (busy || i === cur || i < 1 || i >= ST.length) return false;
  busy = true; lastNav = performance.now();
  const from = ST[cur], to = ST[i], dir = i > cur ? 1 : -1, fi = cur;
  S[fi] && S[fi].leave && S[fi].leave();
  if (fi >= 1) startMusic();
  cur = i; updateUI();
  to.classList.add('is-on');
  const kids = $$('[data-in]', to);
  if (kids.length) gsap.set(kids, { autoAlpha: 0, y: 24 });
  S[i] && S[i].prep && S[i].prep();
  R.mode = 'follow'; R.follow = .3;
  gsap.to(R, { alpha: 1, duration: .6 });
  ropeTo(i);
  const tl = gsap.timeline({ onComplete() { from.classList.remove('is-on'); gsap.set(from, { clearProps: 'all' }); busy = false; } });
  if (RM) {
    tl.to(from, { autoAlpha: 0, duration: .35 }).fromTo(to, { autoAlpha: 0 }, { autoAlpha: 1, duration: .45 }, .1);
  } else if (fi === 1 && dir > 0) {
    gsap.set(from, { transformOrigin: '0% 50%', zIndex: 3 });
    tl.to(from, { rotateY: -100, duration: 1.2, ease: 'power3.inOut' })
      .to(from, { autoAlpha: 0, duration: .3 }, .85)
      .fromTo(to, { z: -340, autoAlpha: 0 }, { z: 0, autoAlpha: 1, duration: 1.1, ease: 'power3.out' }, .3);
  } else {
    tl.to(from, { xPercent: -38 * dir, rotateY: 32 * dir, z: -380, autoAlpha: 0, duration: 1, ease: 'expo.inOut' })
      .fromTo(to, { xPercent: 42 * dir, rotateY: -32 * dir, z: -380, autoAlpha: 0 }, { xPercent: 0, rotateY: 0, z: 0, autoAlpha: 1, duration: 1.05, ease: 'expo.inOut' }, .06);
  }
  if (kids.length && !(S[i] && S[i].ownIn)) tl.to(kids, { autoAlpha: 1, y: 0, duration: .8, stagger: .08, ease: 'power3.out' }, RM ? .2 : .7);
  tl.add(() => S[i] && S[i].enter && S[i].enter(), RM ? .3 : .72);
  gsap.to('.glow', { x: (Math.random() - .5) * W * .5, y: (Math.random() - .5) * H * .4, duration: 1.8, ease: 'power2.inOut' });
  return true;
}
function blocked() { return cur === 0 || busy || lbOpen || letterOpen || secretOpen || ST[cur].hasAttribute('data-noswipe'); }
function nav(d, cool = 1200) { if (blocked() || performance.now() - lastNav < cool) return; go(cur + d); }
Observer.create({
  target: window, type: 'wheel,touch', wheelSpeed: -1, tolerance: 60, dragMinimum: 10, preventDefault: false,
  ignore: '.space, .deck, .lb, .letter-wrap, .secret, .note, .q-btns, .frames',
  onUp: () => nav(1), onLeft: () => nav(1), onDown: () => nav(-1), onRight: () => nav(-1)
});
nextBtn.addEventListener('click', () => { if (!busy) go(cur + 1); });
prevBtn.addEventListener('click', () => { if (!busy) go(cur - 1); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (lbOpen) closeLB(); else if (letterOpen) closeLetter(); else if (secretOpen) closeSecret(); return; }
  if (cur === 0 || lbOpen || letterOpen || secretOpen) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') { if (cur === 3 && deckI < cards.length) throwTop(1); else nav(1, 500); }
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') nav(-1, 500);
});

/* ================= 0 · ENTRADA ================= */
let introWord = null;
S[0] = {};
async function intro() {
  ui.classList.add('intro');
  const kids = $$('[data-in]', ST[0]);
  gsap.set(kids, { autoAlpha: 0, y: 18 });
  ropeReset(W * .5, -14, H * .62);
  await Promise.race([document.fonts.load('80px "Ms Madi"'), wait(2500)]);
  introWord = makeWord($('#introWord'), 'Ana Sofía', Math.min(W * .88, 760), desk() ? 150 : 100);
  const q = penAt(introWord, 0); R.mode = 'script'; R.follow = .12; R.tx = q.x; R.ty = q.y;
  await wait(RM ? 50 : 260);
  await writeWord(introWord, RM ? .3 : 1.15, '#FF4058');
  R.mode = 'free';                       /* el hilo cae… */
  await wait(RM ? 50 : 420);
  const r = $('.intro-go').getBoundingClientRect();
  R.mode = 'script'; R.follow = .09; R.tx = W / 2; R.ty = r.top - 20;   /* …y se ata a su dedo */
  gsap.to(kids, { autoAlpha: 1, y: 0, stagger: .16, duration: .9, ease: 'power3.out', delay: .1 });
  await wait(1000);
  if (cur === 0) { R.mode = 'follow'; R.follow = .3; }
}
function enterApp(withMusic) {
  if (withMusic) {
    audioInit(); actx && actx.resume();
    const pr = song.play(); if (pr) pr.then(() => { if (!musicStarted) { song.pause(); song.currentTime = 0; } }).catch(() => {});
    setMusic(true);
  }
  askGyro();
  ui.classList.remove('intro');
  go(1);
}
$('#enterMusic').addEventListener('click', () => enterApp(true));
$('#enterQuiet').addEventListener('click', () => enterApp(false));

/* ================= 1 · PORTADA ================= */
const cover = $('#cover'), coverName = $('#coverName'), coverSil = $('#coverSil');
const tilt = { x: 0, y: 0, cx: 0, cy: 0, gyro: false };
gsap.set(coverSil, { xPercent: -50 });
function askGyro() {
  const D = window.DeviceOrientationEvent;
  if (!D) return;
  if (typeof D.requestPermission === 'function') D.requestPermission().then(s => { if (s === 'granted') listenGyro(); }).catch(() => {});
  else listenGyro();
}
function listenGyro() {
  addEventListener('deviceorientation', e => {
    if (e.gamma == null) return;
    tilt.gyro = true; tilt.x = clamp(e.gamma / 22, -1, 1); tilt.y = clamp((e.beta - 50) / 22, -1, 1);
  });
}
function coverTick() {
  if (!tilt.gyro) { tilt.x = (P.x / W - .5) * 2; tilt.y = (P.y / H - .5) * 2; }
  tilt.cx += (tilt.x - tilt.cx) * .07; tilt.cy += (tilt.y - tilt.cy) * .07;
  gsap.set(coverName, { x: -tilt.cx * 16, y: -tilt.cy * 8 });
  gsap.set(coverSil, { x: tilt.cx * 14 });
  if (!busy) gsap.set(cover, { rotateY: tilt.cx * 5, rotateX: -tilt.cy * 4 });
}
S[1] = {
  prep() { gsap.set($$('span', coverName), { yPercent: 40, autoAlpha: 0 }); gsap.set(coverSil, { y: 70, autoAlpha: 0 }); },
  enter() {
    gsap.to($$('span', coverName), { yPercent: 0, autoAlpha: 1, duration: 1.2, stagger: .12, ease: 'expo.out' });
    gsap.to(coverSil, { y: 0, autoAlpha: 1, duration: 1.4, ease: 'expo.out', delay: .15, onComplete: ready });
  },
  leave() { gsap.set(cover, { rotateY: 0, rotateX: 0 }); }
};

/* ================= 2 · EL HILO ================= */
const PH = ['Dicen en Oriente que un hilo rojo une a dos personas destinadas a encontrarse.', 'Puede enredarse.', 'Puede estirarse…', '…pero no se rompe.'];
const PT = [8200, 4300, 4300, 5200];
const hs = { started: false, done: false, noteHang: false, word: null, opened: false };
const phraseEl = $('#hiloPhrase'), hintEl = $('#hiloHint'), noteEl = $('#note');
function showPhrase(t) {
  const old = $$('.w', phraseEl);
  const put = () => {
    phraseEl.innerHTML = t.split(' ').map(w => `<span class="w">${w} </span>`).join('');
    gsap.fromTo($$('.w', phraseEl), { autoAlpha: 0, y: 18, filter: 'blur(8px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: .9, stagger: .06, ease: 'power3.out' });
  };
  if (old.length) gsap.to(old, { autoAlpha: 0, y: -14, filter: 'blur(6px)', duration: .5, stagger: .02, onComplete: put }); else put();
}
S[2] = {
  prep() { if (!hs.done) { R.mode = 'grab'; R.follow = .45; } },
  enter() {
    if (!hs.done) { R.mode = 'grab'; R.follow = .45; }
    else if (hs.noteHang) R.mode = 'script';
    if (!hs.started) hiloSeq();
    if (hs.opened) ready();
  },
  leave() { R.mode = 'follow'; R.follow = .3; }
};
ST[2].addEventListener('pointerdown', () => { startMusic(); });
function hiloTick() {
  if (hs.noteHang && !letterOpen) {
    const r = noteEl.getBoundingClientRect(); R.mode = 'script'; R.follow = .5; R.tx = r.left + r.width / 2; R.ty = r.top - 2;
  }
}
async function hiloSeq() {
  hs.started = true;
  gsap.fromTo(hintEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: .8, delay: .4 });
  await stay(900, 2);
  for (let k = 0; k < PH.length; k++) {
    showPhrase(PH[k]);
    if (k === 1) gsap.to(hintEl, { autoAlpha: 0, duration: .6 });
    await stay(PT[k], 2);
  }
  hs.done = true;
  gsap.to(phraseEl, { autoAlpha: 0, y: -20, duration: .8 });
  await stay(500, 2);
  hs.word = makeWord($('#mulanWord'), 'Mulan', Math.min(W * .8, 620), desk() ? 200 : 130);
  gsap.set('#mulanWord', { opacity: 1 });
  const q = penAt(hs.word, 0); R.mode = 'script'; R.follow = .1; R.tx = q.x; R.ty = q.y;   /* el hilo se acomoda solo */
  await wait(RM ? 100 : 1000);
  await writeWord(hs.word, RM ? .4 : 1.8, '#FF4058');
  gsap.fromTo('#hiloFinal', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1.2, ease: 'power3.out' });
  await stay(2600, 2);
  gsap.set(noteEl, { visibility: 'visible' });
  gsap.fromTo(noteEl, { opacity: 0, y: -90, rotation: -10 }, { opacity: 1, y: 0, rotation: 0, duration: 1.4, ease: 'elastic.out(1,.45)' });
  hs.noteHang = true;
  hintEl.textContent = 'Jala la nota'; gsap.to(hintEl, { autoAlpha: 1, duration: .6, delay: .8 });
}
/* la nota: se jala hacia abajo */
(() => {
  let sy = 0, dy = 0, on = false;
  noteEl.addEventListener('pointerdown', e => { if (letterOpen) return; on = true; sy = e.clientY; dy = 0; noteEl.setPointerCapture(e.pointerId); gsap.killTweensOf(noteEl); e.stopPropagation(); });
  noteEl.addEventListener('pointermove', e => { if (!on) return; dy = clamp(e.clientY - sy, -10, 170); gsap.set(noteEl, { y: dy * .8, rotation: dy * .03 }); });
  const end = () => {
    if (!on) return; on = false;
    if (dy > 70 || Math.abs(dy) < 6) pullNote(); else gsap.to(noteEl, { y: 0, rotation: 0, duration: 1, ease: 'elastic.out(1,.4)' });
  };
  noteEl.addEventListener('pointerup', end); noteEl.addEventListener('pointercancel', end);
  noteEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pullNote(); } });
})();
function pullNote() {
  if (navigator.vibrate) navigator.vibrate([18, 40, 26]);
  gsap.timeline()
    .to(noteEl, { y: 130, rotation: 4, duration: .25, ease: 'power2.in' })
    .to(noteEl, { y: 0, rotation: 0, duration: 1, ease: 'elastic.out(1,.35)' })
    .add(openLetter, .2);
}
const letterWrap = $('#letterWrap'), letter = $('#letter');
function openLetter() {
  letterOpen = true; hs.opened = true;
  gsap.to(R, { alpha: .12, duration: .6 });
  gsap.set(letterWrap, { visibility: 'visible' });
  gsap.fromTo(letterWrap, { backgroundColor: 'rgba(10,6,6,0)' }, { backgroundColor: 'rgba(10,6,6,.72)', duration: .6 });
  gsap.fromTo(letter, { rotateX: -88, y: 90, scale: .7, autoAlpha: 0 }, { rotateX: 0, y: 0, scale: 1, autoAlpha: 1, duration: RM ? .3 : 1.3, ease: 'power3.out' });
  gsap.fromTo($$('p,.btn', letter), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: .8, stagger: .14, delay: .5, ease: 'power2.out' });
  setTimeout(() => $('#letterClose').focus({ preventScroll: true }), 900);
}
function closeLetter() {
  gsap.to(letter, { rotateX: 70, y: 60, scale: .8, autoAlpha: 0, duration: .7, ease: 'power3.in' });
  gsap.to(letterWrap, { backgroundColor: 'rgba(10,6,6,0)', duration: .7, onComplete() { gsap.set(letterWrap, { visibility: 'hidden' }); letterOpen = false; } });
  gsap.to(R, { alpha: 1, duration: .8 });
  hintEl.textContent = 'Puedes volver a leerla cuando quieras';
  ready();
}
$('#letterClose').addEventListener('click', closeLetter);

/* ================= 3 · RAZONES ================= */
const RZ = [
  { t: 'Tu madurez', d: 'Me encanta cómo ves la vida: con calma y con el corazón. A tu lado todo se siente más bonito.', img: 'a-jardin', pos: '50% 30%' },
  { t: 'Tu personalidad', d: 'Eres única, Mulan. Nunca dejes que nadie te haga sentir que tienes que ser distinta.', img: 'a-espejo', pos: '50% 22%' },
  { t: 'Tus ojos chinitos', d: 'Cuando sonríes se te esconden un poquito, y es de lo más lindo que he visto.', img: 'a-rostro', pos: '50% 30%' },
  { t: 'Tu boca', d: 'Tus palabras bonitas, tus sonrisas y tus besos. Todo lo que sale de ahí me hace bien.', img: 'a-cama1', pos: '60% 22%' },
  { t: 'Tus cachetes', d: 'Dan ganas de apretarlos todo el día. Perdón, pero es la verdad.', img: 'r-cachetes', fx: 'cachetes' },
  { t: 'Tu pelo liso', d: 'Largo, negro y precioso. Incluso los días en que tú dices que no.', img: 'r-pelo', fx: 'pelo' },
  { t: 'Tu disciplina', d: 'Te cuidas con tanto amor y constancia que me inspiras. Me encanta verte tan comprometida contigo.', duo: ['a-gym', 'a-desayuno'] },
  { t: 'Tu inteligencia', d: 'Podría escucharte hablar por horas. Tienes una mente bonita y me encanta perderme en ella.', img: 'a-sombrero', pos: '55% 40%' },
  { t: 'Cómo abres tu corazón', d: 'Sé que no es fácil. Gracias por confiarme un pedacito; lo cuido como lo más bonito que tengo.', img: 'a-caras', pos: '35% 50%' },
  { t: 'Tu temperamento', d: 'Sí, a veces eres malgeniada… y hasta así te ves preciosa. No te cambiaría ni eso.', img: 'a-calle', pos: '50% 22%', fx: 'temper' },
  { t: 'Tu lado de niña', d: 'Cuando te pones mimada me derrito. Me dan ganas de abrazarte y no soltarte en un buen rato.', img: 'a-cama2', pos: '40% 40%' },
  { t: 'Cuando hablas tiernito', d: 'Esa vocecita tuya me desarma por completo. Contra eso no tengo defensa.', img: 'a-gato', pos: '40% 60%' },
  { t: 'Los besitos en mis ojos', d: 'Cuando me besas los ojos siento que me cuidas. Es de las cosas más tiernas que me han regalado.', img: 'a-beso', pos: '50% 35%' },
  { t: 'Tus cumplidos', d: 'Cuando me dices algo bonito me lo guardo, y lo repaso en mi cabeza el resto del día.' },
  { t: 'Que saques tiempo para verme', d: 'Sé lo ocupada que estás. Que me regales un ratico tuyo me hace sentir muy especial.', img: 'a-cafe', pos: '50% 30%' },
  { t: 'Tus abrazos', d: 'Ahí se me olvida todo lo demás. Es mi lugar favorito.', img: 'a-acostados', pos: '50% 40%' },
  { t: 'Tus besos', d: 'Cada uno me deja pensando en el siguiente.', img: 'a-neon', pos: '50% 62%' },
  { t: 'Tus consejos', d: 'Sabes lo curioso que soy, y contigo aprendo algo nuevo cada día. Me encanta aprender de ti.' },
  { t: 'Cuando me corriges', d: 'Lo haces con cariño y me ayudas a ver lo que yo solo no veía. Gracias por hacerme mejor.' },
  { t: 'Cuando compartes con mi familia', d: 'Verte con los míos, tan tú y tan linda, me llena el corazón.' },
  { t: 'Que me abras la puerta de la tuya', d: 'Que me dejes conocer a las personas que amas es un regalo que valoro muchísimo.' }
];
const MOVES = ['swing', 'rise', 'tilt'];
const deck = $('#deck'), countN = $('#countN'), deckHint = $('#deckHint');
let cards = [], deckI = 0, fxT = null;
RZ.forEach((r, i) => {
  const c = document.createElement('article');
  c.className = 'card' + (r.img || r.duo ? '' : ' noph');
  c.setAttribute('aria-label', `Razón ${i + 1}: ${r.t}`);
  const ph = r.duo ? `<div class="card-ph duo">${r.duo.map(k => `<img src="${IMG}${k}.webp" alt="" loading="lazy" decoding="async">`).join('')}</div>`
    : r.img ? `<div class="card-ph${r.fx === 'pelo' ? ' lines' : ''}"><img src="${IMG}${r.img}.webp" alt="" loading="lazy" decoding="async" style="object-position:${r.pos || '50% 50%'}"></div>` : '';
  c.innerHTML = `<div class="card-in">${ph}<div class="card-tx"><h3>${r.t}</h3><p>${r.d}</p></div></div>`;
  c._r = (i % 2 ? 1 : -1) * (1.5 + (i * 7 % 3)); c._fx = r.fx || MOVES[i % 3];
  cards.push(c);
});
[...cards].reverse().forEach(c => deck.appendChild(c));
const endEl = document.createElement('div'); endEl.className = 'deck-end';
endEl.innerHTML = '<p>…y contando.</p><button class="btn btn-ghost" id="reshuffle">Barajar otra vez</button>';
deck.appendChild(endEl);
function layoutDeck(anim) {
  cards.forEach((c, i) => {
    const k = i - deckI; if (k < 0) return;
    gsap.to(c, { x: 0, y: k * 10, scale: 1 - k * .045, rotation: k ? c._r : 0, rotateY: 0, autoAlpha: k > 3 ? 0 : 1, zIndex: 100 - k, duration: anim ? .7 : 0, ease: 'power3.out', overwrite: 'auto' });
  });
}
function setCount(n) {
  gsap.to(countN, { yPercent: -50, autoAlpha: 0, duration: .18, onComplete() { countN.textContent = n; gsap.fromTo(countN, { yPercent: 50, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: .35, ease: 'back.out(2)' }); } });
}
function fxTop() {
  if (fxT) { fxT.kill(); fxT = null; }
  const c = cards[deckI]; if (!c || RM) return;
  const img = $('img', c), inner = $('.card-in', c);
  gsap.set([img, inner].filter(Boolean), { clearProps: 'transform' });
  switch (c._fx) {
    case 'cachetes': fxT = gsap.timeline({ repeat: -1, repeatDelay: 1.1 }).to(img, { scaleX: 1.1, scaleY: .88, duration: .22, ease: 'power2.in' }).to(img, { scaleX: 1, scaleY: 1, duration: 1.3, ease: 'elastic.out(1.2,.28)' }); break;
    case 'temper': fxT = gsap.timeline().to(inner, { keyframes: { x: [0, -11, 10, -8, 7, -5, 4, -2, 1, 0], rotation: [0, -1.2, 1.1, -.8, .6, -.4, .2, 0] }, duration: 1.4, ease: 'power1.out' }); break;
    case 'pelo': fxT = null; break;
    case 'swing': fxT = gsap.fromTo(inner, { rotation: -5, transformOrigin: '50% 0%' }, { rotation: 0, duration: 1.4, ease: 'elastic.out(1,.3)' }); break;
    case 'rise': fxT = gsap.fromTo($$('.card-tx > *', c), { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: .08, duration: .6, ease: 'power3.out' }); break;
    default: fxT = gsap.fromTo(inner, { rotateX: 16, transformOrigin: '50% 100%' }, { rotateX: 0, duration: 1, ease: 'elastic.out(1,.5)' });
  }
}
function throwTop(dir, vx = 0, vy = 0) {
  const c = cards[deckI]; if (!c) return;
  const sx = dir || Math.sign(vx) || 1, sp = Math.min(3, Math.hypot(vx, vy));
  gsap.to(c, { x: sx * (W * .7 + 360), y: `+=${vy * 320 - 40}`, rotation: `+=${sx * (25 + sp * 30)}`, rotateY: sx * (360 + sp * 180), autoAlpha: 0, duration: RM ? .3 : .9, ease: 'power2.out', overwrite: true });
  deckI++;
  if (navigator.vibrate) navigator.vibrate(8);
  if (deckI < cards.length) { setCount(deckI + 1); layoutDeck(true); fxTop(); }
  else { gsap.set(endEl, { visibility: 'visible' }); gsap.fromTo(endEl, { autoAlpha: 0, scale: .9 }, { autoAlpha: 1, scale: 1, duration: .9, delay: .3, ease: 'power3.out' }); gsap.to(deckHint, { autoAlpha: 0 }); ready(); }
  if (deckI === 1) gsap.to(deckHint, { autoAlpha: .55, duration: .6 });
}
function reshuffle() {
  deckI = 0; gsap.to(endEl, { autoAlpha: 0, duration: .3 });
  cards.forEach((c, i) => gsap.fromTo(c, { x: 0, y: H * .7, rotation: (i % 2 ? 1 : -1) * 20, rotateY: 0, autoAlpha: 0 }, { y: i * 10, rotation: i ? c._r : 0, scale: 1 - i * .045, autoAlpha: i > 3 ? 0 : 1, zIndex: 100 - i, duration: .9, delay: (cards.length - i) * .02, ease: 'power3.out' }));
  setCount(1); setTimeout(fxTop, 900);
}
deck.addEventListener('click', e => { if (e.target.id === 'reshuffle') reshuffle(); });
(() => {
  let on = false, sx = 0, sy = 0, dx = 0, dy = 0, hist = [];
  deck.addEventListener('pointerdown', e => {
    const c = cards[deckI]; if (!c || !e.target.closest('.card') || e.target.closest('.card') !== c) return;
    on = true; sx = e.clientX; sy = e.clientY; dx = dy = 0; hist = [[e.clientX, e.clientY, performance.now()]];
    deck.setPointerCapture(e.pointerId); gsap.killTweensOf(c);
  });
  deck.addEventListener('pointermove', e => {
    if (!on) return; const c = cards[deckI];
    dx = e.clientX - sx; dy = e.clientY - sy; hist.push([e.clientX, e.clientY, performance.now()]); if (hist.length > 6) hist.shift();
    gsap.set(c, { x: dx, y: dy, rotation: dx * .07, rotateY: dx * .05, rotateX: -dy * .04 });
  });
  const up = () => {
    if (!on) return; on = false; const c = cards[deckI];
    const a = hist[0], b = hist[hist.length - 1], dt = Math.max(16, b[2] - a[2]);
    const vx = (b[0] - a[0]) / dt, vy = (b[1] - a[1]) / dt;
    if (Math.abs(dx) > Math.min(W * .22, 110) || Math.hypot(vx, vy) > .55) throwTop(Math.sign(dx || vx), vx, vy);
    else if (Math.hypot(dx, dy) < 6) throwTop(-1, -1.2, -.2);
    else gsap.to(c, { x: 0, y: 0, rotation: 0, rotateY: 0, rotateX: 0, duration: .9, ease: 'elastic.out(1,.55)' });
  };
  deck.addEventListener('pointerup', up); deck.addEventListener('pointercancel', up);
})();
S[3] = {
  prep() { layoutDeck(false); gsap.set(cards[deckI] || [], { y: 60, autoAlpha: 0 }); },
  enter() { layoutDeck(true); fxTop(); if (deckI >= cards.length) ready(); },
  leave() { if (fxT) fxT.kill(); }
};

/* ================= 4 · SÍ O NO ================= */
const QS = [
  { q: '¿Sabías que eres lo primero que pienso al despertar?', si: 'Me alegra que lo sepas. Es lo más bonito de mis mañanas.', no: 'Pues ahora ya lo sabes: eres lo primero, todos los días.' },
  { q: '¿Te han dicho hoy que eres preciosa?', si: 'Pues aquí va una vez más: eres preciosa.', no: 'Entonces te lo digo yo: eres preciosa.' },
  { q: '¿Sabías que con un solo mensaje tuyo ya me cambias el día?', si: 'Y aun así me sigue sorprendiendo cada vez.', no: 'Pues pasa siempre. Me escribes y ya estoy sonriendo.' },
  { q: '¿Sabes lo especial que eres para mí?', si: 'Más de lo que alcanzo a escribir aquí.', last: true }
];
const sino = $('#sino'), answers = [];
let qi = 0;
function renderQ(i, first) {
  const d = QS[i];
  const el = document.createElement('div'); el.className = 'q';
  el.innerHTML = `<p class="q-n">Pregunta ${i + 1} de ${QS.length}</p><h2>${d.q}</h2><div class="q-btns"><button class="btn btn-red si">Sí</button><button class="btn btn-ghost no">No</button></div><p class="q-ans" aria-live="polite"></p>`;
  const old = sino.firstElementChild;
  if (old) gsap.to(old, { rotateX: 80, y: -60, autoAlpha: 0, duration: .7, ease: 'power3.in', onComplete: () => old.remove() });
  sino.appendChild(el); if (old) gsap.set(el, { position: 'absolute', top: 0, left: 0, right: 0 });
  gsap.fromTo(el, { rotateX: -70, y: 70, autoAlpha: 0, transformOrigin: '50% 100%' }, { rotateX: 0, y: 0, autoAlpha: 1, duration: first ? .01 : 1, delay: first ? 0 : .45, ease: 'power3.out', onComplete() { gsap.set(el, { clearProps: 'position,top,left,right' }); } });
  const si = $('.si', el), no = $('.no', el), ans = $('.q-ans', el);
  const say = t => { ans.textContent = t; gsap.fromTo(ans, { autoAlpha: 0, y: 10, filter: 'blur(6px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: .8, ease: 'power3.out' }); };
  const nextQ = () => setTimeout(() => { qi++; if (qi < QS.length) renderQ(qi); else renderEnd(); }, 3400);
  si.addEventListener('click', () => {
    if (el._done) return; el._done = true; answers[i] = 'Sí';
    gsap.to(no, { autoAlpha: 0, scale: .9, duration: .4 });
    gsap.fromTo(si, { scale: 1 }, { scale: 1.06, duration: .18, yoyo: true, repeat: 1 });
    say(d.si); nextQ();
  });
  no.addEventListener('click', () => {
    if (el._done) return; el._done = true;
    if (!d.last) {                       /* el No se transforma en una respuesta bonita */
      answers[i] = 'No… y luego sí';
      gsap.to(si, { autoAlpha: 0, flexGrow: 0, width: 0, padding: 0, duration: .5, ease: 'power2.inOut' });
      gsap.to(no, { color: 'transparent', duration: .3, onComplete() {
        no.textContent = d.no;
        gsap.fromTo(no, { color: 'rgba(243,235,221,0)', letterSpacing: '.3em' }, { color: '#F3EBDD', letterSpacing: '0em', borderColor: 'rgba(208,20,44,.6)', fontFamily: '"Bodoni Moda", serif', fontStyle: 'italic', duration: .9, ease: 'power3.out' });
      } });
      nextQ();
    } else unravel(el, si, no, () => { answers[i] = 'Sí'; say(d.si); nextQ(); });
  });
}
function unravel(el, si, no, done) {          /* el No se deshace en hilo y se ata al Sí */
  const box = $('.q-btns', el), br = box.getBoundingClientRect(), a = no.getBoundingClientRect(), b = si.getBoundingClientRect();
  const x1 = a.left + a.width / 2 - br.left, y1 = a.top + a.height / 2 - br.top, x2 = b.left + b.width / 2 - br.left, y2 = b.bottom - br.top + 2;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'thread');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', `M${x1} ${y1} C ${x1} ${y1 + 50}, ${(x1 + x2) / 2} ${y2 + 40}, ${x2 + 14} ${y2 + 6} S ${x2 - 10} ${y2 - 6}, ${x2} ${y2}`);
  path.setAttribute('fill', 'none'); path.setAttribute('stroke', '#FF4058'); path.setAttribute('stroke-width', '1.8'); path.setAttribute('stroke-linecap', 'round');
  path.style.filter = 'drop-shadow(0 0 4px rgba(240,38,63,.8))';
  const knot = document.createElementNS(svg.namespaceURI, 'circle'); knot.setAttribute('cx', x2); knot.setAttribute('cy', y2); knot.setAttribute('r', 4); knot.setAttribute('fill', '#FF4058'); knot.style.opacity = 0;
  svg.append(path, knot); box.appendChild(svg);
  const L = path.getTotalLength(); gsap.set(path, { strokeDasharray: L, strokeDashoffset: L });
  gsap.timeline({ onComplete: done })
    .to(no, { color: 'transparent', duration: .25 })
    .to(no, { scaleY: .04, borderColor: '#FF4058', duration: .35, ease: 'power2.in' })
    .to(no, { scaleX: 0, transformOrigin: '50% 50%', duration: .45, ease: 'power3.in' })
    .to(path, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut' }, '-=.35')
    .to(knot, { opacity: 1, scale: 1.6, transformOrigin: 'center', duration: .3, ease: 'back.out(3)' })
    .to(si, { backgroundColor: '#D0142C', boxShadow: '0 0 30px rgba(240,38,63,.6)', duration: .5 }, '-=.1');
}
function renderEnd() {
  const old = sino.firstElementChild;
  const el = document.createElement('div'); el.className = 'q q-end';
  el.innerHTML = '<h2>Gracias por responder con el corazón.</h2><p class="q-ans" style="opacity:1">Yo también te respondo con el mío, siempre.</p>';
  if (old) gsap.to(old, { rotateX: 80, y: -60, autoAlpha: 0, duration: .7, ease: 'power3.in', onComplete: () => old.remove() });
  sino.appendChild(el); if (old) gsap.set(el, { position: 'absolute', top: 0, left: 0, right: 0 });
  gsap.fromTo(el, { rotateX: -70, y: 70, autoAlpha: 0, transformOrigin: '50% 100%' }, { rotateX: 0, y: 0, autoAlpha: 1, duration: 1, delay: .45, ease: 'power3.out', onComplete() { gsap.set(el, { clearProps: 'position,top,left,right' }); } });
  ready();
}
renderQ(0, true);
S[4] = { enter() { if (qi >= QS.length) ready(); } };

/* ================= 5 · NUESTRO ARCHIVO ================= */
const ITEMS = [
  ['risa', .5625, 1], ['cama1', .915], ['caras', 1.335], ['casco', .75, 1], ['neon', .75], ['ojos', 4.89], ['acostados', .75], ['besos', .5625, 1],
  ['dormida', .75], ['jardin', .842], ['azul', .5625, 1], ['beso', .75], ['cafe', .987], ['clip', .5625, 1], ['espejo', .622], ['gato', .75],
  ['filtro', .5625, 1], ['azul', .5625], ['rostro', .816], ['dormida', .5625, 1], ['calle', .807], ['cama2', .915], ['sombrero', .877]
];
const space = $('#space'), door = $('#door'), spaceHint = $('#spaceHint');
let its = [], TW = 0, TH = 0, built = false;
const pan = { x: 0, y: 0, vx: -.35, vy: 0, z: 1 };
function buildSpace() {
  space.innerHTML = ''; its = [];
  const base = desk() ? 215 : 128, cols = desk() ? 6 : 5, rows = 6, cw = base * 1.38, ch = base * 1.68;
  TW = cols * cw; TH = rows * ch;
  const cells = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r]);
  for (let i = cells.length - 1; i > 0; i--) { const j = (i * 7919 + 13) % (i + 1); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  ITEMS.forEach(([k, ratio, v], n) => {
    const [c, r] = cells[n];
    let w = ratio >= 1 ? base * Math.min(ratio, 1.9) : base; if (k === 'ojos') w = base * 2;
    const h = w / ratio;
    const el = document.createElement('button'); el.className = 'it'; el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.transformOrigin = '0 0';
    el.setAttribute('aria-label', v ? 'Ver video' : 'Ver foto');
    el.innerHTML = v ? `<video muted loop playsinline preload="none" poster="${VID}${k}.jpg" data-src="${VID}${k}-p.mp4"></video><span class="tag">Video</span>` : `<img src="${IMG}t-${k}.webp" alt="" loading="lazy" decoding="async">`;
    const d = .58 + ((n * 37) % 23) / 23 * .6;
    its.push({ el, k, v: !!v, w, h, d, bx: c * cw + cw / 2 + ((n * 53) % 31 - 15) / 31 * cw * .4, by: r * ch + ch / 2 + ((n * 29) % 31 - 15) / 31 * ch * .4, ph: n * 1.7 });
    el.style.zIndex = Math.round(d * 100);
    el.style.opacity = (.5 + (d - .58) / .6 * .5).toFixed(2);
    space.appendChild(el);
  });
  built = true;
}
function spaceTick(t) {
  if (!drag.on) { pan.vx *= .95; pan.vy *= .95; pan.vx += (-.32 - pan.vx) * .01; }
  pan.x += pan.vx; pan.y += pan.vy;
  const Z = pan.z, cx = W / 2, cy = H / 2;
  for (const it of its) {
    const x = mod(it.bx + pan.x * it.d, TW) - (TW - W) / 2, y = mod(it.by + pan.y * it.d, TH) - (TH - H) / 2 + Math.sin(t * .0007 + it.ph) * 7;
    const s = it.d * Z, X = cx + (x - cx) * Z, Y = cy + (y - cy) * Z;
    it.el.style.transform = `translate3d(${(X - it.w * s / 2).toFixed(1)}px,${(Y - it.h * s / 2).toFixed(1)}px,0) scale(${s.toFixed(3)})`;
  }
}
const drag = { on: false, sx: 0, sy: 0, lx: 0, ly: 0, moved: 0, target: null };
space.addEventListener('pointerdown', e => { drag.on = true; drag.sx = drag.lx = e.clientX; drag.sy = drag.ly = e.clientY; drag.moved = 0; drag.target = e.target.closest('.it'); space.setPointerCapture(e.pointerId); });
space.addEventListener('pointermove', e => {
  if (!drag.on) return; const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
  drag.lx = e.clientX; drag.ly = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  pan.x += dx; pan.y += dy; pan.vx = dx; pan.vy = dy;
});
const dragEnd = () => { if (!drag.on) return; drag.on = false; if (drag.moved < 8 && drag.target) openLB(its.find(i => i.el === drag.target)); };
space.addEventListener('pointerup', dragEnd); space.addEventListener('pointercancel', () => { drag.on = false; });
space.addEventListener('wheel', e => { e.preventDefault(); pan.vx = -e.deltaX * .25; pan.vy = -e.deltaY * .25; }, { passive: false });
space.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('.it')) openLB(its.find(i => i.el === e.target)); });
function playPreviews(on) {
  $$('video', space).forEach(v => {
    if (on) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
  });
}
function enterSpace() {
  if (inSpace) return; inSpace = true; ST[5].setAttribute('data-noswipe', '');
  if (!built) buildSpace();
  pan.z = 1; spaceTick(performance.now());
  gsap.set(space, { visibility: 'inherit', autoAlpha: 1 }); gsap.set(its.map(i => i.el), { opacity: 0 });
  const light = $('.door-light');
  gsap.timeline()
    .to('#doorBtn', { autoAlpha: 0, y: 10, duration: .3 })
    .to(light, { scaleX: W / 2.5, duration: RM ? .2 : .75, ease: 'power4.in' }, 0)
    .to(door, { autoAlpha: 0, duration: .7 }, RM ? .2 : .65)
    .to(its.map(i => i.el), { opacity: i => (.5 + (its[i].d - .58) / .6 * .5), duration: 1, stagger: { each: .04, from: 'random' }, ease: 'power2.out' }, RM ? .2 : .7)
    .to(spaceHint, { autoAlpha: 1, duration: .6 }, 1.2)
    .to(spaceHint, { autoAlpha: 0, duration: 1 }, 5);
  playPreviews(true); ready();
}
$('#doorBtn').addEventListener('click', enterSpace);
const lb = $('#lb'), lbMedia = $('#lbMedia');
function openLB(it) {
  if (!it) return; lbOpen = true; lbMedia.innerHTML = '';
  let m;
  if (it.v) {
    m = document.createElement('video'); m.src = `${VID}${it.k}.mp4`; m.poster = `${VID}${it.k}.jpg`; m.controls = true; m.playsInline = true; m.preload = 'auto';
    lbMedia.appendChild(m); m.play().catch(() => {});
    if (musicStarted && musicOn) fadeTo(.06, .6);
  } else { m = document.createElement('img'); m.src = `${IMG}a-${it.k}.webp`; m.alt = 'Recuerdo'; lbMedia.appendChild(m); }
  gsap.to(R, { alpha: 0, duration: .3 });
  gsap.set(lb, { visibility: 'visible' });
  gsap.fromTo(lb, { autoAlpha: 0 }, { autoAlpha: 1, duration: .35 });
  gsap.fromTo(m, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .6, ease: 'power3.out' });
  setTimeout(() => $('#lbClose').focus({ preventScroll: true }), 300);
}
function closeLB() {
  const v = $('video', lbMedia); if (v) v.pause();
  if (musicStarted && musicOn) fadeTo(.7, 1.2);
  gsap.to(lb, { autoAlpha: 0, duration: .35, onComplete() { lbMedia.innerHTML = ''; lbOpen = false; } });
  gsap.to(R, { alpha: 1, duration: .5 });
}
$('#lbClose').addEventListener('click', closeLB);
lb.addEventListener('click', e => { if (e.target === lb || e.target === lbMedia) closeLB(); });
S[5] = {
  prep() { if (!inSpace) { gsap.set(door, { autoAlpha: 1 }); gsap.set('.door-light', { scaleX: 1 }); } },
  enter() { if (inSpace) { playPreviews(true); ready(); } },
  leave() { playPreviews(false); }
};

/* ================= 6 · LO QUE AÚN NO TIENE FOTO ================= */
const FR = ['Una tarde cualquiera que se vuelva inolvidable', 'Tu risa por algo que todavía no te he contado', 'Un domingo sin afán', 'La próxima cosa que me enseñes'];
const frames = $('#frames');
FR.forEach((t, i) => {
  const b = document.createElement('button'); b.className = 'fr'; b.setAttribute('aria-label', t);
  b.innerHTML = `<span class="fr-box"><svg viewBox="0 0 100 125" preserveAspectRatio="none" aria-hidden="true"><defs><mask id="m${i}"><rect x="3" y="3" width="94" height="119" fill="none" stroke="#fff" stroke-width="6" pathLength="1" class="mk"/></mask></defs><rect class="st1" x="3" y="3" width="94" height="119" rx="1" vector-effect="non-scaling-stroke" mask="url(#m${i})"/></svg><span class="fr-res">Reservado para nosotros.</span></span><span class="fr-cap">${t}</span>`;
  frames.appendChild(b);
  b.addEventListener('click', () => {
    const on = !b.classList.contains('on'); b.classList.toggle('on', on);
    const res = $('.fr-res', b), st = $('.st1', b);
    if (on) {
      gsap.fromTo(res, { autoAlpha: 0, scale: .92, filter: 'blur(6px)' }, { autoAlpha: 1, scale: 1, filter: 'blur(0px)', duration: .9, ease: 'power3.out' });
      gsap.fromTo(st, { strokeDashoffset: 0 }, { strokeDashoffset: -39, duration: 1.2, ease: 'power2.out' });
      gsap.fromTo(b, { scale: .96 }, { scale: 1, duration: .8, ease: 'elastic.out(1,.4)' });
      if (navigator.vibrate) navigator.vibrate(10);
      ready();
    } else gsap.to(res, { autoAlpha: 0, duration: .4 });
  });
});
S[6] = {
  prep() { gsap.set($$('.mk', frames), { strokeDasharray: 1, strokeDashoffset: 1 }); gsap.set($$('.fr', frames), { y: 30, autoAlpha: 0 }); },
  enter() {
    gsap.to($$('.fr', frames), { y: 0, autoAlpha: 1, duration: .8, stagger: .1, ease: 'power3.out' });
    gsap.to($$('.mk', frames), { strokeDashoffset: 0, duration: RM ? .2 : 1.6, stagger: .18, ease: 'power2.inOut', delay: .2 });
  }
};

/* ================= 7 · CIERRE ================= */
const START = new Date('2026-10-22T00:00:00-05:00');
const cD = $('#cD'), cH = $('#cH'), cM = $('#cM'), ring = $('#ring');
let clockLive = false;
function since() { const m = Math.max(0, Math.floor((Date.now() - START) / 60000)); return { d: Math.floor(m / 1440), h: Math.floor((m % 1440) / 60), m: m % 60 }; }
setInterval(() => { if (!clockLive) return; const s = since(); cD.textContent = s.d; cH.textContent = s.h; cM.textContent = s.m; }, 1000);
const cws = $$('.cw'), again = $('#again');
let closeRun = 0;
S[7] = {
  ownIn: true,
  prep() { gsap.set(cws, { autoAlpha: 0 }); gsap.set(again, { autoAlpha: 0 }); },
  enter() {
    const run = ++closeRun;
    const kids = [$('.since', ST[7]), $('.clock', ST[7])];
    gsap.killTweensOf(R, 'ax,ay,len');
    const rr = ring.getBoundingClientRect(), x = rr.left + rr.width / 2, y = rr.top + rr.height / 2;
    R.mode = 'script'; R.follow = .08; R.tx = x; R.ty = y;      /* el hilo se recoge y vuelve a su dedo */
    const s0 = since();
    $('#cwDays').textContent = `${s0.d} días muy intensos, y en cada momento te vuelves más especial para mí.`;
    gsap.timeline()
      .to(R, { ax: x, ay: y, duration: RM ? .3 : 1.7, ease: 'power3.inOut' })
      .to(R, { len: 1, duration: RM ? .3 : 1.9, ease: 'power2.in' }, 0)
      .fromTo(ring, { scale: .05, autoAlpha: 0, rotate: -120 }, { scale: 1, autoAlpha: 1, rotate: 0, duration: 1.4, ease: 'expo.out' }, RM ? .3 : 1.75)
      .to(R, { alpha: 0, duration: .3 }, RM ? .3 : 1.8)
      .to(kids, { autoAlpha: 1, y: 0, duration: .9, stagger: .14, ease: 'power3.out' }, RM ? .4 : 2.1)
      .add(() => {
        const o = { d: 0, h: 0, m: 0 };
        gsap.to(o, { d: s0.d, h: s0.h, m: s0.m, duration: 1.8, ease: 'power3.out', onUpdate() { cD.textContent = Math.round(o.d); cH.textContent = Math.round(o.h); cM.textContent = Math.round(o.m); }, onComplete() { clockLive = true; } });
        gsap.to(ring, { boxShadow: '0 0 0 1.5px #ff5a6e,0 0 26px 7px rgba(240,38,63,.8),inset 0 0 20px 3px rgba(240,38,63,.6),0 0 100px 34px rgba(208,20,44,.3)', duration: 2.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
        closeWords(run);
      }, RM ? .4 : 2.3);
  },
  leave() { closeRun++; clockLive = false; gsap.killTweensOf(ring); gsap.set(ring, { autoAlpha: 0 }); gsap.set(cws, { autoAlpha: 0 }); ropeReset(W * .5, -14, 10); }
};
async function closeWords(run) {
  const T = [6500, 12500, 8500];
  await wait(1600);
  for (let k = 0; k < cws.length; k++) {
    if (run !== closeRun) return;
    if (k) gsap.to(cws[k - 1], { autoAlpha: 0, y: -12, filter: 'blur(6px)', duration: .8, ease: 'power2.in' });
    gsap.fromTo(cws[k], { autoAlpha: 0, y: 14, filter: 'blur(8px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 1.2, delay: k ? .7 : 0, ease: 'power3.out' });
    if (k < T.length) await stay(T[k], 7);
  }
  if (run === closeRun) gsap.to(again, { autoAlpha: 1, y: 0, duration: 1, delay: 2.5 });
}
$('#again').addEventListener('click', () => { if (!busy) go(1); });

/* ================= SECRETO (mantener 3 s) ================= */
const hold = $('#hold'), holdC = $('circle', hold), secret = $('#secret');
let holdTl = null, hx = 0, hy = 0;
function cancelHold() { if (holdTl) { holdTl.kill(); holdTl = null; gsap.to(hold, { opacity: 0, duration: .2 }); gsap.set(holdC, { strokeDashoffset: 164 }); } }
addEventListener('pointerdown', e => {
  if (cur === 0 || secretOpen || lbOpen || letterOpen || (cur === 2 && !hs.noteHang) || e.target.closest('button')) return;
  hx = e.clientX; hy = e.clientY; cancelHold();
  gsap.set(hold, { left: hx, top: hy }); gsap.set(holdC, { strokeDashoffset: 164 });
  holdTl = gsap.timeline({ delay: .6 }).to(hold, { opacity: 1, duration: .25 }).to(holdC, { strokeDashoffset: 0, duration: 2.4, ease: 'none' }).add(() => { holdTl = null; gsap.to(hold, { opacity: 0, duration: .2 }); openSecret(); });
});
addEventListener('pointermove', e => { if (holdTl && Math.hypot(e.clientX - hx, e.clientY - hy) > 12) cancelHold(); }, { passive: true });
addEventListener('pointerup', cancelHold); addEventListener('pointercancel', cancelHold);
function openSecret() {
  secretOpen = true; if (navigator.vibrate) navigator.vibrate(20);
  gsap.set(secret, { visibility: 'visible' });
  gsap.to(secret, { opacity: 1, duration: .6 });
  gsap.fromTo($$('p,.btn', secret), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, stagger: .2, duration: .9, ease: 'power3.out', delay: .2 });
}
function closeSecret() { gsap.to(secret, { opacity: 0, duration: .5, onComplete() { gsap.set(secret, { visibility: 'hidden' }); secretOpen = false; } }); }
$('#secretClose').addEventListener('click', closeSecret);

/* ================= BUCLE Y TAMAÑO ================= */
gsap.ticker.add(t => {
  const now = t * 1000;
  if (cur === 1) coverTick();
  if (cur === 2) hiloTick();
  if (cur === 5 && inSpace) spaceTick(now);
  ropeStep(); ropeDraw();
});
let rt = null;
addEventListener('resize', () => {
  clearTimeout(rt); rt = setTimeout(() => {
    const oldW = W; sizeCanvas();
    if (cur !== 7) ropeTo(cur, true);
    if (introWord) { introWord = makeWord($('#introWord'), 'Ana Sofía', Math.min(W * .88, 760), desk() ? 150 : 100); paintWord(introWord, 1, '#FF4058'); }
    if (hs.word && hs.word.p >= 1) { hs.word = makeWord($('#mulanWord'), 'Mulan', Math.min(W * .8, 620), desk() ? 200 : 130); paintWord(hs.word, 1, '#FF4058'); }
    if (built && (oldW >= 900) !== desk()) { buildSpace(); if (inSpace && cur === 5) playPreviews(true); }
  }, 200);
});

if (location.search.includes('dev')) window.__m = { go, hs, R, P, get cur() { return cur; }, throwTop, openLB: i => openLB(its[i]), enterSpace };
intro();
})();

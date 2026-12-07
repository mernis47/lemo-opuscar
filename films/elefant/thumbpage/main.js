import TM from './timing.js';
const cv = document.getElementById('c'), x = cv.getContext('2d');
const W = 1920, H = 1080;
const FONT = '"Inter Display","Inter",sans-serif';
const T = {}; TM.lines.forEach(l => T[l.id] = l.t);
const END = (id) => { const l = TM.lines.find(q => q.id === id); return l.t + l.d; };
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v) => { v = cl(v); return v * v * (3 - 2 * v); };
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (c1, c2, k) => `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], cl(k)))).join(',')})`;
const ORANGE = '#ff8a3d', INK = '#0d0c0e', BG = '#151416';
// seeded random
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const smoke = Array.from({ length: 16 }, () => ({ x: rnd() * W, y: rnd() * H, a: rnd() * 6.28, l: 120 + rnd() * 260, s: 0.2 + rnd() * 0.5, w: 1 + rnd() * 2 }));

function bg(t) {
  x.fillStyle = BG; x.fillRect(0, 0, W, H);
  x.lineCap = 'round';
  for (const s of smoke) {
    x.strokeStyle = 'rgba(255,255,255,0.045)'; x.lineWidth = s.w * 2;
    x.beginPath();
    for (let i = 0; i <= 30; i++) {
      const k = i / 30, px = s.x + Math.cos(s.a) * s.l * k + Math.sin(k * 9 + t * s.s) * 18;
      const py = s.y + Math.sin(s.a) * s.l * k + Math.cos(k * 7 + t * s.s * 1.3) * 18 - t * 4 * s.s;
      const yy = ((py % H) + H) % H;
      i ? x.lineTo(px, yy) : x.moveTo(px, yy);
    }
    x.stroke();
  }
  // vignette
  const g = x.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 1150);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
}

// ---------- temperature track ----------
function temp(t) {
  const steps = [[0, 20], [T.n4, 25], [T.n5, 30], [T.n6, 35], [T.n7, 40]];
  let v = 20;
  for (const [a, b] of steps) if (t >= a) v = lerp(v, b, ease((t - a) / 1.2));
  return v;
}
const heat = (v) => cl((v - 20) / 25);
const tempCol = (v) => { const k = heat(v); return k < 0.5 ? mix([90, 170, 255], [255, 200, 70], k * 2) : mix([255, 200, 70], [255, 70, 50], (k - 0.5) * 2); };

function thermo(cx, cy, v, label, a = 1) {
  x.save(); x.globalAlpha *= a; x.translate(cx, cy);
  x.lineWidth = 6; x.strokeStyle = '#f2f0ea'; x.fillStyle = '#26242a';
  rr(-20, -150, 40, 260, 20); x.fill(); x.stroke();
  x.beginPath(); x.arc(0, 140, 42, 0, 7); x.fill(); x.stroke();
  const col = label === '?' ? ORANGE : tempCol(v), lvl = label === '?' ? 0.6 + 0.2 * Math.sin(performance_t * 3) : heat(v);
  x.fillStyle = col; x.beginPath(); x.arc(0, 140, 30, 0, 7); x.fill();
  const top = lerp(80, -130, lvl); rr(-9, top, 18, 140 - top, 9); x.fill();
  for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(242,240,234,0.7)'; x.fillRect(22, -120 + i * 38, 14, 4); }
  x.font = `900 120px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'left';
  x.fillStyle = col; x.fillText(label === '?' ? '?°' : `${Math.round(v)}°`, 70, -10);
  x.restore();
}
let performance_t = 0;
function rr(px, py, w, h, r) { x.beginPath(); x.roundRect(px, py, w, h, r); }

// ---------- burner & flames ----------
function burner(cx, cy, level, t) {
  // flames
  const n = 9, w = 420;
  for (let i = 0; i < n; i++) {
    const fx = cx - w / 2 + (i + 0.5) * w / n;
    const fl = (30 + level * 110) * (0.8 + 0.25 * Math.sin(t * 11 + i * 2.1) + 0.1 * Math.sin(t * 23 + i));
    for (const [sc, col] of [[1, '#2f6cff'], [0.6, '#7fd0ff']]) {
      x.fillStyle = col; x.beginPath();
      x.moveTo(fx - 16 * sc, cy); x.quadraticCurveTo(fx - 18 * sc, cy - fl * sc * 0.5, fx, cy - fl * sc);
      x.quadraticCurveTo(fx + 18 * sc, cy - fl * sc * 0.5, fx + 16 * sc, cy); x.closePath(); x.fill();
    }
  }
  x.fillStyle = '#3a383e'; x.strokeStyle = '#f2f0ea'; x.lineWidth = 5;
  rr(cx - 260, cy, 520, 34, 10); x.fill(); x.stroke();
  rr(cx - 230, cy + 34, 30, 90, 6); x.fill(); x.stroke();
  rr(cx + 200, cy + 34, 30, 90, 6); x.fill(); x.stroke();
}

// ---------- pot ----------
function potBack(cx, cy, wv, t) { // cy = pot bottom
  const w = 480, h = 330, k = heat(wv);
  x.fillStyle = 'rgba(200,225,255,0.06)'; rr(cx - w / 2, cy - h, w, h, [10, 10, 40, 40]); x.fill();
  // water
  const wy = cy - h * 0.72;
  const g = x.createLinearGradient(0, wy, 0, cy);
  g.addColorStop(0, k < 0.4 ? 'rgba(80,150,255,0.55)' : `rgba(${Math.round(lerp(80, 255, k))},${Math.round(lerp(150, 110, k))},${Math.round(lerp(255, 70, k))},0.55)`);
  g.addColorStop(1, 'rgba(30,60,140,0.55)');
  return { w, h, wy, g, k };
}
function potFront(cx, cy, P, t) {
  const { w, h, wy, g, k } = P;
  x.save();
  x.beginPath(); x.roundRect(cx - w / 2, cy - h, w, h, [10, 10, 40, 40]); x.clip();
  x.fillStyle = g; x.beginPath(); x.moveTo(cx - w / 2, cy);
  for (let i = 0; i <= 40; i++) x.lineTo(cx - w / 2 + w * i / 40, wy + Math.sin(i * 0.7 + t * (2 + k * 8)) * (2 + k * 6));
  x.lineTo(cx + w / 2, cy); x.closePath(); x.fill();
  // bubbles
  const nb = Math.floor(4 + k * 40);
  for (let i = 0; i < nb; i++) {
    const sp = 60 + (i * 37 % 90), ph = (t * sp / 200 + i * 0.137) % 1;
    const bx = cx - w / 2 + 30 + ((i * 97) % (w - 60)) + Math.sin(t * 3 + i) * 5;
    const by = cy - 15 - ph * (cy - 15 - wy);
    x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 3;
    x.beginPath(); x.arc(bx, by, 4 + (i % 4) * 2, 0, 7); x.stroke();
  }
  x.restore();
  // glass outline + highlight
  x.strokeStyle = 'rgba(235,245,255,0.9)'; x.lineWidth = 7;
  x.beginPath(); x.moveTo(cx - w / 2 - 14, cy - h); x.lineTo(cx - w / 2, cy - h);
  x.lineTo(cx - w / 2, cy - 40); x.quadraticCurveTo(cx - w / 2, cy, cx - w / 2 + 40, cy);
  x.lineTo(cx + w / 2 - 40, cy); x.quadraticCurveTo(cx + w / 2, cy, cx + w / 2, cy - 40);
  x.lineTo(cx + w / 2, cy - h); x.lineTo(cx + w / 2 + 14, cy - h); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 10;
  x.beginPath(); x.moveTo(cx - w / 2 + 30, cy - h + 40); x.lineTo(cx - w / 2 + 30, cy - 70); x.stroke();
  // steam
  if (k > 0.3) for (let i = 0; i < 5; i++) {
    const sx = cx - 160 + i * 80, ph = (t * 0.5 + i * 0.23) % 1;
    x.strokeStyle = `rgba(255,255,255,${(k - 0.3) * 0.5 * (1 - ph)})`; x.lineWidth = 6;
    x.beginPath();
    for (let j = 0; j <= 12; j++) { const yy = cy - h - 10 - ph * 120 - j * 9; const xx = sx + Math.sin(j * 0.8 + t * 2 + i) * 12; j ? x.lineTo(xx, yy) : x.moveTo(xx, yy); }
    x.stroke();
  }
}

// ---------- frog ----------
function frog(cx, cy, s, o = {}) {
  const k = o.heat || 0, tired = o.tired || 0, t = o.t || 0;
  const body = mix([96, 196, 92], [214, 120, 80], k * 0.8), dark = mix([52, 130, 60], [150, 70, 50], k * 0.8);
  x.save(); x.translate(cx, cy); x.scale(s, s); if (o.rot) x.rotate(o.rot);
  x.lineWidth = 6; x.strokeStyle = INK; x.lineJoin = 'round';
  // back legs
  x.fillStyle = dark;
  const leg = o.legs || 0;
  for (const sd of [-1, 1]) { x.beginPath(); x.ellipse(sd * 70, 40 + leg * 30, 55, 34 + leg * 20, sd * 0.4, 0, 7); x.fill(); x.stroke(); }
  // body
  x.fillStyle = body; x.beginPath(); x.ellipse(0, 10, 95, 75, 0, 0, 7); x.fill(); x.stroke();
  x.fillStyle = 'rgba(255,255,230,0.55)'; x.beginPath(); x.ellipse(0, 40, 55, 34, 0, 0, 7); x.fill();
  // eyes
  for (const sd of [-1, 1]) {
    x.fillStyle = body; x.beginPath(); x.arc(sd * 45, -55, 34, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(sd * 45, -57, 23, 0, 7); x.fill();
    x.fillStyle = INK; x.beginPath(); x.arc(sd * 45 + (o.look || 0) * 6, -55, 11, 0, 7); x.fill();
    if (tired > 0) { // eyelid
      x.fillStyle = body; x.beginPath(); x.rect(sd * 45 - 26, -84, 52, 28 + tired * 22); x.fill();
      x.beginPath(); x.moveTo(sd * 45 - 24, -56 + tired * 22 - 1); x.lineTo(sd * 45 + 24, -56 + tired * 22 - 1); x.stroke();
    }
  }
  // mouth
  x.beginPath();
  if (o.scared) { x.ellipse(0, -5, 18, 14, 0, 0, 7); x.fillStyle = INK; x.fill(); }
  else { x.moveTo(-40, -8); x.quadraticCurveTo(0, tired > 0.3 ? -12 : 8, 40, -8); x.stroke(); }
  // sweat
  if (k > 0.35) {
    x.fillStyle = '#9fd8ff';
    for (let i = 0; i < 2; i++) { const ph = (t * 0.7 + i * 0.5) % 1; x.beginPath(); x.arc(88 - i * 176, -40 + ph * 50, 8, 0, 7); x.fill(); }
  }
  x.restore();
}

// ---------- knob + hand ----------
function knob(cx, cy, ang, a = 1) {
  x.save(); x.globalAlpha *= a;
  x.fillStyle = '#2a282e'; x.strokeStyle = '#f2f0ea'; x.lineWidth = 6;
  x.beginPath(); x.arc(cx, cy, 110, 0, 7); x.fill(); x.stroke();
  for (let i = 0; i <= 8; i++) { const q = -2.4 + i * 0.6; x.fillStyle = i < 4 ? '#5aa9ff' : i < 6 ? '#ffc04a' : '#ff5a3a'; x.beginPath(); x.arc(cx + Math.cos(q) * 140, cy + Math.sin(q) * 140, 9, 0, 7); x.fill(); }
  x.fillStyle = '#4a474f'; x.beginPath(); x.arc(cx, cy, 70, 0, 7); x.fill(); x.stroke();
  x.save(); x.translate(cx, cy); x.rotate(ang);
  x.fillStyle = '#f2f0ea'; rr(-12, -66, 24, 60, 10); x.fill();
  // hand gripping
  x.fillStyle = INK; x.strokeStyle = '#f2f0ea'; x.lineWidth = 5;
  rr(-40, -40, 80, 80, 26); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(30, 10); x.lineTo(240, 60); x.lineWidth = 46; x.strokeStyle = '#f2f0ea'; x.stroke();
  x.lineWidth = 36; x.strokeStyle = INK; x.stroke();
  x.restore(); x.restore();
}

// ---------- stickman ----------
function stick(cx, cy, s, o = {}) {
  x.save(); x.translate(cx, cy); x.scale(s, s); x.lineCap = 'round'; x.lineJoin = 'round';
  const seg = (pts) => { for (const [lw, c] of [[22, '#f2f0ea'], [12, INK]]) { x.lineWidth = lw; x.strokeStyle = c; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); } };
  const sh = o.shrug || 0;
  if (!o.sit) { seg([[0, 0], [-30, 90]]); seg([[0, 0], [30, 90]]); } else { seg([[0, 0], [50, 10], [50, 60]]); seg([[0, 0], [-30, 15], [-20, 60]]); }
  seg([[0, 0], [0, -120]]);
  seg([[0, -100], [-50 - sh * 10, -60 - sh * 70], [-75, -40 - sh * 110]]);
  seg([[0, -100], [50 + sh * 10, -60 - sh * 70], [75, -40 - sh * 110]]);
  x.fillStyle = ORANGE; x.strokeStyle = '#f2f0ea'; x.lineWidth = 5;
  x.beginPath(); x.arc(0, -165, 42, 0, 7); x.fill(); x.stroke();
  x.fillStyle = INK; x.beginPath(); x.arc(-14, -170, 5, 0, 7); x.arc(14, -170, 5, 0, 7); x.fill();
  x.lineWidth = 5; x.strokeStyle = INK; x.beginPath(); x.moveTo(-14, -146); x.lineTo(14, -146 + (o.sad ? 2 : 0)); x.stroke();
  x.restore();
}

// ---------- receipt ----------
function receipt(cx, cy, title, rows, total, a, prog) {
  x.save(); x.globalAlpha *= a; x.translate(cx, cy); x.rotate(-0.03);
  const w = 520, h = 140 + rows.length * 66 + 120;
  x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(-w / 2 + 14, -h / 2 + 18, w, h);
  x.fillStyle = '#f4f1e8'; x.beginPath(); x.moveTo(-w / 2, -h / 2); x.lineTo(w / 2, -h / 2);
  for (let i = 0; i <= 20; i++) x.lineTo(w / 2 - i * w / 20, h / 2 + (i % 2 ? -14 : 0));
  x.closePath(); x.fill();
  x.fillStyle = '#1b1a1d'; x.textBaseline = 'middle';
  x.font = `900 58px ${FONT}`; x.textAlign = 'center'; x.fillText(title, 0, -h / 2 + 70);
  x.fillRect(-w / 2 + 40, -h / 2 + 115, w - 80, 4);
  x.font = `600 44px "DejaVu Sans Mono",monospace`;
  rows.forEach((r, i) => {
    const vis = cl(prog * rows.length - i); if (vis <= 0) return;
    x.globalAlpha = a * vis; const yy = -h / 2 + 165 + i * 66;
    x.textAlign = 'left'; x.fillStyle = '#1b1a1d'; x.fillText(r[0], -w / 2 + 44, yy);
    x.textAlign = 'right'; x.fillStyle = r[2] ? '#d8432f' : '#1b1a1d'; x.fillText(r[1], w / 2 - 44, yy);
  });
  x.globalAlpha = a; x.fillStyle = '#1b1a1d'; x.fillRect(-w / 2 + 40, h / 2 - 120, w - 80, 4);
  x.font = `900 52px ${FONT}`; x.textAlign = 'left'; x.fillText(total[0], -w / 2 + 44, h / 2 - 66);
  x.textAlign = 'right'; x.fillStyle = '#d8432f'; x.fillText(total[1], w / 2 - 44, h / 2 - 66);
  x.restore();
}

function label(txt, cx, cy, size, col = '#f2f0ea', a = 1, align = 'center') {
  x.save(); x.globalAlpha *= a; x.font = `900 ${size}px ${FONT}`; x.textAlign = align; x.textBaseline = 'middle';
  x.lineWidth = size * 0.16; x.strokeStyle = INK; x.lineJoin = 'round'; x.strokeText(txt, cx, cy);
  x.fillStyle = col; x.fillText(txt, cx, cy); x.restore();
}

// ---------- scenes ----------
const GY = 800; // ground line
function ground() {
  x.strokeStyle = 'rgba(242,240,234,0.35)'; x.lineWidth = 5;
  x.beginPath(); x.moveTo(80, GY); x.lineTo(W - 80, GY); x.stroke();
}
// elephant facing right; s scale; pull = lean back 0..1; o.sad, o.sit, o.tear
function elephant(cx, cy, s, o = {}) {
  const pull = o.pull || 0, t = o.t || 0, sit = o.sit || 0;
  x.save(); x.translate(cx, cy); x.scale(s, s); x.rotate(-pull * 0.08);
  x.lineWidth = 7; x.strokeStyle = INK; x.lineJoin = 'round'; x.lineCap = 'round';
  const body = '#9aa3b4', dark = '#7a8396', ear = '#b8bfcc';
  // legs (4)
  const legs = [[-120, 1], [-60, 0], [70, 1], [130, 0]];
  for (const [lx, back] of legs) {
    x.fillStyle = back ? dark : body;
    const lh = sit ? 40 : 130;
    rr(lx - 30, -10 - (sit ? 0 : 0), 60, lh, 18); x.fill(); x.stroke();
  }
  // body
  x.fillStyle = body; x.beginPath(); x.ellipse(0, -90 + (sit ? 80 : 0), 200, 135, 0, 0, 7); x.fill(); x.stroke();
  // tail
  x.beginPath(); x.moveTo(-195, -110 + sit * 80); x.quadraticCurveTo(-240, -60 + sit * 80, -225, -20 + sit * 80); x.stroke();
  // head
  const hy = -150 + sit * 80;
  // ear (behind head)
  x.fillStyle = ear; x.beginPath(); x.ellipse(120, hy + 10, 70, 95, -0.2 + Math.sin(t * 2) * 0.05, 0, 7); x.fill(); x.stroke();
  x.fillStyle = body; x.beginPath(); x.arc(200, hy, 90, 0, 7); x.fill(); x.stroke();
  // trunk
  x.lineWidth = 46; x.strokeStyle = INK;
  const tr = () => { x.beginPath(); x.moveTo(260, hy + 20); x.quadraticCurveTo(310, hy + 120, 290 + (o.trunkUp || 0) * 40, hy + 190 - (o.trunkUp || 0) * 150); x.stroke(); };
  tr(); x.lineWidth = 32; x.strokeStyle = body; tr();
  x.lineWidth = 7; x.strokeStyle = INK;
  // eye
  x.fillStyle = INK; x.beginPath(); x.arc(215, hy - 20, 9, 0, 7); x.fill();
  if (o.sad) { x.beginPath(); x.moveTo(195, hy - 45); x.lineTo(238, hy - 38); x.stroke(); }
  if (o.tear) { const ph = (t * 0.6) % 1; x.fillStyle = '#7fc4ff'; x.beginPath(); x.arc(222, hy - 5 + ph * 60, 9, 0, 7); x.fill(); }
  if (o.strain) { x.beginPath(); x.moveTo(200, hy - 42); x.lineTo(232, hy - 30); x.stroke(); for (let i = 0; i < 3; i++) { x.fillStyle = '#9fd8ff'; x.beginPath(); x.arc(110 - i * 20, hy - 90 + ((t * 0.8 + i * 0.3) % 1) * 40, 7, 0, 7); x.fill(); } }
  x.restore();
}
function stake(px, py, wob = 0) {
  x.save(); x.translate(px, py); x.rotate(wob);
  x.fillStyle = '#8a6a4a'; x.strokeStyle = INK; x.lineWidth = 6;
  rr(-14, -70, 28, 110, 6); x.fill(); x.stroke();
  x.restore();
}
function rope(ax, ay, bx, by, sag, col = '#e8d9b0', w = 6) {
  x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round';
  x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo((ax + bx) / 2, Math.max(ay, by) + sag, bx, by); x.stroke();
}
function counter(txt, sub, col = '#f2f0ea', a = 1) {
  label(txt, 90, 120, 110, col, a, 'left');
  if (sub) label(sub, 95, 215, 46, 'rgba(242,240,234,0.8)', a, 'left');
}

function sceneElephant(t) {
  ground();
  if (t < T.n2) { // big elephant, thin rope
    const lt = t;
    const z = 1 + 0.06 * ease(lt / 6);
    x.save(); x.translate(W / 2, GY); x.scale(z, z); x.translate(-W / 2, -GY);
    stake(560, GY - 30);
    rope(575, GY - 70, 960 - 120, GY - 30, 25);
    elephant(1000, GY - 120, 1.25, { t });
    x.restore();
    label('nur ein dünnes Seil', 470, GY - 170, 50, ORANGE, ease((lt - 3.2) / 0.4));
    counter('4.000 kg', 'Elefant', '#f2f0ea', ease((lt - 0.8) / 0.4));
    return;
  }
  if (t < T.n5) { // baby pulling
    const lt = t - T.n2;
    const tries = t > T.n4;
    const pullAmt = t < T.n3 ? 0 : t < T.n4 + 3.2 ? Math.max(0, Math.sin((t - T.n3) * 3.2)) : 0;
    const giveUp = ease((t - T.n4 - 3.0) / 0.8);
    const ex = 1060 + pullAmt * 35;
    stake(760, GY - 30, -pullAmt * 0.03);
    rope(775, GY - 70, ex - 60, GY - 18, 4 - pullAmt * 4);
    elephant(ex, GY - 60, 0.62, { t, pull: pullAmt, strain: pullAmt > 0.3, sad: giveUp > 0.5, sit: giveUp, tear: giveUp > 0.8 });
    // day counter
    let day = 1;
    if (t > T.n4) day = Math.min(30, 1 + Math.floor((t - T.n4) * 9));
    counter(`Tag ${day}`, 'Baby-Elefant', '#5aa9ff', ease(lt / 0.4));
    // strength bar vs stake
    const bw = 360;
    x.fillStyle = 'rgba(255,255,255,0.12)'; rr(1400, 140, bw, 34, 17); x.fill();
    x.fillStyle = '#5aa9ff'; rr(1400, 140, bw * 0.25, 34, 17); x.fill();
    label('Kraft', 1400, 110, 38, '#f2f0ea', 1, 'left');
    x.fillStyle = 'rgba(255,255,255,0.12)'; rr(1400, 230, bw, 34, 17); x.fill();
    x.fillStyle = '#c99a6a'; rr(1400, 230, bw * 0.5, 34, 17); x.fill();
    label('Pflock', 1400, 200, 38, '#f2f0ea', 1, 'left');
    if (giveUp > 0) label('aufgegeben', 1060, GY - 260, 64, ORANGE, giveUp);
    return;
  }
  // grown elephant standing still
  const lt = t - T.n5;
  stake(560, GY - 30);
  const ropeA = 1 - 0.85 * ease((t - T.n7) / 1.2);
  x.save(); x.globalAlpha *= ropeA; rope(575, GY - 70, 960 - 120, GY - 30, 25); x.restore();
  elephant(1000, GY - 120, 1.25, { t, sad: t > T.n6 });
  counter('4.000 kg', 'Jahre später', '#f2f0ea', ease(lt / 0.4));
  // strength bars: huge vs small
  const bw = 360, gk = ease((lt - 1) / 1.2);
  x.save(); x.globalAlpha *= 1 - ease((t - T.n7 - 0.6) / 0.4);
  x.fillStyle = 'rgba(255,255,255,0.12)'; rr(1400, 140, bw, 34, 17); x.fill();
  x.fillStyle = '#7fe07a'; rr(1400, 140, bw * lerp(0.25, 1, gk), 34, 17); x.fill();
  label('Kraft', 1400, 110, 38, '#f2f0ea', 1, 'left');
  x.fillStyle = 'rgba(255,255,255,0.12)'; rr(1400, 230, bw, 34, 17); x.fill();
  x.fillStyle = '#c99a6a'; rr(1400, 230, bw * 0.5, 34, 17); x.fill();
  label('Pflock', 1400, 200, 38, '#f2f0ea', 1, 'left');
  x.restore();
  if (t > T.n5 + 3.2 && t < T.n6) label('ein Ruck = frei', 470, GY - 170, 56, '#7fe07a', ease((t - T.n5 - 3.2) / 0.3));
  // memory bubble
  const ma = ease((t - T.n7 - 1.0) / 0.5);
  if (ma > 0) {
    x.save(); x.globalAlpha *= ma;
    x.fillStyle = 'rgba(242,240,234,0.12)'; x.strokeStyle = '#f2f0ea'; x.lineWidth = 5;
    x.beginPath(); x.ellipse(1360, 330, 230, 150, 0, 0, 7); x.fill(); x.stroke();
    for (const [bx, by, r] of [[1230, 480, 22], [1200, 520, 14]]) { x.beginPath(); x.arc(bx, by, r, 0, 7); x.fill(); x.stroke(); }
    stake(1260, 400); rope(1272, 370, 1340, 395, 3);
    elephant(1400, 390, 0.28, { t, sad: true, sit: 1 });
    x.restore();
    label('ERINNERUNG', 1360, 135, 56, ORANGE, ma);
  }
}

function sceneMirror(t) { // n8
  const lt = t - T.n8;
  ground();
  stake(760, GY - 30);
  rope(775, GY - 50, 950, GY - 5, 10);
  stick(980, GY - 90, 1.3, { sad: true });
  label('Dummer Elefant?', 960, 220, 100, '#f2f0ea', ease(lt / 0.4));
  label('Und dein Seil?', 960, 340, 80, ORANGE, ease((lt - 2.2) / 0.4));
}

function sceneTerm(t) { // n9, n10
  const lt = t - T.n9;
  if (t < T.n10) {
    label('ERLERNTE', 960, 330, 140, ORANGE, ease(lt / 0.5));
    label('HILFLOSIGKEIT', 960, 480, 140, ORANGE, ease((lt - 0.3) / 0.5));
    label('Martin Seligman · 1967', 960, 640, 60, '#f2f0ea', ease((lt - 2.8) / 0.5));
    return;
  }
  const l2 = t - T.n10;
  // attempts: bars shrink, then a door that is open
  label('Versuche', 300, 200, 50, '#f2f0ea', 1, 'left');
  const n = cl(Math.floor(l2 / 0.45) + 1, 0, 8);
  for (let i = 0; i < 8; i++) {
    const h = 380 * Math.pow(0.68, i);
    x.fillStyle = i < n ? (i < 6 ? '#ff5a3a' : 'rgba(255,90,58,0.4)') : 'rgba(255,255,255,0.08)';
    rr(300 + i * 90, 700 - h, 60, h, 10); x.fill();
    if (i < n && i < 6) label('✕', 330 + i * 90, 740, 40, '#ff5a3a');
  }
  const da = ease((l2 - 3.6) / 0.5);
  if (da > 0) {
    x.save(); x.globalAlpha *= da;
    x.strokeStyle = '#7fe07a'; x.lineWidth = 10; rr(1330, 280, 260, 420, 10); x.stroke();
    x.fillStyle = 'rgba(127,224,122,0.18)'; x.beginPath(); x.moveTo(1330, 280); x.lineTo(1450, 320); x.lineTo(1450, 740); x.lineTo(1330, 700); x.closePath(); x.fill(); x.stroke();
    x.restore();
    label('wäre längst offen', 1460, 790, 54, '#7fe07a', da);
  }
}

function stamp(txt, cx, cy, a, rot = -0.2) {
  if (a <= 0) return;
  x.save(); x.globalAlpha *= a; x.translate(cx, cy); x.rotate(rot); x.scale(1 + 0.4 * (1 - a), 1 + 0.4 * (1 - a));
  x.strokeStyle = '#ff3a3a'; x.lineWidth = 8; rr(-170, -50, 340, 100, 12); x.stroke();
  x.font = `900 62px ${FONT}`; x.fillStyle = '#ff3a3a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 0, 4);
  x.restore();
}
function letter(cx, cy, a) {
  x.save(); x.globalAlpha *= a; x.fillStyle = '#f4f1e8'; x.strokeStyle = INK; x.lineWidth = 4;
  rr(cx - 170, cy - 110, 340, 220, 10); x.fill(); x.stroke();
  x.fillStyle = '#9a968e'; for (let i = 0; i < 4; i++) x.fillRect(cx - 130, cy - 60 + i * 34, 200 + (i % 2) * 60, 12);
  x.restore();
}
function sceneLife(t) { // n11, n12
  ground();
  if (t < T.n12) {
    const lt = t - T.n11;
    for (let i = 0; i < 3; i++) {
      const a0 = 0.3 + i * 1.1;
      letter(520 + i * 70, 380 + i * 60, ease((lt - a0) / 0.3));
      stamp('ABGELEHNT', 520 + i * 70, 380 + i * 60, ease((lt - a0 - 0.5) / 0.25));
    }
    const stop = ease((lt - 4.2) / 0.5);
    stick(1350, GY - 90, 1.3, { sad: lt > 2, shrug: 0 });
    label('Bewerbung', 1350, 300, 64, '#f2f0ea', 1 - stop);
    label('nie wieder', 1350, 300, 72, ORANGE, stop);
    return;
  }
  const lt = t - T.n12;
  stick(760, GY - 90, 1.3, { sad: lt > 4 });
  for (let i = 0; i < 3; i++) {
    const a = ease((lt - 0.3 - i * 0.9) / 0.3) * (1 - ease((lt - 4.0) / 0.5));
    if (a <= 0) continue;
    x.save(); x.globalAlpha *= a; x.fillStyle = '#f4f1e8';
    rr(860 + i * 40, 260 + i * 120 - 60, 360, 100, 30); x.fill();
    x.fillStyle = '#9a968e'; x.fillRect(900 + i * 40, 250 + i * 120 - 60 + 40, 260, 14);
    x.restore();
  }
  // others ignoring: three small stickmen turned away
  for (let i = 0; i < 3; i++) stick(1400 + i * 150, GY - 70, 0.8, {});
  label('…', 1550, 420, 90, '#cfcbd4', ease((lt - 2.5) / 0.4));
  label('schweigt', 760, 340, 72, ORANGE, ease((lt - 4.4) / 0.4));
}

function sceneEndEl(t) { // n13, n14
  ground();
  const lt = t - T.n13;
  const pull = t < T.n14 ? Math.max(0, Math.sin(lt * 2.4)) * ease((lt - 1.5) / 0.5) : 0.6 + 0.2 * Math.sin(t * 3);
  const wob = -pull * 0.25 * ease((lt - 2.5) / 1);
  stake(620, GY - 30, wob);
  rope(635, GY - 50, 900 - pull * 20, GY - 120, 15 - pull * 15, '#e8d9b0', 8);
  stick(960 + pull * 30, GY - 90, 1.4, { sad: false });
  label('stark genug', 1450, 300, 90, '#7fe07a', ease((lt - 0.8) / 0.4) * (t < T.n14 ? 1 : 0));
  if (t > T.n14) {
    const l2 = t - T.n14;
    label('Welches Seil', 1450, 280, 96, '#f2f0ea', ease(l2 / 0.4));
    label('hält dich fest?', 1450, 400, 96, ORANGE, ease((l2 - 0.4) / 0.4));
  }
  const ea = ease((t - (TM.total - 2.6)) / 0.6);
  if (ea > 0) {
    x.save(); x.globalAlpha = ea; x.fillStyle = 'rgba(13,12,14,0.88)'; x.fillRect(0, 0, W, H); x.restore();
    label('SCHATTENCHRONIK', 960, 500, 110, '#f2f0ea', ea);
    label('Abonnieren und weiterziehen.', 960, 620, 54, ORANGE, ea);
  }
}

const scenes = [
  { a: 0, b: T.n8, f: sceneElephant },
  { a: T.n8, b: T.n9, f: sceneMirror },
  { a: T.n9, b: T.n11, f: sceneTerm },
  { a: T.n11, b: T.n13, f: sceneLife },
  { a: T.n13, b: 1e9, f: sceneEndEl },
];

// ---------- subtitles ----------
const KEY = /\d|Seil|Pflock|Hilflosigkeit|Seligman|Erinnerung|Tonnen|stark|abgelehnt|schweigst/i;
const chunks = TM.lines.map(l => {
  const out = []; let cur = [];
  l.words.forEach((w, i) => { cur.push(w); if (/[.,:?!]$/.test(w[0]) || cur.length >= 5) { out.push(cur); cur = []; } });
  if (cur.length) out.push(cur); return out;
});
function subs(t) {
  let li = -1; TM.lines.forEach((l, i) => { if (t >= l.t - 0.05 && t < l.t + l.d + 0.35) li = i; });
  if (li < 0) return;
  const ch = chunks[li]; let c = ch[0];
  for (const q of ch) if (t >= q[0][1] - 0.05) c = q;
  x.font = `900 66px ${FONT}`; x.textBaseline = 'middle';
  const sp = 22, widths = c.map(w => x.measureText(w[0]).width), tot = widths.reduce((a, b) => a + b, 0) + sp * (c.length - 1);
  let px = W / 2 - tot / 2; const py = 975;
  c.forEach((w, i) => {
    const on = t >= w[1] - 0.04; if (!on) { px += widths[i] + sp; return; }
    const pop = 1 + 0.12 * (1 - ease((t - w[1]) / 0.15));
    x.save(); x.translate(px + widths[i] / 2, py); x.scale(pop, pop);
    x.lineWidth = 14; x.strokeStyle = INK; x.lineJoin = 'round'; x.textAlign = 'center';
    x.strokeText(w[0], 0, 0); x.fillStyle = KEY.test(w[0]) ? ORANGE : '#ffffff'; x.fillText(w[0], 0, 0);
    x.restore(); px += widths[i] + sp;
  });
}

function handle() {
  x.save(); x.globalAlpha = 0.75; x.font = `700 34px ${FONT}`; x.textAlign = 'right'; x.textBaseline = 'middle';
  x.fillStyle = '#cfcbd4'; x.fillText('@schattenchronik', W - 50, 60);
  x.strokeStyle = '#cfcbd4'; x.lineWidth = 4; x.beginPath(); x.arc(W - 50 - x.measureText('@schattenchronik').width - 30, 60, 15, 0, 7); x.stroke();
  x.restore();
}

window.DUR = TM.total;
window.render = (t) => {
  bg(t); ground();
  stake(250, GY - 30);
  rope(265, GY - 70, 560, GY - 30, 25);
  elephant(700, GY - 120, 1.2, { t: 1, sad: true, tear: true });
  x.save(); x.fillStyle = 'rgba(242,240,234,0.12)'; x.strokeStyle = '#f2f0ea'; x.lineWidth = 5;
  x.beginPath(); x.ellipse(480, 230, 190, 120, 0, 0, 7); x.fill(); x.stroke();
  stake(400, 280); rope(412, 250, 470, 270, 3); elephant(530, 270, 0.24, { t: 1, sad: true, sit: 1 }); x.restore();
  label('WELCHES', 1450, 330, 150, '#ffffff');
  label('SEIL HÄLT', 1450, 490, 150, '#ffffff');
  label('DICH?', 1450, 660, 180, ORANGE);
};
document.fonts.load(`900 66px ${FONT}`).then(() => { window.render(0); window.READY = true; });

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
const GY = 820;
function ground() { x.strokeStyle = 'rgba(242,240,234,0.35)'; x.lineWidth = 5; x.beginPath(); x.moveTo(80, GY); x.lineTo(W - 80, GY); x.stroke(); }
function card(cx, cy, w, h, a, txt, col = '#1b1a1d', rot = 0) {
  if (a <= 0) return;
  x.save(); x.globalAlpha *= a; x.translate(cx, cy); x.rotate(rot);
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(-w / 2 + 8, -h / 2 + 10, w, h);
  x.fillStyle = '#f4f1e8'; rr(-w / 2, -h / 2, w, h, 10); x.fill();
  if (txt) { x.fillStyle = col; x.font = `800 ${Math.round(h * 0.32)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 0, 2); }
  x.restore();
}
function loop(cx, cy, r, open, col, a = 1, t = 0) { // open loop = ring with gap that spins
  x.save(); x.globalAlpha *= a; x.strokeStyle = col; x.lineWidth = 12; x.lineCap = 'round';
  x.beginPath();
  if (open) x.arc(cx, cy, r, t * 2, t * 2 + Math.PI * 1.55); else x.arc(cx, cy, r, 0, 7);
  x.stroke();
  if (!open) { x.lineWidth = 9; x.beginPath(); x.moveTo(cx - r * 0.4, cy); x.lineTo(cx - r * 0.1, cy + r * 0.3); x.lineTo(cx + r * 0.45, cy - r * 0.35); x.stroke(); }
  x.restore();
}
function table(cx) {
  x.fillStyle = '#3a383e'; x.strokeStyle = '#f2f0ea'; x.lineWidth = 5;
  rr(cx - 150, GY - 150, 300, 24, 8); x.fill(); x.stroke();
  rr(cx - 12, GY - 126, 24, 126, 4); x.fill(); x.stroke();
  // cups
  for (const dx of [-80, 60]) { x.fillStyle = '#f4f1e8'; rr(cx + dx, GY - 190, 40, 40, 8); x.fill(); x.strokeStyle = '#f4f1e8'; x.lineWidth = 5; x.beginPath(); x.arc(cx + dx + 46, GY - 170, 10, -1.5, 1.5); x.stroke(); }
}
function tray(sx, sy) { x.strokeStyle = '#f2f0ea'; x.lineWidth = 8; x.beginPath(); x.moveTo(sx - 60, sy); x.lineTo(sx + 60, sy); x.stroke(); }

function sceneCafe(t) {
  ground();
  const orders = ['2× Kaffee', 'Kuchen', 'Tee', 'Bier'];
  table(420); table(1500);
  stick(960, GY - 90, 1.35, {});
  tray(1060, GY - 230);
  label('BERLIN · 1920er', 960, 120, 52, 'rgba(242,240,234,0.7)', ease(t / 0.5));
  const paid = t > T.n2 + 1.2;
  orders.forEach((o, i) => {
    const a0 = 0.5 + i * 0.5;
    const ox = 960 + (i - 1.5) * 230, oy = 300 + Math.sin(t * 2 + i) * 8;
    const fade = paid ? 1 - ease((t - T.n2 - 1.4 - i * 0.15) / 0.4) : 1;
    card(ox, oy, 200, 90, ease((t - a0) / 0.3) * fade, o, '#1b1a1d', (i - 1.5) * 0.04);
  });
  if (t > T.n2 + 0.6) {
    const a = ease((t - T.n2 - 0.6) / 0.3) * (1 - ease((t - T.n3 + 0.6) / 0.4));
    x.save(); x.globalAlpha *= a; x.translate(1500, 560); x.rotate(-0.15);
    x.strokeStyle = '#7fe07a'; x.lineWidth = 8; rr(-150, -45, 300, 90, 12); x.stroke();
    x.font = `900 56px ${FONT}`; x.fillStyle = '#7fe07a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BEZAHLT', 0, 4); x.restore();
    if (paid) label('?', 960, 360, 140, ORANGE, ease((t - T.n2 - 2.0) / 0.3));
  }
}

function namecard(cx, cy, name, sub, a, col) {
  if (a <= 0) return;
  x.save(); x.globalAlpha *= a;
  x.fillStyle = 'rgba(242,240,234,0.08)'; x.strokeStyle = col; x.lineWidth = 6; rr(cx - 300, cy - 300, 600, 640, 30); x.fill(); x.stroke();
  x.restore();
  stick(cx, cy + 210, 1.1, {});
  label(name, cx, cy - 210, 64, col, a);
  label(sub, cx, cy - 140, 40, '#f2f0ea', a);
}
function scenePeople(t) {
  namecard(560, 480, 'Kurt Lewin', 'Psychologe', ease((t - T.n3 - 0.6) / 0.4), '#5aa9ff');
  namecard(1360, 480, 'Bluma Zeigarnik', 'Studentin · Berlin', ease((t - T.n4) / 0.4), ORANGE);
  label('Warum?', 1360, 980 - 60, 0, ORANGE, 0);
}

function sceneExperiment(t) {
  const lt = t - T.n5;
  label('AUFGABEN', 960, 110, 64, '#f2f0ea', ease(lt / 0.3));
  // 6 tasks: 3 finished, 3 interrupted
  for (let i = 0; i < 6; i++) {
    const done = i % 2 === 0, cx = 360 + i * 240, cy = 380;
    const a = ease((lt - 0.3 - i * 0.2) / 0.3);
    card(cx, cy, 200, 200, a, '');
    if (a <= 0) continue;
    const prog = done ? ease((lt - 1.6 - i * 0.1) / 1.2) : Math.min(0.5, ease((lt - 1.6 - i * 0.1) / 1.2));
    x.save(); x.globalAlpha *= a;
    x.fillStyle = 'rgba(0,0,0,0.15)'; rr(cx - 80, cy + 50, 160, 22, 11); x.fill();
    x.fillStyle = done ? '#3aa860' : '#e0703a'; rr(cx - 80, cy + 50, 160 * prog, 22, 11); x.fill();
    x.restore();
    const endA = ease((lt - 3.2 - i * 0.1) / 0.3);
    if (done) loop(cx, cy - 20, 50, false, '#3aa860', endA);
    else { x.save(); x.globalAlpha *= endA; x.strokeStyle = '#e0503a'; x.lineWidth = 12; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - 20, cy - 60); x.lineTo(cx - 20, cy + 10); x.moveTo(cx + 20, cy - 60); x.lineTo(cx + 20, cy + 10); x.stroke(); x.restore(); }
  }
  label('beendet', 360 + 2 * 240, 560, 46, '#7fe07a', ease((lt - 3.6) / 0.4) * (t < T.n6 ? 1 : 0));
  label('unterbrochen', 360 + 3 * 240, 620, 46, ORANGE, ease((lt - 4.2) / 0.4) * (t < T.n6 ? 1 : 0));
  if (t > T.n6) { // memory question → bars
    const l2 = t - T.n6;
    label('Woran erinnerst du dich?', 960, 640, 60, '#f2f0ea', ease(l2 / 0.4) * (1 - ease((t - T.n7) / 0.3)));
    if (t > T.n7) {
      const l3 = t - T.n7, g = ease((l3 - 0.3) / 1.4);
      x.fillStyle = '#3aa860'; rr(560, 830 - 260 * g * 0.52, 200, 260 * g * 0.52, 12); x.fill();
      x.fillStyle = ORANGE; rr(1160, 830 - 260 * g, 200, 260 * g, 12); x.fill();
      label('beendet', 660, 880, 40, '#7fe07a', g);
      label('unterbrochen', 1260, 880, 40, ORANGE, g);
      label('×2', 1260, 830 - 260 * g - 60, 90, ORANGE, ease((l3 - 1.6) / 0.3));
    }
  }
}

function sceneTerm(t) { // n8, n9
  if (t < T.n9) {
    const lt = t - T.n8;
    label('ZEIGARNIK-', 960, 380, 150, ORANGE, ease(lt / 0.4));
    label('EFFEKT', 960, 540, 150, ORANGE, ease((lt - 0.2) / 0.4));
    label('Bluma Zeigarnik · 1927', 960, 690, 56, '#f2f0ea', ease((lt - 0.8) / 0.4));
    return;
  }
  const lt = t - T.n9;
  // head outline with loops inside
  x.strokeStyle = '#f2f0ea'; x.lineWidth = 8; x.beginPath(); x.arc(760, 470, 280, 0, 7); x.stroke();
  x.beginPath(); x.moveTo(600, 720); x.lineTo(620, 860); x.moveTo(920, 720); x.lineTo(900, 860); x.stroke();
  const items = [[680, 380, 1], [850, 420, 1], [740, 560, 1], [640, 520, 0], [860, 580, 0]];
  items.forEach(([px, py, open], i) => {
    const a = ease((lt - 0.3 - i * 0.25) / 0.3);
    if (open) loop(px, py, 52, true, ORANGE, a, t + i);
    else loop(px, py, 44, false, 'rgba(127,224,122,0.6)', a * (1 - 0.8 * ease((lt - 2.5) / 1)));
  });
  label('offen = bleibt', 1450, 420, 64, ORANGE, ease((lt - 1.2) / 0.4));
  label('erledigt = weg', 1450, 540, 64, '#7fe07a', ease((lt - 2.6) / 0.4));
}

function sceneLife(t) { // n10, n11, n12
  if (t < T.n11) { // night, bed
    const lt = t - T.n10;
    x.fillStyle = '#f4e9b8'; x.beginPath(); x.arc(1600, 200, 70, 0, 7); x.fill();
    x.fillStyle = BG; x.beginPath(); x.arc(1630, 180, 64, 0, 7); x.fill();
    // bed
    x.fillStyle = '#3a383e'; x.strokeStyle = '#f2f0ea'; x.lineWidth = 6; rr(500, 640, 900, 90, 14); x.fill(); x.stroke();
    x.fillStyle = '#5a5a8a'; rr(640, 600, 760, 70, 30); x.fill(); x.stroke();
    x.fillStyle = ORANGE; x.beginPath(); x.arc(580, 600, 46, 0, 7); x.fill(); x.stroke();
    x.fillStyle = INK; x.beginPath(); x.arc(568, 590, 6, 0, 7); x.arc(596, 590, 6, 0, 7); x.fill();
    // mail icon above head
    const a = ease((lt - 0.8) / 0.4);
    x.save(); x.globalAlpha *= a; x.translate(700, 360 + Math.sin(t * 2) * 8);
    x.fillStyle = '#f4f1e8'; rr(-110, -70, 220, 140, 12); x.fill();
    x.strokeStyle = '#1b1a1d'; x.lineWidth = 6; x.beginPath(); x.moveTo(-110, -70); x.lineTo(0, 10); x.lineTo(110, -70); x.stroke();
    x.restore();
    loop(860, 300, 40, true, ORANGE, a, t);
    label('03:12', 1500, 420, 90, '#f2f0ea', ease((lt - 0.4) / 0.4));
    return;
  }
  if (t < T.n12) { // TV cliffhanger
    const lt = t - T.n11;
    x.fillStyle = '#26242a'; x.strokeStyle = '#f2f0ea'; x.lineWidth = 8; rr(1000, 260, 640, 380, 20); x.fill(); x.stroke();
    x.fillRect(1300, 640, 40, 60); x.strokeRect(1300, 640, 40, 60);
    label('Fortsetzung', 1320, 410, 64, '#f2f0ea', ease((lt - 0.4) / 0.3));
    label('folgt…', 1320, 490, 64, ORANGE, ease((lt - 0.8) / 0.3));
    // couch + stick
    x.fillStyle = '#5a5a8a'; x.strokeStyle = '#f2f0ea'; x.lineWidth = 6; rr(300, 640, 460, 120, 30); x.fill(); x.stroke();
    stick(530, 640, 1.2, { sit: true });
    label('Nur noch eine Folge…', 530, 300, 54, '#f2f0ea', ease((lt - 1.6) / 0.4));
    return;
  }
  const lt = t - T.n12;
  ground();
  stick(960, GY - 90, 1.4, { sad: true });
  const n = Math.min(12, Math.floor(lt * 3));
  for (let i = 0; i < n; i++) {
    const an = -Math.PI / 2 + (i - 5.5) * 0.26, r = 330 + (i % 3) * 70;
    loop(960 + Math.cos(an) * r, GY - 330 + Math.sin(an) * r * 0.75, 34, true, ORANGE, ease((lt - i / 3) / 0.3), t + i);
  }
  label('Kopf voll', 1550, 700, 72, ORANGE, ease((lt - 2) / 0.4));
}

function sceneTrick(t) { // n13
  const lt = t - T.n13;
  // notepad
  x.fillStyle = '#f4f1e8'; rr(520, 180, 520, 640, 16); x.fill();
  x.fillStyle = '#d8432f'; x.fillRect(520, 180, 520, 40);
  const items = ['Mail schreiben', 'Arzt anrufen', 'Steuer', 'Geschenk kaufen'];
  items.forEach((s, i) => {
    const a = ease((lt - 0.3 - i * 0.4) / 0.3);
    x.save(); x.globalAlpha *= a; x.fillStyle = '#1b1a1d'; x.font = `700 44px ${FONT}`; x.textBaseline = 'middle';
    x.strokeStyle = '#1b1a1d'; x.lineWidth = 4; x.strokeRect(570, 290 + i * 120, 40, 40);
    x.fillText(s, 640, 312 + i * 120);
    const chk = ease((lt - 3.5 - i * 0.6) / 0.3) * (i === 0 ? 1 : 0);
    if (chk > 0) { x.strokeStyle = '#3aa860'; x.lineWidth = 8; x.beginPath(); x.moveTo(574, 310 + i * 120); x.lineTo(588, 326 + i * 120); x.lineTo(612, 286 + i * 120); x.stroke(); }
    x.restore();
  });
  // head calming: loops closing
  x.strokeStyle = '#f2f0ea'; x.lineWidth = 7; x.beginPath(); x.arc(1450, 450, 220, 0, 7); x.stroke();
  for (let i = 0; i < 4; i++) {
    const cl1 = ease((lt - 1.0 - i * 0.6) / 0.4);
    const px = 1380 + (i % 2) * 140, py = 380 + Math.floor(i / 2) * 140;
    if (cl1 < 1) loop(px, py, 44, true, ORANGE, 1 - cl1, t + i);
    loop(px, py, 44, false, '#7fe07a', cl1 * (1 - 0.5 * ease((lt - 4) / 1)));
  }
  label('aufschreiben', 1450, 760, 64, '#7fe07a', ease((lt - 0.6) / 0.4));
  label('oder anfangen', 1450, 850, 52, '#f2f0ea', ease((lt - 3) / 0.4));
}

function sceneEndZ(t) {
  const lt = t - T.n14;
  ground();
  stick(700, GY - 90, 1.4, {});
  loop(700, 330, 70, true, ORANGE, ease(lt / 0.4), t);
  label('Welche Aufgabe', 1300, 360, 96, '#f2f0ea', ease((lt - 0.3) / 0.4));
  label('ist noch offen?', 1300, 480, 96, ORANGE, ease((lt - 0.7) / 0.4));
  const ea = ease((t - (TM.total - 2.6)) / 0.6);
  if (ea > 0) {
    x.save(); x.globalAlpha = ea; x.fillStyle = 'rgba(13,12,14,0.88)'; x.fillRect(0, 0, W, H); x.restore();
    label('SCHATTENCHRONIK', 960, 500, 110, '#f2f0ea', ea);
    label('Abonnieren – eine Sache weniger offen.', 960, 620, 54, ORANGE, ea);
  }
}

const scenes = [
  { a: 0, b: T.n3, f: sceneCafe },
  { a: T.n3, b: T.n5, f: scenePeople },
  { a: T.n5, b: T.n8, f: sceneExperiment },
  { a: T.n8, b: T.n10, f: sceneTerm },
  { a: T.n10, b: T.n13, f: sceneLife },
  { a: T.n13, b: T.n14, f: sceneTrick },
  { a: T.n14, b: 1e9, f: sceneEndZ },
];

// ---------- subtitles ----------
const KEY = /\d|Zeigarnik|Lewin|unterbrochen|doppelt|offen|Kopf|Trick|Bestellung|nichts/i;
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
  stick(520, GY - 90, 1.5, { sad: true });
  const pos = [[300,330],[430,230],[600,210],[760,280],[820,420],[240,470],[360,420],[700,400]];
  pos.forEach(([px,py],i) => loop(px, py, 46, true, ORANGE, 1, i * 0.9));
  label('WARUM DEIN', 1380, 330, 120, '#ffffff');
  label('KOPF NIE', 1380, 480, 140, '#ffffff');
  label('ABSCHALTET', 1380, 650, 140, ORANGE);
};
document.fonts.load(`900 66px ${FONT}`).then(() => { window.render(0); window.READY = true; });

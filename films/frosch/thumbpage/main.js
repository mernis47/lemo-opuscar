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
const PX = window.THUMB ? 640 : 960, PY = window.THUMB ? 760 : 700; // pot bottom centre
function scenePot(t) {
  const v = temp(t), k = heat(v);
  // camera push-in during the climb
  const z = 1.22 + 0.12 * ease((t - T.n4) / (T.n8 - T.n4)) - 0.08 * ease((t - T.n8) / 1.5);
  x.save(); x.translate(W / 2, H / 2); x.scale(z, z); x.translate(-W / 2, -H / 2);
  burner(PX, PY + 20, k, t);
  const P = potBack(PX, PY, v, t);
  // frog 1
  const tired = t > T.n6 ? ease((t - T.n6) / 1.5) * 0.7 : 0;
  let legs = 0, fy = P.wy + 10;
  if (t > T.n7 + 2.0 && t < T.n8) legs = Math.abs(Math.sin((t - T.n7) * 9)) * 0.5 * cl(T.n8 - t);
  const f1x = t > T.n8 ? PX - 80 : PX;
  frog(f1x, fy - 20, 0.95, { heat: k, tired, legs, t, look: t > T.n8 + 0.6 && t < T.n9 ? 1 : 0 });
  // frog 2 drops in and jumps out
  const d0 = T.n8 + 0.6, j0 = T.n8 + 3.4;
  if (t > d0 - 0.8 && t < j0 + 1.6) {
    let fx = PX + 110, fy2;
    if (t < d0) fy2 = lerp(-150, P.wy, ease((t - (d0 - 0.8)) / 0.8));
    else if (t < j0) fy2 = P.wy + 5;
    else { const q = (t - j0) / 1.2; fx = lerp(PX + 110, PX + 900, q); fy2 = P.wy - Math.sin(Math.min(q, 1) * Math.PI) * 420 + Math.max(0, q - 1) * 600; }
    frog(fx, fy2 - 20, 0.75, { heat: 0, t, scared: t > d0, legs: t > j0 ? 1 : 0, rot: t > j0 ? 0.3 : 0 });
    if (t > d0 && t < d0 + 0.6) { // splash
      const q = (t - d0) / 0.6; x.strokeStyle = `rgba(255,255,255,${1 - q})`; x.lineWidth = 6;
      for (let i = 0; i < 8; i++) { const an = -Math.PI * (0.1 + 0.8 * i / 7); x.beginPath(); x.moveTo(PX + 110 + Math.cos(an) * 40, P.wy + Math.sin(an) * 40); x.lineTo(PX + 110 + Math.cos(an) * (60 + q * 90), P.wy + Math.sin(an) * (60 + q * 90)); x.stroke(); }
    }
    if (t > j0 - 0.2 && t < j0 + 1.2) label('RAUS!', PX + 420, 260, 90, ORANGE, Math.sin(cl((t - j0 + 0.2) / 1.4) * Math.PI));
  }
  potFront(PX, PY, P, t);
  x.restore();
  // thermometer
  thermo(150, 250, v);
  // knob inset during n3 and on every step
  let ka = 0, kang = -2.2 + k * 3.2;
  if (t > T.n3 && t < T.n4 + 1.5) ka = ease((t - T.n3) / 0.5) * (1 - ease((t - T.n4 - 1.0) / 0.5));
  if (ka > 0) knob(1580, 560, kang, ka);
  // n9 compare graph
  if (t > T.n9 - 0.2 && t < T.n10) {
    const a = ease((t - T.n9 + 0.2) / 0.5) * (1 - ease((t - T.n10 + 0.4) / 0.4));
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(13,12,14,0.86)'; x.fillRect(0, 0, W, H);
    const pr = ease((t - T.n9) / 3);
    // left: steps
    x.lineWidth = 12; x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = '#5aa9ff'; x.beginPath(); let px = 260, py = 720; x.moveTo(px, py);
    for (let i = 0; i < 5 * pr; i++) { px += 90; x.lineTo(px, py); py -= 70; x.lineTo(px, py); }
    x.stroke();
    label('Grad für Grad', 480, 820, 64, '#5aa9ff');
    label('= bleibt sitzen', 480, 900, 48, '#f2f0ea');
    // right: jump
    x.strokeStyle = '#ff5a3a'; x.beginPath(); x.moveTo(1200, 720); x.lineTo(1380, 720); x.lineTo(1380, lerp(720, 370, ease((t - T.n9 - 1.4) / 0.3))); x.lineTo(1650, lerp(720, 370, ease((t - T.n9 - 1.4) / 0.3))); x.stroke();
    label('Auf einmal', 1430, 820, 64, '#ff5a3a');
    label('= springt raus', 1430, 900, 48, '#f2f0ea');
    x.restore();
  }
}

function sceneGleichnis(t) {
  const lt = t - T.n10;
  // little pot, frog jumps out
  burner(560, 760, 0.6, t);
  const P = potBack(560, 740, 38, t); P.w;
  const q = cl((lt - 0.4) / 1.2);
  frog(560 + q * 260, P.wy - 20 - Math.sin(Math.min(q, 1) * Math.PI) * 300 + (q >= 1 ? 120 : 0), 0.7, { t, legs: q > 0 && q < 1 ? 1 : 0 });
  potFront(560, 740, P, t);
  label('ECHTE FRÖSCHE', 1350, 330, 84, '#f2f0ea', ease(lt / 0.4));
  label('SPRINGEN RAUS', 1350, 430, 84, '#7fe07a', ease((lt - 0.4) / 0.4));
  const ga = ease((lt - (T.n10 + 0 - T.n10) - 2.0) / 0.4);
  x.save(); x.globalAlpha = ga; x.strokeStyle = ORANGE; x.lineWidth = 8; rr(1050, 540, 600, 120, 20); x.stroke(); x.restore();
  label('GLEICHNIS', 1350, 600, 80, ORANGE, ga);
  label('aber bei Menschen: wahr', 1350, 730, 52, '#f2f0ea', ease((lt - 4.2) / 0.4));
}

function sceneHabit(t) {
  const lt = t - T.n11;
  label('HABITUATION', 960, 170, 120, ORANGE, ease(lt / 0.5));
  label('= Gewöhnung', 960, 270, 56, '#f2f0ea', ease((lt - 0.6) / 0.4));
  // brain
  const bx = 1150, by = 590;
  x.save(); x.fillStyle = '#e9a0b4'; x.strokeStyle = INK; x.lineWidth = 7;
  const lobes = [[-110, 0, 95], [-30, -60, 100], [70, -50, 95], [130, 20, 80], [20, 40, 110], [-90, 60, 70]];
  x.beginPath(); lobes.forEach(([a, b, r]) => { x.moveTo(bx + a + r, by + b); x.arc(bx + a, by + b, r, 0, 7); }); x.fill();
  x.strokeStyle = '#b5607a'; x.lineWidth = 6;
  for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(bx - 120 + i * 60, by - 10 + (i % 2) * 40, 34, 0.3, 2.6); x.stroke(); }
  x.restore();
  // repeated stimulus: signal rings get weaker
  const per = 1.1;
  for (let i = 0; i < 6; i++) {
    const s0 = 1.0 + i * per; if (lt < s0) break;
    const q = (lt - s0) / per; if (q > 1) continue;
    const strength = Math.pow(0.6, i);
    x.strokeStyle = `rgba(255,200,70,${(1 - q) * strength})`; x.lineWidth = 10 * strength + 2;
    for (let r = 0; r < 3; r++) { x.beginPath(); x.arc(bx, by - 20, 180 + q * 160 + r * 40, 0, 7); x.stroke(); }
  }
  // stimulus counter
  const n = cl(Math.floor((lt - 1.0) / per) + 1, 0, 6);
  for (let i = 0; i < 6; i++) {
    x.fillStyle = i < n ? `rgba(255,200,70,${Math.pow(0.6, i) * 0.8 + 0.2})` : 'rgba(255,255,255,0.12)';
    rr(300, 380 + i * 70, 260 * (i < n ? Math.pow(0.6, i) : 1), 40, 12); x.fill();
  }
  label('Reiz', 430, 340, 44, '#f2f0ea', ease((lt - 0.8) / 0.4));
}

function sceneMoney(t) {
  if (t < T.n13) {
    const lt = t - T.n12;
    receipt(700, 560, 'MIETE', [['2019', '750 €'], ['2021', '790 €', 1], ['2023', '840 €', 1], ['2025', '885 €', 1]], ['JETZT', `${Math.round(lerp(750, 885, ease((lt - 0.6) / 3)))} €`], ease(lt / 0.4), ease((lt - 0.4) / 3));
    stick(1350, 860, 1.25, { sad: lt > 2.5 });
    label('+18 %', 1350, 330, 110, '#ff5a3a', ease((lt - 3) / 0.4));
  } else if (t < T.n14) {
    const lt = t - T.n13;
    const sum = lerp(48.2, 56.58, ease((lt - 0.8) / 3));
    receipt(700, 560, 'KASSENBON', [['Brot', '3,49 €', 1], ['Milch', '1,29 €', 1], ['Butter', '2,39 €', 1], ['Kaffee', '8,99 €', 1]], ['SUMME', sum.toFixed(2).replace('.', ',') + ' €'], ease(lt / 0.4), ease((lt - 0.3) / 2.5));
    stick(1350, 860, 1.25, { sad: true });
    label('jeden Monat', 1350, 330, 80, '#f2f0ea', ease((lt - 1.5) / 0.4));
  } else {
    const lt = t - T.n14;
    // graph: prices rising, salary flat
    const pr = ease(lt / 3.2);
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 5;
    x.beginPath(); x.moveTo(240, 220); x.lineTo(240, 800); x.lineTo(1150, 800); x.stroke();
    x.strokeStyle = '#ff5a3a'; x.lineWidth = 14; x.beginPath();
    for (let i = 0; i <= 40 * pr; i++) { const q = i / 40; const yy = 700 - q * 400 - Math.sin(q * 20) * 12; i ? x.lineTo(260 + q * 860, yy) : x.moveTo(260, yy); }
    x.stroke();
    x.strokeStyle = '#f2f0ea'; x.beginPath(); x.moveTo(260, 650); x.lineTo(260 + 860 * pr, 650 - 60 * pr); x.stroke();
    label('PREISE', 1130, 260, 60, '#ff5a3a', ease((lt - 2.5) / 0.4), 'right');
    label('GEHALT', 1130, 560, 60, '#f2f0ea', ease((lt - 1.5) / 0.4), 'right');
    stick(1550, 860, 1.3, { shrug: ease((lt - 3.0) / 0.5) * (0.6 + 0.4 * Math.sin(lt * 5)) });
    const ba = ease((lt - 3.2) / 0.4);
    if (ba > 0) {
      x.save(); x.globalAlpha = ba; x.fillStyle = '#f4f1e8'; rr(1300, 300, 480, 130, 30); x.fill();
      x.beginPath(); x.moveTo(1520, 428); x.lineTo(1550, 480); x.lineTo(1580, 428); x.fill();
      x.fillStyle = INK; x.font = `900 60px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Ist halt so.', 1540, 366); x.restore();
    }
  }
}

function sceneEnd(t) {
  const lt = t - T.n15;
  burner(860, 760, 0.85, t);
  const P = potBack(860, 740, 41, t);
  stick(860, P.wy + 40, 1.0, { sit: true, sad: true });
  potFront(860, 740, P, t);
  thermo(150, 250, 40, '?');
  knob(1560, 520, -0.6 + 0.4 * ease((lt - 2.5) / 1.0), 1);
  const ea = ease((t - (TM.total - 2.6)) / 0.6);
  if (ea > 0) {
    x.save(); x.globalAlpha = ea; x.fillStyle = 'rgba(13,12,14,0.88)'; x.fillRect(0, 0, W, H); x.restore();
    label('SCHATTENCHRONIK', 960, 500, 110, '#f2f0ea', ea);
    label('Abonnieren, wenn du springst.', 960, 620, 54, ORANGE, ea);
  }
}

const scenes = [
  { a: 0, b: T.n10, f: scenePot },
  { a: T.n10, b: T.n11, f: sceneGleichnis },
  { a: T.n11, b: T.n12, f: sceneHabit },
  { a: T.n12, b: T.n15, f: sceneMoney },
  { a: T.n15, b: 1e9, f: sceneEnd },
];

// ---------- subtitles ----------
const KEY = /\d|Grad|Habituation|Gleichnis|Miete|Gehalt|Euro|heiß|raus|Kraft/i;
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
  performance_t = t;
  bg(t);
  const F = 0.35;
  for (const s of scenes) {
    if (t < s.a - F || t > s.b + F) continue;
    const a = Math.min(cl((t - s.a + F) / (2 * F)), cl((s.b + F - t) / (2 * F)));
    x.save(); x.globalAlpha = s.a === 0 ? (t > s.b - F ? a : 1) : a; s.f(t); x.restore();
  }
  if (!window.THUMB) { subs(t); handle(); return; }
  x.fillStyle='rgba(13,12,14,0.35)'; x.fillRect(0,0,W,H);
  label('WIE HEISS', 1430, 380, 150, '#ffffff');
  label('IST DEIN', 1430, 540, 150, '#ffffff');
  label('WASSER?', 1430, 700, 170, ORANGE);
};
document.fonts.load(`900 66px ${FONT}`).then(() => { window.render(0); window.READY = true; });

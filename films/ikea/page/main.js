import TM from './timing.js';
import { W, H, INK, cl, ease, eo, lerp, seg, pop, shade, shape, box, room, vignette, stick, heart, bubble, title, tag, makeSubs, handle } from './lib2d.js';
const cam = (x, fx, fy, z) => { x.translate(W / 2, H * 0.47); x.scale(z * 1.28, z * 1.28); x.translate(-fx, -fy - 60); };

const cv = document.getElementById('c'), x = cv.getContext('2d');
const T = {}; TM.lines.forEach(l => T[l.id] = l.t);
const END = id => { const l = TM.lines.find(q => q.id === id); return l.t + l.d; };
const WT = (id, re) => { const l = TM.lines.find(q => q.id === id); const w = l.words.find(w => re.test(w[0])); return w ? w[1] : l.t; };
const KEY = /IKEA|Harvard|2011|60|Prozent|dieselbe|selbst|Effekt|lieben|scheitert|Kuchen|Projekt|Beziehung|schiefes|nie/i;
const subs = makeSubs(TM, KEY);

const WOOD = '#e6bd85';
const A = { shirt: '#e8743b', hair: 'short', hairCol: '#3a2a20' };
const B = { shirt: '#4f86d9', hair: 'bob', hairCol: '#e8cc7a', glasses: true };

// ---------- wooden cube: 5 panels, each with its own offset ----------
function cube(X, Y, w, offs = [], a = 1) {
  const dx = w * 0.34, dy = -w * 0.28;
  const P = [
    ['back', [[X + dx, Y + dy - w], [X + dx + w, Y + dy - w], [X + dx + w, Y + dy], [X + dx, Y + dy]], shade(WOOD, -0.28)],
    ['bottom', [[X, Y], [X + w, Y], [X + w + dx, Y + dy], [X + dx, Y + dy]], shade(WOOD, -0.12)],
    ['left', [[X, Y], [X + dx, Y + dy], [X + dx, Y + dy - w], [X, Y - w]], shade(WOOD, -0.2)],
    ['right', [[X + w, Y], [X + w + dx, Y + dy], [X + w + dx, Y + dy - w], [X + w, Y - w]], shade(WOOD, -0.05)],
    ['top', [[X, Y - w], [X + w, Y - w], [X + w + dx, Y + dy - w], [X + dx, Y + dy - w]], shade(WOOD, 0.12)],
  ];
  x.save(); x.globalAlpha = a;
  // shadow
  x.fillStyle = 'rgba(0,0,0,.16)'; x.beginPath(); x.ellipse(X + w / 2 + dx / 2, Y + 8, w * 0.75, 26, 0, 0, 7); x.fill();
  P.forEach(([n, pts, col], i) => { const o = offs[i] || [0, 0, 0, 1]; if (o[3] === 0) return;
    const cx = pts.reduce((s, p) => s + p[0], 0) / 4, cy = pts.reduce((s, p) => s + p[1], 0) / 4;
    x.save(); x.translate(cx + o[0], cy + o[1]); x.rotate(o[2]); x.globalAlpha = a * (o[3] ?? 1);
    shape(x, col, () => { x.moveTo(pts[0][0] - cx, pts[0][1] - cy); for (const p of pts.slice(1)) x.lineTo(p[0] - cx, p[1] - cy); x.closePath(); }, 5);
    x.restore(); });
  // front edge thickness
  if (!offs.length || offs.every(o => !o || (Math.abs(o[0]) + Math.abs(o[1]) < 2))) { x.strokeStyle = INK; x.lineWidth = 5; x.strokeRect(X, Y - w, w, w); x.fillStyle = shade(WOOD, 0.15);
    x.fillRect(X - 6, Y - w - 6, w + 12, 14); x.fillRect(X - 6, Y - 8, w + 12, 14); x.fillRect(X - 6, Y - w, 14, w); x.fillRect(X + w - 8, Y - w, 14, w); x.strokeRect(X - 6, Y - w - 6, w + 12, w + 12); }
  x.restore();
}
// assembly offsets: panel i lands at time ti (drop from above with bounce)
const dropOffs = (t, times) => times.map(ti => { const s = t - ti; if (s < -0.35) return [0, 0, 0, 0]; if (s < 0) { const k = eo((s + 0.35) / 0.35); return [lerp(-160, 0, k), lerp(-420, 0, k), lerp(-0.6, 0, k), 1]; } return [0, -18 * Math.exp(-8 * s) * Math.abs(Math.sin(s * 18)), 0, 1]; });
const collapseOffs = (c) => [0, 1, 2, 3, 4].map(i => { const k = eo(cl(c * 1.5 - i * 0.12)); const fx = [-30, 10, -170, 190, 40][i], fy = [-40, 0, 60, 70, 150][i], r = [0.2, 0.05, -1.2, 1.3, 0.3][i]; return [fx * k, fy * k, r * k, 1]; });

function shelfCrooked(X, Y) { // X center, Y floor
  x.save(); x.translate(X, Y);
  x.fillStyle = 'rgba(0,0,0,.16)'; x.beginPath(); x.ellipse(0, 6, 230, 28, 0, 0, 7); x.fill();
  shape(x, shade(WOOD, -0.25), () => x.rect(-185, -640, 370, 630), 5);
  const side = (sx, r) => { x.save(); x.translate(sx, -320); x.rotate(r); shape(x, WOOD, () => x.rect(-18, -320, 36, 640), 5); x.restore(); };
  side(-190, 0.03); side(195, 0.06);
  [[-40, 0.02], [-210, -0.07], [-390, 0.05], [-570, -0.04]].forEach(([y, r]) => { x.save(); x.translate(8, y); x.rotate(r); shape(x, shade(WOOD, 0.1), () => x.rect(-195, -14, 390, 28), 5); x.restore(); });
  [['#c94f40', -150, 70], ['#3a7bd5', -112, 84], ['#f2b632', -74, 64]].forEach(([c, bx, h]) => { x.save(); x.translate(bx, -232); x.rotate(-0.06); shape(x, c, () => x.rect(-16, -h, 32, h), 4); x.restore(); });
  shape(x, '#c0623a', () => { x.moveTo(60, -404); x.lineTo(130, -404); x.lineTo(120, -460); x.lineTo(70, -460); x.closePath(); }, 4);
  shape(x, '#4caf50', () => { x.ellipse(95, -490, 46, 36, 0, 0, 7); }, 4);
  x.restore();
}
function bar(X, Y, w, h, col, label, a = 1) { if (h <= 1) return; x.save(); x.globalAlpha = a; box(x, X - w / 2, Y - h, w, h, col, 5, 6); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(X - w / 2 + 10, Y - h + 10, 16, h - 20); x.restore(); if (label) tag(x, label, X, Y - h - 50, 62, '#ffffff', a); }
function cake(X, Y, s) { x.save(); x.translate(X, Y); x.scale(s, s);
  shape(x, '#ffffff', () => x.ellipse(0, 0, 180, 40, 0, 0, 7), 5);
  shape(x, '#f2a6bd', () => { x.rect(-140, -120, 280, 120); }, 5); shape(x, '#f7c6d4', () => x.ellipse(0, -120, 140, 30, 0, 0, 7), 5);
  shape(x, '#fff3e0', () => x.rect(-95, -210, 190, 90), 5); shape(x, '#ffffff', () => x.ellipse(0, -210, 95, 22, 0, 0, 7), 5);
  shape(x, '#e8203c', () => x.arc(-30, -235, 18, 0, 7), 4); shape(x, '#5fc3ff', () => x.rect(30, -290, 14, 70), 4);
  shape(x, '#ffb21f', () => { x.moveTo(37, -330); x.quadraticCurveTo(55, -300, 37, -292); x.quadraticCurveTo(19, -300, 37, -330); }, 3); x.restore(); }
function easel(X, Y, s, g) { x.save(); x.translate(X, Y); x.scale(s, s); x.strokeStyle = INK; x.lineWidth = 10; x.lineCap = 'round';
  x.beginPath(); x.moveTo(-120, 0); x.lineTo(-60, -520); x.moveTo(120, 0); x.lineTo(60, -520); x.stroke();
  box(x, -190, -560, 380, 300, '#ffffff', 6, 8);
  [['#3a7bd5', 0.35], ['#f2b632', 0.6], ['#3fbf6a', 0.95]].forEach(([c, h], i) => box(x, -140 + i * 100, -290 - 220 * h * g, 70, 220 * h * g, c, 4, 3));
  x.restore(); }

// ---------- scenes ----------
const tA = i => lerp(T.n2 + 0.6, END('n2') - 0.25, i / 4);
function frame(t) {
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
  const titles = [];
  if (t < T.n2) { // S1 hook: crooked shelf + proud owner
    const z = lerp(1.0, 1.12, ease(t / T.n2)); x.save(); cam(x, 560, 900, z);
    room(x, { lamp: true }); shelfCrooked(690, 1250);
    const k = t > 2.4;
    stick(x, 330, 1260, 1, { ...A, mood: k ? 'grin' : 'smile', t, ra: [2.1 + 0.08 * Math.sin(t * 5), -0.3], la: [0.25, 0.2], look: 0.4 });
    for (let i = 0; i < 4; i++) { const s = t - 1.2 - i * 0.6; if (s > 0) { const k2 = (s % 2.2) / 2.2; heart(x, 300 + Math.sin(i * 2.3) * 120, 640 - k2 * 260, 0.9 * pop(s, 8, 14) * (1 - k2 * 0.5)); } }
    x.restore();
    titles.push(['DEIN SCHIEFES REGAL', 220, 92, '#ffffff', pop(t - 0.1)], ['…und warum du es liebst', 320, 54, '#ffd23a', pop(t - 0.7)]);
  } else if (t < T.n3) { // S2 assembling
    const u = seg(t, T.n2, T.n3); x.save(); cam(x, lerp(520, 560, u), 980, lerp(1.25, 1.1, u));
    room(x, { wall: '#d9e3cf', frame: true, win: true });
    // banner
    box(x, 600, 330, 380, 110, '#a51c30', 5, 8); x.fillStyle = '#fff'; x.font = '900 52px "Inter"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('HARVARD', 790, 388);
    const times = [0, 1, 2, 3, 4].map(tA);
    cube(560, 1240, 260, dropOffs(t, times));
    // remaining planks on floor
    const left = times.filter(ti => t < ti - 0.35).length;
    for (let i = 0; i < left; i++) { x.save(); x.translate(820, 1300 - i * 22); shape(x, WOOD, () => x.rect(-120, -10, 240, 22), 4); x.restore(); }
    const hammer = Math.sin(t * 16);
    stick(x, 330, 1290, 1, { ...A, mood: t > END('n2') - 1 ? 'grin' : 'oh', t, ra: [1.4 + 0.25 * hammer, -0.6], la: [0.9, 0.5], look: 0.6 });
    x.restore();
    titles.push(['HARVARD · 2011', 220, 104, '#ffffff', pop(t - T.n2)], ['Norton, Mochon & Ariely', 325, 52, '#ff6a5a', pop(t - T.n2 - 0.4)]);
  } else if (t < T.n5) { // S3/S4 second person with ready-made box, question
    const u = seg(t, T.n3, T.n5); x.save(); cam(x, 540, 1000, lerp(0.78, 0.84, u));
    room(x, { wall: '#d9e3cf' });
    cube(230, 1250, 230);
    const s3 = t - T.n3 - 0.3; const dropY = s3 < 0 ? -2000 : s3 < 0.45 ? lerp(-900, 0, eo(s3 / 0.45)) : 0;
    x.save(); x.translate(0, dropY); cube(610, 1250, 230); x.restore();
    if (s3 > 0.45 && s3 < 1.0) { x.strokeStyle = INK; x.lineWidth = 6; for (let i = 0; i < 5; i++) { const a = Math.PI + i * 0.25 + 0.6; x.beginPath(); x.moveTo(740 + Math.cos(a) * 170, 1240 + Math.sin(a) * 60); x.lineTo(740 + Math.cos(a) * 220, 1240 + Math.sin(a) * 80); x.stroke(); } }
    const q = t >= T.n4;
    stick(x, 120, 1320, 0.82, { ...A, mood: q ? 'oh' : 'smile', t, la: [0.2, 0.1], ra: q ? [1.2, 1.6] : [0.3, 0.2], look: 0.5 });
    stick(x, 960, 1320, 0.82, { ...B, mood: q ? 'oh' : 'neutral', t, ra: [0.2, 0.1], la: q ? [1.2, 1.6] : [0.3, 0.2], look: -0.5 });
    if (q) { bubble(x, 190, 690 + 8 * Math.sin(t * 4), 130, 120, '?', 90, INK); if (t > T.n4 + 0.4) bubble(x, 900, 690 + 8 * Math.sin(t * 4 + 1), 130, 120, '?', 90, INK); }
    x.restore();
    if (!q) titles.push(['FERTIG AUFGEBAUT', 220, 100, '#ffffff', pop(t - T.n3)], ['dieselbe Box', 325, 56, '#ffd23a', pop(t - WT('n3', /dieselbe/))]);
    else titles.push(['WIE VIEL WÜRDEST', 210, 94, '#ffffff', pop(t - T.n4)], ['DU ZAHLEN?', 315, 94, '#ffd23a', pop(t - T.n4 - 0.15)]);
  } else if (t < T.n7) { // S5 bids, S6 same box
    const n6 = t >= T.n6;
    x.save(); cam(x, 540, 1000, n6 ? lerp(0.95, 1.05, seg(t, T.n6, T.n7)) : 0.8);
    room(x, { wall: '#d9e3cf', win: !n6 });
    if (!n6) {
      const g1 = eo(seg(t, T.n5 + 0.3, T.n5 + 1.1)), g2 = eo(seg(t, WT('n5', /Prozent/) - 0.4, WT('n5', /Prozent/) + 0.5));
      bar(345, 1020, 150, 190 * g1 + 130 * g2, '#ffb21f', g1 > 0.6 ? '0,78 $' : '', 1);
      bar(735, 1020, 150, 190 * g1, '#8da2bd', g1 > 0.6 ? '0,48 $' : '', 1);
      cube(230, 1250, 230); cube(610, 1250, 230);
      stick(x, 120, 1320, 0.82, { ...A, mood: g2 > 0.5 ? 'grin' : 'smile', t, la: g2 > 0.5 ? [2.6, 0.2] : [0.2, 0.1], ra: g2 > 0.5 ? [2.6, 0.2] : [0.2, 0.1], look: 0.3 });
      stick(x, 960, 1320, 0.82, { ...B, mood: g2 > 0.5 ? 'oh' : 'neutral', t, look: -0.4 });
      titles.push(['+63 %', 250, 160, '#ffd23a', pop(t - WT('n5', /Prozent/) + 0.2), undefined, 1 + 0.03 * Math.sin(t * 6)], ['MEHR GEBOTEN', 380, 60, '#ffffff', pop(t - WT('n5', /mehr/))]);
    } else {
      cube(250, 1180, 220); cube(620, 1180, 220);
      tag(x, '=', 540, 1060, 170, '#ffffff', pop(t - T.n6 - 0.2));
      // screwdriver icon
      if (t > WT('n6', /geschraubt/) - 0.3) { const s = pop(t - WT('n6', /geschraubt/) + 0.3); x.save(); x.translate(330, 820); x.rotate(-0.7 + 0.2 * Math.sin(t * 12)); x.scale(s, s);
        shape(x, '#ffd23a', () => x.roundRect(-22, -110, 44, 110, 14), 5); shape(x, '#a0a8b0', () => x.rect(-7, 0, 14, 120), 4); x.restore(); }
    }
    x.restore();
    if (n6) titles.push(['DIESELBE BOX', 220, 104, '#ffffff', pop(t - T.n6)], ['nur selbst geschraubt', 325, 56, '#ffd23a', pop(t - WT('n6', /geschraubt/))]);
  } else if (t < T.n8) { // S7 IKEA-EFFEKT
    const u = seg(t, T.n7, T.n8); x.save(); cam(x, 520, 1000, lerp(1.15, 1.3, u));
    room(x, { lamp: true });
    cube(540, 1250, 240);
    stick(x, 420, 1270, 1, { ...A, mood: 'grin', t, ra: [1.7, 0.9], la: [0.6, 0.3], tilt: 0.12, look: 0.6 });
    for (let i = 0; i < 5; i++) { const s = t - T.n7 - 0.2 - i * 0.3; if (s > 0) { const k2 = (s % 1.8) / 1.8; heart(x, 380 + (i - 2) * 110, 690 - k2 * 280, 0.9 * pop(s, 8, 14) * (1 - k2 * 0.5)); } }
    x.restore();
    titles.push(['DER', 180, 70, '#ffffff', pop(t - T.n7 - 0.3)], ['IKEA-EFFEKT', 290, 140, '#ffd23a', pop(t - WT('n7', /IKEA/))]);
  } else if (t < T.n9) { // S8 effort = love: cake, project, relationship
    const tk = WT('n8', /Kuchen/), tp = WT('n8', /Projekt/), tb = WT('n8', /Beziehung/);
    if (t < tk - 0.2) { // builder sweating, effort
      x.save(); cam(x, 540, 1000, lerp(1.0, 1.1, seg(t, T.n8, tk))); room(x, { lamp: true });
      cube(560, 1250, 240);
      const sw = Math.sin(t * 14);
      stick(x, 360, 1270, 1, { ...A, mood: 'angry', t, ra: [1.5 + 0.3 * sw, -0.5], la: [1.0, 0.4], look: 0.6, squash: 1 - 0.02 * sw });
      x.fillStyle = '#7cc8ff'; x.strokeStyle = INK; x.lineWidth = 3; for (let i = 0; i < 3; i++) { const k = ((t * 1.5 + i / 3) % 1); x.beginPath(); x.ellipse(440 + i * 20, 640 + k * 80, 9, 13, 0, 0, 7); x.fill(); x.stroke(); }
      x.restore(); titles.push(['MÜHE = LIEBE', 220, 108, '#ffffff', pop(t - T.n8)]);
    } else if (t < tp - 0.2) { x.save(); cam(x, 540, 1000, lerp(1.0, 1.08, seg(t, tk, tp))); room(x, { wall: '#f3d9c8', floor: '#c9a27a', win: true, frame: false });
      shape(x, '#a7764a', () => x.rect(-100, 1150, 1300, 60), 5); cake(560, 1150, pop(t - tk + 0.2));
      stick(x, 870, 1320, 0.85, { ...B, mood: 'grin', t, la: [1.4, 1.2], look: -0.6 }); x.restore();
      titles.push(['DER KUCHEN', 220, 108, '#ffd23a', pop(t - tk + 0.2)]);
    } else if (t < tb - 0.2) { x.save(); cam(x, 540, 1000, lerp(1.0, 1.08, seg(t, tp, tb))); room(x, { wall: '#d5dde8', win: true, frame: false });
      easel(560, 1250, 1, eo(seg(t, tp, tp + 0.8))); stick(x, 220, 1290, 0.85, { ...A, mood: 'grin', t, ra: [1.8, 0.6], look: 0.6 }); x.restore();
      titles.push(['DAS PROJEKT', 220, 108, '#ffd23a', pop(t - tp + 0.2)]);
    } else { x.save(); cam(x, 540, 1000, lerp(1.0, 1.1, seg(t, tb, T.n9))); room(x, { lamp: true, sky: 'night' });
      stick(x, 400, 1280, 0.95, { shirt: '#c94fd9', hair: 'bob', hairCol: '#2a1a12', mood: 'smile', t, ra: [0.7, 0.2], look: 0.5 });
      stick(x, 680, 1280, 0.95, { shirt: '#3fbf6a', hair: 'short', hairCol: '#7a4a2a', mood: 'smile', t, la: [0.7, 0.2], look: -0.5 });
      heart(x, 540, 640 + 10 * Math.sin(t * 4), 1.6 * pop(t - tb + 0.1)); x.restore();
      titles.push(['DIE BEZIEHUNG', 220, 108, '#ffd23a', pop(t - tb + 0.2)]);
    }
  } else if (t < T.n10) { // S9 collapse
    const tc = WT('n9', /Bau/) - 0.1, c = seg(t, tc, tc + 1.0);
    x.save(); cam(x, 540, 1000, lerp(1.0, 1.1, seg(t, T.n9, T.n10))); room(x, { lamp: true, sky: 'night' });
    const g = 1 - eo(seg(t, tc + 0.8, WT('n9', /Effekt/) + 0.6));
    bar(820, 1000, 130, 80 + 360 * g, '#ffb21f', g > 0.5 ? '0,78 $' : '↓', 1);
    if (c > 0 && c < 0.4) { x.save(); x.translate((Math.sin(t * 60) * 6), 0); }
    cube(430, 1250, 250, collapseOffs(c));
    if (c > 0 && c < 0.4) x.restore();
    const sad = t > tc + 0.4;
    stick(x, 210, 1290, 0.95, { ...A, mood: sad ? 'cry' : 'oh', t, la: sad ? [0.1, 0.1] : [1.3, 1.3], ra: sad ? [0.1, 0.1] : [1.3, 1.3], tilt: sad ? 0.25 : 0, look: 0.4 });
    x.restore();
    titles.push(['ABER VORSICHT', 220, 104, '#ffffff', pop(t - T.n9)]);
    if (t > tc + 0.3) titles.push(['Bau gescheitert = Effekt weg', 325, 52, '#ff6a5a', pop(t - tc - 0.3)]);
  } else { // S10 question
    const u = seg(t, T.n10, TM.total); x.save(); cam(x, 560, 900, lerp(1.12, 0.98, ease(u)));
    room(x, { lamp: true, sky: 'night' }); shelfCrooked(690, 1250);
    stick(x, 330, 1260, 1, { ...A, mood: 'grin', t, ra: [2.1 + 0.1 * Math.sin(t * 5), -0.3], la: [2.4 + 0.1 * Math.sin(t * 5 + 1), 0.1], look: 0.3 });
    for (let i = 0; i < 4; i++) { const s = t - T.n10 - 0.5 - i * 0.5; if (s > 0) { const k2 = (s % 2.2) / 2.2; heart(x, 300 + Math.sin(i * 2.3) * 140, 640 - k2 * 260, 0.9 * pop(s, 8, 14) * (1 - k2 * 0.5)); } }
    x.restore();
    titles.push(['WAS HAST DU', 210, 100, '#ffffff', pop(t - T.n10)], ['SELBST GEBAUT?', 320, 100, '#ffd23a', pop(t - T.n10 - 0.2)]);
    if (t > END('n10') + 0.1) titles.push(['Schreib es in die Kommentare', 425, 46, '#ffffff', pop(t - END('n10') - 0.1)]);
  }
  vignette(x, 0.4);
  for (const q of titles) { const [txt, y, size, col, a, px, sc] = q; const k = cl(a, 0, 1.3);
    if (px === undefined) title(x, txt, y, size, col, cl(a * 3), k); else tag(x, txt, px, y, size, col, cl(a * 3), k); }
  subs(x, t); handle(x);
}
window.DUR = TM.total; window.render = frame;
document.fonts.load('900 66px "Inter"').then(() => { frame(0); window.READY = true; });

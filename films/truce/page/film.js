// "Weihnachtsfrieden 1914": thirteen picture-book scenes side by side on one long winter page.
import { layer, clear, line, fill, dab, text, handCircle, ellipse, smooth, CAM, BOIL, W, H, sx, sy } from './crayon.js';
import { group, clearGroup, part } from './rig.js';
import { person } from './chars.js';
import { PAL } from './pal.js';
import { clamp, lerp, hash, ss, eio, eo } from '/core/lib.js';
import TIMING from './timing.js';
const K = PAL.crayon;
export const DUR = TIMING.total;
const LN = TIMING.lines;
const lt = id => LN.find(l => l.id === id).t;

// —— scenes ——
const GAP = 1700, GY = 1250, GS = 1050;   // GY: trench floor / feet line; GS: ground surface
const B = [0, lt('n2') - 0.3, lt('n3') - 0.3, lt('n4') - 0.3, lt('n5') - 0.3, lt('n6') - 0.3, lt('n7') - 0.3, lt('n8') - 0.3, lt('n9') - 0.3, lt('n10') - 0.3, lt('n11') - 0.3, lt('n12') - 0.3, lt('n13') - 0.3, DUR];
const NS = B.length - 1;
const PAN = 0.55;
const sceneAt = t => { let k = 0; while (k < NS - 1 && t >= B[k + 1]) k++; return k; };
const pr = (t, a, b) => clamp((t - a) / (b - a));

// —— subtitles ——
export const SUBS = [];
LN.forEach(L => {
  const words = L.sub.split(/\s+/); const t0 = L.words.length ? L.words[0][1] : L.t, t1 = L.words.length ? L.words[L.words.length - 1][2] : L.t + L.d;
  const chunks = []; let cur = [];
  words.forEach(w => { const s = [...cur, w].join(' '); if (cur.length && (s.length > 18 || cur.length >= 3 || /[.,?:]$/.test(cur[cur.length - 1]))) { chunks.push(cur.join(' ')); cur = [w]; } else cur.push(w); });
  if (cur.length) chunks.push(cur.join(' '));
  const tot = chunks.reduce((a, c) => a + c.length + 2, 0); let acc = 0;
  chunks.forEach(c => { const a = t0 + (t1 - t0) * acc / tot; acc += c.length + 2; const b = t0 + (t1 - t0) * acc / tot; SUBS.push({ t0: a - 0.05, t1: b + 0.05, text: c }); });
});
SUBS.forEach((s, i) => { const nx = SUBS[i + 1]; if (nx && nx.t0 - s.t1 < 0.35) s.t1 = nx.t0 - 0.02; else s.t1 += 0.25; });
const HOT = /^(Nacht\.?|1914\.?|Feinde\.?|Feinde,?|Kerzen|Stille|Waffe\.?|Niemand|Fußball\.?|weinen\.?|vergessen\.?|Hand)$/;
export const EV = LN.map(L => ({ t: L.t, type: 'voice', id: L.id }));

// —— layers ——
const BG = { f: layer(), l: layer() }, WX = group(), GL = group(), GH = group(), WASH = layer(), FX = layer(), FX2 = layer(), SUBK = layer(), SUBT = layer();

// —— camera per scene: [x offset, y, zoom] at start → end ——
const CAMS = [
  [[540, 880, 1.15], [540, 860, 1.45]],     // 0 hook: two soldiers, a handshake
  [[540, 980, 1.0], [540, 990, 1.1]],       // 1 the front at night
  [[580, 1050, 1.2], [560, 1060, 1.4]],     // 2 cold, a photo, a family
  [[540, 1010, 1.05], [540, 1010, 1.2]],    // 3 candle trees
  [[540, 1030, 1.3], [580, 1000, 1.1]],     // 4 Stille Nacht
  [[540, 1000, 1.05], [540, 1000, 1.12]],   // 5 the British answer
  [[420, 1010, 1.2], [620, 960, 1.25]],     // 6 a soldier climbs out
  [[540, 960, 0.95], [540, 960, 1.0]],      // 7 nobody shoots
  [[540, 900, 1.05], [540, 880, 1.25]],     // 8 no man's land: hands, gifts
  [[540, 880, 1.05], [560, 880, 1.1]],      // 9 football
  [[540, 860, 1.35], [540, 850, 1.5]],      // 10 they cry
  [[540, 960, 1.0], [540, 700, 0.95]],      // 11 forbidden; the night nobody forgot
  [[540, 880, 1.35], [540, 900, 1.1]],      // 12 would you?
];
function camAt(t) {
  const k = sceneAt(t);
  const c = (kk, tt) => { const u = eio(pr(tt, B[kk], B[kk + 1])); const [a, b] = CAMS[kk]; return [kk * GAP + lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; };
  let v = c(k, t);
  if (k < NS - 1 && t > B[k + 1] - PAN) { const u = ss(pr(t, B[k + 1] - PAN, B[k + 1] + 0.05)); const n = c(k + 1, B[k + 1]); v = v.map((x, i) => lerp(x, n[i], u)); }
  v[0] += Math.sin(t * 0.7) * 6; v[1] += Math.sin(t * 0.53 + 1) * 5;
  return v;
}

// —— world pieces ——
const bgF = (col, p, seed, o = {}) => ({ col, p, gap: 14, w: 16, ang: 0.3, seed, boil: 0, ...o });
const LO = (seed, o = {}) => ({ w: 7, seed, col: K.ink, boil: 0.6, ...o });
let TNOW = 0;
function nightSky(ox, seed) { fill(BG.f, [[ox - 700, -500], [ox + 1800, -500], [ox + 1800, GS + 10], [ox - 700, GS + 10]], bgF('#3b4a7a', 0.5, seed, { gap: 18, w: 20 })); }
function daySky(ox, seed) { fill(BG.f, [[ox - 700, -500], [ox + 1800, -500], [ox + 1800, GS + 10], [ox - 700, GS + 10]], bgF('#cfe0ee', 0.5, seed, { gap: 18, w: 20 })); }
function stars(ox, n = 40, seed = 600) {
  for (let i = 0; i < n; i++) { const x = ox - 300 + hash(seed + i) * 1700, y = 40 + hash(seed + i * 3.1) * 640; const r = 5 + hash(seed + i * 1.7) * 9; dab(BG.l, sx(x), sy(y), r * CAM.s, { col: K.white, p: 1, seed: seed + i, gap: 3, w: 4, boil: 0.4 }); }
}
function bigStar(L, x, y, r, seed) {   // a five-point Christmas star
  const pts = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI * 2; const rr = i % 2 ? r * 0.45 : r; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
  fill(L.f || L, pts, bgF(K.flame, 1, seed, { gap: 6, w: 8 })); line(L.l || L, pts, LO(seed + 1, { col: K.ochre, w: 6 }));
}
// ground at GS with trench pits cut into it (cutaway); pits = [[x0, x1], ...] in scene coords
function land(ox, pits = [], snow = true, seed = 700) {
  const segs = []; let x = -700; pits.forEach(([a, b]) => { segs.push([x, a]); x = b; }); segs.push([x, 1800]);
  segs.forEach(([a, b], i) => {
    fill(BG.f, [[ox + a, GS], [ox + b, GS], [ox + b, 2600], [ox + a, 2600]], bgF('#8a6e4f', 0.75, seed + i, { ang: 0.15 }));
    if (snow) fill(BG.f, [[ox + a, GS - 16], [ox + b, GS - 16], [ox + b, GS + 18], [ox + a, GS + 18]], bgF(K.white, 1, seed + 10 + i, { gap: 6, w: 9 }));
  });
  pits.forEach(([a, b], i) => {
    fill(BG.f, [[ox + a, GS], [ox + b, GS], [ox + b, GY + 50], [ox + a, GY + 50]], bgF('#5a4636', 0.7, seed + 20 + i, { ang: 1.4 }));
    fill(BG.f, [[ox + a, GY + 50], [ox + b, GY + 50], [ox + b, 2600], [ox + a, 2600]], bgF('#8a6e4f', 0.75, seed + 30 + i, { ang: 0.15 }));
    for (let p = a + 40; p < b - 20; p += 90) line(BG.l, [[ox + p, GS + 20], [ox + p, GY + 50]], LO(seed + 40 + p, { w: 5, col: '#4a3626', p: 0.7 }));  // wooden revetment
    line(BG.l, [[ox + a, GS], [ox + a, GY + 50], [ox + b, GY + 50], [ox + b, GS]], LO(seed + 50 + i));
    sandbags(ox, a - 150, a, seed + 60 + i * 10); sandbags(ox, b, b + 150, seed + 80 + i * 10);
  });
  segs.forEach(([a, b], i) => line(BG.l, [[ox + a, GS], [ox + b, GS]], LO(seed + 90 + i)));
}
function sandbags(ox, a, b, seed) {
  for (let r = 0; r < 2; r++) for (let x = a + 30 + r * 25; x < b - 10; x += 60) {
    const e = ellipse(ox + x, GS - 22 - r * 36, 32, 20, 16);
    fill(BG.f, e, bgF('#cdb889', 0.85, seed + x + r, { gap: 6, w: 8 })); line(BG.l, e, LO(seed + 1 + x + r, { w: 5 }));
  }
}
function wire(ox, a, b, y = GS - 10, seed = 800) {   // barbed wire on crossed stakes
  for (let x = a; x <= b; x += 160) { line(BG.l, [[ox + x - 30, y], [ox + x + 30, y - 90]], LO(seed + x, { w: 6, col: '#4a3626' })); line(BG.l, [[ox + x + 30, y], [ox + x - 30, y - 90]], LO(seed + x + 1, { w: 6, col: '#4a3626' })); }
  const pts = []; for (let x = a; x <= b; x += 20) pts.push([ox + x, y - 60 + Math.sin(x * 0.09) * 14]);
  line(BG.l, pts, LO(seed + 3, { w: 4, col: '#5b5b5b' }));
  for (let x = a; x <= b; x += 40) { const yy = y - 60 + Math.sin(x * 0.09) * 14; line(BG.l, [[ox + x - 7, yy - 7], [ox + x + 7, yy + 7]], LO(seed + 5 + x, { w: 3, col: '#5b5b5b' })); }
}
function firTree(L, x, y, s, seed, candles = 0, t = 0) {   // little Christmas tree; candles light one by one (0..1)
  const tri = [[x, y - 170 * s], [x + 70 * s, y - 20 * s], [x - 70 * s, y - 20 * s]];
  fill(L.f, tri, bgF(K.green, 0.85, seed, { gap: 8, w: 10 })); line(L.l, [...tri, tri[0]], LO(seed + 1, { w: 6 }));
  fill(L.f, [[x - 10 * s, y - 20 * s], [x + 10 * s, y - 20 * s], [x + 10 * s, y + 4], [x - 10 * s, y + 4]], bgF(K.hat, 0.9, seed + 2, { gap: 5, w: 6 }));
  const cp = [[-32, -50], [30, -46], [-14, -96], [16, -110], [0, -150]];
  cp.forEach(([cx, cy], i) => {
    const X = x + cx * s, Y = y + cy * s;
    line(L.l, [[X, Y], [X, Y - 18 * s]], LO(seed + 10 + i, { w: 5, col: K.white, p: 1 }));
    if (candles * cp.length > i + 0.2) {
      const fl = 1 + 0.15 * Math.sin(t * 14 + i * 2);
      dab(FX2, sx(X), sy(Y - 30 * s), 15 * s * fl * CAM.s, { col: K.flame, p: 1, seed: seed + 20 + i, gap: 2, w: 3 });
      dab(FX2, sx(X), sy(Y - 30 * s), 60 * s * CAM.s, { col: '#ffe48a', p: 0.35, seed: seed + 30 + i, gap: 6, w: 9 });
    }
  });
}
function notes(t, t0, x0, y0, x1, y1, n, seed, col = K.ink) {   // music notes drift along a wavy path
  for (let i = 0; i < n; i++) {
    const u = (t - t0) * 0.28 - i * 0.16; if (u < 0 || u > 1) continue;
    const x = lerp(x0, x1, u), y = lerp(y0, y1, u) + Math.sin(u * 9 + i) * 40;
    fill(FX, handCircle(x, y, 15, seed + i, 0), { col, p: 1, gap: 3, w: 4, seed: seed + 60 + i });
    line(FX, [[x + 11, y], [x + 11, y - 48]], { w: 5, col, p: 1, seed: seed + 20 + i });
    if (i % 2) line(FX, [[x + 11, y - 48], [x + 30, y - 36]], { w: 5, col, p: 1, seed: seed + 40 + i });
  }
}
function washRect(d) { const g = WASH.g; g.save(); g.globalAlpha = clamp(d); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.restore(); }
function title(str, x, y, size, t0, t1, seed, col = K.ink) { return text(BG.l, str, sx(x), sy(y), { size: size * CAM.s, font: 'Gaegu', weight: 700, reveal: pr(TNOW, t0, t1), seed, p: 0.95, stroke: 2, col }); }
function snowfall(ox, n, speed, seed, L = FX2) { const tq = Math.floor(TNOW * 12) / 12; for (let i = 0; i < n; i++) { const x = ox - 200 + hash(i * 1.3 + seed) * 1500 + Math.sin(tq * 2 + i) * 20, y = ((hash(i + 3 + seed) * 1700 + tq * speed) % 1700) - 100; dab(L, sx(x), sy(y), (4 + hash(i) * 4) * CAM.s, { col: K.white, p: 0.95, seed: seed + i, gap: 3, w: 4 }); } }
function gifts(L, x, y, kind, seed) {   // small things held out: chocolate, cigarettes, a photo
  if (kind === 'choc') { const r = [[x - 30, y - 16], [x + 30, y - 16], [x + 30, y + 16], [x - 30, y + 16]]; part(L, r, { col: '#6b3f26', p: 0.95, gap: 4, w: 6, seed }, { w: 4, seed: seed + 1, col: K.ink }); line(L.l, [[x - 30, y], [x + 30, y]], { w: 3, seed: seed + 2, col: K.red }); }
  if (kind === 'cig') { const r = [[x - 26, y - 20], [x + 26, y - 20], [x + 26, y + 20], [x - 26, y + 20]]; part(L, r, { col: K.red, p: 0.9, gap: 4, w: 6, seed }, { w: 4, seed: seed + 1, col: K.ink }); [-12, 0, 12].forEach((d, i) => line(L.l, [[x + d, y - 20], [x + d, y - 36]], { w: 5, seed: seed + 3 + i, col: K.white, p: 1 })); }
  if (kind === 'photo') { const r = [[x - 30, y - 38], [x + 30, y - 38], [x + 30, y + 38], [x - 30, y + 38]]; part(L, r, { col: K.white, p: 1, gap: 4, w: 6, seed }, { w: 4, seed: seed + 1, col: K.ink }); dab(L.l, sx(x), sy(y - 8), 10 * CAM.s, { col: K.peach, p: 1, seed: seed + 2 }); line(L.l, [[x - 14, y + 26], [x, y + 8], [x + 14, y + 26]], { w: 4, seed: seed + 3, col: K.violet }); }
}
const DE = (o = {}) => ({ coat: K.coat, pants: '#5f6650', cap: 'pickel', ...o });
const GB = (o = {}) => ({ coat: K.khaki, pants: '#7a6a44', cap: 'brit', ...o });
const SHAKE = [[48, -323], [100, -270], [150, -262]];
const UP = [[48, -323], [92, -410], [104, -500]];
const UPL = [[-48, -323], [-92, -410], [-104, -500]];

function drawScene(k, t) {
  const ox = k * GAP, u = pr(t, B[k], B[k + 1]), T = t;
  if (k === 0) {        // hook: two enemies shake hands in the snow
    nightSky(ox, 1000); stars(ox, 50, 1001); land(ox, [], true, 1010); wire(ox, -200, 1300, GS + 40, 1015);
    title('1914', ox + 540, 300, 170, 0.3, 1.3, 1020, K.red);
    const meet = pr(T, 1.2, 3.2);
    const touch = meet >= 1;
    person(GL, DE({ x: ox + lerp(250, 400, eo(meet)), y: GS + 40, s: 0.95, expr: T > 3.6 ? 'cry' : 'smile', t: T, armR: touch ? SHAKE : null, moustache: true, seed: 300 }));
    person(GL, GB({ x: ox + lerp(830, 680, eo(meet)), y: GS + 40, s: 0.95, flip: true, expr: T > 3.9 ? 'cry' : 'smile', t: T + 1, armR: touch ? SHAKE : null, seed: 340 }));
    washRect(0.7); bigStar(FX2, ox + 540, 520, 46, 1030);
    snowfall(ox, 40, 120, 1040);
  } else if (k === 1) {  // Christmas Eve on the Western Front: two trench lines facing each other
    nightSky(ox, 1100); stars(ox, 40, 1101);
    land(ox, [[40, 360], [760, 1060]], true, 1110); wire(ox, 420, 700, GS - 6, 1115);
    title('Heiligabend 1914', ox + 540, 260, 100, B[1] + 0.3, B[1] + 1.8, 1130);
    text(BG.l, 'Westfront', sx(ox + 540), sy(380), { size: 70 * CAM.s, font: 'Gaegu', weight: 700, reveal: pr(T, B[1] + 1.4, B[1] + 2.4), seed: 1131, p: 0.9, col: K.red });
    [[120, 0], [250, 1]].forEach(([x, i]) => person(GL, DE({ x: ox + x, y: GY + 40, s: 0.78, expr: 'sad', t: T + i, moustache: i === 0, seed: 1140 + i * 30 })));
    [[860, 0], [990, 1]].forEach(([x, i]) => person(GL, GB({ x: ox + x, y: GY + 40, s: 0.78, flip: true, expr: 'sad', t: T + i, seed: 1200 + i * 30 })));
    washRect(0.72); snowfall(ox, 30, 100, 1150);
  } else if (k === 2) {  // freezing, missing home
    nightSky(ox, 1300); land(ox, [[120, 980]], true, 1310);
    const sh = Math.sin(T * 30) * 3;   // shivering
    person(GL, DE({ x: ox + 420 + sh, y: GY + 40, s: 0.95, expr: T > lt('n3') + 1.6 ? 'sad' : 'neutral', tear: T > lt('n3') + 2.0, t: T, pose: 'hold', scarf: K.red, seed: 1320 }));
    gifts(GL, ox + 420 + 40 * 0.95, GY + 40 - 335 * 0.95 + 110 * 0.95 - 30, 'photo', 1330);
    // a thought bubble: the family at home
    const bp = pr(T, lt('n3') + 1.2, lt('n3') + 2.0);
    if (bp > 0) {
      const bx = ox + 760, by = 640;
      [[ox + 520, 860, 16], [ox + 580, 800, 24]].forEach(([x, y, r], i) => line(WX.l, handCircle(x, y, r, 1340 + i), { w: 5, col: K.ink, seed: 1342 + i, draw: bp }));
      part(WX, handCircle(bx, by, 190, 1345, 0.08, 40), { col: '#fff6e0', p: 1, gap: 6, w: 8, seed: 1346 }, { w: 6, seed: 1347, col: K.ink, draw: bp });
      if (bp > 0.8) {
        person(WX, { x: bx - 50, y: by + 150, s: 0.55, expr: 'smile', t: T, long: true, skirt: true, coat: '#c8577a', hair: '#6b4a34', seed: 1350 });
        person(WX, { x: bx + 70, y: by + 150, s: 0.36, expr: 'smile', t: T, coat: K.sky, hair: '#e0b050', seed: 1380 });
      }
    }
    washRect(0.7); snowfall(ox, 30, 140, 1360);
  } else if (k === 3) {  // Germans set little trees with candles on the parapet
    nightSky(ox, 1400); stars(ox, 40, 1401); land(ox, [[180, 900]], true, 1410);
    const t0 = lt('n4');
    person(GL, DE({ x: ox + 380, y: GY + 40, s: 0.85, expr: 'smile', t: T, pose: 'give', armR: [[48, -323], [96, -420], [120, -500]], seed: 1420 }));
    person(GL, DE({ x: ox + 700, y: GY + 40, s: 0.85, flip: true, expr: 'smile', t: T + 1, moustache: true, seed: 1450 }));
    washRect(0.8);
    const trees = [[ox + 120, 0.6], [ox + 300, 1.2], [ox + 560, 1.9], [ox + 820, 2.6], [ox + 1000, 3.2]];
    trees.forEach(([x, d], i) => { if (T < t0 + d - 0.5) return; firTreeFX(x, GS - 70, 0.75, 1460 + i * 40, pr(T, t0 + d, t0 + d + 1.2), T); });
  } else if (k === 4) {  // Stille Nacht
    nightSky(ox, 1500); stars(ox, 45, 1501); land(ox, [[160, 920]], true, 1510);
    const t0 = lt('n5');
    person(GL, DE({ x: ox + 420, y: GY + 40, s: 0.95, expr: T > t0 + 1.2 ? 'sing' : 'surprised', t: T, moustache: true, seed: 1520 }));
    person(GL, DE({ x: ox + 690, y: GY + 40, s: 0.85, expr: T > t0 + 2.2 ? 'sing' : 'smile', t: T + 1, seed: 1550 }));
    washRect(0.8);
    [[ox + 120], [ox + 1000]].forEach(([x], i) => firTreeFX(x, GS - 70, 0.75, 1560 + i * 40, 1, T));
    title('Stille Nacht', ox + 540, 420, 110, t0 + 1.3, t0 + 2.6, 1570, K.flame);
    notes(T, t0 + 1.2, ox + 460, 560, ox + 1300, 260, 6, 1580, K.flame);
  } else if (k === 5) {  // the British answer with their own songs
    nightSky(ox, 1600); stars(ox, 45, 1601); land(ox, [[40, 360], [760, 1060]], true, 1610); wire(ox, 420, 700, GS - 6, 1615);
    const t0 = lt('n6');
    person(GL, DE({ x: ox + 200, y: GY + 40, s: 0.8, expr: 'sing', t: T, seed: 1620 }));
    person(GL, GB({ x: ox + 860, y: GY + 40, s: 0.8, flip: true, expr: T > t0 + 1 ? 'sing' : 'surprised', t: T + 1, seed: 1650 }));
    person(GL, GB({ x: ox + 990, y: GY + 40, s: 0.76, flip: true, expr: T > t0 + 1.6 ? 'sing' : 'smile', t: T + 2, seed: 1680 }));
    washRect(0.8);
    firTreeFX(ox + 380, GS - 70, 0.6, 1690, 1, T);
    notes(T, t0 - 0.6, ox + 260, 620, ox + 700, 420, 5, 1700, K.flame);
    notes(T, t0 + 0.6, ox + 900, 620, ox + 380, 420, 5, 1720, K.white);
  } else if (k === 6) {  // one soldier climbs out, unarmed
    nightSky(ox, 1800); stars(ox, 40, 1801); land(ox, [[0, 340]], true, 1810); wire(ox, 820, 1300, GS - 6, 1815);
    const t0 = lt('n7');
    const cl = pr(T, t0 + 0.2, t0 + 1.6), wk = pr(T, t0 + 1.6, B[7]);
    const y = lerp(GY + 40, GS + 30, eo(cl)), x = ox + lerp(200, 320, cl) + wk * 260;
    person(GL, DE({ x, y, s: 0.9, expr: cl < 1 ? 'neutral' : 'smile', t: T, pose: wk > 0 ? 'walk' : 'stand', ph: T * 1.4, armR: cl >= 1 ? UP : null, armL: cl >= 1 ? UPL : null, moustache: true, seed: 300 }));
    washRect(0.78); firTreeFX(ox + 560, GS - 70, 0.7, 1830, 1, T);
    text(FX2, 'ohne Waffe', sx(ox + 700), sy(420), { size: 76 * CAM.s, font: 'Gaegu', weight: 700, reveal: pr(T, t0 + 2.0, t0 + 2.8), seed: 1840, p: 1, col: K.flame });
  } else if (k === 7) {  // nobody shoots: wide, held, quiet
    nightSky(ox, 1900); stars(ox, 60, 1901); land(ox, [[-200, 100], [980, 1280]], true, 1910); wire(ox, 160, 380, GS - 6, 1915);
    person(GL, DE({ x: ox + 560, y: GS + 30, s: 0.85, expr: 'neutral', t: T, armR: UP, armL: UPL, moustache: true, seed: 300 }));
    [[1060, 0], [1170, 1]].forEach(([x, i]) => person(GL, GB({ x: ox + x, y: GY + 40, s: 0.75, flip: true, expr: 'surprised', t: T + i, seed: 1920 + i * 30 })));
    washRect(0.82); bigStar(FX2, ox + 540, 300, 40, 1930);
  } else if (k === 8) {  // Christmas Day in no man's land: hands, chocolate, cigarettes, photos
    daySky(ox, 2000); land(ox, [], true, 2010); wire(ox, -400, 0, GS + 20, 2015); wire(ox, 1100, 1500, GS + 20, 2016);
    const t0 = lt('n9');
    title('1. Weihnachtstag', ox + 540, 260, 92, t0 + 0.2, t0 + 1.6, 2020);
    const shake = T > t0 + 4.2, give = T > t0 + 6.0;
    person(GL, DE({ x: ox + 380, y: GS + 40, s: 0.92, expr: 'happy', t: T, armR: shake || give ? SHAKE : null, moustache: true, seed: 300 }));
    person(GL, GB({ x: ox + 700, y: GS + 40, s: 0.92, flip: true, expr: 'happy', t: T + 1, armR: shake || give ? SHAKE : null, seed: 340 }));
    person(GL, DE({ x: ox + 130, y: GS + 60, s: 0.78, expr: 'smile', t: T + 2, pose: 'give', seed: 2030 }));
    person(GL, GB({ x: ox + 950, y: GS + 60, s: 0.78, flip: true, expr: 'smile', t: T + 3, pose: 'give', seed: 2060 }));
    if (give) {
      const g = [[t0 + 6.0, 'choc', ox + 130 + 118 * 0.78, GS + 60 - 335 * 0.78 + 96 * 0.78 - 26], [t0 + 7.0, 'cig', ox + 950 - 118 * 0.78, GS + 60 - 335 * 0.78 + 96 * 0.78 - 26], [t0 + 8.2, 'photo', ox + 540, GS + 40 - 262 * 0.92 - 70]];
      g.forEach(([tt, kd, x, y], i) => { if (T > tt) gifts(GL, x, y, kd, 2090 + i * 10); });
    }
  } else if (k === 9) {  // football
    daySky(ox, 2100); land(ox, [], true, 2110);
    const t0 = B[9];
    const bt = (T - t0) * 1.3, bu = bt % 1, side = Math.floor(bt) % 2;
    const bx = ox + (side ? lerp(760, 330, bu) : lerp(330, 760, bu)), by = GS - 10 - Math.sin(bu * Math.PI) * 260;
    person(GL, DE({ x: ox + 250, y: GS + 40, s: 0.88, expr: 'happy', t: T, pose: 'walk', ph: T * 2, seed: 300 }));
    person(GL, GB({ x: ox + 840, y: GS + 40, s: 0.88, flip: true, expr: 'happy', t: T + 1, pose: 'walk', ph: T * 2 + 0.5, seed: 340 }));
    person(GL, DE({ x: ox + 120, y: GS + 80, s: 0.7, expr: 'smile', t: T + 2, armR: UP, seed: 2130 }));
    person(GL, GB({ x: ox + 980, y: GS + 80, s: 0.7, flip: true, expr: 'smile', t: T + 3, armR: UP, seed: 2160 }));
    part(GL, handCircle(bx, by, 38, 2140, 0.05, 26), { col: K.white, p: 1, gap: 5, w: 6, seed: 2141 }, { w: 6, seed: 2142, col: K.ink });
    dab(GL.l, sx(bx + 6), sy(by - 4), 12 * CAM.s, { col: K.ink, p: 1, seed: 2143 });
  } else if (k === 10) { // many cry: soon they will be enemies again
    daySky(ox, 2200); land(ox, [], true, 2210);
    const t0 = lt('n11');
    const hug = T > t0 + 3.0;
    person(GL, DE({ x: ox + (hug ? 450 : 400), y: GS + 40, s: 1.0, expr: T > t0 + 0.4 ? 'cry' : 'sad', t: T, armR: hug ? [[48, -323], [110, -300], [150, -330]] : SHAKE, moustache: true, seed: 300 }));
    person(GL, GB({ x: ox + (hug ? 630 : 680), y: GS + 40, s: 1.0, flip: true, expr: T > t0 + 0.8 ? 'cry' : 'sad', t: T + 1, armR: hug ? [[48, -323], [110, -300], [150, -330]] : SHAKE, seed: 340 }));
    snowfall(ox, 25, 90, 2220, FX);
  } else if (k === 11) { // a year later it is forbidden; the night nobody forgot
    nightSky(ox, 2300); stars(ox, 60, 2301); land(ox, [], true, 2310); wire(ox, -200, 1300, GS + 30, 2315);
    const t0 = lt('n12');
    title('1915', ox + 540, 320, 150, t0 + 0.2, t0 + 1.0, 2320, K.red);
    // white-wax picture in the sky: two hands meeting, only the wash reveals it
    const save = { ...K }; Object.keys(K).forEach(c => { if (c !== 'white') K[c] = K.white; });
    person(GH, DE({ x: ox + 430, y: 900, s: 0.8, expr: 'smile', t: T, armR: SHAKE, seed: 300 }));
    person(GH, GB({ x: ox + 650, y: 900, s: 0.8, flip: true, expr: 'smile', t: T, armR: SHAKE, seed: 340 }));
    Object.assign(K, save);
    washRect(0.2 + 0.68 * ss(pr(T, t0 + 3.6, t0 + 5.6)));
    firTreeFX(ox + 540, GS - 20, 0.9, 2330, 1, T);
    snowfall(ox, 40, 110, 2340);
    // the order slides in, gets stamped, slides away
    const np = ss(pr(T, t0 + 0.6, t0 + 1.1)) * (1 - ss(pr(T, t0 + 3.4, t0 + 4.0)));
    if (np > 0) {
      const nx = ox + 540, ny = 980 + (1 - np) * 1400;
      const pg = [[nx - 330, ny - 400], [nx + 330, ny - 400], [nx + 330, ny + 400], [nx - 330, ny + 400]];
      part(WX, [...pg, pg[0]], { col: '#f3ecd8', p: 1, gap: 7, w: 9, seed: 2350 }, { w: 7, seed: 2351, col: K.ink });
      text(WX.l, 'BEFEHL', sx(nx), sy(ny - 290), { size: 84 * CAM.s, font: 'Gaegu', weight: 700, seed: 2352, p: 0.95, col: K.ink });
      for (let i = 0; i < 8; i++) line(WX.l, [[nx - 280, ny - 180 + i * 40], [nx + 280 - (i % 3) * 70, ny - 180 + i * 40]], { w: 4, seed: 2360 + i, col: K.grey, p: 0.8 });
      if (T > t0 + 2.2) {
        const st = pr(T, t0 + 2.2, t0 + 2.4); const sc = lerp(1.6, 1, st);
        const r = [[nx - 250 * sc, ny + 170 - 70 * sc], [nx + 250 * sc, ny + 170 - 70 * sc], [nx + 250 * sc, ny + 170 + 70 * sc], [nx - 250 * sc, ny + 170 + 70 * sc]];
        line(WX.l, [...r, r[0]], { w: 9, seed: 2370, col: K.red, p: 0.95 });
        text(WX.l, 'VERBOTEN', sx(nx), sy(ny + 200), { size: 92 * sc * CAM.s, font: 'Gaegu', weight: 700, seed: 2371, p: 0.95, col: K.red });
      }
    }
  } else if (k === 12) { // would you have taken the first step?
    nightSky(ox, 2400); stars(ox, 60, 2401); land(ox, [], true, 2410);
    person(GL, DE({ x: ox + 400, y: GS + 40, s: 0.95, expr: 'smile', t: T, armR: SHAKE, moustache: true, seed: 300 }));
    person(GL, GB({ x: ox + 680, y: GS + 40, s: 0.95, flip: true, expr: 'smile', t: T + 1, armR: SHAKE, seed: 340 }));
    washRect(0.7); bigStar(FX2, ox + 540, 420, 50, 2420);
    firTreeFX(ox + 150, GS - 20, 0.8, 2430, 1, T); firTreeFX(ox + 930, GS - 20, 0.8, 2440, 1, T);
    title('Und du?', ox + 540, 600, 130, lt('n13') + 0.4, lt('n13') + 1.4, 2450, K.flame);
    snowfall(ox, 40, 100, 2460);
  }
}
// trees drawn after the wash so they stay readable at night; candles glow on top
function firTreeFX(x, y, s, seed, candles, t) { firTree({ f: FX2, l: FX2 }, x, y, s, seed, candles, t); }

export function frame(comp, t) {
  TNOW = t;
  const cam = camAt(t); [CAM.x, CAM.y, CAM.s] = cam;
  BOIL.amp = (t > B[7] && t < B[8]) || (t > B[10] && t < B[11]) ? 0.55 : 1;
  [BG.f, BG.l, WASH, FX, FX2, SUBK, SUBT].forEach(clear); clearGroup(WX); clearGroup(GL); clearGroup(GH);
  const k = sceneAt(t);
  const ks = [k]; if (k < NS - 1 && t > B[k + 1] - PAN) ks.push(k + 1);
  ks.forEach(kk => drawScene(kk, Math.min(t, B[kk + 1] - 0.001)));
  subTo(t);
  comp.paperCam(CAM.x * 0.6, CAM.y * 0.6, CAM.s / 0.6);
  comp.begin();
  comp.crayon(BG.f.c); comp.crayon(BG.l.c);
  const go = [hash(BOIL.step) * 300, hash(BOIL.step + 7) * 300];
  comp.group(GH, { goff: go });
  comp.wash(WASH.c, { color: PAL.wash });
  comp.crayon(FX2.c, { goff: go });
  comp.group(GL, { goff: go });
  comp.crayon(FX.c, { goff: go });
  comp.group(WX, { goff: go });
  comp.knock(SUBK.c); comp.crayon(SUBT.c);
  comp.finish({ vig: 0.34 });
}
function subTo(t) {
  const S = SUBS.find(s => t >= s.t0 && t < s.t1); if (!S) return;
  const g = SUBK.g; g.save(); g.font = '400 66px "Patrick Hand"'; const tw = g.measureText(S.text).width; g.restore();
  const cx = 540, cy = 1340, hw = tw / 2 + 34, hh = 46;
  g.save(); g.fillStyle = '#000'; g.beginPath();
  for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2; const px = Math.cos(a), py = Math.sin(a); const sq = Math.pow(Math.abs(px), 0.3) * Math.sign(px); const n = 1 + 0.06 * Math.sin(a * 7 + 1.3) + 0.03 * Math.sin(a * 17); const X = cx + sq * hw * n, Y = cy + py * hh * n; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
  g.closePath(); g.fill(); g.restore();
  const words = S.text.split(' '); g.save(); g.font = '400 66px "Patrick Hand"'; const sp = g.measureText(' ').width; const ws = words.map(w => g.measureText(w).width); g.restore();
  let x = cx - tw / 2;
  words.forEach((w, i) => { text(SUBT, w, x + ws[i] / 2, cy + 22, { size: 66, col: HOT.test(w) ? K.red : K.ink, seed: 11 + i + S.t0 * 3, p: 1, stroke: 1.2 }); x += ws[i] + sp; });
}

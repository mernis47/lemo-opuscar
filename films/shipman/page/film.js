// "Der Hausarzt von Hyde": thirteen picture-book scenes side by side on one long page.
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

const GAP = 1700, GY = 1250;
const B = [0, ...['n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', 'n10', 'n11', 'n12', 'n13'].map(id => lt(id) - 0.3), DUR];
const NS = B.length - 1;
const PAN = 0.55;
const sceneAt = t => { let k = 0; while (k < NS - 1 && t >= B[k + 1]) k++; return k; };
const pr = (t, a, b) => clamp((t - a) / (b - a));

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
const HOT = /^(Morde\.?|Tochter|20|1998\.?|81|Testament|niemals|Morphium\.?|gefälscht\.?|15|215|weinen|Mut|Wahrheit\.?)$/;
export const EV = LN.map(L => ({ t: L.t, type: 'voice', id: L.id }));

const BG = { f: layer(), l: layer() }, WX = group(), GL = group(), GH = group(), WASH = layer(), FX = layer(), FX2 = layer(), SUBK = layer(), SUBT = layer();

const CAMS = [
  [[540, 1000, 1.05], [540, 1020, 1.25]],   // 0 hook: graves, a daughter
  [[540, 1000, 1.0], [540, 1010, 1.12]],    // 1 Hyde, the beloved doctor
  [[420, 1010, 1.15], [700, 1010, 1.15]],   // 2 house visits
  [[540, 990, 1.0], [540, 990, 1.05]],      // 3 windows go dark
  [[540, 1010, 1.05], [540, 1020, 1.15]],   // 4 funeral: they were old
  [[540, 1040, 1.3], [540, 1010, 1.1]],     // 5 Kathleen Grundy
  [[540, 960, 1.0], [540, 960, 1.05]],      // 6 the will
  [[540, 1050, 1.35], [540, 1050, 1.45]],   // 7 Angela knows
  [[540, 1010, 1.05], [540, 1010, 1.1]],    // 8 police, night, lab
  [[540, 960, 1.0], [540, 940, 1.1]],       // 9 forged, typewriter
  [[540, 1010, 1.05], [540, 980, 0.95]],    // 10 court: 15, 215
  [[540, 1010, 1.0], [540, 1030, 1.15]],    // 11 families weep
  [[540, 1030, 1.2], [540, 990, 1.0]],      // 12 the grave, would you?
];
function camAt(t) {
  const k = sceneAt(t);
  const c = (kk, tt) => { const u = eio(pr(tt, B[kk], B[kk + 1])); const [a, b] = CAMS[kk]; return [kk * GAP + lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; };
  let v = c(k, t);
  if (k < NS - 1 && t > B[k + 1] - PAN) { const u = ss(pr(t, B[k + 1] - PAN, B[k + 1] + 0.05)); const n = c(k + 1, B[k + 1]); v = v.map((x, i) => lerp(x, n[i], u)); }
  v[0] += Math.sin(t * 0.7) * 6; v[1] += Math.sin(t * 0.53 + 1) * 5;
  return v;
}

const bgF = (col, p, seed, o = {}) => ({ col, p, gap: 14, w: 16, ang: 0.3, seed, boil: 0, ...o });
const LO = (seed, o = {}) => ({ w: 7, seed, col: K.ink, boil: 0.6, ...o });
let TNOW = 0;
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function box(L, r, col, p, seed, w = 7) { fill(L.f, r, bgF(col, p, seed)); line(L.l, [...r, r[0]], LO(seed + 1, { w })); }
function sky(ox, col, seed) { fill(BG.f, rect(ox - 700, -500, ox + 1800, GY + 10), bgF(col, 0.5, seed, { gap: 18, w: 20 })); }
function ground(ox, col, seed) { fill(BG.f, rect(ox - 700, GY, ox + 1800, 2600), bgF(col, 0.65, seed, { ang: 0.1 })); line(BG.l, [[ox - 700, GY], [ox + 1800, GY]], LO(seed + 1)); }
function stars(ox, n, seed) { for (let i = 0; i < n; i++) { const x = ox - 300 + hash(seed + i) * 1700, y = 40 + hash(seed + i * 3.1) * 640; dab(BG.l, sx(x), sy(y), (5 + hash(seed + i * 1.7) * 8) * CAM.s, { col: K.white, p: 1, seed: seed + i, gap: 3, w: 4, boil: 0.4 }); } }
function moon(ox, x, y, seed) { fill(BG.f, handCircle(ox + x, y, 66, seed, 0), bgF('#fff1b0', 1, seed + 1, { gap: 7, w: 9 })); line(BG.l, handCircle(ox + x, y, 66, seed + 2), LO(seed + 3, { col: K.ochre, w: 6 })); }
function washRect(d) { const g = WASH.g; g.save(); g.globalAlpha = clamp(d); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.restore(); }
function title(str, x, y, size, t0, t1, seed, col = K.ink, L = BG.l) { return text(L, str, sx(x), sy(y), { size: size * CAM.s, font: 'Gaegu', weight: 700, reveal: pr(TNOW, t0, t1), seed, p: 0.95, stroke: 2, col }); }
// an English terraced house (brick, white window frames, a door); win: 0..1 lit
function terrace(ox, x0, w, seed, lit = 1, doorCol = '#3f5f8a') {
  const y0 = GY - 420;
  box(BG, rect(ox + x0, y0, ox + x0 + w, GY), '#b5553a', 0.8, seed);
  const roof = [[ox + x0 - 20, y0 + 6], [ox + x0 + 30, y0 - 90], [ox + x0 + w - 30, y0 - 90], [ox + x0 + w + 20, y0 + 6]];
  fill(BG.f, roof, bgF('#4e4a58', 0.85, seed + 2)); line(BG.l, [...roof, roof[0]], LO(seed + 3));
  line(BG.l, [[ox + x0 + w - 70, y0 - 90], [ox + x0 + w - 70, y0 - 150], [ox + x0 + w - 30, y0 - 150], [ox + x0 + w - 30, y0 - 80]], LO(seed + 4));   // chimney
  box(BG, rect(ox + x0 + 30, GY - 230, ox + x0 + 120, GY), doorCol, 0.85, seed + 5);
  const wr = rect(ox + x0 + 150, y0 + 70, ox + x0 + w - 30, y0 + 200);
  fill(BG.f, wr, bgF(lit > 0.5 ? '#ffe39a' : '#3d3550', 0.9, seed + 6)); line(BG.l, [...wr, wr[0]], LO(seed + 7, { col: K.white, w: 8 }));
  line(BG.l, [[(wr[0][0] + wr[1][0]) / 2, wr[0][1]], [(wr[0][0] + wr[1][0]) / 2, wr[2][1]]], LO(seed + 8, { col: K.white, w: 6 }));
  const w2 = rect(ox + x0 + 150, GY - 200, ox + x0 + w - 30, GY - 70);
  fill(BG.f, w2, bgF('#9fc3df', 0.8, seed + 9)); line(BG.l, [...w2, w2[0]], LO(seed + 10, { col: K.white, w: 8 }));
}
function headstone(L, x, y, s, seed, label) {
  const g = smooth([[x - 60 * s, y], [x - 60 * s, y - 120 * s], [x - 40 * s, y - 160 * s], [x, y - 172 * s], [x + 40 * s, y - 160 * s], [x + 60 * s, y - 120 * s], [x + 60 * s, y]], 4);
  fill(L.f, g, bgF('#a8a6a0', 0.85, seed, { gap: 7, w: 9 })); line(L.l, g, LO(seed + 1, { w: 6 }));
  line(L.l, [[x - 30 * s, y - 120 * s], [x + 30 * s, y - 120 * s]], LO(seed + 2, { w: 4 })); line(L.l, [[x - 30 * s, y - 90 * s], [x + 22 * s, y - 90 * s]], LO(seed + 3, { w: 4 }));
  if (label) text(L.l, label, sx(x), sy(y - 128 * s), { size: 34 * s * CAM.s, font: 'Gaegu', weight: 700, seed: seed + 4, p: 0.9, col: K.ink });
}
function flowers(L0, x, y, seed) {
  const L = L0.f ? L0 : { f: L0, l: L0 }; [-16, 0, 16].forEach((d, i) => { line(L.l || L, [[x + d * 0.4, y], [x + d, y - 50]], LO(seed + i, { w: 5, col: '#3f7a4a' })); dab(L.l || L, sx(x + d), sy(y - 56), 13 * CAM.s, { col: [K.red, K.blossom, K.ochre][i], p: 1, seed: seed + 5 + i }); }); }
function candle(L0, x, y, s, seed, t) {
  const L = L0.f ? L0 : { f: L0, l: L0 };
  box(L, rect(x - 9 * s, y - 50 * s, x + 9 * s, y), K.white, 1, seed, 4);
  const fl = 1 + 0.15 * Math.sin(t * 13 + seed);
  dab(FX2, sx(x), sy(y - 62 * s), 11 * s * fl * CAM.s, { col: K.flame, p: 1, seed: seed + 2, gap: 2, w: 3 });
  dab(FX2, sx(x), sy(y - 62 * s), 40 * s * CAM.s, { col: '#ffe48a', p: 0.3, seed: seed + 3, gap: 6, w: 9 });
}
function armchair(L, x, y, s, seed) {
  box(L, smooth([[x - 110 * s, y], [x - 120 * s, y - 330 * s], [x - 60 * s, y - 380 * s], [x + 60 * s, y - 380 * s], [x + 120 * s, y - 330 * s], [x + 110 * s, y]], 4), '#8a5a9e', 0.85, seed);
  box(L, rect(x - 150 * s, y - 190 * s, x - 90 * s, y), '#7a4a8e', 0.9, seed + 2); box(L, rect(x + 90 * s, y - 190 * s, x + 150 * s, y), '#7a4a8e', 0.9, seed + 4);
}
function room(ox, seed, night = false) {
  fill(BG.f, rect(ox - 700, -500, ox + 1800, GY + 10), bgF('#e9cf9c', 0.7, seed, { gap: 16, w: 18 }));
  for (let x = -600; x < 1800; x += 120) line(BG.l, [[ox + x, -300], [ox + x, GY]], LO(seed + 1 + x, { w: 3, col: '#d4b27a', p: 0.6 }));   // wallpaper stripes
  fill(BG.f, rect(ox - 700, GY, ox + 1800, 2600), bgF('#8d6a4a', 0.7, seed + 2, { ang: 0.1 })); line(BG.l, [[ox - 700, GY], [ox + 1800, GY]], LO(seed + 3));
  const wr = rect(ox + 780, 560, ox + 1020, 860);
  fill(BG.f, wr, bgF(night ? '#2f3a66' : '#9fc3df', 0.85, seed + 4)); line(BG.l, [...wr, wr[0]], LO(seed + 5, { col: K.white, w: 9 }));
  line(BG.l, [[ox + 900, 560], [ox + 900, 860]], LO(seed + 6, { col: K.white, w: 6 })); line(BG.l, [[ox + 780, 710], [ox + 1020, 710]], LO(seed + 7, { col: K.white, w: 6 }));
}
function clock(L, x, y, r, seed, t) {
  fill(L.f, handCircle(x, y, r, seed, 0), bgF(K.white, 1, seed + 1, { gap: 6, w: 8 })); line(L.l, handCircle(x, y, r, seed + 2), LO(seed + 3, { w: 6 }));
  const a = t * 0.8; line(L.l, [[x, y], [x + Math.sin(a) * r * 0.75, y - Math.cos(a) * r * 0.75]], LO(seed + 4, { w: 5 })); line(L.l, [[x, y], [x + r * 0.45, y + 4]], LO(seed + 5, { w: 5 }));
}
function paper(L, x, y, w, h, seed) { const r = rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2); part(L, [...r, r[0]], { col: '#f6f0de', p: 1, gap: 7, w: 9, seed }, { w: 7, seed: seed + 1, col: K.ink }); }
function lines(L, x, y, w, n, seed) { for (let i = 0; i < n; i++) line(L.l, [[x - w / 2, y + i * 34], [x + w / 2 - (i % 3) * 50, y + i * 34]], { w: 4, seed: seed + i, col: K.grey, p: 0.8 }); }
function photoFrame(L, x, y, s, seed, hairCol = '#cfcfcf') {
  const r = rect(x - 40 * s, y - 52 * s, x + 40 * s, y + 52 * s);
  part(L, [...r, r[0]], { col: '#c79a5a', p: 0.95, gap: 4, w: 6, seed }, { w: 5, seed: seed + 1, col: K.ink });
  part(L, rect(x - 28 * s, y - 40 * s, x + 28 * s, y + 40 * s), { col: K.white, p: 1, gap: 4, w: 6, seed: seed + 2 }, { w: 3, seed: seed + 3, col: K.ink });
  dab(L.l, sx(x), sy(y - 8 * s), 15 * s * CAM.s, { col: K.peach, p: 1, seed: seed + 4 }); dab(L.l, sx(x), sy(y - 22 * s), 12 * s * CAM.s, { col: hairCol, p: 1, seed: seed + 5 });
  line(L.l, [[x - 20 * s, y + 38 * s], [x, y + 14 * s], [x + 20 * s, y + 38 * s]], { w: 5, seed: seed + 6, col: K.violet });
}

const DOC = (o = {}) => ({ glasses: true, beard: '#6b5040', hair: '#6b5040', coat: '#5d5d66', pants: '#45454e', seed: 300, ...o });
const KATH = (o = {}) => ({ hair: '#d8d8d8', long: true, skirt: true, coat: '#9b7bb8', seed: 400, ...o });
const ANG = (o = {}) => ({ hair: '#5a3a28', long: true, skirt: true, coat: '#3f8a86', seed: 500, ...o });
const HOLD = [[48, -323], [70, -250], [96, -210]];

function drawScene(k, t) {
  const ox = k * GAP, u = pr(t, B[k], B[k + 1]), T = t;
  if (k === 0) {        // hook: so many graves; one daughter
    sky(ox, '#3b4a7a', 1000); stars(ox, 40, 1001); moon(ox, 860, 280, 1002); ground(ox, '#56614a', 1010);
    for (let i = 0; i < 9; i++) headstone(BG, ox - 160 + i * 170, GY - 60 - (i % 2) * 40, 0.55, 1020 + i * 10);
    title('Über 20 Jahre', ox + 540, 380, 120, 0.4, 1.5, 1100, K.red);
    washRect(0.72);
    person(GL, ANG({ x: ox + 540, y: GY + 60, s: 1.0, expr: T > 4.4 ? 'sad' : 'cry', tear: true, t: T, pose: 'hold' }));
    paper(GL, ox + 540 + 60, GY + 60 - 335 + 80, 90, 120, 1110);
  } else if (k === 1) {  // Hyde: the beloved family doctor
    sky(ox, '#cfe0ee', 1200); ground(ox, '#9a958a', 1210);
    terrace(ox, -100, 380, 1220); terrace(ox, 300, 460, 1240, 1, '#7a2f2f'); terrace(ox, 780, 380, 1260);
    box(BG, rect(ox + 380, GY - 560, ox + 680, GY - 470), K.white, 0.95, 1280, 6);
    text(BG.l, 'Dr. H. SHIPMAN', sx(ox + 530), sy(GY - 500), { size: 40 * CAM.s, font: 'Gaegu', weight: 700, seed: 1281, p: 0.95, col: K.ink });
    title('Hyde, England', ox + 540, 280, 100, B[1] + 0.3, B[1] + 1.6, 1290);
    person(GL, DOC({ x: ox + 530, y: GY + 50, s: 0.95, expr: 'smile', t: T, armR: T > lt('n2') + 4 ? [[48, -323], [96, -410], [110, -480 + Math.sin(T * 8) * 10]] : null }));
    [[160, '#c8577a', true, '#d8d8d8'], [870, '#4f7f6b', false, '#cfcfcf'], [1000, '#a8643a', true, '#bdbdbd']].forEach(([x, c, lg, h], i) => person(GL, { x: ox + x, y: GY + 70, s: 0.8, expr: 'smile', t: T + i, coat: c, long: lg, skirt: lg, hair: h, seed: 1300 + i * 30 }));
  } else if (k === 2) {  // house visits to the elderly
    sky(ox, '#cfe0ee', 1400); ground(ox, '#9a958a', 1410);
    terrace(ox, -200, 420, 1420); terrace(ox, 260, 440, 1440, 1, '#2f6a4a'); terrace(ox, 740, 440, 1460, 1, '#7a2f2f');
    const wk = pr(T, B[2], B[3] - 0.6);
    person(GL, DOC({ x: ox + lerp(200, 640, wk), y: GY + 50, s: 0.92, expr: 'smile', t: T, pose: wk < 1 ? 'walk' : 'stand', ph: T * 1.5, bag: true }));
    if (T > B[3] - 1.4) person(GL, { x: ox + 820, y: GY + 50, s: 0.85, expr: 'smile', t: T, hair: '#d8d8d8', coat: '#b07a4a', seed: 1480 });
  } else if (k === 3) {  // afterwards, so many die: windows go dark one by one
    sky(ox, '#b9c7d8', 1500); ground(ox, '#8f8a80', 1510);
    const t0 = lt('n4');
    [[-200, 0], [140, 1], [480, 2], [820, 3], [1160, 4]].forEach(([x, i]) => terrace(ox, x, 320, 1520 + i * 20, T > t0 + 1.0 + i * 0.9 ? 0 : 1));
    [[-200, 0], [140, 1], [480, 2], [820, 3], [1160, 4]].forEach(([x, i]) => { if (T > t0 + 1.0 + i * 0.9) candle(FX, ox + x + 230, GY - 222, 0.9, 1600 + i * 5, T); });
    person(GL, DOC({ x: ox + lerp(-100, 1100, u), y: GY + 70, s: 0.85, expr: 'neutral', t: T, pose: 'walk', ph: T * 1.5, bag: true }));
  } else if (k === 4) {  // a funeral: "they were old"
    sky(ox, '#b9c7d8', 1700); ground(ox, '#56614a', 1710);
    headstone(BG, ox + 540, GY - 40, 1.0, 1720); headstone(BG, ox + 140, GY - 80, 0.6, 1730); headstone(BG, ox + 940, GY - 80, 0.6, 1740);
    flowers(BG, ox + 540, GY - 30, 1750);
    [[220, '#2a2a30', true], [360, '#2a2a30', false], [720, '#2a2a30', false], [860, '#2a2a30', true]].forEach(([x, c, lg], i) => person(GL, { x: ox + x, y: GY + 60, s: 0.82, expr: i % 2 ? 'sad' : 'cry', t: T + i, coat: c, long: lg, skirt: lg, hair: '#6b4a34', seed: 1760 + i * 30 }));
    person(GL, DOC({ x: ox + 1060, y: GY + 30, s: 0.78, expr: 'neutral', t: T }));
  } else if (k === 5) {  // June 1998: Kathleen Grundy, 81, former mayor
    room(ox, 1800);
    title('Juni 1998', ox + 540, 380, 110, B[5] + 0.3, B[5] + 1.4, 1810, K.red);
    const t0 = lt('n6'); const visit = T > t0 + 5.0, gone = T > t0 + 7.6;
    armchair(BG, ox + 420, GY + 40, 1.0, 1820);
    clock(BG, ox + 150, 640, 70, 1830, T);
    person(GL, KATH({ x: ox + 420, y: GY + 60, s: 0.92, expr: gone ? 'sleep' : 'smile', t: T, chain: true }));
    text(FX, '81', sx(ox + 640), sy(820), { size: 110 * CAM.s, font: 'Gaegu', weight: 700, seed: 1840, p: 0.95, col: K.red, reveal: pr(T, t0 + 2.4, t0 + 3.0) });
    if (visit) person(GL, DOC({ x: ox + lerp(800, 1300, pr(T, t0 + 6.6, t0 + 8.4)), y: GY + 40, s: 0.92, expr: 'neutral', t: T, bag: true, flip: true, pose: T > t0 + 6.6 ? 'walk' : 'stand', ph: T * 1.5 }));
    if (gone) washRect(0.35 * pr(T, t0 + 7.6, t0 + 9.0));
  } else if (k === 6) {  // the will
    room(ox, 1900);
    const t0 = lt('n7'); const sl = eo(pr(T, t0 + 0.2, t0 + 1.2));
    const px = ox + 540, py = lerp(2200, 940, sl);
    paper(WX, px, py, 620, 820, 1910);
    text(WX.l, 'TESTAMENT', sx(px), sy(py - 300), { size: 80 * CAM.s, font: 'Gaegu', weight: 700, seed: 1911, p: 0.95, col: K.ink });
    lines(WX, px, py - 200, 500, 6, 1912);
    if (T > t0 + 2.6) { text(WX.l, 'an Dr. Shipman', sx(px), sy(py + 90), { size: 64 * CAM.s, font: 'Gaegu', weight: 700, seed: 1920, p: 0.95, col: K.red, reveal: pr(T, t0 + 2.6, t0 + 3.4) }); }
    if (T > t0 + 3.4) { const bx = px, by = py + 240; part(WX, smooth([[bx - 70, by + 80], [bx - 80, by], [bx - 30, by - 50], [bx + 30, by - 50], [bx + 80, by], [bx + 70, by + 80]], 4), { col: '#c9a54e', p: 0.95, gap: 5, w: 7, seed: 1930 }, { w: 6, seed: 1931, col: K.ink }); text(WX.l, '£', sx(bx), sy(by + 50), { size: 80 * CAM.s, font: 'Gaegu', weight: 700, seed: 1932, p: 1, col: K.ink }); }
    line(WX.l, [[px - 120, py + 360], [px - 40, py + 330], [px + 30, py + 370], [px + 130, py + 340]], { w: 5, seed: 1940, col: K.coat || '#4a5a8a', draw: pr(T, t0 + 1.4, t0 + 2.2) });
  } else if (k === 7) {  // Angela, a lawyer: her mother would never have done that
    room(ox, 2000);
    const t0 = lt('n8');
    const read = T < t0 + 3.2;
    person(GL, ANG({ x: ox + 540, y: GY + 50, s: 1.0, expr: read ? 'neutral' : T > t0 + 4.4 ? 'cry' : 'sad', tear: !read, t: T, pose: 'hold' }));
    paper(GL, ox + 540 + 60, GY + 50 - 335 + 80, 100, 130, 2010);
    photoFrame(GL, ox + 860, 760, 1.4, 2020);
    if (T > t0 + 3.6) title('niemals!', ox + 540, 520, 100, t0 + 3.6, t0 + 4.3, 2030, K.red, FX);
  } else if (k === 8) {  // police; the grave at night; the lab
    const t0 = lt('n9'), t1 = t0 + 1.6, t2 = t0 + 3.6;
    if (T < t1) {   // police station
      room(ox, 2100); box(BG, rect(ox + 300, GY - 240, ox + 780, GY), '#6b4a34', 0.85, 2110);
      text(BG.l, 'POLICE', sx(ox + 540), sy(420), { size: 90 * CAM.s, font: 'Gaegu', weight: 700, seed: 2111, p: 0.95, col: '#2c3a66' });
      person(GL, ANG({ x: ox + 300, y: GY + 60, s: 0.92, expr: 'sad', t: T, pose: 'give', armR: HOLD }));
      person(GL, { x: ox + 760, y: GY + 40, s: 0.92, expr: 'neutral', t: T, flip: true, cap: 'police', coat: '#2c3a66', pants: '#1c1c2a', seed: 2120 });
    } else if (T < t2) {   // the grave at night, police tape, a lamp
      sky(ox, '#3b4a7a', 2130); stars(ox, 40, 2131); ground(ox, '#56614a', 2140);
      headstone(BG, ox + 540, GY - 40, 1.1, 2150, 'K. G.');
      line(BG.l, [[ox + 200, GY - 60], [ox + 880, GY - 70]], LO(2160, { w: 10, col: '#e8c43a', p: 1 }));
      for (let x = 230; x < 880; x += 80) line(BG.l, [[ox + x, GY - 68], [ox + x + 30, GY - 62]], LO(2161 + x, { w: 8, col: K.ink, p: 0.9 }));
      washRect(0.8);
      dab(FX2, sx(ox + 860), sy(GY - 120), 110 * CAM.s, { col: '#ffe48a', p: 0.3, seed: 2170, gap: 9, w: 12 });
      person(GL, { x: ox + 860, y: GY + 60, s: 0.85, expr: 'sad', t: T, cap: 'police', coat: '#2c3a66', pants: '#1c1c2a', seed: 2180, pose: 'give', armR: [[48, -323], [70, -300], [90, -280]] });
      person(GL, ANG({ x: ox + 220, y: GY + 60, s: 0.85, expr: 'cry', t: T }));
    } else {   // the lab
      fill(BG.f, rect(ox - 700, -500, ox + 1800, GY + 10), bgF('#dfe8ea', 0.6, 2190, { gap: 16, w: 18 }));
      fill(BG.f, rect(ox - 700, GY, ox + 1800, 2600), bgF('#9aa4a6', 0.7, 2191));
      box(BG, rect(ox + 80, GY - 120, ox + 1000, GY - 90), K.white, 0.95, 2192);
      // microscope
      box(BG, rect(ox + 240, GY - 140, ox + 420, GY - 120), '#3e3a40', 0.95, 2193);
      line(BG.l, [[ox + 300, GY - 140], [ox + 300, GY - 330], [ox + 360, GY - 400]], LO(2194, { w: 22, col: '#3e3a40' }));
      // bottle with label
      box(BG, rect(ox + 600, GY - 340, ox + 760, GY - 120), '#9fd0c8', 0.8, 2195);
      box(BG, rect(ox + 610, GY - 270, ox + 750, GY - 190), K.white, 1, 2196, 4);
      text(BG.l, 'MORPHIUM', sx(ox + 680), sy(GY - 220), { size: 30 * CAM.s, font: 'Gaegu', weight: 700, seed: 2197, p: 1, col: K.red });
      title('Morphium', ox + 540, 520, 110, t2 + 0.8, t2 + 1.6, 2198, K.red, FX);
    }
  } else if (k === 9) {  // the will is forged: his own typewriter
    room(ox, 2200);
    const t0 = lt('n10');
    paper(WX, ox + 380, 900, 420, 560, 2210); text(WX.l, 'TESTAMENT', sx(ox + 380), sy(700), { size: 56 * CAM.s, font: 'Gaegu', weight: 700, seed: 2211, p: 0.95, col: K.ink }); lines(WX, ox + 380, 780, 340, 5, 2212);
    if (T > t0 + 1.4) {
      const st = pr(T, t0 + 1.4, t0 + 1.6), sc = lerp(1.6, 1, st);
      const r = rect(ox + 380 - 190 * sc, 1010 - 50 * sc, ox + 380 + 190 * sc, 1010 + 50 * sc);
      line(WX.l, [...r, r[0]], { w: 9, seed: 2220, col: K.red, p: 0.95 });
      text(WX.l, 'GEFÄLSCHT', sx(ox + 380), sy(1032), { size: 64 * sc * CAM.s, font: 'Gaegu', weight: 700, seed: 2221, p: 0.95, col: K.red });
    }
    // typewriter
    const tx = ox + 780, ty = GY - 60;
    box(BG, smooth([[tx - 220, ty], [tx - 190, ty - 170], [tx + 190, ty - 170], [tx + 220, ty]], 3), '#3e3a40', 0.95, 2230);
    box(BG, rect(tx - 160, ty - 260, tx + 160, ty - 170), '#f6f0de', 1, 2231, 5);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) { const kx = tx - 150 + c * 50 + r * 12, ky = ty - 130 + r * 40; const hit = Math.floor(T * 8) % 21 === r * 7 + c && T > t0 + 2.4; dab(BG.l, sx(kx), sy(ky + (hit ? 6 : 0)), 14 * CAM.s, { col: hit ? K.red : K.white, p: 1, seed: 2240 + r * 7 + c }); }
    text(FX, 'Shipmans Schreibmaschine', sx(ox + 540), sy(560), { size: 46 * CAM.s, font: 'Gaegu', weight: 700, seed: 2250, p: 1, col: K.ink, reveal: pr(T, t0 + 2.6, t0 + 3.4) });
  } else if (k === 10) { // court 2000: 15 murders; at least 215 victims
    const t0 = lt('n11');
    fill(BG.f, rect(ox - 700, -500, ox + 1800, GY + 10), bgF('#c9a46a', 0.7, 2300, { gap: 16, w: 18 }));
    fill(BG.f, rect(ox - 700, GY, ox + 1800, 2600), bgF('#7a5a3a', 0.7, 2301)); line(BG.l, [[ox - 700, GY], [ox + 1800, GY]], LO(2302));
    box(BG, rect(ox + 300, GY - 260, ox + 780, GY), '#6b4a34', 0.9, 2303);
    person(GL, { x: ox + 540, y: GY + 20, s: 0.8, expr: 'neutral', t: T, cap: 'wig', coat: '#7a1f2a', seed: 2310 });
    { const r = rect(ox + 300, GY - 200, ox + 780, GY + 80); part(GL, [...r, r[0]], { col: '#6b4a34', p: 0.92, gap: 8, w: 10, seed: 2311 }, { w: 7, seed: 2312, col: K.ink }); }   // the bench in front of the judge
    title('2000', ox + 540, 300, 100, t0 + 0.2, t0 + 1.0, 2320);
    const big = T < t0 + 4.4 ? '15' : '215';
    text(FX, big, sx(ox + 540), sy(560), { size: 220 * CAM.s, font: 'Gaegu', weight: 700, seed: 2330 + big.length, p: 1, col: K.red, stroke: 3, reveal: big === '15' ? pr(T, t0 + 2.0, t0 + 2.6) : pr(T, t0 + 4.4, t0 + 5.2) });
    if (T > t0 + 5.0) { const n = Math.floor(clamp((T - t0 - 5.0) / 3) * 40); for (let i = 0; i < n; i++) candle(FX, ox + 80 + (i % 10) * 104, GY + 160 + Math.floor(i / 10) * 70, 0.55, 2400 + i, T); }
  } else if (k === 11) { // hundreds of families weep for people they buried long ago
    sky(ox, '#9aa6b8', 2500); ground(ox, '#6f7a68', 2510);
    for (let i = 0; i < 7; i++) headstone(BG, ox - 100 + i * 210, GY - 60, 0.55, 2520 + i * 10);
    [[120, '#4f7f6b', false], [310, '#c8577a', true], [520, '#a8643a', false], [730, '#7a62a8', true], [940, '#3f5f8a', false]].forEach(([x, c, lg], i) => {
      person(GL, { x: ox + x, y: GY + 70 + (i % 2) * 20, s: 0.78, expr: T > lt('n12') + 3 + i * 0.3 ? 'cry' : 'sad', tear: true, t: T + i, coat: c, long: lg, skirt: lg, hair: ['#6b4a34', '#2d211b', '#e0b050', '#5a3a28', '#3b2a20'][i], pose: 'hold', seed: 2600 + i * 30 });
      photoFrame(GL, ox + x + 60 * 0.78, GY + 70 + (i % 2) * 20 - 335 * 0.78 + 70, 0.8, 2700 + i * 10);
    });
    const tq = Math.floor(T * 12) / 12;
    for (let i = 0; i < 60; i++) { const x = ox - 200 + hash(i) * 1500, y = ((hash(i + 7) * 1500 + tq * 1300) % 1500) - 100; line(FX, [[x, y], [x - 12, y + 50]], { w: 4, col: K.tear, p: 0.6, seed: 2800 + i, wob: 0.2 }); }
  } else if (k === 12) { // the daughter at her mother's grave; would you have looked?
    sky(ox, '#3b4a7a', 2900); stars(ox, 60, 2901); moon(ox, 860, 300, 2902); ground(ox, '#56614a', 2910);
    headstone(BG, ox + 700, GY - 30, 1.1, 2920, 'Kathleen');
    washRect(0.7);
    flowers(FX2, ox + 700, GY - 30, 2930); candle(FX, ox + 600, GY - 20, 1.0, 2940, T);
    person(GL, ANG({ x: ox + 380, y: GY + 60, s: 1.0, expr: T > lt('n13') + 4 ? 'smile' : 'sad', tear: T < lt('n13') + 4, t: T }));
    title('Und du?', ox + 540, 520, 130, lt('n13') + 4.5, lt('n13') + 5.5, 2950, K.flame, FX2);
  }
}

export function frame(comp, t) {
  TNOW = t;
  const cam = camAt(t); [CAM.x, CAM.y, CAM.s] = cam;
  BOIL.amp = (t > B[11] && t < B[12]) ? 0.55 : 1;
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

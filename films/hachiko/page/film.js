// "Hachi": twelve picture-book scenes laid side by side on one long page; the camera pans from one to the next.
import { layer, clear, line, fill, dab, text, handCircle, ellipse, smooth, CAM, BOIL, W, H, sx, sy } from './crayon.js';
import { group, clearGroup, part, tube, curve } from './rig.js';
import { person, hachi, statue } from './chars.js';
import { PAL } from './pal.js';
import { clamp, lerp, hash, ss, eio, eo } from '/core/lib.js';
import TIMING from './timing.js';
const K = PAL.crayon;
export const DUR = TIMING.total;
const LN = TIMING.lines;
const lt = id => LN.find(l => l.id === id).t;

// —— scenes: [start, end]; scene k sits at x = k * GAP on the page ——
const GAP = 1700, GY = 1250;
const B = [0, lt('n2') - 0.25, lt('n3') - 0.2, lt('n4') - 0.15, lt('n5') - 0.2, lt('n6') - 0.4, lt('n7') - 0.3, lt('n8') - 0.2, lt('n9') - 0.3, lt('n10') - 0.3, lt('n11') - 0.3, lt('n12') - 0.3, DUR];
const NS = B.length - 1;
const PAN = 0.55;
const sceneAt = t => { let k = 0; while (k < NS - 1 && t >= B[k + 1]) k++; return k; };
const pr = (t, a, b) => clamp((t - a) / (b - a));

// —— subtitles: 1–3 word chunks timed across each spoken line (≤ 18 characters) ——
export const SUBS = [];
LN.forEach(L => {
  const words = L.sub.split(/\s+/); const t0 = L.words.length ? L.words[0][1] : L.t, t1 = L.words.length ? L.words[L.words.length - 1][2] : L.t + L.d;
  const chunks = []; let cur = [];
  words.forEach(w => { const s = [...cur, w].join(' '); if (cur.length && (s.length > 18 || cur.length >= 3 || /[.,?]$/.test(cur[cur.length - 1]))) { chunks.push(cur.join(' ')); cur = [w]; } else cur.push(w); });
  if (cur.length) chunks.push(cur.join(' '));
  const tot = chunks.reduce((a, c) => a + c.length + 2, 0); let acc = 0;
  chunks.forEach(c => { const a = t0 + (t1 - t0) * acc / tot; acc += c.length + 2; const b = t0 + (t1 - t0) * acc / tot; SUBS.push({ t0: a - 0.05, t1: b + 0.05, text: c }); });
});
SUBS.forEach((s, i) => { const nx = SUBS[i + 1]; if (nx && nx.t0 - s.t1 < 0.35) s.t1 = nx.t0 - 0.02; else s.t1 += 0.25; });
const HOT = /^(Hachi|Hachi\.|10|1924\.?|1925|1934|1935|Statue|weinen,?|nie|Schnee\.?|Nacht\.?)$/;

export const EV = LN.map(L => ({ t: L.t, type: 'voice', id: L.id }));

// —— layers ——
const BG = { f: layer(), l: layer() }, WX = group(), GL = group(), GH = group(), WASH = layer(), FX = layer(), FX2 = layer(), SUBK = layer(), SUBT = layer();

// —— per-scene camera: [centre-x offset, centre-y, zoom] at scene start and end ——
const CAMS = [
  [[540, 930, 0.92], [560, 1080, 1.5]],     // 0 hook: push to Hachi's face
  [[520, 980, 0.95], [470, 1020, 1.12]],    // 1 home, the puppy
  [[300, 980, 1.0], [900, 980, 1.0]],       // 2 walk to the station (track)
  [[600, 980, 0.92], [470, 1040, 1.05]],    // 3 train arrives, reunion
  [[600, 960, 0.9], [330, 1120, 1.45]],     // 4 he does not come
  [[560, 980, 1.0], [580, 1080, 1.35]],     // 5 night, crying
  [[540, 960, 0.95], [540, 990, 1.05]],     // 6 days pass
  [[540, 980, 0.95], [520, 1010, 1.08]],    // 7 seasons
  [[540, 960, 1.0], [560, 1000, 0.95]],     // 8 people bring food, cry
  [[580, 980, 0.92], [560, 1000, 1.05]],    // 9 the statue
  [[540, 1080, 1.15], [540, 640, 0.9]],     // 10 asleep; tilt up to the sky
  [[560, 1000, 1.05], [540, 960, 0.85]],    // 11 today
];
function camAt(t) {
  const k = sceneAt(t);
  const c = (kk, tt) => { const u = eio(pr(tt, B[kk], B[kk + 1])); const [a, b] = CAMS[kk]; return [kk * GAP + lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; };
  let v = c(k, t);
  if (k < NS - 1 && t > B[k + 1] - PAN) { const u = ss(pr(t, B[k + 1] - PAN, B[k + 1] + 0.05)); const n = c(k + 1, B[k + 1]); v = v.map((x, i) => lerp(x, n[i], u)); }
  // gentle handheld breathing
  v[0] += Math.sin(t * 0.7) * 6; v[1] += Math.sin(t * 0.53 + 1) * 5;
  return v;
}

// —— world pieces (all at scene origin ox) ——
const bgF = (col, p, seed, o = {}) => ({ col, p, gap: 14, w: 16, ang: 0.3, seed, boil: 0, ...o });
function sky(ox, col, p, seed) { fill(BG.f, [[ox - 700, -400], [ox + 1800, -400], [ox + 1800, GY + 10], [ox - 700, GY + 10]], bgF(col, p, seed, { gap: 18, w: 20 })); }
function ground(ox, col, p, seed) {
  fill(BG.f, [[ox - 700, GY], [ox + 1800, GY], [ox + 1800, 2600], [ox - 700, 2600]], bgF(col, p, seed, { ang: 0.1 }));
  line(BG.l, [[ox - 700, GY], [ox + 1800, GY]], { w: 7, seed: seed + 1, col: K.ink, boil: 0.6 });
}
function stationBld(ox, x0, w = 760, night = false) {
  const y1 = GY, y0 = GY - 430;
  fill(BG.f, [[ox + x0, y0], [ox + x0 + w, y0], [ox + x0 + w, y1], [ox + x0, y1]], bgF(K.ochre, 0.8, 101 + x0));
  line(BG.l, [[ox + x0, y1], [ox + x0, y0], [ox + x0 + w, y0], [ox + x0 + w, y1]], { w: 8, seed: 102, col: K.ink, boil: 0.6 });
  const roof = [[ox + x0 - 60, y0 + 10], [ox + x0 + w / 2, y0 - 150], [ox + x0 + w + 60, y0 + 10]];
  fill(BG.f, roof, bgF(K.red, 0.85, 103, { ang: -0.4 })); line(BG.l, [...roof, roof[0]], { w: 8, seed: 104, col: K.ink, boil: 0.6 });
  // sign
  const sgn = [[ox + x0 + w / 2 - 190, y0 + 30], [ox + x0 + w / 2 + 190, y0 + 30], [ox + x0 + w / 2 + 190, y0 + 110], [ox + x0 + w / 2 - 190, y0 + 110]];
  fill(BG.f, sgn, bgF(K.white, 0.95, 105)); line(BG.l, [...sgn, sgn[0]], { w: 6, seed: 106, col: K.ink, boil: 0.6 });
  text(BG.l, 'SHIBUYA', sx(ox + x0 + w / 2), sy(y0 + 92), { size: 62 * CAM.s, font: 'Gaegu', weight: 700, seed: 107, p: 0.95, col: K.ink, boil: 0.5 });
  // doorway (dark) + windows
  const dw = [[ox + x0 + w / 2 - 110, y1], [ox + x0 + w / 2 - 110, y1 - 210], [ox + x0 + w / 2 + 110, y1 - 210], [ox + x0 + w / 2 + 110, y1]];
  fill(BG.f, dw, bgF(night ? '#3b2f4a' : K.hat, 0.85, 108)); line(BG.l, dw, { w: 7, seed: 109, col: K.ink, boil: 0.6 });
  [[x0 + 70], [x0 + w - 190]].forEach(([wx], i) => {
    const r = [[ox + wx, y0 + 150], [ox + wx + 120, y0 + 150], [ox + wx + 120, y0 + 260], [ox + wx, y0 + 260]];
    fill(BG.f, r, bgF(night ? K.ochre : K.sky, 0.8, 110 + i)); line(BG.l, [...r, r[0]], { w: 6, seed: 112 + i, col: K.ink, boil: 0.6 });
    line(BG.l, [[ox + wx + 60, y0 + 150], [ox + wx + 60, y0 + 260]], { w: 4, seed: 114 + i, col: K.ink, boil: 0.6 });
  });
  // clock
  const cc = [ox + x0 + w / 2, y0 - 40];
  fill(BG.f, handCircle(cc[0], cc[1], 44, 115, 0), bgF(K.white, 0.95, 116)); line(BG.l, handCircle(cc[0], cc[1], 44, 117), { w: 6, seed: 118, col: K.ink, boil: 0.6 });
  line(BG.l, [cc, [cc[0], cc[1] - 30]], { w: 5, seed: 119, col: K.ink }); line(BG.l, [cc, [cc[0] + 22, cc[1] + 6]], { w: 5, seed: 120, col: K.ink });
}
function house(ox, x0) {
  const y1 = GY, y0 = GY - 330, w = 520;
  fill(BG.f, [[ox + x0, y0], [ox + x0 + w, y0], [ox + x0 + w, y1], [ox + x0, y1]], bgF('#f0d9a8', 0.8, 201));
  line(BG.l, [[ox + x0, y1], [ox + x0, y0], [ox + x0 + w, y0], [ox + x0 + w, y1]], { w: 8, seed: 202, col: K.ink, boil: 0.6 });
  const roof = [[ox + x0 - 80, y0 + 20], [ox + x0 + 40, y0 - 120], [ox + x0 + w - 40, y0 - 120], [ox + x0 + w + 80, y0 + 20]];
  fill(BG.f, roof, bgF('#5d6b8a', 0.85, 203, { ang: 0.2 })); line(BG.l, [...roof, roof[0]], { w: 8, seed: 204, col: K.ink, boil: 0.6 });
  const dr = [[ox + x0 + 300, y1], [ox + x0 + 300, y1 - 200], [ox + x0 + 420, y1 - 200], [ox + x0 + 420, y1]];
  fill(BG.f, dr, bgF(K.hat, 0.8, 205)); line(BG.l, dr, { w: 7, seed: 206, col: K.ink, boil: 0.6 });
  const wn = [[ox + x0 + 70, y0 + 80], [ox + x0 + 220, y0 + 80], [ox + x0 + 220, y0 + 190], [ox + x0 + 70, y0 + 190]];
  fill(BG.f, wn, bgF(K.sky, 0.75, 207)); line(BG.l, [...wn, wn[0]], { w: 6, seed: 208, col: K.ink, boil: 0.6 });
  line(BG.l, [[ox + x0 + 145, y0 + 80], [ox + x0 + 145, y0 + 190]], { w: 4, seed: 209, col: K.ink }); line(BG.l, [[ox + x0 + 70, y0 + 135], [ox + x0 + 220, y0 + 135]], { w: 4, seed: 210, col: K.ink });
}
function tree(ox, x0, season = 'summer', seed = 300) {
  const trunk = [[ox + x0 - 26, GY], [ox + x0 - 18, GY - 300], [ox + x0 + 18, GY - 300], [ox + x0 + 26, GY]];
  fill(BG.f, trunk, bgF(K.hat, 0.85, seed)); line(BG.l, [...trunk], { w: 7, seed: seed + 1, col: K.ink, boil: 0.6 });
  if (season === 'snow') {
    [[-1], [1]].forEach(([k], i) => line(BG.l, [[ox + x0, GY - 250], [ox + x0 + k * 90, GY - 380], [ox + x0 + k * 120, GY - 420]], { w: 9, seed: seed + 2 + i, col: K.hat, boil: 0.6 }));
    line(BG.l, [[ox + x0, GY - 290], [ox + x0 + 10, GY - 460]], { w: 9, seed: seed + 4, col: K.hat });
    return;
  }
  const col = season === 'blossom' ? K.blossom : season === 'autumn' ? '#e07b39' : K.green;
  const crown = smooth([[-170, -280], [-210, -400], [-140, -520], [0, -580], [140, -520], [210, -400], [170, -280], [0, -250]].map(([x, y]) => [ox + x0 + x, GY + y]), 6);
  fill(BG.f, crown, bgF(col, 0.8, seed + 5, { gap: 11, w: 13, cross: true }));
  line(BG.l, crown, { w: 7, seed: seed + 6, col: K.ink, boil: 0.6 });
}
function lamp(ox, x0, on = true) {
  line(BG.l, [[ox + x0, GY + 40], [ox + x0, GY - 520]], { w: 12, seed: 401, col: '#3e3a40', boil: 0.5 });
  line(BG.l, [[ox + x0, GY - 520], [ox + x0 + 60, GY - 540]], { w: 10, seed: 402, col: '#3e3a40' });
  const hd = [[ox + x0 + 30, GY - 545], [ox + x0 + 100, GY - 545], [ox + x0 + 90, GY - 505], [ox + x0 + 40, GY - 505]];
  fill(BG.f, hd, bgF(on ? '#ffd75e' : K.grey, 1, 403)); line(BG.l, [...hd, hd[0]], { w: 6, seed: 404, col: K.ink });
}
function trainCar(ox, x, seed = 500) {
  const y1 = GY - 30, y0 = GY - 330, w = 900;
  const body = [[ox + x, y0], [ox + x + w, y0], [ox + x + w, y1], [ox + x, y1]];
  fill(BG.f, body, bgF('#4f8a5b', 0.85, seed)); line(BG.l, [...body, body[0]], { w: 8, seed: seed + 1, col: K.ink });
  fill(BG.f, [[ox + x, y0 + 200], [ox + x + w, y0 + 200], [ox + x + w, y0 + 230], [ox + x, y0 + 230]], bgF(K.ochre, 0.9, seed + 2));
  for (let i = 0; i < 5; i++) {
    const wx = ox + x + 50 + i * 170; const r = [[wx, y0 + 50], [wx + 120, y0 + 50], [wx + 120, y0 + 160], [wx, y0 + 160]];
    fill(BG.f, r, bgF('#ffe6a8', 0.85, seed + 10 + i)); line(BG.l, [...r, r[0]], { w: 5, seed: seed + 20 + i, col: K.ink });
  }
  [120, 300, 600, 780].forEach((wx, i) => { fill(BG.f, handCircle(ox + x + wx, y1 + 6, 34, seed + 30 + i, 0), bgF('#3e3a40', 0.9, seed + 40 + i)); line(BG.l, handCircle(ox + x + wx, y1 + 6, 34, seed + 50 + i), { w: 5, seed: seed + 60 + i, col: K.ink }); });
}
function stars(ox, n = 40, seed = 600) {
  for (let i = 0; i < n; i++) { const x = ox - 300 + hash(seed + i) * 1700, y = 80 + hash(seed + i * 3.1) * 700; const r = 5 + hash(seed + i * 1.7) * 9; dab(BG.l, sx(x), sy(y), r * CAM.s, { col: K.white, p: 1, seed: seed + i, gap: 3, w: 4, boil: 0.4 }); }
}
function moonDisc(ox, x, y, seed = 650) { fill(BG.f, handCircle(ox + x, y, 70, seed, 0), bgF('#fff1b0', 1, seed + 1, { gap: 7, w: 9 })); line(BG.l, handCircle(ox + x, y, 70, seed + 2), { w: 6, seed: seed + 3, col: K.ochre }); }
function sun(ox, x, y, seed = 660) { fill(BG.f, handCircle(ox + x, y, 80, seed, 0), bgF('#f7c43c', 0.95, seed + 1, { gap: 8, w: 10 })); line(BG.l, handCircle(ox + x, y, 80, seed + 2), { w: 7, seed: seed + 3, col: K.orange || '#ec8a3c' }); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; line(BG.l, [[ox + x + Math.cos(a) * 100, y + Math.sin(a) * 100], [ox + x + Math.cos(a) * 140, y + Math.sin(a) * 140]], { w: 7, seed: seed + 10 + i, col: '#f0a830' }); } }
function washRect(d) { const g = WASH.g; g.save(); g.globalAlpha = clamp(d); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.restore(); }
function title(str, x, y, size, t0, t1, seed, col = K.ink) { return text(BG.l, str, sx(x), sy(y), { size: size * CAM.s, font: 'Gaegu', weight: 700, reveal: pr(TNOW, t0, t1), seed, p: 0.95, stroke: 2, col }); }
let TNOW = 0;
function dusk(ox, seed) {
  fill(BG.f, [[ox - 700, -400], [ox + 1800, -400], [ox + 1800, 700], [ox - 700, 700]], bgF(K.violet, 0.55, seed, { gap: 18, w: 20 }));
  fill(BG.f, [[ox - 700, 650], [ox + 1800, 650], [ox + 1800, GY + 10], [ox - 700, GY + 10]], bgF('#f0a050', 0.7, seed + 1, { gap: 16, w: 18 }));
}
const PROF = { hat: true, glasses: true, moustache: true, grey: true, coat: '#5a6f9e', scarf: '#d8432f', seed: 300 };

// —— each scene draws itself at its own time ——
function drawScene(k, t) {
  const ox = k * GAP, u = pr(t, B[k], B[k + 1]), T = t;
  if (k === 0) {        // hook: dusk, Hachi waits alone
    dusk(ox, 1000); ground(ox, '#9c8a72', 0.6, 1010); stationBld(ox, 160, 760);
    title('Hachi', ox + 540, 300, 190, 0.3, 1.4, 1020, K.red);
    hachi(GL, { x: ox + 560, y: GY + 30, s: 1.25, pose: 'sit', expr: T > 3.6 ? 'sad' : 'neutral', tear: T > 3.6, t: T, seed: 900 });
  } else if (k === 1) {  // 1924: the professor and the puppy
    sky(ox, K.sky, 0.45, 1100); ground(ox, K.green, 0.7, 1110); house(ox, 520); tree(ox, 130, 'blossom', 1120);
    title('Tokio, 1924', ox + 540, 260, 110, B[1] + 0.3, B[1] + 1.6, 1130);
    person(GL, { x: ox + 360, y: GY + 50, s: 0.95, expr: 'smile', t: T, pose: 'hold', ...PROF });
    hachi(GL, { x: ox + 560, y: GY + 60, s: 0.62, pose: 'sit', expr: 'happy', wag: 1, puppy: true, t: T, seed: 940 });
    const nm = lt('n2') + 7.1;
    if (T > nm) {
      const hp = pr(T, nm, nm + 0.6); const hx = ox + 640, hy = GY - 230;
      const heart = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; heart.push([hx + 16 * Math.pow(Math.sin(a), 3) * 7, hy - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 7]); }
      line(FX, heart, { w: 8, col: K.red, p: 0.95, seed: 1140, draw: hp });
      text(FX, 'Hachi', sx(hx), sy(hy + 20), { size: 64 * CAM.s, font: 'Gaegu', weight: 700, reveal: pr(T, nm + 0.4, nm + 1.0), seed: 1141, p: 1, col: K.red });
    }
  } else if (k === 2) {  // mornings: walking to the station
    sky(ox, '#bfe0f2', 0.5, 1200); ground(ox, '#c9b48e', 0.65, 1210); sun(ox, 180, 260, 1220);
    house(ox, -260); stationBld(ox, 1150, 600); tree(ox, 760, 'summer', 1230);
    const wx = ox + lerp(240, 900, u), ph = T * 1.7;
    person(GL, { x: wx, y: GY + 40, s: 0.9, expr: 'smile', t: T, pose: 'walk', ph, ...PROF });
    hachi(GL, { x: wx + 150, y: GY + 70, s: 0.75, pose: 'walk', ph: ph * 1.6, expr: 'happy', wag: 1, t: T, seed: 920 });
  } else if (k === 3) {  // evenings: the train, the reunion
    dusk(ox, 1300); ground(ox, '#9c8a72', 0.6, 1310); stationBld(ox, -60, 560);
    const ta = lt('n4'); const tx = lerp(1700, 380, eo(pr(T, ta - 0.1, ta + 1.6)));
    trainCar(ox, tx, 1320);
    line(BG.l, [[ox - 700, GY - 20], [ox + 1800, GY - 20]], { w: 9, seed: 1330, col: '#6d5f50' });
    const out = ta + 1.9;
    if (T > out) {
      const pu = pr(T, out, out + 2.2);
      person(GL, { x: ox + lerp(640, 470, pu), y: GY + 30, s: 0.9, expr: 'smile', t: T, pose: pu < 1 ? 'walk' : 'stand', ph: T * 1.6, armR: T > out + 0.6 ? [[48, -323], [92, -400], [110, -470 + Math.sin(T * 9) * 12]] : null, ...PROF });
    }
    const jump = T > out + 0.5;
    const jy = jump ? -Math.abs(Math.sin((T - out) * 6)) * 70 : 0;
    hachi(GL, { x: ox + 270, y: GY + 70 + jy, s: 0.85, pose: jump ? 'jump' : 'sit', expr: jump ? 'happy' : 'neutral', wag: jump ? 1 : 0.4, t: T, seed: 900 });
  } else if (k === 4) {  // May 1925: he does not come
    const night = pr(T, lt('n5') + 4.6, lt('n5') + 8.2);
    dusk(ox, 1400); ground(ox, '#9c8a72', 0.6, 1410); stationBld(ox, -60, 560);
    const ta = lt('n5'); const tx = T < ta + 5.2 ? lerp(1700, 380, eo(pr(T, ta - 0.2, ta + 1.5))) : lerp(380, -1600, ss(pr(T, ta + 5.2, ta + 7.0)));
    trainCar(ox, tx, 1420);
    line(BG.l, [[ox - 700, GY - 20], [ox + 1800, GY - 20]], { w: 9, seed: 1430, col: '#6d5f50' });
    title('Mai 1925', ox + 540, 250, 120, ta + 0.6, ta + 1.8, 1440);
    [[0, '#8a5a9e', 'neutral'], [0.7, '#4f7f6b', 'neutral'], [1.4, '#a8643a', 'neutral']].forEach(([d, c, e], i) => {
      const t0 = ta + 1.8 + d; if (T < t0 || T > t0 + 3.4) return;
      const pu = pr(T, t0, t0 + 3.4);
      person(GL, { x: ox + lerp(640, -380, pu), y: GY + 35, s: 0.86, expr: e, t: T, pose: 'walk', ph: T * 1.6, coat: c, hat: i === 1, long: i === 2, skirt: i === 2, seed: 600 + i * 40 });
    });
    const sad = T > ta + 4.3;
    hachi(GL, { x: ox + 270, y: GY + 70, s: 0.85, pose: 'sit', expr: sad ? 'sad' : 'neutral', earsDown: sad, tear: T > ta + 6.0, wag: sad ? 0 : 0.6, t: T, seed: 900 });
    if (night > 0) washRect(0.75 * night);
  } else if (k === 5) {  // night: he waits, and cries
    sky(ox, '#3b4a7a', 0.5, 1500); ground(ox, '#6f6a72', 0.65, 1510); stars(ox, 45, 1520); moonDisc(ox, 860, 300, 1530);
    stationBld(ox, -120, 560, true); lamp(ox, 860);
    washRect(0.85);
    dab(FX2, sx(ox + 925), sy(GY - 470), 120 * CAM.s, { col: '#ffe48a', p: 0.25, seed: 1540, gap: 9, w: 12 });
    hachi(GL, { x: ox + 600, y: GY + 50, s: 1.05, pose: 'sit', expr: T > lt('n6') + 1.2 ? 'cry' : 'sad', earsDown: true, t: T, seed: 900 });
  } else if (k === 6) {  // day after day
    const cyc = Math.max(0, T - B[6]) / 1.35; const ph = cyc % 1; const day = ph < 0.6;
    sky(ox, K.sky, 0.45, 1600); ground(ox, '#9c8a72', 0.6, 1610); stationBld(ox, 120, 760, !day);
    if (day) sun(ox, lerp(-100, 1200, ph / 0.6), 300 - Math.sin(ph / 0.6 * Math.PI) * 120, 1620);
    else { stars(ox, 30, 1630); moonDisc(ox, 820, 280, 1640); }
    const lab = ['Tag 2', 'Tag 3', 'Tag 100', 'Tag 1000'][Math.min(3, Math.floor(cyc))];
    text(BG.l, lab, sx(ox + 540), sy(250), { size: 120 * CAM.s, font: 'Gaegu', weight: 700, seed: 1650 + Math.floor(cyc), p: 0.95, stroke: 2, col: K.red });
    if (!day) washRect(0.7 * Math.sin((ph - 0.6) / 0.4 * Math.PI));
    hachi(GL, { x: ox + 560, y: GY + 50, s: 1.0, pose: 'sit', expr: 'sad', earsDown: false, t: T, seed: 900 });
  } else if (k === 7) {  // summer, rain, snow
    const t0 = B[7], ph = T - t0;
    const season = ph < 1.4 ? 'summer' : ph < 2.8 ? 'rain' : 'snow';
    sky(ox, season === 'summer' ? K.sky : season === 'rain' ? '#9aa6b8' : '#cfd8e6', 0.5, 1700);
    ground(ox, season === 'snow' ? '#eef2f6' : season === 'rain' ? '#7d8a7a' : K.green, 0.7, 1710);
    stationBld(ox, 420, 620); tree(ox, 230, season === 'snow' ? 'snow' : 'summer', 1720);
    if (season === 'summer') sun(ox, 860, 260, 1730);
    const yr = Math.min(1935, 1926 + Math.floor(ph / 4.6 * 9));
    text(BG.l, String(yr), sx(ox + 540), sy(250), { size: 130 * CAM.s, font: 'Gaegu', weight: 700, seed: 1740 + yr, p: 0.95, stroke: 2, col: K.red });
    const tq = Math.floor(T * 12) / 12;
    if (season === 'rain') for (let i = 0; i < 70; i++) { const x = ox - 200 + hash(i) * 1500, y = ((hash(i + 7) * 1500 + tq * 1400) % 1500) - 100; line(FX, [[x, y], [x - 14, y + 60]], { w: 4, col: K.tear, p: 0.75, seed: 1750 + i, wob: 0.2 }); }
    if (season === 'snow') for (let i = 0; i < 60; i++) { const x = ox - 200 + hash(i * 1.3) * 1500 + Math.sin(tq * 2 + i) * 20, y = ((hash(i + 3) * 1500 + tq * 260) % 1500) - 100; dab(FX, sx(x), sy(y), (5 + hash(i) * 5) * CAM.s, { col: K.white, p: 1, seed: 1800 + i, gap: 3, w: 4 }); }
    hachi(GL, { x: ox + 600, y: GY + 50, s: 1.0, pose: 'sit', expr: 'sad', earsDown: season !== 'summer', snow: season === 'snow' ? pr(ph, 2.8, 3.8) : 0, t: T, seed: 900 });
  } else if (k === 8) {  // a newspaper; people bring food and cry
    sky(ox, K.sky, 0.45, 1900); ground(ox, '#9c8a72', 0.6, 1910); stationBld(ox, 160, 760);
    const t0 = B[8];
    const cry = T > lt('n9') + 3.7;
    person(GL, { x: ox + 210, y: GY + 10, s: 0.82, expr: cry ? 'cry' : 'sad', t: T, coat: '#a8643a', hat: true, hatCol: '#3e3a40', seed: 700 });
    person(GL, { x: ox + 880, y: GY + 10, s: 0.82, expr: cry ? 'cry' : 'sad', t: T + 1, long: true, skirt: true, coat: '#c8577a', hair: '#2d211b', seed: 740 });
    person(GL, { x: ox + 740, y: GY + 70, s: 0.86, expr: cry ? 'cry' : 'sad', tear: true, t: T + 2, pose: 'give', bowl: true, coat: '#6aa84f', seed: 780 });
    hachi(GL, { x: ox + 450, y: GY + 90, s: 0.95, pose: 'sit', expr: 'sad', t: T, seed: 900 });
    // the newspaper fills the frame first, then slides away
    const np = 1 - ss(pr(T, t0 + 2.6, t0 + 3.3));
    if (np > 0) {
      const nx = ox + 540, ny = 960 - (1 - np) * 1400;
      const pg = [[nx - 380, ny - 470], [nx + 380, ny - 470], [nx + 380, ny + 470], [nx - 380, ny + 470]];
      part(WX, [...pg, pg[0]], { col: '#f3ecd8', p: 1, gap: 7, w: 9, seed: 1920 }, { w: 7, seed: 1921, col: K.ink });
      text(WX.l, 'TOKYO ASAHI', sx(nx), sy(ny - 370), { size: 64 * CAM.s, font: 'Gaegu', weight: 700, seed: 1922, p: 0.9, col: K.ink });
      line(WX.l, [[nx - 340, ny - 330], [nx + 340, ny - 330]], { w: 6, seed: 1923, col: K.ink });
      text(WX.l, 'Der treue Hund', sx(nx), sy(ny - 250), { size: 72 * CAM.s, font: 'Gaegu', weight: 700, seed: 1924, p: 0.95, col: K.red });
      for (let i = 0; i < 7; i++) line(WX.l, [[nx - 340, ny + 220 + i * 30], [nx + 340 - (i % 3) * 60, ny + 220 + i * 30]], { w: 4, seed: 1930 + i, col: K.grey, p: 0.8 });
      hachi(WX, { x: nx, y: ny + 170, s: 0.95, pose: 'sit', expr: 'sad', t: T, seed: 960 });
    }
  } else if (k === 9) {  // 1934: the statue
    sky(ox, K.sky, 0.45, 2000); ground(ox, '#9c8a72', 0.6, 2010); stationBld(ox, 120, 760); tree(ox, 1000, 'blossom', 2020);
    title('1934', ox + 540, 250, 140, B[9] + 0.4, B[9] + 1.2, 2030, K.red);
    statue(GL, { x: ox + 650, y: GY - 20, s: 0.85, seed: 2040 });
    hachi(GL, { x: ox + 650, y: GY - 20 - 150, s: 0.85, pose: 'sit', expr: 'neutral', t: 0, stone: true, seed: 2050 });
    hachi(GL, { x: ox + 330, y: GY + 90, s: 0.9, pose: 'sit', expr: T > B[9] + 2.5 ? 'happy' : 'neutral', wag: 0.5, t: T, seed: 900 });
    person(GL, { x: ox + 920, y: GY + 60, s: 0.78, expr: 'sad', tear: true, t: T, coat: '#a8643a', seed: 2060 });
  } else if (k === 10) { // March 1935: he falls asleep; the professor in the stars
    sky(ox, '#3b4a7a', 0.5, 2100); ground(ox, '#e8edf3', 0.6, 2110); stars(ox, 60, 2120); stationBld(ox, -150, 560, true); lamp(ox, 900);
    // the professor drawn in white wax in the sky: only the wash reveals him
    const gp = pr(T, lt('n11') + 4.2, lt('n11') + 6.2);
    if (gp > 0) {
      const save = { ...K }; Object.keys(K).forEach(c => { if (c !== 'white') K[c] = K.white; });
      person(GH, { x: ox + 560, y: 1000, s: 0.95, expr: 'smile', t: T, ...PROF, armR: [[48, -323], [110, -300], [170, -250]] });
      hachi(GH, { x: ox + 760, y: 1000, s: 0.6, pose: 'sit', expr: 'happy', puppy: true, t: T, seed: 945 });
      Object.assign(K, save);
    }
    washRect(0.88);
    dab(FX2, sx(ox + 965), sy(GY - 470), 120 * CAM.s, { col: '#ffe48a', p: 0.25, seed: 2140, gap: 9, w: 12 });
    const ly = T > lt('n11') + 1.0;
    hachi(GL, { x: ox + 520, y: GY + 60, s: 1.0, pose: ly ? 'lie' : 'sit', expr: T > lt('n11') + 2.4 ? 'sleep' : 'sad', earsDown: true, snow: 0.6, t: T, seed: 900 });
    const tq = Math.floor(T * 12) / 12;
    for (let i = 0; i < 40; i++) { const x = ox - 200 + hash(i * 1.3) * 1500 + Math.sin(tq * 2 + i) * 20, y = ((hash(i + 3) * 1600 + tq * 120) % 1600) - 100; dab(FX2, sx(x), sy(y), (4 + hash(i) * 4) * CAM.s, { col: K.white, p: 0.9, seed: 2150 + i, gap: 3, w: 4 }); }
  } else if (k === 11) { // today: people meet at Hachiko
    sky(ox, K.sky, 0.45, 2200); ground(ox, '#b9a888', 0.6, 2210); stationBld(ox, 160, 760); tree(ox, 80, 'blossom', 2220); tree(ox, 1050, 'blossom', 2225);
    statue(GL, { x: ox + 540, y: GY - 10, s: 0.85, seed: 2230 });
    hachi(GL, { x: ox + 540, y: GY - 10 - 150, s: 0.85, pose: 'sit', expr: 'neutral', t: 0, stone: true, seed: 2240 });
    text(FX, 'HACHIKO', sx(ox + 540), sy(GY - 65), { size: 56 * CAM.s, font: 'Gaegu', weight: 700, seed: 2245, p: 0.95, col: K.ink, reveal: pr(T, B[11] + 0.3, B[11] + 1.2) });
    [[200, '#c8577a', true], [330, '#4f7f6b', false], [780, '#a8643a', false], [900, '#7a62a8', true]].forEach(([x, c, lg], i) => person(GL, { x: ox + x, y: GY + 90 + (i % 2) * 30, s: 0.72, expr: 'smile', t: T, coat: c, long: lg, skirt: lg, seed: 2250 + i * 30 }));
    [[460], [620]].forEach(([x], i) => { const fl = ox + x; line(FX, [[fl, GY - 10], [fl, GY - 70]], { w: 6, col: K.green, seed: 2290 + i }); dab(FX, sx(fl), sy(GY - 78), 16 * CAM.s, { col: i ? K.red : K.blossom, p: 1, seed: 2295 + i }); });
  }
}

// —— render one frame ——
export function frame(comp, t) {
  TNOW = t;
  const cam = camAt(t); [CAM.x, CAM.y, CAM.s] = cam;
  BOIL.amp = (t > B[10] && t < B[11]) ? 0.55 : 1;
  [BG.f, BG.l, WASH, FX, FX2, SUBK, SUBT].forEach(clear); clearGroup(WX); clearGroup(GL); clearGroup(GH);
  const k = sceneAt(t);
  const ks = [k]; if (k < NS - 1 && t > B[k + 1] - PAN) ks.push(k + 1);
  // draw the scene(s) in view; only the main one gets a wash, so pans stay clean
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
// subtitles: small handwriting on a torn patch of clean paper, at y≈1340
function subTo(t) {
  const S = SUBS.find(s => t >= s.t0 && t < s.t1); if (!S) return;
  const g = SUBK.g; g.save(); g.font = '400 66px "Patrick Hand"'; const tw = g.measureText(S.text).width; g.restore();
  const cx = 540, cy = 1340, hw = tw / 2 + 34, hh = 46;
  g.save(); g.fillStyle = '#000'; g.beginPath();
  for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2; const px = Math.cos(a), py = Math.sin(a); const sq = Math.pow(Math.abs(px), 0.3) * Math.sign(px); const n = 1 + 0.06 * Math.sin(a * 7 + 1.3) + 0.03 * Math.sin(a * 17); const X = cx + sq * hw * n, Y = cy + py * hh * n; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
  g.closePath(); g.fill(); g.restore();
  // words: ink, the key word in red
  const words = S.text.split(' '); g.save(); g.font = '400 66px "Patrick Hand"'; const sp = g.measureText(' ').width; const ws = words.map(w => g.measureText(w).width); g.restore();
  let x = cx - tw / 2;
  words.forEach((w, i) => { text(SUBT, w, x + ws[i] / 2, cy + 22, { size: 66, col: HOT.test(w) ? K.red : K.ink, seed: 11 + i + S.t0 * 3, p: 1, stroke: 1.2 }); x += ws[i] + sp; });
}

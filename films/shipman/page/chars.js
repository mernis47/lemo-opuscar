// Characters for "Hachi": the professor, passers-by, Hachi the akita (puppy + grown), the statue.
// Faces carry the story: smile / neutral / sad / cry (brows tilt up inside, mouth turns down, tears run and drip).
import { line, fill, dab, ellipse, handCircle, xf, smooth } from './crayon.js';
import { part, tube, curve } from './rig.js';
import { PAL } from './pal.js';
import { hash, clamp, lerp } from '/core/lib.js';
const K = PAL.crayon;
const LW = 7;
const lo = (seed, extra = {}) => ({ w: LW, seed, col: K.ink, ...extra });
function T0(o) { const k = o.flip ? -1 : 1; return pts => xf(pts, { x: o.x || 0, y: o.y || 0, s: o.s || 1, r: o.r || 0, sx: k }); }

// ——— shared face features (local coords, face centre = 0,0; R≈60) ———
function brows(C, P, ex, sd, xs = [-22, 22], k = 1) {
  if (ex === 'sad' || ex === 'cry') {
    line(C.l, P([[xs[0] - 12 * k, -16], [xs[0] + 10 * k, -27]]), lo(sd, { w: 5 }));
    line(C.l, P([[xs[1] - 10 * k, -27], [xs[1] + 12 * k, -16]]), lo(sd + 1, { w: 5 }));
  } else if (ex === 'surprised') {
    xs.forEach((x, i) => line(C.l, P(curve([[x - 10, -24], [x, -30], [x + 10, -24]], 4)), lo(sd + i, { w: 5 })));
  }
}
function eyes(C, P, ex, sd, s, xs = [-22, 22], y = 2, r = 7.5) {
  xs.forEach((x, i) => {
    if (ex === 'happy' || ex === 'sleep' || ex === 'sing') {
      const pts = ex !== 'sleep' ? [[x - 10, y + 5], [x - 4, y - 4], [x + 4, y - 4], [x + 10, y + 5]] : [[x - 10, y - 2], [x - 4, y + 5], [x + 4, y + 5], [x + 10, y - 2]];
      line(C.l, P(pts), lo(sd + i, { w: 5, taper: 0.3 })); return;
    }
    if (ex === 'cry') {   // squeezed shut, curving down like a sob
      line(C.l, P([[x - 11, y - 1], [x - 4, y + 4], [x + 4, y + 4], [x + 11, y - 1]]), lo(sd + i, { w: 5.5, taper: 0.3 }));
      return;
    }
    const rr = ex === 'surprised' ? r * 1.2 : r;
    part(C, P(ellipse(x, y, rr * 0.82, rr * 1.05, 16)), { col: K.ink, p: 1, gap: 3.2, w: 5, over: 0.5, seed: sd + i, ang: 1.3 }, lo(sd + 3 + i, { w: 4 }), { occ: false });
    dab(C.l, ...P([[x + 2.5, y - 3.5]])[0], 2.4 * s, { col: K.white, p: 1, seed: sd + 6 + i, gap: 2, w: 3 });
    if (ex === 'sad') {   // wet eyes: a blue rim under the pupil
      line(C.l, P(curve([[x - 9, y + 9], [x, y + 12], [x + 9, y + 9]], 4)), lo(sd + 8 + i, { w: 4, col: K.tear, p: 0.9 }));
    }
  });
}
function mouth(C, P, ex, sd, y = 30, k = 1, t = 0) {
  if (ex === 'smile' || ex === 'happy') {
    const m = [[-13 * k, y - 4], [-6 * k, y + 6], [6 * k, y + 6], [13 * k, y - 4]];
    part(C, P(m), { col: K.red, p: 0.8, gap: 3, w: 4, over: 0.5, seed: sd }, lo(sd + 1, { w: 4.5 }), { occ: false }); return;
  }
  if (ex === 'sad') { line(C.l, P(curve([[-11 * k, y + 5], [0, y - 2], [11 * k, y + 5]], 4)), lo(sd, { w: 4.5 })); return; }
  if (ex === 'cry') {   // open, wobbling, turned down
    const wob = Math.sin(t * 9) * 1.5;
    const m = smooth([[-13 * k, y + 8], [-8 * k, y - 2 + wob], [0, y - 5], [8 * k, y - 2 - wob], [13 * k, y + 8], [0, y + 4]], 4);
    part(C, P(m), { col: K.red, p: 0.85, gap: 3, w: 4, over: 0.5, seed: sd }, lo(sd + 1, { w: 4.5 }), { occ: false }); return;
  }
  if (ex === 'surprised' || ex === 'sing') { part(C, P(ellipse(0, y + 2, (ex === 'sing' ? 9 : 6) * k, ex === 'sing' ? 11 : 8, 16)), { col: K.red, p: 0.8, gap: 3, w: 4, seed: sd }, lo(sd + 1, { w: 4 }), { occ: false }); return; }
  line(C.l, P([[-8 * k, y], [0, y + 2], [8 * k, y]]), lo(sd, { w: 4.5 }));
}
// tears: a wet stream down each cheek + drops that run and fall (time-driven, stepped on twos)
export function tears(C, P, sd, t, xs = [-22, 22], y0 = 8, len = 46, s = 1) {
  const tq = Math.floor(t * 12) / 12;
  xs.forEach((x, i) => {
    const dx = i ? 4 : -4;
    line(C.l, P(curve([[x + dx, y0], [x + dx * 1.6, y0 + len * 0.5], [x + dx * 1.3, y0 + len]], 4)), lo(sd + i, { w: 5, col: K.tear, p: 0.85 }));
    for (let k = 0; k < 2; k++) {
      const ph = ((tq * 0.9 + k * 0.5 + i * 0.27) % 1);
      const yy = y0 + len * 0.3 + ph * (len * 1.6);
      const dr = [[x + dx * 1.4, yy - 9], [x + dx * 1.4 + 5.5, yy + 2], [x + dx * 1.4, yy + 7], [x + dx * 1.4 - 5.5, yy + 2]];
      part(C, P(smooth(dr, 4)), { col: K.tear, p: 0.95 * (1 - ph * 0.5), gap: 3, w: 4, over: 0.5, seed: sd + 10 + k + i * 3 }, lo(sd + 20 + k + i * 3, { w: 3, col: K.tear }), { occ: false });
    }
  });
}

// ——— a person (professor or passer-by): origin between the feet, head centre at y≈-430 ———
// o: x,y,s,flip,r, expr, t, pose 'stand'|'walk'|'kneel'|'give'|'hold', ph (0..1 walk phase), coat, hair, hat, glasses, moustache, skirt, bowl
export function person(C, o) {
  const T = T0(o), P = pts => T(pts), sd = o.seed || 300, s = o.s || 1, ex = o.expr || 'neutral', t = o.t || 0;
  const coatF = { col: o.coat || K.coat, p: 0.72, gap: 10, w: 12, ang: 0.4, seed: sd + 1 };
  const skinF = { col: K.peach, p: 0.55, gap: 9, w: 11, ang: 0.6, seed: sd + 2, over: 3 };
  const pantF = { col: o.pants || '#4b4a5a', p: 0.75, gap: 8, w: 10, ang: 1.2, seed: sd + 3 };
  const shoeF = { col: K.ink, p: 0.85, gap: 5, w: 7, seed: sd + 4 };
  const pose = o.pose || 'stand';
  let hipY = -200, shY = -335, headC = [0, -430];
  let legs, arms;
  const sw = pose === 'walk' ? Math.sin((o.ph || 0) * Math.PI * 2) : 0;
  if (pose === 'kneel') {
    hipY = -150; shY = -285; headC = [0, -380];
    legs = [[[-20, hipY], [-26, -70], [-60, -10]], [[20, hipY], [40, -96], [44, -8]]];
  } else {
    legs = [[[-20, hipY], [-22 + 26 * sw, -100], [-22 + 40 * sw, -10]], [[20, hipY], [22 - 26 * sw, -100], [22 - 40 * sw, -10]]];
  }
  const aL0 = [-48, shY + 12], aR0 = [48, shY + 12];
  arms = [[aL0, [-60 - 10 * sw, shY + 80], [-62 - 22 * sw, shY + 150]], [aR0, [60 + 10 * sw, shY + 80], [62 + 22 * sw, shY + 150]]];
  if (pose === 'give' || pose === 'hold') arms[1] = [aR0, [80, shY + 70], [118, shY + 96]];
  if (pose === 'hold') arms[0] = [aL0, [-30, shY + 90], [40, shY + 110]];
  if (o.armR) arms[1] = o.armR; if (o.armL) arms[0] = o.armL;
  // legs
  legs.forEach((lg, i) => {
    part(C, P(tube(curve(lg, 5), 30)), pantF, lo(sd + 10 + i));
    const f = lg[lg.length - 1];
    part(C, P(ellipse(f[0] + 10, f[1] + 4, 22, 11, 20)), shoeF, lo(sd + 14 + i, { w: 5 }));
  });
  // coat / dress
  const hem = o.skirt ? 70 : 54;
  const body = smooth([[-44, shY], [44, shY], [hem, hipY + 46], [-hem, hipY + 46]], 3);
  part(C, P(body), coatF, lo(sd + 20));
  if (!o.skirt) { line(C.l, P([[0, shY + 18], [0, hipY + 40]]), lo(sd + 21, { w: 4, p: 0.7 })); [shY + 50, shY + 90].forEach((yy, i) => dab(C.f, ...P([[8, yy]])[0], 4 * s, { col: K.ink, p: 0.9, seed: sd + 22 + i })); }
  if (o.scarf) part(C, P(smooth([[-34, shY - 4], [34, shY - 4], [30, shY + 16], [-30, shY + 16]], 3)), { col: o.scarf, p: 0.85, gap: 6, w: 8, seed: sd + 25 }, lo(sd + 26, { w: 5 }));
  // arms + hands
  arms.forEach((a, i) => {
    part(C, P(tube(curve(a, 5), 24)), { ...coatF, seed: sd + 30 + i }, lo(sd + 32 + i));
    const h = a[a.length - 1];
    part(C, P(handCircle(h[0], h[1] + 4, 13, sd + 34 + i, 0, 18)), skinF, lo(sd + 36 + i, { w: 5 }));
  });
  if (o.bag) {   // a black doctor's bag in the left hand
    const h = arms[0][arms[0].length - 1];
    part(C, P(smooth([[h[0] - 40, h[1] + 14], [h[0] + 40, h[1] + 14], [h[0] + 46, h[1] + 74], [h[0] - 46, h[1] + 74]], 3)), { col: '#2a2224', p: 0.92, gap: 5, w: 7, seed: sd + 44 }, lo(sd + 45, { w: 5 }));
    line(C.l, P(curve([[h[0] - 18, h[1] + 16], [h[0], h[1] - 4], [h[0] + 18, h[1] + 16]], 4)), lo(sd + 46, { w: 5 }));
  }
  if (o.chain) {   // a mayor's gold chain
    line(C.l, P(curve([[-38, -330], [0, -270], [38, -330]], 6)), lo(sd + 47, { w: 7, col: '#e2b23a', p: 1 }));
    dab(C.f, ...P([[0, -262]])[0], 13 * s, { col: '#e2b23a', p: 1, seed: sd + 48 });
  }
  if (o.bowl) {   // a food bowl in the forward hand
    const h = arms[1][2];
    part(C, P(smooth([[h[0] - 34, h[1] - 6], [h[0] + 34, h[1] - 6], [h[0] + 24, h[1] + 20], [h[0] - 24, h[1] + 20]], 3)), { col: K.red, p: 0.85, gap: 5, w: 7, seed: sd + 40 }, lo(sd + 41, { w: 5 }));
    part(C, P(ellipse(h[0], h[1] - 8, 30, 8, 18)), { col: K.ochre, p: 0.9, gap: 4, w: 6, seed: sd + 42 }, lo(sd + 43, { w: 4 }));
  }
  // neck + head
  const hc = headC;
  const F = pts => P(pts.map(([x, y]) => [x + hc[0], y + hc[1]]));
  const hairF = { col: o.hair || K.hat, p: 0.85, gap: 7, w: 9, ang: 1.1, seed: sd + 51 };
  if (o.long) part(C, F(smooth([[-68, -10], [-60, -56], [0, -74], [60, -56], [68, -10], [72, 56], [40, 66], [-40, 66], [-72, 56]], 4)), hairF, lo(sd + 52));
  part(C, F(ellipse(0, 0, 60, 62, 40)), skinF, lo(sd + 50));
  // hair
  if (o.long) part(C, F(smooth([[-62, 0], [-58, -46], [-20, -66], [24, -66], [58, -46], [62, 0], [46, -24], [20, -34], [-20, -34], [-46, -24]], 4)), hairF, lo(sd + 53));
  else part(C, F(smooth([[-60, -6], [-56, -46], [-20, -66], [24, -66], [56, -46], [60, -6], [46, -26], [20, -36], [-20, -36], [-46, -26]], 4)), hairF, lo(sd + 52));
  if (o.grey) [[-60, -4], [60, -4]].forEach(([x, y], i) => dab(C.f, ...F([[x, y + 10]])[0], 9 * s, { col: '#dcdcdc', p: 0.9, seed: sd + 53 + i }));
  if (o.hat) {   // a soft felt hat
    part(C, F(smooth([[-84, -38], [84, -38], [78, -24], [-78, -24]], 3)), { col: o.hatCol || K.hat, p: 0.85, gap: 6, w: 8, seed: sd + 55 }, lo(sd + 56));
    part(C, F(smooth([[-50, -36], [-46, -84], [0, -96], [46, -84], [50, -36]], 4)), { col: o.hatCol || K.hat, p: 0.8, gap: 6, w: 8, seed: sd + 57 }, lo(sd + 58));
    line(C.l, F([[-48, -46], [48, -46]]), lo(sd + 59, { w: 6, col: K.red, p: 0.9 }));
  }
  if (o.beard) part(C, F(smooth([[-56, 4], [-50, 44], [-24, 70], [0, 76], [24, 70], [50, 44], [56, 4], [40, 30], [16, 46], [0, 42], [-16, 46], [-40, 30]], 4)), { col: o.beard, p: 0.85, gap: 5, w: 7, seed: sd + 54 }, lo(sd + 49, { w: 5 }));
  if (o.cap === 'police') {   // dark blue peaked police cap
    part(C, F(smooth([[-70, -28], [-66, -74], [0, -88], [66, -74], [70, -28]], 4)), { col: '#2c3a66', p: 0.9, gap: 6, w: 8, seed: sd + 55 }, lo(sd + 56));
    part(C, F(smooth([[-60, -32], [60, -32], [52, -16], [-52, -16]], 3)), { col: '#1c1c2a', p: 0.9, gap: 4, w: 6, seed: sd + 57 }, lo(sd + 58, { w: 5 }));
    dab(C.f, ...F([[0, -56]])[0], 9 * s, { col: '#e8e8e8', p: 0.95, seed: sd + 59 });
  } else if (o.cap === 'wig') {   // judge's white wig
    part(C, F(smooth([[-74, 40], [-72, -40], [-40, -78], [40, -78], [72, -40], [74, 40], [56, 60], [50, 0], [30, -36], [-30, -36], [-50, 0], [-56, 60]], 4)), { col: '#f1eee4', p: 1, gap: 5, w: 7, seed: sd + 55 }, lo(sd + 56, { w: 5 }));
  }
  if (o.cap === 'pickel') {   // 1914 German spiked helmet with a field-grey cover
    part(C, F(smooth([[-66, -14], [-62, -60], [-24, -82], [24, -82], [62, -60], [66, -14]], 4)), { col: '#666d55', p: 0.85, gap: 6, w: 8, seed: sd + 55 }, lo(sd + 56));
    line(C.l, F([[-74, -16], [74, -16]]), lo(sd + 57, { w: 8 }));
    part(C, F([[-10, -80], [0, -122], [10, -80]]), { col: K.grey, p: 0.9, gap: 4, w: 6, seed: sd + 58 }, lo(sd + 59, { w: 5 }));
  } else if (o.cap === 'brit') {   // British soft peaked cap
    part(C, F(smooth([[-70, -30], [-64, -70], [0, -84], [64, -70], [70, -30]], 4)), { col: K.khaki, p: 0.85, gap: 6, w: 8, seed: sd + 55 }, lo(sd + 56));
    part(C, F(smooth([[-58, -34], [58, -34], [50, -18], [-50, -18]], 3)), { col: '#4a3626', p: 0.9, gap: 4, w: 6, seed: sd + 57 }, lo(sd + 58, { w: 5 }));
    dab(C.f, ...F([[0, -54]])[0], 8 * s, { col: K.ochre, p: 0.95, seed: sd + 59 });
  }
  // face
  const xs = [-22, 22];
  eyes(C, F, ex, sd + 60, s, xs, 2);
  brows(C, F, ex, sd + 70, xs);
  if (o.glasses) { xs.forEach((x, i) => line(C.l, F(handCircle(x, 2, 15, sd + 80 + i, 0.05, 24)), lo(sd + 82 + i, { w: 4 }))); line(C.l, F([[-7, 0], [7, 0]]), lo(sd + 84, { w: 4 })); }
  [[-36, 22], [36, 22]].forEach(([x, y], i) => dab(C.f, ...F([[x, y]])[0], 9 * s, { col: K.pink, p: 0.7, seed: sd + 86 + i, sq: 0.75 }));
  if (o.moustache) part(C, F(smooth([[-22, 22], [0, 16], [22, 22], [14, 28], [0, 24], [-14, 28]], 3)), { col: o.grey ? '#cfcfcf' : K.hat, p: 0.9, gap: 4, w: 6, seed: sd + 88 }, lo(sd + 89, { w: 4 }));
  mouth(C, F, ex, sd + 90, o.moustache ? 36 : 30, 1, t);
  if (ex === 'cry') tears(C, F, sd + 100, t + hash(sd) * 3, xs, 8, 44, s);
  else if (o.tear) tears(C, F, sd + 100, t + hash(sd) * 3, [xs[1]], 10, 36, s);
}

// ——— Hachi, the akita: origin under the body on the ground; faces right ———
// o: x,y,s,flip,r, pose 'sit'|'walk'|'jump'|'lie', ph, expr 'happy'|'neutral'|'sad'|'cry'|'sleep'|'look', t, puppy, wag (0..1), earsDown, snow (0..1)
export function hachi(C, o) {
  const T = T0(o), P = pts => T(pts), sd = o.seed || 900, s = o.s || 1, ex = o.expr || 'neutral', t = o.t || 0;
  const ST = !!o.stone;
  const furF = { col: ST ? '#9b968c' : K.fur, p: 0.82, gap: 8, w: 10, ang: 0.5, seed: sd + 1 };
  const creamF = { col: ST ? '#c2bdb2' : K.cream, p: 0.85, gap: 7, w: 9, ang: 0.9, seed: sd + 2, over: 2 };
  const pose = o.pose || 'sit';
  const hk = o.puppy ? 1.3 : 1;     // puppies: big head
  let headC, bodyParts = [], legs = [], tailAt, tailR;
  const sw = pose === 'walk' ? Math.sin((o.ph || 0) * Math.PI * 2) : 0;
  const wag = Math.sin(Math.floor(t * 12) / 12 * 14) * (o.wag || 0);
  if (pose === 'sit') {
    headC = [44, -206];
    tailAt = [-70, -96]; tailR = 30;
    legs = [[[-34, -40], [-20, -6], [10, -4]], [[34, -70], [36, -4]], [[56, -74], [60, -4]]];
    bodyParts = [
      { poly: smooth([[-86, -40], [-70, -112], [-16, -128], [30, -112], [30, -10], [-80, -6]], 4), f: furF },
      { poly: smooth([[6, -96], [26, -160], [66, -170], [84, -120], [74, -50], [40, -40]], 4), f: furF },
      { poly: smooth([[34, -150], [64, -158], [76, -110], [66, -66], [44, -72], [36, -110]], 4), f: creamF, nol: true },
    ];
  } else if (pose === 'lie') {
    headC = [104, -78];
    tailAt = [-110, -40]; tailR = 26;
    legs = [[[60, -26], [130, -12]], [[40, -22], [110, -6]]];
    bodyParts = [{ poly: smooth([[-120, -14], [-110, -62], [-20, -80], [70, -72], [104, -40], [90, -6], [-60, -2]], 4), f: furF }];
  } else {   // walk / stand / jump
    headC = [120, -196];
    tailAt = [-104, -168]; tailR = 30;
    const L = (x, k) => [[x, -110], [x + 12 * k, -56], [x + 22 * k, -6]];
    legs = [L(-70, sw), L(-46, -sw), L(54, -sw), L(78, sw)];
    if (pose === 'jump') legs = [L(-70, 0.4), L(-46, 0.6), [[54, -110], [96, -120], [124, -110]], [[78, -110], [116, -140], [140, -134]]];
    bodyParts = [
      { poly: smooth([[-110, -110], [-96, -168], [20, -176], [100, -170], [120, -120], [96, -84], [-90, -84]], 4), f: furF },
      { poly: smooth([[70, -160], [110, -166], [122, -120], [100, -92], [70, -100]], 4), f: creamF, nol: true },
    ];
  }
  // far legs first, then body, near legs
  const legF = { ...furF, seed: sd + 5 };
  const drawLeg = (lg, i) => {
    part(C, P(tube(curve(lg, 4), 24)), legF, lo(sd + 10 + i));
    const f = lg[lg.length - 1]; part(C, P(ellipse(f[0] + 6, f[1] - 2, 15, 9, 16)), creamF, lo(sd + 16 + i, { w: 5 }));
  };
  if (pose !== 'sit' && pose !== 'lie') { drawLeg(legs[1], 1); drawLeg(legs[2], 2); }
  // tail: a curled ring over the back
  if (tailAt) {
    const [tx, ty] = tailAt; const ring = [];
    for (let i = 0; i <= 30; i++) { const a = Math.PI * 0.9 + i / 30 * Math.PI * 1.7 + wag * 0.25; ring.push([tx + Math.cos(a) * tailR * (1 - i / 80), ty + Math.sin(a) * tailR * (1 - i / 80) - wag * 6]); }
    part(C, P(tube(ring, 22, 12)), { ...furF, seed: sd + 20 }, lo(sd + 21));
    dab(C.f, ...P([ring[ring.length - 1]])[0], 7 * s, { col: ST ? '#c2bdb2' : K.cream, p: 0.9, seed: sd + 22 });
  }
  bodyParts.forEach((b, i) => part(C, P(b.poly), { ...b.f, seed: sd + 30 + i }, b.nol ? null : lo(sd + 34 + i)));
  if (pose === 'sit') { drawLeg(legs[0], 0); drawLeg(legs[1], 1); drawLeg(legs[2], 2); }
  else if (pose === 'lie') { legs.forEach((lg, i) => drawLeg(lg, i)); }
  else { drawLeg(legs[0], 0); drawLeg(legs[3], 3); }
  // collar
  const cc = pose === 'sit' ? [[22, -150], [76, -160]] : pose === 'lie' ? [[70, -62], [92, -88]] : [[96, -166], [112, -128]];
  line(C.l, P(cc), lo(sd + 40, { w: 12, col: ST ? '#7a766e' : K.red, p: 0.95 }));
  // head (front-facing so the face reads)
  const R = 50 * hk;
  const H = pts => P(pts.map(([x, y]) => [headC[0] + x * hk, headC[1] + y * hk]));
  const earDown = o.earsDown ? 1 : 0;
  [[-1], [1]].forEach(([k], i) => {
    const ear = earDown ? [[k * 22, -36], [k * 54, -40], [k * 52, -6]] : [[k * 16, -38], [k * 34, -84], [k * 50, -28]];
    part(C, H(smooth(ear, 3)), { col: ST ? '#7a766e' : K.furD, p: 0.85, gap: 5, w: 7, seed: sd + 50 + i }, lo(sd + 52 + i, { w: 6 }));
    if (!earDown && !ST) part(C, H(smooth([[k * 22, -40], [k * 33, -70], [k * 42, -34]], 3)), { col: K.pink, p: 0.7, gap: 4, w: 5, seed: sd + 54 + i }, null, { occ: false, kn: false });
  });
  part(C, H(smooth([[-50, 0], [-44, -34], [0, -46], [44, -34], [50, 0], [36, 34], [0, 44], [-36, 34]], 5)), { ...furF, seed: sd + 60 }, lo(sd + 61));
  part(C, H(smooth([[-30, 4], [0, -4], [30, 4], [26, 30], [0, 40], [-26, 30]], 4)), { ...creamF, seed: sd + 62 }, null);
  [[-24, -26], [24, -26]].forEach(([x, y], i) => dab(C.f, ...H([[x, y]])[0], 6 * s * hk, { col: ST ? '#c2bdb2' : K.cream, p: 0.9, seed: sd + 63 + i }));   // akita eyebrow spots
  // face
  const fx = [-19, 19];
  const F = pts => H(pts.map(([x, y]) => [x, y - 10]));
  const dex = ex === 'look' ? 'neutral' : ex;
  eyes(C, F, dex === 'neutral' ? 'neutral' : dex, sd + 70, s * hk, fx, 0, 7.5);
  brows(C, F, dex, sd + 80, fx, 0.8);
  part(C, H(smooth([[-9, 4], [9, 4], [5, 12], [-5, 12]], 3)), { col: K.ink, p: 1, gap: 3, w: 5, seed: sd + 85 }, lo(sd + 86, { w: 4 }), { occ: false });
  if (dex === 'happy') {   // open smile + tongue
    part(C, H(smooth([[-12, 16], [12, 16], [8, 30], [-8, 30]], 3)), { col: K.red, p: 0.85, gap: 3, w: 4, seed: sd + 87 }, lo(sd + 88, { w: 4 }), { occ: false });
    dab(C.f, ...H([[0, 28]])[0], 6 * s * hk, { col: K.pink, p: 0.9, seed: sd + 89 });
  } else if (dex === 'sad' || dex === 'cry') {
    line(C.l, H(curve([[-12, 26], [0, 18], [12, 26]], 4)), lo(sd + 87, { w: 4.5 }));
  } else line(C.l, H([[0, 12], [0, 18], [-8, 22]]), lo(sd + 87, { w: 4 })), line(C.l, H([[0, 18], [8, 22]]), lo(sd + 88, { w: 4 }));
  if (dex === 'cry') tears(C, F, sd + 100, t, fx, 6, 40 * hk, s * hk);
  else if (dex === 'sad' && o.tear) tears(C, F, sd + 100, t, [fx[1]], 8, 34 * hk, s * hk);
  // snow on head/back
  if (o.snow > 0) {
    const sn = pose === 'sit' ? [[-60, -112], [-20, -126], [20, -118]] : pose === 'lie' ? [[-70, -70], [-10, -82], [40, -76]] : [[-80, -172], [-20, -180], [40, -178]];
    sn.forEach(([x, y], i) => part(C, P(smooth([[x - 22, y + 4], [x, y - 12 * o.snow], [x + 22, y + 4]], 4)), { col: K.white, p: 1, gap: 4, w: 6, seed: sd + 120 + i }, lo(sd + 124 + i, { w: 3.5, col: '#b8c8d8' })));
    part(C, H(smooth([[-34, -40], [0, -40 - 14 * o.snow], [34, -40], [20, -34], [-20, -34]], 4)), { col: K.white, p: 1, gap: 4, w: 6, seed: sd + 130 }, lo(sd + 131, { w: 3.5, col: '#b8c8d8' }));
  }
}

// ——— the bronze statue: a grey sitting Hachi on a plinth ———
export function statue(C, o) {
  const T = T0(o), P = pts => T(pts), sd = o.seed || 1500;
  part(C, P(smooth([[-120, 0], [120, 0], [110, -150], [-110, -150]], 2)), { col: K.grey, p: 0.7, gap: 9, w: 11, seed: sd }, lo(sd + 1));
  part(C, P(smooth([[-136, -150], [136, -150], [136, -176], [-136, -176]], 2)), { col: '#7d7d7d', p: 0.75, gap: 7, w: 9, seed: sd + 2 }, lo(sd + 3));
  if ((o.label ?? 1) > 0) line(C.l, P([[-60, -80], [60, -80]]), lo(sd + 4, { w: 4, p: 0.5 }));
}

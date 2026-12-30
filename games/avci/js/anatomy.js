// What a bullet meets inside an animal. The ray is tested against the moving skin itself (light mesh, skinned on the
// processor only when a bullet passes close by), then the path is walked through organs placed from the joints.
import * as THREE from '../lib/three.module.js';
import { BONES } from './rig.js';

export const PART = { heart: 'Kalp', lung: 'Akciğer', liver: 'Karaciğer', guts: 'Karın', brain: 'Beyin', spine: 'Omurga', neck: 'Boyun', leg: 'Bacak', flesh: 'Kas', bird: 'Gövde' };

const cl = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// organs in the resting body: { k kind, b bone, c centre, r radii } or a rod { k, b, p, q, r }
export function organs(hide) {
  if (hide.organs) return hide.organs;
  const j = hide.j, a = (n) => { const [l, r] = j[n]; return [0, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2]; };
  const el = a('el'), sh = a('sh'), hp = a('hp'), top = Math.max(j.loin[1], j.thor[1]), wit = hide.head.h, chest = wit - el[1], len = sh[2] - hp[2], wide = hide.halfW || hide.head.size[0] * 0.40;
  const O = [
    { k: 'heart', b: 2, c: [0, el[1] + chest * 0.20, el[2] + len * 0.035], r: [wide * 0.34, chest * 0.17, len * 0.085] },
    { k: 'lung', b: 2, c: [0, el[1] + chest * 0.47, el[2] - len * 0.030], r: [wide * 0.80, chest * 0.33, len * 0.215] },
    { k: 'liver', b: 0, c: [0, el[1] + chest * 0.36, el[2] - len * 0.30], r: [wide * 0.72, chest * 0.26, len * 0.085] },
    { k: 'guts', b: 0, c: [0, el[1] + chest * 0.40, el[2] - len * 0.60], r: [wide * 0.86, chest * 0.40, len * 0.26] },
    { k: 'spine', b: 2, p: [0, mix(j.neck[1], mix(el[1], wit, 0.86), 0.35), j.neck[2]], q: [0, mix(el[1], wit, 0.82), mix(sh[2], hp[2], 0.5)], r: chest * 0.055 },
    { k: 'spine', b: 0, p: [0, mix(el[1], wit, 0.82), mix(sh[2], hp[2], 0.45)], q: [0, mix(el[1], wit, 0.86), hp[2]], r: chest * 0.055 },
    { k: 'neck', b: 3, p: j.neck, q: j.neckm, r: Math.hypot(j.neckm[1] - j.neck[1], j.neckm[2] - j.neck[2]) * 0.20 },
    { k: 'neck', b: 4, p: j.neckm, q: j.poll, r: Math.hypot(j.poll[1] - j.neckm[1], j.poll[2] - j.neckm[2]) * 0.22 },
    { k: 'brain', b: 5, c: lerp3(j.poll, j.muz, 0.16), r: [0.17, 0.15, 0.17].map((v) => v * Math.hypot(j.muz[1] - j.poll[1], j.muz[2] - j.poll[2])) }
  ];
  void top; void lerp3; return (hide.organs = O);
}

const v3 = new THREE.Vector3(), mI = new THREE.Matrix4(); let buf = null;
function skin(beast) { // moved places of the light mesh, in the animal's own space
  const l = beast.hide.lod[1], g = l.g, P = g.attributes.position, B = g.attributes.aB, W = g.attributes.aW, n = P.count, o = beast.rig.out, q = l.q;
  if (!buf || buf.length < n * 3) buf = new Float32Array(n * 3);
  const pa = P.data.array, ps = P.data.stride, ba = B.data.array, bs = B.data.stride, bo = B.offset, wo = W.offset;
  for (let i = 0; i < n; i++) {
    const x = pa[i * ps] * q, y = pa[i * ps + 1] * q, z = pa[i * ps + 2] * q; let X = 0, Y = 0, Z = 0;
    for (let k = 0; k < 4; k++) { const w = ba[i * bs + wo + k] / 255; if (!w) continue; const m = ba[i * bs + bo + k] * 12; X += w * (o[m] * x + o[m + 1] * y + o[m + 2] * z + o[m + 3]); Y += w * (o[m + 4] * x + o[m + 5] * y + o[m + 6] * z + o[m + 7]); Z += w * (o[m + 8] * x + o[m + 9] * y + o[m + 10] * z + o[m + 11]); }
    buf[i * 3] = X; buf[i * 3 + 1] = Y; buf[i * 3 + 2] = Z;
  }
  return buf;
}

// a, b: ends of the bullet's step in scene coordinates. Returns null or the wound
export function castBeast(beast, a, b, extra = 0) {
  mI.copy(beast.node.matrixWorld).invert(); const A = v3.set(a[0], a[1], a[2]).applyMatrix4(mI).toArray(), B = v3.set(b[0], b[1], b[2]).applyMatrix4(mI).toArray();
  const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d); if (L < 1e-6) return null; d[0] /= L; d[1] /= L; d[2] /= L;
  const S = beast.hide.head.size, R = Math.max(S[1], S[2]) * 1.25, tc = -(A[0] * d[0] + (A[1] - S[1] / 2) * d[1] + A[2] * d[2]), px = A[0] + d[0] * tc, py = A[1] + d[1] * tc - S[1] / 2, pz = A[2] + d[2] * tc;
  if (px * px + py * py + pz * pz > R * R || tc < -R || tc > L + R) return null;
  const P = skin(beast), I = beast.hide.lod[1].g.index.array; let t0 = 1e9, t1 = -1e9, face = -1;
  for (let i = 0; i < I.length; i += 3) {
    const u = I[i] * 3, v = I[i + 1] * 3, w = I[i + 2] * 3, e1x = P[v] - P[u], e1y = P[v + 1] - P[u + 1], e1z = P[v + 2] - P[u + 2], e2x = P[w] - P[u], e2y = P[w + 1] - P[u + 1], e2z = P[w + 2] - P[u + 2];
    const hx = d[1] * e2z - d[2] * e2y, hy = d[2] * e2x - d[0] * e2z, hz = d[0] * e2y - d[1] * e2x, det = e1x * hx + e1y * hy + e1z * hz; if (Math.abs(det) < 1e-10) continue;
    const f = 1 / det, sx = A[0] - P[u], sy = A[1] - P[u + 1], sz = A[2] - P[u + 2], U = f * (sx * hx + sy * hy + sz * hz); if (U < 0 || U > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, V = f * (d[0] * qx + d[1] * qy + d[2] * qz); if (V < 0 || U + V > 1) continue;
    const t = f * (e2x * qx + e2y * qy + e2z * qz); if (t < 0) continue; if (t < t0) { t0 = t; face = i; } if (t > t1) t1 = t;
  }
  if (t0 > L + extra) return null;
  const inP = [A[0] + d[0] * t0, A[1] + d[1] * t0, A[2] + d[2] * t0], hit = organPath(beast, inP, d, Math.max(0.03, t1 - t0));
  // the entry on the resting skin, where the stain is drawn: use the bone that carries that corner most
  const g = beast.hide.lod[1].g, W = g.attributes.aW, Bn = g.attributes.aB, vi = I[face]; let bone = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = W.data.array[vi * 24 + W.offset + k]; if (w > bw) { bw = w; bone = Bn.data.array[vi * 24 + Bn.offset + k]; } }
  const rest = beast.rig.unpoint(bone, inP[0], inP[1], inP[2], [0, 0, 0]), wp = new THREE.Vector3(...inP).applyMatrix4(beast.node.matrixWorld);
  const leg = bone >= 7 && (bone - 7) % 4 > 0 ? ((bone - 7) / 4) | 0 : -1, span = Math.max(0.03, t1 - t0); if (leg >= 0 && !hit.list.length) hit.list.push({ k: 'leg', u: span * 0.3, v: span * 0.7 });
  return { t: t0 / L, point: wp.toArray(), rest, bone, through: (t1 - t0) * beast.scale, legHit: leg, organs: hit.organs, way: { p: inP, d: [...d], len: span, list: hit.list } };
}

// walk the path and collect how much of each organ it crosses
function organPath(beast, p, d, len) {
  const O = organs(beast.hide), found = {}, list = []; const q = [0, 0, 0], e = [0, 0, 0];
  for (const o of O) {
    if (o.b >= BONES) continue; beast.rig.unpoint(o.b, p[0], p[1], p[2], q); beast.rig.unpoint(o.b, d[0], d[1], d[2], e, true); let depth = 0, from = 0, to = 0;
    if (o.c) { // ray against ellipsoid
      const x = (q[0] - o.c[0]) / o.r[0], y = (q[1] - o.c[1]) / o.r[1], z = (q[2] - o.c[2]) / o.r[2], ex = e[0] / o.r[0], ey = e[1] / o.r[1], ez = e[2] / o.r[2], a = ex * ex + ey * ey + ez * ez, b = x * ex + y * ey + z * ez, c = x * x + y * y + z * z - 1, D = b * b - a * c;
      if (D > 0) { const s = Math.sqrt(D), u = cl((-b - s) / a, 0, len), v = cl((-b + s) / a, 0, len); depth = (v - u) / (2 * Math.min(...o.r)); from = u; to = v; }
    } else { for (let k = 0; k <= 24; k++) { const t = (k / 24) * len, x = q[0] + e[0] * t, y = q[1] + e[1] * t, z = q[2] + e[2] * t, ux = o.q[0] - o.p[0], uy = o.q[1] - o.p[1], uz = o.q[2] - o.p[2], h = cl(((x - o.p[0]) * ux + (y - o.p[1]) * uy + (z - o.p[2]) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1); if (Math.hypot(x - o.p[0] - ux * h, y - o.p[1] - uy * h, z - o.p[2] - uz * h) < o.r) { if (!depth) from = t; depth = 1; to = t; } } }
    if (depth > 0.04) { found[o.k] = Math.max(found[o.k] || 0, depth); list.push({ k: o.k, u: from, v: to }); }
  }
  return { organs: found, list: list.sort((x, y) => x.u - y.u) };
}

// What the wound does. energy: joules at impact; sp: species; returns { part, die: seconds until death (0 = at once, null = survives), limp, drop, pelt }
export function verdict(hit, energy, sp, gun, rnd = Math.random) {
  const o = hit.organs || {}, force = cl(energy / sp.need, 0, 3), soft = cl(0.35 + force * 0.65, 0.3, 1.25); // too weak a round: less damage
  let part = 'flesh', die = null, limp = -1, drop = false;
  if (o.brain) { part = 'brain'; die = 0; drop = true; }
  else if (o.neck && force > 0.35) { part = 'neck'; die = force > 0.7 ? 0 : 3; drop = force > 0.7; }
  else if (o.spine && force > 0.35) { part = 'spine'; die = force > 0.7 ? 0 : 5; drop = force > 0.6; }
  else if (o.heart) { part = 'heart'; die = mix(4.5, 0.6, cl(force * 0.7, 0, 1)); if (force > 1.5) { die = 0; drop = true; } }
  else if (o.lung) { part = 'lung'; die = mix(22, 3.5, cl(o.lung * soft, 0, 1)); if (force < 0.35) die *= 2.2; }
  else if (o.liver) { part = 'liver'; die = mix(48, 14, cl(o.liver * soft, 0, 1)); }
  else if (o.guts) { part = 'guts'; die = mix(130, 40, cl(o.guts * soft, 0, 1)); }
  else if (hit.legHit >= 0) { part = 'leg'; limp = hit.legHit; die = force > 1.6 ? 90 : null; }
  else if (force > 2.6) { die = mix(40, 10, cl((force - 2.6) / 2, 0, 1)); }
  if (die !== null && die > 0) { die *= 0.85 + rnd() * 0.3; if (force > 2.2) die *= 0.5; }
  if (sp.bird) { part = 'bird'; die = 0; drop = true; }
  // a round far too strong for the animal ruins it
  const over = energy / sp.big, pelt = cl(1 - Math.max(0, over - 1) * 0.30, 0.35, 1);
  return { part, die, limp, drop, pelt, force };
}

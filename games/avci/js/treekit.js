// Builds tree shapes in code: trunks and limbs as tapered tubes, foliage as folded photo cards.
// Two levels of detail per tree; far trees are pictures baked from these same shapes.
import * as THREE from '../lib/three.module.js';
import { mulberry } from './noise.js';

// cells of the 4 x 2 foliage picture
export const CELL = { SPRUCE: 0, PINE: 1, BIRCH: 2, OAK: 3, BEECH: 4, TWIG: 5, FERN: 6, REED: 7 };
const BARK = { SPRUCE: 0, PINE: 1, BIRCH: 2, OAK: 3 };

export class Build {
  constructor(seed) { this.ao = 1; this.p = []; this.n = []; this.u = []; this.a = []; this.i = []; this.r = mulberry(seed); }
  v(p, n, u, v, kind, flex, ao, layer) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v);
    this.a.push(kind, flex, ao, layer);
    return this.p.length / 3 - 1;
  }
  // tapered tube through points. o: { lobe: how far roots stand out at each ring, ph: turn of the roots, rep: how often the bark goes round }
  tube(pts, rad, sides, bark, flex0, flex1, vScale = 0.62, o = null) {
    let prev = null, len = 0;
    const up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k];
      t.copy(pts[Math.min(k + 1, pts.length - 1)]).sub(pts[Math.max(k - 1, 0)]).normalize();
      a.crossVectors(Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : up, t).normalize(); b.crossVectors(t, a);
      if (k) len += p.distanceTo(pts[k - 1]);
      const row = [], f = k / (pts.length - 1), lb = o ? o.lobe[k] : 0, rep = o ? o.rep : Math.max(1, Math.round(rad[0] * 5)), k1 = Math.min(k + 1, pts.length - 1), flare = o && lb ? Math.min(1.2, (rad[k] - rad[k1]) / Math.max(0.05, pts[k1].distanceTo(p))) : 0;
      for (let s = 0; s <= sides; s++) {
        const w = (s / sides) * Math.PI * 2, g = lb ? 1 + lb * (0.62 * Math.cos(w * 5 + o.ph) + 0.38 * Math.cos(w * 3 + o.ph * 1.7)) : 1;
        n.copy(a).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)).normalize();
        q.copy(p).addScaledVector(n, rad[k] * g);
        if (lb) { const dg = -lb * (3.1 * Math.sin(w * 5 + o.ph) + 1.14 * Math.sin(w * 3 + o.ph * 1.7)); n.addScaledVector(a, Math.sin(w) * dg * 0.6 / g).addScaledVector(b, -Math.cos(w) * dg * 0.6 / g).addScaledVector(t, flare).normalize(); } // the hollows between the roots face one another
        row.push(this.v(q, n, (s / sides) * rep, len * vScale, 0, flex0 + (flex1 - flex0) * f, this.ao, bark));
      }
      if (prev) for (let s = 0; s < sides; s++) this.i.push(prev[s], row[s + 1], prev[s + 1], prev[s], row[s], row[s + 1]);
      prev = row;
    }
  }
  // foliage card growing from p along dir, folded like a roof, drooping toward the tip
  card(p, dir, side, len, wid, droop, fold, segs, cell, flex, ao, nrmC, flip) {
    const d = dir.clone().normalize(), s = side.clone().addScaledVector(d, -side.dot(d)).normalize(), up = new THREE.Vector3().crossVectors(s, d).normalize();
    if (up.y < 0) up.negate();
    const cx = (cell % 4) / 4, cy = ((cell / 4) | 0) / 2, m = 0.004;
    let prev = null; const q = new THREE.Vector3(), n = new THREE.Vector3();
    for (let k = 0; k <= segs; k++) {
      const f = k / segs, row = [];
      for (let e = -1; e <= 1; e++) {
        if (fold === 0 && e === 0) continue;
        q.copy(p).addScaledVector(d, len * f).addScaledVector(s, e * wid * 0.5);
        q.y -= droop * len * f * f + Math.abs(e) * fold * wid * 0.5;
        n.copy(up).addScaledVector(s, e * fold * 0.8);
        if (nrmC) n.lerp(q.clone().sub(nrmC).normalize(), 0.86);
        n.normalize();
        const u = cx + m + ((flip ? -e : e) * 0.5 + 0.5) * (0.25 - 2 * m), v = cy + m * 2 + (1 - f) * (0.5 - 4 * m);
        row.push(this.v(q, n, u, v, 1 + Math.max(0, p.y) * 0.01, flex * (0.35 + 0.65 * f), ao, 0)); // also how high on the trunk it grows
      }
      if (prev) for (let e = 0; e < row.length - 1; e++) this.i.push(prev[e], prev[e + 1], row[e + 1], prev[e], row[e + 1], row[e]);
      prev = row;
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.a, 4)); // leaf?, sway, inner shade, bark layer
    g.setIndex(this.i);
    g.computeBoundingBox();
    return g;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pol = (a, r, y) => V(Math.cos(a) * r, y, Math.sin(a) * r);

function trunk(B, h, r0, lean, sides, segs, bark, top = 0.04) {
  const a = B.r() * 6.28, wob = B.r() * 6.28, pts = [], rad = [], lobe = [], main = [];
  const mid = (f) => V(Math.cos(a) * lean * f * f * h + Math.sin(f * 5 + wob) * lean * 0.3 * h * f * (1 - f), f * h, Math.sin(a) * lean * f * f * h), girth = (f) => r0 * (Math.pow(1 - f, 0.82) * (1 - top) + top);
  // the foot spreads into roots that run into the ground
  for (const [y, m, l] of sides > 6 ? [[-0.45, 2.55, 0.42], [-0.03, 1.74, 0.34], [0.13, 1.38, 0.22], [0.37, 1.16, 0.10], [0.85, 1.04, 0.02]] : [[-0.45, 2.1, 0], [0.16, 1.26, 0]]) { const p = mid(Math.max(0, y) / h); p.y = y; pts.push(p); rad.push(girth(Math.max(0, y) / h) * m); lobe.push(l); }
  for (let k = 0; k <= segs; k++) { const f = k / segs, p = mid(f); main.push(p); if (k) { pts.push(p); rad.push(girth(f)); lobe.push(0); } }
  B.tube(pts, rad, sides, bark, 0, 0.5, 0.62, { lobe, ph: wob, rep: Math.max(1, Math.round(r0 * 5)) });
  return (f) => { const x = Math.min(0.999, Math.max(0, f)) * segs, i = x | 0; return main[i].clone().lerp(main[i + 1], x - i); };
}

function spruce(seed, lod, o = {}) {
  const B = new Build(seed), H = o.h || 19, R = o.r || 3.1;
  const at = trunk(B, H, 0.20 * (H / 19), 0.008, lod ? 5 : 15, lod ? 2 : 6, BARK.SPRUCE);
  const rows = lod ? 20 : 30, base = o.base ?? 0.07; // whorls stand closer and point higher towards the top, so that no bare pole shows
  for (let k = 0; k < rows; k++) {
    const f = base + (0.972 - base) * (1 - Math.pow(1 - k / (rows - 1), 1.42));
    const y = f, q = 1 - (f - base) / (1 - base);
    const L = R * (Math.pow(q, 0.80) * 0.955 + 0.045) * (0.86 + 0.28 * B.r()) * (f < 0.16 ? 0.62 + f * 2.4 : 1);
    const n = Math.max(3, Math.round((lod ? 5.2 : 6.4) * (0.55 + 0.45 * q)));
    const a0 = B.r() * 6.28;
    if (f > 0.14) { const a = a0 + 0.8, c = at(f), l = (0.972 - base) * (Math.pow(1 - k / (rows - 1), 1.42) - Math.pow(Math.max(0, 1 - (k + 1) / (rows - 1)), 1.42)) * H * 1.7 + 0.1, w = Math.min(l * 0.7, L * 0.55 + 0.03); for (const g of [0, 1.57]) B.card(c, V(Math.cos(a + g) * 0.2, 1, Math.sin(a + g) * 0.2), V(-Math.sin(a + g), 0, Math.cos(a + g)), l, w, 0, 0, 1, CELL.SPRUCE, 0.2, 0.36, V(c.x, c.y - l, c.z), g > 0); } // twigs close to the stem hide it
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * 6.283 + (B.r() - 0.5) * 0.55, l = L * (0.78 + 0.4 * B.r());
      const rise = 0.42 * (1 - q) - 0.16 * q + 0.8 * Math.max(0, 1 - q / 0.36) + (B.r() - 0.5) * 0.12;
      const d = V(Math.cos(a), rise, Math.sin(a)), s = V(-Math.sin(a), (B.r() - 0.5) * 0.35, Math.cos(a));
      const p = at(y + (B.r() - 0.5) * 0.02);
      B.card(p, d, s, l * 1.04, l * (lod ? 0.98 : 0.86), 0.20 + 0.16 * q, 0.42, lod ? 1 : 3, CELL.SPRUCE, 0.35 + 0.5 * (1 - q), 0.42 + 0.58 * Math.pow(1 - q, 0.6) * 0.6 + 0.2, V(p.x, p.y - l * 0.9, p.z), B.r() < 0.5);
      if (!lod && l > 0.55) for (const g of [-1, 1]) { // side twigs hang from every branch, so that it is no single flat fan
        const t = 0.24 + 0.34 * B.r(), sp = p.clone().addScaledVector(d, l * t), dn = 0.20 + 0.16 * q; sp.y -= dn * l * t * t + 0.02; const sd = d.clone().multiplyScalar(0.74).addScaledVector(s, g * (0.55 + 0.3 * B.r())); sd.y -= 0.16 + 0.22 * B.r();
        B.card(sp, sd, s.clone().multiplyScalar(0.8).addScaledVector(d, -g * 0.7).add(V(0, (B.r() - 0.5) * 0.9, 0)), l * (0.44 + 0.16 * B.r()), l * 0.40, 0.34, 0.40, 1, CELL.SPRUCE, 0.5 + 0.4 * (1 - q), 0.30 + 0.45 * B.r(), V(sp.x, sp.y - l * 0.6, sp.z), B.r() < 0.5);
      }
    }
  }
  const tip = at(0.952); B.card(tip, V(0.02, 1, 0), V(1, 0, 0), H * 0.058, H * 0.020, 0, 0, 1, CELL.SPRUCE, 0.8, 1, null, false); B.card(tip, V(0, 1, 0.02), V(0, 0, 1), H * 0.058, H * 0.020, 0, 0, 1, CELL.SPRUCE, 0.8, 1, null, false);
  return B.geometry();
}

function puff(B, c, size, n, cell, ctr, ao, flex, lod) {
  for (let i = 0; i < n; i++) {
    const d = V(B.r() - 0.5, B.r() * 0.75 - 0.12, B.r() - 0.5).normalize(), s = V(B.r() - 0.5, B.r() - 0.5, B.r() - 0.5).normalize();
    const p = c.clone().addScaledVector(d, -size * 0.42);
    B.card(p, d, s, size * (0.9 + 0.35 * B.r()), size * (0.85 + 0.35 * B.r()), 0.12, lod ? 0 : 0.18, 1, cell, flex, ao, ctr, B.r() < 0.5);
  }
}

const envAt = (E, f) => { for (let k = 1; k < E.length; k++) if (f <= E[k][0]) { const a = E[k - 1], b = E[k]; return a[1] + ((b[1] - a[1]) * (f - a[0])) / (b[0] - a[0]); } return E[E.length - 1][1]; };

// A full crown: leaf clusters spread over an uneven envelope, each carried by a twig from the nearest limb.
// Both levels of detail use the same cluster places, so a tree keeps its outline when it changes level.
function crown(seed, lod, o) {
  const B = new Build(seed), P = mulberry(seed + 977), H = o.h, y0 = H * o.from, span = H * (o.top || 0.985) - y0, ctr = V(0, y0 + span * o.cy, 0);
  const at = trunk(B, H * o.trunk, o.r, o.lean, lod ? 5 : 15, lod ? 3 : 7, o.bark, o.tip || 0.12), limb = o.limb ?? o.bark, axis = (y) => at(Math.min(0.99, y / (H * o.trunk)));
  const lump = (a, f) => 1 + o.lump * (Math.sin(a * 2 + f * 5 + seed) * 0.5 + Math.sin(a * 3 - f * 7 + seed * 2) * 0.35 + Math.sin(a * 5 + f * 11) * 0.25), R = (a, f) => o.R * envAt(o.env, f) * lump(a, f);
  // heights weighted by girth, so that clusters cover the crown evenly
  const Q = [0]; for (let k = 1; k <= 60; k++) Q.push(Q[k - 1] + envAt(o.env, (k - 0.5) / 60) + 0.10); const pick = (u) => { const v = u * Q[60]; let k = 1; while (k < 60 && Q[k] < v) k++; return (k - 1 + (v - Q[k - 1]) / (Q[k] - Q[k - 1])) / 60; };
  const cl = []; for (let i = 0; i < o.n0; i++) { const f = Math.min(0.99, Math.max(0.01, pick((i + 0.5) / o.n0) + (P() - 0.5) * 0.06)), a = i * 2.39996 + (P() - 0.5) * 0.7, inn = i % 3 === 2 ? 0.30 + 0.34 * P() : 0.76 + 0.22 * P(), r = R(a, f) * inn, c = axis(y0 + f * span); cl.push({ p: V(c.x + Math.cos(a) * r, y0 + f * span + (P() - 0.5) * 0.5, c.z + Math.sin(a) * r), f, a, inn }); }
  // main limbs: they run in the shade of their own crown
  B.ao = o.shade ?? 0.42;
  const nodes = []; for (let k = 0; k <= 8; k++) { const y = y0 + (span * k) / 8 * 0.96; nodes.push(axis(y)); }
  for (let i = 0; i < o.limbs; i++) {
    const f = 0.06 + 0.80 * (i / Math.max(1, o.limbs - 1)), a = i * 2.39996 + 0.5 + P() * 0.5, L = R(a, f) * 0.70, e = axis(y0 + f * span).add(pol(a, L, 0)), s = axis(Math.max(H * o.from * 0.72, y0 + f * span - L * o.rise)), m = s.clone().lerp(e, 0.5).add(V((P() - 0.5) * L * 0.16, -L * 0.07 * o.rise, (P() - 0.5) * L * 0.16)), r = o.r * (0.44 - 0.26 * f);
    B.tube([s, m, e], [r, r * 0.62, r * 0.28], lod ? 3 : 6, limb, 0.12, 0.32); for (const q of [0.4, 0.7, 1]) nodes.push(q < 0.5 ? m.clone() : q < 0.8 ? m.clone().lerp(e, 0.5) : e);
  }
  const keep = lod ? o.n1 : o.n0, order = cl.map((c, i) => [Math.imul(i + 1, 2654435761) >>> 0, c]).sort((x, y) => x[0] - y[0]).slice(0, keep), fine = o.fine || 1, z0 = o.size * (lod ? o.grow || 1.5 : Math.pow(fine, -0.42)), n = lod ? o.c1 : Math.round(o.c0 * fine);
  for (const [, c] of order) {
    const p = c.p; let s = nodes[0], bd = 1e9; for (const q of nodes) { const d = q.distanceTo(p) + 1.1 * Math.max(0, q.y - p.y); if (d < bd) { bd = d; s = q; } }
    if (!lod || o.stems) { const l = s.distanceTo(p); if (l > 0.35) B.tube([s, p], [0.014 + 0.009 * l, 0.007], 3, limb, 0.3, 0.6); }
    const out = p.clone().sub(ctr).multiply(V(1, 0.8, 1)).normalize(), local = p.clone().add(V(0, -1.1, 0)), nc = ctr.clone().lerp(local, o.local), ao = 0.30 + 0.70 * Math.pow(Math.min(1, c.inn * (0.86 + 0.16 * c.f)), 1.7);
    for (let i = 0; i < n; i++) {
      const d = out.clone().multiplyScalar(o.out).add(V(B.r() - 0.5, B.r() - 0.5, B.r() - 0.5).multiplyScalar(o.mess)).add(V(0, o.lift, 0)).normalize(), sd = V(B.r() - 0.5, B.r() - 0.5, B.r() - 0.5).normalize(), z = z0 * (0.62 + 0.76 * B.r()), j = V(B.r() - 0.5, (B.r() - 0.5) * 0.8, B.r() - 0.5).multiplyScalar(2 * z0 * (o.loose || 0)); // loose: the sprays of one tuft spread, so that no round pompoms form
      B.card(p.clone().add(j).addScaledVector(d, -z * 0.36), d, sd, z, z * (o.wid || 1), o.droop, lod ? 0 : 0.13, 1, o.cell, 0.7, ao * (0.9 + 0.2 * B.r()), nc, B.r() < 0.5);
    }
  }
  return B.geometry();
}

function bush(seed, lod, cell) {
  const B = new Build(seed), ctr = V(0, 0.25, 0), n = (lod ? 9 : 24) * (cell === CELL.TWIG ? 0.6 : 1);
  if (cell !== CELL.TWIG) { // in leaf: small sprays all over an uneven dome, instead of a few big fans that stick out
    const N = lod ? 14 : 30, z = lod ? 1.08 : 0.78; for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, a = i * 2.39996 + (B.r() - 0.5) * 0.7, y = 0.10 + 0.86 * Math.pow(u, 0.9), r = Math.sqrt(Math.max(0, 1 - y * y * 0.94)) * (1 + 0.20 * Math.sin(a * 2 + 1) + 0.12 * Math.sin(a * 3 + 4)), inn = i % 5 === 4 ? 0.55 : 0.80 + 0.2 * B.r();
      const p = V(Math.cos(a) * 1.02 * r * inn, y * 1.28 * (0.88 + 0.24 * B.r()), Math.sin(a) * 1.02 * r * inn), d = V(Math.cos(a) * r, y * 0.9 + 0.35, Math.sin(a) * r).add(V(B.r() - 0.5, (B.r() - 0.5) * 0.7, B.r() - 0.5).multiplyScalar(1.2)).normalize(), L = z * (0.78 + 0.44 * B.r());
      B.card(p.clone().addScaledVector(d, -L * 0.52), d, V(B.r() - 0.5, B.r() - 0.5, B.r() - 0.5).normalize(), L, L * 0.95, 0.12, lod ? 0 : 0.14, 1, cell, 0.75, (0.42 + 0.58 * y) * (0.85 + 0.3 * B.r()) * inn, ctr, B.r() < 0.5);
    }
    return B.geometry();
  }
  for (let i = 0; i < n; i++) {
    const a = B.r() * 6.283, d = V(Math.cos(a) * (0.35 + B.r()), 0.55 + B.r() * 1.1, Math.sin(a) * (0.35 + B.r())).normalize();
    const L = (lod ? 1.75 : 1.35) * (0.75 + 0.5 * B.r());
    B.card(pol(a + 1, B.r() * 0.3, -0.06), d, V(-Math.sin(a), (B.r() - 0.5) * 0.8, Math.cos(a)), L, L * 0.9, 0.16, lod ? 0 : 0.12, lod ? 1 : 2, cell, 0.75, 0.55 + 0.45 * B.r(), ctr, B.r() < 0.5);
  }
  return B.geometry();
}

function dead(seed, lod) {
  const B = new Build(seed), H = 13, at = trunk(B, H, 0.21, 0.03, lod ? 5 : 15, lod ? 3 : 7, BARK.PINE, 0.12);
  for (let i = 0; i < (lod ? 5 : 12); i++) {
    const f = 0.3 + 0.62 * B.r(), a = B.r() * 6.28, p = at(f), L = 1.9 * (1.1 - f) + 0.5;
    B.tube([p, p.clone().add(pol(a, L * 0.6, L * 0.05)), p.clone().add(pol(a + 0.2, L, L * (B.r() - 0.4) * 0.6))], [0.05, 0.03, 0.01], 3, BARK.PINE, 0.1, 0.3);
    if (B.r() < 0.6) B.card(p.clone().add(pol(a, L * 0.4, 0)), V(Math.cos(a), 0.2, Math.sin(a)), V(-Math.sin(a), 0.2, Math.cos(a)), 1.7, 1.5, 0.05, 0, 1, CELL.TWIG, 0.3, 0.9, null, false);
  }
  return B.geometry();
}

function fern(seed, lod) {
  const B = new Build(seed), n = lod ? 6 : 11, c = V(0, -0.2, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + B.r() * 0.6, L = 0.85 * (0.75 + 0.5 * B.r());
    B.card(V(0, 0, 0), V(Math.cos(a) * 0.8, 0.85, Math.sin(a) * 0.8), V(-Math.sin(a), 0, Math.cos(a)), L, L * 0.55, 0.42, 0.12, lod ? 1 : 3, CELL.FERN, 0.6, 0.75 + 0.25 * B.r(), c, B.r() < 0.5);
  }
  return B.geometry();
}

// low shrubs of the forest floor, like bilberry: small sprays over a patch
function herb(seed, lod, cell) {
  const B = new Build(seed), n = lod ? 9 : 24, c = V(0, -0.45, 0);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + B.r() * 0.8, r = 0.60 * Math.sqrt((i + 0.5) / n), L = (lod ? 0.50 : 0.34) * (0.75 + 0.5 * B.r());
    B.card(pol(a, r, -0.03), V((B.r() - 0.5) * 1.1 + Math.cos(a) * 0.4, 0.75, (B.r() - 0.5) * 1.1 + Math.sin(a) * 0.4), V(B.r() - 0.5, (B.r() - 0.5) * 0.4, B.r() - 0.5).normalize(), L, L * 0.92, 0.18, lod ? 0 : 0.14, 1, cell, 0.35, 0.55 + 0.45 * B.r(), c, B.r() < 0.5);
  }
  return B.geometry();
}

// a branch that has come down and lies on the ground
function fallen(seed, lod) {
  const B = new Build(seed), pts = [V(-1.45, 0.05, -0.12), V(-0.55, 0.075, 0.10), V(0.35, 0.06, 0.02), V(1.05, 0.10, 0.20), V(1.6, 0.17, 0.12)];
  B.tube(pts, [0.060, 0.050, 0.038, 0.022, 0.008], lod ? 3 : 7, 10 + BARK.OAK, 0, 0);
  for (let i = 0; i < (lod ? 3 : 7); i++) {
    const f = 0.25 + 0.7 * B.r(), x = f * 4, k = Math.min(3, x | 0), p = pts[k].clone().lerp(pts[k + 1], x - k), g = i % 2 ? 1 : -1, L = 0.35 + 0.6 * B.r(), e = p.clone().add(V(L * 0.75, (B.r() - 0.25) * 0.28, g * L * 0.7));
    B.tube([p, p.clone().lerp(e, 0.55).add(V(0, 0.05, 0)), e], [0.020, 0.013, 0.004], 3, 10 + BARK.OAK, 0, 0);
    if (B.r() < 0.7) B.card(p.clone().lerp(e, 0.4), V(0.7, 0.10, g * 0.8), V(-0.8, 0.12, g * 0.6), 0.8, 0.7, 0.10, 0, 1, CELL.TWIG, 0.05, 0.8, null, false);
  }
  return B.geometry();
}

function reed(seed, lod) {
  const B = new Build(seed), n = lod ? 3 : 6, c = V(0, -1, 0);
  for (let i = 0; i < n; i++) {
    const a = B.r() * 6.283, L = 1.75 * (0.8 + 0.4 * B.r());
    B.card(pol(a, 0.25 * B.r(), -0.15), V((B.r() - 0.5) * 0.25, 1, (B.r() - 0.5) * 0.25), V(Math.cos(a), 0, Math.sin(a)), L, L * 0.75, 0.04, 0, lod ? 1 : 2, CELL.REED, 0.8, 0.9, c, B.r() < 0.5);
  }
  return B.geometry();
}

// One entry per tree kind (see TREE in tile-build.js): [near shape, middle shape, size of the far picture]
export function makeTrees(winter) {
  const leafB = winter ? CELL.TWIG : CELL.BIRCH, leafO = winter ? CELL.TWIG : CELL.OAK, leafS = winter ? CELL.TWIG : CELL.BEECH;
  const tw = winter ? { fine: 1, n0: 40, n1: 30, c0: 2, c1: 2, size: 1.75, grow: 1.12, lift: 0.35, mess: 0.8 } : {}, thin = (n0, n1) => winter ? { n0, n1 } : {}; // bare crowns: few sprays, so that the sky is seen through them
  const birch = { h: 16, from: 0.20, trunk: 0.95, r: 0.125, lean: 0.03, bark: BARK.BIRCH, limb: BARK.OAK, cell: leafB, env: [[0, 0.34], [0.18, 0.82], [0.40, 1], [0.66, 0.74], [0.86, 0.42], [1, 0.08]], R: 2.45, cy: 0.46, lump: 0.36, limbs: 11, rise: 0.95, n0: 72, n1: 60, c0: 3, c1: 2, size: 1.30, grow: 1.22, droop: 0.34, lift: -0.36, out: 0.8, mess: 1.9, local: 0.22, loose: 0.36, ...tw };
  const birch2 = { ...birch, h: 12, R: 1.9, r: 0.10, lean: 0.07, n0: 52, n1: 44, limbs: 8, from: 0.16, ...thin(30, 24) };
  const oak = { h: 15, from: 0.24, trunk: 0.72, r: 0.29, lean: 0.03, tip: 0.16, bark: BARK.OAK, cell: leafO, env: [[0, 0.46], [0.14, 0.86], [0.38, 1], [0.66, 0.88], [0.88, 0.55], [1, 0.16]], R: 5.0, cy: 0.42, lump: 0.32, limbs: 13, rise: 0.75, n0: 128, n1: 104, c0: 3, c1: 2, size: 1.50, grow: 1.20, droop: 0.10, lift: 0.05, out: 0.9, mess: 1.6, local: 0.35, loose: 0.52, ...tw, ...(winter ? { size: 2.3, n0: 62, n1: 46 } : {}) };
  const pine = { h: 20, from: 0.50, trunk: 0.95, r: 0.24, lean: 0.035, tip: 0.08, bark: BARK.PINE, fine: 1.5, cell: CELL.PINE, env: [[0, 0.62], [0.16, 0.92], [0.42, 1], [0.72, 0.78], [0.92, 0.46], [1, 0.16]], R: 3.0, cy: 0.40, lump: 0.36, limbs: 10, rise: 0.42, n0: 66, n1: 40, c0: 4, c1: 2, size: 1.42, grow: 1.42, droop: 0.06, lift: 0.62, out: 0.75, mess: 1.25, local: 0.62, stems: 1, shade: 0.80, loose: 0.22 };
  const kinds = [
    (l) => spruce(11, l), (l) => crown(23, l, pine), (l) => crown(37, l, birch), (l) => crown(41, l, oak),
    (l) => spruce(53, l, { h: 14, r: 2.9, base: 0.02 }), (l) => crown(61, l, birch2), (l) => dead(71, l), (l) => bush(83, l, leafS),
    (l) => fern(91, l), (l) => reed(97, l), (l) => herb(103, l, leafB), (l) => fallen(107, l)
  ];
  return kinds.map((f) => {
    const g0 = f(0), g1 = f(1), b = g0.boundingBox;
    const h = b.max.y, w = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 2;
    return { lod: [g0, g1], h, w };
  });
}

// Builds tree shapes in code: trunks and limbs as tapered tubes, foliage as folded photo cards.
// Two levels of detail per tree; far trees are pictures baked from these same shapes.
import * as THREE from '../lib/three.module.js';
import { mulberry } from './noise.js';

// cells of the 4 x 2 foliage picture
export const CELL = { SPRUCE: 0, PINE: 1, BIRCH: 2, OAK: 3, BEECH: 4, TWIG: 5, FERN: 6, REED: 7 };
const BARK = { SPRUCE: 0, PINE: 1, BIRCH: 2, OAK: 3 };

class Build {
  constructor(seed) { this.p = []; this.n = []; this.u = []; this.a = []; this.i = []; this.r = mulberry(seed); }
  v(p, n, u, v, kind, flex, ao, layer) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v);
    this.a.push(kind, flex, ao, layer);
    return this.p.length / 3 - 1;
  }
  // tapered tube through points
  tube(pts, rad, sides, bark, flex0, flex1, vScale = 0.35) {
    let prev = null, len = 0;
    const up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k];
      t.copy(pts[Math.min(k + 1, pts.length - 1)]).sub(pts[Math.max(k - 1, 0)]).normalize();
      a.crossVectors(Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : up, t).normalize(); b.crossVectors(t, a);
      if (k) len += p.distanceTo(pts[k - 1]);
      const row = [], f = k / (pts.length - 1), rr = rad[k];
      for (let s = 0; s <= sides; s++) {
        const w = (s / sides) * Math.PI * 2;
        n.copy(a).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)).normalize();
        q.copy(p).addScaledVector(n, rr);
        row.push(this.v(q, n, (s / sides) * Math.max(1, Math.round(rad[0] * 5)), len * vScale, 0, flex0 + (flex1 - flex0) * f, 1, bark));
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
        row.push(this.v(q, n, u, v, 1, flex * (0.35 + 0.65 * f), ao, 0));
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
  const pts = [], rad = [];
  const a = B.r() * 6.28, wob = B.r() * 6.28;
  for (let k = 0; k <= segs; k++) {
    const f = k / segs;
    pts.push(V(Math.cos(a) * lean * f * f * h + Math.sin(f * 5 + wob) * lean * 0.3 * h * f * (1 - f), f * h - (k ? 0 : 0.35), Math.sin(a) * lean * f * f * h));
    rad.push(r0 * (Math.pow(1 - f, 0.82) * (1 - top) + top) * (k ? 1 : 1.55));
  }
  B.tube(pts, rad, sides, bark, 0, 0.5);
  return (f) => { const x = Math.min(0.999, Math.max(0, f)) * segs, i = x | 0; return pts[i].clone().lerp(pts[i + 1], x - i); };
}

function spruce(seed, lod, o = {}) {
  const B = new Build(seed), H = o.h || 19, R = o.r || 3.1;
  const at = trunk(B, H, 0.21 * (H / 19), 0.008, lod ? 5 : 11, lod ? 2 : 6, BARK.SPRUCE);
  const rows = lod ? 11 : 21, base = o.base ?? 0.07;
  for (let k = 0; k < rows; k++) {
    const f = base + (0.985 - base) * Math.pow(k / (rows - 1), 0.93);
    const y = f, q = 1 - (f - base) / (1 - base);
    const L = R * (Math.pow(q, 0.82) * 0.93 + 0.07) * (0.86 + 0.28 * B.r()) * (f < 0.16 ? 0.62 + f * 2.4 : 1);
    const n = Math.max(3, Math.round((lod ? 4.6 : 6.4) * (0.55 + 0.45 * q)));
    const a0 = B.r() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * 6.283 + (B.r() - 0.5) * 0.55, l = L * (0.78 + 0.4 * B.r());
      const rise = 0.42 * (1 - q) - 0.16 * q + (B.r() - 0.5) * 0.12;
      const d = V(Math.cos(a), rise, Math.sin(a)), s = V(-Math.sin(a), (B.r() - 0.5) * 0.35, Math.cos(a));
      const p = at(y + (B.r() - 0.5) * 0.02);
      B.card(p, d, s, l * 1.04, l * (lod ? 0.98 : 0.86), 0.20 + 0.16 * q, 0.42, lod ? 1 : 3, CELL.SPRUCE, 0.35 + 0.5 * (1 - q), 0.42 + 0.58 * Math.pow(1 - q, 0.6) * 0.6 + 0.2, V(p.x, p.y - l * 0.9, p.z), B.r() < 0.5);
    }
  }
  const tip = at(0.965); B.card(tip, V(0.02, 1, 0), V(1, 0, 0), H * 0.055, H * 0.035, 0, 0, 1, CELL.SPRUCE, 0.8, 1, null, false); B.card(tip, V(0, 1, 0.02), V(0, 0, 1), H * 0.055, H * 0.035, 0, 0, 1, CELL.SPRUCE, 0.8, 1, null, false);
  return B.geometry();
}

function puff(B, c, size, n, cell, ctr, ao, flex, lod) {
  for (let i = 0; i < n; i++) {
    const d = V(B.r() - 0.5, B.r() * 0.75 - 0.12, B.r() - 0.5).normalize(), s = V(B.r() - 0.5, B.r() - 0.5, B.r() - 0.5).normalize();
    const p = c.clone().addScaledVector(d, -size * 0.42);
    B.card(p, d, s, size * (0.9 + 0.35 * B.r()), size * (0.85 + 0.35 * B.r()), 0.12, lod ? 0 : 0.18, 1, cell, flex, ao, ctr, B.r() < 0.5);
  }
}

function pine(seed, lod) {
  const B = new Build(seed), H = 20;
  const at = trunk(B, H * 0.94, 0.27, 0.035, lod ? 5 : 11, lod ? 3 : 8, BARK.PINE);
  const crown = V(0, H * 0.74, 0), nb = lod ? 10 : 20;
  for (let k = 0; k < nb; k++) {
    const f = 0.46 + 0.50 * (k / (nb - 1)), a = k * 2.4 + B.r() * 0.6, q = 1 - Math.pow(Math.abs(f - 0.64) / 0.40, 1.7) * 0.72;
    const L = 3.3 * q * (0.72 + 0.5 * B.r()), p0 = at(f), p1 = p0.clone().add(pol(a, L * 0.55, L * 0.16)), p2 = p0.clone().add(pol(a + (B.r() - 0.5) * 0.5, L, L * (0.34 + 0.2 * B.r())));
    if (!lod) B.tube([p0, p1, p2], [0.075 * q + 0.02, 0.045, 0.02], 3, BARK.PINE, 0.2, 0.6);
    const m = lod ? 2 : 4;
    puff(B, p2, 1.75, m, CELL.PINE, crown.clone().setY(p2.y - 1.8), 0.95, 0.6, lod); puff(B, p1.clone().lerp(p2, 0.35).add(V(0, 0.25, 0)), 1.6, m - 1, CELL.PINE, crown.clone().setY(p1.y - 1.6), 0.72, 0.5, lod);
  }
  puff(B, at(0.99), 1.7, lod ? 3 : 5, CELL.PINE, at(0.9), 1, 0.7, lod);
  return B.geometry();
}

function broad(seed, lod, o) {
  const B = new Build(seed), H = o.h, ctr = V(0, H * o.cy, 0);
  const at = trunk(B, H * o.trunk, o.r, o.lean, lod ? 5 : 11, lod ? 2 : 6, o.bark, 0.18);
  const ends = [];
  const limb = (p, d, L, r, depth, flex) => {
    const m = p.clone().addScaledVector(d, L * 0.5).add(V((B.r() - 0.5) * L * 0.14, L * 0.05 * o.up, (B.r() - 0.5) * L * 0.14));
    const e = p.clone().addScaledVector(d, L).add(V(0, L * 0.16 * o.up, 0));
    if (!lod || depth === 0) B.tube([p, m, e], [r, r * 0.72, r * 0.42], lod ? 3 : depth ? 3 : 5, o.bark, flex, flex + 0.2);
    ends.push([e, depth]); if (depth > 0) ends.push([m, depth]);
    if (depth < o.depth) {
      const n = o.fork;
      for (let i = 0; i < n; i++) {
        const q = d.clone().add(V((B.r() - 0.5) * 1.55, (B.r() - 0.35) * 0.95, (B.r() - 0.5) * 1.55)).normalize();
        limb(i ? e : m.clone().lerp(e, 0.4), q, L * (0.52 + 0.24 * B.r()), r * 0.45, depth + 1, flex + 0.2);
      }
    }
  };
  const n0 = o.limbs;
  for (let i = 0; i < n0; i++) {
    const f = o.from + (0.985 - o.from) * (i / (n0 - 1)), a = i * 2.399 + B.r() * 0.7, k = 1 - (f - o.from) / (1 - o.from);
    const d = V(Math.cos(a), o.rise + (1 - k) * 1.25, Math.sin(a)).normalize();
    limb(at(f), d, o.reach * (0.42 + 0.58 * Math.pow(k, 0.7)) * (0.8 + 0.4 * B.r()), o.r * 0.42 * (0.5 + 0.5 * k), 0, 0.12);
  }
  const rad = Math.max(o.reach * 1.7, H * 0.32);
  for (const [e, depth] of ends) {
    if (depth === 0 && !o.inner) continue;
    const out = Math.min(1, e.clone().sub(ctr).multiply(V(1, 0.8, 1)).length() / rad);
    const c = lod ? (B.r() < o.keep ? 1 : 0) : o.cards;
    for (let i = 0; i < c; i++) {
      const d = e.clone().sub(ctr).normalize().multiplyScalar(0.8).add(V(B.r() - 0.5, (B.r() - 0.5) - o.droop, B.r() - 0.5).multiplyScalar(1.3)).normalize();
      const s = V(B.r() - 0.5, B.r() - 0.5, B.r() - 0.5).normalize(), z = o.size * (0.8 + 0.45 * B.r()) * (lod ? 1.55 : 1);
      B.card(e.clone().addScaledVector(d, -z * 0.3), d, s, z, z * 0.95, 0.10 + o.droop * 0.4, lod ? 0 : 0.14, o.droop > 0.3 && !lod ? 2 : 1, o.cell, 0.7, 0.34 + 0.66 * Math.pow(out, 1.3), ctr, B.r() < 0.5);
    }
  }
  return B.geometry();
}

function bush(seed, lod, cell) {
  const B = new Build(seed), ctr = V(0, 0.25, 0), n = lod ? 9 : 24;
  for (let i = 0; i < n; i++) {
    const a = B.r() * 6.283, d = V(Math.cos(a) * (0.35 + B.r()), 0.55 + B.r() * 1.1, Math.sin(a) * (0.35 + B.r())).normalize();
    const L = (lod ? 1.75 : 1.35) * (0.75 + 0.5 * B.r());
    B.card(pol(a + 1, B.r() * 0.3, -0.06), d, V(-Math.sin(a), (B.r() - 0.5) * 0.8, Math.cos(a)), L, L * 0.9, 0.16, lod ? 0 : 0.12, lod ? 1 : 2, cell, 0.75, 0.55 + 0.45 * B.r(), ctr, B.r() < 0.5);
  }
  return B.geometry();
}

function dead(seed, lod) {
  const B = new Build(seed), H = 13, at = trunk(B, H, 0.24, 0.03, lod ? 5 : 11, lod ? 3 : 7, BARK.PINE, 0.12);
  for (let i = 0; i < (lod ? 5 : 12); i++) {
    const f = 0.3 + 0.62 * B.r(), a = B.r() * 6.28, p = at(f), L = 1.9 * (1.1 - f) + 0.5;
    B.tube([p, p.clone().add(pol(a, L * 0.6, L * 0.05)), p.clone().add(pol(a + 0.2, L, L * (B.r() - 0.4) * 0.6))], [0.05, 0.03, 0.01], 3, BARK.PINE, 0.1, 0.3);
    if (B.r() < 0.6) B.card(p.clone().add(pol(a, L * 0.4, 0)), V(Math.cos(a), 0.2, Math.sin(a)), V(-Math.sin(a), 0.2, Math.cos(a)), 1.7, 1.5, 0.05, 0, 1, CELL.TWIG, 0.3, 0.9, null, false);
  }
  return B.geometry();
}

function fern(seed, lod) {
  const B = new Build(seed), n = lod ? 5 : 8, c = V(0, -0.2, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + B.r() * 0.6, L = 0.85 * (0.75 + 0.5 * B.r());
    B.card(V(0, 0, 0), V(Math.cos(a) * 0.8, 0.85, Math.sin(a) * 0.8), V(-Math.sin(a), 0, Math.cos(a)), L, L * 0.55, 0.42, 0.12, lod ? 1 : 3, CELL.FERN, 0.6, 0.75 + 0.25 * B.r(), c, B.r() < 0.5);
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
  const birch = { h: 16, cy: 0.62, trunk: 0.93, r: 0.135, lean: 0.03, bark: BARK.BIRCH, limbs: 16, from: 0.25, reach: 2.0, rise: 0.75, up: 0.6, depth: 1, fork: 2, cards: 5, keep: 0.95, size: 1.05, droop: 0.62, cell: leafB, inner: true };
  const birch2 = { ...birch, h: 12, limbs: 11, r: 0.10, lean: 0.07, reach: 1.7 };
  const oak = { h: 15, cy: 0.62, trunk: 0.66, r: 0.34, lean: 0.03, bark: BARK.OAK, limbs: 10, from: 0.32, reach: 3.4, rise: 0.50, up: 1.1, depth: 2, fork: 2, cards: 5, keep: 0.9, size: 1.25, droop: 0.08, cell: leafO, inner: false };
  const kinds = [
    (l) => spruce(11, l), (l) => pine(23, l), (l) => broad(37, l, birch), (l) => broad(41, l, oak),
    (l) => spruce(53, l, { h: 14, r: 2.9, base: 0.02 }), (l) => broad(61, l, birch2), (l) => dead(71, l), (l) => bush(83, l, leafS),
    (l) => fern(91, l), (l) => reed(97, l)
  ];
  return kinds.map((f) => {
    const g0 = f(0), g1 = f(1), b = g0.boundingBox;
    const h = b.max.y, w = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 2;
    return { lod: [g0, g1], h, w };
  });
}

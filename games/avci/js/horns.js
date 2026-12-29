// Antlers and horns grown in code, so every male carries a different trophy.
import * as THREE from '../lib/three.module.js';
import { mulberry } from './noise.js';

class Grow {
  constructor() { this.p = []; this.n = []; this.g = []; this.i = []; }
  // a bent, tapering stem; flat > 0 widens it into a palm along the "wide" direction
  stem(pts, r0, r1, g0, g1, o = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg = o.seg || 9, sides = o.sides || 7;
    const base = this.p.length / 3, wide = o.wide ? new THREE.Vector3(...o.wide).normalize() : null;
    const T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), N = new THREE.Vector3();
    for (let k = 0; k <= seg; k++) {
      const f = k / seg; c.getPoint(f, P); c.getTangent(f, T);
      if (wide) A.copy(wide).addScaledVector(T, -wide.dot(T)).normalize(); else A.set(1, 0, 0).addScaledVector(T, -T.x).normalize();
      B.crossVectors(T, A).normalize();
      let r = r0 + (r1 - r0) * Math.pow(f, o.pow || 1); if (o.ring) r *= 1 + 0.09 * Math.pow(Math.abs(Math.sin(f * o.ring * Math.PI)), 0.4);
      const w = o.flat ? 1 + (o.flat - 1) * Math.sin(Math.PI * Math.min(1, f * (o.fp || 1))) : 1, th = o.flat ? Math.max(0.5, 1 - 0.35 * (w > 1.2 ? 1 : 0)) : 1;
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
        this.p.push(P.x + (A.x * x * w + B.x * y * th) * r, P.y + (A.y * x * w + B.y * y * th) * r, P.z + (A.z * x * w + B.z * y * th) * r);
        N.copy(A).multiplyScalar(x / w).addScaledVector(B, y / th).normalize(); this.n.push(N.x, N.y, N.z); this.g.push(g0 + (g1 - g0) * f);
      }
      if (k) for (let s = 0; s < sides; s++) { const a = base + (k - 1) * (sides + 1) + s, b = a + sides + 1; this.i.push(a, a + 1, b + 1, a, b + 1, b); }
    }
    return c;
  }
  done() { // add the mirrored right side
    const n = this.p.length / 3, m = this.i.length;
    for (let k = 0; k < n; k++) { this.p.push(-this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]); this.n.push(-this.n[k * 3], this.n[k * 3 + 1], this.n[k * 3 + 2]); this.g.push(this.g[k]); }
    for (let k = 0; k < m; k += 3) this.i.push(this.i[k] + n, this.i[k + 2] + n, this.i[k + 1] + n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(this.g, 1)); g.setIndex(this.i);
    return g;
  }
}
const at = (c, f) => { const p = c.getPoint(f); return [p.x, p.y, p.z]; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const tine = (G, from, d, r, bend = [0, 0.06, 0], g = 0.45) => G.stem([from, add(add(from, [d[0] * 0.5, d[1] * 0.5, d[2] * 0.5]), bend.map((v) => -v * 0.5)), add(from, d)], r, r * 0.12, g, 1, { seg: 5, sides: 6, pow: 1.2 });

// Units: metres on a fully grown male. Level 0 young, 1 good, 2 very strong.
const MAKE = {
  geyik(l, r) {
    const G = new Grow(), H = 0.86, c = G.stem([[0.045, 0, 0], [0.13, 0.13, -0.12], [0.29, 0.40, -0.26], [0.36, 0.66, -0.22], [0.27, H, -0.08]], 0.030, 0.014, 0, 0.75, { seg: 15, sides: 8 });
    tine(G, at(c, 0.05), [0.05, 0.10, 0.27], 0.019); if (l > 0) tine(G, at(c, 0.16), [0.07, 0.11, 0.22], 0.015);
    tine(G, at(c, 0.46), [0.04, 0.13, 0.23], 0.017);
    tine(G, at(c, 0.84), [0.08, 0.17, 0.05], 0.014, [0, 0.03, 0]); if (l > 0) tine(G, at(c, 0.88), [-0.09, 0.15, 0.03], 0.013, [0, 0.02, 0]); if (l > 1) { tine(G, at(c, 0.8), [0.12, 0.10, -0.10], 0.012); tine(G, at(c, 0.95), [0.0, 0.16, -0.08], 0.012); }
    return G.done();
  },
  karaca(l) {
    const G = new Grow(), c = G.stem([[0.022, 0, 0], [0.036, 0.07, -0.004], [0.050, 0.15, -0.010], [0.045, 0.235, -0.028]], 0.0135, 0.004, 0, 1, { seg: 9, sides: 7, ring: 5 });
    if (l > 0) { tine(G, at(c, 0.48), [0.004, 0.045, 0.055], 0.0075, [0, 0.01, 0]); tine(G, at(c, 0.68), [0.004, 0.05, -0.05], 0.007, [0, 0.01, 0]); }
    return G.done();
  },
  alageyik(l) {
    const G = new Grow(), c = G.stem([[0.04, 0, 0], [0.12, 0.12, -0.11], [0.22, 0.32, -0.20], [0.26, 0.42, -0.20]], 0.023, 0.018, 0, 0.5, { seg: 10, sides: 8 });
    tine(G, at(c, 0.06), [0.04, 0.07, 0.19], 0.014); tine(G, at(c, 0.55), [0.03, 0.09, 0.15], 0.013);
    const w = 0.7 + l * 0.35, p = G.stem([at(c, 0.93), [0.285, 0.52, -0.20], [0.30, 0.66, -0.17], [0.27, 0.78, -0.11]], 0.020, 0.012, 0.5, 0.85, { seg: 9, sides: 10, flat: 4.4 * w, wide: [0.25, 0.1, -1], fp: 0.85 });
    for (let k = 0; k < 4 + l * 2; k++) { const f = 0.18 + 0.78 * k / (3 + l * 2), q = at(p, f); tine(G, add(q, [0, 0, -0.055 * w]), [0.012, 0.045, -0.085 - 0.02 * l], 0.0085, [0, 0.01, 0], 0.7); }
    return G.done();
  },
  sigin(l) {
    const G = new Grow(), c = G.stem([[0.08, 0, 0], [0.24, 0.015, -0.02], [0.40, 0.10, -0.05]], 0.040, 0.034, 0, 0.35, { seg: 7, sides: 9 });
    const w = 0.75 + 0.3 * l, p = G.stem([at(c, 0.9), [0.55, 0.20, -0.14], [0.68, 0.34, -0.28], [0.72, 0.46, -0.44]], 0.034, 0.014, 0.35, 0.8, { seg: 10, sides: 12, flat: 5.4 * w, wide: [0.15, 0.62, 0.72], fp: 0.8 });
    tine(G, at(c, 0.6), [0.10, 0.09, 0.27], 0.022, [0, 0.03, 0]); tine(G, at(c, 0.75), [0.17, 0.10, 0.21], 0.020, [0, 0.03, 0]);
    const n = 5 + l * 2; for (let k = 0; k < n; k++) { const f = 0.12 + 0.85 * k / (n - 1), q = at(p, f), a = Math.sin(Math.PI * f) * 0.10 * w; tine(G, add(q, [0.02, a, a * 1.05]), [0.13 - 0.05 * f, 0.16 * (0.75 + 0.3 * f), 0.07 - 0.12 * f], 0.015, [0.0, 0.02, 0], 0.6); }
    return G.done();
  },
  ren(l) {
    const G = new Grow(), c = G.stem([[0.045, 0, 0], [0.12, 0.12, -0.20], [0.24, 0.38, -0.36], [0.31, 0.70, -0.30], [0.24, 0.95, -0.06]], 0.022, 0.011, 0, 0.8, { seg: 16, sides: 7, flat: 1.4, wide: [0, 0.3, 1] });
    G.stem([at(c, 0.03), [0.03, 0.06, 0.13], [0.01, 0.08, 0.27]], 0.014, 0.010, 0.1, 0.8, { seg: 6, sides: 8, flat: 3.4, wide: [0, 1, 0.3] });
    tine(G, at(c, 0.16), [0.05, 0.18, 0.24], 0.014); tine(G, at(c, 0.18), [0.05, 0.10, 0.27], 0.011); tine(G, at(c, 0.52), [0.0, 0.02, -0.12], 0.009);
    for (let k = 0; k < 2 + l; k++) tine(G, at(c, 0.74 + 0.09 * k), [0.01, 0.17, -0.07 + 0.03 * k], 0.010);
    return G.done();
  },
  keci(l) {
    const G = new Grow(), k = 0.75 + 0.18 * l;
    G.stem([[0.030, 0, 0], [0.055, 0.19 * k, 0.01], [0.105, 0.40 * k, -0.14 * k], [0.155, 0.46 * k, -0.42 * k], [0.185, 0.34 * k, -0.66 * k]], 0.034, 0.008, 0, 0.55, { seg: 26, sides: 8, ring: 13, pow: 1.15 });
    return G.done();
  }
};
const cache = {};
export function hornGeo(kind, level) { const k = kind + level; return cache[k] || (cache[k] = MAKE[kind](level, mulberry(level + 5))); }

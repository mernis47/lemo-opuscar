import { hash2, sstep, TREE_LINE } from './land.js';

export const QUADS = 32;

// One square of ground: 33x33 heights (with the coarser level's height next to it for
// smooth level changes) and a small map with normals, forest cover and water depth.
export function buildTile(land, x0, z0, size, n) {
  const s = size / (n - 1), w = n + 2;
  const G = new Float32Array(w * w);
  let min = 1e9, max = -1e9;
  for (let j = 0; j < w; j++) {
    const z = z0 + (j - 1) * s;
    for (let i = 0; i < w; i++) {
      const h = land.height(x0 + (i - 1) * s, z);
      G[j * w + i] = h;
      if (h < min) min = h;
      if (h > max) max = h;
    }
  }
  const step = (n - 1) / QUADS, V = QUADS + 1;
  const verts = new Float32Array(V * V * 2);
  const at = (i, j) => G[(j * step + 1) * w + i * step + 1];
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
    const h = at(i, j);
    const oi = i & 1, oj = j & 1;
    let p = h;
    if (oi && !oj) p = (at(i - 1, j) + at(i + 1, j)) / 2;
    else if (!oi && oj) p = (at(i, j - 1) + at(i, j + 1)) / 2;
    else if (oi && oj) p = (at(i - 1, j - 1) + at(i + 1, j + 1)) / 2;
    const k = (j * V + i) * 2;
    verts[k] = h; verts[k + 1] = p;
  }
  const tex = new Uint8Array(n * n * 4);
  const fstep = size <= 256 ? 2 : 1;
  const F = new Float32Array(n * n);
  for (let j = 0; j < n; j += fstep) for (let i = 0; i < n; i += fstep) {
    const c = (j + 1) * w + i + 1;
    const gx = (G[c + 1] - G[c - 1]) / (2 * s), gz = (G[c + w] - G[c - w]) / (2 * s);
    F[j * n + i] = land.forest(x0 + i * s, z0 + j * s, G[c], Math.hypot(gx, gz));
  }
  if (fstep === 2) {
    for (let j = 0; j < n; j += 2) for (let i = 1; i < n - 1; i += 2) F[j * n + i] = (F[j * n + i - 1] + F[j * n + i + 1]) / 2;
    for (let j = 1; j < n - 1; j += 2) for (let i = 0; i < n; i++) F[j * n + i] = (F[(j - 1) * n + i] + F[(j + 1) * n + i]) / 2;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = (j + 1) * w + i + 1;
    const nx = -(G[c + 1] - G[c - 1]) / (2 * s), nz = -(G[c + w] - G[c - w]) / (2 * s);
    const l = 1 / Math.sqrt(nx * nx + nz * nz + 1);
    const k = (j * n + i) * 4;
    tex[k] = (nx * l * 0.5 + 0.5) * 255 + 0.5;
    tex[k + 1] = (nz * l * 0.5 + 0.5) * 255 + 0.5;
    tex[k + 2] = F[j * n + i] * 255;
    tex[k + 3] = Math.max(0, Math.min(255, (G[c] + 6) / 9 * 255));
  }
  return { verts, tex, min, max };
}

// bare height in steps of 10 cm; what is left over tells how thick the wood is (0..1)
const thick = (bare, f) => Math.round(bare * 10) / 10 + Math.min(0.99, Math.max(0, f)) * 0.0999;
// Tree and prop positions for a square. Trees: x,y,z,scale,rot,kind,tint,bare height  Props: x,y,z,scale,rot,kind,tint,-
export const TREE = { SPRUCE: 0, PINE: 1, BIRCH: 2, OAK: 3, SPRUCE2: 4, BIRCH2: 5, DEAD: 6, BUSH: 7 };
export const PROP = { ROCK_A: 0, ROCK_B: 1, ROCK_C: 2, LOG: 3, STUMP: 4, FERN: 5, SHRUB: 6, REED: 7, HERB: 8, BRANCH: 9 };

export function buildPlants(land, x0, z0, size, opt) {
  const seed = land.seed;
  const T = [], R = [];
  const cell = 5.2, n = Math.floor(size / cell), cs = size / n;
  let min = 1e9, max = -1e9;
  const gi = Math.round(x0 / size) * n, gj = Math.round(z0 / size) * n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = gi + i, b = gj + j;
    const r1 = hash2(a, b, seed + 1), r2 = hash2(a, b, seed + 2), r3 = hash2(a, b, seed + 3), r4 = hash2(a, b, seed + 4), r5 = hash2(a, b, seed + 5);
    const x = x0 + (i + 0.08 + 0.84 * r1) * cs, z = z0 + (j + 0.08 + 0.84 * r2) * cs;
    const h = land.height(x, z);
    if (h < 0.5) {
      if (h > -0.75 && h < 0.4 && r3 < 0.55 && land.B.n2(x / 60, z / 60) > -0.1) R.push(x, h - 0.05, z, 0.8 + r4 * 0.7, r5 * 6.283, PROP.REED, r4, 0);
      continue;
    }
    const e = 1.6;
    const gx = (land.height(x + e, z) - h) / e, gz = (land.height(x, z + e) - h) / e;
    const sl = Math.hypot(gx, gz);
    const f = land.forest(x, z, h, sl);
    // the floor of the wood: ferns in damp hollows, low shrubs where it is lighter, branches that have come down
    if (f > 0.2 && h > 0.6 && sl < 0.75) {
      const damp = land.B.n2(x / 41, z / 41);
      for (let u = 0; u < 3; u++) {
        const e1 = hash2(a * 3 + u, b, seed + 21), e2 = hash2(a * 3 + u, b, seed + 22), e3 = hash2(a * 3 + u, b, seed + 23), e4 = hash2(a * 3 + u, b, seed + 24); if (e1 > 0.42 * sstep(0.2, 0.55, f)) continue;
        const px = x0 + (i + e2) * cs, pz = z0 + (j + e3) * cs, ph = land.height(px, pz), kind = e4 > 0.95 && sl < 0.22 ? PROP.BRANCH : e4 < 0.42 + 0.9 * damp ? PROP.FERN : PROP.HERB;
        if (ph > 0.6) R.push(px, ph - 0.03, pz, kind === PROP.BRANCH ? 0.7 + e1 : 0.6 + e4 * 0.7, e2 * 77 % 6.283, kind, e3, thick(0, f));
      }
    }
    const p = f * f * 0.62 + f * 0.08 + (h < TREE_LINE && sl < 0.7 ? 0.0065 : 0);
    if (r3 < p) {
      const leaf = land.leafy(x, z, h);
      let kind;
      const edge = f < 0.45;
      if (r4 < 0.018) kind = TREE.DEAD;
      else if (r5 < leaf) kind = (r4 < 0.55 || edge) ? (r4 < 0.3 ? TREE.BIRCH : TREE.BIRCH2) : TREE.OAK;
      else kind = r4 < 0.30 ? TREE.PINE : (r4 < 0.66 ? TREE.SPRUCE : TREE.SPRUCE2);
      if (f < 0.12 && r4 > 0.5) kind = r5 < 0.6 ? TREE.OAK : TREE.PINE;
      let s = 0.72 + 0.55 * hash2(a, b, seed + 6);
      if (edge) s *= 0.55 + 0.6 * hash2(a, b, seed + 7);
      s *= 1 - 0.45 * sstep(TREE_LINE - 160, TREE_LINE, h);
      const up = kind === TREE.SPRUCE || kind === TREE.SPRUCE2 ? hash2(a, b, seed + 12) : 0, bare = up > 0.18 ? sstep(0.40, 0.68, f) * (2.7 + 2.5 * up) * Math.min(1, s) : 0; // in a thick wood spruces lose their low branches
      T.push(x, h - 0.12 - sl * 0.25, z, s, r5 * 6.283 * 7 % 6.283, kind, hash2(a, b, seed + 8), thick(bare, f));
      if (h < min) min = h;
      if (h + 24 > max) max = h + 24;
      continue;
    }
    // undergrowth, rocks, fallen wood
    const q = hash2(a, b, seed + 9), q2 = hash2(a, b, seed + 10), q3 = hash2(a, b, seed + 11);
    if (f > 0.25 && q < 0.055) R.push(x, h - 0.03, z, 0.7 + q2 * 0.8, q3 * 6.283, PROP.FERN, q2, thick(0, f));
    else if (f > 0.35 && q > 0.955 && q < 0.980 && sl < 0.6) { const ss = 0.10 + 0.13 * q2; T.push(x, h - 0.02, z, ss, q3 * 6.283, q3 < 0.6 ? TREE.SPRUCE2 : TREE.BUSH, q2, thick(0, f)); if (h < min) min = h; if (h + 24 > max) max = h + 24; } // young trees
    else if (f > 0.03 && f < 0.55 && q < 0.12 && sl < 0.6) T.push(x, h - 0.05, z, 0.55 + q2 * 0.75, q3 * 6.283, TREE.BUSH, q2, thick(0, f));
    else if (f > 0.35 && q > 0.988) R.push(x, h - 0.04, z, 0.8 + q2 * 0.5, q3 * 6.283, q2 < 0.5 ? PROP.LOG : PROP.STUMP, q2, sl);
    else {
      const rocky = 0.0022 + 0.03 * sstep(0.35, 0.8, sl) + 0.02 * sstep(300, 480, h) + 0.012 * sstep(2.2, 0.6, h);
      if (q3 < rocky && sl < 1.4) {
        const big = q2 * q2;
        R.push(x, h - 0.1 - big * 0.3, z, 0.35 + big * 2.1, q * 60 % 6.283, (q2 * 97 % 3) | 0, q2, sl);
      }
    }
  }
  if (min > max) { min = 0; max = 1; }
  return { trees: new Float32Array(T), props: new Float32Array(R), min, max };
}

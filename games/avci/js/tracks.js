// Tracks: every herd leaves a line of prints behind it, so a hunter can follow it home. In snow they lie in a furrow, elsewhere only the prints are left, and their light.
import { mulberry } from './noise.js';

const STEP = 4, LONG = 180, PRINTS = 38, LINE = 118; // metres between points, points kept, how far prints and lines are drawn
const BEFORE = { feed: ['bed', 'drink'], bed: ['feed', 'drink'], drink: ['feed', 'bed'], rest: ['drink', 'bed'] };
const seedOf = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };

// a trail gives itself away only here and there: a few metres that glow, then a long dark stretch. s: metres along the way, k: the herd's own number
export const glows = (s, k) => { const g = Math.floor(s / 31), h = Math.abs(Math.sin(g * 12.9898 + k * 78.233) * 43758.5453) % 1; return h > 0.3 && s - g * 31 < 1.5 + h * 3.5; };

export class Tracks {
  constructor(world, fx) { this.W = world; this.fx = fx; this.on = true; this.snow = !!world.S.snow; this.x = this.z = 1e9; this.wait = 0; this.fresh = false; }

  add(h, x, z, cut, near) { const L = h.path, q = L[L.length - 1], d = q ? Math.hypot(x - q.x, z - q.z) : 0; L.push({ x, z, s: q ? q.s + d : 0, cut: cut || !q || this.W.land.height(x, z) < 0.25, near }); if (L.length > LONG) L.shift(); }

  // the walk that brought a herd to where it stands now
  past(h) {
    const rnd = mulberry(seedOf(h.key)), at = { x: h.x, z: h.z }, legs = [at]; h.path = []; h.sway = rnd() * 6.28;
    for (const k of BEFORE[h.mode] || BEFORE.feed) { const q = h.spots[k], o = legs[0]; if (q && Math.hypot(q.x - o.x, q.z - o.z) > 25) legs.unshift(q); }
    if (legs.length < 3) { const a = rnd() * 6.28, r = 120 + rnd() * 130, o = legs[0]; legs.unshift({ x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r }); }
    for (let k = 1; k < legs.length; k++) {
      const a = legs[k - 1], b = legs[k], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), n = Math.max(2, Math.round(d / STEP)), w = Math.min(16, d * 0.09), p = rnd() * 6.28, q = rnd() * 6.28;
      for (let i = k > 1 ? 1 : 0; i <= n; i++) { const t = i / n, o = Math.sin(Math.PI * t) * w * (Math.sin(t * 5 + p) + 0.45 * Math.sin(t * 13 + q)); this.add(h, a.x + dx * t - (dz / d) * o, a.z + dz * t + (dx / d) * o, false, false); }
    }
  }

  update(dt, P, herds) {
    if (!this.on) return; this.wait -= dt;
    for (const h of herds) {
      if (h.sp.bird) continue; if (!h.path) { if (h.all.length && Math.hypot(h.x - P.x, h.z - P.z) < 620) { this.past(h); this.fresh = true; } continue; }
      const a = h.lead; if (!a?.alive || a.swim) continue; const q = h.path[h.path.length - 1], d = Math.hypot(a.x - q.x, a.z - q.z); if (d > STEP) { this.add(h, a.x, a.z, d > 40, a.far < 160); this.fresh = true; }
    }
    if (Math.hypot(P.x - this.x, P.z - this.z) > 8 || (this.fresh && this.wait <= 0)) { this.wait = 2.5; this.fresh = false; this.x = P.x; this.z = P.z; this.lay(P, herds); }
  }

  lay(P, herds) {
    const F = this.fx, W = this.W; F.oldStart();
    for (const h of herds) {
      const L = h.path; if (!L) continue; const s = h.sp, hare = s.id === 'tavsan', kind = hare ? 5 : s.hunter ? 2 : 1, size = (hare ? 0.17 : (0.030 + s.h * 0.042) * 1.5) * (this.snow ? 1 : 0.85), gap = hare ? 1.1 : s.h * 0.62, n = Math.min(this.snow ? 3 : 1, h.n), wide = (0.16 + s.h * 0.17 + n * 0.05) * 1.6; // the furrow ends well inside its strip
      for (let i = 1; i < L.length; i++) {
        const a = L[i - 1], b = L[i], len = b.s - a.s; if (b.cut || len < 0.5) continue; const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, d = Math.hypot(mx - P.x, mz - P.z); if (d > LINE) continue;
        const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len, yaw = Math.atan2(ux, uz), two = d < 70 ? 2 : 1; for (let k = 0; k < two; k++) { if (!this.snow) break; const t = (k + 0.5) / two; F.oldPut(4, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, wide, yaw, len / two / 2 / wide); }
        if (d > PRINTS || b.near) continue; const N = W.terrain.normalAt(mx, mz, this.nrm3 || (this.nrm3 = F.nrm.clone()));
        for (let j = 0; j < n; j++) for (let m = Math.ceil((a.s - j * 0.31) / gap); m * gap + j * 0.31 < b.s; m++) {
          const at = m * gap + j * 0.31, t = at - a.s, side = (m & 1 ? 1 : -1) * (hare ? 0 : s.h * 0.10), o = side + (j - (n - 1) / 2) * 0.42 + 0.34 * Math.sin(at * 0.13 + j * 2.1 + h.sway); F.oldPut(kind, a.x + ux * t - uz * o, a.z + uz * t + ux * o, size, yaw + Math.sin(m * 7.7 + j) * 0.12, kind === 1 ? 1.15 : 1, N, j === 0 && glows(at, h.sway) ? at / 11 : -1);
        }
      }
    }
    F.oldEnd();
  }

  // the line under the hunter's feet: whose it is and which way it went
  under(P, herds) {
    if (!this.on) return null;
    for (const h of herds) { if (!h.path || !h.lead?.alive) continue; const L = h.path; for (let i = 0; i < L.length; i++) if (Math.abs(L[i].x - P.x) < 5 && Math.abs(L[i].z - P.z) < 5) { const e = L[Math.min(L.length - 1, i + 6)], x = e === L[i] ? h.lead.x : e.x, z = e === L[i] ? h.lead.z : e.z; return { h, yaw: Math.atan2(x - L[i].x, z - L[i].z) }; } }
    return null;
  }
}

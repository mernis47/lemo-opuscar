// Things drawn with their full shape because they are close: trees, bushes, ferns, stones.
// Which ones are close is found out again after every few steps, a little in each picture. Which of them are in view is asked whenever the hunter turns, and costs next to nothing.
import { Vector3 } from '../lib/three.module.js';

const W = 12; // numbers kept for each thing: the way to it (3), how far off the middle of the view it may be, and eight for the graphics chip
class List {
  constructor() { this.n = 0; this.room = 512; this.f = new Float32Array(this.room * W); this.s = new Uint16Array(this.room); this.o = new Uint16Array(this.room); this.at = null; }
  // slot: the set times three, plus how near the middle of the shadows it stands. lim: smallest cosine to the middle of the view
  add(slot, x, y, z, lim, a0, a1, a2, a3, b0, b1, b2, b3) {
    if (this.n === this.room) { if (this.room >= 65536) return; this.room *= 2; const f = new Float32Array(this.room * W), s = new Uint16Array(this.room); f.set(this.f); s.set(this.s); this.f = f; this.s = s; this.o = new Uint16Array(this.room); }
    const e = this.n * W, f = this.f; this.s[this.n++] = slot; f[e] = x; f[e + 1] = y; f[e + 2] = z; f[e + 3] = lim; f[e + 4] = a0; f[e + 5] = a1; f[e + 6] = a2; f[e + 7] = a3; f[e + 8] = b0; f[e + 9] = b1; f[e + 10] = b2; f[e + 11] = b3;
  }
  sort(slots) { const at = this.at = new Uint32Array(slots + 1), n = this.n, s = this.s; for (let i = 0; i < n; i++) at[s[i] + 1]++; for (let i = 0; i < slots; i++) at[i + 1] += at[i]; const p = at.slice(); for (let i = 0; i < n; i++) this.o[p[s[i]]++] = i; }
}

export class Near {
  // sets: [{ g, A, B, cap }] with the pictures' own lists. walk(list, eye, z, half, focus): a generator that adds everything close, stopping now and then. done(z): the new list is in use
  constructor(sets, walk, done) { this.sets = sets; this.walk = walk; this.done = done; this.now = new List(); this.next = new List(); this.now.sort(sets.length * 3); this.job = null; this.eye = new Vector3(1e9, 0, 0); this.z = 0; this.fx = this.fz = 1e9; this.stale = true; this.force = true; this.d = new Vector3(); this.dir = new Vector3(); }

  update(eye, camera, zoom, focus, whole) {
    const z = zoom < 1.95 ? 1 : zoom, d = this.d; camera.getWorldDirection(d); const mv = eye.distanceToSquared(this.eye), dz = Math.abs(z - this.z) / z, df = focus ? Math.hypot(focus.x - this.fx, focus.z - this.fz) : this.fx < 1e8 ? 1e9 : 0; // while the glass goes to the eye the view of the bare eye is kept
    const all = whole || this.force || mv > 100 || dz > 0.3 || z < this.z * 0.98; let fresh = false;
    if (all ? this.force || this.stale || mv > 0 || dz > 0 : !this.job && (this.stale || mv > 2.2 || dz > 0.02 || df > 20)) {
      this.eye.copy(eye); this.z = z; if (focus) { this.fx = focus.x; this.fz = focus.z; } else this.fx = this.fz = 1e9; this.stale = this.force = false; this.next.n = 0;
      const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * (zoom / z) * Math.hypot(1, camera.aspect)) + (z > 1.2 ? 0.05 / Math.sqrt(z) : 0.16); this.job = this.walk(this.next, this.eye, z, half, focus ? { x: focus.x, z: focus.z } : null);
    }
    if (this.job) { const t = performance.now(); let r; do r = this.job.next(); while (!r.done && (all || performance.now() - t < 0.7)); if (r.done) { this.job = null; const q = this.now; this.now = this.next; this.next = q; this.now.sort(this.sets.length * 3); this.done(z); fresh = true; } }
    if (fresh || d.dot(this.dir) < (z > 1.2 ? 1 - 0.0009 / z : 0.9976)) { this.dir.copy(d); this.choose(d); }
  }

  choose(d) {
    const L = this.now, F = L.f, O = L.o, at = L.at, x = d.x, y = d.y, z = d.z;
    this.sets.forEach((s, k) => {
      const A = s.A.array, B = s.B.array, cap = s.cap; let n = 0; s.n0 = s.n1 = 0;
      for (let c = 0; c < 3; c++) { for (let i = at[k * 3 + c], end = at[k * 3 + c + 1]; i < end && n < cap; i++) { const e = O[i] * W; if (F[e] * x + F[e + 1] * y + F[e + 2] * z < F[e + 3]) continue; const q = n++ * 4; A[q] = F[e + 4]; A[q + 1] = F[e + 5]; A[q + 2] = F[e + 6]; A[q + 3] = F[e + 7]; B[q] = F[e + 8]; B[q + 1] = F[e + 9]; B[q + 2] = F[e + 10]; B[q + 3] = F[e + 11]; } if (c === 0) s.n0 = n; else if (c === 1) s.n1 = n; }
      s.n = n; s.g.instanceCount = n; s.m.visible = s.s.visible = n > 0; // m: what is seen, s: what throws the shadow
      if (n) for (const a of [s.A, s.B]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    });
  }
}

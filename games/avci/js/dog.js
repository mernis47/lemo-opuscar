// The hunting dog. It walks with its hunter, searches when it is sent, runs ahead and shows the way over dry ground and against the wind,
// freezes in front of the game, finds what was hit and brings what it can carry.
import { Hide, Beast } from './beast.js';
import { rigDef } from './rigdef.js';
import { footing } from './fauna.js';
import { compassName } from './hud.js';
import { _, U } from './i18n.js';
import * as THREE from '../lib/three.module.js';

const TAU = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x);
const diff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }, turn = (a, b, m) => a + cl(diff(a, b), -m, m);
const POINT = [0.34, 0.02, -0.30]; // the neck of a dog that points
export const HOUND = { id: 'kopek', h: 0.62, vWalk: 1.3, vTrot: 3.4, vRun: 11.5, neck: [[0, 0, 0], [0.70, 0.35, -0.20], [-0.12, -0.06, 0.04], [0.26, 0.10, -0.26]], tailUp: 0, tailRun: 0.62, tailTrot: 0.42, kneel: 0.25, lieDrop: 0.72, sitDrop: 0.66, sphinx: true };
const SMALL = { tavsan: [0.232, -0.045], sulun: [0.262, 0.045], ordek: [0.240, 0.010], kaz: [0.425, 0.060] }; // what fits in its mouth, and where the teeth close on the back: how high and how far along the body, in the units of its model
const SINK = HOUND.h * 0.84, LIMP = { speed: 0, graze: 0, alert: 0, lie: 0, dead: 0, hang: 1, limp: -1, seed: 0.4, foot: [0, 0, 0, 0] }, E3 = new THREE.Euler(), V3 = new THREE.Vector3();
export const COATS = { kahve: { tone: [1.06, 0.98, 0.89, 1.07] }, kara: { hue: [0.9, 0.95, 1.05, 0.9], tone: [0.42, 0.42, 0.44, 0.5] }, bal: { hue: [1.9, 1.02, 0.34, 0.8], tone: [1.5, 1.42, 1.3, 1.2] } };

// ------------------------------------------------------------------ the body: moves over the land and is drawn, whoever tells it what to do
export class Hound {
  static kit = null; static job = null;
  static load(base = '') { return Hound.job || (Hound.job = Hide.load('kopek', base).then((h) => (Hound.kit = h), (e) => { console.warn('köpek', e); return null; })); }
  constructor(E) {
    this.E = E; this.sp = HOUND; this.scale = 1; this.x = this.y = this.z = 0; this.yaw = this.pitch = this.rollG = 0; this.speed = 0; this.alive = true; this.swim = false; this.dodge = 0; this.T = Math.random() * 99; this.wet = 0; this.far = this.eff = 0; this.body = null; this.coat = 'kahve';
    this.want = { speed: 0, graze: 0, alert: 0, lie: 0, dead: 0, roll: 1, lookYaw: 0, lookPitch: 0, bend: 0, limp: -1, seed: 0.4, foot: [0, 0, 0, 0], hunch: 0, dog: { sit: 0, paw: 0, wag: 0, tail: 0, neck: null } };
  }
  // a dog's body with its coat and its collar
  static dress(E, coat) { const K = Hound.kit, c = COATS[coat] || {}, b = new Beast(E, K, Hound.def || (Hound.def = rigDef(HOUND, K)), { fur: 0.004, grain: 11, deep: 1, tone: c.tone || [1, 1, 1, 1], hue: c.hue }), j = K.j, n = [j.poll[1] - j.neckm[1], j.poll[2] - j.neckm[2]], l = Math.hypot(...n); b.u.uBand.value.set(j.neckm[1] + n[0] * 0.30, j.neckm[2] + n[1] * 0.30, Math.atan2(n[0] / l, n[1] / l), 0.021); return b; }
  rest() { const w = this.want, D = w.dog; w.graze = w.alert = w.lie = w.hunch = w.lookYaw = w.lookPitch = 0; D.sit = D.paw = D.wag = D.tail = 0; D.neck = null; }
  put(x, z, yaw, W) { this.x = x; this.z = z; this.yaw = yaw; this.speed = 0; this.y = Math.max(W.heightAt(x, z), -SINK); this.pitch = this.rollG = 0; this.jam = 0; }
  go(dt, v, to, rate, W) {
    const w = this.want, deep = -W.heightAt(this.x, this.z), x0 = this.x, z0 = this.z; if (deep > HOUND.h * 0.55) v = Math.min(v, 3.9); if (this.way > 0) { this.way -= dt; if (v > 0.8) to += this.wayS * 1.35; } this.speed += cl(v - this.speed, -dt * (7 + this.speed * 1.3), dt * (5 + HOUND.vRun * 0.36)); let y = to, step = 0;
    if (this.speed > 0.05) {
      if (this.speed > 0.8) { const q = 1.3 + this.speed * 0.25, s = Math.sin(this.yaw), c = Math.cos(this.yaw); let push = 0; W.plants.near(this.x + s * q, this.z + c * q, 2.3, (T, k, dx, dz) => { if (T[k + 5] === 7) return; push += (dx * c - dz * s > 0 ? -1 : 1) * (1 - Math.hypot(dx, dz) / 2.3); }); this.dodge += (cl(push, -1, 1) * 0.95 - this.dodge) * Math.min(1, dt * 9); y += this.dodge; } else this.dodge *= 0.9;
      const was = this.yaw; this.yaw = turn(this.yaw, y, rate * dt); w.bend = cl(diff(was, this.yaw) / Math.max(dt, 1e-3) * 0.2, -0.7, 0.7);
      const f = Math.sin(this.yaw) * this.speed * dt, g = Math.cos(this.yaw) * this.speed * dt, up = (W.heightAt(this.x + f, this.z + g) - this.y) / Math.max(1e-3, this.speed * dt), k = up > 0.6 ? 1 / (1 + (up - 0.6) * 1.2) : 1; this.x += f * k; this.z += g * k;
      W.plants.near(this.x, this.z, 1.3, (T, i, tx, tz) => { if (T[i + 5] === 7) return; const r = 0.24 + T[i + 3] * 0.14, d = Math.hypot(tx, tz); if (d < r) { const q = (r - d) / Math.max(d, 1e-3); this.x -= tx * q; this.z -= tz * q; } });
    } else { this.speed = 0; const e = diff(this.yaw, y); if (Math.abs(e) > 0.1) { this.yaw = turn(this.yaw, y, rate * 0.7 * dt); step = 0.4; } w.bend *= 0.9; }
    // it wants to go on and does not move: a trunk or a rock is in the way. It tries round one side, then round the other
    if (v > 0.9 && Math.hypot(this.x - x0, this.z - z0) < dt * 0.35) { this.jam = (this.jam || 0) + dt; if (this.jam > 0.45 && !(this.way > 0)) { this.wayS = -(this.wayS || 1); this.way = 0.8; } } else this.jam = Math.max(0, (this.jam || 0) - dt * 0.7);
    const g = W.heightAt(this.x, this.z); this.swim = g < -SINK; this.y = this.swim ? -SINK + Math.sin(this.T * 2.4) * 0.018 : g; this.wet = this.swim ? 1 : Math.max(0, this.wet - dt / 40); w.speed = this.swim ? Math.max(this.speed, 2.4) : Math.max(this.speed, step); if (this.swim) this.afloat();
  }
  // in the water only the head shows, held high, and the legs keep paddling
  afloat() { const w = this.want, D = w.dog; w.lie = w.graze = w.hunch = 0; w.alert = 1; D.sit = D.paw = 0; D.neck = null; }
  // eye: where the picture is taken from
  draw(dt, W, eye, zoom) {
    const K = Hound.kit; if (!K) return; const O = W.origin, far = this.far = Math.hypot(eye.x - this.x, eye.z - this.z), eff = this.eff = far / Math.max(1.2, zoom * 1.02), F = W.terrain.frustum, S = this.ball || (this.ball = F.planes[0].normal.clone()); S.set(this.x - O.x, this.y + 0.4, this.z - O.z); let see = eff < 300 && far > 0.55; if (see) for (const p of F.planes) if (p.distanceToPoint(S) < -1.3) { see = false; break; } this.inView = see;
    if (!see && far > 30) { this.body?.show(false); return; }
    if (!this.body || this.worn !== this.coat) { this.body?.dispose(); this.worn = this.coat; this.body = Hound.dress(this.E, this.coat); }
    const b = this.body, n = b.node, big = 1 + 0.5 * cl((far - 18) / 60, 0, 1) * cl((2.4 - zoom) / 1.2, 0, 1); b.show(true); n.scale.setScalar(big); n.position.set(this.x - O.x, this.y, this.z - O.z); footing(this, dt, W); n.rotation.set(-this.pitch, this.yaw, this.rollG, 'YXZ'); b.pose(Math.min(0.1, dt), this.want); n.updateMatrix(); this.org = O; b.detail(eff, this.E.qName !== 'low' && !this.E.lean, this.swim, far); const N = W.weather.now; b.u.uHeat.value = 0.95; b.u.uWetB.value = Math.min(1, (N.rain || 0) * 0.7 + this.wet * 0.8); b.u.uSnowB.value.x = W.S.id === 'winter' ? Math.min(0.25, (N.snow || 0) * 0.15) : 0;
  }
  // the middle of its mouth, in the land; as it is drawn: from afar a little larger than it is
  mouth(out) { const b = this.body, m = Hound.kit?.j.muz; if (b && m && this.inView && this.org) { b.rig.point(5, 0, m[1] - 0.040, m[2] - 0.070, out); V3.set(out[0], out[1], out[2]).applyMatrix4(b.node.matrix); out[0] = V3.x + this.org.x; out[1] = V3.y; out[2] = V3.z + this.org.z; } else { out[0] = this.x + Math.sin(this.yaw) * 0.5; out[1] = this.y + 0.62; out[2] = this.z + Math.cos(this.yaw) * 0.5; } return out; }
  // what it carries hangs across its mouth, limp, and swings with its steps (called when the prey is drawn)
  carry(a, b, dt) {
    const g = SMALL[a.sp.id], n = b.node, m = this.mouth(this.mp || (this.mp = [0, 0, 0])), O = this.org, k = this.body ? this.body.node.scale.x : 1; if (!g || !O) return; const go = Math.min(1, this.speed / 3), S = Math.sin(this.T * 10.5) * 0.10 * go, wet = this.swim ? 0.5 : 1;
    n.scale.setScalar(a.scale * k); E3.set((a.sp.bird ? 0.22 : 0.05) + Math.sin(this.T * 5.2 + 1) * 0.07 * go, this.yaw + Math.PI / 2 + Math.sin(this.T * 5.2) * 0.05 * go, S * wet, 'YXZ'); n.rotation.copy(E3); if (a.sp.bird) b.hang(dt); else { b.pose(Math.min(0.1, dt), LIMP); b.detail(a.eff, this.E.qName !== 'low' && !this.E.lean, true, a.far); }
    if (a.sp.bird) V3.set(0, g[0], g[1]); else { const p = b.rig.point(0, 0, g[0], g[1], this.gp || (this.gp = [0, 0, 0])); V3.set(p[0], p[1], p[2]); } V3.multiplyScalar(n.scale.x).applyEuler(E3); n.position.set(m[0] - O.x - V3.x, m[1] - V3.y, m[2] - O.z - V3.z);
  }
  dispose() { this.body?.dispose(); this.body = null; }
}

// ------------------------------------------------------------------ a way over dry and gentle ground that keeps away from the animals, worked out a little in each picture
function* way(L, hot, x0, z0, x1, z1) {
  const D = Math.hypot(x1 - x0, z1 - z0); if (D < 26) return [[x0, z0], [x1, z1]]; const S = cl(D / 44, 11, 26), ti = Math.round((x1 - x0) / S), tj = Math.round((z1 - z0) / S), memo = new Map(), heap = [];
  const shy = (x, z) => { let t = 0; for (const [hx, hz, R] of hot) { const q = Math.hypot(x - hx, z - hz); if (q < R) t += 2 + 6 * (1 - q / R); } return t; };
  const cell = (i, j) => { const k = (i + 512) * 1024 + j + 512; let c = memo.get(k); if (!c) { const x = x0 + i * S, z = z0 + j * S, y = L.height(x, z); memo.set(k, c = { i, j, x, z, y, t: (y < -1.2 ? 2.6 : y < 0 ? 1.4 : y < 0.2 ? 0.5 : 0) + shy(x, z), g: 1e9, f: 0, up: null, done: false }); } return c; };
  const push = (c, f) => { let i = heap.length; heap.push([f, c]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; const q = heap[p]; heap[p] = heap[i]; heap[i] = q; i = p; } };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[i][0] <= heap[k][0]) break; const q = heap[k]; heap[k] = heap[i]; heap[i] = q; i = k; } } return top[1]; };
  const a = cell(0, 0); a.g = 0; push(a, D); let n = 0, end = null, best = a, bd = 1e9;
  while (heap.length && n < 2400) {
    const c = pop(); if (c.done) continue; c.done = true; n++; const r = Math.hypot(c.i - ti, c.j - tj); if (r < bd) { bd = r; best = c; } if (r < 0.8) { end = c; break; }
    for (let q = 0; q < 9; q++) { if (q === 4) continue; const di = (q % 3) - 1, dj = ((q / 3) | 0) - 1; if (Math.abs(c.i + di) > 500 || Math.abs(c.j + dj) > 500) continue; const e = cell(c.i + di, c.j + dj); if (e.done) continue; const s = Math.hypot(di, dj) * S, up = Math.abs(e.y - c.y) / s, g = c.g + s * (1 + e.t + Math.max(0, up - 0.32) * 5); if (g < e.g) { e.g = g; e.up = c; push(e, g + Math.hypot(e.i - ti, e.j - tj) * S); } }
    if (n % 16 === 0) yield;
  }
  const R = [[x1, z1]]; for (let c = end || best; c; c = c.up) R.push([c.x, c.z]); R.reverse();
  const free = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.ceil(d / 8); let y0 = L.height(p[0], p[1]); for (let k = 1; k <= m; k++) { const x = p[0] + (q[0] - p[0]) * (k / m), z = p[1] + (q[1] - p[1]) * (k / m), y = L.height(x, z); if (y < 0.15 || Math.abs(y - y0) / (d / m) > 0.55 || shy(x, z) > 0) return false; y0 = y; } return true; };
  const out = [R[0]]; let i = 0; while (i < R.length - 1) { let j = Math.min(R.length - 1, i + 8); while (j > i + 1 && !free(R[i], R[j])) { j--; yield; } out.push(R[j]); i = j; } return out;
}

// ------------------------------------------------------------------ the mind
export class Dog extends Hound {
  constructor(H) { super(H.E); this.H = H; this.state = 'heel'; this.jam = 0; this.way = 0; this.t = 0; this.side = 1; this.left = new Map(); this.path = null; this.job = null; this.herd = null; this.bag = null; this.v = 0; this.to = 0; this.rate = 4; this.spot = null; this.idle = 0; this.mv = false; this.kT = 0; this.barkT = 0; this.growlT = 0; this.told = -99; this.s = this.hs = this.len = 0; this.coat = H.save.s.dog?.coat || 'kahve'; }
  get name() { return this.H.save.s.dog?.name || _('Köpeğin'); }
  get sent() { return this.state !== 'heel'; }
  // beside its hunter, where it is seen
  join() { const P = this.H.pl, W = this.H.world, a = P.yaw + 0.16 * this.side; let r = 4.4; while (r > 1.5 && W.heightAt(P.x + Math.sin(a) * r, P.z + Math.cos(a) * r) < -0.1) r -= 0.7; this.drop(); this.put(P.x + Math.sin(a) * r, P.z + Math.cos(a) * r, P.yaw + 0.5 * this.side, W); this.state = 'heel'; this.spot = [this.x, this.z]; this.idle = P.stance ? 20 : 3; this.calm = P.stance > 0; this.t = 0; this.job = null; this.path = null; }
  drop() { if (this.bag) { this.bag.kept = this.bag.held = false; this.bag.bearer = null; this.bag = null; } }
  be(state) { this.state = state; this.t = 0; this.idle = 0; this.mv = false; this.there = false; }
  bark(vol = 0.8, rate = 1) { const H = this.H; H.snd.at('kopek', this.x, this.z, H.ear, { ref: 22, vol, rate: rate * (0.96 + Math.random() * 0.08) }); }

  // the button: away with it, or back to the hunter
  send() {
    const H = this.H, F = H.fauna; if (!Hound.kit || !H.pl.alive) return; if (this.sent && this.state !== 'visit') { this.call(); return; } H.snd.play('islik', { vol: 0.35 });
    const off = (a) => Math.hypot(a.x - this.x, a.z - this.z), hurt = H.track || F.list.filter((a) => a.hits.length && !a.claimed && !H.co?.theirs(a)).sort((p, q) => off(p) - off(q))[0]; if (hurt) { this.bag = hurt; hurt.kept = true; this.be('track'); this.met = false; H.hud.note(_('{0} kan izini sürüyor', this.name), 3); return; }
    const h = this.pick(); if (!h) { H.hud.note(_('Yakında av kokusu yok. Biraz yürü, sonra yeniden gönder.'), 4); return; } this.herd = h; this.path = null; this.gone = 0; this.near = H.reach2(h.sp)[1]; this.da = 1e3; this.yaw0 = H.pl.yaw; this.be('seek'); this.job = this.plan(h);
  }
  call() { const H = this.H; if (this.herd && (this.state === 'lead' || this.state === 'point')) this.left.set(this.herd.key, H.world.time); H.snd.play('islik', { vol: 0.35, rate: 0.9 }); this.drop(); this.job = null; this.herd = null; this.be('heel'); H.hud.note(_('{0} geri geliyor', this.name)); }
  lost(ran) { const H = this.H; if (this.herd) this.left.set(this.herd.key, H.world.time - 40); this.herd = null; this.job = null; this.be('heel'); if (ran && H.world.time - (H.shotT ?? -99) > 14) H.hud.note(_('Sürü kaçtı. {0} yeni bir iz için hazır.', this.name), 4); }

  // the herd worth following: near, wanted, worth something
  pick() {
    const H = this.H, F = H.fauna, P = H.pl, now = H.world.time, jobs = H.save.s.jobs.map((j) => j.sp).filter(Boolean), only = H.week?.sp, own = only ? F.herds.find((h) => h.key === H.week.key && !h.alarm) : H.co?.herd?.(); if (own && own.all.some((a) => a.alive && !a.claimed)) return own; let best = null, bs = -1e9;
    for (const h of F.herds) { const a = this.quarry(h); if (!a || (only && h.sp.id !== only) || now - (this.left.get(h.key) ?? -999) < 90) continue; const d = Math.hypot(a.x - P.x, a.z - P.z); if (a.state === 'fly') continue; const v = -d / 420 - (d > 1500 ? 1.5 : 0) - (h.alarm ? 0.8 : 0) + (jobs.includes(h.sp.id) ? 0.8 : 0) + Math.min(0.7, h.sp.pay / 7000) - (h.sp.bird ? 0.45 : 0) - (h.sp.h < 0.35 ? 0.35 : 0); if (v > bs) { bs = v; best = h; } } return best;
  }
  quarry(h = this.herd) { const P = this.H.pl; let b = null, m = 1e9; if (h) for (const a of h.all) if (a.alive && !a.claimed) { const d = (a.x - P.x) ** 2 + (a.z - P.z) ** 2; if (d < m) { m = d; b = a; } } return b; }

  // where to stalk them from: the wind in the hunter's face, dry ground, a view; and the way to that place
  *plan(h) {
    const H = this.H, L = H.world.land, P = H.pl, w = H.world.weather, a = this.quarry(h); if (!a) return; const near = H.reach2(h.sp)[1], base = Math.atan2(w.wx, w.wz), x0 = P.x, z0 = P.z; let best = null, bs = -1e9;
    for (const q of [near * 1.25, near * 1.65]) for (let k = -4; k <= 4; k++) { const b = base + k * 0.33, x = a.x + Math.sin(b) * q, z = a.z + Math.cos(b) * q, y = L.height(x, z); if (y < 0.5) continue; const sl = Math.hypot(L.height(x + 4, z) - y, L.height(x, z + 4) - y) / 4; if (sl > 0.7) continue; const v = H.inSight(h, x, z, 1.1) * 2 - Math.abs(k) * 0.16 - sl - Math.hypot(x - x0, z - z0) / 1500; if (v > bs) { bs = v; best = [x, z]; } yield; }
    if (!best) { const b = Math.atan2(x0 - a.x, z0 - a.z); best = [a.x + Math.sin(b) * near * 1.25, a.z + Math.cos(b) * near * 1.25]; }
    const hot = []; for (const o of H.fauna.herds) { const q = o.lead?.alive ? o.lead : o.all.find((e) => e.alive); if (q && !o.sp.bird) hot.push([q.x, q.z, o === h ? near * 0.95 : 80]); }
    const R = yield* way(L, hot.filter((q) => Math.hypot(q[0] - x0, q[1] - z0) > q[2]), x0, z0, best[0], best[1]); let s = 0; this.path = R.map((p, i) => { if (i) s += Math.hypot(p[0] - R[i - 1][0], p[1] - R[i - 1][1]); return { x: p[0], z: p[1], s }; }); this.len = s; this.hx = a.x; this.hz = a.z; this.s = this.hs = 0; this.at0 = this.T;
  }
  // a place on the way, s metres from its beginning
  along(s) { const L = this.path; for (let i = 1; i < L.length; i++) if (s <= L[i].s || i === L.length - 1) { const p = L[i - 1], q = L[i], k = cl((s - p.s) / Math.max(1e-3, q.s - p.s), 0, 1); return [p.x + (q.x - p.x) * k, p.z + (q.z - p.z) * k, Math.atan2(q.x - p.x, q.z - p.z)]; } return [L[0].x, L[0].z, 0]; }
  // [how far along the way a place is, how far off it]
  beside(x, z) { const L = this.path; let bs = 0, bd = 1e9; for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], dx = q.x - p.x, dz = q.z - p.z, k = cl(((x - p.x) * dx + (z - p.z) * dz) / Math.max(1e-3, dx * dx + dz * dz), 0, 1), d = Math.hypot(p.x + dx * k - x, p.z + dz * k - z); if (d < bd - 0.01) { bd = d; bs = p.s + (q.s - p.s) * k; } } return [bs, bd]; }

  // ---------------------------------------------------------------- every picture
  step(dt) {
    if (!Hound.kit) return; const P = this.H.pl, dx = P.x - this.x, dz = P.z - this.z, d = Math.hypot(dx, dz); this.T += dt; this.t += dt; this.rest(); this.v = 0; this.to = this.yaw; this.rate = 4.5;
    if (this.job) { const t0 = performance.now(); let r; do r = this.job.next(); while (!r.done && performance.now() - t0 < 1.1); if (r.done) this.job = null; }
    this[this.state](dt, d, Math.atan2(dx, dz)); this.go(dt, this.v, this.to, this.rate, this.H.world); this.watch(dt); if (this.H.glass && this.state === 'point') this.want.lie = 1;
  }
  frame(dt, eye, zoom, blind) { if (!Hound.kit) return; this.step(dt); if (!blind) this.draw(dt, this.H.world, eye, zoom); if (this.state === 'bring' && this.bag) this.hold(blind); }
  // towards a place: [distance left]. k: how eagerly
  run(x, z, k, lo, hi, add = 0) { const dx = x - this.x, dz = z - this.z, e = Math.hypot(dx, dz); this.to = Math.atan2(dx, dz); this.v = cl(add + e * k, lo, hi); this.rate = 3.2 + 5 / (1 + this.speed * 0.3); return e; }
  look(yaw, body) { const q = diff(this.yaw, yaw); if (body && Math.abs(q) > 1.25) this.to = yaw; this.want.lookYaw = cl(q, -1.25, 1.25); }

  heel(dt, d, home) {
    const H = this.H, P = H.pl, w = this.want, D = w.dog, low = P.stance > 0 || H.glass, go = P.speed > 0.4; if (d > 130) { this.join(); return; } let x, z;
    if (go) { this.spot = null; this.gait = (this.gait || 0) + dt; const a = P.yaw + Math.sin(this.T * 0.37) * 0.4 + 0.08 * this.side, r = low ? 3 : 6.5 + Math.sin(this.T * 0.23) * 2 + P.speed * 0.5, q = low ? P.yaw + 1.7 * this.side : a; x = P.x + Math.sin(q) * r; z = P.z + Math.cos(q) * r; }
    else { const front = Math.abs(diff(P.yaw, home + Math.PI)) < (H.glass ? 0.5 : 0.17), inWay = front && d < 30 && (H.glass ? !this.calm : this.idle > 2.5); if (!this.spot || Math.hypot(this.spot[0] - P.x, this.spot[1] - P.z) > 9 || inWay) { if (d > 2.2 && d < 8 && !front) this.spot = [this.x, this.z]; else { const a = P.yaw + this.side * (H.glass ? 1.9 : 0.36), r = H.glass ? 2.3 : 4; this.spot = [P.x + Math.sin(a) * r, P.z + Math.cos(a) * r]; } } this.calm = !!H.glass; [x, z] = this.spot; }
    const e = Math.hypot(x - this.x, z - this.z); this.mv = this.mv ? e > 0.6 : e > 1.7; if (this.mv) { this.run(x, z, 1.1, 1.1, HOUND.vRun, go ? P.speed * 0.85 : 0); this.idle = 0; D.wag = 0.35; if (this.speed < 4 && Math.sin(this.T * 0.41) > 0.1) w.graze = 0.62; if (low) w.hunch = 0.5; }
    else { this.idle += dt; const i = this.idle; if (i < 1.6) { this.look(home); D.wag = 0.8; } else { D.wag = Math.sin(this.T * 0.3) > 0.6 ? 0.5 : 0; const q = Math.sin(this.T * 0.19 + 2); if (q > 0.55) this.look(home); else w.lookYaw = Math.sin(this.T * 0.5) * 0.8; if (low || i > 16) { w.lie = 1; w.lookPitch = 0.1; } else D.sit = 1; } }
  }
  seek(dt) {
    const P = this.H.pl, w = this.want, a = this.yaw0 + Math.sin(this.t * 1.9) * 0.8, r = 4 + this.t * 3.2; this.run(P.x + Math.sin(a) * r, P.z + Math.cos(a) * r, 1.4, 2.2, 5); w.graze = 0.85; w.dog.wag = 0.9; this.snufT = (this.snufT || 0) - dt; if (this.snufT <= 0) { this.snufT = 1.5; this.H.snd.at('kokla', this.x, this.z, this.H.ear, { ref: 9, vol: 0.5 }); }
    if (this.t < 2.2 || this.job) return; const a0 = this.quarry(); if (!a0 || !this.path) { this.lost(false); return; } this.be('lead'); this.kT = 0; this.mv = true; const H = this.H, d2 = Math.hypot(a0.x - P.x, a0.z - P.z); H.snd.at('inle', this.x, this.z, H.ear, { ref: 14, vol: 0.55 }); this.hot = 0; if (d2 < Math.max(70, this.near * 1.5) * 1.1 && H.inSight(this.herd, P.x, P.z, 1.3) > 0.25) return; // the game is right there: it only has to be shown
    H.hud.note(_('{0} iz buldu: {1}, {2} yönünde, yaklaşık {3}. Peşinden git.', this.name, _(a0.sp.name), compassName(Math.atan2(a0.x - P.x, a0.z - P.z)), U.m(Math.round(d2 / 10) * 10)), 5);
  }
  lead(dt, d, home) {
    const H = this.H, P = H.pl, h = this.herd, w = this.want, D = w.dog, a = this.quarry(); if (!a) { this.lost(false); return; } if (h.alarm || a.state === 'flee' || a.state === 'fly') { this.gone += dt; if (this.gone > 1.6) { this.lost(true); return; } } else this.gone = 0;
    if (this.hot) { // near enough: a few steps ahead of the hunter towards the game, then it stands
      this.hot += dt; const g = Math.atan2(a.x - P.x, a.z - P.z), r = Math.min(6.5, Math.hypot(a.x - P.x, a.z - P.z) * 0.3), e = this.run(P.x + Math.sin(g) * r, P.z + Math.cos(g) * r, 1.3, 1.1, 6); w.graze = 0.5; w.hunch = 0.25; if (e < 1.3 || this.hot > 5) this.freeze(a); return;
    }
    this.kT -= dt; if (this.kT <= 0) {
      this.kT = 0.25; [this.hs, this.off] = this.beside(P.x, P.z); this.da = Math.hypot(a.x - P.x, a.z - P.z); const near = this.near = H.reach2(h.sp)[1], lim = Math.max(70, near * 1.5), see = this.da < lim * 1.1 ? H.inSight(h, P.x, P.z, 1.3) : 0; if ((this.da < lim && see > 0.25) || this.da < near * 0.75 || this.len - this.hs < 5) { const q = Math.abs(diff(Math.atan2(a.x - P.x, a.z - P.z), home + Math.PI)); if (d > 5 && d < 40 && q < 0.6) this.freeze(a); else this.hot = 0.01; return; }
      if ((this.off > 32 || Math.hypot(a.x - this.hx, a.z - this.hz) > 60) && !this.job && this.T - this.at0 > 5) { this.at0 = this.T; this.job = this.plan(h); } [this.s] = this.beside(this.x, this.z);
    }
    const goal = Math.min(this.len, this.hs + 7.5 + Math.min(8, P.speed * 1.5)), e = goal - this.s; this.s += this.speed * dt; this.mv = this.mv ? e > 0.4 : e > 2.4 || (e > 0.8 && P.speed > 1);
    if (this.mv) { const q = this.along(Math.min(this.len, this.s + 2.8 + this.speed * 0.3)), m = Math.sin(this.T * 1.1) * 0.8; this.run(q[0] + Math.cos(q[2]) * m, q[1] - Math.sin(q[2]) * m, 0, 0, 0); this.v = cl(P.speed + e * 0.6, 1.3, HOUND.vRun); if (this.speed < 4.2 && Math.sin(this.T * 0.7) > -0.3) w.graze = 0.6; D.wag = 0.4; this.idle = 0; }
    else if (e < -6 || d > 38) { const q = this.along(cl(goal, 0, this.len)); this.run(q[0], q[1], 0.7, 1.5, 9); this.idle = 0; }
    else { this.idle += dt; this.look(home, this.idle > 1.2); D.wag = 0.8; if (this.idle > 6) D.sit = 1; if (this.idle > 8 && this.T - this.told > 16) { this.told = this.T; H.snd.at('inle', this.x, this.z, H.ear, { ref: 14, vol: 0.5 }); } }
  }
  // it stands like a statue: the game is right there
  freeze(a) { const H = this.H, P = H.pl; this.be('point'); this.tagT = 0; this.gone = 0; H.hud.note(_('{0} durdu ve avı gösteriyor: {1}, {2}. Çömel ve yavaş yaklaş.', this.name, _(a.sp.name), U.m(Math.round(Math.hypot(a.x - P.x, a.z - P.z) / 5) * 5)), 5); }
  point(dt, d, home) {
    const H = this.H, a = this.quarry(), w = this.want, D = w.dog; if (!a || d > 90) { this.herd = null; this.be('heel'); return; } if (this.herd.alarm || a.state === 'flee' || a.state === 'fly') { this.gone += dt; if (this.gone > 2.5) { this.lost(true); return; } } else this.gone = 0;
    this.to = Math.atan2(a.x - this.x, a.z - this.z); this.rate = 3; if (this.t > 5 && this.t % 8 > 6.6) { this.look(home); D.wag = 0.5; } else { D.paw = 1; D.neck = POINT; D.tail = -0.85; } /* now and then it looks round for its hunter */ this.tagT -= dt; if (this.tagT <= 0) { this.tagT = 0.6; for (const o of this.herd.all) if (o.alive && o.inView && o.far < 420) { H.tagged.add(o); o.tagT = H.world.time; o.mx = o.x; o.mz = o.z; } }
  }

  // ---------------------------------------------------------------- after the shot
  // an animal was taken
  prize(a) { const d = Math.hypot(a.x - this.x, a.z - this.z); if (!Hound.kit || (this.bag && (this.state === 'bring' || this.state === 'fetch'))) return; /* one after the other */ if (SMALL[a.sp.id] ? d < 900 : d < 240) { this.drop(); this.herd = null; this.job = null; this.bag = a; a.kept = true; this.be(SMALL[a.sp.id] ? 'fetch' : 'visit'); } }
  fetch(dt) { const a = this.bag, w = this.want; if (!a || (a.alive && !a.claimed) || this.t > 90) { this.drop(); this.be('heel'); return; } if (this.down) { this.down -= dt; w.graze = 1; if (this.down <= 0) { this.down = 0; a.bearer = this; this.be('bring'); } return; } const e = this.run(a.x, a.z, 1.4, 1.2, HOUND.vRun); if (a.state === 'dead' && (e < 0.75 || (e < 2.6 && (this.jam > 0.4 || this.t > 25)))) { this.down = 0.6; this.v = 0; } else if (e < 5) w.graze = 0.7; w.dog.wag = 0.4; }
  hold(blind) { if (blind) this.inView = false; const a = this.bag, m = this.mouth(this.mp || (this.mp = [0, 0, 0])); a.yaw = this.yaw + Math.PI / 2; a.x = m[0]; a.z = m[2]; a.y = m[1] - SMALL[a.sp.id][0] * a.scale; a.pitch = a.rollG = 0; a.held = true; a.bearer = this; }
  bring(dt, d, home) {
    const H = this.H, P = H.pl, a = this.bag; if (!a) { this.be('heel'); return; } const ax = P.x - Math.sin(home) * 1.6, az = P.z - Math.cos(home) * 1.6;
    if (this.give) { this.give -= dt; this.look(home, true); this.want.dog.sit = 1; this.want.dog.wag = 0.9; if (this.give <= 0) { this.give = 0; this.bag = null; a.kept = a.held = false; a.bearer = null; H.hud.note(_('{0} avı getirdi: {1}', this.name, _(a.sp.name)), 3); if (!a.claimed) H.claim(a, false); H.take(a); this.be('heel'); this.next(); } return; }
    const e = this.run(ax, az, 0.9, 1.4, 8.5); this.want.lookPitch = 0.15; this.want.dog.wag = 0.5; if (e < 0.9 || d < 2) this.give = 1.3; if (this.t > 120) { this.drop(); H.take(a); this.be('heel'); }
  }
  // another small one that lies somewhere
  next() { for (const c of this.H.claimed) { const a = c.a; if (SMALL[a.sp.id] && a.state === 'dead' && !a.held && this.H.fauna.list.includes(a)) { this.prize(a); if (this.bag) return; } } }
  // to the big one that has fallen: a sniff, a bark, and back again
  visit(dt, d) {
    const a = this.bag, w = this.want; if (!a) { this.be('heel'); return; } const e = this.run(a.x, a.z, 1.1, 1.4, HOUND.vRun), R = 0.8 + a.length * 0.5; if (e < R || (e < R + 3 && this.jam > 0.4)) this.there = true;
    if (this.there) { this.v = 0; this.to = this.yaw; this.idle += dt; w.dog.wag = 1; if (this.idle < 1.1) w.graze = 0.8; else this.look(Math.atan2(this.H.pl.x - this.x, this.H.pl.z - this.z), true); if (this.idle > 1.2 && this.idle - dt <= 1.2) this.bark(0.7); } if (this.idle > 2.3 || this.t > 45) { this.drop(); this.be('heel'); }
  }
  // along the blood to an animal that was hit
  track(dt, d) {
    const H = this.H, a = this.bag, w = this.want; if (!a || !H.fauna.list.includes(a)) { this.drop(); this.be('heel'); return; } if (a.claimed) { this.bag = null; a.kept = false; this.prize(a); if (this.state === 'track') this.be('heel'); return; }
    const e = Math.hypot(a.x - this.x, a.z - this.z), small = SMALL[a.sp.id], mine = !H.fauna.mirror, R = a.alive ? (small && mine ? 1.2 : 5.5) : 0.8 + a.length * 0.5; if (e > (this.met ? R * 1.8 : R)) { this.run(a.x, a.z, 1.2, 2.5, this.t < 1.2 ? 3 : HOUND.vRun * 0.92, a.speed); if (this.speed < 5) w.graze = 0.8; w.dog.wag = 0.3; if (this.t > 150) { this.drop(); this.be('heel'); } return; }
    if (a.alive && small && mine) { a.agony = 0; a.fell(0.4); a.agony = 0.5; this.be('fetch'); return; } // a small one that cannot get away is seized
    if (!this.met) { this.met = true; this.t = 0; this.barkN = 0; H.hud.note(a.alive ? _('{0} yaralı avı durdurdu: {1}, {2}', this.name, _(a.sp.name), U.m(Math.round(d))) : _('{0} avı buldu: {1}, {2}', this.name, _(a.sp.name), U.m(Math.round(d))), 5); H.tagged.add(a); }
    a.tagT = H.world.time; a.mx = a.x; a.mz = a.z; this.to = Math.atan2(a.x - this.x, a.z - this.z); this.barkT -= dt;
    if (a.alive || (a.state === 'dying' && d < 60)) { // it has caught up with the wounded one and pulls it down; round and round it, in and out, never still, until it is over
      if (a.alive && !H.fauna.mirror && !a.sp.bird) a.die = Math.min(a.die ?? 9, 0.7 + a.sp.h * 0.5); if (this.barkT <= 0) { this.barkT = 0.9 + Math.random() * 0.7; this.bark(0.9); }
      const g = Math.atan2(this.x - a.x, this.z - a.z); if (this.jam > 0.4) { this.turnS = -(this.turnS || 1); this.jam = 0; } const n = g + (this.turnS || 1) * 0.75, q = R * (0.86 + 0.20 * Math.sin(this.T * 1.9)), l = Math.sin(this.T * 0.83) > 0.55; w.alert = 1; w.hunch = 0.4; if (l) return; this.run(a.x + Math.sin(n) * q, a.z + Math.cos(n) * q, 0.9, 1.2, 3.4); w.lookYaw = cl(diff(this.yaw, g + Math.PI), -1.25, 1.25); return;
    }
    if (small) { this.be('fetch'); return; } if (this.barkT <= 0 && this.barkN < 3) { this.barkN++; this.barkT = 0.7 + Math.random() * 0.4; this.bark(0.85); } this.look(Math.atan2(H.pl.x - this.x, H.pl.z - this.z), this.t > 1); w.dog.wag = 0.9; if (this.t > 2.6) { this.be('guide'); this.best = 1e9; this.slack = 0; }
  }
  // it has found the body and leads its hunter there, a few steps ahead
  guide(dt, d, home) {
    const H = this.H, P = H.pl, a = this.bag, w = this.want, D = w.dog; if (!a || !H.fauna.list.includes(a)) { this.drop(); this.be('heel'); return; } if (a.claimed) { this.bag = null; a.kept = false; this.prize(a); if (this.state === 'guide') this.be('heel'); return; }
    const dx = a.x - P.x, dz = a.z - P.z, far = Math.hypot(dx, dz), g = Math.atan2(dx, dz), r = Math.min(Math.max(1, far - 1.5), 7 + Math.min(8, P.speed * 1.4)), x = P.x + Math.sin(g) * r, z = P.z + Math.cos(g) * r, e = Math.hypot(x - this.x, z - this.z); a.tagT = H.world.time; a.mx = a.x; a.mz = a.z;
    if (far < this.best - 3) { this.best = far; this.slack = 0; } else this.slack += dt; this.mv = this.mv ? e > 0.9 : e > 2.8;
    if (this.mv) { this.run(x, z, 0.9, 1.3, HOUND.vRun, P.speed * 0.9); D.wag = 0.4; if (this.speed < 4.2 && Math.sin(this.T * 0.7) > 0) w.graze = 0.55; this.idle = 0; } else { this.idle += dt; this.look(home, this.idle > 0.9); D.wag = 0.9; if (this.idle > 5) D.sit = 1; if (this.idle > 4 && this.T - this.told > 12) { this.told = this.T; this.bark(0.6, 1.08); } }
    if (this.slack > 55 && !H.co?.mode) { this.bag = null; a.kept = false; this.be('heel'); H.claim(a, true); } // nobody comes: it is fetched with help, for a share
  }
  // an animal attacks its hunter: it throws itself in between
  ward(a) { if (!Hound.kit || this.state === 'bring') return; this.drop(); this.herd = null; this.job = null; this.foe = a; this.be('guard'); }
  guard(dt) { const a = this.foe, P = this.H.pl; if (!a || !a.alive || a.state !== 'charge' || this.t > 25) { this.foe = null; this.be('heel'); return; } const dx = P.x - a.x, dz = P.z - a.z, l = Math.max(1, Math.hypot(dx, dz)), R = 2.6 + a.sp.h; this.run(a.x + (dx / l) * R, a.z + (dz / l) * R, 2.2, 0, HOUND.vRun); if (this.v < 1.5) this.to = Math.atan2(a.x - this.x, a.z - this.z); this.want.alert = 1; this.want.hunch = 0.5; this.barkT -= dt; if (this.barkT <= 0) { this.barkT = 0.45 + Math.random() * 0.4; this.bark(1, 0.95); } }
  // it smells danger before anybody sees it
  watch(dt) {
    this.growlT -= dt; if (this.growlT > 0 || this.state === 'guard') return; this.growlT = 0.7; const H = this.H, P = H.pl; for (const a of H.fauna.list) { if (!a.alive || !a.sp.fierce || a.far > 105 || H.tagged.has(a) || a.herd === this.herd || a.herd.growl > H.world.time - 90 || (a.sp.fierce.pack && a.sp.fierce.night && H.env.light > 0.35)) continue; a.herd.growl = H.world.time; H.snd.at('hirla', this.x, this.z, H.ear, { ref: 14, vol: 0.8 }); H.hud.note(_('{0} hırlıyor: {1} yönünde tehlikeli bir hayvan var', this.name, compassName(Math.atan2(a.x - P.x, a.z - P.z))), 4); return; }
  }
  // what its button says and how it looks
  get face() {
    const H = this.H, P = H.pl, st = this.state, far = (a) => { const d = Math.hypot(a.x - P.x, a.z - P.z); return U.m(d < 60 ? Math.round(d / 5) * 5 : Math.round(d / 10) * 10); }; if (st === 'seek') return [_('Arıyor'), 'act']; if (st === 'lead') { const a = this.quarry(); if (a) return [`${_(a.sp.name)}\n${far(a)}`, 'act']; } if (st === 'point') return [_('Avı gösteriyor'), 'act']; if ((st === 'track' || st === 'guide') && this.bag) return [this.met ? `${_(this.bag.sp.name)}\n${far(this.bag)}` : _('Kan izinde'), 'act']; if (st === 'fetch' || st === 'bring') return [_('Getiriyor'), 'act'];
    return [_('Köpeği gönder'), H.track ? 'hotk' : ''];
  }
  get leads() { return (this.state === 'lead' && !!this.path) || this.state === 'guide'; }
  // what the friends' phones are told: place, direction, speed, how it stands
  get news() { const w = this.want, D = w.dog; return [Math.round(this.x * 10), Math.round(this.z * 10), Math.round((this.yaw % TAU) * 100), Math.round(this.speed * 10), this.state === 'bring' && this.bag ? 5 : D.paw ? 2 : w.lie ? 3 : D.sit ? 1 : w.graze > 0.4 ? 4 : 0]; }
}

// the dog of a friend, as this phone is told
export class Guest extends Hound {
  follow(dt, n, at, W, eye, zoom) {
    if (!Hound.kit) return; const age = Math.min(0.6, (performance.now() - at) / 1000), x = n.x + Math.sin(n.yaw) * n.v * age, z = n.z + Math.cos(n.yaw) * n.v * age, far = Math.hypot(x - this.x, z - this.z); this.T += dt; if (!this.met || far > 30) { this.met = true; this.put(x, z, n.yaw, W); } else { const k = 1 - Math.exp(-dt * 8); this.x += (x - this.x) * k; this.z += (z - this.z) * k; this.yaw = turn(this.yaw, n.yaw, dt * 7); }
    const g = W.heightAt(this.x, this.z); this.swim = g < -SINK; this.y = this.swim ? -SINK : g; this.speed = n.v; this.rest(); const w = this.want, D = w.dog; w.speed = this.swim ? Math.max(2.6, n.v) : n.v; if (n.k === 1) { D.sit = 1; D.wag = 0.4; } else if (n.k === 2) { D.paw = 1; D.neck = POINT; D.tail = -0.85; } else if (n.k === 3) w.lie = 1; else if (n.k === 4) w.graze = 0.7; if (this.swim) this.afloat(); this.draw(dt, W, eye, zoom);
  }
}

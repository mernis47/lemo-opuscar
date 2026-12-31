// A rival played by this phone itself, for when nobody else is there. It sits behind the link the way another player's phone would, so the
// hunt treats it like any other hunter: the animals see, hear and smell it, it walks, hides, takes aim and misses, and it is paid for its own animals only.
import { V } from './net.js';
import { GUNS, GUN } from './guns.js';
import { clear, stepNoise } from './senses.js';
import { verdict } from './anatomy.js';
import { payout } from './economy.js';
import { _ } from './i18n.js';

export const BOT = 'bilgisayar';
const TAU = Math.PI * 2, now = () => performance.now(), cl = (x, a, b) => (x < a ? a : x > b ? b : x), r1 = (x) => Math.round(x * 10) / 10, rnd = Math.random;
const diff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// stands in the place of the real connection while the race lasts; the others only see that this player is busy hunting
export class BotLink {
  constructor(real, co, alone) { this.co = co; this.me = real?.me || 'ben'; this.dead = false; this.on = null; this.p = null; this.at = -1e9; this.real = null; this.bot = alone ? null : new Bot(this); /* alone: nobody but the clock */ if (real) this.wrap(real); }
  wrap(real) { this.real = real; real.on = () => {}; const o = {}; for (const k of 'gocidekwxapfjq') o[k] = null; real.set(o); }
  get ok() { return true; }
  list() { return this.p ? [{ id: BOT, by: '', p: this.p }] : []; }
  set(o) { if (!this.real || this.real.dead) return; const q = { s: 3, y: 'duel' }; for (const k of 'vnzb') if (k in o) q[k] = o[k]; this.real.set(q); }
  tick() { const t = now(); if (!this.bot || t - this.at < (this.co.live ? 95 : 600)) return; this.at = t; this.p = this.bot.news(t); this.on?.(); }
}

class Bot {
  constructor(L) { this.L = L; this.co = L.co; this.x = this.z = this.y = this.yaw = this.pitch = 0; this.v = 0; this.vx = this.vz = 0; this.stance = 0; this.aim = false; this.hp = 100; this.still = 0; this.b = 0; this.q = 0; this.ev = []; this.k = 0; this.placed = false; this.noise = 1.5; this.gun = GUN.mosin; this.round(); }
  round() { this.money = this.n = 0; this.mine = []; this.fly = null; this.a = null; this.do = 'pick'; this.t = 0.6 + rnd(); this.eyes = 0; this.view = 0; this.down = 0; this.hp = 100; this.shots = 0; this.turn = 0; }
  // 0 clumsy .. 1 sharp; it grows with every race it loses
  get skill() { return cl(this.co.app.save.s.stats.rival ?? 0.4, 0, 1); }
  say(t, ...d) { this.ev.push({ at: now(), d: [++this.q, t, ...d] }); }

  // everything another phone would tell about its hunter
  news(t) {
    const P = this.co.party, R = this.co.race; this.ev = this.ev.filter((e) => t - e.at < 2500); const f = this.stance | (this.aim ? 4 : 0) | (this.v > 3 ? 16 : 0) | (this.down > 0 ? 64 : 0), ours = R && R.k === this.k;
    return { v: V, n: _('Bilgisayar'), s: P.s === 3 && this.placed ? 3 : 2, g: P.id, o: [P.term, P.host], b: this.b = (this.b + 1) % 10000, k: [[P.me, P.q]], e: this.ev.map((e) => e.d), j: [this.k, this.money, this.n, ours && R.part === 3 ? (R.shown ? 3 : 2) : 0],
      p: this.placed ? [Math.round(this.x * 10), Math.round(this.z * 10), Math.round((this.yaw % TAU) * 1000), Math.round(this.pitch * 1000), f, Math.round(this.vx * 10), Math.round(this.vz * 10), Math.round(this.hp), Math.round(this.noise), 100, 100, Math.min(20, Math.floor(this.still)), this.gun.id] : null };
  }
  hurt(d) { if (this.down > 0) return; this.hp -= d; if (this.hp <= 0) { this.hp = 0; this.down = 16; this.do = 'pick'; this.aim = false; this.say('down'); } }

  step(dt) {
    const C = this.co, H = C.hunt, W = H.world, P = C.party, D = P.d, R = C.race; if (!W || !H.fauna) return;
    if (D && D.k !== this.k) { const q = D.s.find((e) => e[0] === BOT); if (q) { this.k = D.k; this.round(); this.x = q[1]; this.z = q[2]; this.yaw = q[3]; this.placed = true; this.stance = 1; const own = GUN[C.app.save.s.gun] || GUN.mosin, near = GUNS.filter((g) => g.price <= own.price * 1.15 + 500 && g.price >= own.price * 0.5 - 500); this.gun = near[Math.floor(rnd() * near.length)] || own; } }
    if (!this.placed) return; this.y = W.heightAt(this.x, this.z); this.bullet(dt, H); this.collect(dt);
    if (this.down > 0) { this.down -= dt; this.v = this.vx = this.vz = 0; if (this.down <= 0) this.hp = 100; return; } if (this.hp < 100) this.hp = Math.min(100, this.hp + dt * 0.6);
    let go = 0, to = this.yaw; if (R?.open) [go, to] = this.think(dt, H); this.move(dt, W, go, to);
  }

  // what to do now: [speed, direction]
  think(dt, H) {
    const F = H.fauna, L = H.world.land, w = H.world.weather, s = this.skill, a = this.a; this.t -= dt; this.eyes -= dt; this.bolt = Math.max(0, (this.bolt || 0) - dt);
    if (this.do === 'pick') {
      this.aim = false; if (this.t > 0) return [0, this.yaw]; let b = null, bs = -1e9; for (const h of F.herds) { if (h.sp.bird) continue; let m = 1e9, one = null, n = 0; for (const q of h.all) { if (!q.alive) continue; n++; const d = Math.hypot(q.x - this.x, q.z - this.z); if (d < m) { m = d; one = q; } } if (!one || m > 1500) continue; const v = Math.min(1.2, h.sp.pay / 7000) + Math.min(5, n) * 0.06 - m * 0.0013 - (h.sp.fierce ? 0.3 : 0) - (h.alarm ? 0.35 : 0) + rnd() * 0.5; if (v > bs) { bs = v; b = one; } }
      if (!b) { this.t = 2; return [1.6, this.yaw]; } this.a = b; this.do = 'go'; this.t = 170; this.spot = null; this.blind = 0; this.since = 0; this.side = rnd() < 0.5 ? -1 : 1; this.shots = 0; this.reach = 95 + 95 * s + rnd() * 35;
    }
    if (!a || !a.alive || a.claimed) { this.do = 'pick'; this.t = 0.8 + rnd() * (3 - 2 * s); this.aim = false; return [0, this.yaw]; }
    const dx = a.x - this.x, dz = a.z - this.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz), fled = a.state === 'flee' || a.state === 'charge';
    if (this.eyes <= 0) { this.eyes = 0.3; this.view = d < 420 ? clear(L, a.x, a.y + a.sp.h * a.scale * 0.8, a.z, this.x, this.y + (this.stance ? 1.05 : 1.6), this.z, (x, z) => H.world.heightAt(x, z)) : 0; }
    if (this.do === 'aim') {
      this.stance = 1; if (this.view < 0.12 || d > this.reach * 1.7) { this.aim = false; this.do = 'go'; this.t = 90; return [0, to]; } this.aim = true; this.yaw += diff(this.yaw, to) * (1 - Math.exp(-dt * 6)); this.pitch = Math.atan2(a.y + a.sp.h * a.scale * 0.7 - this.y - 1.05, d);
      if (this.t <= 0 && this.bolt <= 0 && !this.fly) { this.shoot(a, d); this.shots++; if (this.shots > 2 + s * 2) { this.do = 'pick'; this.t = 3; } else this.t = 1.7 - s * 0.7 + rnd(); } return [0, this.yaw];
    }
    // on the way: quickly while far off, bent low when close, and round to the lee side when the wind would give it away
    if (this.t <= 0 || d > 1700 || (fled && d > 380)) { this.do = 'pick'; this.t = 1; return [0, this.yaw]; } this.aim = false; this.pitch *= 0.95; this.since += dt;
    const reach = this.reach + cl((this.since - 45) * (0.35 + 0.4 * s), 0, 80); // after a long stalk a longer shot will do
    if (d < reach && this.view > 0.28 && (!fled || (s > 0.35 && a.speed < 9))) { this.do = 'aim'; this.t = (fled ? 1.2 : 3.9) - 2.1 * s + rnd() * 1.4; return [0, to]; }
    // near enough but nothing to be seen: a rise or a bush is in the way, so look for a better place close by instead of stumbling into the herd
    this.blind = d < reach && this.view < 0.2 && !fled ? this.blind + dt : 0;
    if (!this.spot && this.blind > 3 - 2 * s) { this.blind = 0; let bs = 1e9; for (let i = 0; i < 14; i++) { const g = to + (i - 6.5) * 0.36, r = 10 + 13 * (i % 3), x = this.x + Math.sin(g) * r, z = this.z + Math.cos(g) * r, y = H.world.heightAt(x, z); if (y < 0.1 || Math.hypot(a.x - x, a.z - z) < 55) continue; const v = clear(L, a.x, a.y + a.sp.h * a.scale * 0.8, a.z, x, y + 1.05, z, (X, Z) => H.world.heightAt(X, Z)), c = r - Math.min(0.7, v) * 90; if (v > 0.3 && c < bs) { bs = c; this.spot = { x, z, t: r / 1.3 + 4 }; } } }
    if (this.spot) { const q = this.spot, sx = q.x - this.x, sz = q.z - this.z; if ((q.t -= dt) <= 0 || Math.hypot(sx, sz) < 1.5 || fled) this.spot = null; else { this.stance = 1; return [a.aware > 0.6 ? 0.8 : 1.35, Math.atan2(sx, sz)]; } }
    // the way it would be seen, upright and moving, from here; a wary herd makes a good hunter stop for a moment
    const smell = (dx * w.wx + dz * w.wz) / (d || 1), bend = !fled && d < 420 && smell > 0.55 && d > 60 ? this.side * 0.95 : 0, seen = Math.max(this.reach + 55, Math.min(400, a.sp.eye * (0.9 + 0.35 * s))); this.run = ((this.run || 0) + dt) % 13; const hid = this.view < 0.02 && d > 150 && a.aware < 0.3; /* out of sight there is no need to creep */ this.stance = d < seen && !fled && !hid ? 1 : 0; this.wait = Math.max(0, (this.wait || 0) - dt); if (this.stance && this.wait <= 0 && a.aware > 0.55 && a.state !== 'flee' && rnd() < dt * (0.3 + 1.5 * s)) this.wait = 3 + 4 * s;
    return [this.wait > 0 && this.stance ? 0 : this.stance ? (d > 130 && a.aware < 0.3 ? 1.9 : 1.3) : d > seen + 90 || (hid && d > 270) ? (this.run < 7 + 5 * s ? 4.7 + 1.3 * s : 2.3) : hid || fled ? 2.9 : 2.2, to + bend];
  }

  // walk there on dry ground, round trees and rocks
  move(dt, W, go, to) {
    if (go > 0) {
      if ((this.wayT = (this.wayT || 0) - dt) <= 0) { this.wayT = 0.35; const y0 = this.y; let best = 0, bs = 1e9; for (const k of [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.8, -1.8]) { let c = Math.abs(k) + Math.abs(k - this.turn) * 0.25; for (const q of [5, 14, 30]) { const h = W.heightAt(this.x + Math.sin(to + k) * q, this.z + Math.cos(to + k) * q); if (h < -0.7) c += 6; else if (h < 0) c += 1.2; c += Math.max(0, Math.abs(h - y0) / q - 0.75) * 5; } if (c < bs) { bs = c; best = k; } } this.turn = best; }
      this.yaw += diff(this.yaw, to + this.turn) * (1 - Math.exp(-dt * 3.5));
    }
    this.v += (go - this.v) * (1 - Math.exp(-dt * 5)); if (this.v < 0.05) this.v = 0; this.vx = Math.sin(this.yaw) * this.v; this.vz = Math.cos(this.yaw) * this.v; let x = this.x + this.vx * dt, z = this.z + this.vz * dt;
    W.plants.near(x, z, 2.2, (T, i, tx, tz) => { if (T[i + 5] === 7) return; const r = 0.4 + T[i + 3] * 0.16, d = Math.hypot(tx, tz); if (d < r) { const q = (r - d) / Math.max(d, 1e-3); x -= tx * q; z -= tz * q; } }); this.x = x; this.z = z; this.still = this.v < 0.08 ? this.still + dt : 0; this.noise = stepNoise(this.v, this.stance, { crunch: 1, boots: this.skill > 0.6 });
  }

  // ---- shooting: whether a round finds its mark depends on distance, on how fast the animal moves and on the hunter
  shoot(a, d) {
    const s = this.skill, g = this.gun, run = a.speed > 2.5 ? 0.28 + 0.27 * s : a.speed > 0.6 ? 0.72 : 1, p = cl((0.95 - d * (0.0020 - 0.0011 * s)) * run * (0.72 + 0.26 * s), 0.05, 0.94); this.bolt = 3 - 1.1 * s; this.say('shot', r1(this.x), r1(this.z), +(this.yaw % TAU).toFixed(2), +this.pitch.toFixed(2), g.id, 0); this.fly = { t: d / (g.v0 * 0.86), a, d, hit: rnd() < p };
  }
  bullet(dt, H) {
    const b = this.fly; if (!b || (b.t -= dt) > 0) return; this.fly = null; const a = b.a, s = this.skill; if (!a.alive || !b.hit) { const x = a.x + (rnd() - 0.5) * 5, z = a.z + (rnd() - 0.5) * 5; this.say('crack', r1(x), r1(Math.max(0, H.world.heightAt(x, z))), r1(z), H.world.snowAt(x, z) > 0.5 ? 2 : 3, 1); return; }
    const good = rnd() < 0.5 + 0.38 * s, k = good ? (rnd() < 0.74 ? 'lung' : 'heart') : ['liver', 'guts', 'leg', 'flesh', 'neck', 'spine'][Math.floor(rnd() * 6)], v = verdict({ organs: k === 'leg' || k === 'flesh' ? {} : { [k]: 0.4 + rnd() * 0.5 }, legHit: k === 'leg' ? Math.floor(rnd() * 4) : -1 }, this.gun.energy * Math.max(0.3, 1 - b.d / 1900), a.sp, this.gun);
    this.say('hit', a.herd.key, a.i, v.part, v.die === null ? -1 : Math.round(v.die * 10), v.drop ? 1 : 0, v.limp, Math.round(Math.min(4, v.force) * 100), Math.round(v.pelt * 100), Math.round(a.x), Math.round(a.z)); if (!this.mine.some((m) => m.a === a)) this.mine.push({ a, d: b.d, unseen: a.aware < 0.35, t: 0 });
  }
  // walks up to what has fallen and takes it
  collect(dt) {
    for (const m of this.mine) { const a = m.a; if (m.done || a.alive) continue; if (a.claimed || (a.killer && a.killer !== BOT)) { m.done = true; continue; } m.t += dt; if (m.t < 3.2 + Math.min(9, Math.hypot(a.x - this.x, a.z - this.z) * 0.02)) continue; m.done = true;
      const o = { dist: m.d, part: a.part || 'flesh', shots: Math.max(1, a.hits.length), pelt: a.pelt ?? 1, unseen: m.unseen, dog: false, level: this.co.set.level }, r = payout(a, o, { perks: { deal: 0 } }); this.money += r.total; this.n++; this.say('claim', a.herd.key, a.i, Math.round(m.d), o.part, o.shots, Math.round(o.pelt * 100), m.unseen ? 1 : 0, 0); if (this.do !== 'aim') { this.do = 'pick'; this.t = 1; } }
    this.mine = this.mine.filter((m) => !m.done);
  }
}

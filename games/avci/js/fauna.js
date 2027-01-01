// The animals of the land: where herds live, what they do through the day, how they notice, flee, fight and fall.
import * as THREE from '../lib/three.module.js';
import { SPECIES, IDS, midWeight, medalOf } from './species.js';
import { Hide, Beast } from './beast.js';
import { rigDef } from './rigdef.js';
import { hornGeo } from './horns.js';
import { sense, clear } from './senses.js';
import { mulberry, hash2 } from './noise.js';
import { TREE_LINE } from './land.js';
import { Bird, BirdKit } from './bird.js';
import { packBeasts, openBeasts } from './net.js';

const CELL = 512, REACH = 3; // cells around the hunter that are alive
const RARE = { tavsan: 1.2, sulun: 0.8, ordek: 0.9, kaz: 0.6, tilki: 0.75, cakal: 0.5, karaca: 1.3, kurt: 0.42, keci: 1.5, alageyik: 0.9, domuz: 1.0, ren: 1.0, geyik: 1.0, ayi: 0.36, misk: 0.6, sigin: 0.55, bizon: 0.36 };
const WADE = [10, 24, 45, 78, 120], WADE_K = [1.2, 1.0, 0.8, 0.45, 0.25]; // how far ahead a fleeing animal looks for water, and how much it minds it
const clock = () => performance.now() / 1000;
// how two of a kind fight: antlers locked, head on at a run, with tusks, with teeth, upright with the fore feet; how near they stand, how far they back off before they run
const ROW = { tavsan: 'box', tilki: 'snap', cakal: 'snap', kurt: 'snap', ayi: 'snap', karaca: 'lock', keci: 'butt', alageyik: 'lock', domuz: 'tusk', ren: 'lock', geyik: 'lock', misk: 'butt', sigin: 'lock', bizon: 'butt' }, NEAR = { lock: 1, butt: 1.02, tusk: 0.94, snap: 0.98, box: 0.72 }, RUNUP = { misk: 11, bizon: 7, keci: 3.4 };
const row = (a, b) => { const k = ROW[a.sp.id] || 'box'; return a.sp.horn && !(a.rack > 0.05 && b.rack > 0.05) ? 'box' : k; };
// whom the hunters among the animals run after
const RAID = { kurt: ['karaca', 'alageyik', 'geyik', 'ren', 'keci', 'sigin'], cakal: ['tavsan', 'karaca'], tilki: ['tavsan'] };
// small things an animal does while it feeds, stands, rests, watches somebody or is hurt: [what, how often, seconds], then the pause between two of them
const FUSS = {
  feed: { L: [['glance', 5, 2.8], ['shake', 1.1, 0.8], ['scratch', 0.8, 1.8], ['lick', 0.9, 2], ['stamp', 0.6, 0.7]], p: [2, 6] },
  stand: { L: [['glance', 5, 2], ['shake', 1.2, 0.8], ['scratch', 1, 1.8], ['lick', 1.3, 2], ['stamp', 0.6, 0.7]], p: [0.4, 2] },
  bed: { L: [['glance', 4, 2.4], ['nap', 1.6, 5], ['lick', 1.1, 2.4], ['shake', 0.5, 0.8]], p: [1.5, 5] },
  look: { L: [['bob', 2.2, 1.7], ['stamp', 2.4, 0.8], ['glance', 1.2, 0.9], ['step', 1.8, 1], ['shake', 0.3, 0.7]], p: [0.5, 1.9] },
  hurt: { L: [['lick', 3, 2.4], ['bob', 1.4, 1.8], ['shake', 0.6, 0.8], ['step', 1.4, 1.2], ['stamp', 0.6, 0.8]], p: [0.4, 1.6] }
};
for (const k in FUSS) FUSS[k].sum = FUSS[k].L.reduce((s, q) => s + q[1], 0);
const TAU = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t;
const turn = (a, b, m) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + cl(d, -m, m); };
const ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const diff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

let nextId = 1;

class Animal {
  constructor(F, herd, i, rnd) {
    this.F = F; this.herd = herd; this.sp = herd.sp; this.i = i; this.id = nextId++; const s = this.sp;
    const lead = i === 0, rival = this.rival = herd.rut && herd.n > 2 && i === herd.n - 1; this.male = s.f[0] === 0 ? true : lead ? rnd() < 0.8 || herd.rut : rnd() > s.f[0] || rival;
    // most animals are middling, a few are giants
    const g = Math.pow(rnd(), lead ? 1.0 : 1.5), top = Math.pow(rnd(), 9) * 0.35; this.grow = cl(g * 0.9 + top, herd.rut && (lead || rival) ? 0.42 : 0, 1);
    this.weight = mix(s.w[0], s.w[1], this.grow) * (this.male ? 1 : s.f[1]) * (0.97 + rnd() * 0.06); this.weight = cl(this.weight, s.w[0] * (this.male ? 1 : s.f[1]) * 0.98, s.w[1]);
    this.rack = s.horn && (this.male || s.horn.both) ? cl(this.grow * 0.72 + rnd() * 0.34, 0, 1) * (this.male ? 1 : 0.6) : 0;
    this.score = s.horn ? (this.male ? this.grow * 0.45 + this.rack * 0.55 : this.grow * 0.42) : this.grow * (this.male ? 1 : 0.85);
    this.scale = Math.cbrt(this.weight / mix(s.w[0], s.w[1], 0.62));
    this.bold = rnd(); this.seed = rnd(); this.nervy = 0.85 + rnd() * 0.3; this.tint = 0.92 + rnd() * 0.16;
    const a = rnd() * TAU, r = (rival ? 34 : 3) + rnd() * (4 + herd.n * 1.6); this.ox = Math.cos(a) * r; this.oz = Math.sin(a) * r; this.dry();
    this.x = herd.x + this.ox; this.z = herd.z + this.oz; this.y = F.W.heightAt(this.x, this.z); this.yaw = rnd() * TAU; this.speed = 0;
    this.state = 'graze'; this.t = rnd() * 6; this.aware = 0; this.why = null; this.sense = { eye: 0, ear: 0, nose: 0 }; this.next = rnd() * 0.4; this.tx = this.x; this.tz = this.z;
    this.hurt = 0; this.die = null; this.limp = -1; this.deadT = 0; this.fall = 0; this.roll = rnd() < 0.5 ? 1 : -1; this.bled = 0; this.heat = 0.95; this.body = null; this.seen = 0; this.want = { speed: 0, graze: 0, alert: 0, lie: 0, dead: 0, roll: this.roll, lookYaw: 0, lookPitch: 0, bend: 0, limp: -1, seed: this.seed, foot: [0, 0, 0, 0], hunch: 0 };
    this.fleeYaw = 0; this.fleeLeft = 0; this.hits = []; this.lastFoot = 0; this.pitch = 0; this.rollG = 0; this.far = 1e9;
    if (s.bird) { this.alt = 0; this.vy = 0; this.flap = rnd() * 9; }
  }
  get alive() { return this.state !== 'dead' && this.state !== 'dying'; }
  get length() { return this.F.kit(this.sp.id)?.head?.size[2] * this.scale || this.sp.h; }

  say(state, t = 0) { this.state = state; this.t = t; }
  // its place in the herd stays on dry land
  dry() { if (this.sp.bird || this.sp.swims) return; const L = this.F.W.land, h = this.herd; for (let k = 0; k < 5 && L.height(h.x + this.ox, h.z + this.oz) < 0.1; k++) { this.ox *= 0.5; this.oz *= 0.5; } }

  // the hunter is noticed, or trouble spreads through the herd
  spook(why, x, z, now = false) {
    if (!this.alive) return; this.why = why; this.aware = Math.max(this.aware, 1); this.herd.px = x; this.herd.pz = z;
    if (this.state === 'flee' || this.state === 'charge' || this.state === 'fly') { this.fleeLeft = Math.max(this.fleeLeft, this.sapped ? 15 : 60); return; }
    this.fear = now ? 0 : 0.15 + this.seed * 0.9; if (now) this.run();
    else if (this.state !== 'startle') { this.state = 'startle'; this.t = this.fear; }
  }
  run() {
    const s = this.sp, h = this.herd; if (s.bird) { this.takeOff(); return; }
    this.state = 'flee'; this.t = 0; this.fleeLeft = this.sapped ? 25 + Math.random() * 25 : mix(s.flee[0], s.flee[1], Math.random()); this.pickWay();
    if (!h.alarm) { h.alarm = true; h.alarmT = 0; for (const o of h.all) if (o !== this && o.alive && Math.hypot(o.x - this.x, o.z - this.z) < 140) o.spook(o.why || 'herd', h.px, h.pz); if (this.F.on.flee) this.F.on.flee(h, this); }
  }
  // best way out: away from the danger, into cover, not up a wall; along the shore, into the lake only when cornered; the herd keeps together
  pickWay() {
    const F = this.F, L = F.W.land, h = this.herd, ax = this.x - h.px, az = this.z - h.pz, away = Math.atan2(ax, az); let best = -1e9, by = away;
    for (let k = -6; k <= 6; k++) {
      const y = away + k * 0.33 + (this.seed - 0.5) * 0.1, dx = Math.sin(y), dz = Math.cos(y); let c = Math.cos(k * 0.33) * 1.6 - (k > 4 || k < -4 ? 0.8 : 0);
      const h0 = this.y, x1 = this.x + dx * 45, z1 = this.z + dz * 45, h1 = L.height(x1, z1), h2 = L.height(this.x + dx * 120, this.z + dz * 120), sl = Math.abs(h1 - h0) / 45;
      if (this.sp.swims) { if (h1 < 0.2) c -= 0.2; } else for (let i = 0; i < 5; i++) { const q = WADE[i], g = i === 2 ? h1 : i === 4 ? h2 : L.height(this.x + dx * q, this.z + dz * q); if (g < 0.1) c -= WADE_K[i] * (g < -0.8 ? 1 : 0.6); } if (sl > 0.75) c -= (sl - 0.75) * (this.sp.id === 'keci' ? 0.5 : 4); c += L.forest(this.x + dx * 120, this.z + dz * 120, h2, 0.2) * (this.hits?.length ? -0.2 : 0.8); if (this.sp.id === 'keci') c += (h2 - h0) * 0.01;
      if (h.fy !== undefined) c += Math.cos(diff(h.fy, y)) * 0.9; if (c > best) { best = c; by = y; }
    }
    this.fleeYaw = by; if (h.fy === undefined || this === h.lead) h.fy = by;
  }

  takeOff() { const h = this.herd; if (this.state === 'fly') return; this.state = 'fly'; this.t = 0; const a = Math.atan2(this.x - h.px, this.z - h.pz); this.fleeYaw = a + (this.seed - 0.5) * 0.9; this.vy = 4.5; this.goalAlt = this.sp.id === 'sulun' ? 9 + this.seed * 8 : 26 + this.seed * 26; this.fleeLeft = mix(this.sp.flee[0], this.sp.flee[1], Math.random()); if (!h.alarm) { h.alarm = true; h.alarmT = 0; for (const o of h.all) if (o !== this && o.alive) { o.why = this.why; o.state = 'startle'; o.t = 0.05 + o.seed * 0.7; } if (this.F.on.flee) this.F.on.flee(h, this); } }

  // driven by a voice: trots ahead of it, then stops and listens
  push(x, z, far) {
    const h = this.herd; if (!this.alive || this.state === 'flee' || this.state === 'charge' || this.state === 'fly') return; h.px = x; h.pz = z; if (this.sp.bird) { this.spook('herd', x, z); return; }
    this.why = 'herd'; this.aware = Math.max(this.aware, 0.72); this.calm = 0; this.lure = null; this.fleeLeft = far * (0.9 + this.seed * 0.2); this.state = 'push'; this.t = 0; this.way = 0.6 + this.seed; this.pickWay();
  }

  // take a bullet. v: verdict of anatomy.js; by: the hunter who fired, if it was somebody else
  shot(v, hit, x, z, by = null) {
    if (!this.alive) { if (this.state === 'dying') { this.agony = Math.min(this.agony || 0, 0.35); this.jolt = 1; } return; } // a bullet into one that lies ends it
    // nobody is hit and goes on standing: it runs for some seconds, then it is down. A second bullet brings it down where it is
    this.jolt = 1; this.act = null; if (v.part === 'guts' || v.part === 'liver') this.gut = 2.4;
    this.hits.push({ part: v.part, x, z }); this.pelt = Math.min(this.pelt ?? 1, v.pelt); this.hurt += v.force; this.herd.px = x; this.herd.pz = z;
    if (v.limp >= 0) this.limp = v.limp;
    const end = v.die ?? 13, again = this.hits.length > 1 && !v.blow; this.part = this.die === null || end < this.die ? v.part : this.part; this.killer = by || 'me'; this.die = this.die === null ? end : Math.min(this.die, end); if (again && v.force < 0.5) this.die = Math.min(this.die, 2);
    if (v.drop || this.die === 0 || (again && v.force >= 0.5)) { this.fell(v.part === 'brain' || v.part === 'spine' || v.part === 'neck' || this.sp.bird ? 0.55 : 0.85); return; }
    this.aware = 1; this.why = 'shot'; if (this.F.mirror && this.net) return; this.prey = by && this.F.hunters.find((T) => T.id === by) || null; const f = this.sp.fierce, d = Math.hypot(this.x - x, this.z - z);
    if (this.state !== 'flee') { this.state = 'flee'; this.t = 0; this.pickWay(); } this.fleeLeft = 900; this.speed = Math.max(this.speed, this.sp.vWalk * 2);
    if (f && d < 170 && Math.random() < f.hurt * (this.die !== null && this.die < 6 ? 0.4 : 1) * this.F.level.rate) { this.state = 'charge'; this.t = 0; this.tries = 0; if (this.F.on.charge) this.F.on.charge(this); }
  }
  // in the rut: head back, a long roar that carries far
  roar() { if (!this.alive) return; this.state = 'roar'; this.t = 2.3 + this.seed * 0.9; if (this.F.on.roar) this.F.on.roar(this); }
  // down. Only a hit in the brain ends it at once; otherwise it writhes on the ground for a while, tries to get up and falls back. mute: it lay there before
  fell(time, mute) {
    if (!this.alive) return; const p = this.part, r = Math.random(), s = this.sp, back = p === 'spine' || p === 'neck'; this.state = 'dying'; this.t = 0; this.fallTime = time; this.deadAt = null; this.act = null; this.gut = 0;
    this.agony = this.ag = s.bird ? 0.8 + r * 1.1 : p === 'brain' ? 0.9 : p === 'heart' ? 3.4 + r * 1.4 : back ? 4.6 + r * 2 : p === 'lung' ? 5.6 + r * 2 : p === 'liver' ? 7 + r * 2.4 : 8.4 + r * 3; this.power = p === 'brain' ? 0.4 : 1;
    this.rise = p === 'brain' || s.bird ? 0 : back ? 0.24 : p === 'heart' ? 0.36 : 0.5; this.upT = 0.7 + r * 0.6; this.up1 = null; this.kickT = 0; this.lain = this.pool = 0; this.hold = false; this.want.down = 0;
    let T = null, m = 1e9; for (const H of this.F.hunters) { const d = Math.hypot(H.x - this.x, H.z - this.z); if (d < m) { m = d; T = H; } } if (T && m > 0.5 && !s.bird) this.want.roll = this.roll = (T.x - this.x) * Math.cos(this.yaw) - (T.z - this.z) * Math.sin(this.yaw) >= 0 ? 1 : -1; // its legs towards the hunter: the struggle is seen
    if (!mute && this.F.on.fall) this.F.on.fall(this);
  }

  // ------------------------------------------------------------------ every frame
  think(dt, H, env) {
    const s = this.sp, h = this.herd, F = this.F; this.far = Math.hypot(H.x - this.x, H.z - this.z);
    if (this.jolt > 0) { this.jolt = Math.max(0, this.jolt - dt / 0.5); this.want.flinch = Math.sin(Math.PI * (1 - this.jolt)) * (this.state === 'dying' ? 0.5 : 1); }
    if (!this.alive) return;
    // wounds
    if (this.die !== null) { this.die -= dt; if (this.die <= 0) { this.fell(1.0); return; } }
    if (F.mirror && this.net && this.follow(dt, env)) return;
    // senses, a few times a second; of several hunters the one it notices most counts
    this.next -= dt; let near = 1e9; if (this.next <= 0) for (const T of F.hunters) if (T.alive) near = Math.min(near, Math.hypot(T.x - this.x, T.z - this.z));
    if (this.next <= 0 && near < 1e9) {
      const step = near < 500 ? 0.26 : 0.6; this.next = step * (0.8 + this.seed * 0.4);
      const q = this.pe || (this.pe = {}); let r = null, got = -1, T = null, d = 0;
      q.x = this.x; q.z = this.z; q.yaw = this.yaw + (this.want.lookYaw || 0); q.headDown = this.state === 'graze' || this.state === 'bed';
      for (const K of F.hunters) {
        if (!K.alive || (F.mirror && K !== H)) continue; const e = Math.hypot(K.x - this.x, K.z - this.z); let through = 0; if (e < Math.max(s.eye * 1.9, 120)) through = clear(F.W.land, this.x, this.y + s.h * 1.1 * this.scale, this.z, K.x, K.y + K.tall * 0.8, K.z, (x, z) => F.W.heightAt(x, z));
        const o = sense(K, q, s, env, F.level.k * this.nervy, through); let g = (o.eye * 0.55 + o.ear * 0.62 + o.nose * 0.75) * F.level.rate; if (K === H) { this.sense = o; this.through = through; } if (this.state === 'duel' || this.state === 'roar') g *= 0.4; if (g > got) { got = g; r = o; T = K; d = e; }
      }
      const was = this.aware;
      if (F.mirror || !T) got = -1; // the leader's phone keeps count
      else if (got > 0.02) { this.aware = Math.min(1.2, this.aware + got * step * (this.aware > 0.5 ? 1.15 : 0.85)); this.why = r.nose > r.eye && r.nose > r.ear ? 'nose' : r.ear > r.eye ? 'ear' : 'eye'; this.who = T; h.px = T.x; h.pz = T.z; this.calm = 0; }
      else { this.calm = (this.calm || 0) + step; this.aware = Math.max(0, this.aware - step * (this.calm > 3 ? 0.055 : 0.02)); }
      if (this.aware > 0.62 && was <= 0.62) for (const o of h.all) if (o !== this && o.alive) o.aware = Math.max(o.aware, 0.42 + o.seed * 0.1);
      const f = s.fierce, busy = this.state === 'flee' || this.state === 'charge' || this.state === 'fly';
      if (!busy && this.aware >= 1 && T && !F.mirror) {
        const pack = f && f.pack ? h.all.filter((o) => o.alive).length >= f.pack : true, dark = env.light < 0.35, near = f ? f.near * F.level.k * (f.night && dark ? 2.4 : 1) : 0;
        if (f && pack && d < near && (dark || !f.night || d < 18) && this.bold > 0.25) { this.state = 'charge'; this.t = 0; this.tries = 0; this.prey = T; if (F.on.charge) F.on.charge(this); if (f.pack) for (const o of h.all) if (o !== this && o.alive && Math.hypot(o.x - T.x, o.z - T.z) < 90) { o.state = 'charge'; o.tries = 0; o.aware = 1; o.prey = T; } }
        else this.spook(this.why, T.x, T.z, true);
      }
    }
    if (s.bird) { this.birdLife(dt, H, env); return; }
    this.life(dt, H, env);
  }

  life(dt, H, env) {
    const s = this.sp, h = this.herd, F = this.F, w = this.want; let v = 0, goYaw = this.yaw, rate = 1.6; this.t -= dt;
    const look = this.aware > (this.lure && h.rut ? 0.55 : 0.28); w.weak = w.rear = w.shake = w.scratch = w.stamp = w.low = 0; w.graze = 0; w.lie = 0; w.alert = 0; w.roar = 0; w.duel = 0; w.lookYaw = 0; w.lookPitch = 0;
    switch (this.state) {
      case 'startle': w.alert = 1; if (this.t <= 0) this.run(); break;
      case 'roar': w.roar = 1; if (this.t <= 0 || this.aware > 0.6) { this.state = 'stand'; this.t = 1.6; } break;
      case 'duel': if (h.duel && (h.duel.a === this || h.duel.b === this) && this.joust(dt)) return; if (!h.duel || (h.duel.a !== this && h.duel.b !== this)) { this.state = 'stand'; this.t = 2; w.alert = 0.4; break; } v = this.gv; goYaw = this.gy; w.alert = 1; break;
      case 'graze': case 'stand': case 'walk': case 'bed': case 'look': {
        if (look && this.state !== 'look') { this.state = 'look'; this.t = 3 + this.seed * 4; }
        if (this.state === 'look') {
          // head up, staring at the place the trouble came from
          w.alert = 1; const to = Math.atan2(h.px - this.x, h.pz - this.z), a = diff(this.yaw, to); w.lookYaw = cl(a, -1.25, 1.25); if (Math.abs(a) > 1.3) goYaw = to; rate = 1.1;
          const A = this.fuss(dt, 'look'); if (A?.k === 'step') { v = s.vWalk * 0.9; goYaw = A.y; } else if (A?.k === 'dash') { v = s.vTrot * 0.9; goYaw = A.y; rate = 2.4; }
          if (this.aware > 0.75 && s.fierce && s.id !== 'kurt') w.hunch = 0.5; if (!look && this.t <= 0) { w.hunch = 0; this.state = h.mode === 'bed' ? 'bed' : 'graze'; this.t = 4 + Math.random() * 6; } break;
        }
        const tx = h.x + this.ox, tz = h.z + this.oz, far = Math.hypot(tx - this.x, tz - this.z);
        if (this.lure) { const L = this.lure, q = Math.hypot(L.x - this.x, L.z - this.z); L.t -= dt; if (L.hot) { L.rT -= dt; if (L.rT <= 0) { L.rT = 9 + Math.random() * 9; this.roar(); break; } } if (q < L.stop || L.t <= 0) { this.lure = null; this.state = 'look'; this.t = 5; h.px = L.x; h.pz = L.z; this.aware = Math.max(this.aware, 0.2); } else { v = q > (L.hot ? 90 : 160) ? s.vTrot * (L.hot ? 1 : 0.8) : s.vWalk; goYaw = Math.atan2(L.x - this.x, L.z - this.z); w.alert = 0.6; break; } }
        if (far > (h.moving ? 5 : 14) || (this.state === 'walk' && far > 2.5)) { this.state = 'walk'; v = far > 60 ? s.vTrot * 0.75 : s.vWalk * (0.85 + this.seed * 0.3); goYaw = Math.atan2(tx - this.x, tz - this.z); }
        else if (h.mode === 'bed' && !h.moving && !this.rises(dt)) { this.state = 'bed'; w.lie = 1; this.fuss(dt, 'bed'); }
        else {
          if (this.t <= 0) { const q = Math.random(); this.state = s.hunter ? (q < 0.45 ? 'stand' : q < 0.82 ? 'graze' : 'step') : q < 0.66 ? 'graze' : q < 0.80 ? 'stand' : 'step'; this.t = this.state === 'graze' ? 4 + Math.random() * 7 : 1.6 + Math.random() * 2.6; if (this.state === 'step') { this.state = 'graze'; const a = Math.random() * TAU, r = (this.rival ? 34 : 3) + Math.random() * (4 + h.n * 1.6); this.ox = Math.cos(a) * r; this.oz = Math.sin(a) * r; } this.dry(); }
          if (this.state === 'walk' || this.state === 'bed') { this.state = 'graze'; this.t = 4 + Math.random() * 6; }
          // a few steps, a few bites, head up: hunters among the animals follow their nose
          const eats = this.state === 'graze'; if (eats) w.graze = s.hunter ? 0.72 : 1; else w.alert = 0.25; const A = this.fuss(dt, eats ? 'feed' : 'stand');
          this.amb = (this.amb ?? this.seed * 4) - dt; if (this.amb <= 0) { this.am = !this.am; this.amb = this.am ? 1.2 + Math.random() * 2.2 : 1.2 + Math.random() * (s.hunter ? 1.6 : 3.4); if (this.am) this.ay = this.roam(); }
          if (this.am && !A && (eats || s.hunter)) { v = s.vWalk * (s.hunter ? 0.85 : 0.40); goYaw = this.ay; rate = s.hunter ? 1.8 : 0.9; }
        }
        break;
      }
      case 'flee': {
        this.t += 0; const hurtSlow = this.die !== null ? cl(0.45 + this.die * 0.05, 0.45, 1) : 1, lim = this.limp >= 0 ? 0.55 : 1;
        this.fleeLeft -= this.speed * dt; this.way = (this.way || 0) - dt; if (this.way <= 0) { this.way = 1.1 + this.seed * 0.5; if (this !== h.lead && h.lead?.alive && h.lead.state === 'flee' && Math.hypot(h.lead.x - this.x, h.lead.z - this.z) < 90) { h.fy = h.lead.fleeYaw; } this.pickWay(); }
        const tired = this.fleeLeft < 0; v = tired ? s.vTrot * 0.9 : s.vRun * (0.80 + this.seed * 0.16) * hurtSlow * lim; goYaw = this.fleeYaw; rate = 2.6; if (this.die !== null && this.die < 4) { const q = 1 - this.die / 4; w.weak = q; w.low = q * 0.7; v *= 1 - 0.45 * q; goYaw += Math.sin(this.die * 4.6 + this.seed * 6) * 0.55 * q; }
        if (this.hits.length) { if (this.fleeLeft < 0) this.die = Math.min(this.die ?? 9, 1.2); } // a wounded one does not stand about: it breaks down
        else if (this.fleeLeft < -35 && this.y > -0.1) { // far enough and on land: stop and look back
          this.state = 'rest'; this.t = 5 + Math.random() * 8; h.alarm = false; h.fy = undefined; this.aware = 0.7; this.calm = 0; }
        break;
      }
      case 'push': {
        this.fleeLeft -= this.speed * dt; this.way = (this.way || 0) - dt; if (this.way <= 0) { this.way = 1.5 + this.seed * 0.7; if (this !== h.lead && h.lead?.alive && h.lead.state === 'push' && Math.hypot(h.lead.x - this.x, h.lead.z - this.z) < 90) h.fy = h.lead.fleeYaw; this.pickWay(); }
        v = (this.fleeLeft > 14 ? s.vTrot * (1.38 + this.seed * 0.3) : s.vWalk * 1.3) * (this.limp >= 0 ? 0.6 : 1); goYaw = this.fleeYaw; rate = 2.2; w.alert = 0.3;
        if (this.fleeLeft < 0 && this.y > -0.1) { this.state = 'rest'; this.t = 5 + Math.random() * 6; h.alarm = false; h.fy = undefined; this.aware = Math.min(this.aware, 0.6); this.calm = 0; }
        break;
      }
      case 'rest': { w.alert = 1; const to = Math.atan2(h.px - this.x, h.pz - this.z), a = diff(this.yaw, to); w.lookYaw = cl(a, -1.3, 1.3); if (Math.abs(a) > 1.4) { goYaw = to; rate = 1.4; } if (this.hits.length) { this.state = 'flee'; this.fleeLeft = 25; this.pickWay(); break; } const A = this.fuss(dt, 'look'); if (A?.k === 'step' || A?.k === 'dash') { v = s.vWalk * 0.8; goYaw = A.y; }
        if (this.t <= 0) { this.state = 'graze'; this.aware = Math.min(this.aware, 0.3); this.t = 3; if (this === h.lead || !h.lead?.alive || h.lead.state !== 'rest') h.settle(this.x + Math.sin(this.fleeYaw) * 60, this.z + Math.cos(this.fleeYaw) * 60); } break; }
      case 'charge': {
        const P = this.prey || H, tx = P.x + (P.vx || 0) * 0.35, tz = P.z + (P.vz || 0) * 0.35, game = !!P.sp, d = P === H ? this.far : Math.hypot(P.x - this.x, P.z - this.z); if (game) { this.wild -= dt; P.herd.px = this.x; P.herd.pz = this.z; if (d < 85 && P.alive && P.state !== 'flee') P.spook('herd', this.x, this.z, true); if (this.wild <= 0 || !P.alive) { this.wild = 0; this.prey = null; this.state = 'rest'; this.t = 4 + this.seed * 5; this.aware = 0.2; this.fleeYaw = this.yaw; h.px = P.x; h.pz = P.z; break; } } goYaw = Math.atan2(tx - this.x, tz - this.z); rate = d < 9 ? 1.5 : 2.6; v = s.vRun * (s.id === 'kurt' ? 0.86 : 0.80) * (this.limp >= 0 ? 0.6 : 1) * (this.die !== null ? cl(0.5 + this.die * 0.06, 0.5, 1) : 1); w.hunch = 0.35;
        if (this.passed > 0) { this.passed -= dt; goYaw = this.yaw; if (this.passed <= 0 && (this.tries > (s.id === 'ayi' ? 3 : 1) || !P.alive)) { this.state = 'flee'; this.fleeLeft = 150; h.px = P.x; h.pz = P.z; this.pickWay(); w.hunch = 0; } }
        else if (d < 1.5 + this.length * 0.55 && P.alive) { this.tries++; this.passed = 1.6 + this.seed; if (!game && F.on.hit) F.on.hit(this, s.fierce.dmg * (0.8 + Math.random() * 0.4), P); }
        if (d > (game ? 460 : 230) || !P.alive) { this.state = 'flee'; this.fleeLeft = 120; h.px = P.x; h.pz = P.z; this.pickWay(); w.hunch = 0; } break;
      }
    }
    if (this.state !== 'charge' && this.state !== 'look') w.hunch = 0;
    if (this.gut > 0) { this.gut -= dt; w.hunch = 1; w.low = 0.5; v *= 0.5; }
    this.go(dt, v, goYaw, rate, env);
  }
  // in the resting hours each one gets up now and then, stretches its legs and lies down again
  rises(dt) { this.nap = (this.nap ?? 5 + this.seed * 45) - dt; if (this.nap <= 0) { this.up = !this.up; this.nap = this.up ? 8 + Math.random() * 10 : 24 + Math.random() * 40; if (this.up) { this.am = false; this.amb = 1.6; this.act = { k: 'shake', mood: 'feed', t: -1.1, T: 0.9, s: 1, y: 0, y2: 0 }; } } return !!this.up; }
  // where to put the next steps: back towards its place, away from the neighbour, never into the water
  roam() {
    const h = this.herd, L = this.F.W.land, tx = h.x + this.ox - this.x, tz = h.z + this.oz - this.z, r = 1.6 + this.sp.h * 1.7; let y = Math.hypot(tx, tz) > 7 ? Math.atan2(tx, tz) + (Math.random() - 0.5) * 0.9 : this.yaw + (Math.random() - 0.5) * 1.8;
    for (const o of h.all) if (o !== this && o.alive) { const dx = this.x - o.x, dz = this.z - o.z; if (Math.hypot(dx, dz) < r) { y = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.6; break; } }
    if (!this.sp.swims) for (let k = 0; k < 4 && L.height(this.x + Math.sin(y) * 5, this.z + Math.cos(y) * 5) < 0.15; k++) y += 1.6; return y;
  }
  // the small things. Only for the eye, except that a watching animal may take a step or trot aside
  fuss(dt, mood) {
    const w = this.want; let A = this.act; if (A && (A.mood !== mood || (A.t += dt) >= A.T)) A = this.act = null;
    if (!A) {
      this.idle = (this.idle ?? this.seed * 3) - dt; if (this.idle > 0) return null; const Q = FUSS[mood]; let r = Math.random() * Q.sum, k = Q.L[0]; for (const q of Q.L) { r -= q[1]; if (r <= 0) { k = q; break; } } let n = k[0]; if (n === 'scratch' && this.sp.h > 1.25) n = 'lick';
      if (mood === 'look' && this.aware > 0.6 && !this.sp.fierce && Math.random() < 0.3) n = 'dash'; const s = Math.random() < 0.5 ? 1 : -1, h = this.herd, D = h.duel, z = n === 'dash' ? Math.atan2(this.x - h.px, this.z - h.pz) + s * (0.7 + Math.random() * 0.7) : this.yaw + s * (0.5 + Math.random() * 0.8);
      A = this.act = { k: n, mood, t: 0, T: (n === 'dash' ? 1.5 : k[2]) * (0.8 + Math.random() * 0.45), s, y: n === 'glance' ? (Math.random() - 0.5) * 2.5 : z, y2: (Math.random() - 0.5) * 2.5 }; this.idle = Q.p[0] + Math.random() * (Q.p[1] - Q.p[0]);
      if (n === 'glance' && D && D.a !== this && D.b !== this) A.y = A.y2 = cl(diff(this.yaw, Math.atan2(D.x - this.x, D.z - this.z)), -1.4, 1.4); // the others watch a fight
    }
    if (A.t < 0) return A; const e = ss(0, 0.3, A.t) * ss(0, 0.35, A.T - A.t), u = A.t / A.T; if (A.k === 'stamp') w.stamp = A.s * Math.max(0, Math.sin(u * TAU * 2 - 0.6)); else if (A.k === 'nap') w.low = e;
    else if (A.k === 'bob') { w.low = 0.9 * e * Math.max(0, Math.sin(A.t * 5)); w.lookPitch = 0.25 * e * Math.max(0, -Math.sin(A.t * 5)); }
    else if (A.k !== 'step' && A.k !== 'dash') { w.graze = 0; if (A.k === 'shake') w.shake = Math.sin(Math.PI * u); else if (A.k === 'scratch') { w.scratch = A.s * e; w.lookYaw = A.s * 1.1 * e; w.low = 0.5 * e; } else if (A.k === 'lick') { w.lookYaw = A.s * 1.9 * e; w.low = e * (0.35 + 0.14 * Math.sin(A.t * 6)); } else { w.alert = Math.max(w.alert, 0.45); w.lookYaw = u < 0.55 ? A.y : A.y2; } }
    return A;
  }

  // two males: up to each other with their heads high, then antler to antler. true: the pair moves them
  joust(dt) {
    const D = this.herd.duel, me = D.a === this, o = me ? D.b : D.a, w = this.want, K = D.kind || 'lock', R = (this.arm * NEAR[K] + D.gap * 0.5) * (me ? -1 : 1), tx = D.x + Math.sin(D.yaw) * R, tz = D.z + Math.cos(D.yaw) * R, dx = tx - this.x, dz = tz - this.z, e = Math.hypot(dx, dz), to = Math.atan2(o.x - this.x, o.z - this.z);
    if (!D.lock) { this.set = e < 0.8 && Math.abs(diff(this.yaw, to)) < 0.5; this.gv = e < 0.7 ? 0 : e > 15 ? this.sp.vTrot * 0.8 : this.sp.vWalk * 1.1; this.gy = e < 1.1 ? to : Math.atan2(dx, dz); return false; }
    const run = K === 'butt', k = 1 - Math.exp(-dt * (run ? 13 : 7)), f = (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) * k / Math.max(dt, 1e-3); this.x += dx * k; this.z += dz * k; this.yaw = turn(this.yaw, to + Math.sin(D.t * 2.3 + this.seed * 9) * 0.10, dt * 2.6); this.speed = Math.min(run ? 8 : 2, Math.hypot(dx, dz) * k / Math.max(dt, 1e-3)); w.bend = Math.sin(D.t * 1.7 + (me ? 0 : 2)) * 0.25; this.stand(); w.speed = cl(f, -1.8, run ? this.sp.vTrot * 1.5 : 1.8) || 0; this.brawl(K, D.C ? 1 - D.hitT / D.C : 0.5); return true;
  }
  // how it holds itself in a fight; u: 0..1 from one blow to the next
  brawl(K, u) {
    const w = this.want, q = this.F.time * 7 + this.seed * 20; w.graze = w.lie = 0; if (K === 'lock') w.duel = 1; else if (K === 'butt') { w.duel = u > 0.55 || u < 0.1 ? 1 : 0.3; w.rear = this.sp.id === 'keci' && u > 0.6 && u < 0.92 ? 1 : 0; }
    else if (K === 'tusk') { w.duel = 0.55; w.lookYaw = 0.6 * Math.sin(q); } else if (K === 'snap') { w.hunch = 0.4; w.alert = 0.5; w.rear = u < 0.3 ? 0.6 : 0; w.lookYaw = 0.35 * Math.sin(q * 1.3); w.lookPitch = 0.2 * Math.sin(q * 1.9); } else w.rear = 1;
  }
  // from the middle of its body to where the antlers of two fighters meet
  get arm() { const j = this.F.hides[this.sp.id]?.j; return ((j ? j.poll[2] : this.sp.h * 0.75) + this.sp.h * 0.20) * this.scale; }

  go(dt, v, goYaw, rate, env) {
    const s = this.sp, W = this.F.W, w = this.want; let y = goYaw;
    const depth = -this.y; if (depth > s.h * this.scale * 0.55) v = Math.min(v, 2.4);
    this.speed += cl(v - this.speed, -dt * (4 + s.vRun * 0.6), dt * (2 + s.vRun * 0.42));
    if (this.speed > 0.05) {
      // step around trunks
      if (this.far < 420 && (this.speed > 1.6 || (this.id + this.F.tick) % 6 === 0)) { const px = this.x + Math.sin(this.yaw) * (1.6 + this.speed * 0.28), pz = this.z + Math.cos(this.yaw) * (1.6 + this.speed * 0.28); let push = 0; W.plants.near(px, pz, 2.6 + this.sp.h, (T, k, dx, dz) => { if (T[k + 5] === 7) return; const side = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw); push += (side > 0 ? -1 : 1) * (1 - Math.hypot(dx, dz) / (2.6 + s.h)); }); this.dodge = (this.dodge || 0) + (cl(push, -1, 1) * 0.95 - (this.dodge || 0)) * Math.min(1, dt * 9); y += this.dodge; }
      const before = this.yaw; this.yaw = turn(this.yaw, y, rate * dt * (this.speed < 1 ? 0.8 : 1)); w.bend = cl(diff(before, this.yaw) / Math.max(dt, 1e-3) * 0.28, -0.6, 0.6);
      const f = Math.sin(this.yaw) * this.speed * dt, g = Math.cos(this.yaw) * this.speed * dt, nh = W.heightAt(this.x + f, this.z + g), up = (nh - this.y) / Math.max(1e-3, this.speed * dt), k = up > 0.5 ? 1 / (1 + (up - 0.5) * 1.5) : 1;
      this.x += f * k; this.z += g * k; this.trail(dt, env);
    } else { this.speed = 0; if (Math.abs(diff(this.yaw, y)) > 0.15) { this.yaw = turn(this.yaw, y, rate * 0.7 * dt); this.speed = 0.12; } w.bend *= 0.9; }
    this.stand();
  }
  stand() { const s = this.sp, w = this.want, g = this.F.W.heightAt(this.x, this.z), sink = -s.h * this.scale * 0.72; this.y = g < sink ? sink + Math.sin(this.F.time * 2 + this.seed * 9) * 0.02 : g; this.swim = g < sink; w.speed = this.swim ? Math.max(this.speed, s.vTrot * 0.8) : this.speed / Math.max(0.6, Math.sqrt(this.scale)); w.limp = this.limp; }

  // ------------------------------------------------------------------ hunting together: another phone leads and tells where the animals are
  // news of this animal: { st, aware, limp, x, z, yaw, v, alt }
  told(r) {
    const F = this.F, t = clock(), first = !this.net;
    if (r.st === 'dying' || r.st === 'dead') {
      if (this.alive) { if (first || this.far > 700) { this.x = r.x; this.z = r.z; this.yaw = r.yaw; } if (r.st === 'dead' && (first || this.far > 700)) { this.state = 'dead'; this.fall = 1; this.want.dead = 1; this.speed = 0; this.alt = 0; this.y = Math.max(F.W.heightAt(r.x, r.z), -this.sp.h * 0.35); } else { this.fell(0.85); this.speed = Math.min(this.speed, r.v || this.speed); } }
      else if (r.st === 'dead' && this.state === 'dying') this.agony = Math.min(this.agony || 0, 0.5);
      else if (Math.hypot(r.x - this.x, r.z - this.z) > 5 && (!this.inView || this.eff > 200)) { this.x = r.x; this.z = r.z; this.y = Math.max(F.W.heightAt(r.x, r.z), -this.sp.h * 0.35); }
      this.over = 0; return;
    }
    if (!this.alive) { this.over = this.over || t; if (t - this.over < 7 || this.claimed) return; this.over = 0; this.state = r.st; this.fall = 0; this.want.dead = 0; this.die = null; if (this.body) this.body.done = false; } // it lives on over there
    const was = this.state, N = this.net || (this.net = {}); N.x = r.x; N.z = r.z; N.yaw = r.yaw; N.v = r.v; N.alt = r.alt; N.at = t; this.aware = r.aware; if (r.limp && this.limp < 0) this.limp = 0; this.state = r.st;
    if (first && (!this.inView || Math.hypot(r.x - this.x, r.z - this.z) > 45)) { this.x = r.x; this.z = r.z; this.yaw = r.yaw; this.speed = r.v; if (this.sp.bird) this.alt = r.alt; }
    if ((r.st === 'flee' || r.st === 'fly') && was !== r.st && F.on.hoof) F.on.hoof(this.herd, this); if (r.st === 'roar' && was !== 'roar' && F.on.roar) F.on.roar(this);
  }
  // move as the leader says, smoothly; a little late news is bridged with the last speed
  follow(dt, env) {
    const N = this.net, s = this.sp, F = this.F, W = F.W, w = this.want, age = clock() - N.at, bird = !!s.bird; if (age > (N.v > 2 ? 3 : 10)) { this.net = null; if (this === this.herd.lead) { this.herd.x = this.x - this.ox; this.herd.z = this.z - this.oz; } this.fleeLeft = 40; this.fleeYaw = this.yaw; this.goalAlt = this.alt; this.prey = null; if (this.state === 'charge') this.state = 'rest'; return false; }
    const sn = Math.sin(N.yaw) * N.v, cs = Math.cos(N.yaw) * N.v, on = Math.min(age, 1), tx = N.x + sn * on, tz = N.z + cs * on, e = Math.hypot(tx - this.x, tz - this.z), before = this.yaw; let v = 0, yaw = N.yaw, rate = 2;
    if (e > 45 || (e > 14 && !this.inView)) { this.x = tx; this.z = tz; this.yaw = N.yaw; this.speed = N.v; }
    if (N.v > 0.3) { const gx = tx + sn * 0.7 - this.x, gz = tz + cs * 0.7 - this.z, g = Math.hypot(gx, gz); v = Math.min(g / 0.7, N.v * 1.45 + 0.8); if (gx * sn + gz * cs > 0) yaw = Math.atan2(gx, gz); rate = 3.4; this.near2 = false; } // aim at a place a moment ahead on its way
    else if (e > 1.6 || (this.near2 && e > 0.5)) { this.near2 = true; v = Math.min(e * 0.8, e > 9 ? s.vTrot || 1 : s.vWalk || 0.5); yaw = Math.atan2(tx - this.x, tz - this.z); } else this.near2 = false;
    const top = s.vRun || (bird ? s.bird[1] : 10); this.speed += cl(v - this.speed, -dt * (4 + top * 0.7), dt * (2 + top * 0.7)); if (this.speed < 0.04 && !v) this.speed = 0; this.yaw = turn(this.yaw, yaw, rate * dt); this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; const bend = diff(before, this.yaw) / Math.max(dt, 1e-3);
    // attitude
    const h = this.herd, st = this.state; let look = null, m = 1e9; w.graze = w.lie = w.alert = w.lookYaw = w.lookPitch = w.hunch = w.roar = w.duel = w.weak = w.rear = w.shake = w.scratch = w.stamp = w.low = 0; const sore = this.hits.length > 0; if (st === 'roar') w.roar = 1; else if (st === 'duel') { const o = h.all.find((q) => q !== this && q.state === 'duel'), n = o ? Math.hypot(o.x - this.x, o.z - this.z) : 99; if (n < (this.arm + (o?.arm || 0)) * 1.25 + (RUNUP[s.id] || 0)) { const K = row(this, o); this.brawl(K, (F.time * 0.42 + h.all[0].seed) % 1); this.yaw = turn(this.yaw, Math.atan2(o.x - this.x, o.z - this.z), dt * 3); if (this === h.lead && (this.clT = (this.clT || 0) - dt) <= 0) { this.clT = 1.8 + Math.random() * 3; if (F.on.clash) F.on.clash((o.x + this.x) / 2, (o.z + this.z) / 2, this, K); } } else w.alert = 1; } if (st === 'look' || st === 'rest' || st === 'startle') { for (const T of F.hunters) { const d = Math.hypot(T.x - this.x, T.z - this.z); if (d < m) { m = d; look = T; } } w.alert = 1; if (look) { h.px = look.x; h.pz = look.z; w.lookYaw = cl(diff(this.yaw, Math.atan2(look.x - this.x, look.z - this.z)), -1.25, 1.25); } this.fuss(dt, sore ? 'hurt' : 'look'); if (sore) { w.weak = 0.4; w.low = Math.max(w.low, 0.2); } }
    else if (st === 'bed') { w.lie = 1; this.fuss(dt, 'bed'); } else if (st === 'graze' && !bird) { if (this.speed < 1) w.graze = s.hunter ? 0.72 : 1; if (this.speed < 0.25) this.fuss(dt, 'feed'); } else if (st === 'graze' || st === 'stand') { w.alert = 0.25; if (this.speed < 0.4) this.fuss(dt, 'stand'); } else if (st === 'flee' && this.die !== null && this.die < 4) { w.weak = 1 - this.die / 4; w.low = w.weak * 0.7; } else if (st === 'charge') w.hunch = 0.35; else if (st === 'push') w.alert = 0.3;
    if (bird) {
      const g = W.heightAt(this.x, this.z); if (st === 'fly' || this.alt > 0.6) { const y0 = this.y; this.alt += (N.alt - this.alt) * Math.min(1, dt * 1.8); this.y = Math.max(0, g) + Math.max(0, this.alt); this.vy = cl((this.y - y0) / Math.max(dt, 1e-3), -8, 8); this.flap += dt; this.bank = (this.bank || 0) + (cl(bend, -1, 1) * 0.7 - (this.bank || 0)) * Math.min(1, dt * 3); this.onWater = false; } else { this.alt = 0; this.onWater = g < -0.05; this.y = this.onWater ? 0 : g; }
      w.alert = this.aware > 0.28 ? 1 : 0; this.eyes(dt, env); return true;
    }
    w.bend = cl(bend * 0.28, -0.6, 0.6); this.stand(); if (this.speed > 0.05) this.trail(dt, env); this.eyes(dt, env); return true;
  }
  // how much of this phone's own hunter it can make out: for the signs on the screen
  eyes(dt, env) {
    this.next -= dt; const F = this.F, H = F.hunters[0]; if (this.next > 0 || !H?.alive || this.far > 700) return; this.next = 0.3; const s = this.sp, q = this.pe || (this.pe = {}); let through = 0; if (this.far < Math.max(s.eye * 1.9, 120)) through = clear(F.W.land, this.x, this.y + s.h * 1.1 * this.scale, this.z, H.x, H.y + H.tall * 0.8, H.z, (x, z) => F.W.heightAt(x, z)); q.x = this.x; q.z = this.z; q.yaw = this.yaw + (this.want.lookYaw || 0); q.headDown = this.state === 'graze' || this.state === 'bed';
    const r = this.sense = sense(H, q, s, env, F.level.k * this.nervy, through), t = clock(); if (r.eye + r.ear + r.nose > 0.02) { this.who = H; this.whoT = t; } else if (this.who === H && t - (this.whoT || 0) > 4) this.who = null; if (r.eye + r.ear + r.nose > 0.02) this.why = r.nose > r.eye && r.nose > r.ear ? 'nose' : r.ear > r.eye ? 'ear' : 'eye';
  }
  // blood drops and hoof prints
  trail(dt, env) {
    const F = this.F; if (this.die !== null || this.hits.length) { this.bled -= this.speed * dt; if (this.bled <= 0) { const strong = this.part !== 'leg' && this.part !== 'flesh'; this.bled = strong ? 1.6 + Math.random() * 2 : 5 + Math.random() * 5; if (F.on.blood) F.on.blood(this.x + (Math.random() - 0.5) * 0.4, this.z + (Math.random() - 0.5) * 0.4, strong ? 0.10 + Math.random() * 0.16 : 0.05 + Math.random() * 0.06, this); } }
    if (this.far < 160) { this.lastFoot -= this.speed * dt; if (this.lastFoot <= 0) { this.lastFoot = this.sp.h * (this.speed > this.sp.vTrot ? 1.5 : 0.62); if (F.on.print) F.on.print(this); } }
  }

  birdLife(dt, H, env) {
    const s = this.sp, h = this.herd, F = this.F, W = F.W; this.t -= dt; const w = this.want; w.alert = this.aware > 0.28 ? 1 : 0;
    if (this.state === 'fly') {
      const v = s.bird[1]; this.fleeLeft -= this.speed * dt; this.speed += cl(v - this.speed, -4 * dt, 9 * dt); this.flap += dt;
      const g = Math.max(0, W.heightAt(this.x, this.z)), land = this.fleeLeft < 0;
      if (land && !this.goal) { const q = F.landing(this, h); this.goal = q; if (!q) this.fleeLeft = 150; }
      let y = this.fleeYaw, want = this.goalAlt; if (this.goal) { const q = this.goal, dd = Math.hypot(q.x - this.x, q.z - this.z); y = Math.atan2(q.x - this.x, q.z - this.z); want = Math.min(this.goalAlt, dd * 0.22); if (dd < 40) this.speed = Math.max(4, this.speed - 14 * dt); if (dd < 3 || (dd < 12 && this.alt < 0.5)) { this.state = 'rest'; this.goal = null; this.alt = 0; this.speed = 0; this.aware = 0.3; this.t = 6; h.alarm = false; if (this === h.lead || !h.lead?.alive) { h.x = this.x; h.z = this.z; } this.ox = this.x - h.x; this.oz = this.z - h.z; return; } }
      else if (h.lead?.alive && this !== h.lead && h.lead.state === 'fly') y = h.lead.fleeYaw + (this.seed - 0.5) * 0.12;
      const b = this.yaw; this.yaw = turn(this.yaw, y, dt * 1.1); this.bank = (this.bank || 0) + (cl(diff(b, this.yaw) / Math.max(dt, 1e-3), -1, 1) * 0.7 - (this.bank || 0)) * Math.min(1, dt * 3);
      this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; const gA = this.y - g, goalV = cl((want - gA) * 0.8, -6, 5.5); this.vy += (goalV - this.vy) * Math.min(1, dt * 2.2); this.y = Math.max(g + 0.1, this.y + this.vy * dt); this.alt = this.y - g; return;
    }
    if (this.state === 'startle') { if (this.t <= 0) this.takeOff(); return; }
    const on = W.heightAt(this.x, this.z), wet = on < -0.05; this.y = wet ? 0 : on; this.onWater = wet;
    if (this.aware > 0.28) { this.speed = 0; const to = Math.atan2(h.px - this.x, h.pz - this.z); this.yaw = turn(this.yaw, to + 1.2, dt * 0.7); return; }
    if (this.t <= 0) { this.t = 3 + Math.random() * 7; const a = Math.random() * TAU, r = 2 + Math.random() * (3 + h.n); this.ox = Math.cos(a) * r; this.oz = Math.sin(a) * r; this.peck = Math.random() < 0.55; }
    const tx = h.x + this.ox, tz = h.z + this.oz, far = Math.hypot(tx - this.x, tz - this.z), v = far > 0.6 && !(this.peck && !wet) ? (wet ? 0.45 : 0.5) : 0; this.speed += (v - this.speed) * Math.min(1, dt * 2);
    if (v) { this.yaw = turn(this.yaw, Math.atan2(tx - this.x, tz - this.z), dt * 1.4); const nx = this.x + Math.sin(this.yaw) * this.speed * dt, nz = this.z + Math.cos(this.yaw) * this.speed * dt; const nh = W.heightAt(nx, nz); if (s.swims || nh > 0.05) { this.x = nx; this.z = nz; } }
  }
}

class Herd {
  constructor(F, sp, x, z, n, key, rnd, near) {
    this.F = F; this.sp = sp; this.x = this.hx = x; this.z = this.hz = z; this.n = n; this.key = key; this.mode = 'feed'; this.moving = false; this.all = []; this.px = x; this.pz = z + 1; this.rnd = rnd; this.rut = sp.rut === F.season; this.duel = null;
    this.spots = F.spots(sp, x, z, rnd, near); const m = this.modeAt(F.W.hour), p = this.spots[m]; this.mode = m; this.x = p.x; this.z = p.z; this.go = p;
    const gone = F.gone(key); for (let i = 0; i < n; i++) { const a = new Animal(F, this, i, rnd); if (!gone.includes(i)) this.all.push(a); if (m === 'bed' && !sp.bird) a.state = 'bed'; }
    this.lead = this.all[0];
  }
  modeAt(h) { if (this.F.up === this.sp.id) return 'feed'; /* the herd of the week is about all day */ const a = this.sp.active; if (a === 'dusk') return (h > 4.5 && h < 9.5) || (h > 16 && h < 21.5) ? 'feed' : h > 11.5 && h < 13 ? 'drink' : 'bed'; if (a === 'night') return h < 6.5 || h > 18.5 ? 'feed' : h > 17 ? 'drink' : 'bed'; return h > 6 && h < 11.5 ? 'feed' : h > 15 && h < 20 ? 'feed' : h >= 13.5 && h <= 15 ? 'drink' : h >= 11.5 && h < 13.5 ? 'rest' : 'bed'; }
  settle(x, z) { const L = this.F.W.land; if (!this.sp.swims) for (let r = 0; r < 160 && L.height(x, z) < 0.6; r += 12) for (let k = 0; k < 8; k++) { const a = k * 0.785 + r, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (L.height(X, Z) >= 0.6) { x = X; z = Z; break; } } this.x = x; this.z = z; this.spots = this.F.spots(this.sp, x, z, this.rnd); this.mode = 'feed'; this.go = this.spots.feed; this.hold = 40; }
  // the rut: the master of the herd roars, his rival answers, now and then they fight
  passion(dt) {
    const F = this.F, a = this.lead, D = this.duel; if (F.mirror) { this.duel = null; return; }
    if (D) {
      const w = D.a, l = D.b, K = D.kind || 'lock'; if (w.state !== 'duel' || l.state !== 'duel') { this.duel = null; return; } D.t += dt; if (!D.lock) { if (w.set && l.set) { D.lock = 1; D.t = 0; D.hitT = 0.01; } else if (D.t > 40) { this.duel = null; return; } }
      else if (K !== 'lock') this.scrap(D, K, dt);
      else { const p = Math.sin(D.t * 1.25 + w.seed * 9) * 0.55 + Math.sin(D.t * 0.43 + l.seed * 7) * 0.6, nx = D.x + Math.sin(D.yaw) * p * dt, nz = D.z + Math.cos(D.yaw) * p * dt; if (F.W.land.height(nx, nz) > 0.3) { D.x = nx; D.z = nz; } D.yaw += Math.sin(D.t * 0.55 + l.seed * 5) * 0.24 * dt; D.hitT -= dt; if (D.hitT <= 0.32 && D.hitT > 0 && D.t > 1) D.gap = 0.75 * Math.sin((1 - D.hitT / 0.32) * Math.PI * 0.5); else D.gap *= Math.exp(-dt * 16); if (D.hitT <= 0) { D.hitT = 2 + Math.random() * 3.6; if (F.on.clash) F.on.clash(D.x, D.z, w, K); } }
      if (D.lock && D.t > D.long) { this.duel = null; const lose = w.grow * (0.7 + Math.random() * 0.6) < l.grow * (0.7 + Math.random() * 0.6) ? w : l, win = lose === w ? l : w; win.state = 'stand'; win.t = 3; win.act = null; win.idle = 0.2; lose.push(win.x, win.z, D.row ? 26 : 60); if (D.row) lose.aware = 0.34; this.alarm = false; this.fy = undefined; this.roarT = 1.4; this.duelT = 70 + Math.random() * 90; this.rowT = 50 + Math.random() * 80; } return;
    }
    this.quarrel(dt); if (this.duel || !this.rut || !a?.male || !a.alive || a.far > 1100) return;
    const free = (q) => q && q.alive && q.male && q.aware < 0.5 && !q.lure && !q.hits.length && (q.state === 'graze' || q.state === 'stand' || q.state === 'walk' || q.state === 'bed'), hr = F.W.hour, hot = hr < 9.5 || hr > 15.5 ? 1 : 0.4, b = this.all.find((q) => q.rival && q !== a);
    this.roarT = (this.roarT ?? 2 + a.seed * 8) - dt * hot; if (this.roarT <= 0) { this.roarT = 11 + Math.random() * 17; if (free(a)) { a.roar(); this.backT = 2.8 + Math.random() * 1.5; } } if (this.backT > 0) { this.backT -= dt; if (this.backT <= 0 && free(b)) b.roar(); }
    this.duelT = (this.duelT ?? 12 + a.seed * 45) - dt * hot; if (this.duelT <= 0) { this.duelT = 25; if (free(a) && free(b) && !this.alarm) { const x = a.x * 0.62 + b.x * 0.38, z = a.z * 0.62 + b.z * 0.38, L = F.W.land, y = L.height(x, z); if (y > 0.6 && Math.hypot(L.height(x + 4, z) - y, L.height(x, z + 4) - y) / 4 < 0.4 && Math.hypot(a.x - b.x, a.z - b.z) < 130) { this.duel = { a, b, x, z, yaw: Math.atan2(b.x - a.x, b.z - a.z), t: 0, long: 24 + Math.random() * 20, lock: 0, gap: 0, hitT: 0, kind: row(a, b) }; a.state = b.state = 'duel'; a.set = b.set = false; } } }
  }
  // in every season two of a herd quarrel now and then: the two that stand closest together, males first
  quarrel(dt) {
    const F = this.F, s = this.sp, l = this.lead; if (s.bird || this.alarm || !l?.alive || l.far > 750) return; this.rowT = (this.rowT ?? 14 + l.seed * 55) - dt; if (this.rowT > 0) return; this.rowT = 8;
    const L = this.all.filter((q) => q.alive && q.aware < 0.3 && !q.lure && !q.hits.length && (q.state === 'graze' || q.state === 'stand' || q.state === 'walk')); let A = null, B = null, m = 40; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const p = L[i], q = L[j], d = Math.hypot(p.x - q.x, p.z - q.z) - (p.male && q.male ? 14 : 0); if (d < m) { m = d; A = p; B = q; } } if (!A) return;
    const x = (A.x + B.x) / 2, z = (A.z + B.z) / 2, g = F.W.land, y = g.height(x, z), K = row(A, B); if (y < 0.5 || Math.hypot(g.height(x + 4, z) - y, g.height(x, z + 4) - y) / 4 > 0.42) return;
    this.duel = { a: A, b: B, x, z, yaw: Math.atan2(B.x - A.x, B.z - A.z), t: 0, long: K === 'box' || K === 'snap' ? 6 + Math.random() * 5 : K === 'butt' ? 11 + Math.random() * 6 : 9 + Math.random() * 7, lock: 0, gap: 0, hitT: 0, kind: K, row: true }; A.state = B.state = 'duel'; A.set = B.set = false; this.rowT = 60 + Math.random() * 80;
  }
  // every other way of fighting than with locked antlers
  scrap(D, K, dt) {
    const F = this.F, w = D.a, l = D.b, run = K === 'butt', fast = K === 'box' || K === 'snap', p = (Math.sin(D.t * 1.25 + w.seed * 9) * 0.55 + Math.sin(D.t * 0.43 + l.seed * 7) * 0.6) * (run ? 0.15 : 1), nx = D.x + Math.sin(D.yaw) * p * dt, nz = D.z + Math.cos(D.yaw) * p * dt; if (F.W.land.height(nx, nz) > 0.3) { D.x = nx; D.z = nz; }
    D.yaw += Math.sin(D.t * 0.55 + l.seed * 5) * (K === 'snap' ? 1.1 : K === 'box' ? 0.7 : run ? 0.05 : 0.35) * dt; D.hitT -= dt; const u = D.C ? cl(1 - D.hitT / D.C, 0, 1) : 1, h = this.sp.h;
    D.gap = run ? (RUNUP[this.sp.id] || 4) * (u < 0.6 ? ss(0.04, 0.55, u) : 1 - Math.pow((u - 0.6) / 0.4, 1.7)) : (fast ? 0.8 : 0.45) * h * Math.sin(Math.PI * u);
    if (D.hitT <= 0) { D.C = D.hitT = run ? 3 + (RUNUP[this.sp.id] || 4) * 0.10 + Math.random() * 0.8 : fast ? 0.7 + Math.random() * 0.8 : 1.2 + Math.random() * 1.4; if (D.t > 0.1 && F.on.clash) F.on.clash(D.x, D.z, w, K); }
  }
  // wolves run at a herd of deer, a fox at a hare; it gets away nearly always, and so it does here
  raid(dt) {
    const F = this.F, s = this.sp, T = RAID[s.id], l = this.lead; if (!T || this.alarm || !l?.alive || l.far > 900) return; this.raidT = (this.raidT ?? 60 + l.seed * 140) - dt; if (this.raidT > 0) return; this.raidT = 25; if (this.all.some((a) => a.alive && (a.aware > 0.4 || a.state === 'charge' || a.state === 'flee'))) return;
    let g = null, m = s.id === 'kurt' ? 330 : 170; for (const h of F.herds) { if (!T.includes(h.sp.id) || h.alarm || h.duel || !h.lead?.alive || h.lead.far < 60) continue; const d = Math.hypot(h.lead.x - l.x, h.lead.z - l.z); if (d < m) { m = d; g = h; } } if (!g) return; this.raidT = 220 + Math.random() * 240; const P = g.all.filter((a) => a.alive).sort((p, q) => Math.hypot(p.x - l.x, p.z - l.z) - Math.hypot(q.x - l.x, q.z - l.z))[0];
    for (const a of this.all) if (a.alive) { a.state = 'charge'; a.t = 0; a.tries = 0; a.passed = 0; a.prey = P; a.wild = 13 + a.seed * 5; a.lure = null; a.act = null; } if (F.on.raid) F.on.raid(this, g);
  }
  update(dt) {
    this.passion(dt); if (!this.F.mirror) this.raid(dt); if (this.F.mirror) { if (!this.lead?.alive) this.lead = this.all.find((a) => a.alive); const a = this.lead; if (a?.net) { this.x = a.x - a.ox; this.z = a.z - a.oz; this.moving = false; return; } }
    this.hold = Math.max(0, (this.hold || 0) - dt); if (this.alarm) { this.alarmT += dt; if (this.alarmT > 45) { this.alarm = false; this.fy = undefined; } }
    if (!this.lead?.alive) this.lead = this.all.find((a) => a.alive); if (!this.hold) { const m = this.modeAt(this.F.W.hour); if (m !== this.mode) { this.mode = m; this.go = this.spots[m] || this.spots.feed; } }
    const dx = this.go.x - this.x, dz = this.go.z - this.z, d = Math.hypot(dx, dz), calm = this.all.every((a) => !a.alive || a.aware < 0.28); this.moving = d > 4 && calm && !this.hold && !this.sp.bird;
    // a feeding herd does not stay on one spot
    if (d < 5 && calm && !this.hold && !this.duel && !this.sp.bird && (this.mode === 'feed' || this.mode === 'rest')) { this.rove = (this.rove ?? 14 + Math.random() * 30) - dt; if (this.rove <= 0) { this.rove = 45 + Math.random() * 60; const L = this.F.W.land; for (let k = 0; k < 6; k++) { const a = Math.random() * TAU, r = 12 + Math.random() * 26, x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r; if (L.height(x, z) < 0.8 || Math.hypot(L.height(x + 5, z) - L.height(x - 5, z), L.height(x, z + 5) - L.height(x, z - 5)) > 5 || this.F.hunters.some((T) => Math.hypot(T.x - x, T.z - z) < 70)) continue; this.go = { x, z }; break; } } }
    // a grazing herd stops at the shore, it does not wade across the lake
    this.shore = (this.shore || 0) - dt; if (this.moving && this.shore <= 0) { this.shore = 1.5; const k = Math.min(d, 9) / d; if (this.F.W.land.height(this.x + dx * k, this.z + dz * k) < -0.2) { this.spots[this.mode] = this.go = { x: this.x, z: this.z }; this.moving = false; } }
    if (this.moving) { const v = this.sp.vWalk * 0.8 * dt; this.x += (dx / d) * v; this.z += (dz / d) * v; }
    else if (this.sp.bird && d > 4 && calm && !this.alarm) { const v = 0.25 * dt, nx = this.x + (dx / d) * v, nz = this.z + (dz / d) * v; this.x = nx; this.z = nz; }
  }
}

export class Fauna {
  // save.dead: { cellKey: { day, idx: [] } }
  constructor(world, engine, level, save, base = '') {
    this.W = world; this.E = engine; this.level = level; this.save = save; this.base = base; this.cells = new Map(); this.herds = []; this.list = []; this.hides = {}; this.defs = {}; this.on = {}; this.time = 0; this.tick = 0; this.pool = {}; this.v = new THREE.Vector3(); this.sph = new THREE.Sphere(new THREE.Vector3(), 2); this.maxBodies = 22; this.hunters = []; this.guests = []; this.mirror = false; // hunters: this phone's own first, then the friends
    this.season = world.S.id; this.ids = IDS.filter((k) => !SPECIES[k].seasons || SPECIES[k].seasons.includes(this.season));
  }
  gone(key) { const g = this.save.dead?.[key]; return g && this.save.day - g.day < 3 ? g.idx : []; }
  kit(id) { if (this.hides[id] === undefined) { this.hides[id] = null; (SPECIES[id].bird ? BirdKit.load(id, this.base) : Hide.load(id, this.base)).then((h) => { this.hides[id] = h; this.defs[id] = SPECIES[id].bird ? null : rigDef(SPECIES[id], h); }).catch((e) => { console.warn('hayvan yüklenemedi', id, e); }); } return this.hides[id]; }

  // how well a place suits a species (0..~1.5)
  fits(sp, x, z) {
    const L = this.W.land, h = L.height(x, z), sl = Math.hypot(L.height(x + 6, z) - h, L.height(x, z + 6) - h) / 6, g = sp.ground; if (h < 0.3) return sp.swims && h > -2.5 ? (g.water || 0) * 0.9 : 0; if (sl > (sp.id === 'keci' ? 1.1 : 0.62)) return 0;
    const f = L.forest(x, z, h, sl), high = cl((h - 210) / 150, 0, 1); let s = (g.open || 0) * (1 - f) * (1 - high) + (g.forest || 0) * f * (1 - high * 0.7) + (g.high || 0) * high; if (g.water && h < 14) { let near = 0; for (let k = 0; k < 6; k++) { const a = k * 1.047; if (L.height(x + Math.cos(a) * 55, z + Math.sin(a) * 55) < 0) near++; } s += g.water * Math.min(1, near / 2) * 0.5; } void TREE_LINE; return s;
  }
  spots(sp, x, z, rnd, near) {
    const L = this.W.land, o = { feed: { x, z }, bed: { x, z }, drink: { x, z }, rest: { x, z } }; let bf = -1, bb = -1, bd = 1e9;
    for (let k = 0; k < 16; k++) { const a = rnd() * TAU, r = near ? 12 + rnd() * 58 : 40 + rnd() * 190, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, h = L.height(px, pz); if (sp.swims) { if (h < -0.3 && h > -4) { const q = 1 - Math.abs(h + 1.2) * 0.2; if (q > bf) { bf = q; o.feed = o.bed = { x: px, z: pz }; } } continue; } if (h < 0.5) { if (h > -1) { const q = r; if (q < bd) { bd = q; o.water = { x: px, z: pz }; } } continue; }
      const sl = Math.abs(L.height(px + 5, pz) - h) / 5; if (sl > 0.7) continue; const f = L.forest(px, pz, h, sl), open = 1 - Math.abs(f - (sp.ground.forest > sp.ground.open ? 0.35 : 0.08)) - sl * 0.6, hide = f - sl * 0.4; if (open > bf) { bf = open; o.feed = { x: px, z: pz }; } if (hide > bb) { bb = hide; o.bed = { x: px, z: pz }; } }
    if (o.water) { let q = o.water; for (let k = 0; k < 12; k++) { const t = k / 12, px = mix(q.x, x, t), pz = mix(q.z, z, t); if (L.height(px, pz) > 0.35) { o.drink = { x: px, z: pz }; break; } } } else o.drink = o.feed; o.rest = o.feed; return o;
  }
  landing(a, h) { const L = this.W.land; for (let k = 0; k < 26; k++) { const y = a.yaw + (Math.random() - 0.5) * 2.4, r = 120 + Math.random() * 420, x = a.x + Math.sin(y) * r, z = a.z + Math.cos(y) * r, g = L.height(x, z); if (a.sp.swims ? g < -0.3 && g > -5 : g > 1 && L.forest(x, z, g, 0.1) < 0.5) return { x, z }; } return null; }

  fill(ci, cj) {
    const key = ci + ',' + cj, q = Math.floor(hash2(ci, cj, this.W.seed * 7 + this.ids.length) * 4294967295), rnd = mulberry(q), out = []; const tries = 5; let made = 0; const most = rnd() < 0.40 ? 1 : rnd() < 0.55 ? 2 : 0;
    for (let k = 0; k < tries && made < most; k++) {
      const x = (ci + rnd()) * CELL, z = (cj + rnd()) * CELL; let sum = 0; const w = this.ids.map((id) => { const v = Math.max(0, this.fits(SPECIES[id], x, z) - 0.12) * RARE[id]; sum += v; return v; }); let r = rnd() * sum; const nr = rnd(), hr = mulberry(Math.floor(rnd() * 4294967295)); if (sum < 0.25) continue; let id = null; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0 && w[i] > 0) { id = this.ids[i]; break; } } if (!id) continue;
      const s = SPECIES[id], n = Math.round(mix(s.herd[0], s.herd[1], nr * nr * 0.75 + nr * 0.25)); const h = new Herd(this, s, x, z, n, key + ':' + made, hr); h.ci = ci; h.cj = cj; h.no = made; out.push(h); made++;
    }
    for (const g of this.guests) if (g[0].startsWith(key + ':')) out.push(this.guest(g)); return out;
  }
  // in the game of staying alive herds wander in from the woods, so that there is something to hunt within reach. g: [key, kind, how many, x, z, number], part of the save
  guest(g) { const [key, id, n, x, z, no] = g, [ci, cj] = key.split(':')[0].split(',').map(Number), h = new Herd(this, SPECIES[id], x, z, n, key, mulberry(no), true); h.ci = ci; h.cj = cj; h.no = 90; return h; }
  // lo, hi: how far from x, z; yaw: where the hunter is looking, so that nothing appears in front of the eyes. Returns the herd
  visit(x, z, kinds, lo, hi, yaw) {
    const L = this.W.land, w = this.W.weather, r = Math.random, K = kinds.filter((id) => this.ids.includes(id)), y0 = L.height(x, z) + 1.6; let best = null, bv = -0.4; if (!K.length) return null;
    for (let i = 0; i < 110; i++) {
      const id = K[Math.floor(r() * K.length)], s = SPECIES[id], a = r() * TAU, d = lo + r() * (hi - lo), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, y = L.height(px, pz); if (y < 0.7) continue; const sl = Math.hypot(L.height(px + 5, pz) - y, L.height(px, pz + 5) - y) / 5; if (sl > 0.5) continue;
      let v = Math.min(1, this.fits(s, px, pz)) - sl * 0.8 - Math.max(0, Math.sin(a) * w.wx + Math.cos(a) * w.wz) * 0.9 + r() * 0.25; if (this.herds.some((h) => !h.sp.bird && Math.hypot(h.x - px, h.z - pz) < 70)) v -= 1; // with the wind they would smell the hunter at once
      if (yaw !== undefined && Math.cos(a - yaw) > 0.3) { let open = L.forest(px, pz, y, sl) < 0.55; for (let k = 1; k < 9 && open; k++) if (L.height(x + (px - x) * k / 9, z + (pz - z) * k / 9) > y0 + (y + 0.8 - y0) * k / 9) open = false; if (open) v -= 1.5; } if (v > bv) { bv = v; best = [id, px, pz]; }
    }
    if (!best) return null; const [id, px, pz] = best, [a, b] = SPECIES[id].herd, no = Math.floor(r() * 1e9), g = [`${Math.floor(px / CELL)},${Math.floor(pz / CELL)}:g${no % 99991}`, id, a + Math.floor(r() * Math.min(4, b - a + 1)), +px.toFixed(1), +pz.toFixed(1), no]; this.guests.push(g);
    if (this.guests.length > 4) { const o = this.guests.shift(), c = this.cells.get(o[0].split(':')[0]), h = c?.herds.find((q) => q.key === o[0]); if (h && h.all.every((q) => q.far > 170 && !q.hits.length)) { for (const q of h.all) this.drop(q); c.herds = c.herds.filter((q) => q !== h); this.herds = this.herds.filter((q) => q !== h); } }
    const c = this.cells.get(g[0].split(':')[0]); if (!c) return null; const h = this.guest(g); c.herds.push(h); this.herds.push(h); this.kit(id); return h;
  }

  // H: the hunter; env: light, wind and weather; cam: for deciding what to draw
  update(dt, H, env, zoom = 1) {
    this.time += dt; this.tick++; if (this.hunters[0] !== H) this.hunters = [H, ...this.hunters.filter((T) => T !== H && T.id)]; const ci = Math.floor(H.x / CELL), cj = Math.floor(H.z / CELL), at = [[ci, cj, REACH]]; if (!this.mirror) for (const T of this.hunters) if (T !== H) at.push([Math.floor(T.x / CELL), Math.floor(T.z / CELL), 2]); const sig = at.length > 1 ? at.join(';') : '';
    if (ci !== this.ci || cj !== this.cj || sig !== this.sig || this.cells.size < 1 || this.todo) { this.ci = ci; this.cj = cj; this.sig = sig; this.todo = false; let n = 0;
      for (const [k, c] of this.cells) if (at.every(([i, j, R]) => Math.abs(c.i - i) > R + 1 || Math.abs(c.j - j) > R + 1)) { for (const h of c.herds) for (const a of h.all) this.drop(a); this.cells.delete(k); }
      for (const [ci, cj, R] of at) for (let r = 0; r <= R; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const k = (ci + i) + ',' + (cj + j); if (this.cells.has(k)) continue; if (n > 0 && !this.eager && this.cells.size > 8) { this.todo = true; continue; } n++; this.cells.set(k, { i: ci + i, j: cj + j, herds: this.fill(ci + i, cj + j) }); }
      this.herds = []; for (const c of this.cells.values()) this.herds.push(...c.herds); }
    this.list.length = 0; for (const h of this.herds) { h.update(dt); for (const a of h.all) { a.think(dt, H, env); if (!a.alive) this.dying(a, dt); this.list.push(a); } }
    this.draw(dt, H, zoom);
  }
  // has the hunter a free view of it where it lies? eff: metres, as they look through the glass
  open(a, eff) { const H = this.hunters[0], W = this.W; return a.inView && a.eff < eff && clear(W.land, a.x, Math.max(a.y, W.heightAt(a.x, a.z)) + a.sp.h * a.scale * 0.6, a.z, H.x, H.y + 1.4, H.z, (x, z) => W.heightAt(x, z)) > 0.05; }
  dying(a, dt) {
    if (a.state === 'dying') { a.fall = Math.min(1, a.fall + dt / (a.sp.bird ? 1 : 0.9 + a.sp.h * 0.25)); if (a.sp.bird && a.alt > 0.02) { a.vy -= 9.8 * dt; a.speed *= 1 - dt * 0.5; a.x += Math.sin(a.yaw) * a.speed * dt; a.z += Math.cos(a.yaw) * a.speed * dt; const g = Math.max(0, this.W.heightAt(a.x, a.z)); a.y += a.vy * dt; a.alt = a.y - g; if (a.y <= g) { a.y = g; a.alt = 0; if (this.on.thud) this.on.thud(a); } a.fall = Math.min(a.fall, 0.9); } else if (a.speed > 0.05 && !a.sp.bird) { a.speed *= Math.exp(-dt * 3.2); a.x += Math.sin(a.yaw) * a.speed * dt; a.z += Math.cos(a.yaw) * a.speed * dt; const g = this.W.heightAt(a.x, a.z); a.y = Math.max(g, -a.sp.h * 0.35); a.want.speed = a.speed; }
      a.want.dead = a.fall; if (a.fall < 1 && !a.sp.bird) { a.want.down = a.power * ss(0.5, 1, a.fall); a.want.bout = 0.8; } if (a.fall >= 1 && a.agony > 0) {
        // wounded on the ground: it kicks in bouts, throws its head, tries to rise and falls back, weaker and weaker. One that fell out of sight holds on for a while until its hunter comes
        a.lain += dt; let near = 1e9; for (const T of this.hunters) near = Math.min(near, Math.hypot(T.x - a.x, T.z - a.z)); const s = a.lain; if (a.fellSeen || this.brisk || near < 45 || s > 50) a.hold = false; else if ((a.openT = (a.openT || 0) - dt) <= 0) { a.openT = 0.5; a.hold = a.power === 1 && !a.sp.bird && s > 2 && !this.open(a, 130); } const hold = a.hold; a.agony -= hold ? dt * 0.08 : dt;
        const u = 1 - Math.max(0, a.agony) / a.ag, left = 1 - ss(0.72, 1, u), bout = 0.22 + 0.78 * ss(0.12, 0.62, 0.5 + 0.5 * Math.sin(s * 2.5 + 0.6 + a.seed)), dn = a.want.down = a.power * left * (hold ? 0.6 : 0.8 + 0.2 * bout); a.want.bout = bout; let up = 0; a.speed = 0; a.want.speed = 0;
        if (a.up1) { const q = (a.up1.t += dt) / a.up1.T; up = a.up1.h * (q < 0.5 ? ss(0, 0.5, q) : q < 0.74 ? 1 - 0.05 * Math.abs(Math.sin(s * 23)) : 1 - ss(0.74, 1, q)); if (q >= 1) { a.up1 = null; if (this.on.sink) this.on.sink(a, u); } } else if (a.rise && (a.upT -= dt) <= 0) { a.upT = (0.7 + Math.random() * 1.5) * (1 + u) * (hold ? 2.5 : 1); if (u < 0.8) a.up1 = { t: 0, h: a.rise * (0.7 + Math.random() * 0.3) * (1 - 0.55 * u), T: 1 + Math.random() * 0.5 + a.sp.h * 0.2 }; }
        a.want.dead = 1 - up; if (!a.sp.bird && !a.swim) { a.yaw += Math.sin(s * 0.8 + a.seed * 7) * 0.30 * dn * dt; const p = dn * bout * 0.30 * a.sp.h * dt; a.x += Math.sin(a.yaw) * p; a.z += Math.cos(a.yaw) * p; a.y = Math.max(this.W.heightAt(a.x, a.z), -a.sp.h * 0.35); }
        a.kickT -= dt; if (a.kickT <= 0) { a.kickT = (0.24 + Math.random() * 0.4) / Math.max(0.35, dn * (0.45 + 0.55 * bout)); if (a.pool < 4 && !a.sp.bird && (!a.pool || Math.random() < 0.3)) { const r = a.pool ? a.sp.h * 0.5 : 0; a.pool++; if (this.on.blood) this.on.blood(a.x + (Math.random() - 0.5) * r, a.z + (Math.random() - 0.5) * r, (a.pool > 1 ? 0.07 : 0.12) + a.sp.h * (a.pool > 1 ? 0.09 : 0.17), a); } if (dn > 0.12 && this.on.kick) this.on.kick(a, u); }
      } else if (a.fall >= 1) { a.want.down = 0; a.state = 'dead'; a.speed = 0; a.want.speed = 0; if (this.on.dead) this.on.dead(a); } }
    else { a.deadT += dt; a.heat = Math.max(0.2, 0.95 - a.deadT / 240); }
  }
  // the body has been taken
  remove(a) { const h = a.herd; this.drop(a); h.all = h.all.filter((o) => o !== a); this.note(a); }
  note(a) { const h = a.herd, d = this.save.dead || (this.save.dead = {}), g = d[h.key] && this.save.day - d[h.key].day < 3 ? d[h.key] : (d[h.key] = { day: this.save.day, idx: [] }); if (!g.idx.includes(a.i)) g.idx.push(a.i); g.day = this.save.day; }

  // ---- leaving a hunt and coming back: the herds within R metres, small enough to be saved
  keep(R) {
    const L = [], r = (v) => Math.round(v * 10) / 10; for (const h of this.herds) { if (!h.all.some((a) => a.far < R || (a.hits.length && !a.claimed))) continue; const A = []; for (const a of h.all) { if (a.claimed) { this.note(a); continue; } const o = [a.i, r(a.x), r(a.z), +a.yaw.toFixed(2), a.state === 'fly' ? 2 : a.state === 'bed' ? 1 : 0, +Math.min(1, a.aware).toFixed(2)]; if (a.hits.length) o.push({ h: a.hits.slice(0, 6).map((q) => q.part), k: a.alive ? 0 : 1, d: a.die === null ? null : r(a.die), l: a.limp, u: +a.hurt.toFixed(2), p: +(a.pelt ?? 1).toFixed(2), t: a.part || '', e: a.lastPart || '', s: r(a.dist || 0), f: a.first ? [r(a.first.x), r(a.first.z), a.first.unseen ? 1 : 0] : null, m: (a.marks || []).slice(0, 4).map((w) => w.map((v) => +v.toFixed(3))) }); A.push(o); } L.push([h.key, r(h.x), r(h.z), h.mode, A]); }
    return L.slice(0, 24);
  }
  // returns the animal that was hit and not found yet
  back(L) {
    let hurt = null; if (!Array.isArray(L)) return hurt; for (const [key, hx, hz, mode, A] of L) {
      const h = this.cells.get(String(key).split(':')[0])?.herds.find((q) => q.key === key); if (!h || !Array.isArray(A)) continue; h.x = hx; h.z = hz; if (h.spots[mode]) { h.mode = mode; h.go = h.spots[mode]; } h.hold = 12; const keep = new Set();
      for (const [i, x, z, yaw, st, aware, w] of A) {
        const a = h.all.find((q) => q.i === i); if (!a) continue; keep.add(a); if (st === 2) continue; a.x = a.tx = x; a.z = a.tz = z; a.yaw = yaw; a.ox = x - hx; a.oz = z - hz; a.y = this.W.heightAt(x, z); a.speed = 0; a.aware = Math.min(0.25, aware || 0); if (!a.sp.bird) a.state = st === 1 ? 'bed' : 'graze'; if (!w) continue;
        a.hits = (w.h || []).map((part) => ({ part, x, z })); a.killer = 'me'; a.die = w.d ?? null; a.limp = w.l ?? -1; a.hurt = w.u || 0; a.pelt = w.p ?? 1; if (w.t) a.part = w.t; if (w.e) a.lastPart = w.e; a.dist = w.s || 0; if (w.f) a.first = { x: w.f[0], z: w.f[1], unseen: !!w.f[2], t: 0 }; a.marks = w.m || []; if (w.k) { a.state = 'dead'; a.fall = 1; a.want.dead = 1; a.deadT = 60; } else { a.fell(0.5, true); a.fall = 1; a.want.dead = 1; } hurt = a;
      }
      for (const a of h.all) if (!keep.has(a)) this.drop(a); h.all = h.all.filter((a) => keep.has(a)); h.lead = h.all.find((a) => a.alive) || h.all[0]; h.path = null;
    }
    return hurt;
  }

  // a loud noise: rifle shots
  bang(x, z, loud, quiet) { if (this.mirror) return; for (const h of this.herds) for (const a of h.all) { if (!a.alive) continue; const d = Math.hypot(a.x - x, a.z - z), near = loud * (quiet ? 0.10 : 0.27) * this.level.k, hear = loud * (quiet ? 0.30 : 0.85); if (d < near) { h.px = x; h.pz = z; if (a.sp.fierce && a.sp.id === 'ayi' && d < 70 && a.aware > 0.9) continue; a.spook('shot', x, z); } else if (d < hear) { a.aware = Math.max(a.aware, 0.5 + 0.3 * (1 - d / hear)); h.px = x; h.pz = z; a.why = 'ear'; } } }
  // a bullet strikes close by: the herd bolts without knowing where from
  crack(x, z, r = 22) { if (this.mirror) return; for (const h of this.herds) for (const a of h.all) if (a.alive && Math.hypot(a.x - x, a.z - z) < r) { h.px = x + (Math.random() - 0.5) * 6; h.pz = z + (Math.random() - 0.5) * 6; a.spook('shot', h.px, h.pz); } }
  call(kinds, x, z) { let n = 0; if (this.mirror) return n; for (const h of this.herds) if (kinds.includes(h.sp.id)) for (const a of h.all) { const d = Math.hypot(a.x - x, a.z - z), hot = h.rut && a.male; if (!a.alive || d > (hot ? 780 : 420) || d < 45 || a.aware > 0.5 || a.lure || a.state === 'duel') continue; a.heard = (a.heard || 0) + 1; if (Math.random() < (hot ? 1.1 / Math.sqrt(a.heard) : 0.62 / a.heard * (a.male ? 1.15 : 0.75))) { a.lure = { x: x + (Math.random() - 0.5) * 30, z: z + (Math.random() - 0.5) * 30, stop: hot ? 24 + Math.random() * 26 : 38 + Math.random() * 45, t: hot ? 240 : 90, hot, rT: 1.4 + Math.random() * 1.6 }; if (hot) this.keen = a; if (a.sp.bird) { a.lure = null; h.go = { x: x + (Math.random() - 0.5) * 60, z: z + (Math.random() - 0.5) * 60 }; } n++; } else a.aware = Math.max(a.aware, 0.3 * Math.min(2, a.heard - 1)); } return n; }
  // a hunter shouts to drive the game: close by it bolts, farther off it trots ahead of the voice and stops to listen, very far it only looks up. T: who shouts
  shout(T) {
    if (this.mirror) return 0; const { x, z } = T; let n = 0; for (const h of this.herds) {
      let m = 1e9; for (const a of h.all) if (a.alive) m = Math.min(m, Math.hypot(a.x - x, a.z - z)); if (m > 460) continue; const again = this.time - (h.calledT ?? -99) < 14; h.calledT = this.time; h.px = x; h.pz = z; const f = h.sp.fierce;
      if (m > (again ? 380 : 250)) { for (const a of h.all) if (a.alive) { a.aware = Math.max(a.aware, 0.45); a.why = 'ear'; } continue; } n++;
      if (f && !h.sp.hunter === (h.sp.id !== 'ayi') && m < 45 && T.alive) { const a = h.all.find((q) => q.alive && Math.hypot(q.x - x, q.z - z) < 45); if (a && a.state !== 'charge' && a.state !== 'flee' && Math.random() < 0.35 * this.level.rate) { a.state = 'charge'; a.t = 0; a.tries = 0; a.aware = 1; a.prey = T; if (this.on.charge) this.on.charge(a); continue; } }
      h.fy = undefined; const L = [h.lead, ...h.all.filter((a) => a !== h.lead)], up = L.some((a) => a?.alive && a.state !== 'push' && a.state !== 'flee' && a.state !== 'fly'); for (const a of L) { if (!a?.alive) continue; a.who = T; if (m < 55) a.spook('herd', x, z, a === h.lead); else a.push(x, z, m < 130 ? 170 : 130); } if (up && this.on.push) this.on.push(h);
    } return n;
  }
  // the way a herd will take when it is driven from x, z: points 15 m apart
  way(h, x, z, len) { const a = h.lead || h.all[0], L = [], g = { F: this, sp: h.sp, seed: 0.5, x: h.x, z: h.z, y: this.W.land.height(h.x, h.z), herd: { px: x, pz: z, fy: undefined, lead: null } }; void a; for (let d = 0; d <= len; d += 15) { L.push({ x: g.x, z: g.z }); if (d % 30 === 0) Animal.prototype.pickWay.call(g); g.x += Math.sin(g.fleeYaw) * 15; g.z += Math.cos(g.fleeYaw) * 15; g.y = this.W.land.height(g.x, g.z); } return L; }

  // ---- hunting together
  // what the friends' phones need to know now: what moves first, then what changed, the rest by turns. near: places of the friends
  report(near, max) {
    const t = clock(), L = []; for (const h of this.herds) for (const a of h.all) {
      let m = 1e9; for (const T of near) m = Math.min(m, Math.hypot(a.x - T.x, a.z - T.z)); if (m > 1500) continue; if (a.toldS !== a.state) { a.toldS = a.state; a.toldN = 3; } const age = t - (a.toldT || 0), busy = a.state === 'flee' || a.state === 'charge' || a.state === 'fly' || a.state === 'push' || a.state === 'dying' || a.state === 'duel';
      const v = a.toldN > 0 ? 100 + age : (busy ? 12 : a.speed > 0.2 ? 3 : 1) * (m < 450 ? 2 : 1) * age; if (v < (busy ? 0.7 : 4)) continue; L.push({ v, a, h });
    }
    L.sort((p, q) => q.v - p.v); const o = L.slice(0, max).map(({ a, h }) => { a.toldT = t; a.toldN = Math.max(0, (a.toldN || 0) - 1); return { ci: h.ci, cj: h.cj, n: h.no, i: a.i, st: a.state, aware: a.aware, limp: a.limp, x: a.x, z: a.z, yaw: a.yaw, v: a.speed, alt: a.alt || 0 }; });
    return o.length ? packBeasts(o, Math.floor(near[0].x / CELL), Math.floor(near[0].z / CELL)) : null;
  }
  who(key, i) { const c = this.cells.get(String(key).split(':')[0]), h = c?.herds.find((q) => q.key === key); return h?.all.find((a) => a.i === i) || null; }
  news(text) { return openBeasts(text, (r) => { const a = this.who(`${r.ci},${r.cj}:${r.n}`, r.i); if (a) a.told(r); }); }
  // animals already taken, for somebody who comes later: { herd: [which of it] }
  taken(o) { const d = this.save.dead || (this.save.dead = {}); if (!o) { const L = {}; let n = 0; for (const k in d) { if (++n > 24) break; L[k] = d[k].idx; } return n ? L : null; } for (const k in o) { if (!/^-?\d{1,7},-?\d{1,7}:\d$/.test(k) || !Array.isArray(o[k])) continue; const g = d[k] || (d[k] = { day: this.save.day, idx: [] }); for (const i of o[k]) if (Number.isInteger(i) && i >= 0 && i < 16 && !g.idx.includes(i)) { g.idx.push(i); const a = this.who(k, i); if (a && !a.claimed) { this.drop(a); a.herd.all = a.herd.all.filter((q) => q !== a); } } } return null; }
  // this phone takes over the lead, or hands it on
  lead(on) {
    this.mirror = !on; this.sig = '-'; for (const h of this.herds) { if (on) h.alarm = h.all.some((a) => a.alive && a.state === 'flee'); for (const a of h.all) { if (!on || !a.alive) { a.net = null; continue; } a.net = null; a.next = Math.random() * 0.4; a.t = 2 + Math.random() * 4; a.fleeYaw = a.yaw; a.toldT = 0; if (a.state === 'flee') a.fleeLeft = 90; else if (a.state === 'push') a.fleeLeft = 60; else if (a.state === 'fly') { a.fleeLeft = 200; a.goalAlt = Math.max(12, a.alt); a.goal = null; } else if (a.state === 'charge') { let m = 1e9; a.tries = 0; a.passed = 0; for (const T of this.hunters) { const d = Math.hypot(T.x - a.x, T.z - a.z); if (T.alive && d < m) { m = d; a.prey = T; } } } } }
  }
  nearest(H, test) { let b = null, m = 1e9; for (const a of this.list) if (a.alive && (!test || test(a))) { const d = Math.hypot(a.x - H.x, a.z - H.z); if (d < m) { m = d; b = a; } } return b && { a: b, d: m }; }

  // ------------------------------------------------------------------ bodies
  body(a) {
    if (a.body) return a.body; const s = a.sp, hide = this.kit(s.id); if (!hide) return null;
    if (s.bird) { a.body = new Bird(this.E, hide, s, a); return a.body; }
    const look = { fur: s.fur, grain: s.grain, scale: a.scale, deep: s.deep, hue: s.hue, even: s.even, tone: (s.tone[this.season] || s.tone.any).slice() }; look.tone[0] *= a.tint; look.tone[1] *= a.tint; look.tone[2] *= a.tint; if (!a.male && s.horn) look.tone[3] *= 0.92;
    if (s.horn && (a.male || s.horn.both)) { const q = hide.j.poll, lv = a.rack > 0.72 ? 2 : a.rack > 0.38 ? 1 : 0; look.horn = { geo: hornGeo(s.horn.kind, lv), size: mix(0.62, 1.12, a.rack) * (s.horn.scale || 1), at: [0, q[1] + s.horn.at[1] * s.h, q[2] + s.horn.at[2] * s.h], a: s.horn.a, b: s.horn.b }; }
    a.body = new Beast(this.E, hide, this.defs[s.id], look); a.body.rig.phase = a.seed; if (a.state === 'bed') a.body.rig.s.lie = 1; if (a.state === 'dead') a.want.dead = 1; for (const w of a.marks || []) a.body.wound(...w); return a.body;
  }
  drop(a) { if (a.body) { a.body.dispose(); a.body = null; } }

  // eager: under the loading cover
  // one body of every kind that is there, all its parts to be seen, for the picture drawn under the loading cover
  samples(x, y, z) {
    const L = []; for (const id in this.hides) { const h = this.hides[id], s = SPECIES[id]; if (!h) continue; const b = this.body({ sp: s, male: true, tint: 1, scale: 1, rack: 0.8, seed: 0, state: 'feed', want: {}, marks: [] }); if (!b) continue; b.node.position.set(x, y, z); L.push(b); }
    if (!this.horned) { this.horned = true; for (const id of this.ids) { const q = SPECIES[id].horn; if (q) for (let k = 0; k < 3; k++) hornGeo(q.kind, k); } } return L;
  }
  // a kind that may turn up later in this season: fetched beforehand, one after the other
  learn() { const id = this.ids.find((k) => this.hides[k] === undefined); if (id) { this.kit(id); return; } for (const k in this.hides) { const h = this.hides[k]; if (h && !h.up) { this.hand(h); return; } } }
  hand(h) { h.up = true; for (const t of [h.tex, h.fly]) if (t) this.E.r.initTexture(t); }

  draw(dt, H, zoom) {
    const O = this.W.origin, fr = this.W.terrain.frustum, V = [], snowy = this.W.weather.now.snow || 0, wet = this.W.weather.now.rain || 0;
    for (const a of this.list) { const eff = a.far / Math.max(1.2, zoom * 1.02), lim = a.sp.h * 433 + 133; this.sph.center.set(a.x - O.x, a.y + a.sp.h * 0.6, a.z - O.z); this.sph.radius = 1.2 + a.sp.h * 1.6; const see = eff < lim && a.far < 2100 && fr.intersectsSphere(this.sph); a.eff = eff; a.lim = lim; a.inView = see; if (see || a.far < 60) V.push(a); else if (a.body) { a.body.show(false); if (eff > lim * 1.35 && a.far > 200) this.drop(a); } if (eff < lim * 1.3) this.kit(a.sp.id); }
    V.sort((p, q) => p.eff - q.eff); const lying = []; for (const a of V) { if (lying.length > 5 || a.eff > 90) break; if (a.sp.bird ? a.state !== 'fly' && !a.onWater : !a.swim) lying.push(a.alive ? [a.x, a.z, 0.45 + a.length * 0.62 * (a.big || 1)] : [a.x, a.z, 0.8 + a.length * 0.95 * (a.big || 1), 0.62 + 0.32 * a.fall]); } if (this.tread) { if (lying.length > 5) lying.length = 5; lying.push(this.tread); } this.W.grass?.around(lying); // the grass is trodden down where animals stand
    // bodies are made one by one, the nearest first, and those close by before they come into view: a whole herd at once would stop the picture
    const most = this.E.lean ? 15 : this.maxBodies; let made = this.eager ? 99 : 1; const make = (a) => { if (a.body || made <= 0) return; const h = this.kit(a.sp.id); if (!h) return; made--; if (!h.up) { this.hand(h); if (!this.eager) return; } this.body(a); };
    for (let i = 0; i < V.length && i < most; i++) make(V[i]); if (made > 0) for (const a of this.list) if (!a.body && a.eff < a.lim * 0.8 && a.far < 600) { make(a); if (!this.eager) break; }
    V.forEach((a, i) => {
      if (i >= most) { if (a.body) a.body.show(false); return; } const b = a.body; if (!b) return; b.show(true);
      // a phone shows less than half of what an eye would make out at a distance: far animals are drawn a little larger, in a scope they have their true size
      const n = b.node, big = a.big = 1 + 0.75 * cl((a.far - 15) / 70, 0, 1) * cl((2.4 - zoom) / 1.2, 0, 1); n.scale.setScalar(a.scale * big); n.position.set(a.x - O.x, a.y, a.z - O.z); if (a.held && a.bearer) { a.bearer.carry(a, b, dt); return; } // in the mouth of a dog
      if (a.sp.bird) { b.pose(dt, a, this.time); return; }
      // lean with the slope, put each foot on the ground
      footing(a, dt, this.W);
      n.rotation.set(-a.pitch, a.yaw, a.rollG, 'YXZ');
      const every = a.eff < 85 || !a.alive ? 1 : a.eff < 190 ? 2 : 3; a.acc = (a.acc || 0) + dt; if ((this.tick + a.id) % every === 0 && !(a.state === 'dead' && a.deadT > 1.5 && b.done)) { b.pose(Math.min(0.12, a.acc), a.want); a.acc = 0; if (a.state === 'dead' && a.deadT > 1) b.done = true; }
      b.detail(a.eff, this.E.qName !== 'low' && !this.E.lean, a.swim, a.far); b.u.uHeat.value = a.heat; b.u.uWetB.value = Math.min(1, wet * 0.8 + (a.swim ? 0.8 : 0)); b.u.uSnowB.value.x = this.season === 'winter' ? Math.min(0.4, 0.03 + (a.alive ? snowy * 0.2 : 0) + (a.state === 'bed' ? 0.12 : 0)) : 0;
    });
  }
  // the first animal on the bullet's step (scene coordinates given as world x,y,z)
  clearAll() { for (const c of this.cells.values()) for (const h of c.herds) for (const a of h.all) this.drop(a); this.cells.clear(); this.herds = []; this.list = []; }
  dispose() { this.clearAll(); }
}
// lean with the slope, put each foot on the ground
export function footing(a, dt, W) {
  if (a.swim) { a.pitch *= 0.9; a.rollG *= 0.9; return; } const L = a.sp.h * a.scale * 0.55, fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), hf = W.heightAt(a.x + fx * L, a.z + fz * L), hb = W.heightAt(a.x - fx * L, a.z - fz * L), hl = W.heightAt(a.x + fz * L * 0.5, a.z - fx * L * 0.5), hr = W.heightAt(a.x - fz * L * 0.5, a.z + fx * L * 0.5); const p = Math.atan2(hf - hb, 2 * L), r = Math.atan2(hl - hr, L), k = Math.min(1, dt * 7), st = a.alive ? 0.8 : 1; a.pitch += (cl(p, -0.7, 0.7) * st - a.pitch) * k; a.rollG += (cl(r, -0.6, 0.6) * (a.alive ? 0.35 : 1) - a.rollG) * k;
  const f = a.want.foot, on = a.alive && a.eff < 90; if (on) { const lift = [1, -1, 1, -1]; for (let i2 = 0; i2 < 4; i2++) { const fwd = i2 < 2 ? 0.42 : -0.45, sd = lift[i2] * 0.13, wx = a.x + (fx * fwd + fz * sd) * a.sp.h * a.scale, wz = a.z + (fz * fwd - fx * sd) * a.sp.h * a.scale; const plane = a.y + Math.tan(a.pitch) * fwd * a.sp.h * a.scale + Math.tan(a.rollG) * sd * a.sp.h * a.scale; f[i2] = cl((W.heightAt(wx, wz) - plane) / a.scale, -0.25 * a.sp.h, 0.3 * a.sp.h); } } else f[0] = f[1] = f[2] = f[3] = 0;
}
export { medalOf, midWeight };

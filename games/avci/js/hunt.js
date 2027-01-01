// One hunt: ties the land, the animals, the hunter, the rifle and the display together.
import * as THREE from '../lib/three.module.js';
import { World } from './world.js';
import { Fauna } from './fauna.js';
import { Player, STANCE } from './player.js';
import { Weapon } from './weapon.js';
import { Fx } from './fx.js';
import { Bullet } from './ballistics.js';
import { castBeast, verdict, PART } from './anatomy.js';
import { LEVELS, clear, sense, stepNoise } from './senses.js';
import { GUN, SCOPE, GEAR } from './guns.js';
import { payout, addXp, collect, scoreJobs, fillJobs } from './economy.js';
import { _, U, dec, gems, n0 } from './i18n.js';
import { SPECIES } from './species.js';
import { SEASONS } from './seasons.js';
import { loadTexture } from './assets.js';
import { compassName } from './hud.js';
import { Tracks, glows } from './tracks.js';
import { Cine } from './cine.js';
import { ahead } from './xray.js';
import { Dog, Hound } from './dog.js';
import { Yard, loadArt, loanScope, SPOT } from './range.js';
import { FALLS } from './weather.js';
import { moment } from './post.js';
import { Wild, BOW } from './wild.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x), RAD = Math.PI / 180, TAU = Math.PI * 2;
const TRUNK = [[0.21, 19], [0.27, 20], [0.135, 15], [0.34, 10], [0.21, 19], [0.135, 14], [0.24, 12], [0, 0]];
const ZEROS = [50, 100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000, 1200, 1400, 1600, 1800, 2000, 2400, 2800];
const BINO = [5, 15];
const DRY = { aim: 2, bino: 1, fire: 2, reload: 1, stance: 1 }; // what cannot be done while swimming; 2: a line says so
const NEWS = { yagmur: 'Yağmur başladı. Hayvanlar seni daha zor duyar.', firtina: 'Fırtına çıktı. Rüzgâr mermiyi yana iter.', kar: 'Kar yağmaya başladı. Görüş azalıyor.', tipi: 'Tipi bastırdı. Göz gözü görmüyor.' };
export const TIMES = { dawn: 'Şafak', noon: 'Öğle', dusk: 'Akşam', night: 'Gece' };
export function hourOf(season, time) { const S = SEASONS[season], h = S.dayLen / 2; return time === 'dawn' ? 12.5 - h + 0.7 : time === 'noon' ? 12.2 : time === 'dusk' ? 12.5 + h - 1.6 : 23; }
const TALK = { karaca: 'karaca', alageyik: 'geyik2', geyik: 'geyik', sigin: 'sigin', ren: 'geyik2', kurt: 'kurt2', cakal: 'cakal', tilki: 'tilki', ayi: 'ayi2', bizon: 'bizon', misk: 'bizon2', domuz: 'domuz', ordek: 'ordek', kaz: 'kaz', sulun: 'sulun' }, ROAR = { ayi: 'ayi', kurt: 'ayi2', domuz: 'domuz', bizon: 'bizon', misk: 'bizon2', sigin: 'sigin' };

export class Hunt {
  constructor(app) { this.app = app; this.E = app.engine; this.save = app.save; this.snd = app.sound; this.hud = app.hud; this.inp = app.input; this.base = app.base || ''; this.active = false; this.bul = []; this.world = null; this.v = new THREE.Vector3(); this.fw = new THREE.Vector3(); this.up = new THREE.Vector3(); this.rt = new THREE.Vector3(); this.mz = new THREE.Vector3(); this.eye = new THREE.Vector3(); this.eyeA = []; this.env = {}; this.H = { x: 0, y: 0, z: 0, vx: 0, vz: 0 }; }

  // co: hunting together (coop.js), or null
  // back: where an earlier hunt was left (keep, below)
  // yard: the shooting range instead of a hunt (range.js)
  // week: the hunt of the week, which is the same for everybody (weekly.js)
  // wild: staying alive with an axe (wild.js): how that game stands
  async open(season, time, onP, co = null, back = null, yard = null, week = null, wild = null) {
    const s = this.save.s, seed = wild ? wild.seed : co ? co.set.seed : yard || week ? 7 : s.seed; this.flag = null; this.co = null; this.week = null; this.yard?.dispose(); this.yard = null; this.wild?.dispose(); this.wild = null; if (!this.world || this.world.S.id !== season || this.world.seed !== seed || this.world.wildOn) { this.close(); onP(0.02); if (!this.wood) this.wood = await loadTexture(this.base + 'assets/walnut.webp', { srgb: true, repeat: true, aniso: 2 }); this.world = await World.load(this.E, season, seed, this.base); this.world.onOrigin = () => { this.focusHold = 0; }; }
    const W = this.world; this.co = co; this.week = week; W.speed = wild ? 60 : 30; W.weather.hold = null; W.hour = wild ? wild.h ?? W.S.startHour + 0.9 : back ? back.h : week ? week.hour : hourOf(season, time); W.weather.left = 0; W.weather.goal = null; W.weather.id = null; W.weather.roll(W.hour); W.weather.set(back?.w || week?.weather || (wild && (wild.w || 'parcali')) || W.weather.id, true); if (back || wild?.w) W.weather.blow((back || wild).b); if (week) { W.weather.t = 0; W.weather.blow(week.wind); } if (yard) { await loadArt(this.base); W.hour = 12.5 + W.S.dayLen * 0.2; W.speed = 0; W.expo = 0; W.weather.set('acik', true); } W.tick(0); W.weather.left = yard || week ? 1e9 : 65 + Math.random() * 60; this.wxId = undefined; W.onThunder = (b) => { if (this.active) this.snd.at('gok', b.x, b.z, { x: this.pl.x, z: this.pl.z, yaw: this.pl.yaw }, { ref: 2200, vol: 1, fall: 1.3, rate: 0.80 + Math.random() * 0.25 }); }; if (!co && !yard && !week && !wild) s.last = { season, time };
    if (!this.pl) { this.pl = new Player(W); this.wp = new Weapon(this.E, this.wood); } const P = this.pl; P.W = W; Object.assign(P, { hp: 100, alive: true, stamina: 1, lungs: 1, stance: 0, eye: 1.68, pitch: 0, pulse: 0.15 }); P.onStep = (k, wet, swim) => this.step(k, wet, swim);
    this.pain = 0; if (this.fauna) this.fauna.dispose(); if (this.fx) this.fx.dispose(); this.fx = new Fx(this.E, W); this.tracks = new Tracks(W, this.fx); this.fauna = new Fauna(W, this.E, wild ? { ...LEVELS.easy, k: 0.42, rate: 0.55 } : LEVELS[co ? co.set.level : week ? 'hard' : s.set.level] || LEVELS.hard, co ? co.store() : week ? week.box : wild || s, this.base); this.fauna.up = week?.sp; this.fauna.brisk = !!co; this.hook(); this.dog?.drop(); this.dog?.dispose(); this.dog = yard || wild ? null : new Dog(this); if (yard) this.fauna.ids = []; else if (!wild) Hound.load(this.base); this.trail = false; this.pace = 1; this.shotT = this.voiceT = this.clashT = -999; if (week) this.voiceT = this.clashT = W.time - 50; this.voices = []; fillJobs(s, season); this.track = null; this.claimed = []; this.bul.length = 0; this.aim = this.bino = false; this.zoomT = 0; this.tagged = new Set(); this.spots = new Set(); this.scentT = 0; this.range = 0; s.seen = s.seen || {}; this.seen = s.seen[season] = (s.seen[season] || []).slice(-12);
    if (yard) this.yard = new Yard(this, yard); if (wild) { P.hp = wild.hp; this.ear = this.ear || { x: 0, z: 0, yaw: 0 }; this.wild = new Wild(this, wild); this.beasts(); } this.outfit(); if (this.w) this.resize(this.w, this.h); const old = co || yard || week || wild ? null : back ? { x: back.x, z: back.z, yaw: back.y, stay: 1 } : s.spot[season], at = wild ? (wild.x === null ? Wild.place(W, wild.seed) : { x: wild.x, z: wild.z, yaw: wild.y }) : co ? await co.place(true) : yard ? SPOT : week ? { x: week.x, z: week.z, yaw: week.yaw, low: true, ahead: week.key } : (old && (old.stay ? old : this.inView(old))) || this.seek(old ? [old.x, old.z] : this.start(season), true); if (old) delete old.stay; if (wild && wild.x === null) { wild.x0 = at.x; wild.z0 = at.z; this.fauna.visit(at.x, at.z, ['karaca', 'karaca', 'alageyik'], 95, 140); } W.setOrigin(at.x, at.z, true); P.place(at.x, at.z, at.yaw ?? 0); this.ahead = at.herd?.key || at.ahead || this.ahead; if (at.low || back?.s === 1) this.duck(); else this.low = false; if (back) { P.pitch = back.p; P.hp = back.hp; if (back.s === 2) { P.setStance(2); P.eye = P.tall = STANCE[2].eye; } this.ahead = null; } this.back = back || (wild?.a ? { a: wild.a } : null); if (yard) P.pitch = 0.055; onP(0.12); await this.settle(onP, 0.12, 0.96, 26000); if (!back && !yard && !wild) this.clearView(); if (wild && wild.x === null) this.wild.clear(); this.dog?.join();
    onP(1); this.active = true; this.inp.clear(); return true;
  }
  close() { this.active = false; this.cine?.stop(this); this.shotOf = null; this.co?.clear(); this.co = this.week = null; this.yard?.dispose(); this.yard = null; this.wild?.dispose(); this.wild = null; this.dog?.dispose(); this.dog = null; if (this.fauna) { this.fauna.dispose(); this.fauna = null; } if (this.fx) { this.fx.dispose(); this.fx = null; } if (this.world) { this.world.dispose(); this.world = null; } this.bul.length = 0; }
  // ---- leaving and coming back. Where a hunt alone stands: the place, the hour, the wind and the herds around, small enough to be saved with everything else
  keep() {
    const W = this.world, P = this.pl, F = this.fauna, w = W?.weather; if (this.wild) { if (P?.alive && F) { this.wild.pack(); this.save.touch(); } return null; } if (!w || !F?.herds.length || !P?.alive || this.co || this.yard || this.week || W.seed !== this.save.s.seed) return null; const hurt = F.list.find((a) => a.hits.length && !a.claimed);
    return { v: 1, e: W.S.id, h: +W.hour.toFixed(3), d: this.save.s.day, x: +P.x.toFixed(1), z: +P.z.toFixed(1), y: +P.yaw.toFixed(3), p: +P.pitch.toFixed(3), s: P.stance, hp: Math.round(P.hp), w: w.id, b: +w.dir.toFixed(2), a: F.keep(1300), m: hurt ? this.fx.blood.filter((q) => q.id === hurt.id).slice(-40).map((q) => [+q.x.toFixed(1), +q.z.toFixed(1)]) : [] };
  }
  // the herds are there again: every animal goes back to its place
  put(k) { const a = this.fauna.back(k.a); if (!a) return; for (const q of Array.isArray(k.m) ? k.m : []) this.fx.bleed(q[0], q[1], 0.10 + Math.random() * 0.08, a); if (!a.sp.bird && !a.alive) this.fx.calm(a.x, a.z, 1.1 + a.length * 0.8); if (a.state === 'dead') this.track = a; else { this.tagged.add(a); a.tagT = this.world.time; a.mx = a.x; a.mz = a.z; } }
  start(season) { return { spring: [300, 200], summer: [2790, -1560], autumn: [2304, -2048], winter: [512, 1408] }[season] || [0, 0]; }

  // render under the cover until everything near is there
  async settle(onP, a, b, limit) {
    const t0 = performance.now(), W = this.world, eye = this.eye; W.most = 0; let n = 0;
    for (;;) { this.look(0); this.E.cam.fov = this.baseFov; this.E.cam.updateProjectionMatrix(); eye.x = this.pl.x; eye.z = this.pl.z; this.pl.y = W.heightAt(eye.x, eye.z); eye.y = this.pl.y + 1.68; W.tick(0); W.update(eye, 0.016, 1, 30); const r = W.ready(); onP(a + (b - a) * Math.min(1, r)); n++; if ((r >= 1 && n > 4) || performance.now() - t0 > limit) break; await new Promise((k) => setTimeout(k, 14)); }
    if (this.wild) { const C = this.wild.camp; C.eager = true; C.around(this.pl.x, this.pl.z); C.eager = false; } this.pl.place(this.pl.x, this.pl.z); this.hunter(0); this.fauna.eager = true; this.fauna.update(0.02, this.H, this.envNow(), 1); if (this.back) { const k = this.back; this.back = null; this.put(k); } const ids = new Set(this.fauna.herds.filter((h) => Math.hypot(h.x - this.pl.x, h.z - this.pl.z) < 900).map((h) => h.sp.id)); if (this.yard) ids.add('geyik'); for (const id of ids) this.fauna.kit(id); const t1 = performance.now(); while (([...ids].some((id) => !this.fauna.hides[id]) || (this.dog && !Hound.kit)) && performance.now() - t1 < 6000) await new Promise((k) => setTimeout(k, 40)); this.dog?.join();
    for (let k = 0; k < 3; k++) { this.frame(0.016, true); await new Promise((q) => setTimeout(q, 8)); } this.fauna.eager = false; this.calm = 0;
    const c = this.E.cam.position, f = this.fw, L = this.fauna.samples(c.x + f.x * 5, c.y - 0.5, c.z + f.z * 5), own = L.find((b) => b.rig); this.E.prime(() => W.render({ viewModel: true })); await new Promise((q) => setTimeout(q, 8)); if (own) this.film.warm(own); for (const b of L) b.dispose(); // neither the first turn nor the first shot may stutter
  }

  // arriving at a herd the hunter is already crouched and still, so that the animals can be close enough to be seen well. Standing up, or pushing the stick all the way, ends that
  duck() { const P = this.pl; P.setStance(1); P.eye = P.tall = STANCE[1].eye; P.still = 6; this.low = true; this.lowT = 0; }
  // [closest a crouched, still hunter goes unseen, distance from which that kind of animal is made out well]
  reach2(sp) { const n = this.world.night || 0, ne = sp.active === 'night' ? 0.72 : sp.active === 'dusk' ? 0.5 : 0.28, low = sp.eye * this.fauna.level.k * 0.30 * (ne + (1 - ne) * (1 - 0.9 * n)); return [low, cl(Math.max(sp.h * 85 * (1 - 0.35 * n), low), 45, 170)]; }

  // the nearest dry and gentle place to a goal that keeps away from every herd: nobody travels right in front of the game
  apart(x, z, R = 320) {
    const F = this.fauna, L = this.world.land, memo = new Map(), cell = (i, j) => { const k = i + ',' + j; let q = memo.get(k); if (!q) memo.set(k, q = (F.cells.get(k)?.herds || F.fill(i, j)).filter((h) => !h.sp.bird && h.all.some((a) => a.alive))); return q; };
    const near = (px, pz) => { const i = Math.floor(px / 512), j = Math.floor(pz / 512); let m = 1e9; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) for (const h of cell(i + a, j + b)) for (const q of h.all) if (q.alive) m = Math.min(m, Math.hypot(q.x - px, q.z - pz)); return m; }, ok = (px, pz) => { const y = L.height(px, pz); return y > 0.5 && Math.hypot(L.height(px + 4, pz) - y, L.height(px, pz + 4) - y) / 4 < 0.8; };
    let best = [x, z], bs = -1e9; for (let r = 0; r <= 1300; r += 50) { const n = r ? Math.min(24, 7 + Math.round(r / 40)) : 1, a0 = r * 0.37; for (let k = 0; k < n; k++) { const a = a0 + (k / n) * TAU, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (!ok(px, pz)) continue; const d = near(px, pz); if (d >= R) return [px, pz, r]; const v = d - r * 0.12; if (v > bs) { bs = v; best = [px, pz, r]; } } } return best;
  }

  // never arrive in the middle of a herd
  async backOff() {
    const P = this.pl, L = this.world.land, n = this.fauna.nearest(P, (a) => !a.sp.bird); if (!n || n.d > (this.low ? Math.max(36, this.reach2(n.a.sp)[0] * 0.75) : 70)) return; const a = n.a, g = Math.atan2(P.x - a.x, P.z - a.z), D = Math.max(this.reach2(a.sp)[1], this.low ? 0 : 125); let best = null, bs = -1e9;
    for (let k = -5; k <= 5; k++) { const x = a.x + Math.sin(g + k * 0.55) * D, z = a.z + Math.cos(g + k * 0.55) * D; if (L.height(x, z) < 0.6) continue; const v = this.inSight(a.herd, x, z, P.eye) - Math.abs(k) * 0.08; if (v > bs) { bs = v; best = [x, z]; } }
    if (!best) return; P.place(best[0], best[1], Math.atan2(a.x - best[0], a.z - best[1])); for (const o of a.herd.all) if (o.alive) o.aware = 0; await this.settle(() => {}, 0, 1, 5000);
  }

  // do not begin with a trunk in the face: step aside to the most open spot close by
  clearView() {
    const P = this.pl, W = this.world, s = Math.sin(P.yaw), c = Math.cos(P.yaw), herd = this.ahead && this.fauna.herds.find((h) => h.key === this.ahead && Math.hypot(h.x - P.x, h.z - P.z) < 420); let best = null, bs = 1e9; this.ahead = null;
    for (let k = 0; k < 22; k++) { const a = k * 2.4, r = k ? 1.5 + k * 0.6 : 0, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (W.heightAt(x, z) < 0.4) continue; let v = r * 0.05; if (herd) v += (1 - this.inSight(herd, x, z, P.eye)) * 4; W.plants.near(x, z, 22, (T, i) => { const dx = T[i] - x, dz = T[i + 2] - z, d = Math.max(0.1, Math.hypot(dx, dz)), f = (dx * s + dz * c) / d, big = T[i + 5] === 7 ? 0.6 : 1; if (d < 1.6) v += 8 * big; if (f > 0.7) v += big * (1 - d / 23) * (f > 0.94 ? 3 : 1); }); if (v < bs) { bs = v; best = [x, z]; } }
    if (best) P.place(best[0], best[1], P.yaw);
  }

  // how much of a herd the hunter sees from a place (0..1): the backs, and the bodies down to the knees
  inSight(h, x, z, eye = 1.68) {
    const L = this.world.land, y = L.height(x, z) + eye, H = (p, o) => L.height(p, o); let top = 0, sum = 0, n = 0; for (const a of h.all) { if (!a.alive || n > 3) continue; const g = L.height(a.x, a.z), t = a.sp.h * a.scale; let v = clear(L, a.x, g + t * 0.85, a.z, x, y, z, H); if (v > 0.1 && n < 3) v = v * 0.45 + 0.55 * clear(L, a.x, g + t * 0.32, a.z, x, y, z, H); n++; sum += v; top = Math.max(top, v); }
    return n ? top * 0.6 + (sum / n) * 0.4 : 0;
  }
  // the place where the last hunt ended, if a calm herd is in plain view from there
  inView(p) {
    const F = this.fauna, i = Math.floor(p.x / 512), j = Math.floor(p.z / 512); let best = null, bs = 0.42; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) for (const h of F.cells.get((i + a) + ',' + (j + b))?.herds || F.fill(i + a, j + b)) {
      if (h.sp.bird || !h.all.length) continue; const d = Math.hypot(h.x - p.x, h.z - p.z), [low, near] = this.reach2(h.sp); if (d < low || d > near * 1.35) continue; const v = this.inSight(h, p.x, p.z, 1.1); if (v > bs) { bs = v; best = h; } }
    if (!best) return null; this.ahead = best.key; this.world.weather.blow(Math.PI / 2 - Math.atan2(p.x - best.x, p.z - best.z)); return { x: p.x, z: p.z, yaw: Math.atan2(best.x - p.x, best.z - p.z) - 0.08, low: true };
  }
  // a place downwind of game: the first hunts begin close to it, later ones farther off. at: [x, z] to look around; returns { x, z, yaw, herd }
  seek(at, first, want) {
    const fresh = first && this.save.s.stats.kills < 3, F = this.fauna, W = this.world, L = W.land, w = W.weather, ci = Math.floor(at[0] / 512), cj = Math.floor(at[1] / 512), jobs = this.save.s.jobs.map((j) => j.sp).filter(Boolean), night = W.night || 0, memo = new Map(), cell = (i, j) => { const k = i + ',' + j; let q = memo.get(k); if (!q) memo.set(k, q = (F.cells.get(k)?.herds || F.fill(i, j)).filter((h) => h.all.length)); return q; }; let best = null, bs = -1e9; this.seen = this.seen || []; const hour = W.hour; if (!first) W.hour = (hour + 0.25) % 24; // where the herds will be on arrival
    for (let r = 0; r <= 6; r++) {
      const ring = []; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r) ring.push(...cell(ci + i, cj + j));
      for (const h of ring) {
        const sp = h.sp, d = Math.hypot(h.x - at[0], h.z - at[1]); if ((!first && d < 420) || this.seen.includes(h.key)) continue;
        let v = -d * (first ? 0.0006 : 0.0012) + (want ? (sp.id === want ? 5 : -2) : !fresh && jobs.includes(sp.id) ? 0.9 : 0) - (sp.h < 0.35 ? 0.35 : 0) - (sp.bird ? 0.5 : 0) + Math.random() * (fresh ? 0.5 : 0.9); if (!fresh) v += Math.min(0.8, sp.pay / 9000); else if (!sp.bird) v += sp.fierce ? 0.6 : sp.pay < 900 ? 0.4 : sp.pay < 3000 ? 1.5 : 0;
        if (v + 2.4 < bs) continue;
        // crouch where the wind comes from the herd (when a hunt begins the wind turns to suit); dry, not too steep, with a view, close enough to make the animals out and no closer than they would notice, clear of other herds
        const [low, near0] = this.reach2(sp), near = first ? Math.min(210, near0 * (1 + cl((this.save.s.stats.kills - 3) / 14, 0, 1) * 0.6)) : cl(near0 * 2.4, 210, 300), N = first ? 14 : 5; // on the way from one herd to the next the hunter has to stalk the last stretch
        for (const m of [1, 1.15, 0.87, 1.32]) for (let k = 0, q = near * m; k < N && (q >= low || m === 1); k++) {
          const a = first ? (k / N) * 6.2832 : Math.atan2(w.wx, w.wz) + (k - 2) * 0.32, x = h.x + Math.sin(a) * q, z = h.z + Math.cos(a) * q, y = L.height(x, z); if (y < 0.6) continue; const sl = Math.hypot(L.height(x + 4, z) - y, L.height(x, z + 4) - y) / 4; if (sl > 0.6) continue;
          const see = this.inSight(h, x, z, 1.1); let c = v + see * 2.4 - (see < 0.3 ? 1.6 : 0) - L.forest(x, z, y, sl) * 0.7 - sl - (first ? 0 : Math.abs(k - 2) * 0.12) - Math.abs(m - 1) * 0.5; if (c < bs) continue; const wx = first ? Math.sin(a) : w.wx, wz = first ? Math.cos(a) : w.wz, mi = Math.floor(x / 512), mj = Math.floor(z / 512); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of cell(mi + i, mj + j)) if (o !== h && !o.sp.bird) { const n = Math.hypot(o.x - x, o.z - z); if (n < 170) c -= (o.sp.fierce ? 2 : 0.8) * Math.min(1, 1.4 - n / 170); else if (n < o.sp.nose * 0.9 && ((o.x - x) * wx + (o.z - z) * wz) / n > 0.78) c -= 0.5; /* they would smell the hunter */ }
          if (c > bs) { bs = c; best = { x, z, a, yaw: Math.atan2(h.x - x, h.z - z) - 0.02 - Math.random() * 0.12, herd: h, low: true }; }
        }
      }
      if (best && r >= (want ? 4 : 2)) break;
    }
    W.hour = hour; this.ahead = best?.herd.key; if (!best) return { x: at[0], z: at[1], yaw: 0 }; this.seen.push(best.herd.key); if (this.seen.length > 12) this.seen.shift(); if (first) w.blow(Math.PI / 2 - best.a + (Math.random() - 0.5) * 0.5); return best;
  }

  // ------------------------------------------------------------------ equipment
  outfit() {
    const s = this.save.s, P = this.pl, Y = this.yard, g = this.gun = GUN[Y?.gun || s.gun] || GUN.mosin, own = (k) => !!s.gear[k]; let sc = SCOPE[s.scope[g.id]]; if (!sc || !s.scopes.includes(sc.id)) sc = SCOPE[s.scopes[0]]; if (Y?.gun && !s.guns.includes(g.id)) sc = loanScope(g); this.scope = sc; this.zoom = cl(s.zoom[sc.id] || 5, sc.zoom[0], sc.zoom[1]); this.bz = this.bz || 10; this.zo = 0; const kit = { scope: sc, supp: own('supp') && s.use.supp, bipod: own('bipod') && s.use.bipod };
    s.ammo = s.ammo || {}; this.wp.equip(g, kit, Y ? g.mag : Math.min(g.mag, s.ammo[g.id] ?? g.mag)); if (this.wp.mag <= 0) this.wp.mag = g.mag; const sea = this.world.S.id; const suit = GEAR.find((q) => q.camo && q.camo.includes(sea) && own(q.id)); P.camo = suit ? 0.72 : 1; this.wp.dress(suit?.id); P.boots = own('boots'); P.bipod = kit.bipod; P.steady = 1 - 0.12 * s.perks.hands; P.air = 1 + 0.18 * s.perks.lungs; P.sneak = 1 - 0.12 * s.perks.steps;
    s.zero = s.zero || {}; this.setZero(Y ? 100 : s.zero[g.id] || 100); if (this.wild) { this.gun = BOW; P.camo = 1; P.boots = false; P.bipod = false; P.steady = 1; }
  }
  // in the first two days of the game of staying alive no wolves and bears come near
  beasts() { const F = this.fauna; if (!this.wild || !F) return; F.guests = this.wild.S.guests = this.wild.S.guests || []; const all = F.every || (F.every = F.ids); F.ids = this.wild.S.d < 3 ? all.filter((id) => id !== 'kurt' && id !== 'ayi') : all; }
  // the setting of the sight nearest to a distance
  zeroFor(d) { return ZEROS.filter((q) => q <= Math.max(200, this.gun.range)).reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a)); }
  setZero(z) { const g = this.gun; z = ZEROS.filter((q) => q <= Math.max(200, g.range)).reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a)); if (!this.yard) this.save.s.zero[g.id] = z; this.solveT = this.world.temperature(); this.wp.solve(z, this.solveT, Math.max(0, this.pl.y)); }
  zeroStep(d) { const L = ZEROS.filter((q) => q <= Math.max(200, this.gun.range)), i = L.indexOf(this.wp.zero); this.setZero(L[cl(i + d, 0, L.length - 1)]); this.snd.play('tick', { vol: 0.6 }); }

  resize(w, h) { this.w = w; this.h = h; const p = w < h; this.baseFov = p ? 68 : this.wild ? 46 : 33; // on a small screen a wide view makes every animal a dot
    this.E.viewCam.fov = p ? 62 : 50; this.E.viewCam.updateProjectionMatrix(); if (this.wp) this.wp.portrait = p; const r = p ? w * 0.475 : h * 0.465; this.circle = { x: w / 2, y: h / 2, r }; this.hud.el.style.setProperty('--cb', Math.round(h / 2 + r) + 'px'); }
  get glass() { return this.aim || this.bino; }
  get mag() { return this.bino ? this.bz : this.zoom; }
  // nearest and farthest the glass at the eye can show
  get span() { return this.bino ? BINO : this.scope.zoom; }

  key(a, on) {
    if (!this.active) return; if (a === 'mic') { if (!on) this.app.voice.toggle(); return; } const P = this.pl, s = this.save.s; if (this.cine?.on) { if (on) this.cine.stop(this); return; } if (this.wild?.key(a, on)) return; if (this.yard && ['map', 'call', 'med', 'dog', 'trail', 'shout', 'sig'].includes(a)) return;
    if (P.swim && DRY[a]) { if (on && DRY[a] > 1) this.hud.note(_('Yüzerken ateş edemezsin. Önce kıyıya çık.'), 3); return; }
    switch (a) {
      case 'aim': if (!on) return; if (this.bino) this.bino = false; this.aim = !this.aim; this.snd.play('tick', { vol: 0.4, rate: 0.7 }); break;
      case 'bino': if (!on) return; if (this.aim) this.aim = false; this.bino = !this.bino; break;
      case 'fire': if (on) this.fire(); break;
      case 'breath': P.holding = on; if (on) this.snd.play('breath', { vol: 0.3, rate: 1.25 }); break;
      case 'reload': if (on && this.wp.reload()) this.snd.play('tick', { vol: 0.2 }); break;
      case 'stance': if (on) { this.low = false; P.setStance((P.stance + 1) % 3); this.snd.play('grass0', { vol: 0.35, rate: 0.7 }); } break;
      case 'zin': this.zooming(1, on); break; case 'zout': this.zooming(-1, on); break;
      case 'zm': if (on) this.zeroStep(-1); break; case 'zp': if (on) this.zeroStep(1); break;
      case 'med': if (on && s.gear.med > 0 && P.hp < 100) { s.gear.med--; P.hp = 100; this.hud.note(_('Yaralar sarıldı')); this.save.touch(); } break;
      case 'call': if (on) this.callOut(); break; case 'shout': if (on) this.co?.shout(); break; case 'sig': if (on) this.co?.signals(); break;
      case 'dog': if (on) this.dog?.send(); break; case 'trail': if (on) this.trail = !this.trail; break;
      case 'menu': if (on) this.app.pause(); break; case 'map': if (on) this.app.openMap(); break;
    }
  }
  // nearer (k > 1) or farther (k < 1); a scope remembers where it was left
  zoomBy(k) { const [a, b] = this.span, z = cl(this.mag * k, a, b); if (this.bino) this.bz = z; else { this.zoom = z; this.save.s.zoom[this.scope.id] = +z.toFixed(2); this.save.touch(); } }
  // a tap on + or − is one step, a finger that stays goes on
  zooming(d, on) { this.zo = on && this.glass ? d : 0; if (!this.zo) return; this.zoT = 0.28; const [a, b] = this.span, z = this.mag; if (d > 0 ? z < b * 0.996 : z > a * 1.004) this.snd.play('tick', { vol: 0.4, rate: d > 0 ? 1.5 : 1.2 }); this.zoomBy(d > 0 ? 1.25 : 0.8); }

  callOut() {
    const s = this.save.s, now = this.world.time; if (now < (this.callT || 0)) { this.hud.note(_('Çağrı için biraz bekle')); return; } const own = GEAR.filter((g) => g.call && s.gear[g.id]); if (!own.length) return; let best = own[0], bd = 1e9; for (const g of own) { const n = this.fauna.nearest(this.H, (a) => g.call.includes(a.sp.id) && a.aware < 0.5); if (n && n.d < bd) { bd = n.d; best = g; } }
    this.callT = now + 9; const F = this.fauna, hot = best.id === 'callD' && F.nearest(this.H, (a) => a.herd.rut && a.male && best.call.includes(a.sp.id) && a.aware < 0.5); F.keen = null; const id = best.id === 'callD' ? (hot && hot.d < 900 && TALK[hot.a.sp.id]) || 'karaca' : best.id === 'callP' ? 'tilki' : bd < 1e9 && this.fauna.nearest(this.H, (a) => best.call.includes(a.sp.id))?.a.sp.bird ? 'ordek' : 'domuz'; this.snd.play(id, { vol: 0.75, rate: best.id === 'callP' ? 1.5 : 1.05 }); const n = this.fauna.call(best.call, this.pl.x, this.pl.z); if (this.co) { this.co.called(best.id); if (this.fauna.mirror) return; } const keen = F.keen; setTimeout(() => { if (this.active) this.hud.note(keen?.alive ? _('{0} çağrına karşılık verdi, {1} yönünden geliyor', _(keen.sp.name), compassName(Math.atan2(keen.x - this.pl.x, keen.z - this.pl.z))) : n ? _('Bir hayvan çağrına döndü') : _('Yanıt yok'), keen ? 5 : 3); }, 2200);
  }

  // ------------------------------------------------------------------ shooting
  fire() {
    const w = this.wp, P = this.pl, g = this.gun; if (!P.alive || this.bino) return; if (!w.ready) { if (w.mag <= 0 && !w.busy) { this.snd.play('dry', { vol: 0.7 }); w.reload(); } return; }
    if (this.co?.blocks()) return;
    const a = w.tab.angle, f = this.fw, u = this.up, r = this.rt, moa = g.moa * 0.000291 * 0.5, spread = this.aim && w.ads > 0.8 ? moa : 0.030, q = Math.sqrt(-2 * Math.log(1 - Math.random() * 0.98)) * 0.62, t = Math.random() * TAU, sx = Math.cos(t) * q * spread, sy = Math.sin(t) * q * spread; const e = P.eyePos(this.eyeA), sight = Math.max(0.035, w.info.eye), d = [0, 1, 2].map((i) => f.getComponent(i) * Math.cos(a + sy) + u.getComponent(i) * Math.sin(a + sy) + r.getComponent(i) * sx), n = Math.hypot(...d), W = this.world.weather;
    const v0 = g.v0 * (1 + (Math.random() - 0.5) * 0.006), b = new Bullet([e[0] - u.x * sight, e[1] - u.y * sight, e[2] - u.z * sight], d.map((x) => (x / n) * v0), g, [W.wx * W.speed, W.wz * W.speed], w.A); b.from = [e[0], e[1], e[2]]; b.near = null; b.seen = new Set(); this.bul.push(b);
    const s = this.save.s, supp = w.kit.supp, Y = this.yard; w.fire(); if (Y) Y.shot(b); else { s.stats.shots++; s.ammo[g.id] = w.mag; } P.recoil(g, supp); P.pulse = Math.min(1, P.pulse + 0.10); this.snd.shot(g, supp); this.save.touch(); const o = this.world.origin, big = g.d > 12 ? 2.2 : g.d > 8 ? 1.5 : 1.1, k = this.aim ? 0 : 0.10; this.fx.flash([e[0] + f.x * 1.05 + r.x * k - u.x * 0.09, e[1] + f.y * 1.05 - 0.09 + r.y * k, e[2] + f.z * 1.05 + r.z * k - u.z * 0.09], [f.x, f.y, f.z], big, supp, this.aim); void o;
    this.shotT = this.world.time; this.fauna.bang(P.x, P.z, g.loud, supp); this.wasAware = null; this.co?.fired(g, supp); if (s.set.cam && !this.co && !Y && this.aim && w.ads > 0.8) this.film.start(this, b);
  }

  // where a short stretch of flight (q to p) meets a trunk, as a share of it; null if it meets none
  trunk(q, p, g, end = 1) {
    if (p[1] - g >= 26) return null; const dx = p[0] - q[0], dz = p[2] - q[2], L2 = dx * dx + dz * dz; let at = null; if (L2 > 1e-6) this.world.plants.near((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, 3.4, (T, k) => { const K = TRUNK[T[k + 5]] || TRUNK[0]; if (!K[0]) return; const tx = T[k] - q[0], tz = T[k + 2] - q[2], u = cl((tx * dx + tz * dz) / L2, 0, 1); if (u >= end) return; const y = q[1] + (p[1] - q[1]) * u - T[k + 1], hT = K[1] * T[k + 3]; if (y < -0.5 || y > hT) return; const R = K[0] * T[k + 3] * (1 - 0.75 * Math.max(0, y) / hT); if (Math.hypot(tx - dx * u, tz - dz * u) < R) at = end = u; }); return at;
  }
  leafy(x, z, r = 3.4) { let any = false; this.world.plants.near(x, z, r, (T, k) => { if ((TRUNK[T[k + 5]] || TRUNK[0])[0]) any = true; }); return any; }

  fly(dt) {
    const O = this.world.origin, W = this.world, H = this.H; for (let i = this.bul.length - 1; i >= 0; i--) {
      const b = this.bul[i]; let left = dt, done = false; while (left > 0 && !done) {
        const h = Math.min(left, 0.0035); left -= h; b.step(h); if (!b.arrow && b.dist > 26 && b.dist - (b.va || 0) > 9 && !this.cine?.on) { b.va = b.dist; this.fx.vapour(b.p, 0.17, Math.max(0.03, b.dist * 0.0009)); } const p = b.p, q = b.q, g = W.heightAt(p[0], p[2]), floor = Math.max(g, 0); let tEnd = 1, what = null; if (p[1] < floor) { const y0 = q[1] - Math.max(W.heightAt(q[0], q[2]), 0), y1 = p[1] - floor; tEnd = cl(y0 / Math.max(1e-6, y0 - y1), 0, 1); what = g < 0 ? 'water' : 'ground'; }
        const wood = this.trunk(q, p, g, tEnd); if (wood !== null) { tEnd = wood; what = 'wood'; } if (this.wild && this.wild.camp.solid(p[0], p[1], p[2])) { tEnd = Math.min(tEnd, 0.5); what = 'wood'; } if (this.yard) { b.yd = this.yard.cast(q, p, tEnd, b); if (b.yd) { tEnd = b.yd.t; what = 'yard'; } }
        // animals
        let hitA = null, hit = null; const cx = (p[0] + q[0]) / 2, cz = (p[2] + q[2]) / 2, seg = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        for (const a of this.fauna.list) {
          if (a.state === 'dead' || b.seen.has(a.id)) continue; const R = 1.6 + a.sp.h * 1.5 * a.scale; if (Math.abs(a.x - cx) > R + seg || Math.abs(a.z - cz) > R + seg) continue; const A = [q[0] - O.x, q[1], q[2] - O.z], B = [p[0] - O.x, p[1], p[2] - O.z]; let r = null;
          if (a.body) { a.body.node.updateMatrixWorld(true); r = a.sp.bird ? a.body.cast(A, B) : castBeast(a.body, A, B); } else { const y = a.y + a.sp.h * a.scale * 0.68, u = cl(((a.x - q[0]) * (p[0] - q[0]) + (y - q[1]) * (p[1] - q[1]) + (a.z - q[2]) * (p[2] - q[2])) / (seg * seg), 0, 1); if (Math.hypot(q[0] + (p[0] - q[0]) * u - a.x, q[1] + (p[1] - q[1]) * u - y, q[2] + (p[2] - q[2]) * u - a.z) < a.sp.h * a.scale * 0.24) r = { t: u, organs: a.sp.bird ? {} : { lung: 0.6 }, legHit: -1, rest: null }; }
          if (r && r.t <= tEnd) { tEnd = r.t; hitA = a; hit = r; what = 'beast'; }
          else if (a.alive) { const y = a.y + a.sp.h * a.scale * 0.7, u = cl(((a.x - q[0]) * (p[0] - q[0]) + (a.z - q[2]) * (p[2] - q[2])) / Math.max(1e-6, (p[0] - q[0]) ** 2 + (p[2] - q[2]) ** 2), 0, 1), nx = q[0] + (p[0] - q[0]) * u, ny = q[1] + (p[1] - q[1]) * u, nz = q[2] + (p[2] - q[2]) * u, m = Math.hypot(nx - a.x, ny - y, nz - a.z); if (!b.near || m < b.near.m) b.near = { m, dy: ny - y, side: (nx - a.x) * this.rt.x + (nz - a.z) * this.rt.z, a }; }
        }
        if (what) { const x = q[0] + (p[0] - q[0]) * tEnd, y = q[1] + (p[1] - q[1]) * tEnd, z = q[2] + (p[2] - q[2]) * tEnd; b.at = [x, y, z]; done = true; this.land(b, what, hitA, hit); }
      }
      if (!done && b.p[1] - Math.max(0, W.heightAt(b.p[0], b.p[2])) < 6) { /* passes low: animals hear the crack */ if (!b.cr || b.dist - b.cr > 40) { b.cr = b.dist; if (b.speed() > 330 && b.dist > 60) { this.fauna.crack(b.p[0], b.p[2], 14); this.co?.passed(b); } } }
      if (done || b.t > 7 || b.dist > 4200) { this.bul.splice(i, 1); if (!done) { this.yard?.ended(b); this.missed(b); } }
    } void H;
  }
  land(b, what, a, hit) {
    const [x, y, z] = b.at, P = this.pl, ear = this.ear; if (what === 'beast') { this.struck(a, hit, b); return; } if (b.arrow) { this.wild?.stick(b, what); this.fauna.crack(x, z, 7); this.missed(b); return; } if (what === 'yard') { this.yard.hit(b, b.yd); return; } this.yard?.ended(b); const far = this.yard ? 1 + b.dist / 320 : 1; // where it struck shows through the glass
    const surf = what === 'wood' ? 'wood' : what === 'water' ? 'water' : this.world.snowAt(x, z) > 0.5 ? 'snow' : 'dirt'; this.fx.impact(x, y, z, surf, (this.gun.d > 12 ? 1.8 : 1) * far); this.snd.at(what === 'water' ? 'splash' : 'dirt', x, z, ear, { ref: 26, vol: 0.9 }); this.fauna.crack(x, z, 26); this.co?.landed(x, y, z, surf, this.gun.d > 12 ? 1.8 : 1); this.missed(b); void P;
  }
  missed(b) { const n = b.near; if (n && n.m < 3.2 && n.a.alive) { const f = (v) => U.m(dec(Math.max(0.1, Math.abs(v)))); this.hud.note(Math.abs(n.dy) >= Math.abs(n.side) ? (n.dy > 0 ? _('Iska: {0} üstünden geçti', f(n.dy)) : _('Iska: {0} altından geçti', f(n.dy))) : n.side > 0 ? _('Iska: {0} sağından geçti', f(n.side)) : _('Iska: {0} solundan geçti', f(n.side))); } }

  struck(a, hit, b) {
    const E = b.energy(), v = verdict(hit, E * (b.gun.cut || 1), a.sp, this.gun), s = this.save.s, P = this.pl, d = Math.hypot(a.x - P.x, a.z - P.z), was = a.hits.length; s.stats.hits++; if (!was) { a.first = { x: a.x, z: a.z, unseen: a.aware < 0.35 || (a.state !== 'flee' && a.why === 'shot'), t: this.world.time }; } a.dist = d; a.lastPart = v.part; if (b.arrow) { v.pelt = 1; a.arrows = (a.arrows || 0) + 1; this.wild?.dart(a, hit); } const [x, y, z] = b.at, sp = b.speed(), dir = [b.v[0] / sp, b.v[1] / sp, b.v[2] / sp];
    this.fx.flesh(x, y, z, dir); this.snd.at('hit', x, z, this.ear, { ref: 40, vol: 1 }); if (hit.rest && a.body?.wound) { const m = a.marks || (a.marks = []); const w = [m.length, hit.rest[0], hit.rest[1], hit.rest[2], 0.05 + a.sp.h * 0.03]; m.push(w); a.body.wound(...w); }
    const S = a.alive ? moment(this, a, b, dir) : null; if (S) { a.stood = Object.assign(S, { way: hit.way || null, force: v.force, mach: sp / b.c, dist: d, part: a.sp.bird ? '' : v.part, gun: this.gun, supp: !!this.wp.kit.supp, pic: null }); } a.shot(v, hit, P.x, P.z); if (b.arrow && a.alive) { a.sapped = true; a.fleeLeft = Math.min(a.fleeLeft, 35 + Math.random() * 40); } this.fauna.crack(a.x, a.z, 60); this.co?.struck(a, v, [x, y, z], dir); if (a.alive) { this.fx.bleed(a.x, a.z, 0.12 + a.sp.h * 0.06, a); this.tagged.add(a); a.tagT = this.world.time; a.mx = a.x; a.mz = a.z; } if (ROAR[a.sp.id] && a.alive && Math.random() < 0.5) this.snd.at(ROAR[a.sp.id], a.x, a.z, this.ear, { ref: 30, vol: 0.6 });
    if (hit.way && a.body?.rig && !a.sp.bird) { a.pic = this.film.ray.photo(a.body, hit.way, v.force); const names = [...new Set(hit.way.list.map((o) => o.k))]; a.parts = names; if (S) { S.pic = a.pic; S.parts = names; } if (s.set.cam && !this.co && this.film.inside(this, a, hit, b, v.force)) { this.hud.wound({ part: _(PART[v.part]), way: names.length > 1 ? names.map((k) => _(PART[k])).join(' › ') : '', data: `${_(a.sp.name)} · ${U.m(d)} · ${U.ms(sp)} · ${U.j(E)}` }); this.save.touch(); return; } }
    this.hud.note(`${_(PART[v.part])} · ${U.m(d)}`); this.save.touch();
  }
  get film() { return this.cine || (this.cine = new Cine(this.E)); }
  // the insides of the animals in reach are built a little in every picture, long before a shot
  // work for later, done while the hunter looks straight ahead: the insides of the animals met so far, and the kinds that may turn up next
  prepare(dt) { const F = this.fauna, L = F.hides; if (this.calm < 0.4 || this.cine?.on) return; for (const id in L) { const h = L[id]; if (h && h.j && !h.xr && F.herds.some((q) => q.sp.id === id && q.lead?.far < 700)) { ahead(h, 1); return; } } this.lnT = (this.lnT ?? 5) - dt; if (this.lnT <= 0) { this.lnT = 3; F.learn(); } }

  hook() {
    const F = this.fauna, on = F.on; on.flee = (h, a) => { this.co?.moved(h); if (a.far < 260 && !h.told && !(this.co && a.who?.id)) { h.told = true; if (a.why !== 'shot') { this.save.s.stats.spooked++; const n = { eye: '{0} seni gördü ve kaçtı', ear: '{0} seni duydu ve kaçtı', nose: '{0} kokunu aldı ve kaçtı', herd: '{0} ürktü ve kaçtı' }[a.why]; if (n) this.hud.note(_(n, _(a.sp.name))); } setTimeout(() => { h.told = false; }, 20000); } if (a.sp.bird) this.snd.at('kanat', a.x, a.z, this.ear, { ref: 26, vol: 0.9 }); else if (a.far < 120) this.snd.at('kosu', a.x, a.z, this.ear, { ref: 16, vol: 0.7 }); };
    on.push = (h) => { this.co?.moved(h); if (h.lead?.far < 120) this.snd.at('kosu', h.lead.x, h.lead.z, this.ear, { ref: 16, vol: 0.5 }); };
    on.hoof = (h, a) => { this.co?.moved(h); if (h.hoofT && this.world.time - h.hoofT < 6) return; h.hoofT = this.world.time; if (a.sp.bird) this.snd.at('kanat', a.x, a.z, this.ear, { ref: 26, vol: 0.9 }); else if (a.far < 120) this.snd.at('kosu', a.x, a.z, this.ear, { ref: 16, vol: 0.7 }); };
    on.charge = (a) => { if (a.prey?.id) this.co?.warn(a); else { this.hud.note(_('{0} saldırıyor!', _(a.sp.name)), 3); this.dog?.ward(a); } this.snd.at(ROAR[a.sp.id] || 'ayi', a.x, a.z, this.ear, { ref: 45, vol: 1, now: 1 }); this.tagged.add(a); a.tagT = this.world.time; a.mx = a.x; a.mz = a.z; };
    on.hit = (a, dmg, prey) => { if (prey?.id) this.co?.bitten(prey.id, dmg, a.sp.id); else this.bite(dmg, a.sp); };
    // the rut is heard from afar: the compass shows for a moment where the roar came from
    on.roar = (a) => { const W = this.world, d = a.far, k = TALK[a.sp.id]; if (d > 1100) return; if (k && a.sp.id !== 'keci') this.snd.at(k, a.x, a.z, this.ear, { ref: 110, vol: 0.95, rate: 1.08 - a.grow * 0.2 + Math.random() * 0.05, now: 1 }); if (this.co?.mode && d > 500) return; const V = this.voices; V.push({ x: a.x, z: a.z, t: W.time, a }); if (V.length > 4) V.shift(); if (a.inView && d < 140 && W.temperature() < 13) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw), r = a.arm * 0.9; for (let i = 0; i < 3; i++) setTimeout(() => { if (this.active) this.fx.breath([a.x + s * r, a.y + a.sp.h * a.scale * 1.65, a.z + c * r], [s, 0.5, c]); }, 300 + i * 420); } if (W.time - this.voiceT > 75 && !this.glass && !(this.wild && !this.wild.S.own.bow) && a.sp.id !== 'keci' && !(this.week && a.sp.id !== this.week.sp)) { this.voiceT = W.time; this.hud.note(_('Kızışma dönemi: {0} böğürüyor, {1} yönünde, yaklaşık {2}', _(a.sp.name), compassName(Math.atan2(a.x - this.pl.x, a.z - this.pl.z)), U.m(Math.round(d / 50) * 50 || 50)), 4); } };
    // two animals fight: antlers clatter, heavy heads crash together, tusks and teeth make their owners scream
    on.clash = (x, z, a, K = 'lock') => {
      const r = Math.random(), S = this.snd, E = this.ear, n = r < 0.5 ? 0 : 1; if (K === 'lock') S.at('boynuz' + n, x, z, E, { ref: 48, vol: 1, rate: 0.92 + Math.random() * 0.2, now: 1 });
      else if (K === 'butt') { S.at('boynuz' + n, x, z, E, { ref: 60, vol: 1, rate: 0.60 + a.sp.h * 0.02 + r * 0.08, now: 1 }); S.at('thud', x, z, E, { ref: 40, vol: 1, rate: 0.7, now: 1 }); }
      else if (K === 'tusk') { S.at('thud', x, z, E, { ref: 20, vol: 0.7, rate: 1.1, now: 1 }); if (r < 0.6) S.at('domuz', x, z, E, { ref: 42, vol: 0.9, rate: 1.0 + r * 0.3, now: 1 }); }
      else if (K === 'snap') { const k = { ayi: 'ayi2', tilki: 'tilki', cakal: 'cakal' }[a.sp.id]; if (r < 0.55) S.at(k && r < 0.22 ? k : 'hirla', x, z, E, { ref: 30, vol: 0.9, rate: a.sp.id === 'ayi' ? 0.6 : a.sp.id === 'kurt' ? 0.85 : 1.25, now: 1 }); }
      else S.at('thud', x, z, E, { ref: 10, vol: 0.5, rate: 1.5 });
      if (a.far < 420 && this.world.time - this.clashT > 90 && !(this.wild && !this.wild.S.own.bow) && !(this.co?.mode && a.far > 260)) { this.clashT = this.world.time; const to = compassName(Math.atan2(x - this.pl.x, z - this.pl.z)); this.hud.note(K === 'lock' ? _('İki erkek dövüşüyor, {0} yönünde. Dalgınken yaklaş.', to) : _('Kavga: {0}, {1} yönünde. Dalgınken yaklaş.', _(a.sp.name), to), 4); }
    };
    // wolves after deer, a fox after a hare
    on.raid = (h, g) => { const l = h.lead, T = TALK[l.sp.id] || 'kurt'; this.snd.at(T, l.x, l.z, this.ear, { ref: 90, vol: 0.9, now: 1 }); if (l.far < 620 && !this.co?.mode && !(this.wild && !this.wild.S.own.bow)) this.hud.note(_('Av peşinde: {0}, {1} yönünde.', _(l.sp.name), compassName(Math.atan2(l.x - this.pl.x, l.z - this.pl.z))), 4); void g; };
    // a wounded one on the ground: hooves drum on the earth, it cries more and more weakly
    on.kick = (a, u) => { this.dust(a, 2, 0.7); this.snd.at(a.sp.bird ? 'kanat' : 'thud', a.x, a.z, this.ear, { ref: 9, vol: 0.55 * (1 - u * 0.7), rate: 1.2 + Math.random() * 0.4 }); const k = TALK[a.sp.id]; if (k && !a.sp.bird && (a.cry = (a.cry ?? 0.2) - 1) < 0 && u < 0.75) { a.cry = 3 + Math.random() * 3; this.snd.at(k, a.x, a.z, this.ear, { ref: 14, vol: 0.5 * (1 - u), rate: 1.18 + Math.random() * 0.12, now: 1 }); } };
    on.sink = (a, u) => { this.snd.at('thud', a.x, a.z, this.ear, { ref: 11, vol: 0.6 * (1 - u * 0.6), rate: 0.9 }); this.dust(a, 5, 1); };
    on.thud = (a) => this.snd.at('thud', a.x, a.z, this.ear, { ref: 18, vol: 0.8 }); on.blood = (x, z, r, a) => this.fx.bleed(x, z, r, a);
    on.print = (a) => { const s = this.world.S.snow, l = a.pr0; if (a.sp.bird) return; a.od = (a.od || 0) + (l ? Math.min(9, Math.hypot(l[0] - a.x, l[1] - a.z)) : 0); a.pr0 = [a.x, a.z]; const side = (a.stepN = -(a.stepN || 1)); this.fx.decal(a.sp.id === 'tavsan' ? 5 : a.sp.hunter ? 2 : 1, a.x + Math.cos(a.yaw) * side * a.sp.h * 0.10, a.z - Math.sin(a.yaw) * side * a.sp.h * 0.10, (0.030 + a.sp.h * 0.042) * (s ? 1.5 : 1.25), a.yaw, glows(a.od, a.seed) ? a.od / 11 : -1); };
    on.fall = (a) => { a.fellSeen = F.open(a, 220); if (!a.sp.bird) { this.fx.calm(a.x, a.z, 1.1 + a.length * 0.8); this.down(a); } if (!a.sp.bird) this.snd.at('thud', a.x, a.z, this.ear, { ref: 14, vol: 0.7, delay: 0.7 }); }; on.dead = (a) => this.dead(a);
  }
  // one that the hunter hit has broken down where it is not seen: where to look for it
  down(a) {
    if (a.fellSeen || a.part === 'brain' || a.claimed || a.killer !== 'me' || !a.hits.length || a.far > 600 || this.co?.theirs(a)) return; this.tagged.add(a); a.tagT = this.world.time; a.mx = a.x; a.mz = a.z; if (this.dog?.bag === a && this.dog.met) return;
    this.hud.note(_('{0} yere düştü, kıvranıyor: {1} yönünde, {2}', _(a.sp.name), compassName(Math.atan2(a.x - this.pl.x, a.z - this.pl.z)), U.m(Math.round(a.far / 5) * 5 || 5)), 5);
  }
  // earth, snow or blades of grass thrown up by the hooves of one that struggles on the ground
  dust(a, n, k) {
    if (a.sp.bird || a.far > 170 || !a.inView) return; const sn = this.world.snowAt(a.x, a.z) > 0.5, c = sn ? [0.84, 0.88, 0.94, 0.6] : [0.20, 0.17, 0.10, 0.5], h = a.sp.h * a.scale, s = a.roll, sy = Math.sin(a.yaw), cy = Math.cos(a.yaw);
    for (let i = 0; i < n; i++) { const f = (Math.random() < 0.5 ? 0.45 : -0.5) * h, r = (0.45 + Math.random() * 0.4) * h * s; this.fx.puff([a.x + sy * f + cy * r, a.y + 0.05, a.z + cy * f - sy * r], [cy * s * (0.4 + Math.random() * 1.2) * k, (0.7 + Math.random() * 1.3) * k, -sy * s * (0.4 + Math.random() * 1.2) * k], c, [0.03, (0.10 + Math.random() * 0.16) * (0.6 + h * 0.5)], 0.45 + Math.random() * 0.35, { g: 3.4, drag: 2.4 }); }
  }
  bite(dmg, sp) { const w = this.wild; if (w) { if (w.t - (w.bitT ?? -9) < 1.7) return; w.bitT = w.t; } this.pl.hurt(w ? dmg * 0.5 : dmg); this.pain = 1; this.snd.play('thud', { vol: 1 }); this.snd.play('hit', { vol: 0.8, rate: 0.7 }); this.pl.kickV[0] += (Math.random() - 0.5) * 2.4; this.pl.kickV[1] += 1.6; if (this.aim) this.aim = false; if (this.bino) this.bino = false; if (!this.pl.alive) { if (this.wild) this.wild.faint(sp); else this.app.rescued(sp); } }
  dead(a) { if (!a.hits.length || a.claimed || this.co?.theirs(a)) return; if (this.wild) { this.hud.note(_('{0} yere serildi. Yanına git ve baltayla parçala.', _(a.sp.name)), 4); return; } const d = Math.hypot(a.x - this.pl.x, a.z - this.pl.z), f = a.first || a, run = Math.hypot(a.x - f.x, a.z - f.z); if (a.fellSeen || d < 60 || (run < 30 && d < 900)) this.claim(a, false); else { this.track = a; if (this.dog?.bag !== a) this.hud.note(_('Hayvan gözden kayboldu. Kan izini sür.'), 4); } }
  // a body that has been brought
  take(a) { const F = this.fauna; if (!F) return; this.claimed = this.claimed.filter((c) => c.a !== a); if (!F.list.includes(a)) return; F.remove(a); F.list = F.list.filter((q) => q !== a); this.tagged.delete(a); }
  claim(a, dog) {
    if (a.claimed) return; a.claimed = true; if (this.track === a) this.track = null; const s = this.save.s, W = this.world, f = a.first || { unseen: false }, r = payout(a, { dist: a.dist || 0, part: a.part || a.lastPart || 'flesh', shots: a.hits.length, pelt: a.pelt ?? 1, level: this.co ? this.co.set.level : this.week ? 'hard' : s.set.level, unseen: f.unseen, dog, drive: this.co?.driven(a) }, s); this.co?.claimed(a, f, dog, r);
    s.money += r.total; const up = addXp(s, r.xp); s.kills[a.sp.id] = (s.kills[a.sp.id] || 0) + 1; s.stats.kills++; s.stats.earned += r.total; s.stats.far = Math.max(s.stats.far, Math.round(a.dist || 0)); const old = s.best[a.sp.id], rec = { w: +a.weight.toFixed(1), score: +a.score.toFixed(3), m: r.medal.id, d: Math.round(a.dist || 0), g: a.axe && !a.arrows ? 'axe' : this.gun.id, s: W.S.id }; const best = !old || rec.score > old.score; if (best) s.best[a.sp.id] = rec; const sets = collect(s); s.trophies.push({ sp: a.sp.id, ...rec, pay: r.total }); s.trophies.sort((p, q) => SPECIES[q.sp].pay * (1 + q.score) - SPECIES[p.sp].pay * (1 + p.score)); s.trophies.length = Math.min(40, s.trophies.length);
    const jobs = scoreJobs(s, { sp: a.sp.id, dist: a.dist || 0, part: a.part, medal: r.medal.id, unseen: f.unseen, night: W.night > 0.6, season: W.S.id, shots: a.hits.length }); for (const j of jobs) s.stats.earned += j.pay; fillJobs(s, W.S.id); this.save.touch(); this.save.flush(true); this.claimed.push({ a, t: W.time }); if (!dog) this.dog?.prize(a);
    a.world = W; const Z = a.stood; a.facts = { sp: a.sp.id, m: r.medal.id, w: a.weight, d: Z?.dist || a.dist || 0, part: Z?.part || '', g: Z?.gun.id || this.gun.id, s: W.S.id, pic: Z?.pic || null }; if (Z) this.shotOf = a; this.snd.play('coin', { vol: 0.6 }); this.hud.card({ share: this.app.post.can(a) ? () => this.app.share(a) : null, name: _(a.sp.name), medal: r.medal, total: r.total, rows: r.rows, meta: `${U.kg(a.weight)} · ${U.m(a.dist || 0)} · ${_(PART[a.part || a.lastPart] || '')}`, best: best ? (old ? _('Yeni kişisel rekorun') : _('Kulübende yerini aldı')) : '', jobs, pic: a.pic, sec: this.co?.mode || this.week ? 4 : 8 }); if (this.week) this.app.weekly.took(a, { dist: a.dist || 0, part: a.part || a.lastPart || 'flesh', shots: a.hits.length, unseen: !!f.unseen, medal: r.medal.id }, this.gun); if (this.week && this.app.weekly.done && a.sp.id === this.week.sp) a.facts.badge = _('Haftanın avı') + ' · ' + _('{0} puan', n0(this.app.weekly.done.total)); if (up) setTimeout(() => this.hud.note(_('Seviye {0}: yeni yetenek puanın var', s.level), 4), 1200); if (sets.length) setTimeout(() => { this.snd.play('coin', { vol: 0.7 }); const q = sets[sets.length - 1]; this.hud.note(_('{0} tür avladın, koleksiyon ödülü {1}', q.n, gems(sets.reduce((v, i) => v + i.pay, 0))), 5); }, up ? 5400 : 2600);
  }

  // when it starts to rain, to snow or to storm, a line says so and what it means for the hunt
  skyNews() {
    const w = this.world.weather, id = w.id, was = this.wxId; if (id === was) return; this.wxId = id; if (was === undefined || this.co?.mode) return; const T = NEWS[id] || (FALLS[was] ? _('Hava açılıyor.') : ''); if (T) this.hud.note(NEWS[id] ? _(T) : T, 4);
  }

  // ------------------------------------------------------------------ every frame
  step(k, wet, swim) { if (swim) { const P = this.pl, f = this.fw; this.snd.play('splash', { vol: 0.13 + Math.random() * 0.05, rate: 0.70 + Math.random() * 0.14 }); for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, a = 0.45 + Math.random() * 0.3; this.fx.puff([P.x + f.x * 0.75 + this.rt.x * s * a, 0.04, P.z + f.z * 0.75 + this.rt.z * s * a], [(Math.random() - 0.5) * 0.7, 0.7 + Math.random() * 0.8, (Math.random() - 0.5) * 0.7], [0.75, 0.82, 0.86, 0.45], [0.010, 0.035 + Math.random() * 0.03], 0.45, { g: 5, drag: 1 }); } return; } const g = this.ground(wet); this.snd.step(k, g); if (g === 'snow' && !wet) { const P = this.pl, s = (this.ft = -(this.ft || 1)); this.fx.decal(3, P.x + Math.cos(P.yaw) * s * 0.13, P.z - Math.sin(P.yaw) * s * 0.13, 0.15, P.yaw); } }
  ground(wet) { if (wet) return 'water'; const P = this.pl, L = this.world.land, S = this.world.S, h = P.y; if (this.world.snowAt(P.x, P.z) > 0.5) return 'snow'; const sl = L.slope ? L.slope(P.x, P.z) : 0; if (sl > 0.55 || h > 330) return 'grav'; const f = L.forest(P.x, P.z, h, sl); return f > (S.litter ? 0.14 : 0.32) ? 'leaf' : 'grass'; }
  hunter(dt) { const P = this.pl, H = this.H; H.x = P.x; H.y = P.y; H.z = P.z; H.vx = P.vx; H.vz = P.vz; H.speed = P.speed / P.brisk; H.stance = P.swim ? 2 : P.stance; H.noise = P.noise; H.camo = P.camo; H.scent = this.scentT > 0 ? 0.33 : 1; H.still = P.still; H.tall = P.eye; H.alive = P.alive && !this.ghost; void dt; return H; }
  envNow() {
    const W = this.world, w = W.weather, e = this.env, n = w.now, ext = n.haze * 1e-5 + W.mist; e.wx = w.wx; e.wz = w.wz; e.wind = w.speed; e.light = 1 - W.night * 0.9; e.haze = 3 / Math.max(ext, 1e-5); e.rain = n.rain; this.gT = (this.gT || 0) - 1; if (this.gT <= 0) { this.gT = 12; this.gr = this.ground(this.pl.y < -0.1); } e.crunch = { snow: 1.2, leaf: W.S.litter ? 1.4 : 1.15, grass: 0.9, grav: 1.25, water: 1.6 }[this.gr]; e.boots = this.pl.boots; return e;
  }
  look(dt) { // camera turn: the hunter's own direction, sway and recoil
    const P = this.pl, C = this.E.cam, z = this.zoomT, k = 0.05 + 0.95 * z * z * (3 - 2 * z), tw = P.tw || (P.tw = [0, 0]); void dt; tw[0] = P.yaw + P.sx * k + P.kick[0]; tw[1] = cl(P.pitch + P.sy * k + P.kick[1], -1.45, 1.45); C.rotation.set(tw[1], tw[0] + Math.PI, 0, 'YXZ'); if (this.cine?.on) C.quaternion.copy(this.cine.q); C.updateMatrixWorld(); const e = C.matrixWorld.elements; this.rt.set(e[0], e[1], e[2]); this.up.set(e[4], e[5], e[6]); this.fw.set(-e[8], -e[9], -e[10]);
  }
  // distance to the ground along the line of sight
  reach(max = 2600) { const e = this.eyeA, f = this.fw, W = this.world; let t = 2; while (t < max) { const y = e[1] + f.y * t - Math.max(0, W.heightAt(e[0] + f.x * t, e[2] + f.z * t)); if (y < 0) { let a = t - this.rs, b = t; for (let k = 0; k < 9; k++) { const m = (a + b) / 2; if (e[1] + f.y * m < Math.max(0, W.heightAt(e[0] + f.x * m, e[2] + f.z * m))) b = m; else a = m; } return b; } this.rs = cl(y * 0.45, 0.8 + t * 0.004, 30); t += this.rs; } return 0; }

  // blind: the hunt goes on behind the map or the shop, and nothing is drawn
  // now: the time this picture stands for (ms)
  frame(dt, quiet, blind, now = performance.now()) {
    const W = this.world, P = this.pl, I = this.inp, C = this.E.cam, w = this.wp, s = this.save.s, set = s.set; if (!W) return; const cine = this.cine?.on ? this.cine : null; if (cine) { dt = cine.pace(dt, this); quiet = quiet || cine.on; I.still(); } this.scentT = Math.max(0, this.scentT - dt);
    // zoom and turning
    const goal = this.glass ? 1 : 0; this.zoomT += (goal - this.zoomT) * (1 - Math.exp(-dt * 14)); if (Math.abs(goal - this.zoomT) < 0.004) this.zoomT = goal; const tb = Math.tan(this.baseFov * RAD / 2), full = this.zoomT > 0.9, m = this.wild ? this.wild.zoom : full ? this.mag : 1 + (Math.min(1.9, this.mag) - 1) * this.zoomT; this.m = this.m && full === this.wasFull ? this.m + (m - this.m) * (1 - Math.exp(-dt * 16)) : m; this.wasFull = full; const fov = 2 * Math.atan(tb / this.m); C.fov = fov / RAD; C.updateProjectionMatrix(); const ppr = this.ppr = this.h / 2 / Math.tan(fov / 2), sens = full ? 1.25 * set.scope : 2.3 * set.look; if (I.pinch && this.glass) this.zoomBy(Math.exp(I.pinch)); I.pinch = 0; if (this.zo) { if (!this.glass || quiet) this.zo = 0; else if ((this.zoT -= dt) <= 0) this.zoomBy(Math.exp(this.zo * dt * 1.15)); }
    const tn = this.turn || (this.turn = [0, 0]), tq = this.turnQ || (this.turnQ = [0, 0]); if (quiet) { tn[0] = tn[1] = 0; I.still(); } else { I.turned(now, tq); tn[0] += tq[0]; tn[1] += tq[1]; } const spin = quiet ? 0 : I.held(dt, this.glass ? 54 : 30); if (!quiet) this.calm = tq[0] || tq[1] || spin ? 0 : (this.calm || 0) + dt; const gl = this.glass ? 1 - Math.exp(-dt * 32) : 1, ax = tn[0] * gl, ly = tn[1] * gl, lx = ax + (spin * dt * ppr * (full ? 0.8 * set.scope / this.m : 2.3 * set.look)) / sens; tn[0] -= ax; tn[1] -= ly; // through a glass a trembling finger is calmed a little
    P.mag = this.glass ? this.mag : 1; P.swing = set.sway ?? 1; if (!quiet) { P.look((lx / ppr) * sens, (ly / ppr) * sens * (set.invert ? -1 : 1)); if (this.low && !this.co?.held) { this.lowT = I.walk.run ? this.lowT + dt : 0; if (P.stance !== 1) this.low = false; else if (this.lowT > 0.45) { this.low = false; P.setStance(0); } } } const env = this.envNow(); P.brisk = this.trail ? 1.45 : 1; P.update(dt, quiet || this.co?.held ? { x: 0, y: 0 } : this.trail ? this.behind(dt, I.walk) : I.walk, this.glass || !!this.wild?.pull, this.wild ? null : this.gun, env); if (P.swim && this.glass) this.aim = this.bino = false; if (this.yard) { this.yard.keep(P); this.yard.step(dt); } W.tick(dt, blind); this.look(dt); P.eyePos(this.eyeA); const eye = this.eye; eye.x = this.eyeA[0]; eye.y = Math.max(this.eyeA[1], 0.25); eye.z = this.eyeA[2]; this.ear = this.ear || {}; this.ear.x = eye.x; this.ear.z = eye.z; this.ear.yaw = P.yaw;
    // where the glass looks: shadows and distance follow
    this.rT = (this.rT || 0) - dt; if (full && this.rT <= 0) { this.rT = 0.08; this.dist = this.reach(); } if (!full) this.dist = 0; const o = W.origin; if (full && this.dist > 20) { W.focus = this.fp || (this.fp = new THREE.Vector3()); W.focus.set(eye.x + this.fw.x * this.dist - o.x, eye.y + this.fw.y * this.dist, eye.z + this.fw.z * this.dist - o.z); } else W.focus = null;
    if (!blind) W.update(eye, dt, this.m, quiet && !this.co ? 20 : 3); this.hunter(dt); this.co?.step(dt); const D = this.dog; if (D) { D.frame(dt, eye, this.m, blind); this.fauna.tread = D.inView && D.far < 45 ? [D.x, D.z, D.want.lie ? 0.75 : 0.5] : null; } this.fauna.update(dt, this.H, env, this.m); this.tracks.update(dt, P, this.fauna.herds); if (!quiet) this.prepare(dt); this.fly(dt); if (!blind) this.ripples(dt); this.fx.update(dt);
    const ev = w.update(dt, P, this.aim, [lx, ly], true); for (const e of ev) { if (e === 'bolt1' || e === 'bolt2' || e === 'magout' || e === 'magin') this.snd.play(e, { vol: 0.75 }); if (e === 'empty') w.reload(); if (e === 'loaded' && !this.yard) s.ammo[this.gun.id] = w.mag; } this.wild?.step(dt, quiet, [lx, ly]); this.optics(full); if (!quiet) { if (this.yard) this.yard.watch(dt); else this.watch(dt, full); this.sounds(dt, env); this.display(dt, full, ppr); } this.pain = Math.max(0, (this.pain || 0) - dt * 0.8);
    if (!this.wild && Math.abs(W.temperature() - this.solveT) > 5) this.setZero(w.zero); const film = this.cine?.on; if (film) { this.lod = this.lod || new THREE.Vector3(); this.lod.copy(C.position); this.cine.place(this, dt); } if (blind) return; W.render({ viewModel: (w.root.visible || w.arms.on || !!this.wild?.T.root.visible) && !film, lod: film ? this.lod : null }); if (this.app.shotHook) this.app.shotHook();
  }
  // rings on the water around everybody who moves in it
  ripples(dt) {
    this.rgT = (this.rgT || 0) - dt; if (this.rgT > 0) return; this.rgT = 0.12; const X = this.fx, W = this.world, P = this.pl; if (W.S.snow) return; const at = (o, x, z, v, size, e) => { const t = o.rg || (o.rg = { n: 0 }); if (W.time < t.n) return; const h = W.heightAt(x, z); if (h > -0.04 || v < 0.12) return; t.n = W.time + e / Math.max(0.6, Math.min(2.2, v)); X.ripple(x, z, size * (0.8 + Math.random() * 0.4), Math.min(1, 0.45 + v * 0.22), 1.9); };
    at(P, P.x + this.fw.x * 0.25, P.z + this.fw.z * 0.25, P.speed, P.swim ? 2.0 : 1.1, 0.75); const D = this.dog; if (D && D.far < 90) at(D, D.x, D.z, D.speed, 1.5, 0.7); if (this.co) for (const m of this.co.mates.values()) if (m.here && m.on) at(m, m.x, m.z, m.H.speed, 1.9, 0.75);
    for (const a of this.fauna.list) if (a.inView && a.far < 110 && (a.swim || a.onWater) && a.alive) at(a, a.x, a.z, a.speed, 0.7 + a.sp.h * 1.1, 0.8);
  }
  optics(full) {
    const C = this.E.C, U = this.E.U, k = full && !this.cine?.on ? 1 : 0, P = this.pl, th = full && this.aim && this.scope.thermal; C.uScope.value.set(0, 0, (this.bino ? Math.min(this.w * 0.5, this.h * 0.5) * 0.98 : this.circle.r) / this.h, k); C.uScopeOff.value.set(P.kick[0] * 0.7 - this.wp.lag[0] * 0.5, -P.kick[1] * 0.8, 0, 0); U.uThermal.value = th ? 1 : 0; C.uTherm.value = th ? 1 : 0; C.uHurt.value.x = P.hp < 40 ? (40 - P.hp) / 60 : 0; if (full && !th) C.uExp.value *= 1 + (this.bino ? 0.35 : this.scope.clear * 0.45) * this.world.night; this.wp.show = !this.bino && this.zoomT < 0.9 && !this.wild; }

  // after the dog by itself: the eyes stay free. A touch of the stick, the sight or the end of the way stops it
  behind(dt, m) {
    const P = this.pl, D = this.dog, stop = () => { this.trail = false; return m; }; if (Math.hypot(m.x, m.y) > 0.2 || this.glass || !D || !P.alive || (!D.leads && D.state !== 'seek')) { if (D?.state === 'point' && !this.glass && P.alive && !P.stance) P.setStance(1); return stop(); } if (!D.leads) return m; this.gT0 = (this.gT0 || 0) - dt; if (this.gT0 <= 0) { this.gT0 = 0.5; const g = this.gait(D.herd); this.gUp = g > this.pace ? (this.gUp || 0) + 1 : 0; if (!(g > this.pace) || this.gUp > 2) this.pace = g; } if ((P.stance ? 0 : 1) !== Math.min(1, this.pace)) P.setStance(this.pace ? 0 : 1);
    const dx = D.x - P.x, dz = D.z - P.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz); let e = (to - P.yaw) % TAU; if (e > Math.PI) e -= TAU; if (e < -Math.PI) e += TAU; if (this.calm > 1.1) P.yaw += e * (1 - Math.exp(-dt * 1.7)); if (P.stamina < 0.3) this.puff = true; else if (P.stamina > 0.85) this.puff = false; const wary = this.pace < 2 && !!D.herd && D.herd.all.some((a) => a.alive && a.far < 420 && (a.through ?? 1) > 0.04 && a.aware < 1 && (a.aware > 0.18 || (a.state === 'look' && a.far < 260))); this.froze = wary ? Math.min(9, (this.froze || 0) + dt) : 0; const go = d > 3.2 && !(wary && this.froze < 8) ? 1 : 0; // while they look up, nobody moves
    return this.tr = { x: Math.sin(-e) * go, y: Math.cos(e) * go, run: this.pace > 1 && !this.puff && d > 7 };
  }
  // the fastest gait which that herd would not notice from here: 2 running, 1 walking, 0 crouched
  gait(h) {
    const P = this.pl, F = this.fauna, H = this.H, env = this.env; if (!h) return 2;
    for (let g = 2; g > 0; g--) { const v = g > 1 ? 6.6 : 2.5, K = { x: P.x, y: P.y, z: P.z, stance: 0, speed: v, noise: stepNoise(v, 0, env) * P.sneak, camo: H.camo, scent: 0, still: 0 }; if (h.all.every((a) => { if (!a.alive || a.claimed || a.far > 700) return true; const o = sense(K, { x: a.x, z: a.z, yaw: a.yaw, headDown: g < 2 && a.aware < 0.2 && (a.state === 'graze' || a.state === 'bed') }, a.sp, env, F.level.k * a.nervy, a.through ?? 1); return o.eye + o.ear < 0.05; })) return g; }
    return 0;
  }
  // marking animals, finding blood, taking bodies
  watch(dt, full) {
    this.wT = (this.wT || 0) - dt; if (this.wT > 0) return; const step = 0.12; this.wT = step; const W = this.world, P = this.pl, s = this.save.s, eyes = 1 + 0.35 * s.perks.eyes, e = this.eyeA, f = this.fw, hz = this.env.haze; this.sense = { eye: 0, ear: 0, nose: 0 }; let look = null, lm = 1e9; let own = this.co?.herd(); if (own && !own.all.some((a) => a.alive && a.far < 700)) own = null; // in a drive the signs speak of the driven herd alone
    const wide = { easy: 1.3, normal: 1.15, hard: 1, expert: 0.5 }[this.week ? 'hard' : s.set.level] || 1; this.wN = (this.wN || 0) + 1;
    for (const a of this.fauna.list) {
      if (a.alive && a.far < 700 && (!own || a.herd === own)) { const q = a.sense; if (q) { const k = this.co && a.who !== this.H ? 0 : a.aware; for (const n of ['eye', 'ear', 'nose']) this.sense[n] = Math.max(this.sense[n], q[n] > 0 ? 0.25 + Math.min(0.75, Math.max(q[n] * 0.45, k * 0.9)) : a.why === n && k > 0.1 ? k * 0.8 : 0); } }
      if (!a.inView || a.far > 1700) { a.look = 0; if (a.far > 700) a.glim = 0; continue; } const dx = a.x - e[0], dy = a.y + a.sp.h * a.scale * 0.65 - e[1], dz = a.z - e[2], d = Math.hypot(dx, dy, dz), c = (dx * f.x + dy * f.y + dz * f.z) / d, ang = Math.acos(cl(c, -1, 1)), lim = full ? 0.10 / this.m + a.sp.h / d * 0.8 : 0.10 + a.sp.h / d; if (ang < lm && ang < lim * 1.4) { lm = ang; look = a; }
      // something is over there: a small mark first, name and distance after a longer look
      if (!full && a.alive && !this.tagged.has(a) && (a.id + this.wN) % 2 === 0) { const far = Math.min(430, 75 + a.sp.h * 235) * eyes * wide * (0.52 + 0.48 * this.env.light); if (d < Math.min(far, hz * 0.6)) { const v = clear(W.land, a.x, a.y + a.sp.h * a.scale * 0.8, a.z, e[0], e[1], e[2], (x, z) => W.heightAt(x, z)); if (v > 0.16) { a.glim = (a.glim || 0) + step * 2 * (1.9 - 1.3 * d / far) * Math.min(1, v * 2); if (a.glim > 0.9) { if (!this.spots.has(a) && W.time - (this.spotSnd || -9) > 5) { this.spotSnd = W.time; this.snd.play('tick', { vol: 0.22, rate: 1.25 }); } this.spots.add(a); a.spotT = W.time; } } } }
      const range = (full ? 1500 : 165 * eyes * (0.6 + a.sp.h * 0.5)) * (th(this, full) ? 1 : 0.25 + 0.75 * this.env.light); if (ang < lim && d < Math.min(range, th(this, full) ? 1e9 : hz * 0.7)) { const v = clear(W.land, a.x, a.y + a.sp.h * a.scale * 0.8, a.z, e[0], e[1], e[2], (x, z) => W.heightAt(x, z)); if (v > 0.05) { a.look = (a.look || 0) + step * eyes * (this.bino ? 2.6 : full ? 1.5 : 0.9) * Math.min(1, v * 2.2); if (a.look > 0.8 && !this.tagged.has(a)) { this.tagged.add(a); this.snd.play('tick', { vol: 0.35, rate: 1.6 }); } if (this.tagged.has(a)) { a.tagT = W.time; a.mx = a.x; a.mz = a.z; } } }
    }
    this.lookAt = look; for (const a of this.spots) if (this.tagged.has(a) || !a.alive || a.claimed || W.time - a.spotT > 14 || a.far > 700) this.spots.delete(a); for (const a of this.tagged) if (a.far > 1500 || W.time - (a.tagT || 0) > 150 || a.claimed || (a.state === 'dead' && !a.hits.length) || !this.fauna.list.includes(a)) this.tagged.delete(a);
    // prints under the hunter's feet
    if (this.wN % 5 === 0 && !this.bl) { const q = this.tracks.under(P, this.fauna.herds), h = q?.h; if (h && h.lead.far > 35 && W.time - (h.told ?? -999) > 90) { h.told = W.time; this.onTrack = true; this.hud.note(_('Taze iz: {0}, yönü {1}', _(h.sp.name), compassName(q.yaw)), 4); } }
    // the trail
    if (this.track && !this.wild) { const a = this.track, d = Math.hypot(a.x - P.x, a.z - P.z); if (d < 40 || (full && lm < 0.03 && look === a && d < 400) || (a.inView && d < 90)) this.claim(a, false); }
    const hurtA = this.fauna.list.find((a) => a.hits.length && !a.claimed && !(this.wild && a.state === 'dead')); this.bl = null; if (hurtA) { const B = this.fx.blood; let best = null, bd = 16; B.forEach((q, i) => { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < bd) { bd = d; best = i; } }); if (best !== null) { let k = best; while (k < B.length - 1 && B[k + 1].id === B[best].id && Math.hypot(B[k].x - P.x, B[k].z - P.z) < 18) k++; this.bl = B[k]; if (!this.blT || W.time - this.blT > 14) { this.blT = W.time; this.hud.note(_('Kan izi: {0} yönüne gidiyor', compassName(Math.atan2(B[k].x - P.x, B[k].z - P.z)))); } } else if (this.track || !hurtA.inView) { const f0 = hurtA.first; if (f0) this.bl = { x: f0.x, z: f0.z }; } }
    // bodies are carried away a little later
    this.claimed = this.claimed.filter((c) => { const a = c.a; if (!(a.kept && W.time - c.t < 170) && W.time - c.t > 25 && (!a.inView || a.far > 160 || W.time - c.t > 90)) { this.fauna.remove(a); this.fauna.list = this.fauna.list.filter((q) => q !== a); return false; } return true; });
    if (this.week) this.app.weekly.step(this);
    this.tipT = (this.tipT || 0) + step; if (!this.wild) this.tips();
    this.svT = (this.svT || 0) + step; if (this.svT > 12) { this.svT = 0; if (!this.co && !this.week && !this.wild) s.spot[W.S.id] = { x: Math.round(P.x), z: Math.round(P.z), yaw: +P.yaw.toFixed(2) }; s.stats.played += 12; this.app.keep(); this.save.touch(); this.save.flush(); }
  }
  tips() {
    const s = this.save.s, T = s.tips, h = this.hud; if (h.hintEl || h.cardEl) return; const say = (k, t) => { T[k] = 1; this.save.touch(); h.hint(_(t), _('Tamam')); return true; }; const n = this.tipT; if (!T.a && n > 0.8) return say('a', 'Sol başparmağınla yürü, sağ başparmağınla etrafa bak. İleri doğru sonuna kadar itersen koşarsın.'); if (!T.i && T.a && n > 1.2 && this.inp.spin && !this.glass) return say('i', 'Sağa ya da sola dönmek için parmağını o yana çekip basılı tut. Kaldırana kadar dönersin.'); if (!T.f && T.a && n > 3 && this.spots.size && !this.glass) return say('f', 'Beyaz ok ileride bir hayvan olduğunu gösterir. Adını ve uzaklığını görmek için ona dürbünle bak.'); if (!T.h && T.a && n > 2 && Hound.kit && !this.glass) return say('h', 'Köpeğini gönder: avı bulur, önünde koşar ve yönü gösterir. Turuncu patiyi takip et.'); if (!T.g && T.a && this.onTrack) return say('g', 'Kardaki ayak izlerini takip et, seni hayvana götürür.'); if (!T.b && T.a && n > 5) return say('b', 'Üstteki mavi ok rüzgârın yönü. Kokun o yöne gider: hayvanlara rüzgârı yüzüne alarak yaklaş.'); if (!T.c && T.b && n > 10) return say('c', 'Göz, kulak ve burun işaretleri hayvanların seni ne kadar fark ettiğini gösterir. Çömel, yavaşla, gerekirse yere yat.');
    if (!T.d && this.aim) return say('d', 'Akciğer yaslı atıştır: ön bacağın hemen arkası. Tetiğe basmadan önce akciğer düğmesini basılı tutup nefesini tut.'); if (!T.e && T.c && this.tagged.size && !this.glass) return say('e', 'İşaretlenen hayvanın uzaklığı üstünde yazar. Uzak atışlarda sıfırı o mesafeye ayarla.'); return false;
  }
  sounds(dt, env) {
    this.sT = (this.sT || 0) - dt; const P = this.pl, W = this.world; this.hT = (this.hT || 0) - dt; if ((P.pulse > 0.55 || P.hp < 40) && this.hT <= 0) { this.hT = 0.95 - P.pulse * 0.42; this.snd.play('heart', { vol: cl(P.pulse * 0.8 + (P.hp < 40 ? 0.3 : 0), 0, 0.9) }); } this.bT = (this.bT || 0) - dt; if (P.stamina < 0.4 && this.bT <= 0) { this.bT = 1.3; this.snd.play('breath', { vol: 0.35 }); } if (W.S.id === 'winter' && this.zoomT < 0.1) { this.fT = (this.fT || 2) - dt; if (this.fT <= 0) { this.fT = 3.4 - P.pulse * 1.8; const e = this.eyeA, f = this.fw; this.fx.breath([e[0] + f.x * 0.45, e[1] - 0.16, e[2] + f.z * 0.45], [f.x, 0, f.z]); } }
    if (this.sT > 0) return; this.sT = 0.2; let wet = 0; for (let k = 0; k < 6; k++) { const a = k * 1.047; if (W.land.height(P.x + Math.sin(a) * 38, P.z + Math.cos(a) * 38) < 0.1) wet += 0.2; } this.snd.land(0.2, { wind: env.wind, rain: env.rain, water: wet, season: W.S.id, hour: W.hour, forest: W.land.forest(P.x, P.z, P.y, 0.2), night: W.night > 0.6 }); this.skyNews();
    // herds talk now and then
    this.tkT = (this.tkT || 6) - 0.2; if (this.tkT <= 0) { this.tkT = 7 + Math.random() * 15; const c = this.fauna.herds.filter((h) => h.lead?.alive && h.lead.far < 650 && h.lead.far > 25 && TALK[h.sp.id] && h.lead.aware < 0.5); if (c.length) { const h = c[Math.floor(Math.random() * c.length)]; if (h.rut || (h.sp.id === 'geyik' && W.S.id !== 'autumn')) return; this.snd.at(TALK[h.sp.id], h.lead.x, h.lead.z, this.ear, { ref: 26, vol: 0.55, rate: 0.94 + Math.random() * 0.12 }); } }
  }

  display(dt, full, ppr) {
    const P = this.pl, W = this.world, w = this.wp, s = this.save.s, h = this.hud, marks = [], O = W.origin; for (const a of this.tagged) marks.push({ a: Math.atan2(a.x - P.x, a.z - P.z), c: a.state === 'charge' && !a.prey?.sp ? '#ff5434' : a.aware > 0.6 ? '#ff9c6a' : '#ecc062' }); for (const a of this.spots) marks.push({ a: Math.atan2(a.x - P.x, a.z - P.z), c: '#eef0e6' }); if (this.voices?.length) { this.voices = this.voices.filter((v) => W.time - v.t < 6); for (const v of this.voices) marks.push({ a: Math.atan2(v.x - P.x, v.z - P.z), c: '#ffd9a0', k: 'voice' }); } if (this.bl) marks.push({ a: Math.atan2(this.bl.x - P.x, this.bl.z - P.z), c: '#e23a26', k: 'drop' }); if (this.flag) { const d = Math.hypot(this.flag.x - P.x, this.flag.z - P.z); if (d < 15) this.flag = null; else marks.push({ a: Math.atan2(this.flag.x - P.x, this.flag.z - P.z), c: '#8fd0ea', k: 'flag' }); } const D = Hound.kit && this.dog, dfar = D ? Math.hypot(D.x - P.x, D.z - P.z) : 0, dshow = D && (D.sent || dfar > 14); if (dshow) marks.push({ a: Math.atan2(D.x - P.x, D.z - P.z), c: '#ff8a3a', k: 'dog' }); this.co?.marks(marks); this.wild?.marks(marks);
    const rf = s.gear.range && this.glass && full; let rd = 0; if (rf) { rd = this.yard?.ranged() || this.dist; const a = this.yard ? null : this.lookAt; if (a && a.inView && a.look > 0) rd = a.far; } this.rd = rd; const exact = s.gear.range;
    h.update(dt, { yaw: P.yaw, swim: P.swim, marks, wx: W.weather.wx, wz: W.weather.wz, wind: W.weather.speed, money: s.money, hour: W.hour, temp: W.temperature(), sense: this.sense || { eye: 0, ear: 0, nose: 0 }, glass: this.glass, aim: this.aim, bino: this.bino, mag: w.mag, magMax: this.gun.mag, rel: w.rel >= 0, gun: this.yard?.gun && !s.guns.includes(this.gun.id) ? _('{0} · deneme', this.gun.name) : this.gun.name, zero: w.zero, hp: P.hp, stamina: P.stamina, lungs: P.lungs, stance: P.stance, call: !this.yard && !!(s.gear.callD || s.gear.callP || s.gear.callB), med: this.yard ? 0 : s.gear.med || 0, yard: this.yard, aimAt: this.week ? _(SPECIES[this.week.sp].name) : '', hasBino: !!s.gear.bino, team: !!this.co && !this.co.mode, race: this.co?.mode ? this.co.race.view() : null, dog: D || null, trail: this.trail, drive: this.co?.role === 1 && !this.co.mode, pain: this.pain, moving: P.speed > 0.2, zoom: this.mag, zoomMin: this.span[0], zoomMax: this.span[1], range: rf ? U.m(rd ? rd : '—') : '', circle: this.circle, wild: this.wild ? this.wild.view() : null });
    // labels; in a herd only the nearest carry words
    const L = [], C = this.E.cam; for (const a of this.tagged) { if (!a.inView) continue; const v = this.v.set(a.x - O.x, a.y + a.sp.h * a.scale * (a.big || 1) * (a.sp.bird ? 1.3 : 1.75) + 0.15, a.z - O.z).project(C); if (v.z > 1 || Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98) continue; const x = (v.x * 0.5 + 0.5) * this.w, y = (0.5 - v.y * 0.5) * this.h; if (full && this.aim && Math.hypot(x - this.circle.x, y - this.circle.y) > this.circle.r) continue; const d = exact ? Math.round(a.far) : a.far < 100 ? Math.round(a.far / 10) * 10 : Math.round(a.far / 25) * 25; L.push({ x, y, text: `${_(a.sp.name)} ${exact ? '' : '~'}${U.m(d)}`, cls: a.state === 'charge' || a.state === 'flee' || a.state === 'fly' ? 't2' : a.aware > 0.5 ? 't2' : !a.alive ? 't3' : 't1', d: a === this.lookAt ? 0 : a.far }); } L.sort((a, b) => a.d - b.d); L.length = Math.min(7, L.length); L.forEach((l, i) => { l.w = l.text.length * 3.7 + 5; if (L.some((q, j) => j < i && q.text && Math.abs(q.y - l.y) < 18 && Math.abs(q.x - l.x) < q.w + l.w)) l.text = ''; }); let more = 0; for (const a of this.spots) { if (!a.inView || more >= 8 || this.glass) continue; const v = this.v.set(a.x - O.x, a.y + a.sp.h * a.scale * (a.big || 1) * (a.sp.bird ? 1.3 : 1.75) + 0.15, a.z - O.z).project(C); if (v.z > 1 || Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98) continue; more++; L.push({ x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h, text: '', cls: a.aware > 0.5 ? 't0 t2' : 't0', d: a.far }); } if (dshow && !this.glass && dfar > 5) { const v = this.v.set(D.x - O.x, D.y + (D.want.lie ? 0.62 : 0.95), D.z - O.z), c = Math.cos(Math.atan2(D.x - P.x, D.z - P.z) - P.yaw); v.project(C); const x = (v.x * 0.5 + 0.5) * this.w, y = (0.5 - v.y * 0.5) * this.h, m = 40; if (c > 0 && v.z < 1 && x > m && x < this.w - m) L.push({ x, y: cl(y, 60, this.h - 20), text: '', cls: 'dg', d: -1 }); else { const r = Math.sin(P.yaw - Math.atan2(D.x - P.x, D.z - P.z)) > 0; L.push({ x: r ? this.w - m : m, y: this.h * 0.46, text: '', cls: 'dg side ' + (r ? 'rt' : 'lf'), d: -1 }); } } this.co?.labels(L, full); this.yard?.labels(L, full); this.wild?.labels(L, (x, y, z) => { const v = this.v.set(x - O.x, y, z - O.z).project(C); return v.z > 1 || Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98 ? null : [(v.x * 0.5 + 0.5) * this.w, (0.5 - v.y * 0.5) * this.h]; }); h.tags(L);
    // sight
    if (this.aim && full) { let aid = null; if (s.gear.calc && rd > 30) { const t = w.tab.at(Math.min(rd, this.gun.range * 1.35)), cross = (W.weather.wx * this.rt.x + W.weather.wz * this.rt.z) * W.weather.speed; aid = { x: (t.w * cross) / rd, y: -t.y / rd }; } h.reticle(this.scope, this.circle, ppr, aid, this.scope.lit && (W.night > 0.4 || this.scope.thermal)); h.reticleShift(0, 0, 1); } else h.reticle(null);
  }

  // go somewhere else without walking there. free: a place picked on the map, which ends well away from all game
  async travel(x, z, yaw, onP, low, free) { const W = this.world, P = this.pl; this.active = false; this.aim = this.bino = false; this.tagged.clear(); this.spots.clear(); this.track = null; this.bul.length = 0; this.cine?.stop(this); if (!this.co) W.hour += Math.min(1.5, Math.hypot(x - P.x, z - P.z) / 3500); if (W.hour >= 24) { W.hour -= 24; this.newDay(); } const gx = x, gz = z, to = (q) => { x = q[0]; z = q[1]; if (Math.hypot(gx - x, gz - z) > 30) yaw = Math.atan2(gx - x, gz - z); }; if (free) to(this.apart(x, z)); this.trail = false; this.dog?.drop(); W.setOrigin(x, z); P.place(x, z, yaw); P.pitch = 0; P.setStance(0); this.low = false; if (low) this.duck(); await this.settle(onP, 0, free ? 0.8 : 1, 15000);
    if (free) { const q = this.apart(x, z, 250); if (q[2] > 0) { to(q); W.setOrigin(x, z); P.place(x, z, yaw); await this.settle(onP, 0.8, 1, 9000); } this.short = Math.hypot(gx - x, gz - z); } else await this.backOff(); this.clearView(); this.dog?.join(); this.active = true; this.inp.clear(); }
  newDay() { const s = this.save.s; s.day++; this.save.touch(); }
  async rest(time, onP) { const W = this.world, to = hourOf(W.S.id, time); if (to <= W.hour) this.newDay(); W.hour = to; W.weather.roll(to); W.weather.set(W.weather.id, true); this.pl.hp = 100; this.pl.stamina = 1; this.active = false; this.dog?.drop(); this.trail = false; this.fauna.clearAll(); this.fauna.ci = undefined; this.tagged.clear(); this.spots.clear(); this.track = null; W.expo = 0; await this.settle(onP, 0, 1, 9000); this.active = true; this.inp.clear(); }
  get alarmed() { return this.fauna.list.some((a) => a.state === 'charge' || (a.alive && a.far < 160 && a.aware > 0.9)); }
}
const th = (h, full) => full && h.aim && h.scope.thermal;

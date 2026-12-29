// Hunting together: what the friends see and hear of each other, one land with the same animals on every phone, the drive, and money for all.
// net.js carries it to the other phones; the phone that leads decides what the animals do.
import { Party, num, word } from './net.js';
import { GUN, GEAR } from './guns.js';
import { SPECIES } from './species.js';
import { WEATHER } from './weather.js';
import { STANCE } from './player.js';
import { clear, LEVELS } from './senses.js';
import { SEASONS } from './seasons.js';
import { PART } from './anatomy.js';
import { payout, addXp, scoreJobs, fillJobs } from './economy.js';
import { _, U, tl } from './i18n.js';
import { Human } from './human.js';

const TAU = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), now = () => performance.now(), sleep = (t) => new Promise((k) => setTimeout(k, t)), r1 = (x) => Math.round(x * 10) / 10;
const diff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const HERD = /^-?\d{1,7},-?\d{1,7}:\d$/, SIGNS = ['Hazırım', 'Sür!', 'Geliyorlar!', 'Dur, bekle'];
export const FRIEND = '#ff9a4d', GAME = '#a5dc7c';

// a friend as this phone knows them: the last news, and a smooth way between them
class Mate {
  constructor(id) { this.id = id; this.n = null; this.x = this.z = this.y = 0; this.yaw = this.pitch = 0; this.here = false; this.fig = null; this.H = { id, x: 0, y: 0, z: 0, vx: 0, vz: 0, speed: 0, stance: 0, noise: 1.5, camo: 1, scent: 1, still: 0, tall: 1.68, alive: false }; }
  told(a) {
    if (!Array.isArray(a)) return; const N = this.n || (this.n = {}); N.x = num(a[0], -1e9, 1e9) / 10; N.z = num(a[1], -1e9, 1e9) / 10; N.yaw = num(a[2], -7000, 7000) / 1000; N.pitch = num(a[3], -1600, 1600) / 1000; N.f = num(a[4], 0, 255) | 0; N.vx = num(a[5], -120, 120) / 10; N.vz = num(a[6], -120, 120) / 10; N.hp = num(a[7], 0, 100, 100); N.noise = num(a[8], 0, 250, 2); N.camo = num(a[9], 30, 100, 100) / 100; N.scent = num(a[10], 10, 100, 100) / 100; N.still = num(a[11], 0, 99); N.gun = GUN[a[12]] ? a[12] : 'mosin'; N.at = now();
    if (!this.here || Math.hypot(N.x - this.x, N.z - this.z) > 25) { this.x = N.x; this.z = N.z; this.yaw = N.yaw; this.jump = true; } this.here = true;
  }
  get stance() { return Math.min(2, (this.n?.f || 0) & 3); }
  step(dt, W, awake) {
    const N = this.n, H = this.H; if (!N) return; const age = Math.min(0.6, (now() - N.at) / 1000), k = 1 - Math.exp(-dt * 9); this.x += (N.x + N.vx * age - this.x) * k; this.z += (N.z + N.vz * age - this.z) * k; this.yaw += diff(this.yaw, N.yaw) * (1 - Math.exp(-dt * 12)); this.pitch += (N.pitch - this.pitch) * (1 - Math.exp(-dt * 12)); this.y = Math.max(W.heightAt(this.x, this.z), -1.15);
    H.x = this.x; H.y = this.y; H.z = this.z; H.vx = N.vx; H.vz = N.vz; H.speed = Math.hypot(N.vx, N.vz); H.stance = this.stance; H.tall = STANCE[this.stance].eye; H.noise = N.noise; H.camo = N.camo; H.scent = N.scent; H.still = N.still + age; H.alive = awake && !(N.f & 64);
  }
}

export class Coop {
  constructor(app) {
    this.app = app; this.mates = new Map(); this.pings = []; this.seen = []; this.k = 0; this.soon = 0; this.sky = null; this.shoutT = 0; this.invite = null; const P = this.party = new Party();
    P.view = (n, live) => this.view(n, live);
    P.on = {
      change: () => { for (const id of this.mates.keys()) if (!P.crew.includes(id) || !P.all.has(id)) this.drop(id); this.app.ui.team(); },
      asked: (m, kind) => this.asked(m, kind), joined: () => this.app.ui.team(), over: (why) => this.over(why), lead: (on) => this.lead(on),
      came: (m) => { this.app.sound.play('tick', { vol: 0.5, rate: 1.4 }); this.say(_(this.gone?.has(m.id) ? '{0} geri döndü' : '{0} ava katıldı', this.nameOf(m.id)), 3); if (P.leads && this.live && m.s !== 3) this.seat(m); }, // somebody whose phone had slept is still in their place
      left: (m) => { (this.gone = this.gone || new Set()).add(m.id); this.say(_('{0} avdan ayrıldı', this.nameOf(m.id)), 3.5); this.drop(m.id); this.app.ui.team(); },
      event: (m, t, a) => { try { this.event(m, t, a); } catch (e) { console.warn('olay', t, e); } }, news: (m, p) => this.news(m, p)
    };
  }
  get hunt() { return this.app.hunt; }
  get set() { const S = this.party.set || this.last || {}; return { season: SEASONS[S.season] ? S.season : 'autumn', time: ['dawn', 'noon', 'dusk', 'night'].includes(S.time) ? S.time : 'dawn', seed: S.seed ?? 7, level: LEVELS[S.level] ? S.level : 'hard', on: S.on ? 1 : 0 }; }
  // in the field together, with the land and the animals there
  get live() { const H = this.hunt; return !!(H && H.co === this && H.fauna && H.pl && this.party.id && this.party.s === 3); }
  get role() { return this.party.plan?.roles[this.party.me] ?? 0; }
  nameOf(id) { return this.party.all.get(id)?.n || this.mates.get(id)?.name || _('Avcı'); }
  mate(id) { let m = this.mates.get(id); if (!m) this.mates.set(id, m = new Mate(id)); m.name = this.party.all.get(id)?.n || m.name; return m; }
  drop(id) { const m = this.mates.get(id); if (!m) return; m.fig?.dispose(); this.mates.delete(id); }
  clear() { for (const m of this.mates.values()) { m.fig?.dispose(); m.fig = null; m.here = false; } this.pings.length = 0; this.soon = 0; }
  awake(id) { const m = this.party.all.get(id); return !!m && this.party.awake(m); }
  // the animals of this hunt are kept apart from those of this phone's own hunts
  store() { this.last = { ...this.set }; if (this.boxId !== this.party.id || !this.box) { this.boxId = this.party.id; this.box = { dead: {}, day: 1 }; } return this.box; }
  say(t, sec = 3) { if (this.app.state === 'hunt') this.hunt.hud.note(t, sec); }

  // ------------------------------------------------------------------ every frame
  get name() { const s = this.app.save.s; return s.nick || `${_('Avcı')} ${s.no}`; }
  tick() {
    const A = this.app, P = this.party, H = A.hunt, team = H?.co === this; P.name = this.name; P.s = P.id ? (A.busy ? 2 : team && A.hunting ? 3 : 1) : A.hunting ? 3 : 0; P.y = A.hunting && !P.id ? H.world?.S.id || '' : ''; P.tick(); if (A.busy || !H) return;
    if (P.id && P.in && P.set?.on && !team) { this.app.ui.unask(); A.go(true); return; } // the hunt has begun
    if (this.soon && now() > this.soon) { this.soon = 0; H.hud.unhint(); A.ui.unask(); if (P.leads) { this.drive(); return; } }
    if (this.live && !P.leads && P.plan?.at && P.plan.k !== this.doneK) { this.go(P.plan); return; } // the leader has set a new drive
    if (this.invite && !this.invite.open) this.offer();
  }
  step(dt) {
    const H = this.hunt, F = H.fauna, W = H.world, P = this.party; F.hunters.length = 0; F.hunters.push(H.H); const L = P.mates();
    for (const q of L) { const m = this.mates.get(q.id); if (!m?.here) continue; const on = q.s === 3 && P.awake(q); m.on = on; m.step(dt, W, on); if (m.H.alive) F.hunters.push(m.H); if (!m.fig && Human.ready) m.fig = new Human(H.E); m.fig?.update(dt, m, W, H); }
    for (const m of this.mates.values()) if (m.fig && !L.some((q) => q.id === m.id)) m.fig.show(false);
    this.sT = (this.sT || 0) - dt; if (this.sT > 0) return; this.sT = 1; const t = now(); this.pings = this.pings.filter((p) => t - p.t < 20000);
    // the herd is finished or far from everybody: on to the next one
    const D = P.plan; if (D && this.askedK !== D.k && t - (this.begun || t) > 15000 && this.app.state === 'hunt' && !H.hud.hintEl && !H.hud.cardEl) { const h = this.herd(), left = h ? h.all.filter((a) => a.alive) : []; let m = 1e9; for (const a of left) for (const T of F.hunters) m = Math.min(m, Math.hypot(a.x - T.x, a.z - T.z)); if (D.herd && (!h || !left.length || m > 620)) { this.askedK = D.k; H.hud.hint(left.length ? _('Sürü uzaklaştı.') : _('Bu sürüyle işiniz bitti.'), _('Yeni sürek'), () => this.again()); } }
  }
  herd() { const k = this.party.plan?.herd; if (!k || !this.live) return null; return this.hunt.fauna.cells.get(k.split(':')[0])?.herds.find((h) => h.key === k) || null; }

  // ------------------------------------------------------------------ what the others are told all the time
  view(room, live) {
    const H = this.hunt, W = H?.world, o = {}; if (!W || H.co !== this) return o; const w = W.weather; if (this.party.leads && this.ready) o.w = [Math.round(W.hour * 1000), w.id, Math.round(((w.dir % TAU) + TAU) % TAU * 1000), Math.round(w.t * 10)]; if (this.party.s !== 3 || !H.pl || !H.gun) return o;
    const P = H.pl, A = this.app, f = P.stance | (H.aim ? 4 : 0) | (H.bino ? 8 : 0) | (P.running ? 16 : 0) | (A.state !== 'hunt' ? 32 : 0) | (P.alive ? 0 : 64) | (H.wp?.kit?.supp ? 128 : 0);
    o.p = [Math.round(P.x * 10), Math.round(P.z * 10), Math.round((P.yaw % TAU) * 1000), Math.round(P.pitch * 1000), f, Math.round(P.vx * 10), Math.round(P.vz * 10), Math.round(P.hp), Math.round(P.noise), Math.round(P.camo * 100), H.scentT > 0 ? 33 : 100, Math.min(20, Math.floor(P.still)), H.gun.id];
    if (this.party.leads && live && this.live) { const near = []; for (const q of this.party.mates()) { const m = this.mates.get(q.id); if (q.s === 3 && m?.here) near.push(m); } const gone = H.fauna.taken(); if (gone) o.x = Object.entries(gone).map(([k, v]) => [k, ...v]); const left = room - 130 - (o.x ? JSON.stringify(o.x).length : 0); if (near.length && left > 200) o.a = H.fauna.report(near, Math.min(40, Math.floor((left - 40) / 13.4))); }
    return o;
  }
  news(q, p) {
    const m = this.mate(q.id); m.told(p.p); if (q.s === 3 && m.was !== 3 && m.was !== undefined) this.say(_('{0} yerini aldı', this.nameOf(q.id)), 3); m.was = q.s; if (q.id !== this.party.host) return; if (p.w) { this.sky = p.w; if (this.live) this.weather(false); }
    if (!this.live) return; const F = this.hunt.fauna; if (Array.isArray(p.x)) { const j = JSON.stringify(p.x); if (j !== this.lastX && j.length < 3000) { this.lastX = j; const X = {}; for (const e of p.x.slice(0, 40)) if (Array.isArray(e) && HERD.test(e[0])) X[e[0]] = e.slice(1, 17); F.taken(X); } } if (p.a && p.a !== this.lastA) { this.lastA = p.a; F.news(p.a); }
  }
  // the same hour, weather and wind for everybody
  weather(force) {
    const W = this.hunt.world, s = this.sky; if (!W || !Array.isArray(s) || this.party.leads) return; const w = W.weather, h = num(s[0], 0, 24000, W.hour * 1000) / 1000, d = ((h - W.hour + 36) % 24) - 12; if (force || Math.abs(d) > 0.03) W.hour = h % 24; const id = word(s[1], 10); if (WEATHER[id] && (force || w.id !== id)) w.set(id, force); w.left = 1e9; const dir = num(s[2], 0, 6300) / 1000, t = num(s[3], 0, 1e9) / 10; if (Math.abs(w.t - t) > 0.6) w.t = t; if (force) w.blow(dir); else w.dir += diff(w.dir, dir) * 0.25;
  }

  // ------------------------------------------------------------------ things that happen once
  tell(t, ...a) { this.party.tell(t, ...a); }
  event(q, t, a) {
    const P = this.party, m = this.mate(q.id), H = this.hunt, name = this.nameOf(q.id), lead = P.leads; if (t === 'claim') { this.share(q, a); return; } if (!this.live) return; const F = H.fauna, S = this.app.sound, ear = H.ear || H.pl, at = (i) => num(a[i], -1e8, 1e8), who = () => (HERD.test(a[0]) ? F.who(a[0], num(a[1], 0, 15)) : null);
    switch (t) {
      case 'shot': { const g = GUN[a[4]] || GUN.mosin, supp = !!a[5], x = at(0), z = at(1), d = Math.hypot(x - ear.x, z - ear.z), id = g.d >= 12 ? 'shotX' : g.energy > 5200 ? 'shotL' : g.energy > 2300 ? 'shotM' : 'shotS'; if (supp) S.at('shotQ', x, z, ear, { ref: 12, vol: 0.9 }); else { S.at(id, x, z, ear, { ref: 34, vol: 0.95 }); if (d > 110) S.at('shotFar', x, z, ear, { ref: 150, vol: 0.8, fall: 0.8 }); } m.fig?.shot(num(a[2], -7, 7), num(a[3], -2, 2), supp, H.fx); if (lead) F.bang(x, z, g.loud, supp); break; }
      case 'zip': if (lead) F.crack(at(0), at(1), 14); break;
      case 'crack': { const s = ['wood', 'water', 'snow', 'dirt'][num(a[3], 0, 3) | 0]; if (Math.hypot(at(0) - ear.x, at(2) - ear.z) < 500) H.fx.impact(at(0), at(1), at(2), s, num(a[4], 0.5, 2, 1)); S.at(s === 'water' ? 'splash' : 'dirt', at(0), at(2), ear, { ref: 26, vol: 0.9 }); if (lead) F.crack(at(0), at(2), 26); break; }
      case 'hit': {
        const b = who(), part = PART[a[2]] ? a[2] : 'flesh', die = num(a[3], -1, 4000, -1); if (!b || !b.alive) return; const v = { part, die: die < 0 ? null : die / 10, drop: !!a[4], limp: num(a[5], -1, 3, -1), force: num(a[6], 0, 400) / 100, pelt: num(a[7], 20, 100, 100) / 100 };
        if (Math.hypot(b.x - at(8), b.z - at(9)) < 90 && !lead) { /* the leader's news sets the place */ } b.shot(v, null, m.x, m.z, q.id); if (lead) F.crack(b.x, b.z, 60); H.fx.flesh(b.x, b.y + b.sp.h * b.scale * 0.8, b.z, [0, 0.2, 0]); S.at('hit', b.x, b.z, ear, { ref: 40, vol: 0.9 }); if (b.alive) { H.fx.bleed(b.x, b.z, 0.12 + b.sp.h * 0.06, b); H.tagged.add(b); b.tagT = H.world.time; } this.say(_('{0} vurdu: {1}', name, _(b.sp.name)), 2.6); break;
      }
      case 'hurt': if (a[0] === P.me) { const sp = SPECIES[a[2]]; if (sp && H.pl.alive) H.bite(num(a[1], 0, 70), sp); } break;
      case 'warn': { const sp = SPECIES[a[1]]; if (sp && a[0] === P.me) this.say(_('{0} saldırıyor!', _(sp.name)), 3); break; }
      case 'shout': { const x = at(0), z = at(1); this.voice(m, x, z); if (lead) F.shout({ id: q.id, x, z, alive: m.H.alive, ...(m.here ? { get x() { return m.H.x; }, get z() { return m.H.z; } } : {}) }); break; }
      case 'sig': { const w = SIGNS[num(a[0], 0, SIGNS.length - 1) | 0]; this.say(`${name}: ${_(w)}`, 4); S.play('tick', { vol: 0.6, rate: 1.5 }); S.play('tick', { vol: 0.6, rate: 1.9, delay: 0.12 }); m.sign = { t: now(), w }; break; }
      case 'mark': this.pings.push({ x: at(0), z: at(1), t: now(), name }); this.say(_('{0} bir yer işaretledi', name), 3); S.play('tick', { vol: 0.6, rate: 1.7 }); break;
      case 'call': { const g = GEAR.find((c) => c.id === a[0] && c.call); if (g && lead) { const n = F.call(g.call, m.x, m.z); if (n) this.tell('heard', q.id); } S.at(a[0] === 'callD' ? 'karaca' : a[0] === 'callP' ? 'tilki' : 'domuz', m.x, m.z, ear, { ref: 16, vol: 0.8 }); break; }
      case 'heard': if (a[0] === P.me) this.say(_('Bir hayvan çağrına döndü')); break;
      case 'down': this.say(_('{0} yaralandı', name), 4); break;
      case 'next': this.count(name); break; case 'hold': if (this.soon) { this.soon = 0; H.hud.unhint(); this.app.ui.unask(); this.say(_('{0} biraz beklemek istiyor', name), 3); } break;
    }
  }

  // ---- shooting
  // never at a friend: the trigger stays locked while one stands in the line
  blocks() {
    const H = this.hunt, e = H.eyeA, f = H.fw; for (const m of this.mates.values()) { if (!m.here || !m.on) continue; const dx = m.x - e[0], dy = m.y + STANCE[m.stance].eye * 0.55 - e[1], dz = m.z - e[2], t = dx * f.x + dy * f.y + dz * f.z; if (t < 0.5 || t > 1200) continue; if (Math.hypot(dx - f.x * t, dy - f.y * t, dz - f.z * t) < 0.9 + t * 0.004) { H.snd.play('dry', { vol: 0.6 }); H.hud.note(_('{0} atış hattında', this.nameOf(m.id)), 2); return true; } }
    return false;
  }
  fired(g, supp) { const P = this.hunt.pl; this.zips = 0; this.tell('shot', r1(P.x), r1(P.z), +(P.yaw % TAU).toFixed(2), +P.pitch.toFixed(2), g.id, supp ? 1 : 0); }
  passed(b) { const F = this.hunt.fauna; if (!F.mirror || this.zips > 1) return; const x = b.p[0], z = b.p[2]; if (F.list.some((a) => a.alive && Math.hypot(a.x - x, a.z - z) < 14)) { this.zips++; this.tell('zip', Math.round(x), Math.round(z)); } }
  landed(x, y, z, surf, k) { this.tell('crack', r1(x), r1(y), r1(z), Math.max(0, ['wood', 'water', 'snow', 'dirt'].indexOf(surf)), k); }
  struck(a, v) { this.tell('hit', a.herd.key, a.i, v.part, v.die === null ? -1 : Math.round(v.die * 10), v.drop ? 1 : 0, v.limp, Math.round(v.force * 100), Math.round(v.pelt * 100), Math.round(a.x), Math.round(a.z)); }
  // a friend's phone finds this animal and shares it
  theirs(a) { const k = a.killer; return !!k && k !== 'me' && this.party.crew.includes(k) && this.awake(k); }
  driven() { return this.party.mates().some((m) => m.s === 3); }
  claimed(a, f, dog) { this.tell('claim', a.herd.key, a.i, Math.round(a.dist || 0), a.part || a.lastPart || 'flesh', a.hits.length, Math.round((a.pelt ?? 1) * 100), f.unseen ? 1 : 0, dog ? 1 : 0); }
  // what a friend brings down pays this hunter just as well
  share(q, d) {
    const H = this.hunt, F = H?.fauna, W = H?.world, s = this.app.save.s, key = d[0], i = num(d[1], 0, 15, -1); if (!F || H.co !== this || !HERD.test(key) || i < 0) return; const [ci, cj] = key.split(':')[0].split(',').map(Number); let a = F.who(key, i); const list = !!a; if (!a && !(F.gone(key) || []).includes(i)) a = F.fill(ci, cj).find((h) => h.key === key)?.all.find((b) => b.i === i); if (!a || a.claimed) return; a.claimed = true; if (H.track === a) H.track = null;
    const o = { dist: num(d[2], 0, 4200), part: PART[d[3]] ? d[3] : 'flesh', shots: num(d[4], 1, 30, 1), pelt: num(d[5], 20, 100, 100) / 100, unseen: !!d[6], dog: !!d[7], level: this.set.level, drive: true }, r = payout(a, o, s); s.money += r.total; s.stats.earned += r.total; const up = addXp(s, r.xp), jobs = scoreJobs(s, { sp: a.sp.id, dist: o.dist, part: o.part, medal: r.medal.id, unseen: o.unseen, night: W.night > 0.6, season: W.S.id, shots: o.shots }); for (const j of jobs) s.stats.earned += j.pay; fillJobs(s, W.S.id); this.app.save.touch(); this.app.save.flush(true);
    if (list) { if (a.alive) a.fell(0.85); H.claimed.push({ a, t: W.time }); } else { const g = F.save.dead[key] || (F.save.dead[key] = { day: F.save.day, idx: [] }); if (!g.idx.includes(i)) g.idx.push(i); }
    H.snd.play('coin', { vol: 0.6 }); H.hud.card({ name: _(a.sp.name), medal: r.medal, total: r.total, rows: r.rows, meta: `${_('{0} vurdu, para ortak', this.nameOf(q.id))} · ${U.kg(a.weight)} · ${U.m(o.dist)}`, best: '', jobs }); if (up) setTimeout(() => this.say(_('Seviye {0}: yeni yetenek puanın var', s.level), 4), 1200);
  }

  // ---- animals against hunters
  warn(a) { this.tell('warn', a.prey.id, a.sp.id); this.say(_('{0} arkadaşına saldırıyor!', _(a.sp.name)), 3); }
  bitten(id, dmg, sp) { this.tell('hurt', id, Math.round(dmg), sp); }
  // this hunter is down: a friend helps them up
  fallen(sp) {
    const A = this.app, H = this.hunt, s = A.save.s, lost = Math.round(s.money * 0.1), up = () => { const P = H.pl; P.hp = 100; P.alive = true; P.hurtT = 0; H.pain = 0; }; s.money -= lost; this.tell('down'); A.save.flush(true); if (A.busy) { up(); return; }
    A.cover(_('{0} seni yaraladı', _(sp.name)), async (p) => { await sleep(700); let to = null; for (const m of this.mates.values()) if (m.here && m.on) to = m; const P = H.pl, a = to ? to.yaw + Math.PI : 0, x = to ? to.x + Math.sin(a) * 7 : P.x, z = to ? to.z + Math.cos(a) * 7 : P.z; await H.travel(x, z, to ? to.yaw : P.yaw, p, false); up(); }).then(() => this.say(_('Arkadaşın seni iyileştirdi. Bakım {0} tuttu.', tl(lost)), 4.5));
  }

  // ---- voice and signs
  shout() {
    const H = this.hunt, P = H.pl, t = now(); if (!P.alive || t < this.shoutT) return; this.shoutT = t + 2300; this.vo = ((this.vo ?? 2) + 1) % 3; this.app.sound.play('bagir' + this.vo, { vol: 0.85, rate: 0.96 + Math.random() * 0.08 }); this.tell('shout', r1(P.x), r1(P.z)); if (this.party.leads) H.fauna.shout(H.H);
    const n = H.fauna.nearest(P, (a) => !a.sp.bird && a.sp.h > 0.5); if (!n || n.d > 250) setTimeout(() => this.say(_('Sesin sürüye ulaşmadı. Biraz daha yaklaş.')), 900);
  }
  voice(m, x, z) { this.app.sound.at('bagir' + (m.vo = ((m.vo ?? 0) + 1) % 3), x, z, this.hunt.ear || this.hunt.pl, { ref: 22, vol: 1, fall: 0.85, rate: 0.9 }); m.fig?.shout(); m.shoutT = now(); }
  // the herd of this drive sets off
  moved(h) { if (h.key !== this.party.plan?.herd || now() - (h.movedT || -1e9) < 25000) return; h.movedT = now(); this.say(this.role === 1 ? _('Sürü yola çıktı, arkasından git!') : _('Sürü hareketlendi, hazır ol!'), 3.5); }
  signals() { this.hunt.hud.signals([...SIGNS, 'Buraya bak'].map((k) => _(k)), (n) => { if (n < SIGNS.length) { this.tell('sig', n); this.say(_('Gönderildi: {0}', _(SIGNS[n])), 1.8); } else { const H = this.hunt, d = H.reach() || 60, e = H.eyeA, f = H.fw, x = e[0] + f.x * d, z = e[2] + f.z * d; this.pings.push({ x, z, t: now(), name: '' }); this.tell('mark', Math.round(x), Math.round(z)); this.say(_('Yer işaretlendi'), 1.8); } }); }
  called(id) { this.tell('call', id); }

  // ------------------------------------------------------------------ on the screen
  marks(L) {
    const P = this.hunt.pl, a = (o) => Math.atan2(o.x - P.x, o.z - P.z); for (const p of this.pings) L.push({ a: a(p), c: '#8fd0ea', k: 'flag' }); const g = this.goal(); if (g) L.push({ a: a(g), c: GAME, k: 'goal' }); for (const m of this.mates.values()) if (m.here) L.push({ a: a(m), c: FRIEND, k: 'mate' });
  }
  goal() { const h = this.herd(), P = this.party.plan; if (!P?.herd) return null; if (!h) return P.hx === undefined ? null : { x: P.hx, z: P.hz, y: null }; const a = h.lead?.alive ? h.lead : h.all.find((q) => q.alive); return a ? { x: a.x, z: a.z, y: a.y, h } : null; }
  labels(L, full) {
    const H = this.hunt, P = H.pl, O = H.world.origin, C = H.E.cam, put = (x, y, z, text, cls, d) => { const v = H.v.set(x - O.x, y, z - O.z).project(C); if (v.z > 1 || Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.94) return; const X = (v.x * 0.5 + 0.5) * H.w, Y = (0.5 - v.y * 0.5) * H.h; if (full && H.aim && Math.hypot(X - H.circle.x, Y - H.circle.y) > H.circle.r) return; L.push({ x: X, y: Y, text, cls, d }); }, far = (d) => U.m(d < 100 ? Math.round(d / 5) * 5 : Math.round(d / 10) * 10);
    for (const m of this.mates.values()) { if (!m.here) continue; const d = Math.hypot(m.x - P.x, m.z - P.z), s = m.sign && now() - m.sign.t < 6000 ? ` · ${_(m.sign.w)}` : ''; put(m.x, m.y + [1.95, 1.4, 0.75][m.stance] + 0.1 + d * 0.004, m.z, `${this.nameOf(m.id)}${s} ${far(d)}`, 'mt', d); }
    if (!H.glass) { const g = this.goal(); if (g) { const d = Math.hypot(g.x - P.x, g.z - P.z); if (d > 130) put(g.x, (g.y ?? H.world.heightAt(g.x, g.z)) + 3 + d * 0.012, g.z, `${_('Sürü')} ${far(d)}`, 'gl', d); } for (const p of this.pings) put(p.x, H.world.heightAt(p.x, p.z) + 1.2, p.z, p.name || _('İşaret'), 'pg', 0); }
  }

  // ------------------------------------------------------------------ the drive
  // where this hunter begins. The leader's phone makes the plan, the others wait for it
  async place(first) {
    const P = this.party, F = this.hunt.fauna; F.mirror = !P.leads; this.ready = false; Human.load(this.hunt.base); const t0 = now(); if (P.leads && !P.plan) await this.scheme(first);
    while (P.id && !(P.plan?.at && (P.leads || this.sky)) && now() - t0 < 25000) { if (P.leads) { F.mirror = false; if (!P.plan?.at) await this.scheme(first); } await sleep(50); } this.ready = true; if (!P.leads) this.weather(true); this.hunt.world.tick(0);
    const D = P.plan, q = D?.at; this.doneK = D?.k; if (!q) { const [x, z] = this.hunt.start(this.hunt.world.S.id); return this.hunt.seek([x, z], true); } return { x: q.x, z: q.z, yaw: q.yaw, low: q.role !== 1, ahead: q.role !== 1 ? D.herd : null };
  }
  // the next drive: a herd, the way it will take, who waits beside that way and who comes from behind
  async scheme(first) {
    const H = this.hunt, F = H.fauna, W = H.world, L = W.land, P = this.party, who = P.crew.filter((id) => id === P.me || this.awake(id)), n = who.length, k = this.k = Math.max(this.k, P.plan?.k || 0) + 1, near = (x, z) => L.height(x, z), start = H.start(W.S.id), from = first ? [start[0] + (Math.random() - 0.5) * 3600, start[1] + (Math.random() - 0.5) * 3600] : [H.pl.x, H.pl.z];
    const alone = (id) => { const q = H.seek(from, first); P.drive({ k, herd: q.herd?.key || '', hx: q.herd?.x ?? q.x, hz: q.herd?.z ?? q.z, s: { [id]: [r1(q.x), r1(q.z), +q.yaw.toFixed(2), 0] } }); return q; }; if (n < 2) { alone(P.me); return; }
    const memo = new Map(), cell = (i, j) => { const c = i + ',' + j; let q = memo.get(c); if (!q) memo.set(c, q = (F.cells.get(c)?.herds || F.fill(i, j)).filter((h) => h.all.some((a) => a.alive))); return q; }, ci = Math.floor(from[0] / 512), cj = Math.floor(from[1] / 512), C = [];
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) for (const h of cell(ci + i, cj + j)) { const sp = h.sp, d = Math.hypot(h.x - from[0], h.z - from[1]); if (sp.bird || sp.hunter || sp.h < 0.6 || this.seen.includes(h.key) || (!first && d < 330)) continue; C.push({ h, v: Math.min(1.1, sp.pay / 8000) + Math.min(8, h.all.length) * 0.07 - d * 0.0005 - (sp.fierce ? 0.35 : 0) + Math.random() * 0.8 }); }
    C.sort((a, b) => b.v - a.v); let best = null, bs = -1e9; const dry = (x, z) => { const y = near(x, z); return y > 0.6 && Math.hypot(near(x + 4, z) - y, near(x, z + 4) - y) / 4 < 0.6; };
    for (const { h, v } of C.slice(0, 9)) {
      if (v + 3.1 < bs) continue; await sleep(0); const sp = h.sp, [low, mid] = H.reach2(sp), off = cl(low * 1.12, 34, 76), turn0 = Math.random() * TAU;
      for (let q = 0; q < 9; q++) {
        const a = turn0 + (q / 9) * TAU, dx = h.x + Math.sin(a) * 275, dz = h.z + Math.cos(a) * 275; if (!dry(dx, dz)) continue; const way = F.way(h, dx, dz, 225), e = way[way.length - 1]; if (Math.hypot(e.x - h.x, e.z - h.z) < 150) continue; let wet = 0; for (const p of way) if (near(p.x, p.z) < 0.2) wet++; if (wet > 2) continue;
        for (const j of [7, 9, 11]) for (const side of [-1, 1]) {
          const p = way[j], o = way[j - 1], l = Math.hypot(p.x - o.x, p.z - o.z) || 1, nx = (-(p.z - o.z) / l) * side, nz = ((p.x - o.x) / l) * side, x = p.x + nx * off, z = p.z + nz * off, y = near(x, z); if (!dry(x, z)) continue; const dh = Math.hypot(x - h.x, z - h.z); if (dh < off * 1.25 || dh < mid * 0.85) continue;
          let see = 0; for (const m of [-4, -2, 0, 1, 3]) { const w = way[j + m]; if (w) see += clear(L, w.x, near(w.x, w.z) + sp.h * 0.8, w.z, x, y + 1.05, z, near); } let c = v + see * 0.55 - wet * 0.35 - L.forest(x, z, y, 0.1) * 0.6; if (c < bs) continue;
          const mi = Math.floor(x / 512), mj = Math.floor(z / 512); for (let i = -1; i < 2; i++) for (let b = -1; b < 2; b++) for (const g of cell(mi + i, mj + b)) if (g !== h && !g.sp.bird) { const w = Math.hypot(g.x - x, g.z - z); if (w < 160) c -= (g.sp.fierce ? 1.8 : 0.7) * Math.min(1, 1.4 - w / 160); } if (c > bs) { bs = c; best = { h, a, way, j, x, z, nx, nz, off }; }
        }
      }
    }
    const s = {}; if (!best) { const q = alone(P.me), g = q.herd; if (!g) return; const S = { [P.me]: [r1(q.x), r1(q.z), +q.yaw.toFixed(2), 0] }; who.filter((id) => id !== P.me).forEach((id, i) => { const [x, z, yaw] = this.behind(g, q, i); S[id] = [x, z, yaw, 1]; }); P.drive({ k, herd: g.key, hx: g.x, hz: g.z, s: S }); this.seen.push(g.key); return; }
    const { h, a, way, j, nx, nz, off } = best, nd = Math.floor(n / 2), drive = new Set(); for (let i = 0; i < nd; i++) drive.add(P.crew.filter((id) => who.includes(id))[(k + i) % n]); let d = 0, w = 0; // the friend drives first, then the parts are exchanged
    for (const id of who) {
      if (drive.has(id)) { let x, z; for (const t of [0, 0.25, -0.25, 0.5, -0.5]) { const b = a + (nd > 1 ? (d - (nd - 1) / 2) * 0.7 : 0) + t; x = h.x + Math.sin(b) * 275; z = h.z + Math.cos(b) * 275; if (dry(x, z)) break; } d++; s[id] = [r1(x), r1(z), +Math.atan2(h.x - x, h.z - z).toFixed(2), 1]; }
      else { let x = best.x, z = best.z; if (w) for (const t of [5, 4, 3, -4, -5]) { const p = way[j + t * w]; if (p && dry(p.x + nx * off, p.z + nz * off)) { x = p.x + nx * off; z = p.z + nz * off; break; } } if (w && x === best.x) { x += nx * 9 * w; z += nz * 9 * w; } w++; const p = way[Math.max(0, j - 4)]; s[id] = [r1(x), r1(z), +Math.atan2(p.x - x, p.z - z).toFixed(2), 0]; }
    }
    W.weather.blow(Math.atan2(nz, nx)); this.seen.push(h.key); if (this.seen.length > 20) this.seen.shift(); P.drive({ k, herd: h.key, hx: h.x, hz: h.z, s });
  }
  // a dry place on the far side of a herd, seen from p
  behind(h, p, i = 0) { const L = this.hunt.world.land, a0 = Math.atan2(h.x - p.x, h.z - p.z); for (const D of [270, 330, 210, 160]) for (const t of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) { const a = a0 + t + i * 0.3, x = h.x + Math.sin(a) * D, z = h.z + Math.cos(a) * D, y = L.height(x, z); if (y > 0.6 && Math.hypot(L.height(x + 4, z) - y, L.height(x, z + 4) - y) / 4 < 0.6) return [r1(x), r1(z), +Math.atan2(h.x - x, h.z - z).toFixed(2)]; } return [r1(p.x - 8), r1(p.z - 8), 0]; }
  // somebody comes later: on the far side of the nearest game, or beside the leader when there is none
  seat(m) {
    const P = this.party, H = this.hunt, me = H.pl, S = { [P.me]: [r1(me.x), r1(me.z), +(me.yaw % TAU).toFixed(2), this.role] }; for (const q of this.mates.values()) if (q.here && q.id !== m.id) S[q.id] = [r1(q.x), r1(q.z), +(q.yaw % TAU).toFixed(2), P.plan?.roles[q.id] ?? 0]; const n = H.fauna.nearest(me, (a) => !a.sp.bird && !a.sp.hunter && a.sp.h > 0.6), h = n && n.d < 420 ? n.a.herd : null; if (h && S[P.me][3] === 1 && Object.values(S).every((q) => q[3] === 1)) S[P.me][3] = 0; if (h) S[m.id] = [...this.behind({ x: n.a.x, z: n.a.z }, me), 1]; else S[m.id] = [r1(me.x - Math.sin(me.yaw) * 9), r1(me.z - Math.cos(me.yaw) * 9), +(me.yaw % TAU).toFixed(2), 0];
    P.drive({ k: P.plan?.k || (this.k = 1), herd: h?.key || P.plan?.herd || '', hx: h ? h.x : P.plan?.hx ?? me.x, hz: h ? h.z : P.plan?.hz ?? me.z, s: S });
  }
  // the parts of this drive in words
  begin() {
    const P = this.party, H = this.hunt, T = this.app.save.s.tips; if (!P.id) { this.alone(); H.hud.note(_('Bağlantı koptu. Ava tek başına devam ediyorsun.'), 5); return; } this.begun = now(); this.ready = true; this.pings.length = 0; const many = P.crew.length > 1; if (!many) { this.say(_('Arkadaşını bekliyorsun. Katılınca haber veririz.'), 5); return; }
    if (this.role === 1) { if (!T.m1) { T.m1 = 1; H.hud.hint(_('Sürücü sensin. Yeşil işaretteki sürüye yaklaş ve “Bağır” düğmesine bas: sürü arkadaşına doğru kaçsın.'), _('Tamam')); } else this.say(_('Sürücü sensin: sürüyü arkadaşına doğru sür'), 4.5); }
    else if (!T.m0) { T.m0 = 1; H.hud.hint(_('Pusudasın. Arkadaşın sürüyü sana doğru sürecek. Çömelik kal ve kıpırdamadan bekle.'), _('Tamam')); } else this.say(_('Pusudasın: sürü sana doğru gelecek'), 4.5); this.app.save.touch();
  }
  // the leader has set a new drive
  go(N) { this.doneK = N.k; this.soon = 0; this.hunt.hud.unhint(); this.hunt.hud.uncard(); return this.app.cover(_('Yeni sürek'), async (p) => { const q = N.at; if (!this.party.leads) this.weather(false); this.hunt.ahead = q.role !== 1 ? N.herd : null; await this.hunt.travel(q.x, q.z, q.yaw, p, q.role !== 1); }).then(() => this.begin()); }
  async drive() { if (!this.live || this.app.busy) return; await this.app.cover(_('Yeni sürek'), async (p) => { await this.scheme(false); const N = this.party.plan, q = N?.at; this.doneK = N?.k; this.hunt.hud.unhint(); this.hunt.hud.uncard(); if (!q) return; this.hunt.ahead = q.role !== 1 ? N.herd : null; await this.hunt.travel(q.x, q.z, q.yaw, p, q.role !== 1); }); this.begin(); }
  // anybody may ask for the next drive; anybody may ask to wait a moment
  again() { this.tell('next'); if (!this.party.together) { this.soon = now(); return; } this.count(''); }
  count(name) { if (this.soon || !this.live) return; this.soon = now() + 6000; this.app.sound.play('tick', { vol: 0.5 }); const t = name ? _('{0} yeni bir sürek istiyor. Birazdan başlıyor.', name) : _('Yeni sürek birazdan başlıyor.'), no = () => { this.soon = 0; this.tell('hold'); }; if (this.app.state === 'hunt') this.hunt.hud.hint(t, _('Bekle'), no); else this.app.ui.ask(t, _('Bekle'), no); }

  // ------------------------------------------------------------------ coming and going
  lead(on) { if (!this.live) { if (this.hunt?.fauna && this.hunt.co === this) this.hunt.fauna.mirror = !on; return; } const W = this.hunt.world; this.hunt.fauna.lead(on); this.lastX = this.lastA = null; if (on) W.weather.left = 160; }
  over(why) { const H = this.hunt; this.soon = 0; this.invite = null; if (H?.co === this && H.fauna && !this.app.busy) this.alone(); const t = why === 'full' ? _('Bu av dolu.') : why === 'late' ? _('Ava bağlanılamadı. Yeniden dene.') : this.app.hunting ? _('Bağlantı koptu. Ava tek başına devam ediyorsun.') : _('Bu av kapandı.'); if (this.app.state === 'hunt') H.hud.note(t, 5); else this.app.ui.ask(t, _('Tamam')); }
  // the friends are gone: the hunt goes on as one's own
  alone() { const H = this.hunt; for (const id of [...this.mates.keys()]) this.drop(id); H.fauna.hunters.length = 0; H.fauna.lead(true); H.world.weather.left = 160; H.co = null; H.hud.unhint(); }
  leave() { this.invite = null; this.soon = 0; this.party.leave(); const H = this.hunt; if (H?.co === this && H.fauna) this.alone(); for (const id of [...this.mates.keys()]) this.drop(id); this.sky = null; this.lastX = this.lastA = null; this.seen.length = 0; }
  // an own lobby
  make() { const s = this.app.save.s; this.sky = null; this.seen.length = 0; this.party.make({ season: s.last.season, time: s.last.time, seed: s.seed, level: s.set.level, on: 0 }); }
  start() { if (this.party.leads) this.party.settings({ on: 1 }); }
  join(m) { this.leave(); this.app.sound.start(); this.party.enter(m); if (this.party.id && !this.party.set?.on) { if (this.app.state === 'hunt') this.app.camp('crew'); else if (this.app.ui.open) this.app.ui.show('crew'); } }
  // somebody asks for this hunter's company: they come into the hunt that is running, or into the lobby
  accept(m) {
    this.invite = null; const P = this.party, A = this.app, H = this.hunt, s = A.save.s; if (P.id) { P.take(m); return; } if (!A.hunting || !H.world) { this.make(); P.take(m); A.ui.show('crew'); return; }
    this.sky = null; this.seen.length = 0; P.make({ season: H.world.S.id, time: s.last.time, seed: s.seed, level: s.set.level, on: 1 }); this.last = { ...P.set }; this.boxId = P.id; this.box = H.fauna.save = { dead: JSON.parse(JSON.stringify(s.dead || {})), day: s.day }; this.ready = true; this.begun = now(); H.co = this; H.fauna.mirror = false; Human.load(H.base); const n = H.fauna.nearest(H.pl, (a) => !a.sp.bird && !a.sp.hunter && a.sp.h > 0.6), h = n && n.d < 420 ? n.a.herd : null;
    P.drive({ k: this.k = this.doneK = 1, herd: h?.key || '', hx: h?.x ?? H.pl.x, hz: h?.z ?? H.pl.z, s: { [P.me]: [r1(H.pl.x), r1(H.pl.z), 0, 0] } }); P.s = 3; P.take(m); if (A.state !== 'hunt') A.resume();
  }
  asked(m, kind) { this.invite = { id: m.id, kind, t: now(), open: false }; this.app.sound.play('tick', { vol: 0.6, rate: 1.4 }); this.app.sound.play('tick', { vol: 0.6, rate: 1.8, delay: 0.14 }); }
  // the question itself, wherever the hunter is just now
  offer() {
    const v = this.invite, m = this.party.all.get(v.id); if (!m || now() - v.t > 45000 || (v.kind === 0 && (!m.g || this.party.id === m.g))) { this.invite = null; return; } v.open = true;
    const t = _(v.kind === 1 ? '{0} yanına gelmek istiyor.' : '{0} seni birlikte ava çağırıyor.', this.nameOf(m.id)), l = v.kind === 1 ? _('Kabul et') : _('Katıl'), yes = () => { const q = this.party.all.get(v.id); this.invite = null; if (!q) return; if (v.kind === 1) this.accept(q); else this.join(q); }; if (this.app.state === 'hunt') this.hunt.hud.hint(t, l, yes, 25); else this.app.ui.ask(t, l, yes);
  }
  // friends, the herd of this drive and marked places, for the map
  places() { const L = []; for (const p of this.pings) L.push({ k: 'ping', x: p.x, z: p.z, c: '#8fd0ea', text: p.name || _('İşaret') }); const g = this.goal(); if (g) L.push({ k: 'goal', x: g.x, z: g.z, c: GAME, text: g.h ? _(g.h.sp.name) : _('Sürü') }); for (const m of this.mates.values()) if (m.here) L.push({ k: 'mate', x: m.x, z: m.z, yaw: m.yaw, c: FRIEND, text: this.nameOf(m.id) }); return L; }
}

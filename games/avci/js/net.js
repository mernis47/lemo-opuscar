// Hunting together. Every phone keeps one small object up to date that all the others see (its "presence"), and everything
// travels in it: who is here, where they stand, what they did, and from the phone that leads the hunt, where the animals are.
// The link underneath can be exchanged. It only has to carry such an object to the others: the room of this page now, Game Center in an app later.
export const V = 2, CREW = 4;
const LOST = 7000, LOAD = 22000, KEEP = 9000, ROOM = 3900; // ms without a sign of life (longer while a phone is loading the land), ms that a message is repeated, bytes in the object
const now = () => performance.now();
// what comes from other phones is never trusted: a number inside its limits, a short plain text, or nothing
export const num = (v, a, b, d = 0) => (typeof v === 'number' && v >= a && v <= b ? v : d);
export const word = (v, n) => (typeof v === 'string' ? [...v.replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>&"]/g, '').trim()].slice(0, n).join('') : '');
export const size = (o) => new TextEncoder().encode(JSON.stringify(o)).length;
// names of phones and herds are never keys in what is sent, only values: a link may allow nothing but plain words as keys
const heard = (m, me) => { const L = m.raw?.k; if (Array.isArray(L)) for (const q of L.slice(0, 8)) if (Array.isArray(q) && q[0] === me) return num(q[1], 0, 1e12); return 0; };

// the page's own room: everybody who has the page open and may be here
export class RoomLink {
  static async open() { const c = globalThis.claude; if (!c?.use) return null; const r = await c.use('room'); return r ? new RoomLink(r) : null; }
  constructor(room) {
    this.r = room; this.me = ''; this.dead = false; this.on = null; const end = (e) => { console.warn('oda kapandı', e?.code || ''); this.dead = true; this.on?.(); };
    room.onPeers((c) => { for (const p of c.peers) if (p.sameTab) this.me = p.peer; this.on?.(); }, end); room.onConnection(() => this.on?.(), end);
  }
  get ok() { return !this.dead && this.r.connected(); }
  list() { const L = []; for (const p of this.r.peers()) if (!p.sameTab && p.kind !== 'agent' && p.presence && typeof p.presence === 'object') L.push({ id: p.peer, by: p.by, p: p.presence }); return L; }
  set(o) { this.r.presence(o).catch((e) => { if (e?.code === 'invalid_argument') console.warn('oda', e.message); }); }
}

// ------------------------------------------------------------------ the animals, ten bytes each
const CELL = 512; export const STATES = ['graze', 'stand', 'walk', 'bed', 'look', 'startle', 'flee', 'rest', 'charge', 'fly', 'dying', 'dead', 'push', 'roar', 'duel'];
const TAU = Math.PI * 2, wrap = (a) => ((a % TAU) + TAU) % TAU;
// list: { ci, cj, n (which herd of its cell), i (which animal), st, aware, limp, x, z, yaw, v, alt }; ri, rj: the cell the places are measured from
export function packBeasts(list, ri, rj) {
  let s = ''; for (const a of list) {
    const u = a.ci - ri + 8, w = a.cj - rj + 8, x = Math.round((a.x - (ri - 12) * CELL) * 5), z = Math.round((a.z - (rj - 12) * CELL) * 5); if (u < 0 || u > 15 || w < 0 || w > 15 || a.n > 1 || a.i > 15 || x < 0 || x > 65535 || z < 0 || z > 65535) continue;
    s += String.fromCharCode((u << 4) | w, (a.n << 7) | (a.i << 3) | (a.limp >= 0 ? 4 : 0), (Math.max(0, STATES.indexOf(a.st)) << 4) | Math.round(Math.min(1.2, Math.max(0, a.aware)) * 12.5), x >> 8, x & 255, z >> 8, z & 255, Math.round((wrap(a.yaw) / TAU) * 256) & 255, Math.min(255, Math.round(a.v * 10)), Math.min(255, Math.round(Math.max(0, a.alt || 0) * 2)));
  }
  return `${ri}.${rj}.${btoa(s)}`;
}
export function openBeasts(t, fn) {
  if (typeof t !== 'string' || t.length > 4000) return 0; const [p, q, c] = t.split('.'), ri = +p, rj = +q; if (!Number.isInteger(ri) || !Number.isInteger(rj) || Math.abs(ri) > 1e6 || Math.abs(rj) > 1e6 || !c) return 0; let s; try { s = atob(c); } catch { return 0; }
  const n = Math.floor(s.length / 10), B = (k) => s.charCodeAt(k); for (let m = 0; m < n; m++) { const k = m * 10, w = B(k + 1), e = B(k + 2), st = STATES[e >> 4]; if (st) fn({ ci: ri + (B(k) >> 4) - 8, cj: rj + (B(k) & 15) - 8, n: w >> 7, i: (w >> 3) & 15, limp: !!(w & 4), st, aware: (e & 15) / 12.5, x: ((B(k + 3) << 8) | B(k + 4)) / 5 + (ri - 12) * CELL, z: ((B(k + 5) << 8) | B(k + 6)) / 5 + (rj - 12) * CELL, yaw: (B(k + 7) / 256) * TAU, v: B(k + 8) / 10, alt: B(k + 9) / 2 }); }
  return n;
}

// ------------------------------------------------------------------ who hunts with whom
// Fields of the object: v version, n name, s place (0 menu, 1 waiting to start, 2 on the way, 3 in the field), y season of a hunt alone, z the phone sleeps,
// g the hunt it belongs to, o [term, leader], c the leader's list and settings, i [whom, kind, number] an invitation (0) or a wish to join (1), b a sign of life,
// r [week, points, metres, organ, own mark, 1 for a guest] the own best in the hunt of the week,
// f looking for a rival, j [round, money, animals, signs] in a race, p the hunter, e what happened, k what was heard of the others, and from the leader
// d the drive or the start of a race, q [round, part, seconds left] the clock of a race, w the sky, x animals already taken, a animals.
export class Party {
  constructor() { this.link = null; this.state = 'wait'; this.all = new Map(); this.on = {}; this.was = {}; this.b = 0; this.q = 0; this.sentAt = -1e9; this.name = ''; this.s = 0; this.y = ''; this.z = 0; this.ask = null; this.askN = 0; this.told = new Set(); this.view = null; this.seek = false; this.pairW = ''; this.pairT = 0; this.spare = 0; /* bytes of the object that the voices need (voice.js) */ this.reset(); }
  reset() { this.id = ''; this.term = 0; this.host = ''; this.crew = []; this.set = null; this.plan = null; this.d = null; this.ev = []; this.in = false; this.started = false; this.joinAt = 0; this.cut = 0; this.out0 = 0; this.lone = ''; this.score = this.clock = null; for (const m of this.all.values()) { m.seq = null; m.wasIn = false; } }

  async open() { let l = null; try { l = await RoomLink.open(); } catch (e) { console.warn('oda yok', e?.code || e); } if (!l) { this.state = 'none'; this.on.change?.(); return false; } this.use(l); return true; }
  use(l) { if (this.link?.wrap) { this.link.wrap(l); return; } this.link = l; l.on = () => this.look(); this.state = 'on'; this.look(); this.on.change?.(); }

  get me() { return this.link?.me || ''; }
  get online() { return !!this.link && this.link.ok; }
  get leads() { return !!this.id && this.host === this.me; }
  get together() { return !!this.id && this.crew.length > 1; }
  awake(m) { return now() - m.at < (m.s === 2 ? LOAD : LOST) && !m.z; }
  // everybody else who has the game open, and those of them who hunt with me
  get here() { return [...this.all.values()].filter((m) => m.v === V); }
  mates() { const L = []; for (const id of this.crew) { const m = id !== this.me && this.all.get(id); if (m && m.g === this.id) L.push(m); } return L; }
  // hunts that can be joined: the leader of each
  hunts() { const L = []; for (const m of this.all.values()) if (m.g && m.g !== this.id && m.o[1] === m.id && m.c && this.awake(m)) L.push(m); return L; }

  // ---- what the others say
  look() {
    const L = this.link; if (!L) return; if (L.dead) { if (this.state !== 'none') { this.state = 'none'; if (this.id) this.over('cut'); this.all.clear(); this.on.change?.(); } return; }
    const seen = new Set(), t = now(); let change = L.ok !== this.wasOk; this.wasOk = L.ok;
    for (const { id, by, p } of L.list()) {
      seen.add(id); let m = this.all.get(id); if (!m) { m = { id, by, seq: null, at: t, raw: null, first: t }; this.all.set(id, m); change = true; } if (m.raw === p) continue; m.raw = p; m.at = t; const sig = m.sig;
      m.v = num(p.v, 0, 1e6); m.n = word(p.n, 16); m.s = num(p.s, 0, 3); m.g = word(p.g, 12); m.y = word(p.y, 8); m.z = p.z ? 1 : 0; m.f = p.f ? 1 : 0; m.j = Array.isArray(p.j) ? [num(p.j[0], 0, 1e9), num(p.j[1], 0, 1e9), num(p.j[2], 0, 999), num(p.j[3], 0, 3)] : null; m.r = Array.isArray(p.r) ? [num(p.r[0], 0, 1e6), num(p.r[1], 0, 3500), num(p.r[2], 0, 4200), word(p.r[3], 8), word(p.r[4], 12), p.r[5] ? 1 : 0] : null; m.q = Array.isArray(p.q) ? [num(p.q[0], 0, 1e9), num(p.q[1], 0, 3), num(p.q[2], 0, 1e5) / 10] : null; m.o = Array.isArray(p.o) ? [num(p.o[0], 0, 1e9), word(p.o[1], 64)] : [0, '']; m.i = Array.isArray(p.i) ? [word(p.i[0], 64), num(p.i[1], 0, 1), num(p.i[2], 0, 1e9)] : null;
      m.c = p.c && Array.isArray(p.c.m) ? { crew: p.c.m.slice(0, CREW).map((q) => word(q, 64)).filter(Boolean), season: word(p.c.e, 8), time: word(p.c.t, 8), seed: num(p.c.r, 0, 1e9, 7), level: word(p.c.l, 8), on: p.c.on ? 1 : 0, mode: p.c.k ? 1 : 0 } : null;
      m.sig = [m.v, m.n, m.s, m.g, m.y, m.z, m.f, m.o[1], m.c ? JSON.stringify(m.c) : '', m.r || ''].join('|'); if (sig !== m.sig) change = true; if (m.v === V && this.me) this.hear(m, p);
    }
    for (const [id, m] of this.all) if (!seen.has(id)) { this.all.delete(id); change = true; if (this.id && this.crew.includes(id)) this.gone(m); } if (change) this.on.change?.();
  }
  hear(m, p) {
    if (m.i && m.i[0] === this.me && !this.told.has(m.id + m.i[2])) { this.told.add(m.id + m.i[2]); if (!(this.id && m.g === this.id)) this.on.asked?.(m, m.i[1]); }
    if (this.ask && !this.id && this.ask.to === m.id && this.ask.kind === 1 && m.g && m.c?.crew.includes(this.me)) { this.enter(m); return; } // the wish was granted
    if (this.seek && !this.id && m.g && m.c?.mode && m.c.crew.includes(this.me)) { this.enter(m); return; } // a rival was looking too and has opened the race
    if (!this.id || m.g !== this.id) return;
    // who leads: the highest term, and of two with the same term the smaller name
    const [e, h] = m.o; if (h && (e > this.term || (e === this.term && h < this.host))) { const was = this.leads; this.term = e; this.host = h; this.lone = ''; if (was) { this.d = null; this.due = true; this.on.lead?.(false); } }
    if (m.id === this.host) this.rule(m, p); if (!this.id || !this.in || !this.crew.includes(m.id)) return;
    // what happened there, each thing once
    const E = Array.isArray(p.e) ? p.e : [], first = m.seq === null; let top = m.seq ?? 0; for (const e2 of E) { if (!Array.isArray(e2) || !Number.isInteger(e2[0]) || e2[0] <= top) continue; top = e2[0]; if (!first) this.on.event?.(m, word(e2[1], 8), e2.slice(2, 18)); } if (top !== m.seq) { m.seq = top; this.due = true; }
    this.on.news?.(m, p);
  }
  // the leader's word: who is in, what is hunted and where everybody begins
  rule(m, p) {
    const c = m.c; if (!c) return; const had = this.crew, was = this.set; this.crew = c.crew; this.set = { season: c.season, time: c.time, seed: c.seed, level: c.level, on: c.on, mode: c.mode };
    if (c.crew.includes(this.me)) { this.out0 = 0; if (!this.in) { this.in = true; this.ask = null; this.due = true; this.on.joined?.(); } else for (const id of c.crew) if (!had.includes(id) && id !== this.me) { const q = this.all.get(id); if (q) this.on.came?.(q); } }
    else if (this.in) this.out0 = this.out0 || now(); else if (c.crew.length >= CREW) { this.over('full'); return; }
    if (!this.in) return; const d = p.d;
    if (d && typeof d === 'object' && Number.isInteger(d.k) && Array.isArray(d.s)) {
      const N = { k: num(d.k, 0, 1e9), herd: word(d.z, 24), hx: num(d.x, -1e7, 1e7), hz: num(d.y, -1e7, 1e7), roles: {}, at: null }; for (const id of c.crew) { const q = d.s.slice(0, 8).find((e) => Array.isArray(e) && e[0] === id); if (!q) continue; N.roles[id] = num(q[4], 0, 2); if (id === this.me) N.at = { x: num(q[1], -1e7, 1e7), z: num(q[2], -1e7, 1e7), yaw: num(q[3], -10, 10), role: N.roles[id] }; }
      const o = this.plan; this.plan = N; if (N.at && (!o || o.k !== N.k || !o.at)) this.on.plan?.(N);
    }
    if (c.on && !this.started) { this.started = true; this.on.start?.(this.set); } else if (!c.on && was?.on) this.started = false;
  }
  gone(m) { if (!this.id) return; m.wasIn = false; if (this.leads) { this.crew = this.crew.filter((q) => q !== m.id); this.due = true; } this.on.left?.(m); if (m.id === this.host) { this.lone = m.id; this.next(); } this.on.change?.(); }
  // the leader is lost: the first of the others who is awake goes on
  next() {
    if (!this.in) return; const L = this.crew.filter((id) => id !== this.host && (id === this.me || (this.all.get(id)?.g === this.id && this.awake(this.all.get(id))))); if (L[0] !== this.me) return;
    const old = this.host; this.term++; this.host = this.me; this.lone = ''; this.crew = this.crew.filter((q) => q !== old); this.due = true; this.on.lead?.(true); this.on.change?.();
  }

  // ---- what this phone does
  make(S) { if (this.id || !this.me) return; this.reset(); this.id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join(''); this.term = 1; this.host = this.me; this.crew = [this.me]; this.in = true; this.set = S; this.started = !!S.on; this.ask = null; this.due = true; this.on.change?.(); }
  settings(S) { if (!this.leads) return; Object.assign(this.set, S); if (this.set.on) this.started = true; this.due = true; this.on.change?.(); }
  invite(m) { this.ask = { to: m.id, kind: 0, n: ++this.askN, at: now() }; this.due = true; this.on.change?.(); }
  wish(m) { this.ask = { to: m.id, kind: 1, n: ++this.askN, at: now() }; this.due = true; this.on.change?.(); }
  // take somebody along who asked for it
  take(m) { if (this.leads && !this.crew.includes(m.id) && this.crew.length < CREW) { this.crew.push(m.id); m.at = Math.max(m.at, now() - 1000); m.tookAt = now(); this.due = true; this.on.came?.(m); this.on.change?.(); } }
  enter(m) { if (!m.g || this.id === m.g) return; if (this.id) this.leave(); this.reset(); this.id = m.g; this.term = m.o[0]; this.host = m.o[1] || m.id; this.joinAt = now(); this.due = true; const h = this.all.get(this.host); if (h?.raw && h.g === this.id) this.rule(h, h.raw); this.on.change?.(); }
  leave() { if (!this.id) return; this.reset(); this.ask = null; this.on.change?.(); this.flush(true); }
  over(why) { if (!this.id) return; this.reset(); this.due = true; this.on.over?.(why); this.on.change?.(); }
  tell(t, ...d) { if (!this.together) return; this.ev.push({ q: ++this.q, at: now(), d: [this.q, t, ...d] }); this.due = true; }
  // two who look for a rival find each other: every phone sorts the same list the same way, neighbours belong together, and the first of the two opens the race
  pair() {
    const t = now(), L = [this.me, ...this.here.filter((m) => m.f && !m.g && this.awake(m)).map((m) => m.id)].sort(), i = L.indexOf(this.me), w = L[i ^ 1] || ''; if (w !== this.pairW) { this.pairW = w; this.pairT = t; return; }
    if (w && !(i & 1) && t - this.pairT > 900) { this.pairW = ''; this.on.pair?.(this.all.get(w)); }
  }
  // the leader's plan: { k, herd, hx, hz, s: { id: [x, z, yaw, role] } }
  drive(D) { this.d = { k: D.k, z: D.herd, x: Math.round(D.hx), y: Math.round(D.hz), s: Object.entries(D.s).map(([id, v]) => [id, ...v]) }; const q = D.s[this.me]; this.plan = { k: D.k, herd: D.herd, hx: D.hx, hz: D.hz, roles: Object.fromEntries(Object.entries(D.s).map(([id, v]) => [id, v[3]])), at: q ? { x: q[0], z: q[1], yaw: q[2], role: q[3] } : null }; this.due = true; }
  sleep(on) { this.z = on ? 1 : 0; this.flush(true); }

  // every frame
  tick() {
    const L = this.link, t = now(), late = t - (this.tickAt || t) > 1200; this.tickAt = t; if (!L || !this.me) return; if (late) for (const m of this.all.values()) m.at = Math.max(m.at, t - 2500); // this phone itself stood still: the news of the others is still on its way
    L.tick?.(); if (this.seek && !this.id && L.ok) this.pair();
    if (this.ask && t - this.ask.at > 45000) { this.ask = null; this.due = true; this.on.change?.(); }
    if (this.id) {
      if (!L.ok) { this.cut = this.cut || t; } else if (this.cut) { this.cut = 0; for (const m of this.all.values()) m.at = Math.max(m.at, t - 2500); } // after a gap everybody gets a moment to be heard again
      if (this.leads) {
        for (const m of this.all.values()) { const inn = this.crew.includes(m.id); if (m.g === this.id) { if (inn) m.wasIn = true; else if (this.crew.length < CREW && this.awake(m)) this.take(m); } else if (inn && (m.g || m.wasIn || t - (m.tookAt || 0) > 1e4)) this.gone(m); }
      } else if (!this.in) { if (t - this.joinAt > 12000) this.over('late'); }
      else if (this.out0 && t - this.out0 > 9000) this.over('late');
      else if (!this.cut) { const h = this.all.get(this.host); if (!h || h.g !== this.id || !this.awake(h)) { if (this.lone !== this.host) { this.lone = this.host; if (h && h.g !== this.id) this.on.left?.(h); } this.next(); } else this.lone = ''; }
    }
    this.flush();
  }
  flush(force) {
    const L = this.link, t = now(); if (!L || !this.me) return; const live = this.s === 3 && this.together; if (!force && t - this.sentAt < (live ? 95 : this.due ? 60 : this.all.size ? 1500 : 4000)) return; this.sentAt = t; this.due = false;
    const o = { v: V, n: this.name, s: this.s, y: this.y || null, z: this.z || null, g: this.id || null, o: this.id ? [this.term, this.host] : null, i: this.ask ? [this.ask.to, this.ask.kind, this.ask.n] : null, r: this.week || null, f: this.seek && !this.id ? 1 : null, j: null, q: null, c: null, d: null, p: null, e: null, k: null, w: null, x: null, a: null, b: (this.b = (this.b + 1) % 10000) };
    if (this.id) {
      const M = this.mates(); if (this.leads) { const S = this.set; o.c = { m: this.crew, e: S.season, t: S.time, r: S.seed, l: S.level, on: S.on ? 1 : 0, k: S.mode ? 1 : 0 }; o.d = this.d; o.q = this.clock; } o.j = this.score;
      // a message stays until everybody has heard it
      this.ev = this.ev.filter((e) => t - e.at < KEEP && M.some((m) => heard(m, this.me) < e.q)); if (this.ev.length) { const E = []; let n = 0; for (const e of this.ev) { n += JSON.stringify(e.d).length + 1; if (n > 1100 || E.length > 40) break; E.push(e.d); } o.e = E; }
      const K = []; for (const m of M) if (m.seq) K.push([m.id, m.seq]); if (K.length) o.k = K; if (this.view && this.s > 1) Object.assign(o, this.view(ROOM - this.spare - size(o) - 40, live));
    }
    if (size(o) > 4050 - this.spare) { o.a = null; console.warn('oda: çok büyük', size(o)); }
    const out = {}; for (const k in o) { const j = o[k] === null || o[k] === undefined ? '' : JSON.stringify(o[k]); if ((this.was[k] ?? '') !== j) { this.was[k] = j; out[k] = o[k] ?? null; } } L.set(out);
  }
}

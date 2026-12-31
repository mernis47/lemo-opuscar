// The hunt of the week. From Monday to Sunday (world time) everybody meets the same herd, in the same place, at the same hour and in the same weather,
// and may take one animal. That shot is worth points, and the best one of the week stands in the list.
// What carries the list can be exchanged: the store of this page now, Game Center in an app later.
import { MEDALS } from './species.js';
import { PART } from './anatomy.js';
import { WEEKS, FIRST } from './weeks.js';
import { word, num } from './net.js';
import { _, U } from './i18n.js';

const DAY = 864e5, WEEK = 7 * DAY, MON = 4 * DAY; // the clock of all phones began on a Thursday
export const weekNo = (t = Date.now()) => Math.floor((t - MON) / WEEK);
export const GOALS = [[500, 2500], [700, 5000], [900, 10000], [1100, 20000]]; // bronze, silver, gold, diamond: points, and the diamonds they bring once a week
export const WORTH = { heart: 250, brain: 250, lung: 200, neck: 180, spine: 180, liver: 120, guts: 40 }, FULL = 400, ONE = 150, HID = 100, BIG = [0, 50, 100, 150, 250];
const TOP = 3500, soon = (p, ms) => Promise.race([p, new Promise((k, no) => setTimeout(() => no(new Error('geç kaldı')), ms))]);

// what a shot is worth. o: { dist, part, shots, unseen, medal }
export function points(o) {
  const d = Math.round(o.dist), rows = [[_('Mesafe {0}', U.m(d)), Math.min(d, FULL) + Math.round(Math.max(0, d - FULL) / 2)], [_(PART[o.part] || PART.flesh), WORTH[o.part] ?? 20]];
  if (o.shots === 1) rows.push([_('Tek mermi'), ONE]); if (o.unseen) rows.push([_('Fark edilmeden'), HID]); if (BIG[o.medal]) rows.push([_('İri hayvan'), BIG[o.medal]]);
  return { rows, total: rows.reduce((v, r) => v + r[1], 0) };
}
// the medal for so many points: 0 none, 1 bronze … 4 diamond
export const rankOf = (p) => GOALS.filter((g) => p >= g[0]).length;

export class Weekly {
  constructor(app) { this.app = app; this.rows = []; this.at = -1e9; this.db = null; this.uid = ''; this.owner = false; this.guest = false; this.read = false; this.jobs = Promise.resolve(); this.done = null; this.doneAt = 0; }
  get n() { return weekNo(); }
  plan(n = this.n) { const L = WEEKS.length, [sp, season, hour, weather, x, z, yaw, wind, key] = WEEKS[(((n - FIRST) % L) + L) % L]; return { n, sp, season, hour, weather, x, z, yaw, wind, key, box: { dead: {}, day: 1 } }; }
  // the own best of this week; when a new week begins the old one joins the past
  get own() { const s = this.app.save.s, n = this.n, w = s.week; if (w.n !== n) { if (w.n && w.p > 0) { s.past.unshift([w.n, w.p]); s.past.length = Math.min(6, s.past.length); } s.week = { n, p: 0, d: 0, o: '', g: '', m: 0, t: 0 }; this.app.save.touch(); } return s.week; }
  // time left, in whole days or hours
  left() { const ms = (this.n + 1) * WEEK + MON - Date.now(), h = Math.max(1, Math.ceil(ms / 36e5)); return h > 36 ? _('{0} gün kaldı', Math.round(h / 24)) : _('{0} saat kaldı', h); }

  // ---- a hunt of the week
  begin() { this.done = null; this.own.t++; this.app.save.touch(); return this.plan(); }
  // an animal has been taken in it
  took(a, o, gun) {
    const p = this.app.hunt.week, s = this.app.save.s; if (!p || this.done) return; if (a.sp.id !== p.sp) { this.app.hud.note(_('Bu hayvan haftanın avı değil, puan getirmez.'), 4); return; }
    const r = points(o), w = this.own, best = w.n === p.n && r.total > w.p; let prize = 0; if (best) { Object.assign(w, { p: r.total, d: Math.round(o.dist), o: o.part, g: gun.id }); while (w.m < GOALS.length && w.p >= GOALS[w.m][0]) prize += GOALS[w.m++][1]; } s.money += prize; s.stats.earned += prize;
    this.done = { ...r, best, prize, medal: rankOf(r.total), old: w.n !== p.n }; this.doneAt = performance.now(); this.app.save.touch(); this.app.save.flush(true); this.tell(); this.load(true);
  }
  // the report of the animal is read first, then comes the result
  step(H) { if (this.done && !H.hud.cardEl && !H.cine?.on && performance.now() - this.doneAt > 1200) this.app.weekOver(); }

  // ---- everybody's best
  // own result, for the others who have the game open
  tell() { const w = this.own, P = this.app.coop.party; P.week = w.p ? [w.n, w.p, w.d, w.o, this.app.save.s.wid, this.guest ? 1 : 0] : null; P.due = true; }
  async link() {
    if (this.db) return this.db; const c = globalThis.claude; if (!c?.use) { this.shut = true; return null; } const [db, user] = await Promise.all([c.use('db'), c.use('user')]); this.uid = (await user?.id()) || ''; this.owner = !!(await user?.isOwner?.()); this.shut = !db; const g = !db || !this.uid; if (g !== this.guest) { this.guest = g; this.tell(); } return (this.db = db);
  }
  // the list of this week, at most every 15 seconds
  async load(force) {
    const n = this.n, t = performance.now(); if (this.busy || (!force && t - this.at < 15000)) return; this.busy = true; this.at = t;
    try {
      const db = await this.link(); if (db) { const q = await soon(db.collection('weekly').where('w', '==', n).orderBy('p', 'desc').limit(100).get(), 10000); if (!q.metadata?.fromCache || q.docs.length) { this.rows = q.docs.map((d) => this.clean(d.id, d.data())).filter(Boolean); this.read = !q.metadata?.fromCache; this.adopt(); this.send(); } }
    } catch (e) { console.warn('haftanın listesi okunamadı', e?.code || e?.message || e); }
    this.busy = false; this.app.ui.weekList();
  }
  // what others wrote is never trusted
  clean(id, d) { if (!d || num(d.p, 1, TOP) < 1) return null; const i = word(d.i, 12); return { id, i: /^[a-z0-9]{6,12}$/.test(i) ? i : id, w: num(d.w, 0, 1e6), p: Math.round(num(d.p, 1, TOP)), d: Math.round(num(d.d, 0, 4200)), o: PART[d.o] ? d.o : 'flesh', name: word(d.n, 16) || _('Avcı') }; }
  // the own best from another phone of the same account
  adopt() { const w = this.own, r = this.rows.find((q) => q.id === this.uid); if (r && r.w === w.n && r.p > w.p) { Object.assign(w, { p: r.p, d: r.d, o: r.o }); w.m = Math.max(w.m, rankOf(r.p)); this.app.save.touch(); this.tell(); } }
  put(id, o) { this.jobs = this.jobs.then(() => this.db.doc('weekly/' + id).set(o)); return this.jobs = this.jobs.catch((e) => e || new Error('?')); }
  // only a result that is better than what stands there is sent, and only after the list has been read
  async send() {
    if (!this.db || !this.read) return; const w = this.own, me = this.app.coop.name, i = this.app.save.s.wid, r = this.rows.find((q) => q.id === this.uid);
    if (this.uid && !this.guest && w.p && (!r || r.p < w.p || r.name !== me)) { const e = await this.put(this.uid, { w: w.n, p: w.p, d: w.d, o: w.o, n: me, i, t: Date.now() }); if (!e) { this.rows = [...this.rows.filter((q) => q.id !== this.uid), { id: this.uid, i, w: w.n, p: w.p, d: w.d, o: w.o, name: me }]; } else if (e.code === 'invalid_argument') { this.guest = true; this.tell(); } }
    if (this.owner) for (const m of this.app.coop.party.all.values()) { const q = m.r; if (!q || !q[5] || q[0] !== this.n || !/^[a-z0-9]{6,12}$/.test(q[4]) || q[4] === i) continue; const id = 'x-' + q[4], old = this.rows.find((k) => k.id === id); if (old && old.p >= q[1]) continue; const o = { w: q[0], p: q[1], d: q[2], o: q[3], n: m.n, i: q[4], t: Date.now() }, e = await this.put(id, o); if (!e) this.rows = [...this.rows.filter((k) => k.id !== id), { ...o, id, name: m.n || _('Avcı') }]; } // a guest may not write here: the phone of the one who owns the page does it for them
  }
  // the list: what is stored, the phones that are here now, and the own best
  list() {
    const n = this.n, w = this.own, me = this.app.save.s.wid, M = new Map(); for (const r of this.rows) if (r.w === n && r.id !== this.uid) { const o = M.get(r.i); if (!o || o.p < r.p) M.set(r.i, { name: r.name, p: r.p, d: r.d, o: r.o }); }
    for (const m of this.app.coop.party.all.values()) { const q = m.r; if (!q || q[0] !== n || q[1] < 1 || !q[4]) continue; const o = M.get(q[4]); if (!o || o.p < q[1]) M.set(q[4], { name: m.n || _('Avcı'), p: q[1], d: q[2], o: PART[q[3]] ? q[3] : 'flesh' }); }
    M.delete(me); if (w.p) M.set(me, { name: this.app.coop.name, p: w.p, d: w.d, o: w.o, me: true }); const L = [...M.values()].sort((a, b) => b.p - a.p || (b.me ? 1 : 0) - (a.me ? 1 : 0)); L.forEach((q, k) => { q.no = k && L[k - 1].p === q.p ? L[k - 1].no : k + 1; }); return L;
  }
}
export { MEDALS };

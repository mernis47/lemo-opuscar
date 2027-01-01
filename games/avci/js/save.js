// Progress of the player: kept on the phone, and in the artifact's own private store when there is one.
const KEY = 'dort-mevsim-avci';
export const FRESH = () => ({
  v: 1, at: 0, back: null, wild: null, zoom: {}, money: 1500, xp: 0, level: 1, points: 0, perks: { lungs: 0, hands: 0, steps: 0, eyes: 0, deal: 0 },
  guns: ['mosin'], gun: 'mosin', scopes: ['pu'], scope: { mosin: 'pu' }, gear: { med: 1, scent: 1 }, use: { supp: true, bipod: true },
  day: 1, dead: {}, kills: {}, best: {}, trophies: [], jobs: [], jobN: 0, stats: { shots: 0, hits: 0, kills: 0, earned: 0, far: 0, played: 0, spooked: 0, races: 0, wins: 0, rival: 0.4, solo: { n: 0, best: 0, bag: 0 } },
  mic: { t: 0, g: '', ok: false }, last: { season: 'autumn', time: 'dawn' }, spot: {}, seen: {}, dog: { name: '', coat: 'kahve' }, yard: { hit: {} }, sets: 0, week: { n: 0, p: 0, d: 0, o: '', g: '', m: 0, t: 0 }, past: [], wid: Math.random().toString(36).slice(2, 12).padEnd(8, '0'), seed: 7, tips: {}, nick: '', no: 10 + Math.floor(Math.random() * 90),
  set: { quality: 'auto', look: 1, scope: 1, sway: 1, spin: true, sound: 0.9, chat: 1, cam: true, left: false, invert: false, level: 'hard', wide: true, flip: false, turned: 1, film: 1 }
});

// saves from before the game lay on its side: turn them once
const load = (o) => { const s = merge(FRESH(), o); if (!o.set?.turned) { s.set.wide = true; s.set.turned = 1; } if (!o.set?.film) { s.set.cam = true; s.set.film = 1; } delete s.set.slow; return s; };
const merge = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) merge(a[k], b[k]); else if (b[k] !== undefined) a[k] = b[k]; } return a; };

export class Save {
  constructor() { this.s = FRESH(); this.ref = null; this.dirty = false; this.busy = false; this.on = null; try { const t = localStorage.getItem(KEY); if (t) this.s = load(JSON.parse(t)); } catch { this.noLocal = true; } }
  // the account copy wins only when it is further on than the one on this phone
  link() { return this.joining || (this.joining = this.join().finally(() => { this.joining = null; })); }
  async join() {
    try {
      const c = globalThis.claude; if (!c?.use) return false; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return false; const id = await user.id(); if (!id) return false;
      const ref = db.doc ? db.doc(`data/users/${id}/save`) : null; if (!ref) return false; const snap = await ref.get(); if (snap.exists) { const d = snap.data(); if (d?.json) { const o = JSON.parse(d.json); const mine = (this.s.stats.earned || 0) + (this.s.stats.shots || 0), far = (o.stats?.earned || 0) + (o.stats?.shots || 0); if (far > mine || (far === mine && (o.at || 0) > (this.s.at || 0))) { this.s = load(o); this.on && this.on(); } } }
      this.ref = ref; return true;
    } catch (e) { console.warn('kayıt bağlantısı yok', e); return false; }
  }
  touch() { this.dirty = true; }
  flush(force) {
    if (!this.dirty && !force) return; this.dirty = false; const now = Date.now(); this.s.at = now; const t = JSON.stringify(this.s); try { localStorage.setItem(KEY, t); this.noLocal = false; } catch { this.noLocal = true; }
    if (!this.ref) return; if (this.busy) { this.more = this.more || !!force; this.dirty = true; return; } if (!force && now - (this.sent || 0) < 20000) { this.dirty = true; return; }
    this.sent = now; this.busy = true; this.kept = false; this.job = this.ref.set({ json: t, at: now }).then(() => { this.miss = 0; this.kept = true; }, (e) => { console.warn('kayıt gönderilemedi', e?.code || e); if ((this.miss = (this.miss || 0) + 1) > 4) this.ref = null; /* a guest may not write here: the phone's own copy is enough */ }).finally(() => { this.busy = false; if (this.more) { this.more = false; this.flush(true); } });
  }
  // writes everything now and waits until it is there: 2 the account has it too, 1 this phone alone, 0 nowhere
  async sure(limit = 9000) {
    const end = Date.now() + limit, wait = (p) => Promise.race([p, new Promise((k) => setTimeout(k, Math.max(0, end - Date.now())))]); if (!this.ref && globalThis.claude?.use) await wait(this.link()); this.flush(true); while (this.busy && Date.now() < end) { await wait(this.job); await null; await null; }
    return this.ref && this.kept && !this.busy ? 2 : this.noLocal ? 0 : 1;
  }
  reset() { const { set, nick, no } = this.s; this.s = FRESH(); Object.assign(this.s, { set, nick, no }); this.dirty = true; this.flush(true); }
}

// Progress of the player: kept on the phone, and in the artifact's own private store when there is one.
const KEY = 'dort-mevsim-avci';
export const FRESH = () => ({
  v: 1, money: 1500, xp: 0, level: 1, points: 0, perks: { lungs: 0, hands: 0, steps: 0, eyes: 0, deal: 0 },
  guns: ['mosin'], gun: 'mosin', scopes: ['pu'], scope: { mosin: 'pu' }, gear: { med: 1, scent: 1 }, use: { supp: true, bipod: true },
  day: 1, dead: {}, kills: {}, best: {}, trophies: [], jobs: [], jobN: 0, stats: { shots: 0, hits: 0, kills: 0, earned: 0, far: 0, played: 0, spooked: 0, races: 0, wins: 0, rival: 0.4, solo: { n: 0, best: 0, bag: 0 } },
  last: { season: 'autumn', time: 'dawn' }, spot: {}, seen: {}, dog: { name: '', coat: 'kahve' }, seed: 7, tips: {}, nick: '', no: 10 + Math.floor(Math.random() * 90),
  set: { quality: 'auto', look: 1, scope: 1, sway: 1, spin: true, sound: 0.9, cam: true, left: false, invert: false, level: 'hard', wide: true, flip: false, turned: 1, film: 1 }
});

// saves from before the game lay on its side: turn them once
const load = (o) => { const s = merge(FRESH(), o); if (!o.set?.turned) { s.set.wide = true; s.set.turned = 1; } if (!o.set?.film) { s.set.cam = true; s.set.film = 1; } delete s.set.slow; return s; };
const merge = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) merge(a[k], b[k]); else if (b[k] !== undefined) a[k] = b[k]; } return a; };

export class Save {
  constructor() { this.s = FRESH(); this.ref = null; this.dirty = false; this.busy = false; this.on = null; try { const t = localStorage.getItem(KEY); if (t) this.s = load(JSON.parse(t)); } catch { this.noLocal = true; } }
  // the account copy wins only when it is further on than the one on this phone
  async link() {
    try {
      const c = globalThis.claude; if (!c?.use) return false; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return false; const id = await user.id(); if (!id) return false;
      const ref = db.doc ? db.doc(`data/users/${id}/save`) : null; if (!ref) return false; const snap = await ref.get(); if (snap.exists) { const d = snap.data(); if (d?.json) { const o = JSON.parse(d.json); if ((o.stats?.earned || 0) + (o.stats?.shots || 0) > (this.s.stats.earned || 0) + (this.s.stats.shots || 0)) { this.s = load(o); this.on && this.on(); } } }
      this.ref = ref; return true;
    } catch (e) { console.warn('kayıt bağlantısı yok', e); return false; }
  }
  touch() { this.dirty = true; }
  flush(force) {
    if (!this.dirty && !force) return; this.dirty = false; const t = JSON.stringify(this.s); try { localStorage.setItem(KEY, t); } catch { this.noLocal = true; }
    if (this.ref && !this.busy) { const now = Date.now(); if (!force && now - (this.sent || 0) < 20000) { this.dirty = true; return; } this.sent = now; this.busy = true; this.ref.set({ json: t, at: now }).then(() => { this.miss = 0; }, (e) => { console.warn('kayıt gönderilemedi', e?.code || e); if ((this.miss = (this.miss || 0) + 1) > 4) this.ref = null; /* a guest may not write here: the phone's own copy is enough */ }).finally(() => { this.busy = false; }); }
  }
  reset() { const { set, nick, no } = this.s; this.s = FRESH(); Object.assign(this.s, { set, nick, no }); this.dirty = true; this.flush(true); }
}

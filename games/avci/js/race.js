// The race: one land and the same animals for everybody, each hunter for themselves, and whoever has earned the most when the time is up wins.
// The phone that leads keeps the clock. Every phone tells its own takings all the time (Party.score), so nothing is lost when a message is.
import { _, U, gems } from './i18n.js';
import { compassName } from './hud.js';

export const LONG = 480; // seconds
const now = () => performance.now(), DONE = 2, AGAIN = 1;

export class Race {
  constructor(co) { this.co = co; this.fresh(0); }
  // k: the number of this start
  fresh(k) { this.k = k; this.part = 0; this.was = -1; this.left = LONG; this.at = now(); this.since = now(); this.money = 0; this.n = 0; this.signs = 0; this.end = 0; this.over = null; this.shown = false; this.sec = 99; this.walk = ''; this.tell(); }
  tell() { this.co.party.score = this.k ? [this.k, this.money, this.n, this.signs] : null; this.co.party.due = true; }
  // nobody moves or shoots before the start, nobody shoots after the end
  get held() { return this.part < 2; }
  get open() { return this.part === 2; }
  // what another hunter has so far
  of(id) { const j = this.co.party.all.get(id)?.j; return j && j[0] === this.k ? { money: j[1], n: j[2], signs: j[3] } : { money: 0, n: 0, signs: 0 }; }
  get rivals() { return this.co.party.mates(); }

  step() {
    const C = this.co, P = C.party, t = now(), d = Math.min(2, (t - this.at) / 1000); this.at = t; if (!this.k || this.shown) return; const L = this.rivals, solo = C.solo;
    if (P.leads) {
      if (solo && !this.part) { this.part = 1; this.left = 5.4; }
      else if (this.part === 0) { const W = L.filter((m) => P.awake(m)), R = W.filter((m) => m.s === 3 && m.j?.[0] === this.k), old = t - this.since; if (R.length && (R.length === L.length || old > 50000)) { this.part = 1; this.left = 5.4; } else if (!R.length && old > 60000) { this.walk = C.nameOf(L[0]?.id) || _('Avcı'); this.part = 3; } } // somebody whose phone sleeps is not waited for without end
      else if (this.part < 3) { this.left -= d; if (this.left <= 0) { this.left = this.part === 1 ? LONG : 0; this.part++; } }
      P.clock = [this.k, this.part, Math.round(this.left * 10)];
    } else {
      const q = P.all.get(P.host)?.q; if (q && q[0] === this.k && q !== this.heard) { this.heard = q; if (q[1] > this.part) { this.part = q[1]; this.left = q[2]; } else if (q[1] === this.part && Math.abs(q[2] - this.left) > 0.9) this.left = q[2]; } if (this.part === 1 || this.part === 2) this.left = Math.max(0, this.left - d);
    }
    if (!L.length && !solo && this.part < 3 && t - this.since > 4000) { this.walk = this.walk || _('Avcı'); this.part = 3; } // nobody is left to race against
    this.words(t);
  }
  // sounds and words at the turns of the race
  words(t) {
    const C = this.co, S = C.app.sound, H = C.hunt, s = Math.ceil(this.left), tick = (r, v = 0.7) => S.play('tick', { vol: v, rate: r });
    if (this.part !== this.was) {
      this.was = this.part; if (this.part === 0) C.say(_('Rakibin bekleniyor…'), 40);
      else if (this.part === 1) { const g = C.first(); C.say(g ? _('İlk sürü: {0}, {1} yönünde, {2} uzakta', _(g.name), compassName(g.yaw), U.m(g.far)) : _('Yarış başlıyor'), 5); }
      else if (this.part === 2) { C.say(_('Başla!'), 1.6); tick(2.2, 1); tick(2.2, 1); }
      else { H.aim = H.bino = false; this.end = t + (this.walk ? 900 : 3600); if (!this.walk) { C.say(_('Süre doldu'), 3.5); tick(0.8, 1); S.play('tick', { vol: 1, rate: 0.6, delay: 0.25 }); } }
    }
    if (s !== this.sec) { this.sec = s; if (this.part === 1 && s < 4) { tick(1.3); C.say(String(s), 1.1); } else if (this.part === 2 && s < 11) tick(1.5, 0.5); else if (this.part === 2 && s === 60) { tick(1.5); C.say(_('Son bir dakika'), 2.6); } }
    if (this.part !== 3) return;
    // rounds on their way still count, and so do the animals that are down but not yet found, or about to fall
    if (!(this.signs & DONE) && t > this.end) { for (const a of H.fauna.list) if ((a.state === 'dead' || a.state === 'dying' || (a.die !== null && a.die < 15)) && a.hits.length && !a.claimed && !C.theirs(a)) H.claim(a, false); this.signs |= DONE; this.tell(); }
    if (this.signs & DONE && !C.app.busy && (t > this.end + 3500 || this.rivals.every((m) => this.of(m.id).signs & DONE))) this.finish();
  }

  // an own animal has been taken, or a rival's
  mine(r) { if (this.part === 2 || (this.part === 3 && !(this.signs & DONE))) { this.money += r.total; this.n++; this.tell(); } }

  finish() {
    if (this.co.solo) { this.alone(); return; }
    this.shown = true; const C = this.co, P = C.party, s = C.app.save.s, L = [{ id: P.me, name: C.name, me: true, money: this.money, n: this.n }, ...this.rivals.map((m) => ({ id: m.id, name: C.nameOf(m.id), ...this.of(m.id) }))].sort((a, b) => b.money - a.money), top = L[0], even = L.length > 1 && L[1].money === top.money, win = !!this.walk || (top.me && !even && top.money > 0), long = LONG - this.left > 120 || !this.walk;
    const prize = win && long && this.money > 0 ? Math.max(1000, Math.round(this.money * 0.25 / 50) * 50) : 0; s.money += prize; s.stats.earned += prize; if (long) { s.stats.races++; if (win) s.stats.wins++; } C.judged(win, even); C.app.save.touch(); C.app.save.flush(true);
    this.over = { L, win, even, prize, walk: this.walk }; C.app.sound.play(win ? 'coin' : 'tick', { vol: 0.8 }); C.app.ended(this);
  }
  // nobody else was there: the own best is what had to be beaten
  alone() {
    this.shown = true; const C = this.co, s = C.app.save.s, B = s.stats.solo, L = [{ id: C.party.me, name: C.name, me: true, money: this.money, n: this.n }], win = this.money > B.best; if (B.best) L.push({ name: _('Rekorun'), money: B.best, n: B.bag }); L.sort((a, b) => b.money - a.money);
    const prize = win ? Math.max(500, Math.round(this.money * 0.25 / 50) * 50) : 0; if (win) { B.best = this.money; B.bag = this.n; } B.n++; s.money += prize; s.stats.earned += prize; C.app.save.touch(); C.app.save.flush(true);
    this.over = { L, win, even: false, prize, walk: '', solo: true }; C.app.sound.play(win ? 'coin' : 'tick', { vol: 0.8 }); C.app.ended(this);
  }
  // both want another one
  rematch() { this.signs |= AGAIN; this.tell(); }
  get wanted() { return !!(this.signs & AGAIN); }
  get ready() { const L = this.rivals; return this.shown && this.wanted && (this.co.solo || L.length > 0) && L.every((m) => this.of(m.id).signs & AGAIN); }

  // for the display in the field
  view() { const L = this.rivals; const best = this.co.app.save.s.stats.solo.best; let b = this.co.solo && best ? { name: _('Rekorun'), money: best } : null; for (const m of L) { const o = this.of(m.id); if (!b || o.money > b.money) b = { name: this.co.nameOf(m.id), money: o.money }; } const s = Math.max(0, Math.ceil(this.part === 2 ? this.left : this.part === 3 ? 0 : LONG)); return { time: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, hot: this.part === 2 && s <= 60, me: gems(this.money), name: b?.name || '', them: b ? gems(b.money) : '', ahead: b ? Math.sign(this.money - b.money) : 0 }; }
}

// Keeps the pictures coming evenly: first the even beat, then as many pictures as the phone can manage, then as many points in each as fit.
// The land is never blurred for it: a phone that would have to do that shows 30 steady, sharp pictures a second instead of 60.
import { LEAST } from './engine.js';

const MOST = { low: 1.5e6, mid: 2.7e6, high: 4.2e6 }, FINE = { low: 1.1e6, mid: 1.6e6, high: 2.2e6 }; // the largest picture; the smallest one that still looks sharp
const FULL = 1000 / 60, HALF = 1000 / 30, BEATS = [1000 / 120, 1000 / 90, FULL, HALF], STEP = 1.24; // STEP: from one size of the picture to the next

// The screen calls for a picture at every beat, but the call is often some milliseconds late, above all while a finger moves over the glass.
// What is drawn must not tremble with it: every picture gets its place on the even beat of the screen.
export class Beat {
  constructor() { this.v = this.idle = this.guess = FULL; this.iv = new Float32Array(40); this.i = 0; this.at = this.last = this.next = 0; }
  stop() { this.at = 0; }
  // every call counts here: the middle one of the last gaps shows how often the calls come. idle: the beat of the screen itself, as it is in the menus, where nothing holds the calls back
  hear(t, menu) {
    const d = t - this.last; this.last = t; if (!(d > 2 && d < 200)) return; this.iv[this.i++ % 40] = d; if (this.i < 40 || this.i % 10) return;
    const m = Float32Array.from(this.iv).sort()[20]; let e = 9, b = FULL; for (const v of BEATS) { const q = Math.abs(Math.log(m / v)); if (q < e) { e = q; b = v; } } if (b === this.guess) { this.v = b; if (menu || b < this.idle) this.idle = b; } this.guess = b;
  }
  // t: when the call came, T: time wanted between two pictures (ms). Gives the time since the last picture, or 0 when this call is not for a picture
  due(t, T) {
    const v = this.v, n = Math.max(1, Math.round(T / v)); if (!this.at || t - this.at > 300 || t < this.at) { this.at = t; this.next = t + n * v; return n * v; }
    let late = t - this.next; if (n > 1 && late < -v * 0.45) return 0;
    if (late > v * 0.7) { const k = Math.floor(late / v + 0.3); this.next += k * v; late -= k * v; } // whole beats are lost: go on from here in step
    const now = this.next + (late < 0 ? late : late * 0.06), dt = now - this.at; this.at = now; this.next = now + n * v; return dt; // a call is never early: follow the earliest ones at once and the late ones hardly at all
  }
}

export class Pace {
  constructor(app) { this.app = app; this.beat = new Beat(); this.half = false; this.lean = false; this.a = this.b = 0; this.top = MOST.mid; this.log = []; this.age = 0; this.fresh(); this.ms = FULL; this.js = 0; this.share = 0; }
  fresh() { this.t = this.n = this.m = this.good = this.was = 0; this.wait = 1.2; this.tried = this.cut = null; this.rise = 6; this.no = 0; this.at60 = this.age + 25; this.stuck = false; }

  get slow() { return this.half || this.beat.idle > 25; } // some phones ask for 30 pictures only, to save power or because they are hot
  get T() { return this.slow ? HALF : FULL; }
  get px() { const t = this.app.engine.rt; return t.width * t.height; }
  get whole() { const E = this.app.engine; return E.w * E.h * E.dpr * E.dpr; }
  get most() { return Math.min(MOST[this.app.engine.qName], this.whole); }
  get fine() { return Math.max(LEAST, Math.min(FINE[this.app.engine.qName], this.whole * 0.72)); } // a small screen needs fewer points
  can(ms) { return this.b > 0 ? (ms - this.a) / this.b : 0; } // points that can be filled in this time, by the measure
  set(px) { const E = this.app.engine; E.scale = Math.max(LEAST, px) / E.q.px; this.app.fit(); }
  go(px, why, share = this.share) { this.set(px); this.wait = 0.5; this.t = this.n = this.m = this.good = this.was = 0; this.log.push([Math.round(this.age), this.half ? 30 : this.slow ? 31 : 60, Math.round(this.px / 1e4), Math.round(share * 100), Math.round(this.beat.v), why]); if (this.log.length > 16) this.log.shift(); this.note(); }
  thin(on) { this.lean = on; this.app.engine.lean = on ? 1 : 0; }

  // draw: one whole frame, under the loading cover. auto: the picture quality may be lowered too
  async measure(draw, auto) {
    const E = this.app.engine, gl = E.r.getContext(), b = new Uint8Array(4), now = () => performance.now(), wait = () => new Promise((k) => setTimeout(k, 0));
    const end = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); // returns only when everything asked for is drawn
    const lot = async (px, n) => { this.set(px); draw(); end(); const t = now(); for (let i = 0; i < n; i++) draw(); end(); const r = (now() - t) / n; await wait(); return r; };
    const once = async () => {
      let t1 = await lot(LEAST, 1); const p1 = this.px; if (t1 > 90) { this.a = t1; this.b = 0; return; }
      for (const t = now(); now() - t < 240;) { draw(); end(); } // a resting graphics chip needs a moment to reach its full speed
      t1 = Math.min(await lot(LEAST, 3), t1); let t2 = await lot(2e6, 3); const p2 = this.px; t1 = Math.min(t1, await lot(LEAST, 3)); t2 = Math.min(t2, await lot(2e6, 3));
      this.b = p2 - p1 > 2e5 ? Math.max(1e-7, (t2 - t1) / (p2 - p1)) : (t1 / p1) * 0.6; this.a = Math.max(0, t1 - this.b * p1);
    };
    await once(); if (auto && E.qName !== 'low' && this.can(24) < LEAST) { E.setQuality('low'); await once(); }
    // a real hunt asks for more than this one picture: begin with some room and climb when all is well
    this.half = this.can(10.5) < this.fine; this.top = this.most; this.thin(false); this.fresh(); this.go(Math.max(LEAST, Math.min(this.top, this.can(this.slow ? 18 : 10.5))), 'olcum', 0);
  }
  // what this phone managed the last time
  recall(auto) { const p = this.app.save.s.pace, E = this.app.engine; if (!p || p.v !== 1 || (p.q !== E.qName && !(auto && p.q === 'low')) || p.w !== Math.round(E.w * E.dpr) || p.h !== Math.round(E.h * E.dpr)) return false; if (p.q !== E.qName) E.setQuality(p.q); Object.assign(this, { half: !!p.half, a: p.a, b: p.b, top: Math.min(this.most, p.top || this.most) }); this.thin(!!p.lean); this.fresh(); this.go(p.px, 'kayit', 0); return true; }
  begin() { this.beat.stop(); this.wait = Math.max(this.wait, 1.2); this.t = this.n = this.m = this.was = 0; }

  // after every picture of a hunt. dt: ms since the last one, js: how long the game itself took for it
  step(dt, js = 0) {
    const s = dt / 1000, lost = Math.max(0, Math.round(dt / FULL) - Math.round(this.T / FULL)); this.age += s; this.ms += (dt - this.ms) * 0.05; this.js += (js - this.js) * 0.03; if (this.wait > 0) { this.wait -= s; return; }
    this.t += s; this.n++; this.m += Math.min(4, lost); if (this.t < 1.5) return;
    const share = this.share = this.m / (this.n + this.m), was = this.was; this.t = this.n = this.m = 0; this.was = share; if ((this.k = (this.k || 0) + 1) % 14 === 0) this.note();
    if (share > 0.12 || (share > 0.045 && was > 0.045)) this.worse(share); else if (share < 0.02) { if (this.tried && this.good >= 1.5) this.tried = null; this.good += 1.5; if (this.good >= this.rise) this.better(); }
  }
  // pictures come late: ask for less
  worse(share) {
    const px = this.px, q = this.tried; this.good = 0;
    if (q) { this.tried = null; if (q.half && !this.half) { this.half = true; this.at60 = this.age + 100 * 4 ** this.no++; } else { this.top = q.px; this.rise = 60; } this.go(q.px, 'geri', share); return; } // the last attempt to do better was too much
    if (!this.slow) { if (px > this.fine * 1.05) this.go(share > 0.25 ? this.fine : Math.max(this.fine, px / STEP), 'kucuk', share); else { this.half = true; this.at60 = this.age + 100 * 4 ** this.no++; this.rise = 8; this.go(px, 'yavas', share); } return; }
    if (this.stuck) { this.wait = 20; return; }
    if (this.cut && this.cut.n > 2 && share > this.cut.share * 0.75) { this.thin(true); this.stuck = true; this.top = Math.max(LEAST, Math.min(this.cut.px, 1.5e6)); this.cut = null; this.rise = 40; this.go(this.top, 'nokta degil', share); return; } // fewer points did not help: something else holds the phone back, so keep them
    if (px > LEAST * 1.05) { this.cut = this.cut || { px, share, n: 0 }; this.cut.n++; this.go(Math.max(LEAST, px / (share > 0.35 ? STEP * STEP : STEP)), 'kucuk', share); } else if (!this.lean) { this.thin(true); this.go(px, 'sade', share); } else this.wait = 20;
  }
  // everything has been on time for a while: ask for a little more
  better() {
    const px = this.px; this.good = 0; this.cut = null; this.rise = Math.max(8, this.rise);
    if (this.half && this.beat.v < 18 && this.no < 3 && this.age > this.at60 && this.js < 9 && this.can(11) > this.fine * 0.8) { this.tried = { half: true, px }; this.half = false; this.go(Math.max(this.fine, Math.min(px, this.can(10.5))), 'dene 60'); }
    else if (px < this.top * 0.96 && px * STEP < this.can(this.slow ? 24 : 12.5) * 1.05) { this.tried = { half: this.half, px }; this.go(Math.min(this.top, px * STEP), 'buyuk'); }
    else { this.rise = Math.min(240, this.rise * 2); if (this.age > 60 && !this.stuck) this.top = Math.min(this.most, this.top * 1.1); }
  }

  // kept in the player's own save: the way to start the next time, and how it went, so that a slow phone can be told from a slow scene
  note() {
    const E = this.app.engine, s = this.app.save.s, r = (x, n = 1) => +(+x || 0).toFixed(n); if (!this.tried) s.pace = { v: 1, q: E.qName, w: Math.round(E.w * E.dpr), h: Math.round(E.h * E.dpr), half: this.half, px: this.px, top: Math.round(this.top), lean: this.lean ? 1 : 0, a: this.a, b: this.b };
    s.perf = { v: 7, q: E.qName, w: E.canvas.width, h: E.canvas.height, dpr: +(globalThis.devicePixelRatio || 1), px: this.px, half: this.half, lean: this.lean ? 1 : 0, ms: r(this.ms), js: r(this.js), late: r(this.share * 100), hz: Math.round(1000 / this.beat.idle), hz2: Math.round(1000 / this.beat.v), a: r(this.a), b: r(this.b * 1e6, 2), log: this.log }; this.app.save.touch();
  }
}

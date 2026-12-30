// Keeps the game smooth without ever blurring it. Under the loading cover the phone draws a few frames at two sizes:
// that tells how many points it can fill in time. A phone that would have to blur the picture for 60 frames a second gets 30 steady, sharp ones.
import { LEAST } from './engine.js';

const MOST = { low: 1.5e6, mid: 2.7e6, high: 4.2e6 }, FINE = { low: 1.1e6, mid: 1.7e6, high: 2.2e6 }; // the largest picture; the smallest one that still looks sharp
const ONE = 13.2, TWO = 26.5; // time for one frame at 60 and at 30 a second, with some left for the browser

export class Pace {
  constructor(app) { this.app = app; this.half = false; this.ms = 16.7; this.js = 0; this.t = 0; this.rest = 0; this.probe = null; this.hop = 15; this.calm = 0; this.top = MOST.mid; }

  get px() { const t = this.app.engine.rt; return t.width * t.height; }
  get most() { return MOST[this.app.engine.qName]; }
  get fine() { const E = this.app.engine; return Math.max(LEAST, Math.min(FINE[E.qName], E.w * E.h * E.dpr * E.dpr * 0.72)); } // a small screen needs fewer points
  set(px) { const E = this.app.engine; E.scale = Math.max(LEAST, px) / E.q.px; this.app.fit(); }
  can(ms) { return this.b > 0 ? (ms - this.a) / this.b : 0; } // points that can be filled in this time, by the measure

  // draw: one whole frame. auto: the picture quality may be lowered too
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
    await once(); if (auto && E.qName !== 'low' && this.can(TWO) < LEAST) { E.setQuality('low'); await once(); }
    const one = this.can(ONE) * 0.9; this.half = !(one >= this.fine); this.top = Math.min(this.most, Math.max(LEAST, this.half ? this.can(TWO) * 0.9 : one)); this.set(this.top);
    this.ms = this.half ? 33.3 : 16.7; this.t = -2500; this.rest = 0; this.probe = null; this.hop = 15; this.calm = 0; this.note(); // the first moments of a hunt are uneven: not counted
  }

  // 30 frames a second from now on, each with twice the time: the picture gets its points back
  slow() { this.half = true; this.ms = 33.3; this.hop = 15; this.rest = 0; this.calm = 0; this.top = Math.min(this.most, Math.max(this.fine, this.can(TWO) * 0.85)); this.set(Math.max(this.px, this.fine)); this.note(); }

  // every frame while hunting: ms since the last one, js: how long the game itself took for it
  step(ms, js = 0) {
    if (ms > 250) return; this.ms += (ms - this.ms) * 0.05; this.js += (js - this.js) * 0.03; this.t += ms; if (this.rest > 0) this.rest -= ms / 1000; if (this.t < 1600) return;
    const goal = this.half ? 33.4 : 16.7, late = this.ms > goal * (this.half ? 1.1 : 1.2), px = this.px; this.t = 0; if ((this.k = (this.k || 0) + 1) % 12 === 0) this.note();
    if (this.probe) { // was the last change worth it?
      const p = this.probe; this.probe = null;
      if (!p.down) { if (late) { this.set(p.px); this.top = p.px; this.rest = 60; } return; }
      if (this.ms < p.ms * 0.93) { this.top = Math.max(LEAST, px); this.hop = 15; return; }
      this.set(p.px); if (this.half) { this.rest = this.hop; this.hop = Math.min(240, this.hop * 2); } else this.slow(); return; // fewer points did not help: something else holds the phone back, so keep them
    }
    if (this.rest > 0) return;
    if (late) {
      this.calm = 0; const least = this.half ? LEAST : this.fine; if (!this.half && this.ms > 29) this.slow(); // every second frame is missed anyway
      else if (px > least * 1.06) { this.probe = { down: true, ms: this.ms, px }; this.set(Math.max(least, px * 0.8)); } else if (!this.half) this.slow(); else this.rest = 30;
    } else if (px < this.top * 0.97) { this.probe = { ms: this.ms, px }; this.set(Math.min(this.top, px * 1.2)); }
    else if (++this.calm > (this.half ? 25 : 60) && this.top < this.most) { this.calm = 0; this.top *= 1.1; } // cooled down: try a little more again
  }

  // kept in the player's own save, so that a slow phone can be told from a slow scene
  note() { const E = this.app.engine; this.app.save.s.perf = { v: 6, q: E.qName, w: E.canvas.width, h: E.canvas.height, dpr: +(globalThis.devicePixelRatio || 1), px: this.px, top: Math.round(this.top), half: this.half, ms: +this.ms.toFixed(1), js: +this.js.toFixed(1), a: +(this.a || 0).toFixed(1), b: +((this.b || 0) * 1e6).toFixed(2) }; this.app.save.touch(); }
}

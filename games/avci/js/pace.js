// Keeps the game smooth without ever blurring it. Under the loading cover the phone draws a few frames at two sizes:
// that tells how many points it can fill in time. A phone too slow for 60 pictures a second gets 30 steady ones, still sharp.
import { LEAST } from './engine.js';

const MOST = { low: 1.35e6, mid: 2.2e6, high: 4.2e6 }, ONE = 13.2, TWO = 26.5; // time for one frame at 60 and at 30 a second, with some left for the browser

export class Pace {
  constructor(app) { this.app = app; this.half = false; this.ms = 16.7; this.t = 0; this.rest = 0; this.probe = null; this.hop = 15; this.top = MOST.mid; }

  get px() { const t = this.app.engine.rt; return t.width * t.height; }
  set(px) { const E = this.app.engine; E.scale = Math.max(LEAST, px) / E.q.px; this.app.fit(); }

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
    const can = (ms) => (ms - this.a) / this.b; await once();
    if (auto && E.qName !== 'low' && can(TWO) < LEAST) { E.setQuality('low'); await once(); }
    const most = MOST[E.qName], one = can(ONE); this.half = !(one >= LEAST); this.top = Math.min(most, Math.max(LEAST, this.half ? can(TWO) : one)); this.set(this.top); this.ms = this.half ? 33.3 : 16.7; this.t = 0; this.rest = 0; this.probe = null; this.hop = 15; this.note();
  }

  // every frame while hunting: ms since the last one
  step(ms) {
    if (ms > 250) return; this.ms += (ms - this.ms) * 0.05; this.t += ms; if (this.rest > 0) this.rest -= ms / 1000; if (this.t < 1600) return;
    const goal = this.half ? 33.4 : 16.7, late = this.ms > goal * 1.2, px = this.px; this.t = 0; if ((this.k = (this.k || 0) + 1) % 12 === 0) this.note();
    if (this.probe) { // was the last change worth it?
      const p = this.probe; this.probe = null;
      if (p.down) { if (this.ms > p.ms * 0.93) { this.set(p.px); this.rest = this.hop; this.hop = Math.min(240, this.hop * 2); } else { this.top = Math.max(LEAST, px); this.hop = 15; } return; } // fewer points did not help: something else holds the phone back, so keep them
      if (late) { this.set(p.px); this.top = p.px; this.rest = 60; } return;
    }
    if (this.rest > 0) return;
    if (late) { this.calm = 0; if (px > LEAST * 1.06) { this.probe = { down: true, ms: this.ms, px }; this.set(px * 0.8); } else if (!this.half && this.ms < 31) { this.half = true; this.ms = 33.3; } else this.rest = 30; }
    else if (px < this.top * 0.97) { this.probe = { ms: this.ms, px }; this.set(Math.min(this.top, px * 1.12)); }
    else if ((this.calm = (this.calm || 0) + 1) > 60 && this.top < MOST[this.app.engine.qName]) { this.calm = 0; this.top *= 1.1; } // cooled down: try a little more again
  }

  // kept in the player's own save, so that a slow phone can be told from a slow scene
  note() { const E = this.app.engine; this.app.save.s.perf = { q: E.qName, w: E.canvas.width, h: E.canvas.height, dpr: +(globalThis.devicePixelRatio || 1), px: this.px, half: this.half, ms: +this.ms.toFixed(1), a: +(this.a || 0).toFixed(1), b: +((this.b || 0) * 1e6).toFixed(2) }; this.app.save.touch(); }
}

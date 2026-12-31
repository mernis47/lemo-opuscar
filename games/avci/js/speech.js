// Speech made small enough for the messages between the phones: Opus (assets/audio/ses.json, see CREDITS), 60 ms at a time.
import { PIECE } from './ear.js';

export class Codec {
  // one for the whole game. A phone that refuses the compiled form gets the same thing in plain JavaScript
  static open(base = '') { return this.job || (this.job = this.load(base).catch((e) => { this.job = null; throw e; })); }
  static async load(base) {
    let M = null, slow = false; try { const r = await fetch(base + 'assets/audio/ses.json'); if (!r.ok) throw new Error(r.status); if (globalThis.__noWasm) throw new Error('wasm'); const s = atob((await r.json()).wasm), d = new Uint8Array(s.length); for (let i = 0; i < d.length; i++) d[i] = s.charCodeAt(i); M = (await WebAssembly.instantiate(d, {})).instance.exports; } catch (e) { console.warn('ses: yedek yol', e?.message || e); M = await import('../lib/ses.js'); slow = true; }
    M._initialize?.(); const r = M.start(20000, slow ? 1 : 5); if (r) throw new Error('codec ' + r); return new Codec(M, slow);
  }
  constructor(M, slow) { this.M = M; this.slow = slow; this.at = { i: M.pcm_in(), o: M.pcm_out(), p: M.packet(), s: M.speech() }; this.view(); }
  view() { const b = this.M.memory.buffer, A = this.at; this.b = b; this.i = new Int16Array(b, A.i, PIECE); this.o = new Int16Array(b, A.o, PIECE); this.p = new Uint8Array(b, A.p, 400); this.s = new Float32Array(b, A.s, 3); }
  // how surely somebody speaks in this piece, 0..1
  hear(x) { if (this.b !== this.M.memory.buffer) this.view(); this.i.set(x); this.M.hear(); const s = this.s; return (s[0] + s[1] + s[2]) / 3; }
  fresh() { this.M.fresh(); }
  encode(x) { this.i.set(x); const n = this.M.encode(); return n > 0 ? this.p.slice(0, n) : null; }
  // who: 0..3; d: the packet, or nothing for one that was lost
  decode(who, d) { if (this.b !== this.M.memory.buffer) this.view(); if (d) this.p.set(d); const n = this.M.decode(who, d ? d.length : 0); return n === PIECE ? this.o : null; }
  forget(who) { this.M.forget(who); }
}

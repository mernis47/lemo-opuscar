// Listens to the microphone on the sound thread, beside the game: brings it to 16 kHz and hands it over in pieces of 60 ms.
// The page itself takes the change of rate (Rate) from here too.
export const RATE = 16000, PIECE = 960;

// from one number of samples a second to another, without a seam between the pieces
export class Rate {
  constructor(from, to) {
    const c = 0.46 * Math.min(from, to) / from, H = this.H = Math.ceil(4 / c), P = 64, W = 2 * H, T = this.T = new Float32Array((P + 1) * W); this.from = from; this.to = to; this.num = 0; this.buf = new Float32Array(W + 8192); this.have = W - 1;
    for (let p = 0; p <= P; p++) { let s = 0; for (let i = 0; i < W; i++) { const x = i - H + 1 - p / P, w = x / H, v = Math.abs(w) >= 1 ? 0 : (Math.abs(x) > 1e-9 ? Math.sin(2 * Math.PI * c * x) / (Math.PI * x) : 2 * c) * (0.42 + 0.5 * Math.cos(Math.PI * w) + 0.08 * Math.cos(2 * Math.PI * w)); T[p * W + i] = v; s += v; } for (let i = 0; i < W; i++) T[p * W + i] /= s; }
  }
  reset() { this.buf.fill(0); this.have = 2 * this.H - 1; this.num = 0; }
  // x: new samples; put(v) is called for every sample that comes out
  push(x, put) {
    const W = 2 * this.H, T = this.T; if (this.have + x.length > this.buf.length) { const b = new Float32Array(this.have + x.length + 4096); b.set(this.buf.subarray(0, this.have)); this.buf = b; } const B = this.buf; B.set(x, this.have); this.have += x.length; let i = 0;
    while (i + W <= this.have) { const f = this.num / this.to * 64, p = f | 0, g = f - p, a = p * W, b = a + W; let s = 0; for (let k = 0; k < W; k++) s += (T[a + k] + (T[b + k] - T[a + k]) * g) * B[i + k]; put(s); this.num += this.from; while (this.num >= this.to) { this.num -= this.to; i++; } }
    i = Math.min(i, this.have); B.copyWithin(0, i, this.have); this.have -= i;
  }
}

// collects samples of any rate into pieces for the codec
export class Cutter {
  constructor(rate, done) { this.r = new Rate(rate, RATE); this.done = done; this.o = new Int16Array(PIECE); this.n = 0; this.put = (v) => { this.o[this.n++] = Math.max(-32768, Math.min(32767, Math.round(v * 32767))); if (this.n === PIECE) { const o = this.o; this.o = new Int16Array(PIECE); this.n = 0; this.done(o); } }; }
  add(x) { this.r.push(x, this.put); }
}

if (globalThis.registerProcessor) registerProcessor('ear', class extends AudioWorkletProcessor {
  constructor() { super(); this.live = true; this.c = new Cutter(sampleRate, (o) => this.port.postMessage(o.buffer, [o.buffer])); this.mix = new Float32Array(128); this.port.onmessage = () => { this.live = false; }; }
  process(I) {
    const L = I[0]; if (L && L.length) { let x = L[0]; if (L.length > 1) { const m = this.mix.length === x.length ? this.mix : (this.mix = new Float32Array(x.length)), y = L[1]; for (let i = 0; i < x.length; i++) m[i] = (x[i] + y[i]) / 2; x = m; } this.c.add(x); } return this.live;
  }
});

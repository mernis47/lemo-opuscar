// Touch: the left thumb walks, the right thumb looks; buttons are ordinary elements above this layer.
// Also mouse and keyboard, for testing on a computer.
const FAR = 124; // points from where the finger came down to the fastest turning

export class Input {
  constructor(layer, stick) {
    this.el = layer; this.stick = stick; this.knob = stick.firstElementChild; this.move = { x: 0, y: 0, run: false }; this.way = []; this.sx = this.sy = this.gx = this.gy = this.asked = 0; this.lag = 16; this.on = false; this.rot = 0; this.k = 1; this.W = innerWidth; this.H = innerHeight; this.vw = innerWidth; this.vh = innerHeight; this.safe = { t: 0, r: 0, b: 0, l: 0 }; this.left = false; this.touch = new Map(); this.keys = {}; this.pinch = 0; this.R = 56; this.spin = true; this.turning = 0; this.lastTap = 0; this.lock = false; this.onTap = null;
    const o = { passive: false }; layer.addEventListener('touchstart', (e) => this.start(e), o); layer.addEventListener('touchmove', (e) => this.mv(e), o); layer.addEventListener('touchend', (e) => this.end(e), o); layer.addEventListener('touchcancel', (e) => this.end(e), o);
    layer.addEventListener('mousedown', (e) => { if (this.on) { this.drag = this.pt(e); } }); addEventListener('mousemove', (e) => { if (this.drag) { const p = this.pt(e); this.addLook(p[0] - this.drag[0], p[1] - this.drag[1], e.timeStamp); this.drag = p; } }); addEventListener('mouseup', () => { this.drag = null; });
    addEventListener('keydown', (e) => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (!e.repeat) { this.keys[e.code] = 1; if (this.on && this.onKey) this.onKey(e.code, true); } }); addEventListener('keyup', (e) => { this.keys[e.code] = 0; if (this.on && this.onKey) this.onKey(e.code, false); }); addEventListener('blur', () => { this.keys = {}; });
  }
  // the game's own screen (vw x vh) may be turned by 90 degrees (rot 1: clockwise, -1: the other way) and drawn larger or smaller (k) on the page (W x H)
  frame(o) { Object.assign(this, o); this.place(); }
  pt(t) { const k = this.k, x = t.clientX / k, y = t.clientY / k; return this.rot > 0 ? [y, this.W / k - x] : this.rot < 0 ? [this.H / k - y, x] : [x, y]; }
  get size() { return [this.vw, this.vh]; }
  // where an element stands on the game's screen: [left, top, right, bottom]
  rect(el) { const r = el.getBoundingClientRect(), a = this.pt({ clientX: r.left, clientY: r.top }), b = this.pt({ clientX: r.right, clientY: r.bottom }); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; }
  // Touches arrive in bunches: none for one picture, three for the next. So the way of the finger is kept with its times,
  // and every picture asks where the finger was a moment ago. That turns the view as evenly as the finger moves.
  addLook(dx, dy, t) {
    const now = performance.now(), W = this.way; if (!(Math.abs(t - now) < 400)) t = now; const l = W[W.length - 1]; if (!l || t - l[0] > 45) W.push([Math.max(t - 14, l ? l[0] : 0), this.sx, this.sy]); // the finger had been resting
    this.sx += dx; this.sy += dy; const q = W[W.length - 1]; if (t <= q[0]) { q[1] = this.sx; q[2] = this.sy; } else W.push([t, this.sx, this.sy]);
  }
  // how far the finger went since the last question. now: the time this picture stands for
  turned(now, out) {
    const W = this.way, n = W.length; out[0] = out[1] = 0; if (!n) return out; const age = now - W[n - 1][0]; this.lag = age < 45 && age + 1 > this.lag ? Math.min(34, age + 1) : Math.max(6, this.lag - 0.12); // as far back as the newest touch is old
    const t = this.asked = Math.max(this.asked, now - this.lag); while (W.length > 1 && W[1][0] <= t) W.shift(); const a = W[0], b = W[1]; let x = a[1], y = a[2]; if (b && t > a[0]) { const f = (t - a[0]) / (b[0] - a[0]); x += (b[1] - x) * f; y += (b[2] - y) * f; } else if (!b && t < a[0]) return out;
    out[0] = x - this.gx; out[1] = y - this.gy; this.gx = x; this.gy = y; return out;
  }
  // A finger that has gone to the side and stays there goes on turning the view until it is lifted: the farther from where it came down, the faster.
  // from: points it may move for taking aim before that begins. Gives -1..1
  held(dt, from) {
    let goal = 0; if (this.on && this.spin) { let q = null, n = 0; for (const t of this.touch.values()) if (t.kind === 'look') { q = t; n++; } if (n === 1) { const x = q.p[0] - q.o[0], u = Math.min(1, (Math.abs(x) - from) / (FAR - from)); if (u > 0 && Math.abs(x) > Math.abs(q.p[1] - q.o[1]) * 0.6) goal = Math.sign(x) * u ** 1.3; } }
    this.turning += (goal - this.turning) * (1 - Math.exp(-dt * (goal ? 10 : 26))); if (!goal && Math.abs(this.turning) < 0.01) this.turning = 0; return this.turning;
  }
  still() { this.turning = 0; this.way.length = 0; this.gx = this.sx; this.gy = this.sy; this.asked = 0; }
  start(e) {
    if (!this.on) return; e.preventDefault(); this.hit = 1; const w = this.vw;
    for (const t of e.changedTouches) {
      const p = this.pt(t), side = this.left ? p[0] > w * 0.55 : p[0] < w * 0.45;
      if (side && ![...this.touch.values()].some((q) => q.kind === 'move')) { this.touch.set(t.identifier, { kind: 'move', o: p, p }); this.home(p); this.stick.hidden = false; }
      else this.touch.set(t.identifier, { kind: 'look', o: p, p, t: performance.now(), far: 0 });
    }
  }
  mv(e) {
    if (!this.on) return; e.preventDefault();
    for (const t of e.changedTouches) { const q = this.touch.get(t.identifier); if (!q) continue; const p = this.pt(t);
      if (q.kind === 'move') { let dx = p[0] - q.o[0], dy = p[1] - q.o[1]; const d = Math.hypot(dx, dy), R = this.R; if (d > R * 1.5) { q.o = [q.o[0] + dx * (1 - (R * 1.5) / d), q.o[1] + dy * (1 - (R * 1.5) / d)]; this.home(q.o); dx = p[0] - q.o[0]; dy = p[1] - q.o[1]; } const k = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx), dead = k < 0.14 ? 0 : (k - 0.14) / 0.86; this.move.x = Math.cos(a) * dead; this.move.y = -Math.sin(a) * dead; const on = this.move.run; this.move.run = d > R * (on ? 1.08 : 1.22) && -dy > Math.abs(dx) * (on ? 0.5 : 0.7); this.knob.style.transform = `translate(${Math.cos(a) * k * R}px,${Math.sin(a) * k * R}px)`; this.stick.classList.toggle('run', this.move.run); }
      else { const dx = p[0] - q.p[0], dy = p[1] - q.p[1]; q.far += Math.hypot(dx, dy); const looks = [...this.touch.values()].filter((s) => s.kind === 'look'); if (looks.length === 2) { const o = looks.find((s) => s !== q), d0 = Math.hypot(q.p[0] - o.p[0], q.p[1] - o.p[1]), d1 = Math.hypot(p[0] - o.p[0], p[1] - o.p[1]); this.pinch += (d1 - d0) / 120; } else { this.addLook(dx, dy, e.timeStamp); const X = p[0] - q.o[0], Y = p[1] - q.o[1]; q.o = [Math.abs(X) > FAR ? p[0] - Math.sign(X) * FAR : q.o[0], Math.abs(Y) > 60 ? p[1] - Math.sign(Y) * 60 : q.o[1]]; /* coming back a little is enough to stop it */ } }
      q.p = p; }
  }
  end(e) { if (e.cancelable) e.preventDefault(); for (const t of e.changedTouches) { const q = this.touch.get(t.identifier); if (!q) continue; this.touch.delete(t.identifier); if (q.kind === 'move') this.rest(); else if (this.on && q.far < 10 && performance.now() - q.t < 260 && this.onTap) this.onTap(q.p); } }
  home(p) { this.stick.style.left = p[0] + 'px'; this.stick.style.top = p[1] + 'px'; }
  rest() { this.move.x = this.move.y = 0; this.move.run = false; this.knob.style.transform = ''; this.stick.classList.remove('run'); this.place(); }
  place() { const s = this.safe; this.home([this.left ? this.vw - s.r - 92 : s.l + 92, this.vh - s.b - 112]); }
  clear() { this.touch.clear(); this.still(); this.pinch = 0; this.drag = null; this.keys = {}; this.rest(); }
  // walking from the thumb or the keys
  get walk() { const k = this.keys, x = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), y = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0); if (x || y) return { x, y, run: !!k.ShiftLeft }; return this.move; }
}

// Lists and sliders while the page is turned by 90 degrees: they follow the finger here,
// because a phone's own scrolling may take the wrong direction there.
export function turnedLists(root, inp) {
  let s = null, run = 0; const o = { passive: false };
  const slide = (el, p) => { const [a, , b] = inp.rect(el), min = +el.min, max = +el.max, st = +el.step || 1, half = 13; let f = Math.max(0, Math.min(1, (p[0] - a - half) / Math.max(1, b - a - half * 2))); if (getComputedStyle(el).direction === 'rtl') f = 1 - f; const v = Math.round((min + (max - min) * f - min) / st) * st + min; if (+el.value !== v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } };
  const glide = (el, v) => { let t = performance.now(); const go = (n) => { const dt = Math.min(40, n - t), y = el.scrollTop; t = n; el.scrollTop = y - v * dt; v *= Math.exp(-dt * 0.0021); run = Math.abs(v) > 0.02 && el.scrollTop !== y && el.isConnected ? requestAnimationFrame(go) : 0; }; run = requestAnimationFrame(go); };
  root.addEventListener('touchstart', (e) => {
    const was = run; cancelAnimationFrame(run); run = 0; s = null; if (!inp.rot || e.touches.length > 1) return; const r = e.target.closest('input[type=range]'), l = e.target.closest('.scroll'); if (!r && !l) return; const p = inp.pt(e.touches[0]);
    s = { r, l, p, y0: p[1], v: 0, t: e.timeStamp, go: false, was }; if (r) { e.preventDefault(); slide(r, p); }
  }, o);
  root.addEventListener('touchmove', (e) => {
    if (!s) return; e.preventDefault(); const p = inp.pt(e.touches[0]); if (s.r) { slide(s.r, p); return; }
    if (!s.go && Math.abs(p[1] - s.y0) > 7) { s.go = true; s.p = p; } if (!s.go) return; const d = p[1] - s.p[1], dt = Math.max(1, e.timeStamp - s.t); s.l.scrollTop -= d; s.v += (d / dt - s.v) * Math.min(1, dt / 45); s.t = e.timeStamp; s.p = p;
  }, o);
  const end = (e) => { if (!s) return; const q = s; s = null; if (q.r) return; if (q.go) { if (e.cancelable) e.preventDefault(); if (e.timeStamp - q.t < 70 && Math.abs(q.v) > 0.08) glide(q.l, q.v); } else if (q.was && e.cancelable) e.preventDefault(); };
  root.addEventListener('touchend', end, o); root.addEventListener('touchcancel', end, o);
}

// Touch: the left thumb walks, the right thumb looks; buttons are ordinary elements above this layer.
// Also mouse and keyboard, for testing on a computer.
export class Input {
  constructor(layer, stick) {
    this.el = layer; this.stick = stick; this.knob = stick.firstElementChild; this.move = { x: 0, y: 0, run: false }; this.look = [0, 0]; this.on = false; this.rot = false; this.left = false; this.touch = new Map(); this.keys = {}; this.pinch = 0; this.R = 56; this.lastTap = 0; this.lock = false; this.onTap = null;
    const o = { passive: false }; layer.addEventListener('touchstart', (e) => this.start(e), o); layer.addEventListener('touchmove', (e) => this.mv(e), o); layer.addEventListener('touchend', (e) => this.end(e), o); layer.addEventListener('touchcancel', (e) => this.end(e), o);
    layer.addEventListener('mousedown', (e) => { if (this.on) { this.drag = [e.clientX, e.clientY]; } }); addEventListener('mousemove', (e) => { if (this.drag) { this.addLook(e.clientX - this.drag[0], e.clientY - this.drag[1]); this.drag = [e.clientX, e.clientY]; } }); addEventListener('mouseup', () => { this.drag = null; });
    addEventListener('keydown', (e) => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (!e.repeat) { this.keys[e.code] = 1; if (this.on && this.onKey) this.onKey(e.code, true); } }); addEventListener('keyup', (e) => { this.keys[e.code] = 0; if (this.on && this.onKey) this.onKey(e.code, false); }); addEventListener('blur', () => { this.keys = {}; });
  }
  // the page may be turned by 90 degrees: turn the finger's place with it
  pt(t) { return this.rot ? [t.clientY, innerWidth - t.clientX] : [t.clientX, t.clientY]; }
  get size() { return this.rot ? [innerHeight, innerWidth] : [innerWidth, innerHeight]; }
  addLook(dx, dy) { if (this.rot && this.drag) { const q = dx; dx = dy; dy = -q; } this.look[0] += dx; this.look[1] += dy; }
  start(e) {
    if (!this.on) return; e.preventDefault(); this.hit = 1; const [w, h] = this.size;
    for (const t of e.changedTouches) {
      const p = this.pt(t), side = this.left ? p[0] > w * 0.55 : p[0] < w * 0.45;
      if (side && ![...this.touch.values()].some((q) => q.kind === 'move')) { this.touch.set(t.identifier, { kind: 'move', o: p, p }); this.home(p); this.stick.hidden = false; void h; }
      else this.touch.set(t.identifier, { kind: 'look', o: p, p, t: performance.now(), far: 0 });
    }
  }
  mv(e) {
    if (!this.on) return; e.preventDefault();
    for (const t of e.changedTouches) { const q = this.touch.get(t.identifier); if (!q) continue; const p = this.pt(t);
      if (q.kind === 'move') { let dx = p[0] - q.o[0], dy = p[1] - q.o[1]; const d = Math.hypot(dx, dy), R = this.R; if (d > R * 1.5) { q.o = [q.o[0] + dx * (1 - (R * 1.5) / d), q.o[1] + dy * (1 - (R * 1.5) / d)]; this.home(q.o); dx = p[0] - q.o[0]; dy = p[1] - q.o[1]; } const k = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx), dead = k < 0.14 ? 0 : (k - 0.14) / 0.86; this.move.x = Math.cos(a) * dead; this.move.y = -Math.sin(a) * dead; this.move.run = d > R * 1.22 && -dy > Math.abs(dx) * 0.7; this.knob.style.transform = `translate(${Math.cos(a) * k * R}px,${Math.sin(a) * k * R}px)`; this.stick.classList.toggle('run', this.move.run); }
      else { const dx = p[0] - q.p[0], dy = p[1] - q.p[1]; q.far += Math.hypot(dx, dy); const looks = [...this.touch.values()].filter((s) => s.kind === 'look'); if (looks.length === 2) { const o = looks.find((s) => s !== q), d0 = Math.hypot(q.p[0] - o.p[0], q.p[1] - o.p[1]), d1 = Math.hypot(p[0] - o.p[0], p[1] - o.p[1]); this.pinch += (d1 - d0) / 120; } else this.addLook(dx, dy); }
      q.p = p; }
  }
  end(e) { if (e.cancelable) e.preventDefault(); for (const t of e.changedTouches) { const q = this.touch.get(t.identifier); if (!q) continue; this.touch.delete(t.identifier); if (q.kind === 'move') this.rest(); else if (this.on && q.far < 10 && performance.now() - q.t < 260 && this.onTap) this.onTap(q.p); } }
  home(p) { this.stick.style.left = p[0] + 'px'; this.stick.style.top = p[1] + 'px'; }
  rest() { this.move.x = this.move.y = 0; this.move.run = false; this.knob.style.transform = ''; this.stick.classList.remove('run'); this.place(); }
  place() { const [w, h] = this.size, x = this.w ? this.w : 96; this.home([this.left ? w - x : x, h - 118]); }
  clear() { this.touch.clear(); this.look[0] = this.look[1] = 0; this.pinch = 0; this.drag = null; this.keys = {}; this.rest(); }
  // walking from the thumb or the keys
  get walk() { const k = this.keys, x = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), y = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0); if (x || y) return { x, y, run: !!k.ShiftLeft }; return this.move; }
}

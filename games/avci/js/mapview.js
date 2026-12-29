// The map: relief of the land around the hunter, with marked game, blood, and a spot to go to.
import { icon } from './icons.js';
import { _, U, dir, n0 } from './i18n.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x);

export class MapView {
  constructor(root, app) { this.root = root; this.app = app; this.el = null; }
  get open() { return !!this.el; }

  show() {
    const H = this.app.hunt, P = H.pl; this.hide(); const d = this.el = document.createElement('div'); d.id = 'mapv'; d.dir = dir(); d.innerHTML = `<canvas></canvas><div class="top"><h2>${_('Harita')}</h2><button class="sq" data-m="close" aria-label="${_('Haritayı kapat')}">${icon('close')}</button></div><div class="ask"><p>${_('Gitmek istediğin yere dokun.')}</p></div>`; this.root.append(d); this.cv = d.querySelector('canvas'); this.ask = d.querySelector('.ask'); this.c = this.cv.getContext('2d'); this.span = 6000; this.cx = P.x; this.cz = P.z; this.goal = null; this.pic = null; this.size(); this.paint(true); this.draw();
    d.querySelector('[data-m=close]').addEventListener('click', () => this.app.resume()); this.ask.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b) return; if (b.dataset.m === 'go') this.go(); else if (b.dataset.m === 'flag') { H.flag = { x: this.goal.x, z: this.goal.z }; this.app.resume(); } });
    // one finger moves, two fingers zoom, a tap picks a place
    const T = new Map(); let far = 0; const pt = (t) => this.app.input.pt(t); this.cv.addEventListener('touchstart', (e) => { e.preventDefault(); for (const t of e.changedTouches) T.set(t.identifier, pt(t)); far = T.size > 1 ? 99 : 0; }, { passive: false });
    this.cv.addEventListener('touchmove', (e) => { e.preventDefault(); const L = [...T.keys()]; for (const t of e.changedTouches) { const p = pt(t), o = T.get(t.identifier); if (!o) continue; if (T.size === 1) { far += Math.hypot(p[0] - o[0], p[1] - o[1]); if (far > 7) this.move(p[0] - o[0], p[1] - o[1]); } else { const q = T.get(L.find((k) => k !== t.identifier)), a = Math.hypot(o[0] - q[0], o[1] - q[1]), b = Math.hypot(p[0] - q[0], p[1] - q[1]); this.span = cl(this.span * (a / Math.max(20, b)), 1500, 12000); this.later(); } T.set(t.identifier, p); } this.draw(); }, { passive: false });
    const end = (e) => { e.preventDefault(); for (const t of e.changedTouches) { const p = T.get(t.identifier); T.delete(t.identifier); if (p && far < 8 && !T.size && e.type === 'touchend') this.pick(p); } }; this.cv.addEventListener('touchend', end, { passive: false }); this.cv.addEventListener('touchcancel', end, { passive: false });
    let m = null; this.cv.addEventListener('mousedown', (e) => { m = pt(e); far = 0; }); this.cv.addEventListener('mousemove', (e) => { if (!m) return; const p = pt(e); far += Math.hypot(p[0] - m[0], p[1] - m[1]); this.move(p[0] - m[0], p[1] - m[1]); m = p; this.draw(); }); this.cv.addEventListener('mouseup', (e) => { if (m && far < 5) this.pick(pt(e)); m = null; });
  }
  hide() { this.dead = (this.dead || 0) + 1; this.el?.remove(); this.el = null; }
  size() { const [w, h] = this.app.input.size, k = Math.min(2.5, (devicePixelRatio || 1) * this.app.k); this.w = w; this.h = h; this.k = k; this.cv.width = w * k; this.cv.height = h * k; }
  // north (-z) up, east (+x) right
  get per() { return this.span / Math.max(this.w, this.h); }
  sx(x) { return this.w / 2 + (x - this.cx) / this.per; } sy(z) { return this.h / 2 + (z - this.cz) / this.per; }
  move(dx, dy) { this.cx -= dx * this.per; this.cz -= dy * this.per; this.later(); }
  later() { clearTimeout(this.lt); this.lt = setTimeout(() => { if (this.el) this.paint(); }, 160); }

  // the relief is made in slices so the phone stays quick: first a rough one, then a sharp one in its place
  paint(rough) {
    const me = (this.job = (this.job || 0) + 1), run = this.dead, L = this.app.hunt.world.land, S = this.app.hunt.world.S, span = this.span * 1.3, n = rough ? 150 : this.w > this.h ? 460 : 360, nx = Math.round(n * Math.min(1, this.w / this.h) * 1.08) + 8, nz = Math.round(n * Math.min(1, this.h / this.w) * 1.08) + 8, step = span / n, x0 = this.cx - (nx * step) / 2, z0 = this.cz - (nz * step) / 2, im = document.createElement('canvas'); im.width = nx; im.height = nz; const c = im.getContext('2d'), D = c.createImageData(nx, nz), row = new Float32Array(nx + 1); let prev = new Float32Array(nx + 1); for (let i = 0; i <= nx; i++) prev[i] = L.height(x0 + i * step, z0 - step); let j = 0; const snow = S.snow, G = snow ? [214, 221, 224] : S.id === 'autumn' ? [176, 152, 98] : S.id === 'summer' ? [160, 163, 100] : [136, 162, 92], F = snow ? [122, 139, 140] : S.id === 'autumn' ? [148, 104, 56] : S.id === 'summer' ? [74, 98, 56] : [80, 112, 62];
    const go = () => {
      if (me !== this.job || run !== this.dead) return; const t0 = performance.now(); while (j < nz && performance.now() - t0 < 9) {
        const z = z0 + j * step; for (let i = 0; i <= nx; i++) row[i] = L.height(x0 + i * step, z); for (let i = 0; i < nx; i++) { const h = row[i], gx = (row[i + 1] - h) / step, gz = (h - prev[i]) / step, sl = Math.hypot(gx, gz), li = cl(0.86 + (gx * 0.9 + gz * 0.9) * -1.15, 0.42, 1.32), k = (j * nx + i) * 4; let r, g, b; if (h < 0) { const q = cl(-h / 14, 0, 1); r = snow ? 178 - q * 40 : 86 - q * 34; g = snow ? 200 - q * 34 : 124 - q * 36; b = snow ? 212 - q * 30 : 138 - q * 30; } else { const f = L.forest(x0 + i * step, z, h, sl), rock = cl((sl - 0.55) * 2.4, 0, 1), up = cl((h - S.snowLine) / 60, 0, 1); r = G[0] + (F[0] - G[0]) * f; g = G[1] + (F[1] - G[1]) * f; b = G[2] + (F[2] - G[2]) * f; r += (146 - r) * rock; g += (141 - g) * rock; b += (130 - b) * rock; r += (232 - r) * up; g += (236 - g) * up; b += (240 - b) * up; r *= li; g *= li; b *= li; if (Math.floor(h / 40) !== Math.floor(row[i + 1] / 40) || Math.floor(h / 40) !== Math.floor(prev[i] / 40)) { r *= 0.86; g *= 0.85; b *= 0.84; } } D.data[k] = r; D.data[k + 1] = g; D.data[k + 2] = b; D.data[k + 3] = 255; } prev.set(row); j++; }
      if (j < nz) setTimeout(go, 0); else { c.putImageData(D, 0, 0); this.pic = { im, x0, z0, w: nx * step, h: nz * step }; this.draw(); if (rough) this.paint(); }
    }; go();
  }

  draw() {
    if (!this.el) return; const c = this.c, k = this.k, H = this.app.hunt, P = H.pl; c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#1b2219'; c.fillRect(0, 0, this.w, this.h); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; const p = this.pic; if (p) c.drawImage(p.im, this.sx(p.x0), this.sy(p.z0), p.w / this.per, p.h / this.per);
    // kilometre grid
    c.strokeStyle = 'rgba(16,22,14,.20)'; c.lineWidth = 1; for (let x = Math.ceil((this.cx - this.w / 2 * this.per) / 1000) * 1000; x < this.cx + this.w / 2 * this.per; x += 1000) { c.beginPath(); c.moveTo(this.sx(x), 0); c.lineTo(this.sx(x), this.h); c.stroke(); } for (let z = Math.ceil((this.cz - this.h / 2 * this.per) / 1000) * 1000; z < this.cz + this.h / 2 * this.per; z += 1000) { c.beginPath(); c.moveTo(0, this.sy(z)); c.lineTo(this.w, this.sy(z)); c.stroke(); }
    const dot = (x, z, r, f, s) => { c.beginPath(); c.arc(this.sx(x), this.sy(z), r, 0, 7); c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = 2; c.stroke(); } }; for (const b of H.fx.blood) dot(b.x, b.z, 2.6, '#b3180c'); const names = new Set(); for (const a of H.tagged) { dot(a.x, a.z, 6, '#ff8a2a', '#1a130a'); const g = a.sp.id + Math.round(a.x / 120) + Math.round(a.z / 120); if (names.has(g)) continue; names.add(g); c.font = '700 15px BC, sans-serif'; c.textAlign = 'center'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(12,16,11,.85)'; const nm = _(a.sp.name); c.strokeText(nm, this.sx(a.x), this.sy(a.z) - 11); c.fillStyle = '#fff'; c.fillText(nm, this.sx(a.x), this.sy(a.z) - 11); }
    const word = (t, x, y, col = '#fff') => { c.font = '700 15px BC, sans-serif'; c.textAlign = 'center'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(12,16,11,.85)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }; if (H.co) for (const q of H.co.places()) { if (q.k === 'mate') { const X = this.sx(q.x), Y = this.sy(q.z); c.save(); c.translate(X, Y); c.rotate(-q.yaw); c.beginPath(); c.moveTo(0, 13); c.lineTo(8.500, -9); c.lineTo(0, -4.500); c.lineTo(-8.500, -9); c.closePath(); c.fillStyle = q.c; c.strokeStyle = '#1a130a'; c.lineWidth = 2.5; c.stroke(); c.fill(); c.restore(); } else dot(q.x, q.z, q.k === 'goal' ? 8 : 6, q.c, '#11170f'); word(q.text, this.sx(q.x), this.sy(q.z) - 15, q.c); }
    // the hunter, the way they face, and where their scent goes
    const X = this.sx(P.x), Y = this.sy(P.z), w = H.world.weather, wa = Math.atan2(w.wz, w.wx), len = 420 / this.per; const gr = c.createRadialGradient(X, Y, 4, X, Y, len); gr.addColorStop(0, 'rgba(120,200,235,.55)'); gr.addColorStop(1, 'rgba(120,200,235,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(X, Y); c.arc(X, Y, len, wa - 0.42, wa + 0.42); c.fill(); c.save(); c.translate(X, Y); c.rotate(-P.yaw); c.beginPath(); c.moveTo(0, 13); c.lineTo(8.500, -9); c.lineTo(0, -4.500); c.lineTo(-8.500, -9); c.closePath(); c.fillStyle = '#fff'; c.strokeStyle = '#11170f'; c.lineWidth = 2.5; c.stroke(); c.fill(); c.restore();
    if (H.flag) dot(H.flag.x, H.flag.z, 6, '#8fd0ea', '#11170f'); if (this.goal) { dot(this.goal.x, this.goal.z, 9, 'rgba(255,111,34,.35)', '#ff6f22'); dot(this.goal.x, this.goal.z, 3, '#ff6f22'); }
    // scale
    const m = [100, 200, 500, 1000, 2000].find((v) => v / this.per > 54) || 2000, e = this.app.input.safe; c.fillStyle = '#fff'; c.font = '700 14px BC, sans-serif'; c.textAlign = 'left'; const bx = 18 + e.l, by = e.t + (this.w > this.h ? 86 : 108); c.strokeStyle = 'rgba(12,16,11,.8)'; c.lineWidth = 5; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + m / this.per, by); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(12,16,11,.8)'; const t = m >= 1000 ? _('{0} km', m / 1000) : U.m(m); c.strokeText(t, bx, by - 7); c.fillText(t, bx, by - 7);
  }

  pick(p) {
    const x = this.cx + (p[0] - this.w / 2) * this.per, z = this.cz + (p[1] - this.h / 2) * this.per, H = this.app.hunt, L = H.world.land, y = L.height(x, z), d = Math.hypot(x - H.pl.x, z - H.pl.z), sl = Math.hypot(L.height(x + 4, z) - y, L.height(x, z + 4) - y) / 4, why = y < -0.4 ? _('Burası su.') : sl > 1.1 ? _('Burası çok dik.') : H.alarmed ? _('Yakındaki hayvanlar tetikteyken yola çıkılmaz.') : ''; this.goal = { x, z }; const km = d < 950 ? U.m(Math.round(d / 10) * 10) : U.km(d / 1000); this.ask.innerHTML = `<p>${_('{0} uzakta.', km)} ${why || _('Yol yaklaşık {0} dakika sürer.', n0(Math.max(5, Math.round(d / 3500 * 60 / 5) * 5)))}</p><div class="acts"><button class="btn alt" data-m="flag">${_('İşaretle')}</button><button class="btn" data-m="go" ${why ? 'disabled' : ''}>${_('Oraya git')}</button></div>`; this.draw();
  }
  go() { const g = this.goal, P = this.app.hunt.pl; if (g) this.app.travel(g.x, g.z, Math.atan2(g.x - P.x, g.z - P.z)); }
}

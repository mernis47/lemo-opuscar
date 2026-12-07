// Schattenchronik Stickman-Short library (Canvas2D, 1080x1920, free: no image generation).
// Illustrated flat scenery with dark outlines + stick figures with round white heads.
export const W = 1080, H = 1920;
export const FONT = '"Inter Display","Inter",sans-serif';
export const INK = '#1d1a1a';
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = v => { v = cl(v); return v * v * (3 - 2 * v); };
export const eo = v => 1 - Math.pow(1 - cl(v), 3);
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => cl((t - a) / (b - a));
export const pop = (s, k = 7, w = 13) => s <= 0 ? 0 : 1 - Math.exp(-k * s) * Math.cos(w * s);
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function shade(hex, k) { // k<0 darker, k>0 lighter
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
// filled + outlined path helper
export function shape(x, fill, draw, lw = 5, stroke = INK) { x.beginPath(); draw(); if (fill) { x.fillStyle = fill; x.fill(); } if (lw) { x.lineWidth = lw; x.strokeStyle = stroke; x.lineJoin = 'round'; x.stroke(); } }
export function rr(x, X, Y, w, h, r) { x.beginPath(); x.roundRect(X, Y, w, h, r); }
export function box(x, X, Y, w, h, fill, lw = 5, r = 6) { rr(x, X, Y, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (lw) { x.lineWidth = lw; x.strokeStyle = INK; x.stroke(); } }

// ---------- scenery ----------
export function room(x, { wall = '#e9dcc0', floor = '#b98a5a', horizon = 1150, win = true, sky = 'day', frame = true, lamp = false, seed = 1 } = {}) {
  const g = x.createLinearGradient(0, 0, 0, horizon); g.addColorStop(0, shade(wall, -0.12)); g.addColorStop(1, wall);
  x.fillStyle = g; x.fillRect(-400, -400, W + 800, horizon + 400);
  // skirting
  x.fillStyle = shade(wall, -0.35); x.fillRect(-400, horizon - 26, W + 800, 26);
  // floor planks
  const fg = x.createLinearGradient(0, horizon, 0, H); fg.addColorStop(0, shade(floor, -0.15)); fg.addColorStop(1, shade(floor, 0.08));
  x.fillStyle = fg; x.fillRect(-400, horizon, W + 800, H - horizon + 400);
  x.strokeStyle = shade(floor, -0.3); x.lineWidth = 3;
  for (let i = -8; i <= 16; i++) { x.beginPath(); x.moveTo(W / 2 + (i - 4) * 60, horizon); x.lineTo(W / 2 + (i - 4) * 260, H + 300); x.stroke(); }
  for (let k = 1; k < 8; k++) { const y = horizon + Math.pow(k / 8, 1.6) * (H - horizon + 300); x.beginPath(); x.moveTo(-400, y); x.lineTo(W + 400, y); x.globalAlpha = 0.35; x.stroke(); x.globalAlpha = 1; }
  x.fillStyle = INK; x.fillRect(-400, horizon - 3, W + 800, 4);
  if (win) window_(x, 90, 330, 360, 470, sky);
  if (frame) { box(x, 610, 420, 300, 210, '#6b4a2b', 6, 4); const fg2 = x.createLinearGradient(0, 440, 0, 610); fg2.addColorStop(0, '#9fc7e0'); fg2.addColorStop(1, '#d9e8c0'); box(x, 630, 440, 260, 170, fg2, 3, 2);
    shape(x, '#6f9a5c', () => { x.moveTo(630, 610); x.lineTo(700, 520); x.lineTo(760, 580); x.lineTo(820, 500); x.lineTo(890, 610); x.closePath(); }, 3); }
  if (lamp) { x.strokeStyle = INK; x.lineWidth = 5; x.beginPath(); x.moveTo(980, 0); x.lineTo(980, 150); x.stroke();
    shape(x, '#3b3b3b', () => { x.moveTo(920, 220); x.lineTo(1040, 220); x.lineTo(1010, 150); x.lineTo(950, 150); x.closePath(); }, 5);
    const lg = x.createRadialGradient(980, 260, 10, 980, 400, 520); lg.addColorStop(0, 'rgba(255,220,140,.45)'); lg.addColorStop(1, 'rgba(255,220,140,0)'); x.fillStyle = lg; x.fillRect(400, 200, 1100, 900); }
}
export function window_(x, X, Y, w, h, sky = 'day') {
  const g = x.createLinearGradient(0, Y, 0, Y + h);
  if (sky === 'night') { g.addColorStop(0, '#1d2a4a'); g.addColorStop(1, '#d1764a'); } else { g.addColorStop(0, '#8cc4ec'); g.addColorStop(1, '#dff0fb'); }
  box(x, X - 16, Y - 16, w + 32, h + 32, '#f4efe4', 6, 4); box(x, X, Y, w, h, g, 4, 2);
  // city silhouette
  x.fillStyle = sky === 'night' ? '#141a2c' : '#b7c9d6'; let cx = X; const R = rng(5);
  while (cx < X + w) { const bw = 40 + R() * 60, bh = 60 + R() * 160; x.fillRect(cx, Y + h - bh, Math.min(bw, X + w - cx), bh); cx += bw + 6; }
  x.strokeStyle = '#f4efe4'; x.lineWidth = 10; x.beginPath(); x.moveTo(X + w / 2, Y); x.lineTo(X + w / 2, Y + h); x.moveTo(X, Y + h / 2); x.lineTo(X + w, Y + h / 2); x.stroke();
  // curtain
  shape(x, '#c9584a', () => { x.moveTo(X - 40, Y - 30); x.quadraticCurveTo(X + 10, Y + h / 2, X - 30, Y + h + 40); x.lineTo(X - 70, Y + h + 40); x.lineTo(X - 70, Y - 30); x.closePath(); }, 4);
}
export function vignette(x, k = 0.45) { const g = x.createRadialGradient(W / 2, H * 0.42, H * 0.25, W / 2, H * 0.45, H * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(20,10,0,${k})`); x.fillStyle = g; x.fillRect(0, 0, W, H); }

// ---------- stick figure ----------
// feet at (X,Y), s scale (1 -> ~560px tall). opts: shirt, skirt, hair ('short'|'bob'|'none'|'cap'), hairCol, mood, la/ra: [shoulder, elbow] radians (0 = down, + = outward/up), ll/rl leg spread, look (-1..1), squash, tear(t)
export function stick(x, X, Y, s = 1, o = {}) {
  const mood = o.mood || 'smile', sh = o.shirt || '#e8743b';
  x.save(); x.translate(X, Y); x.scale(s * (o.flip ? -1 : 1), s * (o.squash || 1));
  const LW = 9;
  // shadow
  x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.ellipse(0, 4, 95, 18, 0, 0, 7); x.fill();
  const hip = [0, -200], neck = [0, -380], sw = 30;
  x.strokeStyle = INK; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = LW;
  // legs
  const leg = (side, a) => { x.beginPath(); x.moveTo(side * 14, hip[1]); const kx = side * 14 + Math.sin(a) * 100 * side, ky = hip[1] + Math.cos(a) * 100;
    x.lineTo(kx, ky); x.lineTo(kx + side * (o.sit ? 70 : 6), o.sit ? ky : 0); x.stroke();
    x.fillStyle = INK; x.beginPath(); x.ellipse(kx + side * (o.sit ? 80 : 20), (o.sit ? ky : 0) - 6, 24, 11, 0, 0, 7); x.fill(); };
  leg(-1, o.ll ?? 0.12); leg(1, o.rl ?? 0.12);
  // torso (clothing)
  shape(x, sh, () => { x.moveTo(-sw - 6, neck[1] + 12); x.quadraticCurveTo(0, neck[1] - 4, sw + 6, neck[1] + 12); x.lineTo(sw + (o.skirt ? 34 : 14), hip[1] + 12); x.quadraticCurveTo(0, hip[1] + 24, -sw - (o.skirt ? 34 : 14), hip[1] + 12); x.closePath(); }, 5);
  if (o.tie) shape(x, o.tie, () => { x.moveTo(0, neck[1] + 8); x.lineTo(10, neck[1] + 40); x.lineTo(0, neck[1] + 110); x.lineTo(-10, neck[1] + 40); x.closePath(); }, 3);
  // arms
  const arm = (side, [a1, a2]) => { const sx = side * (sw + 2), sy = neck[1] + 26; const ex = sx + Math.sin(a1) * 92 * side, ey = sy + Math.cos(a1) * 92;
    const a = a1 + a2; const hx = ex + Math.sin(a) * 88 * side, hy = ey + Math.cos(a) * 88;
    x.strokeStyle = INK; x.lineWidth = LW; x.beginPath(); x.moveTo(sx, sy); x.lineTo(ex, ey); x.lineTo(hx, hy); x.stroke();
    x.fillStyle = '#ffffff'; x.lineWidth = 4; x.beginPath(); x.arc(hx, hy, 15, 0, 7); x.fill(); x.stroke(); return [hx, hy]; };
  const hl = arm(-1, o.la || [0.15, 0.1]), hr = arm(1, o.ra || [0.15, 0.1]);
  // neck + head
  x.lineWidth = LW; x.beginPath(); x.moveTo(0, neck[1] + 6); x.lineTo(0, neck[1] - 24); x.stroke();
  const hy = neck[1] - 92, R = 72, lk = (o.look || 0) * 14, tilt = o.tilt || 0;
  x.save(); x.translate(0, hy); x.rotate(tilt);
  if (o.hair === 'bob') shape(x, o.hairCol || '#e8cc7a', () => { x.ellipse(0, -8, R + 16, R + 12, 0, Math.PI * 0.95, Math.PI * 2.05); x.lineTo(R + 12, 40); x.lineTo(-R - 12, 40); x.closePath(); }, 5);
  shape(x, '#ffffff', () => x.arc(0, 0, R, 0, 7), 6);
  if (o.hair === 'short') shape(x, o.hairCol || '#2d2420', () => { x.arc(0, 0, R + 2, Math.PI * 1.08, Math.PI * 1.92); x.quadraticCurveTo(10, -R * 0.45, -R * 0.95, -R * 0.25); x.closePath(); }, 4);
  if (o.hair === 'bob') shape(x, o.hairCol || '#e8cc7a', () => { x.arc(0, 0, R + 4, Math.PI * 1.05, Math.PI * 1.95); x.quadraticCurveTo(-10, -R * 0.35, -R, -R * 0.1); x.closePath(); }, 4);
  if (o.hair === 'cap') shape(x, o.hairCol || '#2f5d3a', () => { x.ellipse(0, -R * 0.55, R * 0.95, R * 0.42, 0, Math.PI, 0); x.lineTo(R * 1.25, -R * 0.45); x.lineTo(-R * 0.95, -R * 0.5); x.closePath(); }, 4);
  if (o.glasses) { x.lineWidth = 4; x.strokeStyle = INK; x.beginPath(); x.arc(-24 + lk, -4, 17, 0, 7); x.moveTo(41 + lk, -4); x.arc(24 + lk, -4, 17, 0, 7); x.moveTo(-7 + lk, -6); x.lineTo(7 + lk, -6); x.stroke(); }
  // eyes
  const blink = o.t !== undefined && (o.t % 3.3) < 0.1;
  x.fillStyle = INK;
  const ey = mood === 'oh' ? 9 : 8;
  for (const sx of [-24, 24]) { x.beginPath(); x.ellipse(sx + lk, -4, ey * 0.85, blink ? 1.5 : ey * 1.25, 0, 0, 7); x.fill(); }
  // brows
  x.lineWidth = 5; x.beginPath();
  const bt = mood === 'sad' || mood === 'cry' ? 1 : mood === 'angry' ? -1 : 0, by = mood === 'oh' ? -36 : -28;
  x.moveTo(-36 + lk, by + bt * -6); x.lineTo(-14 + lk, by + bt * 6); x.moveTo(14 + lk, by + bt * 6); x.lineTo(36 + lk, by + bt * -6); x.stroke();
  // mouth
  x.lineWidth = 5; x.beginPath();
  if (mood === 'smile') { x.arc(lk, 18, 20, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); }
  else if (mood === 'grin') { shape(x, '#7a2b2b', () => { x.moveTo(-24 + lk, 20); x.quadraticCurveTo(lk, 58, 24 + lk, 20); x.closePath(); }, 4); }
  else if (mood === 'sad' || mood === 'cry') { x.arc(lk, 46, 18, 1.2 * Math.PI, 1.8 * Math.PI); x.stroke(); }
  else if (mood === 'oh') { shape(x, '#7a2b2b', () => x.ellipse(lk, 32, 11, 15, 0, 0, 7), 4); }
  else { x.moveTo(-14 + lk, 32); x.lineTo(14 + lk, 32); x.stroke(); }
  if (mood === 'cry' && o.t !== undefined) { const k = (o.t * 0.8) % 1; x.fillStyle = '#5fb8f0'; x.strokeStyle = INK; x.lineWidth = 3; for (const sx of [-26, 26]) { x.beginPath(); x.ellipse(sx + lk, 14 + k * 50, 6, 9, 0, 0, 7); x.fill(); x.stroke(); } }
  if (mood === 'smile' || mood === 'grin') { x.fillStyle = 'rgba(255,120,120,.35)'; for (const sx of [-44, 44]) { x.beginPath(); x.ellipse(sx, 14, 12, 7, 0, 0, 7); x.fill(); } }
  x.restore(); x.restore();
  return { hl: [X + hl[0] * s, Y + hl[1] * s], hr: [X + hr[0] * s, Y + hr[1] * s], head: [X, Y + hy * s] };
}

// ---------- props ----------
export function heart(x, X, Y, s, col = '#ff3b5c') { x.save(); x.translate(X, Y); x.scale(s, s);
  shape(x, col, () => { x.moveTo(0, 30); x.bezierCurveTo(-60, -10, -40, -60, 0, -30); x.bezierCurveTo(40, -60, 60, -10, 0, 30); }, 5);
  x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.ellipse(-20, -28, 9, 6, -0.6, 0, 7); x.fill(); x.restore(); }
export function bubble(x, X, Y, w, h, txt, size = 60, col = INK) { x.save();
  shape(x, '#ffffff', () => { x.roundRect(X - w / 2, Y - h / 2, w, h, 30); }, 5);
  shape(x, '#ffffff', () => { x.moveTo(X - 20, Y + h / 2 - 4); x.lineTo(X - 40, Y + h / 2 + 40); x.lineTo(X + 10, Y + h / 2 - 4); }, 0);
  x.strokeStyle = INK; x.lineWidth = 5; x.beginPath(); x.moveTo(X - 20, Y + h / 2); x.lineTo(X - 40, Y + h / 2 + 40); x.lineTo(X + 10, Y + h / 2); x.stroke();
  x.fillStyle = col; x.font = `900 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, X, Y + 3); x.restore(); }

// ---------- text overlays ----------
export function title(x, txt, y, size = 92, col = '#ffffff', a = 1, sc = 1) {
  if (a <= 0) return; x.save(); x.globalAlpha = cl(a); x.font = `900 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = size; while (x.measureText(txt).width > W - 90 && s > 30) { s -= 4; x.font = `900 ${s}px ${FONT}`; }
  x.translate(W / 2, y); x.scale(sc, sc); x.lineJoin = 'round'; x.lineWidth = s * 0.2; x.strokeStyle = '#111114'; x.strokeText(txt, 0, 0);
  x.fillStyle = col; x.fillText(txt, 0, 0); x.restore();
}
export function tag(x, txt, px, py, size = 64, col = '#ffffff', a = 1, sc = 1) {
  if (a <= 0) return; x.save(); x.globalAlpha = cl(a); x.font = `900 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.translate(px, py); x.scale(sc, sc); x.lineJoin = 'round'; x.lineWidth = size * 0.22; x.strokeStyle = '#111114'; x.strokeText(txt, 0, 0);
  x.fillStyle = col; x.fillText(txt, 0, 0); x.restore();
}
export function makeSubs(TM, KEY, { y = 1340, size = 68 } = {}) {
  const chunks = TM.lines.map(l => { const out = []; let cur = [];
    l.words.forEach(w => { cur.push(w); if (/[.,:?!]$/.test(w[0]) || cur.length >= 3) { out.push(cur); cur = []; } });
    if (cur.length) out.push(cur); return out; });
  return (x, t) => {
    let li = -1; TM.lines.forEach((l, i) => { if (t >= l.t - 0.05 && t < l.t + l.d + 0.3) li = i; }); if (li < 0) return;
    const ch = chunks[li]; let c = ch[0]; for (const q of ch) if (t >= q[0][1] - 0.05) c = q;
    x.font = `900 ${size}px ${FONT}`; x.textBaseline = 'middle';
    const sp = 30, ws = c.map(w => x.measureText(w[0]).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (c.length - 1);
    let sc = Math.min(1, (W - 80) / tot), px = W / 2 - tot * sc / 2;
    c.forEach((w, i) => { const on = t >= w[1] - 0.04;
      if (on) { const pp = 1 + 0.14 * (1 - ease((t - w[1]) / 0.14)); x.save(); x.translate(px + ws[i] * sc / 2, y); x.scale(pp * sc, pp * sc);
        x.lineWidth = 15; x.strokeStyle = '#111114'; x.lineJoin = 'round'; x.textAlign = 'center'; x.strokeText(w[0], 0, 0);
        x.fillStyle = KEY.test(w[0]) ? '#ffd23a' : '#ffffff'; x.fillText(w[0], 0, 0); x.restore(); }
      px += (ws[i] + sp) * sc; });
  };
}
export function handle(x) { x.save(); x.globalAlpha = .8; x.font = `800 34px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 7; x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineJoin = 'round'; x.strokeText('@schattenchronik', W / 2, 1460); x.fillStyle = '#ffffff'; x.fillText('@schattenchronik', W / 2, 1460); x.restore(); }
// camera: zoom about a focus point; call before drawing world, restore after
export function cam(x, fx, fy, z) { x.translate(W / 2, H * 0.42); x.scale(z, z); x.translate(-fx, -fy); }

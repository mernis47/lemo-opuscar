// Schattenchronik 3D-Short library: bright low-poly 3D, vertical 1080x1920.
// Contract: build(scene) objects, then render(t) is a pure function of t.
import * as THREE from 'three';
export { THREE };
export const W = 1080, H = 1920;
export const FONT = '"Inter Display","Inter",sans-serif';
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = v => { v = cl(v); return v * v * (3 - 2 * v); };
export const eo = v => 1 - Math.pow(1 - cl(v), 3);
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => cl((t - a) / (b - a));
// springy pop: 0 before s=0, overshoot, settles at 1
export const pop = (s, k = 7, w = 13) => s <= 0 ? 0 : 1 - Math.exp(-k * s) * Math.cos(w * s);
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function setup() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.id = 'gl'; document.getElementById('stage').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  // sky gradient
  const g = document.createElement('canvas'); g.width = 4; g.height = 256; const gx = g.getContext('2d');
  const gr = gx.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#6fb8f0'); gr.addColorStop(.55, '#bfe3fb'); gr.addColorStop(1, '#e9f6ff');
  gx.fillStyle = gr; gx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(g); tex.colorSpace = THREE.SRGBColorSpace; scene.background = tex;
  scene.fog = new THREE.Fog('#d7eefc', 18, 46);
  const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 200);
  const hemi = new THREE.HemisphereLight('#ffffff', '#9fbf7a', 1.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3df', 2.4); sun.position.set(6, 12, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
  scene.add(sun, sun.target);
  const ov = document.getElementById('ov'); const x = ov.getContext('2d');
  return { renderer, scene, camera, sun, x };
}

export const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .85, ...o });
export function mesh(geo, mat, sh = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = sh; m.receiveShadow = true; return m; }

export function ground(scene, { r = 30, col = '#8fd16a', seed = 3, trees = 26, fence = true } = {}) {
  const grp = new THREE.Group();
  const gd = mesh(new THREE.CylinderGeometry(r, r, 0.4, 40), M(col), false); gd.position.y = -0.2; grp.add(gd);
  const sand = mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.42, 24), M('#ead9a8'), false); sand.position.set(0, -0.19, 0); grp.add(sand);
  const R = rng(seed);
  for (let i = 0; i < trees; i++) {
    const a = R() * Math.PI * 2, d = 8 + R() * 14; const tx = Math.cos(a) * d, tz = Math.sin(a) * d - 4;
    grp.add(tree(tx, tz, 0.8 + R() * 0.8, R));
  }
  for (let i = 0; i < 14; i++) { const a = R() * 6.28, d = 6 + R() * 10; const rk = mesh(new THREE.DodecahedronGeometry(0.2 + R() * 0.3, 0), M('#a9b0b8')); rk.position.set(Math.cos(a) * d, 0.05, Math.sin(a) * d - 3); grp.add(rk); }
  if (fence) for (let i = -10; i <= 10; i++) {
    const a = -Math.PI / 2 + i * 0.075, d = 6.4; const p = mesh(new THREE.BoxGeometry(0.14, 0.7, 0.14), M(i % 2 ? '#ffffff' : '#e8453c'));
    p.position.set(Math.cos(a) * d, 0.35, Math.sin(a) * d); grp.add(p);
  }
  if (fence) { const rail = mesh(new THREE.TorusGeometry(6.4, 0.05, 4, 60, 1.6), M('#d9d9d9')); rail.rotation.x = Math.PI / 2; rail.rotation.z = -Math.PI / 2 - 0.8; rail.position.y = 0.55; grp.add(rail); }
  scene.add(grp); return grp;
}
export function tree(x0, z0, s = 1, R = Math.random) {
  const g = new THREE.Group();
  const tr = mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.8, 6), M('#8a5a3b')); tr.position.y = 0.4; g.add(tr);
  const kind = R() < 0.5;
  const top = kind ? mesh(new THREE.IcosahedronGeometry(0.75, 0), M(R() < .5 ? '#3f9b4a' : '#58b85a')) : mesh(new THREE.ConeGeometry(0.7, 1.6, 7), M('#2f8a4a'));
  top.position.y = kind ? 1.3 : 1.5; g.add(top);
  g.position.set(x0, 0, z0); g.scale.setScalar(s); return g;
}

// ---------- character ----------
export function person({ shirt = '#f07c3a', pants = '#3a4a6b', skin = '#ffd9b8', hair = '#5a3a24', hairStyle = 0 } = {}) {
  const g = new THREE.Group(), r = 0.36;
  const body = mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.75, 8), M(shirt)); body.position.y = 0.95; g.add(body);
  for (const s of [-1, 1]) { const l = mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.6, 6), M(pants)); l.position.set(s * 0.13, 0.3, 0); g.add(l);
    const f = mesh(new THREE.BoxGeometry(0.16, 0.08, 0.26), M('#333333')); f.position.set(s * 0.13, 0.04, 0.05); g.add(f); }
  const arms = [];
  for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 0.33, 1.25, 0);
    const a = mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.55, 6), M(shirt)); a.position.y = -0.26; p.add(a);
    const h = mesh(new THREE.IcosahedronGeometry(0.085, 0), M(skin)); h.position.y = -0.56; p.add(h);
    p.rotation.z = s * 0.12; g.add(p); arms.push(p); }
  const head = new THREE.Group(); head.position.y = 1.72; g.add(head);
  head.add(mesh(new THREE.IcosahedronGeometry(r, 1), M(skin)));
  const hm = M(hair);
  if (hairStyle === 0) { const c = mesh(new THREE.SphereGeometry(r * 1.04, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.42), hm); c.rotation.x = -0.35; head.add(c); }
  else { const c = mesh(new THREE.SphereGeometry(r * 1.06, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), hm); c.rotation.x = -0.6; head.add(c);
    const b = mesh(new THREE.IcosahedronGeometry(0.16, 0), hm); b.position.set(0, 0.05, -0.36); head.add(b); }
  const ink = M('#1b1b1f');
  const eyes = []; for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.045, 8, 6), ink, false); e.position.set(s * 0.12, 0.03, r * 0.93); head.add(e); eyes.push(e); }
  const brows = []; for (const s of [-1, 1]) { const b = mesh(new THREE.BoxGeometry(0.11, 0.025, 0.02), M(hair), false); b.position.set(s * 0.12, 0.13, r * 0.93); head.add(b); brows.push(b); }
  for (const s of [-1, 1]) { const ck = mesh(new THREE.SphereGeometry(0.05, 6, 4), M('#ff9f9f'), false); ck.scale.set(1, 0.6, 0.4); ck.position.set(s * 0.2, -0.06, r * 0.86); head.add(ck); }
  const smile = mesh(new THREE.TorusGeometry(0.075, 0.018, 4, 10, Math.PI), ink, false); smile.rotation.z = Math.PI; smile.position.set(0, -0.08, r * 0.95); head.add(smile);
  const sad = mesh(new THREE.TorusGeometry(0.07, 0.018, 4, 10, Math.PI), ink, false); sad.position.set(0, -0.15, r * 0.94); head.add(sad);
  const oh = mesh(new THREE.SphereGeometry(0.05, 8, 6), ink, false); oh.scale.set(1, 1.3, 0.5); oh.position.set(0, -0.12, r * 0.95); head.add(oh);
  const tear = mesh(new THREE.SphereGeometry(0.035, 6, 5), M('#5fc3ff', { roughness: .2 }), false); tear.scale.set(1, 1.4, 1); head.add(tear);
  g.userData = { arms, head, smile, sad, oh, tear, brows, eyes, body };
  g.face = (mood, t = 0) => { // mood: smile | sad | oh | neutral | cry
    smile.visible = mood === 'smile'; sad.visible = mood === 'sad' || mood === 'cry'; oh.visible = mood === 'oh';
    if (mood === 'neutral') { smile.visible = true; }
    smile.scale.set(1, mood === 'neutral' ? 0.35 : 1, 1);
    const tilt = (mood === 'sad' || mood === 'cry') ? 0.35 : mood === 'oh' ? 0 : -0.08;
    brows.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * tilt; b.position.y = mood === 'oh' ? 0.17 : 0.13; });
    tear.visible = mood === 'cry'; if (tear.visible) { const k = (t * 0.9) % 1; tear.position.set(0.14, -0.02 - k * 0.22, r * 0.9 - k * 0.04); }
    const bl = (t % 3.1) < 0.12; eyes.forEach(e => e.scale.y = bl ? 0.2 : 1);
  };
  g.face('smile'); return g;
}
export function arm(p, side, rx, rz = 0) { const a = p.userData.arms[side === 'L' ? 0 : 1]; a.rotation.x = rx; a.rotation.z = (side === 'L' ? -1 : 1) * (0.12 + rz); }
export function idle(p, t, ph = 0) { p.userData.body.scale.y = 1 + 0.02 * Math.sin(t * 3 + ph); p.userData.head.position.y = 1.72 + 0.012 * Math.sin(t * 3 + ph); p.userData.head.rotation.z = 0.04 * Math.sin(t * 1.3 + ph); }
export function hop(p, t, a, amp = 0.25, f = 6) { const s = t - a; p.position.y = s > 0 && s < Math.PI / f * 2 ? amp * Math.abs(Math.sin(s * f)) : 0; }

export function heart(col = '#ff3b5c', s = 0.3) {
  const sh = new THREE.Shape(); sh.moveTo(0, -1); sh.bezierCurveTo(-1.2, 0, -1.2, 0.9, -0.55, 1); sh.bezierCurveTo(-0.2, 1.05, 0, 0.75, 0, 0.55);
  sh.bezierCurveTo(0, 0.75, 0.2, 1.05, 0.55, 1); sh.bezierCurveTo(1.2, 0.9, 1.2, 0, 0, -1);
  const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 1, curveSegments: 6 }), M(col, { emissive: '#5a0010', emissiveIntensity: .25 }));
  m.geometry.center(); m.scale.setScalar(s); return m;
}

// ---------- overlay text ----------
export function project(camera, v) { const p = v.clone().project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z]; }
export function title(x, txt, y, size = 92, col = '#ffffff', a = 1, sc = 1) {
  if (a <= 0) return; x.save(); x.globalAlpha = a; x.font = `900 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = size; while (x.measureText(txt).width > W - 90 && s > 30) { s -= 4; x.font = `900 ${s}px ${FONT}`; }
  x.translate(W / 2, y); x.scale(sc, sc); x.lineJoin = 'round'; x.lineWidth = s * 0.2; x.strokeStyle = '#111114'; x.strokeText(txt, 0, 0);
  x.fillStyle = col; x.fillText(txt, 0, 0); x.restore();
}
export function tag(x, txt, px, py, size = 64, col = '#ffffff', a = 1, sc = 1) {
  if (a <= 0) return; x.save(); x.globalAlpha = a; x.font = `900 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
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
    const sp = 18, ws = c.map(w => x.measureText(w[0]).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (c.length - 1);
    let sc = Math.min(1, (W - 80) / tot), px = W / 2 - tot * sc / 2;
    c.forEach((w, i) => { const on = t >= w[1] - 0.04;
      if (on) { const pp = 1 + 0.14 * (1 - ease((t - w[1]) / 0.14)); x.save(); x.translate(px + ws[i] * sc / 2, y); x.scale(pp * sc, pp * sc);
        x.lineWidth = 15; x.strokeStyle = '#111114'; x.lineJoin = 'round'; x.textAlign = 'center'; x.strokeText(w[0], 0, 0);
        x.fillStyle = KEY.test(w[0]) ? '#ffd23a' : '#ffffff'; x.fillText(w[0], 0, 0); x.restore(); }
      px += (ws[i] + sp) * sc; });
  };
}
export function handle(x) { x.save(); x.globalAlpha = .8; x.font = `800 34px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 7; x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineJoin = 'round'; x.strokeText('@schattenchronik', W / 2, H - 120); x.fillStyle = '#ffffff'; x.fillText('@schattenchronik', W / 2, H - 120); x.restore(); }

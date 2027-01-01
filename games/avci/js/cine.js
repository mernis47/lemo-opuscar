// The bullet's own view: from behind the round on its way to an animal, then a look inside the body it goes through. Any touch ends it.
import * as THREE from '../lib/three.module.js';
import { COMMON } from './glsl.js';
import { LAYER } from './engine.js';
import { XRay } from './xray.js';
import { castBeast } from './anatomy.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const VS = /* glsl */ `out vec3 vP; out vec3 vN; out vec3 vL; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vL = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }`;
// the round itself: lead core, copper coat with the marks of the rifling
const FS = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vL; out vec4 o; uniform float uLamp; uniform vec3 uKey;
${COMMON}
void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vP), R = reflect(-V, N); float an = atan(vL.y, vL.x), groove = smoothstep(0.55, 0.85, cos(an * 6.0 + vL.z * 60.0)) * step(-0.0155, vL.z) * smoothstep(0.004, 0.001, vL.z);
  vec3 c = vL.z > 0.021 ? vec3(0.62, 0.60, 0.58) : vL.z < -0.0165 ? vec3(0.34, 0.33, 0.32) : vec3(0.93, 0.55, 0.33); if (abs(vL.z + 0.004) < 0.0011) c *= 0.5; c *= 1.0 - 0.45 * groove;
  float f = pow(1.0 - max(dot(N, V), 0.0), 4.0); vec3 sky, sun = uSunCol, L = uSun; if (uLamp > 0.5) { sky = mix(vec3(0.10, 0.11, 0.13), vec3(1.5, 1.6, 1.8), smoothstep(-0.2, 0.7, R.y)) * PI / uExposure * 0.5; sun = vec3(5.0) / uExposure; L = normalize(uKey); } else { sky = ambient(R) * mix(0.75, 1.7, smoothstep(-0.25, 0.35, R.y)); sky += skyLut(normalize(vec3(R.x, abs(R.y) * 0.5 + 0.05, R.z))) * 0.9; }
  vec3 col = sky / PI * mix(c, vec3(1.0), f * 0.6) + c * sun * max(dot(N, L), 0.0) * 0.06 + sun * pow(max(dot(R, L), 0.0), 90.0) * 0.55 * c; o = vec4(uThermal > 0.5 ? vec3(0.8) / uExposure : col, 1.0); }`;
// air pressed aside: the shock wave from the nose and the base, seen at its edges as in a photograph of a shot
const SF = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vL; out vec4 o; uniform float uA;
${COMMON}
void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vP); float e = pow(1.0 - abs(dot(N, V)), 13.0), z = -vL.z, n = texture(uNoise, vec2(atan(vL.y, vL.x) * 0.16, z * 0.9 - uTime * 3.0)).g; float a = (e * 0.55 + 0.012) * exp(-z * 2.6) * smoothstep(0.0, 0.012, z) * (0.75 + 0.5 * n) * uA; o = vec4(uThermal > 0.5 ? vec3(0.6) / uExposure : (uSunCol * 0.32 + uAmbUp * 1.1 + 0.02) / PI * 1.5, a); }`;
// the spinning tail of torn air
const TF = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vL; out vec4 o; uniform float uA;
${COMMON}
void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vP); float z = -vL.z, an = atan(vL.y, vL.x) / 6.28318, nv = abs(dot(N, V)); float n = texture(uNoise, vec2(an * 2.0 + z * 2.6 - uTime * 1.3, z * 1.3 - uTime * 5.0)).g, m = texture(uNoise, vec2(an * 3.0 - z * 3.8, z * 3.4 - uTime * 9.0) + 0.37).b; float w = smoothstep(0.36, 0.72, n * 0.62 + m * 0.38);
  float a = w * (0.25 + 0.75 * nv) * smoothstep(0.0, 0.03, z) * exp(-z * 2.0) * 0.62 * uA; o = vec4(uThermal > 0.5 ? vec3(0.7) / uExposure : (uSunCol * 0.30 + uAmbUp * 1.2 + 0.02) / PI * (0.85 + 0.5 * n), a); }`;

// an arrow, its point ahead at z = 0.40: feathers, shaft, sinew, flint
const AF = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vL; out vec4 o; uniform float uLamp; uniform vec3 uKey;
${COMMON}
void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vP); if (dot(N, V) < 0.0) N = -N; float z = vL.z, r = length(vL.xy), n = texture(uNoise, vec2(z * 3.0, atan(vL.y, vL.x) * 0.2)).g, m = texture(uNoise, vL.xz * 13.0).g, wet = 0.06; vec3 c;
  if (z > 0.341) { c = mix(vec3(0.13, 0.14, 0.15), vec3(0.42, 0.43, 0.43), m); wet = 0.5; } else if (z > 0.306) c = vec3(0.40, 0.30, 0.17) * (0.65 + 0.5 * step(0.5, fract(z * 260.0))); else if (z < -0.26 && r > 0.0056) c = mix(vec3(0.30, 0.25, 0.20), vec3(0.78, 0.73, 0.64), step(0.42, fract(z * 21.0 + r * 11.0)) * 0.7 + 0.3 * m); else c = mix(vec3(0.38, 0.24, 0.12), vec3(0.62, 0.44, 0.25), n);
  vec3 L = uLamp > 0.5 ? normalize(uKey) : uSun, sun = uLamp > 0.5 ? vec3(5.0) / uExposure : uSunCol, sky = uLamp > 0.5 ? vec3(1.5) / uExposure * (0.65 + 0.35 * N.y) : ambient(N); vec3 col = c * (sun * max(dot(N, L), 0.0) + sky) / PI + sun * pow(max(dot(reflect(-V, N), L), 0.0), 40.0) * 0.06 * wet; o = vec4(uThermal > 0.5 ? vec3(0.4) / uExposure : col, 1.0); }`;
function dart() {
  const p = [], n = [], put = (g) => { const q = g.index ? g.toNonIndexed() : g; p.push(...q.attributes.position.array); n.push(...q.attributes.normal.array); }, tube = (r0, r1, z0, z1) => { const g = new THREE.CylinderGeometry(r1, r0, z1 - z0, 12, 1); g.rotateX(Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); return g; };
  for (let k = 0; k < 3; k++) { const a = k * 2.0944 + 0.5, c = Math.cos(a), s = Math.sin(a), L = [[-0.385, 0.004, 0.017], [-0.372, 0.004, 0.0185], [-0.318, 0.004, 0.0135], [-0.290, 0.004, 0.0045]]; for (let i = 0; i < 3; i++) { const [z0, l0, h0] = L[i], [z1, l1, h1] = L[i + 1], A = [c * l0, s * l0, z0 + 0.006], B = [c * h0, s * h0, z0], C = [c * l1, s * l1, z1 + 0.006], D = [c * h1, s * h1, z1]; for (const v of [A, B, D, A, D, C]) { p.push(...v); n.push(-s, c, 0); } } }
  put(tube(0.0043, 0.0040, -0.40, 0.345)); put(tube(0.0060, 0.0056, 0.308, 0.340)); const h = new THREE.OctahedronGeometry(1, 0); h.scale(0.0135, 0.0042, 1); const P = h.attributes.position; for (let i = 0; i < P.count; i++) { const z = P.getZ(i); P.setZ(i, z > 0.5 ? 0.400 : z < -0.5 ? 0.336 : 0.356); } h.computeVertexNormals(); put(h);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}

export class Cine {
  constructor(E) {
    this.E = E; this.on = false; this.q = new THREE.Quaternion(); this.dir = new THREE.Vector3(); this.m4 = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.uA = { value: 1 }; this.uLamp = { value: 0 }; this.uKey = { value: new THREE.Vector3(0, 1, 0) };
    const mat = (f, o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: f, uniforms: { ...E.U, uA: this.uA, uLamp: this.uLamp, uKey: this.uKey }, transparent: true, ...o }), air = { depthWrite: false, side: THREE.DoubleSide };
    const pts = [[0, -0.017], [0.0036, -0.0168], [0.0041, -0.013], [0.0043, -0.006], [0.0043, 0.002], [0.0041, 0.009], [0.0034, 0.015], [0.0022, 0.0205], [0.0011, 0.0238], [0, 0.0248]].map((p) => new THREE.Vector2(...p)), body = new THREE.LatheGeometry(pts, 28); body.rotateX(Math.PI / 2);
    const cone = (r0, r1, l, z, n, m) => { const g = new THREE.CylinderGeometry(r0, r1, l, n, m, true); g.rotateX(Math.PI / 2); g.translate(0, 0, z - l / 2); return g; }, trail = cone(0.0040, 0.0040, 1.5, -0.016, 20, 40), T = trail.attributes.position; for (let i = 0; i < T.count; i++) { const z = -0.016 - T.getZ(i), k = 1 + 6.0 * Math.sqrt(Math.max(0, z)) + 4.5 * z; T.setX(i, T.getX(i) * k); T.setY(i, T.getY(i) * k); } trail.computeVertexNormals();
    this.node = new THREE.Group(); this.round = new THREE.Mesh(body, mat(FS)); this.trail = new THREE.Mesh(trail, mat(TF, air)); this.bow = new THREE.Mesh(cone(0.0012, 0.470, 1.0, 0.0245, 72, 30), mat(SF, air)); this.stern = new THREE.Mesh(cone(0.0040, 0.300, 0.7, -0.016, 72, 24), mat(SF, air));
    this.shaft = new THREE.Mesh(dart(), mat(AF, { side: THREE.DoubleSide })); this.shaft.visible = false; for (const [x, o] of [[this.bow, 107], [this.stern, 107], [this.trail, 108], [this.round, 109], [this.shaft, 109]]) { x.frustumCulled = false; x.layers.set(LAYER.NOMIRROR); x.renderOrder = o; this.node.add(x); } this.node.visible = false; E.scene.add(this.node); this.ray = new XRay(E); this.ready = false;
  }
  // follow the round if it is going to reach an animal that is far enough away
  start(H, b) {
    const t = Object.assign(Object.create(Object.getPrototypeOf(b)), b, { p: [...b.p], q: [...b.q], v: [...b.v] }), e = H.eyeA, O = H.world.origin, L = H.fauna.list.filter((a) => a.alive && a.body && a.far > 85); if (!L.length || H.alarmed) return false; let hit = null;
    while (t.t < 3 && !hit) { t.step(0.0035); const g = H.world.heightAt(t.p[0], t.p[2]); if (t.p[1] < g || H.trunk(t.q, t.p, g) !== null) break; for (const a of L) { const R = 1.5 + a.sp.h * a.scale * 1.5; if (Math.abs(a.x - t.p[0]) > R + 3 || Math.abs(a.z - t.p[2]) > R + 3) continue; const A = [t.q[0] - O.x, t.q[1], t.q[2] - O.z], B = [t.p[0] - O.x, t.p[1], t.p[2] - O.z]; a.body.node.updateMatrixWorld(true); if (a.sp.bird ? a.body.cast(A, B) : castBeast(a.body, A, B)) { hit = a; break; } } }
    if (!hit) return false; const h = hit.sp.h * hit.scale, half = 1 / H.E.cam.projectionMatrix.elements[5], asp = H.E.cam.aspect, far = Math.hypot(hit.x - e[0], hit.y + h * 0.7 - e[1], hit.z - e[2]), want = Math.max((h * 1.7) / (2 * half * 0.8), (h * 2.3) / (2 * half * asp * 0.92)); let keep = 0; for (const q of [1, 0.82, 1.22, 0.66, 1.5, 0.5]) { const k = want * q, at = (far - k) / far; if (far - k > 40 && !H.leafy(e[0] + (hit.x - e[0]) * at, e[2] + (hit.z - e[2]) * at)) { keep = k; break; } } if (!keep) return false; // never end up inside a tree
    this.dir.set(hit.x - e[0], hit.y + h * 0.7 - e[1], hit.z - e[2]).normalize(); this.q.setFromRotationMatrix(this.m4.lookAt(new THREE.Vector3(), this.dir, new THREE.Vector3(0, 1, 0))); this.b = b; this.dress(false); this.a = hit; this.from = [...e]; this.far = far; this.keep = keep; this.half = half; this.T = t.t; this.k = t.t / cl(t.t, 0.42, 0.72); this.hold = 0; this.s = 0; this.mach = t.speed() / t.c; this.part = 0; this.begin(H); return true;
  }
  // a round, or an arrow that needs no shock wave
  dress(arrow) { this.arrow = !!arrow; this.round.visible = !arrow; this.shaft.visible = !!arrow; this.ray.calm = !!arrow; if (arrow) this.bow.visible = this.stern.visible = this.trail.visible = false; }
  // everything is built and shown once out of sight while the hunt loads, so that the first shot does not stutter
  warm(beast) { if (this.ready) return; this.ready = true; const S = beast.hide.head.size, L = this.node.children; this.shaft.visible = true; for (const x of L) x.layers.enable(LAYER.INSIDE); this.node.visible = true; try { this.ray.photo(beast, { p: [0, S[1] * 0.6, 0], d: [1, 0, 0], len: S[0] * 0.3, list: [] }, 1, 60, 36); } finally { this.node.visible = this.shaft.visible = false; for (const x of L) x.layers.disable(LAYER.INSIDE); } }
  begin(H) { this.on = true; this.t = 0; H.inp.hit = 0; H.hud.el.classList.add('cine'); }
  // the round has reached the animal: look at the way it takes through the body
  inside(H, a, hit, b, force) {
    if (!hit.way || !a.body?.rig || a.sp.bird || !H.pl.alive || H.fauna.list.some((q) => q !== a && q.state === 'charge' && q.far < 90) || (a.state === 'charge' && a.far < 60)) return false; if (!this.on) this.begin(H); this.dress(b.arrow); return this.open(H, a, hit.way, force);
  }
  open(H, a, way, force) {
    const ray = this.ray; this.part = 1; this.t = 0; this.a = a; this.way = way; ray.open(a.body, way, force); const S = a.body.hide.head.size, B = ray.box(a.body), node = a.body.node; node.updateMatrixWorld(true); const m = node.matrixWorld, d = this.dir.set(...way.d).transformDirection(m), f = new THREE.Vector3(0, 0, 1).transformDirection(m), flat = new THREE.Vector3(-d.x, 0, -d.z).normalize(), up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(up, flat); this.box = B; this.S = S; this.sc = a.body.scale;
    { const side = new THREE.Vector3(f.z, 0, -f.x).normalize(), e = new THREE.Vector3(); let best = -1e9; for (let k = -17; k <= 17; k++) { const q = k * 0.1; e.copy(flat).multiplyScalar(Math.cos(q)).addScaledVector(right, Math.sin(q)); e.y = 0.21; e.normalize(); const v = Math.min(Math.acos(cl(Math.abs(e.dot(d)), 0, 1)), 0.85) * 1.5 + Math.abs(e.dot(side)) * 1.15 + e.dot(f) * 0.14 - Math.abs(q) * 0.06; if (v > best) { best = v; this.az = q; } } }
    this.turn = this.az >= 0 ? 1 : -1; this.flat = flat; this.right = right; this.c = new THREE.Vector3(...B.c).applyMatrix4(m); this.pts = B.pts.map((q) => new THREE.Vector3(...q).applyMatrix4(m)); this.D = 0; this.view(H, 0.5); this.E.C.uWhite.value = 0.55; return true;
  }
  // where to stand for the look inside; k: 0..1 of the short turn around the body
  view(H, k) {
    const az = this.az + this.turn * (0.15 - 0.28 * k), el = 0.20 + 0.05 * k, e = this.p.copy(this.flat).multiplyScalar(Math.cos(az)).addScaledVector(this.right, Math.sin(az)).multiplyScalar(Math.cos(el)); e.y += Math.sin(el); e.normalize(); this.eye = this.eye || new THREE.Vector3(); this.eye.copy(e); const half = 0.255, asp = this.E.cam.aspect; this.ih = half;
    if (!this.D) { const r = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), e).normalize(), u = new THREE.Vector3().crossVectors(e, r); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const v = new THREE.Vector3(); for (const q of this.pts) { v.copy(q).sub(this.c); const x = v.dot(r), y = v.dot(u); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } this.c.addScaledVector(r, (x0 + x1) / 2).addScaledVector(u, (y0 + y1) / 2 - (y1 - y0) * 0.03); let D = 0; for (const q of this.pts) { v.copy(q).sub(this.c); D = Math.max(D, Math.abs(v.dot(r)) / (half * asp * 0.80) + v.dot(e), Math.abs(v.dot(u)) / (half * 0.80) + v.dot(e)); } this.D = Math.max(D, 0.7); }
    void H; return e;
  }
  stop(H) { if (!this.on) return; this.on = false; this.node.visible = false; this.ray?.close(); this.uLamp.value = 0; const C = this.E.C; C.uRush.value.set(0.5, 0.5, 0, 0); C.uPhase.value = 0; C.uWhite.value = 0; H.hud.el.classList.remove('cine'); H.hud.wound(null); }
  // how fast time runs; ends the view by itself
  pace(dt, H) {
    this.t += dt; const C = this.E.C; C.uWhite.value = Math.max(0, C.uWhite.value - dt * 5); if (H.inp.hit || !H.pl.alive) { this.stop(H); return dt; }
    if (this.part) { if (this.t > 1.62) { this.stop(H); return dt; } return dt * 0.012; }
    if (this.t > 2.2 || this.hold > 0.45) { this.stop(H); return dt; } if (!H.bul.includes(this.b)) { this.hold += dt; return dt; }
    const left = this.far - Math.hypot(this.b.p[0] - this.from[0], this.b.p[1] - this.from[1], this.b.p[2] - this.from[2]), v = this.b.speed(); return Math.min(dt * this.k, left < this.keep * 1.4 ? Math.max(0.10, left / (this.keep * 1.4)) * this.keep * 1.4 / v * dt / 0.10 : 1); // the last stretch in slower time
  }
  // put the camera behind the round, or beside the body; called after the land was prepared for the eye
  place(H, dt) {
    const C = this.E.cam, O = H.world.origin, K = this.E.C, U = this.E.U; if (this.part) {
      const t = this.t, S = this.S, W = this.way, run = ss(0, 1, cl(t / 1.05, 0, 1)), lead = S[1] * 0.34, AR = this.arrow, ends = Math.min(W.len + 0.07 / this.sc, 0.56 / this.sc), s = AR ? -lead * 1.7 + (ends + lead * 1.7) * (1 - (1 - cl(t / 0.40, 0, 1)) ** 2.2) : -lead + (W.len + lead + S[1] * 0.42) * (0.55 * run + 0.45 * cl(t / 1.05, 0, 1)), e = this.view(H, cl(t / 1.62, 0, 1)), shake = Math.exp(-t * 9) * (AR ? 0.004 : 0.012) * this.D; this.a.body.node.visible = true; H.fx.pm.visible = false; // the hunter may look elsewhere by now: the kick of the rifle turns the view away
      K.uTherm.value = 0; U.uThermal.value = 0; K.uRush.value.z = 0; K.uSat.value = 1.12; K.uGrade.value.set(1, 1, 1); // its own light and colours, also at night
      this.ray.step(s, t); this.ray.veil.visible = true; this.ray.uDim.value = (H.world.S.snow ? 0.955 : 0.91) * ss(-0.02, 0.10, t);
      C.fov = (2 * Math.atan(this.ih) * 180) / Math.PI; C.updateProjectionMatrix(); C.position.copy(this.c).addScaledVector(e, this.D); const g = H.world.heightAt(C.position.x + O.x, C.position.z + O.z) + 0.35; if (C.position.y < g) C.position.y = g; C.position.x += Math.sin(t * 71) * shake; C.position.y += Math.sin(t * 93 + 1) * shake; C.quaternion.setFromRotationMatrix(this.m4.lookAt(C.position, this.c, new THREE.Vector3(0, 1, 0))); C.updateMatrixWorld();
      const key = this.ray.x.uKey.value.copy(e).addScaledVector(this.right, 0.5 * this.turn); key.y += 1.15; key.normalize(); this.uKey.value.copy(key); this.uLamp.value = 1; const nd = this.a.body.node; if (AR) { const tip = this.p.set(W.p[0] + W.d[0] * s, W.p[1] + W.d[1] * s, W.p[2] + W.d[2] * s).applyMatrix4(nd.matrixWorld), v = (this.v3 || (this.v3 = new THREE.Vector3())).set(...W.d).transformDirection(nd.matrixWorld), w = cl(S[1] * this.sc / 0.95, 1.25, 2.4), u = Math.max(0, t - 0.33); v.y += Math.sin(u * 74) * Math.exp(-u * 6) * 0.045 * Math.min(1, u * 20); v.normalize(); this.shaft.material.depthTest = false; this.node.visible = true; this.node.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v); this.node.scale.set(w, w, 1); this.node.position.copy(tip).addScaledVector(v, -0.40); this.node.updateMatrixWorld(true); return; } const p = this.p.set(W.p[0] + W.d[0] * s, W.p[1] + W.d[1] * s, W.p[2] + W.d[2] * s).applyMatrix4(nd.matrixWorld), big = (S[1] * this.sc * 0.105) / 0.042; this.node.visible = true; this.round.material.depthTest = this.trail.material.depthTest = false; this.bow.visible = this.stern.visible = false; this.trail.visible = s < 0 || s > W.len; this.uA.value = 0.8 * (s < 0 ? 1 : ss(W.len, W.len + S[1] * 0.2, s)); this.node.position.copy(p); this.node.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.v3 = (this.v3 || new THREE.Vector3()).set(...W.d).transformDirection(nd.matrixWorld)); this.node.scale.setScalar(big); this.trail.scale.set(1, 1, cl((s < 0 ? s + lead * 1.6 : s - W.len) * this.sc / big / 1.5, 0.02, 1)); this.round.rotation.z = -t * 34; this.node.updateMatrixWorld(true); return;
    }
    const b = this.b, e = this.from, d = this.dir, s = Math.hypot(b.p[0] - e[0], b.p[1] - e[1], b.p[2] - e[2]), AR = this.arrow, gap = AR ? 2.7 : 0.042 / (2 * this.half * 0.21), fly = b.replay ? b.on : H.bul.includes(b), goal = Math.max(0.3, Math.min(s - gap, this.far - this.keep)); this.s = Math.max(this.s, goal);
    C.position.set(e[0] + d.x * this.s - O.x, e[1] + d.y * this.s, e[2] + d.z * this.s - O.z); C.updateMatrixWorld(); const m = C.matrixWorld.elements, w = s - this.s, gone = ss(gap * 1.05, gap * 5, w), life = ss(0, 0.10, this.t);
    K.uPhase.value = this.t * 40; K.uRush.value.set(0.5, 0.52, 0.10 * life * (1 - gone * 0.7) * (fly ? 1 : Math.max(0, 1 - this.hold * 4)), 0.5 * life * (1 - gone)); this.node.visible = fly && s > gap * 0.8; if (!this.node.visible) return;
    this.round.material.depthTest = this.trail.material.depthTest = true; this.shaft.material.depthTest = true; this.bow.visible = !AR && this.mach > 1.02; this.stern.visible = this.bow.visible; this.trail.visible = !AR; this.trail.scale.set(1, 1, 1); this.uLamp.value = 0; this.uA.value = life * (1 - 0.45 * gone); const mu = Math.tan(Math.asin(1 / Math.max(this.mach, 1.05))); this.bow.scale.set(mu / 0.469, mu / 0.469, 1); this.stern.scale.set(mu / 0.423, mu / 0.423, 1); // the wave stands steeper the faster the round flies
    { const x = 0.14 * (1 - gone), y = -0.17 * (1 - gone), wob = 0.004 * Math.sin(this.t * 23) * (1 - gone), g = Math.max(gap, w), H2 = 2 * this.half * g; this.node.scale.setScalar(Math.max(1, AR ? (0.16 * 2 * this.half * g) / 0.8 : (0.030 * 2 * this.half * g) / 0.042)); this.node.position.set(C.position.x + d.x * g + (m[0] * (x + wob) + m[4] * (y + wob * 0.7)) * H2, C.position.y + d.y * g + (m[1] * (x + wob) + m[5] * (y + wob * 0.7)) * H2, C.position.z + d.z * g + (m[2] * (x + wob) + m[6] * (y + wob * 0.7)) * H2); }
    // seen a little from the side, as through a wide lens close behind: the nose points at the animal, the tail runs out of the picture
    const q = 0.62 - 0.40 * gone, n = this.p.set(d.x * Math.cos(q) + (m[0] * -0.60 + m[4] * 0.80) * Math.sin(q), d.y * Math.cos(q) + (m[1] * -0.60 + m[5] * 0.80) * Math.sin(q), d.z * Math.cos(q) + (m[2] * -0.60 + m[6] * 0.80) * Math.sin(q)).normalize(); this.node.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); this.round.rotation.z = -this.t * 46; this.node.updateMatrixWorld(true); void dt;
  }
}

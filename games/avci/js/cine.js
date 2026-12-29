// The bullet's own view: a short look from behind the round when it is on its way to an animal. Any touch ends it.
import * as THREE from '../lib/three.module.js';
import { COMMON } from './glsl.js';
import { LAYER } from './engine.js';

const VS = /* glsl */ `out vec3 vP; out vec3 vN; out vec3 vL; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vL = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }`;
const FS = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vL; out vec4 o; uniform float uKind;
${COMMON}
void main(){ vec3 N = normalize(vN), V = normalize(uCam - vP), R = reflect(-V, N);
  if (uKind > 0.5) { float a = smoothstep(0.0, 0.35, abs(dot(N, V))) * 0.16 * smoothstep(-1.0, -0.05, vL.z) ; o = vec4((uSunCol * 0.25 + ambient(vec3(0.0, 1.0, 0.0))) / PI, a); return; }
  vec3 c = vL.z > 0.021 ? vec3(0.62, 0.60, 0.58) : vL.z < -0.0165 ? vec3(0.30, 0.29, 0.28) : vec3(0.95, 0.58, 0.36); if (abs(vL.z + 0.004) < 0.0011) c *= 0.55;
  float f = pow(1.0 - max(dot(N, V), 0.0), 4.0); vec3 sky = ambient(R) * mix(0.75, 1.7, smoothstep(-0.25, 0.35, R.y)), col = sky / PI * mix(c, vec3(1.0), f * 0.6) + c * uSunCol * max(dot(N, uSun), 0.0) * 0.06 + uSunCol * pow(max(dot(R, uSun), 0.0), 90.0) * 0.55 * c; o = vec4(uThermal > 0.5 ? vec3(0.8) / uExposure : col, 1.0); }`;

export class Cine {
  constructor(E) {
    this.E = E; this.on = false; this.q = new THREE.Quaternion(); this.dir = new THREE.Vector3(); this.m4 = new THREE.Matrix4(); this.p = new THREE.Vector3(); const u = (k) => ({ ...E.U, uKind: { value: k } }), mat = (k, o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: u(k), ...o });
    const pts = [[0, -0.017], [0.0036, -0.0168], [0.0041, -0.013], [0.0043, -0.006], [0.0043, 0.002], [0.0041, 0.009], [0.0034, 0.015], [0.0022, 0.0205], [0.0011, 0.0238], [0, 0.0248]].map((p) => new THREE.Vector2(...p)), body = new THREE.LatheGeometry(pts, 24); body.rotateX(Math.PI / 2);
    const tail = new THREE.CylinderGeometry(0.0042, 0.020, 1, 14, 6, true); tail.rotateX(Math.PI / 2); tail.translate(0, 0, -0.52); this.node = new THREE.Group(); this.round = new THREE.Mesh(body, mat(0)); this.wake = new THREE.Mesh(tail, mat(1, { transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    for (const x of [this.round, this.wake]) { x.frustumCulled = false; x.layers.set(LAYER.NOMIRROR); this.node.add(x); } this.node.visible = false; E.scene.add(this.node);
  }
  // follow the round if it is going to reach an animal that is far enough away
  start(H, b) {
    const t = Object.assign(Object.create(Object.getPrototypeOf(b)), b, { p: [...b.p], q: [...b.q], v: [...b.v] }), e = H.eyeA, L = H.fauna.list.filter((a) => a.alive && a.body && a.far > 110); if (!L.length) return false; let hit = null;
    while (t.t < 3 && !hit) { t.step(0.0035); const g = H.world.heightAt(t.p[0], t.p[2]); if (t.p[1] < g || H.trunk(t.q, t.p, g) !== null) break; for (const a of L) { const h = a.sp.h * a.scale, dx = a.x - t.p[0], dz = a.z - t.p[2], k = dx * t.v[0] + dz * t.v[2]; if (k > 0 || Math.hypot(dx, dz) > 4) continue; if (Math.hypot(dx, a.y + h * 0.68 - t.p[1], dz) < Math.max(h * 0.5, 3)) { const s = t.speed(), side = Math.abs(dx * t.v[2] - dz * t.v[0]) / s, up = Math.abs(a.y + h * 0.68 - t.p[1]); if (side < h * 0.55 && up < h * 0.36) hit = a; else L.splice(L.indexOf(a), 1); break; } } }
    if (!hit) return false; const h = hit.sp.h * hit.scale, half = 1 / H.E.cam.projectionMatrix.elements[5], asp = H.E.cam.aspect, far = Math.hypot(hit.x - e[0], hit.y + h * 0.7 - e[1], hit.z - e[2]), keep = Math.max((h * 1.7) / (2 * half * 0.8), (h * 2.3) / (2 * half * asp * 0.92)); if (far - keep < 45) return false; const at = (far - keep) / far; if (H.leafy(e[0] + (hit.x - e[0]) * at, e[2] + (hit.z - e[2]) * at)) return false; // never end up inside a tree
    this.dir.set(hit.x - e[0], hit.y + h * 0.7 - e[1], hit.z - e[2]).normalize(); this.q.setFromRotationMatrix(this.m4.lookAt(new THREE.Vector3(), this.dir, new THREE.Vector3(0, 1, 0))); this.b = b; this.a = hit; this.from = [...e]; this.far = far; this.keep = keep; this.half = half; this.T = t.t; this.k = t.t / Math.min(0.75, Math.max(0.42, t.t)); this.hold = 0; this.s = 0; this.on = true; this.t = 0; H.inp.hit = 0; H.hud.el.classList.add('cine'); return true;
  }
  stop(H) { if (!this.on) return; this.on = false; this.node.visible = false; H.hud.el.classList.remove('cine'); }
  // how fast time runs; ends the view by itself
  pace(dt, H) { this.t += dt; if (H.inp.hit || this.t > 2.2 || this.hold > 0.55 || !H.pl.alive) { this.stop(H); return dt; } const fly = H.bul.includes(this.b); if (!fly) { this.hold += dt; return dt; } return dt * this.k; }
  // put the camera behind the round; called after the land was prepared for the eye
  place(H) {
    const C = this.E.cam, O = H.world.origin, b = this.b, e = this.from, d = this.dir, s = Math.hypot(b.p[0] - e[0], b.p[1] - e[1], b.p[2] - e[2]), gap = 0.042 / (2 * this.half * 0.085), fly = H.bul.includes(b), goal = Math.max(0.3, Math.min(s - gap, this.far - this.keep)); this.s = Math.max(this.s, goal);
    C.position.set(e[0] + d.x * this.s - O.x, e[1] + d.y * this.s, e[2] + d.z * this.s - O.z); C.updateMatrixWorld(); const m = C.matrixWorld.elements, off = 2 * this.half * gap * 0.13;
    this.node.visible = fly && s > gap * 0.8; if (this.node.visible) { this.node.position.set(b.p[0] - O.x, b.p[1], b.p[2] - O.z); const w = s - this.s; if (w < gap * 1.6) this.node.position.set(C.position.x + d.x * gap - m[4] * off, C.position.y + d.y * gap - m[5] * off, C.position.z + d.z * gap - m[6] * off); this.node.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.p.set(b.v[0], b.v[1], b.v[2]).normalize()); this.node.updateMatrixWorld(true); }
  }
}

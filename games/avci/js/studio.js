// The rifle on the shop counter: turns slowly, follows a finger, lit like a catalogue photograph.
import * as THREE from '../lib/three.module.js';
import { buildGun, gunMaterial, gunSet } from './gunmodel.js';

const BV = 'out vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 0.9999, 1.0); }';
const BF = `precision highp float; in vec2 vN; out vec4 o; uniform vec4 uAt; uniform float uPlain;
void main(){ vec2 q = (vN - uAt.xy) * uAt.zw; float r = length(q); vec3 c = mix(vec3(0.135, 0.150, 0.130), vec3(0.0030, 0.0042, 0.0032), smoothstep(0.05, 1.0, r)); if (uPlain > 0.5) c = vec3(uPlain - 1.0); o = vec4(c, 1.0); }`;

export class Studio {
  constructor(engine, wood) {
    this.E = engine; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(14, 1, 0.5, 60); this.mat = gunMaterial(engine, wood); this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BV, fragmentShader: BF, uniforms: { uAt: { value: new THREE.Vector4(0, 0, 1, 1) }, uPlain: { value: 0 } }, depthTest: false, depthWrite: false })); this.back.frustumCulled = false; this.back.renderOrder = -10; this.scene.add(this.back);
    this.yaw = 0; this.pitch = 0.05; this.spin = 0; this.key = ''; this.auto = 1; this.t = 0;
  }
  show(gun, kit) {
    const key = [gun.id, kit.scope, kit.bipod, kit.supp].join(); if (key === this.key) return; this.key = key; const { geo, info } = buildGun(gun, kit); if (this.mesh) { this.pivot.remove(this.mesh); this.mesh.geometry.dispose(); }
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; geo.computeBoundingBox(); const b = geo.boundingBox; this.mesh.position.set(-(b.min.x + b.max.x) / 2, 0.03, 0); this.pivot.add(this.mesh); gunSet(this.mat, info); this.len = b.max.x - b.min.x + 0.02; this.t = 0;
  }
  light() {
    const E = this.E, C = E.C; this.old = { sat: C.uSat.value, grade: C.uGrade.value.clone() }; E.sky.update(14, 1.0, 14, { cover: 0.2, thick: 0.6, high: 0.3, fog: 0.05, dim: 1, mist: 0 }, [0.1, 0.11, 0.05], true); this.exp = E.sky.targetExposure;
    this.sun = new THREE.Vector3(0.35, 0.75, 0.62).normalize(); C.uSat.value = 1.08; C.uGrade.value.set(1, 1, 1);
  }
  done() { if (this.old) { this.E.C.uSat.value = this.old.sat; this.E.C.uGrade.value.copy(this.old.grade); this.old = null; } }
  turn(dx, dy) { this.yaw += dx * 0.008; this.pitch = Math.max(-0.5, Math.min(0.6, this.pitch + dy * 0.004)); this.auto = 0; this.t = 0; }
  // at: { x, y, w, h } the counter on the page; W, H: page size
  render(dt, at, W, H) {
    const E = this.E, C = E.C, U = E.U, c = this.cam; if (!this.mesh || !E.rt) return; this.t += dt; if (this.t > 2.5) this.auto = Math.min(1, this.auto + dt); if (this.auto > 0) { const goal = Math.sin((this.T = (this.T || 0) + dt * this.auto) * 0.42) * 0.42; this.yaw += (goal - this.yaw) * Math.min(1, dt * 1.6 * this.auto); this.pitch += (0.06 - this.pitch) * Math.min(1, dt * 1.2 * this.auto); }
    this.pivot.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); c.aspect = W / H; const hv = Math.tan((c.fov * Math.PI) / 360), fitW = this.len * 0.56 / (hv * (at.w / H)), fitH = 0.42 / (hv * (at.h / H)) * 0.62; const d = Math.max(fitW, fitH) + 0.4; c.position.set(0, 0, d); c.setViewOffset(W, H, W / 2 - (at.x + at.w / 2), H / 2 - (at.y + at.h * 0.46), W, H); c.updateMatrixWorld();
    const B = this.back.material.uniforms.uAt.value; B.set(((at.x + at.w / 2) / W) * 2 - 1, 1 - ((at.y + at.h * 0.5) / H) * 2, (W / 2) / (at.w * 0.62), (H / 2) / (at.h * 0.62)); const M = this.mat.uniforms; M.uKey.value.set(3.4, 3.3, 3.1); M.uEye.value.copy(c.position); M.uShade.value = 1; this.pivot.updateMatrixWorld(true); M.uRoot.value.copy(this.mesh.matrixWorld).invert(); U.uSun.value.copy(this.sun); U.uThermal.value = 0; C.uExp.value = this.exp; C.uScope.value.w = 0; C.uHurt.value.x = 0; C.uTherm.value = 0;
    const r = E.r; r.info.reset(); r.setRenderTarget(E.rt); r.clear(true, true, false); r.render(this.scene, c); C.tBloom.value = E.black; E.show();
  }
}

// Rocks, logs and stumps from photo scans, placed by the land and drawn in instances.
import * as THREE from '../lib/three.module.js';
import { COMMON, SHADOW } from './glsl.js';
import { PROP } from './tile-build.js';
import { LAYER } from './engine.js';
import { CH } from './plants.js';

const VERT = /* glsl */ `
in vec4 iA; in vec4 iB; out vec3 vP; out vec3 vN; out vec2 vUv; out float vT; uniform highp vec3 uCam; uniform float uMax;
void main(){
  float lim = uMax * min(1.0, 0.35 + iA.w * 0.6); // far stones grow out of the ground instead of appearing at once
  vec3 p = position * iA.w * (1.0 - smoothstep(0.80, 0.965, length(iA.xz - uCam.xz) / lim)), n = normal; float c = iB.x, s = iB.y;
  p.xz = vec2(c * p.x - s * p.z, s * p.x + c * p.z); n.xz = vec2(c * n.x - s * n.z, s * n.x + c * n.z);
  vP = p + iA.xyz; vN = n; vUv = uv; vT = iB.z; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
const FRAG = /* glsl */ `
precision highp float; precision highp sampler2DArray;
in vec3 vP; in vec3 vN; in vec2 vUv; in float vT; out vec4 outColor;
${COMMON}
${SHADOW}
uniform sampler2DArray uC; uniform sampler2DArray uN; uniform float uLayer; uniform float uSnowT; uniform float uWetP;
void main(){
  if (vP.y < uClip) discard;
  vec3 N = normalize(vN), q1 = dFdx(vP), q2 = dFdy(vP); vec2 s1 = dFdx(vUv), s2 = dFdy(vUv);
  vec3 a = cross(q2, N), b = cross(N, q1); vec3 T = a * s1.x + b * s2.x, Bt = a * s1.y + b * s2.y; float inv = inversesqrt(max(max(dot(T, T), dot(Bt, Bt)), 1e-12));
  vec3 m = texture(uN, vec3(vUv, uLayer)).rgb * 2.0 - 1.0; vec3 Nn = dot(q1, q1) + dot(q2, q2) < 0.004 ? normalize(T * inv * m.x + Bt * inv * m.y + N * max(m.z, 0.2)) : N; if (!(dot(Nn, Nn) < 2.0)) Nn = vec3(0.0, 1.0, 0.0);
  vec3 alb = texture(uC, vec3(vUv, uLayer)).rgb; if (uLayer < 2.5) alb = mix(vec3(dot(alb, vec3(0.33))) * vec3(1.0, 0.99, 0.96), alb, 0.45) * 0.95;
  alb *= 0.8 + 0.4 * vT;
  float nz = texture(uNoise, vP.xz * 0.31 + uOrg * 0.31).g, up = clamp(Nn.y, 0.0, 1.0);
  float moss = smoothstep(0.45, 0.9, up + nz * 0.5 - 0.25) * (1.0 - uSnowT) * 0.55; alb = mix(alb, vec3(0.05, 0.07, 0.018), moss * step(0.35, vT));
  float sn = uSnowT * smoothstep(0.35, 0.75, up + nz * 0.35 - 0.08); alb = mix(alb, vec3(0.82, 0.86, 0.92), sn);
  float sh = sunShadow(vP, N);
  vec3 col = alb * (uSunCol * max(dot(Nn, uSun), 0.0) * sh + ambient(Nn) * 0.85) / PI;
  if (uThermal > 0.5) { outColor = vec4(thermal(alb * 0.8, 0.0), 1.0); return; }
  outColor = vec4(haze(col, vP), 1.0);
}`;

export class Rocks {
  constructor(engine, plants, kit, texC, texN, season) {
    this.E = engine; this.P = plants;
    this.group = new THREE.Group(); engine.scene.add(this.group);
    const scale = [1, 3.4, 5.4, 1, 0.95], winter = season.snow > 0; this.max = { value: 170 };
    this.sets = kit.map((k, i) => {
      const g = new THREE.InstancedBufferGeometry(), f = scale[i] / 1000;
      g.setAttribute('position', new THREE.Float32BufferAttribute(k.p.map((v) => v * f), 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(k.n.map((v) => v / 127), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(k.u.map((v) => v / 4096), 2));
      g.setIndex(k.i);
      const cap = i < 3 ? 420 : 90, A = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iA', A); g.setAttribute('iB', B); g.instanceCount = 0;
      const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...engine.U, uC: { value: texC }, uN: { value: texN }, uLayer: { value: i }, uSnowT: { value: winter ? 1 : 0 }, uWetP: { value: 0 }, uMax: this.max } });
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 5; this.group.add(m);
      const sm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, uniforms: { uCam: engine.U.uCam, uMax: this.max }, fragmentShader: 'precision mediump float; out vec4 o; void main(){ o = vec4(1.0); }' }); sm.colorWrite = false;
      const s = new THREE.Mesh(g, sm); s.frustumCulled = false; s.matrixAutoUpdate = false; s.layers.set(LAYER.SHADOW); this.group.add(s);
      return { g, A, B, cap, n: 0, m, s };
    });
    this.last = new THREE.Vector3(1e9, 0, 0); this.lz = 0; this.d = new THREE.Vector3(); this.ld = new THREE.Vector3();
  }

  update(eye, camera, zoom, force) {
    camera.getWorldDirection(this.d);
    if (!force && eye.distanceToSquared(this.last) < 4 && Math.abs(zoom - this.lz) < 0.02 && this.d.dot(this.ld) > (zoom > 1.2 ? 1 - 0.0009 / zoom : 0.988) && this.stamp === this.P.ver) return;
    this.last.copy(eye); this.lz = zoom; this.ld.copy(this.d); this.stamp = this.P.ver;
    for (const s of this.sets) s.n = 0;
    const max = this.max.value = 170 * Math.pow(zoom, 0.72), o = this.P.T.origin, span = Math.ceil(max / CH), ci = Math.floor(eye.x / CH), cj = Math.floor(eye.z / CH);
    const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect)) + (zoom > 1.2 ? 0.05 / Math.sqrt(zoom) : 0.16);
    for (let j = cj - span; j <= cj + span; j++) for (let i = ci - span; i <= ci + span; i++) {
      const c = this.P.chunks.get(i + ':' + j); if (!c || !c.props) continue; const P = c.props;
      for (let k = 0; k < P.length; k += 8) {
        const kd = P[k + 5]; if (kd > PROP.STUMP) continue;
        const dx = P[k] - eye.x, dz = P[k + 2] - eye.z, d = Math.hypot(dx, dz), sz = P[k + 3];
        if (d > max * Math.min(1, 0.35 + sz * 0.6)) continue;
        if (d > (zoom > 1.5 ? 0.1 : 25)) { const dy = P[k + 1] - eye.y, l = Math.hypot(d, dy), a = half + 3 / l; if (a < 3.1 && (dx * this.d.x + dy * this.d.y + dz * this.d.z) / l < Math.cos(a)) continue; }
        const s = this.sets[kd]; if (s.n >= s.cap) continue; const q = s.n++ * 4;
        s.A.array[q] = P[k] - o.x; s.A.array[q + 1] = P[k + 1]; s.A.array[q + 2] = P[k + 2] - o.z; s.A.array[q + 3] = sz;
        s.B.array[q] = Math.cos(P[k + 4]); s.B.array[q + 1] = Math.sin(P[k + 4]); s.B.array[q + 2] = P[k + 6];
      }
    }
    for (const s of this.sets) { s.g.instanceCount = s.n; s.m.visible = s.s.visible = s.n > 0; if (s.n) { s.A.needsUpdate = true; s.B.needsUpdate = true; } }
  }

  dispose() { this.E.scene.remove(this.group); for (const s of this.sets) { s.g.dispose(); s.m.material.dispose(); s.s.material.dispose(); } }
}

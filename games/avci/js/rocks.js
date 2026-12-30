// Rocks, logs and stumps from photo scans, placed by the land and drawn in instances.
import * as THREE from '../lib/three.module.js';
import { Near } from './near.js';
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
    this.near = new Near(this.sets, (L, eye, z, half) => this.walk(L, eye, z, half), (z) => { this.max.value = 170 * Math.pow(z, 0.72); });
  }

  update(eye, camera, zoom, whole) {
    const N = this.near; if (this.stamp !== this.P.ver) { this.stamp = this.P.ver; if (this.o !== this.P.T.origin) { this.o = this.P.T.origin; N.force = true; } else N.stale = true; }
    N.update(eye, camera, zoom, null, whole);
  }

  // every stone and log close enough to be seen, all around the hunter
  *walk(L, eye, z, half) {
    const max = 170 * Math.pow(z, 0.72), o = this.P.T.origin, span = Math.ceil(max / CH), ex = eye.x, ey = eye.y, ez = eye.z, ci = Math.floor(ex / CH), cj = Math.floor(ez / CH), all = z > 1.5 ? 0.1 : 25;
    for (let j = cj - span; j <= cj + span; j++) for (let i = ci - span; i <= ci + span; i++) {
      const c = this.P.chunks.get(i + ':' + j); if (!c || !c.props || Math.hypot(Math.max(c.x - ex, 0, ex - c.x - CH), Math.max(c.z - ez, 0, ez - c.z - CH)) > max) continue; const P = c.props;
      for (let k = 0; k < P.length; k += 8) {
        const kd = P[k + 5]; if (kd > PROP.STUMP) continue; const dx = P[k] - ex, dz = P[k + 2] - ez, d = Math.hypot(dx, dz), sz = P[k + 3]; if (d > max * Math.min(1, 0.35 + sz * 0.6)) continue;
        const dy = P[k + 1] - ey, l = Math.hypot(d, dy) + 0.01, a = half + 3 / l; L.add(kd * 3, dx / l, dy / l, dz / l, d < all || a > 3.1 ? -2 : Math.cos(a), P[k] - o.x, P[k + 1], P[k + 2] - o.z, sz, Math.cos(P[k + 4]), Math.sin(P[k + 4]), P[k + 6], 0);
      }
      yield;
    }
  }

  dispose() { this.E.scene.remove(this.group); for (const s of this.sets) { s.g.dispose(); s.m.material.dispose(); s.s.material.dispose(); } }
}

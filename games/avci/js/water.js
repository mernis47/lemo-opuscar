// Lakes and rivers: one flat surface per ground tile that dips below the waterline. Frozen in winter.
import * as THREE from '../lib/three.module.js';
import { COMMON, SHADOW } from './glsl.js';

const VERT = /* glsl */ `
uniform vec4 uTile; out vec3 vP; out vec2 vT; out vec4 vM;
uniform mat4 uMirVP; uniform float uLevel;
void main(){
  vec2 t = position.xy; vec3 p = vec3(uTile.x + t.x * uTile.z, uLevel, uTile.y + t.y * uTile.z);
  vP = p; vT = t; vM = uMirVP * vec4(p.x, 0.0, p.z, 1.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FRAG = /* glsl */ `
precision highp float;
in vec3 vP; in vec2 vT; in vec4 vM; out vec4 outColor;
${COMMON}
${SHADOW}
uniform sampler2D uMap; uniform vec2 uMapN; uniform sampler2D uMir; uniform float uHasMir; uniform float uIce; uniform vec3 uDeep; uniform float uRain;
vec3 wave(vec2 p, float s, vec2 dir, float sp){
  vec2 q = p * s + dir * uTime * sp; vec2 e = vec2(1.0 / 128.0, 0.0);
  float a = texture(uNoise, q).g, b = texture(uNoise, q + e.xy).g, c = texture(uNoise, q + e.yx).g;
  return vec3(a - b, a - c, a);
}
void main(){
  vec2 tuv = (vT * (uMapN.x - 1.0) + 0.5) / uMapN.x;
  float bed = texture(uMap, tuv).a * 9.0 - 6.0;   // ground height under the water
  float depth = uIce > 0.5 ? 0.12 - bed : -bed;
  if (depth < 0.0) discard;
  vec2 W = vP.xz + uOrg;
  vec3 v = uCam - vP; float dist = length(v); v /= dist;
  vec4 n0 = texture(uNoise, W * 0.004);
  if (uIce > 0.5) {
    vec4 n1 = texture(uNoise, W * 0.021), n2 = texture(uNoise, W * 0.31);
    float drift = smoothstep(0.30, 0.62, n1.r * 0.7 + n0.g * 0.3 + (n2.r - 0.5) * 0.25);
    float crack = smoothstep(0.018, 0.0, abs(texture(uNoise, W * 0.013 + n1.gb * 0.06).b - 0.5)) * 0.6 + smoothstep(0.012, 0.0, abs(texture(uNoise, W * 0.05).r - 0.47)) * 0.35;
    vec3 N = normalize(vec3((n2.r - 0.5) * 0.10 * drift, 1.0, (n2.g - 0.5) * 0.10 * drift));
    vec3 ice = mix(vec3(0.05, 0.12, 0.15), vec3(0.24, 0.35, 0.40), n1.b * 0.6 + smoothstep(1.0, 0.0, depth) * 0.4) + crack * 0.25;
    vec3 alb = mix(ice, vec3(0.86, 0.89, 0.94), drift);
    float sh = sunShadow(vP, vec3(0.0, 1.0, 0.0));
    vec3 c = alb * (uSunCol * max(dot(N, uSun), 0.0) * sh + ambient(N)) / PI;
    float fr = 0.03 + 0.97 * pow(1.0 - max(dot(v, N), 0.0), 5.0);
    c = mix(c, skyLut(reflect(-v, N)), fr * (1.0 - drift) * 0.85);
    float sp = pow(max(dot(N, normalize(v + uSun)), 0.0), 260.0) * 6.0; c += uSunCol * sp * sh * (1.0 - drift) * 0.08;
    if (uThermal > 0.5) { outColor = vec4(thermal(alb * 0.2, 0.0), 1.0); return; }
    outColor = vec4(haze(c, vP), smoothstep(0.0, 0.05, depth)); return;
  }
  float calm = mix(0.35, 1.0, clamp(uWind.z, 0.0, 1.0));
  vec3 a = wave(W, 0.045, vec2(0.8, 0.5), 0.012), b = wave(W, 0.13, vec2(-0.5, 0.9), 0.022), c3 = wave(W, 0.51, vec2(0.3, -0.8), 0.05);
  float fade = 1.0 / (1.0 + dist * 0.010);
  vec2 g = (a.xy * 1.6 + b.xy * 1.5 * fade + c3.xy * 1.0 * fade * fade) * calm;
  if (uRain > 0.01) { vec3 r = wave(W, 2.3, vec2(0.0, 1.0), 0.6); g += r.xy * uRain * fade * fade * 2.0; }
  vec3 N = normalize(vec3(g.x, 0.55, g.y));
  vec3 Nr = normalize(mix(vec3(0.0, 1.0, 0.0), N, mix(1.0, 0.35, smoothstep(30.0, 600.0, dist))));
  float fr = 0.02 + 0.98 * pow(1.0 - max(dot(v, Nr), 0.0), 5.0);
  vec3 R = reflect(-v, Nr); R.y = abs(R.y);
  vec3 refl = skyLut(R);
  if (uHasMir > 0.5 && vM.w > 0.0) {
    vec2 m = vM.xy / vM.w * 0.5 + 0.5; m.x = 1.0 - m.x; m += Nr.xz * vec2(0.055, 0.085) * (0.35 + 0.65 * fade);
    refl = mix(texture(uMir, clamp(m, 0.002, 0.998)).rgb, refl, smoothstep(900.0, 1400.0, dist));
  }
  // body colour: shallow water shows the bed, deep water swallows it
  vec3 absorb = exp(-max(depth, 0.0) * vec3(1.25, 0.62, 0.55) * 1.1);
  vec3 light = uSunCol * max(uSun.y, 0.0) * 0.8 + uAmbUp;
  vec3 bedc = vec3(0.12, 0.105, 0.075) * (0.7 + 0.6 * texture(uNoise, W * 0.4).r) * light / PI;
  vec3 body = mix(uDeep * light / PI, bedc, absorb);
  float sh = sunShadow(vP, vec3(0.0, 1.0, 0.0));
  vec3 col = mix(body * mix(0.6, 1.0, sh), refl, fr);
  float sp = pow(max(dot(N, normalize(v + uSun)), 0.0), 420.0) * 22.0;
  col += uSunCol * min(sp, 10.0) * sh * 0.05;
  float foam = smoothstep(0.16, 0.02, depth) * smoothstep(0.42, 0.72, texture(uNoise, W * 0.6 + uTime * 0.012).r) * 0.35;
  col = mix(col, vec3(0.6) * light / PI, foam);
  float alpha = smoothstep(0.0, 0.10, depth);
  if (uThermal > 0.5) { outColor = vec4(thermal(vec3(0.02), 0.0), 1.0); return; }
  outColor = vec4(haze(col, vP), alpha);
}`;

export class Water {
  constructor(scene, U, terrain, ice) {
    this.scene = scene; this.terrain = terrain; this.U = U;
    this.geo = new THREE.PlaneGeometry(1, 1, 1, 1);
    const p = this.geo.attributes.position; for (let i = 0; i < p.count; i++) p.setXY(i, p.getX(i) + 0.5, p.getY(i) + 0.5);
    this.geo.index.array.reverse();
    this.WU = { uMirVP: { value: new THREE.Matrix4() }, uMir: { value: null }, uHasMir: { value: 0 }, uIce: { value: ice ? 1 : 0 }, uDeep: { value: new THREE.Vector3(0.010, 0.028, 0.030) }, uLevel: { value: ice ? 0.12 : 0 }, uRain: { value: 0 } };
    this.group = new THREE.Group(); scene.add(this.group); // no order for the group itself: it would put the water over rain, splashes and everything else
    terrain.onTile = (t) => this.add(t);
    const drop = terrain.drop.bind(terrain);
    terrain.drop = (t) => { if (t.water) { this.group.remove(t.water); t.water.material.dispose(); t.water = null; } drop(t); };
  }

  add(t) {
    if (t.min > (this.WU.uIce.value ? 0.12 : 0)) return;
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: true, side: THREE.DoubleSide,
      uniforms: { ...this.U, ...this.WU, uTile: { value: t.mesh.material.uniforms.uTile.value }, uMap: { value: t.map }, uMapN: { value: new THREE.Vector2(t.n, 0) } }
    });
    const w = new THREE.Mesh(this.geo, m); w.matrixAutoUpdate = false; w.frustumCulled = false; w.renderOrder = 60; w.visible = false; w.layers.set(3);
    t.water = w; w.tile = t; this.group.add(w);
  }

  // returns true when water near enough to show reflections is in view
  update(frustum, eye) {
    let any = false;
    for (const w of this.group.children) {
      const t = w.tile; let v = !!(t.next && t.mesh);
      if (v) { const s = t.mesh.geometry.boundingSphere; v = frustum.intersectsSphere(s); }
      w.visible = v; if (v && !any) { const s = t.mesh.geometry.boundingSphere; any = s.center.distanceTo(eye) - s.radius < 1400; }
    }
    return any;
  }

  bind(engine) {
    this.WU.uHasMir.value = engine.mir && engine.mirVP ? 1 : 0;
    this.WU.uMir.value = engine.mir ? engine.mir.texture : null;
    if (engine.mirVP) this.WU.uMirVP.value.copy(engine.mirVP);
  }
}

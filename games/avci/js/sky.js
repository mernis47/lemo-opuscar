// Physically based sky: Rayleigh + Mie + ozone scattering drawn into a small
// lookup map each time the sun moves; clouds, sun, moon and stars on a dome.
import * as THREE from '../lib/three.module.js';
import { COMMON, FS_VERT } from './glsl.js';

const RP = 6360e3, RA = 6460e3;
const BR = [5.8e-6, 13.5e-6, 33.1e-6], BO = [0.65e-6, 1.88e-6, 0.085e-6];
const HR = 8000, HM = 1200;

const LUT_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform vec3 uS; uniform float uTurb; uniform float uPower; uniform vec3 uNight; uniform vec4 uGrey; // light and share of a closed sky
const float RP = 6360e3; const float RA = 6460e3;
const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6); const vec3 BO = vec3(0.65e-6, 1.88e-6, 0.085e-6);
float hit(vec3 o, vec3 d, float r){ float b = dot(o, d); float c = dot(o, o) - r * r; float h = b * b - c; return h < 0.0 ? -1.0 : -b + sqrt(h); }
float ground(vec3 o, vec3 d){ float b = dot(o, d); float c = dot(o, o) - RP * RP; float h = b * b - c; return (h < 0.0 || b > 0.0) ? -1.0 : -b - sqrt(h); }
vec3 dens(float h){ return vec3(exp(-h / 8000.0), exp(-h / 1200.0), max(0.0, 1.0 - abs(h - 25000.0) / 15000.0)); }
vec3 toSun(vec3 p, vec3 s){
  float t = hit(p, s, RA); float dt = t / 8.0; vec3 od = vec3(0.0);
  for (int i = 0; i < 8; i++){ float h = length(p + s * (float(i) + 0.5) * dt) - RP; od += dens(max(h, 0.0)) * dt; }
  float bM = 4.4e-6 * uTurb;
  vec3 T = exp(-(BR * od.x + bM * od.y + BO * od.z));
  float g = dot(p, s) / length(p); // below the horizon: earth shadow, softened
  float sh = smoothstep(-0.06, 0.02, g + sqrt(max(0.0, 1.0 - RP * RP / dot(p, p))));
  return T * sh;
}
void main(){
  vec2 q = (vUv - 0.008) / 0.984;
  float a = 2.0 * asin(clamp(q.x, 0.0, 1.0));
  float w = q.y * 2.0 - 1.0; float y = sign(w) * w * w;
  y = max(y, -0.02);
  float r = sqrt(max(0.0, 1.0 - y * y));
  vec2 sh = normalize(uS.xz + vec2(1e-5, 0.0));
  vec2 pr = vec2(-sh.y, sh.x);
  vec2 hz = sh * cos(a) + pr * sin(a);
  vec3 d = vec3(hz.x * r, y, hz.y * r);
  vec3 o = vec3(0.0, RP + 300.0, 0.0);
  float t = hit(o, d, RA);
  float mu = dot(d, uS); float g = 0.80;
  float pR = 0.0596831 * (1.0 + mu * mu);
  float pM = 0.1193662 * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(max(1e-4, 1.0 + g * g - 2.0 * g * mu), 1.5));
  float bM = 4.0e-6 * uTurb;
  vec3 od = vec3(0.0), L = vec3(0.0); float pt = 0.0;
  for (int i = 0; i < 28; i++){
    float f = (float(i) + 1.0) / 28.0; float te = t * f * f; float dt = te - pt; vec3 p = o + d * (pt + dt * 0.5); pt = te;
    float h = max(0.0, length(p) - RP); vec3 k = dens(h) * dt; od += k;
    vec3 T = exp(-(BR * od.x + bM * 1.1 * od.y + BO * od.z));
    vec3 S = toSun(p, uS);
    vec3 ms = mix(S, vec3(dot(S, vec3(0.333))), 0.35);
    L += T * (S * (BR * k.x * pR + bM * k.y * pM) + ms * (BR * k.x + bM * k.y) * 0.052);
  }
  L = L * uPower + uNight * (0.45 + 0.55 * (1.0 - max(y, 0.0)));
  outColor = vec4(mix(L, uGrey.rgb * (1.06 - 0.22 * max(y, 0.0)), uGrey.a), 1.0);
}`;

const DOME_VERT = /* glsl */ `
out vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }
`;
const DOME_FRAG = /* glsl */ `
precision highp float;
in vec3 vDir; out vec4 outColor;
${COMMON}
uniform vec4 uCloud;    // cover, thickness, high cloud cover, dimming
uniform vec3 uMoon; uniform float uStars; uniform float uSunDisk; uniform vec4 uMoonCol; // a = how clear the sky is
uniform vec2 uDrift;
float n(vec2 p){ return texture(uNoise, p).r; }
float shape(vec2 p){
  float a = n(p * 0.045 + uDrift * 0.045) * 0.54;
  a += n(p * 0.13 + uDrift * 0.14) * 0.26;
  a += n(p * 0.39 + uDrift * 0.41) * 0.13;
  a += n(p * 1.17 + uDrift * 1.3) * 0.07;
  return a;
}
void main(){
  vec3 d = normalize(vDir);
  vec3 col = skyLut(d);
  float mu = dot(d, uSun);
  // stars and moon
  if (uStars > 0.01 && d.y > 0.0){
    vec3 q = d * 210.0; vec3 c = floor(q); float h = hash12(c.xy + c.z * 37.7);
    float s = smoothstep(0.9965, 1.0, h) * smoothstep(0.55, 0.1, length(fract(q) - 0.5));
    col += s * uStars * vec3(0.75, 0.85, 1.0) * (0.4 + h) * smoothstep(0.0, 0.2, d.y);
  }
  float mm = dot(d, uMoon);
  if (mm > 0.9995) { float r = sqrt(1.0 - mm) / sqrt(1.0 - 0.99995); float f = smoothstep(1.0, 0.94, r); col += uMoonCol.a * (uMoonCol.rgb + dot(col, vec3(0.30, 0.59, 0.11)) * vec3(0.42, 0.40, 0.36)) * (0.75 + 0.35 * n(d.xz * 9.0)) * f; } // pale by day, never darker than the sky around it
  // sun disk
  float disk = smoothstep(0.999945, 0.99997, mu);
  vec3 sunc = uSunCol * uSunDisk;
  // clouds on a high plane
  float T = 1.0; vec3 cl = vec3(0.0);
  if (d.y > 0.012){
    vec2 p = d.xz / (d.y + 0.055) * 1.65;
    float far = smoothstep(0.02, 0.16, d.y);
    float base = shape(p);
    float cov = 1.0 - uCloud.x;
    float dens = smoothstep(cov, cov + 0.22, base);
    if (dens > 0.001){
      vec2 ld = uSun.xz / (abs(uSun.y) + 0.25) * 0.09;
      float sh = smoothstep(cov, cov + 0.30, shape(p + ld)) * 0.62 + smoothstep(cov, cov + 0.35, shape(p + ld * 2.4)) * 0.38;
      float thick = dens * uCloud.y;
      float lit = exp(-sh * uCloud.y * 1.35);
      float silver = pow(max(mu, 0.0), 14.0) * 1.7 * exp(-thick * 1.5);
      vec3 amb = mix(uAmbSide, uAmbUp, 0.6) * 0.36;
      vec3 c = uSunCol * (0.115 * lit + 0.13 * silver) + amb * (1.0 - 0.35 * thick * dens);
      c *= uCloud.w * (1.0 - (base - 0.5) * 1.1 * smoothstep(0.80, 0.92, uCloud.x)); // a closed sky keeps its lighter and darker parts
      float al = 1.0 - exp(-thick * 2.6);
      T = 1.0 - al * far; cl = c * al * far;
    }
    // thin high cloud
    float hi = n(p * vec2(0.03, 0.085) + uDrift * 0.02) * n(p * vec2(0.09, 0.27) + uDrift * 0.05 + 0.37);
    float hc = smoothstep(0.22, 0.55, hi) * uCloud.z * far;
    col += (uSunCol * (0.035 + 0.10 * pow(max(mu, 0.0), 8.0)) + uAmbUp * 0.05) * hc;
  }
  col = col * T + cl + sunc * disk * T * T * 60.0;
  if (uFog.z > 1e-5) col = mix(skyLut(normalize(vec3(d.x, max(d.y, 0.0) * 0.6 + 0.03, d.z))), col, exp(-min(uFog.z * (16.0 - mistF(abs(uCam.y))) / max(d.y + 0.02, 0.012), 9.0)));
  if (uThermal > 0.5) col = thermal(col * 0.2, 0.0);
  outColor = vec4(col, 1.0);
}`;

export class Sky {
  constructor(renderer, U, noiseTex) {
    this.r = renderer;
    this.U = U;
    this.rt = new THREE.WebGLRenderTarget(192, 96, {
      type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false
    });
    this.lutMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: LUT_FRAG, depthTest: false, depthWrite: false,
      uniforms: { uS: { value: new THREE.Vector3(0, 1, 0) }, uTurb: { value: 2 }, uPower: { value: 20 }, uNight: { value: new THREE.Vector3() }, uGrey: { value: new THREE.Vector4() } }
    });
    this.fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lutMat);
    this.fs.frustumCulled = false;
    this.fsScene = new THREE.Scene(); this.fsScene.add(this.fs);
    this.fsCam = new THREE.Camera();
    U.uSkyLut.value = this.rt.texture;
    U.uNoise.value = noiseTex;
    this.domeU = {
      uCloud: { value: new THREE.Vector4(0.35, 1, 0.4, 1) }, uMoon: { value: new THREE.Vector3(0, -1, 0) }, uStars: { value: 0 },
      uSunDisk: { value: 1 }, uMoonCol: { value: new THREE.Vector4(1, 1, 1, 1) }, uDrift: { value: new THREE.Vector2() }
    };
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: { ...U, ...this.domeU }
    });
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 50; // after the ground, so hidden sky costs nothing
    this.last = new THREE.Vector3(9, 9, 9);
    this.lastKey = '';
    this.sunDir = new THREE.Vector3();
    this.moonDir = new THREE.Vector3();
  }

  // Light reaching a ground point from direction s: transmittance through the air
  static sunTransmittance(sy, turb) {
    const y = Math.max(sy, -0.03);
    const out = [0, 0, 0];
    const n = 24;
    let o = [0, 0, 0];
    const py = RP + 300, dy = y, dx = Math.sqrt(1 - y * y);
    const b = py * dy, c = py * py - RA * RA, t = -b + Math.sqrt(b * b - c);
    const dt = t / n;
    for (let i = 0; i < n; i++) {
      const q = (i + 0.5) * dt, X = dx * q, Y = py + dy * q, h = Math.max(0, Math.hypot(X, Y) - RP);
      o[0] += Math.exp(-h / HR) * dt; o[1] += Math.exp(-h / HM) * dt; o[2] += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * dt;
    }
    for (let k = 0; k < 3; k++) out[k] = Math.exp(-(BR[k] * o[0] + 4.4e-6 * turb * o[1] + BO[k] * o[2]));
    return out;
  }

  // Same scattering integral as the shader, for the ambient light
  static radiance(d, s, turb, power, steps = 14) {
    const L = [0, 0, 0], od = [0, 0, 0];
    const y = Math.max(d.y, 0.01), py = RP + 300;
    const b = py * y, c = py * py - RA * RA, t = -b + Math.sqrt(b * b - c);
    const mu = d.x * s.x + y * s.y + d.z * s.z, g = 0.8;
    const pR = 0.0596831 * (1 + mu * mu);
    const pM = 0.1193662 * ((1 - g * g) * (1 + mu * mu)) / ((2 + g * g) * Math.pow(Math.max(1e-4, 1 + g * g - 2 * g * mu), 1.5));
    const bM = 4e-6 * turb;
    let pt = 0;
    for (let i = 0; i < steps; i++) {
      const f = (i + 1) / steps, te = t * f * f, dt = te - pt, m = pt + dt / 2; pt = te;
      const X = d.x * m, Y = py + y * m, Z = d.z * m, R = Math.hypot(X, Y, Z), h = Math.max(0, R - RP);
      const k0 = Math.exp(-h / HR) * dt, k1 = Math.exp(-h / HM) * dt, k2 = Math.max(0, 1 - Math.abs(h - 25000) / 15000) * dt;
      od[0] += k0; od[1] += k1; od[2] += k2;
      // transmittance to the sun from height h (short march)
      const cs = (X * s.x + Y * s.y + Z * s.z) / R;
      const sm = Math.min(1, Math.max(0, (cs + Math.sqrt(Math.max(0, 1 - (RP * RP) / (R * R))) + 0.06) / 0.08));
      const sh = sm * sm * (3 - 2 * sm);
      const bb = R * cs, cc = R * R - RA * RA, tt = -bb + Math.sqrt(Math.max(0, bb * bb - cc));
      let q0 = 0, q1 = 0, q2 = 0;
      for (let j = 0; j < 6; j++) {
        const u = (j + 0.5) / 6 * tt, hh = Math.max(0, Math.sqrt(R * R + u * u + 2 * R * u * cs) - RP);
        q0 += Math.exp(-hh / HR); q1 += Math.exp(-hh / HM); q2 += Math.max(0, 1 - Math.abs(hh - 25000) / 15000);
      }
      const ds = tt / 6;
      const S = [0, 0, 0];
      for (let k = 0; k < 3; k++) S[k] = Math.exp(-(BR[k] * q0 + 4.4e-6 * turb * q1 + BO[k] * q2) * ds) * sh;
      const av = (S[0] + S[1] + S[2]) / 3;
      for (let k = 0; k < 3; k++) {
        const T = Math.exp(-(BR[k] * od[0] + bM * 1.1 * od[1] + BO[k] * od[2]));
        const ms = S[k] * 0.65 + av * 0.35;
        L[k] += T * (S[k] * (BR[k] * k0 * pR + bM * k1 * pM) + ms * (BR[k] * k0 + bM * k1) * 0.052);
      }
    }
    return [L[0] * power, L[1] * power, L[2] * power];
  }

  // how high the sun stands at an hour, and how dark it is then (0 day, 1 night)
  static height(hour, maxEl, dayLen) {
    const half = dayLen / 2, t = (hour - 12.5) / half; // -1 sunrise, 1 sunset
    if (Math.abs(t) <= 1) return Math.cos((t * Math.PI) / 2) * maxEl;
    let h2 = hour - 0.5; if (h2 > 12) h2 -= 24; return -Math.cos((h2 / (12 - half)) * Math.PI / 2) * 0.6;
  }
  static dark(hour, maxEl, dayLen) { return 1 - Math.min(1, Math.max(0, (Math.sin(Sky.height(hour, maxEl, dayLen)) + 0.07) / 0.14)); }

  // hour 0..24, noon height of the sun by season, weather { cover, thick, high, fog, dim, mist }
  update(hour, maxEl, dayLen, w, groundCol, force) {
    const el = Sky.height(hour, maxEl, dayLen);
    const az = ((hour - 12.5) / 24) * Math.PI * 2 + Math.PI; // south at noon (+z is south)
    const S = this.sunDir.set(-Math.sin(az) * -Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    const maz = az + Math.PI * 0.82;
    const mel = 0.75 * Math.cos(((((hour + 12) % 24) - 12.5) / 24) * Math.PI * 2) + 0.12;
    this.moonDir.set(Math.sin(maz) * Math.cos(mel), Math.sin(mel), -Math.cos(maz) * Math.cos(mel)).normalize();
    const key = hour.toFixed(2) + '|' + maxEl + '|' + [w.cover, w.thick, w.fog, w.dim, w.mist * 0.2].map(v => v.toFixed(2)).join();
    if (!force && key === this.lastKey) return;
    this.lastKey = key;
    const U = this.U;
    const useMoon = S.y < -0.045;
    const L = useMoon ? this.moonDir : S;
    const turb = 1.6 + w.fog * 7 + (1 - Math.min(1, Math.max(0, S.y * 3))) * 0.8;
    const power = 20;
    const skyS = S;
    const cloudShade = 1 - 0.9 * Math.min(1, Math.max(0, (w.cover - 0.52) / 0.3)) * Math.min(1, w.thick);
    const lu = this.lutMat.uniforms;
    lu.uS.value.copy(skyS); lu.uTurb.value = turb; lu.uPower.value = power;
    const nightA = 1 - Math.min(1, Math.max(0, (S.y + 0.16) / 0.16));
    const ng = 0.010 * nightA * (0.45 + 0.55 * Math.max(0, this.moonDir.y));
    lu.uNight.value.set(ng * 0.62, ng * 0.85, ng * 1.35);
    U.uSun.value.copy(L);
    if (useMoon) {
      const m = 0.055 * Math.max(0, Math.min(1, this.moonDir.y * 4)) * cloudShade;
      U.uSunCol.value.set(m * 0.72, m * 0.86, m * 1.1);
    } else {
      const T = Sky.sunTransmittance(S.y, turb * 0.75);
      const k = power * cloudShade * Math.min(1, Math.max(0, (S.y + 0.045) / 0.06));
      U.uSunCol.value.set(T[0] * k, T[1] * k * 0.985, T[2] * k * 0.95);
    }
    // ambient: average the sky over a few directions
    const up = [0, 0, 0], side = [0, 0, 0];
    const D = new THREE.Vector3();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      D.set(Math.cos(a) * 0.55, 0.835, Math.sin(a) * 0.55);
      const c = Sky.radiance(D, skyS, turb, power);
      D.set(Math.cos(a) * 0.97, 0.243, Math.sin(a) * 0.97);
      const e = Sky.radiance(D, skyS, turb, power);
      for (let k = 0; k < 3; k++) { up[k] += c[k] / 6; side[k] += e[k] / 6; }
    }
    const over = Math.min(1, w.cover * 1.15) * Math.min(1, w.thick);
    const lum = v => v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11;
    const cu = lum(up) * (1 + over * 1.1) + Math.max(0, S.y) * over * 1.4, cs = lum(side) * (1 + over * 0.4) + Math.max(0, S.y) * over * 1.0;
    const nA = [ng * 0.75, ng * 0.95, ng * 1.35];
    const PIx = 9.2;
    const A = (v, g, m) => { const l = lum(v); return v.map((q, k) => { const c = q + (l - q) * 0.5; return ((c + (g - c) * over * 0.8) * m * w.dim + nA[k] * 1.15) * PIx; }); };
    const u = A(up, cu, 1), s2 = A(side, cs, 0.72);
    U.uAmbUp.value.fromArray(u); U.uAmbSide.value.fromArray(s2);
    const cq = Math.min(1, Math.max(0, (w.cover - 0.58) / 0.32)), shut = Math.max(cq * cq * (3 - 2 * cq) * Math.min(1, w.thick), Math.min(0.55, w.mist * 0.11)), gl = lum(s2) * 0.125;
    lu.uGrey.value.set(gl * (0.97 + 0.03 * nightA), gl, gl * (1.04 + 0.12 * nightA), shut * 0.94);
    this.r.setRenderTarget(this.rt); this.r.render(this.fsScene, this.fsCam); this.r.setRenderTarget(null);
    const sunG = Math.max(0, L.y);
    const gr = groundCol;
    U.uAmbDown.value.set(
      gr[0] * (U.uSunCol.value.x * sunG * 0.55 + u[0] * 0.8), gr[1] * (U.uSunCol.value.y * sunG * 0.55 + u[1] * 0.8), gr[2] * (U.uSunCol.value.z * sunG * 0.55 + u[2] * 0.8)
    );
    const dU = this.domeU;
    dU.uCloud.value.set(0.30 + w.cover * 0.52 + Math.max(0, w.cover - 0.84) * 1.7, 0.5 + w.thick * 1.6, w.high, w.dim);
    dU.uMoon.value.copy(this.moonDir); dU.uStars.value = nightA * 0.05 * (1 - over);
    dU.uSunDisk.value = useMoon ? 0 : cloudShade;
    { const m = nightA * 1.2 + 0.25; dU.uMoonCol.value.set(0.16 * m, 0.17 * m, 0.19 * m, Math.max(0, 1 - shut * 1.3)); }
    // exposure follows the light like an eye would
    const ev = lum([U.uSunCol.value.x, U.uSunCol.value.y, U.uSunCol.value.z]) * (0.25 + 0.75 * sunG) * 0.32 + lum(u) * 0.55;
    this.targetExposure = 1.75 / Math.pow(Math.max(ev, 0.004), 0.84);
    this.targetExposure = Math.min(this.targetExposure, 16);
  }
}

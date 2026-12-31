// Draws animals: skinned body with fur, antlers, wounds; two levels of detail.
import * as THREE from '../lib/three.module.js';
import { COMMON, SHADOW } from './glsl.js';
import { LAYER } from './engine.js';
import { Rig, BONES } from './rig.js';
import { buffer, loadTexture } from './assets.js';
import { shared, wear } from './share.js';

export const SKIN = /* glsl */ `
in vec4 aB; in vec4 aW; uniform vec4 uB[${BONES * 3}];
void skin(inout vec3 p, inout vec3 n){
  ivec4 b = ivec4(aB + 0.5) * 3; vec4 w = aW / 255.0;
  vec4 r0 = uB[b.x] * w.x + uB[b.y] * w.y + uB[b.z] * w.z + uB[b.w] * w.w;
  vec4 r1 = uB[b.x + 1] * w.x + uB[b.y + 1] * w.y + uB[b.z + 1] * w.z + uB[b.w + 1] * w.w;
  vec4 r2 = uB[b.x + 2] * w.x + uB[b.y + 2] * w.y + uB[b.z + 2] * w.z + uB[b.w + 2] * w.w;
  p = vec3(dot(r0, vec4(p, 1.0)), dot(r1, vec4(p, 1.0)), dot(r2, vec4(p, 1.0)));
  n = normalize(vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n)));
}`;
const VERT = /* glsl */ `
in vec4 aN; in vec4 aC;
${SKIN}
uniform float uQ; uniform float uFur; uniform float uShells; uniform vec4 uUv; uniform vec3 uWindB;
out vec3 vP; out vec3 vN; out vec3 vR; out vec3 vRn; out vec4 vC; out vec2 vT; out float vL; flat out vec3 vF;
void main(){
  vF = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
  vec3 p = position * uQ, n = aN.xyz / 127.0; vR = p; vRn = n; vC = aC / 255.0; vT = vec2(p.z * uUv.x + uUv.y, p.y * uUv.z + uUv.w);
  skin(p, n);
  vec4 w = modelMatrix * vec4(p, 1.0); vec3 wn = normalize(mat3(modelMatrix) * n);
  float t = uShells > 0.5 ? (float(gl_InstanceID)) / uShells : 0.0; vL = t;
  float len = uFur * vC.a * 2.1;
  w.xyz += wn * len * t + (uWindB - vec3(0.0, 0.55, 0.0)) * len * t * t * 0.55;
  vP = w.xyz; vN = wn; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */ `
precision highp float;
in vec3 vP; in vec3 vN; in vec3 vR; in vec3 vRn; in vec4 vC; in vec2 vT; in float vL; flat in vec3 vF; out vec4 outColor;
${COMMON}
${SHADOW}
uniform vec4 uEyeP; uniform vec4 uNose; uniform vec4 uBand; uniform vec2 uEven; uniform sampler2D uTex; uniform float uDeep; uniform float uFar; uniform float uClear; uniform vec4 uTone; uniform vec4 uHue; uniform vec4 uW0; uniform vec4 uW1; uniform vec4 uW2; uniform float uShells; uniform float uHeat; uniform float uGrain; uniform float uWetB; uniform vec4 uSnowB;
float blood(vec4 w, vec3 r, float nz){
  if (w.w <= 0.0) return 0.0; vec3 d = r - w.xyz; float a = smoothstep(w.w, w.w * 0.25, length(d) + (nz - 0.5) * w.w * 0.9);
  float run = smoothstep(w.w * 0.55, 0.0, abs(d.z + (nz - 0.5) * w.w * 0.5)) * step(d.y, 0.0) * smoothstep(-w.w * 5.0, -w.w, d.y) * step(0.0, d.x * w.x + 0.02);
  return clamp(a + run * 0.85, 0.0, 1.0);
}
void main(){
  vec3 N = normalize(vN), rn = normalize(vRn);
  vec3 tex = texture(uTex, vT).rgb; vec3 vc = vC.rgb * vC.rgb;
  float side = smoothstep(0.22, 0.62, abs(rn.x)); vec3 alb = pow(max(mix(vc, tex, side), vec3(1e-4)), vec3(uDeep)); // dark parts deepen, white marks stay white
  // strands of fur: a fine pattern that follows the body
  vec2 g = abs(rn.x) > 0.5 ? vR.zy : (abs(rn.y) > 0.6 ? vR.zx : vR.yx);
  vec2 gs = g * uGrain * 0.125, gw = gs + (texture(uNoise, gs * 0.83 + 0.6).rg - 0.5) * 0.10, u1 = vec2(gw.x + gw.y * 0.21, gw.y - gw.x * 0.07) * vec2(13.0, 41.0), u2 = vec2(gw.x - gw.y * 0.17, gw.y + gw.x * 0.09) * vec2(29.0, 97.0) + 0.37;
  float n1 = texture(uNoise, u1).b, n2 = texture(uNoise, u2).g, n3 = texture(uNoise, gw * vec2(2.3, 4.1) + 0.21).b; // hairs, finer hairs, locks
  float s1 = 1.0 - smoothstep(0.015, 0.07, max(fwidth(u1.x), fwidth(u1.y))), s2 = 1.0 - smoothstep(0.015, 0.07, max(fwidth(u2.x), fwidth(u2.y))); // hairs too small to be seen one by one must not leave a pattern
  float strand = 0.5 + (n1 - 0.5) * 0.6 * s1 + (n2 - 0.5) * 0.4 * s2, ey = 0.0;
  if (uEyeP.z > 0.0) { vec2 e = (vR.zy - uEyeP.xy) / uEyeP.z; ey = (1.0 - smoothstep(0.70, 1.05, length(e * vec2(1.0, 1.3)))) * smoothstep(0.12, 0.30, abs(rn.x)); if (vL > 0.0 && ey > 0.2) discard; }
  float band = 0.0, bq = 0.0; if (uBand.w > 0.0) { vec2 q = vR.yz - uBand.xy; bq = dot(q, vec2(sin(uBand.z), cos(uBand.z))) / uBand.w; band = (1.0 - smoothstep(0.90, 1.06, abs(bq))) * step(length(q), 0.17); if (vL > 0.0 && abs(bq) < 1.2 && length(q) < 0.17) discard; } // a dog's collar
  float cov = 1.0; if (uShells > 0.5 && vL > 0.0) { vec2 u3 = vec2(gw.x + gw.y * 0.12, gw.y) * vec2(4.3, 15.0) + 0.13; float w3 = max(fwidth(u3.x), fwidth(u3.y)), s3 = 1.0 - smoothstep(0.05, 0.16, w3), tuft = mix(texture(uNoise, gw * vec2(1.7, 4.6) + 0.7).b, mix(texture(uNoise, u3).b, n1, 0.55 * s1), s3), t = vL * 0.80 + 0.10; cov = clamp((tuft - t) / max(fwidth(tuft), 0.03) + 0.5, 0.0, 1.0); if (cov < 0.05) discard; }
  if (uBand.w > 0.0) { float gr = smoothstep(0.045, 0.16, dot(alb, vec3(0.3, 0.59, 0.11))) * (1.0 - side); alb *= mix(1.0, 0.36 + 1.30 * smoothstep(0.34, 0.66, texture(uNoise, gw * vec2(9.0, 5.0)).b), gr * (1.0 - 0.7 * uFar)); } // roan: dark and white hairs mixed, also where the photograph does not reach
  float hgt = dot(tex, vec3(0.3, 0.59, 0.11)) * side * 0.045 + (strand * 0.0045 + n3 * 0.012) * (1.0 - 0.45 * side) * (1.0 - uFar); // light and dark hairs of the photograph lie at different heights: the sun of the hour plays over them
  alb *= mix(1.0, 0.64 + 0.72 * strand, mix(0.9, 0.55, side)) * (1.0 + (n3 - 0.5) * mix(0.42, 0.16, side));
  alb *= mix(0.62, 1.12, uShells > 0.5 ? vL * 0.75 + 0.35 : 0.72);
  // season and individual
  alb *= uTone.rgb; float lum = dot(alb, vec3(0.3, 0.59, 0.11)); alb = mix(alb, uHue.rgb * lum, uHue.a * smoothstep(0.012, 0.05, lum) * (1.0 - smoothstep(0.26, 0.50, lum))); // the coat's own colour, without touching black legs and white marks
  alb = max(mix(vec3(lum), alb, uTone.w + 0.25 * uFar), vec3(0.0)); alb *= mix(1.0, uEven.y / max(lum, 0.004), uEven.x * smoothstep(uEven.y * 0.6, uEven.y * 1.6, lum)); // a coat of one colour: no pale back
  float b = max(blood(uW0, vR, n1), max(blood(uW1, vR, n1), blood(uW2, vR, n1)));
  alb = mix(alb, vec3(0.16, 0.006, 0.004), b * 0.93);
  alb *= 1.0 - 0.38 * uWetB;
  float sn = uSnowB.x * smoothstep(0.55, 0.95, N.y + n1 * 0.3 - 0.1); alb = mix(alb, vec3(0.8, 0.84, 0.9), sn);
  if (band > 0.0) { float e = smoothstep(0.80, 0.70, abs(bq)), box = smoothstep(0.80, 0.86, rn.y); vec3 c = mix(vec3(0.42, 0.055, 0.004), vec3(1.0, 0.17, 0.008), e); c = mix(c, vec3(0.62, 0.64, 0.60), smoothstep(0.26, 0.18, abs(bq))); c = mix(c, vec3(0.02), box); alb = mix(alb, c * (0.86 + 0.28 * n2), band); }
  vec3 v = normalize(uCam - vP), h = normalize(v + uSun);
  float sh = sunShadow(vP, N); vec3 N0 = N;
  { vec3 px = dFdx(vP), py = dFdy(vP), r1 = cross(py, N), r2 = cross(N, px); float det = dot(px, r1); vec3 gr = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2); vec3 b1 = abs(det) * N - gr; if (vL <= 0.0 && dot(b1, b1) > 0.0) N = normalize(mix(N, normalize(b1), 0.8)); }
  float nl = dot(N, uSun);
  float wrap = clamp((nl + 0.22) / 1.22, 0.0, 1.0);
  float ao = 0.56 + 0.44 * smoothstep(-0.95, 0.30, N0.y);
  vec3 am = ambient(N) * ao + uAmbSide * (0.18 + 0.14 * uFar) * max(dot(N, v), 0.0); am = mix(am, vec3(dot(am, vec3(0.3, 0.59, 0.11))), 0.55); // blue shade must not turn a coat grey
  vec3 col = alb * (uSunCol * wrap * sh + am) / PI; // some light always comes from the hunter's side, so the shape can be read against the sun
  float rim = pow(1.0 - max(dot(N, v), 0.0), 3.0);
  col += (uSunCol * sh * max(0.0, dot(-v, uSun) * 0.5 + 0.35) * 0.055 + uAmbUp * 0.06) * rim * mix(vec3(1.0), alb * 7.0, 0.6); // light caught in the hair
  col += uSunCol * sh * pow(max(dot(N, h), 0.0), mix(14.0, 60.0, max(b, uWetB))) * mix(0.006, 0.05, max(b, uWetB)) * step(0.0, nl);
  { vec3 t = vF * -1.0 - vec3(0.0, 0.42, 0.0); t = normalize(t - N0 * dot(t, N0)); float th = dot(t, h), s = pow(max(1.0 - th * th, 0.0), 22.0) * smoothstep(-0.05, 0.45, dot(N0, uSun)); col += uSunCol * sh * s * (0.010 + alb * 0.075) * (0.45 + 1.1 * strand) * vC.a; } // the sheen that runs along smooth hair
  float nose = uNose.w > 0.0 ? smoothstep(uNose.w, uNose.w * 0.5, distance(vR, uNose.xyz)) * smoothstep(0.045, 0.018, lum) * step(vL, 0.0) : 0.0;
  if (ey + nose > 0.01) { // a living eye: dark, wet, with the sky and the sun in it
    vec2 e = (vR.zy - uEyeP.xy) / max(uEyeP.z, 1e-3); vec3 ne = normalize(N0 + (vF * e.x + vec3(0.0, 1.0, 0.0) * e.y) * 0.55 * ey), r = reflect(-v, ne); float k = max(ey, nose * 0.45);
    col = mix(col, col * mix(1.0, 0.10, uEyeP.w), ey) + (skyLut(normalize(vec3(r.x, abs(r.y) + 0.02, r.z))) * (0.03 + 0.5 * pow(1.0 - max(dot(ne, v), 0.0), 4.0)) * smoothstep(-0.15, 0.25, r.y) + uSunCol * max(sh, 0.15) * pow(max(dot(r, uSun), 0.0), 260.0) * 1.6 + uAmbUp * 0.35 * smoothstep(0.965, 0.985, dot(r, normalize(vec3(uSun.x, 0.9, uSun.z))))) * k; }
  if (uThermal > 0.5) { outColor = vec4(thermal(alb, uHeat * (0.72 + 0.28 * max(dot(N, v), 0.0))), cov); return; }
  outColor = vec4(mix(haze(col, vP), col, uClear * exp(-uFog.z * 400.0)), cov); // falling snow and rain hide an animal less than the land behind it
}`;
export const SHV = /* glsl */ `${SKIN}
uniform float uQ; void main(){ vec3 p = position * uQ, n = vec3(0.0, 1.0, 0.0); skin(p, n); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0); }`;
const HORN_V = /* glsl */ `
in float aG; uniform vec4 uB[${BONES * 3}]; uniform vec4 uHorn; uniform float uHq; out vec3 vP; out vec3 vN; out vec3 vR; out float vG;
void main(){ vec3 q = position * uHorn.x; vR = position; vec3 p = q + uHorn.yzw; int b = 15; vec4 r0 = uB[b], r1 = uB[b + 1], r2 = uB[b + 2];
  p = vec3(dot(r0, vec4(p, 1.0)), dot(r1, vec4(p, 1.0)), dot(r2, vec4(p, 1.0))); vec3 n = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal));
  vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * n); vG = aG; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HORN_F = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vR; in float vG; out vec4 outColor;
${COMMON}
${SHADOW}
uniform vec3 uHornA; uniform vec3 uHornB;
void main(){ vec3 N = normalize(vN); float n = texture(uNoise, vec2(vR.x + vR.z, vR.y) * 3.1).g, n2 = texture(uNoise, vR.zy * 9.0).b;
  vec3 alb = mix(uHornA, uHornB, smoothstep(0.55, 1.0, vG)) * (0.62 + 0.75 * n * n2 * 1.8);
  vec3 v = normalize(uCam - vP), h = normalize(v + uSun); float sh = sunShadow(vP, N), nl = max(dot(N, uSun), 0.0);
  vec3 col = alb * (uSunCol * nl * sh + ambient(N) * 0.85) / PI + uSunCol * sh * nl * pow(max(dot(N, h), 0.0), 40.0) * 0.05;
  if (uThermal > 0.5) { outColor = vec4(thermal(alb, 0.32), 1.0); return; }
  outColor = vec4(haze(col, vP), 1.0); }`;
const HSV = /* glsl */ `uniform vec4 uB[${BONES * 3}]; uniform vec4 uHorn; void main(){ vec3 p = position * uHorn.x + uHorn.yzw; p = vec3(dot(uB[15], vec4(p, 1.0)), dot(uB[16], vec4(p, 1.0)), dot(uB[17], vec4(p, 1.0))); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0); }`;
// the dark place under a body: without it an animal seems to float when the sun is hidden
export const UNDER_V = /* glsl */ `
uniform vec2 uSz; uniform vec3 uCam; out vec2 vU; out vec3 vP;
void main(){ vU = position.xy; vec4 w = modelMatrix * vec4(position.x * uSz.x, 0.0, position.y * uSz.y, 1.0); w.y += 0.03 + distance(w.xyz, uCam) * 0.0012; vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z -= 0.012; }`;
export const UNDER_F = /* glsl */ `
precision highp float; in vec2 vU; in vec3 vP; out vec4 outColor;
${COMMON}
void main(){ float r = length(vU); if (r > 1.0 || uThermal > 0.5) discard; float a = 1.0 - r; outColor = vec4(haze(vec3(0.0), vP), a * a * (1.6 - 0.6 * a) * 0.62); }`;
export const SHF = 'precision mediump float; out vec4 o; void main(){ o = vec4(1.0); }';

// One species' shape, shared by all its animals
export class Hide {
  static pool = new Map();
  static load(id, base = '') { let p = Hide.pool.get(id); if (!p) { p = Hide.read(id, base); Hide.pool.set(id, p); p.catch(() => Hide.pool.delete(id)); } return p; }
  static async read(id, base) {
    const [b, tex] = await Promise.all([buffer(base + `assets/animals/${id}.json`), loadTexture(base + `assets/animals/${id}.webp`, { srgb: true, aniso: 4 })]);
    const n = new DataView(b).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), off = 8 + n;
    return new Hide(id, head, b, off, tex);
  }
  constructor(id, head, b, off, tex) {
    this.id = id; this.head = head; this.tex = tex; this.j = head.j;
    this.lod = ['lod0', 'lod1'].map((k) => {
      const h = head[k], buf = new THREE.InterleavedBuffer(new Uint8Array(b, off + h.vo, h.v * 24), 24);
      const i16 = new THREE.InterleavedBuffer(new Int16Array(b.slice(off + h.vo, off + h.vo + h.v * 24)), 12), i8 = new THREE.InterleavedBuffer(new Int8Array(i16.array.buffer), 24), u8 = new THREE.InterleavedBuffer(new Uint8Array(i16.array.buffer), 24);
      void buf;
      const mk = (inst) => {
        const g = inst ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.InterleavedBufferAttribute(i16, 3, 0)); g.setAttribute('aN', new THREE.InterleavedBufferAttribute(i8, 4, 8));
        g.setAttribute('aC', new THREE.InterleavedBufferAttribute(u8, 4, 12)); g.setAttribute('aB', new THREE.InterleavedBufferAttribute(u8, 4, 16)); g.setAttribute('aW', new THREE.InterleavedBufferAttribute(u8, 4, 20));
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(off + h.io, off + h.io + h.i * 2)), 1));
        return g;
      };
      return { g: mk(false), q: h.q, shell: null, mk };
    });
    const s = this.lod[0].mk(true); s.instanceCount = 7; this.shell = s;
  }
  // denser fur for an eye that comes very close
  fine(n) { if (!this.dense) { this.dense = this.lod[0].mk(true); this.dense.instanceCount = n; } return this.dense; }
}

// where the eyes sit on the resting body: along it, height, radius (m); how much darker than in the photograph
const EYES = { kopek: [0.4288, 0.7461, 0.0074, 0.5], tavsan: [0.184, 0.3098, 0.009, 0.7], tilki: [0.2758, 0.4346, 0.0076, 0.35], cakal: [0.2815, 0.493, 0.0069, 0.4], karaca: [0.3513, 0.8677, 0.0126, 0.7], kurt: [0.4993, 0.8496, 0.0078, 0.2], keci: [0.4601, 0.9825, 0.012, 0.6], alageyik: [0.4374, 1.1766, 0.0156, 0.7], domuz: [0.4466, 0.7652, 0.0124, 0.7], ren: [0.4759, 1.2622, 0.0153, 0.7], geyik: [0.6007, 1.5376, 0.0217, 0.75], ayi: [0.6354, 0.96, 0.0103, 0.7], sigin: [0.6844, 1.7611, 0.0208, 0.8], bizon: [0.9766, 1.5135, 0.0237, 0.8] };
export const FLAT = new THREE.PlaneGeometry(2, 2);
export class Beast {
  // look: { tone:[r,g,b,sat], hue:[r,g,b,strength], deep, scale, horn:{geo, size, at, a, b}, fur, grain }
  constructor(engine, hide, def, look) {
    this.E = engine; this.hide = hide; this.def = def; this.rig = new Rig(def);
    this.node = new THREE.Group(); this.node.matrixAutoUpdate = true;
    const v4 = () => new THREE.Vector4(0, 0, 0, 0);
    this.bones = []; for (let i = 0; i < BONES * 3; i++) this.bones.push(v4());
    this.u = {
      uB: { value: this.bones }, uQ: { value: 1 }, uFur: { value: look.fur || 0.012 }, uShells: { value: 0 }, uUv: { value: v4().fromArray(hide.head.uv) }, uTex: { value: hide.tex },
      uDeep: { value: look.deep || 1 }, uFar: { value: 0 }, uClear: { value: 0 }, uTone: { value: v4().fromArray(look.tone || [1, 1, 1, 1]) }, uHue: { value: v4().fromArray(look.hue || [0, 0, 0, 0]) }, uW0: { value: v4() }, uW1: { value: v4() }, uW2: { value: v4() }, uHeat: { value: 0.95 }, uGrain: { value: look.grain || 7 }, uWetB: { value: 0 }, uSnowB: { value: v4() }, uWindB: { value: new THREE.Vector3() }, uBand: { value: v4() }, uEyeP: { value: v4().fromArray(EYES[hide.id] || [0, 0, 0, 0]) }, uNose: { value: v4().set(hide.j.muz[0], hide.j.muz[1], hide.j.muz[2], hide.head.size[1] * 0.045) }, uEven: { value: new THREE.Vector2().fromArray(look.even || [0, 0.05]) }
    };
    // lit: a part that is seen; the others only throw shadows
    const put = (g, name, u, v, f, lit, o) => wear(new THREE.Mesh(g), shared(engine, name, () => { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...(lit ? engine.U : {}), ...u }, ...o }); m.colorWrite = lit; return m; }), u), a2c = engine.q.msaa > 0;
    this.m = hide.lod.map((l, i) => { const m = put(l.g, 'fur', { ...this.u, uQ: { value: l.q } }, VERT, FRAG, true); m.frustumCulled = false; m.visible = !i; m.renderOrder = 4; this.node.add(m); return m; });
    this.shell = put(look.shells ? hide.fine(look.shells) : hide.shell, 'hair', { ...this.u, uQ: { value: hide.lod[0].q }, uShells: { value: look.shells || 7 } }, VERT, FRAG, true, { alphaToCoverage: a2c }); this.shell.frustumCulled = false; this.shell.visible = false; this.shell.renderOrder = 4; this.shell.layers.set(LAYER.NOMIRROR); this.node.add(this.shell);
    this.sh = put(hide.lod[1].g, 'cast', { uB: this.u.uB, uQ: { value: hide.lod[1].q } }, SHV, SHF, false, { side: THREE.DoubleSide }); this.sh.frustumCulled = false; this.sh.layers.set(LAYER.SHADOW); this.node.add(this.sh);
    this.horn = null;
    if (look.horn) {
      const h = look.horn, hu = { uB: this.u.uB, uHorn: { value: v4().set(h.size, h.at[0], h.at[1], h.at[2]) }, uHornA: { value: new THREE.Vector3().fromArray(h.a || [0.16, 0.10, 0.055]) }, uHornB: { value: new THREE.Vector3().fromArray(h.b || [0.52, 0.45, 0.34]) } };
      this.horn = put(h.geo, 'horn', hu, HORN_V, HORN_F, true); this.horn.frustumCulled = false; this.horn.renderOrder = 4; this.node.add(this.horn);
      this.hs = put(h.geo, 'horncast', { uB: hu.uB, uHorn: hu.uHorn }, HSV, SHF, false); this.hs.frustumCulled = false; this.hs.layers.set(LAYER.SHADOW); this.node.add(this.hs);
    }
    const z = hide.head.size; this.under = put(FLAT, 'under', { uSz: { value: new THREE.Vector2(Math.max(z[0] * 1.05, z[2] * 0.30), z[2] * 0.60) } }, UNDER_V, UNDER_F, true, { transparent: true, depthWrite: false });
    this.under.frustumCulled = false; this.under.renderOrder = 7; this.under.layers.set(LAYER.NOMIRROR); this.node.add(this.under);
    this.scale = look.scale || 1; this.node.scale.setScalar(this.scale);
    engine.scene.add(this.node);
  }

  pose(dt, want) {
    const o = this.rig.update(dt, want), b = this.bones;
    for (let i = 0; i < b.length; i++) { const k = i * 4; b[i].set(o[k], o[k + 1], o[k + 2], o[k + 3]); }
  }
  wound(i, x, y, z, r) { this.u['uW' + (i % 3)].value.set(x, y, z, r); }
  // eff: distance divided by zoom, how big the animal looks
  detail(eff, fur, swim, far = eff) {
    this.under.visible = !swim; this.u.uClear.value = 0.42 * Math.min(1, Math.max(0, (far - 20) / 80));
    const near = eff < 46; this.u.uFar.value = Math.min(1, Math.max(0, (eff * 1.2 - 35) / 165)); this.m[0].visible = near; this.m[1].visible = !near;
    const f = fur && eff < 16 * Math.sqrt(this.def.h); this.shell.visible = f; if (this.horn) this.hs.visible = this.horn.visible = eff < 340;
  }
  show(v) { this.node.visible = v; }
  dispose() { this.E.scene.remove(this.node); }
}

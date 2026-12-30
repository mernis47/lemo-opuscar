// Clouds with depth. A layer of air a mile thick is looked through ray by ray, a few rows at a time, into one picture of the whole sky;
// the dome only has to show that picture, moved along with the wind. So real clouds cost less than painted ones.
import * as THREE from '../lib/three.module.js';
import { FS_VERT } from './glsl.js';

const G = 64, WAIT = 5; // size of the block of cloud grain, seconds between two pictures
// rounded lumps of several sizes that fit together at every side of the block
const GRAIN = /* glsl */ `
precision highp float; precision highp int; in vec2 vUv; out vec4 o; uniform float uZ;
vec3 h3(ivec3 c, int f){ c = ((c % f) + f) % f; uvec3 q = uvec3(c) * uvec3(1597334673u, 3812015801u, 2798796415u); q = (q.x ^ q.y ^ q.z) * uvec3(1597334673u, 3812015801u, 2798796415u); return vec3(q >> 8) / 16777215.0; }
float lump(vec3 p, int f){ p *= float(f); ivec3 i = ivec3(floor(p)); vec3 g = fract(p); float m = 1.0; for (int z = -1; z < 2; z++) for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { ivec3 k = ivec3(x, y, z); vec3 r = vec3(k) + h3(i + k, f) - g; m = min(m, dot(r, r)); } return 1.0 - sqrt(m); }
float grad(ivec3 c, vec3 d, int f){ return dot(h3(c, f) * 2.0 - 1.0, d); }
float soft(vec3 p, int f){ p *= float(f); ivec3 i = ivec3(floor(p)); vec3 g = fract(p), u = g * g * g * (g * (g * 6.0 - 15.0) + 10.0);
  float a = mix(mix(mix(grad(i, g, f), grad(i + ivec3(1, 0, 0), g - vec3(1, 0, 0), f), u.x), mix(grad(i + ivec3(0, 1, 0), g - vec3(0, 1, 0), f), grad(i + ivec3(1, 1, 0), g - vec3(1, 1, 0), f), u.x), u.y), mix(mix(grad(i + ivec3(0, 0, 1), g - vec3(0, 0, 1), f), grad(i + ivec3(1, 0, 1), g - vec3(1, 0, 1), f), u.x), mix(grad(i + ivec3(0, 1, 1), g - vec3(0, 1, 1), f), grad(i + ivec3(1, 1, 1), g - vec3(1, 1, 1), f), u.x), u.y), u.z); return a; }
void main(){
  vec3 p = vec3(vUv, uZ); float s = clamp(0.5 + 0.75 * (soft(p, 4) + 0.5 * soft(p, 8) + 0.25 * soft(p, 16)), 0.0, 1.0), w = lump(p, 4) * 0.62 + lump(p, 8) * 0.26 + lump(p, 16) * 0.12;
  o = vec4(clamp(w + s * (1.0 - w) * 0.62, 0.0, 1.0), lump(p, 6) * 0.60 + lump(p, 12) * 0.28 + lump(p, 24) * 0.12, w, 1.0);
}`;
const MARCH = /* glsl */ `
precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 o;
uniform sampler3D uGrain; uniform sampler2D uNoise; uniform vec3 uS; uniform vec2 uPos; uniform vec4 uC; // cover, closed sky, depth of the layer, step
const float R = 6360e3, LOW = 1500.0;
float hit(vec3 d, float h){ float b = R * d.y; return -b + sqrt(b * b + h * (2.0 * R + h)); }
float dens(vec3 p, bool fine){
  float h = (length(p + vec3(0.0, R, 0.0)) - R - LOW) / uC.z; if (h < 0.0 || h > 1.0) return 0.0;
  vec2 q = p.xz - uPos; float big = texture(uNoise, q * 0.0000253 + 0.17).r * 0.65 + texture(uNoise, q * 0.0000871).g * 0.35;
  float cov = clamp(uC.x + (big - 0.5) * mix(1.15, 0.35, uC.y), 0.0, 1.0), top = 0.30 + 0.70 * cov;
  float b = texture(uGrain, vec3(q.x, p.y * 1.25, q.y).xzy * 0.000235).r * smoothstep(0.0, 0.09, h) * (1.0 - smoothstep(top * 0.45, top, h) * 0.85);
  float d = clamp((b - (1.0 - cov)) / max(cov, 0.05), 0.0, 1.0); if (d <= 0.0) return 0.0;
  if (fine) { float e = texture(uGrain, vec3(q.x, p.y, q.y).xzy * 0.00131 + 0.3).g; d = clamp((d - (1.0 - e) * 0.42 * (1.0 - 0.5 * d)) / 0.72, 0.0, 1.0); }
  return d * (0.45 + 0.55 * smoothstep(0.0, 0.35, h));
}
void main(){
  float a = vUv.x * 6.28318531, y = vUv.y * vUv.y, r = sqrt(max(0.0, 1.0 - y * y)); vec3 d = vec3(cos(a) * r, y, sin(a) * r);
  float t0 = hit(d, LOW), t1 = min(hit(d, LOW + uC.z), t0 + 26000.0); o = vec4(0.0); if (t0 > 90000.0) return;
  const int N = 30; float dt = (t1 - t0) / float(N), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), T = 1.0, sg = 0.0125; vec3 sum = vec3(0.0); float t = t0 + dt * j;
  for (int i = 0; i < N && T > 0.02; i++, t += dt) {
    vec3 p = d * t; float k = dens(p, true); if (k <= 0.001) continue;
    float s = 0.0, l = 50.0, at = 25.0; for (int n = 0; n < 5; n++) { s += dens(p + uS * at, n < 2) * l; at += l * 0.5; l *= 1.9; at += l * 0.5; }
    float od = s * sg, al = 1.0 - exp(-k * sg * dt), h = clamp((length(p + vec3(0.0, R, 0.0)) - R - LOW) / uC.z, 0.0, 1.0);
    sum += T * al * vec3(exp(-od) * (0.55 + 0.45 * (1.0 - exp(-k * 9.0))), mix(0.42, 1.0, h) * (0.55 + 0.45 * exp(-od * 0.5)), exp(-od * 0.20)); T *= 1.0 - al;
  }
  o = vec4(sum, 1.0 - T);
}`;
// evens out the grain that the few steps of each ray leave behind
const CALM = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx;
void main(){ o = vec4(0.0); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) o += textureLod(uT, vUv + vec2(x, y) * uPx, 0.0) * (x == 0 ? 1.4 : 1.0) * (y == 0 ? 1.4 : 1.0); o /= 11.56; }`;
// what the dome needs to show the two last pictures
export const CLOUD_READ = /* glsl */ `
uniform sampler2D uSkyA; uniform sampler2D uSkyB; uniform vec4 uSkyO; uniform float uSkyT; uniform vec4 uSkyP; // shift of both pictures in metres, from the old one to the new one; where their fine curls start
// four blended looks instead of one: the points of the picture never show as a weave
vec4 smooth4(sampler2D s, vec2 uv){ vec2 z = vec2(textureSize(s, 0)), p = uv * z - 0.5, f = fract(p); p -= f; vec2 f2 = f * f, f3 = f2 * f, r = 1.0 - f, w0 = r * r * r / 6.0, w3 = f3 / 6.0, g0 = w0 + (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, g1 = 1.0 - g0, a = (p + 0.5 - w0 / g0) / z, b = (p + 1.5 + w3 / g1) / z;
  return (textureLod(s, a, 0.0) * g0.x + textureLod(s, vec2(b.x, a.y), 0.0) * g1.x) * g0.y + (textureLod(s, vec2(a.x, b.y), 0.0) * g0.x + textureLod(s, b, 0.0) * g1.x) * g1.y; }
vec4 cloudMap(sampler2D m, vec3 d, float t, vec2 off, vec2 at){
  vec3 q = normalize(d * t - vec3(off.x, 0.0, off.y)); vec4 k = smooth4(m, vec2(atan(q.z, q.x) / 6.28318531, sqrt(max(q.y, 0.0)))); if (k.a < 0.004) return k;
  // fine curls at the edges, which the picture is too small to hold. Laid out so that they are as wide as they are high wherever one looks
  vec2 w = q.xz / (1.0 + max(q.y, 0.0)) * 2.6 + at, w2 = mat2(0.80, 0.60, -0.60, 0.80) * w * 2.9, w3 = mat2(0.60, 0.80, -0.80, 0.60) * w2 * 2.3; float e = texture(uNoise, w).r * 0.46 + texture(uNoise, w2 + 0.4).g * 0.32 + texture(uNoise, w3 + 0.7).b * 0.22 - 0.5;
  float a = clamp(k.a + e * 5.6 * k.a * (1.0 - k.a), 0.0, 1.0); a = mix(a, smoothstep(0.05, 0.95, a), 0.8); k.rgb *= (1.0 + e * 0.34) * a / k.a; k.a = a; return k;
}
vec4 clouds(vec3 d){
  float b = 6360e3 * d.y, t = -b + sqrt(b * b + 2100.0 * 12722100.0); vec4 k = cloudMap(uSkyB, d, t, uSkyO.zw, uSkyP.zw); if (uSkyT < 0.999) k = mix(cloudMap(uSkyA, d, t, uSkyO.xy, uSkyP.xy), k, uSkyT); return k;
}`;

export class Clouds {
  constructor(renderer, noise, small) {
    this.r = renderer; const W = this.W = small ? 1536 : 3072, H = this.H = small ? 256 : 448, L = THREE.LinearFilter;
    const mk = () => { const t = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: L, magFilter: L, wrapS: THREE.RepeatWrapping, generateMipmaps: false }); t.at = [0, 0]; return t; };
    this.maps = [mk(), mk(), mk()]; this.raw = mk(); this.pos = [Math.random() * 4e4, Math.random() * 4e4]; this.row = -1; this.wait = 0; this.blend = 1; this.ready = false; this.sun = new THREE.Vector3(9, 9, 9); this.cov = -1;
    const mat = (f, u) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
    this.grain = new THREE.WebGL3DRenderTarget(G, G, G, { depthBuffer: false }); const g = this.grain.texture; g.minFilter = g.magFilter = L; g.wrapS = g.wrapT = g.wrapR = THREE.RepeatWrapping; g.generateMipmaps = false;
    const m = mat(GRAIN, { uZ: { value: 0 } }); this.quad.material = m; for (let z = 0; z < G; z++) { m.uniforms.uZ.value = (z + 0.5) / G; renderer.setRenderTarget(this.grain, z); renderer.render(this.scene, this.cam); } renderer.setRenderTarget(null); m.dispose();
    this.m = mat(MARCH, { uGrain: { value: g }, uNoise: { value: noise }, uS: { value: new THREE.Vector3() }, uPos: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector4(0.4, 0, 1700, 0) } });
    this.calm = mat(CALM, { uT: { value: this.raw.texture }, uPx: { value: new THREE.Vector2(1 / W, 1 / H) } });
    this.U = { uSkyA: { value: this.maps[0].texture }, uSkyB: { value: this.maps[1].texture }, uSkyO: { value: new THREE.Vector4() }, uSkyT: { value: 1 }, uSkyP: { value: new THREE.Vector4() } };
  }

  // rows y..y+n of the picture that is being made
  draw(y, n) { const t = this.raw; t.scissor.set(0, y, this.W, n); t.scissorTest = true; this.quad.material = this.m; this.r.setRenderTarget(t); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); }
  begin(sun, w) {
    const u = this.m.uniforms, shut = Math.min(1, Math.max(0, (w.cover - 0.55) / 0.3)); this.sun.copy(sun); this.cov = w.cover; u.uS.value.copy(sun).setY(Math.max(sun.y, 0.05)).normalize(); this.maps[2].at = [...this.pos]; u.uPos.value.set(...this.pos);
    u.uC.value.set(0.10 + w.cover * 0.50 + shut * 0.38, shut, 1100 + 1100 * Math.min(1, w.cover * 1.8), 0); this.row = 0;
  }
  done() { this.quad.material = this.calm; this.r.setRenderTarget(this.maps[2]); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); const m = this.maps, a = m.shift(); m.push(a); this.row = -1; this.wait = WAIT; this.blend = 0; } // now: [shown before, new, free]
  // sun: direction of the light; w: the weather now
  tick(dt, sun, w) {
    const v = w.wind * 7 * dt; this.pos[0] += (w.dx || 0) * v; this.pos[1] += (w.dz || 0) * v; const jump = !this.ready || this.sun.dot(sun) < 0.994 || Math.abs(this.cov - w.cover) > 0.16;
    if (jump) { this.begin(sun, w); for (let y = 0; y < this.H; y += 64) this.draw(y, 64); this.done(); this.blend = 1; this.ready = true; }
    else if (this.row >= 0) { const n = Math.max(4, Math.min(48, Math.round(this.H * dt / 1.3))); this.draw(this.row, Math.min(n, this.H - this.row)); this.row += n; if (this.row >= this.H) this.done(); }
    else { this.blend = Math.min(1, this.blend + dt / 1.6); this.wait -= dt; if (this.wait <= 0 && this.blend >= 1) this.begin(sun, w); }
    const [A, B] = this.maps, U = this.U, s = this.blend; U.uSkyA.value = A.texture; U.uSkyB.value = B.texture; U.uSkyO.value.set(this.pos[0] - A.at[0], this.pos[1] - A.at[1], this.pos[0] - B.at[0], this.pos[1] - B.at[1]); U.uSkyT.value = s * s * (3 - 2 * s); U.uSkyP.value.set((A.at[0] * 0.0003) % 1, (A.at[1] * 0.0003) % 1, (B.at[0] * 0.0003) % 1, (B.at[1] * 0.0003) % 1);
  }
}

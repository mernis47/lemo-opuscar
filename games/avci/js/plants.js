// Forests: full shapes nearby (or where a scope looks), baked pictures to the far hills.
import * as THREE from '../lib/three.module.js';
import { COMMON, SHADOW } from './glsl.js';
import { makeTrees } from './treekit.js';
import { TREE, PROP } from './tile-build.js';
import { LAYER } from './engine.js';
import { UNDER_F } from './beast.js';

const CH = 256, KINDS = 8, ALL = 12, VIEWS = 8; // kinds from 8 on (fern, reed, low shrub, fallen branch) are drawn only nearby
const LOW = { [PROP.FERN]: 8, [PROP.REED]: 9, [PROP.HERB]: 10, [PROP.BRANCH]: 11 }, FEET = 96;

const WIND = /* glsl */ `
vec3 sway(vec3 p, vec3 base, float leaf, float flex, float s){
  float ph = base.x * 0.071 + base.z * 0.053;
  float g = 0.55 + 0.45 * sin(uTime * 0.53 + ph * 1.7) + 0.35 * sin(uTime * 1.31 + ph * 3.1);
  float h = p.y;
  p.xz += uWind.xy * uWind.z * h * h * 0.0021 * g / max(s, 0.3);
  p.x += sin(uTime * 1.9 + ph * 9.0) * h * 0.0016 * uWind.z;
  if (leaf > 0.5) p += vec3(sin(uTime * 2.7 + p.x * 2.1 + ph * 5.0), sin(uTime * 3.3 + p.z * 2.4), cos(uTime * 2.3 + p.y * 1.9)) * flex * 0.045 * uWind.z;
  return p;
}`;

const T_VERT = /* glsl */ `
in vec4 aInfo; in vec4 iA; in vec4 iB;
${COMMON}
uniform float uEff; uniform vec2 uFadeR; uniform vec3 uNear;
out vec3 vP; out vec3 vN; out vec2 vUv; out vec4 vI; out vec4 vF;
${WIND}
void main(){
  vec3 p = position * iA.w; float c = iB.x, s = iB.y;
  p.xz = vec2(c * p.x - s * p.z, s * p.x + c * p.z);
  p = sway(p, iA.xyz, aInfo.x, aInfo.y, iA.w);
  vec3 n = normal; n.xz = vec2(c * n.x - s * n.z, s * n.x + c * n.z);
  vP = p + iA.xyz; vN = n; vUv = uv; vI = vec4(aInfo.x, aInfo.z, iB.z, aInfo.w);
  float d = distance(iA.xyz, uCam) * uEff; // closer than it looks when zoomed
  // from the near to the middle shape and on to the far picture: the new one comes in over the old one, then the old one goes, so that one of them is always whole
  float on = 1.0 - smoothstep(mix(uFadeR.x, uFadeR.y, 0.5), uFadeR.y, d), g = clamp((length(iA.xz - uCam.xz) - uNear.x) / max(uNear.y - uNear.x, 0.01), 0.0, 1.0);
  on *= uNear.z > 0.5 ? 1.0 - smoothstep(0.5, 1.0, g) : uNear.z < -0.5 ? smoothstep(0.0, 0.5, g) : 1.0;
  vF = vec4(on, position.y, cloudSun(iA.xyz), fract(iB.w * 10.0) * (1.0 - smoothstep(4.0, 13.0, p.y))); // last: how much of the sky the wood takes away here
  gl_Position = on < 0.01 || aInfo.x > 0.5 && (aInfo.x - 1.0) * 100.0 * iA.w < floor(iB.w * 10.0) * 0.1 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vP, 1.0); // iB.w: bare trunk up to here
}`;

const LEAF = /* glsl */ `
uniform sampler2D uLeaf; uniform highp sampler2DArray uBark; uniform vec3 uLeafTint; uniform vec3 uConTint; uniform float uSnowT; uniform float uAutumn; uniform vec2 uLeafN;
float leafMip(vec2 uv){ vec2 dx = dFdx(uv) * uLeafN, dy = dFdy(uv) * uLeafN; return 0.5 * log2(max(dot(dx, dx), dot(dy, dy)) + 1e-6); }
uniform float uCov;
float twigA(float a, vec2 uv){ vec2 q = fract(uv * vec2(4.0, 2.0)); float r = length((q - vec2(0.5, 1.0)) * vec2(1.55, 1.0)) + 0.07 * sin(q.x * 41.0 + uv.y * 9.0); return min(1.0, a * 1.25) * smoothstep(1.0, 0.70, r); }
float cellOf(vec2 uv){ return floor(uv.x * 4.0) + floor(uv.y * 2.0) * 4.0; }
float leafSnow(float up, float q, float cell){ return uSnowT * smoothstep(0.60, 0.86, up * 0.56 + q * 0.62 - 0.06) * (cell < 1.5 ? 0.90 : 0.34); }
vec3 leafColor(vec4 t, float tint, float cell){
  bool con = cell < 1.5;
  vec3 c = t.rgb * (con ? uConTint : uLeafTint);
  if (cell > 1.5 && cell < 4.5) c = mix(vec3(dot(c, vec3(0.30, 0.58, 0.12))), c, 0.68) * vec3(0.90, 0.80, 0.88) * (cell > 2.5 ? 1.32 : 1.0); // photographs of leaves are too vivid for a whole tree
  else if (cell > 0.5 && cell < 1.5) c *= vec3(0.74, 0.92, 0.96);
  if (!con && uAutumn > 0.0 && cell < 4.5) { // each tree turns at its own pace
    float l = dot(t.rgb, vec3(0.3, 0.6, 0.1));
    vec3 a = cell < 2.5 ? mix(vec3(1.55, 1.10, 0.16), vec3(1.75, 0.80, 0.10), tint) : cell < 3.5 ? mix(vec3(1.95, 1.05, 0.22), vec3(1.45, 0.78, 0.24), tint) : mix(vec3(1.55, 0.86, 0.17), vec3(1.42, 1.02, 0.20), tint);
    c = mix(c, a * l * 1.25, uAutumn * smoothstep(-0.25, 0.25, tint - 0.12));
  }
  if (cell > 4.5 && cell < 5.5) c = mix(vec3(dot(t.rgb, vec3(0.3, 0.59, 0.11))), t.rgb, 0.55) * vec3(0.80, 0.76, 0.78) + vec3(0.010, 0.010, 0.012); // bare twigs
  if (cell > 5.5) { float l = dot(t.rgb, vec3(0.30, 0.58, 0.12)), old = max(uAutumn, uSnowT); bool f = cell < 6.5; // ferns are a dull green, both turn to straw: rust is left to the deer
    if (f) c = mix(vec3(l), c, 0.70) * vec3(0.50, 0.47, 0.36); c = mix(c, l * (f ? vec3(0.80, 0.60, 0.26) : vec3(1.05, 0.84, 0.48)), old * (f ? 0.75 + 0.25 * step(0.35, tint) : 0.65)); }
  return c * (0.80 + 0.42 * fract(tint * 7.31));
}`;

const T_FRAG = /* glsl */ `
precision highp float;
in vec3 vP; in vec3 vN; in vec2 vUv; in vec4 vI; in vec4 vF; out vec4 outColor; uniform float uLow;
${COMMON}
${SHADOW}
${LEAF}
void main(){
  float on = uCov > 0.5 ? vF.x : 1.0; if (on > vF.x && ign(gl_FragCoord.xy) > vF.x) discard;
  vec3 alb; float a = 1.0, grain = 1.0; vec3 N = normalize(vN); float leaf = step(0.5, vI.x);
  float nk = 1.0; if (leaf > 0.5) { float nd = distance(vP, uCam); nk = uCov > 0.5 ? smoothstep(0.9, 2.9, nd) : smoothstep(1.5, 2.0, nd); if (nk < 0.12 || (nk < 0.98 && uCov < 0.5 && ign(gl_FragCoord.xy + 31.0) >= nk)) discard; } // branches right in front of the face give way
  if (leaf > 0.5) {
    vec4 t = texture(uLeaf, vUv); float ce = cellOf(vUv);
    if (ce > 4.5 && ce < 5.5) { a = twigA(t.a, vUv); if (uCov < 0.5) a = step(ign(gl_FragCoord.xy + 17.0), a); if (a < 0.10) discard; } // fine twigs cover a part of each pixel
    else {
      float hole = ce > 0.5 && ce < 1.5 ? 0.52 + 0.96 * (0.45 * texture(uNoise, vUv * vec2(7.0, 3.5) + vI.y * 3.0).b + 0.55 * texture(uNoise, vUv * vec2(2.7, 1.35) + vI.y * 7.0).g) : 1.0, l = leafMip(vUv);
      a = t.a * (1.0 + max(l, 0.0) * 0.07) * hole; float hard = clamp((a - 0.46) / max(fwidth(a), 0.06) + 0.5, 0.0, 1.0);
      a = mix(hard, min(1.0, t.a * 1.18 * hole), uCov * smoothstep(1.2, 3.2, l)); if (a < 0.12) discard; // from afar foliage has soft, see-through edges
    }
    alb = leafColor(t, vI.z, ce) * (0.70 + 0.60 * texture(uNoise, vUv * vec2(1.6, 0.8) + vI.y * 11.0).r); // no two sprays have the same green
  } else {
    const vec3 L = vec3(0.3, 0.6, 0.1); vec2 bu = vUv + vec2(0.0, vI.z * 5.3); float bd = distance(vP, uCam), ly = vI.w > 9.5 ? vI.w - 10.0 : vI.w, m = dot(textureLod(uBark, vec3(bu, ly), 7.0).rgb, L); // every tree shows another stretch of the bark
    alb = texture(uBark, vec3(bu, ly)).rgb; float h0 = dot(alb, L); alb *= 0.62 + 0.38 * dot(texture(uBark, vec3(bu * vec2(1.0, 0.27) + 0.31, ly), 3.0).rgb, L) / m; // and no stretch looks quite like the next
    if (ly < 0.5) alb *= vec3(1.06, 1.0, 0.92); else if (ly < 1.5) alb *= mix(vec3(0.56, 0.74, 0.92), vec3(1.18, 0.98, 0.70), smoothstep(2.0, 9.0, vF.y)); // pines are grey below and glow red further up
    else if (ly < 2.5) { float rough = smoothstep(1.5, 0.1, vF.y + (h0 - m) * 1.2 + (texture(uNoise, vUv * vec2(1.0, 0.6) + vI.z * 3.0).g - 0.5) * 2.2); if (rough > 0.0) alb = mix(alb, texture(uBark, vec3(bu * vec2(1.0, 0.8), 3.0)).rgb * vec3(0.72, 0.74, 0.78), rough); } // old birches have dark, torn feet
    float e = smoothstep(9.0, 2.5, bd), e2 = smoothstep(26.0, 7.0, bd); // close to the eye the bark gets finer grain on top, so that it never looks smeared
    if (e > 0.0) { float f = dot(texture(uBark, vec3(bu * vec2(3.0, 4.3) + 0.37, ly)).rgb, L) / m, g = dot(texture(uBark, vec3(bu * vec2(9.0, 11.7) + 0.11, ly)).rgb, L) / m; grain = mix(1.0, clamp(0.12 + 0.50 * f + 0.38 * g, 0.35, 1.9), e); alb *= grain; }
    if (e2 > 0.0) { // ridges and cracks catch the light: the picture's own brightness serves as height
      vec2 dh = h0 - vec2(dot(texture(uBark, vec3(bu + vec2(0.006, 0.0), ly)).rgb, L), dot(texture(uBark, vec3(bu + vec2(0.0, 0.006), ly)).rgb, L));
      vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + 1e-4), U = cross(N, T); N = normalize(N + (T * dh.x + U * dh.y) / m * (ly > 1.5 && ly < 2.5 ? 0.45 : 1.15) * e2);
    }
  }
  vec3 v = normalize(uCam - vP);
  if (dot(N, v) < 0.0 && leaf > 0.5) N = normalize(mix(N, -N, 0.35));
  float moss = (1.0 - leaf) * smoothstep(2.2, 0.0, vF.y) * (1.0 - uSnowT); alb = mix(alb, vec3(0.045, 0.065, 0.02), moss * 0.55 * smoothstep(-0.2, 0.6, N.z));
  float up = clamp(N.y, 0.0, 1.0); float sn = 0.0;
  if (uSnowT > 0.0) {
    vec3 white = vec3(0.82, 0.86, 0.92);
    if (leaf > 0.5) { float q = texture(uNoise, vUv * 3.0 + vF.y * 0.13).g; sn = leafSnow(up, q, cellOf(vUv)); white *= 0.74 + 0.46 * q; } // small clumps with needles between them, as on the baked pictures
    else { float nz = texture(uNoise, vP.xz * 0.23 + vP.y * 0.11 + uOrg * 0.23).g + (1.0 - grain) * 0.16; sn = uSnowT * (smoothstep(0.45, 0.85, up + nz * 0.4 - 0.1) * 0.9 + 0.25 * smoothstep(0.62, 0.8, nz) * step(0.2, dot(N.xz, uWind.xy))); }
    alb = mix(alb, white, sn);
  }
  float nl = dot(N, uSun), ao = vI.y; if (leaf < 0.5 && vI.w < 9.5) ao = mix(0.34, 1.0, smoothstep(-0.05, 0.75, vF.y)) * mix(0.70, 1.0, smoothstep(0.0, 8.0, vF.y)) * vI.y; // little sky reaches the foot of a trunk
  if (uLow > 0.5 && leaf > 0.5) { ao *= mix(0.42, 1.0, smoothstep(-0.02, 0.42, vF.y)); alb *= 0.68; } // what grows on the floor of the wood stands in its own shade
  float sh = sunShadow(vP, N * 0.6 + uSun * 0.4) * vF.z;
  float wrap = leaf > 0.5 ? clamp((nl + 0.35) / 1.35, 0.0, 1.0) : max(nl, 0.0);
  vec3 col = alb * (uSunCol * wrap * sh * mix(vI.y, 0.55 + 0.45 * ao, leaf) + ambient(N) * ao * mix(vec3(1.0), uRoof * 1.05, vF.w)) / PI;
  if (leaf > 0.5) { // light shining through the leaves
    float tr = pow(clamp(dot(-v, uSun), 0.0, 1.0), 3.0) * 0.9 + 0.22;
    col += alb * vec3(1.15, 1.2, 0.55) * uSunCol * sh * tr * ao * 0.32 * (1.0 - sn) * clamp(1.0 - wrap * 0.6, 0.0, 1.0) / PI * 1.6;
    col += alb * vec3(0.95, 1.12, 0.42) * uAmbUp * (0.12 + 0.20 * ao) * (1.0 - sn) * (1.0 - 0.75 * uLow) / PI; // and the light of the sky: a roof of leaves glows from below
  }
  if (uThermal > 0.5) { outColor = vec4(thermal(alb * 0.7, 0.0), a * on); return; }
  outColor = vec4(haze(col, vP), uCov > 0.5 ? a * nk * on : a);
}`;

// soft shade on the ground around the foot of each trunk
const FOOT_V = /* glsl */ `
in vec4 iF; in vec4 iG; out vec2 vU; out vec3 vP; uniform vec3 uCam;
void main(){
  vU = position.xy; float h = gl_VertexID == 0 ? iG.x : gl_VertexID == 1 ? iG.y : gl_VertexID == 2 ? iG.z : iG.w;
  vec3 p = vec3(iF.x + position.x * iF.z, h, iF.y + position.y * iF.z); float d = distance(p, uCam); p.y += 0.03 + d * 0.0012; vP = p; vU *= 1.0 + 1.6 * smoothstep(24.0, 34.0, d);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_Position.z -= 0.012;
}`;

const SH_FRAG = /* glsl */ `
precision highp float; in vec2 vUv; in vec4 vI; out vec4 o; uniform sampler2D uLeaf;
void main(){ if (vI.x > 0.5 && texture(uLeaf, vUv).a < 0.4) discard; o = vec4(1.0); }`;

// baking the far pictures
const BK_VERT = /* glsl */ `
in vec4 aInfo; out vec3 vN; out vec2 vUv; out vec4 vI; out float vY;
void main(){ vN = normal; vUv = uv; vI = aInfo; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BK_FRAG = (n) => /* glsl */ `
precision highp float; in vec3 vN; in vec2 vUv; in vec4 vI; in float vY; out vec4 o;
uniform float uTint; uniform vec3 uView; uniform sampler2D uNoise;
${LEAF}
void main(){
  vec3 alb; vec3 N = normalize(vN); if (!gl_FrontFacing && vI.x < 0.5) N = -N;
  if (vI.x > 0.5) { vec4 t = texture(uLeaf, vUv, -1.0); float ce = cellOf(vUv); if (ce > 4.5 && ce < 5.5 ? twigA(t.a, vUv) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) : t.a * (ce > 0.5 && ce < 4.5 ? 0.66 + 0.68 * texture(uNoise, vUv * vec2(7.0, 3.5) + vI.z * 3.0).b : 1.0) < 0.36) discard; alb = leafColor(t, uTint, cellOf(vUv)); if (dot(N, uView) < 0.0) N = normalize(mix(N, -N, 0.35)); }
  else alb = texture(uBark, vec3(vUv, vI.w)).rgb;
  if (uSnowT > 0.0) { float nz = texture(uNoise, vUv * 3.0 + vY * 0.13).g; float s = vI.x > 0.5 ? leafSnow(clamp(N.y, 0.0, 1.0), nz, cellOf(vUv)) : uSnowT * smoothstep(0.45, 0.85, N.y + nz * 0.4 - 0.1); alb = mix(alb, vec3(0.82, 0.86, 0.92) * (vI.x > 0.5 ? 0.74 + 0.46 * nz : 1.0), s); }
  ${n ? 'o = vec4(N * 0.5 + 0.5, 1.0); o.rgb *= 1.0; ' : 'o = vec4(sqrt(clamp(alb * mix(1.0, vI.z, 0.55), 0.0, 1.0)), 1.0);'}
}`;

const I_VERT = /* glsl */ `
in vec4 iA; in vec4 iB; // position scale | cos sin tint kind
${COMMON}
uniform vec4 uKind[${KINDS}]; uniform float uEff; uniform vec2 uFadeR; uniform vec4 uChunk; uniform float uAtl;
uniform float uBare; out vec2 vUv; out vec3 vP; out vec4 vR; out vec3 vC; out float vB;
void main(){
  vB = uBare * ((iB.w > 1.5 && iB.w < 3.5) || iB.w > 4.5 ? 1.0 : 0.0);
  vec4 K = uKind[int(iB.w + 0.5)];
  vec3 b = iA.xyz + vec3(uChunk.x, 0.0, uChunk.y);
  vec3 to = uCam - b; float dh = length(to.xz);
  float d = length(to) * uEff;
  float f = smoothstep(uFadeR.x, mix(uFadeR.x, uFadeR.y, 0.5), d);
  vec2 dir = to.xz / max(dh, 0.01);
  vec3 r = vec3(dir.y, 0.0, -dir.x);
  float s = iA.w * K.x * uChunk.z;
  vec3 p = b + r * position.x * s + vec3(0.0, (position.y - K.y) * s, 0.0);
  float ph = b.x * 0.071 + b.z * 0.053; p.xz += uWind.xy * uWind.z * position.y * position.y * s * s * 0.0021 * (0.55 + 0.45 * sin(uTime * 0.53 + ph * 1.7));
  // which of the baked sides faces us
  vec2 l = vec2(iB.x * dir.x + iB.y * dir.y, -iB.y * dir.x + iB.x * dir.y);
  float a = atan(l.y, l.x) / 6.2831853 * float(${VIEWS}); float v = mod(floor(a + 0.5), float(${VIEWS}));
  vUv = (vec2(v, iB.w) + vec2(position.x + 0.5, position.y) * 0.992 + 0.004) / float(${VIEWS});
  vP = p; vR = vec4(iB.xy, iB.z, f); vC = vec3(position.x, position.y, cloudSun(b));
  gl_Position = f <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const I_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv; in vec3 vP; in vec4 vR; in vec3 vC; in float vB; out vec4 outColor; uniform float uCov;
${COMMON}
${SHADOW}
uniform sampler2D uImpC; uniform sampler2D uImpN; uniform float uLeafy;
void main(){
  vec4 t = texture(uImpC, vUv); vec2 dx = dFdx(vUv) * 2048.0, dy = dFdy(vUv) * 2048.0; float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
  float a = t.a * (1.0 + lod * 0.16);
  a = clamp((a - 0.45) / max(fwidth(a), 0.08) + 0.5, 0.0, 1.0);
  a = mix(a, min(1.0, t.a * 1.10), uCov * smoothstep(0.8, 2.2, lod));
  if (vB > 0.5) { a = min(1.0, t.a * (1.12 + lod * 0.05)); if (uCov < 0.5) a = step(ign(gl_FragCoord.xy + 17.0), a); } // bare crowns stay see-through
  if (a < 0.1) discard;
  if (uCov > 0.5) a *= vR.w; else if (vR.w < 0.999 && ign(gl_FragCoord.xy) > vR.w) discard;
  vec3 alb = t.rgb / max(t.a, 0.02); alb *= alb; alb *= 0.82 + 0.4 * fract(vR.z * 7.31);
  vec3 n = texture(uImpN, vUv).rgb / max(t.a, 0.02) * 2.0 - 1.0; n = normalize(n + vec3(0.0, 0.0001, 0.0));
  vec3 N = vec3(vR.x * n.x - vR.y * n.z, n.y, vR.y * n.x + vR.x * n.z);
  float ao = mix(0.55, 1.0, smoothstep(0.0, 0.75, vC.y));
  float nl = clamp((dot(N, uSun) + 0.30) / 1.30, 0.0, 1.0);
  vec3 vd = normalize(uCam - vP);
  float sh = mix(1.0, 0.45 + 0.55 * smoothstep(0.15, 0.7, vC.y), uLeafy); // lower branches sit in the shade of neighbours
  float d = distance(vP, uCam);
  sh *= vC.z; if (d < 220.0) sh *= sunShadow(vP, uSun);
  vec3 col = alb * (uSunCol * nl * sh * 0.86 + ambient(N) * ao) / PI;
  col += alb * vec3(1.1, 1.15, 0.6) * uSunCol * (pow(clamp(dot(-vd, uSun), 0.0, 1.0), 3.0) * 0.30 + 0.05) * sh / PI;
  if (uThermal > 0.5) { outColor = vec4(thermal(alb * 0.7, 0.0), a); return; }
  outColor = vec4(haze(col, vP), a);
}`;

export class Plants {
  constructor(engine, terrain, season, tex, props) {
    this.E = engine; this.T = terrain; this.S = season; this.tex = tex;
    this.chunks = new Map();
    this.kits = makeTrees(season.snow > 0);
    this.radius = 2600; this.nearR = [28, 113];
    const U = engine.U;
    const winter = season.snow > 0;
    this.TU = {
      uLeaf: { value: tex.leaf }, uBark: { value: tex.bark }, uLeafTint: { value: new THREE.Vector3().fromArray(season.leaf) },
      uConTint: { value: new THREE.Vector3(1, 1, 1) }, uSnowT: { value: winter ? 1 : 0 }, uAutumn: { value: season.id === 'autumn' ? 1 : 0 }, uLeafN: { value: new THREE.Vector2(2048, 1024) },
      uEff: { value: 1 }, uCov: { value: engine.q.msaa > 0 ? 1 : 0 }
    };
    this.IU = { uKind: { value: [] }, uImpC: { value: null }, uImpN: { value: null }, uLeafy: { value: 1 }, uAtl: { value: 1 }, uBare: { value: winter ? 1 : 0 }, uCov: this.TU.uCov };
    this.fade3 = { value: new THREE.Vector2(99, 113) };
    this.group = new THREE.Group(); engine.scene.add(this.group);
    const a2c = engine.q.msaa > 0;
    const mk = (fade, near, low = 0) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: T_VERT, fragmentShader: T_FRAG, side: THREE.DoubleSide, alphaToCoverage: a2c, uniforms: { ...U, ...this.TU, uFadeR: fade, uNear: near, uLow: { value: low } } });
    const v2 = (x, y) => ({ value: new THREE.Vector2(x, y) }), v3 = (z) => ({ value: new THREE.Vector3(0, 1, z) }), never = v2(1e5, 1e6);
    this.bandT = [v3(1), v3(-1)]; this.bandF = [v3(1), v3(-1)]; // where trees, and where ferns and reeds, go from the near to the middle shape
    this.feet = this.makeFeet(engine);
    const fern = v2(40, 60), reed = v2(80, 120); this.mats = { tree: [mk(never, this.bandT[0]), mk(this.fade3, this.bandT[1])], fern: [mk(never, this.bandF[0], 1), mk(fern, this.bandF[1], 1)], reed: [mk(never, this.bandF[0]), mk(reed, this.bandF[1])] };
    this.matS = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: T_VERT, fragmentShader: SH_FRAG, side: THREE.DoubleSide, uniforms: { ...U, ...this.TU, uFadeR: never, uNear: v3(0) } });
    this.matS.colorWrite = false;
    this.matI = (chunk) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: I_VERT, fragmentShader: I_FRAG, alphaToCoverage: a2c, uniforms: { ...U, ...this.IU, uEff: this.TU.uEff, uFadeR: this.fade3, uChunk: { value: chunk } } });
    this.sets = [];
    for (let k = 0; k < ALL; k++) {
      const cap = k > 7 ? [260, 700] : [k === TREE.BUSH ? 220 : 160, k === TREE.BUSH ? 700 : 1100];
      this.sets.push([0, 1].map((l) => {
        const g = new THREE.InstancedBufferGeometry(), src = this.kits[k].lod[l];
        for (const n of ['position', 'normal', 'uv', 'aInfo']) g.setAttribute(n, src.attributes[n]);
        g.setIndex(src.index);
        const A = new THREE.InstancedBufferAttribute(new Float32Array(cap[l] * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(cap[l] * 4), 4);
        A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute('iA', A); g.setAttribute('iB', B); g.instanceCount = 0;
        // shadows: the simpler shape, and only the trees that can reach the shadow map being drawn
        const gs = new THREE.InstancedBufferGeometry(), low = this.kits[k].lod[1]; for (const n of ['position', 'normal', 'uv', 'aInfo']) gs.setAttribute(n, low.attributes[n]);
        gs.setIndex(low.index); gs.setAttribute('iA', A); gs.setAttribute('iB', B); gs.instanceCount = 0;
        const m = new THREE.Mesh(g, this.mats[k === 9 ? 'reed' : k > 7 ? 'fern' : 'tree'][l]); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = l ? 11 : 10;
        m.layers.set(LAYER.NOMIRROR);
        this.group.add(m);
        const s = new THREE.Mesh(gs, this.matS); s.frustumCulled = false; s.matrixAutoUpdate = false; s.layers.set(LAYER.SHADOW); this.group.add(s);
        const set = { g, gs, A, B, n: 0, cap: cap[l], m, s, L: [[], [], []], n0: 0, n1: 0 }; s.onBeforeRender = (r, sc, cam) => { gs.instanceCount = cam === engine.shCam[0] ? set.n0 : set.n1; }; return set;
      }));
    }
    this.quad = new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]);
    this.quadA = new THREE.BufferAttribute(this.quad, 3); this.quadI = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
    this.lastPos = new THREE.Vector3(1e9, 0, 0); this.lastDir = new THREE.Vector3(); this.lastZoom = 0;
    this.bake();
  }

  makeFeet(engine) { // not marked as transparent: it has to be drawn before the trunks
    const g = new THREE.InstancedBufferGeometry(), F = new THREE.InstancedBufferAttribute(new Float32Array(FEET * 4), 4), G = new THREE.InstancedBufferAttribute(new Float32Array(FEET * 4), 4); F.setUsage(THREE.DynamicDrawUsage); G.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.setAttribute('iF', F); g.setAttribute('iG', G); g.instanceCount = 0;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FOOT_V, fragmentShader: UNDER_F, uniforms: engine.U, blending: THREE.CustomBlending, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 7; m.layers.set(LAYER.NOMIRROR); this.group.add(m); return { g, F, G, m, n: 0 };
  }
  // T, k: a tree nearby
  foot(T, k) {
    const f = this.feet, kd = T[k + 5]; if (f.n >= FEET) return; const x = T[k], z = T[k + 2], r = (kd === TREE.BUSH ? 1.25 : kd === TREE.OAK ? 1.7 : kd === TREE.BIRCH || kd === TREE.BIRCH2 ? 0.85 : 1.2) * T[k + 3], o = this.T.origin, q = f.n++ * 4, H = (a, b) => this.T.heightAt(x + a * r, z + b * r);
    f.F.array[q] = x - o.x; f.F.array[q + 1] = z - o.z; f.F.array[q + 2] = r; f.F.array[q + 3] = 1; f.G.array[q] = H(-1, -1); f.G.array[q + 1] = H(1, -1); f.G.array[q + 2] = H(1, 1); f.G.array[q + 3] = H(-1, 1);
  }

  bake() {
    const r = this.E.r, N = 2048, C = N / VIEWS, K = 2; // each side is drawn twice as large, with four looks for every point, and then evened out: single leaves and the sky between them survive
    const mk = () => new THREE.WebGLRenderTarget(N, N, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
    const rc = this.bakeC = mk(), rn = this.bakeN = mk(), tile = new THREE.WebGLRenderTarget(C * K, C * K, { samples: 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true });
    const copy = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'precision highp float; uniform sampler2D uT; uniform vec2 uO; out vec4 o; void main(){ ivec2 p = (ivec2(gl_FragCoord.xy) - ivec2(uO)) * 2; o = (texelFetch(uT, p, 0) + texelFetch(uT, p + ivec2(1, 0), 0) + texelFetch(uT, p + ivec2(0, 1), 0) + texelFetch(uT, p + ivec2(1), 0)) * 0.25; }', uniforms: { uT: { value: tile.texture }, uO: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200), sc = new THREE.Scene();
    const uv = { ...this.TU, uTint: { value: 0.5 }, uView: { value: new THREE.Vector3() }, uNoise: this.E.U.uNoise };
    const mats = [0, 1].map((n) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BK_VERT, fragmentShader: BK_FRAG(n), side: THREE.DoubleSide, uniforms: uv }));
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mats[0]); mesh.frustumCulled = false; sc.add(mesh);
    const oldA = r.getClearAlpha(), oldC = new THREE.Color(); r.getClearColor(oldC);
    r.setClearColor(0x000000, 0);
    this.IU.uKind.value = this.kits.slice(0, KINDS).map((k) => { const s = Math.max(k.h * 1.03, k.w) * 1.02; return new THREE.Vector4(s, 0.012, k.h, 0); });
    for (const rt of [rc, rn]) { r.setRenderTarget(rt); r.clear(true, false, false); rt.texture.generateMipmaps = false; rt.scissorTest = true; }
    for (let ki = 0; ki < KINDS; ki++) {
      const s = this.IU.uKind.value[ki].x; mesh.geometry = this.kits[ki].lod[0]; uv.uTint.value = ki === TREE.OAK ? 0.45 : 0.55;
      cam.left = -s / 2; cam.right = s / 2; cam.bottom = -s * 0.012; cam.top = s * (1 - 0.012); cam.updateProjectionMatrix();
      for (let v = 0; v < VIEWS; v++) {
        const a = (v / VIEWS) * Math.PI * 2, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); uv.uView.value.copy(dir);
        cam.position.copy(dir).multiplyScalar(80); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); copy.uniforms.uO.value.set(v * C, ki * C);
        [rc, rn].forEach((rt, n) => {
          mesh.material = mats[n]; r.setRenderTarget(tile); r.clear(true, true, false); r.render(sc, cam);
          rt.viewport.set(v * C, ki * C, C, C); rt.scissor.set(v * C, ki * C, C, C); rt.texture.generateMipmaps = ki === KINDS - 1 && v === VIEWS - 1; this.E.pass(copy, rt); // the smaller sizes once, at the very end
        });
      }
    }
    r.setRenderTarget(null); tile.dispose(); copy.dispose(); r.setClearColor(oldC, oldA);
    this.IU.uImpC.value = rc.texture; this.IU.uImpN.value = rn.texture;
    mats.forEach((m) => m.dispose());
  }

  key(i, j) { return i + ':' + j; }

  addChunk(i, j, d) {
    const c = { i, j, x: i * CH, z: j * CH, trees: null, props: null, mesh: null, job: null };
    this.chunks.set(this.key(i, j), c);
    c.job = this.T.requestPlants(c.x, c.z, CH, {}, (m) => {
      c.job = null; c.trees = m.trees; c.props = m.props; c.n = m.trees.length / 8; c.min = m.min; c.max = m.max;
      if (c.n) {
        const n = c.n, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
        // shuffled, so that far chunks may draw only a part
        const ord = new Uint32Array(n); for (let k = 0; k < n; k++) ord[k] = k;
        for (let k = n - 1; k > 0; k--) { const q = (Math.imul(k, 2654435761) >>> 0) % (k + 1); const t = ord[k]; ord[k] = ord[q]; ord[q] = t; }
        let m2 = 0;
        for (let q = 0; q < n; q++) {
          const k = ord[q] * 8, T = c.trees;
          A[m2 * 4] = T[k] - c.x; A[m2 * 4 + 1] = T[k + 1]; A[m2 * 4 + 2] = T[k + 2] - c.z; A[m2 * 4 + 3] = T[k + 3];
          B[m2 * 4] = Math.cos(T[k + 4]); B[m2 * 4 + 1] = Math.sin(T[k + 4]); B[m2 * 4 + 2] = T[k + 6]; B[m2 * 4 + 3] = T[k + 5]; m2++;
        }
        const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', this.quadA); g.setIndex(this.quadI);
        g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = m2;
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(CH * 0.72, (c.max - c.min) / 2 + 4));
        c.uni = new THREE.Vector4(); c.mesh = new THREE.Mesh(g, this.matI(c.uni)); c.mesh.matrixAutoUpdate = false; c.mesh.renderOrder = 12; c.full = m2;
        this.place(c); this.group.add(c.mesh);
      }
      if (this.onChunk) this.onChunk(c);
      this.lastZoom = -1; this.ver = (this.ver || 0) + 1;
    }, 2 + d / 130);
  }

  place(c) {
    if (!c.mesh) return; const o = this.T.origin;
    c.uni.x = c.x - o.x; c.uni.y = c.z - o.z; c.uni.z = c.uni.z || 1;
    c.mesh.geometry.boundingSphere.center.set(c.x - o.x + CH / 2, (c.min + c.max) / 2, c.z - o.z + CH / 2);
  }

  setOrigin() { for (const c of this.chunks.values()) this.place(c); this.lastZoom = -1; this.ver = (this.ver || 0) + 1; }

  // focus: where the shadow map is centred while a scope is in use (relative to the origin)
  update(eye, camera, zoom, focus) {
    const ci = Math.floor(eye.x / CH), cj = Math.floor(eye.z / CH), R = Math.ceil(this.radius / CH);
    const reach = Math.pow(zoom, 0.72); this.TU.uEff.value = 1 / reach;
    if (ci !== this.ci || cj !== this.cj || !this.filled) {
      this.ci = ci; this.cj = cj; this.filled = true;
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const d = Math.hypot(i, j) * CH; if (d > this.radius) continue;
        if (!this.chunks.has(this.key(ci + i, cj + j))) this.addChunk(ci + i, cj + j, d);
      }
      for (const [k, c] of this.chunks) if (Math.hypot(c.i - ci, c.j - cj) * CH > this.radius + CH * 1.5) {
        if (c.job) c.job.dead = true;
        if (c.mesh) { this.group.remove(c.mesh); c.mesh.geometry.deleteAttribute('position'); c.mesh.geometry.index = null; c.mesh.geometry.dispose(); c.mesh.material.dispose(); }
        if (this.offChunk) this.offChunk(c);
        this.chunks.delete(k);
      }
      for (const c of this.chunks.values()) if (c.mesh) { const d = Math.hypot(c.i - ci, c.j - cj) * CH, q = d < 1100 ? 1 : d < 1800 ? 0.66 : 0.45; c.mesh.geometry.instanceCount = Math.ceil(c.full * q); c.uni.z = d < 1100 ? 1 : d < 1800 ? 1.1 : 1.22; }
    }
    // choose the trees drawn with full shapes
    const dir = this.d || (this.d = new THREE.Vector3()); camera.getWorldDirection(dir);
    const moved = eye.distanceToSquared(this.lastPos) > 2.2 || Math.abs(zoom - this.lastZoom) > 0.02 || dir.dot(this.lastDir) < (zoom > 1.2 ? 1 - 0.0009 / zoom : 0.988);
    if (!moved) return;
    this.lastPos.copy(eye); this.lastZoom = zoom; this.lastDir.copy(dir);
    const o = this.T.origin, z6 = Math.pow(zoom, 0.6), r0 = this.nearR[0] * z6, w0 = 3 * z6, f0 = 14 * reach, fw = 2 * reach, r1 = this.nearR[1] * reach, max = r1 + 2, sx = focus ? focus.x + o.x : eye.x, sz = focus ? focus.z + o.z : eye.z;
    const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect)) + (zoom > 1.2 ? 0.05 / Math.sqrt(zoom) : 0.16), all = zoom > 1.5 ? 0 : 34;
    for (const p of this.sets) for (const s of p) { s.n = 0; s.L[0].length = s.L[1].length = s.L[2].length = 0; } this.feet.n = 0;
    for (const m of this.bandT) { m.value.x = r0 - w0; m.value.y = r0 + w0; } for (const m of this.bandF) { m.value.x = f0 - fw; m.value.y = f0 + fw; }
    const put = (s, T, k, twin) => { if (s.n >= s.cap) return; s.n++; const x = T[k] - sx, z = T[k + 2] - sz, d = x * x + z * z; s.L[twin ? 2 : d < 6400 ? 0 : d < 48400 ? 1 : 2].push(T, k); };
    // both shapes where one goes over into the other, with some room for the steps until the next choice; only one of them throws the shadow
    const both = (p, d, r, w, T, k) => { const a = d < r + w + 1.6; if (a) put(p[0], T, k); if (d > r - w - 1.6) put(p[1], T, k, a); };
    const out = (dx, dy, dz, l, r) => { const a = half + r / l; return a < 3.1 && (dx * dir.x + dy * dir.y + dz * dir.z) / l < Math.cos(a); };
    const span = Math.ceil(max / CH);
    for (let j = cj - span; j <= cj + span; j++) for (let i = ci - span; i <= ci + span; i++) {
      const c = this.chunks.get(this.key(i, j)); if (!c || !c.trees) continue;
      const T = c.trees;
      for (let k = 0; k < T.length; k += 8) {
        const dx = T[k] - eye.x, dz = T[k + 2] - eye.z, d2 = dx * dx + dz * dz;
        if (d2 > max * max) continue;
        const d = Math.sqrt(d2);
        if (d > all) { const dy = T[k + 1] + 8 - eye.y; if (out(dx, dy, dz, Math.sqrt(d2 + dy * dy) + 0.01, 11)) continue; }
        both(this.sets[T[k + 5]], d, r0, w0, T, k); if (d < 34) this.foot(T, k);
      }
      const P = c.props, lim = 62 * reach;
      for (let k = 0; k < P.length; k += 8) {
        const kd = P[k + 5], low = LOW[kd]; if (!low) continue;
        const dx = P[k] - eye.x, dz = P[k + 2] - eye.z, d2 = dx * dx + dz * dz, lm = kd === PROP.REED ? lim * 2 : lim;
        if (d2 > lm * lm) continue; const d = Math.sqrt(d2), dy = P[k + 1] - eye.y;
        if (d > 12 && out(dx, dy, dz, Math.sqrt(d2 + dy * dy), 2)) continue;
        both(this.sets[low], d, f0, fw, P, k);
      }
    }
    for (const p of this.sets) for (const s of p) {
      let q = 0; const A = s.A.array, B = s.B.array;
      s.L.forEach((L, b) => { for (let i = 0; i < L.length; i += 2, q += 4) { const T = L[i], k = L[i + 1]; A[q] = T[k] - o.x; A[q + 1] = T[k + 1]; A[q + 2] = T[k + 2] - o.z; A[q + 3] = T[k + 3]; B[q] = Math.cos(T[k + 4]); B[q + 1] = Math.sin(T[k + 4]); B[q + 2] = T[k + 6]; B[q + 3] = T[k + 7]; } if (b === 0) s.n0 = q / 4; else if (b === 1) s.n1 = q / 4; });
      s.g.instanceCount = s.n; s.m.visible = s.n > 0; s.s.visible = s.n1 > 0;
      if (s.n) { s.A.clearUpdateRanges(); s.A.addUpdateRange(0, s.n * 4); s.A.needsUpdate = true; s.B.clearUpdateRanges(); s.B.addUpdateRange(0, s.n * 4); s.B.needsUpdate = true; }
    }
    { const f = this.feet; f.g.instanceCount = f.n; f.m.visible = f.n > 0; if (f.n) { f.F.needsUpdate = true; f.G.needsUpdate = true; } }
  }

  // trees whose trunk is near a point: for bumping into, hiding behind, stopping bullets
  near(x, z, r, fn) {
    const i0 = Math.floor((x - r) / CH), i1 = Math.floor((x + r) / CH), j0 = Math.floor((z - r) / CH), j1 = Math.floor((z + r) / CH);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = this.chunks.get(this.key(i, j)); if (!c || !c.trees) continue; const T = c.trees;
      for (let k = 0; k < T.length; k += 8) { const dx = T[k] - x, dz = T[k + 2] - z; if (dx * dx + dz * dz < r * r) fn(T, k, dx, dz); }
    }
  }

  pending(maxD) {
    let n = 0; for (const c of this.chunks.values()) if (c.job && Math.hypot(c.i - this.ci, c.j - this.cj) * CH <= maxD) n++; return n;
  }

  dispose() {
    for (const c of this.chunks.values()) { if (c.job) c.job.dead = true; if (c.mesh) { c.mesh.geometry.dispose(); c.mesh.material.dispose(); } }
    this.feet.g.dispose(); this.feet.m.material.dispose(); this.chunks.clear(); this.E.scene.remove(this.group); this.bakeC.dispose(); this.bakeN.dispose();
    for (const p of this.sets) for (const s of p) { s.g.dispose(); s.gs.dispose(); }
    [...Object.values(this.mats).flat(), this.matS].forEach((m) => m.dispose());
  }
}
export { CH };

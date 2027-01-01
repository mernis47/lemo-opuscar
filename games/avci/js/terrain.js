// Endless ground: a quadtree of tiles around the player, finer when near (or when a scope looks at them).
import * as THREE from '../lib/three.module.js';
import { wear } from './share.js';
import { COMMON, SHADOW } from './glsl.js';
import { QUADS } from './tile-build.js';

const L0 = 64, LEVELS = 7, V = QUADS + 1;

const VERT = /* glsl */ `
in vec3 aGrid;     // x z 0..1, skirt flag
in vec2 aH;        // height here, height on the coarser level
uniform vec4 uTile;    // origin x z relative to the floating origin, size, range
uniform float uZoomK;
${COMMON}
out vec3 vP; out vec2 vT; out float vD; out float vCl;
void main(){
  vec2 xz = uTile.xy + aGrid.xy * uTile.z;
  vec3 p = vec3(xz.x, aH.x, xz.y);
  float d = distance(p, uCam) * uZoomK;
  float m = smoothstep(uTile.w * 0.68, uTile.w * 0.97, d);
  p.y = mix(aH.x, aH.y, m) - aGrid.z * uTile.z * 0.045;
  vP = p; vT = aGrid.xy; vD = d; vCl = cloudSun(p);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */ `
precision highp float; precision highp sampler2DArray;
in vec3 vP; in vec2 vT; in float vD; in float vCl; out vec4 outColor;
${COMMON}
${SHADOW}
uniform sampler2D uMap; uniform vec2 uMapN;
uniform sampler2DArray uAlb; uniform sampler2DArray uNrm;
uniform vec4 uSnowP;     // line height, amount, wetness, leaf litter
uniform vec3 uTintGrass; uniform vec3 uTintDry; uniform vec3 uTintForest; uniform vec3 uCanopy; uniform vec4 uRepeat; uniform vec3 uBlade0; uniform vec3 uBlade1; uniform float uTufts; uniform float uMid[7];
vec3 TX(sampler2DArray s, vec3 u, float bias, vec2 gx, vec2 gy, bool g){ if (g) { float k = exp2(bias); return textureGrad(s, u, gx * k, gy * k).rgb; } return texture(s, u, bias).rgb; }
void main(){
  vec2 tuv = (vT * (uMapN.x - 1.0) + 0.5) / uMapN.x;
  vec4 m = texture(uMap, tuv);
  vec3 N; N.xz = m.rg * 2.0 - 1.0; N.y = sqrt(max(0.02, 1.0 - dot(N.xz, N.xz)));
  float forest = m.b;
  vec2 W = vP.xz + uOrg;
  float dist = distance(vP, cameraPosition), D = distance(uCam, cameraPosition) > 0.5 ? min(vD, dist * 0.3) : vD; // in the bullet's view the land is cut to suit the hunter, but painted as the round sees it, and finely, for no grass is drawn there
  vec4 n0 = texture(uNoise, W * 0.0021), n1 = texture(uNoise, W * 0.0137 + 0.31), n2 = texture(uNoise, W * 0.093 + 0.7);
  float slope = 1.0 - N.y;
  float jit = (n1.r - 0.5) * 0.5 + (n2.g - 0.5) * 0.35;

  // layer weights: 0 meadow 1 dry grass 2 forest floor 3 soil 4 rock 5 pebbles 6 snow
  float rock = smoothstep(0.20, 0.34, slope + jit * 0.16 + smoothstep(380.0, 620.0, vP.y) * 0.10);
  float shore = smoothstep(1.5, 0.35, vP.y + jit * 1.3);
  float ff = smoothstep(0.24, 0.70, forest + jit * 0.6);
  float dry = smoothstep(0.36, 0.72, n0.g * 0.55 + n1.b * 0.45 + jit * 0.30 + uSnowP.w * 0.22);
  float soil = smoothstep(0.77, 1.02, n1.g + jit * 0.55) * (1.0 - ff) * 0.6;
  soil = max(soil, smoothstep(0.10, 0.20, slope + jit * 0.12) * 0.55);

  float open = (1.0 - rock) * (1.0 - shore), mw = (1.0 - ff) * (1.0 - soil) * open, w0 = (1.0 - dry) * mw, w1 = dry * mw, w2 = ff * (1.0 - soil * 0.4) * open, w3 = soil * open, w4 = rock * (1.0 - shore * 0.5), w5 = shore * (1.0 - rock * 0.5);
  int a = 0, b = 1; float wa = w0, wb = w1; if (w1 > w0) { a = 1; b = 0; wa = w1; wb = w0; } // the two that weigh most
#define TOP(w, i) if (w > wb) { if (w > wa) { wb = wa; b = a; wa = w; a = i; } else { wb = w; b = i; } }
  TOP(w2, 2) TOP(w3, 3) TOP(w4, 4) TOP(w5, 5)

  float rep = uRepeat.x;
  vec2 uvN = vP.xz * rep + uRepeat.zw, uvW = W * rep; // near: offset worked out exactly outside, so it stays sharp far from the start
  bool side = a == 4 || (b == 4 && wb > 0.2); vec2 gx = vec2(0.0), gy = gx;
  if (side) { // steep rock: project sideways so it does not smear. How fast the picture changes is worked out from the place itself, or its seams would sparkle
    vec3 px = dFdx(vP) * rep, py = dFdy(vP) * rep; gx = px.xz; gy = py.xz;
    vec3 an = abs(N) + (n2.rgb - 0.5) * 0.12; // the side it faces most, so it is stretched least; the seams are ragged
    if (an.x > an.z && an.x > an.y) { uvN = vec2(vP.z * rep + uRepeat.w, vP.y * rep); uvW = vec2(W.y, vP.y) * rep; gx = px.zy; gy = py.zy; }
    else if (an.z > an.y) { uvN = vec2(vP.x * rep + uRepeat.z, vP.y * rep); uvW = vec2(W.x, vP.y) * rep; gx = px.xy; gy = py.xy; }
  }
  // the same picture at three sizes, each where it does not show that it repeats
  vec2 uvF = uvW * 0.1375 + n1.rg * 0.05, uvG = uvW.yx * 0.0225 + n1.br * 0.04, uv1 = D < 160.0 ? uvN : uvG;
  float far = smoothstep(18.0, 110.0, D), m1 = mix(0.72 - 0.62 * far, 0.90, smoothstep(165.0, 560.0, D)), lb = 5.0 * smoothstep(900.0, 4200.0, D), fb = 9.0 - 9.0 * smoothstep(10.0, 75.0, D); // fb: close by the enlarged picture is only a soft blotch, or single leaves would show as big pale smudges
  vec2 fx = gx * 0.1375, fy = gy * 0.1375, ex = D < 160.0 ? gx : gx.yx * 0.0225, ey = D < 160.0 ? gy : gy.yx * 0.0225;
  vec3 ca = mix(TX(uAlb, vec3(uvF, float(a)), a == 4 ? 0.0 : fb, fx, fy, side), TX(uAlb, vec3(uv1, float(a)), lb, ex, ey, side), m1);
  if (a == 4 && D > 70.0) { // a rock face from afar: the picture once more, larger and turned, in ragged patches, so that no ledge comes twice; bands of layers, dark runs of water
    vec2 q = uvW / rep; float fr = smoothstep(70.0, 220.0, D), pat = smoothstep(0.40, 0.60, texture(uNoise, W * 0.0043 + vP.y * vec2(0.0031, 0.0023) + 0.2).g * 0.7 + n2.r * 0.3);
    ca = mix(ca, TX(uAlb, vec3(vec2(q.x * 0.61 - q.y * 0.79, q.x * 0.79 + q.y * 0.61) * 0.0127 + n1.gr * 0.05, 4.0), lb, gx / rep * 0.0127, gy / rep * 0.0127, side), pat * fr * 0.85);
    float band = texture(uNoise, vec2((W.x + W.y) * 0.0006, vP.y * 0.0104 + n0.r * 0.10)).r, run = texture(uNoise, W * 0.0150 + vP.y * 0.0011 + 0.4).b, crack = texture(uNoise, W * 0.0061 + vP.y * vec2(0.0029, 0.0019) + 0.7).g; // these run on from one side of the rock to the next
    ca *= mix(vec3(1.0), (0.60 + 0.80 * band) * (0.72 + 0.56 * run) * (0.55 + 0.45 * smoothstep(0.24, 0.42, crack)) * 1.16 * mix(vec3(1.10, 1.0, 0.86), vec3(0.90, 0.98, 1.08), smoothstep(0.35, 0.65, n0.b)), fr);
  }
  vec3 cb = ca, na = vec3(0.5, 0.5, 0.5), nb = na; bool two = wb > 0.015 && wa - wb < 0.62; // where one layer rules, the other is not even looked up
  if (D < 160.0) { na = TX(uNrm, vec3(uvN, float(a)), 0.0, gx, gy, side); nb = na; if (two) nb = TX(uNrm, vec3(uvN, float(b)), 0.0, gx, gy, side); }
  else { na = D < 410.0 ? TX(uNrm, vec3(uvF, float(a)), lb, fx, fy, side) : TX(uNrm, vec3(uvG, float(a)), lb, ex, ey, side); nb = na; }
  float bk = D < 410.0 ? 1.0 - smoothstep(190.0, 400.0, D) : smoothstep(420.0, 900.0, D); na.b = mix(0.5, na.b, bk); nb.b = mix(0.5, nb.b, bk);
  float ha = na.b + wa * 1.4, hb = nb.b + wb * 1.4;
  float k = smoothstep(-0.55, 0.55, ha - hb); if (wb < 0.02) k = 1.0; if (k > 0.985) two = false;
  if (two) cb = mix(TX(uAlb, vec3(uvF, float(b)), b == 4 ? 0.0 : fb, fx, fy, side), TX(uAlb, vec3(uv1, float(b)), lb, ex, ey, side), m1); else k = 1.0;
  // season tints
  vec3 ta = a == 0 ? uTintGrass : a == 1 ? uTintDry : a == 2 ? uTintForest : vec3(1.0);
  vec3 tb = b == 0 ? uTintGrass : b == 1 ? uTintDry : b == 2 ? uTintForest : vec3(1.0);
  vec3 alb = mix(cb * tb, ca * ta, k);
  const vec3 LU = vec3(0.3, 0.59, 0.11); float det = clamp(dot(mix(cb, ca, k), LU) / mix(uMid[b], uMid[a], k), 0.25, 2.2); // light and dark of the real meadow against its own middle
  vec3 nn = mix(nb, na, k); nn.xy = nn.xy * 2.0 - 1.0;
  float beach = shore * (1.0 - rock) * smoothstep(0.44, 0.56, n0.b * 0.45 + n1.b * 0.55 + jit * 0.14);
  if (beach > 0.01) { float g1 = texture(uNoise, W * 0.61).r, g2 = D < 60.0 ? texture(uNoise, W * 3.7).g : 0.5; vec3 sd = mix(vec3(0.315, 0.245, 0.150), vec3(0.455, 0.370, 0.245), g1 * 0.6 + n2.b * 0.4) * (0.72 + 0.56 * mix(0.5, g2, 1.0 - smoothstep(12.0, 60.0, D))); float bk2 = smoothstep(0.30, 0.62, beach + (nn.z - 0.5) * 0.35); alb = mix(alb, sd, bk2 * 0.94); nn.xy *= 1.0 - 0.80 * bk2; nn.z = mix(nn.z, 0.42 + 0.16 * g1, bk2); }
  float hgt = nn.z; float moss = ff * smoothstep(0.50, 0.68, n2.b * 0.55 + n1.r * 0.45 + (hgt - 0.5) * 0.25) * (1.0 - far) * (1.0 - 0.55 * uSnowP.w); alb = mix(alb, vec3(0.040, 0.066, 0.016) * (0.55 + 0.9 * hgt), moss * 0.46);
  // small variations leave one after the other with distance, the finest first, before their repeats could show as a weave
  float q1 = 1.0 - smoothstep(35.0, 110.0, D), q2 = 1.0 - smoothstep(90.0, 280.0, D), q3 = 1.0 - smoothstep(240.0, 760.0, D);
  alb *= 0.80 + 0.42 * n0.r; alb *= 1.0 + 0.24 * (n2.r - 0.5) * q3;

  // beyond the drawn blades the ground takes the colour of its grass
  float gcov = uTufts * clamp(1.12 - forest * 1.15, 0.0, 1.0) * (1.0 - soil * 0.85) * (1.0 - rock) * (1.0 - shore) * (1.0 - smoothstep(430.0, 590.0, vP.y));
  float gk = gcov * smoothstep(5.0, 34.0, D), gn = max(gk, gcov * mix(0.62, 0.86, uCalm)); // between the blades close by the ground is of their colour too, darker in the hollows
  float tf = 0.5 + (n2.r - 0.5) * 0.15 * q3;
  if (q1 > 0.0) tf += (texture(uNoise, W * 0.41).g - 0.5) * 0.56 * q1;
  if (q2 > 0.0) tf += (texture(uNoise, W * vec2(0.17, 0.15) + 0.2).b - 0.5) * 0.26 * q2;
  vec3 gav = mix(mix(uBlade0, uBlade1, 0.52), mix(vec3(0.115, 0.092, 0.036), vec3(0.34, 0.265, 0.125), 0.56) * uTintDry, clamp(mix(dry, 0.44, 0.48 * smoothstep(30.0, 170.0, D)) * 0.80 + 0.05, 0.0, 1.0)); // from afar the patches of green and straw run into each other
  gav *= (0.36 + 1.05 * tf) * (0.76 + 0.48 * n0.r) * (0.80 + 0.40 * n1.b) * mix(vec3(0.93, 1.02, 1.05), vec3(1.07, 1.0, 0.91), smoothstep(0.25, 0.75, n1.g)) * mix(mix(0.30 + 1.05 * hgt, 0.80, uCalm * 0.6), 1.0, smoothstep(8.0, 40.0, D)); gav *= mix(1.0, det, 0.40 + 0.45 * smoothstep(8.0, 40.0, D)); // stems, seed heads and gaps go on beyond the drawn blades
  alb = mix(alb, gav, gn * 0.88);
  if (D > 80.0 && uSnowP.y < 0.5) { float sh1 = texture(uNoise, W * 0.031 + 0.9).r, sh2 = texture(uNoise, W * 0.117 + 0.35).g; alb = mix(alb, uCanopy * (1.2 + 1.6 * sh2), smoothstep(0.60, 0.72, sh1 * 0.52 + sh2 * 0.48) * smoothstep(80.0, 260.0, D) * (1.0 - smoothstep(1500.0, 3600.0, D)) * clamp(gcov + 0.25 * (1.0 - rock), 0.0, 1.0) * 0.62); } // low scrub on far slopes

  // distant forest reads as a dark canopy
  float can = smoothstep(500.0, 1500.0, D) * smoothstep(0.35, 0.75, forest + jit * 0.4);
  alb = mix(alb, uCanopy * (0.75 + 0.5 * n2.b), can);

  // snow
  float sl = uSnowP.x + (n1.r - 0.5) * 130.0 + (n0.r - 0.5) * 160.0 + slope * 190.0;
  // it lies in patches with firm edges: hollows keep it, tufts and stones come out of it first
  float melt = clamp(0.5 + (n2.g * 0.42 + tf * 0.40 + n1.b * 0.18 - 0.5) * 2.3 + (hgt - 0.5) * 0.35 * (1.0 - far), 0.0, 1.0), sw = 0.05 + 0.16 * smoothstep(60.0, 700.0, D); float snow = smoothstep(melt - sw, melt + sw, (vP.y - sl) / 90.0 + 0.45);
  snow = max(snow, uSnowP.y * smoothstep(0.0, 0.5, uSnowP.y * 1.45 - slope * 1.9 - (hgt * 0.34 + n2.g * 0.28) * (1.0 - 0.35 * far) - ff * 0.18 + 0.06));
  snow *= smoothstep(0.62, 0.45, slope + jit * 0.2);
  snow *= smoothstep(-0.1, 0.35, vP.y);
  if (snow > 0.0) {
    vec3 sc = texture(uAlb, vec3(uvN * 0.7, 6.0)).rgb, sn = D < 160.0 ? texture(uNrm, vec3(uvN * 0.7, 6.0)).rgb : vec3(0.5);
    alb = mix(alb, vec3(0.86, 0.89, 0.93) * (0.92 + 0.12 * sc.r) * mix(1.0, 0.86, can), snow); nn.xy = mix(nn.xy, (sn.xy * 2.0 - 1.0) * 0.8, snow);
  }

  // light
  float wet = max(uSnowP.z * (1.0 - snow), smoothstep(0.75, 0.05, vP.y) * 0.9);
  alb *= 1.0 - 0.45 * wet * (1.0 - snow);
  float bump = mix(1.0, 0.45, far) * bk;
  vec3 Nn = normalize(N + vec3(nn.x, 0.0, nn.y) * bump * 0.85);
  float ao = mix(0.62 + 0.48 * hgt, 1.0, max(snow * 0.7, far * 0.6)); vec3 roof = mix(vec3(1.0), uRoof, smoothstep(0.2, 0.9, forest) * (1.0 - can)); // light that has come through leaves
  float nl = max(dot(Nn, uSun), 0.0);
  gk *= 1.0 - snow; nl = mix(nl, clamp(dot(Nn, uSun) * 0.75 + 0.25, 0.0, 1.0) * 0.86 + pow(clamp(dot(normalize(vP - uCam), uSun), 0.0, 1.0), 4.0) * 0.62, gk);
  float sh = nl > 0.0 ? sunShadow(vP, N) * vCl : 0.0;
  // trees beyond the shadow map still darken the ground under them
  sh *= 1.0 - 0.6 * smoothstep(60.0, 160.0, D) * smoothstep(0.35, 0.8, forest) * (1.0 - can);
  vec3 col = alb * (uSunCol * nl * sh + ambient(Nn) * roof * ao) / PI;
  vec3 vd = normalize(uCam - vP);
  vec3 hv = normalize(vd + uSun);
  float gl = mix(18.0, 90.0, wet);
  float sp = pow(max(dot(Nn, hv), 0.0), gl) * (gl + 8.0) / 25.0;
  float fr = 0.04 + 0.96 * pow(1.0 - max(dot(vd, Nn), 0.0), 5.0);
  col += uSunCol * sh * nl * sp * mix(0.012, 0.09, wet); if (wet > 0.0) col += skyLut(reflect(-vd, Nn)) * fr * wet * 0.35;
  if (snow > 0.2 && dist < 60.0) { // glitter
    float g = hash12(floor(W * 90.0)); vec2 gv = fract(W * 90.0) - 0.5;
    float tw = pow(max(0.0, sin(g * 91.0 + dot(vd, vec3(41.0, 17.0, 29.0)))), 18.0);
    col += uSunCol * sh * tw * step(0.93, g) * smoothstep(0.45, 0.1, length(gv)) * 0.55 * snow * smoothstep(60.0, 10.0, dist);
  }
  if (uThermal > 0.5) { outColor = vec4(thermal(alb * 0.5, 0.0), 1.0); return; }
  outColor = vec4(haze(col, vP), 1.0);
}`;

export class Terrain {
  constructor(scene, U, seed, textures, land) {
    this.scene = scene; this.U = U; this.land = land;
    this.tiles = new Map();
    this.queue = []; this.busy = 0; this.workers = []; this.ready = 0;
    this.plantWait = new Map();
    this.group = new THREE.Group(); scene.add(this.group);
    this.K = 1.6;
    this.viewDist = 9000;
    this.zoom = 1;
    this.frustum = new THREE.Frustum(); this.pm = new THREE.Matrix4();
    this.TU = {
      uAlb: { value: textures.albedo }, uNrm: { value: textures.normal },
      uSnowP: { value: new THREE.Vector4(1e5, 0, 0, 0) }, uTintGrass: { value: new THREE.Vector3(1, 1, 1) }, uTintDry: { value: new THREE.Vector3(1, 1, 1) },
      uTintForest: { value: new THREE.Vector3(1, 1, 1) }, uCanopy: { value: new THREE.Vector3(0.05, 0.08, 0.03) }, uBlade0: { value: new THREE.Vector3(0.08, 0.11, 0.03) }, uBlade1: { value: new THREE.Vector3(0.2, 0.2, 0.08) }, uTufts: { value: 1 }, uMid: { value: textures.albedo.mean }, uRepeat: { value: new THREE.Vector4(0.42, 0, 0, 0) }, uZoomK: { value: 1 }
    };
    this.makeGrid();
    const n = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => this.onMsg(w, e.data);
      w.onerror = (e) => { this.failed = e.message || 'worker'; };
      w.postMessage({ type: 'init', seed });
      w.load = 0;
      this.workers.push(w);
    }
    this.id = 1; this.jobs = new Map();
  }

  makeGrid() {
    const g = [], idx = [];
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) g.push(i / QUADS, j / QUADS, 0);
    for (let j = 0; j < QUADS; j++) for (let i = 0; i < QUADS; i++) {
      const a = j * V + i, b = a + 1, c = a + V, d = c + 1;
      idx.push(a, d, b, a, c, d); // diagonal a-d matches the level blending
    }
    // skirts
    this.skirt = [];
    const ring = [];
    for (let i = 0; i < V; i++) ring.push(i);
    const sides = [ring.map(i => i), ring.map(i => QUADS * V + i), ring.map(i => i * V), ring.map(i => i * V + QUADS)];
    sides.forEach((s, k) => {
      const base = g.length / 3;
      s.forEach(v => { g.push(g[v * 3], g[v * 3 + 1], 1); this.skirt.push(v); });
      for (let i = 0; i < QUADS; i++) {
        const a = s[i], b = s[i + 1], c = base + i, d = base + i + 1;
        idx.push(a, b, d, a, d, c, a, d, b, a, c, d); // seen from both sides: the bullet's view looks at the land from another place than the hunter
      }
    });
    this.grid = new THREE.BufferAttribute(new Float32Array(g), 3);
    this.index = new THREE.BufferAttribute(new Uint16Array(idx), 1);
    this.nv = g.length / 3;
  }

  // one material for all pieces of the ground
  dress(mesh, tile) {
    const u = tile.u = { uTile: { value: new THREE.Vector4() }, uMap: { value: tile.map }, uMapN: { value: new THREE.Vector2(tile.n, 0) } };
    this.mat = this.mat || new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...this.U, ...this.TU, ...u } }); return wear(mesh, this.mat, u);
  }

  post(job) {
    let w = this.workers[0];
    for (const q of this.workers) if (q.load < w.load) w = q;
    if (w.load >= 2) return false;
    w.load++; this.busy++;
    this.jobs.set(job.id, job);
    w.postMessage(job.msg);
    return true;
  }

  onMsg(w, m) {
    if (m.type === 'ready') { this.ready++; return; }
    w.load--; this.busy--;
    const job = this.jobs.get(m.id); this.jobs.delete(m.id);
    if (job && !job.dead) job.done(m);
  }

  requestPlants(x, z, size, opt, done, prio) {
    const id = this.id++;
    const job = { id, prio, msg: { type: 'plants', id, x, z, size, opt }, done };
    this.queue.push(job);
    return job;
  }

  key(l, i, j) { return l + ':' + i + ':' + j; }

  want(l, i, j, d) {
    const k = this.key(l, i, j);
    let t = this.tiles.get(k);
    if (t) { t.used = this.frame; return t; }
    const size = L0 << l, n = l < 2 ? 65 : 129;
    t = { k, l, i, j, size, n, used: this.frame, mesh: null, x: i * size, z: j * size, shown: false };
    this.tiles.set(k, t);
    const id = this.id++;
    t.job = { id, prio: d / (size * 0.6) - l * 0.4, msg: { type: 'tile', id, x: t.x, z: t.z, size, n }, done: (m) => this.finish(t, m) };
    this.queue.push(t.job);
    return t;
  }

  finish(t, m) {
    t.job = null;
    const h = new Float32Array(this.nv * 2);
    h.set(m.verts);
    const base = V * V;
    for (let i = 0; i < this.skirt.length; i++) { const v = this.skirt[i]; h[(base + i) * 2] = m.verts[v * 2]; h[(base + i) * 2 + 1] = m.verts[v * 2 + 1]; }
    t.h = m.verts; t.min = m.min; t.max = m.max;
    const map = new THREE.DataTexture(m.tex, t.n, t.n, THREE.RGBAFormat);
    map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.generateMipmaps = true;
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; map.needsUpdate = true; map.anisotropy = 2;
    t.map = map;
    const g = new THREE.BufferGeometry();
    g.setAttribute('aGrid', this.grid); g.setAttribute('aH', new THREE.BufferAttribute(h, 2));
    g.setIndex(this.index);
    const mesh = this.dress(new THREE.Mesh(g), t);
    const cy = (m.min + m.max) / 2, hy = (m.max - m.min) / 2 + t.size * 0.05;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(t.size * 0.7072, hy));
    t.cy = cy; t.hy = hy;
    t.mesh = mesh; mesh.visible = false; mesh.matrixAutoUpdate = false; mesh.tile = t;
    this.place(t);
    this.group.add(mesh);
    this.dirty = true;
    if (this.onTile) this.onTile(t);
  }

  place(t) {
    if (!t.mesh) return;
    const o = this.origin, x = t.x - o.x, z = t.z - o.z;
    t.u.uTile.value.set(x, z, t.size, t.size * this.K * 2);
    t.mesh.geometry.boundingSphere.center.set(x + t.size / 2, t.cy, z + t.size / 2);
  }

  setOrigin(o) { this.origin = o; for (const t of this.tiles.values()) this.place(t); }

  // eye in world coordinates
  update(eye, camera, zoom, budget = 4) {
    this.frame = (this.frame || 0) + 1;
    this.eye = eye; this.zoom = zoom;
    this.TU.uZoomK.value = 1 / zoom;
    camera.updateMatrixWorld();
    this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pm);
    const top = LEVELS - 1, S = L0 << top;
    const R = Math.ceil(this.viewDist / S);
    const ci = Math.floor(eye.x / S), cj = Math.floor(eye.z / S);
    this.show = [];
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) this.visit(top, i, j);
    // hide everything, show the chosen set
    for (const t of this.tiles.values()) t.next = false;
    for (const t of this.show) t.next = true;
    for (const t of this.tiles.values()) if (t.mesh && t.mesh.visible !== t.next) t.mesh.visible = t.next;
    // feed the workers, most urgent first
    if (this.queue.length) {
      this.queue = this.queue.filter(j => !j.dead);
      if (this.queue.length > 1) this.queue.sort((a, b) => a.prio - b.prio);
      while (this.queue.length && budget-- > 0) { if (!this.post(this.queue[0])) break; this.queue.shift(); }
    }
    if (this.tiles.size > 330) this.evict();
  }

  dist(l, i, j) {
    const S = L0 << l, e = this.eye;
    const dx = Math.max(i * S - e.x, 0, e.x - (i + 1) * S), dz = Math.max(j * S - e.z, 0, e.z - (j + 1) * S);
    let dy = 0;
    const t = this.tiles.get(this.key(l, i, j));
    if (t && t.mesh) dy = Math.max(t.min - e.y, 0, e.y - t.max);
    return Math.hypot(dx, dz, dy);
  }

  inView(l, i, j) {
    const S = L0 << l, o = this.origin;
    this.box = this.box || new THREE.Box3();
    const t = this.tiles.get(this.key(l, i, j));
    this.box.min.set(i * S - o.x, t && t.mesh ? t.min - 2 : -20, j * S - o.z);
    this.box.max.set((i + 1) * S - o.x, t && t.mesh ? t.max + 2 : 900, (j + 1) * S - o.z);
    return this.frustum.intersectsBox(this.box);
  }

  visit(l, i, j) {
    const d = this.dist(l, i, j);
    if (d > this.viewDist) return true;
    const S = L0 << l;
    const t = this.want(l, i, j, d);
    let eff = d;
    if (this.zoom > 1.01) eff = this.inView(l, i, j) ? d / this.zoom : d;
    if (l > 0 && eff < S * this.K) {
      // refine only when all four children are there, so no holes appear
      let ok = true;
      for (let q = 0; q < 4; q++) {
        const c = this.want(l - 1, i * 2 + (q & 1), j * 2 + (q >> 1), d);
        if (!c.mesh) ok = false;
      }
      if (ok) { for (let q = 0; q < 4; q++) this.visit(l - 1, i * 2 + (q & 1), j * 2 + (q >> 1)); return true; }
    }
    if (t.mesh) this.show.push(t);
    return !!t.mesh;
  }

  evict() {
    const old = [...this.tiles.values()].filter(t => this.frame - t.used > 90).sort((a, b) => a.used - b.used);
    for (const t of old.slice(0, 40)) this.drop(t);
  }

  drop(t) {
    this.tiles.delete(t.k);
    if (t.job) { t.job.dead = true; return; }
    if (t.mesh) { this.group.remove(t.mesh); t.mesh.geometry.deleteAttribute('aGrid'); t.mesh.geometry.index = null; t.mesh.geometry.dispose(); t.map.dispose(); }
  }

  dispose() { for (const t of [...this.tiles.values()]) this.drop(t); this.mat?.dispose(); this.workers.forEach(w => w.terminate()); this.scene.remove(this.group); }

  // Height of the ground as drawn near the player; exact land shape elsewhere
  heightAt(x, z) {
    for (let l = 0; l < 3; l++) {
      const S = L0 << l, i = Math.floor(x / S), j = Math.floor(z / S);
      const t = this.tiles.get(this.key(l, i, j));
      if (t && t.h && t.next) return this.sample(t, x, z);
    }
    return this.land.height(x, z);
  }

  sample(t, x, z) {
    const u = (x - t.x) / t.size * QUADS, v = (z - t.z) / t.size * QUADS;
    const i = Math.min(QUADS - 1, Math.max(0, u | 0)), j = Math.min(QUADS - 1, Math.max(0, v | 0));
    const fx = u - i, fz = v - j, H = t.h, a = (j * V + i) * 2;
    const h00 = H[a], h10 = H[a + 2], h01 = H[a + V * 2], h11 = H[a + V * 2 + 2];
    return fx > fz ? h00 + (h10 - h00) * fx + (h11 - h10) * fz : h00 + (h11 - h01) * fx + (h01 - h00) * fz;
  }

  normalAt(x, z, out, e = 0.8) {
    const hx = this.heightAt(x + e, z) - this.heightAt(x - e, z), hz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    return out.set(-hx, 2 * e, -hz).normalize();
  }

  // Share of the view that is ready, for the loading bar
  progress() {
    let have = 0, all = 0;
    for (const t of this.tiles.values()) { all++; if (t.mesh) have++; }
    return all ? have / all : 0;
  }
}

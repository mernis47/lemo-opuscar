// Shared shader code: light, sky colour, haze, shadows, noise.
// Every material in the game includes these, so the whole scene is lit the same way.
export const COMMON = /* glsl */ `
#define PI 3.14159265
uniform vec3 uSun;        // direction to the sun (or moon)
uniform vec3 uSunCol;     // its light on the ground
uniform vec3 uAmbUp;      // light from the sky above
uniform vec3 uAmbSide;    // light from the horizon
uniform vec3 uAmbDown;    // light bounced from the ground
uniform vec3 uCam;        // eye, relative to the floating origin
uniform vec2 uOrg;        // floating origin, wrapped for texture lookups
uniform sampler2D uSkyLut;
uniform sampler2D uNoise;
uniform vec4 uFog;        // haze density, blue share, mist density, height the mist lies at
uniform float uTime;
uniform vec4 uWind;       // direction x z, strength, gust phase
uniform float uThermal;
uniform float uCalm; // 0 standing, 1 walking: fine contrasts of the ground are held back then, as the eye does
uniform float uExposure;
uniform vec4 uFire; uniform vec3 uFireC; uniform vec3 uFireA; // a camp fire: place and strength; its light, and its light measured against that of the sky
uniform vec4 uCs; uniform vec3 uRoof; // light that has come through the leaves of a wood
         // shadows of clouds: shift, strength, how much sky is open

vec3 skyLut(vec3 d){
  float y = clamp(d.y, -1.0, 1.0);
  vec2 h = d.xz / max(1e-4, length(d.xz));
  vec2 s = uSun.xz / max(1e-4, length(uSun.xz));
  float u = sqrt(clamp(0.5 - 0.5 * dot(h, s), 0.0, 1.0));
  float v = 0.5 + 0.5 * sign(y) * sqrt(abs(y));
  return texture(uSkyLut, vec2(u * 0.984 + 0.008, v * 0.984 + 0.008)).rgb;
}
vec3 ambient(vec3 n){
  vec3 c = mix(uAmbSide, n.y > 0.0 ? uAmbUp : uAmbDown, abs(n.y));
  return c;
}
// distance haze plus a layer of mist: thickest at its own height, thin above, slowly thinner below
float mistF(float y){ float q = y - uFog.w; return q > 0.0 ? 16.0 * (1.0 - exp(-q / 16.0)) : 45.0 * (exp(q / 45.0) - 1.0); }
// light of the fire on a surface
float fireAt(float d2){ return pow(d2 + 1.0, -0.75) * smoothstep(900.0, 160.0, d2); }
vec3 fireOn(vec3 p, vec3 n){ if (uFire.w < 0.002) return vec3(0.0); vec3 v = uFire.xyz - p; float d2 = dot(v, v); return uFireA * (uFire.w * clamp(dot(n, v) * inversesqrt(d2 + 0.01) * 0.70 + 0.30, 0.0, 1.0) * fireAt(d2)); }
vec3 hazeOnly(vec3 col, vec3 p){
  vec3 v = p - cameraPosition; // not uCam: the bullet's view looks through its own air
  float d = length(v);
  vec3 dir = v / max(d, 1e-3);
  vec3 ext = vec3(1.0 - uFog.y * 0.55, 1.0 - uFog.y * 0.25, 1.0) ;
  vec3 T = exp(-d * uFog.x * ext);
  if (uFog.z > 1e-5) { // integrated along the ray
    float y0 = abs(cameraPosition.y), dy = p.y - y0, q0 = y0 - uFog.w;
    T *= exp(-clamp(uFog.z * d * (abs(dy) > 0.5 ? (mistF(p.y) - mistF(y0)) / dy : exp(q0 > 0.0 ? -q0 / 16.0 : q0 / 45.0)), 0.0, 12.0));
  }
  vec3 hd = normalize(vec3(dir.x, max(dir.y, 0.0) * 0.6 + 0.03, dir.z));
  vec3 air = skyLut(hd);
  return col * T + air * (1.0 - T);
}
// what every surface ends with. The fire is added here for all of them at once: the colour already holds the light of the sky, so the fire only says how many times more there is
vec3 haze(vec3 col, vec3 p){
  if (uFire.w > 0.002) { vec3 v = uFire.xyz - p; float d2 = dot(v, v), f = uFire.w * fireAt(d2);
#ifndef attribute
    vec3 n = cross(dFdx(p), dFdy(p)); n *= inversesqrt(max(dot(n, n), 1e-20)); if (dot(n, cameraPosition - p) < 0.0) n = -n; f *= clamp(dot(n, v) * inversesqrt(d2 + 0.01) * 0.70 + 0.30, 0.0, 1.0);
#else
    f *= 0.6;
#endif
    col += col * uFireC * f; }
  return hazeOnly(col, p);
}
// sun that comes through the clouds at a place: asked at the corners of a shape, for the shadows are hundreds of metres wide
float cloudSun(vec3 p){
  if (uCs.z < 0.01) return 1.0; vec2 q = (p.xz + uOrg + uSun.xz / max(uSun.y, 0.25) * (300.0 - p.y)) * 0.0011 + uCs.xy;
  float n = textureLod(uNoise, q, 0.0).r * 0.62 + textureLod(uNoise, q * 3.0 + 0.37, 0.0).g * 0.38;
  return 1.0 - uCs.z * smoothstep(uCs.w, uCs.w + 0.10, n);
}
vec3 thermal(vec3 c, float heat){
  float l = dot(c, vec3(0.3, 0.6, 0.1));
  float g = mix(0.05 + 0.16 * clamp(l * uExposure, 0.0, 1.0), 1.0, heat);
  return vec3(g) / uExposure;
}
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

export const SHADOW = /* glsl */ `
uniform highp sampler2DShadow uSh0;
uniform highp sampler2DShadow uSh1;
uniform mat4 uShM0;
uniform mat4 uShM1;
uniform vec4 uShP;   // texel size 0, texel size 1, strength, soft
float shTap(highp sampler2DShadow m, vec3 c, float t){
  float s = texture(m, vec3(c.xy + vec2(-0.5, -1.5) * t, c.z));
  s += texture(m, vec3(c.xy + vec2(1.5, -0.5) * t, c.z));
  s += texture(m, vec3(c.xy + vec2(0.5, 1.5) * t, c.z));
  s += texture(m, vec3(c.xy + vec2(-1.5, 0.5) * t, c.z));
  return s * 0.25;
}
float sunShadow(vec3 p, vec3 n){
  float nl = clamp(dot(n, uSun), 0.0, 1.0);
  vec3 q = p + n * (0.03 + 0.05 * (1.0 - nl));
  vec3 c = (uShM0 * vec4(q, 1.0)).xyz;
  vec2 e = abs(c.xy - 0.5);
  float r = 1.0;
  if (max(e.x, e.y) < 0.485 && c.z < 1.0) r = shTap(uSh0, c, uShP.x);
  else {
    q = p + n * 0.35;
    c = (uShM1 * vec4(q, 1.0)).xyz;
    e = abs(c.xy - 0.5);
    float m = max(e.x, e.y);
    if (m < 0.49 && c.z < 1.0) r = mix(shTap(uSh1, c, uShP.y), 1.0, smoothstep(0.42, 0.49, m));
  }
  return mix(1.0, r, uShP.z);
}
`;

// Fullscreen triangle vertex shader
export const FS_VERT = /* glsl */ `
out vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

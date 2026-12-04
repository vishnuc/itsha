import { sceneCanvas, sceneContext, imageWidth, imageHeight, type SceneCanvas, type SceneContext, type SceneImage } from "./runtime.ts";
import { preparation, releaseCanvases } from "./preparation.ts";
import { clearFrame, edgeFade, glowSprite, makeNoise, photoFrame, seededRandom, smoothstep, spriteCanvas, type LiveScene, type PhotoFrame } from "./kit.ts";
import { liftStars, makePhotoGl, photoPlanes, planesCanvas, pushPull, subtractStars, type LiftedStar } from "./photo-gl.ts";
export const dprCap = 2;
const WATER_V = 0.705;
const AXIS_Y = 618;
const RIDGE_Y = [497, 500, 500, 501, 501, 501, 502, 503, 503, 504, 504, 504, 505, 505, 504, 504, 504, 503, 503, 503, 501, 500, 499, 498, 497, 498, 497, 497, 496, 496, 496, 495, 496, 495, 495, 495, 495, 496, 497, 498, 499, 501, 500, 502, 501, 501, 502, 504, 506, 508, 508, 509, 510, 510, 510, 511, 513, 514, 516, 517, 519, 519, 519, 517, 514, 512, 511, 509, 508, 507, 505, 504, 504, 504, 506, 509, 511, 513, 514, 516, 517, 517, 518, 519, 520, 519, 518, 517, 517, 516, 514, 514, 516, 517, 519, 521, 523, 523, 525, 525, 524, 522, 521, 519, 519, 519, 519, 520, 521, 523, 523, 524, 525, 527, 528, 532, 533, 534, 535, 536, 535, 534, 532, 531, 528, 526, 525, 524, 523, 522, 520, 519, 517, 514, 512, 509, 508, 508, 507, 507, 507, 506, 505, 504, 502, 500, 499, 497, 494, 492, 490, 488, 490, 493, 493, 490, 489, 486, 483, 483, 484, 484, 487, 488, 490, 491, 492, 493, 495, 499, 503, 506, 507, 509, 511, 513, 514, 514, 515, 515, 515, 515, 515, 516, 519, 521, 524, 526, 526, 527, 530, 536, 542, 546, 548, 549, 549, 550, 550, 551, 551, 552, 554, 556, 556, 555, 554, 554, 553, 552, 551, 551, 551, 547, 546, 547, 549, 553, 551, 549, 554, 553, 552, 553, 547, 545, 546, 545, 543, 542, 544, 544, 543, 542, 542, 542, 540, 539, 535, 533, 530, 529, 527, 526, 525, 522, 519, 516, 513, 511, 512, 514, 514, 513, 512, 515, 516, 517, 520, 523, 527, 529, 530, 531, 529, 526, 526, 528, 529, 529, 527, 525, 524, 521, 518, 513, 506, 501, 500, 499, 498, 496, 492, 491, 491, 486, 481, 481, 483, 484, 485, 485, 486, 487, 488, 489, 489, 490, 491, 492, 494, 497, 502, 506, 507, 509, 511, 512, 513, 515, 515, 516, 518, 518, 515, 513, 513, 516, 515, 511, 511, 511, 508, 505, 503, 503, 503, 507, 508, 507, 508, 509, 512, 513, 513, 512, 512, 510, 509, 505, 502, 497, 495, 491, 485, 478, 473, 471, 469, 469, 469, 469, 469, 472, 475, 477, 479, 481, 483, 485, 486, 488, 491, 493, 494, 493, 493, 490, 487, 486, 484, 482, 480, 479, 475, 472, 470, 469, 465, 465, 465, 467, 468, 469, 469, 468, 469, 470, 469, 470, 472, 474, 476, 479, 482, 482, 484, 486, 487, 487, 489, 493, 494, 494, 492, 492, 494, 494, 492, 487, 486, 484, 483, 481, 475, 474, 471, 472, 469, 465, 464, 462, 460, 459, 457, 454, 453, 453, 452, 450, 448, 446, 444, 444, 444, 443, 442, 440, 442, 437, 436, 433, 431, 429];
const ridgeAt = (x: number) => {
    const f = Math.min(RIDGE_Y.length - 1.001, Math.max(0, x / 4)), i = Math.floor(f);
    return RIDGE_Y[i] + (RIDGE_Y[i + 1] - RIDGE_Y[i]) * (f - i);
};
const ridgeV = (u: number) => ridgeAt(u * 1774) / 887;
const POLE: readonly [
    number,
    number
] = [900, -1400];
const SWING = 0.0257, PERIOD = 200, EASE = 0.9;
const TURN_RATE = (SWING * 2 * Math.PI / PERIOD) * EASE / Math.asin(EASE);
const turnAt = (seconds: number) => SWING * Math.asin(EASE * Math.sin((2 * Math.PI * seconds) / PERIOD)) / Math.asin(EASE);
const SHORE: readonly [
    number,
    number
][] = [
    [0, 657], [80, 655], [150, 651], [200, 646], [230, 640], [245, 633], [262, 622], [1585, 622], [1600, 630], [1620, 640],
    [1660, 646], [1774, 650]
];
const SHORE_UNIFORM = new Float32Array(SHORE.flat());
const FOCAL = 1400, EYE = 1.6;
const SWELLS: readonly (readonly [
    number,
    number,
    number,
    number
])[] = [
    [3.2, 0.24, 0.97, 0.0011], [2.1, -0.33, 0.94, 0.0008], [1.3, 0.6, 0.8, 0.0006]
];
const RIPPLES: readonly (readonly [
    number,
    number,
    number,
    number
])[] = [
    [0.05, 0.85, 0.53, 0.0006], [0.075, 0.6, 0.8, 0.0007], [0.11, 0.95, 0.31, 0.0006]
];
const CALM_RIPPLE = 0.4, BREEZE_GAIN = 3.8;
const WIND: readonly [
    number,
    number
] = [0.8, 0.6];
const WIND_SPEED = 0.5;
const omega = (k: number) => Math.sqrt(9.81 * k + 0.0000728 * k * k * k);
const waveGlsl = (w: readonly [
    number,
    number,
    number,
    number
], phase: string, slope: string) => {
    const n = Math.hypot(w[1], w[2]);
    return `  { vec2 dir = vec2(${(w[1] / n).toFixed(4)}, ${(w[2] / n).toFixed(4)}); float kk = ${(2 * Math.PI / w[0]).toFixed(4)}; float sl = ${slope};
    float fold = kk * sl * 2.0 * (${FOCAL}.0 * abs(dir.y) * abs(dir.x * xz + dir.y * zpp) + dy * abs(dir.x) * abs(dir.x) * xpp);
    float att = min(resolve(kk, length(dir * vec2(fx, fz))), 0.3 / max(fold, 0.0001));
    g += dir * sl * cos(kk * dot(dir, W) - ${phase}) * att; lost += dir * dir * sl * sl * (1.0 - att * att) * 0.5; }\n`;
};
const METEOR_REFLECT = 0.3;
const CELL = 16, PER_CELL = 8;
const TRAIL_W = 256, TRAIL_H = 6;
type Meteor = {
    live: boolean;
    x: number;
    y: number;
    ux: number;
    uy: number;
    speed: number;
    length: number;
    born: number;
    life: number;
    power: number;
    thick: number;
    off: number;
};
type Fireball = {
    live: boolean;
    x: number;
    y: number;
    ux: number;
    uy: number;
    speed: number;
    born: number;
    life: number;
    power: number;
    size: number;
    warm: boolean;
    off: number;
    breakAt: number;
    frags: {
        ux: number;
        uy: number;
        speed: number;
        life: number;
        size: number;
        off: number;
    }[];
};
const CORE_S = 0.07, TAIL_S = 0.18, TRAIN_S = 0.9, LINGER = 2.6;
const PAST = 0.1;
const fireGlow = (p: number) => (p <= 0 || p >= 1 ? 0
    : smoothstep(0, 0.12, p) * (0.7 + 0.3 * smoothstep(0.1, 0.8, p)) * (1 + 0.4 * Math.exp(-(((p - 0.82) / 0.05) ** 2))) * (1 - smoothstep(0.9, 1, p)));
type Mist = {
    x: number;
    y: number;
    w: number;
    h: number;
    speed: number;
    alpha: number;
    off: number;
    near: number;
};
const FRAGMENT = `
uniform sampler2D uPlate;   // glow (stars lifted, filled under the land) above the axis, the lake's sky below
uniform sampler2D uMasks;   // r: sky, g: the lake's sky reflection, b: skyline (photo v)
uniform sampler2D uStars;   // per cell: PER_CELL stars × 2 texels (x hi/lo, y hi/lo) (r, g, b, σ)
uniform vec2 uStarSize;
uniform vec3 uGrid;         // cell (photo px), cells across, cells down
uniform vec4 uSky;          // pole (photo px), cos θ, sin θ
uniform vec2 uPhotoPx;
uniform float uAxis;
uniform float uAlpha;
uniform float uGlowTurn;     // 1 at night (the Milky Way turns), 0 at dusk (the twilight glow belongs to the sun)
uniform float uOnly;         // preview check: the lifted stars alone, on black
uniform vec4 uTwinkle;       // time (s, wrapped), strength (0 at t = 0 → 1; dusk gentler), colour share, -
uniform vec2 uShore[${SHORE.length}];
uniform vec4 uWave;          // ripple strength (0 at t = 0 → 1), meteor layer on, -, -
uniform vec4 uPh0;           // phases of the swells (ω·t, wrapped)
uniform vec4 uPh1;           // phases of the ripples
uniform vec4 uDrift;         // the breeze patches' drift, two octaves (noise units, wrapped)
uniform sampler2D uMeteor;   // the meteors as drawn this frame (half CSS resolution), for their reflections

vec2 turnBy(vec2 q, float s) { vec2 d = q - uSky.xy; return uSky.xy + vec2(uSky.z * d.x - s * d.y, s * d.x + uSky.z * d.y); }
vec2 unturn(vec2 P) { return turnBy(P, -uSky.w); }
vec2 turn(vec2 P) { return turnBy(P, uSky.w); }
// Off the photo's edges the sky continues as its own mirror image.
vec2 inside(vec2 q) {
  q = abs(q);
  return uPhotoPx - abs(uPhotoPx - q);
}
// The glow, softened by a fixed 4-tap filter so its fine grain looks the same at every sub-pixel offset.
vec3 glowAt(vec2 q) {
  vec2 o = vec2(0.3);
  vec3 c = layerAt(uPlate, inside(q + vec2(o.x, o.y)) / uPhotoPx).rgb + layerAt(uPlate, inside(q + vec2(-o.x, o.y)) / uPhotoPx).rgb
    + layerAt(uPlate, inside(q + vec2(o.x, -o.y)) / uPhotoPx).rgb + layerAt(uPlate, inside(q - o) / uPhotoPx).rgb;
  return c * 0.25;
}
// A star drawn at its exact sub-pixel spot (backing px offset d) with the photo's light F (backing px²). Small stars use
// a pixel-aligned trapezoid (a 2 px box smoothed by one pixel): sampled on the pixel grid its peak is always 1 and its
// sum always 4, whatever the sub-pixel offset, so a moving star keeps its brightness and size exactly instead of pulsing
// as it crosses pixels. Larger stars (σ ≥ 1 backing px) are Gaussians, whose sampling barely depends on the offset.
float trap(float x) { return clamp(1.5 - abs(x), 0.0, 1.0); }
// Scintillation: the air bends each star's light on its own, so it flickers fast, small and irregularly (log-normal),
// never in step with another star and never as a slow pulse. Brighter stars show it more, stars low in the sky (seen
// through more air) much more, and the brightest few flash a little colour (the air splits their light by wavelength).
float twHash(float i) { return fract(sin(mod(i, 289.0) * 12.9898 + 4.1414) * 43758.5453); }
float twNoise(float x) { float i = floor(x), f = fract(x); return mix(twHash(i), twHash(i + 1.0), f * f * (3.0 - 2.0 * f)) * 2.0 - 1.0; }
vec3 twinkle(vec2 s, float peak) {
  if (uTwinkle.y <= 0.0) return vec3(1.0);
  float seed = fract(sin(dot(mod(s, 289.0), vec2(12.9898, 78.233))) * 43758.5453) * 289.0;
  float low = smoothstep(100.0, 520.0, s.y);
  float amp = (0.1 + 0.8 * smoothstep(0.05, 0.35, peak)) * (0.6 + 0.6 * low) * uTwinkle.y;
  float t = uTwinkle.x;
  float n = 0.65 * twNoise(t * 6.3 + seed) + 0.35 * twNoise(t * 11.7 + seed * 1.7 + 50.0);
  float c = 0.35 * uTwinkle.z * smoothstep(0.2, 0.45, peak) * (0.3 + 0.4 * low) * uTwinkle.y;
  float h = t * 8.9 + seed * 2.3;
  vec3 hue = vec3(twNoise(h), twNoise(h + 17.0), twNoise(h + 34.0));
  return exp(vec3(amp * n) + c * (hue - (hue.r + hue.g + hue.b) / 3.0));
}
vec3 starsAt(vec2 q, vec2 pixB, float backPerPhoto) {
  vec3 sum = vec3(0.0);
  float margin = 7.3 / max(backPerPhoto, 0.01);
  float margin2 = margin * margin;
  vec2 c0 = floor(q / uGrid.x - 0.5);
  for (int cy = 0; cy < 2; cy++) for (int cx = 0; cx < 2; cx++) {
    vec2 cell = c0 + vec2(float(cx), float(cy));
    if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= uGrid.y || cell.y >= uGrid.z) continue;
    vec2 lo = cell * uGrid.x;
    vec2 dc = max(max(lo - q, q - (lo + uGrid.x)), vec2(0.0));
    if (dot(dc, dc) > margin2) continue;
    for (int k = 0; k < ${PER_CELL}; k++) {
      vec2 ij = vec2((cell.x * ${PER_CELL}.0 + float(k)) * 2.0, cell.y);
      vec4 b = texelAt(uStars, uStarSize, ij + vec2(1.0, 0.0));
      if (b.a <= 0.0) break;
      vec4 a = texelAt(uStars, uStarSize, ij);
      vec2 s = vec2(a.x * 255.0 * 256.0 + a.y * 255.0, a.z * 255.0 * 256.0 + a.w * 255.0) / 16.0;
      vec2 d = pixB - uvToBacking(turn(s) / uPhotoPx);
      if (abs(d.x) > 5.0 || abs(d.y) > 5.0) continue;
      float sig = b.a * 255.0 / 100.0;
      float se2 = backPerPhoto * backPerPhoto * (sig * sig + 0.1667);
      // Fitted peak (photo px) → light in backing px². In a small view (a thumbnail) the kernel's 2 px minimum spreads a
      // sub-pixel star over 4 px, so it reads dimmer than the photo's own point: a mild boost there (up to 1.5×).
      vec3 light = b.rgb * 6.2832 * sig * sig * backPerPhoto * backPerPhoto * (1.0 + clamp((0.6 - backPerPhoto) * 1.5, 0.0, 0.5))
        * twinkle(s, max(b.r, max(b.g, b.b)));
      float shape = se2 < 1.0 ? trap(d.x) * trap(d.y) * 0.25 : exp(-dot(d, d) / (2.0 * se2)) / (6.2832 * se2);
      sum += light * shape;
    }
  }
  return sum;
}

// ── The lake (as Lotus does it): a plane seen from EYE m up through a lens of FOCAL photo px, horizon on the axis ──
float shoreY(float x) {
  if (x >= uShore[6].x && x <= uShore[7].x) return uShore[6].y;
  if (x <= uShore[0].x) return uShore[0].y;
  if (x >= uShore[11].x) return uShore[11].y;
  if (x < uShore[6].x) {
    if (x <= uShore[3].x) {
      if (x <= uShore[1].x) return mix(uShore[0].y, uShore[1].y, (x - uShore[0].x) / max(uShore[1].x - uShore[0].x, 0.001));
      if (x <= uShore[2].x) return mix(uShore[1].y, uShore[2].y, (x - uShore[1].x) / max(uShore[2].x - uShore[1].x, 0.001));
      return mix(uShore[2].y, uShore[3].y, (x - uShore[2].x) / max(uShore[3].x - uShore[2].x, 0.001));
    }
    if (x <= uShore[4].x) return mix(uShore[3].y, uShore[4].y, (x - uShore[3].x) / max(uShore[4].x - uShore[3].x, 0.001));
    if (x <= uShore[5].x) return mix(uShore[4].y, uShore[5].y, (x - uShore[4].x) / max(uShore[5].x - uShore[4].x, 0.001));
    return mix(uShore[5].y, uShore[6].y, (x - uShore[5].x) / max(uShore[6].x - uShore[5].x, 0.001));
  }
  if (x <= uShore[9].x) {
    if (x <= uShore[8].x) return mix(uShore[7].y, uShore[8].y, (x - uShore[7].x) / max(uShore[8].x - uShore[7].x, 0.001));
    return mix(uShore[8].y, uShore[9].y, (x - uShore[8].x) / max(uShore[9].x - uShore[8].x, 0.001));
  }
  if (x <= uShore[10].x) return mix(uShore[9].y, uShore[10].y, (x - uShore[9].x) / max(uShore[10].x - uShore[9].x, 0.001));
  return mix(uShore[10].y, uShore[11].y, (x - uShore[10].x) / max(uShore[11].x - uShore[10].x, 0.001));
}
float hash(vec2 i) { i = mod(i, 289.0); return fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453); }
// Smooth value noise in -1..1, periodic (289) in both axes (so the wrapped drift is seamless).
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y) * 2.0 - 1.0;
}
// A Gaussian pre-filter over the pixel's footprint: what the pixel cannot resolve is not drawn as a wave.
float resolve(float k, float foot) { float s = k * foot * 0.55; return exp(-0.5 * s * s); }
// The surface slope (dh/dX, dh/dZ) at photo px P, and the slope variance the pixel cannot resolve (per axis).
vec2 waterSlope(vec2 P, float bpp, out vec2 lost) {
  float dy = max(P.y - uAxis, 1.0);
  float Z = ${EYE.toFixed(2)} * ${FOCAL}.0 / dy;
  vec2 W = vec2((P.x - 0.5 * uPhotoPx.x) * Z / ${FOCAL}.0, Z);
  // Metres of water per photo px: away (down the image), across, and across per px down; then per backing px.
  float zpp = Z * Z / (${EYE.toFixed(2)} * ${FOCAL}.0), xpp = Z / ${FOCAL}.0, xz = (P.x - 0.5 * uPhotoPx.x) / ${FOCAL}.0 * zpp;
  float fz = zpp / bpp, fx = xpp / bpp;
  vec2 g = vec2(0.0);
  lost = vec2(0.0);
  float calm = (1.0 - smoothstep(12.0, 70.0, Z)) * uWave.x;   // glassy toward the far shore
  if (calm <= 0.0) return g;
${SWELLS.map((w, i) => waveGlsl(w, `uPh0.${"xyz"[i]}`, w[3].toFixed(5))).join("")}
  float n = 0.6 * vnoise(W / 6.0 - uDrift.xy) + 0.4 * vnoise(W / 2.5 - uDrift.zw + 17.0);
  float paw = smoothstep(0.12, 0.5, n);   // a breeze patch (cat's paw): about a fifth of the water at a time
${RIPPLES.map((w, i) => waveGlsl(w, `uPh1.${"xyz"[i]}`, `${w[3].toFixed(5)} * (${CALM_RIPPLE.toFixed(2)} + ${BREEZE_GAIN.toFixed(2)} * paw)`)).join("")}
  lost *= calm * calm;
  return g * calm;
}
// The water as the photo shows it at S, its sky part turned with the sky, and the meteors' reflections.
vec3 reflAt(vec2 S) {
  vec2 uvS = S / uPhotoPx;
  vec3 c = photoAt(uvS);
  float lakeSky = texture2D(uMasks, uvS).g;
  if (lakeSky * uGlowTurn > 0.0) {
    vec2 m = unturn(vec2(S.x, 2.0 * uAxis - S.y));
    c = mix(c, layerAt(uPlate, inside(vec2(m.x, 2.0 * uAxis - m.y)) / uPhotoPx).rgb, lakeSky);
  }
  if (uWave.y > 0.5 && lakeSky > 0.0) {
    vec2 sky = vec2(S.x, 2.0 * uAxis - S.y);
    c += texture2D(uMeteor, (uFrame.xy + sky / uPhotoPx * uFrame.zw) / uCss).rgb * ${METEOR_REFLECT} * lakeSky;
  }
  return c;
}

void main() {
  vec2 p = cssPos();
  vec2 uv = photoUv(p);
  vec4 mk = texture2D(uMasks, uv);
  vec2 P = uv * uPhotoPx;
  float water = P.y > uAxis ? clamp((P.y - shoreY(P.x) - 0.5) / 2.0, 0.0, 1.0) : 0.0;
  if (mk.r < 0.002 && water <= 0.0) { emit(vec3(0.0), 0.0); return; }
  float backPerPhoto = uFrame.z / uPhotoPx.x * uCanvasPx.x / uCss.x;
  vec3 col;
  float a;
  if (mk.r > 0.0) {
    vec2 q = unturn(P);
    vec2 qs = inside(q);
    // A star risen from behind the skyline: the sky just above it, mirrored (there are no stars under the land).
    float ridge = texture2D(uMasks, vec2(qs.x / uPhotoPx.x, 0.5)).b * uPhotoPx.y - 2.0;
    if (qs.y > ridge) qs.y = 2.0 * ridge - qs.y;
    col = glowAt(mix(P, q, uGlowTurn)) * (1.0 - uOnly) + starsAt(qs, p * uCanvasPx / uCss, backPerPhoto);
    if (uOnly > 0.5) { emit(col, 1.0); return; }
    a = mk.r;
  } else {
    // The water: the photo's own reflection, bent by the surface. A tilt δ turns the reflected ray by 2δ: strongly up and
    // down, weakly sideways; ripples the pixel cannot resolve smear it the way rough water does (long up and down), so a
    // reflected star becomes a short shimmering streak instead of a pulsing point. The shore is never pulled down.
    vec2 lost;
    vec2 g = waterSlope(P, backPerPhoto, lost);
    float dy = max(P.y - uAxis, 1.0);
    vec2 D = vec2(2.0 * g.x * dy, 2.0 * ${FOCAL}.0 * g.y);
    float dl = length(D);
    if (dl > 16.0) D *= 16.0 / dl;
    vec2 spread = min(vec2(2.0 * sqrt(lost.x) * dy, 2.0 * ${FOCAL}.0 * sqrt(lost.y)), vec2(3.0, 14.0));
    vec2 S = P + D;
    S.y = max(S.y, shoreY(S.x) + 1.5);
    if (spread.y < 0.05) col = reflAt(S);
    else {
      col = vec3(0.0);
      float wsum = 0.0;
      float jit = hash(floor(p * uCanvasPx / uCss));
      for (int t = 0; t < 6; t++) {
        float ft = (float(t) + jit) / 6.0 * 2.0 - 1.0;
        float w = exp(-2.0 * ft * ft);
        vec2 q = S + vec2(spread.x * (hash(vec2(float(t) + jit * 7.0, 3.0)) * 2.0 - 1.0), spread.y * ft);
        q.y = max(q.y, shoreY(q.x) + 1.5);
        col += reflAt(q) * w;
        wsum += w;
      }
      col /= wsum;
    }
    // Facets tipped toward the camera mirror a little more of the sky (Fresnel); kept faint.
    col *= 1.0 + clamp(g.y * 3.0, -0.03, 0.03);
    a = water;
  }
  emit(washAt(col, p.y), a * uAlpha);
}
`;
function trailSprite(dpr: number) {
    const { canvas, context } = spriteCanvas(TRAIL_W, TRAIL_H, dpr);
    if (!context)
        return canvas;
    const band = (half: number, stops: [
        number,
        string
    ][]) => {
        const g = context.createLinearGradient(0, 0, TRAIL_W, 0);
        for (const [o, c] of stops)
            g.addColorStop(o, c);
        context.fillStyle = g;
        context.beginPath();
        context.moveTo(0, TRAIL_H / 2 - half * 0.2);
        context.lineTo(TRAIL_W - 2, TRAIL_H / 2 - half);
        context.quadraticCurveTo(TRAIL_W, TRAIL_H / 2, TRAIL_W - 2, TRAIL_H / 2 + half);
        context.lineTo(0, TRAIL_H / 2 + half * 0.2);
        context.closePath();
        context.fill();
    };
    band(2.6, [[0, "rgba(150,185,255,0)"], [0.7, "rgba(165,205,240,0.07)"], [1, "rgba(200,245,225,0.3)"]]);
    band(1.05, [[0, "rgba(160,195,255,0)"], [0.5, "rgba(175,210,245,0.3)"], [0.9, "rgba(210,250,228,0.8)"], [1, "rgba(250,255,246,1)"]]);
    return canvas;
}
function mistSprite(rgb: readonly [
    number,
    number,
    number
], seed: number) {
    const W = 512, H = 96;
    const { canvas, context } = spriteCanvas(W, H, 1);
    if (!context)
        return canvas;
    const random = seededRandom(seed);
    const [r, g, b] = rgb;
    for (let i = 0; i < 46; i++) {
        const x = 30 + random() * (W - 60), y = H / 2 + (random() + random() - 1) * H * 0.18, rad = 18 + random() * 42;
        const a = 0.13 + random() * 0.17;
        const grad = context.createRadialGradient(x, y, 0, x, y, rad);
        grad.addColorStop(0, `rgba(${r},${g},${b},${a})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        context.fillStyle = grad;
        context.setTransform(1, 0, 0, 0.45, 0, y * 0.55);
        context.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = "destination-in";
    const fade = context.createLinearGradient(0, 0, W, 0);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(0.25, "rgba(0,0,0,1)");
    fade.addColorStop(0.75, "rgba(0,0,0,1)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = fade;
    context.fillRect(0, 0, W, H);
    return canvas;
}
export function buildScene(context: SceneContext): LiveScene & {
    ready: Promise<void>;
} {
    const random = seededRandom(1398030674);
    const noise = makeNoise(seededRandom(0x7e11));
    const debug = (globalThis as {
        __skyDebug?: {
            still?: boolean;
            steady?: boolean;
            only?: boolean;
            ms?: number;
        };
    }).__skyDebug ?? {};
    let width = 0, height = 0, dpr = 1, dark = true;
    let frame: PhotoFrame = photoFrame(1, 1);
    let trail: SceneCanvas | null = null;
    let headCool: SceneCanvas | null = null, headWarm: SceneCanvas | null = null, headCore: SceneCanvas | null = null;
    let mist: SceneCanvas | null = null, mist2: SceneCanvas | null = null;
    let trailDpr = 0, mistDark: boolean | null = null;
    const uStarSize = new Float32Array(2);
    const uGrid = new Float32Array([CELL, 1, 1]);
    const uSky = new Float32Array([POLE[0], POLE[1], 1, 0]);
    const uPhotoPx = new Float32Array([1774, 887]);
    const uTwinkle = new Float32Array(4);
    const uWave = new Float32Array(4);
    const uPh0 = new Float32Array(4);
    const uPh1 = new Float32Array(4);
    const uDrift = new Float32Array(4);
    const glUniforms = {
        uStarSize, uGrid, uSky, uPhotoPx, uAxis: AXIS_Y, uAlpha: 1, uOnly: 0, uGlowTurn: 1,
        uTwinkle, uShore: SHORE_UNIFORM, uWave, uPh0, uPh1, uDrift,
    };
    const meteorLayer = sceneCanvas();
    const meteorContext = sceneContext(meteorLayer);
    let meteorShown = false;
    let lastSeconds = 0;
    let layersReady = false;
    let motionStart = 0;
    let layerDone = () => { };
    const layerReady = new Promise<void>(resolve => { layerDone = resolve; });
    let gridW = 1, gridH = 1;
    const prep = preparation(context.canvas);
    const separate = (image: SceneImage) => {
        layersReady = false;
        void prep.run(async (job) => {
            const t0 = performance.now();
            const w = imageWidth(image), h = imageHeight(image);
            const P = await photoPlanes(job, image, w, h);
            if (!P)
                throw new Error("Starfall photo readback unavailable");
            const n = w * h;
            const ridge = new Float32Array(w);
            for (let x = 0; x < w; x++)
                ridge[x] = ridgeAt(x + 0.5) * (h / 887);
            const axis = AXIS_Y * (h / 887);
            const allow = new Float32Array(n);
            for (let y = 0; y < h; y++) {
                if (!(y % 8) && job.due())
                    await job.checkpoint();
                for (let x = 0; x < w; x++)
                    allow[y * w + x] = y + 0.5 < ridge[x] - 3 ? 1 : 0;
            }
            const { stars, known } = await liftStars(job, P, w, h, allow, dark ? 0.1 : 0.025, CELL, PER_CELL);
            const skyRows = Math.min(h, Math.ceil(axis) + 2), skyN = w * skyRows;
            const skyKnown = new Float32Array(skyN);
            const clean = dark ? await subtractStars(job, P, stars, w, h) : P;
            for (let i = 0; i < skyN; i++)
                skyKnown[i] = (dark ? 1 : known[i]) * (allow[i] || (((i / w) | 0) + 0.5 < ridge[i % w] - 1.5) ? 1 : 0);
            const sky = await pushPull(job, clean.map(p => p.subarray(0, skyN)), skyKnown, w, skyRows);
            if (clean !== P)
                clean.length = 0;
            const lakeTop = skyRows - 2, lakeRows = h - lakeTop, lakeN = w * lakeRows;
            const lakeMask = new Float32Array(n);
            for (let y = 0; y < h; y++)
                for (let x = 0; x < w; x++) {
                    if (!x && !(y % 8) && job.due())
                        await job.checkpoint();
                    const edge = Math.max(axis + 10, 2 * axis - ridge[x] + 6);
                    lakeMask[y * w + x] = Math.min(1, Math.max(0, (y + 0.5 - edge) / 3));
                }
            const lakeKnown = new Float32Array(lakeN);
            for (let i = 0; i < lakeN; i++)
                lakeKnown[i] = lakeMask[lakeTop * w + i] >= 1 ? 1 : 0;
            const lake = await pushPull(job, P.map(p => p.subarray(lakeTop * w)), lakeKnown, w, lakeRows);
            P.length = 0;
            const plate = [0, 1, 2].map(ch => { const out = new Float32Array(n); out.set(sky[ch].subarray(0, lakeTop * w)); out.set(lake[ch], lakeTop * w); return out; });
            await job.checkpoint();
            const plateCanvas = job.own(planesCanvas(plate, w, h));
            plate.length = sky.length = lake.length = 0;
            const masks = new Uint8Array(n * 4);
            for (let y = 0; y < h; y++)
                for (let x = 0; x < w; x++) {
                    const i = y * w + x;
                    masks[i * 4] = Math.round(255 * Math.min(1, Math.max(0, (ridge[x] - 0.5 - (y + 0.5)) / 1.5)));
                    masks[i * 4 + 1] = Math.round(255 * lakeMask[i]);
                    masks[i * 4 + 2] = Math.round(255 * Math.min(1, ridge[x] / h));
                    masks[i * 4 + 3] = 255;
                }
            job.check();
            gridW = Math.ceil(w / CELL);
            gridH = Math.ceil(skyRows / CELL);
            const tw = gridW * PER_CELL * 2, data = new Uint8Array(tw * gridH * 4), fill = new Uint8Array(gridW * gridH);
            const put = (st: LiftedStar) => {
                const cx = Math.floor(st.x / CELL), cy = Math.floor(st.y / CELL);
                if (cy >= gridH)
                    return;
                const c = cy * gridW + cx, k = fill[c];
                if (k >= PER_CELL)
                    return;
                fill[c]++;
                const o = (cy * tw + (cx * PER_CELL + k) * 2) * 4;
                const x16 = Math.round(st.x * 16), y16 = Math.round(st.y * 16);
                data[o] = x16 >> 8;
                data[o + 1] = x16 & 255;
                data[o + 2] = y16 >> 8;
                data[o + 3] = y16 & 255;
                data[o + 4] = Math.round(255 * Math.min(1, st.r));
                data[o + 5] = Math.round(255 * Math.min(1, st.g));
                data[o + 6] = Math.round(255 * Math.min(1, st.b));
                data[o + 7] = Math.max(1, Math.round(st.sigma * 100));
            };
            stars.forEach(put);
            job.check();
            gl.texture("uPlate", plateCanvas, "mip");
            gl.texture("uMasks", { width: w, height: h, data: masks }, true);
            gl.texture("uStars", { width: tw, height: gridH, data }, false);
            layersReady = true;
            motionStart = lastSeconds;
            layerDone();
            if ("ms" in debug)
                (debug as {
                    ms?: number;
                }).ms = performance.now() - t0;
            if (width > 0)
                draw(lastSeconds, 0);
        });
    };
    const gl = makePhotoGl(context.canvas, "starfall", FRAGMENT, { onPhoto: separate });
    const fireball: Fireball = { live: false, x: 0, y: 0, ux: 0, uy: 0, speed: 0, born: 0, life: 1, power: 1, size: 1, warm: false, off: 0, breakAt: 2, frags: [] };
    const quick: Meteor = { live: false, x: 0, y: 0, ux: 0, uy: 0, speed: 0, length: 0, born: 0, life: 1, power: 1, thick: 1, off: 0 };
    let nextFireball = 3 + random() * 3, nextQuick = Infinity;
    const mists: Mist[] = [];
    const buildSprites = () => {
        if (!trail || trailDpr !== dpr) {
            releaseCanvases(trail);
            trail = trailSprite(dpr);
            trailDpr = dpr;
        }
        if (!headCool) {
            headCool = glowSprite(32, [190, 255, 212], 1, 0.08);
            headWarm = glowSprite(32, [255, 204, 140], 1, 0.08);
            headCore = glowSprite(16, [255, 255, 248], 1, 0.3);
        }
        if (!mist || !mist2 || mistDark !== dark) {
            releaseCanvases(mist, mist2);
            mist = mistSprite(dark ? [120, 140, 180] : [250, 236, 242], 0x31);
            mist2 = mistSprite(dark ? [110, 128, 168] : [236, 230, 246], 0x77);
            mistDark = dark;
        }
    };
    const spawnMeteor = (seconds: number) => {
        const m = quick;
        const scale = Math.min(1.3, Math.max(0.6, Math.min(width, height) / 800));
        const right = random() < 0.6;
        const angle = 0.35 + random() * 0.6;
        m.ux = Math.cos(angle) * (right ? 1 : -1);
        m.uy = Math.sin(angle);
        m.x = width * (right ? 0.04 + random() * 0.6 : 0.36 + random() * 0.6);
        m.y = Math.max(0, frame.y(0.03 + random() * 0.3));
        m.speed = (900 + random() * 600) * scale;
        m.length = (70 + random() * 110) * scale;
        m.life = 0.3 + random() * 0.2;
        m.power = dark ? 0.4 + random() * 0.15 : 0.28 + random() * 0.08;
        m.thick = 0.7 + random() * 0.3;
        m.off = random() * 90;
        m.born = seconds;
        m.live = true;
    };
    const spawnFireball = (seconds: number) => {
        const f = fireball;
        const scale = Math.min(1.3, Math.max(0.6, Math.min(width, height) / 800));
        const right = random() < 0.5;
        const angle = 0.17 + random() * 0.38;
        f.ux = Math.cos(angle) * (right ? 1 : -1);
        f.uy = Math.sin(angle);
        f.life = 1.5 + random() * 1.5;
        f.speed = Math.min(900, Math.max(160, width * (0.32 + random() * 0.25))) / f.life;
        f.x = width * (right ? 0.04 + random() * 0.3 : 0.66 + random() * 0.3);
        const run = f.speed * f.life, past = f.speed * PAST, axisY = frame.y(AXIS_Y / 887);
        const margin = Math.max(14, 40 * Math.min(1, height / 720));
        const seen = 2 * axisY - Math.min(height, frame.y(1));
        const floor = frame.y(ridgeV(Math.min(1, Math.max(0, frame.u(f.x + f.ux * (run + past)))))) - margin - f.uy * past;
        const top = Math.max(10, frame.y(0.06)), end = Math.min(floor, seen + (0.07 + random() * 0.08) * height);
        if (end - f.uy * run < top) {
            const a = Math.asin(Math.max(0.1, Math.min(f.uy, (end - top) / run)));
            f.ux = Math.cos(a) * (right ? 1 : -1);
            f.uy = Math.sin(a);
        }
        f.y = Math.max(top, end - f.uy * run);
        const clear = (t: number) => {
            const x = f.x + f.ux * f.speed * t, y = f.y + f.uy * f.speed * t;
            return y < frame.y(ridgeV(Math.min(1, Math.max(0, frame.u(x))))) - margin;
        };
        for (let i = 0, a = Math.asin(f.uy); i < 30 && !clear(f.life + PAST); i++) {
            if (f.life > 1.5)
                f.life = Math.max(1.5, f.life * 0.92);
            else {
                a *= 0.85;
                f.ux = Math.cos(a) * (right ? 1 : -1);
                f.uy = Math.sin(a);
            }
        }
        f.power = dark ? 0.95 : 0.75;
        f.size = scale * (0.85 + random() * 0.35);
        f.warm = random() < 0.45;
        f.off = random() * 90;
        f.breakAt = random() < 0.65 ? 0.72 + random() * 0.12 : 2;
        f.frags.length = 0;
        const count = f.breakAt < 1 ? (random() < 0.4 ? 2 : 1) : 0;
        for (let i = 0; i < count; i++) {
            const turn = (0.025 + random() * 0.04) * (i ? -1 : 1) * (random() < 0.5 ? 1 : -1);
            const c = Math.cos(turn), sn = Math.sin(turn);
            f.frags.push({ ux: f.ux * c - f.uy * sn, uy: f.ux * sn + f.uy * c, speed: f.speed * (0.86 + random() * 0.1), life: Math.min(0.35 + random() * 0.35, (1 - f.breakAt) * f.life + PAST), size: 0.42 + random() * 0.15, off: random() * 90 });
        }
        f.born = seconds;
        f.live = true;
    };
    const seedLow = () => {
        mists.length = 0;
        const area = width * height;
        const mistCount = Math.min(14, Math.max(6, Math.round(area / 120000)));
        const top = frame.y(WATER_V - 0.025), bottom = Math.min(height, frame.y(0.95));
        for (let i = 0; i < mistCount; i++) {
            const near = random() ** 1.4;
            mists.push({
                x: random() * width, y: top + (bottom - top) * near * 0.85,
                w: (420 + random() * 500) * Math.max(0.55, frame.scale) * (0.7 + near * 0.8), h: (28 + random() * 26) * (0.7 + near),
                speed: (3 + random() * 5) * (0.6 + near), alpha: 0.6 + random() * 0.4, off: random() * 90, near,
            });
        }
    };
    const drawSky = (seconds: number, meteorsOn: boolean): boolean => {
        if (!layersReady)
            return false;
        const t = Math.max(0, seconds - motionStart);
        const theta = debug.still ? 0 : turnAt(t);
        const far = Math.hypot(Math.max(Math.abs(POLE[0]), Math.abs(1774 - POLE[0])), 887 - POLE[1]) * frame.scale;
        const alpha = debug.still ? 1 : Math.min(1, (t * TURN_RATE * far) / 0.5);
        if (alpha <= 0)
            return false;
        const e = debug.still ? 0 : Math.min(1, t / 2);
        const ripple = e * e * (3 - 2 * e);
        const phase = (w: readonly number[]) => (omega(2 * Math.PI / w[0]) * seconds) % (2 * Math.PI);
        const drift = (scale: number, k: number) => ((WIND[k] * WIND_SPEED * seconds) / scale) % 289;
        if (meteorsOn)
            gl.texture("uMeteor", meteorLayer, true);
        uStarSize[0] = gridW * PER_CELL * 2;
        uStarSize[1] = gridH;
        uGrid[1] = gridW;
        uGrid[2] = gridH;
        uSky[2] = Math.cos(theta);
        uSky[3] = Math.sin(theta);
        glUniforms.uAlpha = alpha;
        glUniforms.uOnly = debug.only ? 1 : 0;
        glUniforms.uGlowTurn = dark ? 1 : 0;
        uTwinkle[0] = seconds % 600;
        uTwinkle[1] = debug.steady || debug.still ? 0 : Math.min(1, t / 1.5) * (dark ? 1 : 0.6);
        uTwinkle[2] = dark ? 1 : 0.4;
        uWave[0] = ripple;
        uWave[1] = meteorsOn ? 1 : 0;
        uPh0[0] = phase(SWELLS[0]);
        uPh0[1] = phase(SWELLS[1]);
        uPh0[2] = phase(SWELLS[2]);
        uPh1[0] = phase(RIPPLES[0]);
        uPh1[1] = phase(RIPPLES[1]);
        uPh1[2] = phase(RIPPLES[2]);
        uDrift[0] = drift(6, 0);
        uDrift[1] = drift(6, 1);
        uDrift[2] = drift(2.5, 0);
        uDrift[3] = drift(2.5, 1);
        const out = gl.render(glUniforms);
        if (!out)
            return false;
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.globalAlpha = 1;
        context.globalCompositeOperation = "copy";
        context.drawImage(out, 0, 0);
        context.globalCompositeOperation = "source-over";
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        return true;
    };
    const meteorAt = (m: Meteor, seconds: number) => {
        const age = seconds - m.born;
        const p = age / m.life;
        if (p >= 1) {
            m.live = false;
            return null;
        }
        const glow = (p < 0.12 ? smoothstep(0, 0.12, p) : 1 - smoothstep(0.12, 1, p) ** 0.7) * (0.85 + 0.15 * noise(age * 40 + m.off));
        const hx = m.x + m.ux * m.speed * age, hy = m.y + m.uy * m.speed * age;
        const ridge = frame.y(ridgeV(frame.u(hx)));
        const hide = smoothstep(ridge - 4, ridge - 50, hy);
        const a = m.power * glow * hide * edgeFade(hx, hy, width, height, 30);
        if (a < 0.01)
            return null;
        return { hx, hy, a, len: m.length * Math.min(1, p / 0.25 + 0.2) };
    };
    const drawStreak = (ctx: SceneContext, scale: number, m: Meteor, hx: number, hy: number, a: number, len: number) => {
        if (!trail)
            return;
        const angle = Math.atan2(m.uy, m.ux), c = Math.cos(angle), s = Math.sin(angle);
        ctx.globalAlpha = Math.min(1, a);
        ctx.setTransform(c * scale, s * scale, -s * scale, c * scale, hx * scale, hy * scale);
        ctx.drawImage(trail, -len, -TRAIL_H * m.thick / 2, len, TRAIL_H * m.thick);
    };
    const drawFireball = (ctx: SceneContext, seconds: number) => {
        const f = fireball;
        const age = seconds - f.born;
        const sHead = f.speed * Math.min(age, f.life);
        const tBreak = f.life * f.breakAt;
        const glowAt = (sv: number) => fireGlow(sv / (f.speed * f.life)) * (sv / f.speed > tBreak ? 0.65 : 1);
        const nx = -f.uy, ny = f.ux;
        const band = (tau: number, wHead: number, wTail: number, rgb: string, amount: number) => {
            const s0 = Math.max(0, sHead - f.speed * tau * 4.5);
            if (sHead - s0 < 0.5)
                return;
            const x0 = f.x + f.ux * s0, y0 = f.y + f.uy * s0, x1 = f.x + f.ux * sHead, y1 = f.y + f.uy * sHead;
            const g = ctx.createLinearGradient(x0, y0, x1, y1);
            let any = false;
            for (let i = 0; i <= 12; i++) {
                const sv = s0 + (sHead - s0) * (i / 12);
                const a = Math.min(1, amount * f.power * glowAt(sv) * Math.exp(-(age - sv / f.speed) / tau));
                if (a > 0.003)
                    any = true;
                g.addColorStop(i / 12, `rgba(${rgb},${a.toFixed(4)})`);
            }
            if (!any)
                return;
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(x1 + nx * wHead, y1 + ny * wHead);
            ctx.lineTo(x0 + nx * wTail, y0 + ny * wTail);
            ctx.lineTo(x0 - nx * wTail, y0 - ny * wTail);
            ctx.lineTo(x1 - nx * wHead, y1 - ny * wHead);
            ctx.closePath();
            ctx.fill();
        };
        const z = f.size, gone = Math.max(0, age - f.life);
        const tint = f.warm ? "255,214,165" : "190,255,214";
        ctx.globalAlpha = 1;
        band(TRAIN_S, (1.1 + 1.2 * Math.min(1, gone / 2)) * z, (1.4 + 1.2 * Math.min(1, gone / 2)) * z, dark ? "150,210,195" : "232,238,255", dark ? 0.16 : 0.13);
        band(TAIL_S, 4.4 * z, 0.9 * z, tint, 0.2);
        band(TAIL_S * 0.7, 2.0 * z, 0.4 * z, tint, 0.42);
        band(CORE_S, 0.75 * z, 0.2 * z, "255,255,246", 0.95);
        const head = (x: number, y: number, bright: number, size: number) => {
            const e = edgeFade(x, y, width, height, 30);
            if (bright * e < 0.01 || !headCool || !headWarm || !headCore)
                return;
            const r = (4 + 6 * bright) * size;
            ctx.globalAlpha = Math.min(1, bright * e * 0.9);
            ctx.drawImage(f.warm ? headWarm : headCool, x - r * 2, y - r * 2, r * 4, r * 4);
            const c = (1.5 + 1.8 * bright) * size;
            ctx.globalAlpha = Math.min(1, bright * e);
            ctx.drawImage(headCore, x - c, y - c, c * 2, c * 2);
        };
        if (age < f.life)
            head(f.x + f.ux * sHead, f.y + f.uy * sHead, glowAt(sHead) * f.power * (0.88 + 0.12 * noise(age * 14 + f.off)), z);
        if (age > tBreak) {
            const bx = f.x + f.ux * f.speed * tBreak, by = f.y + f.uy * f.speed * tBreak;
            for (const q of f.frags) {
                const fa = age - tBreak;
                if (fa >= q.life)
                    continue;
                const bright = f.power * 0.6 * (1 - smoothstep(0, q.life, fa)) * (0.8 + 0.2 * noise(fa * 18 + q.off));
                const x = bx + q.ux * q.speed * fa, y = by + q.uy * q.speed * fa;
                const back = Math.min(q.speed * fa, q.speed * 0.12);
                const g = ctx.createLinearGradient(x - q.ux * back, y - q.uy * back, x, y);
                g.addColorStop(0, `rgba(${tint},0)`);
                g.addColorStop(1, `rgba(${tint},${Math.min(1, bright * 0.7).toFixed(4)})`);
                ctx.globalAlpha = 1;
                ctx.strokeStyle = g;
                ctx.lineWidth = 1.1 * z * q.size * 2;
                ctx.beginPath();
                ctx.moveTo(x - q.ux * back, y - q.uy * back);
                ctx.lineTo(x, y);
                ctx.stroke();
                head(x, y, bright, z * q.size);
            }
        }
        ctx.globalAlpha = 1;
    };
    const draw = (seconds: number, dt: number) => {
        if (!debug.still && dt > 0) {
            if (fireball.live && seconds - fireball.born >= fireball.life + LINGER)
                fireball.live = false;
            if (!fireball.live && !quick.live && seconds >= nextFireball) {
                spawnFireball(seconds);
                nextFireball = seconds + 12 + random() * 13;
                const from = seconds + fireball.life + LINGER + 1, to = nextFireball - 2.5;
                nextQuick = random() < (dark ? 0.5 : 0.25) && to > from ? from + random() * (to - from) : Infinity;
            }
            if (!fireball.live && !quick.live && seconds >= nextQuick) {
                spawnMeteor(seconds);
                nextQuick = Infinity;
            }
        }
        const fireOn = fireball.live && !debug.still;
        const streak = quick.live ? meteorAt(quick, seconds) : null;
        const shown = fireOn || !!streak;
        if (meteorContext && (shown || meteorShown)) {
            const lw = Math.max(1, Math.round(width / 2)), lh = Math.max(1, Math.round(height / 2));
            if (meteorLayer.width !== lw || meteorLayer.height !== lh) {
                meteorLayer.width = lw;
                meteorLayer.height = lh;
            }
            meteorContext.setTransform(1, 0, 0, 1, 0, 0);
            meteorContext.clearRect(0, 0, lw, lh);
            meteorContext.globalCompositeOperation = "lighter";
            if (fireOn) {
                meteorContext.setTransform(0.5, 0, 0, 0.5, 0, 0);
                drawFireball(meteorContext, seconds);
            }
            if (streak)
                drawStreak(meteorContext, 0.5, quick, streak.hx, streak.hy, streak.a, streak.len);
            meteorContext.globalCompositeOperation = "source-over";
            meteorContext.globalAlpha = 1;
        }
        meteorShown = shown;
        if (!drawSky(seconds, meteorShown))
            clearFrame(context, dpr);
        if (debug.still)
            return;
        const mistIn = Math.min(1, Math.max(0, seconds - motionStart) / 3);
        if (dark && mist && mist2 && mistIn > 0) {
            for (let i = 0; i < mists.length; i++) {
                const m = mists[i];
                if (dt > 0) {
                    m.x += m.speed * (1 + 0.45 * noise(seconds * 0.07 + m.off)) * dt;
                    if (m.x - m.w / 2 > width)
                        m.x = -m.w / 2;
                }
                const breathe = 0.7 + 0.3 * noise(seconds * 0.09 + m.off * 2);
                context.globalAlpha = Math.min(1, m.alpha * breathe * 0.3 * (0.65 + 0.35 * m.near) * mistIn);
                const y = m.y + 3 * noise(seconds * 0.05 + m.off);
                context.drawImage(i % 2 ? mist : mist2, m.x - m.w / 2, y - m.h / 2, m.w, m.h);
            }
        }
        context.globalCompositeOperation = "lighter";
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (fireOn)
            drawFireball(context, seconds);
        if (streak)
            drawStreak(context, dpr, quick, streak.hx, streak.hy, streak.a, streak.len);
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.globalCompositeOperation = "source-over";
        context.globalAlpha = 1;
    };
    return {
        ready: gl.ready.then(() => gl.ok() ? layerReady : undefined),
        mode(next) {
            const flip = next !== dark;
            dark = next;
            if (flip) {
                prep.cancel();
                layersReady = false;
            }
            gl.mode(next);
            if (width && flip) {
                buildSprites();
                fireball.live = false;
                quick.live = false;
                nextFireball = lastSeconds + 2.5;
                nextQuick = Infinity;
            }
        },
        resize(w, h, ratio, first) {
            const ow = width, oh = height;
            width = w;
            height = h;
            dpr = ratio;
            gl.resize(w, h);
            frame = gl.frame;
            buildSprites();
            fireball.live = false;
            if (first || !ow)
                seedLow();
            else {
                const sx = w / ow, sy = h / oh;
                for (const m of mists) {
                    m.x *= sx;
                    m.y *= sy;
                }
            }
        },
        rate: () => (fireball.live || quick.live ? 30 : 24),
        settle() { fireball.live = false; quick.live = false; },
        frame(dt, seconds) {
            lastSeconds = seconds;
            draw(seconds, dt);
        },
        dispose() { prep.cancel(); layerDone(); gl.dispose(); releaseCanvases(meteorLayer, trail, headCool, headWarm, headCore, mist, mist2); },
    };
}

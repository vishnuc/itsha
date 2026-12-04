import { sceneCanvas, sceneContext, imageWidth, imageHeight, closeSceneImage, type SceneCanvas, type SceneContext, type SceneImage } from "./runtime.ts";
import { releaseCanvases } from "./preparation.ts";
import { clamp01, clearFrame, edgeFade, lerp, loadImage, makeNoise, photoFrame, PHOTO_H, PHOTO_W, scenePhotoUrl, seededRandom, smoothstep, spriteCanvas, type LiveScene, type PhotoFrame } from "./kit.ts";
import { makePhotoGl } from "./photo-gl.ts";
export const dprCap = 2;
type RGB = readonly [
    number,
    number,
    number
];
const FPS = 24;
const WATER_V = 0.648;
const FOCAL = 1270;
const CAMERA_H = 1.6;
const LANTERN_H = 1.1;
const FAR_NIGHT: readonly [
    number,
    number
] = [1.5, 6];
const FAR_DUSK: readonly [
    number,
    number
] = [1, 4];
const NEAR_WAIT: readonly [
    number,
    number
] = [40, 100];
const POINT_BELOW = 4.5;
const BODY_FROM = 7;
const CRUISE = 0.6;
const TAU = 30;
const BODY_W = 36;
const BODY_H = 50;
const PAD_X = 0.3;
const PAD_TOP = 0.15;
const PAD_BOTTOM = 0.25;
const SHOULDER = 0.24;
const FLAME_V = 0.86;
const MOUTH_DIP = 0.045;
const NIGHT_RAMP: readonly (readonly [
    number,
    number,
    number,
    number
])[] = [
    [0.2, 120, 40, 16], [0.45, 200, 88, 36], [0.65, 238, 134, 56], [0.85, 252, 178, 92], [1.05, 255, 214, 146], [1.3, 255, 242, 208]
];
const DUSK_RAMP: readonly (readonly [
    number,
    number,
    number,
    number
])[] = [
    [0.2, 196, 112, 70], [0.45, 228, 132, 72], [0.65, 246, 158, 84], [0.85, 253, 188, 110], [1.05, 255, 216, 156], [1.3, 255, 236, 200]
];
const WARM: RGB = [255, 172, 92];
const HOT: RGB = [255, 232, 178];
const BALLOON_ART = ["dusk-a", "dusk-b", "night-off", "night-glow"] as const;
const BALLOON_H = 25;
const THROAT_V = 0.79;
const BALLOON_Z: readonly [
    number,
    number
] = [520, 1150];
const BALLOON_ELEV: readonly [
    number,
    number
] = [0.105, 0.185];
const BALLOON_WIND: readonly [
    number,
    number
] = [1.4, 3];
const BALLOON_BOB: readonly [
    number,
    number
] = [1.5, 3];
const BALLOON_BOB_PERIOD: readonly [
    number,
    number
] = [22, 40];
const BALLOON_WAIT: readonly [
    number,
    number
] = [15, 50];
const BALLOON_WAIT_RARE: readonly [
    number,
    number
] = [60, 200];
const BURN_EVERY: readonly [
    number,
    number
] = [10, 30];
const BURN_LEN: readonly [
    number,
    number
] = [1, 3];
const REFLECT_NIGHT = 0.95;
const REFLECT_DUSK = 0.88;
const REFL_SCALE = 0.5;
const SHORE: readonly (readonly [
    number,
    number
])[] = [
    [0, 587], [252, 587], [258, 579], [284, 579], [288, 585], [385, 585], [392, 579], [1340, 579], [1372, 582], [1600, 582],
    [1774, 584]
];
const SWELLS: readonly (readonly [
    number,
    number,
    number,
    number
])[] = [
    [3.4, 0.25, 0.97, 0.003], [2.2, -0.35, 0.94, 0.0024], [1.4, 0.6, 0.8, 0.0018]
];
const RIPPLES: readonly (readonly [
    number,
    number,
    number,
    number
])[] = [
    [0.05, 0.85, 0.53, 0.0007], [0.075, 0.6, 0.8, 0.0008], [0.11, 0.95, 0.31, 0.0007], [0.45, 0.7, 0.7, 0.0012]
];
const CALM_RIPPLE = 0.5, BREEZE_GAIN = 4.2;
const GLASS: readonly [
    number,
    number
] = [14, 90];
const WIND: readonly [
    number,
    number
] = [0.8, 0.6];
const WIND_SPEED = 0.6;
const MAX_SHIFT = 24;
const MAX_SMEAR: readonly [
    number,
    number
] = [5, 24];
const omega = (k: number) => Math.sqrt(9.81 * k + 0.0000728 * k * k * k);
const waveGlsl = (w: readonly number[], phase: string, slope: string) => {
    const n = Math.hypot(w[1], w[2]);
    return `  { vec2 dir = vec2(${(w[1] / n).toFixed(4)}, ${(w[2] / n).toFixed(4)}); float kk = ${(2 * Math.PI / w[0]).toFixed(4)}; float sl = ${slope};
    float fold = kk * sl * 2.0 * (f * abs(dir.y) * abs(dir.x * xz + dir.y * zpp) + dy * dir.x * dir.x * xpp);
    float att = min(resolve(kk, length(dir * vec2(xpp, zpp))), 0.45 / max(fold, 0.0001));
    g += dir * sl * cos(kk * dot(dir, W) - ${phase}) * att; lost += dir * dir * sl * sl * (1.0 - att * att) * 0.5; }\n`;
};
const FRAGMENT = `
uniform sampler2D uRefl;   // the lanterns and balloons, mirrored where the lens sees them (premultiplied, half CSS res, water band only)
uniform vec2 uReflBand;    // reflection layer CSS top y and CSS height
uniform vec4 uCam;         // horizon y, focal (CSS px per radian), centre x, CSS px per photo px
uniform vec2 uShore[${SHORE.length}];
uniform vec4 uWave;        // ripple strength (0 at t = 0 → 1), reflections on, mask check, the copy on all the water
uniform vec4 uPh0;         // the swells' phases (ω·t, wrapped)
uniform vec4 uPh1;         // the ripples' phases
uniform vec4 uDrift;       // the breeze patches' drift, two octaves (noise units, wrapped)

float shoreY(float x) {
  if (x >= uShore[6].x && x <= uShore[7].x) return uShore[6].y;
  if (x <= uShore[0].x) return uShore[0].y;
  if (x >= uShore[10].x) return uShore[10].y;
  if (x < uShore[6].x) {
    if (x <= uShore[1].x) return uShore[0].y;
    if (x <= uShore[2].x) return mix(uShore[1].y, uShore[2].y, (x - uShore[1].x) / max(uShore[2].x - uShore[1].x, 0.001));
    if (x <= uShore[3].x) return uShore[2].y;
    if (x <= uShore[4].x) return mix(uShore[3].y, uShore[4].y, (x - uShore[3].x) / max(uShore[4].x - uShore[3].x, 0.001));
    if (x <= uShore[5].x) return uShore[4].y;
    return mix(uShore[5].y, uShore[6].y, (x - uShore[5].x) / max(uShore[6].x - uShore[5].x, 0.001));
  }
  if (x <= uShore[8].x) return mix(uShore[7].y, uShore[8].y, (x - uShore[7].x) / max(uShore[8].x - uShore[7].x, 0.001));
  if (x <= uShore[9].x) return uShore[8].y;
  return mix(uShore[9].y, uShore[10].y, (x - uShore[9].x) / max(uShore[10].x - uShore[9].x, 0.001));
}
vec2 reflUv(vec2 q) { return vec2(q.x / uCss.x, (q.y - uReflBand.x) / uReflBand.y); }
float hash(vec2 i) { i = mod(i, 289.0); return fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453); }
// Smooth value noise in -1..1, periodic (289) in both axes, so the wrapped drift is seamless.
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y) * 2.0 - 1.0;
}
// A Gaussian pre-filter over the pixel's footprint: what the pixel cannot resolve is not drawn as a wave.
float resolve(float k, float foot) { float s = k * foot * 0.55; return exp(-0.5 * s * s); }
// The surface slope (dh/dX, dh/dZ) under CSS px p, and the slope variance the pixel cannot resolve (per axis).
vec2 waterSlope(vec2 p, out vec2 lost) {
  float f = uCam.y;
  float dy = max(p.y - uCam.x, 1.0);
  float Z = ${CAMERA_H.toFixed(2)} * f / dy;
  vec2 W = vec2((p.x - uCam.z) * Z / f, Z);
  // Metres of water per CSS px: down the screen, across, and across per px down.
  float zpp = Z * Z / (${CAMERA_H.toFixed(2)} * f), xpp = Z / f, xz = (p.x - uCam.z) / f * zpp;
  vec2 g = vec2(0.0);
  lost = vec2(0.0);
  float calm = (1.0 - smoothstep(${GLASS[0].toFixed(1)}, ${GLASS[1].toFixed(1)}, Z)) * uWave.x;
  if (calm <= 0.0) return g;
${SWELLS.map((w, i) => waveGlsl(w, `uPh0.${"xyz"[i]}`, w[3].toFixed(5))).join("")}
  float n = 0.6 * vnoise(W / 6.0 - uDrift.xy) + 0.4 * vnoise(W / 2.5 - uDrift.zw + 17.0);
  float paw = smoothstep(0.05, 0.4, n);   // a breeze patch (cat's paw): about a third of the water at a time
${RIPPLES.map((w, i) => waveGlsl(w, `uPh1.${"xyzw"[i]}`, `${w[3].toFixed(5)} * (${CALM_RIPPLE.toFixed(2)} + ${BREEZE_GAIN.toFixed(2)} * paw)`)).join("")}
  lost *= calm * calm;
  return g * calm;
}

void main() {
  vec2 p = cssPos();
  float water = clamp((p.y - shoreY(p.x) - 0.5) / 1.5, 0.0, 1.0);
  if (water <= 0.0) { emit(vec3(0.0), 0.0); return; }
  if (uWave.z > 0.5) { emit(vec3(1.0, 0.0, 1.0), water); return; }
  float f = uCam.y, k = uCam.w;
  float dy = max(p.y - uCam.x, 1.0);
  // A tilt δ turns the reflected ray by 2δ: strongly up and down, weakly sideways (× the grazing view's dy/f).
  vec2 lost;
  vec2 g = waterSlope(p, lost);
  vec2 D = vec2(2.0 * g.x * dy, 2.0 * f * g.y);
  float dl = length(D);
  if (dl > ${MAX_SHIFT.toFixed(1)} * k) D *= ${MAX_SHIFT.toFixed(1)} * k / dl;
  // Ripples the pixel cannot resolve smear the reflection the way rough water does: long up and down, barely across.
  vec2 spread = min(vec2(2.0 * sqrt(lost.x) * dy, 2.0 * f * sqrt(lost.y)), vec2(${MAX_SMEAR[0].toFixed(1)}, ${MAX_SMEAR[1].toFixed(1)}) * k);
  float blur = length(spread);
  vec2 s = p + D;
  // Never pull the land into the water (and never move the water's own first rows when the surface is still).
  s.y = max(s.y, min(p.y, shoreY(s.x) + 1.5));
  float shift = length(s - p);
  vec3 col;
  vec4 refl;
  bool hasRefl = uWave.y > 0.0;
  if (blur < 0.05) { col = photoAt(photoUv(s)); refl = hasRefl ? texture2D(uRefl, reflUv(s)) : vec4(0.0); }
  else {
    col = vec3(0.0);
    refl = vec4(0.0);
    float wsum = 0.0;
    float jit = hash(floor(p * uCanvasPx / uCss));
    for (int t = 0; t < 10; t++) {
      float ft = (float(t) + jit) / 10.0 * 2.0 - 1.0;
      float w = exp(-2.0 * ft * ft);
      vec2 q = s + vec2(spread.x * (hash(vec2(float(t) + jit * 7.0, 3.0)) * 2.0 - 1.0), spread.y * ft);
      q.y = max(q.y, min(p.y, shoreY(q.x) + 1.5));
      col += photoAt(photoUv(q)) * w;
      if (hasRefl) refl += texture2D(uRefl, reflUv(q)) * w;
      wsum += w;
    }
    col /= wsum;
    if (hasRefl) refl /= wsum;
  }
  // Facets tipped toward the camera mirror a little more of the sky (Fresnel); kept faint.
  col *= 1.0 + clamp(g.y * 3.0, -0.04, 0.04);
  // The bent photo only where the water moves (still water stays the CSS photo underneath), the reflections over it.
  float moving = uWave.w > 0.5 ? 1.0 : clamp((shift + blur) / 0.35, 0.0, 1.0);
  refl *= uWave.y;
  vec3 lake = washAt(col, p.y);
  float alpha = refl.a + (1.0 - refl.a) * moving;
  vec3 premul = refl.rgb + lake * (1.0 - refl.a) * moving;
  emit(alpha > 0.0 ? premul / alpha : vec3(0.0), alpha * water);
}
`;
type Lantern = {
    kind: 0;
    live: boolean;
    near: boolean;
    x0: number;
    y0: number;
    z0: number;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    burn: number;
    off: number;
    sway: number;
    sx: number;
    sy: number;
    ry: number;
    z: number;
    size: number;
    alpha: number;
    flicker: number;
    tilt: number;
};
type Balloon = {
    kind: 1;
    slot: number;
    live: boolean;
    wait: number;
    look: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    bob: number;
    bobRate: number;
    off: number;
    nextBurn: number;
    burnAt: number;
    burnLen: number;
    sx: number;
    sy: number;
    ry: number;
    size: number;
    glow: number;
    lit: SceneCanvas | null;
    hot: SceneCanvas | null;
    baked: number;
    bakedX: number;
};
type Art = {
    day: [
        SceneImage,
        SceneImage
    ];
    off: SceneImage;
    glow: SceneImage;
    aspect: number;
};
type LanternDebug = {
    glAt?: number;
    still?: boolean;
    copy?: boolean;
    mask?: boolean;
};
const rampAt = (ramp: typeof NIGHT_RAMP, l: number): [
    number,
    number,
    number
] => {
    if (l <= ramp[0][0])
        return [ramp[0][1], ramp[0][2], ramp[0][3]];
    for (let i = 1; i < ramp.length; i++) {
        const b = ramp[i];
        if (l <= b[0]) {
            const a = ramp[i - 1], t = (l - a[0]) / (b[0] - a[0]);
            return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
        }
    }
    const z = ramp[ramp.length - 1];
    return [z[1], z[2], z[3]];
};
function softGlow(radius: number, rgb: RGB, dpr: number) {
    const size = radius * 2;
    const { canvas, context } = spriteCanvas(size, size, dpr);
    if (!context)
        return canvas;
    const gradient = context.createRadialGradient(radius, radius, 0, radius, radius, radius);
    const floor = Math.exp(-4.5);
    for (let i = 0; i <= 16; i++) {
        const r = i / 16;
        gradient.addColorStop(r, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${((Math.exp(-4.5 * r * r) - floor) / (1 - floor)).toFixed(4)})`);
    }
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    return canvas;
}
function pointSprite(dpr: number) {
    const scale = Math.min(2, Math.max(1, dpr));
    const w = Math.round(16 * scale), h = Math.round(20 * scale);
    const canvas = sceneCanvas();
    canvas.width = w;
    canvas.height = h;
    const c = sceneContext(canvas);
    if (!c)
        return canvas;
    const image = c.createImageData(w, h);
    const d = image.data;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h / 2) / (h / 2);
            const r2 = dx * dx + dy * dy;
            const core = Math.exp(-r2 / 0.05), bloom = Math.exp(-r2 / 0.22) * 0.42;
            const a = Math.min(1, core + bloom);
            if (a < 0.003)
                continue;
            const k = core / Math.max(1e-6, core + bloom);
            const i = (y * w + x) * 4;
            d[i] = WARM[0] + (HOT[0] - WARM[0]) * k;
            d[i + 1] = WARM[1] + (HOT[1] - WARM[1]) * k;
            d[i + 2] = WARM[2] + (HOT[2] - WARM[2]) * k;
            d[i + 3] = Math.round(255 * a);
        }
    }
    c.putImageData(image, 0, 0);
    return canvas;
}
const halfWidth = (ny: number): number => {
    if (ny < 0)
        return -1;
    if (ny > 1) {
        const m = halfWidth(1), q = (ny - 1) / MOUTH_DIP;
        return q >= 1 ? -1 : m * Math.sqrt(1 - q * q);
    }
    if (ny < SHOULDER) {
        const q = (SHOULDER - ny) / SHOULDER;
        return 0.5 * Math.pow(Math.max(0, 1 - q ** 2.4), 1 / 2.4);
    }
    const s = (ny - SHOULDER) / (1 - SHOULDER);
    return 0.5 - 0.15 * s ** 1.15 + 0.012 * Math.sin(Math.PI * s);
};
function lanternSprites(dpr: number, dark: boolean) {
    const scale = Math.min(2, Math.max(1, dpr)) * 1.25;
    const bw = BODY_W * scale, bh = BODY_H * scale, aspect = bh / bw;
    const w = Math.round(bw * (1 + 2 * PAD_X)), h = Math.round(bh * (1 + PAD_TOP + PAD_BOTTOM));
    const paper = sceneCanvas(), glow = sceneCanvas();
    paper.width = glow.width = w;
    paper.height = glow.height = h;
    const pc = sceneContext(paper), gc = sceneContext(glow);
    if (!pc || !gc)
        return { paper, glow };
    const pi = pc.createImageData(w, h), gi = gc.createImageData(w, h);
    const pd = pi.data, gd = gi.data;
    const ramp = dark ? NIGHT_RAMP : DUSK_RAMP;
    const SS = 3;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            let cover = 0;
            for (let sy = 0; sy < SS; sy++) {
                const ny = (y + (sy + 0.5) / SS) / bh - PAD_TOP;
                const hw = halfWidth(ny);
                if (hw <= 0)
                    continue;
                for (let sx = 0; sx < SS; sx++) {
                    const nx = (x + (sx + 0.5) / SS) / bw - (0.5 + PAD_X);
                    if (Math.abs(nx) <= hw)
                        cover++;
                }
            }
            cover /= SS * SS;
            const ny = (y + 0.5) / bh - PAD_TOP, nx = (x + 0.5) / bw - (0.5 + PAD_X);
            const dy = (ny - FLAME_V) * aspect, r2 = nx * nx + dy * dy;
            const lamp = 1 / (1 + r2 / 0.09);
            const i = (y * w + x) * 4;
            if (cover > 0) {
                const cy = Math.min(1, Math.max(0, ny));
                const rim = ny > 1 ? 1 : 0;
                const hw = Math.max(0.04, halfWidth(cy));
                const side = Math.min(1, Math.abs(nx) / hw);
                let light = (0.42 + 0.72 * lamp) * (1 - 0.3 * side ** 3);
                const across = nx / hw;
                light *= 1 - 0.05 * (Math.exp(-(((across - 0.34) / 0.05) ** 2)) + Math.exp(-(((across + 0.34) / 0.05) ** 2)) + 0.6 * Math.exp(-(((Math.abs(across) - 0.82) / 0.05) ** 2)));
                light *= 1 - 0.5 * Math.max(rim, smoothstep(0.945, 0.97, ny));
                const [r, g, b] = rampAt(ramp, light);
                const deep = side * side;
                pd[i] = r;
                pd[i + 1] = g * (1 - 0.12 * deep);
                pd[i + 2] = b * (1 - 0.25 * deep);
                pd[i + 3] = Math.round(255 * cover * (dark ? 0.94 : 0.97));
            }
            const fx = nx / 0.075, fy = (ny - (FLAME_V + 0.01)) * aspect / 0.085;
            const flame = Math.exp(-(fx * fx + fy * fy));
            const inner = cover * (0.42 * lamp * lamp + 1.1 * flame);
            const bloom = (1 - cover) * 0.3 * Math.exp(-r2 / 0.07);
            const a = Math.min(1, inner + bloom);
            if (a > 0.003) {
                const k = Math.min(1, flame * 1.6 + 0.25 * lamp * cover);
                gd[i] = WARM[0] + (HOT[0] - WARM[0]) * k;
                gd[i + 1] = WARM[1] + (HOT[1] - WARM[1]) * k;
                gd[i + 2] = WARM[2] + (HOT[2] - WARM[2]) * k;
                gd[i + 3] = Math.round(255 * a);
            }
        }
    }
    pc.putImageData(pi, 0, 0);
    gc.putImageData(gi, 0, 0);
    return { paper, glow };
}
const sizeOf = (s: SceneImage) => [imageWidth(s) || s.width, imageHeight(s) || s.height];
export function buildScene(context: SceneContext): LiveScene & {
    ready: Promise<void>;
} {
    const random = seededRandom(0x4c414e54);
    const noise = makeNoise(random);
    const debug = (globalThis as {
        __lanternDebug?: LanternDebug;
    }).__lanternDebug ?? {};
    let width = 0, height = 0, dpr = 1, dark = true;
    let frame: PhotoFrame = photoFrame(1, 1);
    let lastSeconds = 0;
    const lanterns: Lantern[] = [];
    const balloons: Balloon[] = [];
    const order: (Lantern | Balloon)[] = [];
    let paper: SceneCanvas | null = null;
    let inner: SceneCanvas | null = null;
    let halo: SceneCanvas | null = null;
    let point: SceneCanvas | null = null;
    let farCount = 0;
    let photoPending = false;
    let rippleFrom = 0;
    const gl = makePhotoGl(context.canvas, "lanterns", FRAGMENT, {
        onPhoto: () => {
            if (photoPending) {
                photoPending = false;
                rippleFrom = lastSeconds;
            }
            if (width)
                draw(lastSeconds);
        },
    });
    const reflLayer = sceneCanvas();
    reflLayer.width = reflLayer.height = 1;
    const reflContext = sceneContext(reflLayer);
    let reflTop = 0, reflCssH = 1, reflHadInk = false, waterVisible = true;
    const shoreUniform = new Float32Array(SHORE.length * 2);
    const uReflBand = new Float32Array(2);
    const uCam = new Float32Array(4);
    const uWave = new Float32Array(4);
    const uPh0 = new Float32Array(4);
    const uPh1 = new Float32Array(4);
    const uDrift = new Float32Array(4);
    const glUniforms = { uReflBand, uCam, uShore: shoreUniform, uWave, uPh0, uPh1, uDrift };
    const SMALL_W = 128, SMALL_H = 64;
    let small: Uint8ClampedArray | null = null;
    let smallFor = "";
    let disposed = false;
    const artLoad = new AbortController();
    let skyLoad: AbortController | undefined;
    let skyLoaded: Promise<void> = Promise.resolve();
    const loadSky = () => {
        const url = scenePhotoUrl("lanterns", dark);
        if (url === smallFor)
            return;
        smallFor = url;
        skyLoad?.abort();
        const request = new AbortController();
        skyLoad = request;
        skyLoaded = loadImage(url, request.signal).then((image) => {
            try {
                if (disposed || skyLoad !== request || url !== smallFor)
                    return;
                if (!image) {
                    if (typeof document === "undefined")
                        throw new Error("Worker lantern sky unavailable");
                    return;
                }
                const c = sceneCanvas();
                c.width = SMALL_W;
                c.height = SMALL_H;
                const cx = sceneContext(c, { willReadFrequently: true });
                if (!cx) {
                    releaseCanvases(c);
                    return;
                }
                try {
                    cx.drawImage(image, 0, 0, SMALL_W, SMALL_H);
                    small = cx.getImageData(0, 0, SMALL_W, SMALL_H).data;
                }
                catch (error) {
                    small = null;
                    if (typeof document === "undefined")
                        throw error;
                }
                finally {
                    releaseCanvases(c);
                }
                for (const b of balloons)
                    bake(b);
            }
            finally {
                closeSceneImage(image);
            }
        }).catch(() => {
            if (!disposed && skyLoad === request)
                context.canvas.dispatchEvent(new Event("live-scene-failed"));
        });
    };
    const skyAt = (x: number, y: number): [
        number,
        number,
        number
    ] => {
        if (!small)
            return dark ? [38, 52, 84] : [205, 186, 182];
        const sx = Math.min(SMALL_W - 1, Math.max(0, Math.floor(frame.u(x) * SMALL_W)));
        const sy = Math.min(SMALL_H - 1, Math.max(0, Math.floor(frame.v(y) * SMALL_H)));
        const i = (sy * SMALL_W + sx) * 4;
        return [small[i], small[i + 1], small[i + 2]];
    };
    let art: Art | null = null;
    const artReady = Promise.all(BALLOON_ART.map((name) => loadImage(`/media/space/balloons/${name}.webp`, artLoad.signal))).then(([a, b, off, glow]) => {
        if (disposed || !a || !b || !off || !glow) {
            [a, b, off, glow].forEach(closeSceneImage);
            if (!disposed && typeof document === "undefined")
                context.canvas.dispatchEvent(new Event("live-scene-failed"));
            return;
        }
        const [w, h] = sizeOf(off);
        art = { day: [a, b], off, glow, aspect: w / h };
        for (const x of balloons)
            bake(x);
    }).catch(() => {
        if (!disposed)
            context.canvas.dispatchEvent(new Event("live-scene-failed"));
    });
    const focal = () => FOCAL * frame.scale;
    const span = () => clamp01(width / Math.max(1, frame.width));
    const pickU = () => {
        const roll = random();
        const at = roll < 0.32 ? 0.1 : roll < 0.5 ? 0.33 : roll < 0.68 ? 0.62 : 0.88;
        const gauss = (random() + random() + random() - 1.5) / 1.5;
        return at + gauss * 0.04;
    };
    const launch = (l: Lantern, near: boolean) => {
        l.off = random() * 90;
        l.sway = 0.3 + 0.7 * random();
        l.age = 0;
        l.near = near;
        l.live = true;
        if (near) {
            const side = random() < 0.5 ? -1 : 1;
            const f = focal(), half = width / 2 / f;
            l.z0 = 22 + 34 * random();
            l.x0 = side * (half + (0.4 * LANTERN_H) / l.z0 + (8 + 30 * random()) / f) * l.z0;
            l.y0 = 3 + 3 * random();
            l.vy = 0.6 + 0.5 * random();
            l.vz = 1.2 + 0.8 * random();
            l.vx = 0.1 + 0.3 * (random() - 0.5);
            l.burn = 60 + 40 * random();
        }
        else {
            const u = frame.u(0) + (frame.u(width) - frame.u(0)) * pickU();
            const bank = u < 0.2 || u > 0.8;
            l.z0 = bank ? 180 + 90 * random() : 250 + 650 * random() ** 1.5;
            l.x0 = (u - 0.5) * (PHOTO_W / FOCAL) * l.z0;
            l.y0 = 2.4;
            l.vy = 1.1 + 1.6 * random() ** 1.4;
            l.vz = 0.4 + 1.0 * random();
            l.vx = 0.15 + 0.5 * random();
            l.burn = 110 + 80 * random();
        }
    };
    const makeLantern = (): Lantern => ({
        kind: 0, live: false, near: false, x0: 0, y0: 0, z0: 1, vx: 0, vy: 0, vz: 0, age: 0, burn: 1, off: 0, sway: 0,
        sx: 0, sy: 0, ry: 0, z: 1, size: 0, alpha: 0, flicker: 1, tilt: 0,
    });
    const nearOne = makeLantern();
    let nearWait = 0;
    const place = (l: Lantern, seconds: number) => {
        const t = l.age, f = focal();
        const z = l.z0 + l.vz * t;
        const y = l.y0 + l.vy * (CRUISE * t + (1 - CRUISE) * TAU * (1 - Math.exp(-t / TAU)));
        const x = l.x0 + l.vx * t + l.sway * noise(seconds * 0.13 + l.off);
        const cx = frame.x(0.5), hy = frame.y(WATER_V);
        l.z = z;
        l.sx = cx + (f * x) / z;
        l.sy = hy - (f * (y - CAMERA_H)) / z;
        l.ry = hy + (f * (y + CAMERA_H)) / z;
        l.size = (f * LANTERN_H) / z;
        l.alpha = smoothstep(0, 3, t) * (1 - smoothstep(l.burn - 22, l.burn, t)) * (0.55 + 0.45 * Math.exp(-z / 650));
        l.flicker = 0.84 + 0.1 * noise(seconds * 2.7 + l.off) + 0.06 * noise(seconds * 7.3 + l.off * 1.7);
        l.tilt = 0.06 * noise(seconds * 0.3 + l.off + 50);
    };
    const gone = (l: Lantern) => l.age > l.burn || l.size < 0.3 || l.sy < -l.size * 4 - 12 || (l.age > 20 && (l.sx < -90 || l.sx > width + 90));
    const makeBalloon = (slot: number): Balloon => ({
        kind: 1, slot, live: false, wait: 0, look: 0, x: 0, y: 0, z: 800, vx: 0, vz: 0, bob: 0, bobRate: 0, off: 0,
        nextBurn: 0, burnAt: -99, burnLen: 1, sx: 0, sy: 0, ry: 0, size: 0, glow: 0, lit: null, hot: null, baked: 0, bakedX: 0,
    });
    const balloonSlots = () => (span() > 0.6 ? 3 : span() > 0.35 ? 2 : 1);
    const spawnBalloon = (b: Balloon, inView: boolean, seconds: number) => {
        const f = focal(), cx = frame.x(0.5);
        const t = b.slot === 0 ? random() * 0.35 : 0.3 + 0.7 * random();
        b.z = lerp(BALLOON_Z, t);
        let elev = lerp(BALLOON_ELEV, random());
        for (const o of balloons)
            if (o !== b && o.live && Math.abs(o.sy - (frame.y(WATER_V) - f * elev)) < (o.size + (f * BALLOON_H) / b.z) * 0.6) {
                elev = elev > (BALLOON_ELEV[0] + BALLOON_ELEV[1]) / 2 ? elev - 0.05 : elev + 0.05;
            }
        b.y = elev * b.z + CAMERA_H;
        const size = (f * BALLOON_H) / b.z;
        const across = balloons.length > 1 ? (b.slot + 0.15 + 0.7 * random()) / balloons.length : 0.1 + 0.45 * random();
        const sx = inView ? width * across : -size * 0.5 - 6;
        b.x = ((sx - cx) * b.z) / f;
        b.vx = lerp(BALLOON_WIND, random());
        b.vz = (random() - 0.5) * 0.6;
        b.bob = lerp(BALLOON_BOB, random());
        b.bobRate = (2 * Math.PI) / lerp(BALLOON_BOB_PERIOD, random());
        b.off = random() * 90;
        b.look = balloons.length > 1 ? (b.slot < 2 ? b.slot : random() < 0.5 ? 0 : 1) : 1 - b.look;
        b.nextBurn = seconds + random() * BURN_EVERY[1];
        b.burnAt = -99;
        b.live = true;
        placeBalloon(b, seconds);
        bake(b);
    };
    const placeBalloon = (b: Balloon, seconds: number) => {
        const f = focal(), cx = frame.x(0.5), hy = frame.y(WATER_V);
        const y = b.y + b.bob * Math.sin(seconds * b.bobRate + b.off) + 0.8 * noise(seconds * 0.05 + b.off);
        b.sx = cx + (f * b.x) / b.z;
        b.sy = hy - (f * (y - CAMERA_H)) / b.z;
        b.ry = hy + (f * (y + CAMERA_H)) / b.z;
        b.size = (f * BALLOON_H) / b.z;
    };
    const stepBalloon = (b: Balloon, dt: number, seconds: number) => {
        if (!b.live) {
            b.wait -= dt;
            if (b.wait > 0)
                return;
            spawnBalloon(b, false, seconds);
        }
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        if (b.z < BALLOON_Z[0] || b.z > BALLOON_Z[1])
            b.vz = -b.vz;
        placeBalloon(b, seconds);
        if (b.sx - b.size * 0.5 > width + 6) {
            b.live = false;
            b.wait = lerp(b.slot === 2 ? BALLOON_WAIT_RARE : BALLOON_WAIT, random());
            return;
        }
        if (seconds >= b.nextBurn) {
            b.burnAt = seconds;
            b.burnLen = lerp(BURN_LEN, random());
            b.nextBurn = seconds + b.burnLen + lerp(BURN_EVERY, random());
        }
        const t = seconds - b.burnAt;
        b.glow = t >= 0 ? smoothstep(0, 0.3, t) * (1 - smoothstep(b.burnLen, b.burnLen + 0.8, t)) * (0.86 + 0.14 * noise(seconds * 9 + b.off)) : 0;
        if (b.baked > 0 && (Math.abs(b.size - b.baked) > b.baked * 0.12 || Math.abs(b.sx - b.bakedX) > Math.max(60, width * 0.15)))
            bake(b);
    };
    const bake = (b: Balloon) => {
        releaseCanvases(b.lit, b.hot);
        b.lit = b.hot = null;
        b.baked = 0;
        if (!art || !b.live || b.size <= 0)
            return;
        const h = Math.max(6, Math.round(b.size * dpr * 0.85));
        const w = Math.max(3, Math.round(h * art.aspect));
        const sky = skyAt(b.sx, b.sy);
        const haze = 1 - Math.exp(-b.z / (dark ? 3000 : 2000));
        const mirror = dark && b.look === 1;
        const make = (source: CanvasImageSource, dim: number, hazeShare: number) => {
            const c = sceneCanvas();
            c.width = w;
            c.height = h;
            const x = sceneContext(c);
            if (!x)
                return null;
            x.imageSmoothingEnabled = true;
            x.imageSmoothingQuality = "high";
            if (mirror)
                x.setTransform(-1, 0, 0, 1, w, 0);
            x.drawImage(source, 0, 0, w, h);
            x.setTransform(1, 0, 0, 1, 0, 0);
            x.globalCompositeOperation = "source-atop";
            if (dim > 0) {
                x.globalAlpha = dim;
                x.fillStyle = "rgb(14,20,44)";
                x.fillRect(0, 0, w, h);
            }
            x.globalAlpha = haze * hazeShare;
            x.fillStyle = `rgb(${sky[0]},${sky[1]},${sky[2]})`;
            x.fillRect(0, 0, w, h);
            return c;
        };
        b.lit = make(dark ? art.off : art.day[b.look], dark ? 0 : 0.28, 1);
        b.hot = dark ? make(art.glow, 0, 0.35) : null;
        b.baked = b.size;
        b.bakedX = b.sx;
    };
    let built = "";
    const sprites = () => {
        const key = `${dpr}:${dark}`;
        if (key === built)
            return;
        built = key;
        releaseCanvases(paper, inner, halo, point);
        const s = lanternSprites(dpr, dark);
        paper = s.paper;
        inner = s.glow;
        halo = softGlow(32, [255, 158, 76], dpr);
        point = pointSprite(dpr);
    };
    const fill = () => {
        const count = Math.max(1, Math.round(lerp(FAR_NIGHT, span())));
        while (lanterns.length < count) {
            const l = makeLantern();
            launch(l, false);
            l.age = random() * l.burn * 0.95;
            lanterns.push(l);
        }
        if (lanterns.length > count)
            lanterns.length = count;
        const slots = balloonSlots();
        while (balloons.length < slots)
            balloons.push(makeBalloon(balloons.length));
        if (balloons.length > slots)
            balloons.length = slots;
        farCount = count;
    };
    const reflectGain = (y: number) => {
        const hy = frame.y(WATER_V);
        return (dark ? REFLECT_NIGHT : REFLECT_DUSK) * (1 - 0.35 * clamp01((y - hy) / Math.max(1, height - hy)));
    };
    const drawLantern = (ctx: SceneContext, l: Lantern, k: number, mirror: boolean, yOff = 0): boolean => {
        const y = mirror ? l.ry : l.sy;
        const e = l.alpha * edgeFade(l.sx, y, width, height, 30) * (mirror ? reflectGain(y) : 1);
        if (e < 0.01)
            return false;
        const hs = dark ? l.size * 3.2 + 8 : l.size * 3 + 8;
        const reach = Math.max(hs * 0.5 + l.size * 0.25, l.size * (1 + PAD_TOP + PAD_BOTTOM));
        if (mirror && (y + reach < reflTop || y - reach > height))
            return false;
        const dy0 = y - yOff;
        const add = dark ? "lighter" : "screen";
        const flip = mirror ? -1 : 1;
        let drew = false;
        if (halo) {
            ctx.setTransform(k, 0, 0, k, 0, 0);
            ctx.globalCompositeOperation = add;
            ctx.globalAlpha = Math.min(1, e * l.flicker * (dark ? 0.34 : 0.5) * (mirror ? 0.55 : 1));
            ctx.drawImage(halo, l.sx - hs / 2, dy0 + flip * l.size * 0.2 - hs / 2, hs, hs);
            drew = true;
        }
        if (!paper || !inner || !point)
            return drew;
        const body = smoothstep(POINT_BELOW, BODY_FROM, l.size);
        if (body < 1) {
            const ps = dark ? Math.max(2.4, l.size * 1.5) : Math.max(4, l.size * 2.1);
            ctx.setTransform(k, 0, 0, flip * k, l.sx * k, dy0 * k);
            ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
            ctx.globalAlpha = Math.min(1, e * (1 - body) * l.flicker * (dark ? 0.62 + 0.1 * l.size : 0.9 + 0.08 * l.size));
            ctx.drawImage(point, -ps / 2, -ps * 0.62, ps, ps * 1.25);
            drew = true;
        }
        if (body > 0) {
            const bh = l.size, bw = bh * (BODY_W / BODY_H);
            const c = Math.cos(l.tilt), s = Math.sin(l.tilt);
            ctx.setTransform(c * k, flip * s * k, -s * k, flip * c * k, l.sx * k, dy0 * k);
            const dx = -bw * (0.5 + PAD_X), dy = -bh * (0.5 + PAD_TOP), dw = bw * (1 + 2 * PAD_X), dh = bh * (1 + PAD_TOP + PAD_BOTTOM);
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = Math.min(1, e * body);
            ctx.drawImage(paper, dx, dy, dw, dh);
            ctx.globalCompositeOperation = add;
            ctx.globalAlpha = Math.min(1, e * body * clamp01((l.flicker - 0.62) / 0.38));
            ctx.drawImage(inner, dx, dy, dw, dh);
            drew = true;
        }
        return drew;
    };
    const drawBalloon = (ctx: SceneContext, b: Balloon, k: number, mirror: boolean, yOff = 0): boolean => {
        if (!b.lit)
            return false;
        const y = mirror ? b.ry : b.sy;
        const h = b.size, w = h * (b.lit.width / b.lit.height);
        if (b.sx + w < -4 || b.sx - w > width + 4 || y - h > height || y + h < (mirror ? reflTop : 0))
            return false;
        const gain = mirror ? reflectGain(y) : 1;
        ctx.setTransform(k, 0, 0, (mirror ? -1 : 1) * k, b.sx * k, (y - yOff) * k);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = gain;
        ctx.drawImage(b.lit, -w / 2, -h / 2, w, h);
        if (b.glow > 0.004) {
            if (b.hot) {
                ctx.globalAlpha = gain * b.glow;
                ctx.drawImage(b.hot, -w / 2, -h / 2, w, h);
            }
            else if (point) {
                const ps = Math.max(1.6, h * 0.07);
                ctx.globalCompositeOperation = "screen";
                ctx.globalAlpha = Math.min(1, gain * b.glow * 0.8);
                ctx.drawImage(point, -ps / 2, -h / 2 + h * THROAT_V - ps * 0.62, ps, ps * 1.25);
            }
        }
        return true;
    };
    const draw = (seconds: number) => {
        clearFrame(context, dpr);
        if (width <= 0 || height <= 0)
            return;
        const shown = dark ? farCount : Math.min(farCount, Math.max(1, Math.round(lerp(FAR_DUSK, span()))));
        order.length = 0;
        if (!debug.still) {
            for (let i = 0; i < shown; i++)
                order.push(lanterns[i]);
            if (nearOne.live)
                order.push(nearOne);
            for (const b of balloons)
                if (b.live && b.lit)
                    order.push(b);
        }
        order.sort((a, b) => b.z - a.z);
        let reflInked = false;
        if (reflContext && waterVisible) {
            if (reflHadInk) {
                reflContext.setTransform(1, 0, 0, 1, 0, 0);
                reflContext.clearRect(0, 0, reflLayer.width, reflLayer.height);
            }
            for (let i = 0; i < order.length; i++) {
                const o = order[i];
                if (o.kind === 0) {
                    if (drawLantern(reflContext, o, REFL_SCALE, true, reflTop))
                        reflInked = true;
                }
                else if (drawBalloon(reflContext, o, REFL_SCALE, true, reflTop))
                    reflInked = true;
            }
            reflContext.globalAlpha = 1;
            reflContext.globalCompositeOperation = "source-over";
            reflHadInk = reflInked;
        }
        const e = debug.still || debug.copy ? 0 : clamp01((seconds - rippleFrom) / 2);
        const ripple = e * e * (3 - 2 * e);
        const phase = (w: readonly number[]) => (omega((2 * Math.PI) / w[0]) * seconds) % (2 * Math.PI);
        const drift = (scale: number, i: number) => ((WIND[i] * WIND_SPEED * seconds) / scale) % 289;
        if (reflInked)
            gl.texture("uRefl", reflLayer, true);
        uReflBand[0] = reflTop;
        uReflBand[1] = reflCssH;
        uCam[0] = frame.y(WATER_V);
        uCam[1] = focal();
        uCam[2] = frame.x(0.5);
        uCam[3] = frame.scale;
        uWave[0] = ripple;
        uWave[1] = reflInked ? 1 : 0;
        uWave[2] = debug.mask ? 1 : 0;
        uWave[3] = debug.copy ? 1 : 0;
        uPh0[0] = phase(SWELLS[0]);
        uPh0[1] = phase(SWELLS[1]);
        uPh0[2] = phase(SWELLS[2]);
        uPh0[3] = 0;
        uPh1[0] = phase(RIPPLES[0]);
        uPh1[1] = phase(RIPPLES[1]);
        uPh1[2] = phase(RIPPLES[2]);
        uPh1[3] = phase(RIPPLES[3]);
        uDrift[0] = drift(6, 0);
        uDrift[1] = drift(6, 1);
        uDrift[2] = drift(2.5, 0);
        uDrift[3] = drift(2.5, 1);
        const out = photoPending || !waterVisible ? null : gl.render(glUniforms);
        context.setTransform(1, 0, 0, 1, 0, 0);
        if (out)
            context.drawImage(out, gl.cropRect.x, gl.cropRect.y);
        else if (reflInked && waterVisible) {
            const H = context.canvas.height, top = Math.max(0, Math.floor(frame.y(579 / PHOTO_H) * dpr));
            if (top < H) {
                const srcY = Math.max(0, (top / dpr - reflTop) * REFL_SCALE);
                const srcH = Math.min(reflLayer.height - srcY, ((H - top) / dpr) * REFL_SCALE);
                if (srcH > 0)
                    context.drawImage(reflLayer, 0, srcY, reflLayer.width, srcH, 0, top, context.canvas.width, H - top);
            }
        }
        for (const o of order) {
            if (o.kind === 0)
                drawLantern(context, o, dpr, false);
            else
                drawBalloon(context, o, dpr, false);
        }
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.globalAlpha = 1;
        context.globalCompositeOperation = "source-over";
    };
    const step = (dt: number, seconds: number) => {
        for (const l of lanterns) {
            l.age += dt;
            place(l, seconds);
            if (gone(l)) {
                launch(l, false);
                place(l, seconds);
            }
        }
        if (nearOne.live) {
            nearOne.age += dt;
            place(nearOne, seconds);
            if (gone(nearOne)) {
                nearOne.live = false;
                nearWait = lerp(NEAR_WAIT, random());
            }
        }
        else {
            nearWait -= dt;
            if (nearWait <= 0) {
                launch(nearOne, true);
                place(nearOne, seconds);
            }
        }
        for (const b of balloons)
            stepBalloon(b, dt, seconds);
    };
    return {
        ready: Promise.all([gl.ready, artReady]).then(() => skyLoaded),
        mode(next) {
            const flip = next !== dark;
            dark = next;
            if (flip && gl.ok())
                photoPending = true;
            gl.mode(next);
            loadSky();
            if (width && height) {
                sprites();
                if (flip)
                    for (const b of balloons)
                        bake(b);
            }
        },
        resize(w, h, ratio, first) {
            const was = width;
            width = w;
            height = h;
            dpr = ratio;
            gl.resize(w, h);
            frame = gl.frame;
            SHORE.forEach(([x, y], i) => { shoreUniform[i * 2] = frame.x(x / PHOTO_W); shoreUniform[i * 2 + 1] = frame.y(y / PHOTO_H); });
            const minShoreCss = frame.y(579 / PHOTO_H);
            const bw = Math.max(1, context.canvas.width), bh = Math.max(1, context.canvas.height);
            const waterTopPx = Math.max(0, Math.floor((minShoreCss - 1) * dpr));
            waterVisible = waterTopPx < bh;
            if (waterVisible)
                gl.crop(0, waterTopPx, bw, bh - waterTopPx);
            else
                gl.crop(0, bh - 1, bw, 1);
            reflTop = Math.max(0, Math.floor(minShoreCss) - 2);
            const reflH = Math.max(1, h - reflTop);
            reflLayer.width = Math.max(1, Math.round(w * REFL_SCALE));
            reflLayer.height = Math.max(1, Math.round(reflH * REFL_SCALE));
            reflCssH = reflLayer.height / REFL_SCALE;
            reflHadInk = false;
            if (reflContext)
                gl.texture("uRefl", reflLayer, true);
            sprites();
            fill();
            if (first || !was) {
                if (random() < 0.5) {
                    launch(nearOne, true);
                    nearOne.age = random() * nearOne.burn * 0.5;
                }
                else
                    nearWait = random() * 30;
                for (const b of balloons) {
                    if (b.slot === 2 && random() < 0.5) {
                        b.live = false;
                        b.wait = lerp(BALLOON_WAIT_RARE, random()) * 0.5;
                    }
                    else
                        spawnBalloon(b, true, lastSeconds);
                }
            }
            else
                for (const b of balloons)
                    if (b.live) {
                        placeBalloon(b, lastSeconds);
                        bake(b);
                    }
            for (const b of balloons)
                if (!b.live && b.wait <= 0)
                    b.wait = lerp(BALLOON_WAIT, random());
            for (const l of lanterns)
                place(l, lastSeconds);
            if (nearOne.live)
                place(nearOne, lastSeconds);
        },
        rate: () => FPS,
        frame(dt, seconds) {
            lastSeconds = seconds;
            step(dt, seconds);
            if (debug.glAt !== undefined && seconds < debug.glAt - 1e-6)
                return;
            draw(seconds);
        },
        dispose() {
            disposed = true;
            artLoad.abort();
            skyLoad?.abort();
            smallFor = "";
            small = null;
            if (art)
                for (const image of [...art.day, art.off, art.glow])
                    closeSceneImage(image);
            art = null;
            releaseCanvases(reflLayer, paper, inner, halo, point, balloons.map(b => [b.lit, b.hot]));
            gl.dispose();
        },
    };
}

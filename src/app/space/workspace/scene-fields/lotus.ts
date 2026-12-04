import { sceneCanvas, sceneContext, type SceneContext, type SceneImage } from "./runtime.ts";
import { releaseCanvases } from "./preparation.ts";
import { makeNoise, photoFrame, PHOTO_H, PHOTO_W, seededRandom, type LiveScene, type PhotoFrame } from "./kit.ts";
import { makeBirds, type WaterCamera } from "./birds.ts";
import { makePhotoGl } from "./photo-gl.ts";
export const dprCap = 2;
const FPS = 24, BUSY_FPS = 30;
const SHORE_PX: readonly [
    number,
    number
][] = [
    [0, 500], [150, 492], [300, 485], [450, 474], [625, 460], [780, 453], [900, 451], [1000, 450], [1174, 456],
    [1324, 467], [1474, 478], [1624, 490], [1700, 505], [1774, 515]
];
const HORIZON_V = 437.5 / PHOTO_H;
const FOCAL = 1330;
const EYE = 1.0;
const TREE_TOP_PX: readonly [
    number,
    number
][] = [
    [0, 91], [50, 91], [100, 125], [150, 125], [200, 147], [250, 186], [300, 226], [350, 226], [400, 240], [450, 244], [500, 220], [550, 220], [600, 220], [650, 231], [700, 271], [750, 276], [800, 293], [850, 308], [900, 316], [950, 285], [1000, 281], [1050, 281], [1100, 268], [1150, 259], [1200, 227], [1250, 202], [1300, 202], [1350, 183], [1400, 165], [1450, 165], [1500, 165], [1550, 180], [1600, 111], [1650, 71], [1700, 51], [1750, 51], [1774, 51]
];
const PADS_PX: readonly (readonly [
    number,
    number
][])[] = [
    [[0, 796], [50, 779], [120, 780], [168, 742], [262, 744], [262, 779], [300, 771], [392, 771], [395, 786], [460, 786],
        [482, 812], [560, 820], [664, 822], [668, 858], [590, 870], [590, 887], [0, 887]],
    [[1262, 887], [1265, 862], [1288, 832], [1285, 796], [1340, 790], [1343, 764], [1440, 760], [1484, 752], [1570, 752],
        [1594, 734], [1664, 733], [1690, 758], [1774, 756], [1774, 887]]
];
type Kind = readonly [
    number,
    number,
    number,
    number
];
const FISH: Kind = [0.17, 0.25, 3.0, 0.16];
const INSECT: Kind = [0.05, 0.16, 0.5, 0.04];
const DRIP: Kind = [0.08, 0.2, 1.1, 0.07];
const TOUCH: Kind = [0.09, 0.22, 1.2, 0.08];
const MAX_SOURCES = 24;
const PAW_WRAP = 17 * 256;
const PAW_OMEGA = [0, 1, 2].map((j) => {
    const kk = (2 * Math.PI) / (0.042 + 0.018 * j);
    return Math.sqrt(9.81 * kk + 0.0000728 * kk * kk * kk);
});
type Source = {
    x: number;
    z: number;
    born: number;
    amp: number;
    kind: Kind;
};
const FRAGMENT = `
uniform sampler2D uMask;
uniform sampler2D uBirds;
uniform vec4 uSrc[${MAX_SOURCES}];
uniform vec4 uKind[${MAX_SOURCES}];
uniform float uCount;
uniform vec4 uCam;      // horizonY, focal (CSS px), centre x, eye height (m)
uniform vec2 uShore[16];
uniform float uShoreN;
uniform float uTime;
uniform vec4 uWind;     // direction (x, z), drift speed (m/s; the drift itself is uDrift), strength
uniform vec2 uDrift;    // the breeze's drift so far (m), integrated and wrapped in JS
uniform vec3 uPhase;    // the three wavelets' phases (rad), wrapped in JS
uniform float uSeed;    // the blur's per-frame dither seed
uniform float uPatch;   // cat's-paw threshold
uniform vec3 uTint;     // the water's own colour
uniform float uBirdsOn;
uniform vec3 uDebug;    // x: still (alpha = mask, nothing moves), y: paint the mask magenta, z: show the cat's paws

float shoreY(float x) {
  if (x <= uShore[0].x) return uShore[0].y;
  if (x >= uShore[13].x) return uShore[13].y;
  if (x <= uShore[7].x) {
    if (x <= uShore[3].x) {
      if (x <= uShore[1].x) return mix(uShore[0].y, uShore[1].y, (x - uShore[0].x) / max(uShore[1].x - uShore[0].x, 0.001));
      if (x <= uShore[2].x) return mix(uShore[1].y, uShore[2].y, (x - uShore[1].x) / max(uShore[2].x - uShore[1].x, 0.001));
      return mix(uShore[2].y, uShore[3].y, (x - uShore[2].x) / max(uShore[3].x - uShore[2].x, 0.001));
    }
    if (x <= uShore[5].x) {
      if (x <= uShore[4].x) return mix(uShore[3].y, uShore[4].y, (x - uShore[3].x) / max(uShore[4].x - uShore[3].x, 0.001));
      return mix(uShore[4].y, uShore[5].y, (x - uShore[4].x) / max(uShore[5].x - uShore[4].x, 0.001));
    }
    if (x <= uShore[6].x) return mix(uShore[5].y, uShore[6].y, (x - uShore[5].x) / max(uShore[6].x - uShore[5].x, 0.001));
    return mix(uShore[6].y, uShore[7].y, (x - uShore[6].x) / max(uShore[7].x - uShore[6].x, 0.001));
  }
  if (x <= uShore[10].x) {
    if (x <= uShore[8].x) return mix(uShore[7].y, uShore[8].y, (x - uShore[7].x) / max(uShore[8].x - uShore[7].x, 0.001));
    if (x <= uShore[9].x) return mix(uShore[8].y, uShore[9].y, (x - uShore[8].x) / max(uShore[9].x - uShore[8].x, 0.001));
    return mix(uShore[9].y, uShore[10].y, (x - uShore[9].x) / max(uShore[10].x - uShore[9].x, 0.001));
  }
  if (x <= uShore[11].x) return mix(uShore[10].y, uShore[11].y, (x - uShore[10].x) / max(uShore[11].x - uShore[10].x, 0.001));
  if (x <= uShore[12].x) return mix(uShore[11].y, uShore[12].y, (x - uShore[11].x) / max(uShore[12].x - uShore[11].x, 0.001));
  return mix(uShore[12].y, uShore[13].y, (x - uShore[12].x) / max(uShore[13].x - uShore[12].x, 0.001));
}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float cell(vec2 i) { return hash(mod(i + 128.0, 256.0) - 128.0); }   // 256-cell period (the JS drift wraps unseen); as before near 0
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(cell(i), cell(i + vec2(1.0, 0.0)), u.x), mix(cell(i + vec2(0.0, 1.0)), cell(i + vec2(1.0, 1.0)), u.x), u.y);
}
// A Gaussian pre-filter over the pixel's footprint: what the pixel cannot resolve is not drawn as a wave.
float resolve(float k, float foot) { float s = k * foot * 0.55; return exp(-0.5 * s * s); }

void main() {
  vec2 p = cssPos();
  float m = texture2D(uMask, p / uCss).a;
  if (m < 0.003) { emit(vec3(0.0), 0.0); return; }
  if (uDebug.y > 0.5) { emit(vec3(1.0, 0.0, 1.0), m); return; }
  float hY = uCam.x, f = uCam.y, eye = uCam.w;
  float dy = max(p.y - hY, 1.0);
  float Z = eye * f / dy;
  float X = (p.x - uCam.z) * Z / f;
  float fz = Z * Z / (eye * f);   // metres of water per CSS px, down the screen
  float fx = Z / f;               // and across
  vec2 g = vec2(0.0);             // surface slope (dh/dX, dh/dZ)
  vec2 lost = vec2(0.0);          // slope variance the pixel cannot resolve, per axis (X, Z)
  if (uDebug.x < 0.5) {
    for (int i = 0; i < ${MAX_SOURCES}; i++) {
      if (float(i) >= uCount) break;
      vec4 s = uSrc[i];
      vec4 k = uKind[i];
      float age = s.z;
      vec2 d = vec2(X - s.x, Z - s.y);
      float r = length(d) + 0.0001;
      float sig = k.w * (1.0 + 0.35 * age);
      float u = r - k.y * age;
      float sb = u < 0.0 ? sig : sig * 0.35;   // a sharp leading edge: the front ring is the strongest
      if (abs(u) > 3.0 * sb) continue;
      float lam = k.x * (1.0 + 0.08 * age);     // dispersion: the rings spread apart as they travel
      float kk = 6.2831853 / lam;
      float env = s.w * exp(-age / k.z) * exp(-(u * u) / (sb * sb)) * inversesqrt(1.0 + r / 0.5);
      vec2 n = d / r;
      float att = resolve(kk, length(vec2(n.x * fx, n.y * fz)));
      float ph = kk * u;
      float dhdr = env * (cos(ph) + sin(ph) / kk * (-2.0 * u / (sb * sb) - 0.5 / (0.5 + r)));
      g += n * dhdr * att;
      lost += n * n * env * env * (1.0 - att * att) * 0.5;
    }
    float fade = 1.0 - smoothstep(0.35, 1.2, fz);
    if (uWind.w > 0.0 && fade > 0.0) {
      vec2 P = vec2(X, Z);
      vec2 w = uWind.xy;
      vec2 drift = uDrift;
      float nn = vnoise((P - drift) / 3.4) * 0.6 + vnoise((P - drift * 1.3) / 1.3 + 17.0) * 0.4;
      float paw = smoothstep(uPatch, uPatch + 0.09, nn) * uWind.w * fade;
      if (uDebug.z > 0.5) { emit(vec3(paw, 0.0, 1.0 - paw), m); return; }
      if (paw > 0.0) {
        for (int j = 0; j < 3; j++) {
          float fj = float(j);
          float a = (fj - 1.0) * 0.42 + 0.13 * sin(uTime * 0.11 + fj);
          vec2 dir = vec2(w.x * cos(a) - w.y * sin(a), w.x * sin(a) + w.y * cos(a));
          float lam = 0.042 + 0.018 * fj;
          float kk = 6.2831853 / lam;
          float ph = j == 0 ? uPhase.x : j == 1 ? uPhase.y : uPhase.z;
          float slope = (0.0042 - 0.0008 * fj) * paw;
          float att = resolve(kk, length(dir * vec2(fx, fz)));
          g += dir * slope * cos(kk * dot(dir, P) - ph + fj * 2.1) * att;
          lost += dir * dir * slope * slope * (1.0 - att * att) * 0.5;
        }
      }
    }
  }
  // A tilt δ turns the reflected ray by 2δ: strong up/down, weak sideways (× sinθ of the grazing view).
  vec2 D = vec2(2.0 * f * g.x * (dy / f), 2.0 * f * g.y);
  float dl = length(D);
  if (dl > 22.0) D *= 22.0 / dl;
  // Unresolved ripples smear the reflection the way rough water does: long up and down, barely sideways.
  vec2 spread = vec2(2.0 * f * sqrt(lost.x) * (dy / f), 2.0 * f * sqrt(lost.y));
  spread = min(spread, vec2(5.0, 28.0));
  float blur = length(spread);
  vec2 s = p + D;
  s = p + D * smoothstep(0.2, 0.9, texture2D(uMask, s / uCss).a);   // never reflect a pad
  float floorY = shoreY(s.x) + 1.5;
  s.y = max(s.y, floorY);                                             // never pull the bank into the water
  float shift = length(s - p);
  vec3 col;
  if (blur < 0.05) col = photoAt(photoUv(s));
  else {
    col = vec3(0.0);
    float wsum = 0.0;
    float jit = hash(p * 0.731 + uSeed);
    for (int t = 0; t < 8; t++) {
      float ft = (float(t) + jit) / 8.0 * 2.0 - 1.0;
      float w = exp(-2.0 * ft * ft);
      vec2 q = s + vec2(spread.x * (hash(vec2(float(t), p.y)) * 2.0 - 1.0), spread.y * ft);
      q.y = max(q.y, floorY);
      col += photoAt(photoUv(q)) * w;
      wsum += w;
    }
    col /= wsum;
  }
  // A touch of light on the slopes: facets tipped toward the camera mirror more of the bright sky, the backs a little
  // less (Fresnel). Kept faint: the bent reflection is the effect.
  col *= 1.0 + clamp(g.y * 3.0, -0.045, 0.045);
  // The bent reflection, faded in only where the water moves (still water stays the CSS photo underneath)...
  float moving = clamp((shift + blur) / 0.35, 0.0, 1.0);
  if (uDebug.x > 0.5) moving = 1.0;
  vec3 water = washAt(col, p.y);
  // ...and the birds' mirror images over it, bent by the same water (birds.ts already draws them at 0.6 alpha).
  float birdA = 0.0;
  vec3 bird = vec3(0.0);
  if (uBirdsOn > 0.5) {
    vec4 b = texture2D(uBirds, s / uCss);
    if (b.a > 0.002) { birdA = b.a; bird = washAt(mix(b.rgb / b.a, uTint, 0.35), p.y); }
  }
  float alpha = birdA + (1.0 - birdA) * moving;
  vec3 premul = bird * birdA + water * (1.0 - birdA) * moving;
  emit(alpha > 0.0 ? premul / alpha : vec3(0.0), alpha * m);
}
`;
const lerpIn = (range: readonly [
    number,
    number
], t: number) => range[0] + (range[1] - range[0]) * t;
const polyAt = (points: readonly [
    number,
    number
][], x: number) => {
    if (x <= points[0][0])
        return points[0][1];
    for (let i = 1; i < points.length; i++) {
        const [x1, y1] = points[i];
        if (x <= x1) {
            const [x0, y0] = points[i - 1];
            return y0 + (y1 - y0) * (x - x0) / Math.max(1e-6, x1 - x0);
        }
    }
    return points[points.length - 1][1];
};
export function buildScene(context: SceneContext): LiveScene & {
    ready: Promise<void>;
} {
    const random = seededRandom(0x10705);
    const noise = makeNoise(random);
    const debug = (globalThis as {
        __pondDebug?: {
            still?: boolean;
            magenta?: boolean;
            ring?: [
                number,
                number,
                number
            ];
            calm?: boolean;
            paw?: boolean;
            drift?: [
                number,
                number
            ];
        };
    }).__pondDebug ?? {};
    let width = 0, height = 0, dpr = 1;
    let dark = true;
    let frame: PhotoFrame = photoFrame(1, 1);
    let lastSeconds = 0;
    let driftX = debug.drift?.[0] ?? 0, driftZ = debug.drift?.[1] ?? 0;
    const windTurn = (seconds: number) => 0.25 + 0.35 * noise(seconds * 0.013 + 5);
    const windGust = (seconds: number) => 0.5 + 0.5 * noise(seconds * 0.04 + 11);
    let small: Uint8ClampedArray | null = null;
    const SMALL_W = 222, SMALL_H = 111;
    let tint: [
        number,
        number,
        number
    ] = [0.3, 0.35, 0.4];
    const draw = () => {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, context.canvas.width, context.canvas.height);
        if (width <= 0 || height <= 0)
            return;
        render();
    };
    const onPhoto = (image: SceneImage) => {
        const c = sceneCanvas();
        c.width = SMALL_W;
        c.height = SMALL_H;
        const cx = sceneContext(c, { willReadFrequently: true });
        if (cx) {
            cx.drawImage(image, 0, 0, SMALL_W, SMALL_H);
            try {
                small = cx.getImageData(0, 0, SMALL_W, SMALL_H).data;
                let r = 0, g = 0, b = 0, n = 0;
                for (let y = Math.floor(SMALL_H * 0.6); y < Math.floor(SMALL_H * 0.8); y++)
                    for (let x = Math.floor(SMALL_W * 0.4); x < Math.floor(SMALL_W * 0.6); x++) {
                        const i = (y * SMALL_W + x) * 4;
                        r += small[i];
                        g += small[i + 1];
                        b += small[i + 2];
                        n++;
                    }
                tint = [r / n / 255, g / n / 255, b / n / 255];
            }
            catch (error) {
                small = null;
                if (typeof document === "undefined")
                    throw error;
            }
            finally {
                releaseCanvases(c);
            }
        }
        if (width > 0 && height > 0) {
            birds.resize(camera(), dpr);
            draw();
        }
    };
    const gl = makePhotoGl(context.canvas, "lotus", FRAGMENT, { onPhoto });
    const birds = makeBirds(seededRandom(0x10705), undefined, context.canvas);
    let shoreCss: [
        number,
        number
    ][] = [];
    let treeCss: [
        number,
        number
    ][] = [];
    let padsCss: [
        number,
        number
    ][][] = [];
    let horizonY = 0, focal = 1, centreX = 0;
    const shoreUniform = new Float32Array(32);
    const shoreY = (x: number) => polyAt(shoreCss, x);
    const colorAt = (x: number, y: number): [
        number,
        number,
        number
    ] => {
        if (!small)
            return [128, 128, 128];
        const sx = Math.min(SMALL_W - 1, Math.max(0, Math.floor(frame.u(x) * SMALL_W)));
        const sy = Math.min(SMALL_H - 1, Math.max(0, Math.floor(frame.v(y) * SMALL_H)));
        const i = (sy * SMALL_W + sx) * 4;
        return [small[i], small[i + 1], small[i + 2]];
    };
    const camera = (): WaterCamera => ({
        width, height, horizonY, focal, eyeHeight: EYE, shoreY, treeTopY: x => polyAt(treeCss, x), colorAt, skyMask,
    });
    const skyMask = sceneCanvas();
    const skySmall = sceneCanvas();
    const buildSkyMask = () => {
        skySmall.width = Math.max(1, Math.ceil(width / 2));
        skySmall.height = Math.max(1, Math.ceil(height / 2));
        const sc = sceneContext(skySmall);
        if (!sc)
            return;
        sc.setTransform(0.5, 0, 0, 0.5, 0, 0);
        sc.clearRect(0, 0, width, height);
        sc.fillStyle = "#fff";
        sc.beginPath();
        sc.moveTo(-10, -10);
        for (let x = -10; x <= width + 10; x += 4)
            sc.lineTo(x, polyAt(treeCss, x));
        sc.lineTo(width + 10, -10);
        sc.closePath();
        sc.fill();
        skyMask.width = Math.max(1, Math.round(width * dpr));
        skyMask.height = Math.max(1, Math.round(height * dpr));
        const mc = sceneContext(skyMask);
        if (!mc)
            return;
        mc.imageSmoothingEnabled = true;
        mc.imageSmoothingQuality = "high";
        mc.clearRect(0, 0, skyMask.width, skyMask.height);
        mc.drawImage(skySmall, 0, 0, skyMask.width, skyMask.height);
    };
    const MASK_SCALE = 1 / 3;
    const maskCanvas = sceneCanvas();
    let maskData: Uint8ClampedArray | null = null;
    let maskW = 1, maskH = 1;
    const buildMask = () => {
        maskW = Math.max(1, Math.ceil(width * MASK_SCALE));
        maskH = Math.max(1, Math.ceil(height * MASK_SCALE));
        maskCanvas.width = maskW;
        maskCanvas.height = maskH;
        const mc = sceneContext(maskCanvas, { willReadFrequently: true });
        if (!mc)
            return;
        mc.setTransform(MASK_SCALE, 0, 0, MASK_SCALE, 0, 0);
        mc.clearRect(0, 0, width, height);
        mc.fillStyle = "#fff";
        mc.beginPath();
        mc.moveTo(-10, height + 10);
        for (const [x, y] of shoreCss)
            mc.lineTo(x, y + 3 * frame.scale + 2);
        mc.lineTo(width + 10, shoreY(width) + 3);
        mc.lineTo(width + 10, height + 10);
        mc.closePath();
        mc.fill();
        mc.globalCompositeOperation = "destination-out";
        mc.lineJoin = "round";
        mc.lineWidth = 7;
        for (const pad of padsCss) {
            mc.beginPath();
            pad.forEach(([x, y], i) => (i ? mc.lineTo(x, y) : mc.moveTo(x, y)));
            mc.closePath();
            mc.fill();
            mc.stroke();
        }
        mc.globalCompositeOperation = "source-over";
        try {
            maskData = mc.getImageData(0, 0, maskW, maskH).data;
        }
        catch {
            maskData = null;
        }
        gl.texture("uMask", maskCanvas, true);
    };
    const maskAt = (x: number, y: number) => {
        if (!maskData)
            return 0;
        const mx = Math.floor(x * MASK_SCALE), my = Math.floor(y * MASK_SCALE);
        if (mx < 0 || my < 0 || mx >= maskW || my >= maskH)
            return 0;
        return maskData[(my * maskW + mx) * 4 + 3] / 255;
    };
    const BIRD_LAYER_SCALE = 0.5;
    const birdLayer = sceneCanvas();
    birdLayer.width = birdLayer.height = 1;
    let birdsShown = false;
    let birdInk = false;
    let birdCtx: SceneContext | null = null;
    const birdContext = () => {
        if (birdCtx)
            return birdCtx;
        birdCtx = sceneContext(birdLayer);
        if (birdCtx) {
            const draw = birdCtx.drawImage.bind(birdCtx) as (...args: unknown[]) => void;
            (birdCtx as unknown as {
                drawImage: (...args: unknown[]) => void;
            }).drawImage = (...args: unknown[]) => { birdInk = true; draw(...args); };
        }
        return birdCtx;
    };
    const sources: Source[] = [];
    const srcU = new Float32Array(MAX_SOURCES * 4);
    const kindU = new Float32Array(MAX_SOURCES * 4);
    const uCam = new Float32Array(4);
    const uDrift = new Float32Array(2);
    const uPhase = new Float32Array(3);
    const uWind = new Float32Array(4);
    const uDebug = new Float32Array(3);
    const glUniforms = {
        uSrc: srcU, uKind: kindU, uCount: 0,
        uCam, uShore: shoreUniform, uShoreN: SHORE_PX.length,
        uTime: 0, uDrift, uPhase, uSeed: 0, uWind, uPatch: 0.585,
        uTint: tint, uBirdsOn: 0, uDebug,
    };
    let waterVisible = true;
    const toPlane = (x: number, y: number) => {
        const dy = y - horizonY;
        if (dy < 2)
            return null;
        const z = EYE * focal / dy;
        return { x: (x - centreX) * z / focal, z };
    };
    const spawn = (x: number, y: number, kind: Kind, amp: number, born: number) => {
        const at = toPlane(x, y);
        if (!at)
            return;
        if (sources.length >= MAX_SOURCES) {
            let worst = 0, worstLeft = Infinity;
            sources.forEach((s, i) => {
                const left = s.amp * Math.exp(-(born - s.born) / s.kind[2]);
                if (left < worstLeft) {
                    worstLeft = left;
                    worst = i;
                }
            });
            sources.splice(worst, 1);
        }
        sources.push({ x: at.x, z: at.z, born, amp, kind });
    };
    const openWater = (minShore = 8) => {
        for (let i = 0; i < 40; i++) {
            const x = random() * width;
            const top = shoreY(x) + minShore;
            if (top >= height)
                continue;
            const y = top + random() * (height - top);
            if (maskAt(x, y) > 0.97 && maskAt(x - 12, y) > 0.9 && maskAt(x + 12, y) > 0.9)
                return [x, y] as const;
        }
        return null;
    };
    const nearEdge = (reach: readonly [
        number,
        number
    ]) => {
        for (let i = 0; i < 40; i++) {
            let x: number, y: number;
            if (random() < 0.6 && padsCss.length) {
                const pad = padsCss[Math.floor(random() * padsCss.length)];
                const [px, py] = pad[Math.floor(random() * pad.length)];
                const angle = -Math.PI * random();
                const d = lerpIn(reach, random());
                x = px + Math.cos(angle) * d * 1.6;
                y = py + Math.sin(angle) * d * 0.6;
            }
            else {
                x = random() * width;
                y = shoreY(x) + 5 + lerpIn(reach, random()) * 0.5;
            }
            if (x > 0 && x < width && y < height && maskAt(x, y) > 0.97)
                return [x, y] as const;
        }
        return null;
    };
    let nextFish = 0, nextInsect = 0, nextDrip = 0, pendingDouble = -1, doubleAt: readonly [
        number,
        number
    ] | null = null;
    const quiet = () => (dark ? 0.7 : 1);
    const scheduleFrom = (seconds: number) => {
        nextFish = seconds + lerpIn([5, 14], random()) / quiet();
        nextInsect = seconds + lerpIn([0.4, 1.8], random()) / quiet();
        nextDrip = seconds + lerpIn([8, 20], random()) / quiet();
    };
    let seeded = false;
    const seed = () => {
        seeded = true;
        if (debug.ring) {
            spawn(debug.ring[0] * width, debug.ring[1] * height, FISH, debug.ring[2], 0);
            return;
        }
        const fish = openWater(40);
        if (fish)
            spawn(fish[0], fish[1], FISH, 0.016 * quiet(), -1.8);
        for (let i = 0; i < 3; i++) {
            const at = nearEdge([10, 60]);
            if (at)
                spawn(at[0], at[1], INSECT, 0.014 * quiet(), -0.2 - i * 0.35);
        }
        scheduleFrom(0);
        nextFish = 3 + random() * 3;
    };
    const step = (dt: number, seconds: number) => {
        const q = quiet();
        if (debug.ring) {
            birds.step(dt, seconds);
            return;
        }
        if (seconds >= nextFish) {
            const at = openWater(30);
            if (at) {
                spawn(at[0], at[1], FISH, lerpIn([0.012, 0.02], random()) * q, seconds);
                if (random() < 0.25) {
                    pendingDouble = seconds + lerpIn([0.4, 0.9], random());
                    doubleAt = at;
                }
            }
            nextFish = seconds + lerpIn([5, 14], random()) / q * (0.8 + 0.4 * (noise(seconds * 0.05) * 0.5 + 0.5));
        }
        if (pendingDouble > 0 && seconds >= pendingDouble && doubleAt) {
            spawn(doubleAt[0] + lerpIn([-14, 14], random()), doubleAt[1] + lerpIn([-3, 3], random()), FISH, 0.01 * q, seconds);
            pendingDouble = -1;
        }
        if (seconds >= nextInsect) {
            const at = random() < 0.65 ? nearEdge([10, 80]) : openWater(6);
            if (at)
                spawn(at[0], at[1], INSECT, lerpIn([0.01, 0.018], random()) * q, seconds);
            nextInsect = seconds + lerpIn([0.4, 1.8], random()) / q;
        }
        if (seconds >= nextDrip) {
            const at = nearEdge([4, 14]);
            if (at)
                spawn(at[0], at[1], DRIP, 0.014 * q, seconds);
            nextDrip = seconds + lerpIn([8, 20], random()) / q;
        }
        birds.step(dt, seconds);
        for (const t of birds.touches())
            spawn(t.x, t.y, TOUCH, 0.02 * Math.min(1.5, Math.max(0.2, t.strength)), seconds);
        for (let i = sources.length - 1; i >= 0; i--) {
            const s = sources[i];
            if (seconds - s.born > s.kind[2] * 4.6)
                sources.splice(i, 1);
        }
    };
    const render = () => {
        const seconds = lastSeconds;
        let count = 0;
        for (let i = 0; i < sources.length; i++) {
            const s = sources[i];
            const age = seconds - s.born;
            if (age < 0)
                continue;
            const o = count * 4;
            srcU[o] = s.x;
            srcU[o + 1] = s.z;
            srcU[o + 2] = age;
            srcU[o + 3] = s.amp;
            const k = s.kind;
            kindU[o] = k[0];
            kindU[o + 1] = k[1];
            kindU[o + 2] = k[2];
            kindU[o + 3] = k[3];
            count++;
        }
        const bc = birdContext();
        let inked = false;
        if (bc && waterVisible) {
            bc.setTransform(1, 0, 0, 1, 0, 0);
            if (birdsShown)
                bc.clearRect(0, 0, birdLayer.width, birdLayer.height);
            bc.setTransform(BIRD_LAYER_SCALE, 0, 0, BIRD_LAYER_SCALE, 0, 0);
            birdInk = false;
            birds.drawReflections(bc);
            inked = birdInk;
            if (inked)
                gl.texture("uBirds", birdLayer, true);
        }
        birdsShown = inked;
        const turn = windTurn(seconds);
        const gust = windGust(seconds);
        glUniforms.uCount = count;
        uCam[0] = horizonY;
        uCam[1] = focal;
        uCam[2] = centreX;
        uCam[3] = EYE;
        glUniforms.uShoreN = shoreCss.length;
        glUniforms.uTime = seconds;
        uDrift[0] = driftX;
        uDrift[1] = driftZ;
        uPhase[0] = (PAW_OMEGA[0] * seconds) % (2 * Math.PI);
        uPhase[1] = (PAW_OMEGA[1] * seconds) % (2 * Math.PI);
        uPhase[2] = (PAW_OMEGA[2] * seconds) % (2 * Math.PI);
        glUniforms.uSeed = seconds % 61;
        uWind[0] = Math.cos(turn);
        uWind[1] = Math.sin(turn);
        uWind[2] = 0.45 + 0.25 * gust;
        uWind[3] = debug.calm ? 0 : (dark ? 0.75 : 1) * (0.75 + 0.25 * gust);
        glUniforms.uPatch = 0.585 - 0.03 * gust;
        glUniforms.uTint = tint;
        glUniforms.uBirdsOn = inked ? 1 : 0;
        uDebug[0] = debug.still ? 1 : 0;
        uDebug[1] = debug.magenta ? 1 : 0;
        uDebug[2] = debug.paw ? 1 : 0;
        const out = waterVisible ? gl.render(glUniforms) : null;
        if (out)
            context.drawImage(out, gl.cropRect.x, gl.cropRect.y);
        else if (waterVisible)
            return;
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        birds.draw(context);
        context.setTransform(1, 0, 0, 1, 0, 0);
    };
    return {
        ready: gl.ready,
        resize(nextWidth, nextHeight, nextDpr) {
            width = nextWidth;
            height = nextHeight;
            dpr = nextDpr;
            gl.resize(width, height);
            frame = gl.frame;
            const bw = Math.max(1, context.canvas.width), bh = Math.max(1, context.canvas.height);
            const waterTopPx = Math.max(0, Math.floor((frame.y(450 / PHOTO_H) - 6) * dpr));
            waterVisible = waterTopPx < bh;
            if (waterVisible)
                gl.crop(0, waterTopPx, bw, bh - waterTopPx);
            else
                gl.crop(0, bh - 1, bw, 1);
            const toCss = (pts: readonly (readonly [
                number,
                number
            ])[]) => pts.map(([x, y]) => [frame.x(x / PHOTO_W), frame.y(y / PHOTO_H)] as [
                number,
                number
            ]);
            shoreCss = toCss(SHORE_PX);
            treeCss = toCss(TREE_TOP_PX);
            padsCss = PADS_PX.map(toCss);
            shoreUniform.fill(0);
            shoreCss.forEach(([x, y], i) => {
                if (i < 16) {
                    shoreUniform[i * 2] = x;
                    shoreUniform[i * 2 + 1] = y;
                }
            });
            horizonY = frame.y(HORIZON_V);
            focal = FOCAL * frame.scale;
            centreX = frame.x(0.5);
            buildMask();
            buildSkyMask();
            birdLayer.width = Math.max(1, Math.round(width * BIRD_LAYER_SCALE));
            birdLayer.height = Math.max(1, Math.round(height * BIRD_LAYER_SCALE));
            birdContext();
            gl.texture("uBirds", birdLayer, true);
            birds.resize(camera(), dpr);
            if (!seeded)
                seed();
        },
        rate: () => (birds.busy() ? BUSY_FPS : FPS),
        frame(dt, seconds) {
            lastSeconds = seconds;
            if (dt > 0) {
                const turn = windTurn(seconds), drift = (0.45 + 0.25 * windGust(seconds)) * dt;
                driftX = (driftX + Math.cos(turn) * drift) % PAW_WRAP;
                driftZ = (driftZ + Math.sin(turn) * drift) % PAW_WRAP;
                step(dt, seconds);
            }
            draw();
        },
        settle() {
            birds.settle?.();
        },
        mode(next) {
            dark = next;
            gl.mode(next);
            birds.mode(next);
        },
        dispose() {
            birds.dispose();
            gl.dispose();
            releaseCanvases(skyMask, skySmall, maskCanvas, birdLayer);
        },
    };
}

import { imageWidth, imageHeight, closeSceneImage, type SceneCanvas, type SceneContext, type SceneImage } from "./runtime.ts";
import { preparation, releaseCanvases, type Preparation } from "./preparation.ts";
import { clearFrame, loadImage, makeNoise, photoFrame, scenePhotoUrl, seededRandom, spriteCanvas, type LiveScene, type PhotoFrame } from "./kit.ts";
import { boxBlur, liftStars, makePhotoGl, photoPlanes, pushPull, subtractStars, type LiftedStar } from "./photo-gl.ts";
export const dprCap = 2;
const SKY_Y = [498, 498, 496, 496, 496, 498, 509, 510, 512, 513, 508, 508, 506, 506, 506, 506, 516, 516, 503, 502, 502, 502, 502, 502, 502, 502, 502, 499, 499, 496, 495, 491, 488, 488, 491, 490, 480, 480, 480, 484, 484, 484, 484, 484, 484, 489, 489, 487, 487, 487, 491, 487, 484, 482, 482, 482, 484, 485, 484, 478, 477, 477, 477, 479, 482, 482, 482, 483, 488, 495, 498, 504, 506, 510, 511, 514, 518, 520, 520, 522, 524, 527, 530, 537, 540, 543, 544, 544, 544, 546, 546, 547, 547, 547, 547, 545, 544, 544, 543, 539, 539, 539, 536, 536, 537, 537, 530, 529, 529, 527, 526, 524, 520, 519, 519, 519, 519, 521, 529, 532, 535, 530, 526, 526, 526, 526, 526, 527, 528, 528, 529, 530, 533, 535, 537, 543, 547, 547, 547, 547, 547, 550, 551, 553, 554, 557, 560, 565, 568, 574, 578, 582, 586, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 588, 588, 588, 575, 575, 575, 576, 588, 588, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 590, 589, 589, 589, 586, 586, 590, 590, 590, 589, 589, 589, 590, 590, 590, 590, 590, 590, 586, 581, 581, 581, 581, 581, 576, 570, 569, 568, 568, 563, 563, 563, 568, 560, 557, 557, 558, 559, 559, 571, 572, 572, 573, 574, 574, 574, 570, 570, 567, 552, 552, 561, 561, 549, 549, 550, 552, 555, 555, 556, 561, 567, 566, 560, 560, 553, 552, 549, 542, 539, 539, 544, 548, 543, 536, 536, 540, 533, 533, 533, 544, 544, 560, 577, 575, 575, 566, 559, 551, 548, 548, 547, 547, 547, 547, 547, 552, 553, 552, 549, 545, 540, 537, 532, 532, 532, 531, 531, 531, 534, 530, 525, 522, 517, 512, 509, 507, 504, 500, 494, 490, 489, 486, 486, 484, 482, 479, 477, 473, 469, 465, 461, 458, 453, 449, 445, 441, 439, 437, 435, 434, 434, 434, 434];
const skyAt = (x: number) => {
    const f = Math.min(SKY_Y.length - 1.001, Math.max(0, x / 4)), i = Math.floor(f);
    return SKY_Y[i] + (SKY_Y[i + 1] - SKY_Y[i]) * (f - i);
};
const FOOT = 25;
const DISP = 13.5;
const LOW = -0.2, SPAN = 1.2;
const WRAP = 289;
type Fog = {
    x: number;
    y: number;
    w: number;
    h: number;
    speed: number;
    off: number;
    near: number;
};
const FRAGMENT = `
uniform sampler2D uEmit;   // rgb: the aurora's emission, (E − LOW) / SPAN; a: height above the skyline / FOOT (0 on the land)
uniform vec2 uPhotoPx;
uniform float uAmp;        // 0 at t = 0, easing to 1 over the first seconds
uniform vec4 uPhase;       // fold x, fold y, ripple x, wave x (wrapped at ${WRAP})
uniform vec4 uPhase2;      // patches x, patches y, rays x, rays y
uniform vec4 uWave;        // travelling wave phase (rad, wrapped), its amplitude (× uDisp), -, -
uniform vec4 uSurge;       // a bright surge rolling along the arcs: centre x (photo px), half-width, strength, -
uniform vec4 uSurge2;      // a second one (they overlap now and then)
uniform float uDisp;
uniform float uForce;      // preview check: draw everywhere (alignment against the CSS photo)
uniform float uView;       // preview check: 1 = the emission alone, 2 = the photo without it

float hash(vec2 i) { i = mod(i, ${WRAP}.0); return fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453); }
// Smooth value noise in -1..1, periodic (${WRAP}) in both axes.
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 2.0 - 1.0;
}
vec4 emissionAt(vec2 P) {
  vec4 e = layerAt(uEmit, clamp(P / uPhotoPx, vec2(0.0), vec2(1.0)));
  return vec4(e.rgb * ${SPAN.toFixed(2)} + ${LOW.toFixed(2)}, e.a);
}

void main() {
  vec2 p = cssPos();
  vec2 uv = photoUv(p);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { emit(vec3(0.0), 0.0); return; }
  vec2 P = uv * uPhotoPx;
  vec4 here = emissionAt(P);
  if (uView > 0.5) {
    vec3 c = uView < 1.5 ? max(here.rgb, 0.0) * 1.5 : photoAt(uv) - here.rgb;
    emit(c, 1.0);
    return;
  }
  float sky = clamp(here.a * ${FOOT}.0, 0.0, 1.0);  // 1 from a pixel above the skyline, 0 on the land
  if (sky <= 0.0 && uForce < 0.5) { emit(vec3(0.0), 0.0); return; }
  float bpp = uFrame.z / uPhotoPx.x * uCanvasPx.x / uCss.x;  // backing px per photo px
  // Folds: a sideways shift coherent over long vertical spans (rays move as whole lines), varying along the arcs and
  // drifting along them; the lower edges wave up and down as the waves travel. Bounded by uDisp.
  float dx = 0.7 * vnoise(vec2(P.x / 260.0 + uPhase.x, P.y / 520.0 + uPhase.y))
           + 0.3 * vnoise(vec2(P.x / 95.0 - uPhase.z, P.y / 340.0 + 3.7));
  float dy = 0.4 * vnoise(vec2(P.x / 210.0 - uPhase.w, P.y / 420.0 + 7.3))
    // A wave train running along the bands (crests about 440 px apart, bent a little so they never look ruled).
    + uWave.y * sin(P.x / 70.0 - uWave.x + 1.6 * vnoise(vec2(P.x / 420.0, P.y / 300.0 + 5.1)));
  vec2 d = vec2(dx, dy) * uDisp * uAmp * smoothstep(0.0, 1.0, here.a);
  vec4 there = emissionAt(P - d);
  // Faint patches pulsing as they drift, the rays flickering (brightness running up them, ray-scale; faded out where
  // a ray is smaller than a pixel, so a thumbnail never aliases it), and the surges: a brightening that rolls along
  // the arcs over a few seconds, the way an aurora flares and dances.
  float patches = vnoise(vec2(P.x / 330.0 - uPhase2.x, P.y / 280.0 + uPhase2.y));
  float spots = max(0.0, vnoise(vec2(P.x / 180.0 + uPhase2.z * 0.05, P.y / 160.0 + 11.0 + uPhase2.y)));
  float rays = spots > 0.0 ? vnoise(vec2(P.x / 9.0 + uPhase2.z, P.y / 150.0 - uPhase2.w)) * spots * smoothstep(0.25, 0.6, bpp) : 0.0;
  float s1 = (P.x - uSurge.x) / uSurge.y, s2 = (P.x - uSurge2.x) / uSurge2.y;
  float surgeW = (uSurge.z > 0.0 && abs(s1) < 3.5 ? uSurge.z * exp(-s1 * s1) : 0.0)
               + (uSurge2.z > 0.0 && abs(s2) < 3.5 ? uSurge2.z * exp(-s2 * s2) : 0.0);
  float surge = surgeW > 0.0 ? surgeW * (0.75 + 0.25 * vnoise(vec2(P.x / 150.0, P.y / 90.0 + 2.9))) : 0.0;
  float g = max(0.0, 1.0 + uAmp * (0.52 * patches + 0.36 * rays + surge));
  vec3 delta = g * there.rgb * sky - here.rgb;
  float m = max(abs(delta.r), max(abs(delta.g), abs(delta.b)));
  if (m < 0.4 / 255.0 && uForce < 0.5) { emit(vec3(0.0), 0.0); return; }
  emit(washAt(photoAt(uv) + delta, p.y), 1.0);
}
`;
function fogSprite(rgb: readonly [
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
        const a = 0.12 + random() * 0.16;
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
function isRound(P: Float32Array[], w: number, h: number, st: LiftedStar) {
    const cx = Math.floor(st.x), cy = Math.floor(st.y);
    if (cx < 3 || cy < 3 || cx >= w - 3 || cy >= h - 3)
        return false;
    const lum = (i: number) => 0.3 * P[0][i] + 0.59 * P[1][i] + 0.11 * P[2][i];
    let bg = 0, c = 0;
    for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== 3)
                continue;
            bg += lum((cy + dy) * w + cx + dx);
            c++;
        }
    bg /= c;
    let s = 0, sx = 0, sy = 0;
    const e = new Float32Array(25);
    for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
            const v = Math.max(0, lum((cy + dy) * w + cx + dx) - bg);
            e[(dy + 2) * 5 + dx + 2] = v;
            s += v;
            sx += v * dx;
            sy += v * dy;
        }
    if (s <= 0)
        return false;
    const mx = sx / s, my = sy / s;
    let xx = 0, yy = 0, xy = 0;
    for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
            const v = e[(dy + 2) * 5 + dx + 2];
            xx += v * (dx - mx) ** 2;
            yy += v * (dy - my) ** 2;
            xy += v * (dx - mx) * (dy - my);
        }
    const tr = (xx + yy) / s, det = (xx * yy - xy * xy) / (s * s), disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    return (tr / 2 + disc) / Math.max(1e-6, tr / 2 - disc) < 4;
}
async function lineMean(job: Preparation, f: Float32Array, w: number, h: number, r: number, along: number, out: Float32Array) {
    const len = along === 1 ? w : h, lines = along === 1 ? h : w, step = along === 1 ? w : 1;
    for (let l = 0; l < lines; l++) {
        if (!(l % 8) && job.due())
            await job.checkpoint();
        const base = l * step;
        let s = 0;
        for (let k = -r; k <= r; k++)
            s += f[base + Math.min(len - 1, Math.max(0, k)) * along];
        for (let j = 0; j < len; j++) {
            out[base + j * along] = s / (2 * r + 1);
            s += f[base + Math.min(len - 1, j + r + 1) * along] - f[base + Math.max(0, j - r) * along];
        }
    }
}
async function curtainsIn(job: Preparation, Q: Float32Array[], allow: Float32Array, w: number, rows: number, night: boolean) {
    const n = w * rows;
    const sig = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        sig[i] = night ? 0.3 * Q[0][i] + 0.59 * Q[1][i] + 0.11 * Q[2][i] : Q[1][i] - 0.5 * (Q[0][i] + Q[2][i]);
    }
    const rowBase = new Float32Array(rows);
    const order: number[] = [];
    for (let y = 0; y < rows; y++) {
        if (!(y % 8) && job.due())
            await job.checkpoint();
        order.length = 0;
        for (let x = 0; x < w; x++)
            if (allow[y * w + x] > 0)
                order.push(sig[y * w + x]);
        if (!order.length) {
            rowBase[y] = y ? rowBase[y - 1] : 0;
            continue;
        }
        order.sort((a, b) => a - b);
        if (night) {
            let s = 0;
            const m = Math.max(1, Math.floor(order.length * 0.3));
            for (let i = 0; i < m; i++)
                s += order[i];
            rowBase[y] = s / m;
        }
        else
            rowBase[y] = order[order.length >> 1];
    }
    const tmp = new Float32Array(n);
    const over = new Float32Array(n);
    for (let y = 0; y < rows; y++)
        for (let x = 0; x < w; x++) {
            const i = y * w + x;
            over[i] = sig[i] - rowBase[y];
        }
    await boxBlur(job, over, w, rows, 2, tmp);
    const near = new Float32Array(n);
    for (let i = 0; i < n; i++)
        near[i] = over[i] > (night ? 0.022 : 0.025) ? 1 : 0;
    await boxBlur(job, near, w, rows, 8, tmp);
    return near;
}
async function withoutStars(job: Preparation, Pr: Float32Array[], w: number, rows: number, allow: Float32Array, threshold: number) {
    const { stars } = await liftStars(job, Pr, w, rows, allow, threshold, 16, 8);
    const kept = stars.filter(st => Math.max(st.r, st.g, st.b) > 0.25 || isRound(Pr, w, rows, st));
    return { Q: await subtractStars(job, Pr, kept, w, rows), stars, kept };
}
async function splitAurora(job: Preparation, image: SceneImage, dark: boolean, debug: AuroraDebug, guide: SceneImage | null = null) {
    const t0 = performance.now();
    const w = imageWidth(image), h = imageHeight(image);
    const P = await photoPlanes(job, image, w, h);
    if (!P)
        throw new Error("Aurora photo readback unavailable");
    const k = h / 887;
    const sky = new Float32Array(w);
    let low = 0;
    for (let x = 0; x < w; x++) {
        sky[x] = skyAt((x + 0.5) / k) * k;
        low = Math.max(low, sky[x]);
    }
    if (!dark) {
        const [r, g, b] = P, span = Math.round(45 * k);
        const step = (i: number, j: number) => Math.abs(r[i] - r[j]) + Math.abs(g[i] - g[j]) + Math.abs(b[i] - b[j]);
        for (let x = 0; x < w; x++) {
            const end = Math.floor(sky[x] - 3);
            for (let y = Math.max(2, end - span); y < end; y++) {
                const i = y * w + x;
                if (step(i + w, i - w) > 0.5 && step(i + 3 * w, i - 2 * w) > 0.35) {
                    sky[x] = y;
                    break;
                }
            }
        }
    }
    const rows = Math.min(h, Math.ceil(low) + 8), n = w * rows;
    const Pr = P.map(p => p.subarray(0, n));
    const allow = new Float32Array(n);
    for (let y = 0; y < rows; y++)
        for (let x = 0; x < w; x++)
            allow[y * w + x] = y + 0.5 < sky[x] - 3 ? 1 : 0;
    const { Q, stars, kept } = await withoutStars(job, Pr, w, rows, allow, dark ? 0.05 : 0.02);
    Pr.length = P.length = 0;
    const G = !dark && guide ? await photoPlanes(job, guide, w, h) : null;
    const near = G ? await curtainsIn(job, (await withoutStars(job, G.map(p => p.subarray(0, n)), w, rows, allow, 0.05)).Q, allow, w, rows, true)
        : await curtainsIn(job, Q, allow, w, rows, dark);
    if (G)
        G.length = 0;
    const tmp = new Float32Array(n);
    const known = new Float32Array(n);
    for (let i = 0; i < n; i++)
        known[i] = near[i] <= 0 && allow[i] > 0 ? 1 : 0;
    const plate = await pushPull(job, Q, known, w, rows);
    for (const p of plate)
        for (let pass = 0; pass < 3; pass++)
            await boxBlur(job, p, w, rows, 14, tmp);
    const D = Q.map((q, ch) => {
        const d = new Float32Array(n);
        for (let i = 0; i < n; i++)
            d[i] = q[i] - plate[ch][i];
        return d;
    });
    Q.length = plate.length = 0;
    const mh = new Float32Array(n), mv = new Float32Array(n), POINT = 0.006;
    for (const d of D) {
        await lineMean(job, d, w, rows, 4, 1, mh);
        await lineMean(job, d, w, rows, 4, w, mv);
        for (let i = 0; i < n; i++) {
            const top = Math.max(mh[i], mv[i]) + POINT, bottom = Math.min(mh[i], mv[i]) - POINT;
            d[i] = Math.min(top, Math.max(bottom, d[i]));
        }
    }
    const strength = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const dr = D[0][i], dg = D[1][i], db = D[2][i];
        strength[i] = G ? Math.max(0, 0.3 * dr + 0.59 * dg + 0.11 * db) * Math.min(1, near[i] * 3)
            : Math.max(0, dark ? 0.3 * dr + 0.59 * dg + 0.11 * db : dg - 0.5 * (dr + db));
    }
    await boxBlur(job, strength, w, rows, 3, tmp);
    const lo = dark ? 0.008 : 0.012, hi = dark ? 0.032 : 0.04;
    const data = new Uint8Array(w * h * 4);
    const enc = Math.round((-LOW / SPAN) * 255);
    for (let i = 0; i < w * h; i++) {
        data[i * 4] = enc;
        data[i * 4 + 1] = enc;
        data[i * 4 + 2] = enc;
        data[i * 4 + 3] = 0;
    }
    let peak = 0, dip = 0;
    for (let y = 0; y < rows; y++)
        for (let x = 0; x < w; x++) {
            if (!x && !(y % 8) && job.due())
                await job.checkpoint();
            const i = y * w + x, o = i * 4, yc = y + 0.5;
            data[o + 3] = Math.round(255 * Math.min(1, Math.max(0, (sky[x] - 0.5 - yc) / (FOOT * k))));
            const t = Math.min(1, Math.max(0, G ? (near[i] - 0.1) / 0.5 : (strength[i] - lo) / (hi - lo)));
            const mask = t * t * (3 - 2 * t)
                * Math.min(1, Math.max(0, (sky[x] - 2 - yc) / 4))
                * Math.min(1, Math.max(0, (575 * k - yc) / (55 * k)));
            if (mask <= 0)
                continue;
            for (let ch = 0; ch < 3; ch++) {
                const e = D[ch][i] * mask;
                peak = Math.max(peak, e);
                dip = Math.min(dip, e);
                data[o + ch] = Math.round(255 * Math.min(1, Math.max(0, (e - LOW) / SPAN)));
            }
        }
    debug.ms = performance.now() - t0;
    debug.stars = stars.length;
    debug.kept = kept.length;
    debug.peak = peak;
    debug.dip = dip;
    if (debug.view) {
        debug.keptList = kept;
        debug.rejList = stars.filter(st => !kept.includes(st));
    }
    return { data, w, h };
}
type AuroraDebug = {
    view?: number;
    force?: boolean;
    marks?: boolean;
    ms?: number;
    stars?: number;
    kept?: number;
    peak?: number;
    dip?: number;
    keptList?: LiftedStar[];
    rejList?: LiftedStar[];
};
export function buildScene(context: SceneContext): LiveScene & {
    ready: Promise<void>;
} {
    const random = seededRandom(1096110671);
    const noise = makeNoise(seededRandom(0xa0a0));
    const debug = (globalThis as {
        __auroraDebug?: AuroraDebug;
    }).__auroraDebug ?? {};
    let width = 0, height = 0, dpr = 1, dark = true;
    let frame: PhotoFrame = photoFrame(1, 1);
    let fog: SceneCanvas | null = null, fog2: SceneCanvas | null = null;
    let fogDark: boolean | null = null;
    const fogs: Fog[] = [];
    let lastSeconds = 0;
    let layer = false;
    let layerFrom = 0;
    const photoPx = new Float32Array([1774, 887]);
    const uPhase = new Float32Array(4);
    const uPhase2 = new Float32Array(4);
    const uWave = new Float32Array([0, 0.45, 0, 0]);
    const uSurge = new Float32Array(4);
    const uSurge2 = new Float32Array(4);
    const glUniforms = {
        uPhotoPx: photoPx, uAmp: 0, uDisp: DISP, uPhase, uPhase2, uWave, uSurge, uSurge2,
        uForce: 0, uView: 0,
    };
    type Surge = {
        born: number;
        life: number;
        x: number;
        speed: number;
        half: number;
        peak: number;
    };
    const surges: Surge[] = [];
    let nextSurge = 1.2;
    const writeSurge = (u: Surge | undefined, seconds: number, out: Float32Array) => {
        if (!u) {
            out[0] = 0;
            out[1] = 1;
            out[2] = 0;
            out[3] = 0;
            return;
        }
        const t = (seconds - u.born) / u.life;
        if (t <= 0 || t >= 1) {
            out[0] = 0;
            out[1] = 1;
            out[2] = 0;
            out[3] = 0;
            return;
        }
        const s = Math.sin(Math.PI * t);
        out[0] = u.x + u.speed * (seconds - u.born);
        out[1] = u.half;
        out[2] = u.peak * s * s;
        out[3] = 0;
    };
    let generation = 0;
    let guideLoad: AbortController | undefined;
    let layerDone = () => { };
    const layerReady = new Promise<void>((resolve) => { layerDone = resolve; });
    const prep = preparation(context.canvas);
    const take = (image: SceneImage, night: SceneImage | null) => {
        void prep.run(async (job) => {
            const split = await splitAurora(job, image, dark, debug, night);
            if (!split)
                return;
            job.check();
            gl.texture("uEmit", { width: split.w, height: split.h, data: split.data }, "mip");
            photoPx[0] = split.w;
            photoPx[1] = split.h;
            layer = true;
            layerFrom = lastSeconds;
            layerDone();
            if (width > 0)
                draw(lastSeconds, 0);
        }).finally(() => closeSceneImage(night));
    };
    const gl = makePhotoGl(context.canvas, "aurora", FRAGMENT, {
        onPhoto: (image) => {
            layer = false;
            const mine = ++generation;
            if (dark) {
                take(image, null);
                return;
            }
            guideLoad?.abort();
            guideLoad = new AbortController();
            void loadImage(scenePhotoUrl("aurora", true), guideLoad.signal).then((night) => {
                if (mine === generation && !dark && gl.photo === image) {
                    if (!night && typeof document === "undefined")
                        context.canvas.dispatchEvent(new Event("live-scene-failed"));
                    else
                        take(image, night);
                }
                else
                    closeSceneImage(night);
            });
        },
    });
    const buildSprites = () => {
        if (fog && fog2 && fogDark === dark)
            return;
        fogDark = dark;
        releaseCanvases(fog, fog2);
        fog = fogSprite(dark ? [92, 112, 124] : [178, 170, 208], 0x41);
        fog2 = fogSprite(dark ? [84, 104, 118] : [166, 160, 200], 0x83);
    };
    const seedLow = () => {
        fogs.length = 0;
        const area = width * height;
        const fogCount = Math.min(14, Math.max(6, Math.round(area / 120000)));
        const top = frame.y(0.68), bottom = Math.min(height, frame.y(0.97));
        for (let i = 0; i < fogCount; i++) {
            const near = random() ** 1.2;
            fogs.push({
                x: random() * width, y: top + (bottom - top) * near,
                w: (460 + random() * 520) * Math.max(0.55, frame.scale) * (0.7 + near * 0.8), h: (30 + random() * 30) * (0.7 + near),
                speed: -(3 + random() * 5) * (0.6 + near), off: random() * 90, near,
            });
        }
    };
    const drawAurora = (seconds: number) => {
        if (!layer)
            return;
        while (surges.length && (seconds - surges[0].born >= surges[0].life || surges[0].born > seconds))
            surges.shift();
        if (seconds >= nextSurge || nextSurge > seconds + 8) {
            const right = random() < 0.5, span = photoPx[0], k = photoPx[0] / 1774;
            const speed = (110 + random() * 120) * k * (right ? 1 : -1), life = 3 + random() * 2.5;
            surges.push({ born: seconds, life, speed, x: right ? span * (random() * 0.6 - 0.1) : span * (0.5 + random() * 0.6),
                half: (110 + random() * 90) * k, peak: 0.55 + random() * 0.3 });
            if (surges.length > 2)
                surges.shift();
            nextSurge = seconds + 3 + random() * 4;
        }
        const e = Math.min(1, Math.max(0, seconds - layerFrom) / 2.5);
        const amp = debug.force || debug.view ? 0 : e * e * (3 - 2 * e);
        if (amp <= 0 && !debug.force && !debug.view)
            return;
        const wrap = (v: number) => ((v % WRAP) + WRAP) % WRAP;
        glUniforms.uAmp = amp * (dark ? 1 : 0.8);
        glUniforms.uDisp = DISP * (photoPx[0] / 1774);
        uPhase[0] = wrap(seconds * 0.19);
        uPhase[1] = wrap(seconds * 0.06);
        uPhase[2] = wrap(seconds * 0.28);
        uPhase[3] = wrap(seconds * 0.17);
        uPhase2[0] = wrap(seconds * 0.16);
        uPhase2[1] = wrap(seconds * 0.12);
        uPhase2[2] = wrap(seconds * 0.34);
        uPhase2[3] = wrap(seconds * 1.4);
        uWave[0] = (seconds * 1.25) % (2 * Math.PI);
        writeSurge(surges[0], seconds, uSurge);
        writeSurge(surges[1], seconds, uSurge2);
        glUniforms.uForce = debug.force ? 1 : 0;
        glUniforms.uView = debug.view ?? 0;
        const out = gl.render(glUniforms);
        if (!out)
            return;
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.drawImage(out, gl.cropRect.x, gl.cropRect.y);
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = (seconds: number, dt: number) => {
        clearFrame(context, dpr);
        drawAurora(seconds);
        if (debug.marks) {
            context.lineWidth = 1;
            for (const [list, colour] of [[debug.keptList ?? [], "#ff3030"], [debug.rejList ?? [], "#30e0ff"]] as const) {
                context.strokeStyle = colour;
                for (const st of list) {
                    context.beginPath();
                    context.arc(frame.x(st.x / photoPx[0]), frame.y(st.y / photoPx[1]), 4, 0, 7);
                    context.stroke();
                }
            }
            context.fillStyle = "#fff";
            context.font = "14px system-ui";
            context.fillText(`stars ${debug.stars} kept ${debug.kept} peak ${debug.peak?.toFixed(3)} dip ${debug.dip?.toFixed(3)} split ${debug.ms?.toFixed(0)} ms`, 10, height - 12);
        }
        if (debug.force || debug.view)
            return;
        const fogIn = Math.min(1, Math.max(0, seconds - layerFrom) / 3);
        if (fog && fog2 && fogIn > 0) {
            for (let i = 0; i < fogs.length; i++) {
                const f = fogs[i];
                if (dt > 0) {
                    f.x += f.speed * (1 + 0.45 * noise(seconds * 0.07 + f.off)) * dt;
                    if (f.x + f.w / 2 < 0)
                        f.x = width + f.w / 2;
                }
                const breathe = 0.7 + 0.3 * noise(seconds * 0.09 + f.off * 2);
                context.globalAlpha = Math.min(1, breathe * (dark ? 0.26 : 0.32) * (0.6 + 0.4 * f.near) * fogIn);
                context.drawImage(i % 2 ? fog : fog2, f.x - f.w / 2, f.y - f.h / 2 + 3 * noise(seconds * 0.05 + f.off), f.w, f.h);
            }
        }
        context.globalAlpha = 1;
    };
    return {
        ready: gl.ready.then(() => gl.ok() ? layerReady : undefined),
        mode(next) {
            const flip = next !== dark;
            dark = next;
            if (flip) {
                generation++;
                guideLoad?.abort();
                prep.cancel();
                layer = false;
            }
            gl.mode(next);
            if (width && flip)
                buildSprites();
        },
        resize(w, h, ratio, first) {
            const ow = width, oh = height;
            width = w;
            height = h;
            dpr = ratio;
            gl.resize(w, h);
            frame = gl.frame;
            if (!debug.force && !debug.view) {
                const bw = Math.max(1, context.canvas.width), bh = Math.max(1, context.canvas.height);
                const skyBottomPx = Math.max(1, Math.min(bh, Math.ceil(frame.y(596 / 887) * ratio)));
                if (skyBottomPx < bh)
                    gl.crop(0, 0, bw, skyBottomPx);
            }
            buildSprites();
            if (first || !ow)
                seedLow();
            else
                for (const f of fogs) {
                    f.x *= w / ow;
                    f.y *= h / oh;
                }
        },
        rate: () => 24,
        frame(dt, seconds) {
            lastSeconds = seconds;
            draw(seconds, dt);
        },
        dispose() { generation++; guideLoad?.abort(); prep.cancel(); gl.dispose(); releaseCanvases(fog, fog2); layerDone(); },
    };
}

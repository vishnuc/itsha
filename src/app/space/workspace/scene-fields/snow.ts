import { snowBatch } from "./snow-batch.ts";
import { releaseCanvases } from "./preparation.ts";
import { lerp, seededRandom, smoothstep, sceneCanvas, sceneContext, type LiveScene, type SceneCanvas, type SceneContext } from "./runtime.ts";
type Depth = {
    share: number;
    radius: readonly [
        number,
        number
    ];
    speed: readonly [
        number,
        number
    ];
    alpha: readonly [
        number,
        number
    ];
    sway: readonly [
        number,
        number
    ];
    rate: readonly [
        number,
        number
    ];
    soft: number;
    wind: number;
    shimmer: number;
    flutter: readonly [
        number,
        number
    ];
};
type Flake = {
    depth: number;
    x: number;
    y: number;
    radius: number;
    speed: number;
    alpha: number;
    sway: number;
    rate: number;
    phase: number;
    tumbleRate: number;
    tumblePhase: number;
    shimmerRate: number;
    shimmerPhase: number;
    flutter: number;
    flutterRate: number;
    flutterPhase: number;
    aspect: number;
    turn: number;
    vx: number;
    vy: number;
};
type Gust = {
    start: number;
    duration: number;
    strength: number;
};
const DEPTHS: readonly Depth[] = [
    { share: 0.30, radius: [0.42, 0.72], speed: [9, 19], alpha: [0.10, 0.24], sway: [1, 3],
        rate: [0.4, 0.9], soft: 1.0, wind: 0.22, shimmer: 0.0, flutter: [0.2, 0.5] },
    { share: 0.36, radius: [0.55, 1.15], speed: [16, 34], alpha: [0.30, 0.58], sway: [2, 6],
        rate: [0.5, 1.1], soft: 1.0, wind: 0.35, shimmer: 0.04, flutter: [0.4, 1.0] },
    { share: 0.23, radius: [1.15, 2.0], speed: [36, 66], alpha: [0.58, 0.92], sway: [5, 14],
        rate: [0.45, 0.95], soft: 1.05, wind: 0.70, shimmer: 0.07, flutter: [0.8, 2.0] },
    { share: 0.09, radius: [1.9, 2.9], speed: [72, 118], alpha: [0.50, 0.84], sway: [10, 22],
        rate: [0.40, 0.80], soft: 1.5, wind: 1.0, shimmer: 0.07, flutter: [1.4, 3.0] },
    { share: 0.02, radius: [3.6, 5.5], speed: [125, 185], alpha: [0.05, 0.10], sway: [14, 30],
        rate: [0.35, 0.7], soft: 2.2, wind: 1.3, shimmer: 0.0, flutter: [1.5, 3.0] }
];
const PIXELS_PER_FLAKE = 3300;
const MIN_FLAKES = 160;
const MAX_FLAKES = 1250;
const FPS = 24;
const SHUTTER = 0.5 / FPS;
const SPRITE_SIZE = 48;
const FLAKE_COLOR: readonly [
    number,
    number,
    number
] = [246, 250, 255];
const LENS_DEPTH = DEPTHS.length - 1;
const MOON = { x: 291.5, y: 95.7, halo: 115 };
const SUN = { x: 275, y: 180, halo: 165 };
const MOON_GLINT = 1.1;
const SUN_GLINT = 0.45;
const FLAKE_EDGE: readonly [
    number,
    number,
    number
] = [92, 108, 134];
function makeSprite(depth: Depth, dpr: number, dark: boolean): SceneCanvas | null {
    const size = Math.round(SPRITE_SIZE * Math.min(2, dpr));
    const canvas = sceneCanvas();
    canvas.width = size;
    canvas.height = size;
    const context = sceneContext(canvas, { colorSpace: "srgb" });
    if (!context)
        return null;
    const image = context.createImageData(size, size);
    const data = image.data;
    const centre = (size - 1) / 2;
    const core = size / (2 * (1 + depth.soft));
    const [r, g, b] = FLAKE_COLOR;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const d = Math.hypot(x - centre, y - centre) / core;
            const alpha = Math.exp(-d * d * 1.7) * (1 - smoothstep(0.72, 1, Math.hypot(x - centre, y - centre) / centre));
            const i = (y * size + x) * 4;
            const edge = dark ? 0 : 0.4 + 0.6 * smoothstep(0, 0.75, d);
            data[i] = r + (FLAKE_EDGE[0] - r) * edge;
            data[i + 1] = g + (FLAKE_EDGE[1] - g) * edge;
            data[i + 2] = b + (FLAKE_EDGE[2] - b) * edge;
            data[i + 3] = Math.round(Math.min(1, Math.max(0, alpha) * (dark ? 1 : 1.5 + 0.8 * edge)) * 255);
        }
    }
    context.putImageData(image, 0, 0);
    return canvas;
}
export function buildScene(context: SceneContext): LiveScene {
    return buildSnow(context);
}
export function buildGpuScene(gl: WebGL2RenderingContext): LiveScene {
    return buildSnow(null, snowBatch(gl, MAX_FLAKES));
}
function buildSnow(context: SceneContext | null, batch?: ReturnType<typeof snowBatch>): LiveScene {
    const random = seededRandom(0x534e4f57);
    let width = 0;
    let height = 0;
    let dpr = 1;
    let sprites: (SceneCanvas | null)[] = [];
    let dark = true;
    const flakes: Flake[] = [];
    let moonX = 0;
    let moonY = 0;
    let moonHalo = 1;
    let gust: Gust | null = null;
    let nextGustAt = 12 + random() * 12;
    const pickDepth = () => {
        const roll = random();
        let acc = 0;
        for (let i = 0; i < DEPTHS.length; i++) {
            acc += DEPTHS[i].share;
            if (roll < acc)
                return i;
        }
        return 0;
    };
    const margin = () => Math.max(80, height * 0.15);
    const makeFlake = (depthIndex: number, inView: boolean): Flake => {
        const depth = DEPTHS[depthIndex];
        const radius = lerp(depth.radius, random());
        const m = margin();
        return {
            depth: depthIndex,
            x: -m + random() * (width + 2 * m),
            y: inView ? random() * height : -radius * 4 - random() * 40,
            radius,
            speed: lerp(depth.speed, random()),
            alpha: lerp(depth.alpha, random()),
            sway: lerp(depth.sway, random()),
            rate: lerp(depth.rate, random()),
            phase: random() * Math.PI * 2,
            tumbleRate: 0.3 + random() * 0.8,
            tumblePhase: random() * Math.PI * 2,
            shimmerRate: 0.5 + random() * 1.1,
            shimmerPhase: random() * Math.PI * 2,
            flutter: lerp(depth.flutter, random()),
            flutterRate: 1.2 + random() * 1.4,
            flutterPhase: random() * Math.PI * 2,
            aspect: 0.58 + random() * 0.38,
            turn: (random() - 0.5) * 0.7,
            vx: 0,
            vy: 0,
        };
    };
    const respawn = (flake: Flake) => {
        const depth = DEPTHS[flake.depth];
        const m = margin();
        flake.radius = lerp(depth.radius, random());
        flake.speed = lerp(depth.speed, random());
        flake.alpha = lerp(depth.alpha, random());
        flake.sway = lerp(depth.sway, random());
        flake.x = -m + random() * (width + 2 * m);
        flake.y = -flake.radius * 4 - random() * 40;
    };
    const wind = (seconds: number) => {
        if (!gust && seconds >= nextGustAt) {
            gust = { start: seconds, duration: 7 + random() * 6, strength: 8 + random() * 14 };
        }
        let envelope = 0;
        if (gust) {
            const progress = (seconds - gust.start) / gust.duration;
            if (progress >= 1) {
                gust = null;
                nextGustAt = seconds + 18 + random() * 24;
            }
            else {
                envelope = Math.sin(progress * Math.PI) ** 2;
            }
        }
        const base = 10 + 8 * Math.sin(seconds * 0.05 + 0.4) + 4 * Math.sin(seconds * 0.023 + 2.0);
        return base + (gust ? gust.strength * envelope : 0);
    };
    const placeLight = () => {
        const light = dark ? MOON : SUN;
        const cover = Math.max(width / 1774, height / 887);
        moonX = (width - 1774 * cover) / 2 + light.x * cover;
        moonY = (height - 887 * cover) / 2 + light.y * cover;
        moonHalo = light.halo * cover;
    };
    const refreshSprites = () => {
        releaseCanvases(sprites);
        sprites = DEPTHS.map(depth => makeSprite(depth, dpr, dark));
        batch?.sprites(sprites);
    };
    return {
        mode(next) {
            if (dark === next)
                return;
            dark = next;
            if (width === 0 || height === 0)
                return;
            refreshSprites();
            placeLight();
        },
        dispose() { releaseCanvases(sprites); batch?.dispose(); },
        resize(w, h, ratio, first) {
            const oldWidth = width;
            const oldHeight = height;
            width = w;
            height = h;
            const rebuild = !sprites.length || ratio !== dpr;
            dpr = ratio;
            if (rebuild)
                refreshSprites();
            if (context) {
                context.imageSmoothingEnabled = true;
                context.imageSmoothingQuality = "low";
            }
            placeLight();
            const target = Math.min(MAX_FLAKES, Math.max(MIN_FLAKES, Math.round((width * height) / PIXELS_PER_FLAKE)));
            if (!first && oldWidth > 0 && oldHeight > 0) {
                const sx = width / oldWidth;
                const sy = height / oldHeight;
                for (const flake of flakes) {
                    flake.x *= sx;
                    flake.y *= sy;
                }
            }
            if (flakes.length > target) {
                const kept = Array.from({ length: target }, (_, i) => flakes[Math.floor(i * flakes.length / target)]);
                flakes.splice(0, flakes.length, ...kept);
            }
            while (flakes.length < target)
                flakes.push(makeFlake(pickDepth(), first));
            flakes.sort((a, b) => a.depth - b.depth);
        },
        rate: () => FPS,
        frame(dt, seconds) {
            const m = margin();
            const span = width + 2 * m;
            const gustWind = wind(seconds);
            if (dt > 0) {
                for (const flake of flakes) {
                    const depth = DEPTHS[flake.depth];
                    const tumble = 1 + 0.12 * Math.sin(seconds * flake.tumbleRate + flake.tumblePhase);
                    const rock = flake.sway * flake.rate * Math.cos(seconds * flake.rate + flake.phase)
                        + flake.flutter * flake.flutterRate * Math.cos(seconds * flake.flutterRate + flake.flutterPhase);
                    const eddy = Math.sin(flake.y * 0.008 + seconds * 0.22)
                        * Math.cos(flake.x * 0.004 - seconds * 0.12) * 12 * depth.wind;
                    flake.vy = flake.speed * tumble;
                    flake.vx = gustWind * depth.wind + rock + eddy;
                    flake.y += flake.vy * dt;
                    flake.x += flake.vx * dt;
                    if (flake.y - flake.radius * 3 > height)
                        respawn(flake);
                    else if (flake.x > width + m)
                        flake.x -= span;
                    else if (flake.x < -m)
                        flake.x += span;
                }
            }
            if (batch)
                batch.begin();
            else if (context) {
                context.setTransform(1, 0, 0, 1, 0, 0);
                context.clearRect(0, 0, context.canvas.width, context.canvas.height);
                context.globalCompositeOperation = "source-over";
            }
            for (const flake of flakes) {
                const sprite = sprites[flake.depth];
                if (!sprite)
                    continue;
                const edgeDistance = Math.min(flake.x, width - flake.x, height - flake.y);
                if (edgeDistance <= 0 || flake.y < -flake.radius * 8 - 12)
                    continue;
                const depth = DEPTHS[flake.depth];
                const shimmer = depth.shimmer === 0 ? 1
                    : 1 - depth.shimmer + depth.shimmer * Math.sin(seconds * flake.shimmerRate + flake.shimmerPhase);
                const box = flake.radius * 2 * (1 + depth.soft);
                const turn = seconds * flake.tumbleRate + flake.tumblePhase;
                const aspect = flake.depth === LENS_DEPTH ? 1 : flake.aspect + (1 - flake.aspect) * Math.abs(Math.cos(turn));
                const angle = flake.phase + Math.sin(turn * 0.7) * flake.turn;
                const c = Math.cos(angle);
                const s = Math.sin(angle);
                const speed = Math.hypot(flake.vx, flake.vy);
                const stretch = speed > 0 ? (speed * SHUTTER) / box : 0;
                const ux = speed > 0 ? flake.vx / speed : 0;
                const uy = speed > 0 ? flake.vy / speed : 1;
                const sxx = 1 + stretch * ux * ux;
                const sxy = stretch * ux * uy;
                const syy = 1 + stretch * uy * uy;
                const moonlight = 0.76 + 0.24 * Math.exp(-((flake.x / width - 0.22) ** 2 / 0.16 + (flake.y / height - 0.28) ** 2 / 0.5));
                const edge = smoothstep(0, 18, edgeDistance);
                const mx = (flake.x - moonX) / moonHalo;
                const my = (flake.y - moonY) / moonHalo;
                const glint = 1 + (dark ? MOON_GLINT : SUN_GLINT) * Math.exp(-(mx * mx + my * my));
                const alpha = Math.min(1, (flake.alpha * shimmer * moonlight * glint * edge) / Math.sqrt(1 + stretch));
                const a = (sxx * c + sxy * s) * dpr, b = (sxy * c + syy * s) * dpr;
                const cc = (-sxx * s + sxy * c) * dpr, d = (-sxy * s + syy * c) * dpr;
                if (batch)
                    batch.flake(flake.depth, alpha, a, b, cc, d, flake.x * dpr, flake.y * dpr, box, box * aspect);
                else if (context) {
                    context.globalAlpha = alpha;
                    context.setTransform(a, b, cc, d, flake.x * dpr, flake.y * dpr);
                    context.drawImage(sprite, -box / 2, -box * aspect / 2, box, box * aspect);
                }
            }
            batch?.end();
            if (context)
                context.globalAlpha = 1;
        },
    };
}

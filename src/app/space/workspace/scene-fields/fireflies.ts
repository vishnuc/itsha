import { type SceneCanvas, type SceneContext } from "./runtime.ts";
import { releaseCanvases } from "./preparation.ts";
import { bokehSprite, clamp01, clearFrame, edgeFade, glowSprite, lerp, makeNoise, mixRgb, photoFrame, seededRandom, smoothstep, spriteCanvas, type LiveScene, type PhotoFrame } from "./kit.ts";
const FPS = 24;
const PIXELS_PER_FLY = 15000;
const MIN_FLIES = 40;
const MAX_FLIES = 90;
const FLY_RGB: readonly [
    number,
    number,
    number
] = [226, 236, 128];
const MIST_RGB: readonly [
    number,
    number,
    number
] = [150, 170, 190];
const GRASS_V = 0.53;
const SKY_U: readonly [
    number,
    number
] = [0.24, 0.76];
const SKY_V: readonly [
    number,
    number
] = [0.03, 0.34];
const TREES_LEFT_U = 0.23;
const TREES_RIGHT_U = 0.76;
const STARS = 20;
const DUSK_TREE_SHARE = 0.85;
const DUSK_GRASS_SHARE = 0.75;
const DUSK_GRASS_Z = 0.25;
const GLOW = { u: 0.52, v: 0.4 };
const GLOW_RGB: readonly [
    number,
    number,
    number
] = [255, 204, 160];
const PIXELS_PER_MOTE = 18000;
const MIN_MOTES = 20;
const MAX_MOTES = 70;
type Fly = {
    x: number;
    y: number;
    z: number;
    home: number;
    speed: number;
    dusk: boolean;
    wx: number;
    wy: number;
    blink: number;
    blinkRate: number;
    strength: number;
};
type Star = {
    u: number;
    v: number;
    size: number;
    alpha: number;
    rate: number;
    off: number;
};
type Mote = {
    x: number;
    y: number;
    z: number;
    ox: number;
    oy: number;
    tw: number;
    to: number;
    alpha: number;
};
function softGlow(radius: number, rgb: readonly [
    number,
    number,
    number
], dpr: number) {
    const size = radius * 2;
    const { canvas, context } = spriteCanvas(size, size, dpr);
    if (!context)
        return canvas;
    const gradient = context.createRadialGradient(radius, radius, 0, radius, radius, radius);
    const floor = Math.exp(-5);
    for (let i = 0; i <= 16; i++) {
        const r = i / 16;
        gradient.addColorStop(r, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${((Math.exp(-5 * r * r) - floor) / (1 - floor)).toFixed(4)})`);
    }
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    return canvas;
}
export function buildScene(context: SceneContext): LiveScene {
    const random = seededRandom(0x46495245);
    const noise = makeNoise(random);
    let width = 0, height = 0, dpr = 1, dark = true;
    let frame: PhotoFrame = photoFrame(1, 1);
    const flies: Fly[] = [];
    const stars: Star[] = [];
    const motes: Mote[] = [];
    let point: SceneCanvas | null = null;
    let glow: SceneCanvas | null = null;
    let farPoint: SceneCanvas | null = null;
    let flyBokeh: SceneCanvas | null = null;
    let star: SceneCanvas | null = null;
    let mote: SceneCanvas | null = null;
    let spritesDpr = 0;
    const margin = () => Math.max(60, height * 0.1);
    const grassTop = () => Math.max(0, frame.y(GRASS_V));
    for (let i = 0; i < STARS; i++) {
        stars.push({ u: lerp(SKY_U, random()), v: lerp(SKY_V, random() ** 1.3), size: 2.5 + random() * 3, alpha: 0.2 + random() * 0.4, rate: 0.3 + random() * 0.8, off: random() * 90 });
    }
    const placeFly = (fly: Fly) => {
        const top = grassTop();
        const roll = random();
        const tree = roll < 0.16;
        if (tree) {
            const left = random() < 0.5;
            const x = frame.x(left ? TREES_LEFT_U * (0.1 + 0.9 * random()) : 1 - (1 - TREES_RIGHT_U) * (0.1 + 0.9 * random()));
            fly.x = x > 0 && x < width ? x : random() * width;
            fly.home = frame.y(0.38 + 0.15 * random());
        }
        else {
            fly.x = -margin() + random() * (width + 2 * margin());
            fly.home = roll < 0.28 ? top - height * 0.14 * random() : top + (height - top) * (0.04 + 0.94 * random() ** 0.9);
        }
        fly.z = clamp01(clamp01((fly.home - top) / Math.max(1, height - top)) * 0.85 + random() * 0.15);
        if (tree)
            fly.z = 0.3 + 0.35 * random();
        fly.dusk = tree ? random() < DUSK_TREE_SHARE : fly.z > DUSK_GRASS_Z && random() < DUSK_GRASS_SHARE;
        fly.y = fly.home;
    };
    const makeFly = (): Fly => {
        const fly: Fly = { x: 0, y: 0, z: 0, home: 0, speed: 0, dusk: false, wx: random() * 90, wy: random() * 90, blink: random() * 90, blinkRate: 0.35 + random() * 0.5, strength: 0.6 + random() * 0.4 };
        placeFly(fly);
        fly.speed = (8 + 26 * fly.z) * (0.7 + random() * 0.6);
        return fly;
    };
    const makeMote = (): Mote => ({
        x: random() * width, y: frame.y(0.3 + 0.2 * random()), z: random(), ox: random() * 90, oy: random() * 90,
        tw: 0.3 + random() * 0.7, to: random() * 90, alpha: 0.6 + random() * 0.4,
    });
    const sprites = () => {
        if (point && spritesDpr === dpr)
            return;
        spritesDpr = dpr;
        releaseCanvases(point, glow, farPoint, flyBokeh, star, mote);
        point = glowSprite(5, [250, 252, 215], dpr, 0.3);
        glow = softGlow(26, FLY_RGB, dpr);
        farPoint = glowSprite(4, mixRgb(FLY_RGB, MIST_RGB, 0.35), dpr, 0.25);
        flyBokeh = bokehSprite(24, FLY_RGB, dpr, 0.12);
        star = glowSprite(3, [222, 230, 250], dpr, 0.2);
        mote = softGlow(4, GLOW_RGB, dpr);
    };
    const fill = () => {
        const area = width * height;
        const count = (per: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(area / per)));
        const nf = count(PIXELS_PER_FLY, MIN_FLIES, MAX_FLIES);
        if (flies.length > nf)
            flies.length = nf;
        while (flies.length < nf)
            flies.push(makeFly());
        flies.sort((a, b) => a.z - b.z);
        const nm = count(PIXELS_PER_MOTE, MIN_MOTES, MAX_MOTES);
        if (motes.length > nm)
            motes.length = nm;
        while (motes.length < nm)
            motes.push(makeMote());
    };
    const calm = (x: number, y: number) => {
        const dx = x / width - 0.5, dy = y / height - 0.38;
        return 1 - 0.4 * Math.exp(-(dx * dx / 0.045 + dy * dy / 0.06));
    };
    const drawFlies = (seconds: number) => {
        if (!point || !glow || !farPoint || !flyBokeh)
            return;
        const k = 1;
        for (const fly of flies) {
            if (!dark && !fly.dusk)
                continue;
            const b = smoothstep(-0.05, 0.5, noise(seconds * fly.blinkRate + fly.blink));
            if (b <= 0.01)
                continue;
            const a = b * Math.sqrt(b) * fly.strength * edgeFade(fly.x, fly.y, width, height, 30) * calm(fly.x, fly.y) * k;
            const z = fly.z;
            if (z > 0.86) {
                const r = 18 + 70 * (z - 0.86);
                context.globalAlpha = Math.min(1, a * 0.3);
                context.drawImage(flyBokeh, fly.x - r, fly.y - r, r * 2, r * 2);
                continue;
            }
            if (z < 0.22) {
                const s = 3 + 4 * z;
                context.globalAlpha = Math.min(1, a * 0.7);
                context.drawImage(farPoint, fly.x - s / 2, fly.y - s / 2, s, s);
                continue;
            }
            const halo = (18 + 46 * z) * (dark ? 1 : 0.9);
            context.globalAlpha = Math.min(1, a * (dark ? 0.5 : 0.7));
            context.drawImage(glow, fly.x - halo / 2, fly.y - halo / 2, halo, halo);
            const core = (3.5 + 5 * z) * (dark ? 1 : 1.4);
            context.globalAlpha = Math.min(1, a * (dark ? 0.95 : 1));
            context.drawImage(point, fly.x - core / 2, fly.y - core / 2, core, core);
        }
    };
    const draw = (seconds: number) => {
        context.globalCompositeOperation = "lighter";
        if (dark && star) {
            for (const s of stars) {
                const x = frame.x(s.u), y = frame.y(s.v);
                if (x < 0 || x > width || y < 0 || y > height)
                    continue;
                const tw = 0.6 + 0.4 * noise(seconds * s.rate + s.off);
                context.globalAlpha = s.alpha * tw * tw * edgeFade(x, y, width, height);
                context.drawImage(star, x - s.size / 2, y - s.size / 2, s.size, s.size);
            }
        }
        if (!dark && mote) {
            const gx = frame.x(GLOW.u), gy = frame.y(GLOW.v), reach = frame.height * 0.42;
            for (const m of motes) {
                const dx = (m.x - gx) / (reach * 1.6), dy = (m.y - gy) / reach;
                const lit = 1.1 * Math.exp(-(dx * dx + dy * dy));
                if (lit < 0.03)
                    continue;
                const g = clamp01(0.5 + 0.5 * noise(seconds * m.tw + m.to));
                const size = 3 + 6 * m.z;
                context.globalAlpha = Math.min(1, m.alpha * lit * (0.3 + 0.7 * g * g) * edgeFade(m.x, m.y, width, height) * calm(m.x, m.y));
                context.drawImage(mote, m.x - size / 2, m.y - size / 2, size, size);
            }
        }
        drawFlies(seconds);
        context.globalAlpha = 1;
        context.globalCompositeOperation = "source-over";
    };
    return {
        dispose() { releaseCanvases(point, glow, farPoint, flyBokeh, star, mote); },
        mode(next) { dark = next; },
        resize(w, h, ratio, first) {
            const ow = width, oh = height;
            width = w;
            height = h;
            dpr = ratio;
            frame = photoFrame(w, h);
            sprites();
            if (!first && ow > 0 && oh > 0) {
                const sx = w / ow, sy = h / oh;
                for (const f of flies) {
                    f.x *= sx;
                    f.y *= sy;
                    f.home *= sy;
                }
                for (const m of motes) {
                    m.x *= sx;
                    m.y *= sy;
                }
            }
            fill();
        },
        rate: () => FPS,
        frame(dt, seconds) {
            if (dt > 0) {
                const m = margin();
                const span = width + 2 * m;
                for (const fly of flies) {
                    const vx = fly.speed * noise(seconds * 0.22 + fly.wx);
                    const vy = fly.speed * 0.55 * noise(seconds * 0.27 + fly.wy) + (fly.home - fly.y) * 0.08;
                    fly.x += vx * dt;
                    fly.y += vy * dt;
                    if (fly.x > width + m)
                        fly.x -= span;
                    else if (fly.x < -m)
                        fly.x += span;
                }
                if (!dark) {
                    const top = frame.y(0.28), bottom = frame.y(0.52);
                    for (const mt of motes) {
                        const s = 3 + 7 * mt.z;
                        mt.x += (s * noise(seconds * 0.15 + mt.ox) + 3 + 4 * mt.z) * dt;
                        mt.y += s * 0.6 * noise(seconds * 0.17 + mt.oy) * dt;
                        if (mt.x > width + 10)
                            mt.x -= width + 20;
                        else if (mt.x < -10)
                            mt.x += width + 20;
                        if (mt.y < top)
                            mt.y += bottom - top;
                        else if (mt.y > bottom)
                            mt.y -= bottom - top;
                    }
                }
            }
            clearFrame(context, dpr);
            draw(seconds);
        },
    };
}

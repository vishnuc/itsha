import { type SceneCanvas, type SceneContext } from "./runtime.ts";
import { releaseCanvases } from "./preparation.ts";
import { bokehSprite, clearFrame, drawBlurred, drawTurned, edgeFade, lerp, makeNoise, makeWind, mixRgb, photoFrame, seededRandom, smoothstep, spriteCanvas, type LiveScene, type PhotoFrame } from "./kit.ts";
type Rgb = readonly [
    number,
    number,
    number
];
type Depth = {
    share: number;
    size: readonly [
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
    wind: number;
    floor: readonly [
        number,
        number
    ];
    look: number;
    haze: number;
};
const DEPTHS: readonly Depth[] = [
    { share: 0.36, size: [4.5, 7], speed: [10, 18], alpha: [0.35, 0.55], sway: [4, 9], wind: 0.35, floor: [0.76, 0.95], look: 0, haze: 0.4 },
    { share: 0.38, size: [8, 12.5], speed: [18, 32], alpha: [0.7, 0.88], sway: [9, 20], wind: 0.65, floor: [0.9, 1.15], look: 1, haze: 0.1 },
    { share: 0.21, size: [14, 21], speed: [34, 56], alpha: [0.72, 0.9], sway: [16, 30], wind: 1, floor: [2, 2], look: 2, haze: 0 },
    { share: 0.05, size: [34, 54], speed: [56, 84], alpha: [0.1, 0.2], sway: [22, 40], wind: 1.3, floor: [2, 2], look: 3, haze: 0 }
];
const PIXELS_PER_PETAL = 5200, MIN_PETALS = 60, MAX_PETALS = 360, FLURRY = 26, FPS = 24;
const LANTERNS: readonly (readonly [
    number,
    number
])[] = [[0.175, 0.766], [0.662, 0.799], [0.454, 0.741], [0.219, 0.715], [0.276, 0.694], [0.327, 0.61]];
const DAY_TIP: Rgb = [255, 233, 232], DAY_BASE: Rgb = [222, 150, 166], DAY_SKY: Rgb = [228, 240, 252];
const NIGHT_LIT_TIP: Rgb = [240, 178, 148], NIGHT_LIT_BASE: Rgb = [196, 112, 104];
const NIGHT_DIM_TIP: Rgb = [92, 70, 92], NIGHT_DIM_BASE: Rgb = [62, 44, 64], NIGHT_SKY: Rgb = [30, 44, 74];
const TONES = 4;
type Petal = {
    depth: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    speed: number;
    alpha: number;
    sway: number;
    swayRate: number;
    off: number;
    flip: number;
    flipRate: number;
    spin: number;
    spinRate: number;
    aspect: number;
    floor: number;
    age: number;
    active: boolean;
};
const rgb = (c: Rgb, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
function petalPath() {
    const p = new Path2D();
    p.moveTo(32, 60);
    p.bezierCurveTo(14, 52, 7, 24, 15, 9);
    p.quadraticCurveTo(22, 2, 29, 8);
    p.quadraticCurveTo(32, 12, 35, 8);
    p.quadraticCurveTo(42, 2, 49, 9);
    p.bezierCurveTo(57, 24, 50, 52, 32, 60);
    return p;
}
function petalSprite(tip: Rgb, base: Rgb, alpha: number, soften: number, dpr: number) {
    const ratio = Math.min(2, dpr);
    const crisp = spriteCanvas(64, 64, ratio);
    const c = crisp.context;
    if (!c)
        return crisp.canvas;
    const path = petalPath();
    const gradient = c.createRadialGradient(32, 62, 2, 32, 40, 52);
    gradient.addColorStop(0, rgb(base, alpha));
    gradient.addColorStop(0.45, rgb(mixRgb(base, tip, 0.65), alpha * 0.82));
    gradient.addColorStop(1, rgb(tip, alpha * 0.72));
    c.fillStyle = gradient;
    c.fill(path);
    c.save();
    c.clip(path);
    c.strokeStyle = rgb(mixRgb(base, tip, 0.4), alpha * 0.22);
    c.lineWidth = 3;
    c.stroke(path);
    c.strokeStyle = rgb(base, alpha * 0.14);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(32, 58);
    c.quadraticCurveTo(31, 36, 32, 16);
    c.stroke();
    c.restore();
    const small = spriteCanvas(12, 12, 1);
    small.context?.drawImage(crisp.canvas, 0, 0, 12, 12);
    const out = spriteCanvas(64, 64, ratio);
    const o = out.context;
    if (!o)
        return crisp.canvas;
    o.imageSmoothingQuality = "high";
    o.globalAlpha = 1 - soften * 0.75;
    o.drawImage(crisp.canvas, 0, 0, 64, 64);
    o.globalAlpha = 0.35 + soften * 0.75;
    o.drawImage(small.canvas, -2, -2, 68, 68);
    releaseCanvases(crisp.canvas, small.canvas);
    return out.canvas;
}
function sheenSprite(light: Rgb, dpr: number) {
    const ratio = Math.min(2, dpr);
    const { canvas, context } = spriteCanvas(64, 64, ratio);
    if (!context)
        return canvas;
    const path = petalPath();
    const gradient = context.createLinearGradient(50, 6, 22, 56);
    gradient.addColorStop(0, rgb(light, 0.7));
    gradient.addColorStop(0.4, rgb(light, 0.22));
    gradient.addColorStop(1, rgb(light, 0));
    context.fillStyle = gradient;
    context.fill(path);
    const small = spriteCanvas(16, 16, 1);
    small.context?.drawImage(canvas, 0, 0, 16, 16);
    const out = spriteCanvas(64, 64, ratio);
    out.context?.drawImage(small.canvas, 0, 0, 64, 64);
    releaseCanvases(canvas, small.canvas);
    return out.canvas;
}
export function buildScene(context: SceneContext): LiveScene {
    const random = seededRandom(0x5a4b0a11);
    const wind = makeWind(random, 9, 26);
    const noise = makeNoise(random);
    let width = 0, height = 0, dpr = 1, dark = false;
    let frame: PhotoFrame = photoFrame(1, 1);
    const petals: Petal[] = [];
    let count = 0;
    let sprites: SceneCanvas[][][] = [];
    let bokeh: SceneCanvas[] = [];
    let sheen: SceneCanvas | null = null;
    let nextFlurry = 10 + random() * 10, flurryLeft = 0, flurrySide = 0, flurryPush = 0;
    const lx = new Float64Array(LANTERNS.length), ly = new Float64Array(LANTERNS.length);
    let lr2 = 1;
    const build = () => {
        releaseCanvases(sprites, bokeh, sheen);
        sprites = [];
        bokeh = [];
        for (let t = 0; t < (dark ? TONES : 1); t++) {
            const warm = t / (TONES - 1);
            const tip = dark ? mixRgb(NIGHT_DIM_TIP, NIGHT_LIT_TIP, warm) : DAY_TIP;
            const base = dark ? mixRgb(NIGHT_DIM_BASE, NIGHT_LIT_BASE, warm) : DAY_BASE;
            const sky = dark ? NIGHT_SKY : DAY_SKY;
            const backTip = mixRgb(tip, base, 0.35), backBase = mixRgb(base, [0, 0, 0], 0.1);
            const hazeTip = mixRgb(tip, sky, 0.45), hazeBase = mixRgb(base, sky, 0.45);
            sprites.push([
                [petalSprite(hazeTip, hazeBase, 0.9, 1, dpr), petalSprite(mixRgb(hazeTip, hazeBase, 0.3), hazeBase, 0.9, 1, dpr)],
                [petalSprite(tip, base, 0.95, 0.15, dpr), petalSprite(backTip, backBase, 0.95, 0.15, dpr)],
                [petalSprite(tip, base, 0.9, 0.55, dpr), petalSprite(backTip, backBase, 0.9, 0.55, dpr)]
            ]);
            bokeh.push(bokehSprite(32, mixRgb(tip, base, 0.35), dpr, 0.12));
        }
        sheen = sheenSprite(dark ? [255, 214, 170] : [255, 250, 244], dpr);
    };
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
    const place = (p: Petal, inView: boolean, side = -1) => {
        const d = DEPTHS[p.depth];
        p.size = lerp(d.size, random());
        p.speed = lerp(d.speed, random());
        p.alpha = lerp(d.alpha, random());
        p.sway = lerp(d.sway, random());
        p.swayRate = 0.25 + random() * 0.4;
        p.off = random() * 90;
        p.flip = random() * 6.283;
        p.flipRate = (1.2 + random() * 2.2) * (random() < 0.5 ? -1 : 1);
        p.spin = random() * 6.283;
        p.spinRate = (random() - 0.5) * 1.4;
        p.aspect = 0.8 + random() * 0.25;
        p.floor = frame.y(lerp(d.floor, random()));
        const roll = random();
        if (inView) {
            p.x = roll < 0.62 ? (random() < 0.5 ? frame.x(random() * 0.42) : frame.x(0.58 + random() * 0.42)) : random() * width;
            p.y = random() * Math.min(height, p.floor);
            p.age = 5;
        }
        else if (side >= 0 || roll < 0.7) {
            const right = side >= 0 ? side === 1 : random() < 0.5;
            p.x = frame.x(right ? 0.6 + random() * 0.4 : random() * 0.38);
            p.y = frame.y(0.03 + random() * 0.45);
            p.age = 0;
        }
        else {
            p.x = -40 + random() * (width + 80);
            p.y = -p.size * 2 - random() * 30;
            p.age = 5;
        }
    };
    const make = (): Petal => ({
        depth: pickDepth(), x: 0, y: 0, vx: 0, vy: 0, size: 0, speed: 0, alpha: 0, sway: 0, swayRate: 0, off: 0, flip: 0,
        flipRate: 0, spin: 0, spinRate: 0, aspect: 1, floor: 0, age: 0, active: true,
    });
    return {
        dispose() { releaseCanvases(sprites, bokeh, sheen); },
        mode(isDark) {
            if (isDark === dark && sprites.length)
                return;
            dark = isDark;
            if (width)
                build();
        },
        rate: () => FPS,
        resize(w, h, ratio, first) {
            const sx = width ? w / width : 1, sy = height ? h / height : 1;
            const rebuild = ratio !== dpr || !sprites.length;
            width = w;
            height = h;
            dpr = ratio;
            frame = photoFrame(w, h);
            for (let i = 0; i < LANTERNS.length; i++) {
                lx[i] = frame.x(LANTERNS[i][0]);
                ly[i] = frame.y(LANTERNS[i][1]);
            }
            lr2 = (frame.width * 0.1) ** 2;
            if (rebuild)
                build();
            const target = Math.max(MIN_PETALS, Math.min(MAX_PETALS, Math.round((w * h) / PIXELS_PER_PETAL)));
            if (first) {
                petals.length = 0;
                for (let i = 0; i < target + FLURRY; i++) {
                    const p = make();
                    place(p, true);
                    p.active = i < target;
                    petals.push(p);
                }
            }
            else {
                for (const p of petals) {
                    p.x *= sx;
                    p.y *= sy;
                    p.floor *= sy;
                }
                while (petals.length < target + FLURRY) {
                    const p = make();
                    place(p, true);
                    p.active = false;
                    petals.push(p);
                }
            }
            count = target;
            for (let i = 0; i < petals.length; i++)
                if (i < count)
                    petals[i].active = true;
        },
        frame(dt, seconds) {
            clearFrame(context, dpr);
            const breeze = wind.at(seconds);
            if (dt > 0) {
                if (seconds >= nextFlurry) {
                    flurryLeft = 10 + Math.floor(random() * 12);
                    flurrySide = random() < 0.5 ? 0 : 1;
                    nextFlurry = seconds + 18 + random() * 22;
                }
                flurryPush += ((flurryLeft > 0 ? 16 * (flurrySide ? -1 : 1) : 0) - flurryPush) * Math.min(1, dt * 0.7);
                if (flurryLeft > 0) {
                    for (let i = count; i < petals.length && flurryLeft > 0; i++) {
                        const p = petals[i];
                        if (p.active || random() > 0.2)
                            continue;
                        p.active = true;
                        p.depth = 1 + Math.floor(random() * 2);
                        place(p, false, flurrySide);
                        flurryLeft--;
                    }
                }
            }
            for (let i = 0; i < petals.length; i++) {
                const p = petals[i];
                if (!p.active)
                    continue;
                const d = DEPTHS[p.depth];
                if (dt > 0) {
                    const n = noise(seconds * p.swayRate + p.off);
                    p.age += dt;
                    p.flip += p.flipRate * (0.7 + 0.5 * noise(seconds * 0.3 + p.off * 1.7)) * dt;
                    p.spin += p.spinRate * dt;
                    p.vy = p.speed * (0.72 + 0.45 * Math.abs(Math.sin(p.flip)));
                    p.vx = (breeze + flurryPush) * d.wind + p.sway * n;
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    if (p.y > Math.min(p.floor, height + p.size * 2) || p.x < -70 || p.x > width + 70) {
                        if (i >= count) {
                            p.active = false;
                            continue;
                        }
                        place(p, false);
                    }
                }
                let a = p.alpha * smoothstep(0, 1.4, p.age) * edgeFade(p.x, p.y, width, height, 22);
                if (p.floor < height)
                    a *= 1 - smoothstep(p.floor - 26, p.floor, p.y);
                if (a <= 0.01)
                    continue;
                let tone = 0;
                if (dark) {
                    let warm = 0;
                    const cutoff = 10 * lr2;
                    for (let k = 0; k < LANTERNS.length; k++) {
                        const dx = p.x - lx[k], dy = p.y - ly[k], d2 = dx * dx + dy * dy;
                        if (d2 < cutoff)
                            warm += Math.exp(-d2 / lr2);
                    }
                    warm += 0.3 * smoothstep(0.6, 0.9, frame.v(p.y));
                    warm = Math.min(1, warm);
                    tone = Math.min(TONES - 1, Math.floor(warm * TONES));
                    a *= 0.62 + 0.38 * warm;
                }
                const c = Math.cos(p.flip);
                const w = p.size * Math.max(0.12, Math.abs(c)), h = p.size * p.aspect;
                const angle = p.spin + 0.35 * noise(seconds * 0.4 + p.off);
                if (d.look === 3) {
                    drawBlurred(context, bokeh[tone], p.x, p.y, Math.max(h * 0.55, w), h, angle, p.vx, p.vy, FPS, a, dpr, false);
                    continue;
                }
                const sprite = sprites[tone][d.look][c >= 0 ? 0 : 1];
                if (d.look === 2)
                    drawBlurred(context, sprite, p.x, p.y, w, h, angle, p.vx, p.vy, FPS, a, dpr, false);
                else
                    drawTurned(context, sprite, p.x, p.y, w, h, angle, a, dpr, false);
                if (d.look > 0 && sheen && c > 0.75) {
                    const glow = (c - 0.75) * 4;
                    drawTurned(context, sheen, p.x, p.y, w, h, angle, a * glow * glow * (dark ? 0.35 * tone / (TONES - 1) : 0.55), dpr, false);
                }
            }
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            context.globalAlpha = 1;
        },
    };
}

import { type SceneCanvas, type SceneContext } from "./runtime.ts";
import { releaseCanvases } from "./preparation.ts";
import { clearFrame, drawBlurred, drawTurned, edgeFade, lerp, makeNoise, makeWind, mixRgb, photoFrame, seededRandom, smoothstep, spriteCanvas, type LiveScene, type PhotoFrame } from "./kit.ts";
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
    arc: readonly [
        number,
        number
    ];
    wind: number;
    floor: readonly [
        number,
        number
    ];
    look: number;
};
const DEPTHS: readonly Depth[] = [
    { share: 0.44, size: [8, 12], speed: [8, 13], alpha: [0.5, 0.7], arc: [4, 8], wind: 0.35, floor: [0.8, 0.95], look: 0 },
    { share: 0.5, size: [14, 21], speed: [16, 26], alpha: [0.85, 0.97], arc: [9, 17], wind: 0.65, floor: [0.93, 1.15], look: 1 },
    { share: 0.06, size: [40, 56], speed: [36, 52], alpha: [0.78, 0.9], arc: [24, 40], wind: 1, floor: [2, 2], look: 2 }
];
const REF_SCALE = 0.81;
const PIXELS_PER_LEAF = 8500, MIN_LEAVES = 40, MAX_LEAVES = 150, FLURRY = 10, SKITTER = 4, FPS = 24;
const LAMPS: readonly (readonly [
    number,
    number
])[] = [[0.873, 0.503], [0.3, 0.614], [0.971, 0.643], [0.124, 0.454], [0.68, 0.676]];
const DAY_LEAVES: readonly Rgb[] = [[196, 138, 60], [172, 124, 56], [150, 78, 40], [116, 76, 42], [204, 164, 90]];
const DAY_FOG: Rgb = [222, 222, 224];
const NIGHT_LEAVES: readonly (readonly Rgb[])[] = [
    [[40, 26, 18], [34, 24, 20]],
    [[96, 52, 24], [78, 46, 26]],
    [[178, 96, 42], [156, 80, 36]]
];
const NIGHT_FOG: Rgb = [52, 64, 92];
type Leaf = {
    depth: number;
    px: number;
    py: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    speed: number;
    alpha: number;
    arc: number;
    swing: number;
    swingRate: number;
    amp: number;
    off: number;
    flip: number;
    flipRate: number;
    spin: number;
    spinRate: number;
    floor: number;
    age: number;
    color: number;
    shape: number;
    active: boolean;
    ground: boolean;
};
const rgb = (c: Rgb, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const SHAPES = 4;
function radius(shape: number, a: number) {
    const ab = Math.abs(a);
    const ellipse = (up: number, side: number) => (up * side) / Math.hypot(side * Math.cos(a), up * Math.sin(a));
    switch (shape) {
        case 0: {
            const lobe = (c: number, w: number, len: number) => { const t = Math.abs(ab - c) / w; return t >= 1 ? 0 : len * (1 - t * t * (3 - 2 * t) * 0.62 - 0.38 * t); };
            const r = Math.max(lobe(0, 0.78, 27), lobe(1.1, 0.78, 25), lobe(2.15, 0.62, 16));
            const tooth = 0.5 + 0.5 * Math.cos(a * 15);
            return Math.max(12, r) + (r > 15 ? 2.4 * tooth ** 4 : 0);
        }
        case 1:
            return ellipse(24, 15) * (0.8 + 0.22 * Math.abs(Math.cos(a * 4.5)) ** 0.6) - 3 * Math.max(0, -Math.cos(a)) ** 2;
        case 2:
            return ellipse(21, 15) + 8 * Math.exp(-ab / 0.3) - 2 * Math.max(0, -Math.cos(a)) + 0.9 * Math.abs(Math.sin(a * 22));
        default:
            return ellipse(24, 12.5) + 4 * Math.exp(-ab / 0.25) + (a > 2.3 ? 2.5 : 0) + 0.8 * Math.abs(Math.sin(a * 24)) + 0.5 * Math.abs(Math.sin(a * 48));
    }
}
const CX = 32, CY = 34;
function leafPath(shape: number) {
    const p = new Path2D();
    for (let i = 0; i <= 160; i++) {
        const a = -Math.PI + (i / 160) * Math.PI * 2;
        const r = radius(shape, a);
        const x = CX + r * Math.sin(a), y = CY - r * Math.cos(a);
        if (i === 0)
            p.moveTo(x, y);
        else
            p.lineTo(x, y);
    }
    p.closePath();
    return p;
}
function leafSprite(shape: number, color: Rgb, glow: number, alpha: number, soften: number, dpr: number, box: number) {
    const ratio = Math.min(2, dpr) * (box / 64);
    const crisp = spriteCanvas(64, 64, ratio);
    const c = crisp.context;
    if (!c)
        return crisp.canvas;
    const path = leafPath(shape);
    const dark = mixRgb(color, [20, 12, 6], 0.35);
    const light = mixRgb(color, [255, 226, 160], 0.28 * glow);
    const gradient = c.createRadialGradient(CX - 3, CY - 6, 2, CX, CY, 30);
    gradient.addColorStop(0, rgb(light, alpha * (1 - 0.18 * glow)));
    gradient.addColorStop(0.6, rgb(mixRgb(light, color, 0.6), alpha * (1 - 0.1 * glow)));
    gradient.addColorStop(1, rgb(dark, alpha));
    c.fillStyle = gradient;
    c.fill(path);
    c.strokeStyle = rgb(mixRgb(color, [40, 24, 12], 0.5), alpha * 0.9);
    c.lineWidth = 1.4;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(CX, CY + radius(shape, Math.PI) - 2);
    c.lineTo(CX + 1, 62);
    c.stroke();
    c.save();
    c.clip(path);
    c.strokeStyle = rgb(dark, alpha * 0.2);
    c.lineWidth = 0.8;
    c.beginPath();
    if (shape === 0) {
        for (const a of [0, -0.95, 0.95, -1.95, 1.95]) {
            const r = radius(0, a) - 2;
            c.moveTo(CX, CY + 4);
            c.lineTo(CX + r * Math.sin(a), CY - r * Math.cos(a));
        }
    }
    else {
        const top = CY - radius(shape, 0) + 2, bottom = CY + radius(shape, Math.PI);
        c.moveTo(CX, bottom);
        c.lineTo(CX, top);
        for (let k = 1; k <= 5; k++) {
            const y = bottom - (bottom - top) * (k / 6.2);
            const reach = radius(shape, Math.PI / 2) * 0.9;
            c.moveTo(CX, y);
            c.lineTo(CX - reach, y - reach * 0.55);
            c.moveTo(CX, y);
            c.lineTo(CX + reach, y - reach * 0.55);
        }
    }
    c.stroke();
    c.restore();
    if (soften <= 0)
        return crisp.canvas;
    const out = spriteCanvas(64, 64, ratio);
    const o = out.context;
    if (!o)
        return crisp.canvas;
    o.imageSmoothingQuality = "high";
    if (soften >= 1) {
        let level: SceneCanvas = crisp.canvas;
        for (const side of [32, 16, 8]) {
            const next = spriteCanvas(side, side, 1);
            next.context?.drawImage(level, 0, 0, side, side);
            releaseCanvases(level);
            level = next.canvas;
        }
        for (const side of [16, 32]) {
            const next = spriteCanvas(side + 2, side + 2, 1);
            next.context?.drawImage(level, 1, 1, side, side);
            releaseCanvases(level);
            level = next.canvas;
        }
        o.drawImage(level, -4, -4, 72, 72);
        releaseCanvases(level);
        return out.canvas;
    }
    const small = spriteCanvas(12, 12, 1);
    small.context?.drawImage(crisp.canvas, 0, 0, 12, 12);
    o.globalAlpha = 1 - soften * 0.8;
    o.drawImage(crisp.canvas, 0, 0, 64, 64);
    o.globalAlpha = 0.3 + soften * 0.75;
    o.drawImage(small.canvas, -2, -2, 68, 68);
    releaseCanvases(crisp.canvas, small.canvas);
    return out.canvas;
}
export function buildScene(context: SceneContext): LiveScene {
    const random = seededRandom(0x1eaf5a11);
    const wind = makeWind(random, 8, 26);
    const noise = makeNoise(random);
    let width = 0, height = 0, dpr = 1, dark = false;
    let frame: PhotoFrame = photoFrame(1, 1);
    let view = 1;
    const leaves: Leaf[] = [];
    let count = 0;
    let sprites: SceneCanvas[][][][][] = [];
    let nextFlurry = 10 + random() * 10, flurryLeft = 0, flurrySide = 0, gustPush = 0;
    const lx = new Float64Array(LAMPS.length), ly = new Float64Array(LAMPS.length);
    let lr2 = 1;
    const build = () => {
        const tones = dark ? NIGHT_LEAVES : [DAY_LEAVES];
        const fog = dark ? NIGHT_FOG : DAY_FOG;
        releaseCanvases(sprites);
        sprites = tones.map((palette, t) => {
            return [0, 1, 2].map(look => {
                const glow = dark ? (t === 2 ? 0.3 : 0) : look === 2 ? 0.25 : 0.6;
                const veil = look === 0 ? (dark ? 0.35 : 0.42) : look === 1 && !dark ? 0.1 : 0;
                const soften = look === 0 ? 0.6 : look === 2 ? 1 : 0;
                const box = look === 1 ? 64 : look === 0 ? 32 : 48;
                return Array.from({ length: SHAPES }, (_, shape) => palette.map(colour => {
                    const tinted = look === 2 && !dark ? mixRgb(colour, [48, 30, 16], 0.4) : mixRgb(colour, fog, veil);
                    return [
                        leafSprite(shape, tinted, glow, dark ? 0.94 : 0.9, soften, dpr, box),
                        leafSprite(shape, mixRgb(tinted, [30, 20, 12], dark ? 0.15 : 0.22), 0, 0.96, soften, dpr, box)
                    ];
                }));
            });
        });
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
    const place = (l: Leaf, inView: boolean, side = -1) => {
        const d = DEPTHS[l.depth];
        l.size = lerp(d.size, random()) * view;
        l.speed = lerp(d.speed, random()) * view;
        l.alpha = lerp(d.alpha, random());
        l.arc = lerp(d.arc, random()) * view;
        l.swing = random() * 6.283;
        l.swingRate = 1.3 + random() * 0.7;
        l.amp = 0.6 + random() * 0.45;
        l.off = random() * 90;
        l.flip = random() * 6.283;
        l.flipRate = (0.7 + random() * 1.3) * (random() < 0.5 ? -1 : 1);
        l.spin = random() * 6.283;
        l.spinRate = (random() - 0.5) * 0.5;
        l.floor = frame.y(lerp(d.floor, random()));
        l.color = Math.floor(random() * 5);
        l.shape = Math.floor(random() * SHAPES);
        l.ground = false;
        const roll = random();
        if (inView) {
            l.px = roll < 0.5 ? (random() < 0.5 ? frame.x(random() * 0.4) : frame.x(0.6 + random() * 0.4)) : random() * width;
            l.py = random() * Math.min(height, l.floor);
            l.age = 5;
        }
        else if (side >= 0 || roll < 0.55) {
            const right = side >= 0 ? side === 1 : random() < 0.5;
            l.px = frame.x(right ? 0.62 + random() * 0.38 : random() * 0.36);
            l.py = frame.y(0.02 + random() * 0.42);
            l.age = 0;
        }
        else {
            l.px = -40 + random() * (width + 80);
            l.py = -l.size * 2 - random() * 30;
            l.age = 5;
        }
        l.x = l.px;
        l.y = l.py;
        l.vx = 0;
        l.vy = 0;
    };
    const make = (): Leaf => ({
        depth: pickDepth(), px: 0, py: 0, x: 0, y: 0, vx: 0, vy: 0, size: 0, speed: 0, alpha: 0, arc: 0, swing: 0,
        swingRate: 0, amp: 1, off: 0, flip: 0, flipRate: 0, spin: 0, spinRate: 0, floor: 0, age: 0, color: 0, shape: 0,
        active: true, ground: false,
    });
    const placeGround = (l: Leaf) => {
        l.depth = 1;
        l.ground = true;
        l.size = (12 + random() * 6) * view;
        l.alpha = 0.9;
        l.px = random() * width;
        l.py = frame.y(0.87 + random() * 0.09);
        l.floor = height * 3;
        l.flip = 0.5 + random() * 0.5;
        l.flipRate = 0;
        l.spin = random() * 6.283;
        l.spinRate = 0;
        l.arc = 0;
        l.off = random() * 90;
        l.color = Math.floor(random() * 5);
        l.shape = Math.floor(random() * SHAPES);
        l.age = 5;
    };
    return {
        dispose() { releaseCanvases(sprites); },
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
            view = Math.max(0.8, Math.min(1.15, frame.scale / REF_SCALE));
            for (let i = 0; i < LAMPS.length; i++) {
                lx[i] = frame.x(LAMPS[i][0]);
                ly[i] = frame.y(LAMPS[i][1]);
            }
            lr2 = (frame.width * 0.075) ** 2;
            if (rebuild)
                build();
            const target = Math.max(MIN_LEAVES, Math.min(MAX_LEAVES, Math.round((w * h) / PIXELS_PER_LEAF)));
            if (first) {
                leaves.length = 0;
                for (let i = 0; i < SKITTER; i++) {
                    const l = make();
                    placeGround(l);
                    leaves.push(l);
                }
                for (let i = 0; i < target + FLURRY; i++) {
                    const l = make();
                    place(l, true);
                    l.active = i < target;
                    leaves.push(l);
                }
            }
            else {
                for (const l of leaves) {
                    l.px *= sx;
                    l.py *= sy;
                    if (!l.ground)
                        l.floor *= sy;
                }
                while (leaves.length < SKITTER + target + FLURRY) {
                    const l = make();
                    place(l, true);
                    l.active = false;
                    leaves.push(l);
                }
            }
            count = SKITTER + target;
            for (let i = SKITTER; i < count; i++)
                leaves[i].active = true;
        },
        frame(dt, seconds) {
            clearFrame(context, dpr);
            const breeze = wind.at(seconds);
            if (dt > 0) {
                if (seconds >= nextFlurry) {
                    flurryLeft = 4 + Math.floor(random() * 5);
                    flurrySide = random() < 0.5 ? 0 : 1;
                    nextFlurry = seconds + 18 + random() * 22;
                }
                gustPush += ((flurryLeft > 0 ? 1 : 0) - gustPush) * Math.min(1, dt * 0.6);
                if (flurryLeft > 0) {
                    for (let i = count; i < leaves.length && flurryLeft > 0; i++) {
                        const l = leaves[i];
                        if (l.active || random() > 0.12)
                            continue;
                        l.active = true;
                        l.depth = 1;
                        place(l, false, flurrySide);
                        flurryLeft--;
                    }
                }
            }
            const push = 16 * view * gustPush * (flurrySide ? -1 : 1);
            for (let i = 0; i < leaves.length; i++) {
                const l = leaves[i];
                if (!l.active)
                    continue;
                const d = DEPTHS[l.depth];
                let tilt = 0, squash = Math.cos(l.flip);
                const ox = l.x, oy = l.y;
                if (l.ground) {
                    if (dt > 0) {
                        const v = (breeze * 0.5 * view + push * 2) * gustPush * (0.6 + 0.4 * noise(seconds * 0.8 + l.off));
                        l.px += v * dt;
                        l.spin += v * dt * 0.015;
                        l.flip += Math.abs(v) * dt * 0.05;
                        if (l.px > width + 30)
                            l.px = -30;
                        else if (l.px < -30)
                            l.px = width + 30;
                    }
                    l.x = l.px;
                    l.y = l.py - Math.abs(Math.sin(l.flip * 2)) * 2.5 * gustPush;
                    squash = 0.5 + 0.35 * Math.abs(Math.cos(l.flip));
                }
                else {
                    if (dt > 0) {
                        const n = noise(seconds * 0.35 + l.off);
                        l.age += dt;
                        l.swing += l.swingRate * (0.85 + 0.3 * n) * dt;
                        l.flip += l.flipRate * dt;
                        l.spin += l.spinRate * dt;
                        l.px += (breeze * view + push) * d.wind * dt;
                        l.py += l.speed * (0.9 + 0.2 * n) * dt;
                        if (l.py > Math.min(l.floor, height + l.size * 2) || l.px < -90 || l.px > width + 90) {
                            if (i >= count) {
                                l.active = false;
                                continue;
                            }
                            place(l, false);
                        }
                    }
                    const amp = l.amp * (0.8 + 0.3 * noise(seconds * 0.2 + l.off * 1.3));
                    const theta = amp * Math.sin(l.swing);
                    l.x = l.px + l.arc * Math.sin(theta);
                    l.y = l.py + l.arc * 0.55 * Math.cos(theta);
                    tilt = theta * 0.85;
                }
                if (dt > 0) {
                    l.vx = (l.x - ox) / dt;
                    l.vy = (l.y - oy) / dt;
                }
                let a = l.alpha * smoothstep(0, 1.8, l.age) * edgeFade(l.x, l.y, width, height, 26);
                if (!l.ground && l.floor < height)
                    a *= 1 - smoothstep(l.floor - 30, l.floor, l.y);
                if (a <= 0.01)
                    continue;
                let tone = 0;
                if (dark) {
                    let warm = 0;
                    const cutoff = 10 * lr2;
                    for (let k = 0; k < LAMPS.length; k++) {
                        const dx = l.x - lx[k], dy = l.y - ly[k], d2 = dx * dx + dy * dy;
                        if (d2 < cutoff)
                            warm += Math.exp(-d2 / lr2);
                    }
                    tone = warm > 0.45 ? 2 : warm > 0.12 ? 1 : 0;
                }
                const set = sprites[tone][l.ground ? 1 : d.look][l.shape];
                const sprite = set[l.color % set.length][squash >= 0 ? 0 : 1];
                const w = l.size * Math.max(0.1, Math.abs(squash));
                if (d.look === 2 && !l.ground)
                    drawBlurred(context, sprite, l.x, l.y, w, l.size, l.spin + tilt, l.vx, l.vy, FPS, a, dpr, false);
                else
                    drawTurned(context, sprite, l.x, l.y, w, l.size, l.spin + tilt, a, dpr, false);
            }
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            context.globalAlpha = 1;
        },
    };
}

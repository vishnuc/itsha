import { releaseCanvases } from "./preparation.ts";
import { lerp, seededRandom, smoothstep, sceneCanvas, sceneContext, type LiveScene, type SceneCanvas, type SceneContext } from "./runtime.ts";
type Depth = {
    share: number;
    width: number;
    soft: number;
    sprite: number;
    length: readonly [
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
    color: readonly [
        number,
        number,
        number
    ];
};
type Drop = {
    depth: number;
    x: number;
    y: number;
    speed: number;
    length: number;
    widthMul: number;
    alpha: number;
    gate: number;
    lean: number;
    flicker: number;
    phase: number;
    warm: boolean;
};
type Gust = {
    start: number;
    duration: number;
    strength: number;
};
const DEPTHS: readonly Depth[] = [
    { share: 0.22, width: 0.75, soft: 1.1, sprite: 10, length: [6, 12], speed: [300, 430],
        alpha: [0.08, 0.17], color: [186, 204, 228] },
    { share: 0.38, width: 1.0, soft: 1.0, sprite: 18, length: [11, 22], speed: [430, 640],
        alpha: [0.18, 0.34], color: [196, 214, 236] },
    { share: 0.25, width: 1.55, soft: 1.0, sprite: 34, length: [22, 46], speed: [780, 1120],
        alpha: [0.26, 0.44], color: [214, 230, 246] },
    { share: 0.12, width: 2.4, soft: 1.25, sprite: 72, length: [48, 96], speed: [1350, 1900],
        alpha: [0.20, 0.38], color: [228, 240, 252] },
    { share: 0.03, width: 7, soft: 1.6, sprite: 140, length: [110, 170], speed: [2000, 2600],
        alpha: [0.06, 0.11], color: [200, 220, 240] }
];
const DAY_COLOR: readonly (readonly [
    number,
    number,
    number
])[] = [
    [128, 142, 160], [112, 128, 148], [98, 114, 136], [88, 104, 126], [118, 134, 154]
];
const DAY_ALPHA = 0.92;
const WARM_SHARE = 0.16;
const warmOf = (color: readonly [
    number,
    number,
    number
]): [
    number,
    number,
    number
] => [Math.min(255, color[0] + 18), Math.min(255, color[1] + 2), Math.max(0, color[2] - 34)];
const PIXELS_PER_DROP = 2400;
const MIN_DROPS = 180;
const MAX_DROPS = 1400;
const GATE_FADE = 0.08;
const FPS = 24;
function makeSprite(depth: Depth, dpr: number, color: readonly [
    number,
    number,
    number
]): SceneCanvas | null {
    const coreRadius = (depth.width * dpr) / 2;
    const spread = coreRadius * depth.soft;
    const width = Math.max(3, Math.ceil(spread * 3.8) + 2);
    const height = Math.max(8, Math.round(depth.sprite * dpr));
    const canvas = sceneCanvas();
    canvas.width = width;
    canvas.height = height;
    const context = sceneContext(canvas);
    if (!context)
        return null;
    const image = context.createImageData(width, height);
    const data = image.data;
    const centre = (width - 1) / 2;
    const headRows = Math.max(2, Math.min(height * 0.14, coreRadius * 2.6));
    const [r, g, b] = color;
    for (let y = 0; y < height; y++) {
        const t = (y + 0.5) / height;
        let along = (0.65 + 0.35 * Math.sin(t * Math.PI * 0.5)) * smoothstep(0, 0.16, t);
        const intoHead = y - (height - headRows);
        if (intoHead > 0) {
            const u = intoHead / headRows;
            along *= Math.sqrt(Math.max(0, 1 - u * u));
        }
        for (let x = 0; x < width; x++) {
            const dx = (x - centre) / spread;
            const across = Math.exp(-dx * dx * 1.7);
            const alpha = Math.min(1, across * along);
            const i = (y * width + x) * 4;
            data[i] = r;
            data[i + 1] = g;
            data[i + 2] = b;
            data[i + 3] = Math.round(alpha * 255);
        }
    }
    context.putImageData(image, 0, 0);
    return canvas;
}
function windowMask(width: number, height: number): Path2D {
    const scale = Math.max(width / 1774, height / 887);
    const ox = (width - 1774 * scale) / 2;
    const oy = (height - 887 * scale) / 2;
    const path = new Path2D();
    const polygon = (points: number[][]) => {
        points.forEach(([x, y], i) => {
            if (i === 0)
                path.moveTo(ox + x * scale, oy + y * scale);
            else
                path.lineTo(ox + x * scale, oy + y * scale);
        });
        path.closePath();
    };
    polygon([[149, 0], [478, 0], [478, 731], [435, 731], [437, 674], [425, 640],
        [400, 623], [371, 654], [355, 678], [367, 731], [149, 731], [149, 540],
        [241, 535], [227, 498], [198, 457], [191, 431], [174, 429], [162, 461], [149, 485]]);
    polygon([[528, 0], [1626, 0], [1626, 887], [570, 887], [750, 773], [750, 731], [528, 731]]);
    polygon([[1682, 0], [1774, 0], [1774, 887], [1682, 887]]);
    return path;
}
export function buildScene(context: SceneContext): LiveScene {
    const random = seededRandom(0x5241494e);
    let width = 0;
    let height = 0;
    let dpr = 1;
    let sprites: (SceneCanvas | null)[][] = [];
    let dark = true;
    const makeSprites = () => {
        releaseCanvases(sprites);
        sprites = DEPTHS.map((depth, i) => dark
            ? [makeSprite(depth, dpr, depth.color), makeSprite(depth, dpr, warmOf(depth.color))]
            : [makeSprite(depth, dpr, DAY_COLOR[i])]);
    };
    const drops: Drop[] = [];
    let mask = new Path2D();
    let gust: Gust | null = null;
    let nextGustAt = 4 + random() * 8;
    let arriving = true;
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
    const margin = () => Math.max(120, height * 0.25);
    const makeDrop = (depthIndex: number, above: boolean): Drop => {
        const depth = DEPTHS[depthIndex];
        const length = lerp(depth.length, random());
        const m = margin();
        return {
            depth: depthIndex,
            x: -m + random() * (width + 2 * m),
            y: above ? -length - random() * height : -length + random() * (height + length),
            speed: lerp(depth.speed, random()),
            length,
            widthMul: 0.85 + random() * 0.3,
            alpha: lerp(depth.alpha, random()),
            gate: random(),
            lean: (random() - 0.5) * 0.03,
            flicker: 3 + random() * 5,
            phase: random() * Math.PI * 2,
            warm: random() < WARM_SHARE,
        };
    };
    const respawn = (drop: Drop) => {
        const depth = DEPTHS[drop.depth];
        const m = margin();
        drop.length = lerp(depth.length, random());
        drop.speed = lerp(depth.speed, random());
        drop.alpha = lerp(depth.alpha, random());
        drop.widthMul = 0.85 + random() * 0.3;
        drop.x = -m + random() * (width + 2 * m);
        drop.y = -drop.length - random() * 80;
        drop.warm = random() < WARM_SHARE;
    };
    const reflow = (oldWidth: number, oldHeight: number) => {
        const target = Math.min(MAX_DROPS, Math.max(MIN_DROPS, Math.round((width * height) / PIXELS_PER_DROP)));
        if (oldWidth > 0 && oldHeight > 0) {
            const sx = width / oldWidth;
            const sy = height / oldHeight;
            for (const drop of drops) {
                drop.x *= sx;
                drop.y *= sy;
            }
        }
        if (drops.length > target) {
            const kept = Array.from({ length: target }, (_, i) => drops[Math.floor(i * drops.length / target)]);
            drops.splice(0, drops.length, ...kept);
        }
        while (drops.length < target)
            drops.push(makeDrop(pickDepth(), arriving));
        arriving = false;
        drops.sort((a, b) => a.depth - b.depth);
    };
    const weather = (seconds: number): {
        angle: number;
        intensity: number;
        gust: number;
    } => {
        if (!gust && seconds >= nextGustAt) {
            gust = { start: seconds, duration: 2.5 + random() * 3, strength: 0.02 + random() * 0.02 };
        }
        let envelope = 0;
        if (gust) {
            const progress = (seconds - gust.start) / gust.duration;
            if (progress >= 1) {
                gust = null;
                nextGustAt = seconds + 7 + random() * 14;
            }
            else {
                envelope = Math.sin(progress * Math.PI) ** 2;
            }
        }
        const base = 0.02 + 0.012 * Math.sin(seconds * 0.11 + 1.0) + 0.008 * Math.sin(seconds * 0.047 + 2.3);
        const angle = base + (gust ? gust.strength * envelope : 0);
        const intensity = Math.min(1, Math.max(0.45, 0.70 + 0.15 * Math.sin(seconds * 0.05 + 0.7) + 0.10 * Math.sin(seconds * 0.023 + 2.1) + 0.15 * envelope));
        return { angle, intensity, gust: envelope };
    };
    const simulate = (dt: number, angle: number, gustEnvelope: number) => {
        const m = margin();
        const span = width + 2 * m;
        const push = 1 + 0.12 * gustEnvelope;
        for (const drop of drops) {
            const lean = angle + drop.lean;
            const speed = drop.speed * push;
            drop.y += speed * dt;
            drop.x += speed * Math.tan(lean) * dt;
            if (drop.y - drop.length > height + 4)
                respawn(drop);
            else if (drop.x > width + m)
                drop.x -= span;
            else if (drop.x < -m)
                drop.x += span;
        }
    };
    const draw = (dt: number, angle: number, intensity: number, seconds: number) => {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, context.canvas.width, context.canvas.height);
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.save();
        context.clip(mask);
        context.globalCompositeOperation = dark ? "screen" : "source-over";
        const cover = Math.max(width / 1774, height / 887);
        for (const drop of drops) {
            const visible = (intensity - drop.gate) / GATE_FADE;
            if (visible <= 0)
                continue;
            const sprite = sprites[drop.depth]?.[0];
            if (!sprite)
                continue;
            const lean = angle + drop.lean;
            const dirX = Math.sin(lean);
            const dirY = Math.cos(lean);
            const sheet = 0.80 + 0.20 * Math.sin(drop.x * 0.0042 + seconds * 0.33 + drop.depth * 1.7);
            const flicker = 0.92 + 0.08 * Math.sin(seconds * drop.flicker + drop.phase);
            const sceneX = (drop.x - (width - 1774 * cover) / 2) / cover / 1774;
            const sceneY = (drop.y - (height - 887 * cover) / 2) / cover / 887;
            const cityLight = smoothstep(0.42, 0.92, sceneY);
            const light = 0.66 + 0.24 * cityLight + 0.10 * Math.sin(sceneX * 32 + sceneY * 13) ** 2;
            const length = Math.max(drop.length, (drop.speed * dt * 1.2) / dirY);
            const exposure = (drop.length / length) ** 0.75;
            const alpha = drop.alpha * Math.min(1, visible) * sheet * flicker * (dark ? light : DAY_ALPHA) * exposure;
            const w = (sprite.width / dpr) * drop.widthMul;
            context.setTransform(dirY * dpr, -dirX * dpr, dirX * dpr, dirY * dpr, drop.x * dpr, drop.y * dpr);
            const warmMix = drop.warm && dark ? cityLight * 0.85 : 0;
            context.globalAlpha = alpha * (1 - warmMix);
            context.drawImage(sprite, -w / 2, -length, w, length);
            const warm = sprites[drop.depth]?.[1];
            if (warm && warmMix > 0.01) {
                context.globalAlpha = alpha * warmMix;
                context.drawImage(warm, -w / 2, -length, w, length);
            }
        }
        context.restore();
        context.globalAlpha = 1;
        context.globalCompositeOperation = "source-over";
    };
    return {
        dispose() { releaseCanvases(sprites); },
        resize(w, h, ratio, first) {
            const oldWidth = width;
            const oldHeight = height;
            width = w;
            height = h;
            if (first || dpr !== ratio) {
                dpr = ratio;
                makeSprites();
            }
            mask = windowMask(width, height);
            reflow(oldWidth, oldHeight);
        },
        mode(next) {
            dark = next;
            if (width > 0 && height > 0)
                makeSprites();
        },
        rate: () => FPS,
        frame(dt, seconds) {
            const { angle, intensity, gust: envelope } = weather(seconds);
            if (dt > 0)
                simulate(dt, angle, envelope);
            draw(dt, angle, intensity, seconds);
        },
        settle() {
            for (const drop of drops)
                if (drop.y < -drop.length)
                    drop.y = random() * height;
        },
    };
}

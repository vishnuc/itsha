import { sceneCanvas, sceneContext, type SceneCanvas, type SceneContext } from "./runtime.ts";
import { preparation, releaseCanvases, type Preparation } from "./preparation.ts";
import { clamp01, lerp, makeNoise } from "./kit.ts";
export type WaterCamera = {
    width: number;
    height: number;
    horizonY: number;
    focal: number;
    eyeHeight: number;
    shoreY(x: number): number;
    treeTopY(x: number): number;
    colorAt(x: number, y: number): [
        number,
        number,
        number
    ];
    skyMask?: CanvasImageSource;
};
type Rgb = [
    number,
    number,
    number
];
const DEG = Math.PI / 180;
type Tube = readonly (readonly [
    number,
    number,
    number,
    number
])[];
type Flat = readonly (readonly [
    number,
    number
])[];
type Feather = {
    rx: number;
    rs: number;
    angle: number;
    fan: number;
    length: number;
    width: number;
};
type Pose = {
    elev: number;
    wristDih: number;
    armSweep: number;
    handSweep: number;
    fold: number;
    spread: number;
    bodyZ: number;
};
type Local_5e2c614c23f0 = {
    tubes: Tube[];
    tail: Flat;
    shoulder: [
        number,
        number,
        number
    ];
    arm: Flat;
    armLength: number;
    wristX: number;
    hand: Flat;
    feathers: Feather[];
    pose(phase: number): Pose;
};
const bump = (t: number) => Math.sin(Math.PI * clamp01(t));
const ease = (t: number) => (1 - Math.cos(Math.PI * clamp01(t))) / 2;
const HERON: Local_5e2c614c23f0 = {
    tubes: [
        [[-0.40, 0, 0.0, 0.035], [-0.30, 0, 0.0, 0.065], [-0.16, 0, -0.005, 0.09], [0.0, 0, 0.0, 0.1], [0.12, 0, -0.01, 0.092]],
        [[0.12, 0, -0.01, 0.085], [0.2, 0, -0.065, 0.068], [0.27, 0, -0.085, 0.055], [0.32, 0, -0.06, 0.045], [0.33, 0, -0.015, 0.042], [0.31, 0, 0.02, 0.044]],
        [[0.31, 0, 0.02, 0.044], [0.36, 0, 0.018, 0.03], [0.42, 0, 0.012, 0.018], [0.5, 0, 0.004, 0.009], [0.55, 0, 0.0, 0.003]],
        [[-0.22, 0.03, -0.05, 0.022], [-0.45, 0.03, -0.06, 0.016], [-0.74, 0.035, -0.07, 0.013], [-0.82, 0.035, -0.072, 0.017]],
        [[-0.22, -0.03, -0.05, 0.022], [-0.45, -0.03, -0.065, 0.016], [-0.73, -0.035, -0.08, 0.013], [-0.81, -0.035, -0.082, 0.017]]
    ],
    tail: [[-0.32, 0.06], [-0.47, 0.07], [-0.5, 0.0], [-0.47, -0.07], [-0.32, -0.06]],
    shoulder: [0.03, 0.06, 0.035],
    arm: [[0.04, -0.25], [0.07, 0.2], [0.075, 1.04], [-0.28, 1.04], [-0.34, 0.62], [-0.35, 0.3], [-0.3, -0.25]],
    armLength: 0.4, wristX: 0.07,
    hand: [[0.075, -0.05], [0.045, 0.16], [0.005, 0.3], [-0.08, 0.3], [-0.22, 0.15], [-0.3, 0.03], [-0.3, -0.05]],
    feathers: [0, 1, 2, 3, 4, 5].map(i => ({
        rx: -0.005 - 0.042 * i, rs: 0.29 - 0.036 * i, angle: 3 + 8.5 * i, fan: 0.5 + 0.1 * i, length: 0.21 - 0.012 * i, width: 0.085,
    })),
    pose(phase) {
        const D = 0.55;
        if (phase < D) {
            const p = phase / D;
            return { elev: 34 - 86 * ease(p), wristDih: -16 - 12 * bump(p), armSweep: 2, handSweep: 8, fold: 1, spread: 1, bodyZ: -0.032 * Math.cos(Math.PI * p) };
        }
        const q = (phase - D) / (1 - D);
        const b = bump(q);
        return {
            elev: -52 + 86 * ease(q), wristDih: -16 - 34 * Math.sin(Math.PI * Math.min(1, q * 1.15)), armSweep: 2 + 14 * b,
            handSweep: 8 + 52 * Math.pow(b, 0.8), fold: 1 - 0.22 * b, spread: 1 - 0.8 * b, bodyZ: 0.032 * Math.cos(Math.PI * q),
        };
    },
};
const DUCK: Local_5e2c614c23f0 = {
    tubes: [
        [[-0.27, 0, 0.005, 0.02], [-0.2, 0, 0, 0.05], [-0.08, 0, -0.005, 0.078], [0.04, 0, -0.005, 0.08], [0.13, 0, 0.0, 0.06]],
        [[0.13, 0, 0.0, 0.055], [0.2, 0, 0.008, 0.036], [0.27, 0, 0.012, 0.032], [0.32, 0, 0.014, 0.042], [0.35, 0, 0.012, 0.04]],
        [[0.35, 0, 0.012, 0.036], [0.39, 0, 0.004, 0.022], [0.43, 0, 0.0, 0.014]]
    ],
    tail: [[-0.22, 0.04], [-0.3, 0.035], [-0.32, 0.0], [-0.3, -0.035], [-0.22, -0.04]],
    shoulder: [0.05, 0.05, 0.03],
    arm: [[0.03, -0.25], [0.045, 0.5], [0.04, 1.05], [-0.12, 1.05], [-0.15, 0.5], [-0.13, -0.25]],
    armLength: 0.17, wristX: 0.04,
    hand: [[0.04, -0.03], [0.0, 0.15], [-0.05, 0.17], [-0.11, 0.06], [-0.13, -0.03]],
    feathers: [0, 1, 2, 3, 4].map(i => ({
        rx: -0.005 - 0.026 * i, rs: 0.15 - 0.022 * i, angle: 8 + 9 * i, fan: 0.7 + 0.06 * i, length: 0.17 - 0.014 * i, width: 0.042,
    })),
    pose(phase) {
        if (phase < 0.5) {
            const p = phase / 0.5;
            return { elev: 36 - 68 * ease(p), wristDih: -4 - 6 * bump(p), armSweep: 4, handSweep: 6, fold: 1, spread: 1, bodyZ: -0.014 * Math.cos(Math.PI * p) };
        }
        const q = (phase - 0.5) / 0.5;
        const b = bump(q);
        return {
            elev: -32 + 68 * ease(q), wristDih: -4 - 22 * b, armSweep: 4 + 10 * b, handSweep: 6 + 40 * b, fold: 1 - 0.18 * b,
            spread: 1 - 0.6 * b, bodyZ: 0.014 * Math.cos(Math.PI * q),
        };
    },
};
type KindSpec = {
    local_9372c470eead: Local_5e2c614c23f0;
    box: number;
    phases: number;
    pitch: number;
    headings: readonly number[];
    hz: readonly [
        number,
        number
    ];
    speed: readonly [
        number,
        number
    ];
    depth: readonly [
        number,
        number
    ];
    glidePhase: number;
    glides: boolean;
    fast: boolean;
};
const HEADINGS = [-28, 22, 38, 55] as const;
const KINDS: readonly KindSpec[] = [
    { local_9372c470eead: HERON, box: 2.1, phases: 14, pitch: 14, headings: HEADINGS, hz: [2.0, 2.45], speed: [8, 10.5], depth: [22, 120], glidePhase: 0.2, glides: true, fast: false },
    { local_9372c470eead: DUCK, box: 1.15, phases: 12, pitch: 18, headings: HEADINGS, hz: [4.2, 5.0], speed: [15, 19], depth: [55, 120], glidePhase: 0.3, glides: false, fast: true }
];
const HERON_KIND = 0, DUCK_KIND = 1;
const SUBSAMPLES = 6;
const LEVELS = 3;
type V3 = [
    number,
    number,
    number
];
const rotX = (p: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; };
const rotZ = (p: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; };
function rasterPose(ctx: SceneContext, local_9372c470eead: Local_5e2c614c23f0, phase: number, heading: number, pitch: number, cx: number, cy: number, ppm: number) {
    const pose = local_9372c470eead.pose(((phase % 1) + 1) % 1);
    const psi = heading * DEG, eps = pitch * DEG;
    const fwd = [Math.cos(psi), Math.sin(psi)], left = [-Math.sin(psi), Math.cos(psi)];
    const ce = Math.cos(eps), se = Math.sin(eps);
    const project = (p: V3): [
        number,
        number
    ] => {
        const z = p[2] + pose.bodyZ;
        const E = p[0] * fwd[0] + p[1] * left[0], N = p[0] * fwd[1] + p[1] * left[1];
        return [cx + E * ppm, cy + (se * N - ce * z) * ppm];
    };
    const poly = (points: V3[]) => {
        ctx.beginPath();
        points.forEach((p, i) => {
            const [x, y] = project(p);
            if (i)
                ctx.lineTo(x, y);
            else
                ctx.moveTo(x, y);
        });
        ctx.closePath();
        ctx.fill();
    };
    for (const tube of local_9372c470eead.tubes) {
        let px = 0, py = 0, pr = 0;
        for (let i = 0; i < tube.length; i++) {
            const a = tube[i];
            const [x, y] = project([a[0], a[1], a[2]]);
            const r = Math.max(0.35, a[3] * ppm);
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
            if (i) {
                const dx = x - px, dy = y - py, d = Math.hypot(dx, dy);
                if (d > Math.abs(r - pr) + 0.01) {
                    const ux = dx / d, uy = dy / d, c = (pr - r) / d, h = Math.sqrt(Math.max(0, 1 - c * c));
                    const n1x = c * ux - h * uy, n1y = c * uy + h * ux, n2x = c * ux + h * uy, n2y = c * uy - h * ux;
                    ctx.beginPath();
                    ctx.moveTo(px + n1x * pr, py + n1y * pr);
                    ctx.lineTo(x + n1x * r, y + n1y * r);
                    ctx.lineTo(x + n2x * r, y + n2y * r);
                    ctx.lineTo(px + n2x * pr, py + n2y * pr);
                    ctx.closePath();
                    ctx.fill();
                }
            }
            px = x;
            py = y;
            pr = r;
        }
    }
    poly(local_9372c470eead.tail.map(([x, y]) => [x, y, 0] as V3));
    const [sx, sy, sz] = local_9372c470eead.shoulder;
    const armLength = local_9372c470eead.armLength * pose.fold;
    for (const side of [1, -1]) {
        const fromArm = (x: number, s: number, z = 0): V3 => {
            let p: V3 = [x, s, z];
            p = rotZ(p, -pose.armSweep * DEG);
            p = rotX(p, pose.elev * DEG);
            return [p[0] + sx, side * (p[1] + sy), p[2] + sz];
        };
        const fromHand = (x: number, s: number): V3 => {
            let p: V3 = [x, s, 0];
            p = rotZ(p, -pose.handSweep * DEG);
            p = rotX(p, pose.wristDih * DEG);
            return fromArm(p[0] + local_9372c470eead.wristX, p[1] + armLength, p[2]);
        };
        poly(local_9372c470eead.arm.map(([x, s]) => fromArm(x, s * armLength)));
        poly(local_9372c470eead.hand.map(([x, s]) => fromHand(x, s)));
        for (const f of local_9372c470eead.feathers) {
            const a = (f.angle * (1 - f.fan + f.fan * pose.spread)) * DEG;
            const dx = -Math.sin(a), ds = Math.cos(a), nx = ds, ns = -dx;
            const w = f.width / 2, L = f.length;
            const outline: [
                number,
                number
            ][] = [
                [f.rx - nx * w * 0.8, f.rs - ns * w * 0.8],
                [f.rx + dx * L * 0.6 - nx * w, f.rs + ds * L * 0.6 - ns * w],
                [f.rx + dx * L * 0.92 - nx * w * 0.6, f.rs + ds * L * 0.92 - ns * w * 0.6],
                [f.rx + dx * L, f.rs + ds * L],
                [f.rx + dx * L * 0.92 + nx * w * 0.6, f.rs + ds * L * 0.92 + ns * w * 0.6],
                [f.rx + dx * L * 0.6 + nx * w, f.rs + ds * L * 0.6 + ns * w],
                [f.rx + nx * w * 0.8, f.rs + ns * w * 0.8]
            ];
            poly(outline.map(([x, s]) => fromHand(x, s)));
        }
    }
}
type Atlas = {
    levels: SceneCanvas[];
    cells: number[];
    ppm: number;
};
function* atlasSteps(kind: KindSpec, ppm: number, job?: Preparation): Generator<void, Atlas | null> {
    const cell = Math.max(8, Math.ceil((kind.box * ppm) / 4) * 4);
    const cols = kind.phases, rows = kind.headings.length;
    const make = (w: number, h: number) => { const c = sceneCanvas(); c.width = w; c.height = h; return job?.own(c) ?? c; };
    const atlas = make(cell * cols, cell * rows);
    const actx = sceneContext(atlas);
    const hi = make(cell * 4, cell * 4), mid = make(cell * 2, cell * 2), low = make(cell, cell);
    const hctx = sceneContext(hi), mctx = sceneContext(mid), lctx = sceneContext(low);
    if (!actx || !hctx || !mctx || !lctx) {
        releaseCanvases(atlas, hi, mid, low);
        if (job)
            throw new Error("Bird atlas context unavailable");
        return null;
    }
    for (const c of [actx, mctx, lctx]) {
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = "high";
    }
    hctx.fillStyle = "#000";
    const pxm = (cell * 4) / kind.box;
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            if (job?.due())
                yield;
            for (let k = 0; k < SUBSAMPLES; k++) {
                if (job?.due())
                    yield;
                const phase = (col + (k + 0.5) / SUBSAMPLES - 0.5) / cols;
                hctx.clearRect(0, 0, hi.width, hi.height);
                rasterPose(hctx, kind.local_9372c470eead, phase, kind.headings[row], kind.pitch, hi.width / 2, hi.height / 2, pxm);
                mctx.clearRect(0, 0, mid.width, mid.height);
                mctx.drawImage(hi, 0, 0, mid.width, mid.height);
                lctx.clearRect(0, 0, cell, cell);
                lctx.drawImage(mid, 0, 0, cell, cell);
                actx.globalCompositeOperation = "lighter";
                actx.globalAlpha = 1 / SUBSAMPLES;
                actx.drawImage(low, col * cell, row * cell);
            }
        }
    }
    releaseCanvases(hi, mid, low);
    actx.globalCompositeOperation = "source-over";
    actx.globalAlpha = 1;
    const levels = [atlas], cells = [cell];
    for (let l = 1; l < LEVELS; l++) {
        const prev = levels[l - 1], next = make(Math.max(1, prev.width / 2), Math.max(1, prev.height / 2));
        const nctx = sceneContext(next);
        if (!nctx) {
            releaseCanvases(next);
            if (job)
                throw new Error("Bird atlas mip context unavailable");
            break;
        }
        nctx.imageSmoothingEnabled = true;
        nctx.imageSmoothingQuality = "high";
        nctx.drawImage(prev, 0, 0, next.width, next.height);
        levels.push(next);
        cells.push(cells[l - 1] / 2);
    }
    return { levels, cells, ppm };
}
export function birdPhaseSheet(ppm = 120): SceneCanvas {
    const atlases = KINDS.map(kind => {
        const steps = atlasSteps(kind, ppm);
        let result = steps.next();
        while (!result.done)
            result = steps.next();
        return result.value;
    });
    const width = Math.max(...atlases.map(a => a?.levels[0].width ?? 1));
    const height = atlases.reduce((h, a) => h + (a?.levels[0].height ?? 0), 0);
    const sheet = sceneCanvas();
    sheet.width = width;
    sheet.height = height;
    const ctx = sceneContext(sheet);
    let y = 0;
    for (const a of atlases)
        if (a && ctx) {
            ctx.drawImage(a.levels[0], 0, y);
            y += a.levels[0].height;
        }
    for (const a of atlases)
        releaseCanvases(a?.levels);
    return sheet;
}
type Bird = {
    kind: number;
    row: number;
    dir: number;
    X: number;
    Y: number;
    Z: number;
    baseY: number;
    minY: number;
    heading: number;
    headingBase: number;
    speed: number;
    phase: number;
    hz: number;
    glide: number;
    flapFor: number;
    seed: number;
    age: number;
    fade: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    size: number;
    on: boolean;
    behind: number;
    color: Rgb;
    tint: SceneCanvas | null;
};
export function makeBirds(random: () => number, only?: "heron" | "duck", owner?: SceneCanvas) {
    const noise = makeNoise(random, 131);
    const atlases: (Atlas | null)[] = KINDS.map(() => null);
    const birds: Bird[] = [];
    const touches: {
        x: number;
        y: number;
        strength: number;
    }[] = [];
    let camera: WaterCamera | null = null;
    let dpr = 1, dark = false, clock = 0, nextGroup = 2 + random() * 5;
    let behindLayer: SceneCanvas | null = null;
    const prep = preparation(owner ?? sceneCanvas());
    const ensureAtlas = (k: number) => atlases[k];
    const prepareAtlases = () => {
        if (!camera)
            return null;
        const wants = KINDS.map(kind => Math.min(90, (camera!.focal / kind.depth[0]) * dpr * 1.1));
        void prep.run(async (job) => {
            const next = [...atlases];
            for (let k = 0; k < KINDS.length; k++) {
                const want = wants[k], have = atlases[k];
                if (have && want <= have.ppm * 1.2 && want >= have.ppm * 0.6)
                    continue;
                const steps = atlasSteps(KINDS[k], want, job);
                let result = steps.next();
                while (!result.done) {
                    await job.checkpoint();
                    result = steps.next();
                }
                job.check();
                next[k] = result.value;
            }
            job.check();
            next.forEach((atlas, k) => {
                if (atlas !== atlases[k]) {
                    releaseCanvases(atlases[k]?.levels);
                    atlases[k] = atlas;
                }
            });
        });
    };
    const bankDepth = (x: number) => {
        if (!camera)
            return Infinity;
        const gap = camera.shoreY(x) - camera.horizonY;
        return gap > 0.5 ? (camera.focal * camera.eyeHeight) / gap : Infinity;
    };
    const screenOf = (X: number, Y: number, Z: number) => camera
        ? [camera.width / 2 + (camera.focal * X) / Z, camera.horizonY + (camera.focal * (camera.eyeHeight - Y)) / Z]
        : [0, 0];
    const clearance = (X: number, Z: number, box: number) => {
        if (!camera || camera.skyMask)
            return 0;
        const x = camera.width / 2 + (camera.focal * X) / Z;
        if (Z < bankDepth(x))
            return 0;
        const top = Math.min(camera.treeTopY(x - 20), camera.treeTopY(x), camera.treeTopY(x + 20));
        return camera.eyeHeight - (top - camera.horizonY) * Z / camera.focal + box * 0.45;
    };
    function spawnBird(kind: number, row: number, dir: number, X: number, Y: number, Z: number, headingBase: number, speed: number, minY: number): Bird {
        const spec = KINDS[kind];
        return {
            kind, row, dir, X, Y, Z, baseY: Y, minY, heading: headingBase, headingBase, speed,
            phase: random(), hz: lerp(spec.hz as [
                number,
                number
            ], random()), glide: 0, flapFor: 2 + random() * 10,
            seed: random() * 90, age: 0, fade: 1, x: 0, y: 0, vx: 0, vy: 0, angle: 0, size: 0, on: false, behind: 0,
            color: [0, 0, 0], tint: null,
        };
    }
    function spawnGroup() {
        if (!camera)
            return;
        const cam = camera;
        const lone = random();
        const pick = random() < 0.58 ? HERON_KIND : DUCK_KIND;
        const kind = dark || only === "heron" ? HERON_KIND : only === "duck" ? DUCK_KIND : pick;
        const spec = KINDS[kind];
        if (!ensureAtlas(kind))
            return;
        const dir = random() < 0.5 ? 1 : -1;
        const firstRow = Math.min(spec.headings.length - 1, Math.floor(random() * spec.headings.length));
        const turn = (random() - 0.5) * 6;
        const speed = lerp(spec.speed as [
            number,
            number
        ], random());
        const band = random();
        const masked = !!cam.skyMask;
        const overWater = kind === HERON_KIND && (masked ? band < 0.72 : band > 0.82 && !dark);
        for (let attempt = 0; attempt < 8; attempt++) {
            const row = overWater ? (firstRow < 2 ? firstRow : firstRow - 2) : attempt < 3 ? firstRow : 1;
            const heading = spec.headings[row] + turn;
            let Z = lerp(spec.depth as [
                number,
                number
            ], random() ** 1.3) * Math.max(0.8, 0.9 ** attempt);
            let Y: number;
            const midTop = cam.treeTopY(cam.width / 2);
            if (overWater) {
                const near = spec.depth[0], far = Math.max(near + 4, Math.min(48, bankDepth(cam.width / 2) * (masked ? 0.45 : 0.55)));
                Z = lerp([near, far], random());
                const high = Math.max(2, cam.eyeHeight + ((cam.horizonY - (midTop - cam.height * 0.06)) * Z) / cam.focal);
                Y = lerp([1.5, high], random() ** 1.5);
            }
            else {
                let targetY = band > 0.5
                    ? lerp([midTop - cam.height * 0.12, midTop - cam.height * 0.02], random())
                    : lerp([cam.height * 0.07, cam.height * 0.33], random());
                targetY = Math.max(cam.height * 0.05, targetY);
                Y = cam.eyeHeight - ((targetY - cam.horizonY) * Z) / cam.focal;
            }
            const margin = (spec.box * cam.focal) / Z * 0.6 + 8;
            const startX = dir > 0 ? -margin : cam.width + margin;
            const X = ((startX - cam.width / 2) * Z) / cam.focal;
            const vx = dir * Math.cos(heading * DEG) * speed, vz = Math.sin(heading * DEG) * speed;
            let need = 0;
            for (let t = 0; t < 40; t += 0.25) {
                const Xt = X + vx * t, Zt = Math.max(spec.depth[0] * 0.8, Z + vz * t);
                const [sx] = screenOf(Xt, Y, Zt);
                if (sx < -margin * 2 || sx > cam.width + margin * 2)
                    break;
                need = Math.max(need, clearance(Xt, Zt, spec.box) + 1.6);
            }
            if (need > Y)
                Y = need;
            let top = Infinity, bottom = -Infinity;
            for (let t = 0; t < 40; t += 0.5) {
                const [sx, sy] = screenOf(X + vx * t, Y, Math.max(spec.depth[0] * 0.8, Z + vz * t));
                if (sx < -margin * 2 || sx > cam.width + margin * 2)
                    break;
                top = Math.min(top, sy);
                bottom = Math.max(bottom, sy);
            }
            const ok = masked && kind === DUCK_KIND ? bottom > cam.height * 0.06 : top >= cam.height * 0.04;
            if (!ok) {
                if (attempt < 7)
                    continue;
                return;
            }
            const fx = dir * Math.cos(heading * DEG), fz = Math.sin(heading * DEG);
            if (kind === HERON_KIND) {
                birds.push(spawnBird(kind, row, dir, X, Y, Z, heading, speed, need));
                if (!dark && lone > 0.6) {
                    const back = 5 + random() * 8, across = (random() - 0.5) * 8;
                    const Y2 = Math.max(need + 0.5, Y + (random() - 0.5) * 3);
                    birds.push(spawnBird(kind, row, dir, X - fx * back - fz * across, Y2, Math.max(spec.depth[0], Z - fz * back + fx * across), heading + (random() - 0.5) * 4, speed * (0.97 + random() * 0.06), need));
                }
            }
            else {
                const count = 4 + Math.floor(random() * 6);
                const vee = random() < 0.5;
                for (let i = 0; i < count; i++) {
                    const rank = vee ? Math.ceil(i / 2) : i, side = vee ? (i % 2 ? 1 : -1) : 1;
                    const back = rank * (1.8 + random() * 0.8);
                    const across = side * rank * (1.2 + random() * 0.6);
                    birds.push(spawnBird(kind, row, dir, X - fx * back - fz * across, Y + (random() - 0.5) * 0.8 + rank * 0.1, Math.max(spec.depth[0] * 0.8, Z - fz * back + fx * across), heading + (random() - 0.5) * 3, speed * (0.98 + random() * 0.04), need));
                }
            }
            return;
        }
    }
    function step(dt: number, seconds: number) {
        if (!camera || dt <= 0)
            return;
        const cam = camera;
        clock = seconds;
        if (seconds >= nextGroup && atlases.every(Boolean)) {
            const anyOn = birds.length > 0;
            if (anyOn)
                nextGroup = seconds + 4 + random() * 4;
            else {
                if (random() > (dark ? 0.35 : 0.12))
                    spawnGroup();
                nextGroup = seconds + (dark ? lerp([40, 90], random()) : lerp([12, 35], (noise(seconds * 0.01 + 7) + 1) / 2));
            }
        }
        for (let i = birds.length - 1; i >= 0; i--) {
            const b = birds[i], spec = KINDS[b.kind];
            b.age += dt;
            if (b.glide > 0) {
                b.glide -= dt;
                b.baseY -= 0.35 * dt;
                if (b.glide <= 0)
                    b.flapFor = 6 + random() * 9;
            }
            else {
                const before = b.phase;
                b.phase += dt * b.hz * (1 + 0.07 * noise(b.age * 0.4 + b.seed));
                b.flapFor -= dt;
                if (spec.glides && b.flapFor <= 0 && before % 1 < spec.glidePhase && b.phase % 1 >= spec.glidePhase) {
                    b.phase = Math.floor(b.phase) + spec.glidePhase;
                    b.glide = 0.6 + random() * 0.9;
                }
                b.phase %= 1;
            }
            const prevHeading = b.heading;
            b.heading = b.headingBase + 7 * noise(b.age * 0.09 + b.seed + 11);
            const turn = (b.heading - prevHeading) / dt;
            const sp = b.speed * (1 + 0.04 * noise(b.age * 0.2 + b.seed + 3));
            b.X += b.dir * Math.cos(b.heading * DEG) * sp * dt;
            b.Z = Math.max(spec.depth[0] * 0.8, b.Z + Math.sin(b.heading * DEG) * sp * dt);
            const lift = b.glide > 0 ? 0 : 0.12 * Math.sin(b.phase * Math.PI * 2);
            const wantY = b.baseY + 1.1 * noise(b.age * 0.07 + b.seed + 29) + lift;
            const floor = clearance(b.X, b.Z, spec.box);
            if (floor > b.minY)
                b.minY += Math.min(floor - b.minY, 2.5 * dt);
            b.Y = Math.max(wantY, b.minY, 0.8);
            const [x, y] = screenOf(b.X, b.Y, b.Z);
            if (b.age > dt * 1.5) {
                b.vx = (x - b.x) / dt;
                b.vy = (y - b.y) / dt;
            }
            else {
                b.vx = 0;
                b.vy = 0;
            }
            b.x = x;
            b.y = y;
            b.size = (spec.box * cam.focal) / b.Z;
            const pathTilt = b.vx !== 0 ? Math.atan(Math.max(-0.4, Math.min(0.4, b.vy / b.vx))) : 0;
            const bank = Math.max(-0.25, Math.min(0.25, turn * DEG * 1.2)) * b.dir;
            b.angle += (pathTilt * 0.7 + bank - b.angle) * Math.min(1, dt * 3);
            const margin = b.size * 0.6 + 10;
            b.fade = 1 - clamp01((b.Z - spec.depth[1] * 1.6) / (spec.depth[1] * 0.6));
            b.on = x > -margin && x < cam.width + margin && y > -margin && y < cam.height + margin;
            const outTop = y < -margin && b.vy < 0 && b.age > 1;
            if ((b.dir > 0 ? x > cam.width + margin : x < -margin) || outTop || b.fade <= 0 || b.age > 150) {
                releaseCanvases(b.tint);
                birds.splice(i, 1);
                continue;
            }
            b.behind = cam.skyMask ? clamp01((b.Z / bankDepth(x) - 0.85) / 0.3) : 0;
            const bg = cam.colorAt(Math.max(0, Math.min(cam.width - 1, x)), Math.max(0, Math.min(cam.height - 1, y)));
            const haze = dark ? 1 - Math.exp(-b.Z / 520) : 1 - Math.exp(-b.Z / 330);
            const body = dark ? 0.32 : 0.17;
            for (let c = 0; c < 3; c++) {
                const ink = bg[c] * body + (dark ? 2 : c === 0 ? 10 : c === 1 ? 6 : 8);
                b.color[c] = ink + (bg[c] - ink) * haze;
            }
        }
    }
    function drawBird(ctx: SceneContext, b: Bird, mirror: boolean, alpha: number) {
        const atlas = atlases[b.kind];
        if (!atlas || alpha <= 0.003)
            return;
        const spec = KINDS[b.kind];
        const backing = b.size * dpr;
        let level = 0;
        while (level < atlas.levels.length - 1 && atlas.cells[level + 1] >= backing * 0.95)
            level++;
        if (mirror && level < atlas.levels.length - 1 && atlas.cells[level + 1] >= backing * 0.6)
            level++;
        const cell = atlas.cells[level];
        if (!b.tint || b.tint.width < cell) {
            releaseCanvases(b.tint);
            b.tint = sceneCanvas();
            b.tint.width = b.tint.height = atlas.cells[0];
        }
        const t = sceneContext(b.tint);
        if (!t)
            return;
        const col = Math.floor(b.phase * spec.phases + 0.5) % spec.phases;
        t.globalCompositeOperation = "source-over";
        t.clearRect(0, 0, cell, cell);
        t.drawImage(atlas.levels[level], col * cell, b.row * cell, cell, cell, 0, 0, cell, cell);
        t.globalCompositeOperation = "source-in";
        t.fillStyle = `rgb(${b.color[0] | 0},${b.color[1] | 0},${b.color[2] | 0})`;
        t.fillRect(0, 0, cell, cell);
        const vx = b.vx, vy = mirror ? -b.vy : b.vy;
        const speed = Math.hypot(vx, vy);
        const fps = busy() ? 30 : 24;
        let k = speed > 0 ? (speed * 0.5 / fps) / Math.max(1, b.size) : 0;
        if (k < 0.03)
            k = 0;
        const ux = speed > 0 ? vx / speed : 0, uy = speed > 0 ? vy / speed : 0;
        const y = mirror && camera ? 2 * (camera.horizonY + (camera.focal * camera.eyeHeight) / b.Z) - b.y : b.y;
        ctx.save();
        ctx.globalAlpha = Math.min(1, alpha / Math.sqrt(1 + k));
        ctx.translate(b.x, y);
        ctx.transform(1 + k * ux * ux, k * ux * uy, k * ux * uy, 1 + k * uy * uy, 0, 0);
        ctx.rotate(mirror ? -b.angle : b.angle);
        ctx.scale(b.dir, mirror ? -1 : 1);
        ctx.drawImage(b.tint, 0, 0, cell, cell, -b.size / 2, -b.size / 2, b.size, b.size);
        ctx.restore();
    }
    function busy() {
        for (const b of birds)
            if (b.on && KINDS[b.kind].fast)
                return true;
        return false;
    }
    return {
        resize(cam: WaterCamera, nextDpr: number) {
            const old = camera;
            camera = cam;
            dpr = nextDpr;
            if (old && (old.width !== cam.width || old.focal !== cam.focal)) {
                for (const b of birds)
                    b.X *= old.focal / cam.focal * (cam.width / Math.max(1, old.width));
            }
            prepareAtlases();
        },
        dispose() { prep.cancel(); releaseCanvases(atlases.map(a => a?.levels), behindLayer, birds.map(b => b.tint)); birds.length = 0; camera = null; },
        mode(nextDark: boolean) {
            if (nextDark === dark)
                return;
            dark = nextDark;
            nextGroup = clock + (dark ? 20 + random() * 40 : 3 + random() * 8);
        },
        step,
        draw(ctx: SceneContext) {
            let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
            for (const b of birds) {
                if (!b.on)
                    continue;
                if (b.behind < 1)
                    drawBird(ctx, b, false, b.fade * (1 - b.behind));
                if (b.behind > 0) {
                    const r = b.size * 0.75 + Math.hypot(b.vx, b.vy) * 0.03 + 2;
                    x0 = Math.min(x0, b.x - r);
                    y0 = Math.min(y0, b.y - r);
                    x1 = Math.max(x1, b.x + r);
                    y1 = Math.max(y1, b.y + r);
                }
            }
            const mask = camera?.skyMask as (CanvasImageSource & {
                width: number;
                height: number;
            }) | undefined;
            if (!camera || !mask || x1 <= x0)
                return;
            x0 = Math.max(0, Math.floor(x0));
            y0 = Math.max(0, Math.floor(y0));
            x1 = Math.min(camera.width, Math.ceil(x1));
            y1 = Math.min(camera.height, Math.ceil(y1));
            if (x1 <= x0 || y1 <= y0)
                return;
            const lw = Math.ceil(camera.width * dpr), lh = Math.ceil(camera.height * dpr);
            if (!behindLayer)
                behindLayer = sceneCanvas();
            if (behindLayer.width !== lw || behindLayer.height !== lh) {
                behindLayer.width = lw;
                behindLayer.height = lh;
            }
            const l = sceneContext(behindLayer);
            if (!l)
                return;
            const bx = Math.floor(x0 * dpr), by = Math.floor(y0 * dpr), bw = Math.ceil((x1 - x0) * dpr), bh = Math.ceil((y1 - y0) * dpr);
            l.setTransform(1, 0, 0, 1, 0, 0);
            l.globalCompositeOperation = "source-over";
            l.clearRect(bx, by, bw, bh);
            l.setTransform(dpr, 0, 0, dpr, 0, 0);
            for (const b of birds)
                if (b.on && b.behind > 0)
                    drawBird(l, b, false, b.fade * b.behind);
            l.setTransform(1, 0, 0, 1, 0, 0);
            l.globalCompositeOperation = "destination-in";
            const mx = mask.width / camera.width, my = mask.height / camera.height;
            l.drawImage(mask, x0 * mx, y0 * my, (x1 - x0) * mx, (y1 - y0) * my, bx, by, bw, bh);
            l.globalCompositeOperation = "source-over";
            ctx.drawImage(behindLayer, bx, by, bw, bh, x0, y0, bw / dpr, bh / dpr);
        },
        drawReflections(ctx: SceneContext) {
            if (!camera)
                return;
            for (const b of birds) {
                if (!b.on)
                    continue;
                const yw = camera.horizonY + (camera.focal * camera.eyeHeight) / b.Z;
                const yr = 2 * yw - b.y;
                if (yr - b.size / 2 > camera.height || yr + b.size / 2 < camera.shoreY(b.x))
                    continue;
                let alpha = 0.6 * b.fade;
                const beyond = camera.skyMask ? b.behind : b.Z > bankDepth(b.x) ? 1 : 0;
                if (beyond > 0) {
                    const mirroredTop = 2 * camera.shoreY(b.x) - camera.treeTopY(b.x);
                    alpha *= 1 - beyond + beyond * clamp01((yr - mirroredTop) / Math.max(4, b.size * 0.5));
                }
                drawBird(ctx, b, true, alpha);
            }
        },
        touches() {
            touches.length = 0;
            return touches;
        },
        busy,
        settle() { },
    };
}

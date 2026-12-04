import { sceneCanvas, sceneContext, imageWidth, imageHeight, closeSceneImage, type SceneCanvas, type SceneContext, type SceneImage } from "./runtime.ts";
import { preparation, releaseCanvases, type Preparation } from "./preparation.ts";
import { clamp01, lerp, loadImage, makeNoise, smoothstep, type PhotoFrame } from "./kit.ts";
type Rgb = readonly [
    number,
    number,
    number
];
const DEG = Math.PI / 180;
type Local_1e87a6534183 = {
    h(s: number): number;
    w(s: number): number;
    tail: number;
    fork: number;
    dorsal: [
        number,
        number,
        number
    ];
    anal: [
        number,
        number,
        number
    ];
    amp: number;
    colors(dark: boolean): {
        back: Rgb;
        flank: Rgb;
        belly: Rgb;
        fin: Rgb;
        finAlpha: number;
        stripe?: Rgb;
    };
};
const bodyCurve = (s: number, peak: number, at: number, nose: number, tail: number) => {
    if (s <= at)
        return nose + (peak - nose) * Math.sin((s / at) * Math.PI / 2) ** 0.8;
    const k = (s - at) / (0.86 - at);
    return s >= 0.86 ? tail : tail + (peak - tail) * Math.cos(Math.min(1, k) * Math.PI / 2) ** 1.4;
};
const BAIT: Local_1e87a6534183 = {
    h: s => bodyCurve(s, 0.105, 0.38, 0.02, 0.022),
    w: s => bodyCurve(s, 0.055, 0.38, 0.012, 0.01),
    tail: 0.13, fork: 0.1, dorsal: [0.38, 0.52, 0.05], anal: [0.62, 0.74, 0.03], amp: 0.11,
    colors: dark => dark
        ? { back: [14, 26, 42], flank: [40, 66, 92], belly: [70, 100, 128], fin: [40, 60, 84], finAlpha: 0.35 }
        : { back: [26, 44, 54], flank: [70, 92, 98], belly: [120, 136, 136], fin: [70, 90, 96], finAlpha: 0.4 },
};
const YAWS = [0, 30, 55, 78] as const;
const PHASES = 10, SUB = 4, LEVELS = 3;
type Atlas = {
    levels: SceneCanvas[];
    cells: number[];
    flash: SceneCanvas[];
    fog: SceneCanvas[];
};
const make = (w: number, h: number) => { const c = sceneCanvas(); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
const rgb = (c: Rgb, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
function rasterFish(ctx: SceneContext, m: Local_1e87a6534183, phase: number, yaw: number, cx: number, cy: number, ppl: number, dark: boolean, paint: "body" | "flash", layer: SceneCanvas) {
    const th = yaw * DEG, ct = Math.cos(th), st = Math.sin(th);
    const N = 40;
    const lat = (s: number) => m.amp * (0.12 + s * s) * Math.sin(2 * Math.PI * phase - 5.2 * s) - m.amp * 0.12 * Math.sin(2 * Math.PI * phase);
    const u = (s: number) => ((0.5 - s) * ct - lat(s) * st) * ppl + cx;
    const col = m.colors(dark);
    const top: [
        number,
        number
    ][] = [], bottom: [
        number,
        number
    ][] = [];
    for (let i = 0; i <= N; i++) {
        const s = (i / N) * 0.88;
        top.push([u(s), cy - m.h(s) * ppl]);
        bottom.push([u(s), cy + m.h(s) * ppl * 0.92]);
    }
    const silhouette = (c: SceneContext) => {
        c.beginPath();
        top.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        for (let i = bottom.length - 1; i >= 0; i--)
            c.lineTo(bottom[i][0], bottom[i][1]);
        c.closePath();
        c.fill();
        if (st > 0.05)
            for (let i = 0; i <= N; i += 2) {
                const s = (i / N) * 0.88, w = m.w(s) * ppl * st, h = m.h(s) * ppl;
                c.beginPath();
                c.ellipse(u(s), cy - h * 0.04, Math.max(0.3, w), h * 0.96, 0, 0, Math.PI * 2);
                c.fill();
            }
    };
    const tailFin = () => {
        const s0 = 0.86, ds = 0.01;
        const slope = (lat(s0 + ds) - lat(s0 - ds)) / (2 * ds);
        const a = Math.atan(slope);
        const ang = th + a, ca = Math.cos(ang);
        const x0 = u(s0), y0 = cy;
        const L = 0.16 * ppl, span = m.tail * ppl, fork = m.fork * ppl;
        ctx.beginPath();
        ctx.moveTo(x0, y0 - m.h(s0) * ppl);
        ctx.quadraticCurveTo(x0 - L * 0.55 * ca, y0 - span * 0.7, x0 - L * ca, y0 - span);
        ctx.lineTo(x0 - (L - fork) * ca, y0);
        ctx.lineTo(x0 - L * ca, y0 + span);
        ctx.quadraticCurveTo(x0 - L * 0.55 * ca, y0 + span * 0.7, x0, y0 + m.h(s0) * ppl);
        ctx.closePath();
        ctx.fill();
    };
    const fin = ([a, b, hgt]: [
        number,
        number,
        number
    ], below: boolean) => {
        ctx.beginPath();
        const sgn = below ? 1 : -1;
        ctx.moveTo(u(a), cy + sgn * m.h(a) * ppl * 0.95);
        ctx.quadraticCurveTo(u(a + (b - a) * 0.3), cy + sgn * (m.h(a) + hgt * 1.1) * ppl, u(b), cy + sgn * (m.h(b) + hgt * 0.15) * ppl);
        ctx.lineTo(u(b), cy + sgn * m.h(b) * ppl * 0.9);
        ctx.closePath();
        ctx.fill();
    };
    if (paint === "flash") {
        ctx.save();
        ctx.fillStyle = "#fff";
        silhouette(ctx);
        ctx.globalCompositeOperation = "source-in";
        const g = ctx.createLinearGradient(0, cy - 0.12 * ppl, 0, cy + 0.12 * ppl);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(0.42, `rgba(245,250,255,${0.95 * (0.4 + 0.6 * ct)})`);
        g.addColorStop(0.7, `rgba(235,245,250,${0.6 * (0.4 + 0.6 * ct)})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(cx - ppl, cy - ppl, ppl * 2, ppl * 2);
        ctx.restore();
        return;
    }
    ctx.save();
    ctx.fillStyle = rgb(col.fin, col.finAlpha);
    tailFin();
    fin(m.dorsal, false);
    fin(m.anal, true);
    ctx.restore();
    const l = sceneContext(layer);
    if (!l)
        throw new Error("Fish body context unavailable");
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.globalCompositeOperation = "source-over";
    l.globalAlpha = 1;
    l.clearRect(0, 0, layer.width, layer.height);
    l.fillStyle = "#fff";
    silhouette(l);
    l.globalCompositeOperation = "source-in";
    const hMax = 0.17 * ppl;
    const g = l.createLinearGradient(0, cy - hMax, 0, cy + hMax);
    g.addColorStop(0, rgb(col.back));
    g.addColorStop(0.3, rgb(col.back));
    g.addColorStop(0.52, rgb(col.flank));
    g.addColorStop(0.8, rgb(col.belly));
    g.addColorStop(1, rgb(col.belly));
    l.fillStyle = g;
    l.fillRect(0, 0, layer.width, layer.height);
    if (col.stripe) {
        l.globalCompositeOperation = "source-atop";
        const sg = l.createLinearGradient(0, cy - 0.04 * ppl, 0, cy + 0.03 * ppl);
        sg.addColorStop(0, rgb(col.stripe, 0));
        sg.addColorStop(0.5, rgb(col.stripe, 0.55));
        sg.addColorStop(1, rgb(col.stripe, 0));
        l.fillStyle = sg;
        l.fillRect(0, 0, layer.width, layer.height);
    }
    const ex = u(0.09), ey = cy - m.h(0.09) * ppl * 0.2, er = 0.016 * ppl;
    if (er > 1.5) {
        l.globalCompositeOperation = "source-atop";
        l.fillStyle = dark ? "rgba(4,8,14,0.6)" : "rgba(16,22,26,0.55)";
        l.beginPath();
        l.arc(ex, ey, er, 0, Math.PI * 2);
        l.fill();
    }
    l.globalCompositeOperation = "source-atop";
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 160; i++) {
        const sx = rnd() * 0.85, x = u(sx), y = cy + (rnd() * 2 - 1) * m.h(sx) * ppl;
        l.fillStyle = rnd() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.06)";
        l.beginPath();
        l.ellipse(x, y, 0.02 * ppl, 0.012 * ppl, 0, 0, Math.PI * 2);
        l.fill();
    }
    l.strokeStyle = dark ? "rgba(0,0,0,0.25)" : "rgba(10,30,40,0.22)";
    l.lineWidth = 0.035 * ppl;
    l.beginPath();
    top.forEach(([x, y], i) => (i ? l.lineTo(x, y) : l.moveTo(x, y)));
    for (let i = bottom.length - 1; i >= 0; i--)
        l.lineTo(bottom[i][0], bottom[i][1]);
    l.closePath();
    l.stroke();
    ctx.drawImage(layer, 0, 0);
}
async function buildFishAtlas(job: Preparation, m: Local_1e87a6534183, pxPerLength: number, dark: boolean, fog: Rgb): Promise<Atlas | null> {
    const cell = Math.max(8, Math.ceil(pxPerLength * 1.25 / 4) * 4);
    const atlas = job.own(make(cell * PHASES, cell * YAWS.length)), flash = job.own(make(cell * PHASES, cell * YAWS.length));
    const actx = sceneContext(atlas), fctx = sceneContext(flash);
    const hi = job.own(make(cell * 4, cell * 4)), mid = job.own(make(cell * 2, cell * 2)), low = job.own(make(cell, cell));
    const body = job.own(make(hi.width, hi.height));
    const hctx = sceneContext(hi), mctx = sceneContext(mid), lctx = sceneContext(low);
    if (!actx || !fctx || !hctx || !mctx || !lctx)
        throw new Error("Fish atlas context unavailable");
    for (const c of [actx, fctx, mctx, lctx]) {
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = "high";
    }
    const ppl = pxPerLength * 4;
    for (let row = 0; row < YAWS.length; row++)
        for (let col = 0; col < PHASES; col++) {
            if (job.due())
                await job.checkpoint();
            for (const [paint, target] of [["body", actx], ["flash", fctx]] as const) {
                for (let k = 0; k < SUB; k++) {
                    if (job.due())
                        await job.checkpoint();
                    const phase = (col + (k + 0.5) / SUB * 0.6 - 0.3) / PHASES;
                    hctx.clearRect(0, 0, hi.width, hi.height);
                    rasterFish(hctx, m, phase, YAWS[row], hi.width / 2 + 0.06 * ppl, hi.height / 2, ppl, dark, paint, body);
                    mctx.clearRect(0, 0, mid.width, mid.height);
                    mctx.drawImage(hi, 0, 0, mid.width, mid.height);
                    lctx.clearRect(0, 0, cell, cell);
                    lctx.drawImage(mid, 0, 0, cell, cell);
                    target.globalCompositeOperation = "lighter";
                    target.globalAlpha = 1 / SUB;
                    target.drawImage(low, col * cell, row * cell);
                }
            }
        }
    releaseCanvases(hi, mid, low, body);
    const levels = [atlas], cells = [cell], flashes = [flash];
    for (let l = 1; l < LEVELS; l++) {
        const down = (src: SceneCanvas) => {
            const next = job.own(make(Math.ceil(src.width / 2), Math.ceil(src.height / 2))), n = sceneContext(next);
            if (n) {
                n.imageSmoothingEnabled = true;
                n.imageSmoothingQuality = "high";
                n.drawImage(src, 0, 0, next.width, next.height);
            }
            return next;
        };
        levels.push(down(levels[l - 1]));
        flashes.push(down(flashes[l - 1]));
        cells.push(cells[l - 1] / 2);
    }
    const fogs = levels.map(src => {
        const c = job.own(make(src.width, src.height)), x = sceneContext(c);
        if (x) {
            x.drawImage(src, 0, 0);
            x.globalCompositeOperation = "source-in";
            x.fillStyle = rgb(fog);
            x.fillRect(0, 0, c.width, c.height);
        }
        return c;
    });
    return { levels, cells, flash: flashes, fog: fogs };
}
const CLOSE_COUNT = 7, SHOAL_COUNT = 14;
const SPRITES = "/placeholder.svg";
const PW = 1774, PH = 887;
function readScaled(img: SceneImage | SceneCanvas, w: number, h: number): Float32Array | null {
    let src: SceneImage | SceneCanvas = img;
    let sw = "naturalWidth" in img ? imageWidth(img) : img.width, sh = "naturalHeight" in img ? imageHeight(img) : img.height;
    while (sw >= w * 2 && sh >= h * 2) {
        const half = make(Math.ceil(sw / 2), Math.ceil(sh / 2)), hx = sceneContext(half);
        if (!hx) {
            releaseCanvases(half);
            break;
        }
        hx.imageSmoothingEnabled = true;
        hx.imageSmoothingQuality = "high";
        hx.drawImage(src, 0, 0, half.width, half.height);
        if (src !== img)
            releaseCanvases(src);
        src = half;
        sw = half.width;
        sh = half.height;
    }
    const c = make(w, h), x = sceneContext(c, { willReadFrequently: true });
    if (!x) {
        releaseCanvases(c, src !== img ? src : null);
        return null;
    }
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = "high";
    x.drawImage(src, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, out = new Float32Array(w * h * 4);
    releaseCanvases(c, src !== img ? src : null);
    for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3] / 255;
        out[i] = d[i] * a;
        out[i + 1] = d[i + 1] * a;
        out[i + 2] = d[i + 2] * a;
        out[i + 3] = a;
    }
    return out;
}
function writeStraight(src: Float32Array, w: number, h: number, out: Uint8ClampedArray, ow: number, ox: number, oy: number) {
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4, o = ((oy + y) * ow + ox + x) * 4, a = src[i + 3];
            if (a < 0.002)
                continue;
            out[o] = src[i] / a;
            out[o + 1] = src[i + 1] / a;
            out[o + 2] = src[i + 2] / a;
            out[o + 3] = Math.min(255, a * 255);
        }
}
function soften(px: Float32Array, w: number, h: number, k: number) {
    if (k <= 0.001)
        return;
    const tmp = new Float32Array(px.length), side = Math.min(0.33, k);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
            for (let c = 0; c < 4; c++) {
                const i = (y * w + x) * 4 + c;
                const l = x > 0 ? px[i - 4] : 0, r = x < w - 1 ? px[i + 4] : 0;
                tmp[i] = px[i] * (1 - 2 * side) + (l + r) * side;
            }
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
            for (let c = 0; c < 4; c++) {
                const i = (y * w + x) * 4 + c;
                const u = y > 0 ? tmp[i - w * 4] : 0, d = y < h - 1 ? tmp[i + w * 4] : 0;
                px[i] = tmp[i] * (1 - 2 * side) + (u + d) * side;
            }
}
const BEATS = [{ amp: 0.028, wave: 5.2 }, { amp: 0.085, wave: 6 }] as const;
const BEAT_PHASES = 10;
const PHI = 0.42, YAW_GIVE = 0.22;
type Grade = {
    gain: Rgb;
    top: number;
    belly: number;
    warm: Rgb;
    haze: number;
    water: Rgb;
    blur: number;
    glint: number;
};
type FishAtlas = {
    canvas: SceneCanvas;
    cw: number;
    ch: number;
    len: number;
    views: number;
};
type Species = {
    views: readonly string[];
    yaw34: number;
    gain: Rgb;
    night?: Rgb;
};
const NIGHT_GAIN: Rgb = [0.15, 0.27, 0.42];
const CHROMIS: Species = { views: ["chromis-side", "chromis-34"], yaw34: 22 * DEG, gain: [0.5, 0.72, 0.76] };
const TANG: Species = { views: ["tang-side"], yaw34: 0, gain: [0.5, 0.6, 0.9], night: [0.07, 0.12, 0.36] };
const ANTHIAS: Species = { views: ["anthias-side", "anthias-34"], yaw34: 25 * DEG, gain: [0.58, 0.66, 0.82], night: [0.09, 0.15, 0.36] };
const SERGEANT: Species = { views: ["sergeant-side", "sergeant-34"], yaw34: 25 * DEG, gain: [0.5, 0.68, 0.8] };
type Grades = {
    day: Omit<Grade, "gain">;
    night: Omit<Grade, "gain">;
};
type Home = {
    u: number;
    v: number;
    len: number;
    depth: 0 | 1 | 2;
    species: Species;
    grade: Grades;
};
const water = (day: Rgb, night: Rgb, haze: number, blur: number): Grades => ({
    day: { top: 1.1, belly: 0.66, warm: [30, 18, 2], haze, water: day, blur, glint: 0.5 },
    night: { top: 1.6, belly: 0.48, warm: [12, 24, 40], haze: haze + 0.04, water: night, blur: blur + 0.1, glint: 0.3 },
});
const HOMES: readonly Home[] = [
    { u: 0.47, v: 0.775, len: 44, depth: 0, species: CHROMIS, grade: water([40, 128, 132], [28, 86, 114], 0.16, 0.25) },
    { u: 0.27, v: 0.7, len: 34, depth: 1, species: SERGEANT, grade: water([12, 122, 132], [3, 71, 103], 0.24, 0.4) },
    { u: 0.585, v: 0.705, len: 32, depth: 1, species: ANTHIAS, grade: water([22, 124, 134], [10, 81, 113], 0.26, 0.45) },
    { u: 0.7, v: 0.725, len: 38, depth: 1, species: TANG, grade: water([18, 118, 128], [7, 71, 101], 0.24, 0.4) },
    { u: 0.53, v: 0.715, len: 30, depth: 1, species: ANTHIAS, grade: water([30, 126, 134], [19, 87, 118], 0.26, 0.45) },
    { u: 0.5, v: 0.655, len: 20, depth: 2, species: CHROMIS, grade: water([10, 124, 134], [2, 64, 100], 0.42, 0.65) },
    { u: 0.38, v: 0.65, len: 19, depth: 2, species: SERGEANT, grade: water([10, 126, 136], [2, 65, 101], 0.42, 0.65) },
    { u: 0.64, v: 0.64, len: 18, depth: 2, species: CHROMIS, grade: water([8, 112, 126], [1, 57, 93], 0.44, 0.7) },
    { u: 0.445, v: 0.72, len: 28, depth: 1, species: TANG, grade: water([30, 128, 134], [10, 78, 108], 0.26, 0.45) },
    { u: 0.36, v: 0.735, len: 30, depth: 1, species: CHROMIS, grade: water([34, 128, 134], [12, 78, 108], 0.26, 0.45) }
];
const SPACING = { u: 0.06, v: 0.05 } as const;
const SHOAL = { species: CHROMIS, len: 22, v: [0.5, 0.58] as const, cruise: 0.55, grade: water([12, 124, 136], [2, 64, 101], 0.32, 0.5) };
const CORAL_TOP = [0.4, 0.45, 0.55, 0.69, 0.66, 0.75, 0.79, 0.78, 0.77, 0.83, 0.84, 0.77, 0.78, 0.82, 0.8, 0.74, 0.7, 0.62, 0.5, 0.42, 0.4];
const coralTop = (u: number) => {
    const k = clamp01(u) * (CORAL_TOP.length - 1), i = Math.min(CORAL_TOP.length - 2, Math.floor(k));
    return CORAL_TOP[i] + (CORAL_TOP[i + 1] - CORAL_TOP[i]) * (k - i);
};
type View = {
    px: Float32Array;
    w: number;
    h: number;
    xT: number;
    xS: number;
    yT: number;
    yB: number;
};
function readView(img: SceneImage, len: number): View | null {
    const nw = imageWidth(img), nh = imageHeight(img);
    if (!nw || !nh)
        return null;
    const w = Math.max(8, Math.round(len / 0.96)), h = Math.max(4, Math.round((w * nh) / nw));
    const px = readScaled(img, w, h);
    if (!px)
        return null;
    let xT = w, xS = 0, yT = h, yB = 0;
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            if (px[(y * w + x) * 4 + 3] < 0.4)
                continue;
            if (x < xT)
                xT = x;
            if (x > xS)
                xS = x;
            if (y < yT)
                yT = y;
            if (y > yB)
                yB = y;
        }
    return xS > xT && yB > yT ? { px, w, h, xT, xS, yT, yB } : null;
}
function warpPose(v: View, amp: number, wave: number, phase: number, g: Grade, acc: Float32Array, cw: number, ch: number, offX: number, offY: number) {
    const { px, w, h, xT, xS, yT, yB } = v, len = Math.max(1, xS - xT), ph = 2 * Math.PI * phase;
    const lat = new Float32Array(w), ang = new Float32Array(w), xd = new Float32Array(w), dyc = new Float32Array(w);
    for (let x = 0; x < w; x++) {
        const s = (xS - x) / len;
        lat[x] = amp * smoothstep(0.3, 1.05, s) * Math.sin(ph - wave * s);
    }
    for (let x = 0; x < w; x++) {
        const a = lat[Math.max(0, x - 1)], b = lat[Math.min(w - 1, x + 1)];
        ang[x] = Math.atan(((a - b) * len) / 2);
        dyc[x] = PHI * lat[x] * len;
    }
    xd[w - 1] = w - 1;
    for (let x = w - 2; x >= 0; x--)
        xd[x] = x >= xS ? x : xd[x + 1] - Math.cos(ang[x]) + YAW_GIVE * (lat[x] - lat[x + 1]) * len;
    const W2 = cw * 2, H2 = ch * 2, hy = Math.max(1, yB - yT);
    let xi = 0;
    for (let xc = 0; xc < W2; xc++) {
        const X = xc - offX;
        if (X < xd[0] || X > xd[w - 1])
            continue;
        while (xi < w - 2 && xd[xi + 1] < X)
            xi++;
        const span = xd[xi + 1] - xd[xi], fx = span > 1e-6 ? clamp01((X - xd[xi]) / span) : 0;
        const xs = xi + fx, dy = dyc[xi] + (dyc[xi + 1] - dyc[xi]) * fx, an = ang[xi] + (ang[xi + 1] - ang[xi]) * fx;
        const s = (xS - xs) / len;
        const glint = g.glint * smoothstep(0.72, 0.9, s) * Math.exp(-(((an - 0.3) / 0.12) ** 2));
        const x0 = Math.floor(xs), tx = xs - x0;
        for (let yc = 0; yc < H2; yc++) {
            const ys = yc - offY - dy, y0 = Math.floor(ys), ty = ys - y0;
            if (y0 < -1 || y0 >= h)
                continue;
            let r = 0, gg = 0, b = 0, a = 0;
            for (let k = 0; k < 4; k++) {
                const sx = x0 + (k & 1), sy = y0 + (k >> 1);
                if (sx < 0 || sx >= w || sy < 0 || sy >= h)
                    continue;
                const wgt = ((k & 1) ? tx : 1 - tx) * ((k >> 1) ? ty : 1 - ty), i = (sy * w + sx) * 4;
                r += px[i] * wgt;
                gg += px[i + 1] * wgt;
                b += px[i + 2] * wgt;
                a += px[i + 3] * wgt;
            }
            if (a < 0.003)
                continue;
            const yr = (ys - yT) / hy;
            const lt = g.top + (g.belly - g.top) * smoothstep(0.08, 0.95, yr), up = 1 - smoothstep(0, 0.5, yr);
            r = r * g.gain[0] * lt + g.warm[0] * a * up + 230 * a * glint;
            gg = gg * g.gain[1] * lt + g.warm[1] * a * up + 240 * a * glint;
            b = b * g.gain[2] * lt + g.warm[2] * a * up + 235 * a * glint;
            r = r * (1 - g.haze) + g.water[0] * a * g.haze;
            gg = gg * (1 - g.haze) + g.water[1] * a * g.haze;
            b = b * (1 - g.haze) + g.water[2] * a * g.haze;
            const o = ((yc >> 1) * cw + (xc >> 1)) * 4, cap = 255 * a;
            acc[o] += 0.25 * Math.min(cap, r);
            acc[o + 1] += 0.25 * Math.min(cap, gg);
            acc[o + 2] += 0.25 * Math.min(cap, b);
            acc[o + 3] += 0.25 * a;
        }
    }
}
async function bakeFish(job: Preparation, images: SceneImage[], len: number, g: Grade, alive: () => boolean): Promise<FishAtlas | null> {
    const views: View[] = [];
    for (const img of images) {
        const v = readView(img, len * 2);
        if (!v)
            return null;
        views.push(v);
    }
    const L2 = views[0].xS - views[0].xT;
    const padX = Math.ceil(0.04 * L2) + 2, padY = Math.ceil(0.07 * L2) + 2;
    const W2 = Math.max(...views.map(v => v.w)) + padX * 2, H2 = Math.max(...views.map(v => v.h)) + padY * 2;
    const cw = Math.ceil(W2 / 2), ch = Math.ceil(H2 / 2);
    const rows = views.length * BEATS.length;
    const canvas = job.own(make(cw * BEAT_PHASES, ch * rows)), cx = sceneContext(canvas);
    if (!cx)
        throw new Error("Photo fish context unavailable");
    const image = cx.createImageData(canvas.width, canvas.height), acc = new Float32Array(cw * ch * 4);
    for (let vi = 0; vi < views.length; vi++)
        for (let bi = 0; bi < BEATS.length; bi++) {
            const v = views[vi], row = vi * BEATS.length + bi;
            const offX = (cw * 2 - v.w) / 2, offY = (ch * 2 - v.h) / 2;
            for (let p = 0; p < BEAT_PHASES; p++) {
                if (job.due())
                    await job.checkpoint();
                acc.fill(0);
                warpPose(v, BEATS[bi].amp, BEATS[bi].wave, p / BEAT_PHASES, g, acc, cw, ch, offX, offY);
                soften(acc, cw, ch, g.blur * 0.3);
                writeStraight(acc, cw, ch, image.data, canvas.width, p * cw, row * ch);
            }
            await job.checkpoint();
            if (!alive())
                return null;
        }
    cx.putImageData(image, 0, 0);
    return { canvas, cw, ch, len: L2 / 2, views: views.length };
}
type Turning = {
    psi: number;
    turnFrom: number;
    turnTo: number;
    turnT: number;
    turnDur: number;
};
type CloseFish = Turning & {
    home: Home;
    sp: Species | null;
    x: number;
    y: number;
    vx: number;
    vy: number;
    gx: number;
    gy: number;
    nextGoal: number;
    pitch: number;
    phase: number;
    dart: number;
    dartDir: number;
    burst: number;
    nextDart: number;
    seed: number;
    fade: number;
    sx: number;
    sy: number;
    svx: number;
    svy: number;
    day: FishAtlas | null;
    night: FishAtlas | null;
    baked: number;
};
type ShoalFish = Turning & {
    ox: number;
    oy: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    dir: number;
    turnAt: number;
    pitch: number;
    phase: number;
    seed: number;
    size: number;
    sx: number;
    sy: number;
};
type Shoal = {
    species: Species;
    sp: Species | null;
    len: number;
    grade: Grades;
    half: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    dir: number;
    zone: readonly [
        number,
        number,
        number,
        number
    ];
    nextFlip: number;
    lock: number;
    fish: ShoalFish[];
    day: FishAtlas | null;
    night: FishAtlas | null;
    baked: number;
    fade: number;
};
type Fish = {
    X: number;
    Y: number;
    Z: number;
    vx: number;
    vy: number;
    vz: number;
    phase: number;
    heading: number;
    turn: number;
    seed: number;
    sx: number;
    sy: number;
    svx: number;
    svy: number;
};
export function makeSeaLife(random: () => number, owner: SceneCanvas) {
    const noise = makeNoise(random, 113);
    let width = 0, height = 0, dpr = 1, dark = false, F = 1, cx = 0, cy = 0;
    let frame: PhotoFrame | null = null;
    let bait: Atlas | null = null;
    const school: Fish[] = [];
    const target = { X: 0, Y: 0, Z: 14, next: 0 };
    const BAIT_LEN = 0.11;
    const close: CloseFish[] = [];
    let shoal: Shoal | null = null;
    let images: Record<string, SceneImage | null> | null = null;
    let ready: Promise<void> = Promise.resolve();
    let bakeToken = 0;
    let disposed = false;
    const prep = preparation(owner);
    const releaseAtlas = (a: Atlas | null) => releaseCanvases(a?.levels, a?.flash, a?.fog);
    const toScreen = (X: number, Y: number, Z: number, out: {
        x: number;
        y: number;
    }) => {
        out.x = cx + (F * X) / Z;
        out.y = cy - (F * Y) / Z;
    };
    const toWorld = (u: number, v: number, Z: number) => {
        if (!frame)
            return { X: 0, Y: 0 };
        return { X: ((frame.x(u) - cx) * Z) / F, Y: ((cy - frame.y(v)) * Z) / F };
    };
    const seedSchool = () => {
        school.length = 0;
        const area = width * height;
        const count = Math.round(Math.min(20, Math.max(10, area / 50000)));
        placeTarget(true);
        for (let i = 0; i < count; i++) {
            const a = random() * Math.PI * 2, r = Math.sqrt(random()) * 0.8;
            school.push({
                X: target.X + Math.cos(a) * r, Y: target.Y + (random() - 0.5) * 0.9, Z: target.Z + Math.sin(a) * r * 1.5,
                vx: 0.45, vy: 0, vz: 0, phase: random(), heading: 0, turn: 0, seed: random() * 80,
                sx: 0, sy: 0, svx: 0, svy: 0,
            });
        }
    };
    const placeTarget = (first: boolean) => {
        const Z = lerp([11, 16], random());
        const w = toWorld(lerp([0.22, 0.8], random()), lerp([0.2, 0.46], random()), Z);
        target.X = w.X;
        target.Y = w.Y;
        target.Z = Z;
        target.next = (first ? 0 : target.next) + 5 + random() * 9;
    };
    const fishLen = (f: CloseFish) => Math.min(f.home.len * (frame?.scale ?? 1), 0.06 * height);
    const seedClose = () => {
        close.length = 0;
        if (!frame || CLOSE_COUNT <= 0)
            return;
        const u0 = frame.u(0) + 0.05, u1 = frame.u(width) - 0.05;
        const count = Math.min(CLOSE_COUNT, width < height ? 4 : width >= 1000 ? 7 : 5);
        for (const home of HOMES) {
            if (close.length >= count)
                break;
            if (home.u < u0 || home.u > u1)
                continue;
            if (close.some(f => Math.abs(f.home.u - home.u) < SPACING.u && Math.abs(f.home.v - home.v) < SPACING.v))
                continue;
            const x = home.u * PW, y = home.v * PH, face = random() < 0.5 ? 0 : Math.PI;
            close.push({
                home, sp: null, x, y, vx: 0, vy: 0, gx: x, gy: y, nextGoal: 0.5 + random() * 3, psi: face, turnFrom: face, turnTo: face, turnT: 1, turnDur: 1,
                pitch: 0, phase: random(), dart: 0, dartDir: 1, burst: 0, nextDart: 3 + random() * 6, seed: random() * 80, fade: 0,
                sx: 0, sy: 0, svx: 0, svy: 0, day: null, night: null, baked: 0,
            });
        }
        close.sort((a, b) => b.home.depth - a.home.depth);
    };
    const startTurn = (f: Turning, dir: number, dur: number) => {
        f.turnFrom = f.psi;
        f.turnTo = dir > 0 ? 0 : Math.PI;
        f.turnT = 0;
        f.turnDur = dur;
    };
    const facing = (f: CloseFish) => (Math.cos(f.turnT < f.turnDur ? f.turnTo : f.psi) >= 0 ? 1 : -1);
    const NAMES = ["chromis-side", "chromis-34", "tang-side", "anthias-side", "anthias-34", "sergeant-side", "sergeant-34"] as const;
    const load = async (signal: AbortSignal) => {
        if (images)
            return;
        const list = await Promise.all(NAMES.map(n => loadImage(`${SPRITES}${n}.webp`, signal)));
        if (disposed || signal.aborted) {
            list.forEach(closeSceneImage);
            return;
        }
        if (typeof document === "undefined" && list.some(image => !image)) {
            list.forEach(closeSceneImage);
            throw new Error("Worker fish atlas source unavailable");
        }
        const out: Record<string, SceneImage | null> = {};
        NAMES.forEach((n, i) => { out[n] = list[i]; });
        images = out;
    };
    const bake = () => {
        const token = ++bakeToken, alive = () => token === bakeToken;
        ready = prep.run(async (job) => {
            const nearBait = (F * BAIT_LEN) / 6;
            const nextBait = await buildFishAtlas(job, BAIT, Math.min(48, nearBait * dpr * 1.1), dark, dark ? [14, 30, 46] : [96, 146, 142]);
            await load(job.signal);
            job.check();
            const pick = (sp: Species) => [sp, CHROMIS].find(s => s.views.every(n => images?.[n])) ?? null;
            const pair = async (sp: Species, len: number, grade: Grades) => {
                const imgs = sp.views.map(n => images?.[n] as SceneImage);
                const day = await bakeFish(job, imgs, len, { ...grade.day, gain: sp.gain }, alive);
                const night = day && (await bakeFish(job, imgs, len, { ...grade.night, gain: sp.night ?? NIGHT_GAIN }, alive));
                if (!day || !night) {
                    releaseCanvases(day?.canvas, night?.canvas);
                    return null;
                }
                return { day, night };
            };
            const done: (() => void)[] = [];
            for (const f of close) {
                const len = Math.max(6, Math.round(fishLen(f) * dpr)), sp = pick(f.home.species);
                if (!sp || (f.baked && Math.abs(f.baked - len) / len < 0.12))
                    continue;
                const art = await pair(sp, len, f.home.grade);
                if (!alive())
                    return;
                if (art)
                    done.push(() => { releaseCanvases(f.day?.canvas, f.night?.canvas); f.day = art.day; f.night = art.night; f.baked = len; f.sp = sp; });
            }
            const s = shoal;
            if (s) {
                const len = Math.max(6, Math.round(s.len * (frame?.scale ?? 1) * dpr * 1.1)), sp = pick(s.species);
                if (sp && !(s.baked && Math.abs(s.baked - len) / len < 0.12)) {
                    const art = await pair(sp, len, s.grade);
                    if (!alive())
                        return;
                    if (art)
                        done.push(() => { releaseCanvases(s.day?.canvas, s.night?.canvas); s.day = art.day; s.night = art.night; s.baked = len; s.sp = sp; });
                }
            }
            job.check();
            releaseAtlas(bait);
            bait = nextBait;
            for (const apply of done)
                apply();
        });
    };
    function stepClose(f: CloseFish, dt: number, t: number) {
        const L = f.home.len, hx = f.home.u * PW, hy = f.home.v * PH, calm = dark ? 0.7 : 1;
        if (f.day)
            f.fade = Math.min(1, f.fade + dt / 1.5);
        const turning = f.turnT < f.turnDur;
        if (turning) {
            f.turnT = Math.min(f.turnDur, f.turnT + dt);
            const k = f.turnT / f.turnDur, e = 0.5 - 0.5 * Math.cos(Math.PI * k);
            f.psi = f.turnFrom + (f.turnTo - f.turnFrom) * e;
        }
        else {
            const base = Math.cos(f.turnTo) >= 0 ? 0 : Math.PI;
            f.psi = base + 0.3 * noise(t * 0.13 + f.seed);
        }
        const face = facing(f);
        if (t >= f.nextGoal && f.dart <= 0) {
            f.gx = hx + (random() - 0.5) * 3 * L;
            f.gy = hy + (random() - 0.5) * 0.9 * L;
            f.nextGoal = t + (2.5 + random() * 4) / calm;
        }
        if (f.dart <= 0 && t >= f.nextDart && !turning) {
            let dir = random() < 0.6 ? face : -face;
            const reach = (2.4 + random() * 1.6) * L;
            if (Math.abs(f.x + dir * reach - hx) > 3.6 * L)
                dir = -dir;
            f.dartDir = dir;
            f.dart = 1;
            f.burst = 0.16;
            f.gx = f.x + dir * reach;
            f.gy = f.y + (random() - 0.5) * 0.7 * L;
            f.nextGoal = t + 2.5 + random() * 2;
            if (dir !== face)
                startTurn(f, dir, 0.17);
            f.nextDart = t + (7 + random() * 9) / calm;
        }
        let ax: number, ay: number;
        if (f.dart > 0 && f.turnT >= f.turnDur) {
            if (f.burst > 0) {
                f.burst -= dt;
                ax = f.dartDir * 30 * L * calm;
                ay = (f.gy - f.y) * 2;
            }
            else {
                const drag = Math.exp(-3.2 * dt);
                f.vx *= drag;
                f.vy *= drag;
                ax = 0;
                ay = 0;
                if (Math.hypot(f.vx, f.vy) < 0.4 * L)
                    f.dart = 0;
            }
        }
        else {
            ax = (f.gx - f.x) * 0.8 - f.vx * 1.6 + 0.14 * L * noise(t * 0.4 + f.seed + 3);
            ay = (f.gy - f.y) * 0.8 - f.vy * 1.8 + 0.08 * L * noise(t * 0.37 + f.seed + 11);
            if (!turning && f.dart <= 0 && Math.abs(f.gx - f.x) > 0.9 * L && Math.sign(f.gx - f.x) !== face)
                startTurn(f, -face, 0.42 + random() * 0.2);
        }
        f.vx += ax * dt;
        f.vy += ay * dt;
        const sp = Math.hypot(f.vx, f.vy), vmax = (f.dart > 0 ? 5 : 0.5) * L * calm;
        if (sp > vmax) {
            f.vx *= vmax / sp;
            f.vy *= vmax / sp;
        }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        const floor = coralTop(f.x / PW) * PH - 0.35 * L;
        if (f.y > floor) {
            f.y = floor;
            f.vy = Math.min(0, f.vy);
        }
        if (f.y < hy - 1.4 * L) {
            f.y = hy - 1.4 * L;
            f.vy = Math.max(0, f.vy);
        }
        f.pitch += (Math.max(-0.22, Math.min(0.22, Math.atan2(-f.vy, Math.abs(f.vx) + 0.6 * L))) + 0.05 * noise(t * 0.3 + f.seed + 21) - f.pitch) * Math.min(1, dt * 4);
        const swim = f.dart > 0 || turning || sp > 0.9 * L;
        f.phase += dt * calm * (f.dart > 0 ? 6.5 : turning ? 3.2 : swim ? 3 : 1.3 + 1.5 * (sp / L));
        if (frame) {
            const x = frame.x(f.x / PW), y = frame.y(f.y / PH);
            if (dt > 0) {
                f.svx = (x - f.sx) / dt;
                f.svy = (y - f.sy) / dt;
            }
            f.sx = x;
            f.sy = y;
        }
    }
    function drawPhoto(ctx: SceneContext, atlas: FishAtlas, x: number, y: number, len: number, psi: number, pitch: number, phase: number, swim: boolean, alpha: number, cos34: number, smear: number, ux: number, uy: number) {
        const k = len / atlas.len;
        const reach = Math.max(atlas.cw, atlas.ch) * k * (1 + smear) * 0.75;
        if (x + reach < 0 || x - reach > width || y + reach < 0 || y - reach > height)
            return;
        const c = Math.cos(psi), ac = Math.abs(c), face = c >= 0 ? 1 : -1;
        const col = Math.floor((((phase % 1) + 1) % 1) * BEAT_PHASES) % BEAT_PHASES;
        const ang = -pitch * face, ca = Math.cos(ang), sa = Math.sin(ang);
        const as = 1 + smear * ux * ux, bs = smear * ux * uy, ds = 1 + smear * uy * uy;
        const r00 = (as * ca + bs * sa) * k * dpr, r10 = (bs * ca + ds * sa) * k * dpr;
        const r01 = (-as * sa + bs * ca) * k * dpr, r11 = (-bs * sa + ds * ca) * k * dpr;
        const tx = x * dpr, ty = y * dpr;
        for (let vi = 0; vi < atlas.views; vi++) {
            const w = vi === 0 ? 1 : 1 - smoothstep(0.9, 0.985, ac);
            if (w <= 0.01)
                continue;
            const sx = Math.max(0.16, vi === 0 ? ac : Math.min(1, ac / cos34)) * face;
            ctx.setTransform(r00 * sx, r10 * sx, r01, r11, tx, ty);
            ctx.globalAlpha = alpha * w;
            const row = (vi * BEATS.length + (swim ? 1 : 0)) * atlas.ch;
            ctx.drawImage(atlas.canvas, col * atlas.cw, row, atlas.cw, atlas.ch, -atlas.cw / 2, -atlas.ch / 2, atlas.cw, atlas.ch);
        }
    }
    function drawClose(ctx: SceneContext, f: CloseFish) {
        const atlas = dark ? f.night : f.day;
        if (!atlas || f.fade <= 0.01)
            return;
        const L = fishLen(f), sp = Math.hypot(f.vx, f.vy), swim = f.dart > 0 || f.turnT < f.turnDur || sp > 0.9 * f.home.len;
        const speed = Math.hypot(f.svx, f.svy), smear = speed > 0 ? (speed * 0.5) / 24 / Math.max(1, L) : 0;
        const ux = speed > 0 ? f.svx / speed : 0, uy = speed > 0 ? f.svy / speed : 0;
        drawPhoto(ctx, atlas, f.sx, f.sy, L, f.psi, f.pitch, f.phase, swim, f.fade, Math.cos((f.sp ?? f.home.species).yaw34), smear > 0.04 ? smear : 0, ux, uy);
    }
    const shoalZone = (half: number): [
        number,
        number,
        number,
        number
    ] => {
        const xa = Math.max(frame?.u(0) ?? 0, 0.18) * PW + 0.3 * half, xb = Math.min(frame?.u(width) ?? 1, 0.82) * PW - 0.3 * half;
        const mid = (xa + xb) / 2;
        return [Math.min(xa, mid - 1), Math.max(xb, mid + 1), SHOAL.v[0] * PH, SHOAL.v[1] * PH];
    };
    const seedShoal = () => {
        shoal = null;
        if (!frame || SHOAL_COUNT <= 0)
            return;
        const L = SHOAL.len, n = Math.min(SHOAL_COUNT, width < height ? 9 : 14), spread = Math.sqrt(n / 12), half = 3.1 * L * spread;
        const [x0, x1, y0, y1] = shoalZone(half), dir = random() < 0.5 ? -1 : 1;
        const sx = lerp([x0, x1], 0.3 + 0.4 * random()), sy = lerp([y0, y1], random()), cruise = SHOAL.cruise * L;
        const fish: ShoalFish[] = [];
        for (let i = 0; i < n; i++) {
            const a = i * 2.39996 + random() * 0.6, r = Math.sqrt((i + 0.5) / n) * (0.85 + 0.3 * random()), face = dir > 0 ? 0 : Math.PI;
            const ox = Math.cos(a) * r * half, oy = Math.sin(a) * r * 1.3 * L * spread;
            fish.push({
                ox, oy, x: sx + ox, y: sy + oy, vx: dir * cruise, vy: 0, dir, turnAt: -1, psi: face, turnFrom: face, turnTo: face,
                turnT: 1, turnDur: 1, pitch: 0, phase: random(), seed: random() * 80, size: lerp([0.86, 1.1], random()), sx: 0, sy: 0,
            });
        }
        shoal = {
            species: SHOAL.species, sp: null, len: L, grade: SHOAL.grade, half, x: sx, y: sy, vx: dir * cruise, vy: 0, dir,
            zone: [x0, x1, y0, y1], nextFlip: 10 + random() * 12, lock: 0, fish, day: null, night: null, baked: 0, fade: 0,
        };
    };
    function stepShoal(s: Shoal, dt: number, t: number) {
        if (s.day)
            s.fade = Math.min(1, s.fade + dt / 2);
        const L = s.len, calm = dark ? 0.7 : 1, cruise = SHOAL.cruise * L * calm, [x0, x1, y0, y1] = s.zone;
        if (t >= s.lock && (t >= s.nextFlip || (s.dir > 0 && s.x > x1) || (s.dir < 0 && s.x < x0))) {
            const old = s.dir;
            s.dir = -old;
            s.lock = t + 6;
            s.nextFlip = t + (18 + random() * 17) / calm;
            for (const f of s.fish)
                f.turnAt = t + 0.05 + 0.5 * clamp01(0.5 - ((f.x - s.x) * old) / (2 * s.half));
        }
        s.vx += (s.dir * cruise - s.vx) * Math.min(1, dt * 0.7);
        const vyGoal = (0.22 * calm * noise(t * 0.07 + 31) + (s.y < y0 ? 0.3 : s.y > y1 ? -0.3 : 0)) * L;
        s.vy += (vyGoal - s.vy) * Math.min(1, dt * 0.8);
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const min2 = (1.15 * L) ** 2, vmax = 1.6 * L * calm;
        for (const f of s.fish) {
            if (f.turnAt >= 0 && t >= f.turnAt) {
                f.turnAt = -1;
                f.dir = s.dir;
                startTurn(f, f.dir, 0.36 + random() * 0.16);
            }
            const turned = f.dir === s.dir && f.turnT >= f.turnDur;
            const tx = s.x + f.ox + 0.4 * L * noise(t * 0.12 + f.seed), ty = s.y + f.oy + 0.25 * L * noise(t * 0.11 + f.seed + 7);
            let ax = (tx - f.x) * 0.8 + (s.vx - f.vx) * 1.3, ay = (ty - f.y) * 0.8 + (s.vy - f.vy) * 1.3;
            if (!turned)
                ax = -f.vx * 2.5;
            for (const o of s.fish) {
                if (o === f)
                    continue;
                const dx = f.x - o.x, dy = (f.y - o.y) * 1.6, d2 = dx * dx + dy * dy;
                if (d2 < min2 && d2 > 1e-4) {
                    const k = (((min2 - d2) / min2) * 2.2 * L) / Math.sqrt(d2);
                    ax += dx * k;
                    ay += dy * k;
                }
            }
            f.vx += ax * dt;
            f.vy += ay * dt;
            if (turned && f.vx * f.dir < 0)
                f.vx *= Math.exp(-6 * dt);
            const sp = Math.hypot(f.vx, f.vy);
            if (sp > vmax) {
                f.vx *= vmax / sp;
                f.vy *= vmax / sp;
            }
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            if (f.turnT < f.turnDur) {
                f.turnT = Math.min(f.turnDur, f.turnT + dt);
                const k = f.turnT / f.turnDur;
                f.psi = f.turnFrom + (f.turnTo - f.turnFrom) * (0.5 - 0.5 * Math.cos(Math.PI * k));
            }
            else
                f.psi = (f.dir > 0 ? 0 : Math.PI) + 0.22 * noise(t * 0.16 + f.seed + 3);
            f.pitch += (Math.max(-0.25, Math.min(0.25, Math.atan2(-f.vy, Math.abs(f.vx) + 0.6 * L))) - f.pitch) * Math.min(1, dt * 4);
            f.phase += dt * calm * (2.4 + 1.4 * Math.min(1.5, Math.hypot(f.vx, f.vy) / L));
            if (frame) {
                f.sx = frame.x(f.x / PW);
                f.sy = frame.y(f.y / PH);
            }
        }
    }
    function drawShoal(ctx: SceneContext, s: Shoal) {
        const atlas = dark ? s.night : s.day;
        if (!frame || !atlas || s.fade <= 0.01)
            return;
        const base = s.len * frame.scale;
        if (base < 7)
            return;
        const cos34 = Math.cos((s.sp ?? s.species).yaw34);
        for (const f of s.fish)
            drawPhoto(ctx, atlas, f.sx, f.sy, base * f.size, f.psi, f.pitch, f.phase, true, s.fade, cos34, 0, 0, 0);
    }
    const tmp = { x: 0, y: 0 };
    function stepFish(b: Fish, ax: number, ay: number, az: number, dt: number, vmax: number) {
        b.vx += ax * dt;
        b.vy += ay * dt;
        b.vz += az * dt;
        const sp = Math.hypot(b.vx, b.vy, b.vz);
        if (sp > vmax) {
            b.vx *= vmax / sp;
            b.vy *= vmax / sp;
            b.vz *= vmax / sp;
        }
        b.X += b.vx * dt;
        b.Y += b.vy * dt;
        b.Z += b.vz * dt;
        const heading = Math.atan2(b.vz, b.vx);
        let dh = heading - b.heading;
        if (dh > Math.PI)
            dh -= Math.PI * 2;
        else if (dh < -Math.PI)
            dh += Math.PI * 2;
        b.turn += (Math.abs(dh) / Math.max(dt, 1e-3) - b.turn) * Math.min(1, dt * 6);
        b.heading = heading;
        toScreen(b.X, b.Y, b.Z, tmp);
        b.svx = (tmp.x - b.sx) / Math.max(dt, 1e-3);
        b.svy = (tmp.y - b.sy) / Math.max(dt, 1e-3);
        b.sx = tmp.x;
        b.sy = tmp.y;
    }
    function step(dt: number, t: number) {
        if (!frame || dt <= 0)
            return;
        if (t >= target.next)
            placeTarget(false);
        const calm = dark ? 0.7 : 1;
        let mx = 0, my = 0, mz = 0, ax = 0, ay = 0, az = 0;
        for (const b of school) {
            mx += b.X;
            my += b.Y;
            mz += b.Z;
            ax += b.vx;
            ay += b.vy;
            az += b.vz;
        }
        const n = Math.max(1, school.length);
        mx /= n;
        my /= n;
        mz /= n;
        ax /= n;
        ay /= n;
        az /= n;
        for (const b of school) {
            let sx = 0, sy = 0, sz = 0;
            for (const o of school) {
                if (o === b)
                    continue;
                const dx = b.X - o.X, dy = b.Y - o.Y, dz = (b.Z - o.Z) * 0.7, d2 = dx * dx + dy * dy + dz * dz;
                if (d2 < 0.025 && d2 > 1e-6) {
                    const k = (0.025 - d2) / 0.025 / Math.sqrt(d2);
                    sx += dx * k;
                    sy += dy * k;
                    sz += dz * k;
                }
            }
            const gx = target.X - b.X, gy = target.Y - b.Y, gz = target.Z - b.Z, gd = Math.hypot(gx, gy, gz) + 1;
            const fx = sx * 1.6 + (ax - b.vx) * 1.4 + (mx - b.X) * 0.45 + (gx / gd) * 0.5 + 0.25 * noise(t * 0.5 + b.seed);
            const fy = sy * 1.6 + (ay - b.vy) * 1.4 + (my - b.Y) * 0.6 + (gy / gd) * 0.35 + 0.12 * noise(t * 0.5 + b.seed + 9);
            const fz = sz * 1.6 + (az - b.vz) * 1.4 + (mz - b.Z) * 0.3 + (gz / gd) * 0.4 + 0.25 * noise(t * 0.5 + b.seed + 17);
            const sp = Math.hypot(b.vx, b.vy, b.vz);
            const cruise = 0.35 * calm, push = sp < cruise ? (cruise - sp) * 2 : 0;
            stepFish(b, fx + (b.vx / (sp || 1)) * push, fy, fz + (b.vz / (sp || 1)) * push, dt, 1.2 * calm);
            b.vy *= 1 - dt * 0.8;
            b.Z = Math.max(9, Math.min(20, b.Z));
            b.phase += dt * calm * (3.2 + 5 * Math.min(1, sp / 1.2));
        }
        for (const f of close)
            stepClose(f, dt, t);
        if (shoal)
            stepShoal(shoal, dt, t);
    }
    function drawFish(ctx: SceneContext, atlas: Atlas, b: Fish, len: number, alpha: number, flash: number, blur: number) {
        if (alpha < 0.01)
            return;
        const size = (F * len * 1.25) / b.Z;
        const speed = Math.hypot(b.svx, b.svy);
        let k = speed > 0 ? (speed * 0.5 / 24) / Math.max(1, size * 0.8) : 0;
        if (k < 0.05)
            k = 0;
        const reach = size * (1 + k) * 0.75;
        if (b.sx + reach < 0 || b.sx - reach > width || b.sy + reach < 0 || b.sy - reach > height)
            return;
        const off = Math.abs(Math.atan2(Math.abs(b.vz), Math.abs(b.vx))) / DEG;
        let row = 0;
        for (let i = 1; i < YAWS.length; i++)
            if (Math.abs(off - YAWS[i]) < Math.abs(off - YAWS[row]))
                row = i;
        const col = Math.floor((((b.phase % 1) + 1) % 1) * PHASES) % PHASES;
        const backing = size * dpr * (1 + blur);
        let level = 0;
        while (level < LEVELS - 1 && atlas.cells[level + 1] >= backing * 0.9)
            level++;
        if (blur > 0.6 && level < LEVELS - 1)
            level++;
        const cell = atlas.cells[level];
        const flip = b.vx < 0 ? -1 : 1;
        const pitch = Math.max(-0.45, Math.min(0.45, Math.atan2(-b.vy, Math.hypot(b.vx, b.vz) + 0.05))) * flip;
        const ux = speed > 0 ? b.svx / speed : 0, uy = speed > 0 ? b.svy / speed : 0;
        const ca = Math.cos(pitch), sa = Math.sin(pitch);
        const as = 1 + k * ux * ux, bs = k * ux * uy, ds = 1 + k * uy * uy;
        const r00 = (as * ca + bs * sa) * flip * dpr, r10 = (bs * ca + ds * sa) * flip * dpr;
        const r01 = (-as * sa + bs * ca) * dpr, r11 = (-bs * sa + ds * ca) * dpr;
        ctx.setTransform(r00, r10, r01, r11, b.sx * dpr, b.sy * dpr);
        ctx.globalAlpha = Math.min(1, alpha / Math.sqrt(1 + k));
        ctx.drawImage(atlas.levels[level], col * cell, row * cell, cell, cell, -size / 2, -size / 2, size, size);
        if (flash > 0.02) {
            ctx.globalAlpha = Math.min(1, alpha * flash);
            ctx.drawImage(atlas.flash[level], col * cell, row * cell, cell, cell, -size / 2, -size / 2, size, size);
        }
    }
    return {
        resize(nextFrame: PhotoFrame, w: number, h: number, nextDpr: number, first: boolean) {
            frame = nextFrame;
            width = w;
            height = h;
            dpr = nextDpr;
            F = 0.95 * frame.width;
            cx = frame.x(0.5);
            cy = frame.y(0.42);
            if (first || !school.length) {
                seedSchool();
                seedClose();
                seedShoal();
            }
            else if (shoal)
                shoal.zone = shoalZone(shoal.half);
            bake();
        },
        mode(next: boolean) {
            if (next === dark)
                return;
            dark = next;
            if (width)
                bake();
        },
        dispose() {
            disposed = true;
            bakeToken++;
            prep.cancel();
            releaseAtlas(bait);
            bait = null;
            for (const f of close)
                releaseCanvases(f.day?.canvas, f.night?.canvas);
            releaseCanvases(shoal?.day?.canvas, shoal?.night?.canvas);
            close.length = school.length = 0;
            shoal = null;
            if (images)
                for (const image of Object.values(images))
                    closeSceneImage(image);
            images = null;
        },
        step,
        get ready() { return ready; },
        drawBack(ctx: SceneContext) {
            if (!bait)
                return;
            school.sort((a, b) => b.Z - a.Z);
            for (const b of school) {
                const contrast = (dark ? 0.32 : 0.62) * Math.exp(-(b.Z - 10) / 12);
                const turnFlash = smoothstep(0.5, 2.2, b.turn);
                const side = 1 - Math.min(1, Math.abs(Math.atan2(Math.abs(b.vz), Math.abs(b.vx))) / (Math.PI / 2));
                const flash = (dark ? 0.15 : 0.85) * Math.max(turnFlash, 0.18 * side);
                const blur = clamp01((b.Z - 9) / 6);
                drawFish(ctx, bait, b, BAIT_LEN, contrast, flash * 1.4, blur);
            }
            if (shoal)
                drawShoal(ctx, shoal);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.globalAlpha = 1;
        },
        drawFront(ctx: SceneContext) {
            ctx.globalCompositeOperation = "source-over";
            for (const f of close)
                drawClose(ctx, f);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.globalAlpha = 1;
        },
        busy() { return close.some(f => f.home.depth === 0 && f.dart > 0); },
    };
}

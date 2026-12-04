import type { FocusLevels } from "../audio/focus-music/contract.ts";
import { FOCUS_SCENES, type FocusGenreId, type FocusSceneId } from "../audio/focus-music/genres.ts";
import { FOCUS_LOOKS, type FocusPalette } from "../bodies/focus-music/looks.ts";
import { sceneCanvas, sceneContext, type SceneCanvas, type SceneContext } from "./runtime.ts";
export type Ctx = {
    x: SceneContext;
    g: SceneContext;
    w: number;
    h: number;
    m: number;
    u: number;
    px: number;
    py: number;
    gx: number;
    gy: number;
    p: FocusPalette;
    dark: boolean;
    L: FocusLevels;
    dt: number;
    t: number;
    o: number;
    e: number;
    rev: number;
};
export type Scene = (c: Ctx) => void;
export const ZERO: FocusLevels = { level: 0, low: 0, mid: 0, high: 0, beat: 0, onset: 0 };
export const STILL: FocusLevels = { level: .55, low: .55, mid: .5, high: .4, beat: .35, onset: 0 };
const TAU = Math.PI * 2;
export const FADE = 1.2;
export const MAX_W = 3840, MAX_H = 2160;
export function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
        a = a + 0x6D2B79F5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}
let sprites: Map<string, SceneCanvas> | null = null;
function sprite(color: string, kind: "glow" | "disc"): SceneCanvas {
    const id = kind + color;
    if (!sprites)
        throw new Error("No active art sprite owner");
    let canvas = sprites.get(id);
    if (canvas)
        return canvas;
    const S = 256, H = S / 2;
    canvas = sceneCanvas();
    canvas.width = canvas.height = S;
    const g = sceneContext(canvas);
    if (!g) {
        canvas.width = canvas.height = 0;
        throw new Error("Focus sprite context unavailable");
    }
    const grad = g.createRadialGradient(H, H, 0, H, H, H);
    if (kind === "glow")
        [[0, 1], [.14, .76], [.32, .42], [.54, .16], [.76, .04], [1, 0]].forEach(([stop, alpha]) => grad.addColorStop(stop, rgba(color, alpha)));
    else
        [[0, .52], [.62, .6], [.84, .82], [.93, .28], [1, 0]].forEach(([stop, alpha]) => grad.addColorStop(stop, rgba(color, alpha)));
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
    sprites.set(id, canvas);
    return canvas;
}
function rgba(hex: string, alpha: number) {
    const n = parseInt(hex.slice(1, 7), 16);
    return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${alpha})`;
}
function mix(a: string, b: string, k: number) {
    const p = parseInt(a.slice(1, 7), 16), q = parseInt(b.slice(1, 7), 16), at = (s: number) => Math.round((p >> s & 255) * (1 - k) + (q >> s & 255) * k);
    return `rgb(${at(16)},${at(8)},${at(0)})`;
}
function linear(x: SceneContext, x0: number, y0: number, x1: number, y1: number, stops: readonly string[]): CanvasGradient {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < stops.length; i++)
        g.addColorStop(i / (stops.length - 1), stops[i]);
    return g;
}
function light(x: SceneContext, image: SceneCanvas, cx: number, cy: number, rx: number, ry: number, alpha: number) {
    if (alpha <= .003 || rx <= 0 || ry <= 0)
        return;
    x.globalAlpha = alpha > 1 ? 1 : alpha;
    x.drawImage(image, cx - rx, cy - ry, rx * 2, ry * 2);
}
const ease = (v: number) => 1 - (1 - v) ** 3;
export const smooth = (v: number) => v * v * (3 - 2 * v);
type Pulse = {
    v: number;
    level: number;
    prev: number;
};
const pulser = (): Pulse => ({ v: 0, level: 0, prev: 0 });
function feel(s: Pulse, L: FocusLevels, dt: number): boolean {
    const target = L.level > .01 && L.beat > 0 ? (1 - L.beat) ** 3 * Math.min(1, .4 + L.low) : 0;
    s.v += (target - s.v) * Math.min(1, dt * (target > s.v ? 7 : 3));
    s.level += (L.level - s.level) * Math.min(1, dt * 1.6);
    const hit = L.onset > .55 && s.prev <= .55;
    s.prev = L.onset;
    return hit;
}
type Pool = {
    n: number;
    x: Float32Array;
    y: Float32Array;
    age: Float32Array;
    life: Float32Array;
    size: Float32Array;
    next: number;
};
function pool(n: number): Pool {
    return { n, x: new Float32Array(n), y: new Float32Array(n), age: new Float32Array(n).fill(1e6), life: new Float32Array(n).fill(1), size: new Float32Array(n), next: 0 };
}
function emit(P: Pool, px: number, py: number, size: number, life: number, age = 0) {
    const i = P.next;
    P.x[i] = px;
    P.y[i] = py;
    P.size[i] = size;
    P.life[i] = life;
    P.age[i] = age;
    P.next = (i + 1) % P.n;
}
function ripples(c: Ctx, P: Pool, color: string, alpha: number, width: number, echoes: number, sq0: number, sq1: number, deep = 0) {
    const x = c.x;
    x.strokeStyle = color;
    for (let i = 0; i < P.n; i++) {
        const life = P.life[i];
        if (P.age[i] >= life)
            continue;
        P.age[i] += c.dt;
        const k = Math.min(1, P.age[i] / life), r = P.size[i] * c.w * ease(k), fade = (1 - k) ** 1.7 * Math.min(1, P.age[i] * 2.5);
        if (r < .6 || fade < .004)
            continue;
        const cx = P.x[i] * c.w, cy = P.y[i] * c.h, sq = sq0 + sq1 * P.y[i];
        x.lineWidth = Math.max(.6, width * (1 - .45 * k) * (1 - deep + deep * 1.6 * P.y[i]));
        for (let e = 0; e <= echoes; e++) {
            const rr = r * (1 - e * .22);
            if (rr <= .6)
                break;
            x.globalAlpha = c.o * alpha * fade * (1 - e / (echoes + 1));
            x.beginPath();
            x.ellipse(cx, cy, rr, rr * sq, 0, 0, TAU);
            x.stroke();
        }
    }
}
type Drift = {
    n: number;
    x: Float32Array;
    y: Float32Array;
    ax: Float32Array;
    ay: Float32Array;
    fx: Float32Array;
    fy: Float32Array;
    ph: Float32Array;
    r: Float32Array;
};
function drift(n: number, seed: number, spread = 1): Drift {
    const R = rng(seed), d: Drift = { n, x: new Float32Array(n), y: new Float32Array(n), ax: new Float32Array(n), ay: new Float32Array(n), fx: new Float32Array(n), fy: new Float32Array(n), ph: new Float32Array(n), r: new Float32Array(n) };
    for (let i = 0; i < n; i++) {
        d.x[i] = (i + .5) / n * .9 + .05 + (R() - .5) * .15;
        d.y[i] = .2 + R() * .6 * spread;
        d.ax[i] = .06 + R() * .1;
        d.ay[i] = .04 + R() * .08;
        d.fx[i] = .008 + R() * .012;
        d.fy[i] = .007 + R() * .011;
        d.ph[i] = R() * TAU;
        d.r[i] = .3 + R() * .3;
    }
    return d;
}
function study(): Scene {
    const R = rng(113), N = 38, s = pulser();
    const mx = new Float32Array(N), my = new Float32Array(N), mr = new Float32Array(N);
    const mv = new Float32Array(N), mp = new Float32Array(N), ma = new Float32Array(N);
    for (let i = 0; i < N; i++) {
        mx[i] = .08 + R() * .84;
        my[i] = R();
        mr[i] = 1.4 + R() * 2.6;
        mv[i] = .005 + R() * .01;
        mp[i] = R() * TAU;
        ma[i] = .35 + R() * .65;
    }
    let rev = -1, glowA: SceneCanvas, glowC: SceneCanvas;
    return c => {
        const x = c.x, w = c.w, h = c.h, m = c.m, p = c.p, o = c.o, t = c.t, dt = c.dt, dark = c.dark;
        if (rev !== c.rev) {
            rev = c.rev;
            glowA = sprite(p.a, "glow");
            glowC = sprite(p.c, "glow");
        }
        feel(s, c.L, dt);
        const breath = .5 - .5 * Math.cos(t / 10 * TAU);
        x.globalCompositeOperation = "screen";
        const lx = dark ? w * .22 : w * .68, ly = dark ? h * .88 : h * .42;
        light(x, glowA, lx + Math.sin(t * .12) * w * .02, ly + Math.cos(t * .1) * h * .015, m * (.72 + .06 * breath), m * (.58 + .05 * breath), o * (dark ? .14 : .11) * (.85 + .15 * breath + .16 * s.v + .08 * s.level));
        const speed = .5 + .5 * c.e;
        for (let i = 0; i < N; i++) {
            my[i] -= mv[i] * dt * speed;
            mx[i] += Math.sin(t * .22 + mp[i]) * .0035 * dt * speed;
            if (my[i] < -.04) {
                my[i] = 1.04;
                mx[i] = .08 + R() * .84;
            }
            const px = mx[i] * w, py = my[i] * h;
            const dx = (mx[i] - (dark ? .26 : .64)) * 1.4, dy = (my[i] - (dark ? .82 : .52)) * 1.5;
            const inLight = Math.exp(-(dx * dx + dy * dy) * 1.35);
            const tw = .55 + .45 * Math.sin(t * (.45 + (i % 5) * .09) + mp[i]);
            const r = Math.max(1.2, mr[i] * c.u * (1.25 + .15 * s.v));
            light(x, glowC, px, py, r * 2.2, r * 2.2, o * ma[i] * tw * (.16 + .84 * inLight) * (dark ? .44 : .36));
        }
        x.globalCompositeOperation = "source-over";
    };
}
function focus(): Scene {
    const R = rng(211), M = 10, s = pulser();
    const mx = new Float32Array(M), my = new Float32Array(M), mw = new Float32Array(M);
    const mh = new Float32Array(M), mv = new Float32Array(M), mp = new Float32Array(M), ma = new Float32Array(M);
    for (let i = 0; i < M; i++) {
        const k = i / (M - 1);
        mx[i] = R() * 1.3 - .15;
        my[i] = .34 + k * .46 + (R() - .5) * .06;
        mw[i] = .32 + R() * .26;
        mh[i] = .055 + R() * .055;
        mv[i] = (.0022 + k * .0042) * (R() < .2 ? -1 : 1);
        mp[i] = R() * TAU;
        ma[i] = .55 + R() * .45;
    }
    let rev = -1, glowA: SceneCanvas, glowB: SceneCanvas, glowC: SceneCanvas;
    return c => {
        const x = c.x, w = c.w, h = c.h, p = c.p, o = c.o, t = c.t, dt = c.dt, dark = c.dark, W = Math.max(w, h);
        if (rev !== c.rev) {
            rev = c.rev;
            glowA = sprite(p.a, "glow");
            glowB = sprite(p.b, "glow");
            glowC = sprite(p.c, "glow");
        }
        feel(s, c.L, dt);
        const breath = .5 - .5 * Math.cos(t / 13 * TAU);
        x.globalCompositeOperation = "screen";
        light(x, glowC, w * (.44 + .04 * Math.sin(t * .04)), h * .44, W * .46, h * .2, o * (dark ? .085 : .11) * (.82 + .18 * breath + .12 * s.level + .08 * s.v));
        const speed = .55 + .45 * c.e;
        for (let i = 0; i < M; i++) {
            mx[i] += mv[i] * dt * speed;
            if (mx[i] > 1.38)
                mx[i] = -.38;
            else if (mx[i] < -.38)
                mx[i] = 1.38;
            const edge = Math.sin(Math.PI * Math.max(0, Math.min(1, (mx[i] + .38) / 1.76)));
            const sway = .012 * Math.sin(t * .12 + mp[i]);
            const img = i % 3 === 0 ? glowA : i % 3 === 1 ? glowB : glowC;
            light(x, img, mx[i] * w, (my[i] + sway) * h, W * mw[i], h * mh[i], o * ma[i] * edge * (dark ? .13 : .15) * (.88 + .12 * Math.sin(t * .18 + mp[i]) + .1 * s.level));
        }
        x.globalCompositeOperation = "source-over";
    };
}
function work(): Scene {
    const R = rng(311), B = 9, s = pulser();
    const bx = new Float32Array(B), by = new Float32Array(B), br = new Float32Array(B);
    const bp = new Float32Array(B), bv = new Float32Array(B), bc = new Uint8Array(B);
    for (let i = 0; i < B; i++) {
        bx[i] = .62 + R() * .29;
        by[i] = .34 + R() * .48;
        br[i] = .014 + R() * .034;
        bp[i] = R() * TAU;
        bv[i] = (.18 + R() * .24);
        bc[i] = i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2;
    }
    const S = 5, sx = new Float32Array(S), sy = new Float32Array(S), sp = new Float32Array(S), sv = new Float32Array(S);
    for (let i = 0; i < S; i++) {
        sx[i] = .28 + i * .12 + (R() - .5) * .05;
        sy[i] = .55 + R() * .45;
        sp[i] = R() * TAU;
        sv[i] = .012 + R() * .009;
    }
    let rev = -1, glowA: SceneCanvas, glowC: SceneCanvas, discs: SceneCanvas[];
    return c => {
        const x = c.x, w = c.w, h = c.h, m = c.m, p = c.p, o = c.o, t = c.t, dt = c.dt, dark = c.dark;
        if (rev !== c.rev) {
            rev = c.rev;
            glowA = sprite(p.a, "glow");
            glowC = sprite(p.c, "glow");
            discs = [sprite(p.a, "disc"), sprite(p.b, "disc"), sprite(p.d, "disc")];
        }
        feel(s, c.L, dt);
        const swell = .88 + .18 * s.v + .1 * s.level, breath = .5 - .5 * Math.cos(t / 9 * TAU);
        x.globalCompositeOperation = "screen";
        light(x, glowA, w * .76, h * .5, m * .46, h * .44, o * (dark ? .11 : .12) * (.86 + .14 * breath) * swell);
        for (let i = 0; i < B; i++) {
            const tw = .5 + .5 * Math.sin(t * bv[i] + bp[i]);
            const px = (bx[i] + .006 * Math.sin(t * .14 + bp[i])) * w;
            const py = (by[i] + .008 * Math.cos(t * .12 + bp[i])) * h;
            const r = br[i] * m * (1 + .05 * s.v);
            light(x, discs[bc[i]], px, py, r, r, o * (dark ? .22 : .16) * tw * swell);
        }
        const speed = .5 + .5 * c.e;
        for (let i = 0; i < S; i++) {
            sy[i] -= sv[i] * dt * speed;
            if (sy[i] < .42) {
                sy[i] = 1.04;
                sx[i] = .26 + R() * .48;
            }
            const life = Math.sin(Math.PI * Math.max(0, Math.min(1, (1.04 - sy[i]) / .62)));
            const px = (sx[i] + .018 * Math.sin(t * .26 + sp[i] + sy[i] * 5)) * w;
            light(x, glowC, px, sy[i] * h, m * .07, h * .14, o * life * (dark ? .055 : .065));
        }
        x.globalCompositeOperation = "source-over";
    };
}
function workout(): Scene {
    const R = rng(419), G = 46, s = pulser();
    const gx = new Float32Array(G), gy = new Float32Array(G), gw = new Float32Array(G);
    const gp = new Float32Array(G), gv = new Float32Array(G), ga = new Float32Array(G);
    for (let i = 0; i < G; i++) {
        const d = R();
        gy[i] = .73 + d * .25;
        gx[i] = .06 + R() * .88;
        gw[i] = (.014 + d * .038) * (.7 + R() * .6);
        gp[i] = R() * TAU;
        gv[i] = .55 + R() * .95;
        ga[i] = .4 + R() * .6;
    }
    let rev = -1, glowA: SceneCanvas, glowB: SceneCanvas, glowC: SceneCanvas;
    return c => {
        const x = c.x, w = c.w, h = c.h, m = c.m, p = c.p, o = c.o, t = c.t, dt = c.dt, dark = c.dark, W = Math.max(w, h);
        if (rev !== c.rev) {
            rev = c.rev;
            glowA = sprite(p.a, "glow");
            glowB = sprite(p.b, "glow");
            glowC = sprite(p.c, "glow");
        }
        feel(s, c.L, dt);
        const breath = .5 - .5 * Math.cos(t / 8 * TAU);
        const beat = 1 + .26 * s.v + .12 * s.level;
        x.globalCompositeOperation = "screen";
        const hx = dark ? w * .48 : w * .22;
        light(x, glowA, hx, h * .71, W * .52, h * .19, o * (dark ? .14 : .12) * (.85 + .15 * breath) * beat);
        light(x, glowB, w * .52, h * .72, W * .44, h * .11, o * (dark ? .09 : .06) * beat);
        const speed = .55 + .45 * c.e;
        for (let i = 0; i < G; i++) {
            const d = (gy[i] - .73) / .25;
            const focusX = dark ? .46 : .24;
            const path = .32 + .68 * Math.exp(-(((gx[i] - focusX) * 2.1) ** 2));
            const wave = .5 + .5 * Math.sin(t * gv[i] * speed + gp[i]);
            const glint = wave * wave;
            const px = (gx[i] + .005 * Math.sin(t * .35 + gp[i])) * w;
            const py = gy[i] * h;
            const rx = gw[i] * w * (.85 + .2 * glint);
            const ry = Math.max(1.2, (1.4 + d * 2.6) * c.u);
            light(x, i % 4 === 0 ? glowA : glowC, px, py, rx, ry, o * ga[i] * glint * path * (dark ? .34 : .28) * (.88 + .24 * s.v));
        }
        x.globalCompositeOperation = "source-over";
    };
}
function meditate(): Scene {
    const R = rng(521), rings = pool(7), s = pulser();
    const M = 6, mx = new Float32Array(M), my = new Float32Array(M), mw = new Float32Array(M), mv = new Float32Array(M), mp = new Float32Array(M);
    for (let i = 0; i < M; i++) {
        mx[i] = R() * 1.2 - .1;
        my[i] = .26 + R() * .07;
        mw[i] = .22 + R() * .2;
        mv[i] = (.0018 + R() * .0024) * (i % 2 ? 1 : -1);
        mp[i] = R() * TAU;
    }
    emit(rings, .46, .64, .32, 14, 3.5);
    emit(rings, .64, .54, .26, 14, 9);
    let rev = -1, glowA: SceneCanvas, glowB: SceneCanvas, glowC: SceneCanvas, quiet = 6, cool = 0;
    return c => {
        const x = c.x, w = c.w, h = c.h, p = c.p, o = c.o, t = c.t, dt = c.dt, dark = c.dark, W = Math.max(w, h);
        if (rev !== c.rev) {
            rev = c.rev;
            glowA = sprite(p.a, "glow");
            glowB = sprite(p.b, "glow");
            glowC = sprite(p.c, "glow");
        }
        const hit = feel(s, c.L, dt);
        cool -= dt;
        quiet -= dt * (.5 + .5 * c.e);
        if ((hit && cool <= 0) || quiet <= 0) {
            emit(rings, .22 + R() * .56, .46 + R() * .38, .22 + R() * .14, 13 + R() * 3);
            cool = 2.8;
            quiet = 9.5;
        }
        const breath = .5 - .5 * Math.cos(t / 10 * TAU);
        x.globalCompositeOperation = "screen";
        light(x, glowA, w * .45, h * .41, W * .38, h * .12, o * (dark ? .11 : .12) * (.8 + .2 * breath + .1 * s.level));
        const speed = .55 + .45 * c.e;
        for (let i = 0; i < M; i++) {
            mx[i] += mv[i] * dt * speed;
            if (mx[i] > 1.25)
                mx[i] = -.25;
            else if (mx[i] < -.25)
                mx[i] = 1.25;
            const edge = Math.sin(Math.PI * Math.max(0, Math.min(1, (mx[i] + .25) / 1.5)));
            light(x, i % 2 ? glowC : glowB, mx[i] * w, my[i] * h, W * mw[i], h * .038, o * edge * (dark ? .11 : .14) * (.85 + .15 * Math.sin(t * .2 + mp[i])));
        }
        ripples(c, rings, p.c, dark ? .32 : .42, Math.max(.8, c.u * 1.65), 2, .18, .14);
        x.globalCompositeOperation = "source-over";
    };
}
function code(): Scene {
    const R = rng(809), N = 28, s = pulser();
    const lx = new Float32Array(N), ly = new Float32Array(N), lr = new Float32Array(N);
    const lp = new Float32Array(N), lv = new Float32Array(N), lc = new Uint8Array(N), lb = new Float32Array(N);
    for (let i = 0; i < N; i++) {
        lx[i] = .44 + R() * .54;
        ly[i] = .87 + R() * .11;
        lr[i] = 1.1 + R() * 1.8;
        lp[i] = R() * TAU;
        lv[i] = .35 + R() * .65;
        lc[i] = R() < .65 ? 0 : R() < .85 ? 1 : 2;
    }
    let rev = -1, glowA: SceneCanvas, glowB: SceneCanvas, glowC: SceneCanvas, glowD: SceneCanvas;
    return c => {
        const x = c.x, w = c.w, h = c.h, p = c.p, o = c.o, t = c.t, dt = c.dt, dark = c.dark, W = Math.max(w, h);
        if (rev !== c.rev) {
            rev = c.rev;
            glowA = sprite(p.a, "glow");
            glowB = sprite(p.b, "glow");
            glowC = sprite(p.c, "glow");
            glowD = sprite(p.d, "glow");
        }
        if (feel(s, c.L, dt))
            lb[R() * N | 0] = 1;
        const breath = .5 - .5 * Math.cos(t / 12 * TAU);
        const swell = .88 + .16 * s.level + .12 * s.v;
        x.globalCompositeOperation = "screen";
        light(x, glowA, w * (.28 + .04 * Math.sin(t * .05)), h * .77, W * .44, h * .14, o * (dark ? .12 : .08) * (.85 + .15 * breath) * swell);
        light(x, glowB, w * (.76 + .04 * Math.cos(t * .045)), h * .79, W * .38, h * .13, o * (dark ? .1 : .06) * (.85 + .15 * Math.sin(t * .09 + 1)) * swell);
        const glows = [glowD, glowC, glowA];
        for (let i = 0; i < N; i++) {
            if (lb[i] > 0)
                lb[i] = Math.max(0, lb[i] - dt * .45);
            const tw = .45 + .55 * Math.sin(t * lv[i] + lp[i]);
            const r = Math.max(1.1, lr[i] * c.u * 2.2);
            const a = o * ((dark ? .34 : .18) * tw + (dark ? .35 : .18) * lb[i]);
            light(x, glows[lc[i]], lx[i] * w, ly[i] * h, r, r, a);
        }
        x.globalCompositeOperation = "source-over";
    };
}
function sleep(): Scene {
    const R = rng(67), S = 170, sx = new Float32Array(S), sy = new Float32Array(S), sp = new Float32Array(S), ss = new Float32Array(S), sb = new Float32Array(S);
    for (let i = 0; i < S; i++) {
        sx[i] = R();
        sy[i] = R() ** 1.4 * .56;
        sp[i] = R() * TAU;
        ss[i] = R();
    }
    const K = 6, STEPS = 64, s = pulser();
    let rev = -1, skyG: CanvasGradient, fills: string[], crest: CanvasGradient, glowC: SceneCanvas, glowA: SceneCanvas;
    return c => {
        const x = c.x, g = c.g, w = c.w, h = c.h, m = c.m, p = c.p, o = c.o, t = c.t, dt = c.dt, mx = w * .72;
        if (rev !== c.rev) {
            rev = c.rev;
            skyG = linear(g, 0, 0, 0, h * .7, p.sky);
            fills = [];
            for (let k = 0; k < K; k++)
                fills.push(mix(p.b, p.d, k / (K - 1)));
            crest = x.createLinearGradient(0, 0, w, 0);
            crest.addColorStop(0, rgba(p.c, .08));
            crest.addColorStop(.72, rgba(p.c, .7));
            crest.addColorStop(1, rgba(p.c, .15));
            glowC = sprite(p.c, "glow");
            glowA = sprite(p.a, "glow");
        }
        if (feel(s, c.L, dt))
            sb[R() * S | 0] = 1;
        g.globalAlpha = o;
        g.fillStyle = skyG;
        g.fillRect(0, 0, w, h);
        if (c.dark)
            g.globalCompositeOperation = "lighter";
        light(g, glowC, mx, h * .2, m * 1.1, m * 1.1, o * (c.dark ? .12 : .2));
        light(g, glowC, mx, h * .2, m * .3, m * .3, o * (c.dark ? .3 : .4));
        light(g, glowC, mx, h * .2, m * .1, m * .1, o * (c.dark ? .5 : .6));
        g.globalCompositeOperation = "source-over";
        x.fillStyle = p.c;
        for (let i = 0; i < S; i++) {
            if (sb[i] > 0)
                sb[i] = Math.max(0, sb[i] - dt * .25);
            const z = c.u * (1.1 + ss[i] * 1.6) + .35;
            x.globalAlpha = o * (c.dark ? .2 + .5 * ss[i] : .15 + .35 * ss[i]) * (.55 + .45 * Math.sin(t * (.25 + ss[i] * .3) + sp[i])) + o * .5 * sb[i];
            x.beginPath();
            x.arc(sx[i] * w, sy[i] * h, z * .5, 0, TAU);
            x.fill();
        }
        for (let k = 0; k < K; k++) {
            const y0 = h * (.6 + k * .075), a = h * (.005 + .005 * k) * (1 + .5 * s.level), f = 9 - k, v = .12 + .05 * k;
            let my = y0;
            x.beginPath();
            for (let i = 0; i <= STEPS; i++) {
                const u = i / STEPS, y = y0 + a * (Math.sin(u * f + t * v + k * 1.3) + .4 * Math.sin(u * f * 2.3 - t * v * 1.4 + k));
                if (i)
                    x.lineTo(u * w, y);
                else
                    x.moveTo(0, y);
                if (i === Math.round(STEPS * .72))
                    my = y;
            }
            x.strokeStyle = crest;
            x.lineWidth = Math.max(1, c.u * (1.2 + k * .3));
            x.globalAlpha = o * (c.dark ? .32 : .4);
            x.stroke();
            x.lineTo(w, h);
            x.lineTo(0, h);
            x.closePath();
            x.fillStyle = fills[k];
            x.globalAlpha = o;
            x.fill();
            if (c.dark)
                x.globalCompositeOperation = "lighter";
            light(x, glowA, mx + Math.sin(t * .3 + k * 2) * m * .03, my + h * .004, m * (.05 + .025 * k), m * (.005 + .002 * k), o * (.3 + .2 * Math.sin(t * .8 + k)) * (c.dark ? 1 : .8));
            x.globalCompositeOperation = "source-over";
        }
    };
}
function rain(): Scene {
    const R = rng(79), rings = pool(72), D = drift(3, 80), s = pulser();
    const F = 40, fx = new Float32Array(F), fy = new Float32Array(F), fv = new Float32Array(F);
    for (let i = 0; i < F; i++) {
        fx[i] = R();
        fy[i] = R();
        fv[i] = .9 + R() * .6;
    }
    for (let i = 0; i < 40; i++) {
        const y = .05 + R() ** .7 * .95;
        emit(rings, R(), y, (.018 + .05 * y) * (.8 + .4 * R()), 1.6 + R(), R() * 2);
    }
    let rev = -1, skyG: CanvasGradient, glows: SceneCanvas[], acc = 0;
    return c => {
        const x = c.x, g = c.g, w = c.w, h = c.h, m = c.m, p = c.p, o = c.o, t = c.t, dt = c.dt;
        if (rev !== c.rev) {
            rev = c.rev;
            skyG = linear(g, 0, 0, 0, h, p.sky);
            glows = [sprite(p.b, "glow"), sprite(p.a, "glow"), sprite(p.c, "glow")];
        }
        const heavy = feel(s, c.L, dt);
        acc += dt * (10 + 10 * s.level) * (.55 + .45 * c.e);
        for (let n = 0; acc >= 1 && n < 4; n++) {
            acc -= 1;
            const y = .05 + R() ** .7 * .95;
            emit(rings, R(), y, (.016 + .048 * y) * (.8 + .4 * R()), 1.4 + R() * 1.1);
        }
        if (acc > 1)
            acc = 1;
        if (heavy) {
            const y = .35 + R() * .6;
            emit(rings, .1 + R() * .8, y, (.05 + .08 * y), 2.8);
        }
        g.globalAlpha = o;
        g.fillStyle = skyG;
        g.fillRect(0, 0, w, h);
        if (c.dark)
            g.globalCompositeOperation = "lighter";
        const W = Math.max(w, h);
        for (let i = 0; i < D.n; i++) {
            const cx = (D.x[i] + D.ax[i] * .6 * Math.sin(t * D.fx[i] * TAU + D.ph[i])) * w;
            light(g, glows[i % 3], cx, h * (.3 + .08 * i), W * (.05 + .03 * i) * (1 + .1 * Math.sin(t * .6 + i)), h * (.34 + .05 * i), o * (c.dark ? .34 : .3));
        }
        light(g, glows[2], w * .5, 0, w * .8, h * .35, o * (c.dark ? .14 : .3));
        g.globalCompositeOperation = "source-over";
        ripples(c, rings, c.dark ? p.c : p.d, c.dark ? .62 : .55, Math.max(.8, c.u * 2.3), 2, .2, .3, 1);
        x.strokeStyle = p.c;
        x.lineWidth = Math.max(.6, c.u * 1.2);
        x.globalAlpha = o * (c.dark ? .1 : .22);
        x.lineCap = "round";
        x.beginPath();
        for (let i = 0; i < F; i++) {
            fy[i] += fv[i] * dt * .9;
            if (fy[i] > 1.05) {
                fy[i] = -.08;
                fx[i] = R();
            }
            const X = fx[i] * w, Y = fy[i] * h, len = m * .05 * fv[i];
            x.moveTo(X, Y);
            x.lineTo(X - len * .12, Y + len);
        }
        x.stroke();
    };
}
const MAKERS: Record<FocusSceneId, () => Scene> = { study, focus, work, workout, meditate, moonlight: sleep, rings: rain, code };
const LOOK_OF = Object.fromEntries(FOCUS_SCENES.map(s => [s.id, s.genre])) as Record<FocusSceneId, FocusGenreId>;
export const paletteOf = (id: FocusSceneId, dark: boolean) => dark ? FOCUS_LOOKS[LOOK_OF[id]].dark : FOCUS_LOOKS[LOOK_OF[id]].light;
export function makeStationPainter(id: FocusSceneId) {
    const draw = MAKERS[id](), owned = new Map<string, SceneCanvas>();
    return {
        draw(ctx: Ctx) {
            const previous = sprites;
            sprites = owned;
            try {
                draw(ctx);
            }
            finally {
                sprites = previous;
            }
        },
        dispose() {
            for (const sprite of owned.values())
                sprite.width = sprite.height = 0;
            owned.clear();
        },
    };
}

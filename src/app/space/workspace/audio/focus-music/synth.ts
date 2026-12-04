import { analogKick, analogSnare, bowed, dx7, flute, maraca, modal, plaitsHat, ringsString, type Dx7Op } from "./models.ts";
import { mulberry32 } from "./theory.ts";
const TAU = 2 * Math.PI;
export const mtof = (n: number, a4 = 440) => a4 * Math.pow(2, (n - 69) / 12);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export function biquad(x: Float32Array, type: "lp" | "hp" | "bp", f: number, q: number, rate: number) {
    const w = TAU * Math.min(f, rate * .45) / rate, cs = Math.cos(w), al = Math.sin(w) / (2 * q);
    let b0: number, b1: number, b2: number;
    if (type === "lp") {
        b1 = 1 - cs;
        b0 = b2 = b1 / 2;
    }
    else if (type === "hp") {
        b1 = -(1 + cs);
        b0 = b2 = (1 + cs) / 2;
    }
    else {
        b0 = al;
        b1 = 0;
        b2 = -al;
    }
    const a0 = 1 + al, a1 = -2 * cs / a0, a2 = (1 - al) / a0;
    b0 /= a0;
    b1 /= a0;
    b2 /= a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
        const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = x[i];
        y2 = y1;
        y1 = v;
        x[i] = v;
    }
    return x;
}
function noise(len: number, seed: number) {
    const r = mulberry32(seed), x = new Float32Array(len);
    for (let i = 0; i < len; i++)
        x[i] = r() * 2 - 1;
    return x;
}
function pink(len: number, seed: number) {
    const r = mulberry32(seed), x = new Float32Array(len);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
        const w = r() * 2 - 1;
        b0 = .99765 * b0 + w * .099046;
        b1 = .963 * b1 + w * .2965164;
        b2 = .57 * b2 + w * 1.0526913;
        x[i] = (b0 + b1 + b2 + w * .1848) * .22;
    }
    return x;
}
function partial(out: Float32Array, rate: number, f: number, a: number, tau: number, phase = 0, from = 0) {
    if (f >= rate * .45 || a === 0)
        return;
    const w = TAU * f / rate, k = 2 * Math.cos(w), d = Math.exp(-1 / (tau * rate));
    let y1 = Math.sin(phase - w), y2 = Math.sin(phase - 2 * w), e = a;
    const end = Math.min(out.length, from + Math.ceil(tau * rate * 9.5));
    for (let i = from; i < end; i++) {
        const y = k * y1 - y2;
        y2 = y1;
        y1 = y;
        out[i] += y * e;
        e *= d;
    }
}
function finish(x: Float32Array, rate: number, attack: number, tail = .12, peak = .9) {
    const a = Math.max(2, Math.floor(attack * rate)), t = Math.floor(x.length * tail);
    for (let i = 0; i < a && i < x.length; i++)
        x[i] *= .5 - .5 * Math.cos(Math.PI * i / a);
    for (let i = 0; i < t; i++) {
        const g = i / t;
        x[x.length - 1 - i] *= g * g * (3 - 2 * g);
    }
    let max = 0;
    for (let i = 0; i < x.length; i++) {
        const v = Math.abs(x[i]);
        if (v > max)
            max = v;
    }
    if (max > 0) {
        const g = peak / max;
        for (let i = 0; i < x.length; i++)
            x[i] *= g;
    }
    return x;
}
function mixIn(out: Float32Array, src: Float32Array, gain: number, at = 0) {
    const n = Math.min(src.length, out.length - at);
    for (let i = 0; i < n; i++)
        out[at + i] += src[i] * gain;
}
function knock(rate: number, seed: number, lp: number, hp: number, tau: number) {
    const len = Math.ceil(rate * tau * 7), x = noise(len, seed);
    biquad(x, "lp", lp, .6, rate);
    biquad(x, "hp", hp, .6, rate);
    const rise = Math.max(2, Math.floor(rate * .0015));
    for (let i = 0; i < len; i++)
        x[i] *= Math.min(1, i / rise) * Math.exp(-i / (tau * rate));
    let max = 0;
    for (let i = 0; i < len; i++)
        max = Math.max(max, Math.abs(x[i]));
    if (max > 0)
        for (let i = 0; i < len; i++)
            x[i] /= max;
    return x;
}
export function retune(x: Float32Array, rate: number, f0: number, from: number, most = 40): Float32Array {
    const a = Math.floor(from * rate), b = Math.min(x.length, a + Math.floor(.35 * rate)), k = 1 - Math.exp(-TAU * f0 * 1.4 / rate);
    const R = 1 - TAU * f0 * .25 / rate;
    let h = 0, hx = 0, p1 = 0, p2 = 0, p3 = 0, p4 = 0, prev = 0, first = -1, last = -1, n = 0;
    for (let i = 0; i < b; i++) {
        h = x[i] - hx + R * h;
        hx = x[i];
        p1 += k * (h - p1);
        p2 += k * (p1 - p2);
        p3 += k * (p2 - p3);
        p4 += k * (p3 - p4);
        if (i > a && prev < 0 && p4 >= 0) {
            const at = i - 1 + prev / (prev - p4);
            if (first < 0)
                first = at;
            last = at;
            n++;
        }
        prev = p4;
    }
    if (n < 4)
        return x;
    const ratio = f0 / (rate * (n - 1) / (last - first));
    if (Math.abs(1200 * Math.log2(ratio)) < .5 || Math.abs(1200 * Math.log2(ratio)) > most)
        return x;
    const len = Math.floor((x.length - 3) / ratio), out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
        const p = i * ratio, j = Math.floor(p), f = p - j, xm1 = x[Math.max(0, j - 1)], x0 = x[j], x1 = x[j + 1], x2 = x[j + 2];
        const c = (x1 - xm1) * .5, v = x0 - x1, w = c + v, aa = w + v + (x2 - x0) * .5;
        out[i] = (((aa * f) - (w + aa)) * f + c) * f + x0;
    }
    return out;
}
function pluckBurst(rate: number, f0: number, excite: number, pos: number, seed: number, gain = 1) {
    const D = Math.max(2, Math.floor(rate / f0)), burst = noise(D, seed);
    biquad(burst, "lp", excite, .6, rate);
    biquad(burst, "lp", excite * 1.2, .6, rate);
    const at = Math.max(1, Math.round(pos * D)), out = new Float32Array(D);
    for (let i = 0; i < D; i++)
        out[i] = (burst[i] - (i >= at ? burst[i - at] : 0)) * gain * (.5 - .5 * Math.cos(Math.PI * Math.min(1, i / (D * .1))));
    return out;
}
export type ToneId = "piano" | "felt" | "ep" | "upright" | "nylon" | "steel" | "harp" | "vibes" | "celesta" | "celestia" | "bell" | "marimba" | "kalimba" | "handpan" | "bowl" | "pluck" | "stab" | "musicbox" | "steelpan" | "fmbell" | "crystal" | "gong" | "tanpura";
const MODES: Partial<Record<ToneId | "tibetan", number[][]>> = {
    vibes: [[1, 1, 1], [4, .2, .32], [10, .04, .1]],
    celesta: [[1, 1, 1], [2, .24, .5], [4, .1, .3], [6.3, .035, .15]],
    bell: [[1, 1, 1], [2, .32, .7], [3, .17, .5], [4.2, .08, .35], [5.4, .035, .25]],
    marimba: [[1, 1, 1], [3.93, .18, .25], [9.6, .03, .1]],
    kalimba: [[1, 1, 1], [2, .06, .5], [5.9, .13, .2], [12.5, .025, .08]],
    handpan: [[1, 1, 1], [2, .42, .8], [3, .22, .6], [4.02, .05, .4]],
    bowl: [[1, 1, 1], [2.71, .42, .7], [5.15, .16, .42], [8.2, .05, .25]],
    tibetan: [[.996108344, 1, 1], [1.0038916562, .9, 1], [2.979178, .38, .65], [2.99329767, .34, .65], [5.704452, .04, .32], [8.9982, .012, .2], [9.01549726, .010, .2]],
    musicbox: [[1, 1, 1], [2, .05, .5], [6.27, .1, .18], [17.55, .012, .06]],
    steelpan: [[1, 1, 1], [2, .5, .65], [3, .16, .4], [4, .06, .25]],
    crystal: [[1, 1, 1], [2.76, .05, .45]],
};
function karplus(rate: number, f0: number, o: {
    seconds: number;
    t60: number;
    blend: number;
    excite: number;
    pos: number;
    seed: number;
    detune?: number;
}) {
    const len = Math.floor(rate * o.seconds), out = new Float32Array(len);
    for (const [cents, share, seed] of o.detune ? [[o.detune, .55, o.seed], [-o.detune, .45, o.seed + 7]] : [[0, 1, o.seed]]) {
        const f = f0 * Math.pow(2, cents / 1200), period = rate / f, D = Math.max(2, Math.floor(period - o.blend - .1)), frac = period - o.blend - D;
        const C = (1 - frac) / (1 + frac), g = Math.pow(10, -3 / (o.t60 * f)), size = D + 2, line = new Float32Array(size);
        const burst = noise(D, seed);
        biquad(burst, "lp", o.excite, .6, rate);
        biquad(burst, "lp", o.excite * 1.2, .6, rate);
        const at = Math.max(1, Math.round(o.pos * D)), shaped = new Float32Array(D);
        for (let i = 0; i < D; i++)
            shaped[i] = burst[i] - (i >= at ? burst[i - at] : 0);
        let w = 0, x1 = 0, y1 = 0;
        for (let n = 0; n < len; n++) {
            const a = line[(w - D + size * 4) % size], b = line[(w - D - 1 + size * 4) % size];
            const lp = (1 - o.blend) * a + o.blend * b, ap = C * lp + x1 - C * y1;
            x1 = lp;
            y1 = ap;
            const y = (n < D ? shaped[n] : 0) + g * ap;
            line[w] = y;
            w = (w + 1) % size;
            out[n] += y * share;
        }
    }
    biquad(out, "hp", 35, .7, rate);
    return out;
}
const PIANO_PARTIALS = [
    [
        [.707, 1, .311, .167, .058, .092, .039, .015],
        [1, .091, .109, .034, .032, .003, .004, .001],
        [1, .081, .015, .003, .001, 0, 0, 0],
        [1, .013, 0, .001, 0, 0, 0, 0]
    ], [
        [.484, 1, .375, .263, .085, .125, .063, .09],
        [1, .294, .355, .129, .145, .014, .049, .011],
        [1, .268, .134, .018, .009, 0, 0, 0],
        [1, .042, .001, 0, 0, 0, 0, 0]
    ]
];
export function renderTone(id: ToneId, note: number, rate: number, firm = false): Float32Array {
    const f0 = mtof(note);
    switch (id) {
        case "piano":
        case "felt": {
            const muted = id === "felt";
            const t1 = clamp(7.5 * Math.pow(2, -(note - 36) / 15), .5, 8), len = Math.floor(rate * Math.min(7, 4.2 * t1 + .6));
            const out = new Float32Array(len), B = .00012 * Math.pow(2, (note - 40) / 10.5);
            const register = clamp((note - 57) / 12, 0, 3), lo = Math.min(2, Math.floor(register));
            const spectra = PIANO_PARTIALS[firm ? 1 : 0];
            for (let k = 1; k <= 30; k++) {
                const f = k * f0 * Math.sqrt(1 + B * k * k);
                if (f > Math.min(14500, rate * .43))
                    break;
                let a = Math.pow(k, -1.25) * (.2 + Math.abs(Math.sin(Math.PI * k / 7.8))) * Math.exp(-f / 5200);
                if (k <= 8) {
                    const lower = spectra[lo][k - 1], upper = spectra[lo + 1][k - 1];
                    const measured = lower + (upper - lower) * (register - lo);
                    const blend = .83 * clamp((note - 36) / 21, 0, 1);
                    a += (measured * .55 - a) * blend;
                }
                if (muted)
                    a *= Math.exp(-(k - 1) * (firm ? .20 : .36));
                if (k === 1 && note < 45)
                    a *= .6;
                const tau = t1 / (1 + .28 * Math.pow(k - 1, 1.15));
                partial(out, rate, f * 1.00018, a * .5, tau * .45);
                partial(out, rate, f * .99975, a * .35, tau * 1.5, .4 * k);
                if (note > 40)
                    partial(out, rate, f * 1.00041, a * .2, tau * .9, 1.1 * k);
            }
            let peak = 0;
            for (let i = 0; i < len; i++)
                peak = Math.max(peak, Math.abs(out[i]));
            if (!muted)
                mixIn(out, knock(rate, 11 + note, 2200, 150, .012), peak * .05);
            const board = modal(rate, { f0: 92 + (note % 12) * 1.3, seconds: .5, tau: .07, brightness: .45, stiffness: .18, count: 18, position: .27 });
            let bp = 0;
            for (let i = 0; i < board.length; i++)
                bp = Math.max(bp, Math.abs(board[i]));
            if (bp > 0)
                mixIn(out, board, peak * (muted ? .035 : .1) / bp);
            return finish(out, rate, muted ? .014 : note < 48 ? .005 : .003);
        }
        case "ep": {
            const t1 = clamp(5.6 * Math.pow(2, -(note - 48) / 22), 1.8, 6.2);
            const len = Math.floor(rate * Math.min(6.6, t1 * 2.8 + .45));
            const out = new Float32Array(len);
            partial(out, rate, f0, 1.0, t1 * 1.08, 0);
            partial(out, rate, f0 * 1.00052, .26, t1 * .96, .7);
            partial(out, rate, f0 * .99952, .22, t1 * .94, 1.9);
            partial(out, rate, f0 * 2, firm ? .34 : .18, t1 * .52, .3);
            partial(out, rate, f0 * 3, firm ? .15 : .06, t1 * .26, 1.1);
            partial(out, rate, f0 * 4, firm ? .065 : .022, t1 * .15, .4);
            const tineA = (firm ? .17 : .07) * clamp(1.3 - (note - 48) / 48, .28, 1.1);
            if (f0 * 6.96 < rate * .42)
                partial(out, rate, f0 * 6.96, tineA, .062, .2);
            if (f0 * 13.85 < rate * .42)
                partial(out, rate, f0 * 13.85, tineA * .34, .024, .8);
            mixIn(out, knock(rate, 41 + note, 1150, 115, .008), firm ? .065 : .032);
            const drv = firm ? 1.65 : 1.22;
            for (let i = 0; i < len; i++) {
                const s = out[i] * drv;
                out[i] = Math.tanh(s + .10 * s * s);
            }
            biquad(out, "hp", 35, .7, rate);
            biquad(out, "lp", firm ? 9500 : 7600, .55, rate);
            return finish(out, rate, .004, .18);
        }
        case "celestia": {
            const t1 = clamp(5.8 * Math.pow(2, -(note - 60) / 26), 2.8, 6.8);
            const len = Math.floor(rate * Math.min(7.5, t1 * 2.3 + .6));
            const out = new Float32Array(len);
            partial(out, rate, f0, 1.0, t1, 0);
            partial(out, rate, f0 * 1.0007, .38, t1 * .92, 1.1);
            partial(out, rate, f0 * .9993, .34, t1 * .90, 2.3);
            if (f0 * 2 < rate * .43) {
                partial(out, rate, f0 * 2.0009, .34, t1 * .72, .5);
                partial(out, rate, f0 * 1.9991, .28, t1 * .68, 1.7);
            }
            if (f0 * 3 < rate * .43)
                partial(out, rate, f0 * 3.0006, .16, t1 * .50, .9);
            if (f0 * 4 < rate * .43)
                partial(out, rate, f0 * 4.001, .08, t1 * .34, 2.1);
            if (f0 * 6 < rate * .43)
                partial(out, rate, f0 * 6.001, .03, t1 * .20, .3);
            const shimmerAir = pink(len, 907 + note);
            biquad(shimmerAir, "hp", 3600, .7, rate);
            biquad(shimmerAir, "lp", 11500, .6, rate);
            for (let i = 0; i < len; i++) {
                const s = i / rate;
                const env = Math.min(1, s / .14) * Math.exp(-s / (t1 * .42));
                out[i] += shimmerAir[i] * env * .016;
            }
            biquad(out, "hp", 70, .7, rate);
            biquad(out, "lp", 13500, .55, rate);
            return finish(out, rate, .036, .24);
        }
        case "nylon":
        case "steel":
        case "harp": {
            const S = {
                nylon: { t60: clamp(3.2 * Math.pow(2, -(note - 52) / 24), 1.2, 4), bright: .76, excite: 3400, pos: .17, disp: .05, top: 5200, detune: 0 },
                steel: { t60: clamp(4 * Math.pow(2, -(note - 52) / 24), 1.5, 5), bright: .74, excite: 4200, pos: .13, disp: .18, top: 6000, detune: 3 },
                harp: { t60: clamp(5 * Math.pow(2, -(note - 55) / 22), 1.8, 6), bright: .72, excite: 3400, pos: .5, disp: .02, top: 5500, detune: 0 },
            }[id];
            const seconds = Math.min(6, S.t60 * .8 + .4), seed = 61 + note + id.length * 101;
            const one = (cents: number, k: number) => { const f = f0 * Math.pow(2, cents / 1200); return retune(ringsString(rate, { f0: f, seconds: seconds + .1, rt60: S.t60, brightness: S.bright, position: S.pos, dispersion: S.disp, excite: pluckBurst(rate, f0, S.excite, S.pos, seed + k), seed: seed + k }), rate, f, .1); };
            const out = id === "harp" ? karplus(rate, f0, { seconds, t60: S.t60, blend: .36, excite: 3000, pos: .5, seed }) : S.detune ? one(S.detune, 0) : one(0, 0);
            if (S.detune)
                mixIn(out, one(-S.detune, 7), .8);
            biquad(out, "hp", 35, .7, rate);
            biquad(out, "lp", S.top, .6, rate);
            if (id !== "harp") {
                const body = Float32Array.from(out), plate = Float32Array.from(out);
                biquad(body, "bp", 105, 2.5, rate);
                biquad(plate, "bp", 220, 2.5, rate);
                mixIn(out, body, .35);
                mixIn(out, plate, .2);
            }
            return finish(out, rate, id === "harp" ? .004 : .003, .15);
        }
        case "fmbell": {
            const ops: Dx7Op[] = [
                { ratio: 3.5, level: 78, rates: [99, 48, 30, 50], levels: [99, 42, 0, 0] },
                { ratio: 1, level: 99, rates: [99, 31, 23, 40], levels: [99, 84, 0, 0] },
                { ratio: 1, level: 62, rates: [99, 40, 30, 50], levels: [99, 50, 0, 0] },
                { ratio: 1, detune: -4, level: 90, rates: [99, 28, 21, 40], levels: [99, 80, 0, 0] }
            ];
            const out = dx7(rate, { f0, seconds: clamp(3.4 * 2.6 * Math.pow(2, -(note - 72) / 24), 3.4, 5.5), velocity: .7, ops, mods: [[], [0], [], [2]], carriers: [1, 3] });
            biquad(out, "hp", 40, .7, rate);
            biquad(out, "lp", 8000, .6, rate);
            return finish(out, rate, .003);
        }
        case "gong": {
            const len = Math.floor(rate * 14), out = new Float32Array(len), r = mulberry32(300 + note);
            const ratios = [1, 1.47, 1.98, 2.59, 3.18, 3.73, 4.41, 5.1, 5.83, 6.6, 7.32, 8.2, 9.1];
            ratios.forEach((ratio, k) => {
                const f = f0 * ratio * (1 + .003 * (r() - .5));
                if (f > 6000)
                    return;
                const a = Math.pow(k + 1, -.7), rise = k < 2 ? .02 : .3 + .25 * k, tau = 7 / (1 + .22 * k), split = .4 + .3 * r();
                for (const [df, share, ph] of [[split / 2, .55, 0], [-split / 2, .45, 1.3 + k]]) {
                    const wk = TAU * (f + df) / rate, kk = 2 * Math.cos(wk), dr = Math.exp(-1 / (rise * rate)), dd = Math.exp(-1 / (tau * rate));
                    let y1 = Math.sin(ph - wk), y2 = Math.sin(ph - 2 * wk), up = 1, down = 1;
                    for (let i = 0; i < len; i++) {
                        const y = kk * y1 - y2;
                        y2 = y1;
                        y1 = y;
                        up *= dr;
                        down *= dd;
                        out[i] += y * a * share * (1 - up) * down;
                    }
                }
            });
            let peak = 0;
            for (let i = 0; i < len; i++)
                peak = Math.max(peak, Math.abs(out[i]));
            mixIn(out, knock(rate, 77 + note, 400, 40, .03), peak * .25);
            biquad(out, "lp", 5000, .6, rate);
            return finish(out, rate, .015, .2);
        }
        case "tanpura": {
            const seconds = 6, main = ringsString(rate, { f0, seconds, rt60: 7, brightness: .76, position: .1, dispersion: -.62, excite: pluckBurst(rate, f0, 2100, .1, 300 + note), seed: 300 + note });
            const out = retune(main, rate, f0, .4);
            for (const [ratio, g] of [[1.5, .22], [2, .18]]) {
                const drive = new Float32Array(Math.floor(rate * 1.5));
                for (let i = 0; i < drive.length; i++)
                    drive[i] = out[i] * .02;
                mixIn(out, ringsString(rate, { f0: f0 * ratio, seconds, rt60: 6, brightness: .6, position: .1, dispersion: -.4, excite: drive, seed: 310 + note }), g);
            }
            biquad(out, "hp", 35, .7, rate);
            biquad(out, "lp", 2600, .6, rate);
            return finish(out, rate, .008, .25);
        }
        case "upright": {
            const t60 = clamp(2.6 * Math.pow(2, -(note - 28) / 30), 1.2, 2.6);
            const out = retune(ringsString(rate, { f0, seconds: Math.min(5, t60 * 1.2 + .3), rt60: t60, brightness: .3, position: .2, dispersion: .02, excite: pluckBurst(rate, f0, 900, .2, 31 + note), seed: 31 + note }), rate, f0, .1);
            let peak = 0;
            for (let i = 0; i < out.length; i++)
                peak = Math.max(peak, Math.abs(out[i]));
            mixIn(out, knock(rate, 31 + note, 500, 60, .014), peak * .2);
            biquad(out, "hp", 30, .7, rate);
            biquad(out, "lp", 3500, .6, rate);
            return finish(out, rate, .006);
        }
        case "pluck":
        case "stab": {
            const S = {
                pluck: { t1: .72, max: 22, detune: 8, attack: .003, fcHi: Math.min(8200, f0 * 14), fcLo: Math.max(320, f0 * 1.65), sweep: .13 },
                stab: { t1: .36, max: 26, detune: 11, attack: .0035, fcHi: Math.min(9600, f0 * 16), fcLo: Math.max(380, f0 * 2.0), sweep: .09 },
            }[id];
            const len = Math.floor(rate * Math.min(4.2, 4.2 * S.t1 + .35)), out = new Float32Array(len);
            const cents = Math.pow(2, S.detune / 1200);
            for (let k = 1; k <= S.max; k++) {
                const f = k * f0;
                if (f > Math.min(9500, rate * .42))
                    break;
                const a = 1 / Math.pow(k, 1.05), tau = S.t1 / (1 + .18 * Math.pow(k - 1, 1.1));
                partial(out, rate, f * cents, a * .5, tau);
                partial(out, rate, f / cents, a * .5, tau, 1.3 * k);
            }
            let y1 = 0, y2 = 0;
            for (let i = 0; i < len; i++) {
                const s = i / rate;
                const fc = S.fcLo + (S.fcHi - S.fcLo) * Math.exp(-s / S.sweep);
                const alpha = 1 - Math.exp(-TAU * Math.min(fc, rate * .4) / rate);
                y1 += alpha * (out[i] - y1);
                y2 += alpha * (y1 - y2);
                out[i] = Math.tanh(y2 * 1.35);
            }
            biquad(out, "hp", 45, .7, rate);
            return finish(out, rate, S.attack, .14);
        }
        default: {
            const modes = MODES[id]!;
            const t1 = {
                vibes: clamp(4 * Math.pow(2, -(note - 53) / 18), 1, 4.5), celesta: clamp(1.8 * Math.pow(2, -(note - 60) / 20), .5, 2),
                bell: clamp(2.6 * Math.pow(2, -(note - 60) / 24), .9, 3), marimba: clamp(.9 * Math.pow(2, -(note - 48) / 14), .18, 1),
                kalimba: clamp(1.4 * Math.pow(2, -(note - 60) / 20), .5, 1.6), handpan: clamp(2.2 * Math.pow(2, -(note - 50) / 24), 1, 2.6),
                bowl: clamp(9 * Math.pow(2, -(note - 48) / 30), 4, 10), musicbox: clamp(1.5 * Math.pow(2, -(note - 76) / 18), .5, 2),
                steelpan: clamp(1.3 * Math.pow(2, -(note - 64) / 24), .6, 1.6), crystal: clamp(10 * Math.pow(2, -(note - 60) / 30), 5, 11),
            }[id as "vibes"];
            const long = id === "bowl" || id === "crystal", seconds = Math.min(long ? 14 : 5.5, 3.6 * t1 + .3);
            let out: Float32Array;
            if (id === "crystal") {
                out = new Float32Array(Math.floor(rate * seconds));
                modes.forEach(([ratio, a, share], k) => { const f = f0 * ratio; partial(out, rate, f + .22, a * .55, t1 * share); partial(out, rate, f - .22, a * .45, t1 * share * .9, 1 + k); });
            }
            else {
                const table = id === "bowl" ? MODES.tibetan! : modes;
                const hard = { vibes: .55, celesta: .7, bell: .7, marimba: .35, kalimba: .5, handpan: .45, bowl: .4, musicbox: .8, steelpan: .55 }[id as "vibes"] ?? .5;
                out = modal(rate, { f0, seconds, tau: t1, brightness: hard, position: .02, ratios: table.map(m => m[0]), gains: table.map(m => m[1] * 4), decays: table.map(m => m[2]) });
                if (id === "bell" || id === "handpan") {
                    mixIn(out, modal(rate, { f0: f0 + .25, seconds, tau: t1 * .9, brightness: hard, position: .02, ratios: table.map(m => m[0]), gains: table.map(m => m[1] * 3.3), decays: table.map(m => m[2]) }), 1);
                }
            }
            const len = out.length;
            if (id === "vibes") {
                for (let i = 0; i < len; i++)
                    out[i] *= .82 + .18 * Math.cos(TAU * 5.2 * i / rate);
            }
            if (id === "musicbox" || id === "steelpan")
                biquad(out, "lp", 7000, .6, rate);
            if (id === "bowl")
                biquad(out, "lp", 3100, .6, rate);
            return finish(out, rate, id === "crystal" ? .38 : id === "bowl" ? .045 : id === "handpan" || id === "steelpan" ? .006 : .003);
        }
    }
}
export type HeldId = "strings" | "cello" | "flute" | "choir";
export type Held = {
    data: Float32Array;
    loopStart: number;
    loopEnd: number;
};
const HELD_SECONDS = 3.4, LOOP_START = 1.2, LOOP_FADE = .5;
function loopable(x: Float32Array, rate: number, f0: number): Held {
    const start = Math.floor(LOOP_START * rate), fade = Math.floor(LOOP_FADE * rate);
    const limit = Math.min(x.length, Math.floor(HELD_SECONDS * rate));
    let end = limit, best = -Infinity;
    for (let candidate = limit - Math.ceil(rate / f0); candidate <= limit; candidate++) {
        let cross = 0, energy = 0;
        for (let j = 0; j < fade; j += Math.max(1, Math.floor(fade / 127))) {
            const a = x[candidate - fade + j], b = x[start - fade + j];
            cross += a * b;
            energy += a * a;
        }
        const match = cross / Math.sqrt(energy + 1e-18);
        if (match > best) {
            end = candidate;
            best = match;
        }
    }
    for (let i = 0; i < fade; i++) {
        const mix = .5 - .5 * Math.cos(Math.PI * i / (fade - 1));
        const at = end - fade + i;
        x[at] += (x[start - fade + i] - x[at]) * mix;
    }
    return { data: x.subarray(0, end), loopStart: start / rate, loopEnd: end / rate };
}
export function renderHeld(id: HeldId, note: number, rate: number): Held {
    const f0 = mtof(note);
    let x: Float32Array;
    if (id === "strings") {
        x = retune(bowed(rate, { f0, seconds: HELD_SECONDS + .2, amplitude: .45, beta: .13, slope: 2 }), rate, f0, 1.2, 120);
        biquad(x, "hp", Math.max(40, f0 * .6), .7, rate);
        biquad(x, "lp", Math.min(6000, Math.max(1800, f0 * 7)), .6, rate);
    }
    else if (id === "cello") {
        x = new Float32Array(Math.ceil(rate * HELD_SECONDS));
        for (let k = 1; k <= 14; k++) {
            const hz = k * f0, body = .45 + .85 * Math.exp(-((hz - 430) ** 2) / 82000);
            const amplitude = body * Math.exp(-hz / 2700) / k;
            partial(x, rate, hz, amplitude, 34 / Math.sqrt(k), k * .29);
        }
    }
    else if (id === "flute") {
        x = retune(flute(rate, { f0, seconds: HELD_SECONDS + .2, amplitude: .6, seed: 70 + note, noise: .028 }), rate, f0, 1.2, 120);
        biquad(x, "hp", Math.max(80, f0 * .7), .7, rate);
        biquad(x, "lp", Math.min(4900, Math.max(2400, f0 * 6)), .6, rate);
    }
    else {
        x = new Float32Array(Math.floor(HELD_SECONDS * rate));
        const singers = [[-7, .65, 0], [-2.5, 1.0, 1.2], [2.5, .95, 2.5], [7.5, .6, 3.8]] as const;
        for (const [cents, sg, ph0] of singers) {
            const f = f0 * Math.pow(2, cents / 1200);
            for (let k = 1; k <= 9; k++) {
                const hz = k * f;
                if (hz > 2900)
                    break;
                const v1 = Math.exp(-((hz - 340) ** 2) / 36000);
                const v2 = .48 * Math.exp(-((hz - 780) ** 2) / 95000);
                const v3 = .14 * Math.exp(-((hz - 2350) ** 2) / 280000);
                const amp = sg * (0.28 + 0.9 * v1 + v2 + v3) / Math.pow(k, 1.15);
                partial(x, rate, hz, amp, 45, ph0 + k * .61);
            }
        }
        const air = pink(x.length, 811 + note);
        biquad(air, "hp", 2400, .7, rate);
        biquad(air, "lp", 7800, .6, rate);
        let pk = 0;
        for (let i = 0; i < x.length; i++)
            pk = Math.max(pk, Math.abs(x[i]));
        mixIn(x, air, pk * .022);
        biquad(x, "hp", Math.max(85, f0 * .7), .7, rate);
        biquad(x, "lp", 6800, .6, rate);
    }
    let peak = 0;
    for (let i = Math.floor(LOOP_START * rate); i < Math.min(x.length, Math.floor(HELD_SECONDS * rate)); i++)
        peak = Math.max(peak, Math.abs(x[i]));
    const g = peak > 0 ? .5 / peak : 1, rise = Math.floor(.03 * rate);
    for (let i = 0; i < x.length; i++)
        x[i] *= g * (i < rise ? .5 - .5 * Math.cos(Math.PI * i / rise) : 1);
    return loopable(x, rate, f0);
}
export type KitId = "lofi" | "jazz" | "house" | "synthwave" | "soft";
export type HitId = "kick" | "snare" | "rim" | "hat" | "hat-open" | "ride" | "brush-tap" | "brush-swish" | "clap" | "shaker" | "tom" | "crash";
function thump(rate: number, seconds: number, f1: number, f2: number, sweep: number, tau: number, drive: number) {
    const len = Math.floor(rate * seconds), out = new Float32Array(len);
    let ph = 0;
    for (let i = 0; i < len; i++) {
        const t = i / rate;
        ph += TAU * (f2 + (f1 - f2) * Math.exp(-t / sweep)) / rate;
        out[i] = Math.tanh(drive * Math.sin(ph) * Math.exp(-t / tau)) / Math.tanh(drive);
    }
    return out;
}
function hiss(rate: number, seconds: number, seed: number, hp: number, lp: number, attack: number, tau: number, colour: "white" | "pink" = "white") {
    const len = Math.floor(rate * seconds), x = colour === "pink" ? pink(len, seed) : noise(len, seed);
    biquad(x, "hp", hp, .7, rate);
    biquad(x, "lp", lp, .7, rate);
    biquad(x, "lp", lp, .6, rate);
    const rise = Math.max(2, Math.floor(rate * attack));
    for (let i = 0; i < len; i++)
        x[i] *= Math.min(1, i / rise) * Math.exp(-(i / rate) / tau);
    return x;
}
const CYMBAL = [1, 1.34, 1.72, 2.21, 2.63, 3.14, 3.61, 4.37, 5.02, 5.83, 6.71, 7.9, 9.1, 10.6];
export function renderHit(kit: KitId, hit: HitId, rate: number, variant = 0, note = 0): Float32Array {
    const seed = 1000 + variant * 97;
    switch (hit) {
        case "kick": {
            if (kit === "house" || kit === "synthwave") {
                const out = thump(rate, .50, kit === "house" ? 162 : 148, 46, .020, kit === "house" ? .17 : .21, 1.85);
                mixIn(out, knock(rate, seed + 19, 3400, 900, .0042), .22);
                biquad(out, "hp", 30, .7, rate);
                biquad(out, "lp", 5600, .55, rate);
                return finish(out, rate, .0008, .20);
            }
            const K = { lofi: [52, .22, .42, .35, .22], jazz: [62, .28, .32, .2, .1], house: [50, .33, .58, .62, .4], synthwave: [48, .38, .62, .55, .45], soft: [55, .18, .38, .25, .15] }[kit];
            const out = analogKick(rate, { f0: K[0], tone: K[1], decay: K[2], attackFm: K[3], selfFm: K[4], accent: .75, seconds: .6 });
            biquad(out, "hp", 28, .7, rate);
            return finish(out, rate, .001, .2);
        }
        case "snare": {
            const S = { lofi: [180, .42, .34, .5], jazz: [190, .45, .3, .45], house: [200, .5, .4, .58], synthwave: [190, .55, .5, .62], soft: [172, .35, .3, .42] }[kit];
            const out = new Float32Array(Math.floor(rate * (kit === "synthwave" ? .5 : .34)));
            mixIn(out, analogSnare(rate, { f0: S[0], tone: S[1], decay: S[2], snappy: S[3], accent: .7, seconds: .34, seed: seed + 1 }), 1);
            const dark = kit === "lofi" || kit === "soft";
            biquad(out, "lp", dark ? 4800 : 7000, .6, rate);
            if (kit === "synthwave") {
                const tail = hiss(rate, .42, seed + 2, 500, 5000, .02, 9, "pink"), gate = Math.floor(rate * .26), close = Math.floor(rate * .05);
                for (let i = 0; i < tail.length; i++)
                    tail[i] *= i < gate ? 1 : Math.max(0, 1 - (i - gate) / close);
                let p = 0;
                for (let i = 0; i < out.length; i++)
                    p = Math.max(p, Math.abs(out[i]));
                mixIn(out, tail, p * .35);
            }
            return finish(out, rate, .0015, .15);
        }
        case "rim": {
            const out = new Float32Array(Math.floor(rate * .16));
            partial(out, rate, 430, 1, .018);
            partial(out, rate, 1120, .5, .012);
            partial(out, rate, 1790, .2, .008);
            mixIn(out, knock(rate, seed, 3000, 500, .003), .3);
            return finish(out, rate, .001, .2);
        }
        case "clap": {
            const len = Math.floor(rate * .32), out = new Float32Array(len), body = hiss(rate, .3, seed, 600, 5500, .001, .08, "pink");
            for (const [at, g] of [[0, .7], [.011, .8], [.023, 1]])
                mixIn(out, hiss(rate, .03, seed + at * 1e4, 700, 5000, .001, .006), g * 2, Math.floor(at * rate));
            mixIn(out, body, 1.4, Math.floor(.024 * rate));
            biquad(out, "bp", 1300, .7, rate);
            return finish(out, rate, .001, .15);
        }
        case "hat":
        case "hat-open": {
            const open = hit === "hat-open", dark = kit === "lofi" || kit === "soft";
            const out = plaitsHat(rate, { f0: 520 + variant * 7, tone: dark ? .78 : .86, decay: open ? .55 : .22, noisiness: .45, accent: .6, seconds: open ? .45 : .14, seed });
            biquad(out, "lp", dark ? 8500 : 10500, .6, rate);
            return finish(out, rate, .0015, .2);
        }
        case "shaker": {
            const out = maraca(rate, { seconds: .16, energy: .8, seed: seed + 3, freq: 3600 + variant * 90 });
            biquad(out, "lp", 8000, .6, rate);
            return finish(out, rate, .006, .2);
        }
        case "ride":
        case "crash": {
            const crash = hit === "crash", len = Math.floor(rate * (crash ? 2.6 : 2.2)), out = new Float32Array(len), base = crash ? 410 : 520;
            CYMBAL.forEach((r, k) => partial(out, rate, base * r * (1 + .004 * ((k * 7 + variant * 3) % 5)), 1 / (1 + .35 * k), (crash ? 1.1 : 1.3) / (1 + .22 * k), k * 1.7));
            mixIn(out, hiss(rate, crash ? 2.2 : 1.2, seed, 4500, 10000, crash ? .02 : .002, crash ? .6 : .28), crash ? .9 : .3);
            if (!crash)
                mixIn(out, knock(rate, seed + 5, 6000, 1500, .004), 1.2);
            biquad(out, "hp", 350, .7, rate);
            return finish(out, rate, crash ? .012 : .0015, .25);
        }
        case "brush-tap": {
            const out = hiss(rate, .22, seed, 900, 5500, .003, .045, "pink");
            mixIn(out, thump(rate, .12, 220, 185, .02, .03, 1), .25);
            return finish(out, rate, .003, .2);
        }
        case "brush-swish": {
            const len = Math.floor(rate * .42), out = pink(len, seed);
            biquad(out, "hp", 1500, .7, rate);
            biquad(out, "lp", 5500, .7, rate);
            biquad(out, "lp", 6500, .6, rate);
            for (let i = 0; i < len; i++) {
                const x = i / len;
                out[i] *= Math.pow(Math.sin(Math.PI * x), 1.5) * (.75 + .25 * Math.sin(TAU * 9 * x + variant));
            }
            return finish(out, rate, .02, .1);
        }
        case "tom": {
            const f = mtof(note || 45), out = analogKick(rate, { f0: f, tone: .45, decay: .45, attackFm: .3, selfFm: .3, accent: .7, seconds: .6 });
            biquad(out, "hp", 50, .7, rate);
            return finish(out, rate, .002, .2);
        }
    }
}
export function renderThunder(rate: number, variant: number): Float32Array {
    const r = mulberry32(7000 + variant * 31), seconds = 9 + 4 * r(), len = Math.floor(rate * seconds), x = pink(len, 7100 + variant);
    biquad(x, "lp", 180 + 120 * r(), .6, rate);
    biquad(x, "lp", 420, .6, rate);
    biquad(x, "hp", 32, .7, rate);
    const env = new Float32Array(len), rolls = 3 + Math.floor(r() * 3);
    for (let k = 0; k < rolls; k++) {
        const at = (k === 0 ? .3 : .3 + r() * seconds * .45) * rate, rise = (.15 + r() * .5) * rate, fall = (1.2 + r() * 2.2) * rate, a = k === 0 ? 1 : .35 + r() * .5;
        for (let i = Math.floor(at); i < len; i++) {
            const d = i - at;
            env[i] += a * (d < rise ? d / rise : Math.exp(-(d - rise) / fall));
        }
    }
    let lfo = 0;
    const flutter = noise(Math.ceil(seconds * 12) + 2, 7200 + variant);
    for (let i = 0; i < len; i++) {
        const p = i / rate * 12, k = Math.floor(p);
        lfo = flutter[k] + (flutter[k + 1] - flutter[k]) * (p - k);
        x[i] *= env[i] * (.75 + .25 * lfo);
    }
    return finish(x, rate, .05, .25);
}
export type BedId = "rain-soft" | "rain-heavy" | "wind" | "vinyl" | "water" | "ocean" | "fire" | "rain-roof" | "rain-leaves";
const BED_SEED: Record<BedId, number> = { "rain-soft": 9180, "rain-heavy": 9190, wind: 9187, vinyl: 9220, water: 9204, ocean: 9301, fire: 9402, "rain-roof": 9503, "rain-leaves": 9604 };
type RainSurface = "rain-soft" | "rain-heavy" | "rain-roof" | "rain-leaves";
function addRainfall(chans: Float32Array[], rate: number, surface: RainSurface, seed: number) {
    const rng = mulberry32(seed), roof = surface === "rain-roof", leaves = surface === "rain-leaves";
    const heavy = surface === "rain-heavy", duration = chans[0].length / rate;
    const grains = Array.from({ length: 16 }, (_, k) => {
        const size = (k + .5) / 16;
        const tail = .0025 + size * (roof ? .0075 : .0045);
        const lo = (roof ? 380 : leaves ? 900 : 620) + (1 - size) * 480;
        const hi = Math.min(6800, lo * (leaves ? 3.2 : 2.6));
        const grain = hiss(rate, tail * 5.5, seed + k + 1, lo, hi, .0012, tail, "pink");
        return finish(grain, rate, .0014, .10, .09 + .16 * size);
    });
    const density = heavy ? 115 : leaves ? 85 : roof ? 68 : 48;
    const stormPhase = rng() * TAU;
    let t = 0;
    while (t < duration) {
        const gust = .75 + .25 * Math.sin(stormPhase + TAU * t / 9);
        t += -Math.log(Math.max(.0001, 1 - rng())) / (density * gust);
        if (t >= duration)
            break;
        const grain = grains[Math.floor(rng() * grains.length)], pan = .12 + .76 * rng();
        const level = (.14 + .52 * rng() ** 2) * (.75 + .25 * gust), at = Math.floor(t * rate);
        mixIn(chans[0], grain, level * Math.sqrt(1 - pan), at);
        mixIn(chans[1], grain, level * Math.sqrt(pan), at);
    }
}
export function renderBed(id: BedId, rate: number, take = 0): [
    Float32Array,
    Float32Array
] {
    const seconds = id === "wind" || id === "ocean" ? 24 : 16, len = Math.floor(rate * seconds);
    const baseSeed = BED_SEED[id] + 1777 * take;
    const rainfall = id === "rain-soft" || id === "rain-heavy" || id === "rain-roof" || id === "rain-leaves";
    const chans = [0, 1].map(ch => {
        const seed = baseSeed + ch * 500;
        const r = mulberry32(seed), out = new Float32Array(len);
        const drift = (period: number, s: number) => {
            const pts = noise(Math.ceil(seconds / period) + 2, s);
            return (i: number) => { const p = i / rate / period, k = Math.floor(p), x = .5 - .5 * Math.cos(Math.PI * (p - k)); return .5 + .5 * (pts[k] + (pts[k + 1] - pts[k]) * x); };
        };
        if (rainfall) {
            const wash = pink(len, seed + 1), air = pink(len, seed + 9), gust = drift(4.2, baseSeed + 2);
            biquad(wash, "hp", id === "rain-heavy" ? 110 : 185, .65, rate);
            biquad(wash, "lp", id === "rain-heavy" ? 3600 : id === "rain-leaves" ? 4400 : 3200, .60, rate);
            biquad(air, "hp", 2200, .65, rate);
            biquad(air, "lp", 6800, .60, rate);
            const distance = id === "rain-heavy" ? .65 : .48;
            for (let i = 0; i < len; i++)
                out[i] = (wash[i] * distance + air[i] * (id === "rain-leaves" ? .28 : .18)) * (.58 + .42 * gust(i));
        }
        else if (id === "ocean") {
            const src = pink(len, seed + 1), env = new Float32Array(len), cut = new Float32Array(len);
            const swell = mulberry32(baseSeed + 61);
            for (let t = -2 + ch * .22 + 2 * swell(); t < seconds; t += 6.8 + 2.4 * swell()) {
                const build = 2.6 + 1.5 * swell(), drain = 5.6 + 1.6 * swell(), size = .6 + .4 * swell();
                for (let i = Math.max(0, Math.floor(t * rate)); i < Math.min(len, Math.floor((t + build + drain) * rate)); i++) {
                    const x = i / rate - t, phase = x < build ? x / build : 1 - (x - build) / drain;
                    const curve = phase * phase * (3 - 2 * phase);
                    env[i] += size * curve;
                    cut[i] = Math.max(cut[i], size * phase);
                }
            }
            let y = 0, z = 0;
            for (let i = 0; i < len; i++) {
                const fc = 220 + 1950 * Math.min(1, cut[i]), a = 1 - Math.exp(-TAU * fc / rate);
                y += a * (src[i] - y);
                z += a * (y - z);
                out[i] = z * (.075 + .85 * Math.pow(Math.min(1.4, env[i]), .72));
            }
            biquad(out, "hp", 50, .7, rate);
        }
        else if (id === "fire") {
            const roar = pink(len, seed + 1), d = drift(.9, baseSeed + 2);
            biquad(roar, "lp", 320, .6, rate);
            biquad(roar, "hp", 45, .7, rate);
            for (let i = 0; i < len; i++)
                out[i] = roar[i] * (.5 + .5 * d(i)) * 1.4;
            const crackles = Math.floor(seconds * 9);
            for (let k = 0; k < crackles; k++) {
                const burst = 1 + Math.floor(r() * r() * 5);
                let at = Math.floor(r() * (len - rate * .3));
                for (let j = 0; j < burst; j++) {
                    const n = Math.floor(rate * (.003 + .004 * r())), f = 1200 + 2600 * r(), a = (.05 + .25 * r() * r()) * (j ? .6 : 1), pop = r() < .12;
                    const grain = noise(n, seed + 7 * k + j);
                    biquad(grain, "bp", pop ? 500 : f, pop ? 1.2 : 2, rate);
                    for (let i = 0; i < n && at + i < len; i++)
                        out[at + i] += grain[i] * a * (pop ? 2.2 : 1) * Math.sin(Math.PI * i / n);
                    at += Math.floor(rate * (.01 + .05 * r()));
                }
            }
        }
        else if (id === "wind") {
            const src = pink(len, seed + 1), d1 = drift(5, baseSeed + 2), d2 = drift(7, baseSeed + 3);
            biquad(src, "lp", 900, .6, rate);
            let y1 = 0, y2 = 0, x1 = 0, x2 = 0;
            for (let i = 0; i < len; i++) {
                const f = 180 + 420 * d1(i), w = TAU * f / rate, al = Math.sin(w) / (2 * 1.1), a0 = 1 + al;
                const y = (al * src[i] - al * x2 + 2 * Math.cos(w) * y1 - (1 - al) * y2) / a0;
                x2 = x1;
                x1 = src[i];
                y2 = y1;
                y1 = y;
                out[i] = y * (.35 + .65 * d2(i)) + src[i] * .08;
            }
        }
        else if (id === "vinyl") {
            const bed = pink(len, seed + 1);
            biquad(bed, "lp", 4500, .6, rate);
            biquad(bed, "hp", 300, .7, rate);
            for (let i = 0; i < len; i++)
                out[i] = bed[i] * .12;
            const ticks = Math.floor(seconds * 3.2);
            for (let k = 0; k < ticks; k++) {
                const at = Math.floor(r() * (len - rate * .02)), f = 1500 + 2500 * r();
                partial(out, rate, f, .12 + .4 * r() * r(), .0012 + .001 * r(), 0, at);
            }
        }
        else {
            const wash = pink(len, seed + 1);
            biquad(wash, "lp", 2200, .6, rate);
            biquad(wash, "hp", 350, .7, rate);
            for (let i = 0; i < len; i++)
                out[i] = wash[i] * .35;
            const bubbles = Math.floor(seconds * 42);
            for (let k = 0; k < bubbles; k++) {
                const at = Math.floor(r() * (len - rate * .08)), f = 380 + 1500 * r() * r(), a = .08 + .35 * r() * r(), n = Math.floor(rate * (.02 + .04 * r()));
                let ph = 0;
                for (let i = 0; i < n; i++) {
                    const x = i / n;
                    ph += TAU * f * (1 + .7 * x) / rate;
                    out[at + i] += a * Math.sin(ph) * Math.sin(Math.PI * x) * (1 - x);
                }
            }
        }
        return out;
    });
    if (rainfall)
        addRainfall(chans, rate, id, baseSeed + 211);
    let max = 0, square = 0;
    for (const c of chans)
        for (let i = 0; i < len; i++) {
            max = Math.max(max, Math.abs(c[i]));
            square += c[i] * c[i];
        }
    const gain = Math.min(.1 / Math.sqrt(square / (2 * len)), .9 / max);
    for (const c of chans)
        for (let i = 0; i < len; i++)
            c[i] *= gain;
    return [chans[0], chans[1]];
}
export function renderRiser(rate: number, seconds: number): Float32Array {
    const len = Math.floor(rate * seconds), x = pink(len, 8800);
    biquad(x, "hp", 300, .7, rate);
    biquad(x, "lp", 7000, .7, rate);
    for (let i = 0; i < len; i++) {
        const p = i / len;
        x[i] *= p * p;
    }
    return finish(x, rate, .05, .02);
}
export function roomSteps(rate: number, seconds: number, damp: number, pre = .038, channels = 2) {
    const effSec = Math.min(2.4, Math.max(1.2, seconds * .68));
    const len = Math.floor(rate * (effSec + pre + .08)), start = Math.floor(rate * pre);
    const bands: Array<[
        number,
        number,
        number,
        number
    ]> = [
        [240, 520, .78, .38],
        [520, 1400, .92, .72],
        [1400, 3600, 1.00 - .20 * damp, 1.00],
        [3600, 7800, 1.00 - .34 * damp, .92],
        [7800, 14800, 1.00 - .46 * damp, .72]
    ];
    const out = Array.from({ length: channels }, () => new Float32Array(len));
    const steps: Array<() => void> = [];
    for (let ch = 0; ch < channels; ch++) {
        const y = out[ch];
        const chStart = start + Math.floor(rate * ch * .0034);
        bands.forEach(([lo, hi, share, g], b) => steps.push(() => {
            const n = noise(len, 5000 + ch * 131 + b * 19 + Math.round(seconds * 10));
            if (lo)
                biquad(n, "hp", lo, .7, rate);
            biquad(n, "lp", Math.min(hi, rate * .45), .62, rate);
            const tau = Math.max(.12, Math.min(2.8, seconds) * share / 6.91), build = rate * .058;
            for (let i = chStart; i < len; i++) {
                const d = i - chStart;
                const rise = d < build ? .5 - .5 * Math.cos(Math.PI * d / build) : 1;
                y[i] += n[i] * g * rise * Math.exp(-(d / rate) / tau);
            }
        }));
        steps.push(() => {
            const erLen = Math.min(len, chStart + Math.floor(rate * .115));
            const er = pink(erLen, 6000 + ch * 71 + Math.round(seconds * 10));
            biquad(er, "hp", 260, .7, rate);
            biquad(er, "lp", 10000 - damp * 2000, .58, rate);
            const r = mulberry32(6100 + ch * 83 + Math.round(seconds * 10));
            const mask = new Float32Array(erLen);
            for (let k = 0; k < 40; k++) {
                const t = .010 + .088 * Math.pow(r(), 1.25), at = chStart + Math.floor(rate * t);
                const w = Math.floor(rate * (.0035 + .0045 * r()));
                const a = .44 * Math.exp(-t / .048);
                for (let j = 0; j < w && at + j < erLen; j++)
                    mask[at + j] += a * Math.sin(Math.PI * j / w);
            }
            for (let i = chStart; i < erLen; i++)
                y[i] += er[i] * mask[i];
            biquad(y, "hp", 260, .707, rate);
            const tailFade = Math.floor(len * .14);
            for (let i = 0; i < tailFade; i++) {
                const g = i / tailFade;
                y[len - 1 - i] *= g * g;
            }
        });
    }
    steps.push(() => {
        let e = 0;
        for (const c of out)
            for (let i = 0; i < len; i++)
                e += c[i] * c[i];
        const g = 1 / Math.sqrt(e / channels + 1e-18);
        for (const c of out)
            for (let i = 0; i < len; i++)
                c[i] *= g;
    });
    return { steps, out };
}
export function renderRoom(rate: number, seconds: number, damp: number, pre = .038, channels = 2): Float32Array[] {
    const { steps, out } = roomSteps(rate, seconds, damp, pre, channels);
    for (const step of steps)
        step();
    return out;
}

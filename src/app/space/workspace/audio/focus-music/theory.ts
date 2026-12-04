import type { FocusSong } from "./contract.ts";
import type { FocusGenreId } from "./genres.ts";
import type { BedId, KitId } from "./synth.ts";
export type Inst = "piano" | "felt" | "cello" | "ep" | "upright" | "ebass" | "nylon" | "jazzgtr" | "steel" | "harp" | "vibes" | "celesta" | "celestia" | "bell" | "fmbell" | "marimba" | "kalimba" | "musicbox" | "steelpan" | "handpan" | "bowl" | "crystal" | "glass" | "gong" | "tanpura" | "pluck" | "stab" | "swell" | "pad" | "cinpad" | "galaxy" | "supersaw" | "breath" | "drone" | "strings" | "horn" | "trumpet" | "choir" | "organ" | "sub" | "bass" | "synbass" | "funkbass" | "lead" | "flute" | "square" | "pulse" | "kick" | "snare" | "rim" | "hat" | "hat-open" | "ride" | "brush-tap" | "brush-swish" | "clap" | "shaker" | "tom" | "crash" | "riser" | "thunder";
export type Group = "keys" | "hook" | "pad" | "bass" | "drums" | "perc" | "fx";
export type NoteEvent = {
    t: number;
    d: number;
    i: Inst;
    n: number;
    v: number;
    p: number;
    g?: Group;
};
export type Bed = {
    id: BedId;
    gain: number;
    points: Array<[
        number,
        number
    ]>;
    cutoff?: Array<[
        number,
        number
    ]>;
};
export type Mix = {
    gain: number;
    verb: number;
    echo: number;
    pump?: boolean;
};
export type KitName = KitId;
export type SongInfo = {
    name: string;
    palette: string;
    prog: string;
    groove: string;
    motif: string;
    meter: string;
};
export type SongFx = {
    wobble: number;
    tremolo: number;
    padCut: number;
    padRate?: number;
    padDepth?: number;
    padWave: "warm" | "saw";
    pump: number;
    warmth?: number;
    shimmer?: number;
};
export type SongPlan = FocusSong & {
    style: string;
    endingRoot: number;
    overlap: number;
    info: SongInfo;
    length: number;
    beat: number;
    events: NoteEvent[];
    beds: Bed[];
    kit: KitName;
    a4: number;
    tone: number;
    level: number;
    room: {
        seconds: number;
        damp: number;
        level: number;
    };
    echo: {
        time: number;
        feedback: number;
        level: number;
    };
    mix: Record<Group, Mix>;
    fx: SongFx;
};
export type Shape = Pick<SongPlan, "length" | "beds" | "kit" | "a4" | "tone" | "level" | "room" | "echo" | "mix" | "fx">;
export function mulberry32(seed: number) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
export const ION = [0, 2, 4, 5, 7, 9, 11], DOR = [0, 2, 3, 5, 7, 9, 10], MIX = [0, 2, 4, 5, 7, 9, 10], AEO = [0, 2, 3, 5, 7, 8, 10];
export const PHR = [0, 1, 3, 5, 7, 8, 10];
const LOC = [0, 1, 3, 5, 6, 8, 10], PHD = [0, 1, 4, 5, 7, 8, 10], MEL = [0, 2, 3, 5, 7, 9, 11], WH = [0, 2, 3, 5, 6, 8, 9, 11];
export const PENT_MAJ = [0, 2, 4, 7, 9], PENT_MIN = [0, 3, 5, 7, 10];
export const QUAL: Record<string, {
    tones: number[];
    voic: number[];
    scale: number[];
}> = {
    "": { tones: [0, 4, 7], voic: [4, 7, 12, 14], scale: ION },
    add9: { tones: [0, 4, 7, 14], voic: [4, 7, 12, 14], scale: ION },
    maj7: { tones: [0, 4, 7, 11], voic: [4, 7, 11, 14], scale: ION },
    maj9: { tones: [0, 4, 7, 11, 14], voic: [4, 7, 11, 14], scale: ION },
    "6": { tones: [0, 4, 7, 9], voic: [4, 7, 9, 14], scale: ION },
    m: { tones: [0, 3, 7], voic: [3, 7, 12, 14], scale: AEO },
    madd9: { tones: [0, 3, 7, 14], voic: [3, 7, 12, 14], scale: AEO },
    m7: { tones: [0, 3, 7, 10], voic: [3, 7, 10, 14], scale: DOR },
    m9: { tones: [0, 3, 7, 10, 14], voic: [3, 7, 10, 14], scale: DOR },
    m6: { tones: [0, 3, 7, 9], voic: [3, 7, 9, 14], scale: MEL },
    "7": { tones: [0, 4, 7, 10], voic: [4, 9, 10, 14], scale: MIX },
    "9": { tones: [0, 4, 7, 10, 14], voic: [4, 10, 14, 19], scale: MIX },
    "7alt": { tones: [0, 4, 7, 10], voic: [4, 8, 10, 13], scale: PHD },
    "7sus": { tones: [0, 5, 7, 10], voic: [5, 7, 10, 14], scale: MIX },
    m7b5: { tones: [0, 3, 6, 10], voic: [3, 6, 10, 12], scale: LOC },
    dim7: { tones: [0, 3, 6, 9], voic: [3, 6, 9, 12], scale: WH },
    sus2: { tones: [0, 2, 7], voic: [2, 7, 12, 14], scale: ION },
    sus4: { tones: [0, 5, 7], voic: [5, 7, 12, 14], scale: MIX },
};
export type Chord = {
    root: number;
    q: string;
};
const DEGREE: Record<string, number> = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
function roman(token: string, tonic: number): Chord {
    const m = /^([b#]?)(VII|VI|IV|V|III|II|I)(.*)$/.exec(token)!;
    return { root: (tonic + DEGREE[m[2]] + (m[1] === "b" ? -1 : m[1] === "#" ? 1 : 0) + 12) % 12, q: m[3] };
}
export function parse(form: string, tonic: number): Chord[][] {
    return form.split("|").map(bar => bar.trim().split(/\s+/).map(token => roman(token, tonic)));
}
export const tonesOf = (c: Chord) => QUAL[c.q].tones.map(iv => (c.root + iv) % 12);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export function ladder(pcs: number[], lo: number, hi: number) {
    const out: number[] = [];
    for (let n = lo; n <= hi; n++)
        if (pcs.includes(((n % 12) + 12) % 12))
            out.push(n);
    return out;
}
export function euclid(k: number, n: number, r = 0): boolean[] {
    return Array.from({ length: n }, (_, i) => { const j = (i + r) % n; return Math.floor(j * k / n) !== Math.floor((j - 1) * k / n); });
}
export function nearest(list: number[], note: number) {
    let best = 0;
    for (let k = 1; k < list.length; k++)
        if (Math.abs(list[k] - note) < Math.abs(list[best] - note))
            best = k;
    return best;
}
export const above = (pc: number, lo: number) => lo + ((pc - lo) % 12 + 12) % 12;
export function place(pc: number, near: number, lo: number, hi: number) {
    let n = above(pc, near - 6);
    while (n > hi)
        n -= 12;
    while (n < lo)
        n += 12;
    return n;
}
export function jazzVoicing(ch: Chord, lo: number, prev: number[] | null): number[] {
    const v = QUAL[ch.q].voic, forms = [v, [v[2], v[3], v[0] + 12, v[1] + 12]];
    let best: number[] = [], score = Infinity;
    for (const form of forms) {
        const base = above((ch.root + form[0]) % 12, lo), notes = form.map(iv => base + iv - form[0]);
        let s = 0;
        if (prev)
            for (let k = 0; k < Math.min(4, prev.length); k++)
                s += Math.abs(notes[k] - prev[k]);
        else
            s = Math.abs(notes[0] - (lo + 4));
        if (s < score) {
            score = s;
            best = notes;
        }
    }
    return best;
}
export function leadCost(notes: number[], prev: number[] | null, centre: number) {
    const mean = notes.reduce((a, b) => a + b, 0) / notes.length;
    let s = Math.abs(mean - centre) * .4;
    for (let k = 1; k < notes.length; k++)
        if (notes[k] - notes[k - 1] <= 2 && notes[k - 1] < 55)
            s += 2;
    if (!prev)
        return s;
    if (prev.length === notes.length)
        for (let k = 0; k < notes.length; k++)
            s += Math.abs(notes[k] - prev[k]);
    else
        for (const n of notes) {
            let d = 99;
            for (const p of prev)
                d = Math.min(d, Math.abs(p - n));
            s += d;
        }
    for (const n of notes)
        if (prev.includes(n))
            s -= .5;
    const outer = (v: number[]) => (v[v.length - 1] - v[0]) % 12, dirLo = notes[0] - prev[0], dirHi = notes[notes.length - 1] - prev[prev.length - 1];
    if ((outer(notes) === 7 || outer(notes) === 0) && outer(prev) === outer(notes) && dirLo && Math.sign(dirLo) === Math.sign(dirHi))
        s += 3;
    return s;
}
export function voice(pcs: number[], lo: number, hi: number, prev: number[] | null): number[] {
    let best: number[] = [], score = Infinity;
    const centre = (lo + hi) / 2;
    for (let r = 0; r < pcs.length; r++)
        for (let oct = 0; oct < 2; oct++) {
            const notes = [above(pcs[r], lo) + 12 * oct];
            for (let k = 1; k < pcs.length; k++) {
                const last = notes[k - 1], pc = pcs[(r + k) % pcs.length];
                notes.push(last + (((pc - last) % 12 + 12) % 12 || 12));
            }
            if (notes[notes.length - 1] > hi && best.length)
                continue;
            const s = leadCost(notes, prev, centre);
            if (s < score) {
                score = s;
                best = notes;
            }
        }
    return best;
}
export type L = {
    b: number;
    d: number;
    i: Inst;
    n: number;
    v: number;
    p?: number;
    late?: number;
    g?: Group;
};
export class Comp {
    events: NoteEvent[] = [];
    info: SongInfo = { name: "", palette: "", prog: "", groove: "", motif: "", meter: "" };
    root = 0;
    minor = false;
    beat = .75;
    beats = 4;
    bar = 3;
    swing = .5;
    unit = .5;
    warp: ((t: number) => number) | null = null;
    dyn: ((t: number) => number) | null = null;
    endShift = 0;
    pulse = true;
    constructor(readonly rng: () => number, readonly genre: FocusGenreId) { }
    r(a: number, b: number) { return a + (b - a) * this.rng(); }
    int(a: number, b: number) { return Math.floor(this.r(a, b + 1 - 1e-9)); }
    pick<T>(list: readonly T[]): T { return list[Math.floor(this.rng() * list.length)]; }
    chance(p: number) { return this.rng() < p; }
    hum(ms: number) { return (this.rng() + this.rng() - 1) * ms / 1000; }
    vel(base: number) { return base * this.r(.92, 1.08); }
    setTempo(bpm: number, beats = 4) { this.beat = 60 / bpm; this.beats = beats; this.bar = this.beat * beats; }
    get keyScale() { return (this.minor ? AEO : ION).map(iv => (this.root + iv) % 12); }
    tb(beats: number) {
        const u = this.unit * 2, pair = Math.floor(beats / u), frac = beats - pair * u, half = this.unit;
        const swung = frac < half ? frac * 2 * this.swing : u * this.swing + (frac - half) * 2 * (1 - this.swing);
        return (pair * u + swung) * this.beat;
    }
    add(t: number, d: number, i: Inst, n: number, v: number, p = 0, g?: Group) {
        t = Math.max(0, t);
        const w = this.warp, start = w ? w(t) : t, len = w ? w(t + d) - start : d;
        const e: NoteEvent = { t: start, d: Math.max(.04, len), i, n, v: clamp(v * (this.dyn ? this.dyn(start) : 1), .03, 1), p: clamp(p, -1, 1) };
        if (g)
            e.g = g;
        this.events.push(e);
    }
    stamp(layer: L[], bar0: number, o: {
        gain?: number;
        hum?: number;
        up?: number;
        from?: number;
        to?: number;
        inst?: Inst;
        g?: Group;
    } = {}) {
        const base = bar0 * this.beats;
        if (o.gain === 0)
            return;
        for (const e of layer) {
            if (e.b < (o.from ?? -1) || e.b >= (o.to ?? 1e9))
                continue;
            const onset = this.tb(base + e.b);
            const duration = this.tb(base + e.b + e.d) - onset;
            this.add(onset + (e.late ?? 0) + (o.hum ? this.hum(o.hum) : 0), duration, o.inst ?? e.i, e.n ? e.n + (o.up ?? 0) : 0, this.vel(e.v * (o.gain ?? 1)), e.p ?? 0, o.g ?? e.g);
        }
    }
    scaleFor(ch: Chord) {
        const key = this.keyScale;
        return tonesOf(ch).every(pc => key.includes(pc)) ? key : QUAL[ch.q].scale.map(iv => (ch.root + iv) % 12);
    }
}
export const MIX0: Record<Group, Mix> = {
    keys: { gain: 1, verb: .25, echo: 0 }, hook: { gain: 1, verb: .3, echo: .2 }, pad: { gain: 1, verb: .4, echo: 0 }, bass: { gain: 1, verb: 0, echo: 0 },
    drums: { gain: 1, verb: .08, echo: 0 }, perc: { gain: 1, verb: .12, echo: 0 }, fx: { gain: 1, verb: .5, echo: .2 },
};
export const mixOf = (o: Partial<Record<Group, Partial<Mix>>>): Record<Group, Mix> => {
    const out = {} as Record<Group, Mix>;
    for (const g of Object.keys(MIX0) as Group[])
        out[g] = { ...MIX0[g], ...o[g] };
    return out;
};
export const FX0: SongFx = { wobble: 0, tremolo: 0, padCut: 1400, padWave: "warm", pump: 0 };
export function bedCurve(c: Comp, length: number, lo: number, hi: number, every: [
    number,
    number
]): Array<[
    number,
    number
]> {
    const points: Array<[
        number,
        number
    ]> = [];
    for (let t = 0; t < length; t += c.r(every[0], every[1]))
        points.push([t, c.r(lo, hi)]);
    points.push([length, (lo + hi) / 2]);
    return points;
}
export type Cell = Array<[
    number,
    number
]>;
export type HookRhythm = [
    Cell,
    Cell,
    Cell
];
const ARROW = (m: number) => m > 1 ? "⇈" : m === 1 ? "↗" : m === 0 ? "→" : m === -1 ? "↘" : "⇊";
export function writeHook(c: Comp, o: {
    B: number;
    rhythm: HookRhythm;
    ladder: number[];
    chordAt: (bar: number, beat: number) => Chord;
    inst: Inst;
    vel: number;
    pan?: number;
    seq?: number;
    short?: boolean;
}): {
    notes: L[];
    text: string;
} {
    const lad = o.ladder, size = lad.length, [m, cont, endc] = o.rhythm, seq = o.seq ?? c.pick([1, -1, 2, -2, 0]);
    const archetype = c.pick(["sigh", "arch", "call", "float"] as const);
    const totalQ = m.length + cont.length;
    const moves: number[] = [];
    for (let k = 1; k < totalQ; k++) {
        const frac = k / Math.max(1, totalQ - 1);
        let mv: number;
        if (archetype === "sigh") {
            mv = k === 1 ? c.pick([1, 2]) : frac < .45 ? c.pick([0, 1, -1]) : c.pick([-1, -1, 0, -2]);
        }
        else if (archetype === "arch") {
            mv = k === 1 ? c.pick([2, 3]) : frac < .55 ? c.pick([1, 1, 0]) : c.pick([-1, -1, -2]);
        }
        else if (archetype === "call") {
            mv = k === 1 ? c.pick([1, -1]) : k === m.length ? c.pick([2, -1, 0]) : c.pick([0, -1, 1, -1]);
        }
        else {
            mv = c.pick([-1, 0, 1, 0, -1, 1]);
        }
        if (moves.length && Math.abs(moves[moves.length - 1]) >= 2 && Math.sign(mv) === Math.sign(moves[moves.length - 1]))
            mv = -Math.sign(mv);
        moves.push(mv);
    }
    const firstTones = tonesOf(o.chordAt(0, 0)), mid = Math.floor(size * (archetype === "arch" ? .42 : .55)) + c.int(-1, 1);
    let s0 = clamp(mid, 0, size - 1);
    for (let d = 0; d < size; d++) {
        const up = s0 + d, down = s0 - d;
        if (up < size && firstTones.includes(lad[up] % 12)) {
            s0 = up;
            break;
        }
        if (down >= 0 && firstTones.includes(lad[down] % 12)) {
            s0 = down;
            break;
        }
    }
    const path = [0];
    for (const mv of moves)
        path.push(path[path.length - 1] + mv);
    const lo = Math.min(...path), hi = Math.max(...path), shift = s0 + lo < 0 ? -(s0 + lo) : s0 + hi > size - 1 ? size - 1 - (s0 + hi) : 0;
    s0 = clamp(s0 + shift, 0, size - 1);
    const qIdx = path.map(p => clamp(s0 + p, 0, size - 1));
    const fit = (ch: Chord) => {
        const t = tonesOf(ch);
        return ch.q === "m7b5" || ch.q === "dim7" || ch.q === "7alt" ? t : [...t, (ch.root + 2) % 12];
    };
    const expressive = o.inst === "felt" || o.inst === "piano" || o.inst === "jazzgtr" || o.inst === "nylon" || o.inst === "flute" || o.inst === "trumpet" || o.inst === "vibes" || o.inst === "ep";
    const legato = o.inst === "flute" || o.inst === "trumpet" || o.inst === "cello" || o.inst === "strings" || o.inst === "horn" || o.inst === "felt" || o.inst === "piano";
    const notes: L[] = [];
    const put = (bar: number, cell: Cell, idx: number[], finalTo?: number) => {
        cell.forEach(([b, d], k) => {
            let n = lad[clamp(idx[k], 0, size - 1)];
            const bb = b % o.B, ch = o.chordAt(bar + Math.floor(b / o.B), bb), ok = fit(ch);
            const strong = bb === 0 || (o.B === 4 && bb === 2) || d >= 1;
            if (finalTo !== undefined && k === cell.length - 1)
                n = finalTo;
            else if (strong && !ok.includes(n % 12)) {
                const near = lad.filter(x => ok.includes(x % 12) && Math.abs(x - n) <= 3);
                if (near.length)
                    n = near[nearest(near, n)];
            }
            if (expressive && k === 0 && d >= 1.5 && bar % 2 === 0 && c.chance(.32)) {
                const gIdx = clamp(nearest(lad, n) - 1, 0, size - 1);
                if (lad[gIdx] !== n && Math.abs(lad[gIdx] - n) <= 2) {
                    notes.push({ b: bar * o.B + Math.max(0, b - .08), d: .18, i: o.inst, n: lad[gIdx], v: o.vel * .62, p: o.pan ?? .1, late: -.04, g: "hook" });
                }
            }
            const position = ((bar * o.B + b) % (2 * o.B)) / (2 * o.B);
            const stress = .86 + .20 * Math.sin(Math.PI * position);
            const release = k === cell.length - 1 && d >= 1.5;
            notes.push({ b: bar * o.B + b, d: d * (legato ? 1.04 : release ? .99 : .94), i: o.inst, n,
                v: o.vel * (strong ? 1 : .82) * stress * (release ? .88 : 1), p: o.pan ?? .1, g: "hook" });
        });
    };
    const mIdx = (from: number) => qIdx.slice(0, m.length).map(i => i - qIdx[0] + from);
    const walk = (from: number, to: number, count: number) => Array.from({ length: count }, (_, k) => count === 1 ? to : Math.round(from + (to - from) * (k + 1) / count));
    const chordTone = (bar: number, beat: number, near: number) => {
        const t = tonesOf(o.chordAt(bar, beat)), cands = lad.map((x, k) => [x, k] as const).filter(([x]) => t.includes(x % 12));
        let best = near, d = 99;
        for (const [, k] of cands)
            if (Math.abs(k - near) < d) {
                d = Math.abs(k - near);
                best = k;
            }
        return best;
    };
    put(0, m, qIdx.slice(0, m.length));
    put(1, cont, qIdx.slice(m.length));
    const moved = mIdx(qIdx[0] + seq);
    put(2, m, moved);
    const endBeat = endc[endc.length - 1][0], rest = chordTone(3, endBeat, moved[moved.length - 1] + c.pick([-1, -2, 1]));
    put(3, endc, walk(moved[moved.length - 1], rest, endc.length));
    let dev = archetype;
    if (!o.short) {
        const span = m[m.length - 1][0] + m[m.length - 1][1];
        const mode = c.pick(span <= o.B ? ["repeat", "augment", "lift"] : ["repeat", "lift"]);
        if (mode === "augment")
            put(4, m.map(([b, d]) => [b * 2, d * 2] as [
                number,
                number
            ]), qIdx.slice(0, m.length));
        else {
            const bump = mode === "lift" ? 1 : 0;
            put(4, m, qIdx.slice(0, m.length).map(i => i + bump));
            put(5, cont, qIdx.slice(m.length).map(i => i + bump));
        }
        const peak = c.pick([1, 2, 1, 0]), last = mIdx(qIdx[0] + peak);
        put(6, m, last);
        const landing = chordTone(7, endBeat, s0);
        put(7, endc, walk(last[last.length - 1], landing, endc.length), lad[landing]);
        dev += `, ${mode}${peak ? ` +${peak}` : ""}`;
    }
    const text = `${m.length}+${cont.length} ${moves.map(ARROW).join("")}, ${dev}`;
    return { notes, text };
}
export function cosmosJourney(c: Comp, minor: boolean, count: number): {
    chords: Chord[];
    labels: string[];
} {
    const majorGraph: Record<string, string[]> = {
        Imaj9: ["IVmaj9", "VIm9", "IIIm7", "Iadd9", "Vsus4"],
        Iadd9: ["IVmaj9", "VIm9", "IIIm7", "Vadd9"],
        IVmaj9: ["Imaj9", "VIm9", "IIIm7", "IIm9", "Vsus4", "IVm6"],
        VIm9: ["IVmaj9", "IIIm7", "IIm9", "Iadd9", "Vsus4"],
        IIIm7: ["IVmaj9", "VIm9", "IIm9", "Imaj9"],
        IIm9: ["Vsus4", "IVmaj9", "Imaj9", "VIm9"],
        Vsus4: ["Imaj9", "VIm9", "IVmaj9", "Iadd9"],
        Vadd9: ["VIm9", "IVmaj9", "Imaj9"],
        IVm6: ["Imaj9", "Iadd9", "IIIm7"],
    };
    const minorGraph: Record<string, string[]> = {
        Im9: ["bVImaj9", "IVm9", "bIIImaj9", "bVIIadd9", "Imadd9"],
        Imadd9: ["bVImaj9", "bIIImaj9", "IVm9"],
        bVImaj9: ["bIIImaj9", "bVIIadd9", "IVm9", "Im9", "Vsus4"],
        bIIImaj9: ["bVImaj9", "bVIIadd9", "IVm9", "Im9"],
        IVm9: ["Im9", "bVImaj9", "bVIIadd9", "bIIImaj9", "Vsus4"],
        bVIIadd9: ["Im9", "bVImaj9", "bIIImaj9", "IVm9"],
        Vsus4: ["Im9", "bVImaj9", "IVm9"],
    };
    const graph = minor ? minorGraph : majorGraph;
    const home = minor ? "Im9" : c.pick(["Imaj9", "Iadd9"]);
    const nebula = minor ? ["bVImaj9", "bIIImaj9", "IVm9", "bVIIadd9"] : ["IVmaj9", "VIm9", "IIIm7", "IVm6", "IIm9"];
    const labels: string[] = [home];
    let cur = home;
    for (let i = 1; i < count; i++) {
        const frac = i / Math.max(1, count - 1);
        if (i === count - 1) {
            cur = home;
            labels.push(cur);
            continue;
        }
        if (i === count - 2) {
            cur = minor ? c.pick(["bVImaj9", "bVIIadd9", "IVm9"]) : c.pick(["IVmaj9", "Vsus4", "IIm9"]);
            labels.push(cur);
            continue;
        }
        const nexts = (graph[cur] ?? [home]).filter(x => x !== cur && x !== labels[i - 2]);
        const act2 = frac > .28 && frac < .72;
        const pool = act2 ? nexts.filter(x => nebula.includes(x)) : nexts;
        cur = c.pick(pool.length ? pool : nexts.length ? nexts : [home]);
        labels.push(cur);
    }
    const chords = labels.map(tok => parse(tok, c.root)[0][0]);
    return { chords, labels };
}
export function themeReply(c: Comp, theme: L[], chordAt: (bar: number, beat: number) => Chord, inst: Inst, register: number, stretch = 1): L[] {
    const phrase = theme.filter(note => note.b < 2 * c.beats);
    if (!phrase.length)
        return [];
    const offset = 12 * Math.round((register - phrase[0].n) / 12);
    return phrase.map(note => {
        const b = note.b * stretch, beat = b % c.beats;
        const chord = chordAt(Math.floor(b / c.beats), beat);
        const accents = beat < .01 || note.d * stretch >= 1;
        const pitches = ladder(accents ? tonesOf(chord) : c.scaleFor(chord), register - 8, register + 9);
        const n = pitches[nearest(pitches, note.n + offset)];
        return { ...note, b, d: Math.min(note.d, 2 * c.beats - note.b) * stretch, i: inst, n, p: -.15, g: "hook" };
    });
}
export function varyHook(c: Comp, base: L[], o: {
    B: number;
    rhythm: HookRhythm;
    ladder: number[];
    chordAt: (bar: number, beat: number) => Chord;
    inst: Inst;
    vel: number;
    pan?: number;
    lift?: boolean;
}): L[] {
    const fresh = writeHook(c, { B: o.B, rhythm: o.rhythm, ladder: o.ladder, chordAt: o.chordAt, inst: o.inst, vel: o.vel, pan: o.pan }).notes;
    const open = base.filter(n => n.b < 2 * o.B).map(n => {
        const idx = nearest(o.ladder, n.n);
        const lifted = o.lift && n.d >= 1 && idx + 2 < o.ladder.length && c.chance(.35) ? o.ladder[idx + 2] : n.n;
        return { ...n, n: lifted, v: n.v * (o.lift ? 1.04 : .98) };
    });
    const mid = fresh.filter(n => n.b >= 2 * o.B && n.b < 4 * o.B);
    const restMid = c.chance(.32);
    const bar45 = restMid
        ? base.filter(n => n.b >= 4 * o.B && n.b < 5.2 * o.B).map(n => ({ ...n, v: n.v * .88 }))
        : fresh.filter(n => n.b >= 4 * o.B && n.b < 6 * o.B);
    const tail = fresh.filter(n => n.b >= 6 * o.B);
    return [...open, ...mid, ...bar45, ...tail];
}
export const HOOKS_8TH: HookRhythm[] = [
    [[[0, .5], [.5, .5], [1, 1], [2, 1.5]], [[0, 1], [1, 2]], [[0, .5], [.5, .5], [1, 3]]],
    [[[0, 1], [1, .5], [1.5, .5], [2, 2]], [[0, 2]], [[0, 1], [1, 3]]],
    [[[.5, .5], [1, .5], [1.5, 1], [3, 1]], [[0, 1.5], [2, 1]], [[0, 3]]],
    [[[0, .75], [.75, .75], [1.5, 1.5]], [[.5, .5], [1, 2.5]], [[0, .5], [.5, .5], [1, 3]]],
    [[[0, 1.5], [1.5, .5], [2, 1], [3, .5], [3.5, .5]], [[0, 2]], [[0, 1.5], [1.5, 2.5]]],
    [[[1, .5], [1.5, .5], [2, .5], [2.5, 1.5]], [[0, .5], [.5, .5], [1, 2]], [[0, 1], [1, 1], [2, 2]]],
    [[[0, .5], [.5, 1], [2, .5], [2.5, 1.5]], [[0, 1], [1, 2]], [[0, 3]]],
    [[[.5, 1], [1.5, .5], [2, 1.75]], [[1, 1], [2, 1.75]], [[0, 1.5], [1.5, 2.5]]],
    [[[0, 1.5], [2, .5], [2.5, 1.5]], [[.5, 1.5], [2.5, 1.25]], [[0, 3.5]]]
];
export const HOOKS_16TH: HookRhythm[] = [
    [[[0, .5], [.75, .5], [1.5, .5], [2, .5], [2.75, .5], [3.5, .5]], [[0, .75], [.75, .75], [1.5, 1.5]], [[0, .5], [.5, .5], [1, 2]]],
    [[[0, .75], [.75, .75], [1.5, .5], [2.5, .5], [3, .5], [3.5, .5]], [[.5, .5], [1.25, .5], [2, 1.5]], [[0, .75], [.75, 2.5]]],
    [[[.5, .5], [1, .5], [1.5, 1], [3, .5], [3.5, .5]], [[0, 1], [1.5, .5], [2, 1.5]], [[0, .5], [.5, .5], [1, .5], [1.5, 2]]],
    [[[0, .25], [.25, .25], [.5, .5], [1.5, .5], [2, 1], [3, .5]], [[0, .5], [.75, .75], [1.5, 2]], [[0, 1], [1, 2]]],
    [[[0, .75], [.75, .5], [1.5, 1], [2.75, .5], [3.25, .75]], [[0, 1.5], [2, 1.5]], [[0, .75], [.75, 3]]]
];
export const HOOKS_SLOW: HookRhythm[] = [
    [[[0, 2], [2, 1], [3, 1]], [[0, 3]], [[0, 4]]],
    [[[0, 1.5], [1.5, .5], [2, 2]], [[0, 4]], [[0, 2], [2, 2]]],
    [[[1, 1], [2, 2]], [[0, 1], [1, 3]], [[0, 4]]],
    [[[0, 3], [3, 1]], [[0, 2], [2, 2]], [[0, 4]]],
    [[[.5, 1.5], [2, 2]], [[1, 3]], [[0, 1.5], [1.5, 2.5]]],
    [[[0, 2.5], [2.5, 1.5]], [[0, 2], [2.5, 1.5]], [[0, 4]]],
    [[[1.5, 1], [2.5, 1.5]], [[0, 3.5]], [[0, 2.5], [2.5, 1.5]]]
];
export const HOOKS_SOUL: HookRhythm[] = [
    [[[.5, .5], [1, 1.5], [2.5, 1.25]], [[0, 2.5]], [[.5, .5], [1, 2.75]]],
    [[[0, 1.25], [1.5, .5], [2, 1.75]], [[.5, 2.0]], [[0, 1.0], [1, 2.75]]],
    [[[1, .5], [1.5, .5], [2, 2.0]], [[0, 1.5]], [[0, 3.0]]],
    [[[0, .5], [.5, 1.5], [2.5, 1.25]], [[0, 2.0]], [[.5, .5], [1, 2.5]]],
    [[[.75, .75], [1.5, 2.0]], [[.5, 1.0], [1.5, 2.0]], [[0, 3.0]]],
    [[[1.5, .5], [2, 1.25], [3.5, .5]], [[0, 2.25]], [[0, 1.5], [1.5, 2.5]]],
    [[[0, 1.75], [2.25, .75], [3, 1]], [[1, 2.5]], [[0, 3.5]]],
    [[[.5, 1.0], [2.0, .5], [2.5, 1.5]], [[0, 1.75], [2.5, 1.25]], [[0, 3.25]]]
];
export const HOOKS_3: HookRhythm[] = [
    [[[0, 1], [1, .5], [1.5, .5], [2, 1]], [[0, 3]], [[0, 1], [1, 2]]],
    [[[0, 1.5], [1.5, .5], [2, 1]], [[0, 2], [2, 1]], [[0, 3]]],
    [[[1, .5], [1.5, .5], [2, 1]], [[0, 1], [1, 2]], [[0, 3]]],
    [[[0, .5], [.5, .5], [1, 2]], [[0, 1], [1, 1], [2, 1]], [[0, 3]]]
];
export const HOOKS_3_SLOW: HookRhythm[] = [
    [[[0, 2], [2, 1]], [[0, 3]], [[0, 3]]],
    [[[0, 1], [1, 2]], [[0, 3]], [[0, 3]]],
    [[[0, 1.5], [1.5, 1.5]], [[0, 2], [2, 1]], [[0, 3]]],
    [[[.5, 1.5], [2, 1]], [[0, 2.5]], [[0, 3]]]
];
export type Grid = Partial<Record<Inst, string>>;
const HIT_VEL: Record<string, number> = { X: .92, x: .72, o: .44, g: .26 };
const DRUM_BASE: Partial<Record<Inst, number>> = { kick: 1, snare: .9, rim: .85, clap: .85, tom: .8, hat: .72, "hat-open": .62, shaker: .62, ride: .72, "brush-tap": .8, "brush-swish": .72, crash: .6 };
const DRUM_PAN: Partial<Record<Inst, number>> = { hat: .22, "hat-open": .25, shaker: -.3, ride: .35, rim: -.12, "brush-tap": -.12, "brush-swish": -.2, clap: .05 };
export type BassStep = [
    number,
    number | "T" | "F" | "S" | "A" | "D",
    number,
    number?
];
export type GrooveStyle = {
    name: string;
    groove: string;
    bpm: [
        number,
        number
    ];
    swing: [
        number,
        number
    ];
    unit: number;
    meter: 3 | 4;
    minor: number;
    progs: [
        string[],
        string[]
    ];
    hold: number;
    chords?: {
        inst: Inst;
        voicing: "jazz" | "close" | "triad" | "spread" | "open";
        lo: number;
        rhythm: Cell[][];
        vel: number;
        roll?: number;
        pan?: number;
        g?: Group;
    };
    pad?: {
        inst: Inst;
        lo: number;
        vel: number;
        g?: Group;
    };
    bloom?: {
        inst: Inst;
        lo: number;
        vel: number;
        g?: Group;
    };
    galaxy?: {
        lo: number;
        vel: number;
    };
    cymbalSwell?: boolean;
    arp?: {
        inst: Inst;
        lo: number;
        hi: number;
        step: number;
        shapes: number[][];
        vel: number;
        mask?: number[][];
        g?: Group;
    };
    bass?: {
        inst: Inst;
        lo: number;
        hi: number;
        pats: BassStep[][];
        vel?: number;
    };
    kit: KitId;
    drums?: Grid[];
    lite?: Grid;
    fill?: Grid;
    lay?: number;
    hook: {
        inst: Inst;
        lo: number;
        hi: number;
        scale: "pent" | "key";
        cells: HookRhythm[];
        vel: number;
        double?: Inst;
        doubleUp?: number;
        pan?: number;
        counter?: Inst;
    };
    form: "loop" | "house";
    sound: (c: Comp) => Omit<Shape, "length">;
};
export function colour(c: Comp, prog: Chord[][], B: number): Chord[][] {
    if (B !== 4 || prog.length < 2)
        return prog;
    const out = prog.map(bar => [...bar]), last = out.length - 1, jazzy = prog.some(bar => bar.some(ch => /7|9/.test(ch.q)));
    const target = out[0][0], end = out[last];
    if (jazzy && end.length === 1 && !/^7|^9/.test(end[0].q) && end[0].root !== (target.root + 7) % 12 && c.chance(.4))
        out[last] = [end[0], { root: (target.root + 7) % 12, q: "7" }];
    if (!c.minor && c.chance(.35)) {
        const k = out.findIndex((bar, i) => i < last && bar.length === 1 && bar[0].root === (c.root + 5) % 12 && ["", "maj7", "add9", "maj9", "6"].includes(bar[0].q));
        if (k >= 0)
            out[k] = [out[k][0], { root: out[k][0].root, q: "m6" }];
    }
    return out;
}
export function groove(c: Comp, st: GrooveStyle): number {
    c.minor = c.chance(st.minor);
    c.setTempo(c.int(st.bpm[0], st.bpm[1]), st.meter);
    c.swing = c.r(st.swing[0], st.swing[1]);
    c.unit = st.unit;
    const B = st.meter, steps = B * 4;
    const list = st.progs[c.minor ? 1 : 0], formA = c.pick(list);
    let formB = c.pick(list);
    for (let k = 0; k < 8 && formB === formA && list.length > 1; k++)
        formB = c.pick(list);
    let coloured = false;
    const expand = (form: string) => {
        const plain = parse(form, c.root).flatMap(bar => Array.from({ length: st.hold }, () => bar)), out = colour(c, plain, B);
        if (out.some((bar, k) => bar.length !== plain[k].length))
            coloured = true;
        return out;
    };
    const progA = expand(formA), progA2 = expand(formA), progB = expand(formB);
    const chordRhythmA = st.chords ? c.pick(st.chords.rhythm) : [];
    const chordRhythmB = st.chords && st.chords.rhythm.length > 1 ? st.chords.rhythm.find(x => x !== chordRhythmA) ?? chordRhythmA : chordRhythmA;
    const arpShapeA = st.arp ? c.pick(st.arp.shapes) : [];
    const arpShapeB = st.arp && st.arp.shapes.length > 1 ? st.arp.shapes.find(x => x !== arpShapeA) ?? arpShapeA : arpShapeA;
    const arpMask = st.arp?.mask ? c.pick(st.arp.mask) : null;
    const bassPatA = st.bass ? c.pick(st.bass.pats) : [];
    const bassPatB = st.bass && st.bass.pats.length > 1 ? st.bass.pats.find(x => x !== bassPatA) ?? bassPatA : bassPatA;
    const gridA = st.drums?.length ? c.pick(st.drums) : null;
    const gridB = st.drums && st.drums.length > 1 ? st.drums.find(x => x !== gridA) ?? gridA : gridA;
    const layers = (prog: Chord[][], chordRhythm: Cell[], bassPat: BassStep[], arpShape: number[], openPad = false) => {
        const keys: L[] = [], pad: L[] = [], bloom: L[] = [], galaxy: L[] = [], arp: L[] = [], bass: L[] = [];
        let prev: number[] | null = null, padPrev: number[] | null = null, bloomPrev: number[] | null = null;
        let low = st.bass ? Math.round((st.bass.lo + st.bass.hi) / 2) - 2 : 40;
        const n = prog.length;
        for (let pass = 0; pass < 2; pass++)
            for (let bar = 0; bar < n; bar++) {
                const chs = prog[bar];
                chs.forEach((ch, k) => {
                    const from = chs.length === 2 ? k * B / 2 : 0, to = chs.length === 2 ? from + B / 2 : B;
                    if (st.chords) {
                        const v = st.chords.voicing, lo = st.chords.lo + (openPad ? 2 : 0), t = tonesOf(ch);
                        prev = v === "jazz" ? jazzVoicing(ch, lo, prev)
                            : v === "triad" ? voice(t.slice(0, 3), lo, lo + 14, prev)
                                : v === "open" ? (() => { const r = place(ch.root, lo, lo - 4, lo + 7), q = QUAL[ch.q].tones; return [r, r + 7, r + 12 + q[1], r + 12 + (q[3] ?? q[2]), r + 14]; })()
                                    : v === "spread" ? (() => { const r = place(ch.root, lo + 2, lo - 3, lo + 8), q = QUAL[ch.q].tones; return [r, r + 7, r + 12 + q[1], r + 12 + (q[3] !== undefined && q[3] < 12 ? q[3] : q[2])]; })()
                                        : voice(t.length >= 4 ? t.slice(0, 4) : [...t, (ch.root + 2) % 12], lo, lo + 17, prev);
                    }
                    if (st.pad)
                        padPrev = voice(tonesOf(ch).slice(0, 3), st.pad.lo, st.pad.lo + 14, padPrev);
                    if (st.bloom)
                        bloomPrev = voice(tonesOf(ch).slice(0, 3), st.bloom.lo, st.bloom.lo + 15, bloomPrev);
                    if (!pass)
                        return;
                    if (st.chords) {
                        const cell = openPad && B === 4 ? [[0, 3.85]] as Cell : chordRhythm[bar % chordRhythm.length], notes = prev!;
                        const sustain = (st.chords.roll ?? 0) >= .015 ? 1.12 : .98;
                        for (const [b, d] of cell) {
                            if (b < from || b >= to)
                                continue;
                            notes.forEach((nn, j) => keys.push({ b: bar * B + b, d: Math.min(d, to - b + (st.hold > 1 ? .22 : .28)) * sustain, i: st.chords!.inst, n: nn, v: (b === from ? st.chords!.vel : st.chords!.vel * .86) * (j === notes.length - 1 ? 1.06 : j === 0 ? .95 : 1), late: (st.chords!.roll ?? .008) * j, p: st.chords!.pan ?? -.08, g: st.chords!.g ?? "keys" }));
                        }
                    }
                    if (st.pad)
                        padPrev!.forEach((nn, j) => pad.push({ b: bar * B + from, d: to - from + .35, i: st.pad!.inst, n: nn, v: st.pad!.vel, p: [-.45, .45, 0][j], late: j * .03, g: st.pad!.g ?? "pad" }));
                    if (st.bloom)
                        bloomPrev!.forEach((nn, j) => bloom.push({ b: bar * B + from, d: to - from + .45, i: st.bloom!.inst, n: nn, v: st.bloom!.vel, p: [-.42, .42, 0][j], late: j * .04, g: st.bloom!.g ?? "pad" }));
                    if (st.galaxy) {
                        const r = place(ch.root, st.galaxy.lo, st.galaxy.lo - 4, st.galaxy.lo + 7);
                        galaxy.push({ b: bar * B + from, d: to - from + .6, i: "galaxy", n: r, v: st.galaxy.vel, p: 0, g: "pad" });
                    }
                    if (st.arp) {
                        const a = st.arp, lad = ladder([...tonesOf(ch).slice(0, 4), ...(tonesOf(ch).length < 4 ? [(ch.root + 2) % 12] : [])], a.lo, a.hi);
                        for (let s = 0; s * a.step < to - from - 1e-6; s++) {
                            const idx = s + Math.round(from / a.step) + (bar % st.hold) * Math.round(B / a.step);
                            if (arpMask && !arpMask[idx % arpMask.length])
                                continue;
                            arp.push({ b: bar * B + from + s * a.step, d: a.step * 1.2, i: a.inst, n: lad[arpShape[idx % arpShape.length] % lad.length], v: idx % 4 === 0 ? a.vel : a.vel * .82, p: idx % 2 ? .28 : -.28, g: a.g ?? "keys" });
                        }
                    }
                });
                if (pass && st.bass) {
                    const next = prog[(bar + 1) % n][0];
                    const activeBass: BassStep[] = openPad && st.form === "loop" && B === 4 && (st.kit === "lofi" || st.kit === "soft")
                        ? [[0, 0, 2.4, .74], [2.5, "F", 1.3, .58]]
                        : bassPat;
                    for (const [b, deg, d, v] of activeBass) {
                        const ch = chs[chs.length === 2 && b >= B / 2 ? 1 : 0], q = QUAL[ch.q].tones, r = place(ch.root, low, st.bass.lo, st.bass.hi);
                        let note: number;
                        if (deg === "A")
                            note = place(next.root, r, st.bass.lo, st.bass.hi + 2) - 1;
                        else if (deg === "D")
                            note = place((next.root + 7) % 12, r, st.bass.lo, st.bass.hi + 4);
                        else
                            note = r + (deg === "T" ? q[1] : deg === "F" ? q[2] : deg === "S" ? (q[3] ?? 12) % 12 + (q[3] ? 0 : 12) : deg);
                        bass.push({ b: bar * B + b, d: d * .96, i: st.bass.inst, n: note, v: (v ?? .72) * (st.bass.vel ?? 1), g: "bass" });
                        if (b === 0)
                            low = r;
                    }
                }
            }
        return { keys, pad, bloom, galaxy, arp, bass, bars: n };
    };
    const A = layers(progA, chordRhythmA, bassPatA, arpShapeA, false);
    const A2 = layers(progA2, chordRhythmB, bassPatB, arpShapeB, false);
    const Bl = layers(progB, chordRhythmB, bassPatB, arpShapeB, true);
    const pcs = st.hook.scale === "pent" ? (c.minor ? PENT_MIN : PENT_MAJ).map(iv => (c.root + iv) % 12) : c.keyScale;
    const hookLadder = ladder(pcs, st.hook.lo, st.hook.hi);
    const chordIn = (prog: Chord[][]) => (bar: number, beat: number) => { const chs = prog[bar % prog.length]; return chs[chs.length === 2 && beat >= B / 2 ? 1 : 0]; };
    const harmonyA = chordIn(progA), harmonyA2 = chordIn(progA2), harmonyB = chordIn(progB);
    const hook = writeHook(c, { B, rhythm: c.pick(st.hook.cells), ladder: hookLadder, chordAt: harmonyA, inst: st.hook.inst, vel: st.hook.vel, pan: st.hook.pan });
    const hookA2 = varyHook(c, hook.notes, { B, rhythm: c.pick(st.hook.cells), ladder: hookLadder, chordAt: harmonyA2, inst: st.hook.inst, vel: st.hook.vel, pan: st.hook.pan, lift: false });
    const hookA3 = varyHook(c, hook.notes, { B, rhythm: c.pick(st.hook.cells), ladder: hookLadder, chordAt: harmonyA2, inst: st.hook.inst, vel: st.hook.vel * 1.02, pan: st.hook.pan, lift: true });
    const counterInst = st.hook.counter ?? st.hook.double ?? st.hook.inst;
    const counter = writeHook(c, { B, rhythm: c.pick(B === 3 ? HOOKS_3_SLOW : HOOKS_SLOW), ladder: ladder(pcs, st.hook.lo - 5, st.hook.hi - 4), chordAt: harmonyB, inst: counterInst, vel: st.hook.vel * .88, pan: -(st.hook.pan ?? .1) });
    const replyVoice = c.genre === "study" ? st.chords?.inst ?? counterInst : counterInst;
    const stretch = c.genre === "focus" ? 2 : 1;
    const reply = themeReply(c, hook.notes, harmonyB, replyVoice, st.hook.lo - 2, stretch);
    if (c.genre === "code") {
        for (const note of reply) {
            note.d = Math.min(note.d, .42);
            note.v *= .86;
        }
    }
    const contrast = [...reply, ...counter.notes.filter(note => note.b >= 2 * B * stretch)];
    const liteOf = (gr: Grid | null): Grid => st.lite ?? Object.fromEntries(Object.entries(gr ?? {}).filter(([i]) => ["hat", "shaker", "ride", "brush-swish", "hat-open"].includes(i)));
    const drumBar = (bar: number, which: "full" | "relaxed" | "lite" | "fill" | "dropout", gain: number, k: number, gr: Grid | null) => {
        if (!gr)
            return;
        const g = which === "lite" ? liteOf(gr) : which === "fill" && st.fill ? { ...gr, ...st.fill } : gr;
        const fillKind = which === "fill" && !st.fill ? c.int(0, 5) : -1;
        const phraseWave = .94 + .08 * Math.sin(Math.PI * (k % 4) / 3);
        const barShiftKick = which === "full" && st.form === "loop" && B === 4 && (k % 4 === 3) && c.chance(.38);
        const barGhostSnare = (which === "full" || which === "relaxed") && B === 4 && (k % 2 === 1) && c.chance(.36);
        const hatBreath = (which === "full" || which === "relaxed") && B === 4 && c.chance(.22);
        for (const [inst, line] of Object.entries(g) as Array<[
            Inst,
            string
        ]>) {
            const bars = Math.max(1, Math.round(line.length / steps)), part = line.slice((k % bars) * steps, (k % bars) * steps + steps);
            if (which === "relaxed" && (inst === "shaker" || inst === "clap") && c.chance(.55))
                continue;
            for (let s = 0; s < part.length; s++) {
                if (which === "dropout" && s >= Math.floor(steps / 2))
                    continue;
                if (fillKind >= 0 && (inst === "kick" || inst === "snare" || inst === "rim" || inst === "clap") && s >= steps - 4)
                    continue;
                if (fillKind === 5 && s >= steps - 6)
                    continue;
                let ch = part[s];
                if (barShiftKick && inst === "kick" && s >= 6 && s <= 11 && ch !== "." && c.chance(.48))
                    ch = ".";
                if (hatBreath && (inst === "hat" || inst === "shaker") && (ch === "o" || ch === "g") && s % 4 !== 0 && c.chance(.35))
                    ch = ".";
                if (ch === "." || !HIT_VEL[ch])
                    continue;
                const late = (inst === "snare" || inst === "rim" || inst === "clap") ? (st.lay ?? 0) : (inst === "hat" || inst === "shaker") && s % 2 ? -.004 : 0;
                const vScale = (which === "relaxed" && (inst === "hat" || inst === "shaker") ? .84 : 1) * phraseWave;
                c.add(c.tb(bar * B + s / 4) + late + c.hum(inst === "kick" ? 5 : 8), inst === "hat-open" ? .3 : .2, inst, inst === "tom" ? 52 - Math.floor(s * 12 / steps) : 0, c.vel(HIT_VEL[ch] * (DRUM_BASE[inst] ?? .8) * Math.abs(gain) * vScale), DRUM_PAN[inst] ?? 0);
            }
        }
        if (barGhostSnare && !st.fill) {
            const ghostInst: Inst = gr.snare ? "snare" : gr.rim ? "rim" : "brush-tap";
            const step = c.pick([7, 11, 15]);
            c.add(c.tb(bar * B + step / 4) + (st.lay ?? 0) + c.hum(9), .18, ghostInst, 0, c.vel(.24 * gain), DRUM_PAN[ghostInst] ?? -.08);
        }
        if (barShiftKick && gr.kick && c.chance(.65)) {
            c.add(c.tb(bar * B + (steps - 2) / 4) + c.hum(6), .2, "kick", 0, c.vel(.48 * gain), 0);
        }
        if (fillKind === 0) {
            const fInst: Inst = gr.snare ? "snare" : "rim";
            [[B - .75, .24], [B - .5, .36], [B - .25, .50]].forEach(([bt, v]) => c.add(c.tb(bar * B + bt) + c.hum(7), .18, fInst, 0, c.vel(v * gain), DRUM_PAN[fInst] ?? 0));
        }
        else if (fillKind === 1 && B === 4) {
            const pitches = st.kit === "jazz" || st.kit === "soft" ? [52, 48, 45] : [50, 46, 43];
            pitches.forEach((p, idx) => c.add(c.tb(bar * B + 3 + idx * .33) + c.hum(7), .24, "tom", p, c.vel((.36 + idx * .07) * gain), -.18 + idx * .18));
        }
        else if (fillKind === 2) {
            c.add(c.tb(bar * B + B - .5), .34, "hat-open", 0, c.vel(.38 * gain), .25);
            if (gr.rim)
                c.add(c.tb(bar * B + B - .75) + c.hum(6), .18, "rim", 0, c.vel(.30 * gain), -.12);
        }
        else if (fillKind === 3 && B === 4) {
            c.add(c.tb(bar * B + 3.0) + c.hum(6), .2, "kick", 0, c.vel(.58 * gain), 0);
            c.add(c.tb(bar * B + 3.5) + c.hum(7), .2, gr.rim ? "rim" : "snare", 0, c.vel(.42 * gain), -.1);
            c.add(c.tb(bar * B + 3.75) + c.hum(6), .2, "kick", 0, c.vel(.46 * gain), 0);
        }
        else if (fillKind === 4) {
            const wash: Inst = st.kit === "jazz" ? "ride" : "hat-open";
            c.add(c.tb(bar * B + B - 1) + c.hum(6), .45, wash, 0, c.vel(.34 * gain), .26);
            c.add(c.tb(bar * B + B - .25) + c.hum(7), .22, gr.snare ? "snare" : "rim", 0, c.vel(.32 * gain), -.08);
        }
    };
    const shake = gridA && !gridA.shaker && st.kit !== "jazz" && st.kit !== "soft" && c.genre !== "focus" && c.genre !== "study" ? euclid(c.pick([5, 7, 9]), steps, c.int(0, 3)) : null;
    type Sec = {
        kind: "intro" | "A" | "B" | "break" | "build" | "drop" | "outro";
        bars: number;
    };
    const intro = clamp(Math.round(7.5 / c.bar), 2, 4);
    const secs: Sec[] = [];
    if (st.form === "house") {
        secs.push({ kind: "intro", bars: 4 }, { kind: "A", bars: 16 }, { kind: "build", bars: 8 }, { kind: "drop", bars: 16 }, { kind: "break", bars: 8 }, { kind: "build", bars: 4 }, { kind: "drop", bars: 16 });
        let total = secs.reduce((a, s) => a + s.bars, 0) + 8;
        if (total * c.bar < 160) {
            secs.push({ kind: "B", bars: 8 }, { kind: "drop", bars: 16 });
            total += 24;
        }
        secs.push({ kind: "outro", bars: 8 });
    }
    else {
        const sec = A.bars >= 8 ? A.bars : 8;
        secs.push({ kind: "intro", bars: intro }, { kind: "A", bars: sec }, { kind: "A", bars: sec }, { kind: "B", bars: sec }, { kind: "break", bars: 4 }, { kind: "A", bars: sec });
        let total = secs.reduce((a, s) => a + s.bars, 0) + 4;
        const want = c.r(175, 225);
        while (total * c.bar < want) {
            secs.splice(secs.length - 1, 0, { kind: "B", bars: sec }, { kind: "A", bars: sec });
            total += sec * 2;
        }
        secs.push({ kind: "outro", bars: 4 });
    }
    let bar = 0, aCount = 0;
    const lastA = secs.map(s => s.kind).lastIndexOf("A"), lift = st.form === "loop" && c.chance(.35) ? c.pick([2, 1]) : 0;
    if (!c.dyn) {
        const period = c.r(42, 72), phase = c.r(0, 6.28);
        c.dyn = t => 1 + .06 * Math.sin(6.283 * t / period + phase);
    }
    let up = 0;
    const stampBars = (lay: L[], loopBars: number, s0: number, count: number, gain: number, o: {
        inst?: Inst;
        up?: number;
        hum?: number;
    } = {}) => {
        if (gain <= 0 || !lay.length)
            return;
        for (let k = 0; k < count; k++) {
            const j = k % loopBars;
            c.stamp(lay, s0 + k - j, { gain, from: j * B, to: (j + 1) * B, hum: o.hum ?? 7, inst: o.inst, up: (o.up ?? 0) + up });
        }
    };
    secs.forEach((s, si) => {
        const useA2 = (s.kind === "A" && aCount >= 1) || s.kind === "drop";
        const L_ = s.kind === "B" ? Bl : useA2 ? A2 : A, next = secs[si + 1];
        if (si === lastA && lift)
            up = lift;
        const chords = s.kind === "build" ? .85 : s.kind === "intro" ? .88 : 1, pad = s.kind === "break" ? 1.18 : 1;
        stampBars(L_.keys, L_.bars, bar, s.bars, s.kind === "outro" ? .84 : chords);
        stampBars(L_.pad, L_.bars, bar, s.bars, pad * (s.kind === "drop" ? .88 : 1), { hum: 0 });
        const bloomGain = s.kind === "B" || s.kind === "drop" ? 1 : s.kind === "break" ? .94 : (s.kind === "A" && aCount >= 1) ? .85 : 0;
        if (bloomGain > 0)
            stampBars(L_.bloom, L_.bars, bar, s.bars, bloomGain, { hum: 0 });
        const galGain = s.kind === "break" ? 1.05 : s.kind === "B" ? .90 : (s.kind === "A" && aCount >= 2) ? .82 : s.kind === "outro" ? .95 : 0;
        if (galGain > 0 && L_.galaxy.length)
            stampBars(L_.galaxy, L_.bars, bar, s.bars, galGain, { hum: 0 });
        if (st.cymbalSwell && next && (next.kind === "B" || next.kind === "drop" || (next.kind === "A" && (s.kind === "break" || s.kind === "intro")))) {
            const swellDur = Math.min(4.4, c.bar * 1.65);
            c.add(Math.max(0, c.tb((bar + s.bars) * B) - swellDur * .88), swellDur, "swell", 0, .62, 0, "fx");
        }
        const arpLate = (st.chords || st.pad) && st.form === "loop" && (s.kind === "intro" || (s.kind === "A" && aCount === 0));
        stampBars(L_.arp, L_.bars, bar, s.bars, arpLate ? 0 : s.kind === "intro" ? .85 : 1, { hum: 4 });
        const bassOn = s.kind !== "break" && !(s.kind === "intro" && st.form === "loop" && st.drums) && s.kind !== "build";
        if (bassOn)
            stampBars(L_.bass, L_.bars, bar, s.bars, s.kind === "outro" ? .85 : 1, { hum: 5 });
        if (s.kind === "build" && st.bass)
            stampBars(L_.bass, L_.bars, bar, Math.max(0, s.bars - 2), .9, { hum: 4 });
        if (s.kind === "A" || s.kind === "drop") {
            const activeHook = aCount === 0 ? hook.notes : aCount === 1 ? hookA2 : hookA3;
            for (let k = 0; k < s.bars; k += 8) {
                const returning = s.kind === "A" && aCount > 0;
                const from = returning && aCount === 1 && c.chance(.35) ? 2 * B : 0;
                const to = Math.min(returning && aCount === 2 && k === 0 && s.bars > 8 ? 6 : 8, s.bars - k) * B;
                c.stamp(activeHook, bar + k, { hum: 9, up, from, to });
                if ((aCount >= 2 || s.kind === "drop") && st.hook.double) {
                    c.stamp(activeHook, bar + k, { hum: 9, inst: st.hook.double, up: (st.hook.doubleUp ?? 12) + up, gain: .54, from: Math.max(from, 4 * B), to });
                }
            }
            aCount++;
        }
        if (s.kind === "B")
            for (let k = 0; k < s.bars; k += 8)
                c.stamp(contrast, bar + k, { hum: 11, to: Math.min(8, s.bars - k) * B });
        if (s.kind === "intro" && c.genre === "study") {
            const pickup = themeReply(c, hook.notes, (_, beat) => harmonyA(s.bars - 1, beat), st.hook.inst, st.hook.lo + 5);
            c.stamp(pickup, bar + s.bars - 1, { gain: .72, to: B, hum: 8 });
        }
        const workoutLift = c.genre === "workout" && (s.kind === "build" || (s.kind === "break" && st.form === "loop"));
        if (workoutLift) {
            for (let k = 0; k < s.bars; k++) {
                const speed = k >= s.bars - 2 ? .25 : .5;
                for (let offset = 0; offset < B; offset += 2 * B * speed) {
                    const stopBeat = k === s.bars - 1 ? B - 1 : B;
                    const fragment = themeReply(c, hook.notes, (_, beat) => harmonyA(k, offset + beat), st.hook.inst, st.hook.lo + 4, speed);
                    const line = fragment.filter(note => note.b + offset < stopBeat).map(note => ({
                        ...note, b: note.b + offset, d: Math.min(note.d, stopBeat - offset - note.b),
                    }));
                    c.stamp(line, bar + k, { hum: 4, gain: .56 + .32 * k / s.bars, up });
                }
            }
        }
        else if (s.kind === "break") {
            c.stamp(hook.notes, bar, { hum: 12, gain: .78, to: Math.min(3, s.bars) * B });
        }
        const sectionGrid = s.kind === "B" ? gridB : gridA;
        const isFirstA = s.kind === "A" && aCount === 1;
        for (let k = 0; k < s.bars; k++) {
            if (s.kind === "intro" && st.form === "loop" && k < Math.max(1, s.bars - 2))
                continue;
            if (s.kind === "break" && st.form === "loop" && k < s.bars - 1)
                continue;
            if (s.kind === "break" && st.form === "house" && k < s.bars - 2)
                continue;
            if (s.kind === "outro" && k >= Math.max(1, s.bars - 2)) {
                if (k === s.bars - 2)
                    drumBar(bar + k, "lite", .62, k, sectionGrid);
                continue;
            }
            const last = (k === s.bars - 1 && next && next.kind !== s.kind) || (k % 8 === 7 && k < s.bars - 1);
            const fill = last && (st.form === "house" || next?.kind === "B" || next?.kind === "A" || next?.kind === "outro");
            const dropout = k === s.bars - 1 && next && (next.kind === "drop" || (next.kind === "B" && c.chance(.40)));
            const which = s.kind === "intro" || s.kind === "build" ? "lite"
                : s.kind === "break" ? "fill"
                    : dropout ? "dropout"
                        : fill ? "fill"
                            : isFirstA ? "relaxed" : "full";
            if (which === "full" && k % 8 === 3 && sectionGrid && c.chance(.45)) {
                c.add(c.tb((bar + k) * B + B - .5), .28, "hat-open", 0, c.vel(.26), .25);
            }
            if (shake && s.kind === "B")
                shake.forEach((on, st16) => {
                    if (on)
                        c.add(c.tb((bar + k) * B + st16 / 4) + c.hum(6), .2, "shaker", 0, c.vel(st16 % 4 === 0 ? .38 : .26), -.3);
                });
            drumBar(bar + k, which, s.kind === "intro" ? .76 : s.kind === "break" ? .72 : 1, k, sectionGrid);
            if (s.kind === "build" && gridA?.kick && k < s.bars - 1)
                for (let b = 0; b < B; b++)
                    c.add(c.tb((bar + k) * B + b), .3, "kick", 0, c.vel(.82), 0);
        }
        if (s.kind === "build") {
            const swellLen = Math.min(4.8, s.bars * c.bar * .45);
            c.add(Math.max(0, c.tb((bar + s.bars) * B) - swellLen - c.beat * .5), swellLen, "swell", 0, .58, 0, "fx");
            for (let k = 0; k < s.bars; k++) {
                const x = k / s.bars, step = x < .5 ? 1 : .5;
                for (let b = 0; b < B - (k === s.bars - 1 ? 1 : 0); b += step)
                    c.add(c.tb((bar + k) * B + b), .15, "snare", 0, .18 + .32 * (x + b / B / s.bars), 0);
            }
        }
        if ((s.kind === "drop" || (s.kind === "A" && si > 1 && secs[si - 1].kind !== "A")) && (st.kit === "house" || st.kit === "synthwave"))
            c.add(c.tb(bar * B), 2, "crash", 0, .28, 0);
        bar += s.bars;
    });
    const home: Chord = { root: (c.root + up) % 12, q: c.minor ? "m9" : "maj9" };
    c.endShift = up;
    if (st.chords) {
        const lo = st.chords.lo, notes = st.chords.voicing === "jazz" ? jazzVoicing(home, lo, null) : voice(tonesOf(home).slice(0, 3), lo, lo + 14, null);
        notes.forEach((n, j) => c.add(c.tb(bar * B) + j * .035, c.beat * B * 1.8, st.chords!.inst, n, st.chords!.vel * .88, -.1, st.chords!.g ?? "keys"));
    }
    else if (st.pad)
        voice(tonesOf(home).slice(0, 3), st.pad.lo, st.pad.lo + 14, null).forEach((n, j) => c.add(c.tb(bar * B), c.beat * B * 1.8, st.pad!.inst, n, st.pad!.vel, [-.5, .5, 0][j], st.pad!.g ?? "pad"));
    if (st.bass)
        c.add(c.tb(bar * B), c.beat * B * 1.5, st.bass.inst, place(home.root, st.bass.lo + 5, st.bass.lo, st.bass.hi), .60, 0, "bass");
    c.add(c.tb(bar * B), c.beat * 2.4, st.hook.inst, hookLadder[nearest(hookLadder, place(c.root, (st.hook.lo + st.hook.hi) / 2, st.hook.lo, st.hook.hi))] + up, st.hook.vel * .78, .1, "hook");
    const name = (i: Inst | undefined) => i ?? "";
    c.info.palette = [st.chords && `${name(st.chords.inst)} chords`, st.pad && `${name(st.pad.inst)} pad`, st.galaxy && "galaxy shimmer", st.arp && `${name(st.arp.inst)} arp`, st.bass && `${name(st.bass.inst)} bass`, `${st.hook.inst} hook${st.hook.double ? "+" + st.hook.double : ""}`].filter(Boolean).join(", ");
    c.info.prog = `${formA}  /  B: ${formB}${coloured ? " (coloured)" : ""}${lift ? `, last A up ${lift}` : ""}`;
    c.info.groove = `${st.groove}, swing ${Math.round(c.swing * 100)}%`;
    c.info.motif = hook.text;
    c.info.meter = `${B}/4`;
    return bar * c.bar + 3.8;
}

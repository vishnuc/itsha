import type { Bed, Group, Inst, NoteEvent, SongPlan } from "./composer.ts";
import { rainBedSample, rainThunderSample, sampleById, sampleDrum, samplePackReady, sampleZone } from "./samples.ts";
import { biquad, mtof, renderBed, renderHeld, renderHit, renderRiser, renderThunder, renderTone, type HeldId, type HitId, type ToneId } from "./synth.ts";
export type Rack = {
    ctx: BaseAudioContext;
    plan: SongPlan;
    groups: Record<Group, AudioNode>;
    at(group: Group, pan: number): AudioNode;
    atStereo(group: Group, pan: number): AudioNode;
    bed: AudioNode;
    pump: AudioParam | null;
    rng: () => number;
    robin: Record<string, number>;
    track(source: AudioScheduledSourceNode): void;
    untrack(source: AudioScheduledSourceNode): void;
};
const cache = new Map<string, AudioBuffer>();
const CACHE_BYTES = 64 * 1024 * 1024;
let cached = 0;
function buffer(ctx: BaseAudioContext, key: string, make: () => Float32Array[]): AudioBuffer {
    const id = `${ctx.sampleRate}:${key}`;
    let hit = cache.get(id);
    if (!hit) {
        const chans = make();
        hit = ctx.createBuffer(chans.length, chans[0].length, ctx.sampleRate);
        chans.forEach((data, ch) => hit!.getChannelData(ch).set(data));
        cache.set(id, hit);
        cached += hit.length * hit.numberOfChannels * 4;
        for (const [k, b] of cache) {
            if (cached <= CACHE_BYTES)
                break;
            if (k === id)
                continue;
            cache.delete(k);
            cached -= b.length * b.numberOfChannels * 4;
        }
    }
    else {
        cache.delete(id);
        cache.set(id, hit);
    }
    return hit;
}
export const bufferBytes = () => cached;
const bedTake = (seed: number) => (seed ^ (seed >>> 16)) & 3;
export function trimBuffers(ctx: BaseAudioContext, plans: SongPlan[]) {
    const keep = new Set<string>();
    for (const plan of plans) {
        for (const key of bufferKeys(plan))
            keep.add(`${ctx.sampleRate}:${key}`);
        for (const bed of plan.beds)
            keep.add(`${ctx.sampleRate}:bed:${bed.id}:${bedTake(plan.seed)}`);
    }
    for (const [k, b] of cache)
        if (!keep.has(k) && !k.includes(":riser:") && !k.includes(":thunder:")) {
            cache.delete(k);
            cached -= b.length * b.numberOfChannels * 4;
        }
}
const loops = new Map<string, [
    number,
    number
]>();
function heldBuffer(ctx: BaseAudioContext, id: HeldId, zone: number) {
    const key = `held:${id}:${zone}`;
    const b = buffer(ctx, key, () => { const h = renderHeld(id, zone, ctx.sampleRate); loops.set(key, [h.loopStart, h.loopEnd]); return [h.data]; });
    if (!loops.has(key)) {
        const h = renderHeld(id, zone, ctx.sampleRate);
        loops.set(key, [h.loopStart, h.loopEnd]);
    }
    return { b, loop: loops.get(key)! };
}
const zoneOf = (note: number) => Math.round(note / 3) * 3;
type Struck = {
    gain: number;
    sampleGain?: number;
    group: Group;
    rel: number;
    bright?: [
        number,
        number,
        number
    ];
    fallback?: ToneId;
};
const STRUCK: Partial<Record<Inst, Struck>> = {
    piano: { gain: 0.434, sampleGain: 0.44, group: "keys", rel: .38, bright: [500, 2, 22] },
    felt: { gain: 0.46, sampleGain: 0.50, group: "keys", rel: .52, bright: [430, 2, 14] },
    ep: { gain: 0.36, group: "keys", rel: .20, bright: [600, 2.5, 10] },
    upright: { gain: 1.6, sampleGain: 0.68, group: "bass", rel: .14, bright: [300, 3, 8] },
    ebass: { gain: 1.25, sampleGain: 0.64, group: "bass", rel: .12, fallback: "upright" },
    nylon: { gain: 1.19, sampleGain: 0.48, group: "keys", rel: .30 },
    jazzgtr: { gain: 1.12, sampleGain: 0.46, group: "keys", rel: .30, fallback: "nylon" },
    steel: { gain: 1.54, group: "keys", rel: .25 },
    harp: { gain: 0.71, sampleGain: 0.48, group: "hook", rel: .45 },
    vibes: { gain: 0.387, sampleGain: 0.42, group: "hook", rel: .28 },
    celesta: { gain: 0.386, group: "hook", rel: 0 },
    celestia: { gain: 0.34, group: "hook", rel: .85 },
    bell: { gain: 0.45, group: "hook", rel: 0 },
    fmbell: { gain: 0.284, group: "hook", rel: 0 },
    marimba: { gain: 0.742, group: "hook", rel: 0 },
    kalimba: { gain: 0.466, group: "hook", rel: 0 },
    musicbox: { gain: 0.268, group: "hook", rel: 0 },
    steelpan: { gain: 0.564, group: "hook", rel: .3 },
    handpan: { gain: 0.545, group: "hook", rel: 0 },
    bowl: { gain: 0.46, group: "fx", rel: 0 },
    crystal: { gain: 0.30, group: "fx", rel: 0 },
    gong: { gain: 0.50, sampleGain: 0.34, group: "fx", rel: 0 },
    tanpura: { gain: 0.692, group: "pad", rel: .6 },
    pluck: { gain: 0.38, group: "hook", rel: 0 },
    stab: { gain: 0.28, group: "keys", rel: .06 },
};
type Hit = {
    gain: number;
    sampleGain?: number;
    group: Group;
    variants: number;
};
const HITS: Partial<Record<Inst, Hit>> = {
    kick: { gain: 1.04, sampleGain: 0.78, group: "drums", variants: 1 },
    snare: { gain: 0.67, sampleGain: 0.62, group: "drums", variants: 3 },
    rim: { gain: 0.40, sampleGain: 0.44, group: "drums", variants: 2 },
    clap: { gain: 0.45, sampleGain: 0.48, group: "drums", variants: 3 },
    tom: { gain: 1.12, group: "drums", variants: 1 },
    hat: { gain: 0.425, sampleGain: 0.28, group: "perc", variants: 4 },
    "hat-open": { gain: 0.29, sampleGain: 0.26, group: "perc", variants: 3 },
    shaker: { gain: 0.63, sampleGain: 0.32, group: "perc", variants: 4 },
    ride: { gain: 0.40, sampleGain: 0.36, group: "perc", variants: 3 },
    crash: { gain: 0.30, sampleGain: 0.30, group: "perc", variants: 1 },
    "brush-tap": { gain: 0.60, sampleGain: 0.36, group: "perc", variants: 4 },
    "brush-swish": { gain: 0.50, sampleGain: 0.34, group: "perc", variants: 4 },
};
type HeldSpec = {
    peak: number;
    samplePeak?: number;
    copies: number[];
    vib: [
        number,
        number,
        number
    ];
    attack: [
        number,
        number,
        number
    ];
    rel: number;
    fallback?: HeldId;
};
const HELD: Partial<Record<Inst, HeldSpec>> = {
    strings: { peak: .18, samplePeak: .17, copies: [-6, 6], vib: [4.8, 5, .55], attack: [.38, 1.25, .28], rel: .80 },
    cello: { peak: .18, samplePeak: .18, copies: [0], vib: [4.4, 7, .52], attack: [.26, .95, .24], rel: .70 },
    flute: { peak: .24, samplePeak: .25, copies: [0], vib: [4.9, 9, .32], attack: [.09, .24, .14], rel: .24 },
    horn: { peak: .19, samplePeak: .19, copies: [0], vib: [4.3, 4, .65], attack: [.32, 1.05, .25], rel: .75, fallback: "cello" },
    trumpet: { peak: .20, samplePeak: .19, copies: [0], vib: [4.9, 8, .38], attack: [.08, .22, .14], rel: .26, fallback: "flute" },
    glass: { peak: .15, samplePeak: .16, copies: [0], vib: [3.6, 3, .85], attack: [.75, 1.8, .34], rel: 1.35, fallback: "choir" },
    choir: { peak: .17, copies: [0], vib: [4.4, 6, .45], attack: [.50, 1.7, .32], rel: .95 },
};
const SUSTAINED_GROUP: Partial<Record<Inst, Group>> = {
    pad: "pad", cinpad: "pad", galaxy: "pad", supersaw: "pad", breath: "pad", drone: "pad",
    strings: "pad", cello: "pad", horn: "pad", glass: "pad", choir: "pad",
    organ: "keys", sub: "bass", bass: "bass", synbass: "bass", funkbass: "bass",
    lead: "hook", flute: "hook", trumpet: "hook", square: "hook", pulse: "hook",
    riser: "fx", swell: "fx", thunder: "fx",
};
const BED_GAIN: Record<Bed["id"], number> = { "rain-soft": 1.17, "rain-heavy": 1.44, wind: .82, vinyl: .045, water: .3, ocean: 1.4, fire: 1.26, "rain-roof": 1.43, "rain-leaves": 1.1 };
const LOUD: Record<string, number> = {
    "piano": 62, "felt": 64, "cello": 42, "ep": 52, "upright": 58, "ebass": 64, "nylon": 54, "jazzgtr": 54,
    "steel": 53.7, "harp": 56, "vibes": 52, "celesta": 52.5, "celestia": 36, "bell": 52.5, "fmbell": 52.5, "marimba": 51.3,
    "pluck": 42, "stab": 12, "kalimba": 52.5, "musicbox": 52.5, "steelpan": 52.5, "handpan": 52.5,
    "bowl": 200, "crystal": 180, "glass": 34, "gong": 150, "swell": 60, "tanpura": 53.7,
    "pad": 23.2, "pad:saw": 10.5, "cinpad": 20, "galaxy": 16, "supersaw": 34, "breath": 9.04, "drone": 18, "sub": 176,
    "lead": 50, "strings": 26, "horn": 40, "trumpet": 38, "choir": 36, "flute": 46, "square": 50.9, "pulse": 43.3,
    "organ": 22.2, "bass": 162, "synbass": 68, "funkbass": 162,
    "lofi:kick": 118, "lofi:snare": 24, "lofi:rim": 4.5, "lofi:hat": 7.95, "lofi:hat-open": 12.6, "lofi:shaker": 9.78, "lofi:clap": 10, "lofi:brush-tap": 11, "lofi:brush-swish": 28, "lofi:crash": 42,
    "jazz:kick": 110, "jazz:snare": 20, "jazz:rim": 4.5, "jazz:hat": 7.95, "jazz:hat-open": 12, "jazz:ride": 44, "jazz:brush-tap": 11.8, "jazz:brush-swish": 32, "jazz:shaker": 9.78, "jazz:crash": 42,
    "house:kick": 185, "house:clap": 14, "house:hat-open": 16, "house:hat": 9, "house:shaker": 10, "house:snare": 22, "house:rim": 4.5, "house:crash": 46.8,
    "synthwave:kick": 182, "synthwave:snare": 28.2, "synthwave:hat": 7.95, "synthwave:tom": 148, "synthwave:crash": 46.8,
    "soft:kick": 95, "soft:snare": 15, "soft:hat": 7.95, "soft:shaker": 9.78, "soft:rim": 4, "soft:crash": 38,
    "thunder": 67.6, "rain-soft": 437, "rain-heavy": 407, "wind": 93.3, "vinyl": 0.12, "water": 18.2, "ocean": 214, "fire": 155, "rain-roof": 398, "rain-leaves": 457,
};
export function songEnergy(plan: SongPlan): number {
    let sum = 0;
    for (const e of plan.events) {
        const struck = STRUCK[e.i], hit = HITS[e.i], group = e.g ?? struck?.group ?? hit?.group ?? SUSTAINED_GROUP[e.i] ?? "fx", mix = plan.mix[group].gain;
        let energy: number;
        if (struck)
            energy = (LOUD[e.i] ?? 50) * Math.pow(e.v / .6, 3);
        else if (hit)
            energy = (LOUD[`${plan.kit}:${e.i}`] ?? LOUD[`lofi:${e.i}`] ?? 10) * Math.pow(e.v / .7, 2.6);
        else if (e.i === "thunder" || e.i === "swell")
            energy = (LOUD[e.i] ?? 65) * Math.pow(e.v / .7, 2);
        else
            energy = (LOUD[e.i === "pad" && plan.fx.padWave === "saw" ? "pad:saw" : e.i] ?? 22) * Math.pow(e.v / .6, 2) * e.d;
        sum += energy * mix * mix;
    }
    for (const bed of plan.beds) {
        let area = 0;
        for (let k = 1; k < bed.points.length; k++) {
            const [t0, v0] = bed.points[k - 1], [t1, v1] = bed.points[k];
            area += (t1 - t0) * (v0 * v0 + v0 * v1 + v1 * v1) / 3;
        }
        sum += (LOUD[bed.id] ?? 0) * bed.gain * bed.gain * area;
    }
    return sum / plan.length;
}
const amp = (v: number) => Math.pow(v, 1.45);
function play(rack: Rack, sources: AudioScheduledSourceNode[], nodes: AudioNode[], stop: number) {
    let left = sources.length;
    for (const s of sources) {
        s.stop(stop);
        rack.track(s);
        s.onended = () => {
            rack.untrack(s);
            if (--left > 0)
                return;
            for (const n of [...sources, ...nodes]) {
                try {
                    n.disconnect();
                }
                catch { }
            }
        };
    }
}
function osc(ctx: BaseAudioContext, type: OscillatorType | PeriodicWave, freq: number, detune = 0) {
    const o = ctx.createOscillator();
    if (typeof type === "string")
        o.type = type as OscillatorType;
    else
        o.setPeriodicWave(type);
    o.frequency.value = freq;
    if (detune)
        o.detune.value = detune;
    return o;
}
const waves = new WeakMap<BaseAudioContext, Map<string, PeriodicWave>>();
function wave(ctx: BaseAudioContext, id: "pulse" | "organ") {
    let map = waves.get(ctx);
    if (!map) {
        map = new Map();
        waves.set(ctx, map);
    }
    let w = map.get(id);
    if (!w) {
        const N = 48, re = new Float32Array(N), im = new Float32Array(N);
        if (id === "pulse")
            for (let k = 1; k < N; k++) {
                re[k] = Math.sin(2 * Math.PI * k * .25) / (Math.PI * k);
                im[k] = (1 - Math.cos(2 * Math.PI * k * .25)) / (Math.PI * k);
            }
        else
            ([[1, 1], [2, .9], [3, .55], [4, .45], [6, .22], [8, .12]] as const).forEach(([k, a]) => { im[k] = a; });
        w = ctx.createPeriodicWave(re, im);
        map.set(id, w);
    }
    return w;
}
function vibrato(ctx: BaseAudioContext, t: number, rate: number, cents: number, after: number, targets: OscillatorNode[]) {
    const lfo = osc(ctx, "sine", rate), depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.setTargetAtTime(cents, t + after, after * .6 + .05);
    lfo.connect(depth);
    for (const o of targets)
        depth.connect(o.detune);
    return { lfo, depth };
}
const layerOf = (i: string, v: number) => STRUCK[i as Inst]?.bright ? (v < .6 ? ":s" : ":h") : "";
function toneKey(e: NoteEvent) {
    const fb = STRUCK[e.i]?.fallback ?? e.i;
    return `${fb}:${zoneOf(e.n)}${layerOf(fb, e.v)}`;
}
function toneBuffer(id: ToneId, zone: number, rate: number, layer: string) {
    const x = renderTone(id, zone, rate, layer === ":h"), bright = STRUCK[id]?.bright, v = layer === ":s" ? .5 : .8;
    if (bright)
        biquad(x, "lp", Math.min(16000, bright[0] + mtof(zone) * (bright[1] + bright[2] * v * v)), .5, rate);
    return x;
}
export function groupOf(e: NoteEvent): Group {
    return e.g ?? STRUCK[e.i]?.group ?? HITS[e.i]?.group ?? SUSTAINED_GROUP[e.i] ?? "fx";
}
function out(rack: Rack, e: NoteEvent, group: Group, panBias = 0) {
    const g = rack.ctx.createGain(), name = e.g ?? group, p = Math.round(Math.max(-.5, Math.min(.5, (e.p ?? 0) + panBias)) * 8) / 8;
    g.gain.value = 0;
    g.connect(p ? rack.at(name, p) : rack.groups[name]);
    return { g, nodes: [g] as AudioNode[] };
}
function outStereo(rack: Rack, e: NoteEvent, group: Group, panBias = 0) {
    const g = rack.ctx.createGain(), name = e.g ?? group, p = Math.round(Math.max(-.5, Math.min(.5, (e.p ?? 0) + panBias)) * 8) / 8;
    g.gain.value = 0;
    g.connect(p ? rack.atStereo(name, p) : rack.groups[name]);
    return { g, nodes: [g] as AudioNode[] };
}
export function playNote(rack: Rack, e: NoteEvent, t: number): number {
    const { ctx, plan } = rack, tune = plan.a4 / 440;
    const struck = STRUCK[e.i];
    if (struck) {
        const sample = e.i === "gong" ? sampleById(ctx, "gong_0")
            : e.i === "piano" ? (e.v >= .51 ? (sampleZone(ctx, "piano_f", e.n) ?? sampleZone(ctx, "piano", e.n)) : sampleZone(ctx, "piano", e.n))
                : e.i === "felt" ? (e.v >= .51 ? (sampleZone(ctx, "felt_f", e.n) ?? sampleZone(ctx, "felt", e.n)) : sampleZone(ctx, "felt", e.n))
                    : struck.sampleGain ? sampleZone(ctx, e.i, e.n) : null;
        if (sample) {
            const keyBias = e.i === "piano" || e.i === "felt" ? Math.max(-.22, Math.min(.22, (e.n - 60) * .0085))
                : e.i === "harp" || e.i === "vibes" ? Math.max(-.16, Math.min(.16, (e.n - 64) * .0065)) : 0;
            const { g, nodes } = outStereo(rack, e, struck.group, keyBias);
            const src = ctx.createBufferSource();
            src.buffer = sample.buffer;
            const hitIdx = rack.robin[e.i] = (rack.robin[e.i] ?? 0) + 1;
            const unison = (e.i === "piano" || e.i === "felt" || e.i === "nylon" || e.i === "jazzgtr" || e.i === "harp" || e.i === "vibes")
                ? Math.pow(2, (((hitIdx * 29 + e.n * 13) % 9) - 4) * .38 / 1200) : 1;
            const rateK = (e.i === "gong" ? tune : Math.pow(2, (e.n - sample.midi) / 12) * tune) * unison;
            src.playbackRate.value = rateK;
            if (e.i === "jazzgtr") {
                const lp = ctx.createBiquadFilter();
                lp.type = "lowpass";
                lp.Q.value = .5;
                lp.frequency.value = 4400 + e.v * 3400;
                src.connect(lp).connect(g);
                nodes.push(lp);
            }
            else {
                src.connect(g);
            }
            const level = (struck.sampleGain ?? struck.gain) * amp(e.v);
            const natural = t + sample.dur / rateK;
            const atk = e.i === "felt" ? (e.v < .44 ? .012 : .007) : e.i === "piano" ? (e.v < .44 ? .006 : .003) : e.i === "gong" ? .025 : .003;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(level, t + atk);
            let stop = natural;
            let faded = false;
            if (struck.rel) {
                const end = t + Math.max(.08, e.d);
                if (end + 6.5 * struck.rel < natural) {
                    g.gain.setTargetAtTime(0, end, struck.rel);
                    stop = end + 6.5 * struck.rel;
                    faded = true;
                }
            }
            if (!faded && natural > t + atk + .06) {
                const span = natural - (t + atk);
                const tail = Math.min(.75, Math.max(.05, span * .32));
                const t0 = natural - tail;
                g.gain.setValueAtTime(level, t0);
                g.gain.linearRampToValueAtTime(level * .42, t0 + tail * .38);
                g.gain.linearRampToValueAtTime(level * .11, t0 + tail * .74);
                g.gain.linearRampToValueAtTime(0, natural);
            }
            src.start(t, sample.offset, sample.dur);
            play(rack, [src], nodes, stop);
            return Math.min(stop, t + Math.max(e.d, .45) + 1.8);
        }
        const malletBias = e.i === "marimba" || e.i === "kalimba" || e.i === "handpan" ? Math.max(-.16, Math.min(.16, (e.n - 64) * .0065))
            : e.i === "celesta" ? Math.max(-.10, Math.min(.10, (e.n - 62) * .005)) : 0;
        const src = ctx.createBufferSource(), { g, nodes } = out(rack, e, struck.group, malletBias), level = struck.gain * amp(e.v);
        const fb = (struck.fallback ?? e.i) as ToneId, zone = zoneOf(e.n);
        src.buffer = buffer(ctx, toneKey(e), () => [toneBuffer(fb, zone, ctx.sampleRate, layerOf(fb, e.v))]);
        src.playbackRate.value = Math.pow(2, (e.n - zone) / 12) * tune;
        src.connect(g);
        const natural = t + src.buffer!.duration / src.playbackRate.value;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(level, t + .003);
        let stop = natural;
        if (struck.rel) {
            const end = t + Math.max(.06, e.d);
            if (end + 7 * struck.rel < natural) {
                g.gain.setTargetAtTime(0, end, struck.rel);
                stop = end + 7 * struck.rel;
            }
        }
        src.start(t);
        play(rack, [src], nodes, stop);
        return Math.min(stop, t + Math.max(e.d, .4) + 1.5);
    }
    const hit = HITS[e.i];
    if (hit) {
        const n = rack.robin[e.i] = (rack.robin[e.i] ?? -1) + 1;
        const sample = sampleDrum(ctx, plan.kit, e.i, n);
        const src = ctx.createBufferSource();
        const { g, nodes } = sample ? outStereo(rack, e, hit.group) : out(rack, e, hit.group);
        let level: number;
        let playDur: number;
        if (sample) {
            src.buffer = sample.buffer;
            const micro = (e.i === "kick" || e.i === "crash") ? 1 : Math.pow(2, (((n * 37) % 11) - 5) * 3.2 / 1200);
            src.playbackRate.value = micro;
            level = (hit.sampleGain ?? hit.gain) * Math.pow(e.v, 1.25);
            playDur = sample.dur / micro;
            src.start(t, sample.offset, sample.dur);
        }
        else {
            const variant = n % hit.variants;
            src.buffer = buffer(ctx, `${plan.kit}:${e.i}:${variant}:${e.n}`, () => [renderHit(plan.kit, e.i as HitId, ctx.sampleRate, variant, e.n)]);
            level = hit.gain * Math.pow(e.v, 1.3);
            playDur = src.buffer!.duration;
            src.start(t);
        }
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(level, t + .002);
        if (sample && playDur > .025) {
            g.gain.setValueAtTime(level, t + playDur - .012);
            g.gain.linearRampToValueAtTime(0, t + playDur);
        }
        src.connect(g);
        const stop = t + playDur;
        play(rack, [src], nodes, stop);
        if (e.i === "kick" && rack.pump && plan.fx.pump > 0) {
            rack.pump.setTargetAtTime(1 - plan.fx.pump * Math.min(1, e.v + .2), t, .007);
            rack.pump.setTargetAtTime(1, t + .055, plan.beat * .24);
        }
        return stop;
    }
    const group = SUSTAINED_GROUP[e.i] ?? "fx", f = mtof(e.n, plan.a4), v = e.v, end = t + e.d;
    const heldSpec = HELD[e.i];
    if (heldSpec) {
        const sample = heldSpec.samplePeak ? sampleZone(ctx, e.i, e.n) : null;
        if (sample) {
            const { g, nodes } = outStereo(rack, e, group);
            const src = ctx.createBufferSource();
            src.buffer = sample.buffer;
            if (sample.loopEnd > sample.loopStart + .1) {
                src.loop = true;
                src.loopStart = sample.loopStart;
                src.loopEnd = sample.loopEnd;
            }
            src.playbackRate.value = Math.pow(2, (e.n - sample.midi) / 12) * tune;
            if (e.i === "trumpet") {
                const lp = ctx.createBiquadFilter();
                lp.type = "lowpass";
                lp.Q.value = .5;
                lp.frequency.value = 2600;
                src.connect(lp).connect(g);
                nodes.push(lp);
            }
            else {
                src.connect(g);
            }
            const [aMin, aMax, aShare] = heldSpec.attack;
            const attack = Math.max(aMin, Math.min(aMax, e.d * aShare));
            const rel = heldSpec.rel, from = Math.max(end, t + attack + .05);
            const peak = heldSpec.samplePeak! * (.38 + .62 * v);
            g.gain.setValueAtTime(0, t);
            if (e.d > attack + .55) {
                g.gain.linearRampToValueAtTime(peak * .80, t + attack);
                g.gain.linearRampToValueAtTime(peak, t + attack + Math.min(2.8, (e.d - attack) * .48));
                g.gain.linearRampToValueAtTime(peak * .76, from);
            }
            else {
                g.gain.linearRampToValueAtTime(peak, t + attack);
            }
            g.gain.setTargetAtTime(0, from, rel);
            src.start(t);
            const stop = from + 6.5 * rel;
            play(rack, [src], nodes, stop);
            return from + 2.8 * rel;
        }
        const { g, nodes } = out(rack, e, group);
        const fb = (heldSpec.fallback ?? e.i) as HeldId, zone = zoneOf(e.n), { b, loop } = heldBuffer(ctx, fb, zone);
        const rateK = Math.pow(2, (e.n - zone) / 12) * tune;
        const srcs = heldSpec.copies.map((cents, k) => {
            const src = ctx.createBufferSource();
            src.buffer = b;
            src.loop = true;
            src.loopStart = loop[0];
            src.loopEnd = loop[1];
            src.playbackRate.value = rateK;
            src.detune.value = cents;
            src.connect(g);
            src.start(t, k * .043);
            return src;
        });
        const lfo = osc(ctx, "sine", heldSpec.vib[0] + .16 * Math.sin(e.n * 1.7)), depth = ctx.createGain();
        depth.gain.setValueAtTime(0, t);
        depth.gain.setTargetAtTime(heldSpec.vib[1] * (.72 + .28 * v), t + heldSpec.vib[2], heldSpec.vib[2] * .6 + .05);
        lfo.connect(depth);
        for (const src of srcs)
            depth.connect(src.detune);
        lfo.start(t);
        const [aMin, aMax, aShare] = heldSpec.attack;
        const attack = Math.max(aMin, Math.min(aMax, e.d * aShare)), rel = heldSpec.rel, from = Math.max(end, t + attack);
        const peak = heldSpec.peak * (.4 + .6 * v) / Math.sqrt(heldSpec.copies.length);
        g.gain.setValueAtTime(0, t);
        if (e.d > attack + .45) {
            g.gain.linearRampToValueAtTime(peak * .82, t + attack);
            g.gain.linearRampToValueAtTime(peak, t + attack + Math.min(2.2, (e.d - attack) * .48));
            g.gain.linearRampToValueAtTime(peak * .8, from);
        }
        else
            g.gain.linearRampToValueAtTime(peak, t + attack);
        g.gain.setTargetAtTime(0, from, rel);
        play(rack, [...srcs, lfo], [depth, ...nodes], from + 7 * rel);
        return from + 3 * rel;
    }
    const { g, nodes } = out(rack, e, group);
    switch (e.i) {
        case "cinpad": {
            const quiet = plan.genre === "meditate" || plan.genre === "sleep";
            const a = osc(ctx, "triangle", f, -9.0), b = osc(ctx, quiet ? "sine" : "triangle", f, 9.5);
            const srcs: OscillatorNode[] = [a, b];
            const extra: AudioNode[] = [];
            a.connect(g);
            b.connect(g);
            if (e.n < 58) {
                const sub = osc(ctx, "sine", f * .5, 2.0), subg = ctx.createGain();
                subg.gain.value = quiet ? .20 : .24;
                sub.connect(subg).connect(g);
                srcs.push(sub);
                extra.push(subg);
            }
            const attack = Math.max(.85, Math.min(2.6, e.d * .36)), rel = quiet ? 2.0 : 1.2;
            const from = Math.max(end, t + attack), peak = (quiet ? .044 : .050) * (.38 + .62 * v);
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(peak, t + attack);
            g.gain.setTargetAtTime(0, from, rel);
            for (const o of srcs)
                o.start(t);
            play(rack, srcs, [...extra, ...nodes], from + 7.5 * rel);
            return from + 2.8 * rel;
        }
        case "galaxy": {
            const a = osc(ctx, "triangle", f, -9.0), b = osc(ctx, "sine", f, 9.5);
            const srcs: OscillatorNode[] = [a, b];
            const extra: AudioNode[] = [];
            a.connect(g);
            b.connect(g);
            const attack = Math.max(1.5, Math.min(3.8, e.d * .38)), rel = 2.5, from = Math.max(end, t + attack);
            const shimBus = ctx.createGain();
            const oct = osc(ctx, "sine", f * 2.0011);
            oct.connect(shimBus);
            srcs.push(oct);
            extra.push(shimBus);
            if (f * 3 < 5200) {
                const fifth = osc(ctx, "sine", f * 2.9988), fg = ctx.createGain();
                fg.gain.value = .32;
                fifth.connect(fg).connect(shimBus);
                srcs.push(fifth);
                extra.push(fg);
            }
            const shimAmt = Math.max(.30, plan.fx.shimmer ?? .78);
            const shimDelay = Math.min(2.2, Math.max(.15, e.d * .18));
            const shimPeakAt = Math.max(t + shimDelay + .15, Math.min(from - .05, t + Math.max(shimDelay + 1.2, e.d * .54)));
            shimBus.gain.setValueAtTime(0, t);
            shimBus.gain.setValueAtTime(0, t + shimDelay);
            shimBus.gain.linearRampToValueAtTime(.32 * shimAmt, shimPeakAt);
            shimBus.gain.setTargetAtTime(0, Math.max(from, shimPeakAt + .02), rel * .9);
            shimBus.connect(g);
            const peak = .048 * (.38 + .62 * v);
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(peak, t + attack);
            g.gain.setTargetAtTime(0, from, rel);
            for (const o of srcs)
                o.start(t);
            play(rack, srcs, [...extra, ...nodes], from + 7.5 * rel);
            return from + 3.0 * rel;
        }
        case "supersaw": {
            const detunes = [-17, -6, 6, 17];
            const oscs = detunes.map(d => osc(ctx, "sawtooth", f, d));
            const srcs: OscillatorNode[] = [...oscs];
            const extra: AudioNode[] = [];
            const lp = ctx.createBiquadFilter();
            lp.type = "lowpass";
            lp.Q.value = 1.2;
            const openHz = Math.min(7800, 1600 + 4800 * v);
            lp.frequency.setValueAtTime(openHz * .44, t);
            lp.frequency.linearRampToValueAtTime(openHz, t + Math.min(.22, e.d * .3));
            lp.frequency.setTargetAtTime(openHz * .66, t + Math.min(.36, e.d * .5), .45);
            for (const o of oscs)
                o.connect(lp);
            if (e.n < 56) {
                const sub = osc(ctx, "triangle", f * .5), subg = ctx.createGain();
                subg.gain.value = .45;
                sub.connect(subg).connect(lp);
                srcs.push(sub);
                extra.push(subg);
            }
            lp.connect(g);
            const attack = Math.max(.025, Math.min(.22, e.d * .1)), rel = .32, from = Math.max(end, t + attack + .02);
            const peak = .044 * (.35 + .65 * v);
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(peak, t + attack);
            g.gain.setTargetAtTime(0, from, rel);
            for (const o of srcs)
                o.start(t);
            play(rack, srcs, [...extra, lp, ...nodes], from + 7.5 * rel);
            return from + 2.5 * rel;
        }
        case "pad":
        case "breath": {
            const saw = plan.fx.padWave === "saw" && e.i === "pad";
            const quiet = plan.genre === "meditate" || plan.genre === "sleep";
            const detune = quiet ? 4.5 : 8;
            const a = osc(ctx, saw ? "sawtooth" : "triangle", f, -detune), b = osc(ctx, quiet ? "sine" : saw ? "sawtooth" : "triangle", f, detune);
            const s = osc(ctx, quiet ? "sine" : saw ? "triangle" : "sawtooth", quiet ? f * .5 : saw ? f / 2 : f, 3), sg = ctx.createGain();
            sg.gain.value = quiet ? .22 : saw ? .75 : .24;
            const peak = (saw ? .034 : .058) * (.4 + .6 * v);
            const attack = e.i === "breath" ? e.d * .42 : saw ? Math.max(.08, Math.min(.55, e.d * .1)) : Math.max(.65, Math.min(2.0, e.d * .35));
            const rel = e.i === "breath" ? e.d * .6 / 3.2 : saw ? .26 : 1.15, from = e.i === "breath" ? t + attack : Math.max(end, t + attack);
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(peak, t + attack);
            g.gain.setTargetAtTime(0, from, rel);
            a.connect(g);
            b.connect(g);
            s.connect(sg).connect(g);
            for (const o of [a, b, s])
                o.start(t);
            play(rack, [a, b, s], [sg, ...nodes], from + 7 * rel);
            return from + 3 * rel;
        }
        case "drone": {
            const parts: Array<[
                number,
                number
            ]> = [[f, 1], [f + .08, .20], [f * 2 + .06, .16], [f * 1.5 - .05, .08]];
            const oscs = parts.map(([freq, level]) => { const o = osc(ctx, "sine", freq), og = ctx.createGain(); og.gain.value = level; o.connect(og).connect(g); nodes.push(og); return o; });
            const attack = Math.min(4.5, e.d * .25), rel = 3.2;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(.026 * v, t + attack);
            g.gain.setTargetAtTime(0, Math.max(end - 6, t + attack), rel);
            for (const o of oscs)
                o.start(t);
            play(rack, oscs, nodes, Math.max(end - 6, t + attack) + 7 * rel);
            return end;
        }
        case "sub":
        case "bass": {
            const a = osc(ctx, "sine", f), b = osc(ctx, e.i === "bass" ? "triangle" : "sine", e.i === "bass" ? f : f * 2), bg = ctx.createGain();
            bg.gain.value = e.i === "bass" ? .32 : .20;
            const peak = (e.i === "bass" ? .29 : .21) * (.4 + .6 * v), attack = e.i === "bass" ? .012 : .042, rel = e.i === "bass" ? .06 : .16;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(peak, t + attack);
            if (e.i === "bass")
                g.gain.setTargetAtTime(peak * .62, t + attack, .32);
            g.gain.setTargetAtTime(0, Math.max(end, t + attack + .02), rel);
            a.connect(g);
            b.connect(bg).connect(g);
            a.start(t);
            b.start(t);
            play(rack, [a, b], [bg, ...nodes], Math.max(end, t + attack + .02) + 7 * rel);
            return end + 2 * rel;
        }
        case "synbass": {
            const a = osc(ctx, "sawtooth", f, -4.5), b = osc(ctx, "sawtooth", f, 4.5), sub = osc(ctx, "sine", f * .5);
            const sg = ctx.createGain(), lp = ctx.createBiquadFilter();
            sg.gain.value = .70;
            lp.type = "lowpass";
            lp.Q.value = 1.35;
            lp.frequency.setValueAtTime(Math.min(2400, 440 + 1850 * v), t);
            lp.frequency.setTargetAtTime(240, t + .012, .095);
            const peak = .195 * (.4 + .6 * v), stopAt = Math.max(end, t + .04);
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(peak, t + .005);
            g.gain.setTargetAtTime(0, stopAt, .038);
            a.connect(lp);
            b.connect(lp);
            sub.connect(sg).connect(g);
            lp.connect(g);
            for (const o of [a, b, sub])
                o.start(t);
            play(rack, [a, b, sub], [sg, lp, ...nodes], stopAt + .35);
            return stopAt + .12;
        }
        case "lead": {
            const a = osc(ctx, "sawtooth", f, -6), b = osc(ctx, "triangle", f, 6), lp = ctx.createBiquadFilter(), lfo = osc(ctx, "sine", 5.0), depth = ctx.createGain();
            const color = Math.min(5400, 1200 + f * (2.0 + 2.8 * v));
            lp.type = "lowpass";
            lp.Q.value = .72;
            lp.frequency.setValueAtTime(color * .62, t);
            lp.frequency.exponentialRampToValueAtTime(color, t + Math.min(.16, e.d * .26));
            lp.frequency.setTargetAtTime(color * .74, t + Math.min(.26, e.d * .50), .26);
            depth.gain.setValueAtTime(0, t);
            depth.gain.setTargetAtTime(14, t + .18, .25);
            lfo.connect(depth);
            depth.connect(a.detune);
            depth.connect(b.detune);
            const peak = .088 * (.4 + .6 * v), stopAt = Math.max(end, t + .06);
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(peak, t + .035);
            g.gain.setTargetAtTime(0, stopAt, .12);
            a.connect(lp);
            b.connect(lp);
            lp.connect(g);
            for (const o of [a, b, lfo])
                o.start(t);
            play(rack, [a, b, lfo], [lp, depth, ...nodes], stopAt + .80);
            return stopAt + .28;
        }
        case "square":
        case "pulse": {
            const pulse = e.i === "pulse", oscs = pulse ? [osc(ctx, wave(ctx, "pulse"), f)] : [osc(ctx, "square", f, -5), osc(ctx, "square", f, 5)], lp = ctx.createBiquadFilter();
            lp.type = "lowpass";
            lp.Q.value = .7;
            lp.frequency.value = Math.min(pulse ? 3600 : 3000, Math.max(900, f * (pulse ? 4 : 3.2)));
            const vib = vibrato(ctx, t, 5.5, e.d > .5 ? 10 : 0, .22, oscs);
            const peak = (pulse ? .098 : .054) * (.4 + .6 * v), attack = pulse ? .006 : .012, from = Math.max(end, t + attack + .01), rel = pulse ? .04 : .07;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(peak, t + attack);
            g.gain.setTargetAtTime(0, from, rel);
            for (const o of oscs) {
                o.connect(lp);
                o.start(t);
            }
            lp.connect(g);
            vib.lfo.start(t);
            play(rack, [...oscs, vib.lfo], [lp, vib.depth, ...nodes], from + 7 * rel);
            return from + 3 * rel;
        }
        case "funkbass": {
            const a = osc(ctx, "sawtooth", f), b = osc(ctx, "sine", f), bg = ctx.createGain(), lp = ctx.createBiquadFilter();
            bg.gain.value = .8;
            lp.type = "lowpass";
            lp.Q.value = 3.0;
            lp.frequency.setValueAtTime(Math.min(2200, 450 + 1800 * v), t);
            lp.frequency.setTargetAtTime(340, t + .005, .09);
            const peak = .22 * (.4 + .6 * v), from = Math.max(end, t + .03);
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(peak, t + .004);
            g.gain.setTargetAtTime(0, from, .035);
            a.connect(lp);
            b.connect(bg).connect(lp);
            lp.connect(g);
            a.start(t);
            b.start(t);
            play(rack, [a, b], [bg, lp, ...nodes], from + .3);
            return from + .1;
        }
        case "organ": {
            const a = osc(ctx, wave(ctx, "organ"), f), lp = ctx.createBiquadFilter();
            lp.type = "lowpass";
            lp.Q.value = .5;
            lp.frequency.value = 3400;
            const peak = .065 * (.4 + .6 * v), from = Math.max(end, t + .02);
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(peak, t + .008);
            g.gain.setTargetAtTime(0, from, .05);
            a.connect(lp).connect(g);
            a.start(t);
            play(rack, [a], [lp, ...nodes], from + .4);
            return from + .15;
        }
        case "swell": {
            const sample = sampleById(ctx, "swell_0");
            if (sample) {
                const { g: sg, nodes: snodes } = outStereo(rack, e, "fx");
                const src = ctx.createBufferSource();
                src.buffer = sample.buffer;
                const rate = Math.max(.55, Math.min(1.8, sample.dur / Math.max(1.2, e.d)));
                src.playbackRate.value = rate;
                const dur = sample.dur / rate;
                sg.gain.setValueAtTime(0, t);
                sg.gain.linearRampToValueAtTime(.34 * v, t + dur * .82);
                sg.gain.linearRampToValueAtTime(0, t + dur);
                src.connect(sg);
                src.start(t, sample.offset, sample.dur);
                play(rack, [src], snodes, t + dur + .02);
                return t + dur;
            }
            const seconds = Math.round(Math.max(1, e.d) * 10) / 10, src = ctx.createBufferSource(), bp = ctx.createBiquadFilter();
            src.buffer = buffer(ctx, `riser:${seconds}`, () => [renderRiser(ctx.sampleRate, seconds)]);
            bp.type = "bandpass";
            bp.Q.value = .8;
            bp.frequency.setValueAtTime(400, t);
            bp.frequency.exponentialRampToValueAtTime(2800, t + seconds);
            g.gain.setValueAtTime(.22 * v, t);
            src.connect(bp).connect(g);
            src.start(t);
            play(rack, [src], [bp, ...nodes], t + seconds);
            return t + seconds;
        }
        case "riser": {
            const seconds = Math.round(e.d * 10) / 10, src = ctx.createBufferSource(), bp = ctx.createBiquadFilter();
            src.buffer = buffer(ctx, `riser:${seconds}`, () => [renderRiser(ctx.sampleRate, seconds)]);
            bp.type = "bandpass";
            bp.Q.value = .9;
            bp.frequency.setValueAtTime(320, t);
            bp.frequency.exponentialRampToValueAtTime(3800, t + seconds);
            g.gain.setValueAtTime(.28 * v, t);
            src.connect(bp).connect(g);
            src.start(t);
            play(rack, [src], [bp, ...nodes], t + seconds);
            return t + seconds;
        }
        case "thunder": {
            const realThunder = rainThunderSample(ctx, e.n);
            if (realThunder) {
                const { g: tg, nodes: tnodes } = outStereo(rack, e, "fx");
                const src = ctx.createBufferSource();
                src.buffer = realThunder.buffer;
                const rate = .91 + (((e.n * 17) % 13) * .013);
                src.playbackRate.value = rate;
                const lp = ctx.createBiquadFilter();
                lp.type = "lowpass";
                lp.Q.value = .55;
                lp.frequency.value = 750 + 2100 * e.v;
                src.connect(lp).connect(tg);
                tnodes.push(lp);
                const dur = realThunder.dur / rate;
                tg.gain.setValueAtTime(0, t);
                tg.gain.linearRampToValueAtTime(.56 * e.v, t + .28);
                tg.gain.setTargetAtTime(0, t + Math.max(1.2, dur - 1.8), .55);
                src.start(t, realThunder.offset, realThunder.dur);
                play(rack, [src], tnodes, t + dur + .05);
                return t + dur;
            }
            const src = ctx.createBufferSource(), level = .28 * v;
            src.buffer = buffer(ctx, `thunder:${e.n % 4}`, () => [renderThunder(ctx.sampleRate, e.n % 4)]);
            const dur = src.buffer!.duration;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(level, t + .4);
            g.gain.setTargetAtTime(0, t + Math.max(1, dur - 2), .5);
            src.connect(g);
            src.start(t);
            play(rack, [src], nodes, t + dur);
            return t + dur;
        }
        default:
            return t;
    }
}
const FADE_IN = new Float32Array(33), FADE_OUT = new Float32Array(33);
for (let i = 0; i < 33; i++) {
    FADE_IN[i] = Math.sin(Math.PI / 2 * i / 32);
    FADE_OUT[i] = Math.cos(Math.PI / 2 * i / 32);
}
export function startBed(rack: Rack, bed: Bed, at: number, end: number): (horizon: number) => boolean {
    const { ctx } = rack;
    const variation = bedTake(rack.plan.seed);
    const clip = rainBedSample(ctx, bed.id);
    const recording = clip ? clip.buffer : buffer(ctx, `bed:${bed.id}:${variation}`, () => renderBed(bed.id, ctx.sampleRate, variation));
    const baseOffset = clip ? clip.offset : 0;
    const clipDur = clip ? clip.dur : recording.duration;
    const level = ctx.createGain(), base = BED_GAIN[bed.id] * bed.gain;
    level.gain.setValueAtTime(0, at);
    bed.points.forEach(([t, v], k) => level.gain.linearRampToValueAtTime(base * v, at + (k === 0 ? Math.max(1.5, t) : Math.max(1.5 + k * .01, t))));
    const bedNodes: AudioNode[] = [level];
    let tail: AudioNode = level;
    if (bed.id === "wind") {
        const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 110;
        hp.Q.value = .7;
        lp.type = "lowpass";
        lp.frequency.value = 2400;
        lp.Q.value = .5;
        tail.connect(hp).connect(lp);
        tail = lp;
        bedNodes.push(hp, lp);
    }
    if (bed.cutoff?.length) {
        const air = ctx.createBiquadFilter();
        air.type = "lowpass";
        air.Q.value = -3;
        bed.cutoff.forEach(([time, hz], i) => {
            const frequency = Math.min(hz, ctx.sampleRate * .45);
            if (i === 0)
                air.frequency.setValueAtTime(frequency, at + time);
            else
                air.frequency.exponentialRampToValueAtTime(frequency, at + time);
        });
        tail.connect(air).connect(rack.bed);
        bedNodes.push(air);
    }
    else
        tail.connect(rack.bed);
    let t = at;
    return horizon => {
        while (t < end && t <= horizon) {
            const usable = clipDur - .08, fade = Math.min(4.2, usable / 3.4);
            const window = Math.min(usable, Math.max(fade * 2.8, usable * (.52 + .34 * rack.rng()))), offset = baseOffset + rack.rng() * Math.max(.01, usable - window);
            const src = ctx.createBufferSource(), g = ctx.createGain();
            src.buffer = recording;
            g.gain.setValueAtTime(0, t);
            g.gain.setValueCurveAtTime(FADE_IN, t, fade);
            g.gain.setValueCurveAtTime(FADE_OUT, t + window - fade, fade);
            src.connect(g).connect(level);
            src.start(t, offset, window + .02);
            play(rack, [src], t + window - fade >= end ? [g, ...bedNodes] : [g], t + window + .02);
            t += window - fade;
        }
        return t >= end;
    };
}
function bufferKeys(plan: SongPlan): string[] {
    const keys = new Set<string>();
    for (const e of plan.events) {
        if (STRUCK[e.i])
            keys.add(toneKey(e));
        else if (HELD[e.i])
            keys.add(`held:${HELD[e.i]!.fallback ?? e.i}:${zoneOf(e.n)}`);
        else if (HITS[e.i])
            for (let variant = 0; variant < HITS[e.i]!.variants; variant++)
                keys.add(`${plan.kit}:${e.i}:${variant}:${e.n}`);
    }
    return [...keys];
}
export function warmList(ctx: BaseAudioContext, plan: SongPlan): Array<() => void> {
    const jobs = new Map<string, () => void>(), rate = ctx.sampleRate, sampled = samplePackReady(ctx);
    for (const e of plan.events) {
        const st = STRUCK[e.i], hd = HELD[e.i], ht = HITS[e.i];
        if (st) {
            if (sampled && (st.sampleGain || e.i === "gong"))
                continue;
            const fb = (st.fallback ?? e.i) as ToneId, zone = zoneOf(e.n), key = toneKey(e);
            jobs.set(key, () => buffer(ctx, key, () => [toneBuffer(fb, zone, rate, layerOf(fb, e.v))]));
        }
        else if (hd) {
            if (sampled && hd.samplePeak)
                continue;
            const fb = (hd.fallback ?? e.i) as HeldId, zone = zoneOf(e.n);
            jobs.set(`held:${fb}:${zone}`, () => heldBuffer(ctx, fb, zone));
        }
        else if (ht) {
            if (sampled && sampleDrum(ctx, plan.kit, e.i, 0))
                continue;
            for (let variant = 0; variant < ht.variants; variant++) {
                jobs.set(`${plan.kit}:${e.i}:${variant}:${e.n}`, () => buffer(ctx, `${plan.kit}:${e.i}:${variant}:${e.n}`, () => [renderHit(plan.kit, e.i as HitId, rate, variant, e.n)]));
            }
        }
    }
    return [...jobs.values()];
}

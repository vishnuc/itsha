import { ensureRainPack, rainBedSample, rainThunderSample } from "./samples.ts";
import { renderBed, renderThunder } from "./synth.ts";
import { mulberry32 } from "./theory.ts";
export type AmbienceId = "rain" | "wind" | "birds" | "crickets" | "stream" | "ocean" | "fire" | "thunder";
export type AmbienceLevels = Record<AmbienceId, number>;
export type AmbienceFilter = {
    id: AmbienceId;
    name: string;
};
export const AMBIENCE_FILTERS: readonly AmbienceFilter[] = [
    { id: "rain", name: "Rain" },
    { id: "wind", name: "Wind" },
    { id: "birds", name: "Birds" },
    { id: "crickets", name: "Crickets" },
    { id: "stream", name: "Stream" },
    { id: "ocean", name: "Ocean" },
    { id: "fire", name: "Fire" },
    { id: "thunder", name: "Thunder" }
];
export const EMPTY_AMBIENCE: AmbienceLevels = {
    rain: 0, wind: 0, birds: 0, crickets: 0, stream: 0, ocean: 0, fire: 0, thunder: 0,
};
export function isAmbienceId(value: unknown): value is AmbienceId {
    return typeof value === "string" && AMBIENCE_FILTERS.some(f => f.id === value);
}
export function activeAmbienceCount(levels: AmbienceLevels): number {
    let count = 0;
    for (const f of AMBIENCE_FILTERS)
        if (levels[f.id] > 0.005)
            count++;
    return count;
}
type FilterSpec = {
    clip: string;
    depthClip?: string;
    depthMix?: number;
    fallback?: "rain-leaves" | "wind" | "water" | "ocean" | "fire";
    maxGain: number;
    hp?: number;
    lp?: number;
    warmth?: [
        number,
        number
    ];
    swell: [
        number,
        number
    ];
    panRange: number;
    dynLp?: [
        number,
        number
    ];
    thunder?: boolean;
};
const SPECS: Record<AmbienceId, FilterSpec> = {
    rain: { clip: "rain-leaves", depthClip: "rain-soft", depthMix: 0.34, fallback: "rain-leaves", maxGain: 0.62, hp: 95, lp: 6000, swell: [0.80, 1.14], panRange: 0.14 },
    wind: { clip: "wind", fallback: "wind", maxGain: 0.56, hp: 110, lp: 2800, swell: [0.48, 1.18], panRange: 0.32, dynLp: [1050, 2650] },
    birds: { clip: "birds", maxGain: 0.58, hp: 220, lp: 8400, swell: [0.55, 1.15], panRange: 0.38, dynLp: [4500, 8200] },
    crickets: { clip: "crickets", maxGain: 0.44, hp: 260, lp: 6800, swell: [0.70, 1.12], panRange: 0.26 },
    stream: { clip: "water", fallback: "water", maxGain: 0.50, hp: 110, lp: 6400, swell: [0.84, 1.12], panRange: 0.16 },
    ocean: { clip: "ocean", fallback: "ocean", maxGain: 0.62, hp: 65, lp: 5400, swell: [0.78, 1.16], panRange: 0.18 },
    fire: { clip: "fire", fallback: "fire", maxGain: 0.58, hp: 75, lp: 8400, warmth: [200, 2.4], swell: [0.80, 1.14], panRange: 0.16 },
    thunder: { clip: "thunder", maxGain: 0.72, hp: 38, lp: 2400, warmth: [95, 2.8], swell: [0.46, 1.00], panRange: 0.48, thunder: true },
};
const FADE_IN = new Float32Array(33), FADE_OUT = new Float32Array(33);
for (let i = 0; i < 33; i++) {
    FADE_IN[i] = Math.sin((Math.PI / 2) * (i / 32));
    FADE_OUT[i] = Math.cos((Math.PI / 2) * (i / 32));
}
const perceptual = (v: number) => Math.pow(Math.max(0, Math.min(1, v)), 1.55);
type Slot = {
    id: AmbienceId;
    level: number;
    gain: GainNode;
    nodes: AudioNode[];
    sources: Set<AudioScheduledSourceNode>;
    nextAt: number;
    depthNextAt: number;
    rng: () => number;
    thunderCount: number;
    stopTimer: number;
    fallbackBuf: AudioBuffer | null;
};
export class AmbienceMixer {
    private busIn: GainNode | null = null;
    private busNodes: AudioNode[] = [];
    private slots = new Map<AmbienceId, Slot>();
    private levels: AmbienceLevels = { ...EMPTY_AMBIENCE };
    private packRequested = false;
    private closed = false;
    constructor(private ctx: AudioContext, private destination: AudioNode, initial?: AmbienceLevels) {
        if (initial) {
            for (const f of AMBIENCE_FILTERS) {
                const v = initial[f.id] ?? 0;
                if (v > 0.005)
                    this.setLevel(f.id, v);
            }
        }
    }
    setLevel(id: AmbienceId, raw: number): void {
        if (this.closed)
            return;
        const v = raw <= 0.005 ? 0 : Math.min(1, raw);
        this.levels[id] = v;
        const existing = this.slots.get(id);
        const now = this.ctx.currentTime;
        if (v === 0) {
            if (!existing)
                return;
            existing.level = 0;
            if (existing.stopTimer) {
                window.clearTimeout(existing.stopTimer);
                existing.stopTimer = 0;
            }
            try {
                existing.gain.gain.cancelScheduledValues(0);
                existing.gain.gain.setValueAtTime(Math.max(0, existing.gain.gain.value), now);
                existing.gain.gain.linearRampToValueAtTime(0, now + 0.12);
            }
            catch { }
            existing.stopTimer = window.setTimeout(() => {
                existing.stopTimer = 0;
                if (this.slots.get(id) === existing && existing.level === 0) {
                    this.teardownSlot(existing);
                    this.slots.delete(id);
                    if (!this.slots.size)
                        this.teardownBus();
                }
            }, 170);
            return;
        }
        this.requestPack();
        const spec = SPECS[id];
        const target = spec.maxGain * perceptual(v);
        if (existing) {
            existing.level = v;
            if (existing.stopTimer) {
                window.clearTimeout(existing.stopTimer);
                existing.stopTimer = 0;
            }
            try {
                existing.gain.gain.setTargetAtTime(target, now, 0.04);
            }
            catch { }
            return;
        }
        const slot = this.openSlot(id, v, target, now);
        this.slots.set(id, slot);
        if (this.ctx.state === "running")
            this.fillSlot(slot, now, now + 1.6);
    }
    reset(): void {
        for (const f of AMBIENCE_FILTERS)
            if (this.levels[f.id] > 0)
                this.setLevel(f.id, 0);
    }
    fill(now: number, horizon: number): void {
        if (this.closed || !this.slots.size)
            return;
        for (const slot of this.slots.values()) {
            if (slot.level > 0)
                this.fillSlot(slot, now, horizon);
        }
    }
    dispose(): void {
        if (this.closed)
            return;
        this.closed = true;
        for (const slot of this.slots.values())
            this.teardownSlot(slot);
        this.slots.clear();
        this.teardownBus();
    }
    private requestPack() {
        if (this.packRequested)
            return;
        this.packRequested = true;
        void ensureRainPack(this.ctx).then(bank => {
            if (!bank || this.closed || this.ctx.state !== "running")
                return;
            const now = this.ctx.currentTime;
            for (const slot of this.slots.values()) {
                if (slot.level > 0 && slot.sources.size === 0) {
                    slot.nextAt = Math.max(now + 0.03, slot.nextAt);
                    slot.depthNextAt = Math.max(now + 0.03, slot.depthNextAt);
                    this.fillSlot(slot, now, now + 1.6);
                }
            }
        });
    }
    private ensureBus(): GainNode {
        if (this.busIn)
            return this.busIn;
        const ctx = this.ctx;
        const nodes: AudioNode[] = [];
        const make = <T extends AudioNode>(n: T) => { nodes.push(n); return n; };
        const input = make(ctx.createGain());
        const split = make(ctx.createChannelSplitter(2));
        const merge = make(ctx.createChannelMerger(2));
        const k = 0.08, norm = 1 / Math.sqrt((1 - k) ** 2 + k * k);
        const route = (from: number, to: number, g: number) => {
            const gn = make(ctx.createGain());
            gn.gain.value = g * norm;
            split.connect(gn, from).connect(merge, 0, to);
        };
        route(0, 0, 1 - k);
        route(1, 1, 1 - k);
        route(0, 1, k);
        route(1, 0, k);
        input.connect(split);
        merge.connect(this.destination);
        this.busIn = input;
        this.busNodes = nodes;
        return input;
    }
    private teardownBus() {
        for (const n of this.busNodes) {
            try {
                n.disconnect();
            }
            catch { }
        }
        this.busNodes = [];
        this.busIn = null;
    }
    private openSlot(id: AmbienceId, level: number, targetGain: number, now: number): Slot {
        const ctx = this.ctx, spec = SPECS[id], bus = this.ensureBus();
        const nodes: AudioNode[] = [];
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.setTargetAtTime(targetGain, now, 0.06);
        nodes.push(gain);
        let tail: AudioNode = gain;
        if (spec.hp) {
            const hp = ctx.createBiquadFilter();
            hp.type = "highpass";
            hp.frequency.value = spec.hp;
            hp.Q.value = 0.7;
            tail.connect(hp);
            tail = hp;
            nodes.push(hp);
        }
        if (spec.warmth) {
            const shelf = ctx.createBiquadFilter();
            shelf.type = "lowshelf";
            shelf.frequency.value = spec.warmth[0];
            shelf.gain.value = spec.warmth[1];
            tail.connect(shelf);
            tail = shelf;
            nodes.push(shelf);
        }
        if (spec.lp) {
            const lp = ctx.createBiquadFilter();
            lp.type = "lowpass";
            lp.frequency.value = spec.lp;
            lp.Q.value = 0.5;
            tail.connect(lp);
            tail = lp;
            nodes.push(lp);
        }
        tail.connect(bus);
        const seed = ((Date.now() & 0xfffffff) ^ (id.charCodeAt(0) * 2654435761)) >>> 0;
        const startAt = now + (spec.thunder ? 0.35 : 0.04);
        return {
            id, level, gain, nodes, sources: new Set(),
            nextAt: startAt, depthNextAt: startAt,
            rng: mulberry32(seed || 1), thunderCount: 0, stopTimer: 0, fallbackBuf: null,
        };
    }
    private teardownSlot(slot: Slot) {
        if (slot.stopTimer) {
            window.clearTimeout(slot.stopTimer);
            slot.stopTimer = 0;
        }
        for (const s of [...slot.sources]) {
            s.onended = null;
            try {
                s.stop();
            }
            catch { }
            try {
                s.disconnect();
            }
            catch { }
        }
        slot.sources.clear();
        for (const n of slot.nodes) {
            try {
                n.disconnect();
            }
            catch { }
        }
        slot.nodes = [];
        slot.fallbackBuf = null;
    }
    private scheduleBedWindow(slot: Slot, recording: AudioBuffer, baseOffset: number, clipDur: number, t: number, weight: number, spec: FilterSpec, isDepth: boolean): number {
        const usable = clipDur - 0.08;
        const fade = Math.min(4.4, usable / 3.2);
        const win = Math.min(usable, Math.max(fade * 2.7, usable * (0.48 + 0.36 * slot.rng())));
        const offset = baseOffset + slot.rng() * Math.max(0.01, usable - win);
        const u = slot.rng();
        const swell = (spec.swell[0] + (spec.swell[1] - spec.swell[0]) * u) * weight;
        const src = this.ctx.createBufferSource();
        const env = this.ctx.createGain();
        const amp = this.ctx.createGain();
        const locals: AudioNode[] = [env, amp];
        src.buffer = recording;
        if (slot.id !== "birds" && slot.id !== "crickets") {
            src.playbackRate.value = 0.988 + slot.rng() * 0.024;
        }
        const playWin = win / src.playbackRate.value;
        const playFade = Math.min(fade / src.playbackRate.value, playWin * 0.42);
        env.gain.setValueAtTime(0, t);
        env.gain.setValueCurveAtTime(FADE_IN, t, playFade);
        env.gain.setValueCurveAtTime(FADE_OUT, t + playWin - playFade, playFade);
        amp.gain.value = swell;
        let tail: AudioNode = src;
        if (isDepth) {
            const dlp = this.ctx.createBiquadFilter();
            dlp.type = "lowpass";
            dlp.frequency.value = 3600;
            dlp.Q.value = 0.5;
            tail.connect(dlp);
            tail = dlp;
            locals.push(dlp);
        }
        else if (spec.dynLp) {
            const dlp = this.ctx.createBiquadFilter();
            dlp.type = "lowpass";
            dlp.Q.value = 0.5;
            const hz = spec.dynLp[0] + (spec.dynLp[1] - spec.dynLp[0]) * u;
            dlp.frequency.setValueAtTime(hz * 0.86, t);
            dlp.frequency.linearRampToValueAtTime(hz, t + playWin * 0.45);
            dlp.frequency.linearRampToValueAtTime(hz * 0.88, t + playWin);
            tail.connect(dlp);
            tail = dlp;
            locals.push(dlp);
        }
        if (spec.panRange > 0) {
            const pan = this.ctx.createStereoPanner();
            const p0 = (slot.rng() * 2 - 1) * spec.panRange;
            if (slot.id === "wind") {
                const p1 = Math.max(-spec.panRange, Math.min(spec.panRange, -p0 * 0.7 + (slot.rng() * 2 - 1) * 0.14));
                pan.pan.setValueAtTime(p0, t);
                pan.pan.linearRampToValueAtTime(p1, t + playWin);
            }
            else {
                pan.pan.value = p0;
            }
            tail.connect(pan);
            tail = pan;
            locals.push(pan);
        }
        tail.connect(env).connect(amp).connect(slot.gain);
        src.start(t, offset, win + 0.02);
        src.stop(t + playWin + 0.03);
        slot.sources.add(src);
        src.onended = () => {
            slot.sources.delete(src);
            try {
                src.disconnect();
            }
            catch { }
            for (const n of locals) {
                try {
                    n.disconnect();
                }
                catch { }
            }
        };
        return t + playWin - playFade;
    }
    private fillSlot(slot: Slot, now: number, horizon: number) {
        const spec = SPECS[slot.id];
        if (slot.nextAt < now - 0.1)
            slot.nextAt = now + 0.04;
        if (slot.depthNextAt < now - 0.1)
            slot.depthNextAt = now + 0.04;
        if (spec.thunder) {
            this.fillThunder(slot, horizon, spec);
            return;
        }
        const clip = rainBedSample(this.ctx, spec.clip);
        let recording: AudioBuffer;
        let baseOffset = 0;
        let clipDur = 0;
        if (clip) {
            recording = clip.buffer;
            baseOffset = clip.offset;
            clipDur = clip.dur;
            slot.fallbackBuf = null;
        }
        else if (spec.fallback) {
            if (!slot.fallbackBuf) {
                const chans = renderBed(spec.fallback, this.ctx.sampleRate, 0);
                const buf = this.ctx.createBuffer(chans.length, chans[0].length, this.ctx.sampleRate);
                chans.forEach((d, ch) => buf.getChannelData(ch).set(d));
                slot.fallbackBuf = buf;
            }
            recording = slot.fallbackBuf;
            clipDur = recording.duration;
        }
        else {
            return;
        }
        const primaryWeight = spec.depthClip && rainBedSample(this.ctx, spec.depthClip) ? (1 - (spec.depthMix ?? 0.3) * 0.45) : 1;
        while (slot.nextAt <= horizon) {
            slot.nextAt = this.scheduleBedWindow(slot, recording, baseOffset, clipDur, slot.nextAt, primaryWeight, spec, false);
        }
        if (spec.depthClip) {
            const depth = rainBedSample(this.ctx, spec.depthClip);
            if (depth) {
                while (slot.depthNextAt <= horizon) {
                    slot.depthNextAt = this.scheduleBedWindow(slot, depth.buffer, depth.offset, depth.dur, slot.depthNextAt, spec.depthMix ?? 0.34, spec, true);
                }
            }
        }
    }
    private fillThunder(slot: Slot, horizon: number, spec: FilterSpec) {
        while (slot.nextAt <= horizon) {
            const t = slot.nextAt;
            const idx = slot.thunderCount++;
            const real = rainThunderSample(this.ctx, idx + Math.floor(slot.rng() * 4));
            const dist = idx === 0 ? 0.32 : slot.rng();
            const src = this.ctx.createBufferSource();
            const g = this.ctx.createGain();
            const lp = this.ctx.createBiquadFilter();
            const pan = this.ctx.createStereoPanner();
            lp.type = "lowpass";
            lp.Q.value = 0.55;
            lp.frequency.value = 680 + (1 - dist) * 1650;
            const p0 = (slot.rng() * 2 - 1) * spec.panRange;
            pan.pan.setValueAtTime(p0, t);
            let dur: number;
            if (real) {
                const rate = 0.85 + (1 - dist) * 0.16 + slot.rng() * 0.04;
                src.buffer = real.buffer;
                src.playbackRate.value = rate;
                dur = real.dur / rate;
                pan.pan.linearRampToValueAtTime(Math.max(-spec.panRange, Math.min(spec.panRange, p0 * 0.55 + (slot.rng() * 2 - 1) * 0.22)), t + dur);
                const peak = 0.46 + (1 - dist) * 0.54;
                g.gain.setValueAtTime(0, t);
                g.gain.linearRampToValueAtTime(peak, t + 0.28 + dist * 0.32);
                g.gain.setTargetAtTime(0, t + Math.max(1.2, dur - 2.2), 0.65);
                src.start(t, real.offset, real.dur);
            }
            else {
                const mono = renderThunder(this.ctx.sampleRate, idx % 4);
                const buf = this.ctx.createBuffer(1, mono.length, this.ctx.sampleRate);
                buf.getChannelData(0).set(mono);
                src.buffer = buf;
                dur = buf.duration;
                g.gain.setValueAtTime(0, t);
                g.gain.linearRampToValueAtTime(0.45 + (1 - dist) * 0.35, t + 0.4);
                g.gain.setTargetAtTime(0, t + Math.max(1.0, dur - 2.0), 0.5);
                src.start(t);
            }
            src.connect(lp).connect(pan).connect(g).connect(slot.gain);
            src.stop(t + dur + 0.05);
            slot.sources.add(src);
            src.onended = () => {
                slot.sources.delete(src);
                try {
                    src.disconnect();
                    lp.disconnect();
                    pan.disconnect();
                    g.disconnect();
                }
                catch { }
            };
            slot.nextAt = t + Math.max(8.5, dur * 0.85) + slot.rng() * 8.5;
        }
    }
}

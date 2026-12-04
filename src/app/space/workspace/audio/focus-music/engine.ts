import { AmbienceMixer, type AmbienceId, type AmbienceLevels } from "./ambience.ts";
import type { FocusLevels } from "./contract.ts";
import type { NoteEvent, SongPlan } from "./composer.ts";
import { bedsUntil, buildMaster, closeBus, CROSSFADE, fadeOut, hold, openSong, Polyphony, type Master, type SongBus } from "./graph.ts";
import { trimBuffers, warmList } from "./voices.ts";
export { CROSSFADE };
const SWITCH = 2.5;
const ZERO: FocusLevels = { level: 0, low: 0, mid: 0, high: 0, beat: 0, onset: 0 };
const ONSET = new Set(["piano", "felt", "ep", "nylon", "jazzgtr", "steel", "harp", "vibes", "celesta", "celestia", "bell", "fmbell", "marimba", "kalimba", "musicbox", "steelpan", "handpan", "bowl",
    "crystal", "glass", "gong", "tanpura", "pluck", "stab", "kick", "snare", "rim", "clap", "upright", "ebass", "bass", "funkbass", "lead", "flute", "horn", "trumpet", "square", "pulse"]);
export type EngineHooks = {
    onSong(plan: SongPlan): void;
    nextPlan(): SongPlan;
    onTick(): void;
    onSystem(running: boolean): void;
};
type Song = {
    plan: SongPlan;
    bus: SongBus;
    startAt: number;
    cursor: number;
};
type Ctor = typeof AudioContext;
const contextClass = (): Ctor | null => typeof window === "undefined" ? null
    : window.AudioContext ?? (window as unknown as {
        webkitAudioContext?: Ctor;
    }).webkitAudioContext ?? null;
function needsMediaStreamBridge() {
    const ua = navigator.userAgent;
    return /Android/i.test(ua) && !/Firefox/i.test(ua);
}
export class FocusEngine {
    readonly ctx: AudioContext;
    readonly ready: Promise<boolean>;
    private graph: Master;
    private ambience: AmbienceMixer;
    private master: GainNode;
    private duck: GainNode;
    private analyser: AnalyserNode;
    private bins: Uint8Array<ArrayBuffer>;
    private audio: HTMLAudioElement | null = null;
    private stream: MediaStreamAudioDestinationNode | null = null;
    private current: Song | null = null;
    private pending: Song | null = null;
    private retiring: Array<{
        bus: SongBus;
        until: number;
        tail?: Song;
    }> = [];
    private voices = new Polyphony();
    private warming: Array<() => void> = [];
    private warmTimer = 0;
    private onsets = new Float64Array(512);
    private onsetAt = 0;
    private lastOnset = -1;
    private smooth = { level: 0, low: 0, mid: 0, high: 0 };
    private levelsAt = -1;
    private levelsOut: FocusLevels = { level: 0, low: 0, mid: 0, high: 0, beat: 0, onset: 0 };
    private timer = 0;
    private pauseTimer = 0;
    private pauseGen = 0;
    private ducked = false;
    private suspending: Promise<void> | null = null;
    private closed = false;
    private owned = true;
    userPaused = false;
    constructor(volume: number, private hooks: EngineHooks, given?: AudioContext, initialAmbience?: AmbienceLevels) {
        const Ctx = contextClass();
        if (!Ctx && !given)
            throw new Error("This browser cannot play generated audio.");
        const session = (navigator as unknown as {
            audioSession?: {
                type: string;
            };
        }).audioSession;
        try {
            if (session)
                session.type = "playback";
        }
        catch { }
        let ctx: AudioContext;
        if (given && given.state !== "closed") {
            ctx = given;
            this.owned = false;
        }
        else {
            if (!Ctx)
                throw new Error("This browser cannot play generated audio.");
            try {
                ctx = new Ctx({ latencyHint: "playback" });
            }
            catch {
                ctx = new Ctx();
            }
        }
        this.ctx = ctx;
        const resumed = ctx.resume().catch(() => undefined);
        this.graph = buildMaster(ctx);
        this.ambience = new AmbienceMixer(ctx, this.graph.input, initialAmbience);
        this.master = ctx.createGain();
        this.master.gain.value = volume * volume;
        this.duck = ctx.createGain();
        this.analyser = ctx.createAnalyser();
        this.analyser.fftSize = 512;
        this.analyser.smoothingTimeConstant = .75;
        this.bins = new Uint8Array(this.analyser.frequencyBinCount);
        this.graph.out.connect(this.master).connect(this.duck).connect(this.analyser);
        let played: Promise<unknown> = Promise.resolve();
        const direct = () => {
            try {
                this.stream && this.analyser.disconnect(this.stream);
            }
            catch { }
            this.analyser.connect(ctx.destination);
            this.dropElement();
        };
        if (typeof ctx.createMediaStreamDestination === "function" && typeof document !== "undefined" && needsMediaStreamBridge()) {
            try {
                this.stream = ctx.createMediaStreamDestination();
                this.analyser.connect(this.stream);
                const audio = document.createElement("audio");
                audio.setAttribute("playsinline", "");
                audio.srcObject = this.stream.stream;
                this.audio = audio;
                audio.addEventListener("pause", this.elementPaused);
                played = audio.play().catch(() => {
                    if (!this.closed)
                        direct();
                });
            }
            catch {
                direct();
            }
        }
        else
            direct();
        this.ready = Promise.all([resumed, played]).then(() => !this.closed && ctx.state === "running");
        ctx.addEventListener("statechange", this.stateChanged);
        document.addEventListener("visibilitychange", this.tick);
        this.startTimer();
    }
    private startTimer() {
        if (!this.timer && !this.closed)
            this.timer = window.setInterval(this.tick, 250);
    }
    private stopTimer() {
        if (this.timer) {
            window.clearInterval(this.timer);
            this.timer = 0;
        }
    }
    private stateChanged = () => {
        if (this.closed || this.userPaused)
            return;
        this.hooks.onSystem(this.ctx.state === "running");
    };
    private dropElement() {
        const audio = this.audio;
        this.audio = null;
        if (!audio)
            return;
        audio.removeEventListener("pause", this.elementPaused);
        try {
            audio.pause();
            audio.srcObject = null;
        }
        catch { }
    }
    private elementPaused = () => {
        if (!this.closed && !this.userPaused)
            this.hooks.onSystem(false);
    };
    play(): Promise<boolean> {
        this.userPaused = false;
        const gen = ++this.pauseGen;
        window.clearTimeout(this.pauseTimer);
        this.pauseTimer = 0;
        const fromZero = this.ducked || this.ctx.state !== "running" || this.suspending !== null;
        if (fromZero) {
            try {
                this.duck.gain.cancelScheduledValues(0);
                this.duck.gain.setValueAtTime(0, this.ctx.currentTime);
            }
            catch { }
        }
        const played = this.audio ? this.audio.play().catch(() => undefined) : Promise.resolve();
        const wake = this.suspending
            ? this.suspending.then(() => (this.closed || this.userPaused || gen !== this.pauseGen) ? undefined : this.ctx.resume())
            : this.ctx.resume();
        const resumed = wake.then(() => {
            if (this.closed || this.userPaused || gen !== this.pauseGen)
                return;
            const now = this.ctx.currentTime;
            const cur = fromZero ? 0 : Math.max(0, Math.min(1, this.duck.gain.value));
            this.ducked = false;
            this.duck.gain.cancelScheduledValues(0);
            this.duck.gain.setValueAtTime(cur, now);
            this.duck.gain.linearRampToValueAtTime(1, now + .055);
            this.startTimer();
            this.tick();
        }, () => undefined);
        return Promise.all([resumed, played]).then(() => !this.closed && !this.userPaused && this.ctx.state === "running");
    }
    pause(): Promise<void> {
        this.userPaused = true;
        const gen = ++this.pauseGen;
        window.clearTimeout(this.pauseTimer);
        this.pauseTimer = 0;
        const now = this.ctx.currentTime;
        const cur = this.ducked ? 0 : Math.max(0, Math.min(1, this.duck.gain.value));
        this.duck.gain.cancelScheduledValues(0);
        this.duck.gain.setValueAtTime(cur, now);
        this.duck.gain.linearRampToValueAtTime(0, now + .055);
        return new Promise(resolve => {
            this.pauseTimer = window.setTimeout(() => {
                this.pauseTimer = 0;
                if (this.closed || !this.userPaused || gen !== this.pauseGen)
                    return resolve();
                this.ducked = true;
                this.stopTimer();
                this.audio?.pause();
                const s = this.ctx.suspend().then(() => undefined, () => undefined);
                this.suspending = s;
                void s.finally(() => {
                    if (this.suspending === s)
                        this.suspending = null;
                    resolve();
                });
            }, 75);
        });
    }
    setVolume(volume: number) {
        hold(this.master.gain, this.ctx.currentTime);
        this.master.gain.setTargetAtTime(volume * volume, this.ctx.currentTime, .06);
    }
    setAmbience(id: AmbienceId, level: number) {
        this.ambience.setLevel(id, level);
    }
    resetAmbience() {
        this.ambience.reset();
    }
    switchTo(plan: SongPlan) {
        const at = this.ctx.currentTime + .05;
        for (const r of this.retiring) {
            if (!r.tail)
                continue;
            fadeOut(r.bus, at, SWITCH, false);
            this.voices.release(r.bus, at + SWITCH);
            r.until = Math.min(r.until, at + SWITCH + .2);
            r.tail = undefined;
        }
        if (this.pending) {
            this.retire(this.pending.bus, at, .3);
            this.pending = null;
        }
        const first = !this.current;
        if (this.current)
            this.retire(this.current.bus, at, SWITCH);
        this.current = this.open(plan, at, first ? .25 : SWITCH);
        this.hooks.onSong(plan);
        this.tick();
    }
    elapsed() {
        const song = this.current;
        return song ? Math.min(song.plan.length, Math.max(0, this.ctx.currentTime - song.startAt)) : 0;
    }
    levels(): FocusLevels {
        if (this.closed || this.userPaused || this.ctx.state !== "running")
            return ZERO;
        const now = this.ctx.currentTime;
        if (now - this.levelsAt < .03)
            return this.levelsOut;
        this.levelsAt = now;
        const bins = this.bins, hz = this.ctx.sampleRate / this.analyser.fftSize;
        this.analyser.getByteFrequencyData(bins);
        const band = (lo: number, hi: number) => {
            const a = Math.max(1, Math.floor(lo / hz)), b = Math.min(bins.length - 1, Math.ceil(hi / hz));
            let sum = 0;
            for (let i = a; i <= b; i++)
                sum += bins[i];
            return Math.min(1, sum / ((b - a + 1) * 255) * 1.5);
        };
        const s = this.smooth, ease = (from: number, to: number) => from + (to - from) * .3;
        s.low = ease(s.low, band(20, 250));
        s.mid = ease(s.mid, band(250, 2000));
        s.high = ease(s.high, band(2000, 8000));
        s.level = ease(s.level, Math.min(1, s.low * .45 + s.mid * .4 + s.high * .3));
        let last = this.lastOnset;
        if (last > now) {
            last = -1;
            for (let i = 0; i < this.onsets.length; i++) {
                const t = this.onsets[i];
                if (t <= now && t > last)
                    last = t;
            }
        }
        else {
            for (let i = 0; i < this.onsets.length; i++) {
                const t = this.onsets[i];
                if (t <= now && t > last)
                    last = t;
            }
            this.lastOnset = last;
        }
        const song = this.current;
        const beat = song && song.plan.beat > 0 && now > song.startAt ? ((now - song.startAt) / song.plan.beat) % 1 : 0;
        const out = this.levelsOut;
        out.level = s.level;
        out.low = s.low;
        out.mid = s.mid;
        out.high = s.high;
        out.beat = beat;
        out.onset = last < 0 ? 0 : Math.exp(-(now - last) / .07);
        return out;
    }
    dispose() {
        if (this.closed)
            return;
        this.closed = true;
        this.stopTimer();
        window.clearTimeout(this.pauseTimer);
        this.pauseTimer = 0;
        window.clearTimeout(this.warmTimer);
        this.warming = [];
        document.removeEventListener("visibilitychange", this.tick);
        this.ctx.removeEventListener("statechange", this.stateChanged);
        const ctx = this.ctx;
        try {
            hold(this.master.gain, ctx.currentTime);
            this.master.gain.linearRampToValueAtTime(0, ctx.currentTime + .12);
        }
        catch { }
        const buses = [this.current, this.pending, ...this.retiring].flatMap(x => x ? [x.bus] : []);
        window.setTimeout(() => {
            this.ambience.dispose();
            this.dropElement();
            if (this.owned) {
                ctx.close().catch(() => undefined);
                return;
            }
            for (const bus of buses)
                closeBus(bus);
            for (const node of [this.graph.input, this.graph.out, this.master, this.duck, this.analyser]) {
                try {
                    node.disconnect();
                }
                catch { }
            }
        }, 180);
        this.current = this.pending = null;
        this.retiring = [];
    }
    private tick = () => {
        if (this.closed)
            return;
        const ctx = this.ctx, now = ctx.currentTime;
        if (ctx.state === "running") {
            const horizon = now + (document.hidden ? 20 : 1.5);
            const pending = this.pending;
            if (pending && now >= pending.startAt) {
                if (this.current)
                    this.retiring.push({ bus: this.current.bus, tail: this.current, until: pending.startAt + this.current.plan.overlap + .2 });
                this.current = pending;
                this.pending = null;
                this.hooks.onSong(pending.plan);
            }
            const song = this.current;
            if (song && !this.pending && horizon >= song.startAt + song.plan.length - song.plan.overlap) {
                const at = Math.max(now + .05, song.startAt + song.plan.length - song.plan.overlap);
                fadeOut(song.bus, at, song.plan.overlap, true);
                this.pending = this.open(this.hooks.nextPlan(), at, song.plan.overlap, true);
            }
            if (this.current)
                this.fill(this.current, now, horizon);
            if (this.pending)
                this.fill(this.pending, now, horizon);
            this.ambience.fill(now, horizon);
            for (const r of this.retiring) {
                const end = Math.min(horizon, r.until - .2);
                if (r.tail)
                    this.fill(r.tail, now, end);
                else
                    bedsUntil(r.bus, end);
            }
        }
        if (this.retiring.length && this.retiring.some(r => now >= r.until)) {
            this.retiring = this.retiring.filter(r => {
                if (now < r.until)
                    return true;
                this.close(r.bus);
                return false;
            });
        }
        this.hooks.onTick();
    };
    private fill(song: Song, now: number, horizon: number) {
        song.cursor = this.voices.fill(song.bus, song.cursor, now, horizon, this.noted);
    }
    private noted = (e: NoteEvent, t: number) => {
        if (ONSET.has(e.i)) {
            this.onsets[this.onsetAt] = t;
            this.onsetAt = (this.onsetAt + 1) % this.onsets.length;
        }
    };
    private open(plan: SongPlan, at: number, fadeIn: number, keep = false): Song {
        trimBuffers(this.ctx, this.current ? [plan, this.current.plan] : [plan]);
        const room: Array<() => void> = [], bus = openSong(this.graph, plan, at, fadeIn, typeof document !== "undefined" && document.hidden ? undefined : room);
        const notes = warmList(this.ctx, plan);
        this.warming = [...notes.slice(0, 6), ...room, ...(keep ? this.warming : []), ...notes.slice(6)];
        this.warm();
        return { plan, bus, startAt: at, cursor: 0 };
    }
    private warm = () => {
        window.clearTimeout(this.warmTimer);
        if (this.closed)
            return;
        const until = performance.now() + 8;
        while (this.warming.length && performance.now() < until) {
            try {
                this.warming.shift()!();
            }
            catch { }
        }
        if (this.warming.length)
            this.warmTimer = window.setTimeout(this.warm, 4);
    };
    private retire(bus: SongBus, at: number, seconds: number) {
        fadeOut(bus, at, seconds, false);
        this.voices.release(bus, at + seconds);
        this.retiring.push({ bus, until: at + seconds + .2 });
    }
    private close(bus: SongBus) { closeBus(bus); }
}

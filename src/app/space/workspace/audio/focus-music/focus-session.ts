"use client";
import { holdAmbientSound } from "../../ambient-audio-focus.ts";
import { mediaTimeout } from "../../media-download.ts";
import { currentPlayback, endPlayback, isLivePlayback, startPlayback, stopPlayback, touchPlayback, updatePlayback, usePlaybackOf, type PlaybackController, type PlaybackSource, type StopReason } from "../playback-hub.ts";
import type { AmbienceId, AmbienceLevels } from "./ambience.ts";
import { composeSong, newSeed, nextSong, type SongPlan } from "./composer.ts";
import type { FocusLevels, FocusLive, FocusNotice, FocusSessionApi, FocusSong } from "./contract.ts";
import { FocusEngine } from "./engine.ts";
import { focusChoice, focusGenre, type FocusChoice, type FocusGenreId } from "./genres.ts";
const STATION_HOLD = "focus-station";
export const FOCUS_DEFAULT_VOLUME = .8;
const HISTORY = 20;
const REFUSED = "This browser couldn’t start the music. Tap play to try again.";
const INTERRUPTED = "The music was paused by the device. Tap play to continue.";
const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
const songOf = (plan: SongPlan): FocusSong => ({ title: plan.title, genre: plan.genre, key: plan.key, bpm: plan.bpm, seed: plan.seed });
export type StationTrackSequence = {
    seeds: readonly number[];
    loop: boolean;
};
export class FocusMusicSession implements PlaybackController, FocusSessionApi {
    id = 0;
    source!: PlaybackSource;
    live: FocusLive;
    private engine: FocusEngine | null = null;
    private plan: SongPlan | null = null;
    private history: Array<{
        genre: FocusGenreId;
        seed: number;
    }> = [];
    private remember = true;
    private trackSequence: StationTrackSequence | null = null;
    private trackIndex = 0;
    private listener: ((notice: FocusNotice) => void) | null = null;
    private release: (() => void) | null = null;
    private disposed = false;
    private onEnd: ((reason: StopReason) => void) | null = null;
    private constructor(choice: FocusChoice, volume: number) {
        this.live = { choice, song: null, state: "loading", volume: clamp01(volume), elapsed: 0, length: 0 };
    }
    static async begin(source: PlaybackSource, options: {
        choice: FocusChoice;
        volume: number;
        ambience?: AmbienceLevels;
        onEnd?: (reason: StopReason) => void;
        ctx?: AudioContext;
        tracks?: StationTrackSequence;
    }): Promise<FocusMusicSession | null> {
        const session = new FocusMusicSession(focusChoice(options.choice) ?? "study", options.volume);
        session.source = source;
        session.trackSequence = options.tracks ?? null;
        session.onEnd = options.onEnd ?? null;
        let engine: FocusEngine;
        try {
            engine = new FocusEngine(session.live.volume, {
                onSong: plan => session.songChanged(plan),
                nextPlan: () => session.compose(),
                onTick: () => session.tick(),
                onSystem: running => session.system(running),
            }, options.ctx, options.ambience);
        }
        catch {
            return null;
        }
        session.engine = engine;
        session.id = startPlayback(source, session, {
            title: source.name, subtitle: focusGenre(session.live.choice).name, state: "loading", canSeek: false, canSkip: true,
            elapsed: 0, duration: 0, index: 0, count: 0,
        });
        session.start(session.compose());
        const ok = await mediaTimeout(engine.ready).catch(() => false);
        if (!session.alive())
            return null;
        if (!ok) {
            endPlayback(session.id, "error");
            return null;
        }
        session.set({ state: engine.userPaused ? "paused" : "playing" });
        return session;
    }
    alive() { return !this.disposed && isLivePlayback(this.id); }
    attach(listener: (notice: FocusNotice) => void) {
        this.listener = listener;
        return () => {
            if (this.listener === listener)
                this.listener = null;
        };
    }
    async play() {
        if (!this.alive() || !this.engine || (this.live.state === "playing" && !this.engine.userPaused))
            return;
        const ok = await this.engine.play().catch(() => false);
        if (!this.alive() || this.engine.userPaused)
            return;
        if (ok)
            this.set({ state: "playing" });
        else
            this.say(REFUSED);
    }
    pause() {
        if (!this.alive() || !this.engine || (this.live.state === "paused" && this.engine.userPaused))
            return;
        void this.engine.pause();
        this.set({ state: "paused" });
    }
    next() {
        if (!this.alive())
            return;
        this.start(this.compose());
    }
    previous() {
        if (!this.alive() || !this.plan)
            return;
        const last = this.history.pop() ?? { genre: this.plan.genre, seed: this.plan.seed };
        this.remember = false;
        this.start(composeSong(last.genre, last.seed));
    }
    seek() { }
    dispose(_reason: StopReason) {
        if (this.disposed)
            return;
        this.disposed = true;
        this.engine?.dispose();
        this.engine = null;
        this.release?.();
        this.release = null;
        this.listener = null;
        const onEnd = this.onEnd;
        this.onEnd = null;
        try {
            onEnd?.(_reason);
        }
        catch { }
    }
    setChoice(choice: FocusChoice, tracks?: StationTrackSequence) {
        if (!this.alive())
            return;
        const station = focusChoice(choice);
        if (!station || station === this.live.choice)
            return;
        this.trackSequence = tracks ?? null;
        this.trackIndex = 0;
        this.set({ choice: station });
        this.start(this.compose());
    }
    setVolume(volume: number) {
        if (!this.alive())
            return;
        const v = clamp01(volume);
        this.engine?.setVolume(v);
        this.set({ volume: v });
    }
    setAmbience(id: AmbienceId, level: number) {
        if (!this.alive())
            return;
        this.engine?.setAmbience(id, clamp01(level));
    }
    resetAmbience() {
        if (!this.alive())
            return;
        this.engine?.resetAmbience();
    }
    levels(): FocusLevels {
        const engine = this.engine;
        if (!engine || this.live.state !== "playing")
            return { level: 0, low: 0, mid: 0, high: 0, beat: 0, onset: 0 };
        return engine.levels();
    }
    private compose() {
        const sequence = this.trackSequence;
        if (sequence?.seeds.length && (sequence.loop || this.trackIndex < sequence.seeds.length)) {
            const seed = sequence.seeds[this.trackIndex++ % sequence.seeds.length];
            return composeSong(this.live.choice, seed);
        }
        return nextSong(this.live.choice, newSeed(), this.plan);
    }
    private start(plan: SongPlan) {
        try {
            this.engine?.switchTo(plan);
        }
        catch {
            this.say("Couldn’t start the next song.");
        }
    }
    private songChanged(plan: SongPlan) {
        if (this.plan && this.remember) {
            this.history.push({ genre: this.plan.genre, seed: this.plan.seed });
            if (this.history.length > HISTORY)
                this.history.shift();
        }
        this.remember = true;
        this.plan = plan;
        this.set({ song: songOf(plan), length: plan.length, elapsed: 0 });
    }
    private tick() {
        if (!this.alive() || !this.engine || this.live.state !== "playing")
            return;
        const elapsed = Math.floor(this.engine.elapsed());
        if (elapsed === this.live.elapsed)
            return;
        if (typeof document !== "undefined" && document.querySelector(".mp-pop")) {
            this.set({ elapsed });
        }
        else {
            this.live = { ...this.live, elapsed };
        }
    }
    private system(running: boolean) {
        if (!this.alive() || !this.engine || this.live.state === "loading")
            return;
        if (running) {
            if (this.live.state === "paused")
                this.set({ state: "playing" });
            return;
        }
        if (this.live.state !== "playing")
            return;
        void this.engine.pause();
        this.set({ state: "paused" });
        this.say(INTERRUPTED);
    }
    private say(message: string) {
        try {
            this.listener?.({ kind: "error", message });
        }
        catch { }
    }
    private set(patch: Partial<FocusLive>) {
        const before = this.live;
        let changed = false;
        for (const key of Object.keys(patch) as (keyof FocusLive)[])
            if (before[key] !== patch[key]) {
                changed = true;
                break;
            }
        if (!changed)
            return;
        this.live = { ...before, ...patch };
        this.publish();
    }
    private publish() {
        const { song, state, elapsed, length } = this.live;
        const quiet = state !== "paused";
        if (quiet && !this.release)
            this.release = holdAmbientSound(STATION_HOLD);
        else if (!quiet && this.release) {
            this.release();
            this.release = null;
        }
        const notified = updatePlayback(this.id, {
            title: song?.title ?? this.source.name, subtitle: song ? focusGenre(song.genre).name : "", state,
            index: 0, count: 0, elapsed: Math.min(elapsed, length || elapsed), duration: length, canSeek: false, canSkip: true,
        });
        if (!notified)
            touchPlayback(this.id);
    }
}
export function useFocusSession(key: string | null): FocusMusicSession | null {
    const live = usePlaybackOf(key);
    return live?.controller instanceof FocusMusicSession ? live.controller : null;
}
export function liveFocus(key: string): FocusMusicSession | null {
    const live = currentPlayback();
    return live?.source.key === key && live.controller instanceof FocusMusicSession ? live.controller : null;
}
export function stopFocus(key: string) {
    if (currentPlayback()?.source.key === key)
        stopPlayback("stopped");
}

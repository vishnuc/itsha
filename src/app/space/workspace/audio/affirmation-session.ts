"use client";
import { holdAmbientSound } from "../ambient-audio-focus.ts";
import { AffirmationPlayer, EMPTY_PROGRESS, type AffirmationProgress } from "../bodies/affirmations/player.ts";
import { currentPlayback, endPlayback, isLivePlayback, startPlayback, stopPlayback, touchPlayback, updatePlayback, usePlaybackOf, type PlaybackController, type PlaybackSource, type StopReason } from "./playback-hub.ts";
export type AffirmationItem = {
    id: string;
    url: string;
    title: string;
};
export type MusicBedState = "" | "loading" | "ready" | "error";
export type AffirmationNotice = {
    kind: "error" | "sleep" | "music";
    message: string;
};
export type AffirmationLive = {
    progress: AffirmationProgress;
    playing: boolean;
    loading: boolean;
    musicState: MusicBedState;
    sleepMinutes: number;
    meta: Readonly<Record<string, unknown>>;
};
export type AffirmationMix = {
    gap: number;
    voice: number;
    music: number;
};
const SLEEP_DONE = "Sleep timer finished.";
const INTERRUPTED = "Playback was interrupted. Start your affirmations again.";
export class AffirmationSession implements PlaybackController {
    readonly player = new AffirmationPlayer();
    id = 0;
    source!: PlaybackSource;
    private items: AffirmationItem[];
    private timer = 0;
    private release: (() => void) | null = null;
    private listener: ((notice: AffirmationNotice) => void) | null = null;
    private musicUrl = "";
    private musicAttempt = 0;
    private musicJob: Promise<string | null> | null = null;
    private disposed = false;
    live: AffirmationLive;
    private constructor(items: AffirmationItem[], sleepMinutes: number, meta: Record<string, unknown>) {
        this.items = items.map(item => ({ ...item }));
        this.live = { progress: EMPTY_PROGRESS, playing: false, loading: true, musicState: "", sleepMinutes, meta: { ...meta } };
    }
    static async begin(source: PlaybackSource, items: AffirmationItem[], startId: string, mix: AffirmationMix, options: {
        sleepMinutes?: number;
        meta?: Record<string, unknown>;
    } = {}): Promise<AffirmationSession | null> {
        const session = new AffirmationSession(items, options.sleepMinutes ?? 0, options.meta ?? {});
        session.source = source;
        session.player.onSystemPause = () => {
            if (session.alive())
                session.set({ playing: false });
        };
        const first = items.find(item => item.id === startId) ?? items[0];
        session.live = { ...session.live, progress: { ...EMPTY_PROGRESS, id: first?.id ?? "" } };
        session.id = startPlayback(source, session, { title: first?.title ?? source.name, count: items.length, index: Math.max(0, items.indexOf(first)), canSeek: true, canSkip: items.length > 1 });
        try {
            const ready = await session.player.start(items.map(({ id, url }) => ({ id, url })), startId, mix.gap, mix.voice, mix.music, error => session.fail(error));
            if (!ready || !session.alive()) {
                if (session.alive())
                    endPlayback(session.id, "error");
                return null;
            }
        }
        catch (error) {
            if (session.alive())
                endPlayback(session.id, "error");
            throw error;
        }
        session.player.setSleep(session.live.sleepMinutes, () => session.sleepEnded());
        session.timer = window.setInterval(() => session.tick(), 250);
        session.set({ loading: false, playing: true, progress: session.player.progress() });
        return session;
    }
    attach(listener: (notice: AffirmationNotice) => void) {
        this.listener = listener;
        return () => {
            if (this.listener === listener)
                this.listener = null;
        };
    }
    alive() { return !this.disposed && isLivePlayback(this.id); }
    mediaUrl() { return (this.items.find(item => item.id === this.live.progress.id) ?? this.items[0])?.url; }
    async play() {
        if (!this.alive() || this.live.loading || this.live.playing)
            return;
        try {
            const resumed = await this.player.resume();
            if (resumed && this.alive())
                this.set({ playing: true, progress: this.player.progress() });
        }
        catch {
            this.fail(Error(INTERRUPTED));
        }
    }
    async pause() {
        if (!this.alive())
            return;
        if (this.live.loading) {
            endPlayback(this.id, "stopped");
            return;
        }
        if (!this.live.playing)
            return;
        try {
            await this.player.pause();
            if (this.alive())
                this.set({ playing: false, progress: this.player.progress() });
        }
        catch {
            this.fail(Error(INTERRUPTED));
        }
    }
    next() { return this.skip(1); }
    previous() { return this.skip(-1); }
    seek(seconds: number) {
        const id = this.live.progress.id;
        return id ? this.jump(id, seconds) : undefined;
    }
    dispose(_reason: StopReason) {
        if (this.disposed)
            return;
        this.disposed = true;
        window.clearInterval(this.timer);
        this.player.stop();
        this.release?.();
        this.release = null;
        this.listener = null;
    }
    private async skip(direction: number) {
        const count = this.items.length;
        if (!count || this.live.loading)
            return;
        const at = Math.max(0, this.items.findIndex(item => item.id === this.live.progress.id));
        await this.jump(this.items[(at + direction + count) % count].id, 0);
    }
    async jump(id: string, seconds = 0, resume = false) {
        if (!this.alive())
            return;
        this.set({ loading: true });
        try {
            if (resume && !this.live.playing) {
                const resumed = await this.player.resume();
                if (resumed && this.alive())
                    this.set({ playing: true });
            }
            if (!this.alive())
                return;
            await this.player.jump(id, seconds);
            if (this.alive())
                this.set({ loading: false, progress: this.player.progress() });
        }
        catch (error) {
            if (!this.alive())
                return;
            this.set({ loading: false });
            this.say({ kind: "error", message: error instanceof Error ? error.message : "Couldn’t change the affirmation position." });
        }
    }
    setPlaylist(items: AffirmationItem[]): boolean {
        if (!this.alive())
            return false;
        const kept = this.player.setPlaylist(items.map(({ id, url }) => ({ id, url })));
        if (kept) {
            this.items = items.map(item => ({ ...item }));
            this.publish();
        }
        return kept;
    }
    mix(voice: number, music: number) {
        if (this.alive())
            this.player.mix(voice, music);
    }
    setGap(gap: number) {
        if (this.alive())
            this.player.setGap(gap);
    }
    setSleep(minutes: number) {
        if (!this.alive())
            return;
        this.player.setSleep(minutes, () => this.sleepEnded());
        this.set({ sleepMinutes: minutes });
    }
    setMeta(meta: Record<string, unknown>) {
        if (this.alive())
            this.set({ meta: { ...this.live.meta, ...meta } });
    }
    setMusic(url: string, force = false): Promise<string | null> {
        if (!this.alive())
            return Promise.resolve(null);
        if (!force && url === this.musicUrl && this.live.musicState !== "error")
            return this.musicJob ?? Promise.resolve(null);
        const attempt = ++this.musicAttempt;
        this.musicUrl = url;
        this.set({ musicState: url ? "loading" : "" });
        const job = this.player.setMusic(url, `affirmation:${this.source.key}`, () => { void this.setMusic(url, true); }).then(ready => {
            if (this.alive() && attempt === this.musicAttempt)
                this.set({ musicState: url && ready !== false ? "ready" : "" });
            return null;
        }).catch((error: {
            name?: string;
            message?: string;
        }) => {
            if (!this.alive() || attempt !== this.musicAttempt || error?.name === "AbortError")
                return null;
            this.set({ musicState: "error" });
            return error?.message || "Couldn’t load the background music. Your voice can still play.";
        });
        this.musicJob = job.then(() => null);
        return job;
    }
    private tick() {
        if (!this.alive()) {
            window.clearInterval(this.timer);
            return;
        }
        this.set({ progress: this.player.progress() });
    }
    private fail(error: Error) {
        if (!this.alive())
            return;
        this.say({ kind: "error", message: error.message || INTERRUPTED });
        endPlayback(this.id, "error");
    }
    private sleepEnded() {
        if (!this.alive())
            return;
        this.say({ kind: "sleep", message: SLEEP_DONE });
        endPlayback(this.id, "ended");
    }
    private say(notice: AffirmationNotice) {
        try {
            this.listener?.(notice);
        }
        catch { }
    }
    private set(patch: Partial<AffirmationLive>) {
        const before = this.live;
        let changed = false;
        for (const key of Object.keys(patch) as (keyof AffirmationLive)[])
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
        const { progress, playing, loading, musicState } = this.live;
        const quiet = playing && !!this.musicUrl && musicState !== "error";
        if (quiet && !this.release)
            this.release = holdAmbientSound();
        else if (!quiet && this.release) {
            this.release();
            this.release = null;
        }
        const at = Math.max(0, this.items.findIndex(item => item.id === progress.id));
        const item = this.items[at];
        const notified = updatePlayback(this.id, {
            title: item?.title ?? "", subtitle: "", state: loading ? "loading" : playing ? "playing" : "paused",
            index: at, count: this.items.length, elapsed: Math.min(progress.at, progress.duration || progress.at), duration: progress.duration,
            canSeek: true, canSkip: this.items.length > 1,
        });
        if (!notified)
            touchPlayback(this.id);
    }
}
export function useAffirmationSession(key: string | null): AffirmationSession | null {
    const live = usePlaybackOf(key);
    return live?.controller instanceof AffirmationSession ? live.controller : null;
}
export function liveAffirmation(key: string): AffirmationSession | null {
    const live = currentPlayback();
    return live?.source.key === key && live.controller instanceof AffirmationSession ? live.controller : null;
}
export function stopAffirmation(key: string) {
    if (currentPlayback()?.source.key === key)
        stopPlayback("stopped");
}

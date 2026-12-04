"use client";
import type { MusicRepeat } from "../tools.ts";
import { mediaTimeout } from "../media-download.ts";
import { currentPlayback, endPlayback, isLivePlayback, startPlayback, stopPlayback, updatePlayback, usePlaybackOf, type PlaybackController, type PlaybackSource, type StopReason } from "./playback-hub.ts";
export type MusicItem = {
    id: string;
    title: string;
    artist?: string;
    ms: number;
};
export type MusicResolve = (item: MusicItem) => Promise<string | Blob>;
export type MusicNotice = {
    kind: "error";
    message: string;
};
let silent = "";
export function silentClip() {
    if (silent)
        return silent;
    const samples = 80, bytes = new Uint8Array(44 + samples), view = new DataView(bytes.buffer);
    const put = (at: number, text: string) => {
        for (let i = 0; i < text.length; i++)
            bytes[at + i] = text.charCodeAt(i);
    };
    put(0, "RIFF");
    view.setUint32(4, 36 + samples, true);
    put(8, "WAVE");
    put(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, 8000, true);
    view.setUint32(28, 8000, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    put(36, "data");
    view.setUint32(40, samples, true);
    bytes.fill(128, 44);
    return (silent = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" })));
}
export class MusicSession implements PlaybackController {
    readonly audio: HTMLAudioElement;
    id = 0;
    source!: PlaybackSource;
    private items: MusicItem[];
    private order: number[] = [];
    private at = 0;
    private shuffle: boolean;
    private repeat: MusicRepeat;
    private url: string | null = null;
    private attempt = 0;
    private disposed = false;
    private wantedPlay = true;
    private resolving = false;
    private listener: ((notice: MusicNotice) => void) | null = null;
    private readonly resolve: MusicResolve;
    private readonly off: () => void;
    private constructor(items: MusicItem[], mode: {
        shuffle: boolean;
        repeat: MusicRepeat;
    }, resolve: MusicResolve) {
        this.items = items.map(item => ({ ...item }));
        this.shuffle = mode.shuffle;
        this.repeat = mode.repeat;
        this.resolve = resolve;
        this.audio = new Audio();
        this.audio.preload = "auto";
        const on = (type: string, handler: () => void) => { this.audio.addEventListener(type, handler); return () => this.audio.removeEventListener(type, handler); };
        const offs = [
            on("timeupdate", () => this.publish()), on("durationchange", () => this.publish()),
            on("playing", () => this.publish()), on("pause", () => this.publish()), on("waiting", () => this.publish(true)),
            on("ended", () => {
                if (!this.resolving && this.url && this.audio.src !== silent)
                    void this.advance();
            }),
            on("error", () => {
                if (this.url && this.audio.src && this.audio.src !== silent)
                    this.fail("This track could not be played here. It may need a connection, or this browser cannot play its format.");
            })
        ];
        this.off = () => offs.forEach(off => off());
    }
    static async begin(source: PlaybackSource, items: MusicItem[], startId: string | null, mode: {
        shuffle: boolean;
        repeat: MusicRepeat;
    }, resolve: MusicResolve): Promise<MusicSession | null> {
        if (!items.length)
            return null;
        const session = new MusicSession(items, mode, resolve);
        session.source = source;
        const start = Math.max(0, items.findIndex(item => item.id === startId));
        session.order = session.makeOrder(startId ? start : null);
        session.at = 0;
        const first = session.current();
        session.id = startPlayback(source, session, { title: first?.title ?? source.name, subtitle: first?.artist ?? "", count: items.length, index: 0, canSeek: true, canSkip: items.length > 1, duration: (first?.ms ?? 0) / 1000 });
        session.audio.src = silentClip();
        const unlocked = session.audio.play().catch(() => null);
        const ok = await session.load(true, unlocked);
        if (!ok) {
            if (session.alive())
                endPlayback(session.id, "error");
            return null;
        }
        return session;
    }
    attach(listener: (notice: MusicNotice) => void) {
        this.listener = listener;
        return () => {
            if (this.listener === listener)
                this.listener = null;
        };
    }
    alive() { return !this.disposed && isLivePlayback(this.id); }
    current(): MusicItem | undefined { return this.items[this.order[this.at] ?? -1]; }
    get playing() { return !this.audio.paused && !this.audio.ended; }
    async play() {
        if (!this.alive())
            return;
        this.wantedPlay = true;
        if (this.resolving)
            return;
        try {
            await mediaTimeout(this.audio.play());
        }
        catch (error) {
            const name = (error as {
                name?: string;
            })?.name;
            if (name === "NotAllowedError")
                this.say("Press play again to allow audio in this browser.");
            else if (name !== "AbortError")
                this.fail("This track could not be started. Try again.");
        }
        this.publish();
    }
    pause() {
        if (this.alive()) {
            this.wantedPlay = false;
            this.audio.pause();
            this.publish();
        }
    }
    async next() {
        if (this.alive())
            await this.step(1, true);
    }
    async previous() {
        if (!this.alive())
            return;
        if (this.audio.currentTime > 3) {
            this.audio.currentTime = 0;
            this.publish();
            return;
        }
        await this.step(-1, true);
    }
    seek(seconds: number) {
        if (!this.alive() || !Number.isFinite(seconds))
            return;
        const duration = Number.isFinite(this.audio.duration) ? this.audio.duration : (this.current()?.ms ?? 0) / 1000;
        this.audio.currentTime = Math.max(0, Math.min(seconds, duration || seconds));
        this.publish();
    }
    dispose(_reason: StopReason) {
        if (this.disposed)
            return;
        this.disposed = true;
        this.attempt++;
        this.off();
        this.audio.pause();
        this.audio.removeAttribute("src");
        try {
            this.audio.load();
        }
        catch { }
        this.revoke();
        this.listener = null;
    }
    async jump(id: string) {
        if (!this.alive())
            return;
        const index = this.items.findIndex(item => item.id === id);
        if (index < 0)
            return;
        const at = this.order.indexOf(index);
        if (at >= 0)
            this.at = at;
        else {
            this.order = this.makeOrder(index);
            this.at = 0;
        }
        await this.load(true);
    }
    setPlaylist(items: MusicItem[]): boolean {
        if (!this.alive())
            return false;
        const playing = this.current()?.id;
        const index = items.findIndex(item => item.id === playing);
        if (index < 0)
            return false;
        const same = items.length === this.items.length && items.every((item, i) => item.id === this.items[i].id && item.title === this.items[i].title && item.artist === this.items[i].artist);
        if (same)
            return true;
        const sameOrder = items.length === this.items.length && items.every((item, i) => item.id === this.items[i].id);
        this.items = items.map(item => ({ ...item }));
        if (!sameOrder) {
            this.order = this.makeOrder(index);
            this.at = 0;
        }
        this.publish();
        return true;
    }
    setMode(shuffle: boolean, repeat: MusicRepeat) {
        if (!this.alive())
            return;
        this.repeat = repeat;
        if (shuffle !== this.shuffle) {
            this.shuffle = shuffle;
            const playing = this.order[this.at];
            this.order = this.makeOrder(playing ?? null);
            this.at = 0;
        }
        this.publish();
    }
    mode() { return { shuffle: this.shuffle, repeat: this.repeat }; }
    private makeOrder(first: number | null): number[] {
        const all = this.items.map((_, index) => index);
        if (!this.shuffle)
            return first === null ? all : [...all.slice(first), ...all.slice(0, first)];
        const rest = all.filter(index => index !== first);
        for (let i = rest.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        return first === null ? rest : [first, ...rest];
    }
    private async step(direction: number, wrap: boolean) {
        const count = this.order.length;
        if (!count)
            return;
        const next = this.at + direction;
        if (next < 0 || next >= count) {
            if (!wrap)
                return;
            this.at = (next + count) % count;
        }
        else
            this.at = next;
        await this.load(true);
    }
    private async advance() {
        if (!this.alive())
            return;
        if (this.repeat === "one") {
            this.audio.currentTime = 0;
            await this.play();
            return;
        }
        if (this.at + 1 < this.order.length) {
            this.at++;
            await this.load(true);
            return;
        }
        if (this.repeat === "all") {
            if (this.shuffle)
                this.order = this.makeOrder(null);
            this.at = 0;
            await this.load(true);
            return;
        }
        endPlayback(this.id, "ended");
    }
    private async load(autoplay: boolean, unlocked?: Promise<unknown>): Promise<boolean> {
        const item = this.current();
        if (!item)
            return false;
        this.wantedPlay = autoplay;
        const attempt = ++this.attempt;
        this.resolving = true;
        this.publish(true);
        let src: string, own: string | null = null;
        try {
            const found = await mediaTimeout(this.resolve(item));
            if (attempt !== this.attempt || !this.alive())
                return false;
            src = typeof found === "string" ? found : (own = URL.createObjectURL(found));
        }
        catch (error) {
            if (attempt === this.attempt)
                this.fail(error instanceof Error ? error.message : "This track could not be opened.");
            return false;
        }
        await mediaTimeout(unlocked ?? Promise.resolve()).catch(() => { });
        if (attempt !== this.attempt || !this.alive()) {
            if (own)
                URL.revokeObjectURL(own);
            return false;
        }
        const previous = this.url;
        this.resolving = false;
        this.url = own ?? "cloud";
        this.audio.src = src;
        if (previous && previous !== "cloud" && previous !== own) {
            try {
                URL.revokeObjectURL(previous);
            }
            catch { }
        }
        if (autoplay && this.wantedPlay) {
            try {
                await mediaTimeout(this.audio.play());
            }
            catch (error) {
                if (attempt !== this.attempt || !this.alive())
                    return false;
                const name = (error as {
                    name?: string;
                })?.name;
                if (name === "AbortError")
                    return true;
                if (name === "NotAllowedError") {
                    this.say("Press play to start the music.");
                    this.publish();
                    return true;
                }
                this.fail("This track could not be played here. It may need a connection, or this browser cannot play its format.");
                return false;
            }
        }
        this.publish();
        return true;
    }
    private revoke() {
        if (this.url && this.url !== "cloud") {
            try {
                URL.revokeObjectURL(this.url);
            }
            catch { }
        }
        this.url = null;
    }
    private fail(message: string) {
        if (!this.alive())
            return;
        this.say(message);
        endPlayback(this.id, "error");
    }
    private say(message: string) {
        try {
            this.listener?.({ kind: "error", message });
        }
        catch { }
    }
    private publish(loading = false) {
        if (!this.alive())
            return;
        const item = this.current(), audio = this.audio;
        const actual = !this.resolving && audio.src !== silent;
        const duration = actual && Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (item?.ms ?? 0) / 1000;
        const waiting = loading || this.resolving || (audio.readyState < 3 && !audio.paused);
        updatePlayback(this.id, {
            title: item?.title ?? "", subtitle: item?.artist ?? "",
            state: waiting ? "loading" : this.playing ? "playing" : "paused",
            index: this.at, count: this.order.length, elapsed: actual ? Math.min(audio.currentTime || 0, duration || audio.currentTime || 0) : 0,
            duration, canSeek: duration > 0, canSkip: this.order.length > 1,
        });
    }
}
export function useMusicSession(key: string | null): MusicSession | null {
    const live = usePlaybackOf(key);
    return live?.controller instanceof MusicSession ? live.controller : null;
}
export function liveMusic(key: string): MusicSession | null {
    const live = currentPlayback();
    return live?.source.key === key && live.controller instanceof MusicSession ? live.controller : null;
}
export function stopMusic(key: string) {
    if (currentPlayback()?.source.key === key)
        stopPlayback("stopped");
}

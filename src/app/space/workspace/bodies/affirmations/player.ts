"use client";
import { cancelSoundDownload, requirePacks, type DownloadOwner } from "../../audio/focus-music/focus-station.ts";
import { cancelMediaDownload, downloadMedia, failMediaDownload, mediaDownload, mediaTimeout, savePreparedMedia, setMediaDownload } from "../../media-download.ts";
import { me } from "../../../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { focusChoice } from "../../audio/focus-music/genres.ts";
export type AffirmationTrack = {
    id: string;
    url: string;
};
export type AffirmationProgress = {
    id: string | null;
    index: number;
    total: number;
    duration: number;
    at: number;
    fraction: number;
    rounds: number;
    waiting: boolean;
    nextId: string | null;
    nextIn: number | null;
    sleepRemaining: number | null;
};
export const EMPTY_PROGRESS: AffirmationProgress = {
    id: null, index: 0, total: 0, duration: 0, at: 0, fraction: 0,
    rounds: 0, waiting: false, nextId: null, nextIn: 0, sleepRemaining: null,
};
type Loaded = {
    clip: AudioBuffer;
    norm: number;
};
type Position = AffirmationTrack & {
    start: number;
    end: number;
    duration: number;
    ordinal: number;
};
type Scheduled = Position & {
    source: AudioBufferSourceNode;
    gain: GainNode;
};
const gapValue = (value: number) => Math.max(0, Math.min(10, value));
const volume = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1;
export class AffirmationPlayer {
    private context: AudioContext | null = null;
    private bed: AudioBufferSourceNode | null = null;
    private bedGain: GainNode | null = null;
    private focusBed: {
        stop(): void;
    } | null = null;
    private retiringBeds = new Set<AudioBufferSourceNode>();
    private voiceGain: GainNode | null = null;
    private musicGain: GainNode | null = null;
    private master: GainNode | null = null;
    private deadline: number | null = null;
    private sleepTimer: ReturnType<typeof setTimeout> | null = null;
    private onSleep: (() => void) | null = null;
    private tracks: AffirmationTrack[] = [];
    private queue: Scheduled[] = [];
    private ended: Position | null = null;
    private lastScheduled: Position | null = null;
    private buffers = new Map<string, Promise<Loaded>>();
    private filling: Promise<void> | null = null;
    private fillError: Error | null = null;
    private onError: ((error: Error) => void) | null = null;
    private gap = 3;
    private request = 0;
    private timeline = 0;
    private musicRequest = 0;
    private abort: AbortController | null = null;
    private musicAbort: AbortController | null = null;
    private musicUrl = "";
    private downloadOwner: DownloadOwner | null = null;
    private userPaused = true;
    private transportRevision = 0;
    onSystemPause: (() => void) | null = null;
    private stateChanged = () => {
        const context = this.context;
        if (!context || this.userPaused || context.state === "running")
            return;
        this.userPaused = true;
        void context.suspend().catch(() => { });
        this.onSystemPause?.();
    };
    async start(tracks: AffirmationTrack[], startId: string, gap: number, voice: number, music: number, onError: (error: Error) => void): Promise<boolean> {
        this.stop();
        if (!tracks.length)
            return false;
        const token = this.request;
        let context: AudioContext;
        try {
            context = new AudioContext({ latencyHint: "playback" });
        }
        catch {
            context = new AudioContext();
        }
        this.context = context;
        context.addEventListener("statechange", this.stateChanged);
        this.abort = new AbortController();
        this.tracks = tracks.map(track => ({ ...track }));
        this.gap = gapValue(gap);
        this.onError = onError;
        this.voiceGain = context.createGain();
        this.musicGain = context.createGain();
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -3;
        limiter.knee.value = 3;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.1;
        this.master = context.createGain();
        limiter.connect(this.master);
        this.master.connect(context.destination);
        this.voiceGain.connect(limiter);
        this.musicGain.connect(limiter);
        this.mix(voice, music);
        await mediaTimeout(context.resume());
        if (!this.current(token))
            return false;
        this.userPaused = false;
        const first = this.tracks.find(track => track.id === startId) ?? this.tracks[0];
        const loaded = await this.load(first);
        if (!this.current(token))
            return false;
        if (context.state !== "running" || this.userPaused)
            throw Error("Playback was paused by the device. Tap play to continue.");
        this.schedule(first, loaded, context.currentTime + 0.02, 0, token);
        this.prefetch(token);
        return true;
    }
    private current(token: number) { return token === this.request && !!this.context; }
    private position(slot: Position): Position {
        return { id: slot.id, url: slot.url, start: slot.start, end: slot.end, duration: slot.duration, ordinal: slot.ordinal };
    }
    private currentPosition(): Position | null {
        const now = this.context?.currentTime ?? 0;
        let current = this.ended;
        for (const slot of this.queue) {
            if (slot.start <= now && (!current || slot.start > current.start))
                current = slot;
        }
        return current ?? this.queue[0] ?? null;
    }
    private load(track: AffirmationTrack): Promise<Loaded> {
        if (document.documentElement.dataset.autobot === "1") {
            const warm = (window as Window & {
                __autobotWarmedAffirmation?: (url: string) => Loaded | undefined;
            }).__autobotWarmedAffirmation?.(track.url);
            if (warm)
                return Promise.resolve(warm);
        }
        const existing = this.buffers.get(track.url);
        if (existing) {
            this.buffers.delete(track.url);
            this.buffers.set(track.url, existing);
            return existing;
        }
        const context = this.context!, signal = this.abort!.signal, owner = me();
        const pending = (async () => {
            try {
                const blob = await downloadMedia(track.url, 8 * 1024 * 1024, signal);
                const clip = await mediaTimeout(context.decodeAudioData(await blob.arrayBuffer()), signal);
                if (signal.aborted)
                    throw new DOMException("Playback stopped", "AbortError");
                if (!clip.duration || clip.duration > 301 || clip.length * clip.numberOfChannels * 4 > 64 * 1024 * 1024)
                    throw Error("This recording is too long or too large to play here.");
                let peak = 0;
                for (let c = 0; c < clip.numberOfChannels; c++) {
                    const samples = clip.getChannelData(c);
                    for (let at = 0; at < samples.length; at += 131072) {
                        const end = Math.min(at + 131072, samples.length);
                        for (let i = at; i < end; i++)
                            peak = Math.max(peak, Math.abs(samples[i]));
                        if (end < samples.length)
                            await new Promise<void>(resolve => setTimeout(resolve, 0));
                        if (signal.aborted)
                            throw new DOMException("Playback stopped", "AbortError");
                    }
                }
                setMediaDownload(track.url, { ...mediaDownload(track.url), phase: "ready" });
                void savePreparedMedia(track.url, blob, owner);
                return { clip, norm: peak > 0.0005 ? Math.min(4, 0.9 / peak) : 1 };
            }
            catch (error) {
                if (signal.aborted)
                    throw error;
                failMediaDownload(track.url);
                throw error instanceof Error ? error : Error("Couldn’t load an affirmation. Check your connection and try again.");
            }
        })();
        this.buffers.set(track.url, pending);
        pending.catch(() => {
            if (this.buffers.get(track.url) === pending)
                this.buffers.delete(track.url);
        });
        for (const url of this.buffers.keys()) {
            if (this.buffers.size <= 2)
                break;
            this.buffers.delete(url);
        }
        return pending;
    }
    private schedule(track: AffirmationTrack, loaded: Loaded, at: number, ordinal: number, token: number, offset = 0) {
        const context = this.context!, source = context.createBufferSource(), gain = context.createGain();
        source.buffer = loaded.clip;
        const remaining = loaded.clip.duration - offset, fade = Math.min(.008, remaining / 3);
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(loaded.norm, at + fade);
        gain.gain.setValueAtTime(loaded.norm, at + remaining - fade);
        gain.gain.linearRampToValueAtTime(0, at + remaining);
        source.connect(gain);
        gain.connect(this.voiceGain!);
        const slot: Scheduled = { ...track, start: at - offset, end: at + remaining, duration: loaded.clip.duration, ordinal, source, gain };
        source.onended = () => {
            source.onended = null;
            source.disconnect();
            gain.disconnect();
            if (!this.current(token))
                return;
            this.queue = this.queue.filter(item => item !== slot);
            if (!this.ended || slot.end >= this.ended.end)
                this.ended = this.position(slot);
            if (!this.queue.length && this.fillError)
                this.failQueue(this.fillError);
            else
                this.prefetch(token);
        };
        source.start(at, offset);
        this.queue.push(slot);
        this.lastScheduled = this.position(slot);
    }
    private queueSize() {
        return document.documentElement.dataset.autobotNiche === "affirmations" ? Math.max(2, this.tracks.length) : 2;
    }
    private prefetch(token: number) {
        if (!this.current(token) || this.filling || this.fillError)
            return;
        const task: Promise<void> = this.fill(token).catch(error => {
            if (!this.current(token))
                return;
            const failure = error instanceof Error ? error : Error("Couldn’t load the next affirmation.");
            if (this.queue.length)
                this.fillError = failure;
            else
                this.failQueue(failure);
        }).finally(() => {
            if (this.filling !== task)
                return;
            this.filling = null;
            if (this.current(token) && !this.fillError && this.queue.length < this.queueSize())
                this.prefetch(token);
        });
        this.filling = task;
    }
    private failQueue(error: Error) {
        const notify = this.onError;
        this.stop();
        notify?.(error);
    }
    private async fill(token: number) {
        while (this.current(token) && this.queue.length < this.queueSize()) {
            const previous = this.lastScheduled, revision = this.timeline;
            if (!previous || !this.tracks.length)
                return;
            const index = this.tracks.findIndex(track => track.id === previous.id);
            const next = this.tracks[(index + 1) % this.tracks.length];
            let loaded: Loaded;
            try {
                loaded = await this.load(next);
            }
            catch {
                if (!this.current(token))
                    return;
                if (revision !== this.timeline || previous !== this.lastScheduled)
                    continue;
                try {
                    loaded = await this.load(next);
                }
                catch (error) {
                    if (!this.current(token))
                        return;
                    if (revision !== this.timeline || previous !== this.lastScheduled)
                        continue;
                    throw error;
                }
            }
            if (!this.current(token))
                return;
            if (revision !== this.timeline || previous !== this.lastScheduled)
                continue;
            const at = Math.max(previous.end + this.gap, this.context!.currentTime + 0.01);
            this.schedule(next, loaded, at, previous.ordinal + 1, token);
        }
    }
    private cancel(slot: Scheduled) {
        slot.source.onended = null;
        try {
            slot.source.stop();
        }
        catch { }
        slot.source.disconnect();
        slot.gain.disconnect();
    }
    private reschedule(current: Position) {
        this.timeline++;
        this.fillError = null;
        this.queue = this.queue.filter(slot => {
            if (slot === current)
                return true;
            this.cancel(slot);
            return false;
        });
        if (current.end <= this.context!.currentTime)
            this.ended = this.position(current);
        this.lastScheduled = this.position(current);
        this.prefetch(this.request);
    }
    setGap(gap: number) {
        const wanted = gapValue(gap);
        if (wanted === this.gap)
            return;
        this.gap = wanted;
        const current = this.currentPosition();
        if (current && this.context)
            this.reschedule(current);
    }
    setPlaylist(tracks: AffirmationTrack[]): boolean {
        if (tracks.length === this.tracks.length && tracks.every((track, index) => track.id === this.tracks[index].id && track.url === this.tracks[index].url))
            return true;
        const current = this.currentPosition();
        if (!tracks.length || !current || !tracks.some(track => track.id === current.id && track.url === current.url))
            return false;
        this.tracks = tracks.map(track => ({ ...track }));
        current.ordinal = 0;
        this.ended = null;
        for (const url of this.buffers.keys())
            if (!tracks.some(track => track.url === url))
                this.buffers.delete(url);
        this.reschedule(current);
        return true;
    }
    mix(voice: number, music: number) {
        const now = this.context?.currentTime ?? 0;
        this.voiceGain?.gain.setTargetAtTime(volume(voice), now, 0.015);
        this.musicGain?.gain.setTargetAtTime(volume(music), now, 0.015);
    }
    async setMusic(url: string, owner: DownloadOwner, retry: () => void) {
        this.cancelPendingMedia(this.musicUrl);
        this.musicUrl = url.startsWith("fm:") ? "" : url;
        if (this.downloadOwner)
            cancelSoundDownload(this.downloadOwner);
        this.downloadOwner = owner;
        const token = ++this.musicRequest;
        this.musicAbort?.abort();
        const context = this.context, gain = this.musicGain;
        if (this.focusBed) {
            this.focusBed.stop();
            this.focusBed = null;
        }
        if (this.bed && context) {
            const old = this.bed, oldGain = this.bedGain;
            oldGain?.gain.cancelScheduledValues(context.currentTime);
            oldGain?.gain.setValueAtTime(oldGain.gain.value, context.currentTime);
            oldGain?.gain.linearRampToValueAtTime(0, context.currentTime + .06);
            this.retiringBeds.add(old);
            old.onended = () => { old.disconnect(); oldGain?.disconnect(); this.retiringBeds.delete(old); };
            old.stop(context.currentTime + .06);
            this.bed = null;
            this.bedGain = null;
        }
        if (!url || !context || !gain)
            return;
        if (url.startsWith("fm:")) {
            const station = focusChoice(url.slice(3));
            if (!station)
                return false;
            const pending = requirePacks(context, station, owner, station === "rain", retry);
            if (pending && !await pending)
                return false;
            if (token !== this.musicRequest || context !== this.context)
                return false;
            const { AffirmationFocusBed } = await import("./focus-bed.ts");
            if (token !== this.musicRequest || context !== this.context)
                return;
            const bed = new AffirmationFocusBed(context, gain, station);
            this.focusBed = bed;
            await bed.start();
            return true;
        }
        const abort = new AbortController();
        this.musicAbort = abort;
        const clip = await (async () => {
            try {
                const blob = await downloadMedia(url, 8 * 1024 * 1024, abort.signal);
                const decoded = await mediaTimeout(context.decodeAudioData(await blob.arrayBuffer()), abort.signal);
                if (!decoded.duration || decoded.length * decoded.numberOfChannels * 4 > 64 * 1024 * 1024)
                    throw Error("Choose a shorter background sound.");
                setMediaDownload(url, { ...mediaDownload(url), phase: "ready" });
                return decoded;
            }
            catch (error) {
                if (!abort.signal.aborted)
                    failMediaDownload(url);
                throw error;
            }
        })();
        if (token !== this.musicRequest || context !== this.context)
            return;
        if (!clip.duration || clip.length * clip.numberOfChannels * 4 > 64 * 1024 * 1024)
            throw Error("Choose a shorter background sound. Your voice can still play.");
        const source = context.createBufferSource(), fade = context.createGain();
        fade.gain.setValueAtTime(0, context.currentTime);
        fade.gain.linearRampToValueAtTime(1, context.currentTime + .1);
        source.buffer = clip;
        source.loop = true;
        source.connect(fade);
        fade.connect(gain);
        source.start();
        this.bed = source;
        this.bedGain = fade;
    }
    async jump(id: string, seconds = 0) {
        const token = this.request, context = this.context, track = this.tracks.find(item => item.id === id);
        if (!context || !track)
            return;
        const before = this.currentPosition(), loaded = await this.load(track);
        if (!this.current(token) || context !== this.context)
            return;
        this.timeline++;
        this.fillError = null;
        for (const slot of this.queue)
            this.cancel(slot);
        this.queue = [];
        this.ended = null;
        this.lastScheduled = null;
        const offset = Math.max(0, Math.min(loaded.clip.duration - .01, seconds));
        this.schedule(track, loaded, context.currentTime + .01, before?.ordinal ?? 0, token, offset);
        this.prefetch(token);
    }
    setSleep(minutes: number, onEnd: () => void) {
        if (this.sleepTimer)
            clearTimeout(this.sleepTimer);
        this.sleepTimer = null;
        this.onSleep = onEnd;
        this.deadline = minutes > 0 ? Date.now() + minutes * 60000 : null;
        this.armSleep();
    }
    private armSleep() {
        const context = this.context, master = this.master;
        if (!context || !master)
            return;
        const now = context.currentTime;
        master.gain.cancelScheduledValues(now);
        if (this.deadline === null) {
            master.gain.setValueAtTime(1, now);
            return;
        }
        const left = Math.max(0, (this.deadline - Date.now()) / 1000);
        const level = Math.min(1, left / 8);
        master.gain.setValueAtTime(level, now);
        master.gain.setValueAtTime(level, now + Math.max(0, left - 8));
        master.gain.linearRampToValueAtTime(0, now + left);
        if (this.sleepTimer)
            clearTimeout(this.sleepTimer);
        const token = this.request;
        this.sleepTimer = setTimeout(() => {
            if (!this.current(token))
                return;
            const done = this.onSleep;
            this.stop();
            done?.();
        }, left * 1000);
    }
    async pause() { ++this.transportRevision; this.userPaused = true; await this.context?.suspend(); }
    async resume() {
        if (this.deadline !== null && Date.now() >= this.deadline) {
            const done = this.onSleep;
            this.stop();
            done?.();
            return false;
        }
        const revision = ++this.transportRevision;
        this.userPaused = false;
        this.armSleep();
        await mediaTimeout(this.context?.resume() ?? Promise.resolve());
        if (revision !== this.transportRevision)
            return false;
        if (this.context?.state !== "running" || this.userPaused)
            throw Error("Playback was paused by the device. Tap play to continue.");
        return true;
    }
    progress(): AffirmationProgress {
        const current = this.currentPosition(), context = this.context;
        if (!current || !context || !this.tracks.length)
            return EMPTY_PROGRESS;
        const now = context.currentTime, at = Math.max(0, now - current.start), waiting = now >= current.end;
        const index = Math.max(0, this.tracks.findIndex(track => track.id === current.id));
        const next = this.queue.find(slot => slot.ordinal > current.ordinal);
        const expected = next?.start ?? current.end + this.gap;
        return {
            id: current.id, index, total: this.tracks.length, duration: current.duration, at,
            fraction: Math.min(1, at / current.duration),
            rounds: Math.floor((current.ordinal + (waiting ? 1 : 0)) / this.tracks.length), waiting,
            nextId: this.tracks[(index + 1) % this.tracks.length].id,
            nextIn: waiting ? (next || expected > now ? Math.max(0, expected - now) : null) : 0,
            sleepRemaining: this.deadline === null ? null : Math.max(0, (this.deadline - Date.now()) / 1000),
        };
    }
    stop() {
        ++this.transportRevision;
        if (this.downloadOwner)
            cancelSoundDownload(this.downloadOwner);
        this.downloadOwner = null;
        this.request++;
        this.musicRequest++;
        this.timeline++;
        if (this.sleepTimer)
            clearTimeout(this.sleepTimer);
        this.sleepTimer = null;
        this.deadline = null;
        this.onSleep = null;
        this.master = null;
        this.abort?.abort();
        this.musicAbort?.abort();
        for (const url of this.buffers.keys())
            this.cancelPendingMedia(url);
        this.cancelPendingMedia(this.musicUrl);
        this.musicUrl = "";
        for (const slot of this.queue)
            this.cancel(slot);
        if (this.focusBed) {
            this.focusBed.stop();
            this.focusBed = null;
        }
        if (this.bed) {
            this.bed.stop();
            this.bed.disconnect();
        }
        this.bedGain?.disconnect();
        this.bedGain = null;
        for (const source of this.retiringBeds) {
            source.stop();
            source.disconnect();
        }
        this.retiringBeds.clear();
        const context = this.context;
        context?.removeEventListener("statechange", this.stateChanged);
        this.userPaused = true;
        this.context = null;
        this.bed = null;
        this.voiceGain = null;
        this.musicGain = null;
        this.tracks = [];
        this.queue = [];
        this.ended = null;
        this.lastScheduled = null;
        this.buffers.clear();
        this.filling = null;
        this.fillError = null;
        this.onError = null;
        if (context && context.state !== "closed")
            void context.close().catch(() => { });
    }
    private cancelPendingMedia(url: string) {
        const phase = url && mediaDownload(url)?.phase;
        if (phase === "checking" || phase === "downloading" || phase === "preparing")
            cancelMediaDownload(url);
    }
}

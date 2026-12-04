"use client";
import { useSyncExternalStore } from "react";
import { ambientSoundQuiet, onAmbientFocusChange } from "../../ambient-audio-focus.ts";
import { currentPlayback, playbackGeneration, stopPlayback, subscribePlayback, usePlaybackOf, type PlaybackSource, type StopReason } from "../playback-hub.ts";
import { mediaTimeout } from "../../media-download.ts";
import { subscribeNamespace } from "../../persist.ts";
import { me, local_3a41ba3771cc } from "../../../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { spaceAccess } from "../../space-access.ts";
import { AMBIENCE_FILTERS, EMPTY_AMBIENCE, isAmbienceId, type AmbienceId, type AmbienceLevels } from "./ambience.ts";
import type { FocusLevels } from "./contract.ts";
import type { FocusMusicSession } from "./focus-session.ts";
import { FOCUS_MUSIC_ICON, focusChoice, focusWallOf, type FocusChoice, type FocusGenreId } from "./genres.ts";
import { LIVE_WALLPAPERS, PICKER_WALLPAPERS, isStationWall } from "../../appearance-state.ts";
let streamTracks: {
    station: FocusGenreId;
    seeds: readonly number[];
    loop: boolean;
} | null = null;
export function configureStreamTracks(value: typeof streamTracks) {
    streamTracks = value;
}
const tracksFor = (choice: FocusGenreId) => typeof document !== "undefined" && document.documentElement.dataset.autobot === "1" && streamTracks?.station === choice
    ? streamTracks : undefined;
export const STATION_KEY = "focusmusic:station";
export const STATION_HOLD = "focus-station";
const DEFAULT_VOLUME = .8;
const ZERO: FocusLevels = { level: 0, low: 0, mid: 0, high: 0, beat: 0, onset: 0 };
type Engine = typeof import("./focus-session.ts");
let engine: Engine | null = null;
let loading: Promise<Engine> | null = null;
export function loadStationEngine(): Promise<Engine> {
    return loading ??= mediaTimeout(import("./focus-session.ts")).then(made => {
        return (engine = made);
    }, error => { loading = null; throw error; });
}
export type StationPrefs = {
    choice: FocusChoice;
    volume: number;
};
const STORE = "itsha-focusmusic";
const DEFAULTS: StationPrefs = { choice: "study", volume: DEFAULT_VOLUME };
let prefs: StationPrefs | null = null;
const prefListeners = new Set<() => void>();
function readPrefs(): StationPrefs {
    try {
        const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as {
            choice?: unknown;
            volume?: unknown;
        } | null;
        const volume = typeof saved?.volume === "number" && saved.volume >= 0 && saved.volume <= 1 ? saved.volume : DEFAULTS.volume;
        return { choice: focusChoice(saved?.choice) ?? DEFAULTS.choice, volume };
    }
    catch {
        return DEFAULTS;
    }
}
export const stationPrefs = (): StationPrefs => prefs ??= typeof window === "undefined" ? DEFAULTS : readPrefs();
export function rememberStation(patch: Partial<StationPrefs>) {
    const next = { ...stationPrefs(), ...patch };
    if (next.choice === prefs?.choice && next.volume === prefs?.volume)
        return;
    prefs = next;
    try {
        localStorage.setItem(STORE, JSON.stringify(next));
    }
    catch { }
    prefListeners.forEach(listener => listener());
}
const subscribePrefs = (listener: () => void) => { prefListeners.add(listener); return () => { prefListeners.delete(listener); }; };
export const useStationPrefs = () => useSyncExternalStore(subscribePrefs, stationPrefs, () => DEFAULTS);
export function liveStation(): FocusMusicSession | null {
    const live = currentPlayback();
    return live?.source.key === STATION_KEY ? live.controller as FocusMusicSession : null;
}
export function useStation(): FocusMusicSession | null {
    return (usePlaybackOf(STATION_KEY)?.controller as FocusMusicSession | undefined) ?? null;
}
export function stationLevels(): FocusLevels {
    try {
        return liveStation()?.levels() ?? ZERO;
    }
    catch {
        return ZERO;
    }
}
export const stationLevelSource = { levels: stationLevels };
const picked = new Set<(choice: FocusGenreId) => void>();
const stopped = new Set<() => void>();
export function onStationPicked(listener: (choice: FocusGenreId) => void) { picked.add(listener); return () => { picked.delete(listener); }; }
export function onStationStopped(listener: () => void) { stopped.add(listener); return () => { stopped.delete(listener); }; }
let starting: Promise<FocusMusicSession | null> | null = null;
let startRevision = 0;
let wanted: FocusGenreId | null = null;
let ownStop = false;
let heldPause = false;
type AudioContextCtor = typeof AudioContext;
let sharedContext: AudioContext | null = null;
let suspendTimer = 0;
function cancelIdleSuspend() {
    if (suspendTimer) {
        window.clearTimeout(suspendTimer);
        suspendTimer = 0;
    }
}
function pressContext(): AudioContext | null {
    try {
        cancelIdleSuspend();
        if (!sharedContext || sharedContext.state === "closed") {
            const Ctor = window.AudioContext ?? (window as unknown as {
                webkitAudioContext?: AudioContextCtor;
            }).webkitAudioContext;
            if (!Ctor)
                return null;
            try {
                sharedContext = new Ctor({ latencyHint: "playback" });
            }
            catch {
                sharedContext = new Ctor();
            }
        }
        if (sharedContext.state !== "running")
            void sharedContext.resume().catch(() => { });
        return sharedContext;
    }
    catch {
        return null;
    }
}
export const STATION_NAME = "Background music";
function source(): PlaybackSource {
    return {
        key: STATION_KEY, kind: "focusmusic", toolId: null, name: STATION_NAME, icon: FOCUS_MUSIC_ICON,
        spaceId: spaceAccess().spaceId, spaceName: "", tid: null, wkey: "focusmusic",
    };
}
function ended(reason: StopReason) {
    heldPause = false;
    cancelStationDownload(false);
    if (reason === "stopped" && !ownStop)
        stopped.forEach(listener => listener());
    if (reason !== "replaced" && typeof window !== "undefined") {
        cancelIdleSuspend();
        suspendTimer = window.setTimeout(() => {
            suspendTimer = 0;
            if (!liveStation() && !starting && sharedContext?.state === "running") {
                void sharedContext.suspend().catch(() => { });
            }
        }, 240);
    }
}
export type DownloadOwner = "appearance" | "mini" | "follow" | "stream" | `player:${string}` | `ambience:${string}` | `affirmation:${string}`;
export type SoundDownload = {
    owner: DownloadOwner;
    choice: FocusGenreId;
    phase: "checking" | "downloading" | "offline" | "failed" | "cancelled";
    size: string;
    percent?: number;
    preparing?: boolean;
    received?: number;
    total?: number;
    prepared?: number;
    preparationTotal?: number;
};
let download: SoundDownload | null = null;
let retryDownload: (() => void) | null = null;
let requestId = 0;
let abandonedChoice: FocusGenreId | null = null;
const downloadListeners = new Set<() => void>();
function publishDownload(next: SoundDownload | null) {
    download = next;
    downloadListeners.forEach(listener => listener());
}
const subscribeDownload = (listener: () => void) => { downloadListeners.add(listener); return () => { downloadListeners.delete(listener); }; };
export const useSoundDownload = () => useSyncExternalStore(subscribeDownload, () => download, () => null);
export const soundDownload = () => download;
export function cancelSoundDownload(owner?: DownloadOwner, suspend = true) {
    if (owner && download?.owner !== owner)
        return;
    const abandonedStation = download && !download.owner.startsWith("affirmation:");
    if (suspend && abandonedStation)
        abandonedChoice = download!.choice;
    if (suspend && abandonedStation && starting) {
        ++startRevision;
        starting = null;
        wanted = null;
    }
    ++requestId;
    retryDownload = null;
    publishDownload(null);
    if (suspend && abandonedStation && !liveStation() && !starting && sharedContext?.state === "running") {
        void sharedContext.suspend().catch(() => { });
    }
}
export function retrySoundDownload() { retryDownload?.(); }
export function stopSoundDownload(owner?: DownloadOwner) {
    if (!download || owner && owner !== download.owner)
        return;
    const previous = download, retry = retryDownload;
    cancelSoundDownload(owner);
    if (previous.preparing && liveStation()?.live.state === "loading")
        stopStation();
    retryDownload = retry;
    publishDownload({ ...previous, phase: "cancelled", percent: undefined, preparing: false });
}
function cancelStationDownload(suspend = true) {
    if (!download?.owner.startsWith("affirmation:"))
        cancelSoundDownload(undefined, suspend);
}
export function requirePacks(ctx: AudioContext, choice: FocusGenreId, owner: DownloadOwner, rain: boolean, retry: () => void, main = choice !== "rain"): Promise<boolean> | null { return null; }
export type PlayOptions = {
    announce?: boolean;
    owner?: DownloadOwner;
};
export function playStation(choice: FocusGenreId, options: PlayOptions = {}): Promise<FocusMusicSession | null> {
    abandonedChoice = null;
    const ctx = liveStation() ? sharedContext : pressContext();
    const owner = options.owner ?? "appearance";
    if (!ctx) {
        retryDownload = () => { void playStation(choice, options); };
        publishDownload({ owner, choice, phase: "failed", size: choice === "rain" ? "6.1 MB" : "5.5 MB" });
        return Promise.resolve(null);
    }
    const rain = choice === "rain" || Object.values(ambienceLevels()).some(v => v > 0.005);
    const playbackAtRequest = playbackGeneration();
    const pending = requirePacks(ctx, choice, owner, rain, () => { void playStation(choice, options); });
    if (pending) {
        if (liveStation()?.live.state === "playing")
            pauseStation(false);
        const revision = ++startRevision;
        return pending.then(ok => {
            if (!ok || revision !== startRevision || playbackGeneration() !== playbackAtRequest)
                return null;
            if (!liveStation())
                pressContext();
            return playReady(choice, options, ctx);
        });
    }
    return playReady(choice, options, ctx);
}
function playReady(choice: FocusGenreId, options: PlayOptions, ctx: AudioContext): Promise<FocusMusicSession | null> {
    cancelIdleSuspend();
    rememberStation({ choice });
    if (options.announce !== false)
        picked.forEach(listener => listener(choice));
    heldPause = false;
    const now = liveStation();
    if (now) {
        if (now.live.choice !== choice)
            now.setChoice(choice, tracksFor(choice));
        if (now.live.state === "paused")
            void now.play();
        for (const f of AMBIENCE_FILTERS)
            now.setAmbience(f.id, ambienceLevels()[f.id]);
        return Promise.resolve(now);
    }
    if (starting) {
        wanted = choice;
        return starting;
    }
    const revision = ++startRevision;
    const playbackAtRequest = playbackGeneration();
    const owner = options.owner ?? "appearance";
    const size = choice === "rain" ? "6.1 MB" : "5.5 MB";
    const retry = () => { void playStation(choice, options); };
    retryDownload = retry;
    publishDownload({ owner, choice, phase: "downloading", size, preparing: true });
    let ownedGeneration = playbackAtRequest;
    const begin = (made: Engine) => {
        if (revision !== startRevision || playbackGeneration() !== playbackAtRequest)
            return Promise.resolve(null);
        const job = made.FocusMusicSession.begin(source(), { choice, volume: stationPrefs().volume, ambience: ambienceLevels(), onEnd: ended, ctx, tracks: tracksFor(choice) });
        ownedGeneration = playbackGeneration();
        return job;
    };
    const begun = engine ? begin(engine) : loadStationEngine().then(begin);
    starting = begun.then(session => {
        if (revision !== startRevision)
            return null;
        starting = null;
        const next = wanted;
        wanted = null;
        if (session) {
            publishDownload(null);
            retryDownload = null;
        }
        else if (!currentPlayback() && playbackGeneration() === ownedGeneration) {
            retryDownload = retry;
            publishDownload({ owner, choice, phase: navigator.onLine ? "failed" : "offline", size });
        }
        else
            cancelSoundDownload(undefined, false);
        if (session && next && session.live.choice !== next)
            session.setChoice(next, tracksFor(next));
        return session;
    }, () => {
        if (revision === startRevision) {
            starting = null;
            wanted = null;
            if (playbackGeneration() === playbackAtRequest) {
                retryDownload = retry;
                publishDownload({ owner, choice, phase: navigator.onLine ? "failed" : "offline", size });
            }
            else
                cancelSoundDownload(undefined, false);
        }
        return null;
    });
    return starting;
}
export function switchStation(choice: FocusGenreId, retry = false) {
    const now = liveStation();
    if (!now || now.live.choice === choice || (!retry && (download?.choice === choice || abandonedChoice === choice)))
        return;
    const ctx = sharedContext;
    if (!ctx)
        return;
    const pending = requirePacks(ctx, choice, "follow", choice === "rain" || Object.values(ambienceLevels()).some(v => v > 0.005), () => switchStation(choice, true));
    const apply = () => {
        if (liveStation() !== now)
            return;
        rememberStation({ choice });
        now.setChoice(choice, tracksFor(choice));
    };
    if (pending)
        void pending.then(ok => {
            if (ok)
                apply();
        });
    else
        apply();
}
export function pauseStation(cancel = true) {
    if (cancel)
        cancelStationDownload();
    heldPause = false;
    void liveStation()?.pause();
}
export function stopStation() {
    cancelStationDownload();
    ++startRevision;
    starting = null;
    wanted = null;
    if (!liveStation())
        return;
    ownStop = true;
    try {
        engine?.stopFocus(STATION_KEY);
    }
    finally {
        ownStop = false;
    }
}
export function closeStationPlayer() {
    if (!starting && !liveStation() && (!download || download.owner.startsWith("affirmation:")))
        return;
    cancelStationDownload();
    ++startRevision;
    starting = null;
    wanted = null;
    if (liveStation())
        stopPlayback("stopped");
    else
        stopped.forEach(listener => listener());
}
export function setStationVolume(volume: number) {
    rememberStation({ volume });
    liveStation()?.setVolume(volume);
}
export const stationStarting = () => starting !== null || download !== null;
if (typeof window !== "undefined") {
    let account = me(), epoch = local_3a41ba3771cc();
    subscribeNamespace(() => {
        if (account !== me() || epoch !== local_3a41ba3771cc()) {
            account = me();
            epoch = local_3a41ba3771cc();
            cancelStationDownload();
        }
    });
    subscribePlayback(() => {
        const live = currentPlayback();
        if (live && live.source.key !== STATION_KEY && download && !download.owner.startsWith("affirmation:"))
            cancelStationDownload();
    });
    const reconnect = () => {
        if (download?.phase === "offline" && navigator.onLine)
            retrySoundDownload();
    };
    window.addEventListener("online", reconnect);
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden)
            reconnect();
    });
    onAmbientFocusChange(() => {
        const now = liveStation();
        if (ambientSoundQuiet(STATION_HOLD)) {
            if (!now && download && !download.owner.startsWith("affirmation:"))
                stopSoundDownload();
            if (now && now.live.state === "playing") {
                void now.pause();
                heldPause = true;
            }
        }
        else if (heldPause) {
            heldPause = false;
            if (now && now.live.state === "paused")
                void now.play();
        }
    });
}
export type StationWalls = Partial<Record<FocusGenreId, string>>;
const WALLS_KEY = "itsha-focusmusic-walls";
const NO_WALLS: StationWalls = {};
let walls: StationWalls | null = null;
const wallListeners = new Set<() => void>();
export const isStationWallPick = (value: unknown): value is string => typeof value === "string" && value.length < 96 && ((PICKER_WALLPAPERS as readonly string[]).includes(value)
    || (LIVE_WALLPAPERS as readonly string[]).includes(value) || value === "rain" || value === "galaxy" || isStationWall(value));
function readWalls(): StationWalls {
    try {
        const saved = JSON.parse(localStorage.getItem(WALLS_KEY) ?? "null") as Record<string, unknown> | null;
        const out: StationWalls = {};
        if (saved && typeof saved === "object")
            for (const [id, wall] of Object.entries(saved)) {
                const station = focusChoice(id);
                if (station === id && isStationWallPick(wall))
                    out[station] = wall;
            }
        return out;
    }
    catch {
        return NO_WALLS;
    }
}
export const stationWalls = (): StationWalls => walls ??= typeof window === "undefined" ? NO_WALLS : readWalls();
export function setStationWall(id: FocusGenreId, wall: string | null) {
    const next = { ...stationWalls() };
    if (wall && isStationWallPick(wall) && wall !== focusWallOf(id))
        next[id] = wall;
    else
        delete next[id];
    walls = next;
    try {
        localStorage.setItem(WALLS_KEY, JSON.stringify(next));
    }
    catch { }
    wallListeners.forEach(listener => listener());
}
const subscribeWalls = (listener: () => void) => { wallListeners.add(listener); return () => { wallListeners.delete(listener); }; };
export const useStationWalls = () => useSyncExternalStore(subscribeWalls, stationWalls, () => NO_WALLS);
export const stationWallOf = (id: FocusGenreId, picks: StationWalls = stationWalls()) => picks[id] ?? focusWallOf(id);
const AMBIENCE_KEY = "itsha-focusmusic-ambience";
let ambienceState: AmbienceLevels | null = null;
const ambienceListeners = new Set<() => void>();
function readAmbience(): AmbienceLevels {
    try {
        const saved = JSON.parse(localStorage.getItem(AMBIENCE_KEY) ?? "null") as Record<string, unknown> | null;
        const out: AmbienceLevels = { ...EMPTY_AMBIENCE };
        if (saved && typeof saved === "object") {
            for (const [id, v] of Object.entries(saved)) {
                if (isAmbienceId(id) && typeof v === "number" && v > 0.005 && v <= 1)
                    out[id] = Math.round(v * 100) / 100;
            }
        }
        return out;
    }
    catch {
        return { ...EMPTY_AMBIENCE };
    }
}
export const ambienceLevels = (): AmbienceLevels => ambienceState ??= typeof window === "undefined" ? EMPTY_AMBIENCE : readAmbience();
function persistAmbience(next: AmbienceLevels) {
    ambienceState = next;
    const compact: Partial<AmbienceLevels> = {};
    for (const f of AMBIENCE_FILTERS)
        if (next[f.id] > 0.005)
            compact[f.id] = next[f.id];
    try {
        if (Object.keys(compact).length)
            localStorage.setItem(AMBIENCE_KEY, JSON.stringify(compact));
        else
            localStorage.removeItem(AMBIENCE_KEY);
    }
    catch { }
    ambienceListeners.forEach(listener => listener());
}
export function setAmbienceLevel(id: AmbienceId, value: number, choice: FocusGenreId, owner: DownloadOwner) {
    const cur = ambienceLevels();
    const clamped = value <= 0.02 ? 0 : Math.min(1, Math.round(value * 100) / 100);
    if (cur[id] === clamped)
        return;
    persistAmbience({ ...cur, [id]: clamped });
    const now = liveStation();
    if (clamped === 0) {
        now?.setAmbience(id, 0);
        if (!Object.values(ambienceLevels()).some(v => v > 0.005) && download?.owner === owner)
            cancelSoundDownload(owner);
        return;
    }
    if (download?.owner === owner)
        return;
    if (!now) {
        void playStation(choice, { owner });
        return;
    }
    const ctx = sharedContext;
    if (!ctx)
        return;
    const apply = () => {
        if (liveStation() !== now)
            return;
        for (const f of AMBIENCE_FILTERS)
            now.setAmbience(f.id, ambienceLevels()[f.id]);
    };
    const begin = () => {
        const pending = requirePacks(ctx, now.live.choice, owner, true, begin, false);
        if (pending)
            void pending.then(ok => {
                if (ok)
                    apply();
            });
        else
            apply();
    };
    begin();
}
export function resetAmbience(owner: DownloadOwner) {
    cancelSoundDownload(owner);
    persistAmbience({ ...EMPTY_AMBIENCE });
    liveStation()?.resetAmbience();
}
const subscribeAmbience = (listener: () => void) => { ambienceListeners.add(listener); return () => { ambienceListeners.delete(listener); }; };
export const useAmbienceLevels = () => useSyncExternalStore(subscribeAmbience, ambienceLevels, () => EMPTY_AMBIENCE);

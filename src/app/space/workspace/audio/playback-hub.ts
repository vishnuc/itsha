"use client";
import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { subscribeNamespace } from "../persist.ts";
import { me, local_3a41ba3771cc } from "../../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { subscribeTools } from "../tools-store.ts";
import { TOOL_OPEN_EVENT, queueToolOpen } from "../../../../local/adapters/unit_fe570c1505e40a82.ts";
import { snapshot as notePlayback, stop as stopNotes, subscribe as subscribeNotes } from "../../../../local/adapters/unit_6dcd04af9482eeee.ts";
export type PlaybackState = "playing" | "paused" | "loading";
export type StopReason = "stopped" | "replaced" | "account" | "removed" | "closed" | "ended" | "error" | "note";
export type PlaybackSource = {
    key: string;
    kind: string;
    toolId: string | null;
    name: string;
    icon: string;
    spaceId: string;
    spaceName: string;
    tid: string | null;
    wkey: string;
};
export type PlaybackView = {
    title: string;
    subtitle: string;
    state: PlaybackState;
    index: number;
    count: number;
    elapsed: number;
    duration: number;
    canSeek: boolean;
    canSkip: boolean;
};
export interface PlaybackController {
    play(): void | Promise<void>;
    pause(): void | Promise<void>;
    next(): void | Promise<void>;
    previous(): void | Promise<void>;
    seek(seconds: number): void | Promise<void>;
    dispose(reason: StopReason): void;
    mediaUrl?(): string | undefined;
}
export type PlaybackSession = PlaybackView & {
    id: number;
    source: PlaybackSource;
    controller: PlaybackController;
    owner: string;
    epoch: number;
};
let session: PlaybackSession | null = null;
let nextId = 0;
const listeners = new Set<() => void>();
const emit = () => { syncMediaSession(); listeners.forEach(listener => listener()); };
export const currentPlayback = (): PlaybackSession | null => session;
export const playbackGeneration = () => nextId;
export function subscribePlayback(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}
export function usePlayback(): PlaybackSession | null {
    return useSyncExternalStore(subscribePlayback, currentPlayback, () => null);
}
export function usePlaybackOf(key: string | null): PlaybackSession | null {
    const live = usePlayback();
    return key && live?.source.key === key ? live : null;
}
export function startPlayback(source: PlaybackSource, controller: PlaybackController, view: Partial<PlaybackView> = {}): number {
    install();
    const previous = session;
    session = null;
    if (previous && previous.controller !== controller)
        safely(() => previous.controller.dispose("replaced"));
    if (notePlayback().playing || notePlayback().loading)
        stopNotes();
    const id = ++nextId;
    session = {
        id, source, controller, owner: me(), epoch: local_3a41ba3771cc(),
        title: "", subtitle: "", state: "loading", index: 0, count: 0, elapsed: 0, duration: 0, canSeek: false, canSkip: false,
        ...view,
    };
    positionAt = 0;
    emit();
    return id;
}
export function updatePlayback(id: number, patch: Partial<PlaybackView>): boolean {
    if (!session || session.id !== id)
        return false;
    let changed = false;
    for (const key of Object.keys(patch) as (keyof PlaybackView)[])
        if (session[key] !== patch[key]) {
            changed = true;
            break;
        }
    if (!changed)
        return false;
    session = { ...session, ...patch };
    emit();
    return true;
}
export function touchPlayback(id: number) {
    if (!session || session.id !== id)
        return;
    session = { ...session };
    listeners.forEach(listener => listener());
}
export function endPlayback(id: number, reason: StopReason = "ended") {
    if (!session || session.id !== id)
        return;
    stopPlayback(reason);
}
export function stopPlayback(reason: StopReason = "stopped") {
    const ended = session;
    if (!ended)
        return;
    session = null;
    safely(() => ended.controller.dispose(reason));
    emit();
}
export const isLivePlayback = (id: number) => session?.id === id;
function safely(run: () => unknown) {
    try {
        const done = run();
        if (done instanceof Promise)
            done.catch(() => { });
    }
    catch { }
}
export const playback = {
    play: () => {
        if (session)
            safely(() => session!.controller.play());
    },
    pause: () => {
        if (session)
            safely(() => session!.controller.pause());
    },
    toggle: () => {
        if (!session)
            return;
        if (session.state === "paused")
            playback.play();
        else if (session.state === "playing")
            playback.pause();
    },
    next: () => {
        if (session?.canSkip)
            safely(() => session!.controller.next());
    },
    previous: () => {
        if (session?.canSkip)
            safely(() => session!.controller.previous());
    },
    seek: (seconds: number) => {
        if (session?.canSeek && Number.isFinite(seconds))
            safely(() => session!.controller.seek(Math.max(0, seconds)));
    },
    stop: () => stopPlayback("stopped"),
};
const ownShown = new Map<string, number>();
const ownListeners = new Set<() => void>();
export const ownPlayerShown = (key: string | null | undefined) => !!key && (ownShown.get(key) ?? 0) > 0;
export function subscribeOwnPlayer(listener: () => void) {
    ownListeners.add(listener);
    return () => { ownListeners.delete(listener); };
}
export function useOwnPlayerOnScreen(key: string | null, element: RefObject<HTMLElement | null>, present: boolean) {
    useEffect(() => {
        const own = element.current;
        const target = own?.closest<HTMLElement>(".tw-pb-tab") ?? own;
        if (!key || !present || !target || typeof IntersectionObserver === "undefined")
            return;
        let shown = false;
        const set = (next: boolean) => {
            if (next === shown)
                return;
            shown = next;
            const count = (ownShown.get(key) ?? 0) + (next ? 1 : -1);
            if (count > 0)
                ownShown.set(key, count);
            else
                ownShown.delete(key);
            ownListeners.forEach(listener => listener());
        };
        let intersects = false;
        const publish = () => set(intersects && !target.hasAttribute("data-pane-parked"));
        const observer = new IntersectionObserver(entries => {
            const last = entries[entries.length - 1];
            if (last) {
                intersects = last.isIntersecting && last.intersectionRatio > 0;
                publish();
            }
        }, { threshold: [0, .01] });
        const parked = new MutationObserver(publish);
        parked.observe(target, { attributes: true, attributeFilter: ["data-pane-parked"] });
        observer.observe(target);
        return () => { observer.disconnect(); parked.disconnect(); set(false); };
    }, [key, element, present]);
}
type Board = {
    spaceId: string;
    spaceName: string;
    tids: Set<string>;
    focus: (tid: string) => boolean;
};
let board: Board | null = null;
export const playbackBoard = () => board;
export function usePlaybackBoard(spaceId: string, spaceName: string, tids: readonly string[], focus: (tid: string) => boolean) {
    const focusRef = useRef(focus);
    focusRef.current = focus;
    const signature = tids.join("|");
    useEffect(() => {
        const before = board?.spaceId === spaceId ? board.tids : null;
        const mine: Board = { spaceId, spaceName, tids: new Set(signature ? signature.split("|") : []), focus: tid => focusRef.current(tid) };
        board = mine;
        const live = session;
        if (live && before && live.source.spaceId === spaceId && live.source.tid && before.has(live.source.tid) && !mine.tids.has(live.source.tid))
            stopPlayback("closed");
        if (live && session === live && live.source.tid && live.source.spaceId === spaceId && live.source.spaceName !== spaceName && spaceName) {
            session = { ...live, source: { ...live.source, spaceName } };
            emit();
        }
    }, [spaceId, spaceName, signature]);
    useEffect(() => () => {
        if (board?.spaceId === spaceId)
            board = null;
    }, [spaceId]);
}
export function openPlaybackSource(): boolean {
    const live = session;
    if (!live)
        return false;
    const { spaceId, tid, name, kind, toolId, wkey } = live.source;
    if (board && board.spaceId === spaceId)
        return !!tid && board.focus(tid);
    if (!spaceId || !tid)
        return false;
    queueToolOpen({ userId: live.owner, target: { kind, id: toolId ?? undefined, name, spaceId, panelId: tid, widgetKey: wkey }, expires: Date.now() + 20000 });
    window.dispatchEvent(new CustomEvent(TOOL_OPEN_EVENT, { detail: { target: { kind: "space", widgetKey: "space", spaceId, name: live.source.spaceName || name } } }));
    return true;
}
let installed = false;
let knownToolIds: Set<string> | null = null;
function install() {
    if (installed || typeof window === "undefined")
        return;
    installed = true;
    if (navigator.mediaDevices?.enumerateDevices) {
        let outputs: Set<string> | null = null;
        let routeRevision = 0;
        const readOutputs = async () => {
            const revision = ++routeRevision, playing = session;
            try {
                const devices = await navigator.mediaDevices.enumerateDevices();
                if (revision !== routeRevision)
                    return;
                const next = new Set(devices.filter(device => device.kind === "audiooutput").map(device => `${device.deviceId}:${device.groupId}:${device.label}`));
                if (outputs && [...outputs].some(id => !next.has(id)) && playing === session)
                    playback.pause();
                outputs = next;
            }
            catch { }
        };
        void readOutputs();
        navigator.mediaDevices.addEventListener("devicechange", () => { void readOutputs(); });
    }
    subscribeNamespace(() => {
        if (session && (session.owner !== me() || session.epoch !== local_3a41ba3771cc()))
            stopPlayback("account");
    });
    subscribeNotes(() => {
        const note = notePlayback();
        if (session && (note.playing || note.loading))
            stopPlayback("note");
    });
    subscribeTools(state => {
        if (!state.loaded)
            return;
        const ids = new Set(state.tools.map(tool => tool.id)), before = knownToolIds;
        knownToolIds = ids;
        const id = session?.source.toolId;
        if (id && before?.has(id) && !ids.has(id) && session!.owner === me())
            stopPlayback("removed");
    });
}
const ACTIONS: MediaSessionAction[] = ["play", "pause", "previoustrack", "nexttrack", "seekto", "stop"];
let mediaFor = 0, mediaTitle = "", positionAt = 0;
function syncMediaSession() {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator))
        return;
    const media = navigator.mediaSession, live = session;
    try {
        if (!live) {
            if (mediaFor) {
                media.metadata = null;
                media.playbackState = "none";
                for (const action of ACTIONS)
                    trySet(media, action, null);
            }
            mediaFor = 0;
            mediaTitle = "";
            return;
        }
        const title = `${live.title}|${live.subtitle}|${live.source.name}|${live.source.spaceName}`;
        if (mediaFor !== live.id || mediaTitle !== title) {
            mediaTitle = title;
            media.metadata = new MediaMetadata({
                title: live.title || live.source.name, artist: live.subtitle || live.source.name,
                album: [live.source.spaceName, live.source.name].filter(Boolean).join(" · "),
                artwork: [{ src: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
            });
        }
        if (mediaFor !== live.id) {
            mediaFor = live.id;
            trySet(media, "play", () => playback.play());
            trySet(media, "pause", () => playback.pause());
            trySet(media, "stop", () => playback.stop());
            trySet(media, "previoustrack", live.canSkip ? () => playback.previous() : null);
            trySet(media, "nexttrack", live.canSkip ? () => playback.next() : null);
            trySet(media, "seekto", live.canSeek ? details => {
                if (typeof details.seekTime === "number")
                    playback.seek(details.seekTime);
            } : null);
        }
        media.playbackState = live.state === "paused" ? "paused" : "playing";
        if (live.canSeek && live.duration > 0 && Number.isFinite(live.duration) && (Math.abs(live.elapsed - positionAt) >= 1 || live.state !== "playing")) {
            positionAt = live.elapsed;
            media.setPositionState?.({ duration: live.duration, position: Math.min(live.duration, Math.max(0, live.elapsed)), playbackRate: 1 });
        }
    }
    catch { }
}
function trySet(media: MediaSession, action: MediaSessionAction, handler: MediaSessionActionHandler | null) {
    try {
        media.setActionHandler(action, handler);
    }
    catch { }
}

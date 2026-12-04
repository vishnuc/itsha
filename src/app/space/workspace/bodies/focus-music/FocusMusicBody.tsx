"use client";
import { isPublicView } from "../../public/public-mode.ts";
import { claimStyleFlag } from "../../style-state.ts";
import { lazy, Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject, type CSSProperties } from "react";
import { createPortal, flushSync } from "react-dom";
import type { FocusLevels, FocusNotice } from "../../audio/focus-music/contract.ts";
import { AMBIENCE_FILTERS, activeAmbienceCount, type AmbienceId } from "../../audio/focus-music/ambience.ts";
import { STATION_KEY, liveStation, loadStationEngine, pauseStation, playStation, cancelSoundDownload, stopSoundDownload, retrySoundDownload, soundDownload, useSoundDownload, resetAmbience, setAmbienceLevel, setStationVolume, setStationWall, stationWallOf, stationWalls, stopStation, useAmbienceLevels, useStation, useStationPrefs, useStationWalls, type StationWalls, type DownloadOwner } from "../../audio/focus-music/focus-station.ts";
import { FOCUS_GENRES, focusGenre, focusSceneOfWall, focusWallOf, type FocusChoice, type FocusGenreId } from "../../audio/focus-music/genres.ts";
import { DEFAULT_WALL_IMAGES, canonicalWallImage, defaultWallImage, PICKER_WALLPAPERS, WALL_NAMES, isSceneWall, type Wallpaper } from "../../appearance-state.ts";
import { useAppearanceMedia } from "../../AppearanceContext.tsx";
import { thumbOf, wallPhoto } from "../../assets.ts";
import { usePhotoDownload, usePreparedWallpaper } from "../../useWallpaperReady.ts";
import { PhotoLoader, WallpaperDownloadStatus } from "../../WallpaperDownloadStatus.tsx";
import { ScrollRow } from "../../ScrollRow.tsx";
import { WIcon } from "../../WIcon.tsx";
import { currentPlayback, useOwnPlayerOnScreen } from "../../audio/playback-hub.ts";
import { coverWallpaper } from "../../wallpaper-cover.ts";
import { BACK_LAYER, useBack } from "../../back-stack.ts";
import { keepKeyboard } from "../../phone-viewport.ts";
import { usePanelCommand, panelInputFingerprint } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { currentNamespace } from "../../persist.ts";
import { useWidget } from "../../widget-context.tsx";
import type { BodyProps } from "../index.ts";
import { IconBtn, Notice, SK, SkIcon, Slider } from "../studio/Studio.tsx";
import { FocusVisual } from "./FocusVisual.tsx";
import { FOCUS_LOOKS, lookVars } from "./looks.ts";
import "./focus-music.css";
import { SoundDownloadRing, SoundDownloadStatus, soundBusy } from "../../audio/focus-music/SoundDownloadStatus.tsx";
const UNMUTED = .8;
const TOUCH_REVEAL_MS = 3000;
const MUTED_SPEAKER = "M3 9h4l5-5v16l-5-5H3zM16 9l6 6M22 9l-6 6";
const SLIDERS = "M6 4v16M12 4v16M18 4v16M4 14h4M10 8h4M16 15h4";
const LIVE_ART = {
    rain: lazy(() => import("../../RainField.tsx").then(m => ({ default: m.RainField }))),
    galaxy: lazy(() => import("../../GalaxyField.tsx").then(m => ({ default: m.GalaxyField }))),
    snow: lazy(() => import("../../SnowField.tsx").then(m => ({ default: m.SnowField }))),
    droplets: lazy(() => import("../../DropletsField.tsx").then(m => ({ default: m.DropletsField }))),
};
const SceneArt = lazy(() => import("../../SceneField.tsx").then(m => ({ default: m.SceneField })));
const nameOf = (choice: FocusChoice) => focusGenre(choice).name;
type LiveWall = keyof typeof LIVE_ART;
const isLiveWall = (wall: string): wall is LiveWall => wall in LIVE_ART;
type Picture = {
    id: string;
    url: string;
    name: string;
    size: number;
};
const NO_PICTURES: Picture[] = [];
const IMAGE_LIMIT = 10;
const PLUS = "M12 5v14M5 12h14";
const wallName = (wall: string) => WALL_NAMES[wall as Wallpaper] ?? wall;
type StationArt = {
    wall: string;
    src?: string;
};
function stationArt(id: FocusGenreId, picks: StationWalls, pictures: Picture[]): StationArt {
    const wall = stationWallOf(id, picks);
    if (!false)
        return { wall };
    const image = canonicalWallImage(wall.slice(4));
    if (defaultWallImage(image, false))
        return { wall: `img:${image}` };
    const src = pictures.find(made => made.id === image)?.url;
    return src ? { wall, src } : { wall: focusWallOf(id) };
}
const wallChoices = (id: FocusGenreId) => {
    const first = focusWallOf(id);
    return [first, ...PICKER_WALLPAPERS.filter(wall => wall !== first)] as string[];
};
const artPhoto = (art: StationArt, dark: boolean) => art.src
    ?? (wallPhoto(art.wall as Wallpaper, dark));
function useScopeDark(ref: RefObject<Element | null>, fallback: boolean) {
    const [dark, setDark] = useState(fallback);
    useLayoutEffect(() => {
        const element = ref.current;
        if (!element)
            return;
        const scope = element.closest("[data-ws-theme]");
        const read = () => setDark(scope
            ? scope.getAttribute("data-ws-theme") === "dark"
            : getComputedStyle(element).getPropertyValue("--ws-scope-dark").trim() === "1");
        read();
        if (!scope)
            return;
        const watch = new MutationObserver(read);
        watch.observe(scope, { attributes: true, attributeFilter: ["data-ws-theme"] });
        return () => watch.disconnect();
    }, [ref]);
    return dark;
}
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const MINIMIZE = "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5";
function useDelayedFlag(active: boolean, delayMs = 300): boolean {
    const [shown, setShown] = useState(false);
    useEffect(() => {
        if (!active) {
            setShown(false);
            return;
        }
        const id = window.setTimeout(() => setShown(true), delayMs);
        return () => window.clearTimeout(id);
    }, [active, delayMs]);
    return active && shown;
}
export default function FocusMusicBody({ wkey }: BodyProps) {
    const [namespace] = useState(currentNamespace);
    return <FocusMusic key={`${namespace}:${wkey}`}/>;
}
function FocusMusic() {
    const widget = useWidget(), shown = widget?.active ?? true;
    const musicRoot = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const host = musicRoot.current?.closest<HTMLElement>(".widget-host");
        const panel = host?.closest<HTMLElement>(".tw-panel");
        const releaseHost = claimStyleFlag(host, "data-focus-music");
        const releasePanel = claimStyleFlag(panel, "data-focus-music");
        return () => { releaseHost(); releasePanel(); };
    }, []);
    const visible = widget?.visible ?? true;
    const sourceKey = STATION_KEY;
    const session = useStation(), live = session?.live ?? null;
    const prefs = useStationPrefs();
    const downloadId = useId();
    const playerOwner: DownloadOwner = `player:${downloadId}`;
    const ambienceOwner: DownloadOwner = `ambience:${downloadId}`;
    const request = useSoundDownload();
    const download = request && !request.owner.startsWith("affirmation:") ? request : null;
    const downloading = soundBusy(download);
    useEffect(() => {
        if (!visible || !shown) {
            cancelSoundDownload(playerOwner);
            cancelSoundDownload(ambienceOwner);
        }
        return () => { cancelSoundDownload(playerOwner); cancelSoundDownload(ambienceOwner); };
    }, [visible, shown, playerOwner, ambienceOwner]);
    const ambience = useAmbienceLevels(), ambienceCount = activeAmbienceCount(ambience);
    const picks = useStationWalls(), appearance = useAppearanceMedia();
    const pictures = appearance?.wallImages ?? NO_PICTURES;
    const [starting, setStarting] = useState(false), [error, setError] = useState<string | null>(null);
    const [stream, setStream] = useState<{
        dark: boolean;
    } | null>(null);
    const sessionRef = useRef(session);
    sessionRef.current = session;
    const prefsRef = useRef(prefs);
    prefsRef.current = prefs;
    useEffect(() => { void loadStationEngine().catch(() => { }); }, []);
    useEffect(() => stream ? coverWallpaper(true) : undefined, [stream]);
    const alive = useRef(true), stage = useRef<HTMLDivElement>(null), streamEl = useRef<HTMLDivElement>(null);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => session?.attach((notice: FocusNotice) => {
        if (alive.current)
            setError(notice.message);
    }), [session]);
    useEffect(() => {
        if (session)
            setStarting(false);
    }, [session]);
    useOwnPlayerOnScreen(session ? sourceKey : null, stage, true);
    const choice = download?.choice ?? live?.choice ?? prefs.choice, volume = live?.volume ?? prefs.volume;
    const state = downloading ? "loading" : live?.state ?? (starting ? "loading" : null), playing = state === "playing", loading = state === "loading";
    const showShimmer = useDelayedFlag(loading, 300);
    const song = live?.song ?? null;
    const genre: FocusGenreId = choice;
    const art = stationArt(genre, picks, pictures);
    const stageDark = useScopeDark(stage, typeof document !== "undefined" && document.querySelector(".tw")?.getAttribute("data-ws-theme") === "dark");
    const wallpaperSrc = visible && shown ? artPhoto(art, stageDark) : undefined;
    const artDownload = usePhotoDownload(wallpaperSrc);
    const artLoading = !!wallpaperSrc && (!artDownload || ["checking", "downloading", "preparing"].includes(artDownload.phase));
    const [hovered, setHovered] = useState(false), [touchAwake, setTouchAwake] = useState(false);
    const [stageFocused, setStageFocused] = useState(false);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [ambienceOpen, setAmbienceOpen] = useState(false);
    const [imagesOpen, setImagesOpen] = useState(false);
    const [volumeDragging, setVolumeDragging] = useState(false), [touchPicker, setTouchPicker] = useState(false);
    const timer = useRef(0), input = useRef("mouse"), mouseInside = useRef(false);
    const trigger = useRef<HTMLButtonElement>(null), picker = useRef<HTMLElement>(null);
    const ambienceTrigger = useRef<HTMLButtonElement>(null), ambienceSheet = useRef<HTMLElement>(null);
    const pickerId = useId(), ambienceId = useId();
    const restoreFocus = useRef(false), restoreAmbienceFocus = useRef(false), pointerRestored = useRef(false), dismissedOutside = useRef(false);
    const blurRangeOnClick = useRef(false);
    const volumePress = useRef<{
        id: number;
        type: string;
        element: HTMLInputElement;
        focused: boolean;
    } | null>(null);
    const sheetOpen = pickerOpen || ambienceOpen;
    const releasePointerFocus = useCallback(() => {
        if (pointerRestored.current && (document.activeElement === trigger.current || document.activeElement === ambienceTrigger.current)) {
            (document.activeElement as HTMLElement).blur();
        }
        pointerRestored.current = false;
    }, []);
    const rest = useCallback(() => {
        window.clearTimeout(timer.current);
        setTouchAwake(false);
    }, []);
    const wakeTouch = useCallback(() => {
        setTouchAwake(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
            releasePointerFocus();
            setTouchAwake(false);
        }, TOUCH_REVEAL_MS);
    }, [releasePointerFocus]);
    const hover = (inside: boolean) => {
        if (mouseInside.current === inside)
            return;
        mouseInside.current = inside;
        setHovered(inside);
    };
    useEffect(() => () => window.clearTimeout(timer.current), []);
    const closePicker = useCallback((byPointer = false, outsidePlayer = false) => {
        restoreFocus.current = true;
        pointerRestored.current = byPointer;
        dismissedOutside.current = outsidePlayer;
        setPickerOpen(false);
        if (byPointer && input.current !== "mouse" && !outsidePlayer)
            wakeTouch();
        else
            rest();
    }, [rest, wakeTouch]);
    const closeAmbience = useCallback((byPointer = false, outsidePlayer = false) => {
        restoreAmbienceFocus.current = true;
        pointerRestored.current = byPointer;
        dismissedOutside.current = outsidePlayer;
        setAmbienceOpen(false);
        if (byPointer && input.current !== "mouse" && !outsidePlayer)
            wakeTouch();
        else
            rest();
    }, [rest, wakeTouch]);
    useBack(pickerOpen && visible, () => {
        if (imagesOpen)
            showImages(false);
        else
            closePicker(input.current !== "keyboard");
    }, BACK_LAYER.options);
    useBack(ambienceOpen && visible, () => closeAmbience(input.current !== "keyboard"), BACK_LAYER.options);
    useLayoutEffect(() => {
        if (pickerOpen) {
            const selected = picker.current?.querySelector<HTMLButtonElement>('.fm-tile[aria-pressed="true"]');
            selected?.focus({ preventScroll: true });
            if (selected?.parentElement) {
                const grid = selected.parentElement;
                const tileBox = selected.getBoundingClientRect(), gridBox = grid.getBoundingClientRect();
                if (tileBox.top < gridBox.top)
                    grid.scrollTop += tileBox.top - gridBox.top;
                else if (tileBox.bottom > gridBox.bottom)
                    grid.scrollTop += Math.min(tileBox.top - gridBox.top, tileBox.bottom - gridBox.bottom);
            }
        }
        else if (restoreFocus.current) {
            restoreFocus.current = false;
            trigger.current?.focus({ preventScroll: true });
            if (pointerRestored.current && (dismissedOutside.current || (input.current === "mouse" && !mouseInside.current)))
                releasePointerFocus();
            dismissedOutside.current = false;
        }
    }, [pickerOpen, releasePointerFocus]);
    useLayoutEffect(() => {
        if (ambienceOpen) {
            if (input.current === "keyboard")
                ambienceSheet.current?.querySelector<HTMLElement>('[role="slider"]')?.focus({ preventScroll: true });
            else
                ambienceSheet.current?.focus({ preventScroll: true });
        }
        else if (restoreAmbienceFocus.current) {
            restoreAmbienceFocus.current = false;
            ambienceTrigger.current?.focus({ preventScroll: true });
            if (pointerRestored.current && (dismissedOutside.current || (input.current === "mouse" && !mouseInside.current)))
                releasePointerFocus();
            dismissedOutside.current = false;
        }
    }, [ambienceOpen, releasePointerFocus]);
    useEffect(() => {
        if (!visible || stream) {
            restoreFocus.current = false;
            restoreAmbienceFocus.current = false;
            releasePointerFocus();
            volumePress.current = null;
            blurRangeOnClick.current = false;
            mouseInside.current = false;
            setHovered(false);
            setVolumeDragging(false);
            setPickerOpen(false);
            setAmbienceOpen(false);
            rest();
        }
    }, [visible, stream, rest, releasePointerFocus]);
    useEffect(() => {
        if (!visible || stream)
            return;
        const outsideTouch = (event: PointerEvent) => {
            if (event.pointerType === "mouse" || !(event.target instanceof Node) || stage.current?.contains(event.target))
                return;
            mouseInside.current = false;
            setHovered(false);
            input.current = event.pointerType;
            rest();
            if (!sheetOpen) {
                const focused = document.activeElement;
                if (focused instanceof HTMLElement && stage.current?.contains(focused))
                    focused.blur();
                pointerRestored.current = false;
            }
        };
        document.addEventListener("pointerdown", outsideTouch, true);
        return () => document.removeEventListener("pointerdown", outsideTouch, true);
    }, [sheetOpen, visible, stream, rest]);
    useEffect(() => {
        if (!pickerOpen || !visible)
            return;
        const outside = (event: MouseEvent) => {
            if (event.target instanceof Node && !picker.current?.contains(event.target)) {
                if (event instanceof PointerEvent && event.pointerType)
                    input.current = event.pointerType;
                event.preventDefault();
                event.stopPropagation();
                closePicker(event.detail > 0, !stage.current?.contains(event.target));
            }
        };
        const containFocus = (event: FocusEvent) => {
            if (event.target instanceof Node && !picker.current?.contains(event.target)) {
                (picker.current?.querySelector<HTMLElement>('.fm-tile[aria-pressed="true"]') ?? picker.current?.querySelector<HTMLElement>("button"))?.focus({ preventScroll: true });
            }
        };
        document.addEventListener("click", outside, true);
        document.addEventListener("focusin", containFocus);
        return () => {
            document.removeEventListener("click", outside, true);
            document.removeEventListener("focusin", containFocus);
        };
    }, [pickerOpen, visible, closePicker]);
    useEffect(() => {
        if (!ambienceOpen || !visible)
            return;
        const outside = (event: MouseEvent) => {
            if (event.target instanceof Node && !ambienceSheet.current?.contains(event.target)) {
                if (event instanceof PointerEvent && event.pointerType)
                    input.current = event.pointerType;
                event.preventDefault();
                event.stopPropagation();
                closeAmbience(event.detail > 0, !stage.current?.contains(event.target));
            }
        };
        const containFocus = (event: FocusEvent) => {
            if (event.target instanceof Node && !ambienceSheet.current?.contains(event.target)) {
                ambienceSheet.current?.querySelector<HTMLElement>('[role="slider"], button')?.focus({ preventScroll: true });
            }
        };
        document.addEventListener("click", outside, true);
        document.addEventListener("focusin", containFocus);
        return () => {
            document.removeEventListener("click", outside, true);
            document.removeEventListener("focusin", containFocus);
        };
    }, [ambienceOpen, visible, closeAmbience]);
    function ambienceKeys(event: ReactKeyboardEvent<HTMLElement>) {
        event.stopPropagation();
        if (event.key === "Escape") {
            event.preventDefault();
            closeAmbience();
            return;
        }
        if (event.key !== "Tab")
            return;
        const items = ambienceSheet.current?.querySelectorAll<HTMLElement>('button:not(:disabled), [role="slider"]');
        if (!items?.length)
            return;
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        }
        else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }
    function changeAmbience(id: AmbienceId, value: number) {
        setAmbienceLevel(id, value, choice, ambienceOwner);
    }
    function showImages(open: boolean) {
        flushSync(() => setImagesOpen(open));
        picker.current?.querySelector<HTMLElement>(open ? ".fm-picker-back" : ".fm-wall-image")?.focus({ preventScroll: true });
    }
    function uploadPicture(file: File | undefined) {
        if (!file || !appearance)
            return;
        const station = choice;
        void appearance.uploadImage(file).then(id => {
            if (id)
                setStationWall(station, `img:${id}`);
        });
    }
    function removePicture(id: string) {
        appearance?.onRemoveImage(id);
        for (const [station, wall] of Object.entries(stationWalls()))
            if (wall === `img:${id}`)
                setStationWall(station as FocusGenreId, null);
    }
    function pickerKeys(event: ReactKeyboardEvent<HTMLElement>) {
        event.stopPropagation();
        if (event.key === "Escape") {
            event.preventDefault();
            if (imagesOpen)
                showImages(false);
            else
                closePicker();
            return;
        }
        if (event.key !== "Tab")
            return;
        const buttons = picker.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
        if (!buttons?.length)
            return;
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        }
        else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }
    useEffect(() => {
        const finish = (event?: PointerEvent) => {
            const press = volumePress.current;
            if (!press || (event && press.id !== event.pointerId))
                return;
            volumePress.current = null;
            setVolumeDragging(false);
            if (!press.focused && document.activeElement === press.element)
                press.element.blur();
            if (press.type === "mouse") {
                const hit = event && document.elementFromPoint(event.clientX, event.clientY);
                mouseInside.current = !!hit && !!stage.current?.contains(hit);
                setHovered(mouseInside.current);
                if (!mouseInside.current)
                    releasePointerFocus();
            }
            else
                wakeTouch();
        };
        const cancel = () => finish();
        window.addEventListener("pointerup", finish, true);
        window.addEventListener("pointercancel", finish, true);
        window.addEventListener("blur", cancel);
        return () => {
            window.removeEventListener("pointerup", finish, true);
            window.removeEventListener("pointercancel", finish, true);
            window.removeEventListener("blur", cancel);
        };
    }, [releasePointerFocus, wakeTouch]);
    function start(next: FocusChoice) {
        setError(null);
        setStarting(true);
        const begun = playStation(next, { owner: playerOwner });
        const waitingForPack = soundDownload()?.owner === playerOwner;
        if (waitingForPack)
            setStarting(false);
        void begun.then(made => {
            if (made || !alive.current)
                return;
            setStarting(false);
            if (!waitingForPack && !soundDownload() && !currentPlayback())
                setError("Sound couldn’t start in this browser. Tap Play to try again.");
        }, () => {
            if (alive.current)
                setStarting(false);
        });
        return begun;
    }
    function toggle() {
        if (downloading) {
            stopSoundDownload();
            setStarting(false);
            return;
        }
        if (download) {
            retrySoundDownload();
            return;
        }
        if (!session) {
            if (!starting)
                start(prefs.choice);
            return;
        }
        if (session.live.state === "paused")
            void playStation(session.live.choice, { owner: playerOwner });
        else if (session.live.state === "playing")
            pauseStation();
    }
    function pick(next: FocusChoice) {
        void start(next);
    }
    function changeVolume(next: number) { setStationVolume(next); }
    function openStream() {
        const scope = stage.current?.closest("[data-ws-theme]");
        const dark = scope ? scope.getAttribute("data-ws-theme") === "dark" : stage.current ? getComputedStyle(stage.current).getPropertyValue("--ws-scope-dark").trim() === "1" : true;
        flushSync(() => setStream({ dark }));
        const el = streamEl.current as (HTMLDivElement & {
            webkitRequestFullscreen?: () => void;
        }) | null;
        if (!el)
            return;
        try {
            if (el.requestFullscreen)
                void el.requestFullscreen({ navigationUI: "hide" }).catch(() => { });
            else
                el.webkitRequestFullscreen?.();
        }
        catch { }
    }
    const closeStream = useCallback(() => setStream(null), []);
    usePanelCommand("playback", {
        describe: () => ({ fingerprint: panelInputFingerprint([prefsRef.current.choice]), count: 1, files: [] }),
        execute: async (command, ctx) => {
            const action = command.arguments.action, now = sessionRef.current ?? liveStation();
            if (action === "seek")
                return { applied: false, execution: "needs_input", text: "Background music has no seeking. Each station plays new songs without end." };
            if (action === "pause") {
                if (soundDownload()) {
                    cancelSoundDownload();
                    return { applied: true, text: "Background music paused." };
                }
                if (!now)
                    return { applied: false, execution: "needs_input", text: "Background music is not playing." };
                if (now.live.state === "paused")
                    return { applied: true, text: "Background music is already paused." };
                await now.pause();
                return { applied: true, text: "Background music paused." };
            }
            if (now?.live.state === "playing")
                return { applied: true, text: `Background music is already playing the ${nameOf(now.live.song?.genre ?? now.live.choice)} station.` };
            const fresh = !now;
            if (now)
                await playStation(now.live.choice, { owner: playerOwner });
            else
                await start(prefsRef.current.choice);
            const packFailure = soundDownload();
            if (packFailure?.phase === "offline")
                return { applied: false, execution: "needs_input", text: "Internet connection is required to download this sound." };
            if (packFailure?.phase === "failed")
                return { applied: false, execution: "failed", text: "Couldn't download the sound. Try again." };
            for (let i = 0; i < 30; i++) {
                if (!ctx.current())
                    return { applied: false, execution: "failed", text: "Your account or Space changed." };
                const made = liveStation();
                if (made?.live.state === "playing")
                    return { applied: true, text: `Background music is playing the ${nameOf(made.live.song?.genre ?? made.live.choice)} station.` };
                if (!made && i > 2)
                    break;
                await wait(100);
            }
            if (fresh && liveStation()?.live.state !== "playing")
                stopStation();
            return { applied: false, execution: "failed", text: "The browser blocked sound. Tap Play in Background music." };
        },
    });
    const title = song?.title ?? nameOf(choice);
    const detail = !download && !song && loading ? "Composing the first song…" : null;
    return <div ref={musicRoot} className="stu fm-root" data-bar-scroll={isPublicView() ? undefined : "safe"} data-window-grip="">
    <div className="fm-stage" ref={stage} data-state={state ?? "idle"} data-hovered={hovered || undefined} data-touch-awake={touchAwake || undefined} data-picker={sheetOpen || undefined} data-volume-drag={volumeDragging || undefined} data-error={!!error || !!download || undefined} style={lookVars(genre)} onPointerEnter={event => {
            if (event.pointerType === "mouse") {
                hover(true);
                rest();
            }
        }} onPointerMove={event => {
            if (event.pointerType === "mouse" && !mouseInside.current) {
                hover(true);
                rest();
            }
        }} onPointerLeave={event => {
            if (event.pointerType === "mouse") {
                hover(false);
                rest();
                releasePointerFocus();
            }
        }} onPointerDownCapture={event => {
            input.current = event.pointerType;
            keepKeyboard.onPointerDown(event);
            if (event.pointerType !== "mouse") {
                const alreadyAwake = touchAwake || mouseInside.current;
                hover(false);
                if (alreadyAwake)
                    wakeTouch();
            }
        }} onPointerUp={event => {
            if (event.pointerType !== "mouse" && touchAwake)
                wakeTouch();
        }} onPointerCancel={event => {
            if (event.pointerType !== "mouse" && touchAwake)
                wakeTouch();
        }} onMouseDownCapture={event => {
            if (sheetOpen || !(event.target instanceof Element) || event.target.closest("input"))
                return;
            if (event.target.closest("button"))
                event.preventDefault();
            else
                keepKeyboard.onMouseDown(event);
        }} onKeyDownCapture={() => { input.current = "keyboard"; pointerRestored.current = false; blurRangeOnClick.current = false; rest(); }} onFocusCapture={() => setStageFocused(true)} onBlurCapture={event => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
                setStageFocused(false);
                if (!sheetOpen) {
                    pointerRestored.current = false;
                    rest();
                }
            }
        }} onClick={event => {
            if (sheetOpen || !(event.target instanceof Element))
                return;
            if (event.target.closest("button, input, .fm-volume, .fm-notice")) {
                if (event.detail > 0 && input.current !== "mouse" && input.current !== "keyboard") {
                    const focused = document.activeElement;
                    if (focused instanceof HTMLButtonElement && stage.current?.contains(focused) && !pointerRestored.current)
                        focused.blur();
                    wakeTouch();
                }
                return;
            }
            if (event.detail === 0 || input.current === "keyboard")
                return;
            if (input.current === "mouse")
                return;
            const focused = document.activeElement;
            const hadFocus = focused instanceof HTMLElement && stage.current?.contains(focused);
            if (focused instanceof HTMLElement && hadFocus)
                focused.blur();
            pointerRestored.current = false;
            if (touchAwake || hadFocus)
                rest();
            else
                wakeTouch();
        }}>
      {visible && !stream && <Art art={art} dark={stageDark} shown={shown} source={sessionRef}/>}
      {showShimmer && <div className="fm-shimmer" aria-hidden="true"/>}
      <div className="fm-chrome" inert={sheetOpen}>
        <div className="fm-top">
          <button ref={trigger} type="button" className="fm-reveal fm-glass fm-station" aria-label={`Station: ${nameOf(choice)}`} aria-haspopup="dialog" aria-expanded={pickerOpen} aria-controls={pickerOpen ? pickerId : undefined} onClick={event => {
            pointerRestored.current = false;
            if (event.detail === 0)
                input.current = "keyboard";
            setTouchPicker(event.detail > 0 && input.current !== "mouse");
            setImagesOpen(false);
            setAmbienceOpen(false);
            setPickerOpen(true);
        }}><span>{nameOf(choice)}</span><SkIcon d={SK.down}/></button>
          <button ref={ambienceTrigger} type="button" className="fm-reveal fm-glass fm-ambience-btn" data-active={ambienceCount > 0 || undefined} aria-label={ambienceCount > 0 ? `Ambience (${ambienceCount} active)` : "Ambience"} title="Ambience filters" aria-haspopup="dialog" aria-expanded={ambienceOpen} aria-controls={ambienceOpen ? ambienceId : undefined} onClick={event => {
            pointerRestored.current = false;
            if (event.detail === 0)
                input.current = "keyboard";
            setTouchPicker(event.detail > 0 && input.current !== "mouse");
            setPickerOpen(false);
            setAmbienceOpen(true);
        }}><SkIcon d={SLIDERS}/><span className="fm-ambience-label">Ambience</span>{ambienceCount > 0 && <span className="fm-ambience-badge" aria-hidden="true">{ambienceCount}</span>}</button>
          
          <div className="fm-volume fm-reveal" data-window-grip="off">
            <IconBtn icon={volume > 0 ? SK.sound : MUTED_SPEAKER} label={volume > 0 ? "Mute" : "Unmute"} pressed={volume === 0} round className="fm-mute" onClick={() => changeVolume(volume > 0 ? 0 : UNMUTED)}/>
            <Slider bare label="Volume" min={0} max={1} step={.01} value={volume} onChange={changeVolume} inputProps={{
            onPointerDown: event => {
                const focused = document.activeElement === event.currentTarget;
                blurRangeOnClick.current = !focused;
                volumePress.current = { id: event.pointerId, type: event.pointerType, element: event.currentTarget, focused };
                setVolumeDragging(true);
                if (event.pointerType !== "mouse")
                    wakeTouch();
            },
            onClick: event => {
                if (event.detail > 0 && blurRangeOnClick.current)
                    event.currentTarget.blur();
                blurRangeOnClick.current = false;
            },
        }}/>
          </div>
          <button type="button" className="fm-reveal fm-full" aria-label="Full screen" title="Full screen" onClick={openStream}><SkIcon d={SK.fit}/></button>
        </div>
        {error && <div className="fm-notice" data-window-grip="off"><Notice tone="error" onDismiss={() => setError(null)}>{error}</Notice></div>}
        <div className="fm-transport">
          
          {song && live && (hovered || touchAwake || volumeDragging || sheetOpen || stageFocused || loading || !!error)
            && <Progress key={`${song.seed}:${live.state}`} elapsed={live.elapsed} length={live.length} paused={live.state !== "playing"}/>}
          <div className="fm-caption" aria-live="polite">
            <h2>{title}</h2>
            {detail && <p>{detail}</p>}
          </div>
          {!ambienceOpen && !pickerOpen && <SoundDownloadStatus state={download}/>}
          {!ambienceOpen && !pickerOpen && <WallpaperDownloadStatus src={wallpaperSrc}/>}
          <div className="fm-buttons">
            <IconBtn icon={SK.skipBack} label="Previous song" className="fm-reveal fm-glass fm-skip" round disabled={!session || loading} onClick={() => void session?.previous()}/>
            <IconBtn icon={SK.skipFwd} label="Next song" className="fm-reveal fm-glass fm-skip" round disabled={!session || loading} onClick={() => void session?.next()}/>
            <button type="button" className="fm-play" aria-label={downloading ? "Stop downloading sounds" : download ? "Try again" : playing ? "Pause" : "Play"} title={downloading ? "Stop downloading sounds" : playing ? "Pause" : "Play"} aria-busy={downloading || undefined} data-loading={loading && !download || undefined} onClick={toggle}>
              {download && downloading ? <SoundDownloadRing state={download}/> : <SkIcon d={playing ? SK.pause : SK.play}/>}
            </button>
          </div>
        </div>
      </div>
      {pickerOpen && visible && <div className="fm-picker-mask" data-window-grip="off" data-touch={touchPicker || undefined}>
        <section id={pickerId} className="fm-picker" ref={picker} role="dialog" aria-modal="true" aria-label={imagesOpen ? "Wallpaper images" : "Stations"} onKeyDown={pickerKeys}>
          {imagesOpen ? <>
            <header className="fm-picker-head">
              <button type="button" className="fm-picker-back" aria-label="Back" title="Back" onClick={() => showImages(false)}><SkIcon d={SK.left}/></button>
              <h3>Wallpaper images</h3>
              <span className="fm-images-count">{pictures.length} / {IMAGE_LIMIT}</span>
            </header>
            <div className="fm-images">
              <div className="set-imgpop-grid">
                {[...DEFAULT_WALL_IMAGES.map(made => ({ id: made.id, url: thumbOf(defaultWallImage(made.id, stageDark)!.src), name: made.name, own: false })),
                    ...pictures.map(made => ({ id: made.id, url: made.url, name: made.name, own: true }))].map(image => {
                    const on = art.wall === `img:${image.id}`;
                    return <div key={image.id} className={`set-imgtile${on ? " on" : ""}`}>
                    <button type="button" className="set-imgtile-pick" title={image.name} aria-label={image.name} aria-pressed={on} aria-busy={on && artLoading} onClick={() => setStationWall(choice, `img:${image.id}`)} style={{ backgroundImage: `url("${image.url}")` }}>
                      <PhotoLoader src={image.url}/>
                    </button>
                    {image.own && <button type="button" className="set-imgtile-del" title={`Delete ${image.name}`} aria-label={`Delete ${image.name}`} onClick={() => removePicture(image.id)}>✕</button>}
                    <span className="set-imgtile-name">{image.name}</span>
                  </div>;
                })}
                {appearance && pictures.length < IMAGE_LIMIT && <label className="set-imgtile set-imgtile-add" title="Upload image">
                  <input type="file" accept="image/*" onChange={event => { uploadPicture(event.target.files?.[0]); event.target.value = ""; }}/>
                  <SkIcon d={PLUS}/>
                  <span>Upload</span>
                </label>}
              </div>
              {appearance?.wallError && <small className="fm-images-error">{appearance.wallError}</small>}
              <p className="fm-images-hint">Silk follows your light or dark mode. Uploads stay in this browser and show in Appearance too.</p>
            </div>
            <WallpaperDownloadStatus src={wallpaperSrc}/>
          </> : <>
          <header className="fm-picker-head">
            <h3>Stations</h3>
            <button type="button" className="fm-picker-close" onClick={event => closePicker(event.detail > 0)}>Close</button>
          </header>
          <div className="fm-station-group">
          <ScrollRow contentClassName="fm-stations" selectedKey={choice} role="group" aria-label="Stations">
            {FOCUS_GENRES.map(tile => {
                    const selected = tile.id === choice, now = selected && !!live;
                    return <button key={tile.id} type="button" className="fm-tile" data-genre={tile.id} aria-pressed={selected} title={`${tile.name} · ${tile.line}`} aria-label={download?.choice === tile.id && downloading ? `Stop downloading ${tile.name}` : now && live?.state === "playing" ? `Pause ${tile.name}` : `Play ${tile.name}`} aria-busy={download?.choice === tile.id && downloading || undefined} data-live={now || undefined} data-paused={now && live?.state !== "playing" || undefined} onClick={event => {
                            if (download?.choice === tile.id && downloading) {
                                stopSoundDownload();
                                return;
                            }
                            if (now && live?.state === "playing")
                                pauseStation();
                            else
                                pick(tile.id);
                            if (!soundDownload())
                                closePicker(event.detail > 0);
                        }}>
                <span className="fm-swatch fm-swatch-icon" aria-hidden="true">
                  <SkIcon d={tile.icon}/>
                  {now && <span className="fm-eq"><i /><i /><i /></span>}
                  {download?.choice === tile.id && downloading ? <span className="fm-check"><SoundDownloadRing state={download}/></span> : selected && <span className="fm-check"><SkIcon d={SK.check}/></span>}
                </span>
                <span className="fm-tile-text"><b>{tile.name}</b></span>
              </button>;
                })}
          </ScrollRow>
          <SoundDownloadStatus state={download?.owner.startsWith("ambience:") ? null : download}/>
          </div>
          
          <div className="fm-walls">
            <h4>{nameOf(choice)} wallpaper</h4>
            <ScrollRow className="fm-wallrow" contentClassName="fm-wallstrip" selectedKey={art.wall} role="group" aria-label={`${nameOf(choice)} wallpaper`}>
              {(() => {
                    const src = undefined;
                    const picture = src ? (defaultWallImage(art.wall.slice(4), stageDark) ? thumbOf(src) : src) : null;
                    return <button type="button" className={`set-sw fm-wall-image${picture ? " on" : ""}`} aria-pressed={!!picture} title="Image" aria-busy={!!picture && artLoading} onClick={() => showImages(true)}>
                  <span className="set-swart" data-w="custom" aria-hidden="true" style={{ backgroundImage: picture ? `url("${picture}")` : "none" }}>
                    {!picture && <SkIcon d={SK.image}/>}
                    <WIcon d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" className="set-swedit"/>
                    <PhotoLoader src={picture || undefined}/>
                  </span>
                  <span className="set-swname">Image</span>
                </button>;
                })()}
              {wallChoices(choice).map((wall, index) => {
                    const on = art.wall === wall;
                    return <button key={wall} type="button" className={`set-sw${on ? " on" : ""}`} aria-pressed={on} aria-busy={on && artLoading} title={index === 0 ? `${wallName(wall)} (default)` : wallName(wall)} onClick={() => setStationWall(choice, wall)}>
                  <span className="set-swart" data-w={wall} aria-hidden="true">
                    <PhotoLoader src={wallPhoto(wall as Wallpaper, stageDark) ? thumbOf(wallPhoto(wall as Wallpaper, stageDark)!) : undefined}/>
                  </span>
                  <span className="set-swname">{wallName(wall)}</span>
                </button>;
                })}
            </ScrollRow>
            <WallpaperDownloadStatus src={wallpaperSrc}/>
          </div>
          </>}
        </section>
      </div>}
      {ambienceOpen && <div className="fm-picker-mask fm-amb-mask" data-window-grip="off" data-touch={touchPicker || undefined}>
        <section id={ambienceId} className="fm-picker fm-amb-sheet" ref={ambienceSheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Ambience" onKeyDown={ambienceKeys}>
          <header className="fm-picker-head fm-amb-head">
            <h3 className="fm-amb-title">Ambience</h3>
            <div className="fm-amb-actions">
              {ambienceCount > 0 && <button type="button" className="fm-picker-close fm-amb-reset" onClick={() => resetAmbience(ambienceOwner)}>Reset</button>}
              <button type="button" className="fm-picker-close" onClick={event => closeAmbience(event.detail > 0)}>Close</button>
            </div>
          </header>
          <div className="fm-amb-body">
            <SoundDownloadStatus state={download} indicator/>
            <div className="fm-amb-grid" role="group" aria-label="Ambience sound filters">
              {AMBIENCE_FILTERS.map(filter => (<AmbienceCapsule key={filter.id} label={filter.name} value={ambience[filter.id] ?? 0} onChange={v => changeAmbience(filter.id, v)}/>))}
            </div>
          </div>
        </section>
      </div>}
    </div>
    {stream && createPortal(<StreamView host={streamEl} genre={genre} art={art} dark={stream.dark} source={sessionRef} themeFrom={stage} onClose={closeStream}/>, document.body)}
  </div>;
}
function StreamView({ host, genre, art, dark, source, themeFrom, onClose }: {
    host: RefObject<HTMLDivElement | null>;
    genre: FocusGenreId;
    art: StationArt;
    dark: boolean;
    source: RefObject<{
        levels(): FocusLevels;
    } | null>;
    themeFrom: RefObject<Element | null>;
    onClose: () => void;
}) {
    const [awake, setAwake] = useState(false);
    const timer = useRef(0);
    const wake = (ms: number) => {
        setAwake(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setAwake(false), ms);
    };
    useEffect(() => () => window.clearTimeout(timer.current), []);
    useEffect(() => {
        const el = host.current, doc = document as Document & {
            webkitFullscreenElement?: Element | null;
            webkitExitFullscreen?: () => void;
        };
        const fullEl = () => doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
        let wasFull = fullEl() === el;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                onClose();
            }
        };
        const onFull = () => {
            if (fullEl() === el)
                wasFull = true;
            else if (wasFull)
                onClose();
        };
        window.addEventListener("keydown", onKey, true);
        document.addEventListener("fullscreenchange", onFull);
        document.addEventListener("webkitfullscreenchange", onFull);
        let lock: {
            release(): Promise<void>;
        } | null = null, gone = false;
        const hold = () => {
            const api = (navigator as Navigator & {
                wakeLock?: {
                    request(type: "screen"): Promise<{
                        release(): Promise<void>;
                    }>;
                };
            }).wakeLock;
            if (!api || document.visibilityState !== "visible")
                return;
            api.request("screen").then(made => {
                if (gone)
                    void made.release().catch(() => { });
                else
                    lock = made;
            }, () => { });
        };
        hold();
        document.addEventListener("visibilitychange", hold);
        el?.focus({ preventScroll: true });
        return () => {
            gone = true;
            window.removeEventListener("keydown", onKey, true);
            document.removeEventListener("fullscreenchange", onFull);
            document.removeEventListener("webkitfullscreenchange", onFull);
            document.removeEventListener("visibilitychange", hold);
            void lock?.release().catch(() => { });
            if (el && fullEl() === el) {
                try {
                    if (doc.exitFullscreen)
                        void doc.exitFullscreen().catch(() => { });
                    else
                        doc.webkitExitFullscreen?.();
                }
                catch { }
            }
        };
    }, [host, onClose]);
    const look = FOCUS_LOOKS[genre];
    return <div ref={host} className="fm-stream" data-ws-theme={dark ? "dark" : "light"} tabIndex={-1} role="dialog" aria-label="Background music, full screen" data-awake={awake || undefined} style={{ background: (dark ? look.dark : look.light).sky[1] }} onPointerMove={event => {
            if (event.pointerType === "mouse")
                wake(1500);
        }} onPointerDown={event => wake(event.pointerType === "mouse" ? 1500 : 3000)}>
    <Art art={art} dark={dark} mode="stream" source={source} themeFrom={themeFrom}/>
    <button type="button" className="fm-min" aria-label="Minimize" title="Minimize" tabIndex={awake ? 0 : -1} onClick={onClose}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={MINIMIZE}/></svg>
    </button>
  </div>;
}
function Art({ art, dark, mode = "stage", shown = true, source = null, themeFrom }: {
    art: StationArt;
    dark: boolean;
    mode?: "stage" | "stream";
    shown?: boolean;
    source?: RefObject<{
        levels(): FocusLevels;
    } | null> | null;
    themeFrom?: RefObject<Element | null>;
}) {
    const wantedSrc = artPhoto(art, dark);
    const state = usePhotoDownload(shown ? wantedSrc : undefined);
    const painted = usePreparedWallpaper(art.wall as Wallpaper, shown ? wantedSrc : undefined);
    const wall = painted.wall, src = painted.src;
    const busy = Boolean(wantedSrc && (!state || ["checking", "downloading", "preparing"].includes(state.phase)));
    const showSpinner = useDelayedFlag(busy, 300);
    const spinner = showSpinner ? <span className="fm-art-wait" aria-hidden="true"><span className="set-spin"/></span> : null;
    ;
    const scene = focusSceneOfWall(wall);
    if (scene)
        return <><span className="fm-live" data-mode={mode} aria-hidden="true" style={src ? { [`--ws-wall-${wall}`]: `url("${src}")` } as CSSProperties : undefined}>
    <FocusVisual scene={scene} mode={mode} shown={shown} source={source} themeFrom={themeFrom}/>
  </span>{spinner}</>;
    const Field = isLiveWall(wall) ? LIVE_ART[wall] : null;
    if (!Field && !src)
        return spinner;
    return <><span className="fm-live" data-art={wall} data-mode={mode} aria-hidden="true" style={src ? { [`--ws-wall-${wall}`]: `url("${src}")` } as CSSProperties : undefined}>
    {Field && shown && <Suspense fallback={null}><Field key={`${wall}:${src ?? ""}`} art/></Suspense>}
    {!Field && shown && isSceneWall(wall) && <Suspense fallback={null}><SceneArt key={`${wall}:${src ?? ""}`} wall={wall} art/></Suspense>}
  </span>{spinner}</>;
}
function Progress({ elapsed, length, paused }: {
    elapsed: number;
    length: number;
    paused: boolean;
}) {
    const [from] = useState(() => Math.max(0, Math.min(elapsed, length)));
    const span = Math.max(1, length);
    return <div className="fm-progress fm-reveal" aria-hidden="true">
    <i style={{ animationDuration: `${span}s`, animationDelay: `${-from}s`, animationPlayState: paused ? "paused" : "running" }}/>
  </div>;
}
function AmbienceCapsule({ label, value, onChange }: {
    label: string;
    value: number;
    onChange: (next: number) => void;
}) {
    const trackRef = useRef<HTMLDivElement>(null);
    const dragging = useRef<number | null>(null);
    const [active, setActive] = useState(false);
    const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
    const levelFromY = (clientY: number) => {
        const rect = trackRef.current?.getBoundingClientRect();
        if (!rect || rect.height <= 0)
            return value;
        const raw = 1 - (clientY - rect.top) / rect.height;
        return raw <= 0.03 ? 0 : Math.min(1, Math.round(raw * 100) / 100);
    };
    return <div className="fm-cap" data-on={pct > 0 || undefined} data-drag={active || undefined}>
    <div ref={trackRef} className="fm-cap-track" role="slider" tabIndex={0} aria-orientation="vertical" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={pct ? `${pct}%` : "Off"} title={`${label}: ${pct}%`} onPointerDown={event => {
            if (event.button > 0)
                return;
            event.preventDefault();
            keepKeyboard.onPointerDown(event);
            dragging.current = event.pointerId;
            setActive(true);
            try {
                event.currentTarget.setPointerCapture(event.pointerId);
            }
            catch { }
            onChange(levelFromY(event.clientY));
        }} onPointerMove={event => {
            if (dragging.current !== event.pointerId)
                return;
            event.preventDefault();
            onChange(levelFromY(event.clientY));
        }} onPointerUp={event => {
            if (dragging.current !== event.pointerId)
                return;
            dragging.current = null;
            setActive(false);
            try {
                event.currentTarget.releasePointerCapture(event.pointerId);
            }
            catch { }
        }} onPointerCancel={event => {
            if (dragging.current !== event.pointerId)
                return;
            dragging.current = null;
            setActive(false);
        }} onKeyDown={event => {
            let next: number | null = null;
            if (event.key === "ArrowUp" || event.key === "ArrowRight")
                next = Math.min(1, value + 0.05);
            else if (event.key === "ArrowDown" || event.key === "ArrowLeft")
                next = Math.max(0, value - 0.05);
            else if (event.key === "PageUp")
                next = Math.min(1, value + 0.15);
            else if (event.key === "PageDown")
                next = Math.max(0, value - 0.15);
            else if (event.key === "Home")
                next = 0;
            else if (event.key === "End")
                next = 1;
            if (next === null)
                return;
            event.preventDefault();
            onChange(next <= 0.02 ? 0 : Math.round(next * 100) / 100);
        }}>
      <span className="fm-cap-fill" style={{ height: `${pct}%` }} aria-hidden="true"/>
    </div>
    <span className="fm-cap-label" aria-hidden="true">{label}</span>
  </div>;
}

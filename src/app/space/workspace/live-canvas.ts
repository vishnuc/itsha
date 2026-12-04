"use client";
import { onWallpaperCover, wallpaperCovered, foregroundWallpaperCovered, onWallpaperPreview, wallpaperPreviewOwns, watchSharpWallpaper } from "./wallpaper-cover.ts";
import { NAVBAR_MOTION_END, NAVBAR_MOTION_START, BOARD_MOTION_DRAINED, navbarFlightPending, boardSettling, boardMotionWorkPending, navbarMotionRoot, afterBoardMotion } from "./board-motion.ts";
import type { FocusLevels } from "./audio/focus-music/contract.ts";
import { SceneClock } from "./scene-fields/clock.ts";
import { fitCanvasBacking, type LiveScene } from "./scene-fields/runtime.ts";
import { openThreadedScene, type ThreadSceneId, type ThreadedScene } from "./scene-fields/worker-client.ts";
export { clamp01, lerp, seededRandom, smoothstep, fitCanvasBacking, type LiveScene } from "./scene-fields/runtime.ts";
export const DPR_CAP = 2;
export const BACKING_PIXEL_BUDGET = 4000000;
const DEFAULT_FPS = 60;
const clock = new SceneClock();
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
    const loadHook = () => import("./scene-fields/dev-hook.ts");
    (window as unknown as {
        __itshaSceneHook?: unknown;
    }).__itshaSceneHook = {
        render: (opts: import("./scene-fields/dev-hook.ts").DevSceneRenderOptions) => loadHook().then(m => m.renderSceneAt(opts)),
        renderSequence: (opts: import("./scene-fields/dev-hook.ts").DevSceneSequenceOptions) => loadHook().then(m => m.renderSceneSequence(opts)),
        diff: (a: Uint8ClampedArray | HTMLCanvasElement, b: Uint8ClampedArray | HTMLCanvasElement) => loadHook().then(m => m.diffFrameBuffers(a, b)),
        compareFallback: (opts: import("./scene-fields/dev-hook.ts").DevSceneRenderOptions) => loadHook().then(m => m.compareSceneFallback(opts)),
    };
}
type LiveLoop = (now: number) => void;
export function addLiveLoop(loop: LiveLoop, _resetClock: () => void = () => { }, rate: (now: number) => number = () => 30): () => void {
    return clock.add(() => Math.min(30, rate(performance.now())), (_dt, now) => loop(now));
}
export function addWallpaperLoop(canvas: HTMLCanvasElement, rate: (now: number) => number, draw: (dt: number) => void): () => void {
    return clock.add(() => Math.min(30, rate(performance.now())), dt => {
        try {
            draw(dt);
        }
        catch {
            canvas.dispatchEvent(new Event("live-scene-failed"));
            throw new Error("Wallpaper draw failed");
        }
    });
}
let fitSignalsInstalled = false;
function backingFitPending() {
    return boardMotionWorkPending() || !!document.body?.matches(".tw-dragging,.tw-resizing,.workspace-space-dragging");
}
function syncArtworkFits() {
    if (document.hidden || backingFitPending()) {
        if (artworkWakePending)
            cancelArtworkWake();
    }
    else
        scheduleArtworkFit();
}
function installFitSignals() {
    if (fitSignalsInstalled)
        return;
    fitSignalsInstalled = true;
    document.addEventListener(NAVBAR_MOTION_START, syncArtworkFits, true);
    document.addEventListener(NAVBAR_MOTION_END, syncArtworkFits, true);
    document.addEventListener(BOARD_MOTION_DRAINED, syncArtworkFits, true);
    document.addEventListener("visibilitychange", syncArtworkFits);
    if (document.body)
        new MutationObserver(syncArtworkFits).observe(document.body, { attributes: true, attributeFilter: ["class"] });
}
type ArtworkFit = {
    work: () => void;
};
const artworkFits = new Set<ArtworkFit>();
let cancelArtworkWake = () => { };
let artworkWakePending = false;
function scheduleArtworkFit() {
    if (document.hidden || backingFitPending() || artworkWakePending || !artworkFits.size)
        return;
    artworkWakePending = true;
    const frame = requestAnimationFrame(() => {
        const run = () => {
            artworkWakePending = false;
            cancelArtworkWake = () => { };
            if (document.hidden || backingFitPending())
                return;
            const job = artworkFits.values().next().value;
            if (!job)
                return;
            artworkFits.delete(job);
            try {
                job.work();
            }
            finally {
                scheduleArtworkFit();
            }
        };
        if (typeof window.requestIdleCallback === "function") {
            const id = window.requestIdleCallback(run, { timeout: 250 });
            cancelArtworkWake = () => { window.cancelIdleCallback(id); artworkWakePending = false; };
        }
        else {
            const id = window.setTimeout(run, 32);
            cancelArtworkWake = () => { clearTimeout(id); artworkWakePending = false; };
        }
    });
    cancelArtworkWake = () => { cancelAnimationFrame(frame); artworkWakePending = false; };
}
export function afterArtworkMotion(root: HTMLElement | null, work: () => void): () => void {
    installFitSignals();
    const job: ArtworkFit = { work };
    const cancelBoard = afterBoardMotion(root, () => {
        artworkFits.add(job);
        scheduleArtworkFit();
    }, 5, false);
    return () => {
        cancelBoard();
        artworkFits.delete(job);
        if (!artworkFits.size && artworkWakePending)
            cancelArtworkWake();
    };
}
type SceneLevelSource = {
    read(): FocusLevels;
    playing(): boolean;
    subscribe(change: () => void): () => void;
};
type LevelFeed = {
    listeners: Set<(levels: FocusLevels) => void>;
    timer: number;
    off: () => void;
    current: FocusLevels;
};
const silence: FocusLevels = { level: 0, low: 0, mid: 0, high: 0, beat: 0, onset: 0 };
const levelFeeds = new WeakMap<SceneLevelSource, LevelFeed>();
function subscribeSceneLevels(source: SceneLevelSource, listener: (levels: FocusLevels) => void) {
    let feed = levelFeeds.get(source);
    if (!feed) {
        const entry: LevelFeed = { listeners: new Set(), timer: 0, off: () => { }, current: silence };
        const publish = (levels: FocusLevels) => {
            entry.current = levels;
            for (const receive of entry.listeners)
                receive(levels);
        };
        const sample = () => {
            try {
                publish(source.read());
            }
            catch {
                publish(silence);
            }
        };
        const sync = () => {
            if (source.playing()) {
                if (!entry.timer) {
                    sample();
                    entry.timer = window.setInterval(sample, 50);
                }
            }
            else if (entry.timer) {
                window.clearInterval(entry.timer);
                entry.timer = 0;
                publish(silence);
            }
        };
        levelFeeds.set(source, entry);
        entry.off = source.subscribe(sync);
        sync();
        feed = entry;
    }
    const entry = feed;
    entry.listeners.add(listener);
    listener(entry.current);
    return () => {
        entry.listeners.delete(listener);
        if (!entry.listeners.size) {
            window.clearInterval(entry.timer);
            entry.off();
            levelFeeds.delete(source);
        }
    };
}
export type LiveCanvasOptions = {
    wallpaper?: boolean;
    dprCap?: number;
    workerScene?: ThreadSceneId;
    loadBuild?: () => Promise<(context: CanvasRenderingContext2D) => LiveScene>;
    photoSource?: (src: string) => string | undefined;
    staticBackdrop?: HTMLCanvasElement;
    levelSource?: SceneLevelSource;
};
export function mountLiveCanvas(canvas: HTMLCanvasElement, build: ((context: CanvasRenderingContext2D) => LiveScene) | null, options: LiveCanvasOptions = {}): () => void {
    let threaded: ThreadedScene | null = null;
    let unmount: () => void = () => { };
    let closed = false, triedSnow2d = false;
    const mountLocal = (builder: (context: CanvasRenderingContext2D) => LiveScene) => {
        let context: CanvasRenderingContext2D | null = null;
        try {
            context = canvas.getContext("2d", { alpha: true, colorSpace: "srgb" });
        }
        catch { }
        if (!context) {
            canvas.width = canvas.height = 0;
            canvas.removeAttribute("data-presentation-pending");
            return () => { };
        }
        canvas.dataset.wallpaperRenderer = "main-2d";
        const target = context;
        return mountCanvas(canvas, () => builder(target), options);
    };
    const local = () => {
        if (build)
            return mountLocal(build);
        if (!options.loadBuild) {
            canvas.removeAttribute("data-presentation-pending");
            return () => { };
        }
        canvas.dataset.presentationPending = "";
        let gone = false, dispose = () => { };
        void options.loadBuild().then(builder => {
            if (!gone && !closed)
                dispose = mountLocal(builder);
        }).catch(() => {
            if (!gone)
                canvas.removeAttribute("data-presentation-pending");
        });
        return () => { gone = true; dispose(); canvas.removeAttribute("data-presentation-pending"); };
    };
    const fallback = () => {
        if (closed || !threaded)
            return;
        const retrySnow = !triedSnow2d && options.workerScene === "snow" && threaded.canvas.dataset.wallpaperRenderer === "webgl2-snow";
        unmount();
        threaded.dispose();
        threaded = null;
        if (retrySnow) {
            triedSnow2d = true;
            threaded = openThreadedScene(canvas, "snow", fallback, options.photoSource, true);
        }
        unmount = threaded ? mountCanvas(threaded.canvas, threaded.build, options, threaded) : local();
    };
    if (options.workerScene)
        threaded = openThreadedScene(canvas, options.workerScene, fallback, options.photoSource, false, options.staticBackdrop);
    unmount = threaded ? mountCanvas(threaded.canvas, threaded.build, options, threaded) : local();
    return () => { closed = true; unmount(); threaded?.dispose(); };
}
function mountCanvas(canvas: HTMLCanvasElement, build: () => LiveScene, options: LiveCanvasOptions, threaded?: ThreadedScene): () => void {
    let scene: LiveScene | null = null;
    let failed = false, contextLost = false, disposed = false;
    let watchedReady: Promise<void> | undefined;
    let readyForFirst = false, painted = false, backdropDirty = true;
    const staticBackdrop = threaded ? undefined : options.staticBackdrop;
    const stampBackdrop = () => {
        if (!staticBackdrop || !backdropDirty)
            return;
        fitCanvasBacking(staticBackdrop, canvas.width, canvas.height);
        const target = staticBackdrop.getContext("2d");
        if (!target)
            return;
        target.clearRect(0, 0, staticBackdrop.width, staticBackdrop.height);
        target.drawImage(canvas, 0, 0);
        staticBackdrop.dataset.stationStaticReady = "";
        staticBackdrop.style.visibility = "";
        backdropDirty = false;
    };
    const wrapper = canvas.closest<HTMLElement>(".tw-live");
    const reportReady = () => {
        painted = true;
        canvas.dataset.ready = "";
        wrapper?.setAttribute("data-live-presented", "");
        canvas.removeAttribute("data-presentation-pending");
        canvas.style.visibility = "";
    };
    canvas.style.visibility = "hidden";
    canvas.removeAttribute("data-ready");
    canvas.dataset.presentationPending = "";
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = reducedQuery.matches;
    let width = 0, height = 0, backingW = 0, backingH = 0, currentDpr = 0;
    let frame: (() => void) | null = null;
    let resizeRaf = 0, resizeTimer = 0;
    let cancelFit = () => { };
    let fitting = false, elapsed = 0;
    const wallpaper = options.wallpaper !== false;
    const motionRoot = navbarMotionRoot(canvas);
    const navbarMoving = () => navbarFlightPending(motionRoot);
    const boardWallpaper = wallpaper && !canvas.closest(".ws-appearance, .widget-host");
    const pauseWhenCovered = boardWallpaper;
    const pauseBehindSheet = !canvas.closest(".fm-stream") && !!canvas.closest(".tw-area");
    const boardCover = () => pauseWhenCovered && wallpaperCovered();
    const sheetCover = () => pauseBehindSheet && foregroundWallpaperCovered(canvas) && !wallpaperPreviewOwns(canvas);
    let onScreen = false, active = false, frostCovered = false;
    const dprCap = options.dprCap ?? DPR_CAP;
    const render = (dt: number) => {
        if (!scene || contextLost || !active || (!threaded && !painted && !readyForFirst))
            return;
        try {
            scene.frame(dt, elapsed);
            stampBackdrop();
            if (!threaded && !painted)
                reportReady();
        }
        catch {
            fail();
        }
    };
    let offAudio = () => { };
    const stop = () => { frame?.(); frame = null; offAudio(); offAudio = () => { }; };
    const startAudio = () => {
        const source = options.levelSource;
        if (source && scene?.levels)
            offAudio = subscribeSceneLevels(source, levels => scene?.levels?.(levels));
    };
    const release = () => {
        stop();
        cancelFit();
        fitting = false;
        if (resizeRaf)
            cancelAnimationFrame(resizeRaf);
        resizeRaf = 0;
        window.clearTimeout(resizeTimer);
        resizeTimer = 0;
        const old = scene;
        scene = null;
        try {
            old?.dispose?.();
        }
        catch { }
        watchedReady = undefined;
        readyForFirst = painted = false;
        backdropDirty = true;
        if (staticBackdrop) {
            staticBackdrop.style.visibility = "hidden";
            delete staticBackdrop.dataset.stationStaticReady;
            if (staticBackdrop.width || staticBackdrop.height)
                staticBackdrop.width = staticBackdrop.height = 0;
        }
        canvas.removeAttribute("data-ready");
        canvas.removeAttribute("data-presentation-pending");
        delete canvas.dataset.wallpaperBacking;
        width = height = backingW = backingH = currentDpr = elapsed = 0;
        dark = undefined;
        contextLost = false;
        canvas.style.visibility = "hidden";
        canvas.style.willChange = "auto";
        if (!threaded && (canvas.width || canvas.height))
            canvas.width = canvas.height = 0;
    };
    const fail = () => { failed = true; active = false; release(); threaded?.fail(); };
    const rateAt = () => scene?.rate?.() ?? DEFAULT_FPS;
    const start = (drawStill = true) => {
        if (!scene || !width || !height || !active || document.hidden || contextLost || (!threaded && !painted && !readyForFirst))
            return;
        if (reduced) {
            stop();
            if (drawStill)
                render(0);
            return;
        }
        if (frostCovered) {
            stop();
            if (!painted)
                render(0);
            return;
        }
        if (frame)
            return;
        startAudio();
        if (threaded) {
            threaded.play();
            frame = threaded.pause;
            return;
        }
        frame = addWallpaperLoop(canvas, rateAt, dt => { elapsed += dt; render(dt); });
    };
    let dark: boolean | undefined;
    const themeScope = canvas.closest<HTMLElement>("[data-ws-theme]");
    const wallPhotoVar = options.workerScene ? `--ws-wall-${options.workerScene}` : "";
    let lastWallPhoto = wallPhotoVar && themeScope ? themeScope.style.getPropertyValue(wallPhotoVar) : "";
    const readMode = () => {
        if (!scene?.mode || !active)
            return false;
        const next = themeScope
            ? themeScope.getAttribute("data-ws-theme") === "dark"
            : getComputedStyle(canvas).getPropertyValue("--ws-scope-dark").trim() === "1";
        const nextPhoto = wallPhotoVar && themeScope ? themeScope.style.getPropertyValue(wallPhotoVar) : "";
        const photoChanged = !!wallPhotoVar && nextPhoto !== lastWallPhoto;
        if (next === dark && !photoChanged)
            return false;
        dark = next;
        lastWallPhoto = nextPhoto;
        backdropDirty = true;
        scene.mode(next);
        return true;
    };
    const watchReady = () => {
        const owner = scene, ready = owner?.ready;
        if (!ready) {
            readyForFirst = true;
            return;
        }
        if (ready === watchedReady)
            return;
        watchedReady = ready;
        if (!painted)
            readyForFirst = false;
        void ready.then(() => {
            if (scene !== owner || watchedReady !== ready)
                return;
            readyForFirst = true;
            if (!painted || reduced || (options.workerScene === "droplets" || options.workerScene === "galaxy")) {
                render(0);
                start(false);
            }
        }).catch(() => {
            if (scene === owner && watchedReady === ready)
                fail();
        });
    };
    const onTheme = () => {
        try {
            if (readMode() && width && height) {
                watchReady();
                render(0);
            }
        }
        catch {
            fail();
        }
    };
    const themeWatch = themeScope ? new MutationObserver(onTheme) : null;
    if (themeScope)
        themeWatch!.observe(themeScope, {
            attributes: true,
            attributeFilter: wallPhotoVar ? ["data-ws-theme", "style"] : ["data-ws-theme"],
        });
    const resize = () => {
        if (!active || contextLost)
            return false;
        try {
            const rect = canvas.getBoundingClientRect();
            const first = !width || !height;
            const nextW = Math.max(0, Math.round(rect.width)), nextH = Math.max(0, Math.round(rect.height));
            if (!nextW || !nextH) {
                if (!canvas.closest("[inert],[hidden]"))
                    canvas.removeAttribute("data-presentation-pending");
                return false;
            }
            const budgetDpr = Math.sqrt(BACKING_PIXEL_BUDGET / (nextW * nextH));
            const dpr = Math.min(window.devicePixelRatio || 1, dprCap, budgetDpr);
            const nextBackingW = Math.max(1, Math.floor(nextW * dpr)), nextBackingH = Math.max(1, Math.floor(nextH * dpr));
            if (!first && nextW === width && nextH === height && nextBackingW === backingW && nextBackingH === backingH && dpr === currentDpr)
                return false;
            if (!scene) {
                scene = build();
                if (failed) {
                    release();
                    return false;
                }
                readMode();
                if (!scene || failed)
                    return false;
            }
            backdropDirty = true;
            width = nextW;
            height = nextH;
            backingW = nextBackingW;
            backingH = nextBackingH;
            currentDpr = dpr;
            canvas.dataset.wallpaperBacking = `${backingW}x${backingH}`;
            if (!threaded)
                fitCanvasBacking(canvas, backingW, backingH);
            scene.resize(width, height, dpr, first);
            watchReady();
            if (reduced)
                scene.settle?.();
            if (!threaded || reduced)
                render(0);
            if (first)
                canvas.style.willChange = "";
            return true;
        }
        catch {
            fail();
            return false;
        }
    };
    const fitAndStart = () => { const painted = resize(); start(!painted); };
    const scheduleResize = () => {
        if (!active)
            return;
        if (!width || !height) {
            if (!resizeRaf)
                resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; fitAndStart(); });
            return;
        }
        if (navbarMoving() || fitting)
            return;
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
            resizeTimer = 0;
            cancelFit();
            cancelFit = afterArtworkMotion(motionRoot, fitAndStart);
        }, 140);
    };
    const onNavbarStart = () => {
        cancelFit();
        fitting = true;
        window.clearTimeout(resizeTimer);
        resizeTimer = 0;
    };
    const onNavbarEnd = () => {
        cancelFit();
        fitting = true;
        cancelFit = afterArtworkMotion(motionRoot, () => {
            fitting = false;
            if (!disposed && !navbarMoving())
                fitAndStart();
        });
    };
    motionRoot?.addEventListener(NAVBAR_MOTION_START, onNavbarStart);
    motionRoot?.addEventListener(NAVBAR_MOTION_END, onNavbarEnd);
    const onVisibility = () => {
        const wasActive = active;
        const wallCovered = boardCover(), panelCovered = sheetCover();
        const retain = !document.hidden && (wallCovered || panelCovered ||
            !onScreen && (navbarMoving() || fitting));
        active = !disposed && !failed && !document.hidden && onScreen && !wallCovered &&
            !panelCovered;
        if (!active) {
            canvas.removeAttribute("data-presentation-pending");
            if (retain)
                stop();
            else
                release();
            if (!painted && canvas.closest("[inert],[hidden]"))
                canvas.dataset.presentationPending = "";
            return;
        }
        if (readMode()) {
            watchReady();
            render(0);
        }
        if (!width || !height)
            fitAndStart();
        else {
            if (!threaded && !painted && readyForFirst)
                render(0);
            start();
            if (!wasActive)
                scheduleResize();
        }
    };
    const onPreview = () => {
        try {
            onVisibility();
        }
        catch {
            fail();
        }
    };
    const onReady = () => {
        if (!disposed && !failed && scene && width && height)
            reportReady();
    };
    const onLost = (event: Event) => {
        event.preventDefault();
        contextLost = true;
        stop();
        canvas.style.visibility = "hidden";
        canvas.removeAttribute("data-ready");
        threaded?.fail();
    };
    const onRestored = () => {
        contextLost = false;
        release();
        onVisibility();
    };
    const onReducedMotion = (event: MediaQueryListEvent) => {
        reduced = event.matches;
        try {
            if (reduced)
                scene?.settle?.();
            start();
        }
        catch {
            fail();
        }
    };
    const offCover = pauseWhenCovered || pauseBehindSheet ? onWallpaperCover(onVisibility) : () => { };
    const offPreview = onWallpaperPreview(onPreview);
    const offSharp = wallpaper
        ? watchSharpWallpaper(canvas, covered => {
            frostCovered = covered;
            if (disposed || failed || !active)
                return;
            if (covered)
                stop();
            else
                start(false);
            if (covered && !painted)
                start(false);
        }) : () => { };
    canvas.addEventListener("live-scene-failed", fail);
    canvas.addEventListener("live-scene-ready", onReady);
    canvas.addEventListener("live-scene-contextlost", onLost);
    canvas.addEventListener("live-scene-contextrestored", onRestored);
    canvas.addEventListener("contextlost", onLost);
    canvas.addEventListener("contextrestored", onRestored);
    const seen = new IntersectionObserver(entries => {
        const next = !!entries[entries.length - 1]?.isIntersecting;
        if (next !== onScreen) {
            onScreen = next;
            onVisibility();
        }
        else if (!next && !canvas.closest("[inert],[hidden]"))
            canvas.removeAttribute("data-presentation-pending");
    });
    seen.observe(canvas);
    const resizeObserver = new ResizeObserver(entries => {
        const box = entries[entries.length - 1]?.contentRect;
        if (box && width && height && Math.round(box.width) === width && Math.round(box.height) === height)
            return;
        scheduleResize();
    });
    resizeObserver.observe(canvas);
    if (navbarMoving())
        fitting = true;
    else if (boardSettling(motionRoot))
        onNavbarEnd();
    window.addEventListener("resize", scheduleResize);
    document.addEventListener("visibilitychange", onVisibility);
    reducedQuery.addEventListener("change", onReducedMotion);
    return () => {
        seen.disconnect();
        disposed = true;
        active = false;
        release();
        offSharp();
        offCover();
        offPreview();
        motionRoot?.removeEventListener(NAVBAR_MOTION_START, onNavbarStart);
        motionRoot?.removeEventListener(NAVBAR_MOTION_END, onNavbarEnd);
        canvas.removeEventListener("live-scene-failed", fail);
        canvas.removeEventListener("live-scene-ready", onReady);
        delete canvas.dataset.wallpaperRenderer;
        wrapper?.removeAttribute("data-live-presented");
        canvas.removeEventListener("live-scene-contextlost", onLost);
        canvas.removeEventListener("live-scene-contextrestored", onRestored);
        canvas.removeEventListener("contextlost", onLost);
        canvas.removeEventListener("contextrestored", onRestored);
        themeWatch?.disconnect();
        resizeObserver.disconnect();
        window.removeEventListener("resize", scheduleResize);
        document.removeEventListener("visibilitychange", onVisibility);
        reducedQuery.removeEventListener("change", onReducedMotion);
    };
}

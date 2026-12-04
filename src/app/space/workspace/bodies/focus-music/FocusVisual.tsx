"use client";
import { memo, useEffect, useRef, useState, type RefObject } from "react";
import type { FocusLevels } from "../../audio/focus-music/contract.ts";
import { isPhotoFocusScene, type FocusSceneId } from "../../audio/focus-music/genres.ts";
import { addLiveLoop, addWallpaperLoop, afterArtworkMotion, fitCanvasBacking } from "../../live-canvas.ts";
import { onWallpaperCover, wallpaperCovered, foregroundWallpaperCovered, onWallpaperPreview, wallpaperPreviewOwns } from "../../wallpaper-cover.ts";
import { NAVBAR_MOTION_START, NAVBAR_MOTION_END, navbarMotionRoot, navbarFlightPending } from "../../board-motion.ts";
import { FOCUS_LOOKS } from "./looks.ts";
import { makeStationPainter, paletteOf, ZERO, STILL, FADE, MAX_W, MAX_H, rng, smooth, type Ctx, type Scene } from "../../scene-fields/station-art.ts";
type LevelSource = {
    levels(): FocusLevels;
};
export type FocusVisualMode = "stage" | "stream" | "thumb" | "wall";
const WALL_SCALE = .5;
const WALL_MAX = 1280 * 720;
const CRISP_DPR = 2;
function createArt(canvas: HTMLCanvasElement, softCanvas: HTMLCanvasElement | null, source: RefObject<LevelSource | null> | null, mode: FocusVisualMode, themeOf: () => Element | null, transparent: boolean, frozen = false) {
    const wall = mode === "wall" && !!softCanvas && !transparent;
    const x = canvas.getContext("2d", { alpha: wall || transparent });
    const g = wall ? softCanvas!.getContext("2d", { alpha: false }) : x;
    if (!x || !g) {
        canvas.width = canvas.height = 0;
        if (softCanvas)
            softCanvas.width = softCanvas.height = 0;
        return { setScene(_next: FocusSceneId) { }, setShown(_next: boolean) { }, dispose() { } };
    }
    const scenes = new Map<FocusSceneId, ReturnType<typeof makeStationPainter>>();
    const scene = (id: FocusSceneId): Scene => ctx => {
        let state = scenes.get(id);
        if (!state) {
            state = makeStationPainter(id);
            scenes.set(id, state);
        }
        state.draw(ctx);
    };
    const trimScenes = (keep: (FocusSceneId | null)[]) => {
        for (const [id, state] of scenes)
            if (!keep.includes(id)) {
                state.dispose();
                scenes.delete(id);
            }
    };
    let grainTile: HTMLCanvasElement | null = null;
    function grain(): HTMLCanvasElement {
        if (grainTile)
            return grainTile;
        const S = 256, random = rng(7);
        grainTile = document.createElement("canvas");
        grainTile.width = grainTile.height = S;
        const g = grainTile.getContext("2d");
        if (!g)
            throw new Error("Focus grain context unavailable");
        const image = g.createImageData(S, S);
        for (let i = 0; i < image.data.length; i += 4) {
            const v = random() < .5 ? 0 : 255;
            image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
            image.data[i + 3] = random() * 8;
        }
        g.putImageData(image, 0, 0);
        return grainTile;
    }
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const still = frozen || mode === "thumb";
    const motionRoot = navbarMotionRoot(canvas);
    const navbarMoving = () => navbarFlightPending(motionRoot);
    let w = 0, h = 0, dark = false, reduced = motion.matches;
    let genre: FocusSceneId | null = null, from: FocusSceneId | null = null, fade = 1;
    let loop: (() => void) | null = null, last = 0, time = 40, energy = still ? 1 : 0;
    const boardWall = mode === "wall" && !canvas.closest(".ws-appearance, .widget-host");
    const pauseWhenCovered = boardWall;
    const pauseBehindSheet = mode !== "stream" && !!canvas.closest(".tw-area");
    const isCovered = () => pauseWhenCovered && wallpaperCovered() || pauseBehindSheet && foregroundWallpaperCovered(canvas) && !wallpaperPreviewOwns(canvas);
    let onScreen = false, shown = true, visible = document.visibilityState === "visible", covered = isCovered();
    const gapMs = mode === "stream" ? 1000 / 30
        : mode === "wall" ? (transparent ? 1000 / 15 : 1000 / 20)
            : (transparent ? 1000 / 20 : 1000 / 24);
    let pattern: CanvasPattern | null = null, vignette: CanvasGradient | null = null;
    const c: Ctx = { x: x!, g: g!, w: 0, h: 0, m: 0, u: 1, px: 1, py: 1, gx: 1, gy: 1, p: FOCUS_LOOKS.study.dark, dark: false, L: ZERO, dt: 0, t: 0, o: 1, e: 0, rev: 0 };
    let failed = false, lost = false, primed = false, stillDirty = true;
    const release = () => {
        loop?.();
        loop = null;
        last = 0;
        trimScenes([]);
        from = null;
        fade = 1;
        pattern = null;
        vignette = null;
        if (grainTile)
            grainTile.width = grainTile.height = 0;
        grainTile = null;
        w = h = 0;
        primed = false;
        stillDirty = true;
        canvas.style.visibility = "hidden";
        if (canvas.width || canvas.height)
            canvas.width = canvas.height = 0;
        if (softCanvas) {
            softCanvas.style.visibility = "hidden";
            if (softCanvas.width || softCanvas.height)
                softCanvas.width = softCanvas.height = 0;
        }
    };
    const unavailable = () => failed || lost || !shown || !visible || covered || (mode !== "thumb" && !onScreen);
    function paint(dt: number) {
        if (unavailable())
            return;
        try {
            drawFrame(dt);
        }
        catch {
            failed = true;
            release();
        }
    }
    function drawFrame(dt: number) {
        if (!x || !g || !genre || !w || !h)
            return;
        let L = still ? STILL : ZERO;
        if (!still && !reduced) {
            try {
                L = source?.current?.levels() ?? ZERO;
            }
            catch {
                L = ZERO;
            }
        }
        energy += ((still || L.level > .003 ? 1 : 0) - energy) * Math.min(1, dt * 1.5);
        time += dt * (.35 + .65 * energy);
        c.L = L;
        c.dt = dt;
        c.t = time;
        c.e = energy;
        c.dark = dark;
        x.globalCompositeOperation = "source-over";
        g.globalCompositeOperation = "source-over";
        if (wall || transparent) {
            x.save();
            x.setTransform(1, 0, 0, 1, 0, 0);
            x.clearRect(0, 0, canvas.width, canvas.height);
            x.restore();
        }
        if (from && fade < 1) {
            fade = Math.min(1, fade + dt / FADE);
            const k = smooth(fade);
            if (transparent) {
                c.p = paletteOf(from, dark);
                c.o = 1 - k;
                scene(from)(c);
                c.p = paletteOf(genre, dark);
                c.o = k;
                scene(genre)(c);
            }
            else {
                c.p = paletteOf(from, dark);
                c.o = 1;
                scene(from)(c);
                if (wall) {
                    x.save();
                    x.setTransform(1, 0, 0, 1, 0, 0);
                    x.globalCompositeOperation = "destination-out";
                    x.globalAlpha = k;
                    x.fillStyle = "#000";
                    x.fillRect(0, 0, canvas.width, canvas.height);
                    x.restore();
                }
                c.p = paletteOf(genre, dark);
                c.o = k;
                scene(genre)(c);
            }
            if (fade >= 1) {
                from = null;
                trimScenes([genre]);
            }
        }
        else {
            c.p = paletteOf(genre, dark);
            c.o = 1;
            scene(genre)(c);
        }
        x.globalCompositeOperation = "source-over";
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = 1;
        if (!still && mode !== "wall" && !transparent) {
            if (!vignette) {
                vignette = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.hypot(w, h) * .56);
                vignette.addColorStop(0, "rgba(0,0,0,0)");
                vignette.addColorStop(1, dark ? "rgba(0,0,0,.42)" : "rgba(40,20,40,.16)");
            }
            x.globalAlpha = 1;
            x.fillStyle = vignette;
            x.fillRect(0, 0, w, h);
            pattern ??= x.createPattern(grain(), "repeat");
            if (pattern) {
                x.save();
                x.setTransform(1, 0, 0, 1, 0, 0);
                x.fillStyle = pattern;
                x.fillRect(0, 0, canvas.width, canvas.height);
                x.restore();
            }
        }
        x.globalAlpha = 1;
    }
    const targetGap = () => mode === "stage" && energy < .05 ? Math.max(gapMs, 1000 / 12) : gapMs;
    function frame(now: number) {
        const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
        last = now;
        paint(dt);
    }
    function schedule() {
        if (covered && visible && shown && onScreen) {
            loop?.();
            loop = null;
            last = 0;
            return;
        }
        if (unavailable()) {
            release();
            return;
        }
        if (!w || !h)
            resize();
        const run = !!w && !!h && !failed && !still && !reduced;
        if (run && !loop)
            loop = mode === "wall"
                ? addWallpaperLoop(canvas, () => transparent ? 15 : 20, paint)
                : addLiveLoop(frame, () => { last = 0; }, () => 1000 / targetGap());
        if (!run && loop) {
            loop();
            loop = null;
        }
        if (!run) {
            last = 0;
            if ((reduced || still) && stillDirty)
                compose();
        }
    }
    function compose() {
        if (unavailable() || !w || !h || !genre)
            return;
        if (!still && !reduced && loop)
            return;
        from = null;
        fade = 1;
        trimScenes([genre]);
        if ((still || reduced) && !primed) {
            for (let i = 0; i < 20; i++)
                paint(.05);
            primed = true;
        }
        else
            paint(0);
        stillDirty = false;
    }
    const themeScope = (themeOf() ?? canvas).closest("[data-ws-theme]");
    function readTheme() {
        const scope = themeOf() ?? canvas;
        const next = themeScope
            ? themeScope.getAttribute("data-ws-theme") === "dark"
            : getComputedStyle(scope).getPropertyValue("--ws-scope-dark").trim() === "1";
        if (next === dark)
            return false;
        dark = next;
        c.rev++;
        vignette = null;
        stillDirty = true;
        return true;
    }
    let resizeRaf = 0, resizeTimer = 0;
    let cancelFit = () => { };
    let fitting = false;
    function resize() {
        if (unavailable() || (w && h && (navbarMoving() || fitting)))
            return;
        const box = canvas.getBoundingClientRect();
        if (!box.width || !box.height) {
            release();
            return;
        }
        const nw = Math.max(1, Math.round(box.width)), nh = Math.max(1, Math.round(box.height));
        const wanted = transparent
            ? (mode === "stream" ? Math.min(1.5, window.devicePixelRatio || 1) : mode === "wall" ? 1 : Math.min(1.5, window.devicePixelRatio || 1))
            : (mode === "stream" ? window.devicePixelRatio || 1 : wall ? Math.min(CRISP_DPR, window.devicePixelRatio || 1) : Math.min(coarse ? 1.5 : 2, window.devicePixelRatio || 1));
        const dpr = Math.min(wanted, MAX_W / nw, MAX_H / nh);
        const pw = Math.max(1, Math.round(nw * dpr)), ph = Math.max(1, Math.round(nh * dpr));
        const soft = wall ? Math.min(WALL_SCALE, Math.sqrt(WALL_MAX / (nw * nh))) : dpr;
        const sw = wall ? Math.max(1, Math.round(nw * soft)) : pw, sh = wall ? Math.max(1, Math.round(nh * soft)) : ph;
        if (nw === w && nh === h && canvas.width === pw && canvas.height === ph && (!wall || softCanvas!.width === sw && softCanvas!.height === sh))
            return;
        w = nw;
        h = nh;
        fitCanvasBacking(canvas, pw, ph);
        canvas.style.visibility = "";
        if (wall) {
            fitCanvasBacking(softCanvas!, sw, sh);
            softCanvas!.style.visibility = "";
        }
        x?.setTransform(pw / w, 0, 0, ph / h, 0, 0);
        if (wall)
            g?.setTransform(sw / w, 0, 0, sh / h, 0, 0);
        c.w = w;
        c.h = h;
        c.m = Math.min(w, h);
        c.u = c.m / 1080;
        c.px = pw / w;
        c.py = ph / h;
        c.gx = sw / w;
        c.gy = sh / h;
        c.rev++;
        vignette = null;
        if (still || reduced)
            compose();
        else
            paint(0);
    }
    const scheduleResize = () => {
        if (w && h) {
            if (navbarMoving() || fitting)
                return;
            clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(() => {
                resizeTimer = 0;
                cancelFit();
                cancelFit = afterArtworkMotion(motionRoot, () => { resize(); schedule(); });
            }, 140);
            return;
        }
        if (resizeRaf)
            return;
        resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; resize(); schedule(); });
    };
    const sizes = new ResizeObserver(entries => {
        const box = entries[entries.length - 1]?.contentRect;
        if (box && w && h && Math.round(box.width) === w && Math.round(box.height) === h)
            return;
        scheduleResize();
    });
    const onMotionStart = () => {
        fitting = true;
        cancelFit();
        if (resizeRaf)
            cancelAnimationFrame(resizeRaf);
        resizeRaf = 0;
        clearTimeout(resizeTimer);
        resizeTimer = 0;
    };
    const onMotionEnd = () => {
        cancelFit();
        cancelFit = afterArtworkMotion(motionRoot, () => {
            fitting = false;
            if (navbarMoving())
                return;
            resize();
            schedule();
        });
    };
    motionRoot?.addEventListener(NAVBAR_MOTION_START, onMotionStart);
    motionRoot?.addEventListener(NAVBAR_MOTION_END, onMotionEnd);
    sizes.observe(canvas);
    if (navbarMoving())
        fitting = true;
    const seen = new IntersectionObserver(entries => { const e = entries[entries.length - 1]; onScreen = !!e?.isIntersecting; schedule(); });
    if (mode !== "thumb")
        seen.observe(canvas);
    const onTheme = () => {
        if (readTheme()) {
            if (still || reduced || !loop)
                compose();
        }
    };
    const theme = new MutationObserver(onTheme);
    if (themeScope)
        theme.observe(themeScope, { attributes: true, attributeFilter: ["data-ws-theme"] });
    scheme.addEventListener("change", onTheme);
    const onVisible = () => { visible = document.visibilityState === "visible"; schedule(); };
    document.addEventListener("visibilitychange", onVisible);
    const onMotion = () => {
        reduced = motion.matches;
        if (reduced && w && h)
            primed = true;
        stillDirty = true;
        schedule();
    };
    motion.addEventListener("change", onMotion);
    const lostContext = (event: Event) => { event.preventDefault(); lost = true; release(); };
    const restoredContext = () => { lost = false; schedule(); };
    for (const surface of [canvas, softCanvas]) {
        surface?.addEventListener("contextlost", lostContext);
        surface?.addEventListener("contextrestored", restoredContext);
    }
    const offPreview = onWallpaperPreview(() => {
        covered = isCovered();
        schedule();
    });
    const offCover = pauseWhenCovered || pauseBehindSheet ? onWallpaperCover(() => {
        const next = isCovered();
        if (covered === next)
            return;
        covered = next;
        if (!covered)
            resize();
        schedule();
    }) : () => { };
    if (mode !== "thumb")
        window.addEventListener("resize", scheduleResize);
    readTheme();
    resize();
    return {
        setScene(next: FocusSceneId) {
            if (next === genre)
                return;
            if (genre && !still && !reduced && loop) {
                from = genre;
                fade = 0;
            }
            const recover = failed;
            failed = false;
            genre = next;
            primed = false;
            stillDirty = true;
            trimScenes([genre, from]);
            if (recover)
                schedule();
            compose();
        },
        setShown(next: boolean) { shown = next; schedule(); },
        dispose() {
            if (resizeRaf)
                cancelAnimationFrame(resizeRaf);
            clearTimeout(resizeTimer);
            cancelFit();
            motionRoot?.removeEventListener(NAVBAR_MOTION_START, onMotionStart);
            motionRoot?.removeEventListener(NAVBAR_MOTION_END, onMotionEnd);
            release();
            for (const surface of [canvas, softCanvas]) {
                surface?.removeEventListener("contextlost", lostContext);
                surface?.removeEventListener("contextrestored", restoredContext);
            }
            sizes.disconnect();
            seen.disconnect();
            theme.disconnect();
            offCover();
            offPreview();
            scheme.removeEventListener("change", onTheme);
            document.removeEventListener("visibilitychange", onVisible);
            motion.removeEventListener("change", onMotion);
            window.removeEventListener("resize", scheduleResize);
        },
    };
}
function PhotoBackdrop({ scene, mode }: {
    scene: FocusSceneId;
    mode: "stage" | "stream";
}) {
    const [prev, setPrev] = useState<FocusSceneId | null>(null);
    const cur = useRef(scene);
    useEffect(() => {
        if (cur.current === scene)
            return;
        const outgoing = cur.current;
        cur.current = scene;
        setPrev(outgoing);
        const id = window.setTimeout(() => setPrev(p => p === outgoing ? null : p), 650);
        return () => window.clearTimeout(id);
    }, [scene]);
    return <>
    {prev && <span key={`out-${prev}`} className="fm-photo fm-photo-out" data-scene={prev} data-mode={mode} aria-hidden="true"/>}
    <span key={scene} className="fm-photo" data-scene={scene} data-mode={mode} aria-hidden="true"/>
  </>;
}
export const FocusVisual = memo(function FocusVisual({ scene, shown = true, source = null, mode = "stage", themeFrom, still = false }: {
    scene: FocusSceneId;
    shown?: boolean;
    source?: RefObject<LevelSource | null> | null;
    mode?: FocusVisualMode;
    themeFrom?: RefObject<Element | null>;
    still?: boolean;
}) {
    const photo = isPhotoFocusScene(scene);
    const canvas = useRef<HTMLCanvasElement>(null);
    const soft = useRef<HTMLCanvasElement>(null);
    const art = useRef<ReturnType<typeof createArt> | null>(null);
    const skipCanvas = photo && mode === "thumb";
    useEffect(() => {
        if (skipCanvas || !shown || !canvas.current)
            return;
        let engine: ReturnType<typeof createArt>;
        try {
            engine = createArt(canvas.current, photo ? null : soft.current, source, mode, () => themeFrom?.current ?? null, photo, still);
        }
        catch {
            canvas.current.width = canvas.current.height = 0;
            if (soft.current)
                soft.current.width = soft.current.height = 0;
            return;
        }
        art.current = engine;
        engine.setScene(scene);
        engine.setShown(shown);
        return () => { engine.dispose(); art.current = null; };
    }, [skipCanvas, photo, source, mode, themeFrom, shown, still]);
    useEffect(() => { art.current?.setScene(scene); }, [scene]);
    useEffect(() => { art.current?.setShown(shown); }, [shown]);
    if (skipCanvas)
        return <span className="fm-photo" data-scene={scene} data-mode="thumb" aria-hidden="true"/>;
    if (photo) {
        return <>
      {mode !== "wall" && mode !== "thumb" && <PhotoBackdrop scene={scene} mode={mode}/>}
      <canvas key="photo" ref={canvas} className="fm-canvas fm-photo-live" data-mode={mode} aria-hidden="true"/>
    </>;
    }
    if (mode === "wall")
        return <>
    <canvas key="soft" ref={soft} className="fm-canvas fm-soft" data-mode={mode} aria-hidden="true"/>
    <canvas key="crisp" ref={canvas} className="fm-canvas fm-crisp" data-mode={mode} aria-hidden="true"/>
  </>;
    return <canvas key="proc" ref={canvas} className="fm-canvas" data-mode={mode} aria-hidden="true"/>;
});

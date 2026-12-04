const self = globalThis as unknown as DedicatedWorkerGlobalScope;
import type { FocusLevels } from "../audio/focus-music/contract.ts";
import type { FocusSceneId } from "../audio/focus-music/genres.ts";
import { SceneClock } from "./clock.ts";
import { fitCanvasBacking, type LiveScene, type SceneContext } from "./runtime.ts";
import type { ThreadMessage, ThreadReply, ThreadSceneId } from "./worker-client.ts";
import { setScenePhotoProbe } from "./photo-probe.ts";
type Builder = (context: SceneContext, photo?: (src: string) => string | undefined) => LiveScene;
const station = (id: FocusSceneId) => () => import("./station.ts").then(module => ({
    buildScene: (context: SceneContext) => module.buildStationScene(context, id),
}));
const scenes: Record<ThreadSceneId, () => Promise<{
    buildScene: Builder;
}>> = {
    galaxy: () => import("./galaxy.ts"), snow: () => import("./snow.ts"), rain: () => import("./rain.ts"), droplets: () => import("./droplets.ts"),
    blossom: () => import("./blossom.ts"), leaves: () => import("./leaves.ts"), mist: () => import("./mist.ts"),
    lotus: () => import("./lotus.ts"), starfall: () => import("./starfall.ts"), aurora: () => import("./aurora.ts"),
    fireflies: () => import("./fireflies.ts"), lanterns: () => import("./lanterns.ts"), clouds: () => import("./clouds.ts"),
    reef: () => import("./reef.ts"),
    "fm-study": station("study"), "fm-focus": station("focus"), "fm-work": station("work"),
    "fm-workout": station("workout"), "fm-meditate": station("meditate"),
    "fm-moonlight": station("moonlight"), "fm-rings": station("rings"), "fm-code": station("code"),
};
const scope = globalThis as unknown as {
    onmessage: ((event: MessageEvent<ThreadMessage>) => void) | null;
    postMessage(message: ThreadReply): void;
};
type Surface = {
    canvas: OffscreenCanvas;
    backdrop?: OffscreenCanvas;
    backdropDirty: boolean;
    levels?: FocusLevels;
    sceneId: ThreadSceneId;
    dark: boolean;
    photo?: string;
    scene?: LiveScene;
    stop?: () => void;
    elapsed: number;
    build?: () => LiveScene;
    queued: ThreadMessage[];
    stillRequested: boolean;
    playRequested: boolean;
    watchedReady?: Promise<void>;
    epoch: number;
    readyForFirst: boolean;
    painted: boolean;
};
const surfaces = new Map<number, Surface>(), clock = new SceneClock();
const pause = (surface: Surface) => { surface.stop?.(); surface.stop = undefined; };
function release(surface: Surface) {
    pause(surface);
    const scene = surface.scene;
    surface.scene = undefined;
    try {
        scene?.dispose?.();
    }
    finally {
        surface.canvas.width = surface.canvas.height = 0;
        if (surface.backdrop)
            surface.backdrop.width = surface.backdrop.height = 0;
    }
    surface.elapsed = 0;
    surface.stillRequested = surface.playRequested = false;
    surface.watchedReady = undefined;
    surface.readyForFirst = surface.painted = false;
    surface.backdropDirty = true;
}
function fail(id: number) {
    const surface = surfaces.get(id);
    if (!surface)
        return;
    surfaces.delete(id);
    try {
        release(surface);
    }
    finally {
        scope.postMessage({ id, kind: "failed" });
    }
}
function paint(id: number, surface: Surface, dt: number) {
    if (!surface.scene || (!surface.painted && !surface.readyForFirst))
        return;
    try {
        surface.elapsed += dt;
        surface.scene.frame(dt, surface.elapsed);
        if (surface.backdrop && surface.backdropDirty) {
            const { canvas, backdrop } = surface;
            fitCanvasBacking(backdrop, canvas.width, canvas.height);
            const context = backdrop.getContext("2d");
            if (!context)
                throw new Error("Static station backing unavailable");
            context.clearRect(0, 0, backdrop.width, backdrop.height);
            context.drawImage(canvas, 0, 0);
            surface.backdropDirty = false;
        }
        if (!surface.painted) {
            surface.painted = true;
            scope.postMessage({ id, kind: "painted", epoch: surface.epoch });
        }
    }
    catch {
        fail(id);
    }
}
function receive(data: ThreadMessage) {
    const { id } = data;
    if (data.kind === "attach") {
        try {
            if (typeof Path2D === "undefined" || typeof createImageBitmap !== "function")
                throw new Error("Worker drawing unavailable");
            const surface: Surface = {
                canvas: data.canvas, backdrop: data.backdrop, backdropDirty: true, sceneId: data.scene, dark: false, elapsed: 0, queued: [], stillRequested: false,
                playRequested: false, epoch: 0, readyForFirst: false, painted: false,
            };
            surfaces.set(id, surface);
            for (const event of ["live-scene-failed", "contextlost", "webglcontextlost", "live-scene-contextlost"]) {
                data.canvas.addEventListener(event, () => queueMicrotask(() => fail(id)));
            }
            void scenes[data.scene]().then(module => {
                if (surfaces.get(id) !== surface)
                    return;
                let renderer: "webgl2-snow" | "worker-2d" = "worker-2d";
                if (data.scene === "snow" && data.prefer2d === false) {
                    const snow = module as typeof import("./snow.ts");
                    let gl: WebGL2RenderingContext | null = null;
                    try {
                        gl = surface.canvas.getContext("webgl2", {
                            alpha: true, premultipliedAlpha: true, antialias: false,
                            depth: false, stencil: false, preserveDrawingBuffer: false,
                            powerPreference: "low-power", failIfMajorPerformanceCaveat: true,
                        });
                    }
                    catch { }
                    if (gl && typeof gl.drawArraysInstanced === "function") {
                        const target = gl;
                        renderer = "webgl2-snow";
                        surface.build = () => snow.buildGpuScene(target);
                    }
                }
                if (!surface.build) {
                    const context = data.canvas.getContext("2d", { alpha: true, colorSpace: "srgb" });
                    if (!context)
                        throw new Error("Offscreen canvas unavailable");
                    surface.build = () => module.buildScene(context, () => surface.photo);
                }
                scope.postMessage({ id, kind: "attached", renderer });
                const queued = surface.queued;
                surface.queued = [];
                for (const message of queued)
                    receive(message);
            }).catch(() => fail(id));
        }
        catch {
            scope.postMessage({ id, kind: "failed" });
        }
        return;
    }
    const surface = surfaces.get(id);
    if (!surface)
        return;
    if (!surface.build) {
        if (data.kind === "detach") {
            surfaces.delete(id);
            release(surface);
        }
        else if (data.kind === "release")
            surface.queued = [];
        else
            surface.queued.push(data);
        return;
    }
    try {
        switch (data.kind) {
            case "mode":
                if (surface.dark !== data.dark)
                    surface.backdropDirty = true;
                surface.dark = data.dark;
                surface.photo = data.photo;
                if (data.probe !== undefined)
                    setScenePhotoProbe(surface.canvas, data.probe);
                surface.scene?.mode?.(data.dark);
                watchReady(id, surface);
                break;
            case "resize": {
                if (data.probe !== undefined)
                    setScenePhotoProbe(surface.canvas, data.probe);
                if (!surface.scene) {
                    surface.scene = surface.build();
                    surface.scene.mode?.(surface.dark);
                    if (surface.levels)
                        surface.scene.levels?.(surface.levels);
                }
                surface.epoch = data.epoch;
                surface.backdropDirty = true;
                const canvas = surface.canvas;
                fitCanvasBacking(canvas, data.backingW, data.backingH);
                surface.scene.resize(data.width, data.height, data.dpr, data.first);
                watchReady(id, surface);
                if (surface.painted)
                    paint(id, surface, 0);
                else
                    startIfReady(id, surface);
                break;
            }
            case "levels":
                surface.levels = data.levels;
                surface.scene?.levels?.(data.levels);
                break;
            case "play":
                surface.stillRequested = false;
                surface.playRequested = true;
                startIfReady(id, surface);
                break;
            case "pause":
                surface.playRequested = false;
                pause(surface);
                break;
            case "settle":
                surface.scene?.settle?.();
                break;
            case "still":
                surface.stillRequested = !surface.playRequested;
                if (surface.painted)
                    paint(id, surface, 0);
                else
                    startIfReady(id, surface);
                break;
            case "release":
                release(surface);
                break;
            case "detach":
                surfaces.delete(id);
                release(surface);
                break;
        }
    }
    catch {
        fail(id);
    }
}
scope.onmessage = ({ data }) => receive(data);
function startIfReady(id: number, surface: Surface) {
    if (!surface.scene || (!surface.painted && !surface.readyForFirst))
        return;
    if (!surface.painted && (surface.playRequested || surface.stillRequested))
        paint(id, surface, 0);
    if (surfaces.get(id) !== surface || !surface.playRequested || surface.stop)
        return;
    surface.stop = clock.add(() => Math.min(30, surface.scene?.rate?.() ?? 60), dt => paint(id, surface, dt));
}
function watchReady(id: number, surface: Surface) {
    const scene = surface.scene, ready = scene?.ready;
    if (!ready) {
        surface.readyForFirst = true;
        return;
    }
    if (surface.watchedReady === ready)
        return;
    surface.watchedReady = ready;
    if (!surface.painted)
        surface.readyForFirst = false;
    void ready.then(() => {
        if (surfaces.get(id) !== surface || surface.scene !== scene || surface.watchedReady !== ready)
            return;
        const wasPainted = surface.painted;
        surface.readyForFirst = true;
        startIfReady(id, surface);
        if (wasPainted && (surface.stillRequested && !surface.stop ||
            surface.sceneId === "droplets" && surface.playRequested))
            paint(id, surface, 0);
    }).catch(() => {
        if (surface.scene === scene && surface.watchedReady === ready)
            fail(id);
    });
}

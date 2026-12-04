import type { FocusLevels } from "../audio/focus-music/contract.ts";
import type { FocusSceneId } from "../audio/focus-music/genres.ts";
import type { LiveScene } from "./runtime.ts";
import { probeScenePhoto, type ScenePhotoProbe } from "./photo-probe.ts";
export type ThreadSceneId = "snow" | "droplets" | "rain" | "galaxy" | "blossom" | "leaves" | "mist" | "lotus" | "starfall" | "aurora" | "fireflies" | "lanterns" | "clouds" | "reef" | `fm-${FocusSceneId}`;
export type ThreadMessage = {
    kind: "attach";
    id: number;
    scene: ThreadSceneId;
    canvas: OffscreenCanvas;
    backdrop?: OffscreenCanvas;
    prefer2d?: boolean;
} | {
    kind: "mode";
    id: number;
    dark: boolean;
    photo?: string;
    probe?: ScenePhotoProbe | null;
} | {
    kind: "resize";
    id: number;
    width: number;
    height: number;
    dpr: number;
    backingW: number;
    backingH: number;
    first: boolean;
    epoch: number;
    probe?: ScenePhotoProbe | null;
} | {
    kind: "levels";
    id: number;
    levels: FocusLevels;
} | {
    kind: "play" | "pause" | "still" | "settle" | "release" | "detach";
    id: number;
};
export type ThreadReply = {
    id: number;
    kind: "attached";
    renderer: "webgl2-snow" | "worker-2d";
} | {
    id: number;
    kind: "painted";
    epoch: number;
} | {
    id: number;
    kind: "failed";
};
export type ThreadedScene = {
    canvas: HTMLCanvasElement;
    build(): LiveScene;
    play(): void;
    pause(): void;
    dispose(): void;
    fail(): void;
};
type Receiver = {
    ready(renderer: string): void;
    painted(epoch: number): void;
    failed(): void;
};
let shared: Worker | undefined;
let workerUnavailable = false;
let serial = 0;
let idleWorkerTimer = 0;
const clients = new Map<number, Receiver>();
function workerForScenes() {
    clearTimeout(idleWorkerTimer);
    if (shared)
        return shared;
    let worker: Worker;
    try {
        worker = new Worker(new URL("/workers/3d84e55ea6269898.js", import.meta.url), { type: "module", name: "itsha-wallpaper" });
    }
    catch (error) {
        workerUnavailable = true;
        throw error;
    }
    shared = worker;
    worker.onmessage = ({ data }: MessageEvent<ThreadReply>) => {
        const client = clients.get(data.id);
        if (data.kind === "attached")
            client?.ready(data.renderer);
        else if (data.kind === "painted")
            client?.painted(data.epoch);
        else if (data.kind === "failed")
            client?.failed();
    };
    const failed = () => {
        if (shared !== worker)
            return;
        workerUnavailable = true;
        clearTimeout(idleWorkerTimer);
        shared = undefined;
        worker.terminate();
        for (const client of [...clients.values()])
            client.failed();
    };
    worker.onerror = failed;
    worker.onmessageerror = failed;
    return worker;
}
function preferSnow2d() {
    if (process.env.NODE_ENV !== "production") {
        try {
            const path = localStorage.getItem("itsha-wall-path");
            if (path === "2d")
                return true;
            if (path === "gl")
                return false;
        }
        catch { }
    }
    return true;
}
export function openThreadedScene(original: HTMLCanvasElement, scene: ThreadSceneId, onFailure: () => void, photoSource?: (src: string) => string | undefined, prefer2d = false, staticBackdrop?: HTMLCanvasElement): ThreadedScene | null {
    const debug = globalThis as {
        __scenePhoto?: unknown;
        __pondDebug?: unknown;
        __skyDebug?: unknown;
        __auroraDebug?: unknown;
        __lanternDebug?: unknown;
    };
    if (debug.__scenePhoto || debug.__pondDebug || debug.__skyDebug || debug.__auroraDebug || debug.__lanternDebug)
        return null;
    if (workerUnavailable || typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" ||
        typeof original.transferControlToOffscreen !== "function" || !original.parentElement)
        return null;
    const canvas = original.cloneNode(false) as HTMLCanvasElement;
    const display = original.style.display;
    const stillCanvas = staticBackdrop?.cloneNode(false) as HTMLCanvasElement | undefined;
    const stillDisplay = staticBackdrop?.style.display ?? "";
    if (stillCanvas && !staticBackdrop?.parentElement)
        return null;
    const id = ++serial;
    const usesProbe = scene === "galaxy" || scene === "clouds" || scene === "lotus" || scene === "starfall" || scene === "aurora" || scene === "lanterns";
    const probe = () => usesProbe ? probeScenePhoto(canvas) : undefined;
    let worker: Worker;
    let surface: OffscreenCanvas, backdrop: OffscreenCanvas | undefined;
    try {
        surface = canvas.transferControlToOffscreen();
        backdrop = stillCanvas?.transferControlToOffscreen();
        worker = workerForScenes();
    }
    catch {
        return null;
    }
    let closed = false, playing = false, hasSize = false, epoch = 0;
    const send = (message: ThreadMessage, transfer: Transferable[] = []) => {
        if (!closed) {
            try {
                worker.postMessage(message, transfer);
            }
            catch {
                queueMicrotask(() => client.failed());
            }
        }
    };
    const watchdog = window.setTimeout(() => client.failed(), 3000);
    const dispose = () => {
        if (closed)
            return;
        closed = true;
        clearTimeout(watchdog);
        clients.delete(id);
        try {
            worker.postMessage({ kind: "detach", id } satisfies ThreadMessage);
        }
        catch { }
        canvas.remove();
        original.style.display = display;
        original.removeAttribute("data-presentation-pending");
        stillCanvas?.remove();
        if (staticBackdrop)
            staticBackdrop.style.display = stillDisplay;
        if (!clients.size && shared === worker) {
            idleWorkerTimer = window.setTimeout(() => {
                if (!clients.size && shared === worker) {
                    worker.terminate();
                    shared = undefined;
                }
            }, 700);
        }
    };
    const client: Receiver = {
        ready(renderer) { clearTimeout(watchdog); canvas.dataset.wallpaperRenderer = renderer; },
        painted(paintedEpoch) {
            if (closed || paintedEpoch !== epoch || !hasSize)
                return;
            if (stillCanvas) {
                stillCanvas.style.visibility = "";
                stillCanvas.dataset.stationStaticReady = "";
            }
            canvas.dispatchEvent(new Event("live-scene-ready"));
        },
        failed() {
            if (!closed) {
                onFailure();
            }
        },
    };
    clients.set(id, client);
    const force2d = prefer2d || (scene === "snow" && preferSnow2d());
    try {
        worker.postMessage({ kind: "attach", id, scene, canvas: surface, backdrop, prefer2d: force2d } satisfies ThreadMessage, backdrop ? [surface, backdrop] : [surface]);
    }
    catch {
        dispose();
        return null;
    }
    original.style.display = "none";
    original.removeAttribute("data-presentation-pending");
    canvas.removeAttribute("data-ready");
    original.after(canvas);
    if (stillCanvas && staticBackdrop) {
        staticBackdrop.style.display = "none";
        stillCanvas.style.visibility = "hidden";
        staticBackdrop.after(stillCanvas);
    }
    return {
        canvas,
        build: () => ({
            mode(dark) {
                const src = dark ? "/placeholder.svg" : "/placeholder.svg";
                send({ kind: "mode", id, dark, photo: photoSource?.(src) || src, probe: hasSize ? probe() : undefined });
            },
            resize(width, height, dpr, first) {
                if (first)
                    epoch++;
                hasSize = true;
                send({ kind: "resize", id, width, height, dpr, first, epoch, backingW: Math.max(1, Math.floor(width * dpr)), backingH: Math.max(1, Math.floor(height * dpr)), probe: probe() });
            },
            frame() { send({ kind: "still", id }); },
            levels(levels) { send({ kind: "levels", id, levels }); },
            settle() { send({ kind: "settle", id }); },
            dispose() {
                playing = false;
                hasSize = false;
                epoch++;
                if (stillCanvas) {
                    stillCanvas.style.visibility = "hidden";
                    delete stillCanvas.dataset.stationStaticReady;
                }
                send({ kind: "release", id });
            },
        }),
        play() {
            if (!playing) {
                playing = true;
                send({ kind: "play", id });
            }
        },
        pause() {
            if (playing) {
                playing = false;
                send({ kind: "pause", id });
            }
        },
        dispose,
        fail() { queueMicrotask(() => client.failed()); },
    };
}

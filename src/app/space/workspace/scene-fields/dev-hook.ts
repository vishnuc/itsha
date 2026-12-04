import type { FocusSceneId } from "../audio/focus-music/genres.ts";
import type { LiveScene, SceneContext } from "./runtime.ts";
import { setScenePhotoProbe, type ScenePhotoProbe } from "./photo-probe.ts";
import type { ThreadSceneId } from "./worker-client.ts";
type Builder = (context: SceneContext, photo?: (src: string) => string | undefined) => LiveScene;
const station = (id: FocusSceneId) => () => import("./station.ts").then(m => ({
    buildScene: (context: SceneContext) => m.buildStationScene(context, id),
}));
const LOADERS: Record<ThreadSceneId, () => Promise<{
    buildScene: Builder;
}>> = {
    galaxy: () => import("./galaxy.ts"),
    snow: () => import("./snow.ts"),
    rain: () => import("./rain.ts"),
    droplets: () => import("./droplets.ts"),
    blossom: () => import("./blossom.ts"),
    leaves: () => import("./leaves.ts"),
    mist: () => import("./mist.ts"),
    lotus: () => import("./lotus.ts"),
    starfall: () => import("./starfall.ts"),
    aurora: () => import("./aurora.ts"),
    fireflies: () => import("./fireflies.ts"),
    lanterns: () => import("./lanterns.ts"),
    clouds: () => import("./clouds.ts"),
    reef: () => import("./reef.ts"),
    "fm-study": station("study"),
    "fm-focus": station("focus"),
    "fm-work": station("work"),
    "fm-workout": station("workout"),
    "fm-meditate": station("meditate"),
    "fm-moonlight": station("moonlight"),
    "fm-rings": station("rings"),
    "fm-code": station("code"),
};
const RETINA_SCENES = new Set<ThreadSceneId>([
    "lotus", "starfall", "aurora", "lanterns", "reef", "snow", "droplets", "rain", "galaxy"
]);
export type DevSceneRenderOptions = {
    scene: ThreadSceneId;
    width?: number;
    height?: number;
    dpr?: number;
    dark?: boolean;
    t?: number;
    dt?: number;
    canvas?: HTMLCanvasElement;
    probe?: ScenePhotoProbe | null;
    photoUrl?: string;
    force2d?: boolean;
    format?: "dataUrl" | "rgba" | "canvas";
};
export type DevSceneSequenceOptions = Omit<DevSceneRenderOptions, "t"> & {
    times: number[];
};
export type DevFrameOutput = {
    scene: ThreadSceneId;
    dark: boolean;
    width: number;
    height: number;
    dpr: number;
    backingW: number;
    backingH: number;
    t: number;
    dataUrl?: string;
    rgba?: Uint8ClampedArray;
    canvas?: HTMLCanvasElement;
};
export type DevDiffResult = {
    maxDiff: number;
    maxChannelDiffs: [
        number,
        number,
        number,
        number
    ];
    meanDiff: number;
    pixelsOver1: number;
    totalPixels: number;
    pass: boolean;
};
function defaultDpr(scene: ThreadSceneId): number {
    return RETINA_SCENES.has(scene) ? 2 : 1;
}
function defaultDt(scene: ThreadSceneId): number {
    return scene === "clouds" ? 1 / 30 : 1 / 24;
}
function readRgba(source: Uint8ClampedArray | HTMLCanvasElement): Uint8ClampedArray {
    if (source instanceof Uint8ClampedArray)
        return source;
    const ctx = source.getContext("2d", { willReadFrequently: true });
    if (!ctx)
        throw new Error("Unable to read 2D pixels from canvas");
    return ctx.getImageData(0, 0, source.width, source.height).data;
}
export function diffFrameBuffers(a: Uint8ClampedArray | HTMLCanvasElement, b: Uint8ClampedArray | HTMLCanvasElement): DevDiffResult {
    const da = readRgba(a);
    const db = readRgba(b);
    if (da.length !== db.length)
        throw new Error(`Frame size mismatch: ${da.length} vs ${db.length}`);
    const totalPixels = da.length >>> 2;
    let maxDiff = 0, sumDiff = 0, pixelsOver1 = 0;
    const maxCh: [
        number,
        number,
        number,
        number
    ] = [0, 0, 0, 0];
    for (let i = 0; i < da.length; i += 4) {
        const dr = Math.abs(da[i] - db[i]);
        const dg = Math.abs(da[i + 1] - db[i + 1]);
        const dbv = Math.abs(da[i + 2] - db[i + 2]);
        const daa = Math.abs(da[i + 3] - db[i + 3]);
        if (dr > maxCh[0])
            maxCh[0] = dr;
        if (dg > maxCh[1])
            maxCh[1] = dg;
        if (dbv > maxCh[2])
            maxCh[2] = dbv;
        if (daa > maxCh[3])
            maxCh[3] = daa;
        const m = Math.max(dr, dg, dbv, daa);
        if (m > maxDiff)
            maxDiff = m;
        if (m > 1)
            pixelsOver1++;
        sumDiff += dr + dg + dbv + daa;
    }
    return {
        maxDiff,
        maxChannelDiffs: maxCh,
        meanDiff: totalPixels ? sumDiff / (totalPixels * 4) : 0,
        pixelsOver1,
        totalPixels,
        pass: maxDiff <= 1,
    };
}
export async function renderSceneSequence(opts: DevSceneSequenceOptions): Promise<DevFrameOutput[]> {
    if (process.env.NODE_ENV === "production")
        throw new Error("Dev scene hook disabled in production");
    const width = opts.width ?? 1440;
    const height = opts.height ?? 900;
    const dpr = opts.dpr ?? defaultDpr(opts.scene);
    const dark = opts.dark ?? true;
    const stepDt = opts.dt ?? defaultDt(opts.scene);
    const format = opts.format ?? (opts.canvas ? "canvas" : "dataUrl");
    const backingW = Math.max(1, Math.floor(width * dpr));
    const backingH = Math.max(1, Math.floor(height * dpr));
    const canvas = opts.canvas ?? document.createElement("canvas");
    canvas.width = backingW;
    canvas.height = backingH;
    const context = canvas.getContext("2d", { alpha: true, colorSpace: "srgb", willReadFrequently: format === "rgba" });
    if (!context)
        throw new Error("2D canvas context unavailable for dev scene hook");
    if (opts.probe !== undefined)
        setScenePhotoProbe(canvas, opts.probe);
    const g = globalThis as {
        __itshaSceneForce2d?: boolean;
    };
    const prevForce2d = g.__itshaSceneForce2d;
    if (opts.force2d !== undefined)
        g.__itshaSceneForce2d = opts.force2d;
    let scene: LiveScene | null = null;
    try {
        const mod = await LOADERS[opts.scene]();
        scene = mod.buildScene(context, opts.photoUrl ? () => opts.photoUrl : undefined);
        scene.mode?.(dark);
        scene.resize(width, height, dpr, true);
        if (scene.ready)
            await scene.ready;
        if (scene.ready)
            await scene.ready;
        const times = [...opts.times].sort((a, b) => a - b);
        const results: DevFrameOutput[] = [];
        let cur = 0;
        let drewZero = false;
        for (const target of times) {
            const clamped = Math.max(0, target);
            if (clamped === 0) {
                if (!drewZero) {
                    scene.frame(0, 0);
                    drewZero = true;
                }
            }
            else {
                while (cur < clamped - 1e-7) {
                    const step = Math.min(stepDt, clamped - cur);
                    cur += step;
                    scene.frame(step, cur);
                }
            }
            const entry: DevFrameOutput = {
                scene: opts.scene, dark, width, height, dpr, backingW, backingH, t: clamped,
            };
            if (format === "dataUrl")
                entry.dataUrl = canvas.toDataURL("image/png");
            else if (format === "rgba")
                entry.rgba = new Uint8ClampedArray(context.getImageData(0, 0, backingW, backingH).data);
            else
                entry.canvas = canvas;
            results.push(entry);
        }
        return results;
    }
    finally {
        g.__itshaSceneForce2d = prevForce2d;
        try {
            scene?.dispose?.();
        }
        catch { }
    }
}
export async function renderSceneAt(opts: DevSceneRenderOptions): Promise<DevFrameOutput> {
    const [frame] = await renderSceneSequence({ ...opts, times: [opts.t ?? 5] });
    return frame;
}
export async function compareSceneFallback(opts: DevSceneRenderOptions): Promise<DevDiffResult & {
    scene: ThreadSceneId;
    t: number;
}> {
    const auto = await renderSceneAt({ ...opts, force2d: false, format: "rgba" });
    const fallback = await renderSceneAt({ ...opts, force2d: true, format: "rgba" });
    const diff = diffFrameBuffers(auto.rgba!, fallback.rgba!);
    return { ...diff, scene: opts.scene, t: auto.t };
}

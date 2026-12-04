import type { FocusLevels } from "../audio/focus-music/contract.ts";
export type LiveScene = {
    resize(width: number, height: number, dpr: number, first: boolean): void;
    frame(dt: number, seconds: number): void;
    rate?(): number;
    levels?(levels: FocusLevels): void;
    settle?(): void;
    dispose?(): void;
    ready?: Promise<void>;
    mode?(dark: boolean): void;
};
export function seededRandom(seed: number) {
    let state = seed >>> 0;
    return () => {
        state += 0x6d2b79f5;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}
export const lerp = (range: readonly [
    number,
    number
], t: number) => range[0] + (range[1] - range[0]) * t;
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smoothstep = (a: number, b: number, v: number) => {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
};
export type SceneCanvas = HTMLCanvasElement | OffscreenCanvas;
export type SceneContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export function sceneCanvas(): SceneCanvas {
    return typeof document === "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas");
}
export function sceneContext(canvas: SceneCanvas, options?: CanvasRenderingContext2DSettings): SceneContext | null {
    if ("transferToImageBitmap" in canvas) {
        const context = canvas.getContext("2d", options);
        if (!context)
            throw new Error("Worker scene auxiliary canvas unavailable");
        return context;
    }
    return canvas.getContext("2d", options);
}
export type SceneImage = HTMLImageElement | ImageBitmap;
export const imageWidth = (image: SceneImage) => "naturalWidth" in image ? image.naturalWidth : image.width;
export const imageHeight = (image: SceneImage) => "naturalHeight" in image ? image.naturalHeight : image.height;
export function closeSceneImage(image: SceneImage | null | undefined) {
    if (!image)
        return;
    if ("naturalWidth" in image)
        image.removeAttribute("src");
    else
        image.close();
}
export function loadSceneImage(url: string, signal?: AbortSignal): Promise<SceneImage | null> {
    if (typeof document === "undefined") {
        return (async () => {
            try {
                const response = await fetch(url, { signal });
                if (!response.ok)
                    return null;
                const image = await createImageBitmap(await response.blob(), {
                    premultiplyAlpha: "none", colorSpaceConversion: "default", imageOrientation: "from-image",
                });
                if (signal?.aborted) {
                    image.close();
                    return null;
                }
                return image;
            }
            catch {
                return null;
            }
        })();
    }
    return new Promise(resolve => {
        const image = new Image();
        image.decoding = "async";
        const finish = (result: HTMLImageElement | null) => {
            image.onload = image.onerror = null;
            signal?.removeEventListener("abort", abort);
            resolve(result);
        };
        const abort = () => { finish(null); image.removeAttribute("src"); };
        if (signal?.aborted) {
            abort();
            return;
        }
        signal?.addEventListener("abort", abort, { once: true });
        image.onload = () => finish(image);
        image.onerror = () => finish(null);
        image.src = url;
        if (image.complete && image.naturalWidth)
            finish(image);
    });
}
export function fitCanvasBacking(canvas: SceneCanvas, width: number, height: number) {
    const oldW = canvas.width, oldH = canvas.height;
    if (oldW !== width && oldH !== height && oldW * height < width * oldH) {
        canvas.height = height;
        canvas.width = width;
    }
    else {
        if (oldW !== width)
            canvas.width = width;
        if (oldH !== height)
            canvas.height = height;
    }
}

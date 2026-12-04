import { exportPhoto } from "./engine.ts";
import type { Edit, Format } from "./model.ts";
import type { Photo } from "./session.ts";
export async function prepareExport(photo: Photo, edit: Edit, format: Format, quality: number, signal: AbortSignal, progress: (value: number) => void): Promise<Blob> {
    if (signal.aborted)
        throw new DOMException("Cancelled", "AbortError");
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined")
        return exportPhoto(photo.bitmap, photo.width, photo.height, edit, format, quality, signal, progress);
    let worker: Worker;
    try {
        worker = new Worker(new URL("/workers/5642f0723b996a79.js", import.meta.url), { type: "module" });
    }
    catch {
        return exportPhoto(photo.bitmap, photo.width, photo.height, edit, format, quality, signal, progress);
    }
    return new Promise<Blob>((resolve, reject) => {
        const cleanup = () => { worker.terminate(); signal.removeEventListener("abort", abort); };
        const abort = () => { cleanup(); reject(new DOMException("Cancelled", "AbortError")); };
        signal.addEventListener("abort", abort, { once: true });
        worker.onmessage = ({ data }: MessageEvent<{
            progress?: number;
            blob?: Blob;
            error?: string;
            fallback?: boolean;
        }>) => {
            if (data.progress !== undefined)
                progress(data.progress);
            if (data.fallback)
                fallback();
            else if (data.blob) {
                cleanup();
                resolve(data.blob);
            }
            else if (data.error) {
                cleanup();
                reject(new Error(data.error));
            }
        };
        const fallback = () => { cleanup(); void exportPhoto(photo.bitmap, photo.width, photo.height, edit, format, quality, signal, progress).then(resolve, reject); };
        worker.onerror = event => { event.preventDefault(); fallback(); };
        worker.onmessageerror = fallback;
        try {
            worker.postMessage({ source: photo.bitmap, width: photo.width, height: photo.height, edit, format, quality });
        }
        catch {
            fallback();
        }
    });
}
export function downloadPhoto(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob), anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.hidden = true;
    document.body.append(anchor);
    try {
        anchor.click();
    }
    finally {
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
}

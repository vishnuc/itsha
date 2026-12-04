const self = globalThis as unknown as DedicatedWorkerGlobalScope;
import { exportPhoto } from "./engine.ts";
import type { Edit, Format } from "./model.ts";
type Job = {
    source: ImageBitmap;
    width: number;
    height: number;
    edit: Edit;
    format: Format;
    quality: number;
};
const scope = globalThis as unknown as {
    onmessage: ((event: MessageEvent<Job>) => void) | null;
    postMessage: (message: unknown) => void;
};
scope.onmessage = async ({ data }) => {
    try {
        if (typeof OffscreenCanvas === "undefined" || typeof OffscreenCanvas.prototype.convertToBlob !== "function" || !new OffscreenCanvas(1, 1).getContext("2d")) {
            scope.postMessage({ fallback: true });
            return;
        }
        let previous = -1;
        const blob = await exportPhoto(data.source, data.width, data.height, data.edit, data.format, data.quality, undefined, value => {
            const progress = Math.round(value);
            if (progress !== previous) {
                previous = progress;
                scope.postMessage({ progress });
            }
        });
        scope.postMessage({ blob });
    }
    catch (error) {
        scope.postMessage({ error: error instanceof Error ? error.message : "The image could not be exported." });
    }
    finally {
        data.source.close();
    }
};

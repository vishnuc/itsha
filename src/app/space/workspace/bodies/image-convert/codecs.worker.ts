const self = globalThis as unknown as DedicatedWorkerGlobalScope;
import { BrowserDecodeError, decodeImage, encodeImage, thumbnail, type EncodeOptions } from "./codecs.ts";
export type Job = {
    action: "open" | "inspect" | "convert";
    file: File;
    options?: EncodeOptions;
    bitmap?: ImageBitmap;
};
export type Result = {
    bitmap?: ImageBitmap;
    blob?: Blob;
    width?: number;
    height?: number;
    error?: string;
    fallback?: boolean;
};
const scope = globalThis as unknown as {
    onmessage: ((event: MessageEvent<Job>) => void) | null;
    postMessage: (message: Result, transfer?: Transferable[]) => void;
};
scope.onmessage = async ({ data }) => {
    let bitmap = data.bitmap;
    try {
        if (typeof OffscreenCanvas === "undefined" || typeof OffscreenCanvas.prototype.convertToBlob !== "function" || !new OffscreenCanvas(1, 1).getContext("2d")) {
            scope.postMessage({ fallback: true });
            return;
        }
        bitmap ??= await decodeImage(data.file);
        const width = bitmap.width, height = bitmap.height;
        if (data.action === "open") {
            scope.postMessage({ bitmap, width, height }, [bitmap]);
            bitmap = undefined;
        }
        else {
            const blob = data.action === "inspect" ? await thumbnail(bitmap) : await encodeImage(bitmap, data.options!);
            scope.postMessage({ blob, width, height });
        }
    }
    catch (error) {
        if (error instanceof BrowserDecodeError && !data.bitmap)
            scope.postMessage({ fallback: true });
        else
            scope.postMessage({ error: error instanceof Error ? error.message : "This image could not be processed." });
    }
    finally {
        bitmap?.close();
    }
};

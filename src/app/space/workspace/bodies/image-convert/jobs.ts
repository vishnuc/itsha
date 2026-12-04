import { checkSize, decodeImage, decodeNative, encodeImage, heicMessage, isHeic, prepareImage, resizedSize, thumbnail, type EncodeOptions } from "./codecs.ts";
import type { Job, Result } from "./codecs.worker.ts";
const cancelled = () => new DOMException("Cancelled", "AbortError");
const check = (signal?: AbortSignal) => {
    if (signal?.aborted)
        throw cancelled();
};
async function local(job: Job, signal?: AbortSignal): Promise<Result> {
    check(signal);
    const bitmap = await decodeImage(job.file);
    try {
        check(signal);
        const width = bitmap.width, height = bitmap.height;
        if (job.action === "open")
            return { bitmap, width, height };
        if (job.action === "convert" && job.options!.format !== "ico") {
            const output = resizedSize(width, height, job.options!.resize);
            if (Math.max(width * height, output.width * output.height) > 4000000)
                throw new Error("Large image conversion needs image workers. Enable workers or choose an image under 4 megapixels.");
        }
        const blob = job.action === "inspect" ? await thumbnail(bitmap) : await encodeImage(bitmap, job.options!);
        check(signal);
        return { blob, width, height };
    }
    finally {
        if (job.action !== "open" || signal?.aborted)
            bitmap.close();
    }
}
async function run(job: Job, signal?: AbortSignal): Promise<Result> {
    check(signal);
    let worker: Worker;
    try {
        worker = new Worker(new URL("/workers/826691f3337a21f6.js", import.meta.url), { type: "module" });
    }
    catch {
        return local(job, signal);
    }
    return new Promise<Result>((resolve, reject) => {
        let done = false, fallingBack = false;
        const cleanup = () => { done = true; worker.terminate(); signal?.removeEventListener("abort", abort); };
        const abort = () => { cleanup(); reject(cancelled()); };
        const fail = (error: unknown) => {
            if (done)
                return;
            cleanup();
            reject(error);
        };
        const localFallback = () => {
            if (done)
                return;
            cleanup();
            void local(job, signal).then(resolve, reject);
        };
        signal?.addEventListener("abort", abort, { once: true });
        worker.onmessage = ({ data }: MessageEvent<Result>) => {
            if (done) {
                data.bitmap?.close();
                return;
            }
            if (data.fallback) {
                if (fallingBack || typeof OffscreenCanvas === "undefined" || typeof OffscreenCanvas.prototype.convertToBlob !== "function") {
                    localFallback();
                    return;
                }
                fallingBack = true;
                void decodeNative(job.file).then(bitmap => {
                    if (done) {
                        bitmap.close();
                        return;
                    }
                    try {
                        checkSize(bitmap.width, bitmap.height);
                        worker.postMessage({ ...job, bitmap }, [bitmap]);
                    }
                    catch (error) {
                        bitmap.close();
                        fail(error);
                    }
                }, fail);
            }
            else if (data.error)
                fail(new Error(data.error));
            else {
                cleanup();
                resolve(data);
            }
        };
        worker.onerror = event => { event.preventDefault(); localFallback(); };
        worker.onmessageerror = () => fail(new Error("The image worker could not return this file. Try a smaller image."));
        try {
            worker.postMessage(job);
        }
        catch {
            localFallback();
        }
        if (signal?.aborted)
            abort();
    });
}
async function preparedJob(file: File, action: Job["action"], options?: EncodeOptions, signal?: AbortSignal) {
    const prepared = await prepareImage(file);
    check(signal);
    try {
        return await run({ file: prepared, action, options }, signal);
    }
    catch (error) {
        if (error instanceof Error && error.name === "AbortError")
            throw error;
        if (isHeic(file) && error instanceof Error && /can.t open|could not decode|cannot read images/.test(error.message))
            throw new Error(heicMessage);
        throw error;
    }
}
export async function openImage(file: File, signal?: AbortSignal): Promise<ImageBitmap> {
    const result = await preparedJob(file, "open", undefined, signal);
    if (!result.bitmap)
        throw new Error("This browser could not return image pixels.");
    return result.bitmap;
}
export async function inspectImage(file: File, signal?: AbortSignal) {
    const result = await preparedJob(file, "inspect", undefined, signal);
    if (!result.blob || !result.width || !result.height)
        throw new Error("This browser could not make a preview.");
    return { thumbnail: result.blob, width: result.width, height: result.height };
}
export async function convertImage(file: File, options: EncodeOptions, signal?: AbortSignal) {
    const result = await preparedJob(file, "convert", options, signal);
    if (!result.blob)
        throw new Error("This browser could not write the image.");
    return result.blob;
}
export function download(blob: Blob, name: string) {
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
export async function downloadZip(files: {
    name: string;
    blob: Blob;
}[], signal: AbortSignal) {
    check(signal);
    let worker: Worker | undefined;
    try {
        worker = new Worker(new URL("/workers/915b0b8861e8763c.js", import.meta.url), { type: "module" });
    }
    catch { }
    if (worker) {
        const active = worker;
        const blob = await new Promise<Blob>((resolve, reject) => {
            const cleanup = () => { active.terminate(); signal.removeEventListener("abort", abort); };
            const abort = () => { cleanup(); reject(cancelled()); };
            signal.addEventListener("abort", abort, { once: true });
            active.onmessage = ({ data }: MessageEvent<{
                blob?: Blob;
                error?: string;
            }>) => {
                cleanup();
                if (data.blob)
                    resolve(data.blob);
                else
                    reject(new Error(data.error || "The ZIP could not be prepared."));
            };
            active.onerror = event => { event.preventDefault(); cleanup(); reject(new Error("This browser cannot prepare a ZIP here. Download the images individually.")); };
            active.onmessageerror = () => { cleanup(); reject(new Error("The ZIP could not be returned. Download the images individually.")); };
            try {
                active.postMessage(files);
            }
            catch {
                cleanup();
                reject(new Error("The ZIP could not be started. Download the images individually."));
            }
            if (signal.aborted)
                abort();
        });
        check(signal);
        download(blob, "converted-images.zip");
        return;
    }
    if (files.reduce((sum, file) => sum + file.blob.size, 0) > 4 * 1024 * 1024)
        throw new Error("Large ZIP downloads need image workers. Enable workers or download each image individually.");
    const { zip } = await import("fflate"), entries: Record<string, Uint8Array> = Object.create(null);
    for (const file of files) {
        check(signal);
        entries[file.name] = new Uint8Array(await file.blob.arrayBuffer());
    }
    check(signal);
    const bytes = await new Promise<Uint8Array>((resolve, reject) => {
        const abort = () => { terminate(); reject(cancelled()); };
        const terminate = zip(entries, { level: 0 }, (error, data) => {
            signal.removeEventListener("abort", abort);
            if (error)
                reject(error);
            else
                resolve(data);
        });
        signal.addEventListener("abort", abort, { once: true });
        if (signal.aborted)
            abort();
    });
    check(signal);
    download(new Blob([new Uint8Array(bytes).buffer], { type: "application/zip" }), "converted-images.zip");
}

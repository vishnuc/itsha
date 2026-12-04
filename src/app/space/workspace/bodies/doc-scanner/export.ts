"use client";
import { check, download } from "../collage/local-images.tsx";
export type Paper = "A4" | "Letter" | "Fit";
export async function pdfBlob(images: {
    blob: Blob;
    width: number;
    height: number;
}[], paper: Paper, signal: AbortSignal) {
    const { PDFDocument } = await import("pdf-lib"), pdf = await PDFDocument.create();
    for (const image of images) {
        check(signal);
        const jpg = await pdf.embedJpg(await image.blob.arrayBuffer());
        check(signal);
        const size: [
            number,
            number
        ] = paper === "A4" ? [595.28, 841.89] : paper === "Letter" ? [612, 792] : [image.width * 72 / 150, image.height * 72 / 150];
        if (paper !== "Fit" && image.width > image.height)
            size.reverse();
        const page = pdf.addPage(size), margin = paper === "Fit" ? 0 : 18, scale = Math.min((size[0] - margin * 2) / image.width, (size[1] - margin * 2) / image.height), width = image.width * scale, height = image.height * scale;
        page.drawImage(jpg, { x: (size[0] - width) / 2, y: (size[1] - height) / 2, width, height });
    }
    check(signal);
    const bytes = await pdf.save();
    check(signal);
    return new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" });
}
export async function zipBlob(files: {
    name: string;
    blob: Blob;
}[], signal: AbortSignal) {
    check(signal);
    let worker: Worker;
    try {
        worker = new Worker(new URL("/workers/ee8b831a2b397af8.js", import.meta.url), { type: "module" });
    }
    catch {
        throw new Error("This browser cannot create ZIP files here. Export pages as JPG individually.");
    }
    const blob = await new Promise<Blob>((resolve, reject) => {
        const cleanup = () => { worker.terminate(); signal.removeEventListener("abort", abort); };
        const abort = () => { cleanup(); reject(new DOMException("Cancelled", "AbortError")); };
        signal.addEventListener("abort", abort, { once: true });
        worker.onmessage = ({ data }: MessageEvent<{
            blob?: Blob;
            error?: string;
        }>) => {
            cleanup();
            if (data.blob)
                resolve(data.blob);
            else
                reject(new Error(data.error || "This ZIP could not be created."));
        };
        worker.onerror = event => { event.preventDefault(); cleanup(); reject(new Error("This browser cannot create ZIP files here. Export pages individually.")); };
        worker.onmessageerror = () => { cleanup(); reject(new Error("The ZIP could not be returned. Export pages individually.")); };
        try {
            worker.postMessage(files);
        }
        catch {
            cleanup();
            reject(new Error("This browser cannot start a ZIP worker. Export pages individually."));
        }
        if (signal.aborted)
            abort();
    });
    check(signal);
    return blob;
}
export async function pdfFile(images: {
    blob: Blob;
    width: number;
    height: number;
}[], paper: Paper, signal: AbortSignal) { download(await pdfBlob(images, paper, signal), "scanned-document.pdf"); }
export async function zipFile(files: {
    name: string;
    blob: Blob;
}[], signal: AbortSignal) { download(await zipBlob(files, signal), "scanned-pages.zip"); }

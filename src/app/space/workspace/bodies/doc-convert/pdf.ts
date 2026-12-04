import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { makeCanvas, WorkerCanvasFactory, WorkerFilterFactory } from "./surfaces.ts";
import { writeZip } from "./archive.ts";
import { type Local_58f2a647b436 } from "./model.ts";
export type PdfHandle = {
    task: PDFDocumentLoadingTask;
    doc: PDFDocumentProxy;
    dispose: () => void;
};
export const check = (signal?: AbortSignal) => {
    if (signal?.aborted)
        throw new DOMException("Cancelled", "AbortError");
};
const pause = () => new Promise<void>(r => setTimeout(r, 0));
export async function openPdf(bytes: Uint8Array, signal?: AbortSignal): Promise<PdfHandle> {
    if (typeof document !== "undefined" && !("Worker" in globalThis))
        throw new Error("This browser cannot read PDFs locally because web workers are unavailable.");
    const lib = await import("pdfjs-dist/legacy/build/pdf.mjs");
    check(signal);
    if (typeof document === "undefined") {
        const workerModule = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
        (globalThis as unknown as {
            pdfjsWorker: unknown;
        }).pdfjsWorker = workerModule;
    }
    lib.GlobalWorkerOptions.workerSrc = `/pdfjs/${lib.version}/pdf.worker.min.mjs`;
    const assets = `/pdfjs/${lib.version}/`, task = lib.getDocument({ data: bytes, CanvasFactory: WorkerCanvasFactory, FilterFactory: WorkerFilterFactory, useSystemFonts: false, disableFontFace: true, fontExtraProperties: true, useWorkerFetch: true, maxImageSize: 24000000, canvasMaxAreaInBytes: 64 * 1024 * 1024, enableXfa: false, useWasm: false,
        cMapUrl: `${assets}cmaps/`, cMapPacked: true, standardFontDataUrl: `${assets}standard_fonts/`, wasmUrl: `${assets}wasm/`, iccUrl: `${assets}iccs/` });
    const abort = () => { void task.destroy().catch(() => { }); };
    signal?.addEventListener("abort", abort, { once: true });
    task.onPassword = () => { abort(); };
    try {
        const doc = await task.promise;
        check(signal);
        if (doc.numPages > 500)
            throw new Error("Use a PDF with up to 500 pages.");
        return { task, doc, dispose: abort };
    }
    catch (e) {
        abort();
        check(signal);
        if (e instanceof Error && /password|destroyed/i.test(e.message))
            throw new Error("Password-protected PDFs are not supported. Open an unlocked copy.");
        throw e;
    }
    finally {
        signal?.removeEventListener("abort", abort);
    }
}
export async function pdfText(handle: PdfHandle, signal?: AbortSignal, progress?: (s: string) => void): Promise<Local_58f2a647b436> {
    return (await import("./pdf-layout.ts")).extractPdf(handle, "editable", signal, progress, false);
}
export function canvasBlob(canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg"): Promise<Blob> {
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob && blob.type === type ? resolve(blob) : reject(new Error(`This browser cannot write ${type === "image/png" ? "PNG" : "JPEG"} images.`)), type, .92));
}
export async function pdfImages(handle: PdfHandle, format: "png" | "jpeg", dpi: number, signal?: AbortSignal, progress?: (s: string) => void): Promise<Uint8Array<ArrayBuffer>> {
    const files: Record<string, Uint8Array> = {};
    let total = 0;
    for (let n = 1; n <= handle.doc.numPages; n++) {
        check(signal);
        progress?.(`Rendering page ${n} of ${handle.doc.numPages}`);
        const page = await handle.doc.getPage(n), canvas = makeCanvas(1, 1);
        try {
            const viewport = page.getViewport({ scale: dpi / 72 });
            if (viewport.width * viewport.height > 24000000 || viewport.width > 8192 || viewport.height > 8192)
                throw new Error("This page is too large at this resolution. Choose a lower resolution.");
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            const render = page.render({ canvas: canvas as unknown as HTMLCanvasElement, viewport, background: "#ffffff" }), cancel = () => render.cancel();
            signal?.addEventListener("abort", cancel, { once: true });
            try {
                await render.promise;
            }
            finally {
                signal?.removeEventListener("abort", cancel);
            }
            check(signal);
            const blob = await canvas.convertToBlob({ type: format === "png" ? "image/png" : "image/jpeg", quality: .94 });
            total += blob.size;
            if (total > 64 * 1024 * 1024)
                throw new Error("The page images exceed 64 MB. Choose a lower resolution or split this PDF.");
            files[`page-${String(n).padStart(3, "0")}.${format === "png" ? "png" : "jpg"}`] = new Uint8Array(await blob.arrayBuffer());
        }
        finally {
            canvas.width = canvas.height = 1;
            page.cleanup();
        }
        await pause();
    }
    check(signal);
    return writeZip(files);
}
export async function imagesPdf(files: File[], size: "a4" | "letter" | "fit", marginMm: number, signal?: AbortSignal, progress?: (s: string) => void): Promise<Uint8Array> {
    const { PDFDocument } = await import("pdf-lib"), pdf = await PDFDocument.create();
    for (const [index, file] of files.entries()) {
        check(signal);
        progress?.(`Adding image ${index + 1} of ${files.length}`);
        const bitmap = await createImageBitmap(file);
        let image;
        try {
            if (bitmap.width * bitmap.height > 24000000 || Math.max(bitmap.width, bitmap.height) > 8192)
                throw new Error(`${file.name} exceeds 24 megapixels or 8,192 pixels per side.`);
            if (/\.jpe?g$/i.test(file.name))
                image = await pdf.embedJpg(await file.arrayBuffer());
            else if (/\.png$/i.test(file.name))
                image = await pdf.embedPng(await file.arrayBuffer());
            else {
                const canvas = makeCanvas(bitmap.width, bitmap.height);
                try {
                    canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
                    image = await pdf.embedPng(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
                }
                finally {
                    canvas.width = canvas.height = 1;
                }
            }
        }
        finally {
            bitmap.close();
        }
        const margin = marginMm * 72 / 25.4, width = size === "fit" ? image.width * .75 + 2 * margin : size === "letter" ? 612 : 595.28, height = size === "fit" ? image.height * .75 + 2 * margin : size === "letter" ? 792 : 841.89;
        const scale = Math.min((width - 2 * margin) / image.width, (height - 2 * margin) / image.height);
        const page = pdf.addPage([width, height]);
        page.drawImage(image, { x: (width - image.width * scale) / 2, y: (height - image.height * scale) / 2, width: image.width * scale, height: image.height * scale });
        await pause();
    }
    check(signal);
    return pdf.save();
}

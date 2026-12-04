import { splitZip as splitCoreZip } from "./pdf-split.ts";
import { loadPdfJs } from "../others/pdf-engine.ts";
import { MAX_BYTES, canvasBlob, check, dimensions, fail, pause, progress, renderOptions, renderPage, writeContext, writePdf, type Page, type Session } from "./engine.ts";
let previewTail: Promise<void> = Promise.resolve();
export function pageImage(s: Session, page: Page, signal: AbortSignal, dpi = 96, jpegQuality?: number): Promise<Blob> {
    const result = previewTail.then(() => { check(signal); return renderImage(s, page, signal, dpi, jpegQuality); });
    previewTail = result.then(() => { }, () => { });
    return result;
}
async function renderImage(s: Session, page: Page, signal: AbortSignal, dpi: number, jpegQuality?: number): Promise<Blob> {
    const bytes = await writePdf(s, [page], signal, undefined, { index: s.pages.findIndex(p => p.id === page.id), total: s.pages.length });
    const { lib } = await loadPdfJs();
    check(signal);
    const task = lib.getDocument({ data: bytes, ...renderOptions(lib.version) });
    const cancel = () => { void task.destroy().catch(() => { }); };
    signal.addEventListener("abort", cancel, { once: true });
    try {
        check(signal);
        const doc = await task.promise, p = await doc.getPage(1), canvas = await renderPage(p, dpi / 72, p.rotate, signal);
        try {
            const blob = await canvasBlob(canvas, jpegQuality === undefined ? "image/png" : "image/jpeg", jpegQuality);
            check(signal);
            return blob;
        }
        finally {
            canvas.width = canvas.height = 1;
            p.cleanup();
        }
    }
    finally {
        signal.removeEventListener("abort", cancel);
        await task.destroy().catch(() => { });
    }
}
export type Compression = {
    method: "pack" | "raster";
    dpi: number;
    quality: number;
};
export function sourceBytes(s: Session) {
    const ids = new Set(s.pages.map(p => p.source));
    return [...s.sources.values()].reduce((n, f) => n + (ids.has(f.id) ? f.buffer.byteLength : 0), 0);
}
export const fileSize = (n: number) => n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`;
export async function compressPdf(s: Session, options: Compression, signal: AbortSignal) {
    const bytes = await writePdf(s, [...s.pages], signal);
    check(signal);
    if (options.method === "pack")
        return bytes;
    const { PDFDocument } = await import("pdf-lib"), out = await PDFDocument.create({ updateMetadata: false });
    const { lib } = await loadPdfJs();
    check(signal);
    const task = lib.getDocument({ data: bytes, ...renderOptions(lib.version) });
    const cancel = () => { void task.destroy().catch(() => { }); };
    signal.addEventListener("abort", cancel, { once: true });
    let total = 0;
    try {
        check(signal);
        const doc = await task.promise;
        for (let i = 0; i < s.pages.length; i++) {
            check(signal);
            progress(s, `Compressing page ${i + 1} of ${s.pages.length}`, i, s.pages.length);
            const p = await doc.getPage(i + 1), canvas = await renderPage(p, options.dpi / 72, p.rotate, signal);
            try {
                const blob = await canvasBlob(canvas, "image/jpeg", options.quality / 100);
                check(signal);
                total += blob.size;
                if (total > MAX_BYTES)
                    fail("This result needs more than 200 MB. Lower the DPI or export fewer pages.");
                const image = await out.embedJpg(await blob.arrayBuffer()), [w, h] = dimensions(s.pages[i]);
                out.addPage([w, h]).drawImage(image, { x: 0, y: 0, width: w, height: h });
            }
            finally {
                canvas.width = canvas.height = 1;
                p.cleanup();
            }
            await pause();
        }
        const details = s.options.details;
        if (!details.remove) {
            out.setTitle(details.title);
            out.setAuthor(details.author);
            out.setSubject(details.subject);
        }
        progress(s, "Finishing compressed PDF", s.pages.length, s.pages.length);
        const result = await out.save({ objectsPerTick: 25 });
        check(signal);
        return result;
    }
    finally {
        signal.removeEventListener("abort", cancel);
        await task.destroy().catch(() => { });
    }
}
export function splitZip(s: Session, groups: number[][], signal: AbortSignal): Promise<Blob> {
    return splitCoreZip(writeContext(s), groups, signal);
}

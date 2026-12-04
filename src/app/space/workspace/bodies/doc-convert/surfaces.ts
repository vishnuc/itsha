import type { PDFPageProxy } from "pdfjs-dist";
export function makeCanvas(width: number, height: number): OffscreenCanvas {
    if (typeof OffscreenCanvas === "undefined")
        throw new Error("This browser needs OffscreenCanvas for private document conversion. Try a recent browser.");
    if (width * height > 24000000 || width > 8192 || height > 8192)
        throw new Error("This page is too large to render. Use a smaller page or lower resolution.");
    return new OffscreenCanvas(Math.max(1, Math.ceil(width)), Math.max(1, Math.ceil(height)));
}
export class WorkerCanvasFactory {
    create(width: number, height: number) { const canvas = makeCanvas(width, height); return { canvas, context: canvas.getContext("2d", { willReadFrequently: true })! }; }
    reset(target: {
        canvas: OffscreenCanvas;
    }, width: number, height: number) { target.canvas.width = width; target.canvas.height = height; }
    destroy(target: {
        canvas: OffscreenCanvas | null;
        context: OffscreenCanvasRenderingContext2D | null;
    }) {
        if (target.canvas)
            target.canvas.width = target.canvas.height = 1;
        target.canvas = null;
        target.context = null;
    }
}
export class WorkerFilterFactory {
    addFilter() { return "none"; }
    addHCMFilter() { return "none"; }
    addAlphaFilter() { return "none"; }
    addLuminosityFilter() { return "none"; }
    addKnockoutFilter() { return "none"; }
    addHighlightHCMFilter() { return "none"; }
    addSelectionHCMFilter() { return "none"; }
    addSelectionFilter() { return "none"; }
    createSelectionStyle() { return null; }
    destroy() { }
}
export async function blobData(blob: Blob): Promise<string> {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (let i = 0; i < bytes.length; i += 8192)
        s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return `data:${blob.type};base64,${btoa(s)}`;
}
export async function rasterPage(page: PDFPageProxy, signal?: AbortSignal): Promise<string> {
    const unit = page.getViewport({ scale: 1 }), scale = Math.min(2, 8192 / Math.max(unit.width, unit.height), Math.sqrt(16000000 / (unit.width * unit.height))), viewport = page.getViewport({ scale }), canvas = makeCanvas(viewport.width, viewport.height);
    try {
        const render = page.render({ canvas: canvas as unknown as HTMLCanvasElement, viewport, background: "#ffffff" }), cancel = () => render.cancel();
        signal?.addEventListener("abort", cancel, { once: true });
        try {
            await render.promise;
        }
        finally {
            signal?.removeEventListener("abort", cancel);
        }
        return blobData(await canvas.convertToBlob({ type: "image/png" }));
    }
    finally {
        canvas.width = canvas.height = 1;
    }
}

import { escapeHtml, type MakerDocument } from "../kit-render.ts";
import type { QrDoc, Code } from "./model.ts";
const uri = (source: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
export async function png(source: string, size: number, background: string): Promise<Blob> {
    const image = new Image();
    const src = uri(source);
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("The image could not be created.")); image.src = src; });
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx)
        throw new Error("Image export is unavailable.");
    ctx.imageSmoothingEnabled = false;
    const scale = Math.max(1, Math.floor(Math.min(size / image.width, size / image.height))), width = image.width * scale, height = image.height * scale;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(image, Math.floor((size - width) / 2), Math.floor((size - height) / 2), width, height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("The image could not be created.")), "image/png"));
}
export function printQr(doc: QrDoc, codes: Code[], images: Record<string, string>): MakerDocument {
    const available = (doc.page === "a4" ? 210 : 215.9) - 28, width = Number(doc.printSize) + 8;
    const columns = doc.printMode === "one" ? 1 : Math.max(1, Math.floor(available / width));
    const rows = Array.from({ length: Math.ceil(codes.length / columns) }, (_, i) => `<section class="qr-print-row">${codes.slice(i * columns, (i + 1) * columns).map(c => `<figure><img src="${escapeHtml(uri(images[c.id]))}" alt="${escapeHtml(c.name)}"></figure>`).join("")}</section>`).join("");
    return { title: doc.title, page: { size: doc.page }, html: rows, css: `.qr-print-row{display:flex;align-items:center;justify-content:center;break-inside:avoid;${doc.printMode === "one" ? "min-height:230mm;break-after:page;" : ""}}.qr-print-row:last-child{break-after:auto}.qr-print-row figure{margin:0;flex:none;width:${width}mm;padding:4mm}.qr-print-row img{display:block;width:${doc.printSize}mm;height:auto}` };
}

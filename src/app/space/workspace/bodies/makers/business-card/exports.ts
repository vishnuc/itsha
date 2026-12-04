"use client";
import { escapeHtml as esc, type MakerDocument } from "../kit-render.ts";
import { cardDimensions, type CardDoc, type CardSide } from "./model.ts";
import { cardSvg } from "./svg.ts";
export function canPrintTen(doc: Pick<CardDoc, "size" | "page">): boolean { return doc.size === "us" && doc.page === "a4"; }
export async function exportLogo(doc: CardDoc): Promise<string | undefined> {
    if (!doc.logo || !doc.logos.front && !doc.logos.back)
        return undefined;
    const controller = new AbortController(), timer = window.setTimeout(() => controller.abort(), 12000);
    try {
        const response = await fetch(doc.logo, { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal });
        if (!response.ok || !/^image\/(png|jpe?g|webp|gif|avif|svg\+xml)(?:;|$)/i.test(response.headers.get("content-type") ?? ""))
            throw new Error("For export, use a direct PNG, JPEG, WebP, GIF, AVIF or SVG logo link that allows cross-origin access.");
        if (Number(response.headers.get("content-length")) > 4 * 1024 * 1024)
            throw new Error("Use a logo smaller than 4 MB for export.");
        const reader = response.body?.getReader();
        if (!reader)
            throw new Error("The logo could not be read.");
        const chunks: Uint8Array[] = [];
        let length = 0;
        for (;;) {
            const part = await reader.read();
            if (part.done)
                break;
            length += part.value.byteLength;
            if (length > 4 * 1024 * 1024) {
                await reader.cancel();
                throw new Error("Use a logo smaller than 4 MB for export.");
            }
            chunks.push(part.value);
        }
        const bytes = new Uint8Array(length);
        let offset = 0;
        for (const chunk of chunks) {
            bytes.set(chunk, offset);
            offset += chunk.length;
        }
        const blob = new Blob([bytes], { type: response.headers.get("content-type")!.split(";")[0] });
        return await new Promise<string>((resolve, reject) => { const file = new FileReader(); file.onload = () => resolve(String(file.result)); file.onerror = () => reject(new Error("The logo could not be prepared.")); file.readAsDataURL(blob); });
    }
    catch (error) {
        if (error instanceof Error && error.name !== "TypeError" && error.name !== "AbortError")
            throw error;
        throw new Error("The linked logo could not be exported. Use a direct image link with cross-origin access, or turn off the logo for both sides.");
    }
    finally {
        clearTimeout(timer);
    }
}
async function density300(blob: Blob): Promise<Blob> {
    const bytes = new Uint8Array(await blob.arrayBuffer()), chunk = new Uint8Array(21), view = new DataView(chunk.buffer);
    view.setUint32(0, 9);
    chunk.set([112, 72, 89, 115], 4);
    view.setUint32(8, 11811);
    view.setUint32(12, 11811);
    chunk[16] = 1;
    let crc = 0xffffffff;
    for (const byte of chunk.slice(4, 17)) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit++)
            crc = crc & 1 ? 0xedb88320 ^ crc >>> 1 : crc >>> 1;
    }
    view.setUint32(17, (crc ^ 0xffffffff) >>> 0);
    const parts: BlobPart[] = [bytes.slice(0, 8)];
    for (let offset = 8; offset + 12 <= bytes.length;) {
        const length = new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0), end = offset + length + 12;
        if (end > bytes.length)
            throw new Error("The PNG could not be prepared.");
        const type = String.fromCharCode(...bytes.slice(offset + 4, offset + 8));
        if (type !== "pHYs")
            parts.push(bytes.slice(offset, end));
        if (type === "IHDR")
            parts.push(chunk);
        offset = end;
    }
    return new Blob(parts, { type: "image/png" });
}
export async function cardPng(svg: string, doc: CardDoc): Promise<Blob> {
    const { width, height } = cardDimensions(doc), canvas = document.createElement("canvas");
    canvas.width = Math.round(width / 25.4 * 300);
    canvas.height = Math.round(height / 25.4 * 300);
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const context = canvas.getContext("2d");
        if (!context)
            throw new Error("PNG export is unavailable.");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("The PNG could not be created.")), "image/png"));
        return await density300(png);
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
export function cardPrintDocument(doc: CardDoc, qr?: boolean[][], logo?: string): MakerDocument {
    const dimensions = cardDimensions(doc), rotated = dimensions.height > dimensions.width;
    const width = Math.max(dimensions.width, dimensions.height), height = Math.min(dimensions.width, dimensions.height), fullWidth = width + 6, fullHeight = height + 6;
    const pageWidth = doc.page === "a4" ? 200 : 205.9, pageHeight = doc.page === "a4" ? 287 : 269.4;
    const count = doc.count === "10" && canPrintTen(doc) ? 10 : 8, rows = count / 2, gapX = 2, gapY = count === 10 ? .5 : 2;
    const startX = (pageWidth - fullWidth * 2 - gapX) / 2, startY = (pageHeight - fullHeight * rows - gapY * (rows - 1)) / 2;
    const sides: CardSide[] = doc.printSide === "both" ? ["front", "back"] : [doc.printSide];
    const html = sides.map(side => {
        const svg = cardSvg(doc, side, { bleed: true, qr, logo }).replace(/width="[^"]+mm" height="[^"]+mm"/, `width="${dimensions.width + 6}" height="${dimensions.height + 6}"`);
        const cards = Array.from({ length: count }, (_, i) => {
            const x = startX + i % 2 * (fullWidth + gapX), y = startY + Math.floor(i / 2) * (fullHeight + gapY);
            const crop = [[3, 3], [width + 3, 3], [3, height + 3], [width + 3, height + 3]].map(([cx, cy]) => {
                const dx = cx === 3 ? -1 : 1, dy = cy === 3 ? -1 : 1;
                return `<path d="M${cx + dx} ${cy}h${dx * 2}M${cx} ${cy + dy}v${dy * 2}"/>`;
            }).join("");
            return `<g transform="translate(${x} ${y})"><g${rotated ? ` transform="translate(${fullWidth} 0) rotate(90)"` : ""}>${svg}</g><g fill="none" stroke="#000000" stroke-width=".15">${crop}</g></g>`;
        }).join("");
        return `<section class="bcs-print-page" aria-label="${esc(`${side} card sheet`)}"><svg xmlns="http://www.w3.org/2000/svg" width="${pageWidth}mm" height="${pageHeight}mm" viewBox="0 0 ${pageWidth} ${pageHeight}"><title>${esc(`${doc.title} · ${side}`)}</title>${cards}</svg></section>`;
    }).join("");
    return { title: doc.title, html, page: { size: doc.page, margin: 5 }, css: `.bcs-print-page{width:${pageWidth}mm;height:${pageHeight}mm;break-inside:avoid;break-after:page}.bcs-print-page:last-child{break-after:auto}.bcs-print-page>svg{display:block;overflow:visible}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}` };
}

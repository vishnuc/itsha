import { escapeHtml as esc, writtenDate, writtenTime, type MakerDocument } from "../kit-render.ts";
import { FONTS, PALETTES, type LayoutDoc, type LayoutBlock } from "./model.ts";
export type Photos = Record<string, string>;
export type Qrs = Record<string, boolean[][]>;
export type Sheet = {
    label: string;
    svg: string;
    width: number;
    height: number;
    smallText?: boolean;
    notices?: string[];
};
export const PAPER = { a5: [148, 210], a4: [210, 297], a3: [297, 420], letter: [215.9, 279.4], tabloid: [279.4, 431.8] } as const;
const advance = (c: string) => /\s/.test(c) ? .34 : /[ilI.,!:'|]/.test(c) ? .32 : /[MW@%]/.test(c) ? .95 : c.codePointAt(0)! > 0x2ff ? 1 : /[A-Z]/.test(c) ? .8 : .64;
export function wrapText(value: string, width: number, fontSize: number): string[] {
    const result: string[] = [];
    for (const paragraph of value.split("\n")) {
        if (!paragraph) {
            result.push("");
            continue;
        }
        let line = "", length = 0;
        for (const word of paragraph.split(/(\s+)/)) {
            const size = Array.from(word).reduce((n, c) => n + advance(c) * fontSize, 0);
            if (line && length + size > width) {
                result.push(line.trimEnd());
                line = "";
                length = 0;
            }
            for (const c of Array.from(word)) {
                if (!line && /\s/.test(c))
                    continue;
                const step = advance(c) * fontSize;
                if (length + step > width && line) {
                    result.push(line);
                    line = "";
                    length = 0;
                }
                line += c;
                length += step;
            }
        }
        result.push(line.trimEnd());
    }
    return result;
}
export function svgText(lines: string[], x: number, y: number, size: number, color: string, font: string, weight = 400, lineHeight = 1.3): string {
    return `<text x="${x}" y="${y}" fill="${color}" font-family="${esc(font)}" font-size="${size}" font-weight="${weight}">${lines.map((line, i) => `<tspan x="${x}" dy="${i ? size * lineHeight : 0}">${esc(line)}</tspan>`).join("")}</text>`;
}
export function svgRoot(title: string, width: number, height: number, content: string): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}mm" height="${height}mm" viewBox="0 0 800 ${800 * height / width}" role="img"><title>${esc(title)}</title>${content}</svg>`;
}
export function localPhoto(value: string | undefined): string {
    return value && value.length <= 3000000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : "";
}
export const photoSvg = (src: string, x: number, y: number, width: number, height: number, description = "Photo") => localPhoto(src) ? `<image x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet" xlink:href="${esc(src)}"><title>${esc(description)}</title></image>` : "";
export function qrSvg(matrix: boolean[][], x: number, y: number, width: number): string {
    const unit = width / matrix.length;
    return `<g transform="translate(${x} ${y})"><rect width="${width}" height="${width}" fill="#FFFFFF"/><path fill="#000000" shape-rendering="crispEdges" d="${matrix.flatMap((row, y) => row.flatMap((on, x) => on ? [`M${x * unit} ${y * unit}h${unit}v${unit}h-${unit}z`] : [])).join("")}"/></g>`;
}
function blockText(block: LayoutBlock): string {
    return block.type === "details" ? [writtenDate(block.date), writtenTime(block.time), block.place].filter(Boolean).join(" · ") : block.text;
}
export function layoutSheet(doc: LayoutDoc, photos: Photos, qrs: Qrs): Sheet {
    const [width, height] = PAPER[doc.size], h = 800 * height / width, p = PALETTES.find(p => p.value === doc.palette)!, f = FONTS.find(f => f.value === doc.font)!;
    const alignment = doc.alignment === "auto" || !doc.alignment ? (doc.template === "event" ? "center" : "left") : doc.alignment;
    const center = alignment === "center", inset = doc.template === "menu" ? 82 : 58, available = 800 - inset * 2;
    const blocks = doc.blocks.filter(b => b.type === "image" ? !!localPhoto(photos[b.id]) : b.type === "qr" ? !!b.text && Object.hasOwn(qrs, b.text) : !!blockText(b));
    function measure(scale: number) {
        return blocks.map(b => {
            const size = ({ headline: 65, subhead: 28, body: 22, details: 22, price: 52, contact: 20, qr: 18, image: 0 })[b.type] * scale;
            const lines = b.type === "image" || b.type === "qr" ? [] : wrapText(blockText(b), available, size);
            const height = b.type === "image" ? 270 * scale : b.type === "qr" ? 158 * scale : lines.length * size * 1.3;
            return { block: b, lines, size, height, gap: (doc.spacing ?? 24) * scale };
        });
    }
    let scale = 1, measured = measure(scale);
    for (let n = 0; n < 80 && measured.reduce((n, b) => n + b.height + b.gap, 0) > h - 132; n++) {
        scale *= .9;
        measured = measure(scale);
    }
    const total = measured.reduce((n, b) => n + b.height + b.gap, 0);
    let y = center ? Math.max(74, (h - total) / 2) : 90;
    const content = measured.map(({ block, lines, size, height, gap }) => {
        const top = y;
        y += height + gap;
        if (block.type === "image")
            return photoSvg(photos[block.id], inset, top, available, height, block.text);
        if (block.type === "qr")
            return qrSvg(qrs[block.text], center ? (800 - height) / 2 : alignment === "right" ? 800 - inset - height : inset, top, height);
        const heading = block.type === "headline" || block.type === "price", ink = heading || block.type === "details" ? p.accent : p.ink;
        const typeface = heading ? f.heading : f.body;
        return `<g text-anchor="${center ? "middle" : alignment === "right" ? "end" : "start"}">${svgText(lines, center ? 400 : alignment === "right" ? 800 - inset : inset, top + size, size, ink, typeface, heading ? 700 : 400)}</g>`;
    }).join("");
    const decoration = doc.template === "lostfound" ? `<rect x="32" y="32" width="736" height="${h - 64}" fill="none" stroke="${p.accent}" stroke-width="4"/>`
        : doc.template === "sale" ? `<rect width="800" height="26" fill="${p.accent}"/><rect y="${h - 26}" width="800" height="26" fill="${p.accent}"/>`
            : doc.template === "menu" ? `<path d="M58 42H742M58 50H742M58 ${h - 50}H742M58 ${h - 42}H742" stroke="${p.accent}" stroke-width="2"/>`
                : doc.template === "class" ? `<rect x="0" y="0" width="18" height="${h}" fill="${p.accent}"/><rect x="58" y="42" width="120" height="8" fill="${p.accent}"/>`
                    : `<path d="M58 42H742" stroke="${p.accent}" stroke-width="5"/>`;
    const notices: string[] = [];
    if (!blocks.length)
        notices.push("This page is empty. Add text, a photo or a QR code.");
    if (blocks.some(b => b.type === "qr") && 158 * scale / 800 * width < 25)
        notices.push("QR codes are smaller than 25 mm. Shorten the page and check a printed copy.");
    return { label: doc.title, width, height, notices, smallText: scale < .72, svg: svgRoot(doc.title, width, height, `<rect width="800" height="${h}" fill="${p.paper}"/>${decoration}${content}`) };
}
export function sheetDocument(title: string, sheets: Sheet[]): MakerDocument {
    const first = sheets[0];
    if (!first)
        throw new Error("Add content before printing.");
    const sources = [...new Set(sheets.flatMap(s => Array.from(s.svg.matchAll(/(?:xlink:)?href="((?:data:image\/(?:png|jpeg|webp);base64,|blob:)[^"]+)"/g), m => m[1])))];
    const preload = `<div style="display:none">${sources.map(src => `<img src="${esc(src)}" alt="">`).join("")}</div>`;
    return { title, page: { size: "a4", margin: 5 }, html: preload + sheets.map(s => `<section class="lk-print" aria-label="${esc(s.label)}">${s.svg}</section>`).join(""), css: `@page{size:${first.width}mm ${first.height}mm;margin:0}body{margin:0}.lk-print{width:${first.width}mm;height:${first.height}mm;break-after:page;break-inside:avoid;overflow:hidden}.lk-print:last-child{break-after:auto}.lk-print>svg{display:block;width:100%;height:100%}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}` };
}
export async function pngDensity(blob: Blob, dpi: number): Promise<Blob> {
    const bytes = new Uint8Array(await blob.arrayBuffer()), chunk = new Uint8Array(21), view = new DataView(chunk.buffer);
    view.setUint32(0, 9);
    chunk.set([112, 72, 89, 115], 4);
    view.setUint32(8, Math.round(dpi / .0254));
    view.setUint32(12, Math.round(dpi / .0254));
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
export async function pngSheet(sheet: Sheet, dpi: number): Promise<Blob> {
    const canvas = document.createElement("canvas"), w = Math.round(sheet.width / 25.4 * dpi), h = Math.round(sheet.height / 25.4 * dpi);
    if (w * h > 18000000)
        throw new Error("This size is too large at this resolution. Choose 150 pixels per inch.");
    canvas.width = w;
    canvas.height = h;
    const url = URL.createObjectURL(new Blob([sheet.svg], { type: "image/svg+xml;charset=utf-8" }));
    try {
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
            const timer = window.setTimeout(() => { image.src = ""; reject(new Error("This browser took too long to render the PNG. Export SVG instead.")); }, 15000);
            image.onload = () => { clearTimeout(timer); resolve(); };
            image.onerror = () => { clearTimeout(timer); reject(new Error("This browser could not read the artwork. Export SVG instead.")); };
            image.src = url;
        });
        const context = canvas.getContext("2d");
        if (!context)
            throw new Error("This browser cannot create a PNG.");
        context.drawImage(image, 0, 0, w, h);
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
        if (!blob || blob.type !== "image/png")
            throw new Error("This browser cannot write a PNG at this size. Choose a lower resolution or print instead.");
        return await pngDensity(blob, dpi);
    }
    catch (error) {
        throw new Error(error instanceof Error && error.message.includes("browser") ? error.message : "This browser could not render the PNG. Choose a lower resolution or print instead.");
    }
    finally {
        URL.revokeObjectURL(url);
        canvas.width = canvas.height = 1;
    }
}

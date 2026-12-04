"use client";
import { escapeHtml as e, type MakerDocument } from "../kit-render.ts";
import { dimensionArt, furnitureArt, planBounds, roomDimensionsArt } from "./drawing.ts";
import { openingGeometry, type FloorPlanDoc } from "./model.ts";
const short = (s: string) => s.length > 28 ? s.slice(0, 27) + "…" : s;
export function floorPlanSvg(doc: FloorPlanDoc, options?: {
    x: number;
    y: number;
    w: number;
    h: number;
    width: string;
    height: string;
    notice?: boolean;
}): string {
    const b = options ?? { ...planBounds(doc), width: "1600", height: "1200" }, s = doc.unit === "ft" ? 1 / .3048 : 1, font = .16 * s;
    const rooms = doc.rooms.map(r => `<g><title>${e(r.name)}</title><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="#fafbfc" stroke="#374151" stroke-width="${.05 * s}"/><text x="${r.x + r.w / 2}" y="${r.y + r.h / 2 - font}" font-size="${Math.min(font, r.w / Math.max(4, short(r.name).length) * 1.5)}" text-anchor="middle">${e(short(r.name))}</text><text x="${r.x + r.w / 2}" y="${r.y + r.h / 2 + font * .5}" font-size="${Math.min(font * .8, r.w / 28)}" text-anchor="middle">${r.w} × ${r.h} ${e(doc.unit)} · ${Number((r.w * r.h).toFixed(2))} ${e(doc.unit)}²</text></g>`).join("");
    const walls = doc.walls.map(w => `<path d="M${w.x1} ${w.y1}L${w.x2} ${w.y2}" stroke="#17212b" stroke-width="${.12 * s}"/>`).join("");
    const openings = [...doc.doors, ...doc.windows].map(p => {
        const g = openingGeometry(p, doc.walls), half = p.w / 2;
        return `<g transform="translate(${g.x} ${g.y}) rotate(${g.angle})" fill="none" stroke="#244b73" stroke-width="${.025 * s}"><path d="M${-half} 0H${half}" stroke="white" stroke-width="${.17 * s}"/>${p.kind === "door" ? `<path d="M${-half} 0v${-p.w}M${half} 0A${p.w} ${p.w} 0 0 0 ${-half} ${-p.w}"/>` : `<path d="M${-half} ${-.04 * s}H${half}M${-half} ${.04 * s}H${half}"/>`}</g>`;
    }).join("");
    const items = doc.items.map(p => `<g transform="translate(${p.x + p.w / 2} ${p.y + p.h / 2}) rotate(${p.rotation}) translate(${-p.w / 2} ${-p.h / 2})" color="#53606b"><rect width="${p.w}" height="${p.h}" rx="${.03 * s}" fill="#edf1f4" stroke="#53606b" stroke-width="${.025 * s}"/><g fill="none" stroke="currentColor" stroke-width="${.02 * s}">${furnitureArt(p.kind, p.w, p.h)}</g><text x="${p.w / 2}" y="${p.h / 2}" text-anchor="middle" dominant-baseline="middle" font-size="${Math.min(font * .8, p.w / Math.max(4, (p.label || p.kind).length) * 1.5)}">${e(p.label || p.kind)}</text></g>`).join("");
    const measures = `<g stroke="#7c8c99" stroke-width="${.015 * s}" fill="#53606b">${roomDimensionsArt(doc.rooms, doc.unit, .25 * s, .13 * s)}${doc.walls.map(w => dimensionArt(w.x1, w.y1, w.x2, w.y2, doc.unit, -.25 * s, .13 * s)).join("")}</g>`;
    const notice = options?.notice !== false ? `<text x="${b.x + .1 * s}" y="${b.y + b.h - .1 * s}" font-size="${Math.min(.14 * s, b.w / 35)}">Not a construction drawing</text>` : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${b.width}" height="${b.height}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" style="font-family:system-ui,sans-serif;fill:#17212b"><title>${e(doc.title)}</title><desc>Rough personal layout. Not a construction drawing.</desc><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="white"/>${rooms}${walls}${items}${openings}${measures}${notice}</svg>`;
}
export async function floorPlanPng(doc: FloorPlanDoc): Promise<Blob> {
    const b = planBounds(doc), scale = 2400 / Math.max(b.w, b.h), width = Math.max(1, Math.round(b.w * scale)), height = Math.max(1, Math.round(b.h * scale));
    const svg = floorPlanSvg(doc, { ...b, width: String(width), height: String(height) }), url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const image = new Image(), canvas = document.createElement("canvas");
    try {
        await new Promise<void>((resolve, reject) => {
            const timer = window.setTimeout(() => reject(new Error("The plan could not be rendered as PNG. Export SVG instead.")), 15000);
            image.onload = () => { clearTimeout(timer); resolve(); };
            image.onerror = () => { clearTimeout(timer); reject(new Error("This browser cannot render the plan as PNG. Export SVG instead.")); };
            image.src = url;
        });
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx)
            throw new Error("This browser cannot export PNG. Export SVG instead.");
        ctx.drawImage(image, 0, 0);
        if (typeof canvas.toBlob !== "function")
            throw new Error("This browser cannot write PNG. Export SVG instead.");
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
        if (!blob || blob.type !== "image/png")
            throw new Error("This browser cannot write PNG. Export SVG instead.");
        return blob;
    }
    finally {
        URL.revokeObjectURL(url);
        image.src = "";
        canvas.width = 1;
        canvas.height = 1;
    }
}
export function floorPlanDocument(doc: FloorPlanDoc, scale: number): MakerDocument {
    if (![25, 50, 100, 200].includes(scale))
        throw new Error("Choose a print scale between 1:25 and 1:200.");
    const b = planBounds(doc), { mm, tileW, tileH, columns, rows, count } = floorPrintLayout(doc, scale);
    if (count > 64)
        throw new Error(`This plan needs ${count} pages at 1:${scale}. Choose a smaller print scale or reduce the plan extent.`);
    const tiles = Array.from({ length: count }, (_, i) => {
        const col = i % columns, row = Math.floor(i / columns), x = b.x + col * tileW, y = b.y + row * tileH;
        const ruler = doc.unit === "ft" ? 5 : 1, rulerMm = ruler * mm;
        return `<section class="fp-sheet"><h1>${e(doc.title || "Floor plan")}</h1><p>1:${scale} · ${e(doc.unit)} · Tile ${col + 1}, ${row + 1} of ${columns} × ${rows} · Not a construction drawing</p>${floorPlanSvg(doc, { x, y, w: tileW, h: tileH, width: "184mm", height: "244mm", notice: false })}<div class="fp-ruler" style="width:${rulerMm}mm"></div><small>${ruler} ${e(doc.unit)} · Print at actual size, scaling off. Match tile edges to assemble.</small></section>`;
    }).join("");
    return { title: doc.title, page: { size: "a4", margin: 10 }, html: tiles, css: `.fp-sheet{width:184mm;break-after:page}.fp-sheet:last-child{break-after:auto}.fp-sheet h1{font-size:14px;margin:0 0 1mm}.fp-sheet p{font-size:9px;margin:0 0 2mm;line-height:1.3}.fp-sheet svg{display:block;max-width:none}.fp-ruler{height:1mm;border-left:1px solid black;border-right:1px solid black;border-bottom:1px solid black;margin-top:2mm}small{font-size:8px}` };
}
export function floorPrintLayout(doc: FloorPlanDoc, scale: number) {
    const b = planBounds(doc), mm = (doc.unit === "ft" ? 304.8 : 1000) / scale, tileW = 184 / mm, tileH = 244 / mm;
    const columns = Math.ceil(b.w / tileW), rows = Math.ceil(b.h / tileH);
    return { mm, tileW, tileH, columns, rows, count: columns * rows };
}
export function floorPlanOverview(doc: FloorPlanDoc): MakerDocument {
    return { title: doc.title || "Floor plan", page: { size: "a4", margin: 12 }, html: `<h1>${e(doc.title || "Floor plan")}</h1><p>Overview · ${e(doc.unit)} · Not to scale</p><figure>${floorPlanSvg(doc)}</figure><h2>Rooms</h2><table><thead><tr><th>Room</th><th>Dimensions (${e(doc.unit)})</th><th>Area (${e(doc.unit)}²)</th></tr></thead><tbody>${doc.rooms.map(r => `<tr><td>${e(r.name || "Room")}</td><td>${r.w} × ${r.h}</td><td>${Number((r.w * r.h).toFixed(2))}</td></tr>`).join("")}</tbody></table><p>Room areas are added separately; overlapping areas are counted more than once.</p>`, css: "h1{font-size:22px;margin:0}p{color:#53606b}figure{margin:5mm 0;break-inside:avoid}figure svg{display:block;width:100%;height:auto;max-height:210mm}th,td{text-align:left;padding:8px;border-bottom:1px solid #dce1e5;overflow-wrap:anywhere}table{table-layout:fixed}h2{font-size:16px}" };
}

import { openingGeometry, type FloorPlanDoc, type ItemKind } from "./model.ts";
import type { Bounds } from "../seating/stage.tsx";
export function planBounds(doc: FloorPlanDoc): Bounds {
    const xs: number[] = [], ys: number[] = [], add = (x: number, y: number) => { xs.push(x); ys.push(y); };
    doc.rooms.forEach(r => { add(r.x, r.y); add(r.x + r.w, r.y + r.h); });
    doc.walls.forEach(w => { add(w.x1, w.y1); add(w.x2, w.y2); });
    [...doc.doors, ...doc.windows].forEach(p => { const g = openingGeometry(p, doc.walls); add(g.x - p.w, g.y - p.w); add(g.x + p.w, g.y + p.w); });
    doc.items.forEach(p => {
        const a = p.rotation * Math.PI / 180;
        for (const dx of [-p.w / 2, p.w / 2])
            for (const dy of [-p.h / 2, p.h / 2])
                add(p.x + p.w / 2 + dx * Math.cos(a) - dy * Math.sin(a), p.y + p.h / 2 + dx * Math.sin(a) + dy * Math.cos(a));
    });
    if (!xs.length)
        return { x: 0, y: 0, w: doc.unit === "ft" ? 26 : 8, h: doc.unit === "ft" ? 20 : 6 };
    const margin = doc.unit === "ft" ? 1.5 : .5, x = Math.min(...xs) - margin, y = Math.min(...ys) - margin;
    return { x, y, w: Math.max(1, Math.max(...xs) - x + margin), h: Math.max(1, Math.max(...ys) - y + margin) };
}
export function furnitureArt(kind: ItemKind, w: number, h: number): string {
    const rect = (x: number, y: number, width: number, height: number, r = 0) => `<rect x="${x}" y="${y}" width="${Math.max(0, width)}" height="${Math.max(0, height)}" rx="${r}"/>`;
    const line = (x1: number, y1: number, x2: number, y2: number) => `<path d="M${x1} ${y1}L${x2} ${y2}"/>`;
    const ellipse = (cx: number, cy: number, rx: number, ry: number) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
    const pad = Math.min(w, h) * .12;
    switch (kind) {
        case "bed": return rect(pad, pad, w * .34, h * .18, pad / 3) + rect(w * .54, pad, w * .34, h * .18, pad / 3) + line(0, h * .34, w, h * .34);
        case "sofa": return rect(pad, h * .16, w - 2 * pad, h * .6, pad) + line(w / 2, h * .16, w / 2, h * .76) + line(pad, h * .8, w - pad, h * .8);
        case "chair": return rect(w * .15, h * .2, w * .7, h * .6, pad) + line(w * .15, h * .2, w * .85, h * .2);
        case "table": return [pad, w - pad].flatMap(x => [pad, h - pad].map(y => ellipse(x, y, pad / 3, pad / 3))).join("");
        case "desk": return line(0, h * .78, w, h * .78) + rect(w * .7, h * .1, w * .23, h * .56);
        case "wardrobe": return line(w / 2, 0, w / 2, h) + line(w * .45, h / 2, w * .55, h / 2);
        case "fridge": return line(0, h * .3, w, h * .3) + line(w * .85, h * .5, w * .85, h * .75);
        case "stove": return [.27, .73].flatMap(x => [.27, .73].map(y => ellipse(w * x, h * y, w * .15, h * .15))).join("");
        case "sink": return ellipse(w / 2, h * .55, w * .35, h * .3) + line(w / 2, 0, w / 2, h * .3);
        case "toilet": return rect(w * .15, h * .06, w * .7, h * .25, pad / 2) + ellipse(w / 2, h * .63, w * .35, h * .28);
        case "bath": return rect(pad, pad, w - 2 * pad, h - 2 * pad, Math.min(w, h) * .3) + ellipse(w / 2, h * .18, pad / 4, pad / 4);
        case "shower": return line(0, 0, w, h) + line(w, 0, 0, h) + ellipse(w / 2, h / 2, pad / 2, pad / 2);
        case "plant": return ellipse(w / 2, h / 2, w * .35, h * .35) + line(w / 2, h * .15, w / 2, h * .85) + line(w * .15, h / 2, w * .85, h / 2);
        case "rug": return rect(pad / 2, pad / 2, w - pad, h - pad, pad / 2);
        case "tv": return line(w * .2, h * .5, w * .8, h * .5);
        default: return "";
    }
}
export function dimensionArt(x1: number, y1: number, x2: number, y2: number, unit: FloorPlanDoc["unit"], offset: number, font: number) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (length < .001)
        return "";
    let angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    const flip = angle > 90 || angle < -90;
    if (flip)
        angle += 180;
    const a = (angle * Math.PI) / 180, tick = font * .45, label = `${Number(length.toFixed(2))} ${unit}`;
    const x = (x1 + x2) / 2 - Math.sin(a) * offset, y = (y1 + y2) / 2 + Math.cos(a) * offset;
    return `<g transform="translate(${x} ${y}) rotate(${angle})"><path d="M${-length / 2} ${-tick}v${tick * 2}M${-length / 2} 0H${length / 2}M${length / 2} ${-tick}v${tick * 2}" fill="none"/><text x="0" y="${-font * .4}" text-anchor="middle" font-size="${font}" stroke="none">${label}</text></g>`;
}
export function roomDimensionsArt(rooms: FloorPlanDoc["rooms"], unit: FloorPlanDoc["unit"], offset: number, font: number) {
    const eps = 1e-6, band = Math.max(offset, eps);
    const overlap = (a1: number, a2: number, b1: number, b2: number) => Math.min(a2, b2) - Math.max(a1, b1) > eps;
    const taken = (r: FloorPlanDoc["rooms"][number], side: "top" | "bottom" | "left" | "right") => rooms.some(o => o !== r && (side === "top" ? overlap(o.x, o.x + o.w, r.x, r.x + r.w) && o.y < r.y - eps && o.y + o.h > r.y - band
        : side === "bottom" ? overlap(o.x, o.x + o.w, r.x, r.x + r.w) && o.y + o.h > r.y + r.h + eps && o.y < r.y + r.h + band
            : side === "left" ? overlap(o.y, o.y + o.h, r.y, r.y + r.h) && o.x < r.x - eps && o.x + o.w > r.x - band
                : overlap(o.y, o.y + o.h, r.y, r.y + r.h) && o.x + o.w > r.x + r.w + eps && o.x < r.x + r.w + band));
    return rooms.map(r => {
        const width = !taken(r, "top") ? dimensionArt(r.x, r.y, r.x + r.w, r.y, unit, -offset, font) : !taken(r, "bottom") ? dimensionArt(r.x, r.y + r.h, r.x + r.w, r.y + r.h, unit, offset, font) : "";
        const depth = !taken(r, "left") ? dimensionArt(r.x, r.y, r.x, r.y + r.h, unit, offset, font) : !taken(r, "right") ? dimensionArt(r.x + r.w, r.y, r.x + r.w, r.y + r.h, unit, -offset, font) : "";
        return width + depth;
    }).join("");
}

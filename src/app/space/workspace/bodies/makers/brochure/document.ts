import { FONTS, PALETTES } from "../layout-kit/model.ts";
import { photoSvg, svgRoot, svgText, wrapText, type Photos, type Sheet } from "../layout-kit/art.ts";
import type { BrochureDoc } from "./model.ts";
export function brochureSheets(doc: BrochureDoc, photos: Photos): Sheet[] {
    const width = doc.size === "a4" ? 297 : 279.4, height = doc.size === "a4" ? 210 : 215.9, h = 800 * height / width;
    const p = PALETTES.find(p => p.value === doc.palette)!, font = FONTS.find(f => f.value === doc.font)!;
    const short = (800 - 8) / 3, full = (800 - short) / 2;
    const orders = doc.fold === "tri" ? [[4, 5, 0], [1, 2, 3]] : [[3, 0], [1, 2]];
    return orders.map((order, side) => {
        const widths = doc.fold === "tri" ? side === 0 ? [short, full, full] : [full, full, short] : [400, 400];
        let x = 0, smallText = false;
        const panels = order.map((index, position) => {
            const panel = doc.panels[index], w = widths[position], start = x;
            x += w;
            const contentWidth = w - 46, photo = photos[panel.id], photoHeight = photo ? 125 : 0;
            let scale = 1, heading: string[] = [], body: string[] = [], contact: string[] = [];
            for (let n = 0; n < 100; n++) {
                heading = panel.heading ? wrapText(panel.heading, contentWidth, 32 * scale) : [];
                body = panel.body ? wrapText(panel.body, contentWidth, 17 * scale) : [];
                contact = panel.contact ? wrapText(panel.contact, contentWidth, 15 * scale) : [];
                if (heading.length * 40 * scale + body.length * 24 * scale + contact.length * 21 * scale + photoHeight + 70 <= h - 76)
                    break;
                scale *= .92;
            }
            if (scale < .72)
                smallText = true;
            let y = 55;
            const head = svgText(heading, start + 23, y, 32 * scale, p.accent, font.heading, 700, 1.25);
            y += heading.length * 40 * scale + (heading.length ? 20 : 0);
            const image = photo ? photoSvg(photo, start + 23, y, contentWidth, photoHeight) : "";
            y += photoHeight + (photo ? 18 : 0);
            const copy = svgText(body, start + 23, y, 17 * scale, p.ink, font.body, 400, 24 / 17);
            y += body.length * 24 * scale + (body.length ? 22 : 0);
            const footer = svgText(contact, start + 23, y, 15 * scale, p.accent, font.body, 400, 1.4);
            return `<g><rect x="${start}" width="${w}" height="${h}" fill="${index === 0 ? p.wash : p.paper}"/><path d="M${start + 23} 28h${contentWidth}" stroke="${p.accent}" stroke-width="3"/>${head}${image}${copy}${footer}</g>`;
        }).join("");
        let offset = 0;
        const guides = doc.guides ? widths.slice(0, -1).map(w => {
            offset += w;
            return `<g><path d="M${offset} 0V${h}" stroke="${p.accent}" stroke-width="1" stroke-dasharray="5 5"/><rect x="${offset - 28}" y="${h - 20}" width="56" height="16" fill="${p.paper}"/>${svgText(["Fold here"], offset - 25, h - 8, 10, p.ink, "system-ui, sans-serif")}</g>`;
        }).join("") : "";
        const label = side === 0 ? "Outside" : "Inside";
        return { label, width, height, smallText, svg: svgRoot(`${doc.title} · ${label}`, width, height, panels + guides) };
    });
}

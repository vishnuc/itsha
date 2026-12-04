import { escapeHtml as esc } from "../kit-render.ts";
import { CARD_FIELDS, FONTS, cardDimensions, type CardDoc, type CardSide } from "./model.ts";
export type CardSvgOptions = {
    guide?: boolean;
    bleed?: boolean;
    qr?: boolean[][];
    logo?: string;
};
type TextLine = {
    text: string;
    size: number;
    weight: string;
    gap: number;
};
function wrap(value: string, width: number, size: number, mono: boolean): string[] {
    const result: string[] = [];
    let line = "", length = 0;
    const measure = (character: string) => /[\u2e80-\uffef]/u.test(character) || (character.codePointAt(0) ?? 0) > 0xffff ? size * 1.1 : size * (mono ? .63 : /[MWmw@%&]/.test(character) ? 1 : /[ilI.,' ]/.test(character) ? .35 : /[A-Z]/.test(character) ? .85 : .7);
    for (const word of value.replace(/\s+/g, " ").trim().split(/(?<=\s)/)) {
        const wordWidth = Array.from(word).reduce((n, c) => n + measure(c), 0);
        if (line && length + wordWidth > width) {
            result.push(line.trimEnd());
            line = "";
            length = 0;
        }
        const pieces = wordWidth > width ? word.split(/(?=[@.])|(?<=[\/\-_:?&=#+])/).filter(Boolean) : [word];
        for (const piece of pieces) {
            const pieceWidth = Array.from(piece).reduce((n, c) => n + measure(c), 0);
            if (line && pieces.length > 1 && pieceWidth <= width && length + pieceWidth > width) {
                result.push(line);
                line = "";
                length = 0;
            }
            for (const character of piece) {
                const n = measure(character);
                if (line && length + n > width) {
                    result.push(line);
                    line = "";
                    length = 0;
                }
                line += character;
                length += n;
            }
        }
    }
    if (line.trim())
        result.push(line.trimEnd());
    return result;
}
function layout(doc: CardDoc, side: CardSide, hasQr: boolean) {
    const { width, height } = cardDimensions(doc), portrait = height > width, centred = doc.template === "centred";
    const split = doc.template === "split", monogram = doc.template === "monogram";
    const left = split ? width * .25 + 4 : doc.template === "sidebar" ? 8 : 4;
    let top = 5, availableWidth = width - left - 4, availableHeight = height - 10;
    const logo = !!doc.logo && doc.logos[side];
    if ((logo && !split) || monogram) {
        top += monogram ? 16 : 11;
        availableHeight -= monogram ? 16 : 11;
    }
    const qrSize = Math.min(28, width * .42, height * .48);
    if (hasQr) {
        if (portrait)
            availableHeight -= qrSize + 4;
        else
            availableWidth -= qrSize + 4;
    }
    const fields = CARD_FIELDS.filter(f => doc.visible[side][f.key] && doc.fields[f.key]);
    let scale = 1, lines: TextLine[] = [];
    for (let pass = 0; pass < 8; pass++) {
        lines = fields.flatMap(f => {
            const base = f.key === "name" ? doc.template === "typographic" ? 5.5 : 4.2 : f.key === "company" ? 3 : 2.65;
            const values = wrap(doc.fields[f.key], availableWidth, base * scale, doc.font === "mono");
            return values.map((text, index) => ({ text, size: base * scale, weight: f.key === "name" ? String(Math.max(600, Number(doc.weight))) : doc.weight, gap: index === values.length - 1 ? 1.05 * scale : .15 * scale }));
        });
        const used = lines.reduce((n, line) => n + line.size * 1.25 + line.gap, 0);
        if (used <= availableHeight || !used)
            break;
        scale *= Math.min(.94, availableHeight / used);
    }
    const used = lines.reduce((n, line) => n + line.size * 1.25 + line.gap, 0);
    const y = centred ? top + Math.max(0, (availableHeight - used) / 2) : top;
    return { width, height, left, top: y, availableWidth, centred, lines, scale, qrSize, logo, split, monogram };
}
export function cardTextScale(doc: CardDoc, side: CardSide): number { return layout(doc, side, side === "back" && doc.qr !== "none").scale; }
export function cardSvg(doc: CardDoc, side: CardSide, options: CardSvgOptions = {}): string {
    const qr = side === "back" ? options.qr : undefined, l = layout(doc, side, !!qr), { width: w, height: h } = l, bleed = options.bleed ? 3 : 0;
    const rect = (x: number, y: number, width: number, height: number, fill: string) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${esc(fill)}"/>`;
    const sideName = [doc.visible[side].name ? doc.fields.name : "", doc.visible[side].company ? doc.fields.company : ""].filter(Boolean).join(" — ") || "Business card";
    const initials = (doc.visible[side].name && doc.fields.name ? doc.fields.name : doc.visible[side].company ? doc.fields.company : "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase();
    let shapes = rect(-bleed, -bleed, w + bleed * 2, h + bleed * 2, doc.background);
    if (l.split)
        shapes += rect(-bleed, -bleed, w * .25 + bleed, h + bleed * 2, doc.accent);
    if (doc.template === "sidebar")
        shapes += rect(-bleed, -bleed, 4 + bleed, h + bleed * 2, doc.accent);
    if (doc.template === "bordered")
        shapes += `<rect x="1.6" y="1.6" width="${w - 3.2}" height="${h - 3.2}" fill="none" stroke="${esc(doc.accent)}" stroke-width=".45"/>`;
    if (doc.template === "dark")
        shapes += rect(4, h - 3.3, w - 8, .6, doc.accent);
    if (doc.template === "typographic")
        shapes += rect(4, 2.8, w - 8, .45, doc.accent);
    if (doc.template === "minimal" || doc.template === "centred")
        shapes += rect(l.centred ? w / 2 - 8 : 4, h - 3.4, 16, .4, doc.accent);
    if (l.monogram)
        shapes += `<circle cx="${l.centred ? w / 2 : 10}" cy="11" r="6" fill="none" stroke="${esc(doc.accent)}" stroke-width=".5"/><text x="10" y="12.6" text-anchor="middle" font-family="${esc(FONTS[doc.font])}" font-size="4" font-weight="600" fill="${esc(doc.text)}">${esc(initials)}</text>`;
    if (l.logo) {
        const x = l.split ? 3 : l.centred ? w / 2 - 9 : l.left, logoWidth = l.split ? w * .25 - 6 : 18;
        shapes += `<image href="${esc(options.logo ?? doc.logo)}" x="${x}" y="${l.split ? h / 2 - 5 : 4}" width="${logoWidth}" height="8" preserveAspectRatio="xMidYMid meet"/>`;
    }
    let y = l.top;
    const text = l.lines.map(line => { y += line.size; const result = `<text x="${l.centred ? l.left + l.availableWidth / 2 : l.left}" y="${y}" text-anchor="${l.centred ? "middle" : "start"}" font-family="${esc(FONTS[doc.font])}" font-size="${line.size}" font-weight="${line.weight}" fill="${esc(doc.text)}">${esc(line.text)}</text>`; y += line.size * .25 + line.gap; return result; }).join("");
    let qrSvg = "";
    if (qr?.length) {
        const border = 4, size = qr.length + border * 2, step = l.qrSize / size, x = w - l.qrSize - 4, top = h - l.qrSize - 4;
        qrSvg = rect(x, top, l.qrSize, l.qrSize, "#FFFFFF") + `<g fill="#000000" shape-rendering="crispEdges">${qr.flatMap((row, r) => row.map((black, c) => black ? `<rect x="${x + (c + border) * step}" y="${top + (r + border) * step}" width="${step}" height="${step}"/>` : "")).join("")}</g>`;
    }
    const guide = options.guide ? `<rect x="3" y="3" width="${w - 6}" height="${h - 6}" fill="none" stroke="${esc(doc.text)}" stroke-opacity=".45" stroke-width=".2" stroke-dasharray="1 .8"/>` : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w + bleed * 2}mm" height="${h + bleed * 2}mm" viewBox="${-bleed} ${-bleed} ${w + bleed * 2} ${h + bleed * 2}" role="img" aria-label="${esc(`${sideName}, ${side}`)}"><title>${esc(`${sideName} · ${side}`)}</title>${shapes}${text}${qrSvg}${guide}</svg>`;
}

import { escapeHtml } from "../format.ts";
import { SLIDE_FONTS, type Slide, type SlidesDoc } from "./model.ts";
export const PALETTE = {
    light: { background: "#FFFFFF", text: "#1B2936", muted: "#526372", accent: "#286B80" },
    dark: { background: "#17212B", text: "#F5F7FA", muted: "#B3C3D0", accent: "#7CD5CA" },
    ocean: { background: "#073E52", text: "#F1FAFC", muted: "#BCDCE5", accent: "#75E0DA" },
    sand: { background: "#F5EDE0", text: "#3F3327", muted: "#71604C", accent: "#975124" },
    mono: { background: "#FAFAFA", text: "#181818", muted: "#555555", accent: "#181818" },
} as const;
export type TextKey = "title" | "subtitle" | "body" | "bullets";
export type Paragraph = {
    text: string;
    lines: string[];
    bullet: boolean;
};
export type TextBox = {
    key: TextKey;
    x: number;
    y: number;
    w: number;
    h: number;
    size: number;
    lineHeight: number;
    font: string;
    bold: boolean;
    color: string;
    align: "left" | "center";
    paragraphs: Paragraph[];
    reduced: boolean;
};
export type SlideScene = {
    width: number;
    height: number;
    background: string;
    accent: string;
    rule: boolean;
    texts: TextBox[];
    image?: {
        x: number;
        y: number;
        w: number;
        h: number;
        src: string;
    };
};
function weight(char: string) {
    if (/\s/.test(char))
        return .3;
    if (/[ilI.,'!:;|]/.test(char))
        return .28;
    if (/[MW@%]/.test(char))
        return 1;
    if (/[A-Z]/.test(char))
        return .72;
    if (char.codePointAt(0)! > 0x2ff)
        return 1;
    return .6;
}
function wrap(text: string, width: number, size: number, mono: boolean): string[] {
    const result: string[] = [];
    for (const paragraph of text.split("\n")) {
        let line = "", used = 0;
        const measure = (s: string) => Array.from(s).reduce((n, c) => n + (mono ? .61 : weight(c)) * size, 0);
        for (const word of paragraph.split(/(\s+)/)) {
            const widthOfWord = measure(word);
            if (line && used + widthOfWord > width) {
                result.push(line.trimEnd());
                line = "";
                used = 0;
            }
            if (!line && /^\s+$/.test(word))
                continue;
            for (const char of word) {
                const advance = measure(char);
                if (line && used + advance > width) {
                    result.push(line.trimEnd());
                    line = "";
                    used = 0;
                }
                line += char;
                used += advance;
            }
        }
        result.push(line.trimEnd());
    }
    return result.length ? result : [""];
}
export function slideScene(doc: SlidesDoc, slide: Slide): SlideScene {
    const width = doc.ratio === "16:9" ? 1280 : 960, height = 720, palette = PALETTE[doc.theme], pad = 72, inner = width - pad * 2;
    const pair = SLIDE_FONTS.find(f => f.value === doc.font) ?? SLIDE_FONTS[0];
    const scene: SlideScene = { width, height, background: palette.background, accent: palette.accent, rule: slide.layout !== "blank", texts: [] };
    const add = (key: TextKey, x: number, y: number, w: number, h: number, start: number, bold = false, align: "left" | "center" = "left", color: string = palette.text) => {
        const font = doc.font === "auto" || !doc.font ? (doc.theme === "mono" ? "Courier New" : "Arial") : key === "title" ? pair.heading : pair.body;
        const values = key === "bullets" ? slide.bullets.map(text => ({ text, bullet: true })) : [{ text: slide[key], bullet: false }];
        let size = start, paragraphs: Paragraph[], total: number;
        do {
            paragraphs = values.map(p => ({ ...p, lines: wrap(p.text, w - (p.bullet ? size : 0), size, font === "Courier New") }));
            total = paragraphs.reduce((n, p) => n + p.lines.length * size * 1.24 + (p.bullet ? size * .38 : 0), 0);
            if (total <= h || size <= .1)
                break;
            size = Math.max(.1, size - (size > 4 ? 1 : .1));
        } while (size > 0);
        scene.texts.push({ key, x, y, w, h, size, lineHeight: size * 1.24, font, bold, color, align, paragraphs, reduced: size < start * .78 });
    };
    switch (slide.layout) {
        case "title":
            add("title", pad, 200, inner, 210, 68, true, "center");
            add("subtitle", pad + 40, 440, inner - 80, 155, 30, false, "center", palette.muted);
            break;
        case "section":
            add("title", pad, 210, inner, 220, 76, true);
            add("subtitle", pad, 465, inner, 140, 30, false, "left", palette.muted);
            break;
        case "quote":
            add("title", pad, 72, inner, 90, 26, false, "left", palette.muted);
            add("body", pad, 195, inner, 330, 48);
            add("subtitle", pad, 570, inner, 90, 24, false, "left", palette.muted);
            break;
        case "bullets":
        case "two":
            add("title", pad, 64, inner, 110, 48, true);
            add("subtitle", pad, 183, inner, 70, 24, false, "left", palette.muted);
            if (slide.layout === "two") {
                const col = (inner - 64) / 2;
                add("body", pad, 280, col, 365, 28);
                add("bullets", pad + col + 64, 280, col, 365, 28);
            }
            else
                add("bullets", pad, 280, inner, 365, 32);
            break;
        case "image":
            add("title", pad, 52, inner, 100, 42, true);
            scene.image = { x: pad, y: 175, w: inner, h: 365, src: slide.image };
            add("subtitle", pad, 575, inner, 92, 24, false, "center", palette.muted);
            break;
        case "blank": break;
    }
    return scene;
}
export function slideSvg(scene: SlideScene, label = "Slide"): string {
    const esc = escapeHtml;
    const copy = scene.texts.map(box => {
        let y = box.y + box.size;
        return box.paragraphs.map(p => {
            const content = p.lines.map((line, i) => {
                const x = box.align === "center" ? box.x + box.w / 2 : box.x + (p.bullet ? box.size : 0);
                const result = `${p.bullet && i === 0 ? `<text x="${box.x}" y="${y}" fill="${box.color}" font-size="${box.size}">•</text>` : ""}<text x="${x}" y="${y}" text-anchor="${box.align === "center" ? "middle" : "start"}" fill="${box.color}" font-family="${box.font}" font-size="${box.size}" font-weight="${box.bold ? 700 : 400}" xml:space="preserve">${esc(line)}</text>`;
                y += box.lineHeight;
                return result;
            }).join("");
            if (p.bullet)
                y += box.size * .38;
            return content;
        }).join("");
    }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${scene.width}" height="${scene.height}" viewBox="0 0 ${scene.width} ${scene.height}" role="img"><title>${esc(label)}</title><rect width="100%" height="100%" fill="${scene.background}"/>${scene.rule ? `<rect x="72" y="32" width="64" height="5" fill="${scene.accent}"/>` : ""}${scene.image?.src ? `<image href="${esc(scene.image.src)}" x="${scene.image.x}" y="${scene.image.y}" width="${scene.image.w}" height="${scene.image.h}" preserveAspectRatio="xMidYMid meet"/>` : ""}${copy}</svg>`;
}

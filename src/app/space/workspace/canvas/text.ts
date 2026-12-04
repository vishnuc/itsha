import { hasLabel, isGeo, isSection, SECTION_TITLE, style, type FontFace, type El, type GeoKind } from "./doc.ts";
import { fontPx } from "./geom.ts";
export const FONT = `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
export const LINE = 1.35;
export const fontFamily = (face?: FontFace) => face === "mono" ? `"JetBrains Mono", ui-monospace, Menlo, monospace` : FONT;
export const lineHeight = (_face?: FontFace) => LINE;
export const PAD = (e: El, _face: FontFace | undefined = e.font) => isSection(e) ? { x: 12, y: 5 } : e.kind === "sticky" ? { x: 14, y: 14 } : e.kind === "text" ? { x: 2, y: 2 } : isGeo(e) ? { x: 12, y: 8 } : { x: 6, y: 2 };
const inset = (e: El) => {
    switch (e.kind) {
        case "diamond":
        case "triangle":
        case "star": return .5;
        case "merge": return .62;
        case "ellipse":
        case "hexagon":
        case "junction":
        case "cloud": return .72;
        case "parallelogram":
        case "trapezoid":
        case "offpage":
        case "octagon": return .76;
        case "manual":
        case "display":
        case "delay":
        case "subprocess":
        case "storage":
        case "docs":
        case "card": return .74;
        case "chevron": return .7;
        case "blockarrow": return .72;
        case "cross": return .9;
        case "tape":
        case "bubble": return .8;
        default: return 1;
    }
};
let ctx: CanvasRenderingContext2D | null | undefined;
let epoch = 0, watchingFonts = false;
const listeners = new Set<() => void>(), requested = new Set<FontFace>(), widths = new Map<string, number>();
function fontsChanged() {
    widths.clear();
    epoch++;
    for (const cb of listeners)
        cb();
}
export const fontsEpoch = () => epoch;
export function onFontsChange(cb: () => void): () => void { listeners.add(cb); return () => { listeners.delete(cb); }; }
function ready(face: FontFace | undefined, text: string) {
    if (face !== "mono" || typeof document === "undefined" || !document.fonts)
        return;
    const descriptor = `400 14px "JetBrains Mono"`;
    if (!watchingFonts && typeof document.fonts.addEventListener === "function") {
        watchingFonts = true;
        document.fonts.addEventListener("loadingdone", event => {
            const faces = (event as Event & {
                fontfaces?: readonly {
                    family: string;
                }[];
            }).fontfaces ?? [];
            if (faces.some(f => /JetBrains Mono/.test(f.family)))
                fontsChanged();
        });
    }
    if (requested.has(face) || document.fonts.check(descriptor, text))
        return;
    requested.add(face);
    const before = epoch;
    void document.fonts.load(descriptor, text).then(loaded => {
        if (loaded.length && before === epoch)
            fontsChanged();
    }).catch(() => { });
}
function measure(font: string, face?: FontFace) {
    if (ctx === undefined)
        ctx = typeof document !== "undefined" && typeof document.createElement === "function" ? document.createElement("canvas").getContext("2d") : null;
    return (s: string) => {
        ready(face, s);
        const key = `${font}\n${s}`, cached = widths.get(key);
        if (cached !== undefined)
            return cached;
        if (ctx)
            ctx.font = font;
        const w = ctx ? ctx.measureText(s).width : s.length * (face === "mono" ? .6 : .55) * Number(font.match(/([\d.]+)px/)?.[1] ?? 14);
        if (widths.size >= 4096)
            widths.clear();
        widths.set(key, w);
        return w;
    };
}
export const fontOf = (px: number, bold = false, face?: FontFace) => `${bold ? 600 : 400} ${px}px ${fontFamily(face)}`;
export const textWidth = (text: string, px: number, bold = false, face?: FontFace) => measure(fontOf(px, bold, face), face)(text);
export function wrap(text: string, px: number, width: number, bold = false, face?: FontFace): string[] {
    const w = measure(fontOf(px, bold, face), face), out: string[] = [];
    const breakWord = (word: string) => {
        let chunk = "";
        for (const ch of word) {
            if (chunk && w(chunk + ch) > width) {
                out.push(chunk);
                chunk = ch;
            }
            else
                chunk += ch;
        }
        return chunk;
    };
    for (const para of text.split("\n")) {
        let line = "";
        for (const token of para.split(/(\s+)/).filter(Boolean)) {
            if (w(line + token) <= width) {
                line += token;
                continue;
            }
            if (/^\s+$/.test(token)) {
                out.push(line.trimEnd());
                line = "";
                continue;
            }
            if (line.trim())
                out.push(line.trimEnd());
            line = w(token) > width ? breakWord(token) : token;
        }
        out.push(line.trimEnd());
    }
    return out;
}
export const column = (e: El, face: FontFace | undefined = e.font) => isSection(e) ? Math.max(48, textWidth(e.text || SECTION_TITLE, 14, true, face)) : Math.max(8, e.w * inset(e) - PAD(e, face).x * 2);
export function neededHeight(e: El, text = e.text ?? "", face: FontFace | undefined = e.font): number {
    if (isSection(e))
        return e.h;
    if (!hasLabel(e) || !text)
        return e.kind === "text" ? Math.ceil(fontPx(e) * lineHeight(face) + PAD(e, face).y * 2) : e.h;
    const px = fontPx(e), lines = wrap(text, px, column(e, face), !!e.bold, face).length;
    const body = Math.ceil(lines * px * lineHeight(face) + PAD(e, face).y * 2);
    if (["merge", "star"].includes(e.kind))
        return Math.ceil(body / .5);
    if (["offpage", "manual", "trapezoid", "docs", "bubble", "tape"].includes(e.kind))
        return Math.ceil(body / .72);
    return e.kind === "diamond" ? Math.ceil(body / 0.5) : e.kind === "ellipse" || e.kind === "hexagon" ? Math.ceil(body / 0.78) : body;
}
export function fitted(e: El, face: FontFace | undefined = e.font): El {
    if (!hasLabel(e) || isSection(e) || e.kind === "arrow" || e.kind === "line")
        return e;
    const need = neededHeight(e, e.text ?? "", face);
    if (e.kind === "text")
        return Math.abs(need - e.h) > 0.5 ? { ...e, h: need } : e;
    return need > e.h + 0.5 ? { ...e, h: need } : e;
}
export const baseSize = (kind: El["kind"]) => kind === "diamond" ? { w: 140, h: 90 } : { w: 120, h: 60 };
function wordWidth(e: El, face: FontFace | undefined = e.font) {
    const px = fontPx(e), longest = Math.max(0, ...(e.text ?? "").split(/\s+/).filter(Boolean).map(word => textWidth(word, px, !!e.bold, face)));
    return Math.min(360, Math.ceil((longest + PAD(e, face).x * 2 + 2) / inset(e) / 10) * 10);
}
export function autoSized(e: El): boolean {
    const base = baseSize(e.kind);
    return isGeo(e) && (e.w === base.w || e.w === labelWidth(e, base.w)) && Math.abs(e.h - Math.max(base.h, neededHeight({ ...e, h: base.h }))) < 1;
}
export function roomy(e: El): El { return hasLabel(e) && isGeo(e) && e.text ? fitted({ ...e, w: labelWidth(e, e.w) }) : e; }
function labelWidth(e: El, min: number) {
    let w = Math.max(min, wordWidth(e));
    if (inset(e) < .6)
        while (w < 360 && neededHeight({ ...e, w, h: 0 }) > w * .68)
            w += 20;
    return w;
}
export function swapped(e: El, kind: GeoKind, room = Infinity): El {
    const next: El = { ...e, kind }, base = baseSize(kind);
    const sized = autoSized(e) ? fitted({ ...next, w: Math.max(Math.min(base.w, Math.max(e.w, room)), Math.min(labelWidth(next, base.w), room)), h: base.h })
        : fitted({ ...next, w: Math.max(e.w, Math.min(wordWidth(next), room)) });
    return { ...sized, x: Math.round(e.x + (e.w - sized.w) / 2), y: Math.round(e.y + (e.h - sized.h) / 2) };
}
export const labelColor = (e: El) => style(e).color;

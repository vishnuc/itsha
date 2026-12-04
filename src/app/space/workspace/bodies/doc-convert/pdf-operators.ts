import type { PDFPageProxy } from "pdfjs-dist";
import type { Position, TextStyle } from "./model.ts";
export type Matrix = [
    number,
    number,
    number,
    number,
    number,
    number
];
export type Rect = {
    x: number;
    y: number;
    right: number;
    bottom: number;
};
export type Paint = Rect & {
    color: string;
    baseline: number;
    text: string;
    font: string;
};
export type Path = Rect & {
    index: number;
    color: string;
    stroke: boolean;
    rectangle: boolean;
    segments: Rect[];
};
export const identity = (): Matrix => [1, 0, 0, 1, 0, 0];
export function multiply(a: Matrix, b: Matrix): Matrix { return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]; }
export function bounds(m: Matrix, x: number, y: number, w: number, h: number): Rect {
    const pts = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, b]) => [m[0] * a + m[2] * b + m[4], m[1] * a + m[3] * b + m[5]]);
    return { x: Math.min(...pts.map(p => p[0])), y: Math.min(...pts.map(p => p[1])), right: Math.max(...pts.map(p => p[0])), bottom: Math.max(...pts.map(p => p[1])) };
}
export const position = (b: Rect): Position => ({ x: b.x, y: b.y, width: b.right - b.x, height: b.bottom - b.y });
export const contains = (outer: Position, inner: Rect, tolerance = 2) => inner.x >= outer.x - tolerance && inner.right <= outer.x + outer.width + tolerance && inner.y >= outer.y - tolerance && inner.bottom <= outer.y + outer.height + tolerance;
export type FontInfo = {
    name?: string;
    fallbackName?: string;
    bold?: boolean;
    black?: boolean;
    italic?: boolean;
    fontMatrix?: number[];
    vertical?: boolean;
};
export function fontInfo(page: PDFPageProxy, id: string): FontInfo { return page.commonObjs.has(id) ? page.commonObjs.get(id) as FontInfo : {}; }
export function safeFont(name: string) {
    const common = /\b(Calibri|Cambria|Aptos|Verdana|Tahoma|Trebuchet|Garamond)\b/i.exec(name);
    if (common)
        return common[1];
    if (/georgia/i.test(name))
        return "Georgia";
    if (/palatino/i.test(name))
        return "Palatino";
    if (/garamond/i.test(name))
        return "Garamond";
    if (/courier|mono|consolas|typewriter/i.test(name))
        return "Courier New";
    if (/times|serif|baskerville/i.test(name) && !/sans/i.test(name))
        return "Times New Roman";
    if (/helvetica/i.test(name))
        return "Helvetica";
    return "Arial";
}
export function fontStyle(page: PDFPageProxy, id: string, fallback: string): TextStyle {
    const f = fontInfo(page, id), name = `${f.name ?? ""} ${f.fallbackName ?? ""} ${fallback}`;
    const source = f.name?.replace(/^[A-Z]{6}\+/, "").replace(/[-,](?:regular|roman|bold(?:italic|oblique)?|italic|oblique|medium|semibold|light|black)(?:mt|psmt)?$/i, "");
    const mapped = safeFont(name), family = source && !/georgia|helvetica|times|courier|palatino|garamond|calibri|cambria|aptos|verdana|tahoma|trebuchet/i.test(source) && /^[a-z][a-z\d _-]{1,79}$/i.test(source) && !/^g_\w+$/i.test(source) ? source : mapped;
    return { font: family, bold: !!(f.bold || f.black || /bold|black|heavy|demi|semibold/i.test(name)), italic: !!(f.italic || /italic|oblique/i.test(name)) };
}
export function readOperators(page: PDFPageProxy, op: {
    fnArray: number[];
    argsArray: unknown[][];
}, O: Record<string, number>, view: Matrix) {
    const paints: Paint[] = [], paths: Path[] = [], images: Rect[] = [], unknownArt: number[] = [];
    let state = { matrix: identity(), color: "000000", stroke: "000000", font: "", size: 12, tm: identity(), tx: 0, ty: 0, lx: 0, ly: 0, leading: 0, char: 0, word: 0, scale: 1, rise: 0, render: 0 };
    const stack: typeof state[] = [];
    const rgb = (a: unknown[]) => typeof a[0] === "string" ? a[0].replace("#", "") : Array.from(a as number[]).slice(0, 3).map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
    const move = (x: number, y: number) => { state.tx = state.lx += x; state.ty = state.ly += y; };
    for (let index = 0; index < op.fnArray.length; index++) {
        const fn = op.fnArray[index], a = op.argsArray[index] ?? [], s = state;
        if (fn === O.save)
            stack.push({ ...s, matrix: [...s.matrix], tm: [...s.tm] });
        else if (fn === O.restore) {
            state = stack.pop() ?? s;
        }
        else if (fn === O.transform)
            s.matrix = multiply(s.matrix, a as Matrix);
        else if (fn === O.setFillRGBColor)
            s.color = rgb(a);
        else if (fn === O.setStrokeRGBColor)
            s.stroke = rgb(a);
        else if (fn === O.setFont) {
            s.font = String(a[0]);
            s.size = Number(a[1]);
        }
        else if (fn === O.beginText) {
            s.tm = identity();
            s.tx = s.ty = s.lx = s.ly = 0;
        }
        else if (fn === O.setTextMatrix) {
            s.tm = Array.from(a[0] as ArrayLike<number>) as Matrix;
            s.tx = s.ty = s.lx = s.ly = 0;
        }
        else if (fn === O.moveText)
            move(Number(a[0]), Number(a[1]));
        else if (fn === O.setLeadingMoveText) {
            s.leading = -Number(a[1]);
            move(Number(a[0]), Number(a[1]));
        }
        else if (fn === O.setLeading)
            s.leading = -Number(a[0]);
        else if (fn === O.nextLine)
            move(0, s.leading);
        else if (fn === O.setCharSpacing)
            s.char = Number(a[0]);
        else if (fn === O.setWordSpacing)
            s.word = Number(a[0]);
        else if (fn === O.setHScale)
            s.scale = Number(a[0]) / 100;
        else if (fn === O.setTextRise)
            s.rise = Number(a[0]);
        else if (fn === O.setTextRenderingMode)
            s.render = Number(a[0]);
        else if (fn === O.showText || fn === O.showSpacedText || fn === O.nextLineShowText || fn === O.nextLineSetSpacingShowText) {
            if (fn === O.nextLineShowText || fn === O.nextLineSetSpacingShowText)
                move(0, s.leading);
            if (fn === O.nextLineSetSpacingShowText) {
                s.word = Number(a[0]);
                s.char = Number(a[1]);
            }
            const glyphs = a.at(-1) as ({
                unicode: string;
                width: number;
                isSpace?: boolean;
            } | number)[], fm = fontInfo(page, s.font).fontMatrix?.[0] ?? .001;
            const m = multiply(multiply(view, s.matrix), s.tm);
            for (const g of glyphs ?? []) {
                if (typeof g === "number") {
                    s.tx -= g * s.size / 1000 * s.scale;
                    continue;
                }
                const advance = g.width * fm * Math.abs(s.size), x = s.tx, y = s.ty + s.rise;
                const b = bounds(m, x, y, advance * s.scale, s.size);
                const baseline = m[1] * x + m[3] * y + m[5];
                if (s.render !== 3 && s.render !== 7 && g.unicode)
                    paints.push({ ...b, baseline, text: g.unicode, color: s.color, font: s.font });
                s.tx += (advance + s.char + (g.isSpace ? s.word : 0)) * s.scale;
                if (paints.length > 2000000)
                    throw new Error("This PDF page has too many glyphs. Split the PDF.");
            }
        }
        else if (fn === O.constructPath) {
            const paint = Number(a[0]);
            if (![O.stroke, O.closeStroke, O.fill, O.eoFill, O.fillStroke, O.eoFillStroke, O.closeFillStroke, O.closeEOFillStroke].includes(paint))
                continue;
            const box = a[2] as number[] | undefined;
            if (!box)
                continue;
            const m = multiply(view, s.matrix), b = bounds(m, box[0], box[1], box[2] - box[0], box[3] - box[1]), data = (a[1] as ArrayLike<ArrayLike<number>>)?.[0];
            const segments: Rect[] = [], points: number[][] = [];
            let cursor = 0, last: number[] | undefined, start: number[] | undefined, curved = false;
            while (data && cursor < data.length) {
                const code = data[cursor++];
                if (code === 0 || code === 1) {
                    const p = [data[cursor++], data[cursor++]];
                    if (code === 0)
                        start = p;
                    else if (last)
                        segments.push(bounds(m, last[0], last[1], p[0] - last[0], p[1] - last[1]));
                    last = p;
                    points.push(p);
                }
                else if (code === 4) {
                    if (last && start)
                        segments.push(bounds(m, last[0], last[1], start[0] - last[0], start[1] - last[1]));
                    last = start;
                }
                else {
                    curved = true;
                    cursor += code === 2 ? 6 : 4;
                }
            }
            const rectangle = !curved && points.length === 4 && segments.every(r => r.right - r.x < .1 || r.bottom - r.y < .1);
            const stroke = [O.stroke, O.closeStroke, O.fillStroke, O.eoFillStroke, O.closeFillStroke, O.closeEOFillStroke].includes(paint);
            paths.push({ ...b, index, color: stroke ? s.stroke : s.color, stroke, rectangle, segments: stroke ? segments : [] });
        }
        else if (fn === O.paintImageXObject || fn === O.paintInlineImageXObject)
            images.push(bounds(multiply(view, s.matrix), 0, 0, 1, 1));
        else if ([O.shadingFill, O.paintImageMaskXObject, O.paintImageXObjectRepeat, O.paintInlineImageXObjectGroup, O.paintImageMaskXObjectGroup, O.paintImageMaskXObjectRepeat].includes(fn))
            unknownArt.push(index);
    }
    return { paints, paths, images, unknownArt };
}

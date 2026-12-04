import type { TextItem } from "pdfjs-dist/types/src/display/api";
import { paragraph, safeLink, summarize, type Block, type Local_58f2a647b436, type Inline, type PageLayout, type Paragraph, type Position, type TextStyle } from "./model.ts";
import { check, type PdfHandle } from "./pdf.ts";
import { blobData, makeCanvas, rasterPage } from "./surfaces.ts";
import { bounds, contains, fontStyle, multiply, position, readOperators, type Matrix, type Paint, type Path, type Rect } from "./pdf-operators.ts";
export { safeFont } from "./pdf-operators.ts";
type Span = Position & TextStyle & {
    text: string;
    rtl: boolean;
    baseline: number;
};
type Line = {
    spans: Span[];
    x: number;
    y: number;
    width: number;
    size: number;
    text: string;
    baseline: number;
    bullet?: Path;
};
type Table = Extract<Block, {
    kind: "table";
}>;
const cluster = (values: number[], tolerance = 2) => {
    const out: number[] = [];
    for (const v of [...values].sort((a, b) => a - b))
        if (!out.length || v - out.at(-1)! > tolerance)
            out.push(v);
    return out;
};
const text = (runs: Inline[]) => runs.map(r => "text" in r ? r.text : "").join("");
function runsFor(line: Line, exact = false): Inline[] {
    const spans = [...line.spans].sort((a, b) => line.spans[0].rtl ? b.x - a.x : a.x - b.x), out: Inline[] = [];
    const spaceWidth = spans.find(s => s.text === " ")?.width ?? line.size * .25;
    const needsSpace = (a: Span, b: Span, gap: number) => gap > line.size * .12 && !/\s$/.test(a.text) && !/^\s/.test(b.text);
    for (const [i, s] of spans.entries()) {
        const prev = spans[i - 1], gap = prev ? (s.rtl ? prev.x - s.x - s.width : s.x - prev.x - prev.width) : 0;
        if (prev && needsSpace(prev, s, gap))
            out.push({ text: " ", font: s.font, size: s.size, tracking: exact ? gap - spaceWidth : undefined, color: prev.color === s.color ? s.color : undefined, href: prev.href === s.href ? s.href : undefined, underline: !!(prev.underline && s.underline) });
        const next = spans[i + 1], advance = next ? (s.rtl ? s.x - next.x - next.width : next.x - s.x - s.width) : 0;
        const tracking = exact && next && !needsSpace(s, next, advance) && Math.abs(advance) > .02 ? advance / Array.from(s.text).length : undefined;
        const run = { text: s.text, tracking, font: s.font, size: s.size, bold: s.bold, italic: s.italic, color: s.color, underline: s.underline, href: s.href };
        const last = out.at(-1);
        if (last && "text" in last && (["font", "size", "tracking", "bold", "italic", "color", "underline", "href"] as const).every(k => last[k] === run[k]))
            last.text += run.text;
        else
            out.push(run);
    }
    return out.flatMap(r => {
        if (!("text" in r) || (!r.href && !r.underline))
            return [r];
        const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(r.text)!;
        return [m[1] ? { ...r, text: m[1], href: undefined, underline: false } : null, m[2] ? { ...r, text: m[2] } : null, m[3] ? { ...r, text: m[3], href: undefined, underline: false } : null].filter((v): v is typeof r => !!v);
    });
}
function linesFrom(spans: Span[]): Line[] {
    const lines: Line[] = [];
    for (const s of [...spans].sort((a, b) => a.baseline - b.baseline || a.x - b.x)) {
        let l = lines.slice(-8).find(l => Math.abs(l.baseline - s.baseline) < Math.max(1.5, (s.size ?? 12) * .18));
        if (!l) {
            l = { spans: [], x: s.x, y: s.y, width: 0, size: s.size ?? 12, text: "", baseline: s.baseline };
            lines.push(l);
        }
        l.spans.push(s);
        l.y = Math.min(l.y, s.y);
        l.size = Math.max(l.size, s.size ?? 12);
    }
    return lines.flatMap(l => {
        const groups: Span[][] = [];
        for (const s of l.spans.sort((a, b) => a.x - b.x)) {
            const g = groups.at(-1), prev = g?.at(-1);
            if (!prev || s.x - prev.x - prev.width > Math.max(14, l.size * 1.7))
                groups.push([s]);
            else
                g!.push(s);
        }
        return groups.map(sp => { const line = { ...l, spans: sp, x: sp[0].x, width: Math.max(...sp.map(s => s.x + s.width)) - sp[0].x }; line.text = text(runsFor(line)); return line; });
    }).sort((a, b) => a.y - b.y || a.x - b.x);
}
function wrapTest(body: number, left: number, right: number) {
    let numbered = 0;
    return (l: Line, previous: Line | undefined, plainAbove: boolean) => {
        const m = /^\s*(\d{1,4})[.)]\s+/.exec(l.text);
        if (!m || l.bullet)
            return false;
        const value = Number(m[1]), gap = previous ? l.baseline - previous.baseline : Infinity;
        const wrap = plainAbove && !!previous && value !== 1 && value !== numbered + 1 && Math.abs(l.x - previous.x) < body * .7 && gap > body * .6 && gap < body * 1.85 && previous.width > (right - left) * .65 && !/[.:;!?]["'”’)\]]*\s*$/.test(previous.text);
        if (!wrap)
            numbered = value;
        return wrap;
    };
}
function paragraphFor(l: Line, body: number, left: number, right: number, headSizes: number[], plain = false): Paragraph {
    const strong = l.spans.filter(s => s.bold).reduce((n, s) => n + s.text.trim().length, 0) > l.text.trim().length * .6;
    const title = strong && l.size >= body * 1.8, rank = headSizes.findIndex(s => Math.abs(s - l.size) < .7), heading = !title && strong && rank >= 0 ? Math.min(3, rank + 1) as 1 | 2 | 3 : undefined;
    const p: Paragraph = { kind: "paragraph", runs: runsFor(l), title: title || undefined, heading, rtl: l.spans[0]?.rtl, position: { x: l.x, y: l.y, width: l.width, height: l.size * 1.25 }, spaceAfter: 0, linePoints: l.size * 1.25 };
    p.align = Math.abs(l.x + l.width / 2 - (left + right) / 2) < Math.max(4, l.size * .5) && l.width < (right - left) * .9 ? "center" : Math.abs(l.x + l.width - right) < 5 && l.x > left + 20 ? "right" : "left";
    p.indent = p.align === "left" ? Math.max(0, l.x - left) : 0;
    const marker = plain ? null : /^\s*(?:([•●◦▪‣–·\-])\s*|(\d{1,4})[.)]\s+)/.exec(l.text);
    if (!title && !heading && (marker || l.bullet)) {
        const contentSpan = l.spans.find(s => !/^[\s\d.)•●◦▪‣–·\-]+$/.test(s.text));
        const markerWidth = marker ? Math.max(body * .6, (contentSpan?.x ?? l.x + body) - l.x) : 0;
        p.list = { ordered: !!marker?.[2], level: Math.min(8, Math.max(0, Math.floor(((p.indent ?? 0) - body * 1.5) / 24))), ...(marker?.[2] ? { start: Number(marker[2]) } : {}), marker: marker?.[1] ?? "•", hanging: l.bullet ? l.x - (l.bullet.x + l.bullet.right) / 2 : Math.max(body * .6, markerWidth) };
        if (marker) {
            let cut = marker[0].length;
            p.runs = p.runs.map(r => {
                if (!("text" in r) || !cut)
                    return r;
                const n = Math.min(cut, r.text.length);
                cut -= n;
                return { ...r, text: r.text.slice(n) };
            });
            p.indent = (p.indent ?? 0) + (p.list.hanging ?? body);
        }
    }
    return p;
}
function justified(l: Line) { return l.spans.filter((s, i) => /\s/.test(s.text) && s.width > l.size * .45 || i > 0 && s.x - l.spans[i - 1].x - l.spans[i - 1].width > l.size * .45).length >= 3; }
function flowing(lines: Line[], body: number, left: number, right: number, heads: number[]): Block[] {
    const out: Block[] = [];
    let previous: Line | undefined;
    const counts = new Map<number, number>(), wraps = wrapTest(body, left, right);
    for (const l of lines) {
        const last = out.at(-1), p = paragraphFor(l, body, left, right, heads, wraps(l, previous, last?.kind === "paragraph" && !last.title && !last.heading && !last.list)), gap = previous ? l.baseline - previous.baseline : Infinity;
        if (p.list?.ordered) {
            const expected = counts.get(p.list.level), value = p.list.start ?? 1;
            if (expected === value)
                p.list.start = undefined;
            counts.set(p.list.level, value + 1);
        }
        else if (!p.list)
            counts.clear();
        const compatible = last?.kind === "paragraph" && !last.title && !p.title && !last.heading && !p.heading && !last.list && !p.list && gap > body * .6 && gap < body * 1.85 && Math.abs(l.x - (previous?.x ?? l.x)) < body * .7 && (p.align === last.align || last.align === "justify" && p.align === "left") && previous!.width > (right - left) * .65;
        if (compatible && last.kind === "paragraph") {
            last.runs.push({ text: " " }, ...p.runs);
            last.linePoints = gap;
            last.position!.height = l.y - last.position!.y + l.size * 1.25;
            if (justified(previous!) || justified(l))
                last.align = "justify";
        }
        else {
            p.spaceBefore = previous ? Math.max(0, l.y - (previous.y + previous.size * 1.2)) : 0;
            out.push(p);
        }
        previous = l;
    }
    return out;
}
function positioned(lines: Line[], body: number, left: number, right: number, heads: number[], tables: Table[]): Block[] {
    const groups: {
        lines: Line[];
        align: Paragraph["align"];
        list?: boolean;
    }[] = [], wraps = wrapTest(body, left, right);
    for (const l of lines) {
        const previous = groups.at(-1), last = previous?.lines.at(-1), p = paragraphFor(l, body, left, right, heads, wraps(l, last, !!previous && !previous.list));
        const gap = last ? l.baseline - last.baseline : Infinity;
        const aligned = last && (Math.abs(l.x - last.x) < l.size * .7 || p.align === "right" && Math.abs(l.x + l.width - last.x - last.width) < 3 || p.align === "center" && Math.abs(l.x + l.width / 2 - last.x - last.width / 2) < 3);
        const leading = previous && previous.lines.length > 1 ? last!.baseline - previous.lines.at(-2)!.baseline : gap;
        const barrier = last && tables.some(t => t.position && t.position.y >= last.y && t.position.y < l.y);
        if (previous && last && !p.list && !barrier && aligned && p.align === previous.align && Math.abs(l.size - last.size) < .2 && l.spans[0]?.font === last.spans[0]?.font && gap > l.size * .7 && gap < l.size * 1.85 && Math.abs(gap - leading) < Math.max(1.5, l.size * .12))
            previous.lines.push(l);
        else
            groups.push({ lines: [l], align: p.align, list: !!p.list });
    }
    return [...tables, ...groups.map(({ lines, align }): Paragraph => {
            const x = Math.min(...lines.map(l => l.bullet?.x ?? l.x)), y = Math.min(...lines.map(l => l.y));
            const textLines = lines.map(l => ({ x: l.bullet?.x ?? l.x, y: l.y, width: l.x + l.width - (l.bullet?.x ?? l.x), height: l.size * 1.25, baseline: l.baseline, tab: l.bullet ? l.x - l.bullet.x : undefined, runs: l.bullet ? [{ text: "•\t", font: l.spans[0]?.font, size: l.size, color: l.bullet.color }, ...runsFor(l, true)] : runsFor(l, true) }));
            return { kind: "paragraph", align, rtl: lines[0].spans[0]?.rtl, textLines, runs: textLines.flatMap((l, i) => i ? [{ text: "\n" }, ...l.runs] : l.runs), position: { x, y, width: Math.max(...textLines.map(l => l.x + l.width)) - x, height: Math.max(...textLines.map(l => l.y + l.height)) - y }, spaceBefore: 0, spaceAfter: 0 };
        })].sort((a, b) => (a.position?.y ?? 0) - (b.position?.y ?? 0) || (a.position?.x ?? 0) - (b.position?.x ?? 0));
}
function ruledTables(lines: Line[], paths: Path[], body: number, heads: number[]) {
    const used = new Set<Line>(), blocks: Table[] = [], rules = paths.flatMap(p => p.segments.length ? p.segments.map(s => ({ ...s, path: p })) : p.rectangle ? [{ ...p, path: p }] : []);
    const h = rules.filter(r => r.right - r.x > body * 2 && r.bottom - r.y < 2), v = rules.filter(r => r.bottom - r.y > body && r.right - r.x < 2);
    const merged: Rect[] = [];
    for (const y of cluster(h.map(r => r.y), 2)) {
        const row = h.filter(r => Math.abs(r.y - y) < 2).sort((a, b) => a.x - b.x);
        let last: Rect | undefined;
        for (const r of row) {
            if (last && r.x <= last.right + 2)
                last.right = Math.max(last.right, r.right);
            else {
                last = { ...r, y };
                merged.push(last);
            }
        }
    }
    for (const top of merged) {
        if (blocks.some(b => b.position && top.y >= b.position.y - 2 && top.y <= b.position.y + b.position.height + 2))
            continue;
        const ys = cluster(merged.filter(r => Math.abs(r.x - top.x) < 3 && Math.abs(r.right - top.right) < 3 && r.y >= top.y - 1).map(r => r.y), 2);
        if (ys.length < 3 || ys.length > 1000)
            continue;
        let end = 1;
        while (end < ys.length && ys[end] - ys[end - 1] < body * 6)
            end++;
        ys.length = end;
        if (ys.length < 3)
            continue;
        const bottom = ys.at(-1)!, vertical = v.filter(r => r.x >= top.x - 2 && r.right <= top.right + 2 && r.y < bottom && r.bottom > top.y);
        const xs = cluster([top.x, top.right, ...vertical.map(r => r.x)], 2);
        if (xs.length < 3 || xs.length > 33)
            continue;
        const covered = (x: number) => {
            const segments = vertical.filter(r => Math.abs(r.x - x) < 2).sort((a, b) => a.y - b.y);
            let reach = top.y;
            for (const s of segments)
                if (s.y <= reach + 3)
                    reach = Math.max(reach, s.bottom);
            return reach >= bottom - 2;
        };
        if (xs.some(x => !covered(x)))
            continue;
        const inside = lines.filter(l => !used.has(l) && l.y >= top.y - 1 && l.baseline < bottom && l.x >= top.x - 1 && l.x < top.right);
        if (inside.length < 4)
            continue;
        const shading: (string | undefined)[][] = [];
        const rows = ys.slice(0, -1).map((y, i) => xs.slice(0, -1).map((x, j) => { const cell = inside.filter(l => l.baseline >= y && l.baseline < ys[i + 1] && l.x >= x - 1 && l.x < xs[j + 1] - 1); cell.forEach(l => used.add(l)); const fill = paths.find(p => !p.stroke && p.rectangle && p.bottom - p.y > 3 && Math.abs(p.x - x) < 3 && Math.abs(p.right - xs[j + 1]) < 3 && p.y <= y + 2 && p.bottom >= ys[i + 1] - 2); (shading[i] ??= [])[j] = fill?.color; return flowing(cell, body, x, xs[j + 1], heads).map(b => b.kind === "paragraph" ? { ...b, position: undefined, indent: 0, spaceBefore: 0, linePoints: body * 1.05 } : b); }));
        const border = rules.find(r => Math.abs(r.y - top.y) < 2)?.path;
        blocks.push({ kind: "table", rows, widths: xs.slice(1).map((x, i) => x - xs[i]), rowHeights: ys.slice(1).map((y, i) => y - ys[i]), cellShading: shading, headerRows: rows[0].every(c => c.some(b => b.kind === "paragraph" && b.runs.some(r => "text" in r && r.bold))) ? 1 : 0, borderColor: border?.color ?? "999999", borderWidth: .75, cellMargins: [4, 6, 4, 6], position: { x: top.x, y: top.y, width: top.right - top.x, height: bottom - top.y } });
    }
    const rest = lines.filter(l => !used.has(l)), ys = cluster(rest.map(l => l.baseline), body * .3);
    for (let i = 0; i < ys.length; i++) {
        const row = rest.filter(l => Math.abs(l.baseline - ys[i]) < body * .3 && !used.has(l)).sort((a, b) => a.x - b.x);
        if (row.length < 2 || row.length > 12)
            continue;
        const group = [row];
        let j = i + 1;
        while (j < ys.length && ys[j] - ys[j - 1] < body * 2.5) {
            const next = rest.filter(l => Math.abs(l.baseline - ys[j]) < body * .3 && !used.has(l)).sort((a, b) => a.x - b.x);
            if (next.length !== row.length || next.some((l, k) => Math.abs(l.x - row[k].x) > 4))
                break;
            group.push(next);
            j++;
        }
        if (group.length < 3 || group.some(r => r.some(l => l.width > body * 15 || l.text.trim().split(/\s+/).length > 4)) || !row.some((_, k) => group.slice(1).every(r => /^[+−\-\d.,%\s]+(?:pt)?$/.test(r[k].text))))
            continue;
        group.flat().forEach(l => used.add(l));
        const right = Math.max(...group.flat().map(l => l.x + l.width));
        blocks.push({ kind: "table", borderWidth: 0, position: { x: row[0].x, y: group[0][0].y, width: right - row[0].x + 4, height: Math.max(...group.at(-1)!.map(l => l.y + l.size * 1.25)) - group[0][0].y }, widths: row.map((l, k) => (row[k + 1]?.x ?? right + 4) - l.x), rows: group.map(r => r.map(l => [{ ...paragraphFor(l, body, l.x, l.x + l.width, heads), position: undefined }])) });
        i = j - 1;
    }
    return { blocks, rest: lines.filter(l => !used.has(l)) };
}
function columnRegions(lines: Line[], left: number, right: number, body: number) {
    const candidates: {
        cut: number;
        gap: number;
        lines: Line[];
        top: number;
        bottom: number;
    }[] = [];
    for (let cut = left + (right - left) * .25; cut < left + (right - left) * .76; cut += 3) {
        const a = lines.filter(l => l.x + l.width <= cut && l.width > (right - left) * .25 && l.size < body * 1.2), b = lines.filter(l => l.x >= cut && l.width > (right - left) * .25 && l.size < body * 1.2);
        if (a.length < 4 || b.length < 4)
            continue;
        const top = Math.max(Math.min(...a.map(l => l.y)), Math.min(...b.map(l => l.y))) - body * 1.5, bottom = Math.min(Math.max(...a.map(l => l.baseline)), Math.max(...b.map(l => l.baseline))) + body * 1.5;
        const region = lines.filter(l => l.y >= top && l.y <= bottom);
        if (region.some(l => l.x < cut - 2 && l.x + l.width > cut + 2) || region.filter(l => l.x < cut).length < 4 || region.filter(l => l.x >= cut).length < 4)
            continue;
        const edge = Math.max(...region.filter(l => l.x < cut).map(l => l.x + l.width)), start = Math.min(...region.filter(l => l.x >= cut).map(l => l.x)), gap = start - edge;
        if (gap < 14)
            continue;
        candidates.push({ cut: (edge + start) / 2, gap, lines: region, top: Math.min(...region.map(l => l.y)), bottom: Math.max(...region.map(l => l.y + l.size * 1.25)) });
    }
    return candidates.sort((a, b) => b.lines.length - a.lines.length || b.gap - a.gap).slice(0, 1);
}
export async function extractPdf(handle: PdfHandle, mode: "editable" | "exact", signal?: AbortSignal, progress?: (s: string) => void, media = true): Promise<Local_58f2a647b436> {
    const lib = await import("pdfjs-dist/legacy/build/pdf.mjs"), O = lib.OPS, doc: Local_58f2a647b436 = { blocks: [], pages: [], mode, warnings: [] };
    let chars = 0, imageBytes = 0, imageCount = 0;
    const notices = new Map<string, number[]>(), edgeLines: {
        page: PageLayout;
        top: Paragraph[];
        bottom: Paragraph[];
    }[] = [];
    const notice = (page: number, message: string) => { const pages = notices.get(message) ?? []; pages.push(page); notices.set(message, pages); };
    const addImage = (image: string) => {
        if (image.length > 30 * 1024 * 1024)
            throw new Error("A rendered picture exceeds 22 MB. Split or resize the PDF.");
        if (++imageCount > 512 || (imageBytes += image.length * .75) > 40 * 1024 * 1024)
            throw new Error("Embedded pictures exceed 512 images or 40 MB. Split the PDF.");
        return image;
    };
    for (let n = 1; n <= handle.doc.numPages; n++) {
        check(signal);
        progress?.(`Reading page ${n} of ${handle.doc.numPages}`);
        const page = await handle.doc.getPage(n);
        try {
            if (n > 1)
                doc.blocks.push({ kind: "break" });
            const viewport = page.getViewport({ scale: 1 }), content = await page.getTextContent(), op = await page.getOperatorList(), annotations = await page.getAnnotations({ intent: "display" });
            if (op.fnArray.length > 500000)
                throw new Error("This page has too many drawing operations. Split or simplify the PDF.");
            const art = readOperators(page, op as unknown as Parameters<typeof readOperators>[1], O, viewport.transform as Matrix), spans: Span[] = [];
            let itemCount = 0;
            const buckets = new Map<string, Paint[]>();
            for (const p of art.paints) {
                const key = `${p.font}:${Math.round(p.baseline / 4)}`;
                const bucket = buckets.get(key) ?? [];
                bucket.push(p);
                buckets.set(key, bucket);
            }
            const links = annotations.filter(a => a.subtype === "Link" && a.url).map(a => ({ box: bounds(viewport.transform as Matrix, a.rect[0], a.rect[1], a.rect[2] - a.rect[0], a.rect[3] - a.rect[1]), url: safeLink(a.url) }));
            const decorated = new Set<Path>(), underlines = art.paths.filter(p => p.bottom - p.y < 2.5 && p.right - p.x > 5);
            for (const item of content.items) {
                if (!("str" in item) || !item.str.trim())
                    continue;
                const i = item as TextItem;
                chars += i.str.length;
                if (chars > 2000000 || ++itemCount > 40000)
                    throw new Error("This PDF has too much text. Split it into smaller files.");
                const m = multiply(viewport.transform as Matrix, i.transform as Matrix), size = Math.max(1, Math.hypot(m[2], m[3]) || i.height || 12), y = m[5] - size * (content.styles[i.fontName]?.ascent ?? .8), style = fontStyle(page, i.fontName, content.styles[i.fontName]?.fontFamily ?? "");
                const key = Math.round(m[5] / 4), paints = [-1, 0, 1].flatMap(d => buckets.get(`${i.fontName}:${key + d}`) ?? []).filter(p => Math.abs(p.baseline - m[5]) < 2 && p.x + p.right >= 2 * m[4] - .1 && p.x + p.right <= 2 * (m[4] + i.width) + .1).sort((a, b) => a.x - b.x);
                const normalized = (s: string) => s.normalize("NFKC").replace(/\s/g, "");
                const glyphs = paints.length && normalized(paints.map(p => p.text).join("")) === normalized(i.str) ? paints : [];
                const source = glyphs.length ? glyphs : [{ x: m[4], right: m[4] + i.width, text: i.str, color: paints[0]?.color ?? "000000", baseline: m[5] }];
                if (spans.length + source.length > 100000)
                    throw new Error("This PDF page has too many glyphs. Split the PDF.");
                for (const g of source) {
                    const mid = (g.x + g.right) / 2;
                    const href = links.find(l => mid >= l.box.x && mid <= l.box.right && m[5] >= l.box.y && y <= l.box.bottom)?.url;
                    const rule = underlines.find(r => mid >= r.x && mid <= r.right && r.y >= m[5] - size * .05 && r.y <= m[5] + size * .3);
                    const underline = !!rule;
                    if (rule)
                        decorated.add(rule);
                    spans.push({ ...style, text: g.text.normalize("NFKC"), x: g.x, y, width: g.right - g.x, height: size * 1.25, size, color: g.color, baseline: m[5], rtl: i.dir === "rtl", underline, href });
                }
            }
            const lines = linesFrom(spans), sizes = new Map<number, number>();
            for (const s of spans) {
                const size = Math.round(s.size ?? 12);
                if (size > 8)
                    sizes.set(size, (sizes.get(size) ?? 0) + s.text.length);
            }
            const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 12, heads = cluster(lines.filter(l => l.size >= body * 1.15 && l.size < body * 1.8 && l.spans.some(s => s.bold)).map(l => l.size), .7).sort((a, b) => b - a);
            const main = spans.filter(s => s.y > viewport.height * .08 && s.y < viewport.height * .9), left = Math.max(0, main.length ? Math.min(...main.map(s => s.x)) : 36), right = Math.min(viewport.width, main.length ? Math.max(...main.map(s => s.x + s.width)) : viewport.width - 36);
            const layout: PageLayout = { start: doc.blocks.length, end: 0, width: viewport.width, height: viewport.height, margins: [main.length ? Math.min(...main.map(s => s.y)) : 36, Math.max(12, viewport.width - right), 36, Math.max(12, left)], columns: 1 };
            const top: Paragraph[] = [], bottom: Paragraph[] = [];
            const bullets = new Set<Path>();
            for (const l of lines) {
                const bullet = art.paths.find(p => p.right - p.x >= 1 && p.right - p.x < body * .65 && p.bottom - p.y >= 1 && p.bottom - p.y < body * .65 && l.x - p.right > body * .3 && l.x - p.right < body * 1.8 && p.y >= l.y && p.bottom <= l.baseline + 1);
                if (bullet) {
                    l.bullet = bullet;
                    bullets.add(bullet);
                }
            }
            const table = ruledTables(lines, art.paths.slice(0, 6000), body, heads);
            if (!spans.length) {
                layout.scanned = !!(art.images.length || art.paths.length || art.unknownArt.length);
                if (media && layout.scanned)
                    layout.background = addImage(await rasterPage(page, signal));
                if (layout.scanned) {
                    notice(n, "Scanned pages stay pictures; text is not editable.");
                    doc.blocks.push(paragraph("Scanned page — text not editable"));
                }
            }
            else if (mode === "exact") {
                const region = columnRegions(table.rest.filter(l => l.y > viewport.height * .08 && l.y < viewport.height * .9), left, right, body)[0];
                if (region) {
                    doc.blocks.push(...positioned(table.rest.filter(l => l.y < region.top), body, left, right, heads, table.blocks.filter(t => (t.position?.y ?? 0) < region.top)), ...positioned(region.lines.filter(l => l.x < region.cut), body, left, region.cut - region.gap / 2, heads, []), ...positioned(region.lines.filter(l => l.x >= region.cut), body, region.cut + region.gap / 2, right, heads, []), ...positioned(table.rest.filter(l => l.y >= region.bottom), body, left, right, heads, table.blocks.filter(t => (t.position?.y ?? 0) >= region.bottom)));
                }
                else
                    doc.blocks.push(...positioned(table.rest, body, left, right, heads, table.blocks));
            }
            else {
                const region = columnRegions(table.rest.filter(l => l.y > viewport.height * .08 && l.y < viewport.height * .9), left, right, body)[0];
                const append = (part: Line[], a: number, b: number, tables: Table[]) => { const blocks = [...flowing(part, body, a, b, heads), ...tables].sort((a, b) => ("position" in a ? a.position?.y ?? 0 : 0) - ("position" in b ? b.position?.y ?? 0 : 0)); doc.blocks.push(...blocks); };
                if (region) {
                    layout.regions = [];
                    const before = doc.blocks.length;
                    append(table.rest.filter(l => l.y < region.top), left, right, table.blocks.filter(t => (t.position?.y ?? 0) < region.top));
                    layout.regions.push({ start: before, end: doc.blocks.length, columns: 1 });
                    const start = doc.blocks.length;
                    append(region.lines.filter(l => l.x < region.cut), left, region.cut - region.gap / 2, []);
                    doc.blocks.push({ kind: "break", column: true });
                    append(region.lines.filter(l => l.x >= region.cut), region.cut + region.gap / 2, right, []);
                    layout.regions.push({ start, end: doc.blocks.length, columns: 2, gap: region.gap, widths: [region.cut - region.gap / 2 - left, right - region.cut - region.gap / 2] });
                    const after = doc.blocks.length;
                    append(table.rest.filter(l => l.y >= region.bottom), left, right, table.blocks.filter(t => (t.position?.y ?? 0) >= region.bottom));
                    layout.regions.push({ start: after, end: doc.blocks.length, columns: 1 });
                }
                else
                    append(table.rest, left, right, table.blocks);
            }
            for (const b of doc.blocks.slice(layout.start))
                if (b.kind === "paragraph" && b.position) {
                    if (b.position.y < viewport.height * .08)
                        top.push(b);
                    if (b.position.y > viewport.height * .9)
                        bottom.push(b);
                }
            edgeLines.push({ page: layout, top, bottom });
            if (media && !layout.background && (art.images.length || art.paths.length || art.unknownArt.length)) {
                const excluded = new Set(art.paths.filter(p => bullets.has(p) || decorated.has(p) || table.blocks.some(t => t.position && contains(t.position, p))).map(p => p.index));
                const residual = art.paths.filter(p => !excluded.has(p.index)), wanted = mode === "exact" ? [...art.images, ...residual] : art.images;
                if (wanted.length || art.unknownArt.length) {
                    const scale = Math.min(2, 8192 / Math.max(viewport.width, viewport.height), Math.sqrt(16000000 / (viewport.width * viewport.height))), surface = makeCanvas(viewport.width * scale, viewport.height * scale);
                    try {
                        const render = page.render({ canvas: surface as unknown as HTMLCanvasElement, viewport: page.getViewport({ scale }), background: "rgba(0,0,0,0)", annotationMode: 0, operationsFilter: k => ![O.showText, O.showSpacedText, O.nextLineShowText, O.nextLineSetSpacingShowText].includes(op.fnArray[k]) && !excluded.has(k) }), cancel = () => render.cancel();
                        signal?.addEventListener("abort", cancel, { once: true });
                        try {
                            await render.promise;
                        }
                        finally {
                            signal?.removeEventListener("abort", cancel);
                        }
                        check(signal);
                        const boxes = mode === "exact" ? [art.unknownArt.length ? { x: 0, y: 0, right: viewport.width, bottom: viewport.height } : { x: Math.min(...wanted.map(b => b.x)), y: Math.min(...wanted.map(b => b.y)), right: Math.max(...wanted.map(b => b.right)), bottom: Math.max(...wanted.map(b => b.bottom)) }] : art.images;
                        for (const box of boxes) {
                            const b = { x: Math.max(0, box.x), y: Math.max(0, box.y), right: Math.min(viewport.width, box.right), bottom: Math.min(viewport.height, box.bottom) }, w = b.right - b.x, h = b.bottom - b.y;
                            if (w < 1 || h < 1)
                                continue;
                            const crop = makeCanvas(w * scale, h * scale);
                            let src: string;
                            try {
                                crop.getContext("2d")!.drawImage(surface, b.x * scale, b.y * scale, w * scale, h * scale, 0, 0, crop.width, crop.height);
                                src = addImage(await blobData(await crop.convertToBlob({ type: "image/png" })));
                            }
                            finally {
                                crop.width = crop.height = 1;
                            }
                            const behindText = mode === "exact" && spans.some(s => Math.min(s.x + s.width, b.right) - Math.max(s.x, b.x) > .5 && Math.min(s.y + s.height, b.bottom) - Math.max(s.y, b.y) > .5);
                            const p: Paragraph = { kind: "paragraph", runs: [{ image: src, alt: "PDF artwork", width: w * 96 / 72, height: h * 96 / 72 }], position: position(b), behindText: behindText || undefined, align: Math.abs((b.x + b.right) / 2 - (left + right) / 2) < 5 ? "center" : Math.abs(b.right - right) < 5 ? "right" : "left", spaceBefore: 0, spaceAfter: 0 };
                            let index = doc.blocks.findIndex((v, k) => k >= layout.start && "position" in v && (v.position?.y ?? 0) > b.y);
                            if (index < 0)
                                index = doc.blocks.length;
                            doc.blocks.splice(index, 0, p);
                            for (const r of layout.regions ?? []) {
                                if (r.start > index)
                                    r.start++;
                                if (r.end >= index)
                                    r.end++;
                            }
                        }
                    }
                    finally {
                        surface.width = surface.height = 1;
                    }
                }
                if (mode === "editable" && (residual.length || art.unknownArt.length))
                    notice(n, "Vector artwork may differ in Editable. Use Exact layout to retain it.");
            }
            layout.end = doc.blocks.length;
            doc.pages!.push(layout);
        }
        finally {
            page.cleanup();
        }
    }
    if (edgeLines.length >= 2) {
        const signature = (p: Paragraph) => text(p.runs).trim().replace(/\d+/g, "#"), removed = new Set<Paragraph>();
        for (const where of ["top", "bottom"] as const) {
            const counts = new Map<string, number>();
            for (const edge of edgeLines)
                for (const key of new Set(edge[where].map(signature)))
                    counts.set(key, (counts.get(key) ?? 0) + 1);
            for (const edge of edgeLines) {
                const repeated = edge[where].filter(p => (counts.get(signature(p)) ?? 0) >= Math.max(2, Math.ceil(doc.pages!.length * .6)));
                if (!repeated.length)
                    continue;
                edge.page[where === "top" ? "header" : "footer"] = repeated.map(p => { removed.add(p); let occurrence = 0; const isPage = /^(?:page\s*)?\d+(?:\s*(?:of|\/)\s*\d+)?$/i.test(text(p.runs).trim()); return { ...p, position: mode === "exact" ? p.position : undefined, textLines: undefined, title: undefined, heading: undefined, list: undefined, indent: 0, spaceBefore: 0, align: mode === "exact" ? p.align : "center", runs: p.runs.flatMap((r): Inline[] => "text" in r && isPage ? r.text.split(/(\d+)/).filter(Boolean).map(t => ({ ...r, text: t, ...(/^\d+$/.test(t) ? { field: (occurrence++ === 0 ? "PAGE" : "NUMPAGES") as "PAGE" | "NUMPAGES" } : {}) })) : [r]) }; });
                const p = repeated[0];
                if (where === "top")
                    edge.page.headerOffset = p.position?.y;
                else
                    edge.page.footerOffset = edge.page.height - (p.position?.y ?? edge.page.height) - (p.position?.height ?? 0);
            }
        }
        const remap: number[] = [0];
        for (const b of doc.blocks)
            remap.push(remap.at(-1)! + (b.kind === "paragraph" && removed.has(b) ? 0 : 1));
        doc.blocks = doc.blocks.filter(b => b.kind !== "paragraph" || !removed.has(b));
        for (const p of doc.pages!) {
            p.start = remap[p.start];
            p.end = remap[p.end];
            for (const r of p.regions ?? []) {
                r.start = remap[r.start];
                r.end = remap[r.end];
            }
        }
    }
    if (mode === "editable")
        for (const page of doc.pages!) {
            const regions = page.regions ?? [{ start: page.start, end: page.end, columns: 1 }];
            let previousBottom = page.margins[0];
            for (const region of regions) {
                const items = doc.blocks.slice(region.start, region.end);
                let cursor = previousBottom, last: Paragraph | undefined, maxBottom = previousBottom;
                for (const b of items) {
                    if (b.kind === "break") {
                        cursor = previousBottom;
                        last = undefined;
                        continue;
                    }
                    if (!b.position)
                        continue;
                    const gap = Math.max(0, b.position.y - cursor);
                    if (b.kind === "paragraph") {
                        b.spaceBefore = gap;
                        b.spaceAfter = 0;
                        last = b;
                    }
                    else if (last)
                        last.spaceAfter = gap;
                    cursor = b.position.y + b.position.height;
                    maxBottom = Math.max(maxBottom, cursor);
                }
                previousBottom = maxBottom;
            }
        }
    for (const [message, pages] of notices) {
        const unique = [...new Set(pages)], ranges: string[] = [];
        for (let i = 0; i < unique.length; i++) {
            let end = i;
            while (unique[end + 1] === unique[end] + 1)
                end++;
            ranges.push(end === i ? `${unique[i]}` : `${unique[i]}–${unique[end]}`);
            i = end;
        }
        doc.warnings!.push(`${unique.length === 1 ? "Page" : "Pages"} ${ranges.join(", ")}: ${message}`);
    }
    doc.structure = summarize(doc);
    return doc;
}

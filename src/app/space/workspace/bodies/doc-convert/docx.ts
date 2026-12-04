import type { MarkupElement as Element } from "./markup.ts";
import { decode, readZip, writeZip } from "./archive.ts";
import { attr, children, descendants, escapeXml as x, first, resolvePart, safeImage, safeLink, xml, type Block, type Local_58f2a647b436, type Inline, type Paragraph, type TextStyle, type PageLayout, type ColumnRegion, type Position } from "./model.ts";
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const drawingNamespaces = 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"';
type Style = TextStyle & {
    title?: boolean;
    heading?: 1 | 2 | 3;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    num?: string;
    level?: number;
};
const enabled = (el?: Element) => el ? !["0", "false", "off", "none"].includes(attr(el, "val")) : undefined;
function properties(el?: Element): Style {
    if (!el)
        return {};
    const out: Style = {};
    for (const [tag, key] of [["b", "bold"], ["i", "italic"], ["u", "underline"]] as const) {
        const e = first(el, tag);
        if (e)
            out[key] = enabled(e);
    }
    const font = first(el, "rFonts"), sz = first(el, "sz"), color = first(el, "color");
    if (font)
        out.font = attr(font, "ascii") || attr(font, "hAnsi") || undefined;
    const tracking = first(el, "spacing");
    if (tracking && attr(tracking, "val") !== "")
        out.tracking = Number(attr(tracking, "val")) / 20 || 0;
    if (sz)
        out.size = Math.max(1, Math.min(400, Number(attr(sz, "val")) / 2 || 11));
    if (color && /^[a-f0-9]{6}$/i.test(attr(color, "val")))
        out.color = attr(color, "val");
    const n = first(el, "numId"), l = first(el, "ilvl");
    if (n)
        out.num = attr(n, "val");
    if (l)
        out.level = Number(attr(l, "val")) || 0;
    return out;
}
export async function readDocx(bytes: Uint8Array): Promise<Local_58f2a647b436> {
    const files = await readZip(bytes);
    if (!files["word/document.xml"])
        throw new Error("This file has no Word document. Save it as .docx first.");
    const doc = xml(decode(files["word/document.xml"]));
    const styleNodes = new Map<string, Element>(), styles = new Map<string, Style>();
    let defaults: Style = {};
    if (files["word/styles.xml"]) {
        const tree = xml(decode(files["word/styles.xml"]));
        defaults = properties(first(tree, "docDefaults"));
        for (const el of descendants(tree, "style"))
            styleNodes.set(attr(el, "styleId"), el);
    }
    function style(id: string, depth = 0): Style {
        if (styles.has(id))
            return styles.get(id)!;
        const el = styleNodes.get(id);
        if (!el || depth > 12)
            return {};
        const inherited = style(attr(first(el, "basedOn"), "val"), depth + 1);
        const name = attr(first(el, "name"), "val"), heading = /heading\s*([123])\b/i.exec(`${id} ${name}`);
        const outline = first(el, "outlineLvl"), level = Number(attr(outline, "val"));
        const result: Style = { ...inherited, ...properties(el), ...(/^title$/i.test(id) ? { title: true } : {}), ...(heading ? { heading: Number(heading[1]) as 1 | 2 | 3 } : outline && level < 3 ? { heading: (level + 1) as 1 | 2 | 3 } : {}) };
        styles.set(id, result);
        return result;
    }
    const rels = new Map<string, {
        target: string;
        external: boolean;
    }>();
    if (files["word/_rels/document.xml.rels"])
        for (const el of descendants(xml(decode(files["word/_rels/document.xml.rels"])), "Relationship"))
            rels.set(attr(el, "Id"), { target: attr(el, "Target"), external: attr(el, "TargetMode") === "External" });
    let activePart = "word/document.xml", activeRels = rels;
    const nums = new Map<string, Map<number, {
        ordered: boolean;
        start: number;
    }>>();
    if (files["word/numbering.xml"]) {
        const numbering = xml(decode(files["word/numbering.xml"])), abstracts = new Map<string, Map<number, {
            ordered: boolean;
            start: number;
        }>>();
        for (const a of descendants(numbering, "abstractNum")) {
            const levels = new Map<number, {
                ordered: boolean;
                start: number;
            }>();
            for (const l of children(a, "lvl"))
                levels.set(Number(attr(l, "ilvl")), { ordered: attr(first(l, "numFmt"), "val") !== "bullet", start: Number(attr(first(l, "start"), "val")) || 1 });
            abstracts.set(attr(a, "abstractNumId"), levels);
        }
        for (const n of descendants(numbering, "num")) {
            const levels = new Map(abstracts.get(attr(first(n, "abstractNumId"), "val")));
            for (const override of children(n, "lvlOverride")) {
                const level = Number(attr(override, "ilvl"));
                const previous = levels.get(level);
                if (previous)
                    levels.set(level, { ...previous, start: Number(attr(first(override, "startOverride"), "val")) || previous.start });
            }
            nums.set(attr(n, "numId"), levels);
        }
    }
    let blockCount = 0, imageBytes = 0;
    const imageCache = new Map<string, string>();
    function image(id: string): string | undefined {
        const rel = activeRels.get(id);
        if (!rel || rel.external)
            return;
        const path = resolvePart(activePart, rel.target), data = files[path];
        if (!data)
            return;
        if (imageCache.has(path))
            return imageCache.get(path);
        const ext = path.split(".").pop()?.toLowerCase(), mime = ext === "jpg" || ext === "jpeg" ? "jpeg" : ext;
        if (!["png", "jpeg", "gif", "webp"].includes(mime ?? ""))
            return;
        if (data.length > 22 * 1024 * 1024)
            throw new Error("An embedded image exceeds 22 MB. Resize it before converting this document.");
        if ((imageBytes += data.length) > 40 * 1024 * 1024)
            throw new Error("Embedded images exceed 40 MB. Use a smaller document.");
        let binary = "";
        for (let i = 0; i < data.length; i += 8192)
            binary += String.fromCharCode(...data.subarray(i, i + 8192));
        const url = `data:image/${mime};base64,${btoa(binary)}`;
        imageCache.set(path, url);
        return url;
    }
    const listSeen = new Set<string>();
    const pages: PageLayout[] = [];
    let sectionStart = 0;
    function section(el: Element | undefined, end: number) {
        if (!el)
            return;
        const size = first(el, "pgSz"), margin = first(el, "pgMar"), cols = first(el, "cols");
        const number = (e: Element | undefined, k: string, fallback: number) => attr(e, k) !== "" && Number.isFinite(Number(attr(e, k))) ? Number(attr(e, k)) / 20 : fallback;
        const page: PageLayout = { start: sectionStart, end, width: number(size, "w", 595.3), height: number(size, "h", 841.9), margins: [number(margin, "top", 42.5), number(margin, "right", 42.5), number(margin, "bottom", 42.5), number(margin, "left", 42.5)], columns: Math.max(1, Math.min(3, Number(attr(cols, "num")) || 1)), columnGap: number(cols, "space", 18) };
        for (const part of ["header", "footer"] as const) {
            const refs = children(el, `${part}Reference`), ref = refs.find(r => attr(r, "type") === "default") ?? refs[0], relationship = rels.get(attr(ref, "id"));
            if (!relationship) {
                page[part] = pages.at(-1)?.[part];
                continue;
            }
            if (relationship.external)
                continue;
            const path = resolvePart("word/document.xml", relationship.target);
            if (!files[path])
                continue;
            const savedPart = activePart, savedRels = activeRels;
            activePart = path;
            activeRels = new Map();
            const relPath = path.replace(/([^/]+)$/, "_rels/$1.rels");
            if (files[relPath])
                for (const r of descendants(xml(decode(files[relPath])), "Relationship"))
                    activeRels.set(attr(r, "Id"), { target: attr(r, "Target"), external: attr(r, "TargetMode") === "External" });
            try {
                const tree = xml(decode(files[path])).children[0];
                page[part] = blocks(tree, 1).filter((b): b is Paragraph => b.kind === "paragraph");
            }
            finally {
                activePart = savedPart;
                activeRels = savedRels;
            }
        }
        if (attr(first(el, "type"), "val") === "continuous" && pages.length) {
            const previous = pages.at(-1)!;
            previous.regions ??= [{ start: previous.start, end: previous.end, columns: previous.columns ?? 1, gap: previous.columnGap }];
            previous.regions.push({ start: sectionStart, end, columns: page.columns ?? 1, gap: page.columnGap });
            previous.end = end;
        }
        else
            pages.push(page);
        sectionStart = end;
    }
    function blocks(parent: Element, depth = 0): Block[] {
        if (depth > 12)
            throw new Error("This document has too many nested tables.");
        const out: Block[] = [];
        for (const el of Array.from(parent.children)) {
            if (++blockCount > 100000)
                throw new Error("This document has too many elements.");
            if (el.localName === "tbl") {
                const grid = first(el, "tblGrid");
                out.push({ kind: "table", widths: grid ? children(grid, "gridCol").map(c => Number(attr(c, "w")) / 20 || 72) : undefined, spans: children(el, "tr").map(tr => children(tr, "tc").map(tc => Number(attr(first(tc, "gridSpan"), "val")) || 1)), rows: children(el, "tr").map(tr => children(tr, "tc").map(tc => blocks(tc, depth + 1))) });
                continue;
            }
            if (el.localName === "sdt" || el.localName === "sdtContent") {
                out.push(...blocks(first(el, "sdtContent") ?? el, depth + 1));
                continue;
            }
            if (el.localName === "sectPr") {
                if (depth === 0)
                    section(el, out.length);
                continue;
            }
            if (el.localName !== "p")
                continue;
            const props = children(el, "pPr")[0], pstyle = { ...defaults, ...style("Normal"), ...style(attr(props && first(props, "pStyle"), "val")), ...properties(props) };
            const level = Math.max(0, Math.min(8, pstyle.level ?? 0)), num = pstyle.num && pstyle.num !== "0" ? nums.get(pstyle.num)?.get(level) : undefined;
            const listKey = `${pstyle.num}:${level}`, start = num && !listSeen.has(listKey) ? num.start : undefined;
            if (num)
                listSeen.add(listKey);
            let para: Paragraph = { kind: "paragraph", runs: [], heading: pstyle.heading, title: pstyle.title, list: num ? { ordered: num.ordered, level, start } : undefined };
            const alignment = attr(props && first(props, "jc"), "val");
            if (["left", "right", "center", "both"].includes(alignment))
                para.align = alignment === "both" ? "justify" : alignment as Paragraph["align"];
            const spacing = props && first(props, "spacing"), indent = props && first(props, "ind");
            if (spacing) {
                para.spaceBefore = Number(attr(spacing, "before")) / 20 || 0;
                para.spaceAfter = Number(attr(spacing, "after")) / 20 || 0;
                if (attr(spacing, "lineRule") === "exact")
                    para.linePoints = Number(attr(spacing, "line")) / 20 || undefined;
                else
                    para.lineHeight = Number(attr(spacing, "line")) / 240 || undefined;
            }
            if (indent)
                para.indent = Number(attr(indent, "left")) / 20 || 0;
            if (enabled(props && first(props, "pageBreakBefore")))
                out.push({ kind: "break" });
            function visit(node: Element, marks: Style, href?: string) {
                if (node.localName === "pPr" || node.localName === "rPr" || node.localName === "del")
                    return;
                if (node.localName === "r") {
                    const rp = children(node, "rPr")[0];
                    marks = { ...marks, ...style(attr(rp && first(rp, "rStyle"), "val")), ...properties(rp) };
                }
                if (node.localName === "fldSimple") {
                    const instruction = attr(node, "instr").trim().split(/\s+/)[0];
                    if (instruction === "PAGE" || instruction === "NUMPAGES")
                        marks = { ...marks, field: instruction };
                }
                if (node.localName === "hyperlink") {
                    const rel = activeRels.get(attr(node, "id"));
                    href = safeLink(rel?.external ? rel.target : `#${attr(node, "anchor")}`);
                }
                if (node.localName === "t" || node.localName === "tab" || node.localName === "br" || node.localName === "cr" || node.localName === "noBreakHyphen") {
                    if (node.localName === "br" && ["page", "column"].includes(attr(node, "type"))) {
                        out.push(para, { kind: "break", column: attr(node, "type") === "column" });
                        para = { ...para, runs: [] };
                        return;
                    }
                    para.runs.push({ text: node.localName === "t" ? node.textContent ?? "" : node.localName === "tab" ? "\t" : node.localName === "noBreakHyphen" ? "-" : "\n", bold: marks.bold, italic: marks.italic, underline: marks.underline, font: marks.font, size: marks.size, color: marks.color, field: marks.field, href });
                    return;
                }
                if ((node.localName === "drawing" || node.localName === "pict") && first(node, "txbxContent")) {
                    for (const b of blocks(first(node, "txbxContent")!, depth + 1)) {
                        if (b.kind === "paragraph") {
                            if (para.runs.length)
                                para.runs.push({ text: "\n" });
                            para.runs.push(...b.runs);
                        }
                        else {
                            if (para.runs.length) {
                                out.push(para);
                                para = { ...para, runs: [] };
                            }
                            out.push(b);
                        }
                    }
                    return;
                }
                if (node.localName === "drawing" || node.localName === "pict") {
                    const blip = first(node, "blip") ?? first(node, "imagedata"), src = image(attr(blip, "embed") || attr(blip, "id"));
                    if (src) {
                        const extent = first(node, "extent"), info = first(node, "docPr");
                        para.runs.push({ image: src, alt: attr(info, "descr") || "Image", width: Number(attr(extent, "cx")) / 9525 || undefined, height: Number(attr(extent, "cy")) / 9525 || undefined });
                    }
                    return;
                }
                for (const c of Array.from(node.children))
                    visit(c, marks, href);
            }
            visit(el, pstyle);
            out.push(para);
            if (depth === 0)
                section(props && first(props, "sectPr"), out.length);
        }
        return out;
    }
    const body = first(doc, "body");
    if (!body)
        throw new Error("This Word file has no document body.");
    const result = blocks(body);
    return { blocks: result, pages: pages.length ? pages : undefined };
}
export async function writeDocx(doc: Local_58f2a647b436): Promise<Uint8Array<ArrayBuffer>> {
    const files: Record<string, string | Uint8Array> = {}, relationships: string[] = [], types = new Map<string, string>();
    const images = new Map<string, string>();
    let imageBytes = 0;
    const numbers: string[] = [], listIds: {
        id: number;
        ordered: boolean;
        marker?: string;
    }[] = [];
    let id = 0, drawing = 0;
    const rel = (type: string, target: string, external = false) => { const key = `rId${++id}`; relationships.push(`<Relationship Id="${key}" Type="${R}/${type}" Target="${x(target)}"${external ? ' TargetMode="External"' : ""}/>`); return key; };
    rel("styles", "styles.xml");
    rel("numbering", "numbering.xml");
    function inline(run: Inline, noWrap = false): string {
        if ("image" in run) {
            if (!safeImage(run.image))
                return "";
            let key = images.get(run.image);
            if (!key) {
                const match = /^data:image\/(png|jpeg|gif|webp);base64,([\s\S]+)$/i.exec(run.image)!;
                const ext = match[1].toLowerCase(), binary = atob(match[2].replace(/\s/g, "")), data = Uint8Array.from(binary, c => c.charCodeAt(0));
                imageBytes += data.length;
                if (images.size >= 512 || imageBytes > 40 * 1024 * 1024)
                    throw new Error("Use up to 512 embedded images totaling 40 MB.");
                const path = `media/image${images.size + 1}.${ext}`;
                files[`word/${path}`] = data;
                types.set(ext, `image/${ext}`);
                key = rel("image", path);
                images.set(run.image, key);
            }
            drawing++;
            const width = Math.round(Math.max(1, Math.min(2200, run.width ?? 480)) * 9525), height = Math.round(width * Math.max(.01, Math.min(100, (run.height ?? 320) / (run.width ?? 480))));
            return `<w:r><w:drawing><wp:inline><wp:extent cx="${width}" cy="${height}"/><wp:docPr id="${drawing}" name="Image ${drawing}" descr="${x(run.alt)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${drawing}" name="Image ${drawing}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${key}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${width}" cy="${height}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
        }
        if (!run.text)
            return "";
        const props = `${run.font ? `<w:rFonts w:ascii="${x(run.font)}" w:hAnsi="${x(run.font)}" w:cs="${x(run.font)}"/>` : ""}${run.bold === undefined ? "" : run.bold ? "<w:b/>" : '<w:b w:val="0"/>'}${run.italic === undefined ? "" : run.italic ? "<w:i/>" : '<w:i w:val="0"/>'}${run.color && /^[a-f0-9]{6}$/i.test(run.color) ? `<w:color w:val="${run.color}"/>` : ""}${run.tracking !== undefined && Number.isFinite(run.tracking) ? `<w:spacing w:val="${Math.round(Math.max(-400, Math.min(400, run.tracking)) * 20)}"/>` : ""}${run.size ? `<w:sz w:val="${Math.round(Math.max(1, Math.min(400, run.size)) * 2)}"/><w:szCs w:val="${Math.round(Math.max(1, Math.min(400, run.size)) * 2)}"/>` : ""}${run.underline === undefined ? "" : run.underline ? '<w:u w:val="single"/>' : '<w:u w:val="none"/>'}`;
        const content = run.text.split(/(\n|\t)/).filter(Boolean).map(s => {
            if (s === "\n")
                return "<w:br/>";
            if (s === "\t")
                return "<w:tab/>";
            const value = x(noWrap ? s.replace(/ /g, "\u00a0") : s);
            return value ? `<w:t xml:space="preserve">${value}</w:t>` : "";
        }).join("");
        if (!content)
            return "";
        const r = `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}${content}</w:r>`;
        if (run.field)
            return `<w:fldSimple w:instr=" ${run.field} ">${r}</w:fldSimple>`;
        const link = run.href && safeLink(run.href);
        return link ? link.startsWith("#") ? `<w:hyperlink w:anchor="${x(link.slice(1))}">${r}</w:hyperlink>` : `<w:hyperlink r:id="${rel("hyperlink", link, true)}">${r}</w:hyperlink>` : r;
    }
    const tw = (v: number) => Math.round(v * 20);
    const emu = (v: number) => Math.round(v * 12700);
    function anchorStart(box: Position, behind = false): string {
        return `<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${behind ? 0 : drawing}" behindDoc="${behind ? 1 : 0}" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${emu(box.x)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${emu(box.y)}</wp:posOffset></wp:positionV>`;
    }
    function anchored(picture: string, box: Position, behind = false): string {
        return picture.replace("<wp:inline>", anchorStart(box, behind)).replace(/<wp:extent[^>]*\/>/, `<wp:extent cx="${emu(box.width)}" cy="${emu(box.height)}"/>`).replace(/<a:ext[^>]*\/>/, `<a:ext cx="${emu(box.width)}" cy="${emu(box.height)}"/>`).replace("<wp:docPr", '<wp:wrapNone/><wp:docPr').replace("</wp:inline>", "</wp:anchor>");
    }
    const hiddenMark = '<w:rPr><w:vanish/><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr>';
    const anchorProperties = `<w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${hiddenMark}`;
    const emptyParagraph = `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>${hiddenMark}</w:pPr></w:p>`;
    function drawingBox(box: Position, body: string, singleLine: boolean, name: string): string {
        drawing++;
        return `<w:p><w:pPr>${anchorProperties}</w:pPr><w:r><w:drawing>${anchorStart(box)}<wp:extent cx="${emu(box.width)}" cy="${emu(box.height)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${drawing}" name="${name} ${drawing}"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp><wps:cNvSpPr txBox="1"/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(box.width)}" cy="${emu(box.height)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></wps:spPr><wps:txbx><w:txbxContent>${body}</w:txbxContent></wps:txbx><wps:bodyPr rot="0" vert="horz" wrap="${singleLine ? "none" : "square"}" horzOverflow="overflow" vertOverflow="overflow" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t" anchorCtr="0"><a:noAutofit/></wps:bodyPr></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>`;
    }
    let measureContext: OffscreenCanvasRenderingContext2D | null | undefined;
    function measuredWidth(line: NonNullable<Paragraph["textLines"]>[number]): number {
        try {
            if (measureContext === undefined)
                measureContext = typeof OffscreenCanvas === "undefined" ? null : new OffscreenCanvas(1, 1).getContext("2d");
            if (!measureContext)
                return line.width;
            let width = 0;
            for (const run of line.runs)
                if ("text" in run) {
                    const font = (run.font ?? "Arial").replace(/["\\]/g, ""), size = run.size ?? 11;
                    measureContext.font = `${run.italic ? "italic " : ""}${run.bold ? "bold " : ""}${size}pt "${font}"`;
                    for (const part of run.text.split(/(\t)/))
                        width = part === "\t" ? (line.tab && width < line.tab ? line.tab : (Math.floor(width / 36) + 1) * 36) : width + measureContext.measureText(part).width * 72 / 96 + (run.tracking ?? 0) * Array.from(part).length;
                }
            return Math.max(line.width, width);
        }
        catch {
            return line.width;
        }
    }
    function textBox(b: Paragraph, page?: PageLayout): string {
        const source = b.position!, lines: NonNullable<Paragraph["textLines"]> = b.textLines ?? [{ ...source, runs: b.runs, baseline: source.y + source.height * .8 }], box = { ...source };
        if (lines.length === 1) {
            const size = lines[0].runs.reduce((n, r) => Math.max(n, "text" in r ? r.size ?? 11 : 0), 1), margin = Math.max(6, size * .75, source.width * .12);
            const right = Math.max(source.x + source.width, (page?.width ?? 595.3) - (page?.margins[1] ?? 0)), left = Math.min(source.x, page?.margins[3] ?? 0);
            const available = b.align === "right" ? source.x + source.width - left : b.align === "center" ? 2 * Math.min(source.x + source.width / 2 - left, right - source.x - source.width / 2) : right - source.x;
            box.width = Math.max(source.width, Math.min(available, measuredWidth(lines[0]) + margin));
            if (b.align === "right")
                box.x -= box.width - source.width;
            else if (b.align === "center")
                box.x -= (box.width - source.width) / 2;
        }
        else if (!b.align || b.align === "left") {
            const size = lines.reduce((n, l) => l.runs.reduce((m, r) => Math.max(m, "text" in r ? r.size ?? 11 : 0), n), 1);
            const right = Math.max(source.x + source.width, (page?.width ?? 595.3) - (page?.margins[1] ?? 0));
            const need = lines.reduce((n, l) => Math.max(n, (l.x ?? source.x) - source.x + measuredWidth(l)), 0) + Math.max(6, size * .75);
            box.width = Math.max(source.width, Math.min(right - source.x, need));
        }
        const body = lines.map((line, i) => {
            const next = lines[i + 1], leading = next ? next.baseline - line.baseline : line.height;
            const runs = line.runs.flatMap((r, index): Inline[] => {
                if (index !== 0 || !line.tab || !("text" in r) || r.text !== "•\t")
                    return [r];
                const marker = { ...r, text: "•" }, space = { ...r, text: " " }, size = r.size ?? 11;
                const markerWidth = measuredWidth({ ...line, width: 0, runs: [marker] }) || size * .35, spaceWidth = measuredWidth({ ...line, width: 0, runs: [space] }) || size * .25;
                return [marker, { ...space, tracking: line.tab - markerWidth - spaceWidth }];
            });
            return `<w:p><w:pPr>${line.tab ? `<w:tabs><w:tab w:val="left" w:pos="${tw(line.tab)}"/></w:tabs>` : ""}<w:wordWrap w:val="0"/>${b.rtl ? "<w:bidi/>" : ""}<w:spacing w:before="0" w:after="0" w:line="${Math.max(1, tw(leading))}" w:lineRule="exact"/><w:ind w:left="${lines.length === 1 ? 0 : tw(Math.max(0, line.x - box.x))}"/><w:jc w:val="${lines.length === 1 && b.align !== "justify" ? b.align ?? "left" : "left"}"/></w:pPr>${runs.map(r => inline(r, true)).join("")}</w:p>`;
        }).join("");
        return drawingBox(box, body, lines.length === 1, "Text block");
    }
    function blocks(items: Block[], inCell = false, page?: PageLayout): string {
        return items.map(b => {
            if (b.kind === "break") {
                listIds.length = 0;
                return `<w:p><w:r><w:br w:type="${b.column ? "column" : "page"}"/></w:r></w:p>`;
            }
            if (b.kind === "table") {
                listIds.length = 0;
                const columns = Math.max(b.widths?.length ?? 0, ...b.rows.map((row, i) => row.reduce((n, _, j) => n + (b.spans?.[i]?.[j] ?? 1), 0)), 0);
                const widths = Array.from({ length: columns }, (_, column) => Math.max(1, tw(b.widths?.[column] ?? (b.position?.width ?? 510.3) / Math.max(1, columns))));
                const grid = `<w:tblGrid>${widths.map(width => `<w:gridCol w:w="${width}"/>`).join("")}</w:tblGrid>`;
                const margins = b.cellMargins ?? [3, 4, 3, 4], border = b.borderColor && /^[a-f0-9]{6}$/i.test(b.borderColor) ? b.borderColor : "auto";
                const table = `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, v) => a + v, 0)}" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(side => `<w:${side} w:val="${b.borderWidth === 0 ? "nil" : "single"}" w:sz="${Math.max(2, Math.round((b.borderWidth ?? .5) * 8))}" w:color="${border}"/>`).join("")}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar>${([["top", 0], ["left", 3], ["bottom", 2], ["right", 1]] as const).map(([side, i]) => `<w:${side} w:w="${tw(margins[i])}" w:type="dxa"/>`).join("")}</w:tblCellMar></w:tblPr>${grid}${b.rows.map((row, ri) => `<w:tr><w:trPr>${ri < (b.headerRows ?? 0) ? "<w:tblHeader/>" : ""}<w:cantSplit/>${b.rowHeights?.[ri] ? `<w:trHeight w:val="${tw(b.rowHeights[ri])}" w:hRule="${doc.mode === "exact" ? "exact" : "atLeast"}"/>` : ""}</w:trPr>${row.map((cell, ci) => {
                    listIds.length = 0;
                    const content = blocks(cell, true, page);
                    listIds.length = 0;
                    const span = b.spans?.[ri]?.[ci] ?? 1, gridColumn = row.slice(0, ci).reduce((n, _, j) => n + (b.spans?.[ri]?.[j] ?? 1), 0), width = widths.slice(gridColumn, gridColumn + span).reduce((a, v) => a + v, 0), fill = b.cellShading?.[ri]?.[ci];
                    return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ""}${fill && /^[a-f0-9]{6}$/i.test(fill) ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ""}<w:vAlign w:val="top"/></w:tcPr>${content || "<w:p/>"}${cell.at(-1)?.kind === "table" ? "<w:p/>" : ""}</w:tc>`;
                }).join("")}</w:tr>`).join("")}</w:tbl>`;
                return doc.mode === "exact" && b.position && !inCell ? drawingBox(b.position, table + emptyParagraph, false, "Table block") : table;
            }
            let p = b.title ? '<w:pStyle w:val="Title"/>' : b.heading ? `<w:pStyle w:val="Heading${b.heading}"/>` : "";
            if (b.list) {
                const level = Math.max(0, Math.min(8, b.list.level));
                if (!listIds[level] || listIds[level].ordered !== b.list.ordered || b.list.start !== undefined || !b.list.ordered && listIds[level].marker !== b.list.marker) {
                    const numId = numbers.length + 1;
                    listIds.length = level;
                    listIds[level] = { id: numId, ordered: b.list.ordered, marker: b.list.marker };
                    const font = b.runs.find((r): r is Extract<Inline, {
                        text: string;
                    }> => "text" in r)?.font ?? "Arial", marker = b.list.ordered ? `%${level + 1}.` : b.list.marker ?? "•";
                    numbers.push(`<w:num w:numId="${numId}"><w:abstractNumId w:val="${b.list.ordered ? 1 : 0}"/><w:lvlOverride w:ilvl="${level}"><w:startOverride w:val="${Math.max(0, Math.round(b.list.start ?? 1))}"/><w:lvl w:ilvl="${level}"><w:start w:val="1"/><w:numFmt w:val="${b.list.ordered ? "decimal" : "bullet"}"/><w:suff w:val="tab"/><w:lvlText w:val="${x(marker)}"/><w:lvlJc w:val="left"/><w:rPr><w:rFonts w:ascii="${x(font)}" w:hAnsi="${x(font)}"/></w:rPr></w:lvl></w:lvlOverride></w:num>`);
                }
                p += `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${listIds[level].id}"/></w:numPr>`;
            }
            else
                listIds.length = 0;
            if (b.list && b.indent !== undefined)
                p += `<w:tabs><w:tab w:val="num" w:pos="${tw(b.indent)}"/></w:tabs>`;
            if (b.rtl)
                p += "<w:bidi/>";
            p += `<w:spacing w:before="${Math.round((b.spaceBefore ?? 0) * 20)}" w:after="${Math.round((b.spaceAfter ?? 6) * 20)}"${b.linePoints ? ` w:line="${tw(b.linePoints)}" w:lineRule="exact"` : b.lineHeight ? ` w:line="${Math.round(b.lineHeight * 240)}" w:lineRule="auto"` : ""}/>`;
            if (b.list && b.indent !== undefined)
                p += `<w:ind w:left="${tw(b.indent)}" w:hanging="${tw(b.list.hanging ?? 12)}"/>`;
            else if (b.indent)
                p += `<w:ind w:left="${tw(b.indent)}"/>`;
            if (b.align)
                p += `<w:jc w:val="${b.align === "justify" ? "both" : b.align}"/>`;
            if (doc.mode === "exact" && b.position && !inCell) {
                const box = b.position;
                if (b.runs.some(r => "image" in r))
                    return `<w:p><w:pPr>${anchorProperties}</w:pPr>${b.runs.map(r => "image" in r ? anchored(inline(r), box, b.behindText) : inline(r)).join("")}</w:p>`;
                return textBox(b, page);
            }
            return `<w:p>${p ? `<w:pPr>${p}</w:pPr>` : ""}${b.runs.map(r => inline(r)).join("")}</w:p>`;
        }).join("");
    }
    const overrides: string[] = [], headerReferences = new Map<number, string[]>();
    const section = (page: PageLayout, index: number, region?: ColumnRegion, continuous = false) => {
        const references: string[] = [...(headerReferences.get(index) ?? [])];
        if (!headerReferences.has(index))
            for (const part of ["header", "footer"] as const) {
                const items = page[part] ?? [];
                if (!doc.pages?.some(p => p[part]?.length))
                    continue;
                const start = relationships.length, body = blocks(items, false, page), name = `${part}${index + 1}.xml`;
                files[`word/${name}`] = `<w:${part === "header" ? "hdr" : "ftr"} xmlns:w="${W}" xmlns:r="${R}" ${drawingNamespaces}>${body}</w:${part === "header" ? "hdr" : "ftr"}>`;
                files[`word/_rels/${name}.rels`] = `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relationships.slice(start).join("")}</Relationships>`;
                overrides.push(`<Override PartName="/word/${name}" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${part}+xml"/>`);
                references.push(`<w:${part}Reference w:type="default" r:id="${rel(part, name)}"/>`);
            }
        headerReferences.set(index, references);
        const m = doc.mode === "exact" || page.background ? [0, 0, 0, 0] : page.margins;
        return `<w:sectPr>${references.join("")}<w:type w:val="${continuous ? "continuous" : "nextPage"}"/><w:pgSz w:w="${tw(page.width)}" w:h="${tw(page.height)}"${page.width > page.height ? ' w:orient="landscape"' : ""}/><w:pgMar w:top="${tw(m[0])}" w:right="${tw(m[1])}" w:bottom="${tw(m[2])}" w:left="${tw(m[3])}" w:header="${tw(page.headerOffset ?? 12)}" w:footer="${tw(page.footerOffset ?? 12)}" w:gutter="0"/><w:cols w:num="${doc.mode === "exact" ? 1 : region?.columns ?? page.columns ?? 1}" w:space="${tw(region?.gap ?? page.columnGap ?? 18)}"${region?.widths?.length ? ' w:equalWidth="0"' : ""}>${region?.widths?.map(w => `<w:col w:w="${tw(w)}" w:space="${tw(region.gap ?? 18)}"/>`).join("") ?? ""}</w:cols></w:sectPr>`;
    };
    const pages = doc.pages?.length ? doc.pages : [{ start: 0, end: doc.blocks.length, width: 595.3, height: 841.9, margins: [42.5, 42.5, 42.5, 42.5] as [
                number,
                number,
                number,
                number
            ] }];
    function withSection(body: string, sect: string): string {
        if (body.endsWith("</w:p>")) {
            let depth = 0, start = -1;
            for (const tag of body.matchAll(/<w:p>|<\/w:p>/g)) {
                if (tag[0] === "<w:p>") {
                    if (depth++ === 0)
                        start = tag.index!;
                }
                else
                    depth--;
            }
            if (start >= 0) {
                const from = start + "<w:p>".length, hasProperties = body.startsWith("<w:pPr>", from), at = hasProperties ? body.indexOf("</w:pPr>", from) : from;
                return body.slice(0, at) + (hasProperties ? sect : `<w:pPr>${sect}</w:pPr>`) + body.slice(at);
            }
        }
        return body + emptyParagraph.replace("</w:pPr>", `${sect}</w:pPr>`);
    }
    let content = "";
    for (const [index, page] of pages.entries()) {
        listIds.length = 0;
        let background = "";
        if (page.background) {
            const picture = inline({ image: page.background, alt: page.scanned ? "Scanned page — text not editable" : "PDF artwork", width: page.width * 96 / 72, height: page.height * 96 / 72 });
            background = `<w:p><w:pPr>${anchorProperties}</w:pPr>${anchored(picture, { x: 0, y: 0, width: page.width, height: page.height })}</w:p>`;
        }
        const regions = doc.mode !== "exact" && page.regions?.length ? page.regions : [{ start: page.start, end: page.end, columns: page.columns ?? 1 }];
        for (const [ri, region] of regions.entries()) {
            const body = page.background ? background : blocks(doc.blocks.slice(region.start, region.end), false, page);
            const sect = section(page, index, region, ri > 0), last = index === pages.length - 1 && ri === regions.length - 1;
            content += last ? body + sect : withSection(body, sect);
        }
    }
    files["word/document.xml"] = `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="${W}" xmlns:r="${R}" ${drawingNamespaces}><w:body>${content}</w:body></w:document>`;
    files["word/styles.xml"] = `<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:sz w:val="48"/></w:rPr></w:style>${[1, 2, 3].map((n, i) => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:outlineLvl w:val="${i}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${[36, 30, 26][i]}"/></w:rPr></w:style>`).join("")}</w:styles>`;
    files["word/numbering.xml"] = `<w:numbering xmlns:w="${W}">${[false, true].map(ordered => `<w:abstractNum w:abstractNumId="${ordered ? 1 : 0}"><w:multiLevelType w:val="multilevel"/>${Array.from({ length: 9 }, (_, level) => `<w:lvl w:ilvl="${level}"><w:start w:val="1"/><w:numFmt w:val="${ordered ? "decimal" : "bullet"}"/><w:lvlText w:val="${ordered ? `%${level + 1}.` : "•"}"/><w:pPr><w:ind w:left="${720 * (level + 1)}" w:hanging="360"/></w:pPr></w:lvl>`).join("")}</w:abstractNum>`).join("")}${numbers.join("")}</w:numbering>`;
    const relns = "http://schemas.openxmlformats.org/package/2006/relationships";
    for (const path of Object.keys(files).filter(p => /^word\/_rels\/(?:header|footer)\d+\.xml\.rels$/.test(p)))
        files[path] = `<Relationships xmlns="${relns}">${relationships.filter(r => r.includes(`${R}/image`) || r.includes(`${R}/hyperlink`)).join("")}</Relationships>`;
    files["word/_rels/document.xml.rels"] = `<Relationships xmlns="${relns}">${relationships.join("")}</Relationships>`;
    files["_rels/.rels"] = `<Relationships xmlns="${relns}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`;
    files["[Content_Types].xml"] = `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[...types].map(([ext, mime]) => `<Default Extension="${ext}" ContentType="${mime}"/>`).join("")}${overrides.join("")}${[["document", "document.main"], ["styles", "styles"], ["numbering", "numbering"]].map(([part, type]) => `<Override PartName="/word/${part}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${type}+xml"/>`).join("")}</Types>`;
    return writeZip(files);
}

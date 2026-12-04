import { escapeXml as x, safeImage, safeLink, type Block, type Local_58f2a647b436, type Inline, type Paragraph, type TextStyle } from "./model.ts";
import { MarkupElement, parseMarkup } from "./markup.ts";
const forbidden = /^(script|style|title|iframe|object|embed|link|meta|base|form|input|button|textarea|select|svg|math|noscript)$/;
export function readHtml(source: string): Local_58f2a647b436 {
    if (source.length > 12 * 1024 * 1024)
        throw new Error("Use an HTML file under 12 MB.");
    const root = parseMarkup(source, true);
    let nodes = 0;
    function inlines(node: MarkupElement | {
        nodeType: 3;
        textContent: string;
    }, marks: TextStyle = {}, depth = 0): Inline[] {
        if (++nodes > 200000 || depth > 48)
            throw new Error("This HTML is too complex.");
        if (node.nodeType === 3)
            return [{ text: node.textContent.replace(/[\t\r\n ]+/g, " "), ...marks }];
        const el = node as MarkupElement, tag = el.localName;
        if (forbidden.test(tag))
            return [];
        if (tag === "br")
            return [{ text: "\n", ...marks }];
        if (tag === "img") {
            const image = el.getAttribute("src") ?? "", alt = el.getAttribute("alt") ?? "Image";
            return safeImage(image) ? [{ image, alt, width: Number(el.getAttribute("width")) || undefined, height: Number(el.getAttribute("height")) || undefined }] : [{ text: alt }];
        }
        const next: TextStyle = { ...marks, ...(["b", "strong"].includes(tag) ? { bold: true } : {}), ...(["i", "em"].includes(tag) ? { italic: true } : {}), ...(tag === "u" ? { underline: true } : {}), ...(tag === "a" ? { href: safeLink(el.getAttribute("href") ?? "") } : {}) };
        const css = el.getAttribute("style") ?? "", size = /font-size:\s*([\d.]+)(pt|px)/i.exec(css), color = /(?:^|;)\s*color:\s*#([a-f0-9]{6})\b/i.exec(css);
        if (size)
            next.size = Number(size[1]) * (size[2] === "px" ? .75 : 1);
        if (color)
            next.color = color[1];
        return el.childNodes.flatMap(n => inlines(n, next, depth + 1));
    }
    function blocks(parent: MarkupElement, depth = 0): Block[] {
        if (depth > 20)
            throw new Error("This HTML has too much nesting.");
        const out: Block[] = [];
        let pending: Inline[] = [];
        const flush = () => {
            if (pending.some(r => "image" in r || r.text.trim()))
                out.push({ kind: "paragraph", runs: pending });
            pending = [];
        };
        const list = (el: MarkupElement, level: number) => {
            if (level > 8)
                return;
            let start = Number(el.getAttribute("start")) || 1;
            for (const li of el.children.filter(e => e.localName === "li")) {
                out.push({ kind: "paragraph", runs: li.childNodes.filter(e => !(e instanceof MarkupElement) || !["ul", "ol"].includes(e.localName)).flatMap(e => inlines(e)), list: { ordered: el.localName === "ol", level, ...(start ? { start } : {}) } });
                start = 0;
                for (const sub of li.children.filter(e => ["ul", "ol"].includes(e.localName)))
                    list(sub, level + 1);
            }
        };
        for (const node of parent.childNodes) {
            if (!(node instanceof MarkupElement)) {
                pending.push(...inlines(node));
                continue;
            }
            const tag = node.localName;
            if (forbidden.test(tag))
                continue;
            if (["ul", "ol"].includes(tag)) {
                flush();
                list(node, 0);
            }
            else if (tag === "table") {
                flush();
                const rows: Block[][][] = [];
                const walk = (el: MarkupElement) => {
                    for (const c of el.children) {
                        if (c.localName === "table")
                            continue;
                        if (c.localName === "tr")
                            rows.push(c.children.filter(c => ["td", "th"].includes(c.localName)).map(c => blocks(c, depth + 1)));
                        else
                            walk(c);
                    }
                };
                walk(node);
                out.push({ kind: "table", rows });
            }
            else if (tag === "hr" || node.getAttribute("data-page-break") === "true") {
                flush();
                out.push({ kind: "break" });
            }
            else if (/^h[1-6]$/.test(tag) || ["p", "pre", "blockquote"].includes(tag)) {
                flush();
                const p: Paragraph = { kind: "paragraph", runs: tag === "pre" ? [{ text: node.textContent, font: "Courier New" }] : inlines(node), ...(/^h/.test(tag) ? { heading: Math.min(3, Number(tag[1])) as 1 | 2 | 3 } : {}) };
                const a = /text-align:\s*(left|center|right|justify)/i.exec(node.getAttribute("style") ?? "");
                if (a)
                    p.align = a[1] as Paragraph["align"];
                out.push(p);
            }
            else if (["html", "body", "main", "article", "section", "div", "header", "footer", "td", "th", "figure"].includes(tag)) {
                flush();
                out.push(...blocks(node, depth + 1));
            }
            else
                pending.push(...inlines(node));
        }
        flush();
        return out;
    }
    return { blocks: blocks(root) };
}
export const DOCUMENT_CSS = "body{font:11pt/1.35 Arial,sans-serif;color:#111}img{max-width:100%;height:auto}table{border-collapse:collapse;width:100%;table-layout:fixed}td,th{border:0.5pt solid #888;padding:5pt;text-align:left;vertical-align:top;overflow-wrap:anywhere}p{white-space:pre-wrap;margin:0 0 6pt}h1,h2,h3{break-after:avoid}tr,img{break-inside:avoid}.dc-page+.dc-page{break-before:page}";
export function pageCss(doc: Local_58f2a647b436) { return doc.pages?.map((p, i) => `@page dc${i}{size:${p.width}pt ${p.height}pt;margin:${p.margins.map(v => `${v}pt`).join(" ")}}.dc-page-${i}{page:dc${i};column-count:${p.columns ?? 1};column-gap:${p.columnGap ?? 18}pt}`).join("") ?? ""; }
export function htmlFragment(doc: Local_58f2a647b436): string {
    function runs(items: Inline[]): string {
        return items.map(r => {
            if ("image" in r)
                return safeImage(r.image) ? `<img src="${x(r.image)}" alt="${x(r.alt)}"${r.width ? ` width="${Math.round(r.width)}"` : ""}${r.height ? ` height="${Math.round(r.height)}"` : ""}>` : x(r.alt);
            let text = x(r.text).replace(/\n/g, "<br>").replace(/\t/g, "&#9;");
            if (r.bold)
                text = `<strong>${text}</strong>`;
            if (r.italic)
                text = `<em>${text}</em>`;
            if (r.underline)
                text = `<u>${text}</u>`;
            const styles = [r.font ? `font-family:${["Arial", "Times New Roman", "Courier New", "Calibri", "Georgia"].includes(r.font) ? r.font : "Arial"}` : "", r.size ? `font-size:${Math.max(1, Math.min(400, r.size))}pt` : "", r.color && /^[a-f0-9]{6}$/i.test(r.color) ? `color:#${r.color}` : ""].filter(Boolean).join(";");
            if (styles)
                text = `<span style="${styles}">${text}</span>`;
            return r.href && safeLink(r.href) ? `<a href="${x(r.href)}" rel="noopener noreferrer">${text}</a>` : text;
        }).join("");
    }
    function blocks(items: Block[]): string {
        let out = "";
        const stack: {
            ordered: boolean;
        }[] = [];
        const close = () => {
            while (stack.length)
                out += `</li></${stack.pop()!.ordered ? "ol" : "ul"}>`;
        };
        for (const b of items) {
            if (b.kind === "paragraph" && b.list) {
                const level = Math.max(0, Math.min(8, b.list.level));
                while (stack.length > level + 1)
                    out += `</li></${stack.pop()!.ordered ? "ol" : "ul"}>`;
                if (stack.length === level + 1 && (stack.at(-1)!.ordered !== b.list.ordered || b.list.start !== undefined))
                    out += `</li></${stack.pop()!.ordered ? "ol" : "ul"}>`;
                if (stack.length === level + 1)
                    out += "</li><li>";
                else
                    while (stack.length <= level) {
                        const ordered = b.list.ordered;
                        out += `<${ordered ? "ol" : "ul"}${ordered && b.list.start ? ` start="${Math.max(1, Math.round(b.list.start))}"` : ""}><li>`;
                        stack.push({ ordered });
                    }
                out += runs(b.runs);
                continue;
            }
            close();
            if (b.kind === "break")
                out += `<div data-page-break="true" style="break-before:${b.column ? "column" : "page"}"></div>`;
            else if (b.kind === "table")
                out += `<table>${b.widths ? `<colgroup>${b.widths.map(w => `<col style="width:${w}pt">`).join("")}</colgroup>` : ""}${b.rows.map((row, i) => `<tr>${row.map((cell, j) => `<${i ? "td" : "th"}${b.spans?.[i]?.[j] ? ` colspan="${b.spans[i][j]}"` : ""}>${blocks(cell)}</${i ? "td" : "th"}>`).join("")}</tr>`).join("")}</table>`;
            else {
                const tag = b.heading ? `h${b.heading}` : "p", styles = `text-align:${b.align ?? "left"};${b.indent ? `margin-left:${b.indent}pt;` : ""}${b.lineHeight ? `line-height:${b.lineHeight};` : ""}`;
                out += `<${tag} style="${styles}"${b.rtl ? ' dir="rtl"' : ""}>${runs(b.runs) || "<br>"}</${tag}>`;
            }
        }
        close();
        return out;
    }
    return doc.pages?.length ? doc.pages.map((p, i) => `<section class="dc-page dc-page-${i}">${p.header ? `<header>${blocks(p.header)}</header>` : ""}${p.background ? `<img src="${x(p.background)}" alt="${p.scanned ? "Scanned page — text not editable" : "PDF page"}">` : blocks(doc.blocks.slice(p.start, p.end))}${p.footer ? `<footer>${blocks(p.footer)}</footer>` : ""}</section>`).join("") : blocks(doc.blocks);
}
export function writeHtml(doc: Local_58f2a647b436, title = "Document"): string { return `<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>${x(title)}</title><style>${DOCUMENT_CSS}${pageCss(doc)}@media screen{body{max-width:860px;margin:32px auto;padding:0 24px}}</style></head><body>${htmlFragment(doc)}</body></html>`; }

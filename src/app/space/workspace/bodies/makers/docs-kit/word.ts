import { downloadBlob, safeFileName, type MakerDocument } from "../kit-render.ts";
const xml = (value: string) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const REL = "http://schemas.openxmlformats.org/package/2006/relationships";
const pt = (s: string) => (parseFloat(s) || 0) * .75;
const tw = (v: number) => Math.round(v * 20);
export async function wordFile(paper: MakerDocument): Promise<Blob> {
    const frame = document.createElement("iframe");
    frame.title = "Preparing Word document";
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("sandbox", "allow-same-origin");
    const width = paper.page.size === "letter" ? 612 : 595.276, height = paper.page.size === "letter" ? 792 : 841.89;
    const margin = Math.min(35, Math.max(5, paper.page.margin ?? 14)) * 72 / 25.4;
    frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${(width - margin * 2) / .75}px;height:1px;border:0;visibility:hidden`;
    const loaded = new Promise<void>((resolve, reject) => { frame.onload = () => resolve(); frame.onerror = () => reject(new Error("Could not prepare Word export.")); });
    frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><style>*{box-sizing:border-box}body{margin:0;color:#17212b;font:12px/1.5 Arial,sans-serif}table{border-collapse:collapse;width:100%}h1,h2,h3{break-after:avoid}${(paper.css ?? "").replace(/<\/style/gi, "<\\/style")}</style></head><body>${paper.html}</body></html>`;
    document.body.append(frame);
    try {
        await loaded;
        const win = frame.contentWindow, dom = frame.contentDocument;
        if (!win || !dom)
            throw new Error("Word export is unavailable.");
        await Promise.race([dom.fonts.ready, new Promise(resolve => setTimeout(resolve, 2000))]);
        const css = (el: Element) => win.getComputedStyle(el);
        const relationships: string[] = [], numbering: string[] = [];
        const bookmarks = new Map<string, number>(Array.from(dom.querySelectorAll("[id]"), (el, i) => [el.id, i + 1] as const));
        const color = (s: string) => { const rgb = s.match(/^rgba?\(\s*(\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)/); return rgb ? rgb.slice(1, 4).map(v => Number(v).toString(16).padStart(2, "0")).join("") : "17212b"; };
        const light = (c: string) => { const [r, g, b] = color(c).match(/../g)!.map(v => parseInt(v, 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b >= 0.75; };
        const fill = (from: Element) => {
            for (let at: Element | null = from; at && at !== dom!.body; at = at.parentElement) {
                const bg = css(at).backgroundColor, parts = bg.match(/^rgba?\(([^)]+)\)/)?.[1].split(/[\s,/]+/).filter(Boolean).map(Number);
                if (parts && (parts[3] ?? 1) > 0)
                    return `<w:shd w:val="clear" w:color="auto" w:fill="${color(bg)}"/>`;
            }
            return "";
        };
        function runs(node: Node): string {
            if (node.nodeType === 3) {
                const text = node.textContent ?? "", parent = node.parentElement!;
                if (!text)
                    return "";
                const s = css(parent), font = s.fontFamily.split(",")[0].replace(/["']/g, "").trim(), size = Math.max(1, Math.round(pt(s.fontSize) * 2));
                const properties = `<w:rFonts w:ascii="${xml(font)}" w:hAnsi="${xml(font)}" w:eastAsia="${xml(font)}"/>${Number(s.fontWeight) >= 600 || s.fontWeight === "bold" ? "<w:b/>" : ""}${s.fontStyle === "italic" ? "<w:i/>" : ""}<w:color w:val="${color(s.color)}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${s.textDecorationLine.includes("underline") ? '<w:u w:val="single"/>' : ""}${light(s.color) ? fill(parent) : ""}`;
                return `<w:r><w:rPr>${properties}</w:rPr>${text.split(/(\n|\t)/).map(part => part === "\n" ? "<w:br/>" : part === "\t" ? "<w:tab/>" : `<w:t xml:space="preserve">${xml(part)}</w:t>`).join("")}</w:r>`;
            }
            if (node.nodeType !== 1)
                return "";
            const el = node as Element;
            if (["SCRIPT", "STYLE", "UL", "OL"].includes(el.tagName))
                return "";
            if (el.tagName === "BR")
                return "<w:r><w:br/></w:r>";
            const content = Array.from(el.childNodes).map(runs).join("");
            if (el.tagName === "A") {
                const href = el.getAttribute("href") ?? "";
                const bookmark = href.startsWith("#") ? bookmarks.get(href.slice(1)) : undefined;
                if (bookmark)
                    return `<w:hyperlink w:anchor="section${bookmark}">${content}</w:hyperlink>`;
                if (/^(https?:\/\/|mailto:)/i.test(href)) {
                    const id = `link${relationships.length + 1}`;
                    relationships.push(`<Relationship Id="${id}" Type="${R}/hyperlink" Target="${xml(href)}" TargetMode="External"/>`);
                    return `<w:hyperlink r:id="${id}">${content}</w:hyperlink>`;
                }
            }
            return content;
        }
        function paragraph(el: Element, numId?: number): string {
            const s = css(el), heading = /^H[1-6]$/.test(el.tagName), left = Math.max(0, pt(s.paddingLeft) + pt(s.marginLeft)), indent = pt(s.textIndent);
            const bookmark = bookmarks.get(el.id);
            const shade = light(s.color) ? fill(el) : "";
            const fontSize = pt(s.fontSize), line = pt(s.lineHeight), align = ["left", "center", "right", "justify"].includes(s.textAlign) ? s.textAlign === "justify" ? "both" : s.textAlign : "left";
            return `<w:p><w:pPr>${heading ? "<w:keepNext/><w:keepLines/>" : ""}<w:widowControl/>${numId ? `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${numId}"/></w:numPr>` : ""}${shade}<w:spacing w:before="${tw(pt(s.marginTop))}" w:after="${tw(pt(s.marginBottom))}" w:line="${Math.round((line && fontSize ? line / fontSize : 1.5) * 240)}" w:lineRule="auto"/><w:ind w:left="${tw(numId ? Math.max(18, left) : left)}" ${indent < 0 || numId ? `w:hanging="${tw(numId ? 12 : -indent)}"` : `w:firstLine="${tw(indent)}"`}/><w:jc w:val="${align}"/>${heading ? `<w:outlineLvl w:val="${Number(el.tagName[1]) - 1}"/>` : ""}</w:pPr>${bookmark ? `<w:bookmarkStart w:id="${bookmark}" w:name="section${bookmark}"/>` : ""}${Array.from(el.childNodes).map(runs).join("")}${bookmark ? `<w:bookmarkEnd w:id="${bookmark}"/>` : ""}</w:p>`;
        }
        function block(el: Element): string {
            const s = css(el);
            if (s.display === "none" || ["SCRIPT", "STYLE"].includes(el.tagName))
                return "";
            const before = ["page", "always"].includes(s.breakBefore) ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : "";
            if (el.tagName === "TABLE") {
                const table = el as HTMLTableElement, rows = Array.from(table.rows), tableWidth = Math.max(1, el.getBoundingClientRect().width);
                const widths = Array.from(rows[0]?.cells ?? [], cell => tw((width - margin * 2) * cell.getBoundingClientRect().width / tableWidth));
                return before + `<w:tbl><w:tblPr><w:tblW w:w="${tw(width - margin * 2)}" w:type="dxa"/><w:tblBorders><w:bottom w:val="single" w:sz="4" w:color="CBD1D7"/><w:insideH w:val="single" w:sz="4" w:color="CBD1D7"/></w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map(v => `<w:gridCol w:w="${v}"/>`).join("")}</w:tblGrid>${rows.map(row => `<w:tr><w:trPr>${row.parentElement?.tagName === "THEAD" ? "<w:tblHeader/>" : ""}</w:trPr>${Array.from(row.cells, (cell, i) => `<w:tc><w:tcPr><w:tcW w:w="${widths[i] ?? 1200}" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>${children(cell) || "<w:p/>"}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`;
            }
            if (["UL", "OL"].includes(el.tagName)) {
                const id = numbering.length + 1, ordered = el.tagName === "OL";
                numbering.push(`<w:abstractNum w:abstractNumId="${id}"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${ordered ? "decimal" : "bullet"}"/><w:lvlText w:val="${ordered ? "%1." : "•"}"/><w:lvlJc w:val="left"/></w:lvl></w:abstractNum><w:num w:numId="${id}"><w:abstractNumId w:val="${id}"/></w:num>`);
                return before + Array.from(el.children, li => paragraph(li, id) + Array.from(li.children).filter(c => ["UL", "OL"].includes(c.tagName)).map(block).join("")).join("");
            }
            if (/^H[1-6]$/.test(el.tagName) || ["P", "LI"].includes(el.tagName))
                return before + paragraph(el);
            return before + children(el);
        }
        function children(parent: Element): string {
            let pending: Node[] = [], out = "";
            const flush = () => {
                if (pending.some(n => n.textContent?.trim())) {
                    const p = dom!.createElement("p");
                    parent.append(p);
                    for (const node of pending)
                        p.append(node.cloneNode(true));
                    out += paragraph(p);
                    p.remove();
                }
                pending = [];
            };
            for (const node of Array.from(parent.childNodes)) {
                if (node.nodeType === 1 && /^(H[1-6]|P|UL|OL|TABLE|SECTION|HEADER|ARTICLE|DIV|FOOTER)$/.test((node as Element).tagName)) {
                    flush();
                    out += block(node as Element);
                }
                else
                    pending.push(node);
            }
            flush();
            return out;
        }
        const body = children(dom.body);
        const files: Record<string, string> = {
            "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`,
            "_rels/.rels": `<Relationships xmlns="${REL}"><Relationship Id="document" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`,
            "word/document.xml": `<w:document xmlns:w="${W}" xmlns:r="${R}"><w:body>${body}<w:sectPr><w:pgSz w:w="${tw(width)}" w:h="${tw(height)}"/><w:pgMar w:top="${tw(margin)}" w:right="${tw(margin)}" w:bottom="${tw(margin)}" w:left="${tw(margin)}"/></w:sectPr></w:body></w:document>`,
            "word/numbering.xml": `<w:numbering xmlns:w="${W}">${numbering.map(v => v.slice(0, v.indexOf("<w:num "))).join("")}${numbering.map(v => v.slice(v.indexOf("<w:num "))).join("")}</w:numbering>`,
            "word/_rels/document.xml.rels": `<Relationships xmlns="${REL}"><Relationship Id="numbering" Type="${R}/numbering" Target="numbering.xml"/>${relationships.join("")}</Relationships>`,
        };
        const { strToU8, zipSync } = await import("fflate");
        const bytes = zipSync(Object.fromEntries(Object.entries(files).map(([key, value]) => [key, strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${value}`)])));
        return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    }
    finally {
        frame.remove();
    }
}
export async function exportWord(paper: MakerDocument): Promise<void> {
    downloadBlob(await wordFile(paper), safeFileName(paper.title, "docx"));
}

import { escapeHtml, type MakerDocument } from "../kit-render.ts";
export function draftBody(markdown: string): string {
    const text = markdown.replace(/\r\n?/g, "\n"), rest = text.replace(/^\s*#[ \t]+[^\n]*(?:\n\s*)*/, "");
    return /^#[ \t]+\S/m.test(rest) ? text : rest;
}
export function writingDocument(title: string, source: string, ownTitle = false): MakerDocument {
    const markdown = ownTitle ? draftBody(source) : source;
    const blocks: string[] = [];
    let paragraph: string[] = [], code: string[] | null = null;
    const inline = (s: string) => escapeHtml(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>");
    const flush = () => {
        if (paragraph.length) {
            blocks.push(`<p>${paragraph.map(inline).join("<br>")}</p>`);
            paragraph = [];
        }
    };
    for (const line of markdown.replace(/\r\n?/g, "\n").split("\n")) {
        if (/^\s*(```|~~~)/.test(line)) {
            flush();
            if (code) {
                blocks.push(`<pre>${escapeHtml(code.join("\n"))}</pre>`);
                code = null;
            }
            else
                code = [];
            continue;
        }
        if (code) {
            code.push(line);
            continue;
        }
        const heading = /^(#{1,6})\s+(.*)/.exec(line), point = /^\s*(?:[-+*]|\d+[.)])\s+(.*)/.exec(line);
        if (heading) {
            flush();
            const level = Math.min(heading[1].length + 1, 6);
            blocks.push(`<h${level}>${inline(heading[2])}</h${level}>`);
        }
        else if (point) {
            flush();
            blocks.push(`<p class="b09-point">• ${inline(point[1])}</p>`);
        }
        else if (!line.trim())
            flush();
        else
            paragraph.push(line);
    }
    flush();
    if (code)
        blocks.push(`<pre>${escapeHtml(code.join("\n"))}</pre>`);
    return { title, html: `<h1>${escapeHtml(title)}</h1>${blocks.join("")}`, page: { size: "a4", margin: 18 }, css: "body{font:12pt/1.65 Georgia,serif}h1{font:700 25pt/1.2 system-ui;margin:0 0 24pt}h2,h3,h4,h5,h6{line-height:1.3;margin:20pt 0 8pt}p{margin:0 0 10pt;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:10pt}code{font-size:.9em}.b09-point{padding-left:14pt;text-indent:-10pt}" };
}

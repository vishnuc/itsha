import { escapeHtml as esc, type MakerDocument } from "../kit-render.ts";
import { formatCitations } from "./formatters.ts";
import { headingFor, type CitationDoc } from "./model.ts";
const spacing = (doc: CitationDoc) => doc.style === "mla9" || doc.style === "apa7" ? 2 : 1.5;
export function citationsPlainText(doc: CitationDoc): string { return [doc.title, ...formatCitations(doc).map(entry => entry.plain)].join("\n\n"); }
export function citationClipboardParagraph(doc: CitationDoc, html: string): string {
    return `<p style="font-family:Times New Roman,serif;font-size:12pt;line-height:${spacing(doc)};margin:0 0 ${spacing(doc) === 2 ? "0" : "12pt"} 0.5in;text-indent:-0.5in">${html}</p>`;
}
export function citationsClipboardHtml(doc: CitationDoc): string {
    return `<div><h1 style="font-family:Times New Roman,serif;font-size:12pt;font-weight:${doc.style === "apa7" ? 700 : 400};text-align:center">${esc(headingFor(doc.style))}</h1>${formatCitations(doc).map(entry => citationClipboardParagraph(doc, entry.html)).join("")}</div>`;
}
export function citationsDocument(doc: CitationDoc): MakerDocument {
    return { title: doc.title, page: { size: doc.page, margin: 25.4 }, html: `${doc.name.trim() ? `<p class="ct-document-name">${esc(doc.name.trim())}</p>` : ""}<h1>${esc(headingFor(doc.style))}</h1>${formatCitations(doc).map(entry => `<p class="ct-reference">${entry.html}</p>`).join("")}`, css: `
    body{font-family:"Times New Roman",Times,serif;font-size:12pt;line-height:${spacing(doc)};color:#17212b}h1{font-size:12pt;font-weight:${doc.style === "apa7" ? 700 : 400};text-align:center;margin:0 0 12pt;break-after:avoid}.ct-document-name{text-align:center;margin:0 0 6pt}.ct-reference{padding-left:.5in;text-indent:-.5in;margin:0 0 ${spacing(doc) === 2 ? "0" : "12pt"};break-inside:avoid;overflow-wrap:anywhere}a{color:inherit;text-decoration:none}
  ` };
}

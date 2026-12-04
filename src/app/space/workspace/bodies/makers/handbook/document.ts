import { escapeHtml, writtenDate, type MakerDocument } from "../kit-render.ts";
const kindWord = (kind: string) => kind.charAt(0).toUpperCase() + kind.slice(1);
import type { HandbookDoc, HandbookSection } from "./model.ts";
export function handbookDocument(doc: HandbookDoc): MakerDocument {
    const e = escapeHtml, lines = (v: string) => e(v).replace(/\n/g, "<br>");
    const entries = (s: HandbookSection) => s.entries.filter(v => v.trim()).map((v, i) => `<p class="${s.kind === "procedure" || s.kind === "checklist" ? "hb-step" : "hb-paragraph"}">${s.kind === "procedure" ? `${i + 1}. ` : s.kind === "checklist" ? "☐ " : ""}${lines(v)}</p>`).join("");
    return { title: doc.title, page: { size: doc.page, margin: 20 }, html: `<header><h1>${e(doc.title)}</h1>${doc.version || doc.date ? `<p class="hb-meta">${[doc.version && `Version ${doc.version}`, writtenDate(doc.date)].filter(Boolean).map(e).join(" · ")}</p>` : ""}</header>${doc.sections.length ? `<h2>Contents</h2>${doc.sections.map((s, i) => `<p class="hb-toc"><a href="#hb-${i}">${i + 1}. ${e(s.title || "Untitled section")}</a></p>`).join("")}` : ""}${doc.sections.map((s, i) => `<h2 id="hb-${i}">${i + 1}. ${e(s.title || "Untitled section")}</h2><p class="hb-meta">${[kindWord(s.kind), s.owner && `Owner: ${s.owner}`, s.updated && `Updated: ${writtenDate(s.updated)}`].filter(Boolean).map(e).join(" · ")}</p>${entries(s)}`).join("")}`, css: "body{font:11pt/1.6 Arial,sans-serif;color:#17212b}h1{font-size:28pt;line-height:1.2;margin:0 0 12pt;overflow-wrap:anywhere}h2{font-size:15pt;line-height:1.3;margin:24pt 0 8pt;break-after:avoid;overflow-wrap:anywhere}.hb-meta{font-size:9pt;color:#59636d;break-after:avoid}.hb-toc{margin:0 0 4pt}.hb-toc a{text-decoration:none}.hb-step{padding-left:20pt;text-indent:-20pt}p{margin:0 0 9pt;overflow-wrap:anywhere;orphans:3;widows:3}" };
}
export function markdown(doc: HandbookDoc) {
    const plain = (s: string) => s.replace(/\\/g, "\\\\").replace(/([`*_\[\]<>#])/g, "\\$1");
    const content = doc.sections.flatMap((section, i) => [`\n## ${i + 1}. ${plain(section.title || "Untitled section")}`, [kindWord(section.kind), section.owner && `Owner: ${plain(section.owner)}`, section.updated && `Updated: ${writtenDate(section.updated)}`].filter(Boolean).join(" · "), "", ...section.entries.map((value, n) => {
            const lines = plain(value).split("\n");
            if (section.kind === "procedure")
                return `${n + 1}. ${lines.join("\n    ")}`;
            if (section.kind === "checklist")
                return `- [ ] ${lines.join("\n      ")}`;
            return `${lines.join("  \n")}\n`;
        })]);
    return [`# ${plain(doc.title)}`, [doc.version && `Version ${plain(doc.version)}`, writtenDate(doc.date)].filter(Boolean).join(" · "), "## Contents", ...doc.sections.map((s, i) => `${i + 1}. ${plain(s.title || "Untitled section")}`), ...content].join("\n") + "\n";
}

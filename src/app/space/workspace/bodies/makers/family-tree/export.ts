"use client";
import { escapeHtml as esc, type MakerDocument } from "../kit-render.ts";
import { CARD_H, CARD_W, layoutFamily, type TreeLayout } from "./tree-layout.ts";
import type { FamilyTreeDoc } from "./model.ts";
const short = (s: string, cap: number) => [...s].length > cap ? [...s].slice(0, cap - 1).join("") + "…" : s;
export function familySvg(doc: FamilyTreeDoc, layout = layoutFamily(doc)): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}" role="img"><title>${esc(doc.title || "Family tree")}</title><rect width="100%" height="100%" fill="white"/><text x="32" y="36" fill="#17212b" font-family="system-ui,sans-serif" font-size="22">${esc(short(doc.title || "Family tree", 80))}</text><g fill="none" stroke="#7c8c99" stroke-width="1.5">${layout.paths.map(d => `<path d="${d}"/>`).join("")}</g>${layout.nodes.map(({ person: p, x, y }) => `<g transform="translate(${x} ${y})"><title>${esc(p.name || "Unnamed person")}${p.note ? ` — ${esc(p.note)}` : ""}</title><rect width="${CARD_W}" height="${CARD_H}" rx="9" fill="#f7f9fa" stroke="#cdd5dc"/><text x="12" y="29" fill="#17212b" font-family="system-ui,sans-serif" font-size="14">${esc(short(p.name || "Unnamed person", 21))}</text><text x="12" y="53" fill="#53606b" font-family="system-ui,sans-serif" font-size="11">${esc([p.born ? `b. ${p.born}` : "", p.died ? `d. ${p.died}` : ""].filter(Boolean).join(" · "))}</text></g>`).join("")}</svg>`;
}
export async function familyPng(svg: string, layout: TreeLayout): Promise<Blob> {
    const scale = Math.min(2, 8192 / layout.width, 8192 / layout.height, Math.sqrt(16000000 / (layout.width * layout.height)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(layout.width * scale));
    canvas.height = Math.max(1, Math.round(layout.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx)
        throw new Error("This browser cannot export PNG. Export SVG instead.");
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    try {
        const image = new Image();
        image.src = url;
        try {
            await image.decode();
        }
        catch {
            throw new Error("This browser could not render the tree as PNG. Export SVG instead.");
        }
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob?.type === "image/png" ? resolve(blob) : reject(new Error("This browser cannot write PNG. Export SVG instead.")), "image/png"));
    }
    finally {
        URL.revokeObjectURL(url);
        canvas.width = 1;
        canvas.height = 1;
    }
}
export function familyDocument(doc: FamilyTreeDoc): MakerDocument {
    const name = (id: string) => doc.people.find(p => p.id === id)?.name || "Unnamed person";
    const html = `<h1>${esc(doc.title || "Family tree")}</h1><p>Private family record · Share exported copies only with permission.</p><figure>${familySvg(doc)}</figure><h2>People and relationships</h2>${doc.people.map(p => {
        const parents = [...new Set(doc.unions.filter(u => u.children.includes(p.id)).flatMap(u => u.partners))];
        const partners = [...new Set(doc.unions.filter(u => u.partners.includes(p.id)).flatMap(u => u.partners.filter(id => id !== p.id)))];
        const children = [...new Set(doc.unions.filter(u => u.partners.includes(p.id)).flatMap(u => u.children))];
        return `<section><h3>${esc(p.name || "Unnamed person")}</h3><p>${[p.born ? `Born ${p.born}` : "", p.died ? `Died ${p.died}` : ""].filter(Boolean).map(esc).join(" · ")}</p>${([["Parents", parents], ["Partners", partners], ["Children", children]] as const).filter(([, ids]) => ids.length).map(([label, ids]) => `<p><strong>${label}:</strong> ${ids.map(id => esc(name(id))).join(", ")}</p>`).join("")}${p.note ? `<p>${esc(p.note).replace(/\n/g, "<br>")}</p>` : ""}</section>`;
    }).join("")}`;
    return { title: doc.title || "Family tree", html, page: { size: "a4", margin: 14 }, css: "h1{font-size:24px}h2{margin-top:24px}h3,p{margin:5px 0}p{overflow-wrap:anywhere;white-space:normal}figure{margin:20px 0;break-inside:avoid}figure svg{display:block;max-width:100%;height:auto;max-height:230mm;margin:auto}section{border-top:1px solid #dce1e5;padding:10px 0;break-inside:avoid}" };
}

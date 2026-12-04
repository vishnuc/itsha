import { escapeHtml as e, type MakerDocument } from "../kit-render.ts";
import { cardWebsite } from "../business-card/model.ts";
import type { ContactCardDoc } from "./model.ts";
export const contactLines = (s: string) => s.split(/\r\n|\r|\n/).map(x => x.trim()).filter(Boolean);
const vcardName = (name: string) => { const words = name.trim().split(/\s+/).filter(Boolean); return words.length > 1 ? `${escapeV(words.at(-1)!)};${escapeV(words.slice(0, -1).join(" "))};;;` : `;${escapeV(words[0] ?? "")};;;`; };
const escapeV = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/[,;]/g, "\\$&");
const fold = (s: string) => {
    const encoder = new TextEncoder();
    let out = "", size = 0;
    for (const c of s) {
        const n = encoder.encode(c).length;
        if (size + n > 75) {
            out += "\r\n ";
            size = 1;
        }
        out += c;
        size += n;
    }
    return out;
};
export function contactVCard(d: ContactCardDoc): string {
    const rows = ["BEGIN:VCARD", "VERSION:3.0", `FN:${escapeV(d.name || d.company || "Contact")}`, `N:${vcardName(d.name)}`,
        ...(d.company ? [`ORG:${escapeV(d.company)}`] : []), ...(d.job ? [`TITLE:${escapeV(d.job)}`] : []),
        ...contactLines(d.phones).map(s => `TEL;TYPE=WORK,VOICE:${escapeV(s)}`), ...contactLines(d.emails).map(s => `EMAIL;TYPE=INTERNET,WORK:${escapeV(s)}`),
        ...(cardWebsite(d.website) ? [`URL:${escapeV(cardWebsite(d.website))}`] : []), ...(d.address ? [`ADR;TYPE=WORK:;;${escapeV(d.address)};;;;`] : []),
        ...contactLines(d.local_3e860f41a5ea).map(s => `X-SOCIALPROFILE:${escapeV(s)}`), "END:VCARD"];
    return rows.map(fold).join("\r\n") + "\r\n";
}
export function contactLink(value: string, type: "phone" | "email" | "url"): string {
    if (type === "url")
        return cardWebsite(value);
    if (type === "email")
        return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value) ? `mailto:${encodeURIComponent(value).replace(/%40/g, "@")}` : "";
    return /^\+?[\d ()-]{3,40}$/.test(value) && /\d/.test(value) ? `tel:${value.replace(/[ ()-]/g, "")}` : "";
}
export function contactArtwork(d: ContactCardDoc): {
    svg: string;
    height: number;
} {
    const bg = d.theme === "light" ? "#ffffff" : d.theme === "navy" ? "#183153" : "#20242a", fg = d.theme === "light" ? "#17212b" : "#ffffff";
    const context = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
    const wrap = (s: string, size: number, bold = false) => {
        if (context)
            context.font = `${bold ? "600" : "400"} ${size}px Arial`;
        const width = (v: string) => context ? context.measureText(v).width : [...v].reduce((n, c) => n + (/[\u2e80-\uffef]/u.test(c) ? size : size * .8), 0);
        const rows: string[] = [];
        let line = "";
        for (const word of s.split(/(?<=\s)/u)) {
            if (line && width(line + word) > 496) {
                rows.push(line.trimEnd());
                line = "";
            }
            for (const char of word) {
                if (line && width(line + char) > 496) {
                    rows.push(line.trimEnd());
                    line = "";
                }
                line += char;
            }
        }
        if (line)
            rows.push(line.trimEnd());
        return rows;
    };
    let y = d.logo ? 174 : 64;
    const parts: string[] = d.logo ? [`<image href="${e(d.logo)}" x="52" y="48" width="80" height="80" preserveAspectRatio="xMinYMid meet"/>`] : [];
    const text = (s: string, size: number, bold = false, opacity = 1) => {
        for (const line of wrap(s, size, bold)) {
            y += size;
            parts.push(`<text x="52" y="${y}" fill="${fg}" fill-opacity="${opacity}" font-family="Arial,Helvetica,sans-serif" font-size="${size}" font-weight="${bold ? 600 : 400}">${e(line)}</text>`);
            y += size * .5;
        }
    };
    text(d.name || d.company || "Name — draft", 34, true);
    if (d.job) {
        y += 6;
        text(d.job, 21, false, .8);
    }
    if (d.company && d.name)
        text(d.company, 21, false, .8);
    y += 24;
    const group = (label: string, values: string[], kind?: "phone" | "email" | "url") => {
        if (!values.length)
            return;
        parts.push(`<path d="M52 ${y}H548" stroke="${fg}" stroke-opacity=".16"/>`);
        y += 18;
        text(label.toUpperCase(), 13, false, .65);
        y += 6;
        for (const value of values) {
            const href = kind ? contactLink(value, kind) : "", start = parts.length;
            text(value, 22);
            y += 6;
            if (href)
                parts.splice(start, parts.length - start, `<a href="${e(href)}" target="_blank" rel="noreferrer">${parts.slice(start).join("")}</a>`);
        }
        y += 16;
    };
    group("Phone", contactLines(d.phones), "phone");
    group("Email", contactLines(d.emails), "email");
    group("Website", d.website ? [d.website] : [], "url");
    group("Address", contactLines(d.address));
    group("Local_f1b7505afa5c", contactLines(d.local_3e860f41a5ea), "url");
    const height = Math.max(360, Math.ceil(y + 30));
    return { height, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="${height}" viewBox="0 0 600 ${height}" role="img" aria-label="${e(d.name || d.title)}"><title>${e(d.name || d.title)}</title><rect width="600" height="${height}" fill="${bg}"/>${parts.join("")}</svg>` };
}
export function contactDocument(d: ContactCardDoc): MakerDocument {
    const row = (heading: string, value: string) => value ? `<section><h2>${heading}</h2><p>${e(value).replace(/\r\n|\r|\n/g, "<br>")}</p></section>` : "";
    return { title: d.title, page: { size: "a4", margin: 18 }, html: `<header>${d.logo ? `<img src="${e(d.logo)}" alt="Business logo">` : ""}<h1>${e(d.name || d.company || "Name — draft")}</h1><p>${e([d.job, d.name ? d.company : ""].filter(Boolean).join(" · "))}</p></header>${row("Phone", d.phones)}${row("Email", d.emails)}${row("Website", d.website)}${row("Address", d.address)}${row("Local_f1b7505afa5c", d.local_3e860f41a5ea)}`, css: `body{font:12px/1.6 Arial,sans-serif}header{border-bottom:2px solid #283e50;padding-bottom:22px;margin-bottom:24px;break-inside:avoid}header img{display:block;width:72px;height:72px;object-fit:contain;margin-bottom:20px}h1{font-size:28px;line-height:1.2;margin:0 0 8px}p{margin:0;overflow-wrap:anywhere}h1,h2{overflow-wrap:anywhere}section{margin-bottom:18px;break-inside:avoid}h2{font-size:10px;text-transform:uppercase;letter-spacing:.1em;color:#53606b;margin:0 0 5px}` };
}
export async function raster(source: string, width: number, height: number, integer = false): Promise<Blob> {
    const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml" }));
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx)
            throw new Error("PNG export is unavailable in this browser.");
        if (integer) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, width, height);
            ctx.imageSmoothingEnabled = false;
            const scale = Math.max(1, Math.floor(Math.min(width / image.width, height / image.height)));
            const w = image.width * scale, h = image.height * scale;
            ctx.drawImage(image, Math.floor((width - w) / 2), Math.floor((height - h) / 2), w, h);
        }
        else
            ctx.drawImage(image, 0, 0, width, height);
        return await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("This browser could not create a PNG.")), "image/png"));
    }
    finally {
        URL.revokeObjectURL(url);
    }
}

import { SECTION_TITLE, hasLabel, local_2ad1ab77a494, isGeo, isInk, isSection, style, type Doc, type El, type Point } from "./doc.ts";
import { LINE_PX, OUTLINE_PX, boundsOf, databaseRim, dist, fontPx, headInset, headPath, outline, outlineDetails, polylinePath, roundedPath, sampleCurve, sectionTitleBox, union, type Box, type Route } from "./geom.ts";
import { byId, routeOf } from "./editor.ts";
import { elInk } from "./ink.ts";
import { paint } from "./paint.ts";
import { PAD, column, fontFamily, lineHeight, textWidth, wrap } from "./text.ts";
const esc = (s: string) => Array.from(s, ch => ch.length === 1 && ch.charCodeAt(0) >= 0xd800 && ch.charCodeAt(0) <= 0xdfff ? "\ufffd" : ch).join("")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f = (n: number) => Math.round(n * 100) / 100;
export const local_ee7d640a388a = (e: El, text = e.text ?? "") => {
    const px = fontPx(e), lines = wrap(text, px, 208, !!e.bold, e.font);
    return { lines, width: Math.min(220, Math.max(0, ...lines.map(line => textWidth(line, px, !!e.bold, e.font))) + 12), height: lines.length * px * lineHeight(e.font) + 2 };
};
type Cubic = [
    Point,
    Point,
    Point,
    Point
];
const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
function split(c: Cubic, t: number): [
    Cubic,
    Cubic
] {
    const a = lerp(c[0], c[1], t), b = lerp(c[1], c[2], t), z = lerp(c[2], c[3], t), d = lerp(a, b, t), e = lerp(b, z, t), p = lerp(d, e, t);
    return [[c[0], a, d, p], [p, e, z, c[3]]];
}
function trimCurves(curves: Cubic[], amount: number): Cubic[] {
    const out = curves.slice();
    while (out.length && amount > 0) {
        const pts = sampleCurve(out[0], 48);
        let length = 0, cut = 0;
        for (let i = 1; i < pts.length; i++) {
            const step = dist(pts[i - 1], pts[i]);
            if (length + step >= amount) {
                cut = (i - 1 + (amount - length) / (step || 1)) / 48;
                break;
            }
            length += step;
        }
        if (cut) {
            out[0] = split(out[0], cut)[1];
            break;
        }
        amount -= length;
        out.shift();
    }
    return out;
}
const reverseCurves = (curves: Cubic[]): Cubic[] => curves.slice().reverse().map((c): Cubic => [c[3], c[2], c[1], c[0]]);
export function local_1dd8250aa950(e: El, r: Route): string {
    const st = style(e), w = LINE_PX[st.weight], a = headInset(st.start, w), b = headInset(st.end, w);
    if (!a && !b)
        return r.d;
    if (r.curves || r.curve) {
        const curves = reverseCurves(trimCurves(reverseCurves(trimCurves(r.curves ?? [r.curve!], a)), b));
        return curves.map((c, i) => `${i ? "" : `M${f(c[0].x)} ${f(c[0].y)}`}C${f(c[1].x)} ${f(c[1].y)} ${f(c[2].x)} ${f(c[2].y)} ${f(c[3].x)} ${f(c[3].y)}`).join("");
    }
    const pts = r.pts.slice();
    for (const amount of [a, b]) {
        let left = amount;
        while (pts.length > 1 && left > 0) {
            const length = dist(pts[0], pts[1]);
            if (length <= left) {
                left -= length;
                pts.shift();
            }
            else {
                pts[0] = lerp(pts[0], pts[1], left / length);
                left = 0;
            }
        }
        pts.reverse();
    }
    return st.route === "elbow" ? roundedPath(pts, 10) : polylinePath(pts);
}
function label(e: El, box: Box, color: string): string {
    if (!e.text)
        return "";
    const px = fontPx(e), st = style(e), lines = wrap(e.text, px, local_2ad1ab77a494(e) ? 208 : column(e), !!e.bold, e.font), lh = px * lineHeight(e.font), pad = PAD(e);
    const anchor = st.align === "l" ? "start" : st.align === "r" ? "end" : "middle";
    const inner = local_2ad1ab77a494(e) ? { x: box.x - (box.w - 12) / 2, w: box.w - 12 } : { x: box.x + (box.w - column(e)) / 2, w: column(e) };
    const x = st.align === "l" ? inner.x : st.align === "r" ? inner.x + inner.w : inner.x + inner.w / 2;
    const total = lines.length * lh, top = e.kind === "text" ? box.y + pad.y : box.y + (box.h - total) / 2;
    return `<text xml:space="preserve" font-family="${esc(fontFamily(e.font))}" font-size="${px}" font-weight="${e.bold ? 600 : 400}" fill="${color}" text-anchor="${anchor}" dominant-baseline="central">${lines.map((l, i) => `<tspan x="${f(x)}" y="${f(top + lh * (i + .5))}">${esc(l) || " "}</tspan>`).join("")}</text>`;
}
const dash = (e: El, w: number) => e.dash === "dashed" ? ` stroke-dasharray="${w * 4} ${w * 3}"` : e.dash === "dotted" ? ` stroke-dasharray="0.01 ${w * 2.6}"` : "";
function element(doc: Doc, e: El): string {
    const p = paint(e, true), st = style(e), op = e.opacity !== undefined && e.opacity < 1 ? ` opacity="${e.opacity}"` : "";
    if (local_2ad1ab77a494(e)) {
        const r = routeOf(doc, e), w = LINE_PX[st.weight];
        const d = local_1dd8250aa950(e, r);
        const heads = [headPath(st.start, r.start, r.startDir, w), headPath(st.end, r.end, r.endDir, w)].filter(h => h !== null);
        const head = (filled: boolean) => {
            const data = heads.filter(h => h.filled === filled).map(h => h.d).join(" ");
            return data ? `<path d="${data}" fill="${filled ? p.stroke : "none"}" stroke="${p.stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` : "";
        };
        let text = "";
        if (e.text) {
            const { width, height } = local_ee7d640a388a(e);
            text = `<rect x="${f(r.label.x - width / 2)}" y="${f(r.label.y - height / 2)}" width="${f(width)}" height="${f(height)}" rx="4" fill="#ffffff"/>` + label(e, { x: r.label.x, y: r.label.y - height / 2 + 1, w: width, h: height - 2 }, "#1f2328");
        }
        return `<g${op}><path d="${d}" fill="none" stroke="${p.stroke}" stroke-width="${w}"${dash(e, w)} stroke-linecap="round" stroke-linejoin="round"/>${head(true)}${head(false)}${text}</g>`;
    }
    const rot = e.rotation && !isSection(e) ? ` transform="rotate(${f(e.rotation)} ${f(e.x + e.w / 2)} ${f(e.y + e.h / 2)})"` : "";
    const local = (body: string, opacity = op) => `<g${rot}${opacity}><g transform="translate(${f(e.x)} ${f(e.y)})">${body}</g></g>`;
    if (isInk(e)) {
        const ink = elInk(e), o = e.kind === "highlighter" ? ` opacity="${f(0.4 * (e.opacity ?? 1))}"` : op;
        return local(ink.filled ? `<path d="${ink.d}" fill="${p.stroke}"/>` : `<path d="${ink.d}" fill="none" stroke="${p.stroke}" stroke-width="${ink.width}" stroke-linecap="round" stroke-linejoin="round"/>`, o);
    }
    if (e.kind === "image")
        return local(`<image href="${esc(e.src!)}" width="${f(e.w)}" height="${f(e.h)}" preserveAspectRatio="xMidYMid meet"/>`);
    if (isSection(e)) {
        const title = e.text || SECTION_TITLE, tab = sectionTitleBox(e, textWidth(title, 14, true, e.font)), lh = 14 * lineHeight(e.font);
        return `<g${op}><rect x="${f(e.x)}" y="${f(e.y)}" width="${f(e.w)}" height="${f(e.h)}" rx="12" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1" vector-effect="non-scaling-stroke"/><rect x="${f(tab.x)}" y="${f(tab.y)}" width="${f(tab.w)}" height="${f(tab.h)}" rx="6" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1"/><text xml:space="preserve" x="${f(tab.x + 12)}" y="${f(tab.y + (tab.h - lh) / 2 + lh / 2)}" dominant-baseline="central" font-family="${esc(fontFamily(e.font))}" font-size="14" font-weight="600" fill="${p.text}">${esc(title)}</text></g>`;
    }
    let shape = "";
    if (e.kind === "sticky")
        shape = `<rect width="${f(e.w)}" height="${f(e.h)}" rx="3" fill="${p.fill}"/>`;
    else if (isGeo(e)) {
        const sw = OUTLINE_PX[st.weight], clean = outline(e.kind, e.w, e.h);
        const stroke = [clean, ...outlineDetails(e.kind, e.w, e.h), ...(e.kind === "database" ? [databaseRim(e.w, e.h)] : [])].join(" ");
        shape = (p.fill !== "none" ? `<path d="${clean}" fill="${p.fill}"/>` : "")
            + `<path d="${stroke}" fill="none" stroke="${p.stroke}" stroke-width="${sw}"${dash(e, sw)} stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    return local(`${shape}${label(e, { x: 0, y: 0, w: e.w, h: e.h }, p.text)}`);
}
export function toSvg(doc: Doc, only?: string[], transparent = false): {
    svg: string;
    width: number;
    height: number;
} | null {
    const pick = only?.length ? new Set(only) : null;
    const els = doc.elements.filter(e => !e.hidden && (!pick || pick.has(e.id)));
    const b = union(els.flatMap(e => {
        const box = boundsOf(e, byId(doc));
        if (isSection(e))
            return [box, sectionTitleBox(e, textWidth(e.text || SECTION_TITLE, 14, true, e.font))];
        if (!local_2ad1ab77a494(e) || !e.text)
            return [box];
        const r = routeOf(doc, e), { width, height } = local_ee7d640a388a(e);
        return [box, { x: r.label.x - width / 2, y: r.label.y - height / 2, w: width, h: height }];
    }));
    if (!b)
        return null;
    const pad = 32, x = b.x - pad, y = b.y - pad, width = Math.ceil(b.w + pad * 2), height = Math.ceil(b.h + pad * 2);
    const body = [...els.filter(isSection), ...els.filter(e => !isSection(e))].map(e => element(doc, e)).join("");
    const css = fontStyles(fontsFor(els));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(x)} ${f(y)} ${width} ${height}" width="${width}" height="${height}"><title>${esc(doc.title)}</title>${css ? `<defs><style>${css}</style></defs>` : ""}${transparent ? "" : `<rect x="${f(x)}" y="${f(y)}" width="${width}" height="${height}" fill="#ffffff"/>`}${body}</svg>`;
    return { svg, width, height };
}
type FontAsset = {
    url: string;
    family: string;
    range?: string;
    text: string;
    weight: string;
};
const fontData = new Map<string, string>(), fontRequests = new Map<string, Promise<string>>();
function fontsFor(elements: El[]): FontAsset[] {
    const labels = elements.filter(e => !e.hidden && hasLabel(e) && (e.text || isSection(e)));
    const mono = labels.filter(e => e.font === "mono").map(e => e.text || SECTION_TITLE).join("\n");
    const assets: FontAsset[] = [];
    if (mono)
        assets.push({ url: "/fonts/jetbrains-v1.woff2", family: "JetBrains Mono", text: mono, weight: "100 800" });
    return assets;
}
function fontStyles(assets: FontAsset[]): string {
    return assets.map(asset => {
        const source = fontData.get(asset.url) ?? (typeof location === "undefined" ? asset.url : new URL(asset.url, location.href).href);
        return `@font-face{font-family:"${asset.family}";font-style:normal;font-weight:${asset.weight};src:url("${esc(source)}") format("woff2");${asset.range ? `unicode-range:${asset.range};` : ""}}`;
    }).join("");
}
function fetchFont(asset: FontAsset): Promise<string> {
    const cached = fontData.get(asset.url);
    if (cached)
        return Promise.resolve(cached);
    const pending = fontRequests.get(asset.url);
    if (pending)
        return pending;
    const request = (async () => {
        const response = await fetch(asset.url, { credentials: "omit", signal: AbortSignal.timeout(12000) });
        if (!response.ok)
            throw new Error("A canvas font could not be loaded. Try exporting again when connected.");
        const bytes = new Uint8Array(await response.arrayBuffer());
        let binary = "";
        for (let i = 0; i < bytes.length; i += 8192)
            binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
        const data = `data:font/woff2;base64,${btoa(binary)}`;
        fontData.set(asset.url, data);
        return data;
    })();
    fontRequests.set(asset.url, request);
    void request.catch(() => { fontRequests.delete(asset.url); });
    return request;
}
const loadedFaces = new Map<string, Promise<void>>();
async function prepareFont(asset: FontAsset): Promise<void> {
    textWidth(asset.text, 14, false, "mono");
    const data = await fetchFont(asset);
    if (typeof document === "undefined" || !document.fonts || typeof FontFace === "undefined")
        return;
    let loaded = loadedFaces.get(asset.url);
    if (!loaded) {
        const face = new FontFace(asset.family, `url("${data}") format("woff2")`, { style: "normal", weight: asset.weight, ...(asset.range ? { unicodeRange: asset.range } : {}) });
        document.fonts.add(face);
        loaded = face.load().then(() => { });
        loadedFaces.set(asset.url, loaded);
        void loaded.catch(() => { document.fonts.delete(face); loadedFaces.delete(asset.url); });
    }
    await loaded;
    await Promise.all([400, 600].map(weight => document.fonts.load(`${weight} 14px "${asset.family}"`, asset.text)));
}
export async function toSvgAsync(doc: Doc, only?: string[], transparent = false): Promise<ReturnType<typeof toSvg>> {
    const pick = only?.length ? new Set(only) : null;
    const elements = doc.elements.filter(e => !e.hidden && (!pick || pick.has(e.id)));
    const assets = fontsFor(elements);
    await Promise.all(assets.map(prepareFont));
    if (assets.length && typeof document !== "undefined" && document.fonts)
        await document.fonts.ready;
    return toSvg(doc, only, transparent);
}
async function inlineImages(svg: string): Promise<string> {
    const links = [...new Set([...svg.matchAll(/<image href="([^"]+)"/g)].map(m => m[1]))];
    for (const escaped of links) {
        const url = escaped.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
        const res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(12000) }).catch(() => null);
        if (!res?.ok)
            throw new Error("A linked picture's host does not allow copying it. Export SVG instead, or remove that picture.");
        const blob = await res.blob();
        if (blob.size > 16 * 1024 * 1024)
            throw new Error("A linked picture is too large to export. Export SVG instead.");
        const data = await new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = bad; r.readAsDataURL(blob); });
        svg = svg.split(`href="${escaped}"`).join(`href="${data}"`);
    }
    return svg;
}
export function pngSize(width: number, height: number, requestedScale = 2) {
    const scale = Math.min(Math.max(1, Math.min(3, requestedScale)), 8192 / Math.max(width, height), Math.sqrt(16700000 / (width * height)));
    return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
export async function toPng(doc: Doc, only?: string[], transparent = false, requestedScale = 2): Promise<Blob> {
    const out = await toSvgAsync(doc, only, transparent);
    if (!out)
        throw new Error("There is nothing to export yet.");
    const svg = await inlineImages(out.svg);
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((ok, bad) => {
        const timer = setTimeout(() => { img.src = ""; bad(new Error("The export took too long. Try SVG instead.")); }, 15000);
        img.onload = () => { clearTimeout(timer); ok(); };
        img.onerror = () => { clearTimeout(timer); bad(new Error("The picture could not be drawn.")); };
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });
    await new Promise(r => setTimeout(r, 120));
    const size = pngSize(out.width, out.height, requestedScale);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context)
        throw new Error("This browser could not create the picture. Export SVG instead.");
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return new Promise((ok, bad) => canvas.toBlob(b => b ? ok(b) : bad(new Error("The PNG could not be made.")), "image/png"));
}
export function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
}
export const fileName = (doc: Doc, ext: string) => `${(doc.title.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "Canvas").slice(0, 60)}.${ext}`;
export function copyPng(doc: Doc, only?: string[], transparent = false, scale = 2): Promise<void> {
    if (!navigator.clipboard || typeof ClipboardItem === "undefined")
        return Promise.reject(new Error("This browser cannot copy pictures. Export a PNG instead."));
    return navigator.clipboard.write([new ClipboardItem({ "image/png": toPng(doc, only, transparent, scale) })]);
}

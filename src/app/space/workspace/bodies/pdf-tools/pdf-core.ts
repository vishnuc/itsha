import type { PDFDocument, PDFObjectCopier, PDFPage, PDFFont } from "pdf-lib";
import { flattenFields, type FormField } from "./forms.ts";
export const MAX_BYTES = 200 * 1024 * 1024;
export const MAX_PAGES = 1000;
export type ImageSize = "a4" | "letter" | "own";
export type Ink = {
    rotation?: number;
    strokes: number[][][];
    x: number;
    y: number;
    width: number;
};
export type Page = {
    ink?: Ink[];
    id: string;
    source?: string;
    index: number;
    name: string;
    width: number;
    height: number;
    rotation: number;
};
export type PdfSource = {
    formEdited?: boolean;
    fields?: FormField[];
    formWarning?: string;
    id: string;
    name: string;
    buffer: ArrayBuffer;
    kind: "pdf" | "image";
    image?: ArrayBuffer;
    mime?: string;
};
export type Options = {
    imageSize: ImageSize;
    watermark: {
        enabled: boolean;
        text: string;
        size: number;
        opacity: number;
        angle: number;
        color: string;
        scope: "all" | "selected";
    };
    numbers: {
        enabled: boolean;
        position: "bottom-centre" | "bottom-right" | "top-right";
        format: "number" | "page" | "total";
        first: number;
        skip: boolean;
    };
    details: {
        title: string;
        author: string;
        subject: string;
        remove: boolean;
    };
};
export type WriteContext = {
    sources: ReadonlyMap<string, PdfSource>;
    pages: Page[];
    selected: ReadonlySet<string>;
    options: Options;
    onProgress?: (label: string, done: number, total: number) => void;
};
export const defaultOptions = (): Options => ({
    imageSize: "a4",
    watermark: { enabled: false, text: "", size: 40, opacity: 25, angle: 45, color: "#808080", scope: "all" },
    numbers: { enabled: false, position: "bottom-centre", format: "number", first: 1, skip: false },
    details: { title: "", author: "", subject: "", remove: false },
});
export const turn = (n: number) => ((n % 360) + 360) % 360;
export function dimensions(p: Page): [
    number,
    number
] { return p.rotation % 180 ? [p.height, p.width] : [p.width, p.height]; }
export const pause = (ms = 0) => new Promise<void>(resolve => setTimeout(resolve, ms));
export function check(signal: AbortSignal) {
    if (signal.aborted)
        throw new DOMException("Cancelled", "AbortError");
}
const passwordReason = "This PDF is password-protected. Remove the password in the app that made it, then try again.";
export function reason(error: unknown): string {
    if (error instanceof Error && /ChunkLoadError|Loading chunk|dynamically imported module/i.test(`${error.name} ${error.message}`))
        return "The PDF tools could not load. Connect once to load the tools, then try again. Your files stay on this device.";
    if (error instanceof Error && /EncryptedPDFError|PasswordException/.test(error.name))
        return passwordReason;
    if (error instanceof Error && /encrypted|password.protected/i.test(error.message))
        return passwordReason;
    if (error instanceof Error && error.name === "AbortError")
        return "Canceled.";
    if (error instanceof Error && error.name === "PdfToolError")
        return error.message;
    if (error instanceof Error && /encoding|WinAnsi/i.test(error.message))
        return "This text contains characters the built-in PDF font cannot use. Use Western European characters, or fill the form in its original app.";
    return "This file could not be read. It may be damaged or use an unsupported format. Try exporting a new copy from the app that made it.";
}
export function fail(message: string): never { const e = new Error(message); e.name = "PdfToolError"; throw e; }
function progress(s: WriteContext, label: string, done: number, total: number) { s.onProgress?.(label, done, total); }
type PdfLib = typeof import("pdf-lib");
function visualTransform(p: PDFPage, angle = p.getRotation().angle): [
    number,
    number,
    number,
    number,
    number,
    number
] {
    const { x, y, width: w, height: h } = p.getCropBox();
    switch (turn(angle)) {
        case 90: return [0, 1, -1, 0, x + w, y];
        case 180: return [-1, 0, 0, -1, x + w, y + h];
        case 270: return [0, -1, 1, 0, x, y + h];
        default: return [1, 0, 0, 1, x, y];
    }
}
function adorn(lib: PdfLib, p: PDFPage, font: PDFFont, s: WriteContext, original: Page, i: number, count: number) {
    const { watermark: wm, numbers } = s.options, box = p.getCropBox();
    const [w, h] = p.getRotation().angle % 180 ? [box.height, box.width] : [box.width, box.height];
    p.pushOperators(lib.pushGraphicsState(), lib.concatTransformationMatrix(...visualTransform(p)));
    if (wm.enabled && (wm.scope === "all" || s.selected.has(original.id))) {
        const angle = wm.angle * Math.PI / 180, width = font.widthOfTextAtSize(wm.text, wm.size), height = font.heightAtSize(wm.size);
        const channels = [1, 3, 5].map(n => parseInt(wm.color.slice(n, n + 2), 16) / 255);
        p.drawText(wm.text, { font, size: wm.size, x: w / 2 - Math.cos(angle) * width / 2 + Math.sin(angle) * height / 2, y: h / 2 - Math.sin(angle) * width / 2 - Math.cos(angle) * height / 2,
            rotate: lib.degrees(wm.angle), opacity: wm.opacity / 100, color: lib.rgb(channels[0], channels[1], channels[2]) });
    }
    if (numbers.enabled && !(numbers.skip && i === 0)) {
        const n = numbers.first + i - (numbers.skip ? 1 : 0), total = numbers.first + count - 1 - (numbers.skip ? 1 : 0);
        const text = numbers.format === "page" ? `Page ${n}` : numbers.format === "total" ? `Page ${n} of ${total}` : String(n);
        const size = Math.min(11, w / 24, h / 20), width = font.widthOfTextAtSize(text, size), margin = Math.min(24, w / 10, h / 10);
        p.drawText(text, { font, size, x: numbers.position === "bottom-centre" ? (w - width) / 2 : w - margin - width,
            y: numbers.position === "top-right" ? h - margin - size : margin, color: lib.rgb(.22, .22, .22) });
    }
    p.pushOperators(lib.popGraphicsState());
}
function stripMetadata(lib: PdfLib, doc: PDFDocument) {
    doc.context.trailerInfo.Info = undefined;
    const pending = doc.context.enumerateIndirectObjects().map(([, obj]) => obj), visited = new Set<object>();
    while (pending.length) {
        const obj = pending.pop()!;
        if (visited.has(obj))
            continue;
        visited.add(obj);
        const dict = obj instanceof lib.PDFDict ? obj : obj instanceof lib.PDFStream ? obj.dict : null;
        if (!dict) {
            if (obj instanceof lib.PDFArray)
                pending.push(...obj.asArray());
            continue;
        }
        for (const key of ["Metadata", "PieceInfo"]) {
            const ref = dict.get(lib.PDFName.of(key));
            dict.delete(lib.PDFName.of(key));
            if (ref instanceof lib.PDFRef)
                doc.context.delete(ref);
        }
        pending.push(...dict.values());
    }
}
export const createWriteCache = () => new Map<string, PDFDocument>();
export async function writePdf(s: WriteContext, pages: Page[], signal: AbortSignal, documents = createWriteCache(), position?: {
    index: number;
    total: number;
}): Promise<Uint8Array> {
    check(signal);
    if (!pages.length)
        fail("Add or select at least one page first.");
    const lib = await import("pdf-lib");
    check(signal);
    const out = await lib.PDFDocument.create({ updateMetadata: false });
    const copiers = new Map<string, PDFObjectCopier>(), images = new Map<string, Awaited<ReturnType<PDFDocument["embedPng"]>>>();
    const { watermark: wm, numbers, details } = s.options;
    const font = wm.enabled || numbers.enabled ? await out.embedFont(lib.StandardFonts.Helvetica) : null;
    if (wm.enabled) {
        if (!/^#[0-9a-f]{6}$/i.test(wm.color))
            fail("Choose a watermark color from the list.");
        if (!wm.text.trim())
            fail("Enter watermark text, or switch the watermark off.");
        if (wm.scope === "selected" && !s.selected.size)
            fail("Select pages for the watermark, or choose All pages in Watermark.");
        if (!Number.isFinite(wm.size) || wm.size < 8 || wm.size > 144)
            fail("Choose a watermark text size between 8 and 144.");
        if (!Number.isFinite(wm.opacity) || wm.opacity < 1 || wm.opacity > 100)
            fail("Choose a watermark opacity between 1 and 100 percent.");
        if (!Number.isFinite(wm.angle) || wm.angle < -180 || wm.angle > 180)
            fail("Choose a watermark angle between minus 180 and 180 degrees.");
        font!.encodeText(wm.text);
    }
    if (numbers.enabled && (!Number.isInteger(numbers.first) || numbers.first < 1 || numbers.first > 999999))
        fail("Choose a whole first page number between 1 and 999,999.");
    for (let i = 0; i < pages.length; i++) {
        check(signal);
        const p = pages[i], source = p.source ? s.sources.get(p.source) : undefined;
        let page: PDFPage;
        if (!position)
            progress(s, "Preparing PDF pages", i, pages.length);
        if (source?.kind === "pdf") {
            let doc = documents.get(source.id);
            if (!doc) {
                doc = await lib.PDFDocument.load(source.buffer, { updateMetadata: false, parseSpeed: lib.ParseSpeeds.Slow });
                check(signal);
                if (source.formWarning?.startsWith("XFA"))
                    fail(source.formWarning);
                try {
                    flattenFields(lib, doc, source.fields ?? []);
                }
                catch (e) {
                    if (e instanceof Error && /encoding|WinAnsi/i.test(e.message))
                        throw e;
                    fail(`${source.name}: this form could not be flattened safely. Export a flattened copy from its original app.`);
                }
                if (details.remove)
                    stripMetadata(lib, doc);
                documents.set(source.id, doc);
            }
            let copier = copiers.get(source.id);
            if (!copier) {
                await doc.flush();
                copier = lib.PDFObjectCopier.for(doc.context, out.context);
                copiers.set(source.id, copier);
            }
            const node = copier.copy(doc.getPage(p.index).node), contents = node.Contents();
            if (contents instanceof lib.PDFArray)
                node.set(lib.PDFName.of("Contents"), contents.clone(out.context));
            const ref = out.context.register(node);
            page = out.addPage(lib.PDFPage.of(node, ref, out));
        }
        else {
            if (p.source && !source)
                fail("An open file is no longer available. Add it again.");
            page = out.addPage([p.width, p.height]);
            if (source?.image) {
                let image = images.get(source.id);
                if (!image) {
                    image = source.mime === "image/jpeg" ? await out.embedJpg(source.image) : await out.embedPng(source.image);
                    images.set(source.id, image);
                }
                const scale = Math.min(p.width / image.width, p.height / image.height), w = image.width * scale, h = image.height * scale;
                page.drawImage(image, { x: (p.width - w) / 2, y: (p.height - h) / 2, width: w, height: h });
            }
        }
        page.setRotation(lib.degrees(p.rotation));
        if (font)
            adorn(lib, page, font, s, p, position?.index ?? i, position?.total ?? pages.length);
        if (p.ink?.length) {
            for (const ink of p.ink) {
                const rotation = ink.rotation ?? p.rotation, [w, h] = dimensions({ ...p, rotation });
                page.pushOperators(lib.pushGraphicsState(), lib.concatTransformationMatrix(...visualTransform(page, rotation)));
                for (const stroke of ink.strokes) {
                    const path = stroke.map(([x, y], n) => `${n ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
                    page.drawSvgPath(path, { x: ink.x * w, y: (1 - ink.y) * h, scale: ink.width * w / 600, borderWidth: 2, borderColor: lib.rgb(.08, .08, .1), borderLineCap: lib.LineCapStyle.Round });
                }
                page.pushOperators(lib.popGraphicsState());
            }
        }
        await pause();
    }
    check(signal);
    if (details.remove)
        stripMetadata(lib, out);
    else {
        out.setTitle(details.title);
        out.setAuthor(details.author);
        out.setSubject(details.subject);
    }
    if (!position)
        progress(s, "Finishing PDF", pages.length, pages.length);
    const bytes = await out.save({ objectsPerTick: 25, addDefaultPage: false });
    check(signal);
    return bytes;
}
export function ranges(text: string, total: number): number[][] {
    if (!text.trim())
        fail("Enter page ranges, for example 1-3, 4, 5-9.");
    const groups = text.split(",");
    if (groups.length > MAX_PAGES)
        fail("Use at most 1,000 ranges.");
    return groups.map(part => {
        const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
        if (!match)
            fail("Use page numbers and ranges separated by commas, for example 1-3, 4, 5-9.");
        const start = Number(match[1]), end = Number(match[2] ?? match[1]);
        if (start < 1 || end < start || end > total)
            fail(`Page ranges must run forwards between 1 and ${total}.`);
        return Array.from({ length: end - start + 1 }, (_, i) => start - 1 + i);
    });
}
export function rangeName(indices: number[]) {
    const first = indices[0] + 1, last = indices[indices.length - 1] + 1;
    return indices.every((n, i) => n === indices[0] + i) ? first === last ? String(first) : `${first}-${last}` : indices.map(n => n + 1).join("-").slice(0, 90);
}
export function validateForms(s: WriteContext) {
    const used = new Set(s.pages.map(p => p.source));
    for (const source of s.sources.values())
        if (used.has(source.id) && source.formEdited) {
            for (const f of source.fields ?? [])
                if (f.required && !f.readOnly && (f.value === false || f.value === "" || Array.isArray(f.value) && !f.value.length))
                    fail(`Fill the required field “${f.name}” in ${source.name}.`);
        }
}

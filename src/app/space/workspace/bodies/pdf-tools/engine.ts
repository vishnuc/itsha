"use client";
import { useSyncExternalStore } from "react";
import { loadPdfJs } from "../others/pdf-engine.ts";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { PDFDocument } from "pdf-lib";
import { readFields } from "./forms.ts";
import { MAX_BYTES, MAX_PAGES, defaultOptions, turn, dimensions, pause, check, reason, fail, writePdf as writeCorePdf, type ImageSize, type Ink, type Page, type PdfSource, type Options, type WriteContext } from "./pdf-core.ts";
export { MAX_BYTES, MAX_PAGES, turn, dimensions, pause, check, reason, fail, createWriteCache, ranges, rangeName, validateForms } from "./pdf-core.ts";
export type { ImageSize, Ink, Page, Options } from "./pdf-core.ts";
export const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.gif,.avif,application/pdf,image/jpeg,image/png,image/webp,image/gif,image/avif";
export const IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp,.gif,.avif,image/jpeg,image/png,image/webp,image/gif,image/avif";
export type Source = PdfSource & {
    preview?: Promise<PDFDocumentProxy>;
    previewUsed?: number;
    rendering?: number;
    disposed?: boolean;
};
export type Task = {
    controller: AbortController;
    label: string;
    done: number;
    total: number;
};
type Snapshot = {
    pages: Page[];
    selected: Set<string>;
};
export type Session = {
    sources: Map<string, Source>;
    pages: Page[];
    selected: Set<string>;
    options: Options;
    undo: Snapshot | null;
    past: Snapshot[];
    future: Snapshot[];
    thumbs: Map<string, {
        source?: string;
        url: string;
    }>;
    pending: Map<string, Promise<string>>;
    task: Task | null;
    error: string;
    notice: string;
    firstName: string;
    generation: number;
    version: number;
    listeners: Set<() => void>;
};
const sessions = new Map<string, Session>();
const defaults = defaultOptions;
function sessionFor(id: string): Session {
    let s = sessions.get(id);
    if (!s) {
        s = { sources: new Map(), pages: [], selected: new Set(), options: defaults(), undo: null, past: [], future: [], thumbs: new Map(), pending: new Map(), task: null, error: "", notice: "", firstName: "", generation: 0, version: 0, listeners: new Set() };
        sessions.set(id, s);
    }
    return s;
}
export function notify(s: Session) { s.version++; s.listeners.forEach(fn => fn()); }
export function useSession(id: string): Session {
    const s = sessionFor(id);
    useSyncExternalStore(cb => { s.listeners.add(cb); return () => { s.listeners.delete(cb); }; }, () => s.version, () => 0);
    return s;
}
export const uid = () => crypto.randomUUID();
export function progress(s: Session, label: string, done: number, total: number) {
    if (s.task) {
        Object.assign(s.task, { label, done, total });
        notify(s);
    }
}
function releasePreview(source: Source) {
    void source.preview?.then(doc => doc.loadingTask.destroy()).catch(() => { });
    source.preview = undefined;
}
function destroy(source: Source) { source.disposed = true; releasePreview(source); }
function trimPreviews(s: Session) {
    const open = [...s.sources.values()].filter(source => source.preview).sort((a, b) => (a.previewUsed ?? 0) - (b.previewUsed ?? 0));
    let count = open.length;
    for (const source of open)
        if (count > 4 && !source.rendering) {
            releasePreview(source);
            count--;
        }
}
export function collect(s: Session) {
    const used = new Set([...s.pages, ...(s.undo?.pages ?? []), ...s.past.flatMap(h => h.pages), ...s.future.flatMap(h => h.pages)].map(p => p.source));
    for (const [id, source] of s.sources)
        if (!used.has(id)) {
            destroy(source);
            s.sources.delete(id);
        }
    for (const [id, thumb] of s.thumbs)
        if (thumb.source && !s.sources.has(thumb.source)) {
            URL.revokeObjectURL(thumb.url);
            s.thumbs.delete(id);
        }
}
function snapshot(s: Session): Snapshot { return { pages: s.pages.map(p => ({ ...p })), selected: new Set(s.selected) }; }
export function remember(s: Session) {
    if (s.undo)
        s.past.push(s.undo);
    s.past = s.past.slice(-19);
    s.undo = snapshot(s);
    s.future = [];
}
export function undo(s: Session) {
    if (!s.undo || s.task)
        return;
    s.future.push(snapshot(s));
    s.pages = s.undo.pages;
    s.selected = s.undo.selected;
    s.undo = s.past.pop() ?? null;
    s.error = "";
    collect(s);
    notify(s);
}
export function redo(s: Session) {
    if (!s.future.length || s.task)
        return;
    if (s.undo)
        s.past.push(s.undo);
    s.undo = snapshot(s);
    const next = s.future.pop()!;
    s.pages = next.pages;
    s.selected = next.selected;
    s.error = "";
    collect(s);
    notify(s);
}
export function clear(s: Session) {
    s.generation++;
    s.sources.forEach(destroy);
    s.sources.clear();
    s.thumbs.forEach(t => URL.revokeObjectURL(t.url));
    s.thumbs.clear();
    s.pending.clear();
    s.pages = [];
    s.selected.clear();
    s.undo = null;
    s.past = [];
    s.future = [];
    s.options = defaults();
    s.firstName = "";
    s.error = "";
    s.notice = "";
    notify(s);
}
export function changePages(s: Session, pages: Page[], selection?: Set<string>) {
    remember(s);
    s.pages = pages;
    s.selected = selection ?? new Set([...s.selected].filter(id => pages.some(p => p.id === id)));
    s.error = "";
    s.notice = "";
    collect(s);
    notify(s);
}
export function selectedPages(s: Session) { return s.pages.filter(p => s.selected.has(p.id)); }
export function move(s: Session, direction: -1 | 1) {
    const pages = [...s.pages];
    if (direction < 0) {
        for (let i = 1; i < pages.length; i++)
            if (s.selected.has(pages[i].id) && !s.selected.has(pages[i - 1].id))
                [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]];
    }
    else {
        for (let i = pages.length - 2; i >= 0; i--)
            if (s.selected.has(pages[i].id) && !s.selected.has(pages[i + 1].id))
                [pages[i + 1], pages[i]] = [pages[i], pages[i + 1]];
    }
    if (pages.some((p, i) => p.id !== s.pages[i].id))
        changePages(s, pages);
}
export function reorder(s: Session, dragged: string, target: string, after: boolean) {
    const ids = s.selected.has(dragged) ? s.selected : new Set([dragged]);
    if (ids.has(target))
        return;
    const moving = s.pages.filter(p => ids.has(p.id)), rest = s.pages.filter(p => !ids.has(p.id));
    const targetIndex = rest.findIndex(p => p.id === target);
    if (targetIndex < 0 || !moving.length)
        return;
    const at = targetIndex + (after ? 1 : 0);
    rest.splice(at, 0, ...moving);
    if (rest.every((p, i) => p.id === s.pages[i].id))
        return;
    changePages(s, rest, new Set(moving.map(p => p.id)));
}
export function insertBlank(s: Session) {
    if (s.pages.length >= MAX_PAGES)
        fail("Keep this document within 1,000 pages so it stays responsive on this device.");
    const last = s.pages.findLastIndex(p => s.selected.has(p.id)), at = last >= 0 ? last + 1 : s.pages.length;
    const neighbour = s.pages[at - 1] ?? s.pages[0], [width, height] = neighbour ? dimensions(neighbour) : [595.28, 841.89];
    const page: Page = { id: uid(), index: 0, name: "Blank page", width, height, rotation: 0 };
    const pages = [...s.pages];
    pages.splice(at, 0, page);
    changePages(s, pages, new Set([page.id]));
}
function retainedBytes(s: Session) { return [...s.sources.values()].reduce((n, f) => n + f.buffer.byteLength + (f.image?.byteLength ?? 0), 0); }
export function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
    return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Canvas export failed")), type, quality));
}
async function readImage(buffer: ArrayBuffer, file: File, signal: AbortSignal) {
    const url = URL.createObjectURL(new Blob([buffer], { type: file.type })), image = new Image();
    try {
        await new Promise<void>((resolve, reject) => {
            const abort = () => { image.src = ""; reject(new DOMException("Cancelled", "AbortError")); };
            image.onload = () => { signal.removeEventListener("abort", abort); resolve(); };
            image.onerror = () => { signal.removeEventListener("abort", abort); reject(new Error("Image decoding failed")); };
            signal.addEventListener("abort", abort, { once: true });
            image.src = url;
        });
        check(signal);
        const width = image.naturalWidth, height = image.naturalHeight;
        if (!width || !height || width * height > 40000000 || Math.max(width, height) > 16384)
            fail("This image is too large to process on this device. Resize it below 40 megapixels and 16,384 pixels per side, then add it again.");
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        try {
            const ctx = canvas.getContext("2d");
            if (!ctx)
                fail("This browser could not prepare an image. Try a smaller file.");
            ctx.drawImage(image, 0, 0);
            const mime = /jpe?g/i.test(file.type || file.name.split(".").pop() || "") ? "image/jpeg" : "image/png";
            const blob = await canvasBlob(canvas, mime, .94);
            check(signal);
            return { bytes: await blob.arrayBuffer(), width, height, mime };
        }
        finally {
            canvas.width = canvas.height = 1;
        }
    }
    finally {
        image.src = "";
        URL.revokeObjectURL(url);
    }
}
export async function addFiles(s: Session, files: File[], signal: AbortSignal, insert = false, imagesOnly = false) {
    if (!files.length)
        return;
    if (s.pages.length + files.length > MAX_PAGES)
        fail("These files would exceed 1,000 pages. Choose a smaller batch so this device can keep up.");
    let bytes = retainedBytes(s);
    if (bytes + files.reduce((n, f) => n + f.size, 0) > MAX_BYTES)
        fail("Keep open files below about 200 MB so this device has room to edit and export them. Clear files or choose a smaller batch.");
    const { PDFDocument, ParseSpeeds } = await import("pdf-lib");
    check(signal);
    const sources: Source[] = [], pages: Page[] = [];
    let details: Options["details"] | undefined;
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        check(signal);
        progress(s, `Opening ${file.name}`, i, files.length);
        try {
            const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
            if ((imagesOnly && isPdf) || (!isPdf && !/\.(jpe?g|png|webp|gif|avif)$/i.test(file.name) && !/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type)))
                fail("Choose PDF, JPEG, PNG, WebP, GIF or AVIF files. Insert images accepts images only.");
            const buffer = await file.arrayBuffer();
            check(signal);
            const source: Source = { id: uid(), name: file.name, buffer, kind: isPdf ? "pdf" : "image" };
            if (isPdf) {
                const doc = await PDFDocument.load(buffer, { updateMetadata: false, parseSpeed: ParseSpeeds.Slow });
                check(signal);
                const form = readFields(await import("pdf-lib"), doc);
                source.fields = form.fields;
                source.formWarning = form.warning;
                const count = doc.getPageCount();
                if (!count)
                    fail("This PDF has no pages.");
                if (s.pages.length + pages.length + count > MAX_PAGES)
                    fail("Keep the document within 1,000 pages so this device can edit and export it reliably.");
                if (![...s.sources.values(), ...sources].some(source => source.kind === "pdf"))
                    details = {
                        title: s.options.details.title || doc.getTitle() || "", author: s.options.details.author || doc.getAuthor() || "", subject: s.options.details.subject || doc.getSubject() || "", remove: s.options.details.remove,
                    };
                for (let n = 0; n < count; n++) {
                    check(signal);
                    const p = doc.getPage(n), box = p.getCropBox();
                    if (!(Number.isFinite(box.width) && Number.isFinite(box.height) && box.width > 0 && box.height > 0) || p.getRotation().angle % 90 !== 0)
                        fail("This PDF has an invalid page size or rotation. Export a new copy from the app that made it.");
                    pages.push({ id: uid(), source: source.id, index: n, name: file.name, width: box.width, height: box.height, rotation: turn(p.getRotation().angle) });
                    if (n % 8 === 0) {
                        progress(s, `Reading ${file.name}: page ${n + 1} of ${count}`, i, files.length);
                        await pause();
                    }
                }
            }
            else {
                const image = await readImage(buffer, file, signal);
                source.image = image.bytes;
                source.mime = image.mime;
                const [width, height] = s.options.imageSize === "letter" ? [612, 792] : s.options.imageSize === "own" ? [image.width * .75, image.height * .75] : [595.28, 841.89];
                pages.push({ id: uid(), source: source.id, index: 0, name: file.name, width, height, rotation: 0 });
                if (s.pages.length + pages.length > MAX_PAGES)
                    fail("Keep the document within 1,000 pages so it stays responsive on this device.");
            }
            bytes += buffer.byteLength + (source.image?.byteLength ?? 0);
            if (bytes > MAX_BYTES)
                fail("These files need more than 200 MB after preparing the images. Choose fewer or smaller images so this device has room to export them.");
            sources.push(source);
            await pause();
        }
        catch (e) {
            if (signal.aborted)
                throw e;
            fail(`${file.name}: ${reason(e)}`);
        }
    }
    check(signal);
    remember(s);
    sources.forEach(source => s.sources.set(source.id, source));
    const last = s.pages.findLastIndex(p => s.selected.has(p.id));
    const at = insert && last >= 0 ? last + 1 : s.pages.length;
    s.pages = [...s.pages.slice(0, at), ...pages, ...s.pages.slice(at)];
    s.selected = new Set(pages.map(p => p.id));
    s.firstName ||= files[0].name;
    if (details)
        s.options.details = details;
    const warning = sources.find(f => f.formWarning)?.formWarning;
    s.notice = `${pages.length} ${pages.length === 1 ? "page added" : "pages added"}.${warning ? ` ${warning}` : ""}`;
    collect(s);
    notify(s);
}
async function pdfPreview(source: Source) {
    if (source.disposed)
        throw new DOMException("Cancelled", "AbortError");
    source.preview ??= (async () => {
        const { lib } = await loadPdfJs();
        if (source.disposed)
            throw new DOMException("Cancelled", "AbortError");
        const doc = await lib.getDocument({ data: new Uint8Array(source.buffer.slice(0)), ...renderOptions(lib.version) }).promise;
        if (source.disposed) {
            await doc.loadingTask.destroy();
            throw new DOMException("Cancelled", "AbortError");
        }
        return doc;
    })().catch(e => { source.preview = undefined; throw e; });
    return source.preview;
}
export async function renderPage(page: PDFPageProxy, scale: number, rotation: number, signal?: AbortSignal) {
    const viewport = page.getViewport({ scale, rotation }), canvas = document.createElement("canvas");
    if (viewport.width * viewport.height > 40000000 || Math.max(viewport.width, viewport.height) > 16384)
        fail("This page is too large to render at this resolution. Choose a lower DPI or a smaller page.");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx)
        fail("This browser could not prepare a page image. Try a smaller page.");
    const task = page.render({ canvas, canvasContext: ctx, viewport, background: "#ffffff" });
    const cancel = () => task.cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    try {
        if (signal)
            check(signal);
        await task.promise;
        if (signal)
            check(signal);
        return canvas;
    }
    catch (e) {
        canvas.width = canvas.height = 1;
        throw e;
    }
    finally {
        signal?.removeEventListener("abort", cancel);
    }
}
let previewActive = 0;
const previewQueue: (() => void)[] = [];
async function queuePreview<T>(job: () => Promise<T>): Promise<T> {
    await new Promise<void>(resolve => {
        const start = () => { previewActive++; resolve(); };
        if (previewActive < 2)
            start();
        else
            previewQueue.push(start);
    });
    try {
        return await job();
    }
    finally {
        previewActive--;
        previewQueue.shift()?.();
    }
}
export function thumbnail(s: Session, p: Page): Promise<string> {
    const key = `${p.source ?? p.id}:${p.index}:${p.rotation}:${p.width}:${p.height}`, cached = s.thumbs.get(key);
    if (cached) {
        s.thumbs.delete(key);
        s.thumbs.set(key, cached);
        return Promise.resolve(cached.url);
    }
    const pending = s.pending.get(key);
    if (pending)
        return pending;
    const source = p.source ? s.sources.get(p.source) : undefined, generation = s.generation;
    const task = queuePreview(async () => {
        if (generation !== s.generation || source?.disposed)
            throw new DOMException("Cancelled", "AbortError");
        let canvas: HTMLCanvasElement;
        if (source?.kind === "pdf") {
            source.rendering = (source.rendering ?? 0) + 1;
            source.previewUsed = Date.now();
            try {
                const doc = await pdfPreview(source), page = await doc.getPage(p.index + 1), base = page.getViewport({ scale: 1, rotation: p.rotation });
                try {
                    canvas = await renderPage(page, Math.min(200 / base.width, 250 / base.height), p.rotation);
                }
                finally {
                    page.cleanup();
                }
            }
            finally {
                source.rendering = Math.max(0, (source.rendering ?? 1) - 1);
                trimPreviews(s);
            }
        }
        else {
            const [w, h] = dimensions(p), scale = Math.min(200 / w, 250 / h);
            canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(w * scale));
            canvas.height = Math.max(1, Math.round(h * scale));
            const ctx = canvas.getContext("2d");
            if (!ctx)
                fail("Preview unavailable.");
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            if (source?.image) {
                const url = URL.createObjectURL(new Blob([source.image], { type: source.mime }));
                try {
                    const img = new Image();
                    img.src = url;
                    await img.decode();
                    const fit = Math.min(p.width / img.naturalWidth, p.height / img.naturalHeight);
                    ctx.translate(canvas.width / 2, canvas.height / 2);
                    ctx.rotate(p.rotation * Math.PI / 180);
                    ctx.drawImage(img, -img.naturalWidth * fit * scale / 2, -img.naturalHeight * fit * scale / 2, img.naturalWidth * fit * scale, img.naturalHeight * fit * scale);
                }
                finally {
                    URL.revokeObjectURL(url);
                }
            }
        }
        try {
            const blob = await canvasBlob(canvas, "image/jpeg", .78);
            if (generation !== s.generation || source?.disposed)
                throw new DOMException("Cancelled", "AbortError");
            const url = URL.createObjectURL(blob);
            s.thumbs.set(key, { source: p.source, url });
            while (s.thumbs.size > 128) {
                const old = s.thumbs.keys().next().value;
                if (old === undefined)
                    break;
                URL.revokeObjectURL(s.thumbs.get(old)!.url);
                s.thumbs.delete(old);
            }
            return url;
        }
        finally {
            canvas.width = canvas.height = 1;
        }
    }).finally(() => {
        if (s.pending.get(key) === task)
            s.pending.delete(key);
    });
    s.pending.set(key, task);
    return task;
}
export const COLORS = [{ value: "#808080", label: "Gray" }, { value: "#000000", label: "Black" }, { value: "#ffffff", label: "White" }, { value: "#b91c1c", label: "Red" }, { value: "#1d4ed8", label: "Blue" }];
export function writeContext(s: Session): WriteContext { return { ...s, onProgress: (label, done, total) => progress(s, label, done, total) }; }
export function writePdf(s: Session, pages: Page[], signal: AbortSignal, documents?: Map<string, PDFDocument>, position?: {
    index: number;
    total: number;
}): Promise<Uint8Array> {
    return writeCorePdf(writeContext(s), pages, signal, documents, position);
}
export function baseName(s: Session) { return (s.firstName.replace(/\.[^.]+$/, "").replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").slice(0, 120) || "document"); }
export function pdfBlob(bytes: Uint8Array): Blob { return new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" }); }
export function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob), anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function renderOptions(version: string) {
    const assets = `/pdfjs/${version}/`;
    return { isEvalSupported: false, enableXfa: false, useWasm: false, cMapUrl: `${assets}cmaps/`, cMapPacked: true, standardFontDataUrl: `${assets}standard_fonts/`, wasmUrl: `${assets}wasm/`, iccUrl: `${assets}iccs/` };
}
export async function exportImages(s: Session, pages: Page[], type: "png" | "jpeg", dpi: number, signal: AbortSignal, output: (blob: Blob, name: string) => void = download) {
    const bytes = await writePdf(s, pages, signal);
    check(signal);
    const { lib } = await loadPdfJs();
    check(signal);
    const task = lib.getDocument({ data: bytes, ...renderOptions(lib.version) });
    const cancel = () => { void task.destroy().catch(() => { }); };
    signal.addEventListener("abort", cancel, { once: true });
    try {
        const doc = await task.promise;
        for (let i = 0; i < pages.length; i++) {
            check(signal);
            progress(s, `Exporting page image ${i + 1} of ${pages.length}`, i, pages.length);
            const page = await doc.getPage(i + 1), canvas = await renderPage(page, dpi / 72, page.rotate, signal);
            try {
                const blob = await canvasBlob(canvas, `image/${type}`, .92);
                check(signal);
                output(blob, `${baseName(s)}-page-${s.pages.findIndex(p => p.id === pages[i].id) + 1}.${type === "jpeg" ? "jpg" : "png"}`);
            }
            finally {
                canvas.width = canvas.height = 1;
                page.cleanup();
            }
            await pause(350);
            check(signal);
        }
    }
    finally {
        signal.removeEventListener("abort", cancel);
        await task.destroy().catch(() => { });
    }
}
export function contentStamp(s: Session) {
    return { pages: s.pages, options: s.options, selection: [...s.selected].sort().join(","), fields: [...s.sources.values()].map(f => f.fields) };
}
export function sameContent(a: ReturnType<typeof contentStamp>, s: Session) {
    const b = contentStamp(s);
    return a.pages === b.pages && a.options === b.options && a.selection === b.selection && a.fields.length === b.fields.length && a.fields.every((f, i) => f === b.fields[i]);
}

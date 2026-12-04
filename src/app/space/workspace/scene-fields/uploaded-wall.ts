import { addWallpaperLoop } from "../live-canvas.ts";
import { onWallpaperCover, wallpaperCovered, foregroundWallpaperCovered, onWallpaperPreview, wallpaperPreviewOwns } from "../wallpaper-cover.ts";
type Bytes = Uint8Array<ArrayBuffer>;
type Patch = {
    x: number;
    y: number;
    w: number;
    h: number;
    ms: number;
    dispose: 0 | 1 | 2;
    blend: boolean;
    blob: Blob;
};
type Clip = {
    w: number;
    h: number;
    type: string;
    plays: number;
    frames: Patch[];
    background?: string;
};
const UPLOAD_PIXELS = 4000000;
const withinBudget = (w: number, h: number) => Number.isSafeInteger(w) && Number.isSafeInteger(h) && w > 0 && h > 0 && w * h <= UPLOAD_PIXELS;
const safeClip = (clip: Clip) => withinBudget(clip.w, clip.h) && clip.frames.every(f => withinBudget(f.w, f.h) && f.x >= 0 && f.y >= 0 && f.x + f.w <= clip.w && f.y + f.h <= clip.h);
const str = (b: Bytes, p: number, n: number) => String.fromCharCode(...b.subarray(p, p + n));
const u24 = (b: Bytes, p: number) => b[p] + b[p + 1] * 256 + b[p + 2] * 65536;
const u16 = (b: Bytes, p: number) => b[p] + b[p + 1] * 256;
const write16 = (b: Bytes, p: number, n: number) => { b[p] = n; b[p + 1] = n >> 8; };
const write24 = (b: Bytes, p: number, n: number) => { write16(b, p, n); b[p + 2] = n >> 16; };
const ascii = (s: string) => new Uint8Array(Array.from(s, c => c.charCodeAt(0)));
function gif(b: Bytes): Clip | null {
    const w = u16(b, 6), h = u16(b, 8), gct = b[10] & 128 ? 3 * (2 << (b[10] & 7)) : 0;
    const headerEnd = 13 + gct, frames: Patch[] = [];
    let p = headerEnd, gce: Bytes | undefined, plays = 1, transparent = false;
    const endBlocks = (i: number) => {
        while (i < b.length) {
            const size = b[i++];
            if (!size)
                return i;
            i += size;
        }
        throw new Error("Incomplete GIF");
    };
    while (p < b.length) {
        const start = p, tag = b[p++];
        if (tag === 0x3b)
            break;
        if (tag === 0x21) {
            const label = b[p++], end = endBlocks(p);
            if (label === 0xf9 && b[p] === 4)
                gce = b.subarray(start, end);
            if (label === 0xff && str(b, p + 1, 11) === "NETSCAPE2.0" && b[p + 12] === 3) {
                const repeats = u16(b, p + 14);
                plays = repeats ? repeats + 1 : Infinity;
            }
            p = end;
            continue;
        }
        if (tag !== 0x2c || p + 9 > b.length)
            break;
        const x = u16(b, p), y = u16(b, p + 2), fw = u16(b, p + 4), fh = u16(b, p + 6);
        const end = endBlocks(p + 9 + (b[p + 8] & 128 ? 3 * (2 << (b[p + 8] & 7)) : 0) + 1);
        const header = b.slice(0, headerEnd), image = b.slice(start, end);
        write16(header, 6, fw);
        write16(header, 8, fh);
        write16(image, 1, 0);
        write16(image, 3, 0);
        const disposal = ((gce?.[3] ?? 0) >> 2) & 7, delay = gce ? u16(gce, 4) : 10;
        transparent ||= !!((gce?.[3] ?? 0) & 1);
        frames.push({ x, y, w: fw, h: fh, ms: delay <= 1 ? 100 : delay * 10,
            dispose: disposal === 3 ? 2 : disposal === 2 ? 1 : 0, blend: true,
            blob: new Blob([header, ...(gce ? [gce] : []), image, new Uint8Array([0x3b])], { type: "image/gif" }) });
        gce = undefined;
        p = end;
    }
    const bg = 13 + b[11] * 3;
    const background = !transparent && bg + 2 < headerEnd ? `rgb(${b[bg]},${b[bg + 1]},${b[bg + 2]})` : undefined;
    return w && h && frames.length > 1 ? { w, h, type: "image/gif", plays, frames, background } : null;
}
const crcTable = new Uint32Array(256).map((_, n) => {
    for (let i = 0; i < 8; i++)
        n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    return n;
});
function pngChunk(name: string, data: Bytes): Bytes {
    const out = new Uint8Array(data.length + 12), v = new DataView(out.buffer);
    v.setUint32(0, data.length);
    out.set(ascii(name), 4);
    out.set(data, 8);
    let crc = 0xffffffff;
    for (let i = 4; i < out.length - 4; i++)
        crc = (crc >>> 8) ^ crcTable[(crc ^ out[i]) & 255];
    v.setUint32(out.length - 4, (crc ^ 0xffffffff) >>> 0);
    return out;
}
function apng(b: Bytes): Clip | null {
    const v = new DataView(b.buffer), w = v.getUint32(16), h = v.getUint32(20), head = b.slice(16, 29);
    let plays = 1, animated = false, current: Omit<Patch, "blob"> | null = null;
    const frames: Patch[] = [], shared: Bytes[] = [], chunks: Bytes[] = [];
    const finish = () => {
        if (!current || !chunks.length)
            return;
        const ihdr = head.slice(), hv = new DataView(ihdr.buffer);
        hv.setUint32(0, current.w);
        hv.setUint32(4, current.h);
        frames.push({ ...current, blob: new Blob([b.subarray(0, 8), pngChunk("IHDR", ihdr), ...shared, ...chunks,
                pngChunk("IEND", new Uint8Array())], { type: "image/png" }) });
        chunks.length = 0;
    };
    for (let p = 8, imageData = false; p + 12 <= b.length;) {
        const size = v.getUint32(p), type = str(b, p + 4, 4), d = p + 8, end = d + size + 4;
        if (end > b.length)
            break;
        if (type === "acTL" && size === 8) {
            animated = true;
            plays = v.getUint32(d + 4) || Infinity;
        }
        else if (type === "fcTL" && size === 26) {
            finish();
            current = { w: v.getUint32(d + 4), h: v.getUint32(d + 8), x: v.getUint32(d + 12), y: v.getUint32(d + 16),
                ms: Math.max(10, 1000 * v.getUint16(d + 20) / (v.getUint16(d + 22) || 100)),
                dispose: b[d + 24] === 2 ? 2 : b[d + 24] === 1 ? 1 : 0, blend: b[d + 25] === 1 };
        }
        else if (type === "IDAT") {
            imageData = true;
            if (current)
                chunks.push(b.subarray(p, end));
        }
        else if (type === "fdAT" && size >= 4) {
            imageData = true;
            if (current)
                chunks.push(pngChunk("IDAT", b.subarray(d + 4, d + size)));
        }
        else if (type === "IEND") {
            finish();
            break;
        }
        else if (!imageData && type !== "IHDR")
            shared.push(b.subarray(p, end));
        p = end;
    }
    return animated && w && h && frames.length > 1 ? { w, h, type: "image/png", plays, frames } : null;
}
function webp(b: Bytes): Clip | null {
    const v = new DataView(b.buffer), frames: Patch[] = [];
    let w = 0, h = 0, plays = 1, animated = false, background: string | undefined, icc: Bytes | undefined;
    for (let p = 12; p + 8 <= b.length;) {
        const type = str(b, p, 4), size = v.getUint32(p + 4, true), d = p + 8, end = d + size + (size & 1);
        if (end > b.length)
            break;
        if (type === "VP8X" && size === 10) {
            animated = !!(b[d] & 2);
            w = u24(b, d + 4) + 1;
            h = u24(b, d + 7) + 1;
        }
        else if (type === "ICCP")
            icc = b.subarray(p, end);
        else if (type === "ANIM" && size === 6) {
            plays = u16(b, d + 4) || Infinity;
            background = `rgba(${b[d + 2]},${b[d + 1]},${b[d]},${b[d + 3] / 255})`;
        }
        else if (type === "ANMF" && size >= 16) {
            const x = u24(b, d) * 2, y = u24(b, d + 3) * 2, fw = u24(b, d + 6) + 1, fh = u24(b, d + 9) + 1;
            const data = b.subarray(d + 16, end), alpha = str(data, 0, 4) === "ALPH" || (str(data, 0, 4) === "VP8L" && !!(data[12] & 16));
            const extended = alpha || !!icc;
            const riff = new Uint8Array(12 + (extended ? 18 : 0)), rv = new DataView(riff.buffer);
            riff.set(ascii("RIFF"));
            rv.setUint32(4, riff.length - 8 + (icc?.length ?? 0) + data.length, true);
            riff.set(ascii("WEBP"), 8);
            if (extended) {
                riff.set(ascii("VP8X"), 12);
                rv.setUint32(16, 10, true);
                riff[20] = (alpha ? 16 : 0) | (icc ? 32 : 0);
                write24(riff, 24, fw - 1);
                write24(riff, 27, fh - 1);
            }
            frames.push({ x, y, w: fw, h: fh, ms: Math.max(10, u24(b, d + 12)), dispose: b[d + 15] & 1 ? 1 : 0,
                blend: !(b[d + 15] & 2), blob: new Blob([riff, ...(icc ? [icc] : []), data], { type: "image/webp" }) });
        }
        p = end;
    }
    return animated && w && h && frames.length > 1 ? { w, h, type: "image/webp", plays, frames, background } : null;
}
type Picture = {
    image: CanvasImageSource;
    close(): void;
};
type Reader = {
    read(ordinal: number): Promise<Picture>;
    close(): void;
};
type Decoder = {
    tracks: {
        ready: Promise<void>;
        selectedTrack: {
            frameCount: number;
        } | null;
    };
    decode(options: {
        frameIndex: number;
    }): Promise<{
        image: VideoFrame;
    }>;
    close(): void;
};
async function stillPicture(blob: Blob): Promise<{
    image: ImageBitmap | HTMLImageElement;
    close(): void;
}> {
    if (blob.type !== "image/svg+xml") {
        try {
            const image = await createImageBitmap(blob);
            return { image, close: () => image.close() };
        }
        catch { }
    }
    const url = URL.createObjectURL(blob), image = new Image();
    try {
        image.src = url;
        await image.decode();
        return { image, close: () => { image.removeAttribute("src"); URL.revokeObjectURL(url); } };
    }
    catch (error) {
        URL.revokeObjectURL(url);
        throw error;
    }
}
async function readerFor(bytes: Bytes, clip: Clip, canWork: () => boolean): Promise<Reader> {
    const Decoder = (globalThis as unknown as {
        ImageDecoder?: new (init: {
            data: Bytes;
            type: string;
        }) => Decoder;
    }).ImageDecoder;
    if (Decoder) {
        let decoder: Decoder | undefined;
        try {
            decoder = new Decoder({ data: bytes, type: clip.type });
            await decoder.tracks.ready;
            if (decoder.tracks.selectedTrack?.frameCount === clip.frames.length) {
                const d = decoder;
                let closed = false;
                return { async read(ordinal) { const { image } = await d.decode({ frameIndex: ordinal % clip.frames.length }); return { image, close: () => image.close() }; }, close: () => {
                        if (!closed) {
                            closed = true;
                            d.close();
                        }
                    } };
            }
        }
        catch { }
        decoder?.close();
    }
    if (!safeClip(clip))
        throw new Error("Upload exceeds decoded pixel budget");
    const surface = document.createElement("canvas");
    surface.width = clip.w;
    surface.height = clip.h;
    const ctx = surface.getContext("2d");
    if (!ctx) {
        surface.width = surface.height = 0;
        throw new Error("No image canvas");
    }
    let closed = false, previous = -1, restore: ImageData | undefined;
    const clear = (x: number, y: number, w: number, h: number) => {
        ctx.clearRect(x, y, w, h);
        if (clip.background) {
            ctx.fillStyle = clip.background;
            ctx.fillRect(x, y, w, h);
        }
    };
    return {
        async read(ordinal) {
            const n = clip.frames.length, index = ordinal % n, cycle = Math.floor(ordinal / n);
            if (closed)
                throw new Error("Closed upload");
            if (previous < 0 || cycle !== Math.floor(previous / n) || index <= previous % n) {
                clear(0, 0, clip.w, clip.h);
                previous = cycle * n - 1;
                restore = undefined;
            }
            for (let i = Math.max(0, previous - cycle * n + 1); i <= index; i++) {
                while (previous >= 0 && !closed && !canWork())
                    await new Promise<void>(resolve => setTimeout(resolve, 140));
                if (closed)
                    throw new Error("Closed upload");
                const last = i ? clip.frames[i - 1] : null, frame = clip.frames[i];
                const picture = await stillPicture(frame.blob);
                try {
                    if (closed)
                        throw new Error("Closed upload");
                    const pw = "naturalWidth" in picture.image ? picture.image.naturalWidth : picture.image.width;
                    const ph = "naturalHeight" in picture.image ? picture.image.naturalHeight : picture.image.height;
                    if (!withinBudget(pw, ph) || pw !== frame.w || ph !== frame.h)
                        throw new Error("Invalid decoded upload patch");
                    if (last?.dispose === 1)
                        clear(last.x, last.y, last.w, last.h);
                    else if (last?.dispose === 2 && restore)
                        ctx.putImageData(restore, last.x, last.y);
                    restore = frame.dispose === 2 ? ctx.getImageData(frame.x, frame.y, frame.w, frame.h) : undefined;
                    if (!frame.blend)
                        ctx.clearRect(frame.x, frame.y, frame.w, frame.h);
                    ctx.drawImage(picture.image, frame.x, frame.y, frame.w, frame.h);
                    previous = cycle * n + i;
                }
                finally {
                    picture.close();
                }
            }
            return { image: surface, close: () => { } };
        },
        close() { closed = true; restore = undefined; surface.width = surface.height = 0; },
    };
}
export type UploadedWallpaper = {
    url: string;
    blob: Blob;
};
const svgMoves = /<\s*(?:animate|animateMotion|animateTransform|set)\b|@(?:-webkit-)?keyframes\b|\banimation(?:-name)?\s*:/i;
function otherAnimation(b: Bytes, type: string) {
    if (type === "image/svg+xml")
        return svgMoves.test(new TextDecoder().decode(b));
    if (str(b, 4, 4) !== "ftyp")
        return false;
    const end = Math.min(b.length, new DataView(b.buffer).getUint32(0));
    for (let p = 8; p + 4 <= end; p += 4)
        if (["avis", "msf1", "hevs", "hevm"].includes(str(b, p, 4)))
            return true;
    return false;
}
async function mayAnimateUpload(blob: Blob) {
    const b = new Uint8Array(await blob.slice(0, 65536).arrayBuffer());
    if (str(b, 0, 3) === "GIF")
        return true;
    if (str(b, 8, 4) === "WEBP")
        return str(b, 12, 4) === "VP8X" && !!(b[20] & 2);
    if (str(b, 1, 3) === "PNG") {
        const view = new DataView(b.buffer);
        for (let p = 8; p + 8 <= b.length;) {
            const type = str(b, p + 4, 4);
            if (type === "acTL")
                return true;
            if (type === "IDAT" || type === "IEND")
                return false;
            p += 12 + view.getUint32(p);
        }
        return b.length < blob.size;
    }
    if (blob.type === "image/svg+xml")
        return svgMoves.test(await blob.text());
    return otherAnimation(b, blob.type);
}
function mountVisibleUpload(host: HTMLElement, blob: Blob) {
    const canvas = document.createElement("canvas");
    canvas.className = "tw-upload-live";
    canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);
    const ready = (layer: HTMLElement) => {
        if (!layer.hasAttribute("data-ready"))
            layer.dataset.ready = "";
        if (!host.hasAttribute("data-upload-ready"))
            host.dataset.uploadReady = "";
    };
    let ctx: CanvasRenderingContext2D | null = null;
    try {
        ctx = canvas.getContext("2d");
    }
    catch { }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let dead = false, reader: Reader | undefined, loop: (() => void) | undefined, seen: IntersectionObserver | undefined;
    let offPreview: (() => void) | undefined;
    let offCover: (() => void) | undefined, elapsed = 0, current = 0, busy = false, failed = false, onScreen = true;
    let pending: {
        ordinal: number;
        picture: Picture;
    } | undefined;
    let parsedClip: Clip | null = null;
    let stillUrl: string | undefined, stillLayer: HTMLElement | undefined, stillSize: ResizeObserver | undefined;
    const staticPatch = (clip: Clip) => {
        const patch = clip.frames[0];
        if (!patch || patch.w <= 0 || patch.h <= 0 || patch.x + patch.w > clip.w || patch.y + patch.h > clip.h)
            return;
        const layer = document.createElement("div"), frame = document.createElement("div"), image = new Image();
        layer.className = "tw-upload-live";
        layer.setAttribute("aria-hidden", "true");
        layer.style.overflow = "hidden";
        frame.style.cssText = "position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);";
        if (clip.background)
            frame.style.background = clip.background;
        image.style.cssText = `position:absolute;left:${patch.x / clip.w * 100}%;top:${patch.y / clip.h * 100}%;width:${patch.w / clip.w * 100}%;height:${patch.h / clip.h * 100}%;`;
        stillUrl = URL.createObjectURL(patch.blob);
        stillLayer = layer;
        frame.append(image);
        layer.append(frame);
        host.append(layer);
        const size = () => {
            const scale = Math.max(host.clientWidth / clip.w, host.clientHeight / clip.h);
            frame.style.width = `${clip.w * scale}px`;
            frame.style.height = `${clip.h * scale}px`;
        };
        image.onload = () => {
            if (!dead) {
                size();
                ready(layer);
            }
        };
        stillSize = new ResizeObserver(size);
        stillSize.observe(host);
        image.src = stillUrl;
    };
    const board = host.classList.contains("tw");
    const covered = () => board ? wallpaperCovered() : foregroundWallpaperCovered(host) && !wallpaperPreviewOwns(host);
    const stop = () => { loop?.(); loop = undefined; };
    const closeReader = () => {
        try {
            reader?.close();
        }
        catch { }
        reader = undefined;
    };
    const fail = () => { failed = true; stop(); closeReader(); pending?.picture.close(); pending = undefined; };
    const show = (picture: Picture) => {
        if (!ctx)
            throw new Error("Upload display context unavailable");
        const source = picture.image;
        const w = source instanceof HTMLImageElement ? source.naturalWidth
            : typeof VideoFrame !== "undefined" && source instanceof VideoFrame ? source.displayWidth
                : "width" in source && typeof source.width === "number" ? source.width : 0;
        const h = source instanceof HTMLImageElement ? source.naturalHeight
            : typeof VideoFrame !== "undefined" && source instanceof VideoFrame ? source.displayHeight
                : "height" in source && typeof source.height === "number" ? source.height : 0;
        if (!withinBudget(w, h) || !withinBudget(canvas.width, canvas.height))
            throw new Error("Upload frame exceeds decoded pixel budget");
        ctx.globalCompositeOperation = "copy";
        try {
            ctx.drawImage(picture.image, 0, 0, canvas.width, canvas.height);
        }
        finally {
            ctx.globalCompositeOperation = "source-over";
        }
        ready(canvas);
    };
    let schedule = () => { };
    const showStaticVector = async () => {
        const svg = new DOMParser().parseFromString(await blob.text(), "image/svg+xml");
        if (dead || svg.documentElement.localName !== "svg")
            return;
        for (const motion of svg.querySelectorAll("animate,animateTransform,animateMotion,animateColor,set"))
            motion.remove();
        const style = svg.createElementNS("http://www.w3.org/2000/svg", "style");
        style.textContent = "* { animation: none !important; transition: none !important; }";
        svg.documentElement.append(style);
        for (const element of [svg.documentElement, ...svg.documentElement.querySelectorAll("[style]")]) {
            element.setAttribute("style", (element.getAttribute("style") ?? "") + ";animation:none!important;transition:none!important;");
        }
        const image = new Image();
        image.className = "tw-upload-live";
        image.setAttribute("aria-hidden", "true");
        stillUrl = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
        stillLayer = image;
        image.onload = () => {
            if (!dead) {
                ready(image);
                canvas.width = canvas.height = 0;
                canvas.remove();
            }
        };
        host.append(image);
        image.src = stillUrl;
    };
    const showStill = async () => {
        const picture = await stillPicture(blob);
        try {
            if (dead)
                return;
            const image = picture.image;
            const w = "naturalWidth" in image ? image.naturalWidth : image.width;
            const h = "naturalHeight" in image ? image.naturalHeight : image.height;
            const scale = blob.type === "image/svg+xml" && w && h
                ? Math.max(1, (window.devicePixelRatio || 1) * Math.max(host.clientWidth / w, host.clientHeight / h)) : 1;
            if (!withinBudget(w, h) || !withinBudget(Math.ceil(w * scale), Math.ceil(h * scale))) {
                if (blob.type === "image/svg+xml")
                    await showStaticVector();
                return;
            }
            canvas.width = Math.ceil(w * scale);
            canvas.height = Math.ceil(h * scale);
            if (canvas.width && canvas.height)
                show(picture);
        }
        finally {
            picture.close();
        }
    };
    void (async () => {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        if (dead)
            return;
        const clip = parsedClip = str(bytes, 0, 3) === "GIF" ? gif(bytes) : str(bytes, 1, 3) === "PNG" ? apng(bytes) : str(bytes, 8, 4) === "WEBP" ? webp(bytes) : null;
        if (!clip) {
            if (otherAnimation(bytes, blob.type)) {
                if (ctx)
                    await showStill();
                else if (blob.type === "image/svg+xml")
                    await showStaticVector();
            }
            else
                canvas.remove();
            return;
        }
        if (!ctx || !safeClip(clip)) {
            staticPatch(clip);
            canvas.width = canvas.height = 0;
            canvas.remove();
            return;
        }
        const n = clip.frames.length, ends: number[] = [];
        for (const frame of clip.frames)
            ends.push((ends.at(-1) ?? 0) + frame.ms);
        const duration = ends[n - 1], final = clip.plays * n - 1;
        const ordinalAt = (time: number) => {
            const cycle = Math.floor(time / duration), offset = time % duration;
            let lo = 0, hi = n - 1;
            while (lo < hi) {
                const mid = (lo + hi) >> 1;
                if (ends[mid] <= offset)
                    lo = mid + 1;
                else
                    hi = mid;
            }
            return Math.min(final, cycle * n + lo);
        };
        const r = await readerFor(bytes, clip, () => onScreen && !document.hidden && !reduced.matches && !covered());
        if (dead) {
            r.close();
            return;
        }
        reader = r;
        const first = await r.read(0);
        if (dead) {
            first.close();
            return;
        }
        canvas.width = clip.w;
        canvas.height = clip.h;
        try {
            show(first);
        }
        finally {
            first.close();
        }
        const request = (ordinal: number) => {
            busy = true;
            void r.read(ordinal).then(picture => {
                if (dead || failed)
                    picture.close();
                else
                    pending = { ordinal, picture };
            }, () => fail()).finally(() => { busy = false; });
        };
        schedule = () => {
            const run = !dead && !failed && onScreen && !document.hidden && !reduced.matches && !covered() && current < final;
            if (!run)
                stop();
            else if (!loop)
                loop = addWallpaperLoop(canvas, () => 30, dt => {
                    elapsed += dt * 1000;
                    const want = ordinalAt(elapsed);
                    if (pending && pending.ordinal <= want) {
                        const next = pending;
                        pending = undefined;
                        try {
                            show(next.picture);
                            current = next.ordinal;
                        }
                        catch {
                            fail();
                            return;
                        }
                        finally {
                            next.picture.close();
                        }
                    }
                    if (current >= final) {
                        stop();
                        closeReader();
                        return;
                    }
                    if (!pending && !busy)
                        request(Math.min(final, Math.max(current + 1, want)));
                });
        };
        seen = new IntersectionObserver(entries => { onScreen = !!entries[entries.length - 1]?.isIntersecting; schedule(); });
        seen.observe(canvas);
        offCover = onWallpaperCover(schedule);
        offPreview = onWallpaperPreview(schedule);
        canvas.addEventListener("live-scene-failed", fail);
        document.addEventListener("visibilitychange", schedule);
        reduced.addEventListener("change", schedule);
        schedule();
    })().catch(() => {
        fail();
        if (!dead && !canvas.hasAttribute("data-ready")) {
            if (parsedClip) {
                staticPatch(parsedClip);
                canvas.width = canvas.height = 0;
                canvas.remove();
            }
            else
                void showStill().catch(() => canvas.remove());
        }
    });
    return () => {
        dead = true;
        delete host.dataset.uploadReady;
        stop();
        seen?.disconnect();
        offCover?.();
        offPreview?.();
        closeReader();
        pending?.picture.close();
        stillSize?.disconnect();
        stillLayer?.remove();
        if (stillUrl)
            URL.revokeObjectURL(stillUrl);
        canvas.width = canvas.height = 0;
        canvas.removeEventListener("live-scene-failed", fail);
        document.removeEventListener("visibilitychange", schedule);
        reduced.removeEventListener("change", schedule);
        canvas.remove();
    };
}
function mountUpload(host: HTMLElement, blob: Blob) {
    const board = host.classList.contains("tw");
    const covered = () => board ? wallpaperCovered() : foregroundWallpaperCovered(host) && !wallpaperPreviewOwns(host);
    let visible = false, active: (() => void) | undefined;
    const sync = () => {
        const show = visible && !document.hidden && !covered();
        if (show && !active)
            active = mountVisibleUpload(host, blob);
        else if ((!visible || document.hidden) && active) {
            active();
            active = undefined;
        }
    };
    const seen = new IntersectionObserver(entries => { visible = !!entries.at(-1)?.isIntersecting; sync(); });
    seen.observe(host);
    const offCover = onWallpaperCover(sync);
    const offPreview = onWallpaperPreview(sync);
    document.addEventListener("visibilitychange", sync);
    return () => { seen.disconnect(); offCover(); offPreview(); document.removeEventListener("visibilitychange", sync); active?.(); };
}
function watchAnimatedHosts(root: HTMLElement, uploads: readonly UploadedWallpaper[]) {
    const byUrl = new Map(uploads.map(upload => [`url("${upload.url}")`, upload.blob]));
    const hosts = new Map<HTMLElement, {
        blob: Blob | undefined;
        stop: () => void;
        style: MutationObserver;
    }>();
    const selector = ':is(.tw,.ws-appearance)[data-ws-wall="custom"]';
    const update = (host: HTMLElement) => {
        const old = hosts.get(host);
        if (!root.contains(host) || !host.matches(selector)) {
            old?.stop();
            old?.style.disconnect();
            hosts.delete(host);
            return;
        }
        const blob = byUrl.get(host.style.getPropertyValue("--ws-wall-url").trim());
        if (old && old.blob === blob)
            return;
        old?.stop();
        const style = old?.style ?? new MutationObserver(() => update(host));
        hosts.set(host, { blob, stop: blob ? mountUpload(host, blob) : () => { }, style });
        if (!old)
            style.observe(host, { attributes: true, attributeFilter: ["style"] });
    };
    const scan = (node: HTMLElement) => {
        if (node.matches(selector))
            update(node);
        node.querySelectorAll<HTMLElement>(selector).forEach(update);
    };
    scan(root);
    const changes = new MutationObserver(records => {
        for (const record of records) {
            if (record.type === "attributes")
                update(record.target as HTMLElement);
            else
                for (const node of record.addedNodes)
                    if (node instanceof HTMLElement && !node.classList.contains("tw-upload-live"))
                        scan(node);
        }
        for (const host of hosts.keys())
            if (!root.contains(host))
                update(host);
    });
    changes.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-ws-wall"] });
    return () => {
        changes.disconnect();
        for (const item of hosts.values()) {
            item.style.disconnect();
            item.stop();
        }
        hosts.clear();
    };
}
export function watchUploadedWallpapers(root: HTMLElement, uploads: readonly UploadedWallpaper[]) {
    let dead = false, stop: (() => void) | undefined;
    void Promise.all(uploads.map(async (upload) => await mayAnimateUpload(upload.blob).catch(() => false) ? upload : null)).then(items => {
        const animated = items.filter((item): item is UploadedWallpaper => item !== null);
        if (!dead && animated.length)
            stop = watchAnimatedHosts(root, animated);
    });
    return () => { dead = true; stop?.(); };
}

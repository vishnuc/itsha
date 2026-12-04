import { imageDimensions } from "../photo-editor/intake.ts";
import { sizeProblem } from "../photo-editor/model.ts";
export const MAX_FILE_BYTES = 60 * 1024 * 1024;
export const MAX_FILES = 20;
export const MAX_TOTAL_BYTES = 120 * 1024 * 1024;
export const ACCEPT = ".jpg,.jpeg,.png,.webp,.gif,.bmp,.ico,.avif,.svg,.tif,.tiff,.heic,.heif,image/jpeg,image/png,image/webp,image/gif,image/bmp,image/x-icon,image/vnd.microsoft.icon,image/avif,image/svg+xml,image/tiff,image/heic,image/heif";
export type RasterFormat = "jpeg" | "png" | "webp";
export type OutputFormat = RasterFormat | "gif" | "bmp" | "ico" | "tiff";
export const FORMAT_LABELS: Record<OutputFormat, string> = { jpeg: "JPG", png: "PNG", webp: "WebP", gif: "GIF", bmp: "BMP", ico: "ICO", tiff: "TIFF" };
export const ICO_SIZES = [16, 32, 48, 64, 128, 256] as const;
export type Resize = {
    mode: "keep";
} | {
    mode: "fit";
    width: number;
    height: number;
} | {
    mode: "percent";
    percent: number;
};
export type EncodeOptions = {
    format: OutputFormat;
    quality: number;
    resize: Resize;
    background: string;
    icoSizes: number[];
    bmpDepth: 24 | 32;
};
type Surface = HTMLCanvasElement | OffscreenCanvas;
type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export class BrowserDecodeError extends Error {
}
export const heicMessage = "This browser can't open HEIC photos. Try Safari, or convert on your iPhone.";
export const isHeic = (file: File) => /\.(heic|heif)$/i.test(file.name) || /image\/hei[cf]/i.test(file.type);
export const supportedFile = (file: File) => /\.(jpe?g|png|webp|gif|bmp|ico|avif|svg|tiff?|heic|heif)$/i.test(file.name) || /^image\/(jpeg|png|webp|gif|bmp|x-ms-bmp|x-icon|vnd.microsoft.icon|avif|svg\+xml|tiff|heic|heif)$/i.test(file.type);
export const extensionOf = (format: OutputFormat) => format === "jpeg" ? "jpg" : format === "tiff" ? "tif" : format;
const isTiff = (file: File) => /\.tiff?$/i.test(file.name) || file.type === "image/tiff";
const isIco = (file: File) => /\.ico$/i.test(file.name) || /image\/(x-icon|vnd.microsoft.icon)/.test(file.type);
const isSvg = (file: File) => /\.svg$/i.test(file.name) || file.type === "image/svg+xml";
export function checkSize(width: number, height: number) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1)
        throw new Error("This image has no readable pixels.");
    const problem = sizeProblem(width, height);
    if (problem)
        throw new Error(problem);
}
function workerOnly() {
    if (typeof document !== "undefined")
        throw new Error("This format needs image workers. Try an up-to-date browser with workers enabled.");
}
export function makeCanvas(width: number, height: number): Surface {
    checkSize(width, height);
    if (typeof document === "undefined")
        return new OffscreenCanvas(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
}
export function contextOf(canvas: Surface): Context {
    const context = canvas.getContext("2d", { willReadFrequently: true }) as Context | null;
    if (!context)
        throw new Error("This browser cannot create an image canvas. Try a smaller image.");
    return context;
}
export async function canvasBlob(canvas: Surface, format: RasterFormat, quality = 90): Promise<Blob> {
    const type = `image/${format}`;
    const blob = "convertToBlob" in canvas ? await canvas.convertToBlob({ type, quality: quality / 100 })
        : await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("This browser could not encode the image. Try a smaller size.")), type, quality / 100));
    if (blob.type !== type)
        throw new Error(`This browser can't write ${FORMAT_LABELS[format]}. Choose another format.`);
    return blob;
}
let formats: Promise<RasterFormat[]> | undefined;
export function encodableFormats(): Promise<RasterFormat[]> {
    return formats ??= (async () => {
        const canvas = makeCanvas(1, 1), result: RasterFormat[] = [];
        for (const format of ["jpeg", "png", "webp"] as const) {
            try {
                await canvasBlob(canvas, format);
                result.push(format);
            }
            catch { }
        }
        canvas.width = 1;
        canvas.height = 1;
        return result;
    })();
}
export async function prepareImage(file: File): Promise<File> {
    if (!supportedFile(file))
        throw new Error("Choose a JPG, PNG, WebP, GIF, BMP, ICO, AVIF, SVG, TIFF or browser-supported HEIC image.");
    if (!file.size)
        throw new Error("This file is empty.");
    if (file.size > MAX_FILE_BYTES)
        throw new Error("This image is over 60 MB. Choose a smaller file.");
    if (!isSvg(file))
        return file;
    if (file.size > 4 * 1024 * 1024)
        throw new Error("Choose an SVG under 4 MB.");
    const text = await file.text();
    if (/<!DOCTYPE|<!ENTITY/i.test(text))
        throw new Error("This SVG contains unsupported document declarations.");
    const doc = new DOMParser().parseFromString(text, "image/svg+xml"), svg = doc.documentElement;
    if (doc.querySelector("parsererror") || svg.localName !== "svg")
        throw new Error("This SVG could not be read.");
    const elements = [...doc.querySelectorAll("*")];
    if (elements.length > 10000)
        throw new Error("This SVG is too complex. Export a smaller copy first.");
    const externalUrl = (value: string) => /url\(/i.test(value.replace(/url\(\s*["']?#[^)]*\)/gi, ""));
    for (const element of elements) {
        if (["script", "foreignObject", "feImage", "animate", "animateMotion", "animateTransform", "set"].includes(element.localName)) {
            element.remove();
            continue;
        }
        const embedded = element.localName === "image" && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(element.getAttribute("href") ?? element.getAttributeNS("http://www.w3.org/1999/xlink", "href") ?? "");
        if (element.localName === "image" && !embedded) {
            element.remove();
            continue;
        }
        if (element.localName === "style" && (/@import/i.test(element.textContent ?? "") || externalUrl(element.textContent ?? ""))) {
            element.remove();
            continue;
        }
        for (const attr of [...element.attributes])
            if (/^on/i.test(attr.name) || (attr.localName === "href" && !attr.value.startsWith("#") && !(embedded && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(attr.value))) || externalUrl(attr.value))
                element.removeAttributeNode(attr);
    }
    const view = (svg.getAttribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
    const dimension = (name: string, fallback: number) => { const value = svg.getAttribute(name) ?? ""; return /^\d+(\.\d+)?(px)?$/.test(value) ? parseFloat(value) : fallback; };
    const width = dimension("width", view.length === 4 && view[2] > 0 ? view[2] : 1024), height = dimension("height", view.length === 4 && view[3] > 0 ? view[3] : 1024);
    if (!Number.isFinite(width + height) || width <= 0 || height <= 0)
        throw new Error("This SVG has no readable size.");
    const scale = Math.min(1, 2048 / Math.max(width, height));
    if (view.length !== 4 || !(view[2] > 0 && view[3] > 0))
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("width", String(Math.max(1, Math.round(width * scale))));
    svg.setAttribute("height", String(Math.max(1, Math.round(height * scale))));
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    return new File([new XMLSerializer().serializeToString(svg)], file.name, { type: "image/svg+xml" });
}
export async function decodeNative(file: Blob): Promise<ImageBitmap> {
    if (typeof createImageBitmap !== "function")
        throw new BrowserDecodeError("This browser cannot read images here. Try an up-to-date browser.");
    try {
        return await createImageBitmap(file, { imageOrientation: "from-image" });
    }
    catch {
        if (typeof document === "undefined")
            throw new BrowserDecodeError("This browser could not decode the image in a worker.");
        const url = URL.createObjectURL(file), image = new Image();
        try {
            try {
                image.src = url;
                await image.decode();
            }
            catch {
                throw new BrowserDecodeError("This browser can't open this image. Try a JPG or PNG copy.");
            }
            checkSize(image.naturalWidth, image.naturalHeight);
            try {
                return await createImageBitmap(image);
            }
            catch {
                throw new BrowserDecodeError("This browser can't open this image. Try a JPG or PNG copy.");
            }
        }
        finally {
            image.src = "";
            URL.revokeObjectURL(url);
        }
    }
}
async function decodeTiff(file: File) {
    workerOnly();
    const utif = await import("utif"), buffer = await file.arrayBuffer(), pages = utif.decode(buffer), page = pages[0];
    if (!page)
        throw new Error("This TIFF has no readable image.");
    const tag = (key: string) => { const value = page[key]; return Array.isArray(value) ? value[0] : 0; };
    const width = tag("t256"), height = tag("t257");
    checkSize(width, height);
    utif.decodeImage(buffer, page);
    checkSize(page.width ?? 0, page.height ?? 0);
    const rgba = utif.toRGBA8(page);
    if (rgba.length !== width * height * 4)
        throw new Error("This TIFF's pixel layout is unsupported.");
    const orientation = tag("t274") || 1, swapped = orientation >= 5 && orientation <= 8;
    const canvas = makeCanvas(swapped ? height : width, swapped ? width : height), raw = makeCanvas(width, height);
    try {
        contextOf(raw).putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
        const matrices: [
            number,
            number,
            number,
            number,
            number,
            number
        ][] = [[1, 0, 0, 1, 0, 0], [-1, 0, 0, 1, width, 0], [-1, 0, 0, -1, width, height], [1, 0, 0, -1, 0, height], [0, 1, 1, 0, 0, 0], [0, 1, -1, 0, height, 0], [0, -1, -1, 0, height, width], [0, -1, 1, 0, 0, width]];
        const context = contextOf(canvas);
        context.setTransform(...(matrices[orientation - 1] ?? matrices[0]));
        context.drawImage(raw, 0, 0);
        return await createImageBitmap(canvas);
    }
    finally {
        raw.width = canvas.width = 1;
        raw.height = canvas.height = 1;
    }
}
async function decodeIco(file: File) {
    workerOnly();
    const buffer = await file.arrayBuffer(), view = new DataView(buffer);
    if (buffer.byteLength < 22 || view.getUint32(0, true) !== 0x10000)
        throw new Error("This ICO header is unsupported.");
    const count = view.getUint16(4, true);
    if (!count || count > 256 || 6 + count * 16 > buffer.byteLength)
        throw new Error("This ICO directory is invalid.");
    const entries = Array.from({ length: count }, (_, i) => { const at = 6 + i * 16; return { width: view.getUint8(at) || 256, height: view.getUint8(at + 1) || 256, depth: view.getUint16(at + 6, true), size: view.getUint32(at + 8, true), offset: view.getUint32(at + 12, true) }; });
    const entry = entries.sort((a, b) => b.width * b.height - a.width * a.height || b.depth - a.depth)[0];
    if (entry.size < 8 || entry.offset + entry.size > buffer.byteLength)
        throw new Error("This ICO image is incomplete.");
    const bytes = buffer.slice(entry.offset, entry.offset + entry.size), data = new DataView(bytes);
    if (data.getUint32(0) === 0x89504e47) {
        const png = new File([bytes], "icon.png", { type: "image/png" }), dimensions = await imageDimensions(png);
        if (dimensions)
            checkSize(dimensions.width, dimensions.height);
        return decodeNative(png);
    }
    if (data.byteLength < 40)
        throw new Error("This ICO bitmap is unsupported. Try a PNG-in-ICO copy.");
    const header = data.getUint32(0, true), depth = data.getUint16(14, true), width = data.getInt32(4, true), height = data.getInt32(8, true) / 2;
    if (header < 40 || width !== entry.width || height !== entry.height || ![1, 4, 8, 24, 32].includes(depth) || data.getUint32(16, true) !== 0)
        throw new Error("This ICO bitmap is unsupported. Try a PNG-in-ICO copy.");
    const paletteCount = depth <= 8 ? data.getUint32(32, true) || 2 ** depth : 0, start = header + paletteCount * 4;
    const stride = Math.ceil(width * depth / 32) * 4, maskStart = start + stride * height, maskStride = Math.ceil(width / 32) * 4;
    if (maskStart > data.byteLength)
        throw new Error("This ICO bitmap is incomplete.");
    const pixels = new Uint8ClampedArray(width * height * 4);
    let hasAlpha = false;
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const row = start + (height - 1 - y) * stride, out = (y * width + x) * 4;
            let at = row + x * (depth / 8);
            if (depth <= 8) {
                const bit = x * depth, index = data.getUint8(row + (bit >> 3)) >> (8 - depth - bit % 8) & ((1 << depth) - 1);
                at = header + index * 4;
                if (index >= paletteCount)
                    throw new Error("This ICO palette is invalid.");
            }
            pixels[out] = data.getUint8(at + 2);
            pixels[out + 1] = data.getUint8(at + 1);
            pixels[out + 2] = data.getUint8(at);
            pixels[out + 3] = depth === 32 ? data.getUint8(at + 3) : 255;
            if (pixels[out + 3])
                hasAlpha = true;
        }
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const at = (y * width + x) * 4 + 3, mask = maskStart + (height - 1 - y) * maskStride + (x >> 3);
            if (depth === 32 && !hasAlpha)
                pixels[at] = 255;
            if (mask < data.byteLength && data.getUint8(mask) & (128 >> (x % 8)))
                pixels[at] = 0;
        }
    return createImageBitmap(new ImageData(pixels, width, height));
}
export async function decodeImage(file: File): Promise<ImageBitmap> {
    const dimensions = await imageDimensions(file);
    if (dimensions)
        checkSize(dimensions.width, dimensions.height);
    const bitmap = isTiff(file) ? await decodeTiff(file) : isIco(file) ? await decodeIco(file) : await decodeNative(file);
    try {
        checkSize(bitmap.width, bitmap.height);
        return bitmap;
    }
    catch (error) {
        bitmap.close();
        throw error;
    }
}
export function resizedSize(width: number, height: number, resize: Resize) {
    let scale = 1;
    if (resize.mode === "fit") {
        checkSize(resize.width, resize.height);
        scale = Math.min(1, resize.width / width, resize.height / height);
    }
    if (resize.mode === "percent") {
        if (!Number.isFinite(resize.percent) || resize.percent <= 0 || resize.percent > 200)
            throw new Error("Choose a percentage above zero and up to 200.");
        scale = resize.percent / 100;
    }
    const result = { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
    checkSize(result.width, result.height);
    return result;
}
export async function thumbnail(bitmap: ImageBitmap) {
    const scale = Math.min(1, 160 / Math.max(bitmap.width, bitmap.height)), canvas = makeCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
    try {
        contextOf(canvas).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return await canvasBlob(canvas, "png");
    }
    finally {
        canvas.width = canvas.height = 1;
    }
}
function bmp(pixels: Uint8ClampedArray, width: number, height: number, depth: 24 | 32) {
    const stride = Math.ceil(width * depth / 32) * 4, bytes = new ArrayBuffer(54 + stride * height), view = new DataView(bytes), out = new Uint8Array(bytes);
    view.setUint16(0, 0x4d42, true);
    view.setUint32(2, bytes.byteLength, true);
    view.setUint32(10, 54, true);
    view.setUint32(14, 40, true);
    view.setInt32(18, width, true);
    view.setInt32(22, height, true);
    view.setUint16(26, 1, true);
    view.setUint16(28, depth, true);
    view.setUint32(34, stride * height, true);
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const at = 54 + (height - 1 - y) * stride + x * depth / 8, p = (y * width + x) * 4;
            out[at] = pixels[p + 2];
            out[at + 1] = pixels[p + 1];
            out[at + 2] = pixels[p];
            if (depth === 32)
                out[at + 3] = 255;
        }
    return new Blob([bytes], { type: "image/bmp" });
}
function tiff(pixels: Uint8ClampedArray, width: number, height: number) {
    const tags = [[256, 4, 1, width], [257, 4, 1, height], [258, 3, 4, 158], [259, 3, 1, 1], [262, 3, 1, 2], [273, 4, 1, 166], [274, 3, 1, 1], [277, 3, 1, 4], [278, 4, 1, height], [279, 4, 1, pixels.length], [284, 3, 1, 1], [338, 3, 1, 2]];
    const bytes = new ArrayBuffer(166 + pixels.length), view = new DataView(bytes);
    view.setUint16(0, 0x4949, true);
    view.setUint16(2, 42, true);
    view.setUint32(4, 8, true);
    view.setUint16(8, tags.length, true);
    tags.forEach(([tag, type, count, value], i) => {
        const at = 10 + i * 12;
        view.setUint16(at, tag, true);
        view.setUint16(at + 2, type, true);
        view.setUint32(at + 4, count, true);
        if (type === 3 && count === 1)
            view.setUint16(at + 8, value, true);
        else
            view.setUint32(at + 8, value, true);
    });
    for (let i = 0; i < 4; i++)
        view.setUint16(158 + i * 2, 8, true);
    new Uint8Array(bytes, 166).set(pixels);
    return new Blob([bytes], { type: "image/tiff" });
}
async function ico(source: ImageBitmap, sizes: number[]) {
    const chosen = [...new Set(sizes)].filter(size => (ICO_SIZES as readonly number[]).includes(size)).sort((a, b) => a - b);
    if (!chosen.length)
        throw new Error("Choose at least one icon size.");
    const images: Uint8Array[] = [];
    for (const size of chosen) {
        const canvas = makeCanvas(size, size), context = contextOf(canvas), scale = Math.min(size / source.width, size / source.height), w = source.width * scale, h = source.height * scale;
        try {
            context.imageSmoothingQuality = "high";
            context.drawImage(source, (size - w) / 2, (size - h) / 2, w, h);
            images.push(new Uint8Array(await (await canvasBlob(canvas, "png")).arrayBuffer()));
        }
        finally {
            canvas.width = canvas.height = 1;
        }
    }
    const header = new ArrayBuffer(6 + chosen.length * 16), view = new DataView(header);
    view.setUint16(2, 1, true);
    view.setUint16(4, chosen.length, true);
    let offset = header.byteLength;
    chosen.forEach((size, i) => { const at = 6 + i * 16; view.setUint8(at, size === 256 ? 0 : size); view.setUint8(at + 1, size === 256 ? 0 : size); view.setUint16(at + 4, 1, true); view.setUint16(at + 6, 32, true); view.setUint32(at + 8, images[i].length, true); view.setUint32(at + 12, offset, true); offset += images[i].length; });
    return new Blob([header, ...images.map(bytes => bytes.buffer as ArrayBuffer)], { type: "image/vnd.microsoft.icon" });
}
export async function encodeImage(source: ImageBitmap, options: EncodeOptions): Promise<Blob> {
    if (options.format === "ico")
        return ico(source, options.icoSizes);
    if (["gif", "bmp", "tiff"].includes(options.format))
        workerOnly();
    const { width, height } = resizedSize(source.width, source.height, options.resize), canvas = makeCanvas(width, height), context = contextOf(canvas);
    try {
        context.imageSmoothingQuality = "high";
        if (options.format === "jpeg" || options.format === "bmp") {
            context.fillStyle = /^#[0-9a-f]{6}$/i.test(options.background) ? options.background : "#ffffff";
            context.fillRect(0, 0, width, height);
        }
        context.drawImage(source, 0, 0, width, height);
        if (options.format === "jpeg" || options.format === "png" || options.format === "webp")
            return await canvasBlob(canvas, options.format, options.quality);
        const pixels = context.getImageData(0, 0, width, height).data;
        if (options.format === "bmp")
            return bmp(pixels, width, height, options.bmpDepth);
        if (options.format === "tiff")
            return tiff(pixels, width, height);
        const { quantize, applyPalette, GIFEncoder } = await import("gifenc");
        const step = Math.max(1, Math.ceil(width * height / 262144)), sample = new Uint8Array(Math.ceil(width * height / step) * 4);
        for (let p = 0, out = 0; p < width * height; p += step, out += 4)
            sample.set(pixels.subarray(p * 4, p * 4 + 4), out);
        const palette = quantize(sample, 255, { format: "rgb565" }), index = applyPalette(pixels, palette, "rgb565"), transparentIndex = palette.length;
        palette.push([0, 0, 0]);
        let transparent = false;
        for (let i = 0; i < index.length; i++)
            if (pixels[i * 4 + 3] < 128) {
                index[i] = transparentIndex;
                transparent = true;
            }
        const gif = GIFEncoder();
        gif.writeFrame(index, width, height, { palette, transparent, transparentIndex, repeat: -1 });
        gif.finish();
        return new Blob([new Uint8Array(gif.bytes()).buffer], { type: "image/gif" });
    }
    finally {
        canvas.width = canvas.height = 1;
    }
}

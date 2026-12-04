import { clamp, geometryOf, mimeOf, outputSize, sizeProblem, type Edit, type Filter, type Format } from "./model.ts";
import { applyHsl, curveTables, hueTable } from "./colour.ts";
export type Surface = HTMLCanvasElement | OffscreenCanvas;
type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type RenderOptions = {
    width: number;
    height: number;
    signal?: AbortSignal;
    progress?: (value: number) => void;
};
const resumes: (() => void)[] = [];
let channel: MessageChannel | null = null;
const pause = () => new Promise<void>(resolve => {
    if (typeof MessageChannel === "undefined") {
        setTimeout(resolve, 0);
        return;
    }
    if (!channel) {
        channel = new MessageChannel();
        channel.port1.onmessage = () => resumes.shift()?.();
    }
    resumes.push(resolve);
    channel.port2.postMessage(null);
});
const check = (signal?: AbortSignal) => {
    if (signal?.aborted)
        throw new DOMException("Cancelled", "AbortError");
};
export function makeSurface(width: number, height: number): Surface {
    if (typeof document === "undefined")
        return new OffscreenCanvas(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
}
function contextOf(canvas: Surface): Context {
    const context = canvas.getContext("2d", { willReadFrequently: true }) as Context | null;
    if (!context)
        throw new Error("This browser could not create an image canvas. Try a smaller image.");
    return context;
}
function preset(r: number, g: number, b: number, filter: Filter): [
    number,
    number,
    number
] {
    const l = r * .2126 + g * .7152 + b * .0722;
    switch (filter) {
        case "Vivid": return [(l + (r - l) * 1.22 - 128) * 1.08 + 131, (l + (g - l) * 1.22 - 128) * 1.08 + 131, (l + (b - l) * 1.22 - 128) * 1.08 + 131];
        case "Warm": return [r * 1.04 + 9, g * 1.01 + 2, b * .95 - 5];
        case "Cool": return [r * .96 - 4, g * 1.01 + 2, b * 1.05 + 9];
        case "Mono": return [l, l, l];
        case "Noir": {
            const v = (l - 128) * 1.45 + 120;
            return [v, v, v];
        }
        case "Sepia": return [r * .393 + g * .769 + b * .189, r * .349 + g * .686 + b * .168, r * .272 + g * .534 + b * .131];
        case "Fade": return [r * .82 + 26, g * .82 + 26, b * .84 + 27];
        case "Film": return [(r - 128) * 1.08 + 133, (g - 128) * 1.02 + 128, b * .9 + 14];
        case "Matte": return [r * .85 + 23, g * .87 + 23, b * .88 + 24];
        default: return [r, g, b];
    }
}
async function adjust(context: Context, width: number, height: number, edit: Edit, options: RenderOptions) {
    const a = edit.adjustments, exposure = Math.pow(2, a.exposure), contrast = Math.pow(2, a.contrast / 100), saturation = 1 + a.saturation / 100;
    const intensity = edit.filter === "None" ? 0 : edit.intensity / 100;
    const curves = curveTables(edit), hsl = hueTable(edit);
    const colour = curves || hsl || intensity || Object.entries(a).some(([key, value]) => key !== "sharpen" && value !== 0);
    const curve = (table: Float32Array, value: number) => { const v = clamp(value, 0, 255), i = Math.floor(v), t = v - i; return table[i] * (1 - t) + table[Math.min(255, i + 1)] * t; };
    const rows = Math.max(1, Math.min(32, Math.floor(65536 / width)));
    if (colour)
        for (let y = 0; y < height; y += rows) {
            check(options.signal);
            const count = Math.min(rows, height - y), image = context.getImageData(0, y, width, count), data = image.data;
            for (let i = 0; i < data.length; i += 4) {
                if (!data[i + 3])
                    continue;
                let r = data[i] * exposure, g = data[i + 1] * exposure, b = data[i + 2] * exposure;
                const lum = clamp((r * .2126 + g * .7152 + b * .0722) / 255, 0, 1);
                const light = a.brightness * 1.6 + a.shadows * (1 - lum) * (1 - lum) * 1.3 + a.highlights * lum * lum * 1.3;
                r = (r + light - 128) * contrast + 128 + a.warmth * .32 + a.tint * .15;
                g = (g + light - 128) * contrast + 128 - a.tint * .25;
                b = (b + light - 128) * contrast + 128 - a.warmth * .32 + a.tint * .15;
                const grey = r * .2126 + g * .7152 + b * .0722;
                r = grey + (r - grey) * saturation;
                g = grey + (g - grey) * saturation;
                b = grey + (b - grey) * saturation;
                if (hsl)
                    [r, g, b] = applyHsl(r, g, b, hsl);
                if (curves) {
                    r = curve(curves[0], r);
                    g = curve(curves[1], g);
                    b = curve(curves[2], b);
                }
                if (intensity) {
                    const p = preset(r, g, b, edit.filter);
                    r += (p[0] - r) * intensity;
                    g += (p[1] - g) * intensity;
                    b += (p[2] - b) * intensity;
                }
                if (a.vignette) {
                    const pixel = i / 4, x = (pixel % width + .5) / width * 2 - 1, py = (y + Math.floor(pixel / width) + .5) / height * 2 - 1;
                    const v = 1 - clamp((x * x + py * py - .12) / 1.88, 0, 1) * a.vignette / 100 * .85;
                    r *= v;
                    g *= v;
                    b *= v;
                }
                data[i] = r;
                data[i + 1] = g;
                data[i + 2] = b;
            }
            context.putImageData(image, 0, y);
            options.progress?.(15 + (y + count) / height * (a.sharpen ? 45 : 75));
            await pause();
        }
    if (a.sharpen) {
        const amount = a.sharpen / 100 * 1.5;
        let previous: Uint8ClampedArray | null = null;
        for (let y = 0; y < height; y += rows) {
            check(options.signal);
            const count = Math.min(rows, height - y), top = Math.max(0, y - 1), bottom = Math.min(height, y + count + 1);
            const input = context.getImageData(0, top, width, bottom - top), pixels = input.data;
            if (previous && y > 0)
                pixels.set(previous, 0);
            previous = pixels.slice((y + count - 1 - top) * width * 4, (y + count - top) * width * 4);
            const result = context.createImageData(width, count), data = result.data;
            for (let row = 0; row < count; row++)
                for (let x = 0; x < width; x++) {
                    const py = row + y - top, i = (py * width + x) * 4, out = (row * width + x) * 4;
                    const neighbors = [(py * width + Math.max(0, x - 1)) * 4, (py * width + Math.min(width - 1, x + 1)) * 4, (Math.max(0, py - 1) * width + x) * 4, (Math.min(bottom - top - 1, py + 1) * width + x) * 4];
                    for (let channel = 0; channel < 3; channel++) {
                        let value = pixels[i + channel];
                        for (const neighbor of neighbors)
                            value += amount * (pixels[i + channel] - (pixels[neighbor + 3] ? pixels[neighbor + channel] : pixels[i + channel]));
                        data[out + channel] = value;
                    }
                    data[out + 3] = pixels[i + 3];
                }
            context.putImageData(result, 0, y);
            options.progress?.(60 + (y + count) / height * 30);
            await pause();
        }
    }
}
export async function renderPhoto(source: ImageBitmap, sourceWidth: number, sourceHeight: number, edit: Edit, options: RenderOptions): Promise<Surface> {
    check(options.signal);
    const width = Math.max(1, Math.round(options.width)), height = Math.max(1, Math.round(options.height));
    const canvas = makeSurface(width, height), context = contextOf(canvas), geometry = geometryOf(sourceWidth, sourceHeight, edit.geometry);
    try {
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.scale(width / geometry.width, height / geometry.height);
        context.transform(...geometry.matrix);
        context.drawImage(source, 0, 0, sourceWidth, sourceHeight);
        context.setTransform(1, 0, 0, 1, 0, 0);
        options.progress?.(15);
        await pause();
        await adjust(context, width, height, edit, options);
        check(options.signal);
        return canvas;
    }
    catch (error) {
        canvas.width = 1;
        canvas.height = 1;
        throw error;
    }
}
export async function exportPhoto(source: ImageBitmap, sourceWidth: number, sourceHeight: number, edit: Edit, format: Format, quality: number, signal?: AbortSignal, progress?: (value: number) => void) {
    const size = outputSize(sourceWidth, sourceHeight, edit), problem = sizeProblem(size.width, size.height);
    if (problem)
        throw new Error(problem);
    const canvas = await renderPhoto(source, sourceWidth, sourceHeight, edit, { ...size, signal, progress });
    try {
        if (format === "jpeg") {
            const context = contextOf(canvas);
            context.globalCompositeOperation = "destination-over";
            context.fillStyle = "#fff";
            context.fillRect(0, 0, size.width, size.height);
        }
        check(signal);
        progress?.(94);
        const mime = mimeOf(format);
        const blob = "convertToBlob" in canvas ? await canvas.convertToBlob({ type: mime, quality: quality / 100 })
            : await new Promise<Blob>((resolve, reject) => canvas.toBlob(result => result ? resolve(result) : reject(new Error("The image could not be exported. Try a smaller size.")), mime, quality / 100));
        check(signal);
        if (blob.type !== mime)
            throw new Error(`This browser cannot export ${format === "jpeg" ? "JPEG" : format.toUpperCase()}. Choose PNG instead.`);
        progress?.(100);
        return blob;
    }
    finally {
        canvas.width = 1;
        canvas.height = 1;
    }
}

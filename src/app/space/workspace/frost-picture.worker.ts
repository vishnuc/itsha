const self = globalThis as unknown as DedicatedWorkerGlobalScope;
export type FrostFilter = {
    blur: number;
    saturate: number;
    contrast: number;
    brightness: number;
};
export type FrostLayer = {
    image: string;
    size: string;
    position: string;
    repeat: string;
    blend: string;
    bitmap?: ImageBitmap;
    rect?: number[];
};
export type FrostJob = {
    id?: number;
    width: number;
    height: number;
    dpr: number;
    color: string;
    layers: FrostLayer[];
    filter: FrostFilter;
    forceFallback?: boolean;
};
function cssParts(value: string, spaces = false): string[] {
    const parts: string[] = [];
    let depth = 0, quote = "", start = 0;
    for (let i = 0; i < value.length; i++) {
        const c = value[i];
        if (quote) {
            if (c === "\\")
                i++;
            else if (c === quote)
                quote = "";
        }
        else if (c === '"' || c === "'")
            quote = c;
        else if (c === "(")
            depth++;
        else if (c === ")")
            depth--;
        else if (!depth && (spaces ? /\s/.test(c) : c === ",")) {
            const part = value.slice(start, i).trim();
            if (part)
                parts.push(part);
            start = i + 1;
        }
    }
    const part = value.slice(start).trim();
    if (part)
        parts.push(part);
    return parts;
}
const urlOf = (image: string) => /^url\(["']?(.*?)["']?\)$/.exec(image)?.[1];
const length = (v: string, extent: number) => v.endsWith("%") ? parseFloat(v) * extent / 100 : parseFloat(v);
const position = (v: string, extent: number) => v === "center" ? extent / 2 : /^(left|top)$/.test(v) ? 0 : /^(right|bottom)$/.test(v) ? extent : length(v, extent);
const canvas = (w: number, h: number) => new OffscreenCanvas(w, h);
function context(c: OffscreenCanvas) {
    const x = c.getContext("2d", { colorSpace: "srgb" });
    if (!x)
        throw Error("Frost canvas unavailable");
    return x;
}
function okLab(color: string): number[] | null {
    if (color === "transparent")
        return [0, 0, 0, 0];
    const match = /^(oklab|oklch|color|rgb|rgba)\((.*)\)$/.exec(color);
    if (!match)
        return null;
    const [kind, text] = [match[1], match[2].replace(/,/g, " ").replace(/\s*\/\s*/, " ")];
    const values = cssParts(text, true), linear = (v: number) => Math.sign(v) * (Math.abs(v) <= .04045 ? Math.abs(v) / 12.92 : ((Math.abs(v) + .055) / 1.055) ** 2.4);
    const component = (v: string, scale = 1) => v.endsWith("%") ? parseFloat(v) * scale / 100 : parseFloat(v);
    if (kind === "color" && values.shift() !== "srgb")
        return null;
    if (values.length < 3)
        return null;
    const alpha = values[3] === undefined ? 1 : component(values[3]);
    if (kind === "oklab")
        return [component(values[0]), component(values[1], .4), component(values[2], .4), alpha];
    if (kind === "oklch") {
        const c = component(values[1], .4), h = (values[2] === "none" ? 0 : parseFloat(values[2])) * Math.PI / 180;
        return [component(values[0]), c * Math.cos(h), c * Math.sin(h), alpha];
    }
    const rgb = values.slice(0, 3).map(v => linear(kind === "color" ? component(v) : component(v, 255) / 255));
    const [r, g, b] = rgb, l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s, alpha];
}
function mixStop(gradient: CanvasGradient, at: number, a: string, b: string, t: number, space: string) {
    try {
        gradient.addColorStop(at, `color-mix(in ${space}, ${a} ${(1 - t) * 100}%, ${b})`);
    }
    catch {
        const x = okLab(a), y = okLab(b);
        if (space !== "oklab" || !x || !y || ![...x, ...y].every(Number.isFinite))
            throw Error("Unsupported frost gradient colour");
        const alpha = (1 - t) * x[3] + t * y[3], weight = alpha ? t * y[3] / alpha : t;
        const mixed = x.slice(0, 3).map((v, i) => v * (1 - weight) + y[i] * weight);
        gradient.addColorStop(at, `oklab(${mixed.join(" ")} / ${alpha})`);
    }
}
function stops(gradient: CanvasGradient, values: string[], extent: number, repeating: boolean, interpolation?: string) {
    const entries: {
        color: string;
        at: number;
    }[] = [];
    for (const value of values) {
        const [color, ...positions] = cssParts(value, true);
        if (!positions.length)
            entries.push({ color, at: NaN });
        else
            for (const p of positions)
                entries.push({ color, at: length(p, extent) / extent });
    }
    if (!entries.length)
        throw Error("Empty frost gradient");
    if (!Number.isFinite(entries[0].at))
        entries[0].at = 0;
    if (!Number.isFinite(entries[entries.length - 1].at))
        entries[entries.length - 1].at = 1;
    for (let i = 1; i < entries.length; i++) {
        if (Number.isFinite(entries[i].at)) {
            entries[i].at = Math.max(entries[i - 1].at, entries[i].at);
            continue;
        }
        let end = i + 1;
        while (!Number.isFinite(entries[end].at))
            end++;
        const begin = entries[i - 1].at, finish = Math.max(begin, entries[end].at);
        for (let j = i; j < end; j++)
            entries[j].at = begin + (finish - begin) * (j - i + 1) / (end - i + 1);
    }
    const period = entries[entries.length - 1].at - entries[0].at;
    if (repeating && period > 0) {
        for (let i = 0; i * period <= 1; i++)
            for (const e of entries) {
                const at = e.at + i * period;
                if (at >= 0 && at <= 1)
                    gradient.addColorStop(at, e.color);
            }
    }
    else {
        const space = interpolation || (entries.some(e => /^(color|oklab|oklch|lab|lch)\(/.test(e.color)) ? "oklab" : "srgb");
        for (let i = 0; i < entries.length; i++) {
            const e = entries[i], previous = entries[i - 1];
            if (space !== "srgb" && previous && previous.color !== e.color && e.at > previous.at) {
                for (let j = 1; j < 32; j++) {
                    const t = j / 32, at = previous.at + t * (e.at - previous.at);
                    if (at > 0 && at < 1)
                        mixStop(gradient, at, previous.color, e.color, t, space);
                }
            }
            gradient.addColorStop(Math.min(1, Math.max(0, e.at)), e.color);
        }
    }
}
function gradient(x: OffscreenCanvasRenderingContext2D, image: string, w: number, h: number) {
    const match = /^(repeating-)?(linear|radial)-gradient\((.*)\)$/.exec(image);
    if (!match)
        throw Error("Unsupported frost wallpaper layer");
    const [, repeating, kind, body] = match, parts = cssParts(body);
    const method = /(?:^|\s)in (oklab|srgb(?:-linear)?)(?:$|\s)/.exec(parts[0]);
    if (method) {
        parts[0] = parts[0].replace(method[0], "").trim();
        if (!parts[0])
            parts.shift();
    }
    if (kind === "linear") {
        let angle = 180;
        if (/^[\d.-]+deg$/.test(parts[0]))
            angle = parseFloat(parts.shift()!);
        else if (parts[0].startsWith("to ")) {
            const directions: Record<string, number> = { "to top": 0, "to right": 90, "to bottom": 180, "to left": 270 };
            angle = directions[parts.shift()!];
            if (angle === undefined)
                throw Error("Unsupported frost gradient direction");
        }
        const a = angle * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a);
        const extent = Math.abs(dx * w) + Math.abs(dy * h);
        const g = x.createLinearGradient(w / 2 - dx * extent / 2, h / 2 - dy * extent / 2, w / 2 + dx * extent / 2, h / 2 + dy * extent / 2);
        stops(g, parts, extent, !!repeating, method?.[1]);
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
    }
    else {
        let cx = w / 2, cy = h / 2, rx = w / Math.SQRT2, ry = h / Math.SQRT2;
        if (/^(ellipse|circle|[\d.]+%|at )/.test(parts[0])) {
            const [shape, at] = parts.shift()!.split(/\s+at\s+|^at\s+/);
            if (at) {
                const [a, b] = cssParts(at, true);
                cx = position(a, w);
                cy = position(b, h);
            }
            const radii = cssParts(shape.replace(/^(ellipse|circle)\s*/, ""), true);
            if (radii.length === 2) {
                rx = length(radii[0], w);
                ry = length(radii[1], h);
            }
            else {
                rx = Math.max(cx, w - cx) * Math.SQRT2;
                ry = Math.max(cy, h - cy) * Math.SQRT2;
            }
        }
        x.save();
        x.translate(cx, cy);
        x.scale(1, ry / rx);
        const g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
        stops(g, parts, rx, !!repeating, method?.[1]);
        x.fillStyle = g;
        x.fillRect(-cx, -cy * rx / ry, w, h * rx / ry);
        x.restore();
    }
}
async function drawLayer(x: OffscreenCanvasRenderingContext2D, layer: FrostLayer, w: number, h: number, dpr: number) {
    let bitmap = layer.bitmap;
    const url = urlOf(layer.image);
    try {
        if (!bitmap && url)
            bitmap = await createImageBitmap(await (await fetch(url)).blob());
        if (layer.rect && bitmap) {
            const [l, t, bw, bh] = layer.rect;
            x.drawImage(bitmap, l, t, bw, bh);
            return;
        }
        const [sx, sy = "auto"] = cssParts(layer.size, true);
        let bw = w, bh = h;
        if (bitmap && (sx === "cover" || sx === "contain")) {
            const scale = (sx === "cover" ? Math.max : Math.min)(w / bitmap.width, h / bitmap.height);
            bw = bitmap.width * scale;
            bh = bitmap.height * scale;
        }
        else if (sx !== "cover" && sx !== "contain") {
            bw = sx === "auto" ? bitmap?.width ?? w : length(sx, w);
            bh = sy === "auto" ? bitmap ? bitmap.height * bw / bitmap.width : h : length(sy, h);
            if (bitmap && sx === "auto" && sy !== "auto")
                bw = bitmap.width * bh / bitmap.height;
        }
        if (!(bw > 0 && bh > 0))
            throw Error("Invalid frost layer size");
        const [px, py = "center"] = cssParts(layer.position, true);
        let l = position(px, w - bw), t = position(py, h - bh);
        if (!Number.isFinite(l) || !Number.isFinite(t))
            throw Error("Unsupported frost layer position");
        const [repeatX, repeatY = repeatX] = cssParts(layer.repeat, true);
        const repeatH = repeatX === "repeat" || repeatX === "repeat-x", repeatV = repeatY === "repeat" || repeatX === "repeat-y";
        if (repeatH)
            l = ((l % bw) + bw) % bw - bw;
        if (repeatV)
            t = ((t % bh) + bh) % bh - bh;
        x.globalCompositeOperation = layer.blend === "normal" ? "source-over" : layer.blend as GlobalCompositeOperation;
        if (bitmap) {
            for (let y = t; y < h; y += bh) {
                for (let a = l; a < w; a += bw) {
                    x.drawImage(bitmap, a, y, bw, bh);
                    if (!repeatH)
                        break;
                }
                if (!repeatV)
                    break;
            }
        }
        else {
            const tile = canvas(Math.ceil(bw * dpr), Math.ceil(bh * dpr)), g = context(tile);
            g.scale(tile.width / bw, tile.height / bh);
            gradient(g, layer.image, bw, bh);
            for (let y = t; y < h; y += bh) {
                for (let a = l; a < w; a += bw) {
                    x.drawImage(tile, a, y, bw, bh);
                    if (!repeatH)
                        break;
                }
                if (!repeatV)
                    break;
            }
            tile.width = tile.height = 0;
        }
        x.globalCompositeOperation = "source-over";
    }
    finally {
        bitmap?.close();
    }
}
let nativeFilterSupported: boolean | undefined;
function nativeFilter() {
    if (nativeFilterSupported !== undefined)
        return nativeFilterSupported;
    try {
        const c = canvas(9, 5), x = context(c), source = canvas(3, 3), s = context(source);
        s.fillStyle = "#fff";
        s.fillRect(0, 0, 3, 3);
        if (!("filter" in x))
            return (nativeFilterSupported = false);
        x.filter = "blur(1px) saturate(0) contrast(1) brightness(.5)";
        x.drawImage(source, 3, 1);
        const data = x.getImageData(0, 0, 9, 5).data, center = (2 * 9 + 4) * 4;
        return (nativeFilterSupported = data[center - 8 + 3] > 0 && data[center] >= 124 && data[center] <= 132 && data[center + 8 + 3] > 0);
    }
    catch {
        return (nativeFilterSupported = false);
    }
}
const mirror = (p: number, n: number) => { p = ((p % (2 * n)) + 2 * n) % (2 * n); return p < n ? p : 2 * n - 1 - p; };
const clamp = (n: number) => Math.max(0, Math.min(255, n));
function gaussian(x: OffscreenCanvasRenderingContext2D, w: number, h: number, sigma: number, f: FrostFilter) {
    const image = x.getImageData(0, 0, w, h), data = image.data, n = w * h;
    const channel = new Uint16Array(n);
    const d = Math.max(1, Math.floor(sigma * 3 * Math.sqrt(2 * Math.PI) / 4 + .5));
    const windows = d % 2 ? [[-(d >> 1), d >> 1], [-(d >> 1), d >> 1], [-(d >> 1), d >> 1]] :
        [[-d / 2, d / 2 - 1], [-d / 2 + 1, d / 2], [-d / 2, d / 2]];
    const pad = windows.reduce((sum, [lo, hi]) => sum + Math.max(-lo, hi), 0);
    const scratch = [new Float32Array(Math.max(w, h) + 2 * pad), new Float32Array(Math.max(w, h) + 2 * pad)];
    function pass(horizontal: boolean) {
        const span = horizontal ? w : h, lines = horizontal ? h : w, stride = horizontal ? 1 : w;
        for (let line = 0; line < lines; line++) {
            const base = horizontal ? line * w : line;
            let src = scratch[0], dst = scratch[1], start = 0, end = span + 2 * pad - 1;
            for (let k = 0; k <= end; k++)
                src[k] = channel[base + mirror(k - pad, span) * stride] / 256;
            for (const [lo, hi] of windows) {
                start -= lo;
                end -= hi;
                let sum = 0;
                const inverse = 1 / (hi - lo + 1);
                for (let k = start + lo; k <= start + hi; k++)
                    sum += src[k];
                for (let p = start; p <= end; p++) {
                    dst[p] = sum * inverse;
                    if (p < end)
                        sum += src[p + hi + 1] - src[p + lo];
                }
                [src, dst] = [dst, src];
            }
            for (let p = 0; p < span; p++)
                channel[base + p * stride] = Math.round(clamp(src[pad + p]) * 256);
        }
    }
    for (let c = 0; c < 3; c++) {
        for (let i = 0; i < n; i++)
            channel[i] = data[i * 4 + c] * 256;
        pass(true);
        pass(false);
        for (let i = 0; i < n; i++) {
            const at = i * 4, q = Math.round(channel[i] / 32);
            data[at + c] = q >> 3;
            if (c === 0)
                data[at + 3] = (q & 7);
            else if (c === 1)
                data[at + 3] |= (q & 7) << 3;
            else {
                const b = Math.round(channel[i] / 64);
                data[at + c] = b >> 2;
                data[at + 3] |= (b & 3) << 6;
            }
        }
    }
    for (let i = 0; i < n; i++) {
        const at = i * 4, frac = data[at + 3];
        const r = data[at] + (frac & 7) / 8, g = data[at + 1] + ((frac >> 3) & 7) / 8, b = data[at + 2] + (frac >> 6) / 4;
        const lum = .213 * r + .715 * g + .072 * b;
        for (let c = 0; c < 3; c++) {
            const saturated = clamp(lum + f.saturate * ((c === 0 ? r : c === 1 ? g : b) - lum));
            data[at + c] = clamp(clamp((saturated - 127.5) * f.contrast + 127.5) * f.brightness);
        }
        data[at + 3] = 255;
    }
    x.putImageData(image, 0, 0);
}
async function make(job: FrostJob) {
    const { width, height, dpr, color, layers, filter: f } = job;
    const w = Math.max(1, Math.round(width * dpr)), h = Math.max(1, Math.round(height * dpr));
    const raw = canvas(w, h), x = context(raw);
    x.fillStyle = "#123456";
    x.fillStyle = color;
    if (x.fillStyle === "#123456") {
        x.fillStyle = "#654321";
        x.fillStyle = color;
        if (x.fillStyle === "#654321")
            throw Error("Unsupported frost base colour");
    }
    x.fillRect(0, 0, w, h);
    x.scale(w / width, h / height);
    try {
        for (const layer of layers.slice().reverse())
            await drawLayer(x, layer, width, height, dpr);
        x.resetTransform();
        if (job.forceFallback || !nativeFilter()) {
            gaussian(x, w, h, f.blur * dpr, f);
            return await raw.convertToBlob({ type: "image/png" });
        }
        const p = Math.ceil(f.blur * dpr * 4), padded = canvas(w + 2 * p, h + 2 * p), a = context(padded);
        const output = canvas(w, h), b = context(output);
        try {
            for (let y = -Math.ceil(p / h); y <= Math.ceil(p / h); y++)
                for (let k = -Math.ceil(p / w); k <= Math.ceil(p / w); k++) {
                    a.save();
                    a.translate(p + (k + (k % 2 ? 1 : 0)) * w, p + (y + (y % 2 ? 1 : 0)) * h);
                    a.scale(k % 2 ? -1 : 1, y % 2 ? -1 : 1);
                    a.drawImage(raw, 0, 0);
                    a.restore();
                }
            b.filter = `blur(${f.blur * dpr}px) saturate(${f.saturate}) contrast(${f.contrast}) brightness(${f.brightness})`;
            b.drawImage(padded, -p, -p);
            return await output.convertToBlob({ type: "image/png" });
        }
        finally {
            padded.width = padded.height = output.width = output.height = 0;
        }
    }
    finally {
        raw.width = raw.height = 0;
        for (const layer of layers)
            layer.bitmap?.close();
    }
}
const scope = globalThis as unknown as {
    onmessage: (event: MessageEvent<FrostJob>) => void;
    postMessage: (message: {
        id?: number;
        blob?: Blob;
        error?: boolean;
    }) => void;
};
scope.onmessage = async ({ data }) => {
    try {
        scope.postMessage({ id: data.id, blob: await make(data) });
    }
    catch {
        scope.postMessage({ id: data.id, error: true });
    }
};

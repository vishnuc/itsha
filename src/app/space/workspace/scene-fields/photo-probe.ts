import type { SceneCanvas } from "./runtime.ts";
export type Rgba = [
    number,
    number,
    number,
    number
];
export type ScenePhotoProbe = {
    url: string;
    washTop: Rgba | null;
    washBottom: Rgba | null;
    rect: {
        left: number;
        top: number;
        width: number;
        height: number;
    };
};
let probeContext: CanvasRenderingContext2D | null | undefined;
function resolveColor(token: string): Rgba | null {
    const t = token.trim();
    if (/^transparent$/i.test(t))
        return [0, 0, 0, 0];
    let alpha = 1;
    let opaque = t;
    const slash = t.match(/^([a-z-]+\()(.*)\/\s*([^)]+)\)$/i);
    if (slash) {
        alpha = parseAlpha(slash[3]);
        opaque = `${slash[1]}${slash[2].trim()})`;
    }
    else {
        const legacy = t.match(/^(rgb|hsl)a?\(([^)]*)\)$/i);
        if (legacy) {
            const parts = legacy[2].split(",").map(p => p.trim());
            if (parts.length === 4) {
                alpha = parseAlpha(parts[3]);
                opaque = `${legacy[1]}(${parts.slice(0, 3).join(",")})`;
            }
        }
    }
    const srgb = opaque.match(/^color\(srgb\s+([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)\s*\)$/i);
    if (srgb)
        return [Number(srgb[1]), Number(srgb[2]), Number(srgb[3]), alpha];
    const rgb = opaque.match(/^rgb\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*\)$/i);
    if (rgb)
        return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255, alpha];
    if (probeContext === undefined) {
        const c = document.createElement("canvas");
        c.width = c.height = 1;
        probeContext = c.getContext("2d", { willReadFrequently: true });
    }
    if (!probeContext)
        return null;
    probeContext.clearRect(0, 0, 1, 1);
    probeContext.fillStyle = "#000";
    probeContext.fillStyle = opaque;
    probeContext.fillRect(0, 0, 1, 1);
    const d = probeContext.getImageData(0, 0, 1, 1).data;
    return [d[0] / 255, d[1] / 255, d[2] / 255, alpha];
}
const parseAlpha = (s: string) => {
    const v = s.trim();
    const n = parseFloat(v);
    if (!Number.isFinite(n))
        return 1;
    return Math.min(1, Math.max(0, v.endsWith("%") ? n / 100 : n));
};
function splitTop(s: string): string[] {
    const out: string[] = [];
    let depth = 0, start = 0;
    for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === "(")
            depth++;
        else if (ch === ")")
            depth--;
        else if (ch === "," && depth === 0) {
            out.push(s.slice(start, i));
            start = i + 1;
        }
    }
    out.push(s.slice(start));
    return out.map(p => p.trim());
}
function stopColor(stop: string): string | null {
    const m = stop.match(/^([a-z-]+)\(/i);
    if (m) {
        let depth = 0;
        for (let i = m[1].length; i < stop.length; i++) {
            if (stop[i] === "(")
                depth++;
            else if (stop[i] === ")" && --depth === 0)
                return stop.slice(0, i + 1);
        }
        return null;
    }
    const word = stop.match(/^(#[0-9a-f]+|[a-z]+)/i);
    return word ? word[1] : null;
}
const workerProbes = new WeakMap<SceneCanvas, ScenePhotoProbe | null>();
export function setScenePhotoProbe(canvas: SceneCanvas, probe: ScenePhotoProbe | null) {
    workerProbes.set(canvas, probe);
}
export function probeScenePhoto(canvas: SceneCanvas): ScenePhotoProbe | null {
    if (workerProbes.has(canvas))
        return workerProbes.get(canvas) ?? null;
    if (typeof HTMLCanvasElement === "undefined" || !(canvas instanceof HTMLCanvasElement)) {
        return null;
    }
    let el = canvas.parentElement;
    while (el) {
        const style = getComputedStyle(el);
        const bg = style.backgroundImage;
        if (bg && bg.includes("url(")) {
            const urls = [...bg.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/g)];
            const url = urls.length ? urls[urls.length - 1][2] : "";
            let washTop: Rgba | null = null, washBottom: Rgba | null = null;
            try {
                const at = bg.indexOf("linear-gradient(");
                if (at >= 0) {
                    let depth = 0, end = -1;
                    for (let i = at + 15; i < bg.length; i++) {
                        if (bg[i] === "(")
                            depth++;
                        else if (bg[i] === ")" && --depth === 0) {
                            end = i;
                            break;
                        }
                    }
                    const args = end > 0 ? splitTop(bg.slice(at + 16, end)) : [];
                    const colors = args.map(stopColor).filter((c): c is string => !!c && !/^(to|from|in)$/i.test(c) && !/deg|turn|rad$/i.test(c));
                    if (colors.length >= 2) {
                        washTop = resolveColor(colors[0]);
                        washBottom = resolveColor(colors[colors.length - 1]);
                        if (!washTop || !washBottom)
                            washTop = washBottom = null;
                    }
                }
            }
            catch {
                washTop = washBottom = null;
            }
            const box = el.getBoundingClientRect();
            const own = canvas.getBoundingClientRect();
            const bl = parseFloat(style.borderLeftWidth) || 0, bt = parseFloat(style.borderTopWidth) || 0;
            const br = parseFloat(style.borderRightWidth) || 0, bb = parseFloat(style.borderBottomWidth) || 0;
            return {
                url, washTop, washBottom,
                rect: { left: box.left + bl - own.left, top: box.top + bt - own.top, width: box.width - bl - br, height: box.height - bt - bb },
            };
        }
        el = el.parentElement;
    }
    return null;
}

import { clamp, CURVE_CHANNELS, HUE_BANDS, IDENTITY_CURVE, NEUTRAL_HSL, type Edit } from "./model.ts";
export function curveValue(points: readonly number[], x: number): number {
    const p = IDENTITY_CURVE.map((fallback, i) => clamp(Number.isFinite(points[i]) ? points[i] : fallback, 0, 100));
    const slopes = p.slice(1).map((y, i) => y - p[i]);
    const tangent = (i: number) => i === 0 ? slopes[0] : i === 4 ? slopes[3]
        : slopes[i - 1] * slopes[i] <= 0 ? 0 : 2 * slopes[i - 1] * slopes[i] / (slopes[i - 1] + slopes[i]);
    const at = clamp(x, 0, 1) * 4, i = Math.min(3, Math.floor(at)), t = at - i;
    const y = (2 * t ** 3 - 3 * t ** 2 + 1) * p[i] + (t ** 3 - 2 * t ** 2 + t) * tangent(i)
        + (-2 * t ** 3 + 3 * t ** 2) * p[i + 1] + (t ** 3 - t ** 2) * tangent(i + 1);
    return clamp(y, Math.min(p[i], p[i + 1]), Math.max(p[i], p[i + 1])) / 100;
}
export function curveTables(edit: Edit): Float32Array[] | null {
    if (!CURVE_CHANNELS.some(channel => edit.curves?.[channel]?.some((v, i) => v !== IDENTITY_CURVE[i])))
        return null;
    const tables = CURVE_CHANNELS.map(channel => Float32Array.from({ length: 256 }, (_, i) => curveValue(edit.curves?.[channel] ?? IDENTITY_CURVE, i / 255) * 255));
    const sample = (table: Float32Array, value: number) => { const i = Math.floor(value), t = value - i; return table[i] * (1 - t) + table[Math.min(255, i + 1)] * t; };
    return tables.slice(1).map(table => Float32Array.from(tables[0], value => sample(table, value)));
}
const CENTERS = [0, 30, 60, 120, 180, 240, 270, 300];
export function hueTable(edit: Edit): Float32Array | null {
    if (!HUE_BANDS.some(band => Object.values(edit.hsl?.[band] ?? NEUTRAL_HSL).some(Boolean)))
        return null;
    const table = new Float32Array(360 * 3);
    for (let h = 0; h < 360; h++) {
        let i = CENTERS.length - 1;
        while (CENTERS[i] > h)
            i--;
        const next = (i + 1) % CENTERS.length, span = (CENTERS[next] || 360) - CENTERS[i];
        const t = (h - CENTERS[i]) / span, blend = t * t * (3 - 2 * t);
        const a = edit.hsl?.[HUE_BANDS[i]] ?? NEUTRAL_HSL, b = edit.hsl?.[HUE_BANDS[next]] ?? NEUTRAL_HSL;
        (["hue", "saturation", "luminance"] as const).forEach((key, c) => { table[h * 3 + c] = a[key] * (1 - blend) + b[key] * blend; });
    }
    return table;
}
export function applyHsl(r: number, g: number, b: number, table: Float32Array): [
    number,
    number,
    number
] {
    const originalR = r, originalG = g, originalB = b;
    r = clamp(r / 255, 0, 1);
    g = clamp(g / 255, 0, 1);
    b = clamp(b / 255, 0, 1);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
    if (delta < .00001)
        return [originalR, originalG, originalB];
    let h = (max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4) * 60;
    h = (h + 360) % 360;
    let l = (max + min) / 2, s = delta / (1 - Math.abs(2 * l - 1));
    const at = Math.floor(h), next = (at + 1) % 360, t = h - at;
    const amount = (c: number) => table[at * 3 + c] * (1 - t) + table[next * 3 + c] * t;
    const hue = amount(0), saturation = amount(1), luminance = amount(2);
    if (!hue && !saturation && !luminance)
        return [originalR, originalG, originalB];
    h = (h + hue * clamp(s * 4, 0, 1) + 360) % 360;
    l = clamp(l + luminance / 200 * s, 0, 1);
    s = clamp(s * (1 + saturation / 100), 0, 1);
    const chroma = (1 - Math.abs(2 * l - 1)) * s, x = chroma * (1 - Math.abs(h / 60 % 2 - 1)), m = l - chroma / 2;
    const rgb = h < 60 ? [chroma, x, 0] : h < 120 ? [x, chroma, 0] : h < 180 ? [0, chroma, x]
        : h < 240 ? [0, x, chroma] : h < 300 ? [x, 0, chroma] : [chroma, 0, x];
    return [(rgb[0] + m) * 255, (rgb[1] + m) * 255, (rgb[2] + m) * 255];
}

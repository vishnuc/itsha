export type Rect = {
    x: number;
    y: number;
    width: number;
    height: number;
};
export type Geometry = {
    type: "crop";
    rect: Rect;
} | {
    type: "rotate";
    direction: -1 | 1;
} | {
    type: "flip";
    axis: "horizontal" | "vertical";
} | {
    type: "straighten";
    angle: number;
};
export const ADJUSTMENTS = [
    { key: "brightness", label: "Brightness", min: -100, max: 100, step: 1 },
    { key: "contrast", label: "Contrast", min: -100, max: 100, step: 1 },
    { key: "saturation", label: "Saturation", min: -100, max: 100, step: 1 },
    { key: "warmth", label: "Warmth", min: -100, max: 100, step: 1 },
    { key: "tint", label: "Tint", min: -100, max: 100, step: 1 },
    { key: "exposure", label: "Exposure", min: -3, max: 3, step: 0.1 },
    { key: "highlights", label: "Highlights", min: -100, max: 100, step: 1 },
    { key: "shadows", label: "Shadows", min: -100, max: 100, step: 1 },
    { key: "vignette", label: "Vignette", min: 0, max: 100, step: 1 },
    { key: "sharpen", label: "Sharpen", min: 0, max: 100, step: 1 }
] as const;
export type Adjustment = (typeof ADJUSTMENTS)[number]["key"];
export type Adjustments = Record<Adjustment, number>;
export const FILTERS = ["None", "Vivid", "Warm", "Cool", "Mono", "Noir", "Sepia", "Fade", "Film", "Matte"] as const;
export type Filter = (typeof FILTERS)[number];
export const CURVE_CHANNELS = ["Master", "Red", "Green", "Blue"] as const;
export type CurveChannel = (typeof CURVE_CHANNELS)[number];
export const IDENTITY_CURVE = [0, 25, 50, 75, 100] as const;
export const HUE_BANDS = ["Red", "Orange", "Yellow", "Green", "Aqua", "Blue", "Purple", "Magenta"] as const;
export type HueBand = (typeof HUE_BANDS)[number];
export type HslAdjustment = {
    hue: number;
    saturation: number;
    luminance: number;
};
export const NEUTRAL_HSL: HslAdjustment = { hue: 0, saturation: 0, luminance: 0 };
export type Edit = {
    geometry: Geometry[];
    adjustments: Adjustments;
    filter: Filter;
    intensity: number;
    scaleX: number;
    scaleY: number;
    curves?: Partial<Record<CurveChannel, number[]>>;
    hsl?: Partial<Record<HueBand, HslAdjustment>>;
};
export const freshEdit = (): Edit => ({ geometry: [], adjustments: { brightness: 0, contrast: 0, saturation: 0, warmth: 0, tint: 0, exposure: 0, highlights: 0, shadows: 0, vignette: 0, sharpen: 0 }, filter: "None", intensity: 100, scaleX: 1, scaleY: 1 });
export const FULL_RECT: Rect = { x: 0, y: 0, width: 1, height: 1 };
export const MAX_PIXELS = 50000000;
export const MAX_EDGE = 16384;
export type Format = "jpeg" | "png" | "webp";
export const mimeOf = (format: Format) => `image/${format}`;
export const extensionOf = (format: Format) => format === "jpeg" ? "jpg" : format;
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
type Matrix = [
    number,
    number,
    number,
    number,
    number,
    number
];
const multiply = (a: Matrix, b: Matrix): Matrix => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
export function geometryOf(width: number, height: number, operations: Geometry[]) {
    let matrix: Matrix = [1, 0, 0, 1, 0, 0];
    for (const op of operations) {
        let next: Matrix;
        if (op.type === "crop") {
            next = [1, 0, 0, 1, -op.rect.x * width, -op.rect.y * height];
            width *= op.rect.width;
            height *= op.rect.height;
        }
        else if (op.type === "rotate") {
            next = op.direction === 1 ? [0, 1, -1, 0, height, 0] : [0, -1, 1, 0, 0, width];
            [width, height] = [height, width];
        }
        else if (op.type === "flip") {
            next = op.axis === "horizontal" ? [-1, 0, 0, 1, width, 0] : [1, 0, 0, -1, 0, height];
        }
        else {
            const angle = op.angle * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
            const fit = Math.min(width / (width * Math.abs(c) + height * Math.abs(s)), height / (width * Math.abs(s) + height * Math.abs(c)));
            const w = width * fit, h = height * fit;
            next = [c, s, -s, c, w / 2 - c * width / 2 + s * height / 2, h / 2 - s * width / 2 - c * height / 2];
            width = w;
            height = h;
        }
        matrix = multiply(next, matrix);
    }
    return { width: Math.max(1, width), height: Math.max(1, height), matrix };
}
export function outputSize(width: number, height: number, edit: Edit) {
    const base = geometryOf(width, height, edit.geometry);
    return { width: Math.max(1, Math.round(base.width * edit.scaleX)), height: Math.max(1, Math.round(base.height * edit.scaleY)) };
}
export function sizeProblem(width: number, height: number) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1)
        return "Enter a positive size in whole pixels.";
    if (width > MAX_EDGE || height > MAX_EDGE)
        return "Use a size of 16,384 px or less on each side.";
    if (width * height > MAX_PIXELS)
        return "Use an output size of 50 megapixels or less.";
    return "";
}
export function withGeometry(edit: Edit, operation: Geometry): Edit {
    const geometry = [...edit.geometry];
    if (operation.type === "straighten" && geometry.at(-1)?.type === "straighten")
        geometry.pop();
    if (operation.type !== "straighten" || operation.angle !== 0)
        geometry.push(operation);
    return { ...edit, geometry, ...(operation.type === "rotate" ? { scaleX: edit.scaleY, scaleY: edit.scaleX } : {}) };
}

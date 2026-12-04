import { sceneCanvas, sceneContext, type SceneContext } from "./runtime.ts";
export { clamp01, lerp, seededRandom, smoothstep, type LiveScene } from "./runtime.ts";
export const PHOTO_W = 1774;
export const PHOTO_H = 887;
export type PhotoFrame = {
    scale: number;
    left: number;
    top: number;
    width: number;
    height: number;
    x(u: number): number;
    y(v: number): number;
    u(x: number): number;
    v(y: number): number;
};
export function photoFrame(width: number, height: number): PhotoFrame {
    const scale = Math.max(width / PHOTO_W, height / PHOTO_H);
    const w = PHOTO_W * scale, h = PHOTO_H * scale;
    const left = (width - w) / 2, top = (height - h) / 2;
    return {
        scale, left, top, width: w, height: h,
        x: u => left + u * w, y: v => top + v * h,
        u: x => (x - left) / w, v: y => (y - top) / h,
    };
}
export function spriteCanvas(width: number, height: number, dpr: number) {
    const canvas = sceneCanvas();
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const context = sceneContext(canvas);
    if (!context) {
        canvas.width = canvas.height = 0;
        throw new Error("Wallpaper sprite context unavailable");
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { canvas, context };
}
export function glowSprite(radius: number, rgb: readonly [
    number,
    number,
    number
], dpr: number, core = 0.12) {
    const size = radius * 2;
    const { canvas, context } = spriteCanvas(size, size, dpr);
    if (!context)
        return canvas;
    const [r, g, b] = rgb;
    const gradient = context.createRadialGradient(radius, radius, 0, radius, radius, radius);
    gradient.addColorStop(0, `rgba(${r},${g},${b},1)`);
    gradient.addColorStop(core, `rgba(${r},${g},${b},0.85)`);
    gradient.addColorStop(Math.min(0.95, core + 0.25), `rgba(${r},${g},${b},0.28)`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    return canvas;
}
export function drawTurned(context: SceneContext, sprite: CanvasImageSource, x: number, y: number, w: number, h: number, angle: number, alpha: number, dpr: number, reset = true) {
    if (alpha <= 0.003)
        return;
    const c = Math.cos(angle), s = Math.sin(angle);
    context.globalAlpha = Math.min(1, alpha);
    context.setTransform(c * dpr, s * dpr, -s * dpr, c * dpr, x * dpr, y * dpr);
    context.drawImage(sprite, -w / 2, -h / 2, w, h);
    if (reset) {
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.globalAlpha = 1;
    }
}
export function clearFrame(context: SceneContext, dpr: number) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.globalCompositeOperation = "source-over";
    context.globalAlpha = 1;
}
export function makeWind(random: () => number, base: number, swell: number) {
    let gustStart = -1, gustLength = 0, gustStrength = 0, nextGust = 8 + random() * 10;
    return {
        at(seconds: number) {
            if (gustStart < 0 && seconds >= nextGust) {
                gustStart = seconds;
                gustLength = 6 + random() * 6;
                gustStrength = swell * (0.5 + random() * 0.5);
            }
            let gust = 0;
            if (gustStart >= 0) {
                const p = (seconds - gustStart) / gustLength;
                if (p >= 1) {
                    gustStart = -1;
                    nextGust = seconds + 14 + random() * 20;
                }
                else
                    gust = gustStrength * Math.sin(p * Math.PI) ** 2;
            }
            return base * (1 + 0.45 * Math.sin(seconds * 0.05 + 0.4) + 0.2 * Math.sin(seconds * 0.023 + 2)) + gust * Math.sign(base || 1);
        },
    };
}
export const edgeFade = (x: number, y: number, width: number, height: number, margin = 24) => Math.max(0, Math.min(1, x / margin, (width - x) / margin, y / margin, (height - y) / margin));
export const mixRgb = (a: readonly [
    number,
    number,
    number
], b: readonly [
    number,
    number,
    number
], t: number): [
    number,
    number,
    number
] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function makeNoise(random: () => number, knots = 97) {
    const table = new Float32Array(knots);
    for (let i = 0; i < knots; i++)
        table[i] = random() * 2 - 1;
    return (t: number) => {
        const i = Math.floor(t), f = t - i;
        const a = table[((i % knots) + knots) % knots], b = table[(((i + 1) % knots) + knots) % knots];
        return a + (b - a) * f * f * (3 - 2 * f);
    };
}
export function bokehSprite(radius: number, rgb: readonly [
    number,
    number,
    number
], dpr: number, rim = 0.2) {
    const size = radius * 2;
    const { canvas, context } = spriteCanvas(size, size, dpr);
    if (!context)
        return canvas;
    const [r, g, b] = rgb;
    const gradient = context.createRadialGradient(radius, radius, 0, radius, radius, radius);
    gradient.addColorStop(0, `rgba(${r},${g},${b},0.62)`);
    gradient.addColorStop(0.7, `rgba(${r},${g},${b},0.66)`);
    gradient.addColorStop(0.86, `rgba(${r},${g},${b},${0.66 + rim})`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    return canvas;
}
export function glintSprite(radius: number, rgb: readonly [
    number,
    number,
    number
], dpr: number, aspect = 4) {
    const w = radius * 2 * aspect, h = radius * 2;
    const { canvas, context } = spriteCanvas(w, h, dpr);
    if (!context)
        return canvas;
    const [r, g, b] = rgb;
    context.setTransform(dpr * aspect, 0, 0, dpr, 0, 0);
    const gradient = context.createRadialGradient(radius, radius, 0, radius, radius, radius);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.12, `rgba(${r},${g},${b},0.9)`);
    gradient.addColorStop(0.4, `rgba(${r},${g},${b},0.22)`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, radius * 2, radius * 2);
    return canvas;
}
export function drawBlurred(context: SceneContext, sprite: CanvasImageSource, x: number, y: number, w: number, h: number, angle: number, vx: number, vy: number, fps: number, alpha: number, dpr: number, reset = true) {
    if (alpha <= 0.003)
        return;
    const speed = Math.hypot(vx, vy);
    const size = Math.max(1, Math.max(w, h));
    const k = speed > 0 ? (speed * 0.5 / fps) / size : 0;
    const ux = speed > 0 ? vx / speed : 0, uy = speed > 0 ? vy / speed : 1;
    const sxx = 1 + k * ux * ux, sxy = k * ux * uy, syy = 1 + k * uy * uy;
    const c = Math.cos(angle), s = Math.sin(angle);
    context.globalAlpha = Math.min(1, alpha / Math.sqrt(1 + k));
    context.setTransform((sxx * c + sxy * s) * dpr, (sxy * c + syy * s) * dpr, (-sxx * s + sxy * c) * dpr, (-sxy * s + syy * c) * dpr, x * dpr, y * dpr);
    context.drawImage(sprite, -w / 2, -h / 2, w, h);
    if (reset) {
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.globalAlpha = 1;
    }
}
export function scenePhotoUrl(id: string, dark: boolean): string {
    const override = (globalThis as {
        __scenePhoto?: (id: string, dark: boolean) => string;
    }).__scenePhoto;
    return override ? override(id, dark) : `/media/space/wall-${id}${dark ? "" : "-light"}.webp`;
}
export { loadSceneImage as loadImage } from "./runtime.ts";

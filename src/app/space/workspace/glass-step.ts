import { SCENE_WALLPAPERS } from "./appearance-state.ts";
import { GLASS_VAR_KEYS, glassTableVars } from "./glass-table.ts";
export { GLASS_VAR_KEYS };
export type GlassBackdrop = "bright" | "mid" | "dark" | "droplets" | "rain" | "snow" | "galaxy" | "scene" | `fm-${string}`;
export type WallTone = "light" | "mid" | "dark";
export const glassStep = (opacity: number): number => {
    const t = 100 - opacity;
    return t <= 0 ? 0 : Math.min(9, Math.ceil(t / 10));
};
const WALL_BACKDROP: Partial<Record<string, GlassBackdrop>> = { galaxy: "galaxy", rain: "rain", droplets: "droplets", snow: "snow" };
for (const id of SCENE_WALLPAPERS)
    WALL_BACKDROP[id] = "scene";
const MEASURED_SCENES = new Set<string>(["fm-study", "fm-focus", "fm-work", "fm-workout", "fm-meditate", "fm-moonlight", "fm-rings", "fm-code"]);
export function glassBackdrop(wall: string, mode: string, tone?: WallTone): GlassBackdrop {
    const known = WALL_BACKDROP[wall];
    if (known)
        return known;
    if (wall === "custom")
        return tone === "light" ? "bright" : tone === "dark" ? "dark" : "mid";
    if (wall.startsWith("fm-"))
        return MEASURED_SCENES.has(wall) ? wall as GlassBackdrop : "scene";
    return mode === "dark" ? "dark" : "bright";
}
export const glassAttrs = (opacity: number, wall: string, mode: string, tone?: WallTone) => ({
    "data-glass-step": String(glassStep(opacity)),
    "data-glass-backdrop": glassBackdrop(wall, mode, tone),
});
export const glassVars = (opacity: number, backdrop: string, mode: string): Record<string, string> => glassTableVars(glassStep(opacity), backdrop, mode === "dark");
const tones = new Map<string, WallTone>();
export function wallToneOf(src: string): Promise<WallTone> {
    const hit = tones.get(src);
    if (hit)
        return Promise.resolve(hit);
    return new Promise((resolve) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
            let tone: WallTone = "mid";
            try {
                const c = document.createElement("canvas");
                c.width = 24;
                c.height = 16;
                const x = c.getContext("2d", { willReadFrequently: true });
                if (x) {
                    x.drawImage(img, 0, 0, 24, 16);
                    const d = x.getImageData(0, 0, 24, 16).data;
                    const lin = (v: number) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
                    const ys: number[] = [];
                    for (let i = 0; i < d.length; i += 4)
                        ys.push(.2126 * lin(d[i]) + .7152 * lin(d[i + 1]) + .0722 * lin(d[i + 2]));
                    ys.sort((a, b) => a - b);
                    const lo = ys[Math.floor(ys.length * .1)], hi = ys[Math.floor(ys.length * .9)];
                    tone = lo > .3 ? "light" : hi < .2 ? "dark" : "mid";
                }
            }
            catch { }
            tones.set(src, tone);
            resolve(tone);
        };
        img.onerror = () => resolve("mid");
        img.src = src;
    });
}

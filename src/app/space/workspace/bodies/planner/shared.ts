import type { CSSProperties } from "react";
import { TOOL_HUES, hueHex } from "../../tool-palette.ts";
import type { Item } from "../../items.ts";
export const FULL_DAY: Record<string, string> = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };
export const dayMonth = (d: Date) => d.toLocaleDateString([], { day: "numeric", month: "short" });
export const hueStyle = (hex: string | null | undefined): CSSProperties | undefined => (hex ? ({ ["--pn-hue" as string]: hex }) : undefined);
const pad = (n: number) => String(n).padStart(2, "0");
export const minOf = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
export const hmOf = (mins: number) => { const t = ((Math.round(mins) % 1440) + 1440) % 1440; return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };
export const clock = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); const d = new Date(2000, 0, 1, h, m); return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
export const lengthOf = (mins: number) => (mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h${mins % 60 ? ` ${mins % 60} min` : ""}`);
export const spanOf = (it: Item) => (it.time ? `${clock(it.time)}${it.mins ? `–${clock(hmOf(minOf(it.time) + it.mins))}` : ""}` : null);
export const isNow = (it: Item, nowMin: number) => !!it.time && nowMin >= minOf(it.time) && nowMin < minOf(it.time) + (it.mins ?? 30);
export function hueForName(name: string) {
    let h = 0;
    for (const ch of name.trim().toLowerCase())
        h = (h * 31 + ch.codePointAt(0)!) >>> 0;
    return TOOL_HUES[h % TOOL_HUES.length].hex;
}
export const lineHue = (it: Item) => hueHex(it.colour) ?? hueForName(it.text);
function luminance(hex: string, shade = 1) {
    const n = parseInt(hex.slice(1), 16), ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
        const c = (v * shade) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export function inkOn(hex: string, shade = 0.82) {
    const l = luminance(hex, shade);
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? "#ffffff" : "#15151c";
}

import { COLORS, LIGHT, isGeo, isInk, style, type ColorToken, type El } from "./doc.ts";
export const isToken = (c: string): c is ColorToken => (COLORS as readonly string[]).includes(c);
export const STICKY: Record<ColorToken, string> = { ink: "#2d3136", gray: "#e6e8eb", red: "#ffcdcd", orange: "#ffd9b3", yellow: "#fff0a0", green: "#cdefd7", teal: "#c7eeec", blue: "#cfe2ff", violet: "#e2d6ff", pink: "#ffd3e8" };
export const HIGHLIGHT: Record<ColorToken, string> = { ink: "#7a8591", gray: "#b3bbc4", red: "#ff6b6b", orange: "#ffa048", yellow: "#ffd60a", green: "#34d399", teal: "#2dd4bf", blue: "#4db3ff", violet: "#b18cff", pink: "#ff72b6" };
export type Paint = {
    stroke: string;
    fill: string;
    text: string;
};
export function paint(e: El, resolve = false): Paint {
    const st = style(e), c = st.color, token = isToken(c);
    const s = isGeo(e) && (st.fill === "hachure" || st.fill === "cross") ? { ...st, fill: "soft" as const } : st;
    const ink = resolve ? "#1f2328" : "var(--cv-text)", onSolid = resolve ? "#1f2328" : "var(--cv-on-solid)";
    if (e.kind === "section")
        return sectionPaint(e, resolve);
    if (e.kind === "sticky") {
        const fill = token ? (resolve ? STICKY[c] : `var(--cv-sticky-${c})`) : c;
        return { stroke: "none", fill, text: token && c === "ink" ? "#f3f4f6" : "#1f2328" };
    }
    if (isInk(e)) {
        const col = e.kind === "highlighter" ? (token ? (resolve ? HIGHLIGHT[c] : `var(--cv-hl-${c})`) : c) : token ? (resolve ? LIGHT[c].stroke : `var(--cv-${c})`) : c;
        return { stroke: col, fill: col, text: ink };
    }
    if (e.kind === "text")
        return { stroke: "none", fill: "none", text: token ? (c === "ink" ? ink : resolve ? LIGHT[c].stroke : `var(--cv-${c})`) : c };
    if (!token) {
        const fill = s.fill === "none" ? "none" : s.fill === "soft" ? (resolve ? `${c}24` : `color-mix(in srgb, ${c} 16%, var(--cv-paper))`) : c;
        return { stroke: c, fill, text: s.fill === "solid" ? onSolid : ink };
    }
    if (resolve)
        return { stroke: LIGHT[c].stroke, fill: s.fill === "none" ? "none" : s.fill === "soft" ? LIGHT[c].soft : LIGHT[c].solid, text: "#1f2328" };
    return { stroke: `var(--cv-${c})`, fill: s.fill === "none" ? "none" : s.fill === "soft" ? `var(--cv-${c}-soft)` : `var(--cv-${c}-solid)`, text: s.fill === "solid" ? onSolid : ink };
}
export const swatch = (c: string, kind: "shape" | "sticky" | "ink" | "highlight" = "shape") => !isToken(c) ? c : kind === "sticky" ? `var(--cv-sticky-${c})` : kind === "highlight" ? `var(--cv-hl-${c})` : `var(--cv-${c})`;
export function sectionPaint(e: El, resolve = false): Paint {
    const c = style(e).color, stroke = isToken(c) ? resolve ? LIGHT[c].stroke : `var(--cv-${c})` : c;
    const tint = isToken(c) ? LIGHT[c].solid : c;
    return { stroke, fill: resolve ? `${tint}14` : `color-mix(in srgb, ${isToken(c) ? `var(--cv-${c}-solid)` : c} 8%, transparent)`, text: stroke };
}

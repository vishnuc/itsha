import { readableColor } from "./color-contrast.ts";
export const TOOL_HUES = [
    { id: "sky", name: "Blue", hex: "#2f8fe0" },
    { id: "mint", name: "Green", hex: "#22b07d" },
    { id: "amber", name: "Yellow", hex: "#f5a623" },
    { id: "rose", name: "Red", hex: "#e8455f" },
    { id: "violet", name: "Purple", hex: "#8b5cf6" },
    { id: "teal", name: "Teal", hex: "#14b8a6" },
    { id: "orange", name: "Orange", hex: "#f97316" },
    { id: "pink", name: "Pink", hex: "#ec4899" }
] as const;
export type HueId = (typeof TOOL_HUES)[number]["id"];
export const isHue = (v: unknown): v is HueId => TOOL_HUES.some((h) => h.id === v);
export const hueAt = (i: number) => TOOL_HUES[((i % TOOL_HUES.length) + TOOL_HUES.length) % TOOL_HUES.length];
export const hueHex = (id: unknown) => TOOL_HUES.find((h) => h.id === id)?.hex ?? null;
export function splitEmoji(tag: string): {
    icon: string | null;
    label: string;
} {
    const m = tag.match(/^(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)\s*(.*)$/u);
    return m && m[2] ? { icon: m[1], label: m[2] } : { icon: null, label: tag };
}
export const toolColor = (hex: string) => readableColor(hex, 'var(--ws-card-seen)', 3.8);

export const THEMES = ["light", "dark", "ocean", "sand", "mono"] as const;
export const SLIDE_FONTS = [{ value: "auto", label: "Theme default", heading: "Arial", body: "Arial" }, { value: "modern", label: "Modern · Arial", heading: "Arial", body: "Arial" }, { value: "editorial", label: "Editorial · Georgia + Arial", heading: "Georgia", body: "Arial" }, { value: "classic", label: "Classic · Georgia", heading: "Georgia", body: "Georgia" }, { value: "technical", label: "Technical · Courier + Arial", heading: "Courier New", body: "Arial" }] as const;
export const LAYOUTS = ["title", "bullets", "two", "quote", "image", "section", "blank"] as const;
export type Slide = {
    id: string;
    layout: typeof LAYOUTS[number];
    title: string;
    subtitle: string;
    bullets: string[];
    body: string;
    image: string;
    notes: string;
};
export type SlidesDoc = {
    v: 1;
    title: string;
    theme: typeof THEMES[number];
    font: typeof SLIDE_FONTS[number]["value"];
    ratio: "16:9" | "4:3";
    slides: Slide[];
};
export const NOTES = "Local_733866a5696a";
const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown, cap: number, fallback = "") => typeof value === "string" ? value.slice(0, cap).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "") : fallback;
const choice = <T extends string>(value: unknown, options: readonly T[], fallback: T): T => options.includes(value as T) ? value as T : fallback;
export function slideImage(value: unknown): string {
    if (typeof value !== "string" || value.length > 409624)
        return "";
    const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match || match[2].length % 4)
        return "";
    const bytes = match[2].length / 4 * 3 - (match[2].endsWith("==") ? 2 : match[2].endsWith("=") ? 1 : 0);
    return bytes <= 300 * 1024 && (match[1] === "png" ? match[2].startsWith("iVBORw0KGgo") : match[2].startsWith("/9j/")) ? value : "";
}
export function readSlides(raw: unknown): SlidesDoc {
    const value = record(raw), used = new Set<string>();
    const slides = (Array.isArray(value.slides) ? value.slides : [{ layout: "title", title: "Presentation", subtitle: "Add your subtitle" }]).slice(0, 40).map((raw, index): Slide => {
        const s = record(raw), proposed = text(s.id, 48);
        let id = /^[a-zA-Z0-9_-]{1,48}$/.test(proposed) ? proposed : `slide-${index + 1}`;
        for (let n = index + 1; used.has(id); n++)
            id = `slide-${n}`;
        used.add(id);
        return { id, layout: choice(s.layout, LAYOUTS, "bullets"), title: text(s.title, 160), subtitle: text(s.subtitle, 300), bullets: (Array.isArray(s.bullets) ? s.bullets : []).slice(0, 8).map(b => text(b, 400)), body: text(s.body, 2400), image: slideImage(s.image), notes: text(s.notes, 2000) };
    });
    return { v: 1, title: text(value.title, 80, "Presentation").trim() || "Presentation", theme: choice(value.theme, THEMES, "light"), font: choice(value.font, SLIDE_FONTS.map(f => f.value), "auto"), ratio: choice(value.ratio, ["16:9", "4:3"] as const, "16:9"), slides };
}

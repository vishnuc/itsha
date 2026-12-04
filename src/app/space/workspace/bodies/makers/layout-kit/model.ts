export const record = (raw: unknown): Record<string, unknown> => raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
export const text = (raw: unknown, max: number, fallback = "") => typeof raw === "string" ? raw.slice(0, max).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "") : fallback;
export const choice = <T extends string>(raw: unknown, values: readonly T[], fallback: T): T => values.includes(raw as T) ? raw as T : fallback;
export const integer = (raw: unknown, min: number, max: number, fallback: number) => typeof raw === "number" && Number.isFinite(raw) ? Math.min(max, Math.max(min, Math.round(raw))) : fallback;
export function isoDate(raw: unknown): string {
    if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw))
        return "";
    const date = new Date(`${raw}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === raw ? raw : "";
}
export function ids() {
    const used = new Set<string>();
    return (raw: unknown, index: number) => {
        const candidate = text(raw, 48);
        let id = /^[\w-]{1,48}$/.test(candidate) && !Object.hasOwn(Object.prototype, candidate) && candidate !== "prototype" ? candidate : `item-${index}`;
        for (let n = index; used.has(id); n++)
            id = `item-${n}`;
        used.add(id);
        return id;
    };
}
export const PALETTES = [
    { value: "ink", label: "Ink", paper: "#FFFFFF", ink: "#17212B", accent: "#244B73", wash: "#EAF0F6" },
    { value: "forest", label: "Forest", paper: "#F7FAF6", ink: "#18362B", accent: "#25654E", wash: "#DFECE3" },
    { value: "clay", label: "Clay", paper: "#FFF9F2", ink: "#422B24", accent: "#9F3F27", wash: "#F5E2D6" },
    { value: "plum", label: "Plum", paper: "#FBF8FE", ink: "#34223F", accent: "#70448C", wash: "#EBE0F2" },
    { value: "midnight", label: "Midnight", paper: "#142333", ink: "#FFFFFF", accent: "#9AD9EA", wash: "#253C50" }
] as const;
export const FONTS = [
    { value: "modern", label: "Modern · system sans", heading: "system-ui, sans-serif", body: "system-ui, sans-serif" },
    { value: "editorial", label: "Editorial · Georgia and sans", heading: "Georgia, serif", body: "system-ui, sans-serif" },
    { value: "classic", label: "Classic · Georgia", heading: "Georgia, serif", body: "Georgia, serif" },
    { value: "technical", label: "Technical · monospace and sans", heading: "ui-monospace, monospace", body: "system-ui, sans-serif" }
] as const;
export type Palette = typeof PALETTES[number]["value"];
export type FontPair = typeof FONTS[number]["value"];
export const TEMPLATES = ["event", "sale", "announcement", "lostfound", "menu", "class"] as const;
export const TEMPLATE_OPTIONS = TEMPLATES.map(value => ({ value, label: ({ event: "Event", sale: "Sale", announcement: "Announcement", lostfound: "Lost and found", menu: "Menu", class: "Class" })[value] }));
export const BLOCK_OPTIONS = ["headline", "subhead", "body", "details", "price", "contact", "qr", "image"] as const;
export const BLOCK_LABELS = { headline: "Headline", subhead: "Subhead", body: "Body", details: "Date, time and place", price: "Price", contact: "Contact", qr: "QR code", image: "Image" };
export type LayoutBlock = {
    id: string;
    type: typeof BLOCK_OPTIONS[number];
    text: string;
    date: string;
    time: string;
    place: string;
};
export type LayoutDoc = {
    v: 1;
    title: string;
    template: typeof TEMPLATES[number];
    size: "a5" | "a4" | "a3" | "letter" | "tabloid";
    palette: Palette;
    font: FontPair;
    blocks: LayoutBlock[];
    alignment: "auto" | "left" | "center" | "right";
    spacing: number;
};
export const blockCap = (type: LayoutBlock["type"]) => ({ headline: 160, subhead: 240, body: 2400, details: 0, price: 100, contact: 320, qr: 700, image: 120 })[type];
export const emptyBlock = (type: LayoutBlock["type"], id: string): LayoutBlock => ({ id, type, text: "", date: "", time: "", place: "" });
export function templateBlocks(template: LayoutDoc["template"]): LayoutBlock[] {
    const content = {
        event: ["Gather together", "A day worth sharing", "Join us for good company, new connections and something to remember."],
        sale: ["Something special", "Your next great find", "Discover our latest collection. Add your offer, dates and terms here."],
        announcement: ["A new chapter", "Here is what is happening", "Share your news and the details people need to know."],
        lostfound: ["Lost and found", "Can you help?", "Describe the item, where it was last seen and how to get in touch. Avoid sharing private details."],
        menu: ["At the table", "Made with care", "Seasonal bowl — 12\nGarden sandwich — 10\nSoup of the day — 8\nFresh lemonade — 4"],
        class: ["Learn something new", "Make room for curiosity", "Describe your class, who it is for and what participants will take away."],
    }[template];
    return [...content.map((value, index) => ({ ...emptyBlock((["headline", "subhead", "body"] as const)[index], `text-${index}`), text: value })), emptyBlock("details", "details"), { ...emptyBlock("contact", "contact"), text: "Add your contact details" }];
}
export function readLayout(raw: unknown, kind: "poster" | "flyer"): LayoutDoc {
    const o = record(raw), template = choice(o.template, TEMPLATES, "event"), id = ids();
    return { v: 1, title: text(o.title, 80, kind === "poster" ? "Poster" : "Flyer"), template,
        size: choice(o.size, kind === "flyer" ? ["a5", "a4", "a3", "letter", "tabloid"] as const : ["a4", "a3", "letter", "tabloid"] as const, kind === "flyer" ? "a5" : "a4"),
        alignment: choice(o.alignment, ["auto", "left", "center", "right"] as const, "auto"), spacing: integer(o.spacing, 8, 48, 24),
        palette: choice(o.palette, PALETTES.map(p => p.value), "ink"), font: choice(o.font, FONTS.map(f => f.value), "modern"),
        blocks: (Array.isArray(o.blocks) ? o.blocks : templateBlocks(template)).slice(0, 12).map((raw, i) => {
            const b = record(raw), type = choice(b.type, BLOCK_OPTIONS, "body");
            return { id: id(b.id, i), type, text: text(b.text, blockCap(type)), date: isoDate(b.date), time: typeof b.time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(b.time) ? b.time : "", place: text(b.place, 180) };
        }), };
}
export const LAYOUT_NOTES = "v:1; title string<=80; template event|sale|announcement|lostfound|menu|class (style only); palette ink|forest|clay|plum|midnight; font modern|editorial|classic|technical. alignment optional auto|left|center|right (auto preserves template alignment); spacing optional integer8..48 (24 default). blocks ordered array<=12 of {id?:string<=48,type:headline|subhead|body|details|price|contact|qr|image,text:string,date:YYYY-MM-DD or empty,time:HH:MM or empty,place:string<=180}. Text limits: headline160,subhead240,body2400,price100,contact320,qr700,image120 (alt text); details uses date/time/place. QR text is encoded locally. Image pixels are local session attachments keyed by block id, never JSON. Omitted blocks get sample template text; [] is blank. IDs, line wrapping and QR are computed; no HTML or URLs for images. Document total<=16384 characters.";

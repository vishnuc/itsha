export const CARD_FIELDS = [
    { key: "name", label: "Name", cap: 60 }, { key: "job", label: "Job title", cap: 70 }, { key: "company", label: "Company", cap: 80 },
    { key: "phone", label: "Phone", cap: 48 }, { key: "email", label: "Email", cap: 120 }, { key: "website", label: "Website", cap: 240 },
    { key: "address", label: "Address", cap: 160 }, { key: "tagline", label: "Tagline", cap: 100 }, { key: "local_3e860f41a5ea", label: "Social handle", cap: 80 }
] as const;
export type CardField = typeof CARD_FIELDS[number]["key"];
export type CardSide = "front" | "back";
export const TEMPLATES = [{ value: "minimal", label: "Minimal left" }, { value: "centred", label: "Centered" }, { value: "split", label: "Split color block" }, { value: "bordered", label: "Bordered" }, { value: "monogram", label: "Monogram" }, { value: "sidebar", label: "Side bar" }, { value: "dark", label: "Dark" }, { value: "typographic", label: "Typographic" }] as const;
export const PALETTE = [{ value: "#FFFFFF", label: "White" }, { value: "#F5F0E8", label: "Ivory" }, { value: "#17212B", label: "Ink" }, { value: "#244B73", label: "Navy" }, { value: "#216D62", label: "Forest" }, { value: "#684D7B", label: "Plum" }, { value: "#A33A2B", label: "Brick" }, { value: "#67D4C1", label: "Mint" }] as const;
export const FONTS = { sans: "Arial, Helvetica, sans-serif", serif: "Georgia, Times New Roman, serif", rounded: "ui-rounded, Arial, sans-serif", mono: "Courier New, Courier, monospace" } as const;
export type CardDoc = {
    v: 1;
    title: string;
    fields: Record<CardField, string>;
    visible: Record<CardSide, Record<CardField, boolean>>;
    size: "us" | "eu" | "japan";
    orientation: "landscape" | "portrait";
    template: typeof TEMPLATES[number]["value"];
    font: keyof typeof FONTS;
    weight: "400" | "500" | "600" | "700";
    background: string;
    text: string;
    accent: string;
    logo: string;
    logos: Record<CardSide, boolean>;
    qr: "none" | "website" | "vcard";
    page: "a4" | "letter";
    count: "8" | "10";
    printSide: "front" | "back" | "both";
};
const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown, cap: number) => typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").slice(0, cap).replace(/[\uD800-\uDFFF]/gu, "�") : "";
const choice = <T extends string>(value: unknown, options: readonly T[], fallback: T): T => options.includes(value as T) ? value as T : fallback;
export function cardHex(value: string): string { const hex = value.trim(); return /^#[a-f\d]{6}$/i.test(hex) ? hex.toUpperCase() : /^#[a-f\d]{3}$/i.test(hex) ? `#${hex.slice(1).split("").map(c => c + c).join("").toUpperCase()}` : ""; }
export function cardLogo(value: string): string {
    try {
        const u = new URL(value);
        return u.protocol === "https:" && !u.username && !u.password && u.href.length <= 600 ? u.href : "";
    }
    catch {
        return "";
    }
}
export function cardWebsite(value: string): string {
    try {
        const u = new URL(value);
        return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password ? u.href : "";
    }
    catch {
        return "";
    }
}
export function readBusinessCard(raw: unknown): CardDoc {
    const o = record(raw), f = record(o.fields), v = record(o.visible), front = record(v.front), back = record(v.back), logos = record(o.logos);
    const fields = Object.fromEntries(CARD_FIELDS.map(field => [field.key, text(f[field.key], field.cap)])) as CardDoc["fields"];
    const size = choice(o.size, ["us", "eu", "japan"] as const, "us"), page = choice(o.page, ["a4", "letter"] as const, "a4");
    const visibility = (side: Record<string, unknown>, isFront: boolean) => Object.fromEntries(CARD_FIELDS.map(({ key }) => [key, typeof side[key] === "boolean" ? side[key] : isFront || ["company", "tagline", "website"].includes(key)])) as Record<CardField, boolean>;
    return { v: 1, title: `${fields.name || "Name"} — ${fields.company || "Company"}`, fields, visible: { front: visibility(front, true), back: visibility(back, false) },
        size, orientation: choice(o.orientation, ["landscape", "portrait"] as const, "landscape"), template: choice(o.template, TEMPLATES.map(t => t.value), "minimal"), font: choice(o.font, ["sans", "serif", "rounded", "mono"] as const, "sans"), weight: choice(o.weight, ["400", "500", "600", "700"] as const, "400"),
        background: cardHex(text(o.background, 7)) || "#FFFFFF", text: cardHex(text(o.text, 7)) || "#17212B", accent: cardHex(text(o.accent, 7)) || "#244B73", logo: cardLogo(text(o.logo, 600)), logos: { front: logos.front !== false, back: logos.back === true },
        qr: choice(o.qr, ["none", "website", "vcard"] as const, "none"), page, count: size === "us" && page === "a4" ? choice(o.count, ["8", "10"] as const, "8") : "8", printSide: choice(o.printSide, ["front", "back", "both"] as const, "front") };
}
export function cardDimensions(doc: Pick<CardDoc, "size" | "orientation">): {
    width: number;
    height: number;
} {
    const [width, height] = doc.size === "eu" ? [85, 55] : doc.size === "japan" ? [91, 55] : [88.9, 50.8];
    return doc.orientation === "portrait" ? { width: height, height: width } : { width, height };
}
export function cardContrast(a: string, b: string): number {
    const luminance = (hex: string) => { const c = [1, 3, 5].map(i => { const n = parseInt(hex.slice(i, i + 2), 16) / 255; return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
const vEscape = (value: string) => value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
function foldVCard(line: string): string {
    let result = "", bytes = 0;
    for (const character of line) {
        const length = new TextEncoder().encode(character).length;
        if (bytes + length > 75) {
            result += "\r\n ";
            bytes = 1;
        }
        result += character;
        bytes += length;
    }
    return result;
}
export function cardVCard(doc: CardDoc): string {
    const get = (key: CardField) => doc.visible.back[key] ? doc.fields[key] : "", name = get("name"), company = get("company"), lines = ["BEGIN:VCARD", "VERSION:3.0", `FN:${vEscape(name || company || "Contact")}`, `N:;${vEscape(name)};;;`];
    if (company)
        lines.push(`ORG:${vEscape(company)}`);
    if (get("job"))
        lines.push(`TITLE:${vEscape(get("job"))}`);
    if (get("phone"))
        lines.push(`TEL;TYPE=WORK,VOICE:${vEscape(get("phone"))}`);
    if (get("email"))
        lines.push(`EMAIL;TYPE=INTERNET,WORK:${vEscape(get("email"))}`);
    if (cardWebsite(get("website")))
        lines.push(`URL:${vEscape(cardWebsite(get("website")))}`);
    if (get("address"))
        lines.push(`ADR;TYPE=WORK:;;${vEscape(get("address"))};;;;`);
    if (get("local_3e860f41a5ea"))
        lines.push(`X-SOCIALPROFILE:${vEscape(get("local_3e860f41a5ea"))}`);
    return [...lines, "END:VCARD"].map(foldVCard).join("\r\n") + "\r\n";
}
export function cardQrPayload(doc: CardDoc): string { return doc.qr === "vcard" ? cardVCard(doc) : doc.qr === "website" && doc.visible.back.website ? cardWebsite(doc.fields.website) : ""; }

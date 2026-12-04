export type LetterFields = {
    v: 1;
    title: string;
    senderName: string;
    senderEmail: string;
    senderPhone: string;
    senderCity: string;
    date: string;
    recipientName: string;
    recipientCompany: string;
    recipientAddress: string;
    greeting: string;
    body: string;
    closing: string;
    signature: string;
    page: "a4" | "letter";
    fontSize: number;
    accent: "navy" | "teal" | "plum" | "slate";
};
export const COVER_TEMPLATES = [
    { value: "classic", label: "Classic" }, { value: "modern", label: "Modern" }, { value: "simple", label: "Simple" },
    { value: "executive", label: "Executive" }, { value: "elegant", label: "Elegant" }, { value: "bold", label: "Bold" },
    { value: "minimal", label: "Minimal" }, { value: "compact", label: "Compact" }, { value: "monogram", label: "Monogram" }
] as const;
export type CoverTemplate = typeof COVER_TEMPLATES[number]["value"];
const TEMPLATE_IDS = COVER_TEMPLATES.map(t => t.value) as CoverTemplate[];
export type CoverLetterDoc = LetterFields & {
    template: CoverTemplate;
};
export const NOTES = `v:1; title (80); senderName, recipientName, recipientCompany, signature (120 each); senderEmail (160), senderPhone (60), senderCity (120), recipientAddress (500), greeting and closing (120), body (8000, paragraphs separated by blank lines); date ISO YYYY-MM-DD; template ${TEMPLATE_IDS.join("|")}; accent navy|teal|plum|slate; fontSize integer 10–18; page a4|letter.`;
export const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
export const str = (v: unknown, max: number, fallback = "") => typeof v === "string" ? v.slice(0, max) : fallback;
export const choice = <T extends string>(v: unknown, values: readonly T[], fallback: T): T => values.includes(v as T) ? v as T : fallback;
export const date = (v: unknown) => {
    if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v))
        return "";
    const n = Date.parse(`${v}T00:00:00Z`);
    return Number.isFinite(n) && new Date(n).toISOString().slice(0, 10) === v ? v : "";
};
export function readFields(raw: unknown, fallback: string): LetterFields {
    const o = record(raw);
    return { v: 1, title: str(o.title, 80, fallback), senderName: str(o.senderName, 120), senderEmail: str(o.senderEmail, 160), senderPhone: str(o.senderPhone, 60), senderCity: str(o.senderCity, 120), date: date(o.date), recipientName: str(o.recipientName, 120), recipientCompany: str(o.recipientCompany, 120), recipientAddress: str(o.recipientAddress, 500), greeting: str(o.greeting, 120, "Dear Hiring Manager,"), body: str(o.body, 8000), closing: str(o.closing, 120, "Sincerely,"), signature: str(o.signature, 120), page: choice(o.page, ["a4", "letter"] as const, "a4"), fontSize: typeof o.fontSize === "number" && Number.isFinite(o.fontSize) ? Math.max(10, Math.min(18, Math.round(o.fontSize))) : 12, accent: choice(o.accent, ["navy", "teal", "plum", "slate"] as const, "navy") };
}
export function readCoverLetter(raw: unknown): CoverLetterDoc { const o = record(raw); return { ...readFields(o, "Cover letter"), template: choice(o.template, TEMPLATE_IDS, "classic") }; }
export function letterBodyOnly(text: string): string {
    let lines = text.replace(/\r\n?/g, "\n").split("\n");
    const greeting = /^\s*(dear|hello|hi|to whom it may concern|greetings)\b[^\n]{0,80}[,:!]?\s*$/i;
    const at = lines.slice(0, 10).findIndex(line => greeting.test(line) && line.trim().length <= 90);
    if (at >= 0)
        lines = lines.slice(at + 1);
    const signoff = /^\s*(sincerely|yours (sincerely|faithfully|truly)|(best|kind|warm|warmest|with best)( regards| wishes)?|regards|respectfully|thank you( for your (time|consideration))?|thanks|cheers|with gratitude|best)\s*[,.!]?\s*$/i;
    for (let i = lines.length - 1; i >= Math.max(0, lines.length - 8); i--)
        if (signoff.test(lines[i])) {
            lines = lines.slice(0, i);
            break;
        }
    return lines.join("\n").trim();
}

export type GiftCertificateDoc = {
    v: 1;
    title: string;
    template: "classic" | "modern" | "playful" | "elegant";
    from: string;
    to: string;
    value: string;
    code: string;
    validUntil: string;
    business: string;
    contact: string;
    terms: string;
    page: "a4" | "letter";
    count: "1" | "2" | "4";
};
export const NOTES = "v:1; title (80), template: classic|modern|playful|elegant, from (100), to (100), value (200; amount or item), code (80), validUntil YYYY-MM-DD, business (120), contact (200), terms (1000), page: a4|letter, count: 1|2|4 (string). Printable only; no payment or redemption.";
const str = (v: unknown, n: number) => typeof v === "string" ? v.slice(0, n) : "";
const date = (v: unknown) => { const s = typeof v === "string" ? v : "", t = /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(`${s}T00:00:00Z`) : NaN; return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s ? s : ""; };
export function readGiftCertificate(raw: unknown): GiftCertificateDoc {
    const o = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
    return { v: 1, title: typeof o.title === "string" ? str(o.title, 80) : "Gift certificate", template: o.template === "modern" || o.template === "playful" || o.template === "elegant" ? o.template : "classic", from: str(o.from, 100), to: str(o.to, 100), value: str(o.value, 200), code: str(o.code, 80), validUntil: date(o.validUntil), business: str(o.business, 120), contact: str(o.contact, 200), terms: str(o.terms, 1000), page: o.page === "letter" ? "letter" : "a4", count: o.count === "2" || o.count === "4" ? o.count : "1" };
}

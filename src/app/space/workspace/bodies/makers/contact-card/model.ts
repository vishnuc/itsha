export type ContactCardDoc = {
    v: 1;
    title: string;
    name: string;
    job: string;
    company: string;
    phones: string;
    emails: string;
    website: string;
    address: string;
    local_3e860f41a5ea: string;
    logo: string;
    theme: "light" | "dark" | "navy";
};
export const NOTES = "v:1; title (80), name (120), job (120), company (120), phones and emails (400 each, up to 8 lines each), website (300), address (400, up to 8 lines), social (600, up to 8 lines), logo (PNG/JPEG/WebP base64 data URL, max 8000 characters), theme: light|dark|navy. All strings optional.";
export const text = (v: unknown, n: number) => typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").slice(0, n).replace(/[\uD800-\uDFFF]/gu, "�") : "";
export const object = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const multi = (v: unknown, n: number) => text(v, n).split(/\r?\n/).slice(0, 8).join("\n");
export const dataLogo = (v: unknown) => typeof v === "string" && v.length <= 8000 && /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+={0,2}$/i.test(v) ? v : "";
export function readContactCard(raw: unknown): ContactCardDoc {
    const o = object(raw);
    return { v: 1, title: text(o.title, 80) || "Digital business card", name: text(o.name, 120), job: text(o.job, 120), company: text(o.company, 120), phones: multi(o.phones, 400), emails: multi(o.emails, 400), website: text(o.website, 300), address: multi(o.address, 400), local_3e860f41a5ea: multi(o.local_3e860f41a5ea, 600), logo: dataLogo(o.logo), theme: o.theme === "dark" || o.theme === "navy" ? o.theme : "light" };
}

import { dataLogo, object, text } from "../contact-card/model.ts";
import { cardHex, cardLogo } from "../business-card/model.ts";
export type EmailSignatureDoc = {
    v: 1;
    title: string;
    name: string;
    job: string;
    company: string;
    phone: string;
    email: string;
    website: string;
    address: string;
    logo: string;
    local_3e860f41a5ea: string;
    disclaimer: string;
    template: "simple" | "stacked" | "side-by-side" | "minimal";
    color: string;
    accent: string;
};
export const NOTES = "v:1; title (80), name, job, company (120 each), phone (80), email (160), website (300), address (400), social (800: one text label or HTTPS URL per line), disclaimer (1500), logo (HTTPS URL up to 600 characters or PNG/JPEG/WebP base64 data URL up to 8000 characters); template simple|stacked|side-by-side|minimal; color and accent are six-digit hex colors. All fields optional.";
export function readEmailSignature(raw: unknown): EmailSignatureDoc {
    const o = object(raw), logo = text(o.logo, 8000), template = o.template;
    return { v: 1, title: text(o.title, 80) || "Email signature", name: text(o.name, 120), job: text(o.job, 120), company: text(o.company, 120), phone: text(o.phone, 80), email: text(o.email, 160), website: text(o.website, 300), address: text(o.address, 400), logo: dataLogo(logo) || cardLogo(logo), local_3e860f41a5ea: text(o.local_3e860f41a5ea, 800), disclaimer: text(o.disclaimer, 1500), template: template === "stacked" || template === "side-by-side" || template === "minimal" ? template : "simple", color: cardHex(text(o.color, 7)) || "#17212B", accent: cardHex(text(o.accent, 7)) || "#244B73" };
}

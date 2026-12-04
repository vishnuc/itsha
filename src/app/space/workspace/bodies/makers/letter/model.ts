import { choice, readFields, record, type LetterFields } from "../cover-letter/model.ts";
export type LetterDoc = LetterFields & {
    purpose: "complaint" | "request" | "thank you" | "resignation" | "reference request" | "apology" | "notice to a landlord" | "general";
    layout: "formal" | "informal";
};
export const NOTES = "v:1; title (80); senderName, recipientName, recipientCompany, signature (120 each); senderEmail (160), senderPhone (60), senderCity (120), recipientAddress (500), greeting and closing (120), body (8000, paragraphs separated by blank lines); date ISO YYYY-MM-DD; purpose complaint|request|thank you|resignation|reference request|apology|notice to a landlord|general; layout formal|informal; accent navy|teal|plum|slate; fontSize integer 10–18; page a4|letter.";
export function readLetter(raw: unknown): LetterDoc { const o = record(raw); return { ...readFields({ greeting: "Dear recipient,", ...o }, "Letter"), purpose: choice(o.purpose, ["complaint", "request", "thank you", "resignation", "reference request", "apology", "notice to a landlord", "general"] as const, "general"), layout: choice(o.layout, ["formal", "informal"] as const, "formal") }; }

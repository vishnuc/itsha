import { choice, date, record, str } from "../cover-letter/model.ts";
export type LeaseClause = {
    id: string;
    heading: string;
    text: string;
    enabled: boolean;
};
export type LeaseDoc = {
    v: 1;
    title: string;
    landlord: string;
    tenant: string;
    property: string;
    rentalType: "residential" | "room";
    term: "fixed" | "periodic";
    startDate: string;
    endDate: string;
    period: "monthly" | "weekly" | "yearly";
    rent: string;
    paymentSchedule: string;
    deposit: string;
    dueDay: number;
    utilities: string;
    houseRules: string;
    noticePeriod: string;
    clauses: LeaseClause[];
    signedDate: string;
    page: "a4" | "letter";
};
export const NOTES = "v:1; title (80); landlord, tenant (300 each); property (500); rentalType residential|room; term fixed|periodic; startDate, endDate, signedDate ISO YYYY-MM-DD or empty; period monthly|weekly|yearly; rent and deposit (120 each, include currency and payment details); paymentSchedule (300, optional; overrides legacy monthly dueDay); dueDay integer 1–31; utilities, houseRules (1500 each), noticePeriod (300); clauses array up to 12 objects {id optional, heading: string (120), text: string (1000), enabled: boolean}; page a4|letter. No dates or legal terms are computed.";
export function readLease(raw: unknown): LeaseDoc {
    const o = record(raw), used = new Set<string>();
    const clauses = (Array.isArray(o.clauses) ? o.clauses : []).slice(0, 12).map((entry, i) => {
        const c = record(entry);
        let id = str(c.id, 48);
        if (!/^[\w-]{1,48}$/.test(id) || used.has(id))
            id = `clause-${i}`;
        while (used.has(id))
            id += "-x";
        used.add(id);
        return { id, heading: str(c.heading, 120), text: str(c.text, 1000), enabled: c.enabled !== false };
    });
    return { v: 1, title: str(o.title, 80).trim() || "Lease agreement", landlord: str(o.landlord, 300), tenant: str(o.tenant, 300), property: str(o.property, 500), rentalType: choice(o.rentalType, ["residential", "room"] as const, "residential"), term: choice(o.term, ["fixed", "periodic"] as const, "fixed"), startDate: date(o.startDate), endDate: date(o.endDate), period: choice(o.period, ["monthly", "weekly", "yearly"] as const, "monthly"), rent: str(o.rent, 120), paymentSchedule: str(o.paymentSchedule, 300), deposit: str(o.deposit, 120), dueDay: typeof o.dueDay === "number" && Number.isFinite(o.dueDay) ? Math.min(31, Math.max(1, Math.round(o.dueDay))) : 1, utilities: str(o.utilities, 1500), houseRules: str(o.houseRules, 1500), noticePeriod: str(o.noticePeriod, 300), clauses, signedDate: date(o.signedDate), page: choice(o.page, ["a4", "letter"] as const, "a4") };
}

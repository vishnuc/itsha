import { currencyDigits } from "../format.ts";
export const SECTIONS = [
    { id: "problem", template: "lean", label: "Problem", limit: 180, hints: "What problem matters? How do customers handle it today?" },
    { id: "solution", template: "lean", label: "Solution", limit: 180, hints: "What will you offer? How does it solve the problem?" },
    { id: "customers", template: "lean", label: "Customers", limit: 180, hints: "Who needs this most? Which group will you serve first?" },
    { id: "value", template: "lean", label: "Value proposition", limit: 180, hints: "What useful outcome do you deliver? Why would someone choose it?" },
    { id: "channels", template: "lean", label: "Channels", limit: 180, hints: "Where will customers find you? How will you reach them?" },
    { id: "revenue", template: "lean", label: "Revenue streams", limit: 180, hints: "What will customers pay for? How often will they pay?" },
    { id: "costs", template: "lean", label: "Costs", limit: 180, hints: "What are the largest costs? Which change with sales?" },
    { id: "metrics", template: "lean", label: "Key metrics", limit: 180, hints: "What will show progress? How will you measure it?" },
    { id: "advantage", template: "lean", label: "Unfair advantage", limit: 180, hints: "What is difficult to copy? How will you develop that strength?" },
    { id: "summary", template: "standard", label: "Executive summary", limit: 360, hints: "What does the business do? What are the next goals?" },
    { id: "company", template: "standard", label: "Company description", limit: 280, hints: "What is the purpose of the business? What stage is it at?" },
    { id: "market", template: "standard", label: "Market analysis", limit: 360, hints: "Who are the customers? What evidence supports the demand?" },
    { id: "competition", template: "standard", label: "Competition", limit: 280, hints: "What alternatives exist? How will your offer differ?" },
    { id: "products", template: "standard", label: "Products and services", limit: 280, hints: "What will you sell? What benefit does each offer provide?" },
    { id: "marketing", template: "standard", label: "Marketing and sales", limit: 320, hints: "How will customers discover you? How will a sale happen?" },
    { id: "operations", template: "standard", label: "Operations", limit: 320, hints: "How will you deliver the work? What resources are needed?" },
    { id: "team", template: "standard", label: "Team", limit: 220, hints: "Which roles are needed? Who owns each responsibility? Use names and roles only." },
    { id: "milestones", template: "standard", label: "Milestones", limit: 280, hints: "What will be completed next? When will you review progress?" },
    { id: "financial", template: "standard", label: "Financial plan", limit: 300, hints: "What assumptions support these figures? What could change revenue or costs?" }
] as const;
export type SectionId = typeof SECTIONS[number]["id"];
export type PlanSection = {
    id: SectionId;
    text: string;
    done: boolean;
    hidden: boolean;
};
export type PlanLine = {
    id: string;
    name: string;
    amounts: [
        string,
        string,
        string
    ];
    kind: "direct" | "operating";
};
export type PlanFigure = {
    id: string;
    name: string;
    amount: string;
};
export type BusinessPlan = {
    v: 1;
    title: string;
    business: string;
    date: string;
    template: "" | "lean" | "standard";
    page: "a4" | "letter";
    sections: PlanSection[];
    currency: string;
    revenues: PlanLine[];
    costs: PlanLine[];
    startup: PlanFigure[];
    funding: string;
    uses: PlanFigure[];
};
export const CURRENCIES: readonly string[] = (Intl as typeof Intl & {
    supportedValuesOf?: (key: "currency") => string[];
}).supportedValuesOf?.("currency") ?? "USD EUR GBP INR AUD CAD JPY CNY CHF SGD AED NZD BRL KRW KWD BHD ZAR".split(" ");
const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown, cap: number) => typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").slice(0, cap).replace(/[\uD800-\uDFFF]/gu, "�") : "";
const choice = <T extends string>(value: unknown, choices: readonly T[], fallback: T): T => choices.includes(value as T) ? value as T : fallback;
const amount = (value: unknown) => {
    if (typeof value !== "string" || /[^0-9.]/.test(value) || !/^\d*(?:\.\d*)?$/.test(value))
        return "0";
    const [whole, fraction] = value.slice(0, 12).split(".");
    return whole.slice(0, 8) + (fraction === undefined ? "" : `.${fraction.slice(0, 3)}`);
};
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function date(value: unknown) {
    if (value === "")
        return "";
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
        return today();
    const n = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(n) && new Date(n).toISOString().slice(0, 10) === value ? value : today();
}
export function readBusinessPlan(raw: unknown): BusinessPlan {
    const o = record(raw), business = text(o.business, 100), used = new Set<string>(), seen = new Set<string>();
    const id = (value: unknown, prefix: string, index: number) => {
        let key = typeof value === "string" && /^[a-zA-Z0-9_-]{1,24}$/.test(value) ? value : `${prefix}-${index}`;
        for (let n = index; used.has(key); n++)
            key = `${prefix}-${n}`;
        used.add(key);
        return key;
    };
    const sections: PlanSection[] = [];
    for (const value of (Array.isArray(o.sections) ? o.sections : []).slice(0, SECTIONS.length)) {
        const s = record(value), definition = SECTIONS.find(item => item.id === s.id);
        if (!definition || seen.has(definition.id))
            continue;
        seen.add(definition.id);
        sections.push({ id: definition.id, text: text(s.text, definition.limit), done: s.done === true, hidden: s.hidden === true });
    }
    for (const s of SECTIONS)
        if (!seen.has(s.id))
            sections.push({ id: s.id, text: "", done: false, hidden: false });
    const lines = (value: unknown, prefix: string): PlanLine[] => (Array.isArray(value) ? value : []).slice(0, 8).map((v, i) => {
        const line = record(v), a = Array.isArray(line.amounts) ? line.amounts : [];
        return { id: id(line.id, prefix, i), name: text(line.name, 32), amounts: [amount(a[0]), amount(a[1]), amount(a[2])], kind: choice(line.kind, ["direct", "operating"] as const, "direct") };
    });
    const figures = (value: unknown, prefix: string): PlanFigure[] => (Array.isArray(value) ? value : []).slice(0, 8).map((v, i) => { const f = record(v); return { id: id(f.id, prefix, i), name: text(f.name, 32), amount: amount(f.amount) }; });
    return { v: 1, title: `${business || "Untitled"} business plan`, business, date: date(o.date), template: choice(o.template, ["", "lean", "standard"] as const, ""), page: choice(o.page, ["a4", "letter"] as const, "a4"), sections,
        currency: typeof o.currency === "string" && CURRENCIES.includes(o.currency) ? o.currency : "USD", revenues: lines(o.revenues, "revenue"), costs: lines(o.costs, "cost"), startup: figures(o.startup, "startup"), funding: amount(o.funding), uses: figures(o.uses, "use") };
}
export function planMinor(value: string, digits: number): bigint {
    const [whole, fraction = ""] = value.split("."), padded = fraction.padEnd(digits + 1, "0");
    return BigInt(whole || "0") * BigInt(10) ** BigInt(digits) + BigInt(padded.slice(0, digits) || "0") + (padded[digits] >= "5" ? BigInt(1) : BigInt(0));
}
export function planTotals(doc: BusinessPlan) {
    const digits = currencyDigits(doc.currency), minor = (s: string) => planMinor(s, digits), sum = (items: PlanLine[], year: number) => items.reduce((n, line) => n + minor(line.amounts[year]), BigInt(0));
    const years = [0, 1, 2].map(year => {
        const revenue = sum(doc.revenues, year), direct = sum(doc.costs.filter(line => line.kind === "direct"), year), operating = sum(doc.costs.filter(line => line.kind === "operating"), year);
        const gross = revenue - direct, net = gross - operating;
        const percentage = revenue ? ((net < BigInt(0) ? -net : net) * BigInt(10000) + revenue / BigInt(2)) / revenue : BigInt(0);
        return { revenue, direct, operating, costs: direct + operating, gross, net, margin: revenue ? `${net < BigInt(0) && percentage ? "−" : ""}${percentage / BigInt(100)}.${(percentage % BigInt(100)).toString().padStart(2, "0")}%` : "—" };
    });
    return { years, startup: doc.startup.reduce((n, line) => n + minor(line.amount), BigInt(0)), funding: minor(doc.funding), uses: doc.uses.reduce((n, line) => n + minor(line.amount), BigInt(0)) };
}
export function activeSections(doc: BusinessPlan): PlanSection[] { return doc.sections.filter(s => SECTIONS.find(d => d.id === s.id)?.template === doc.template); }

import { currencyDigits } from "../format.ts";
const FALLBACK_CURRENCIES = "AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XOF XPF YER ZAR ZMW ZWG".split(" ");
export const CURRENCIES: readonly string[] = (Intl as typeof Intl & {
    supportedValuesOf?: (key: "currency") => string[];
}).supportedValuesOf?.("currency") ?? FALLBACK_CURRENCIES;
export const ACCENTS = [{ value: "navy", label: "Navy", color: "#244b73" }, { value: "teal", label: "Teal", color: "#217169" }, { value: "plum", label: "Plum", color: "#684d7b" }, { value: "slate", label: "Slate", color: "#394957" }] as const;
export type InvoiceTerm = "receipt" | "7" | "15" | "30" | "60" | "custom";
export type InvoiceItem = {
    id: string;
    description: string;
    quantity: string;
    price: string;
};
export type InvoiceTax = {
    id: string;
    name: string;
    rate: string;
};
export type InvoiceDoc = {
    v: 1;
    title: string;
    from: {
        name: string;
        address: string;
        email: string;
        phone: string;
        taxId: string;
        logo: string;
    };
    billTo: {
        name: string;
        address: string;
        email: string;
    };
    number: string;
    issueDate: string;
    dueDate: string;
    terms: InvoiceTerm;
    currency: string;
    items: InvoiceItem[];
    discount: {
        mode: "amount" | "percent";
        value: string;
    };
    taxes: InvoiceTax[];
    shipping: string;
    paid: string;
    notes: string;
    paymentInstructions: string;
    status: "draft" | "sent" | "paid";
    paidDate: string;
    template: "classic" | "modern" | "minimal";
    accent: typeof ACCENTS[number]["value"];
    page: "a4" | "letter";
};
const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const str = (value: unknown, cap: number, fallback = "") => typeof value === "string" ? value.slice(0, cap) : fallback;
const oneOf = <T extends string>(value: unknown, choices: readonly T[], fallback: T): T => choices.includes(value as T) ? value as T : fallback;
const decimal = (value: unknown, fallback = "0") => {
    if (typeof value !== "string" || !/^\d*(?:\.\d*)?$/.test(value))
        return fallback;
    const [whole, fraction] = value.slice(0, 16).split(".");
    return whole.slice(0, 9) + (fraction !== undefined ? `.${fraction.slice(0, 4)}` : "");
};
export function today(): string { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
const date = (value: unknown, fallback = "") => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
        return fallback;
    const stamp = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value ? value : fallback;
};
export function dueFor(issue: string, terms: InvoiceTerm): string {
    if (terms === "custom" || !date(issue))
        return "";
    const stamp = Date.parse(`${issue}T00:00:00Z`) + (terms === "receipt" ? 0 : Number(terms)) * 86400000;
    return new Date(stamp).toISOString().slice(0, 10);
}
export function defaultCurrency(): string {
    let region = "US";
    try {
        region = new Intl.Locale(typeof navigator === "undefined" ? "en-US" : navigator.language).maximize().region ?? "US";
    }
    catch { }
    if ("AT BE HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES".split(" ").includes(region))
        return "EUR";
    return ({ US: "USD", GB: "GBP", IN: "INR", AU: "AUD", CA: "CAD", NZ: "NZD", JP: "JPY", CN: "CNY", HK: "HKD", TW: "TWD", SG: "SGD", MY: "MYR", ID: "IDR", TH: "THB", PH: "PHP", VN: "VND", KR: "KRW", BD: "BDT", PK: "PKR", LK: "LKR", NP: "NPR", AE: "AED", SA: "SAR", QA: "QAR", KW: "KWD", BH: "BHD", OM: "OMR", IL: "ILS", TR: "TRY", CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", PL: "PLN", CZ: "CZK", HU: "HUF", RO: "RON", BR: "BRL", MX: "MXN", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN", ZA: "ZAR", NG: "NGN", KE: "KES", EG: "EGP", MA: "MAD", GH: "GHS", UA: "UAH", RU: "RUB" } as Record<string, string>)[region] ?? "USD";
}
export function httpsLogo(value: string): string {
    try {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password && url.href.length <= 700 ? url.href : "";
    }
    catch {
        return "";
    }
}
export function readInvoice(raw: unknown): InvoiceDoc {
    const o = record(raw), f = record(o.from), b = record(o.billTo), discount = record(o.discount);
    const issueDate = date(o.issueDate, typeof o.issueDate === "string" ? "" : today()), terms = oneOf(o.terms, ["receipt", "7", "15", "30", "60", "custom"] as const, "15");
    const number = str(o.number, 40, "INV-0001"), name = str(b.name, 120);
    const status = oneOf(o.status, ["draft", "sent", "paid"] as const, "draft");
    const used = new Set<string>();
    const id = (value: unknown, prefix: string, i: number) => {
        const proposed = str(value, 48);
        let key = /^[a-zA-Z0-9_-]{1,48}$/.test(proposed) ? proposed : `${prefix}-${i}`;
        for (let n = i; used.has(key); n++)
            key = `${prefix}-${n}`;
        used.add(key);
        return key;
    };
    return {
        v: 1, title: `Invoice ${number || "Draft"}${name ? ` — ${name}` : ""}`,
        from: { name: str(f.name, 120), address: str(f.address, 500), email: str(f.email, 160), phone: str(f.phone, 60), taxId: str(f.taxId, 80), logo: httpsLogo(str(f.logo, 700)) },
        billTo: { name, address: str(b.address, 500), email: str(b.email, 160) },
        number, issueDate, terms, dueDate: date(o.dueDate, dueFor(issueDate, terms)),
        currency: typeof o.currency === "string" && CURRENCIES.includes(o.currency) ? o.currency : defaultCurrency(),
        items: (Array.isArray(o.items) ? o.items : [{ id: "item-0", quantity: "1" }]).slice(0, 100).map((value, i) => { const item = record(value); return { id: id(item.id, "item", i), description: str(item.description, 400), quantity: decimal(item.quantity, "1"), price: decimal(item.price) }; }),
        discount: { mode: oneOf(discount.mode, ["amount", "percent"] as const, "amount"), value: decimal(discount.value) },
        taxes: (Array.isArray(o.taxes) ? o.taxes : []).slice(0, 4).map((value, i) => { const tax = record(value); return { id: id(tax.id, "tax", i), name: str(tax.name, 40, "Tax"), rate: decimal(tax.rate) }; }),
        shipping: decimal(o.shipping), paid: decimal(o.paid), notes: str(o.notes, 1400), paymentInstructions: str(o.paymentInstructions, 1400), status,
        paidDate: status === "paid" ? date(o.paidDate, today()) : "",
        template: oneOf(o.template, ["classic", "modern", "minimal"] as const, "classic"), accent: oneOf(o.accent, ACCENTS.map(c => c.value), "navy"), page: oneOf(o.page, ["a4", "letter"] as const, "a4"),
    };
}
const rounded = (n: bigint, divisor: bigint) => (n + divisor / BigInt(2)) / divisor;
export function minorUnits(value: string, digits: number): bigint {
    const [whole = "0", fraction = ""] = value.split(".");
    const extra = fraction.padEnd(digits + 1, "0");
    return BigInt(whole || "0") * BigInt(10) ** BigInt(digits) + BigInt(extra.slice(0, digits) || "0") + (extra[digits] >= "5" ? BigInt(1) : BigInt(0));
}
export function invoiceTotals(doc: InvoiceDoc) {
    const digits = currencyDigits(doc.currency), lines = doc.items.map(i => rounded(minorUnits(i.price, digits) * minorUnits(i.quantity, 4), BigInt(10000)));
    const subtotal = lines.reduce((n, line) => n + line, BigInt(0));
    const wanted = doc.discount.mode === "percent" ? rounded(subtotal * minorUnits(doc.discount.value, 4), BigInt(1000000)) : minorUnits(doc.discount.value, digits);
    const discount = wanted > subtotal ? subtotal : wanted, taxable = subtotal - discount;
    const taxes = doc.taxes.map(t => rounded(taxable * minorUnits(t.rate, 4), BigInt(1000000)));
    const shipping = minorUnits(doc.shipping, digits), paid = minorUnits(doc.paid, digits);
    const total = taxable + taxes.reduce((n, tax) => n + tax, BigInt(0)) + shipping;
    return { lines, subtotal, discount, taxes, shipping, total, paid, balance: total - paid };
}
export function nextInvoiceNumber(number: string): string {
    const match = /^(.*?)(\d+)$/.exec(number);
    if (!match)
        return `${number.slice(0, 33) || "INV"}-0001`;
    return `${match[1]}${(BigInt(match[2]) + BigInt(1)).toString().padStart(match[2].length, "0")}`.slice(0, 40);
}
export function nextInvoice(doc: InvoiceDoc): InvoiceDoc {
    const issueDate = today();
    const interval = Math.max(0, (Date.parse(`${doc.dueDate}T00:00:00Z`) - Date.parse(`${doc.issueDate}T00:00:00Z`)) / 86400000);
    const customDue = Number.isFinite(interval) ? new Date(Date.parse(`${issueDate}T00:00:00Z`) + interval * 86400000).toISOString().slice(0, 10) : "";
    return readInvoice({ ...doc, number: nextInvoiceNumber(doc.number), issueDate, dueDate: doc.terms === "custom" ? customDue : dueFor(issueDate, doc.terms), status: "draft", paid: "0", paidDate: "" });
}

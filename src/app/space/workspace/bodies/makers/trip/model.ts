import { readVersions, type Versioned } from "../writer/versions.ts";
import { currencyDigits } from "../format.ts";
export type TripItem = {
    id: string;
    title: string;
    time?: string;
    place?: string;
    note?: string;
    cost?: number;
};
export type TripDay = {
    id: string;
    date?: string;
    title?: string;
    items: TripItem[];
};
export type PackingItem = {
    id: string;
    text: string;
    done: boolean;
};
export type TripDoc = Versioned & {
    v: 1;
    title: string;
    destination: string;
    start?: string;
    days: TripDay[];
    packing: PackingItem[];
    budget: {
        currency: string;
        total?: number;
    };
    notes?: string;
};
export const NOTES = "Local_f7b57825140d";
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown, cap: number, fallback = "") => typeof v === "string" ? v.slice(0, cap) : fallback;
export function tripDate(v: unknown): string {
    if (typeof v !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(v))
        return "";
    const stamp = Date.parse(`${v}T00:00:00Z`);
    return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === v ? v : "";
}
export function tripTime(v: unknown): string {
    if (typeof v !== "string")
        return "";
    const value = v.trim();
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
        return value;
    const m = /^(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?\s*m\.?$/i.exec(value), h = m ? Number(m[1]) : 0;
    if (m && h >= 1 && h <= 12)
        return `${String(h % 12 + (m[3].toLowerCase() === "p" ? 12 : 0)).padStart(2, "0")}:${m[2] ?? "00"}`;
    const short = /^(\d):([0-5]\d)$/.exec(value);
    return short ? `0${short[1]}:${short[2]}` : "";
}
const money = (v: unknown, digits: number): number | undefined => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 999999999 ? Math.round((v + Number.EPSILON) * 10 ** digits) / 10 ** digits : undefined;
export function readTrip(raw: unknown): TripDoc {
    const value = record(raw), budget = record(value.budget), used = new Set<string>();
    const currency = typeof budget.currency === "string" && /^[A-Z]{3}$/.test(budget.currency) ? budget.currency : "USD", digits = currencyDigits(currency);
    const id = (v: unknown, prefix: string, i: number) => {
        const proposed = text(v, 48);
        let key = /^[\w-]{1,48}$/.test(proposed) ? proposed : `${prefix}-${i}`;
        for (let n = i; used.has(key); n++)
            key = `${prefix}-${n}`;
        used.add(key);
        return key;
    };
    const start = tripDate(value.start), notes = text(value.notes, 2000), total = money(budget.total, digits);
    return { v: 1, ...(value.versions === undefined ? {} : { versions: readVersions(value.versions) }), title: text(value.title, 80, "Trip planner"), destination: text(value.destination, 500), ...(start ? { start } : {}),
        days: (Array.isArray(value.days) ? value.days : []).slice(0, 30).map((raw, i) => {
            const d = record(raw), date = tripDate(d.date), title = text(d.title, 100), dayId = id(d.id, "day", i);
            return { id: dayId, ...(date ? { date } : {}), ...(title ? { title } : {}), items: (Array.isArray(d.items) ? d.items : []).slice(0, 20).map((raw, j) => {
                    const item = record(raw), time = tripTime(item.time), place = text(item.place, 200), note = text(item.note, 1000), cost = money(item.cost, digits);
                    return { id: id(item.id, `item-${i}`, j), title: text(item.title, 160), ...(time ? { time } : {}), ...(place ? { place } : {}), ...(note ? { note } : {}), ...(cost !== undefined ? { cost } : {}) };
                }) };
        }),
        packing: (Array.isArray(value.packing) ? value.packing : []).slice(0, 100).map((raw, i) => { const p = record(raw); return { id: id(p.id, "pack", i), text: text(p.text, 160), done: p.done === true }; }),
        budget: { currency, ...(total !== undefined ? { total } : {}) }, ...(notes ? { notes } : {}) };
}
export function dayDate(doc: TripDoc, index: number): string {
    if (doc.days[index]?.date)
        return doc.days[index].date!;
    if (!doc.start)
        return "";
    const shifted = new Date(Date.parse(`${doc.start}T00:00:00Z`) + index * 86400000).toISOString().slice(0, 10);
    return tripDate(shifted);
}
export function tripTotals(doc: TripDoc) {
    const factor = 10 ** currencyDigits(doc.budget.currency);
    const days = doc.days.map(d => d.items.reduce((n, i) => n + Math.round((i.cost ?? 0) * factor), 0));
    const total = days.reduce((a, b) => a + b, 0), unknown = doc.days.flatMap(d => d.items).filter(i => i.cost === undefined).length;
    return { days, total, unknown, remaining: doc.budget.total === undefined ? undefined : Math.round(doc.budget.total * factor) - total };
}
export function moveTripItem(doc: TripDoc, itemId: string, dayId: string, before = ""): TripDoc {
    const source = doc.days.find(d => d.items.some(i => i.id === itemId)), target = doc.days.find(d => d.id === dayId), item = source?.items.find(i => i.id === itemId);
    if (!source || !target || !item || before === itemId || source !== target && target.items.length >= 20 || before && !target.items.some(i => i.id === before))
        return doc;
    const days = doc.days.map(d => ({ ...d, items: d.items.filter(i => i.id !== itemId) })), dest = days.find(d => d.id === dayId)!;
    dest.items.splice(before ? dest.items.findIndex(i => i.id === before) : dest.items.length, 0, item);
    return { ...doc, days };
}

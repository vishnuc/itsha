import type { ReminderItem as Item } from "./schedule.ts";
import type { ReminderRepeat } from "../../list-data.ts";
import { dayStateOf } from "./when.ts";
export type NicheId = "reminders" | "daily" | "weekly" | "appointments" | "bills" | "medicine" | "birthdays" | "events" | "care" | "documents";
export type Niche = {
    id: NicheId;
    icon: string;
    done: string;
    last: string;
    repeat: ReminderRepeat | null;
    lead?: number;
    placeholder: string;
    examples: string[];
    empty: string;
    field?: "amount" | "year";
    note: string;
    noun?: [
        string,
        string
    ];
    countdown?: boolean;
    dateOnly?: boolean;
    since?: boolean;
    figure?: boolean;
};
const DAY = 86400;
const N = (n: Niche) => n;
export const NICHES: Record<NicheId, Niche> = {
    reminders: N({ id: "reminders", icon: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4", done: "Done", last: "Last done", repeat: null,
        placeholder: "Remind me to…", examples: ["Call mom tomorrow at 6pm", "Pick up the parcel on Friday", "Book flights in 2 hours"],
        empty: "Type it the way you would say it — the time is understood.", note: "Note" }),
    daily: N({ id: "daily", icon: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
        done: "Done", last: "Last done", repeat: "daily",
        placeholder: "Every day, remind me to…", examples: ["Drink water at 11am, 3pm and 6pm", "Stretch at 7am", "Journal at 9:30pm"],
        empty: "Every line repeats each day. Add several times at once: “at 11am and 3pm”.", note: "Note" }),
    weekly: N({ id: "weekly", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M7 14h10",
        done: "Done", last: "Last done", repeat: "weekly",
        placeholder: "Every week, remind me to…", examples: ["Take out the trash every Sunday at 8pm", "Dance class every Friday at 7pm", "Weekly review every Monday at 9am"],
        empty: "Say the weekday and the time: “every Sunday at 8pm”.", note: "Note" }),
    appointments: N({ id: "appointments", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4",
        done: "Done", last: "Last visit", repeat: null, lead: DAY, countdown: true,
        placeholder: "Appointment, day and time", examples: ["Dentist on Tuesday at 10:30am", "Parent-teacher conference on the 14th at 6pm", "Haircut every 5 weeks"],
        empty: "Add a date, time and preparation notes. Change timing in the line.", note: "Where and what to bring" }),
    bills: N({ id: "bills", icon: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3",
        done: "Paid", last: "Last paid", repeat: "monthly", lead: 3 * DAY, field: "amount", countdown: true, dateOnly: true,
        placeholder: "Bill, amount and day", examples: ["Rent $1,200 on the 1st", "Netflix $15.49 on the 12th", "Car insurance $640 every year on March 3"],
        empty: "Bills repeat monthly. Add amounts to see a total and change timing in the line.", note: "Account and how to pay" }),
    medicine: N({ id: "medicine", icon: "M10.5 20.5a4.95 4.95 0 0 1-7-7l10-10a4.95 4.95 0 0 1 7 7zM8.5 8.5l7 7",
        done: "Taken", last: "Last taken", repeat: "daily",
        placeholder: "Medicine and times", examples: ["Vitamin D at 8am", "Metformin 500mg at 8am and 8pm", "Inhaler at 7am and 7pm"],
        empty: "Each dose repeats daily. Add several times in one line; Skip records a missed dose separately.", note: "Dose and instructions" }),
    birthdays: N({ id: "birthdays", icon: "M4 21h16M5 21v-7h14v7M5 17c2 1 3.5 1 5 0s3-1 5 0 3 1 4 0M12 14v-3M12 8a1.5 1.5 0 0 1-1.5-1.5C10.5 5 12 3 12 3s1.5 2 1.5 3.5A1.5 1.5 0 0 1 12 8",
        done: "Done", last: "Done", repeat: "yearly", lead: 7 * DAY, field: "year", countdown: true, dateOnly: true,
        placeholder: "Whose birthday, and when", examples: ["Anna’s birthday on March 12, born 1990", "Our anniversary on June 3, since 2015", "Dad’s birthday on October 28"],
        empty: "Birthdays repeat yearly. Add the year to see the age.", note: "Gift ideas" }),
    events: N({ id: "events", icon: "M6 2h12M6 22h12M7 2v4a5 5 0 0 0 10 0V2M7 22v-4a5 5 0 0 1 10 0v4",
        done: "Done", last: "Done", repeat: null, countdown: true, dateOnly: true, figure: true, noun: ["countdown", "countdowns"],
        placeholder: "What, and on which day", examples: ["Bali trip on December 14", "Sam’s wedding on June 6, 2027", "Exams start on May 12"],
        empty: "Each event counts down in days. Say “every year” for one that comes back.", note: "Details" }),
    care: N({ id: "care", icon: "M7 14h10l-1.5 7h-7zM12 14V9M12 9c0-3 2-5 6-5 0 4-2 5-6 5M12 11c0-2-1.5-4-5-4 0 3 1.5 4 5 4",
        done: "Done", last: "Last done", repeat: "weekly", since: true,
        placeholder: "What, and how often", examples: ["Water the fern every 4 days", "Flea and tick treatment for Milo every month", "Rabies booster for Luna every year on January 14"],
        empty: "Plants and pets on their own rhythm — every few days, weeks or months. Each line shows when it was last done.", note: "Care notes" }),
    documents: N({ id: "documents", icon: "M3 5h18v14H3zM7 10a2 2 0 1 0 4 0 2 2 0 0 0-4 0M5.5 16c.5-1.5 1.8-2.5 3.5-2.5s3 1 3.5 2.5M14 9h4M14 13h4",
        done: "Renewed", last: "Last renewed", repeat: null, lead: 30 * DAY, countdown: true, dateOnly: true,
        placeholder: "What expires, and when", examples: ["Passport expires on May 4, 2028", "Driving license expires on August 12, 2027", "Laptop warranty ends on January 30"],
        empty: "Add expiry dates and details. Change timing in the line.", note: "Number and where it is kept" }),
};
export const nicheOf = (preset: string | null | undefined): Niche => NICHES[(preset ?? "") as NicheId] ?? NICHES.reminders;
export const LEADS: [
    number,
    string
][] = [
    [0, "None"], [10 * 60, "10 minutes before"], [15 * 60, "15 minutes before"], [3600, "1 hour before"], [DAY, "1 day before"], [2 * DAY, "2 days before"],
    [3 * DAY, "3 days before"], [7 * DAY, "1 week before"], [14 * DAY, "2 weeks before"], [30 * DAY, "1 month before"], [42 * DAY, "6 weeks before"]
];
export const leadWords = (s: number | null | undefined) => !s ? "" : LEADS.find(([v]) => v === s)?.[1]
    ?? (s % DAY === 0 ? `${s / DAY} days before` : s % 3600 === 0 ? `${s / 3600} hours before` : `${Math.round(s / 60)} minutes before`);
export function daysUntil(at: number, now: number): number {
    const d0 = new Date(now * 1000);
    d0.setHours(0, 0, 0, 0);
    const d1 = new Date(at * 1000);
    d1.setHours(0, 0, 0, 0);
    return Math.round((d1.getTime() - d0.getTime()) / 86400000);
}
export const figureOf = (at: number, now: number) => { const d = daysUntil(at, now); return d < 0 ? `${-d} ${d === -1 ? "day" : "days"} ago` : d === 0 ? "Today" : d === 1 ? "1 day" : `${d.toLocaleString()} days`; };
export function countdown(at: number, now: number): string {
    const days = daysUntil(at, now);
    if (days < 0)
        return `${-days} ${days === -1 ? "day" : "days"} ago`;
    if (days === 0)
        return "today";
    if (days === 1)
        return "tomorrow";
    if (days < 14)
        return `in ${days} days`;
    if (days < 60)
        return `in ${Math.round(days / 7)} weeks`;
    if (days < 730)
        return `in ${Math.round(days / 30.44)} months`;
    return `in ${Math.floor(days / 365.25)} years`;
}
export function since(at: number, now: number, clock: (s: number) => string): string {
    const d0 = new Date(now * 1000);
    d0.setHours(0, 0, 0, 0);
    const d1 = new Date(at * 1000);
    d1.setHours(0, 0, 0, 0);
    const days = Math.round((d0.getTime() - d1.getTime()) / 86400000);
    if (days <= 0)
        return `today ${clock(at)}`;
    if (days === 1)
        return "yesterday";
    if (days < 14)
        return `${days} days ago`;
    if (days < 60)
        return `${Math.round(days / 7)} weeks ago`;
    return `${Math.round(days / 30.44)} months ago`;
}
export function yearWords(it: Item): string | null {
    if (!it.year || !it.dueAt)
        return null;
    const n = new Date(it.dueAt * 1000).getFullYear() - it.year;
    if (n <= 0)
        return null;
    if (/anniversar|wedding|married|together/i.test(it.text))
        return `${n}${ordinal(n)} anniversary`;
    return `Turns ${n}`;
}
const ordinal = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");
const AMOUNT_RE = /(?:^|\s)((?:[$€£₹¥₩₽₺₫₱฿]|rs\.?\s?|inr\s?|usd\s?|eur\s?|gbp\s?|aud\s?|cad\s?)\d[\d,]*(?:\.\d{1,2})?|\d[\d,]*(?:\.\d{1,2})?\s?(?:usd|eur|gbp|inr|aud|cad|sgd|aed|jpy|rs|dollars|euros|pounds|rupees))(?=\s|[,.;!?]?$|[,.;!?]\s)/i;
const YEAR_RE = /\s*(?:,\s*)?(?:\((?:born\s+|since\s+|b\.\s*)?((?:19|20)\d{2})\)|\b(?:born(?:\s+in)?|since|b\.)\s+((?:19|20)\d{2})\b)/i;
export function readExtras(niche: Niche, draft: string): {
    text: string;
    amount: string | null;
    year: number | null;
} {
    let text = draft, amount: string | null = null, year: number | null = null;
    if (niche.field === "amount") {
        const m = text.match(AMOUNT_RE);
        if (m && m.index !== undefined) {
            amount = m[1].replace(/\s+/g, " ").trim();
            text = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
        }
    }
    if (niche.field === "year") {
        const m = text.match(YEAR_RE);
        if (m && m.index !== undefined) {
            const y = Number(m[1] ?? m[2]);
            if (y >= 1900 && y <= new Date().getFullYear() + 1) {
                year = y;
                text = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
            }
        }
    }
    return { text: text.replace(/\s+/g, " ").replace(/\s+([,.;!?])/g, "$1").trim(), amount, year };
}
export function totalOf(amounts: string[]): string | null {
    const by = new Map<string, {
        sum: number;
        pre: boolean;
        decimals: boolean;
    }>();
    for (const a of amounts) {
        const num = a.match(/\d[\d,]*(?:\.\d{1,2})?/);
        if (!num)
            continue;
        const unit = a.replace(num[0], "").trim();
        const pre = a.indexOf(num[0]) > 0;
        const key = unit.toLowerCase();
        const v = Number(num[0].replace(/,/g, ""));
        if (!Number.isFinite(v))
            continue;
        const cur = by.get(key) ?? { sum: 0, pre, decimals: false };
        cur.sum += v;
        cur.decimals ||= num[0].includes(".");
        by.set(key, cur);
    }
    if (!by.size)
        return null;
    return [...by.entries()].map(([unit, { sum, pre, decimals }]) => {
        const n = sum.toLocaleString(undefined, { minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: 2 });
        const u = amounts.map((a) => a.replace(/\d[\d,]*(?:\.\d{1,2})?/, "").trim()).find((x) => x.toLowerCase() === unit) ?? unit;
        return pre ? `${u}${/[a-z.]$/i.test(u) ? " " : ""}${n}` : `${n}${u ? ` ${u}` : ""}`;
    }).join(" · ");
}
export function summaryOf(n: Niche, items: Item[], now: number): string | null {
    const day0 = new Date(now * 1000);
    day0.setHours(0, 0, 0, 0);
    const day1 = new Date(day0);
    day1.setDate(day1.getDate() + 1);
    const s1 = day1.getTime() / 1000;
    const within = (t: number | null | undefined, a: number, b: number) => !!t && t >= a && t < b;
    if (n.id === "bills") {
        const d30 = new Date(day0);
        d30.setDate(d30.getDate() + 30);
        const m0 = new Date(day0);
        m0.setDate(1);
        const due = items.filter((it) => !it.done && !!it.dueAt && it.dueAt < d30.getTime() / 1000);
        const late = due.filter((it) => it.dueAt! < now).length;
        const paid = items.reduce((k, it) => {
            const log = it.occurrenceLog ?? [], stamped = new Set(log.filter(e => e.state === "done").map(e => e.recordedAt));
            return k + log.filter(e => e.state === "done" && within(e.recordedAt, m0.getTime() / 1000, s1)).length
                + (it.history ?? []).filter(t => !stamped.has(t) && within(t, m0.getTime() / 1000, s1)).length
                + (it.done && !stamped.has(it.doneAt!) && !it.history?.includes(it.doneAt!) && log.at(-1)?.state !== "skipped" && within(it.doneAt, m0.getTime() / 1000, s1) ? 1 : 0);
        }, 0);
        if (!due.length && !paid)
            return null;
        const total = totalOf(due.map((it) => it.amount ?? "").filter(Boolean));
        return [due.length ? `${due.length} to pay in the next 30 days` : "Nothing to pay in the next 30 days", late ? `${late} overdue` : "", total, paid ? `${paid} paid this month` : ""].filter(Boolean).join(" · ");
    }
    if (n.id === "medicine" || n.id === "daily") {
        const day = dayOf(items, now);
        if (!day.total)
            return null;
        return `Today: ${day.done} of ${day.total} ${n.done.toLowerCase()}${day.skipped ? ` · ${day.skipped} skipped` : ""}`;
    }
    return null;
}
export function dayOf(items: Item[], now: number, fresh?: (it: Item) => boolean) {
    const day0 = new Date(now * 1000);
    day0.setHours(0, 0, 0, 0);
    const day1 = new Date(day0);
    day1.setDate(day1.getDate() + 1);
    const s0 = day0.getTime() / 1000, s1 = day1.getTime() / 1000;
    let done = 0, skipped = 0, left = 0;
    for (const it of items) {
        const state = dayStateOf(it, s0, s1, now, fresh?.(it));
        if (state === "done")
            done++;
        else if (state === "skipped")
            skipped++;
        else if (state)
            left++;
    }
    return { s0, s1, done, skipped, left, total: done + skipped + left };
}

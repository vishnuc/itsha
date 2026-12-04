import config from "../../../local/adapters/unit_cd9adae733bcf7e7.ts";
import type { ReminderRepeat } from "./list-data.ts";
let dateOrder: {
    locale: string;
    dayFirst: boolean;
} | undefined;
function localDayFirst() {
    const locale = typeof navigator === "undefined" ? "" : navigator.language;
    if (dateOrder?.locale !== locale) {
        const parts = new Intl.DateTimeFormat(locale || undefined).formatToParts(new Date(2000, 0, 2)).map(x => x.type);
        dateOrder = { locale, dayFirst: parts.indexOf("day") < parts.indexOf("month") };
    }
    return dateOrder.dayFirst;
}
export const KINDS = ["todo", "grocery", "reminder"] as const;
export type Kind = (typeof KINDS)[number];
export const isKind = (v: unknown): v is Kind => typeof v === "string" && (KINDS as readonly string[]).includes(v);
export type Item = import("./todo-details.ts").TaskDetails & {
    id: string;
    clientRequestId?: string;
    local_3e860f41a5ea?: import("./social-content.ts").Local_0e42875736f9;
    reminderOrder?: import("./reminder-order.ts").ReminderOrder;
    kind: Kind;
    text: string;
    done: boolean;
    doneAt: number | null;
    dueAt: number | null;
    qty: string | null;
    section: string | null;
    day: string | null;
    slot: string | null;
    parentId: string | null;
    priority: number | null;
    position: number;
    createdAt: number;
    by?: string | null;
    doneBy?: string | null;
    repeat?: ReminderRepeat | null;
    anchor?: number;
    history?: number[];
    completionCount?: number;
    timeZone?: string | null;
    every?: number;
    lead?: number;
    amount?: string;
    year?: number;
    skips?: number[];
    time?: string | null;
    mins?: number | null;
    colour?: string | null;
    place?: string | null;
    who?: string | null;
    f?: Record<string, string | number | boolean> | null;
};
export const QTY_MAX = 20;
export function cleanShort(v: unknown, max: number): string | null {
    if (typeof v !== "string")
        return null;
    const t = v.replace(/\s+/g, " ").trim().slice(0, max);
    return t ? t : null;
}
export type Entry = {
    id: string;
    at: number;
    value: number | null;
    unit: string | null;
    tag: string | null;
    text: string | null;
    createdAt: number;
    by?: string | null;
    from?: number | null;
    rating?: number | null;
};
export const DURATION_MAX_S = 3 * 86400;
export function cleanRating(v: unknown): number | null | "invalid" {
    if (v === undefined || v === null || v === "")
        return null;
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
    return Number.isInteger(n) && n >= 1 && n <= 5 ? n : "invalid";
}
export type Page = {
    id: string;
    text: string;
    colour: string | null;
    pinned?: boolean;
    position?: number;
    createdAt: number;
    updatedAt: number;
    by?: string | null;
    audio?: NoteAudio | null;
};
export type NoteAudio = {
    id: string;
    ms: number;
};
const AUDIO_ID = /^au_[0-9a-f]{20}$/;
export function cleanNoteAudio(v: unknown, maxMs: number): NoteAudio | null | undefined {
    if (v === undefined)
        return undefined;
    if (v === null || typeof v !== "object" || Array.isArray(v))
        return null;
    const o = v as Record<string, unknown>;
    if (typeof o.id !== "string" || !AUDIO_ID.test(o.id))
        return null;
    const ms = Math.round(Number(o.ms));
    if (!Number.isFinite(ms) || ms < 0 || ms > maxMs)
        return null;
    return { id: o.id, ms };
}
export const TAG_MAX = 24;
export const ENTRIES_MAX = config.toolDataLimits.entriesPerTracker;
export const VALUE_MAX = 1e9;
export function cleanValue(v: unknown): number | null | "invalid" {
    if (v === undefined || v === null || v === "")
        return null;
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.trim()) : NaN;
    if (!Number.isFinite(n) || Math.abs(n) > VALUE_MAX)
        return "invalid";
    return Math.round(n * 100) / 100;
}
export const TEXT_MAX = 500;
export const ITEMS_MAX = config.toolDataLimits.itemsPerList;
export const ITEM_BODY_MAX_BYTES = 4 * 1024;
export function cleanText(v: unknown): string | null {
    if (typeof v !== "string")
        return null;
    const t = v.replace(/\s+/g, " ").trim().slice(0, TEXT_MAX);
    return t ? t : null;
}
const WEEKDAY_WORDS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
function parseClock(raw: string): number | null {
    const m = raw.match(/^(?:at\s+)?(\d{1,2})(?::|\.)?(\d{2})?\s*(am|pm)?$/i);
    if (!m)
        return null;
    let h = parseInt(m[1], 10);
    const min = m[2] ? parseInt(m[2], 10) : 0;
    const mer = m[3]?.toLowerCase();
    if (min > 59)
        return null;
    if (mer) {
        if (h < 1 || h > 12)
            return null;
        h = (h % 12) + (mer === "pm" ? 12 : 0);
    }
    else if (h > 23)
        return null;
    else if (!m[2])
        return null;
    return h * 60 + min;
}
export type ParsedDate = {
    text: string;
    at: number;
    phrase: string;
} | null;
export function parseWhen(input: string, now = new Date(), withTime = false): ParsedDate {
    const line = input.replace(/\s+/g, " ").trim();
    if (!line)
        return null;
    const words = line.split(" ");
    for (let take = Math.min(6, words.length - 1); take >= 1; take--) {
        const phrase = words.slice(words.length - take).join(" ");
        const rest = words.slice(0, words.length - take).join(" ").replace(/[,\u2013-]\s*$/, "").replace(/\s+(?:on|at|by)$/i, "").trim();
        if (!rest)
            continue;
        const at = phraseToDate(phrase.toLowerCase(), now, withTime);
        if (at)
            return { text: rest, at: Math.floor(at.getTime() / 1000), phrase };
    }
    return null;
}
const EVERY_DAY = /^(?:(.*\S)\s+)?every\s+(sun|mon|tue|wed|thu|fri|sat)(?:day|nesday|sday|rsday|urday|s|r|rs)?s?$/i;
export function everyWeekday(input: string): {
    text: string;
    weekday: number;
    word: string;
} | null {
    const m = input.replace(/\s+/g, " ").trim().match(EVERY_DAY);
    if (!m || !m[1])
        return null;
    const weekday = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(m[2].toLowerCase());
    return { text: m[1].replace(/[,\u2013-]\s*$/, "").trim(), weekday, word: ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][weekday] };
}
export function parseWhenFirst(input: string, now = new Date(), withTime = false): ParsedDate {
    const words = input.replace(/\s+/g, " ").trim().split(" ");
    for (let take = Math.min(6, words.length - 1); take >= 1; take--) {
        const phrase = words.slice(0, take).join(" ").replace(/[,:;–-]+$/, "");
        const rest = words.slice(take).join(" ").replace(/^[,:;–-]+\s*/, "").trim();
        if (!phrase || !rest)
            continue;
        if (take === 1 && /^(?:sun|sat)$/i.test(phrase))
            continue;
        const p = phrase.toLowerCase();
        const at = phraseToDate(p, now, withTime) ?? (/^(?:on|at|by) /.test(p) ? phraseToDate(p.slice(3), now, withTime) : null);
        if (at)
            return { text: rest, at: Math.floor(at.getTime() / 1000), phrase };
    }
    return null;
}
const DAY_PARTS: Record<string, number> = { morning: 9 * 60, afternoon: 15 * 60, evening: 18 * 60 };
const MONTH_WORDS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const monthOf = (w: string) => { const i = MONTH_WORDS.indexOf(w.slice(0, 3)); return i >= 0 && (w.length === 3 || w === w.slice(0, 3) + ["uary", "ruary", "ch", "il", "", "e", "y", "ust", "tember", "ober", "ember", "ember"][i] || (i === 8 && w === "sept")) ? i : -1; };
function phraseToDate(p: string, now: Date, withTime: boolean): Date | null {
    const d = new Date(now);
    d.setSeconds(0, 0);
    const minutes = p.match(/^in (\d{1,3}) (min|mins|minute|minutes)$/);
    if (minutes) {
        const x = new Date(d);
        x.setMinutes(x.getMinutes() + parseInt(minutes[1], 10));
        return x;
    }
    let clock: number | null = null;
    const yearEnds = /(?:^|\s)(?:\d{1,2} [a-z]{3,9}|[a-z]{3,9} \d{1,2},?) \d{4}$/.test(p) || /(?:^|\s)\d{1,2}\/\d{1,2}[\/ ]\d{4}$/.test(p);
    const atIdx = yearEnds ? -1 : p.search(/\b(?:at\s+)?\d{1,2}(?::|\.)?\d{0,2}\s*(?:am|pm)?$/i);
    if (atIdx >= 0) {
        const c = parseClock(p.slice(atIdx).trim());
        if (c !== null) {
            clock = c;
            p = p.slice(0, atIdx).trim();
        }
    }
    const named = clock === null ? p.match(/^(?:(.*\S)\s+)?(noon|midday|midnight)$/) : null;
    if (named) {
        const before = named[1] ?? "", said = /(?:^|\s)at$/.test(before), day = before.replace(/(?:^|\s)at$/, "").trim();
        if (said || day) {
            clock = named[2] === "midnight" ? 0 : 12 * 60;
            p = day;
        }
    }
    const comingMidnight = !!named && clock === 0 && !p;
    const recentlyPast = (x: Date) => !withTime && now.getTime() - x.getTime() <= 62 * 86400000;
    const setTime = (dd: Date) => {
        if (clock !== null)
            dd.setHours(Math.floor(clock / 60), clock % 60, 0, 0);
        else if (withTime)
            dd.setHours(9, 0, 0, 0);
        else
            dd.setHours(23, 59, 0, 0);
        return dd;
    };
    let part = false;
    const partMatch = clock === null ? p.match(/^(?:(.*?)\s+)?(?:this |in the )?(morning|afternoon|evening)$/) : null;
    if (partMatch) {
        clock = DAY_PARTS[partMatch[2]];
        p = (partMatch[1] ?? "").replace(/^this$/, "").trim();
        part = true;
    }
    if (!p && part) {
        const x = setTime(new Date(d));
        if (x <= now)
            x.setDate(x.getDate() + 1);
        return x;
    }
    if (!p) {
        if (clock === null)
            return null;
        const x = setTime(new Date(d));
        if ((withTime || comingMidnight) && x <= now)
            x.setDate(x.getDate() + 1);
        return x;
    }
    if (p === "today")
        return setTime(new Date(d));
    const nth = p.match(/^(?:on )?(?:the )?(\d{1,2})(?:st|nd|rd|th)(?: of)?( next month)?$/) ?? p.match(/^next month (?:on )?(?:the )?(\d{1,2})(?:st|nd|rd|th)?$/);
    if (nth) {
        const day = parseInt(nth[1], 10), nextMonth = !!nth[2] || p.startsWith("next month");
        if (day < 1 || day > 31)
            return null;
        const on = (monthsAhead: number) => {
            const x = new Date(d);
            x.setDate(1);
            x.setMonth(x.getMonth() + monthsAhead);
            x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()));
            return setTime(x);
        };
        if (nextMonth)
            return on(1);
        const here = on(0);
        return here > now ? here : on(1);
    }
    const dm = p.match(/^(?:the )?(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([a-z]{3,9})(?: (\d{4}))?$/), md = p.match(/^([a-z]{3,9}) (?:the )?(\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/);
    if (dm || md) {
        const day = parseInt((dm ? dm[1] : md![2]), 10), month = monthOf(dm ? dm[2] : md![1]), year = (dm ? dm[3] : md![3]) ? parseInt((dm ? dm[3] : md![3])!, 10) : null;
        if (month >= 0 && day >= 1 && day <= 31) {
            const x = new Date(d);
            x.setFullYear(year ?? x.getFullYear(), month, day);
            if (x.getMonth() !== month)
                return null;
            setTime(x);
            if (year === null && x < now && !recentlyPast(x))
                x.setFullYear(x.getFullYear() + 1);
            return x;
        }
    }
    const num = p.match(/^(on |by |due )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2})| (\d{4}))?$/);
    if (num && (num[1] || num[4] || num[5])) {
        const a = parseInt(num[2], 10), b = parseInt(num[3], 10), y = num[4] ?? num[5], year = y ? (y.length === 2 ? 2000 : 0) + parseInt(y, 10) : null;
        const dayFirst = a > 12 ? true : b > 12 ? false : localDayFirst();
        const day = dayFirst ? a : b, month = (dayFirst ? b : a) - 1;
        if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
            const x = new Date(d);
            x.setFullYear(year ?? x.getFullYear(), month, day);
            if (x.getMonth() !== month)
                return null;
            setTime(x);
            if (year === null && x < now && !recentlyPast(x))
                x.setFullYear(x.getFullYear() + 1);
            return x;
        }
    }
    if (p === "tonight") {
        const x = new Date(d);
        x.setHours(20, 0, 0, 0);
        return clock === null ? x : setTime(x);
    }
    if (p === "tomorrow" || p === "tmr") {
        const x = new Date(d);
        x.setDate(x.getDate() + 1);
        return setTime(x);
    }
    if (p === "next week") {
        const x = new Date(d);
        x.setDate(x.getDate() + 7);
        return setTime(x);
    }
    if (p === "next month") {
        const x = new Date(d);
        x.setMonth(x.getMonth() + 1);
        return setTime(x);
    }
    const inN = p.match(/^in (\d{1,3}) (day|days|week|weeks|hour|hours)$/);
    if (inN) {
        const n = parseInt(inN[1], 10);
        const x = new Date(d);
        if (inN[2].startsWith("hour")) {
            x.setHours(x.getHours() + n);
            return clock === null ? x : setTime(x);
        }
        x.setDate(x.getDate() + n * (inN[2].startsWith("week") ? 7 : 1));
        return setTime(x);
    }
    const wd = p.replace(/^(next|on) /, "");
    const idx = WEEKDAY_WORDS.findIndex((w) => w === wd || w.slice(0, 3) === wd);
    if (idx >= 0) {
        const x = new Date(d);
        let delta = (idx - x.getDay() + 7) % 7;
        if (delta === 0 || p.startsWith("next "))
            delta = delta === 0 ? 7 : delta;
        x.setDate(x.getDate() + delta);
        return setTime(x);
    }
    return null;
}
const DUE_MIN = Date.UTC(2000, 0, 1) / 1000;
const DUE_MAX = Date.UTC(2100, 0, 1) / 1000;
export function cleanDue(v: unknown): number | null | undefined | "invalid" {
    if (v === undefined)
        return undefined;
    if (v === null || v === "")
        return null;
    let n: number;
    if (typeof v === "string") {
        const t = v.trim();
        const ms = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(t) ? `${t}T23:59:00` : t);
        if (!Number.isFinite(ms))
            return "invalid";
        n = Math.floor(ms / 1000);
    }
    else if (typeof v === "number" && Number.isFinite(v)) {
        n = Math.floor(v);
    }
    else
        return "invalid";
    return n >= DUE_MIN && n <= DUE_MAX ? n : "invalid";
}

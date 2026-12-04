import type { Item } from "../../items.ts";
import { everyOf, nextReminderAt, repeatText, type ReminderRepeat } from "../../list-data.ts";
export type RepeatRule = {
    weekdays?: number[];
    ordinal?: {
        week: number;
        weekday: number;
    };
    endCount?: number;
    endDate?: string;
    afterCompletion?: boolean;
};
export type ReminderFields = {
    leads?: number[];
    repeatRule?: RepeatRule;
    seriesCount?: number;
    dom?: number;
    dose?: string;
    occurrenceLog?: {
        at: number;
        recordedAt: number;
        state: "done" | "skipped";
        dose?: string;
        amount?: string;
    }[];
};
export type ReminderItem = Item & ReminderFields;
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export function cleanRepeatRule(value: unknown, repeat: unknown): RepeatRule | undefined {
    if (value === null || value === undefined)
        return undefined;
    if (!value || typeof value !== "object" || Array.isArray(value))
        throw Error("Choose a repeat rule.");
    const src = value as Record<string, unknown>, out: RepeatRule = {};
    if (!["daily", "weekdays", "weekly", "biweekly", "monthly", "yearly"].includes(String(repeat)))
        throw Error("Choose a repeat before adding repeat details.");
    if (src.weekdays !== undefined) {
        if (!["weekly", "biweekly"].includes(String(repeat)) || !Array.isArray(src.weekdays) || !src.weekdays.length || src.weekdays.length > 7 || src.weekdays.some(n => !Number.isInteger(n) || n < 1 || n > 7))
            throw Error("Choose weekdays for a weekly repeat.");
        out.weekdays = [...new Set(src.weekdays as number[])].sort((a, b) => a - b);
    }
    if (src.ordinal !== undefined) {
        const o = src.ordinal as Record<string, unknown> | null;
        if (repeat !== "monthly" || !o || ![-1, 1, 2, 3, 4, 5].includes(Number(o.week)) || !Number.isInteger(o.week) || !Number.isInteger(o.weekday) || Number(o.weekday) < 1 || Number(o.weekday) > 7)
            throw Error("Choose a monthly weekday.");
        out.ordinal = { week: Number(o.week), weekday: Number(o.weekday) };
    }
    if (out.weekdays && out.ordinal)
        throw Error("Choose one repeat pattern.");
    if (src.endCount !== undefined) {
        if (!Number.isInteger(src.endCount) || Number(src.endCount) < 1 || Number(src.endCount) > 10000)
            throw Error("End after 1 to 10,000 occurrences.");
        out.endCount = Number(src.endCount);
    }
    if (src.endDate !== undefined) {
        const d = String(src.endDate);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !Number.isFinite(Date.parse(d)) || new Date(d).toISOString().slice(0, 10) !== d)
            throw Error("Choose a valid end date.");
        out.endDate = d;
    }
    if (out.endCount && out.endDate)
        throw Error("Choose an end date or a number of occurrences.");
    if (src.afterCompletion === true) {
        if (!["daily", "weekly", "biweekly", "monthly", "yearly"].includes(String(repeat)) || out.ordinal || out.weekdays)
            throw Error("Use a day, week, month or year interval after completion.");
        out.afterCompletion = true;
    }
    return Object.keys(out).length ? out : undefined;
}
function zoneClock(zone = "UTC") {
    let fmt: Intl.DateTimeFormat;
    try {
        fmt = new Intl.DateTimeFormat("en", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    }
    catch {
        return zoneClock("UTC");
    }
    const wall = (at: number) => {
        const p = Object.fromEntries(fmt.formatToParts(new Date(at * 1000)).map(p => [p.type, p.value]));
        return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) / 1000;
    };
    const instant = (target: number) => {
        let x = target;
        const seen: number[] = [];
        for (let i = 0; i < 5; i++) {
            const y = target - (wall(x) - x);
            if (y === x)
                return x;
            if (seen.includes(y))
                return Math.max(x, y);
            seen.push(x);
            x = y;
        }
        return x;
    };
    return { wall, instant };
}
export function reminderDate(at: number, zone?: string): string {
    const d = new Date(zoneClock(zone).wall(at) * 1000);
    return d.toISOString().slice(0, 10);
}
export function nextOccurrence(at: number, repeat: ReminderRepeat, now: number, zone?: string, dom?: number, every?: number | null, rule?: RepeatRule, consumed = 0, completedAt = now): number | null {
    if (!rule)
        return nextReminderAt(at, repeat, now, zone, dom, every);
    if (rule.endCount && consumed >= rule.endCount)
        return null;
    const { wall, instant } = zoneClock(zone);
    const day = 86400, clockOf = (t: number) => ((wall(t) % day) + day) % day;
    const base = rule?.afterCompletion ? zone ? instant(Math.floor(wall(completedAt) / day) * day + clockOf(at)) : completedAt : at;
    const o = new Date(wall(base) * 1000), floor = Math.max(now, base);
    let next: number;
    if (rule?.weekdays?.length && (repeat === "weekly" || repeat === "biweekly")) {
        const start = Math.floor(wall(base) / day), monday = start - ((o.getUTCDay() + 6) % 7);
        const weeks = repeat === "biweekly" ? 2 : everyOf(repeat, every);
        const from = Math.max(start, Math.floor(wall(floor) / day)), clock = wall(base) - start * day;
        next = Infinity;
        for (let i = 0; i <= weeks * 7 + 7; i++) {
            const date = from + i, week = Math.floor((date - monday) / 7), wd = ((new Date(date * day * 1000).getUTCDay() + 6) % 7) + 1;
            if (week % weeks || !rule.weekdays.includes(wd))
                continue;
            const candidate = instant(date * day + clock);
            if (candidate > floor) {
                next = candidate;
                break;
            }
        }
    }
    else if (rule?.ordinal && repeat === "monthly") {
        const n = new Date(wall(floor) * 1000), step = everyOf(repeat, every), ordinal = rule.ordinal;
        const behind = (n.getUTCFullYear() - o.getUTCFullYear()) * 12 + n.getUTCMonth() - o.getUTCMonth();
        next = Infinity;
        for (let k = Math.max(0, Math.floor(behind / step)); k < Math.max(0, Math.floor(behind / step)) + 4800; k++) {
            const m = o.getUTCMonth() + k * step, y = o.getUTCFullYear(), first = new Date(Date.UTC(y, m, 1)), last = new Date(Date.UTC(y, m + 1, 0));
            const iso = (d: Date) => (d.getUTCDay() + 6) % 7 + 1;
            const date = ordinal.week === -1 ? last.getUTCDate() - (iso(last) - ordinal.weekday + 7) % 7 : 1 + (ordinal.weekday - iso(first) + 7) % 7 + 7 * (ordinal.week - 1);
            if (date > last.getUTCDate())
                continue;
            const candidate = instant(Date.UTC(y, m, date, o.getUTCHours(), o.getUTCMinutes(), o.getUTCSeconds()) / 1000);
            if (candidate > floor) {
                next = candidate;
                break;
            }
        }
    }
    else
        next = nextReminderAt(base, repeat, now, zone, rule?.afterCompletion ? o.getUTCDate() : dom, every);
    return !Number.isFinite(next) || (rule?.endDate && reminderDate(next, zone) > rule.endDate) ? null : next;
}
export function scheduleWords(it: ReminderItem): string {
    if (!it.repeat)
        return "";
    const r = it.repeatRule;
    const nth = ["", "1st", "2nd", "3rd", "4th", "5th"];
    return [repeatText(it.repeat, it.every), r?.weekdays?.map(d => WEEKDAYS[d - 1]).join(", "), r?.ordinal ? `${r.ordinal.week === -1 ? "last" : nth[r.ordinal.week]} ${WEEKDAYS[r.ordinal.weekday - 1]}` : "", r?.afterCompletion ? "after completion" : "", r?.endCount ? `${Math.max(0, r.endCount - (it.seriesCount ?? 0))} left` : r?.endDate ? `until ${r.endDate}` : ""].filter(Boolean).join(" · ");
}
export const alertLeads = (it: Pick<ReminderItem, "leads" | "lead">): number[] => it.leads ?? (it.lead ? [it.lead] : []);

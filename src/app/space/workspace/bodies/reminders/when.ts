import { alertLeads, type ReminderItem as Item } from "./schedule.ts";
import { REPEAT_WORDS, everyOf, type ReminderRepeat } from "../../list-data.ts";
export type Group = "overdue" | "today" | "tomorrow" | "coming" | "week" | "later" | "none" | "done";
export const GROUP_TITLE: Record<Group, string> = {
    overdue: "Overdue", today: "Today", tomorrow: "Tomorrow", coming: "Coming up", week: "This week", later: "Later", none: "No date", done: "Done",
};
export const GROUP_ORDER: Group[] = ["overdue", "today", "tomorrow", "coming", "week", "later", "none", "done"];
const dayStart = (s: number, plus = 0) => { const d = new Date(s * 1000); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + plus); return d.getTime() / 1000; };
export function groupOf(it: Item, now: number): Group {
    if (it.done)
        return "done";
    if (!it.dueAt)
        return "none";
    if (it.dueAt < now)
        return "overdue";
    if (it.dueAt < dayStart(now, 1))
        return "today";
    if (it.dueAt < dayStart(now, 2))
        return "tomorrow";
    if (Math.max(0, ...alertLeads(it)) && it.dueAt - Math.max(0, ...alertLeads(it)) <= now)
        return "coming";
    if (it.dueAt < dayStart(now, 7))
        return "week";
    return "later";
}
export type DayState = "done" | "skipped" | "late" | "next";
export function dayStateOf(it: Item, s0: number, s1: number, now: number, fresh = false): DayState | null {
    const inDay = (t: number | null | undefined) => !!t && t >= s0 && t < s1;
    const recorded = it.occurrenceLog?.filter(e => inDay(e.at)).at(-1);
    if (recorded && (it.done || !inDay(it.anchor ?? it.dueAt)))
        return recorded.state === "skipped" ? "skipped" : "done";
    if (it.done)
        return fresh || inDay(it.doneAt) ? "done" : null;
    const moved = !!it.repeat && (it.dueAt ?? 0) >= s1;
    if (moved && (it.history ?? []).some(inDay))
        return "done";
    if (moved && (it.skips ?? []).some(inDay))
        return "skipped";
    if (inDay(it.dueAt))
        return (it.dueAt ?? 0) <= now ? "late" : "next";
    return null;
}
export const minuteOfDay = (at: number) => { const d = new Date(at * 1000); return d.getHours() * 60 + d.getMinutes(); };
export function dayWords(it: Item, state: DayState, now: number, doneWord: string): {
    text: string;
    tone: "soon" | "late" | "good" | "plain";
} {
    if (state === "skipped")
        return { text: "Skipped", tone: "plain" };
    if (state === "done") {
        const t = it.done ? it.doneAt : it.history?.[it.history.length - 1];
        return { text: t ? `${doneWord} ${clockOf(t)}` : `${doneWord} just now`, tone: "good" };
    }
    if (it.dueAt && dayOnly(it.dueAt))
        return { text: "", tone: "plain" };
    const mins = Math.round(((it.dueAt ?? now) - now) / 60);
    if (state === "late")
        return { text: mins > -1 ? "Due now" : mins > -60 ? `Due ${-mins} min ago` : `Due ${Math.round(-mins / 60)} h ago`, tone: "late" };
    return mins < 60 ? { text: `In ${Math.max(1, mins)} min`, tone: "soon" } : { text: "", tone: "plain" };
}
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const shortDateFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const yearDateFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const overdueDateFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });
export const dayOnly = (at: number) => { const d = new Date(at * 1000); return d.getHours() === 23 && d.getMinutes() === 59; };
export const clockOf = (at: number) => timeFmt.format(at * 1000);
const dateOf = (at: number, now: number) => {
    const d = new Date(at * 1000);
    return (d.getFullYear() === new Date(now * 1000).getFullYear() ? shortDateFmt : yearDateFmt).format(d);
};
export function whenText(it: Item, now: number, dateOnly = false): {
    text: string;
    tone: "soon" | "late" | "plain";
} {
    const at = it.dueAt;
    if (!at)
        return { text: "", tone: "plain" };
    const g = groupOf(it, now), only = dayOnly(at) || (dateOnly && g !== "today" && g !== "tomorrow" && g !== "overdue");
    if (g === "coming") {
        const soon = at < dayStart(now, 7);
        return { text: soon ? `${weekdayFmt.format(at * 1000)}${only ? "" : ` ${clockOf(at)}`}` : only ? dateOf(at, now) : `${dateOf(at, now)}, ${clockOf(at)}`, tone: "soon" };
    }
    if (g === "done")
        return { text: it.doneAt ? `Done ${new Date(it.doneAt * 1000).toDateString() === new Date(now * 1000).toDateString() ? clockOf(it.doneAt) : dateOf(it.doneAt, now)}` : "Done", tone: "plain" };
    if (g === "overdue") {
        const mins = Math.floor((now - at) / 60);
        if (!only && mins < 60)
            return { text: mins <= 0 ? "Now" : `${mins} min ago`, tone: "late" };
        const day = at >= dayStart(now) ? "Today" : at >= dayStart(now, -1) ? "Yesterday" : overdueDateFmt.format(at * 1000);
        return { text: only ? day : `${day}, ${clockOf(at)}`, tone: "late" };
    }
    if (!only && at - now < 3600)
        return { text: `In ${Math.max(1, Math.ceil((at - now) / 60))} min`, tone: "soon" };
    if (g === "today" || g === "tomorrow")
        return { text: only ? "Any time" : clockOf(at), tone: "plain" };
    if (g === "week")
        return { text: `${weekdayFmt.format(at * 1000)}${only ? "" : ` ${clockOf(at)}`}`, tone: "plain" };
    return { text: only ? dateOf(at, now) : `${dateOf(at, now)}, ${clockOf(at)}`, tone: "plain" };
}
export function shortWhen(at: number, now: number) {
    const d0 = dayStart(now), d = dayStart(at);
    const day = d === d0 ? "Today" : d === dayStart(now, 1) ? "Tomorrow" : d < dayStart(now, 7) && d > d0 ? weekdayFmt.format(at * 1000) : dateOf(at, now);
    return dayOnly(at) ? day : `${day} ${clockOf(at)}`;
}
export const repeatWords = (r: ReminderRepeat | null | undefined) => (r ? REPEAT_WORDS[r] : null);
export const hmParts = (hhmm: string): [
    number,
    number
] => { const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm); const h = Number(match?.[1]), m = Number(match?.[2]); return match && h <= 23 && m <= 59 ? [h, m] : [9, 0]; };
export const hasClock = (phrase: string) => /\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|\b\d{1,2}[:.]\d{2}\b|\b(?:morning|afternoon|evening|tonight|noon|midday|midnight)\b|\bin \d{1,3} (?:min|mins|minute|minutes|hour|hours)\b/i.test(phrase);
export function snoozeChoices(now: number, morning = "09:00"): {
    label: string;
    at: number;
}[] {
    const [mh, mm] = hmParts(morning);
    const tomorrow9 = new Date(now * 1000);
    tomorrow9.setDate(tomorrow9.getDate() + 1);
    tomorrow9.setHours(mh, mm, 0, 0);
    const round = (s: number) => Math.ceil(s / 60) * 60;
    return [
        { label: "15 minutes", at: round(now + 15 * 60) },
        { label: "1 hour", at: round(now + 3600) },
        { label: "3 hours", at: round(now + 3 * 3600) },
        { label: "Tomorrow", at: tomorrow9.getTime() / 1000 }
    ];
}
const WD = "monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun";
const NUMS = "\\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve";
const REPEATS = `every\\s+(day|weekdays?|week|fortnight|other\\s+(?:day|week|month|year)|(?:${NUMS})\\s+(?:days?|weeks?|months?|years?)|month|year|${WD})`;
const REPEAT_RE = new RegExp(`\\s+(?:${REPEATS}|(daily|weekly|monthly|yearly))(?=\\s+(?:at|on|from)\\b|\\s+\\d|\\s*$)`, "i");
const LEAD_REPEAT_RE = new RegExp(`^${REPEATS}\\b[,:]?\\s+`, "i");
type Heard = {
    text: string;
    at: number;
    phrase: string;
} | null;
export function readReminder(draft: string, now: number, literal: boolean, parse: (text: string, now: Date, first: boolean) => Heard) {
    let text = draft.replace(/\s+/g, " ").trim();
    if (literal)
        return { text, at: null, phrase: null, repeat: null, every: 1 };
    let repeat: ReminderRepeat | null = null, every = 1, weekday: string | null = null, everyDay = false;
    const lead = text.match(LEAD_REPEAT_RE);
    const m = lead ?? text.match(REPEAT_RE);
    if (m && m.index !== undefined && (lead || m.index > 0)) {
        const w = (m[1] ?? m[2]).toLowerCase().replace(/\s+/g, " ");
        ({ repeat, every } = repeatOf(w));
        const day = new RegExp(`^(${WD})$`, "i").test(w) ? w : null;
        everyDay = !!day;
        if (lead) {
            text = text.slice(m[0].length);
            weekday = day;
        }
        else
            text = `${text.slice(0, m.index)}${day ? ` ${day}` : ""}${text.slice(m.index + m[0].length)}`;
        text = text.replace(/\s+/g, " ").trim();
    }
    const at = new Date(now * 1000);
    let heard = parse(text, at, false) ?? parse(text, at, true);
    if (weekday)
        heard = parse(heard ? `${heard.text} ${weekday} ${heard.phrase}` : `${text} ${weekday}`, at, false) ?? heard;
    if (everyDay && heard) {
        const earlier = new Date(heard.at * 1000);
        earlier.setDate(earlier.getDate() - 7);
        if (earlier.getTime() / 1000 > now)
            heard = { ...heard, at: Math.floor(earlier.getTime() / 1000) };
    }
    return { text: heard?.text ?? (weekday ? `${weekday} ${text}` : text), at: heard?.at ?? null, phrase: heard?.phrase ?? null, repeat, every };
}
const WORD_NUM: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
function repeatOf(w: string): {
    repeat: ReminderRepeat;
    every: number;
} {
    if (w === "day" || w === "daily")
        return { repeat: "daily", every: 1 };
    if (w.startsWith("weekday"))
        return { repeat: "weekdays", every: 1 };
    if (w === "week" || w === "weekly")
        return { repeat: "weekly", every: 1 };
    if (w === "fortnight")
        return { repeat: "biweekly", every: 1 };
    if (w === "month" || w === "monthly")
        return { repeat: "monthly", every: 1 };
    if (w === "year" || w === "yearly")
        return { repeat: "yearly", every: 1 };
    const m = w.match(/^(other|\S+) (day|week|month|year)s?$/);
    if (m) {
        const n = m[1] === "other" ? 2 : WORD_NUM[m[1]] ?? Number(m[1]);
        const repeat: ReminderRepeat = m[2] === "day" ? "daily" : m[2] === "week" ? "weekly" : m[2] === "month" ? "monthly" : "yearly";
        if (repeat === "weekly" && n === 2)
            return { repeat: "biweekly", every: 1 };
        return { repeat, every: everyOf(repeat, n) };
    }
    return { repeat: "weekly", every: 1 };
}
const CLOCK_T = "\\d{1,2}(?::\\d{2})?\\s*(?:am|pm|a\\.m\\.|p\\.m\\.)|\\d{1,2}:\\d{2}";
const TIMES_RE = new RegExp(`\\b(?:at\\s+)?((?:${CLOCK_T})(?:\\s*(?:,|&|\\band\\b|,\\s*and\\b)\\s*(?:${CLOCK_T}))+)(?![\\w:])`, "i");
export function splitTimes(draft: string): string[] {
    const m = draft.match(TIMES_RE);
    if (!m || m.index === undefined)
        return [draft];
    const times = [...new Set(m[1].split(/\s*(?:,\s*and\b|,|&|\band\b)\s*/i).map((t) => t.trim().toLowerCase().replace(/\s+/g, "")).filter(Boolean))];
    return times.map((t) => `${draft.slice(0, m.index)}at ${t}${draft.slice(m.index! + m[0].length)}`.replace(/\s+/g, " ").trim());
}
export const toLocalInput = (at: number | null | undefined) => {
    if (!at)
        return "";
    const d = new Date(at * 1000), p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const fromLocalInput = (v: string) => {
    if (!v)
        return null;
    const t = new Date(v).getTime();
    return Number.isFinite(t) ? Math.floor(t / 1000) : null;
};

import { choice, ids, integer, isoDate, record, text } from "../layout-kit/model.ts";
export type CalendarHoliday = {
    id: string;
    date: string;
    label: string;
};
export type CalendarNote = {
    month: string;
    text: string;
};
export type PrintCalendarDoc = {
    v: 1;
    title: string;
    mode: "month" | "year";
    startYear: number;
    startMonth: number;
    weekStart: "mon" | "sun";
    size: "a4" | "letter";
    orientation: "portrait" | "landscape";
    notesLines: number;
    holidays: CalendarHoliday[];
    notes: CalendarNote[];
};
export const NOTES = "v:1; title<=80; mode:month|year (one or twelve monthly pages starting at startMonth/startYear); startYear integer1900..2199; startMonth integer1..12; weekStart:mon|sun; size:a4|letter; orientation:portrait|landscape; notesLines integer0..6. holidays array<=96 of {id?:string<=48,date:YYYY-MM-DD or empty,label:string<=60}; no automatic holidays or recurrence. notes array<=12 of {month:YYYY-MM,text:string<=300}, unique months, year1900..2200. IDs, weekdays, leap days and page count computed. Optional photos are local session attachments keyed YYYY-MM, never JSON or image URLs. All months print; year may cross into following year. Total<=16384 characters.";
export function readPrintCalendar(raw: unknown): PrintCalendarDoc {
    const o = record(raw), now = new Date(), id = ids(), seen = new Set<string>();
    return { v: 1, title: text(o.title, 80, "Printable calendar"), mode: choice(o.mode, ["month", "year"] as const, "month"), startYear: integer(o.startYear, 1900, 2199, now.getUTCFullYear()), startMonth: integer(o.startMonth, 1, 12, now.getUTCMonth() + 1),
        weekStart: choice(o.weekStart, ["mon", "sun"] as const, "mon"), size: choice(o.size, ["a4", "letter"] as const, "a4"), orientation: choice(o.orientation, ["portrait", "landscape"] as const, "portrait"), notesLines: integer(o.notesLines, 0, 6, 3),
        holidays: (Array.isArray(o.holidays) ? o.holidays : []).slice(0, 96).map((raw, i) => { const h = record(raw); return { id: id(h.id, i), date: isoDate(h.date), label: text(h.label, 60) }; }),
        notes: (Array.isArray(o.notes) ? o.notes : []).slice(0, 12).flatMap(raw => {
            const note = record(raw), month = typeof note.month === "string" && note.month.length === 7 ? note.month : "";
            if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month) || Number(month.slice(0, 4)) < 1900 || Number(month.slice(0, 4)) > 2200 || seen.has(month))
                return [];
            seen.add(month);
            return [{ month, text: text(note.text, 300) }];
        }),
    };
}
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function calendarMonths(doc: PrintCalendarDoc) {
    return Array.from({ length: doc.mode === "year" ? 12 : 1 }, (_, i) => {
        const date = new Date(Date.UTC(doc.startYear, doc.startMonth - 1 + i, 1)), year = date.getUTCFullYear(), month = date.getUTCMonth() + 1;
        return { year, month, key: `${year}-${String(month).padStart(2, "0")}`, label: `${MONTHS[month - 1]} ${year}` };
    });
}

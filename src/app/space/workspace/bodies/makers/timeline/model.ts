export type TimelineEvent = {
    id: string;
    date: string;
    end?: string;
    title: string;
    note?: string;
    color?: string;
};
export type TimelineDoc = {
    v: 1;
    title: string;
    orientation: "horizontal" | "vertical";
    scale: "proportional" | "even";
    events: TimelineEvent[];
};
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const str = (v: unknown, cap: number, fallback = "") => typeof v === "string" ? v.slice(0, cap).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "") : fallback;
export function timelineDate(raw: unknown): string {
    if (typeof raw !== "string" || !/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(raw) || Number(raw.slice(0, 4)) < 1)
        return "";
    const full = raw.length === 4 ? `${raw}-01-01` : raw.length === 7 ? `${raw}-01` : raw;
    const stamp = Date.parse(`${full}T00:00:00Z`);
    return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === full ? raw : "";
}
export function timelineStamp(date: string): number {
    const clean = timelineDate(date);
    return clean ? Date.parse(`${clean.length === 4 ? `${clean}-01-01` : clean.length === 7 ? `${clean}-01` : clean}T00:00:00Z`) : 0;
}
export function readTimeline(raw: unknown): TimelineDoc {
    const o = record(raw), used = new Set<string>();
    return { v: 1, title: str(o.title, 80, "Timeline"), orientation: o.orientation === "horizontal" ? "horizontal" : "vertical", scale: o.scale === "even" ? "even" : "proportional",
        events: Array.from((Array.isArray(o.events) ? o.events : []).slice(0, 200), (value, i) => {
            const e = record(value), proposed = str(e.id, 48);
            let id = /^[a-zA-Z0-9_-]{1,48}$/.test(proposed) ? proposed : `event-${i}`;
            for (let n = i; used.has(id); n++)
                id = `event-${n}`;
            used.add(id);
            const date = timelineDate(e.date), end = timelineDate(e.end), note = str(e.note, 1200), color = str(e.color, 7);
            return { id, date, title: str(e.title, 120), ...(end && date && timelineStamp(end) >= timelineStamp(date) ? { end } : {}), ...(note ? { note } : {}), ...(/^#[0-9a-f]{6}$/i.test(color) ? { color: color.toUpperCase() } : {}) };
        }),
    };
}
export function sortedEvents(doc: TimelineDoc): TimelineEvent[] { return doc.events.filter(e => e.date).slice().sort((a, b) => timelineStamp(a.date) - timelineStamp(b.date)); }
export const NOTES = "Timeline: {v:1,title:string<=80,orientation:horizontal|vertical (default vertical),scale:proportional|even (default proportional),events:[{id?:string<=48,date:YYYY|YYYY-MM|YYYY-MM-DD,end?:same date formats,title:string<=120,note?:string<=1200,color?:#RRGGBB}]<=200. Missing/duplicate ids are filled deterministically. Calendar dates years 0001..9999; invalid date becomes empty (kept as undated draft, omitted from SVG). End must be on/after date, otherwise dropped. Partial dates anchor to first day of year/month for positioning; supplied precision retained in labels. Events sort by start date on render, editor order retained; ranges render as bars, proportional scale uses calendar elapsed time, even uses equally spaced distinct start/end dates. Layout, pagination and positions computed, never stored. Saved document cap 16384 characters.";

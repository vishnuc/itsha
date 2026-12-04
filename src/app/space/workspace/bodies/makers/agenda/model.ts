import { writtenTime } from "../format.ts";
export type AgendaItem = {
    id: string;
    topic: string;
    owner: string;
    minutes: number;
    goal: "inform" | "discuss" | "decide";
    notes: string;
    done: boolean;
};
export type AgendaDoc = {
    v: 1;
    title: string;
    date: string;
    start: string;
    place: string;
    attendees: string;
    planned: number;
    page: "a4" | "letter";
    items: AgendaItem[];
};
export const NOTES = "v:1; title (80), date YYYY-MM-DD, start HH:MM, place (300), attendees (1000), planned minutes (0–1440; 0 means unspecified), page a4|letter (default a4), items (up to 50): {id?, topic (160), owner (100), minutes (0–1440), goal: inform|discuss|decide, notes (500), done: boolean}. Running times and total minutes are computed.";
const obj = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const str = (v: unknown, n: number) => typeof v === "string" ? v.slice(0, n) : "";
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1440, Math.floor(v))) : 0;
const date = (v: unknown) => { const s = typeof v === "string" ? v : ""; const t = /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(`${s}T00:00:00Z`) : NaN; return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s ? s : ""; };
export function readAgenda(raw: unknown): AgendaDoc {
    const o = obj(raw), used = new Set<string>();
    return { v: 1, title: typeof o.title === "string" ? str(o.title, 80) : "Meeting agenda", date: date(o.date), start: typeof o.start === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(o.start) ? o.start : "", place: str(o.place, 300), attendees: str(o.attendees, 1000), planned: num(o.planned), page: o.page === "letter" ? "letter" : "a4", items: (Array.isArray(o.items) ? o.items : []).slice(0, 50).map((v, i) => {
            const x = obj(v);
            let id = str(x.id, 48);
            if (!/^[\w-]+$/.test(id) || used.has(id)) {
                id = `item-${i}`;
                while (used.has(id))
                    id += "_";
            }
            used.add(id);
            return { id, topic: str(x.topic, 160), owner: str(x.owner, 100), minutes: num(x.minutes), goal: x.goal === "inform" || x.goal === "decide" ? x.goal : "discuss", notes: str(x.notes, 500), done: x.done === true };
        }) };
}
export function agendaTimes(doc: AgendaDoc): {
    starts: string[];
    total: number;
} {
    let offset = doc.start ? Number(doc.start.slice(0, 2)) * 60 + Number(doc.start.slice(3)) : 0;
    const starts = doc.items.map(item => { const day = Math.floor(offset / 1440), time = `${String(Math.floor(offset % 1440 / 60)).padStart(2, "0")}:${String(offset % 60).padStart(2, "0")}`; offset += item.minutes; return doc.start ? `${writtenTime(time)}${day ? ` (+${day}d)` : ""}` : "—"; });
    return { starts, total: doc.items.reduce((sum, item) => sum + item.minutes, 0) };
}

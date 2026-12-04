import { DEFAULT_GRID, SOMEDAY, WEEKDAYS, cleanOptions, cleanPriority, isIsoDay, CREATE_FORM_KINDS, isCreateFormKind, type ToolKind, type ToolOptions } from "./tools.ts";
import { cleanFieldDef, readFieldValues, type FieldDef, type FieldValue } from "./planner-fields.ts";
import { isHue } from "./tool-palette.ts";
import type { Item } from "./items.ts";
export const LIBRARY_TYPES = ["template", "block", "field"] as const;
export type LibraryType = (typeof LIBRARY_TYPES)[number];
export const isLibraryType = (v: unknown): v is LibraryType => (LIBRARY_TYPES as readonly unknown[]).includes(v);
export const LIBRARY_CAPS: Record<LibraryType, number> = Object.fromEntries(LIBRARY_TYPES.map(type => [type, Number.POSITIVE_INFINITY])) as Record<LibraryType, number>;
export const LIBRARY_MAX_BYTES = 65536, LIBRARY_MAX_LINES = 300;
export const LIBRARY_NAME_MAX = 60, LIBRARY_DESCRIPTION_MAX = 200;
export type LibraryEntry = {
    id: string;
    kind: ToolKind;
    type: LibraryType;
    name: string;
    description: string;
    updatedAt: number;
    rev?: number;
};
export const APP_KINDS = CREATE_FORM_KINDS;
export const isAppKind = isCreateFormKind;
export const libraryKind = (entry: {
    kind?: unknown;
}): ToolKind => isAppKind(entry.kind) ? entry.kind : "planner";
export type TemplateLine = {
    text: string;
    day?: string;
    d?: number;
    due?: number;
    slot?: string;
    section?: string;
    time?: string;
    mins?: number;
    colour?: string;
    place?: string;
    who?: string;
    notes?: string;
    links?: string[];
    qty?: string;
    priority?: number;
    f?: Record<string, FieldValue>;
    children?: {
        text: string;
    }[];
};
export type TemplatePayload = {
    v: 1;
    options: ToolOptions;
    lines?: TemplateLine[];
    span?: number;
};
export type BlockPayload = {
    v: 1;
    lines: TemplateLine[];
};
export type FieldPayload = {
    v: 1;
    field: FieldDef;
};
const DAY_MS = 86400000;
export const dayNumber = (iso: string) => Math.floor(Date.parse(`${iso}T12:00:00Z`) / DAY_MS);
export const isoOfDay = (n: number) => new Date(n * DAY_MS + DAY_MS / 2).toISOString().slice(0, 10);
export const addIsoDays = (iso: string, n: number) => isoOfDay(dayNumber(iso) + n);
const pad = (n: number) => String(n).padStart(2, "0");
export const localIso = (secs: number) => { const d = new Date(secs * 1000); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const localDueSecs = (iso: string) => Math.floor(new Date(`${iso}T23:59:00`).getTime() / 1000);
export const mondayOn = (iso: string) => addIsoDays(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
const short = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const OFFSET_MAX = 3660;
const offset = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && Math.abs(v) <= OFFSET_MAX ? v : undefined);
export function cleanLine(v: unknown): TemplateLine | null {
    if (!v || typeof v !== "object" || Array.isArray(v))
        return null;
    const o = v as Record<string, unknown>;
    const text = short(o.text, 200);
    if (!text)
        return null;
    const line: TemplateLine = { text };
    if (typeof o.day === "string" && (WEEKDAYS.includes(o.day) || o.day === "Today" || o.day === SOMEDAY))
        line.day = o.day;
    const d = offset(o.d);
    if (d !== undefined)
        line.d = d;
    const due = offset(o.due);
    if (due !== undefined)
        line.due = due;
    for (const k of ["slot", "section"] as const) {
        const s = short(o[k], 24);
        if (s)
            line[k] = s;
    }
    if (typeof o.time === "string" && CLOCK.test(o.time))
        line.time = o.time;
    if (typeof o.mins === "number" && Number.isInteger(o.mins) && o.mins >= 1 && o.mins <= 1440)
        line.mins = o.mins;
    if (isHue(o.colour))
        line.colour = o.colour;
    for (const k of ["place", "who"] as const) {
        const s = short(o[k], 40);
        if (s)
            line[k] = s;
    }
    if (typeof o.notes === "string" && o.notes.trim())
        line.notes = o.notes.slice(0, 6000);
    if (Array.isArray(o.links)) {
        const links = o.links.filter((x): x is string => typeof x === "string" && /^https?:\/\/\S{1,990}$/.test(x)).slice(0, 8);
        if (links.length)
            line.links = links;
    }
    const qty = short(o.qty, 20);
    if (qty)
        line.qty = qty;
    const pr = cleanPriority(o.priority);
    if (pr)
        line.priority = pr;
    const f = readFieldValues(o.f);
    if (f)
        line.f = f;
    if (Array.isArray(o.children)) {
        const kids = o.children.map((c) => short((c as {
            text?: unknown;
        })?.text, 200)).filter(Boolean).slice(0, 50).map((text) => ({ text }));
        if (kids.length)
            line.children = kids;
    }
    return line;
}
export function cleanLines(v: unknown): TemplateLine[] {
    const out: TemplateLine[] = [];
    let rows = 0;
    for (const x of Array.isArray(v) ? v : []) {
        const line = cleanLine(x);
        if (!line)
            continue;
        const n = 1 + (line.children?.length ?? 0);
        if (rows + n > LIBRARY_MAX_LINES)
            break;
        rows += n;
        out.push(line);
    }
    return out;
}
export function cleanPayload(type: LibraryType, v: unknown, kind: unknown = "planner"): TemplatePayload | BlockPayload | FieldPayload | null {
    if (!isLibraryType(type) || !isAppKind(kind) || (type !== "template" && kind !== "planner"))
        return null;
    const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
    if (o.v !== 1)
        return null;
    if (type === "field") {
        const field = cleanFieldDef(o.field);
        return field ? { v: 1, field } : null;
    }
    const lines = cleanLines(o.lines);
    if (type === "block")
        return lines.length ? { v: 1, lines } : null;
    if (!o.options || typeof o.options !== "object" || Array.isArray(o.options))
        return null;
    const options = cleanOptions(kind, o.options);
    delete options.range;
    delete options.madeFrom;
    if (options.local_0154264b9851)
        options.local_0154264b9851 = { ...options.local_0154264b9851, spent: 0, clips: {} };
    if (kind !== "planner")
        return { v: 1, options };
    const span = offset(o.span);
    return { v: 1, options, ...(lines.length ? { lines } : {}), ...(span && span > 0 ? { span } : {}) };
}
export type CaptureOptions = {
    lines: boolean;
    people: boolean;
};
export function firstDayOf(o: ToolOptions, items: readonly Item[]): string | null {
    if (o.period === "range" && o.range)
        return o.range.start;
    const days = items.flatMap((it) => [isIsoDay(it.day) ? it.day! : null, it.dueAt ? localIso(it.dueAt) : null]).filter((x): x is string => !!x).sort();
    if (!days.length)
        return null;
    return (o.grid ?? DEFAULT_GRID).rows === "week" && (o.listView ?? "grid") === "grid" ? mondayOn(days[0]) : days[0];
}
function lineOf(it: Item, first: string | null, fields: readonly FieldDef[], people: boolean): TemplateLine {
    const line: TemplateLine = { text: it.text };
    if (it.day) {
        if (isIsoDay(it.day)) {
            if (first)
                line.d = dayNumber(it.day) - dayNumber(first);
        }
        else
            line.day = it.day;
    }
    if (it.dueAt && first)
        line.due = dayNumber(localIso(it.dueAt)) - dayNumber(first);
    if (it.slot)
        line.slot = it.slot;
    if (it.section)
        line.section = it.section;
    if (it.time)
        line.time = it.time;
    if (it.mins)
        line.mins = it.mins;
    if (it.colour)
        line.colour = it.colour;
    if (it.place)
        line.place = it.place;
    if (people && it.who)
        line.who = it.who;
    if (it.notes)
        line.notes = it.notes;
    if (it.links?.length)
        line.links = it.links;
    if (it.qty)
        line.qty = it.qty;
    if (it.priority)
        line.priority = it.priority;
    const vals = it.f ? Object.entries(it.f).filter(([id]) => { const def = fields.find((x) => x.id === id); return def && (people || def.type !== "person"); }) : [];
    if (vals.length)
        line.f = Object.fromEntries(vals);
    return line;
}
export function linesOf(items: readonly Item[], o: ToolOptions, people: boolean, first = firstDayOf(o, items)): TemplateLine[] {
    const fields = o.fields ?? [];
    const tops = items.filter((it) => !it.parentId).sort((a, b) => a.position - b.position);
    return tops.map((it) => {
        const line = lineOf(it, first, fields, people);
        const kids = items.filter((k) => k.parentId === it.id).sort((a, b) => a.position - b.position).map((k) => ({ text: k.text }));
        if (kids.length)
            line.children = kids;
        return line;
    });
}
export function captureTemplate(o: ToolOptions, items: readonly Item[], opts: CaptureOptions): TemplatePayload {
    const options: ToolOptions = { ...o };
    delete options.range;
    delete options.madeFrom;
    const span = o.period === "range" && o.range ? dayNumber(o.range.end) - dayNumber(o.range.start) + 1 : undefined;
    const lines = opts.lines ? cleanLines(linesOf(items, o, opts.people)) : [];
    return { v: 1, options: cleanOptions("planner", options), ...(lines.length ? { lines } : {}), ...(span ? { span } : {}) };
}
export const needsStart = (p: TemplatePayload) => !!p.span || !!p.lines?.some((l) => l.d !== undefined || l.due !== undefined);
export function templateOptions(p: TemplatePayload, start: string | null, id?: string): ToolOptions {
    const o = cleanOptions("planner", { ...p.options, ...(id ? { madeFrom: id } : {}) });
    if (p.span && start)
        o.range = { start, end: addIsoDays(start, p.span - 1) };
    return o;
}
export function addItemOf(l: TemplateLine, start: string | null): Record<string, unknown> {
    const { d, due, day, f, children, ...rest } = l;
    const item: Record<string, unknown> = { ...rest };
    if (d !== undefined && start)
        item.day = addIsoDays(start, d);
    else if (day)
        item.day = day;
    if (due !== undefined && start)
        item.at = localDueSecs(addIsoDays(start, due));
    if (f)
        item.f = f;
    if (children?.length)
        item.children = children.map((c) => ({ text: c.text }));
    return item;
}
export function seedTemplate(p: TemplatePayload, start: string | null): {
    items: Record<string, unknown>[];
} | null {
    return p.lines?.length ? { items: p.lines.map((l) => addItemOf(l, start)) } : null;
}
export function blockRequest(p: BlockPayload, cell: {
    day?: string | null;
    slot?: string | null;
}, cols: readonly string[]): {
    items: Record<string, unknown>[];
} {
    return {
        items: p.lines.map((l) => {
            const item = addItemOf({ ...l, d: undefined, due: undefined }, null);
            const shift = l.d ?? 0;
            const day = cell.day ?? null;
            if (day && isIsoDay(day))
                item.day = addIsoDays(day, shift);
            else if (day && WEEKDAYS.includes(day))
                item.day = WEEKDAYS[(WEEKDAYS.indexOf(day) + shift % 7 + 7) % 7];
            else if (day)
                item.day = day;
            else
                delete item.day;
            const own = l.slot && cols.find((c) => c.toLowerCase() === l.slot!.toLowerCase());
            if (own)
                item.slot = own;
            else if (cell.slot)
                item.slot = cell.slot;
            else
                delete item.slot;
            return item;
        }),
    };
}
export function captureBlock(items: readonly Item[], o: ToolOptions): BlockPayload {
    const dated = items.map((it) => (isIsoDay(it.day) ? it.day! : null)).filter((x): x is string => !!x).sort();
    const weekdays = items.map((it) => WEEKDAYS.indexOf(it.day ?? "")).filter((i) => i >= 0);
    const firstWeekday = weekdays.length ? Math.min(...weekdays) : 0;
    const lines = linesOf(items, o, false, dated[0] ?? null).map((l) => {
        const { day, ...rest } = l;
        delete rest.due;
        const wd = WEEKDAYS.indexOf(day ?? "");
        if (rest.d === undefined && wd > firstWeekday)
            rest.d = wd - firstWeekday;
        if (!rest.d)
            delete rest.d;
        return rest;
    });
    return { v: 1, lines: cleanLines(lines) };
}

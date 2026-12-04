import { isHue } from "./tool-palette.ts";
export const FIELD_TYPES = [
    { id: "text", name: "Text" }, { id: "number", name: "Number" }, { id: "money", name: "Money" },
    { id: "choice", name: "Choice" }, { id: "yesno", name: "Yes/No" }, { id: "date", name: "Date" },
    { id: "time", name: "Time" }, { id: "length", name: "Length" }, { id: "link", name: "Link" },
    { id: "person", name: "Person" }, { id: "rating", name: "Rating" }
] as const;
export type FieldType = (typeof FIELD_TYPES)[number]["id"];
export const isFieldType = (v: unknown): v is FieldType => FIELD_TYPES.some((t) => t.id === v);
export type FieldChoice = {
    id: string;
    name: string;
    hue?: string;
};
export type FieldDef = {
    id: string;
    name: string;
    type: FieldType;
    choices?: FieldChoice[];
    show?: boolean;
};
export const FIELDS_MAX = 12, CHOICES_MAX = 50, FIELD_NAME_MAX = 25, CHOICE_NAME_MAX = 30;
const FIELD_ID = /^f_[a-z0-9]{6,16}$/, CHOICE_ID = /^c_[a-z0-9]{1,12}$/;
export const isFieldId = (v: unknown): v is string => typeof v === "string" && FIELD_ID.test(v);
const rand = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join("");
export const newFieldId = () => `f_${rand(10)}`;
export const newChoiceId = () => `c_${rand(6)}`;
const short = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
export function cleanFieldDef(v: unknown): FieldDef | null {
    if (!v || typeof v !== "object" || Array.isArray(v))
        return null;
    const o = v as Record<string, unknown>;
    const name = short(o.name, FIELD_NAME_MAX);
    if (!isFieldId(o.id) || !name || !isFieldType(o.type))
        return null;
    const def: FieldDef = { id: o.id, name, type: o.type };
    if (o.type === "choice") {
        const seen = new Set<string>(), choices: FieldChoice[] = [];
        for (const c of Array.isArray(o.choices) ? o.choices : []) {
            if (!c || typeof c !== "object")
                continue;
            const r = c as Record<string, unknown>, cname = short(r.name, CHOICE_NAME_MAX);
            if (typeof r.id !== "string" || !CHOICE_ID.test(r.id) || !cname || seen.has(r.id))
                continue;
            seen.add(r.id);
            choices.push({ id: r.id, name: cname, ...(isHue(r.hue) ? { hue: r.hue } : {}) });
            if (choices.length >= CHOICES_MAX)
                break;
        }
        if (!choices.length)
            return null;
        def.choices = choices;
    }
    if (o.show === true)
        def.show = true;
    return def;
}
export function cleanFieldDefs(v: unknown): FieldDef[] | undefined {
    if (!Array.isArray(v))
        return undefined;
    const out: FieldDef[] = [], ids = new Set<string>();
    for (const x of v) {
        const d = cleanFieldDef(x);
        if (!d || ids.has(d.id))
            continue;
        ids.add(d.id);
        out.push(d);
        if (out.length >= FIELDS_MAX)
            break;
    }
    return out;
}
export function mergeFieldDefs(stored: readonly FieldDef[] | undefined, next: readonly FieldDef[]): FieldDef[] {
    const was = new Map((stored ?? []).map((d) => [d.id, d]));
    return next.map((d) => {
        const old = was.get(d.id);
        if (!old || old.type === d.type)
            return d;
        const rest: FieldDef = { id: d.id, name: d.name, type: old.type, ...(d.show ? { show: true } : {}) };
        return old.choices ? { ...rest, choices: old.choices } : rest;
    });
}
const ISO = /^\d{4}-\d{2}-\d{2}$/, CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const isoOk = (s: string) => ISO.test(s) && new Date(`${s}T12:00:00Z`).toISOString().startsWith(s);
export type FieldValue = string | number | boolean;
export function cleanFieldValue(def: FieldDef, v: unknown): FieldValue | null {
    if (v === null || v === undefined || v === "")
        return null;
    switch (def.type) {
        case "text": {
            const s = short(v, 200);
            if (!s)
                return null;
            return s;
        }
        case "person": {
            const s = short(v, 60);
            if (!s)
                return null;
            return s;
        }
        case "number": {
            const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
            if (!Number.isFinite(n) || Math.abs(n) > 1e12)
                throw Error(`${def.name} is a number.`);
            return n;
        }
        case "money": {
            if (typeof v !== "number" || !Number.isInteger(v) || Math.abs(v) > 1e13)
                throw Error(`${def.name} is an amount of money.`);
            return v;
        }
        case "choice": {
            if (typeof v !== "string" || !def.choices?.some((c) => c.id === v))
                throw Error(`Choose one of ${def.name}’s choices.`);
            return v;
        }
        case "yesno": {
            if (typeof v !== "boolean")
                throw Error(`${def.name} is yes or no.`);
            return v;
        }
        case "date": {
            if (typeof v !== "string" || !isoOk(v))
                throw Error(`${def.name} is a date.`);
            return v;
        }
        case "time": {
            if (typeof v !== "string" || !CLOCK.test(v))
                throw Error(`Use a time like 07:30 for ${def.name}.`);
            return v;
        }
        case "length": {
            const n = Number(v);
            if (!Number.isInteger(n) || n < 1 || n > 1440)
                throw Error(`${def.name} is between 1 minute and 24 hours.`);
            return n;
        }
        case "rating": {
            const n = Number(v);
            if (!Number.isInteger(n) || n < 1 || n > 5)
                throw Error(`${def.name} is 1 to 5 stars.`);
            return n;
        }
        case "link": {
            const s = typeof v === "string" ? v.trim() : "";
            let ok = false;
            try {
                const u = new URL(s);
                ok = (u.protocol === "https:" || u.protocol === "http:") && s.length <= 500;
            }
            catch {
                ok = false;
            }
            if (!ok)
                throw Error(`${def.name} needs a full http or https address.`);
            return s;
        }
    }
}
export function applyFieldPatch(stored: Record<string, FieldValue> | undefined, patch: unknown, defs: readonly FieldDef[]): Record<string, FieldValue> | null {
    if (!patch || typeof patch !== "object" || Array.isArray(patch))
        throw Error("Field values come as {field: value}.");
    const next: Record<string, FieldValue> = { ...(stored ?? {}) };
    const byId = new Map(defs.map((d) => [d.id, d]));
    for (const [id, raw] of Object.entries(patch as Record<string, unknown>)) {
        const def = byId.get(id);
        if (!def)
            throw Error("That field isn’t on this planner.");
        const v = cleanFieldValue(def, raw);
        if (v === null)
            delete next[id];
        else
            next[id] = v;
    }
    return Object.keys(next).length ? next : null;
}
export function readFieldValues(v: unknown): Record<string, FieldValue> | null {
    if (!v || typeof v !== "object" || Array.isArray(v))
        return null;
    const out: Record<string, FieldValue> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(0, 40)) {
        if (isFieldId(k) && (typeof x === "string" || typeof x === "number" || typeof x === "boolean"))
            out[k] = x;
    }
    return Object.keys(out).length ? out : null;
}
export function fieldText(def: FieldDef, v: FieldValue, currency = ""): string {
    switch (def.type) {
        case "choice": return def.choices?.find((c) => c.id === v)?.name ?? "";
        case "yesno": return v ? def.name : `No ${def.name.toLowerCase()}`;
        case "rating": return "★".repeat(Number(v)) + "☆".repeat(5 - Number(v));
        case "money": {
            const n = Number(v) / 100;
            try {
                return currency ? new Intl.NumberFormat(undefined, { style: "currency", currency }).format(n) : n.toFixed(2);
            }
            catch {
                return n.toFixed(2);
            }
        }
        case "length": {
            const m = Number(v);
            return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`;
        }
        case "date": return new Date(`${v}T12:00:00`).toLocaleDateString([], { day: "numeric", month: "short" });
        case "link": {
            try {
                return new URL(String(v)).hostname.replace(/^www\./, "");
            }
            catch {
                return String(v);
            }
        }
        case "number": return Number(v).toLocaleString();
        default: return String(v);
    }
}
export function fieldSummary(def: FieldDef): string {
    const t = FIELD_TYPES.find((x) => x.id === def.type)!.name;
    return def.type === "choice" && def.choices ? `${t} · ${def.choices.length} ${def.choices.length === 1 ? "choice" : "choices"}` : t;
}

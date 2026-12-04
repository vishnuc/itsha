export type HandbookSection = {
    id: string;
    title: string;
    kind: "procedure" | "policy" | "text" | "checklist";
    entries: string[];
    owner: string;
    updated: string;
};
export type HandbookDoc = {
    v: 1;
    title: string;
    version: string;
    date: string;
    page: "a4" | "letter";
    sections: HandbookSection[];
};
export const NOTES = "v:1; title (80), version (40), date YYYY-MM-DD, page: a4|letter, sections (up to 50): {id?, title (160), kind: procedure|policy|text|checklist, entries: array of up to 100 steps, paragraphs or checklist lines (each 2000 characters), owner (100), updated YYYY-MM-DD}. Contents is generated. Total document limit 100000 characters.";
const obj = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const str = (v: unknown, n: number) => typeof v === "string" ? v.slice(0, n) : "";
const date = (v: unknown) => { const s = typeof v === "string" ? v : "", t = /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(`${s}T00:00:00Z`) : NaN; return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s ? s : ""; };
export function readHandbook(raw: unknown): HandbookDoc {
    const o = obj(raw), used = new Set<string>();
    return { v: 1, title: typeof o.title === "string" ? str(o.title, 80) : "SOP & handbook", version: str(o.version, 40), date: date(o.date), page: o.page === "letter" ? "letter" : "a4", sections: (Array.isArray(o.sections) ? o.sections : []).slice(0, 50).map((v, i) => {
            const x = obj(v);
            let id = str(x.id, 48);
            if (!/^[\w-]+$/.test(id) || used.has(id)) {
                id = `section-${i}`;
                while (used.has(id))
                    id += "_";
            }
            used.add(id);
            return { id, title: str(x.title, 160), kind: x.kind === "procedure" || x.kind === "policy" || x.kind === "checklist" ? x.kind : "text", entries: (Array.isArray(x.entries) ? x.entries : []).slice(0, 100).map(v => str(v, 2000)), owner: str(x.owner, 100), updated: date(x.updated) };
        }) };
}

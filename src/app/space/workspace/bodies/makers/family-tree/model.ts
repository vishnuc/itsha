export type Person = {
    id: string;
    name: string;
    born?: string;
    died?: string;
    note?: string;
    gender?: "female" | "male" | "other" | "unknown";
};
export type Union = {
    id: string;
    partners: string[];
    children: string[];
};
export type FamilyTreeDoc = {
    v: 1;
    title: string;
    people: Person[];
    unions: Union[];
};
export type Relation = "parent" | "partner" | "child" | "sibling";
export const NOTES = "Family tree: {v:1,title:string<=80,people:[{id?:string<=48,name:string<=100,born?:YYYY or YYYY-MM-DD,died?:same,note?:string<=500,gender?:female|male|other|unknown}],unions:[{id?:string<=48,partners:[personId,personId?],children:[personId]}]}. Max 300 people, 300 unions, 300 children/union; partners has 1 or 2 distinct known people (one means one known parent). IDs default deterministically and are unique. Unknown references, duplicate links, self-parenting and ancestry cycles are removed. Dates must be real, years 0001–9999. No photos or public sharing. Layout is computed, never stored. Total saved JSON limit 16384 characters.";
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown, cap: number, fallback = "") => typeof v === "string" ? v.slice(0, cap) : fallback;
export function familyDate(v: unknown): string {
    if (typeof v !== "string" || !/^(?!0000)\d{4}(?:-\d{2}-\d{2})?$/.test(v))
        return "";
    if (v.length === 4)
        return v;
    const stamp = Date.parse(`${v}T00:00:00Z`);
    return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === v ? v : "";
}
export function readFamilyTree(raw: unknown): FamilyTreeDoc {
    const value = record(raw), used = new Set<string>();
    const id = (v: unknown, prefix: string, i: number) => {
        const proposed = text(v, 48);
        let key = /^[\w-]{1,48}$/.test(proposed) ? proposed : `${prefix}-${i}`;
        for (let n = i; used.has(key); n++)
            key = `${prefix}-${n}`;
        used.add(key);
        return key;
    };
    const people: Person[] = (Array.isArray(value.people) ? value.people : []).slice(0, 300).map((raw, i) => {
        const p = record(raw), born = familyDate(p.born), died = familyDate(p.died), note = text(p.note, 500);
        const gender = p.gender === "female" || p.gender === "male" || p.gender === "other" || p.gender === "unknown" ? p.gender : undefined;
        return { id: id(p.id, "person", i), name: text(p.name, 100), ...(born ? { born } : {}), ...(died ? { died } : {}), ...(note ? { note } : {}), ...(gender ? { gender } : {}) };
    });
    const known = new Set(people.map(p => p.id)), edges = new Map<string, Set<string>>();
    const reaches = (from: string, to: string): boolean => {
        const pending = [from], seen = new Set<string>();
        while (pending.length) {
            const next = pending.pop()!;
            if (next === to)
                return true;
            if (seen.has(next))
                continue;
            seen.add(next);
            pending.push(...(edges.get(next) ?? []));
        }
        return false;
    };
    const refs = (v: unknown, cap: number) => [...new Set((Array.isArray(v) ? v : []).slice(0, 300).filter((key): key is string => typeof key === "string" && known.has(key)))].slice(0, cap);
    const unions: Union[] = [];
    for (const [i, raw] of (Array.isArray(value.unions) ? value.unions : []).slice(0, 300).entries()) {
        const u = record(raw), partners = refs(u.partners, 2);
        if (!partners.length)
            continue;
        const children = refs(u.children, 300).filter(child => {
            if (partners.some(parent => reaches(child, parent)))
                return false;
            for (const parent of partners) {
                const set = edges.get(parent) ?? new Set<string>();
                set.add(child);
                edges.set(parent, set);
            }
            return true;
        });
        if (!children.length && partners.length < 2)
            continue;
        const old = unions.find(row => row.partners.length === partners.length && row.partners.every(p => partners.includes(p)));
        if (old)
            old.children = [...new Set([...old.children, ...children])].slice(0, 300);
        else
            unions.push({ id: id(u.id, "union", i), partners, children });
    }
    return { v: 1, title: text(value.title, 80, "Family tree"), people, unions };
}
export function connectFamily(doc: FamilyTreeDoc, from: string, to: string, relation: Relation, unionId: string, unknownParent?: Person, childUnion?: string): FamilyTreeDoc | null {
    if (from === to || !doc.people.some(p => p.id === from) || !doc.people.some(p => p.id === to))
        return null;
    let people = doc.people;
    const unions = doc.unions.map(u => ({ ...u, partners: [...u.partners], children: [...u.children] }));
    if (relation === "partner") {
        if (unions.some(u => u.partners.includes(from) && u.partners.includes(to)))
            return null;
        unions.push({ id: unionId, partners: [from, to], children: [] });
    }
    else if (relation === "parent") {
        const u = unions.find(u => u.children.includes(from));
        if (u) {
            if (u.partners.length >= 2 || u.partners.includes(to))
                return null;
            u.partners.push(to);
        }
        else
            unions.push({ id: unionId, partners: [to], children: [from] });
    }
    else if (relation === "child") {
        const u = childUnion === "new" ? undefined : childUnion ? unions.find(u => u.id === childUnion && u.partners.includes(from)) : unions.find(u => u.partners.includes(from));
        if (u) {
            if (u.children.includes(to))
                return null;
            u.children.push(to);
        }
        else
            unions.push({ id: unionId, partners: [from], children: [to] });
    }
    else {
        const u = unions.find(u => u.children.includes(from));
        if (u) {
            if (u.children.includes(to))
                return null;
            u.children.push(to);
        }
        else {
            if (!unknownParent || doc.people.length >= 300)
                return null;
            people = [...people, unknownParent];
            unions.push({ id: unionId, partners: [unknownParent.id], children: [from, to] });
        }
    }
    if (unions.length > 300)
        return null;
    const next = readFamilyTree({ ...doc, people, unions });
    const edgeCount = (rows: Union[]) => rows.reduce((n, u) => n + u.partners.length * u.children.length, 0);
    return edgeCount(next.unions) === edgeCount(unions) ? next : null;
}
export function unlinkParent(doc: FamilyTreeDoc, parent: string, child: string, id: string): FamilyTreeDoc | null {
    const unions = doc.unions.flatMap(u => {
        if (!u.partners.includes(parent) || !u.children.includes(child))
            return [u];
        const otherParents = u.partners.filter(p => p !== parent), children = u.children.filter(p => p !== child);
        return [{ ...u, children }, ...(otherParents.length ? [{ id: `${id}-${u.id}`.slice(0, 48), partners: otherParents, children: [child] }] : [])];
    });
    return unions.length <= 300 ? readFamilyTree({ ...doc, unions }) : null;
}
export function unlinkPartners(doc: FamilyTreeDoc, a: string, b: string, id: string): FamilyTreeDoc | null {
    const unions = doc.unions.flatMap(u => u.partners.includes(a) && u.partners.includes(b)
        ? u.partners.map((p, i) => ({ id: `${id}-${i}-${u.id}`.slice(0, 48), partners: [p], children: u.children })) : [u]);
    return unions.length <= 300 ? readFamilyTree({ ...doc, unions }) : null;
}

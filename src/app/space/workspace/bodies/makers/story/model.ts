import { readVersions, type Versioned } from "../writer/versions.ts";
export type StoryChapter = {
    id: string;
    title: string;
    text: string;
};
export type StoryCharacter = {
    id: string;
    name: string;
    note: string;
};
export type StoryDoc = Versioned & {
    v: 1;
    title: string;
    genre: string;
    premise: string;
    chapters: StoryChapter[];
    characters: StoryCharacter[];
    notes: string;
};
export const NOTES = "Local_1104251255c0";
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown, max: number) => typeof v === "string" ? v.slice(0, max) : "";
export function readStory(raw: unknown): StoryDoc {
    const value = record(raw), used = new Set<string>();
    const idFor = (rawId: unknown, prefix: string, i: number) => {
        const proposed = text(rawId, 48);
        let id = /^[\w-]{1,48}$/.test(proposed) ? proposed : `${prefix}-${i}`;
        for (let n = i; used.has(id); n++)
            id = `${prefix}-${n}`;
        used.add(id);
        return id;
    };
    return { v: 1, ...(value.versions === undefined ? {} : { versions: readVersions(value.versions) }), title: text(value.title, 80) || "My story", genre: text(value.genre, 120), premise: text(value.premise, 2000),
        chapters: (Array.isArray(value.chapters) ? value.chapters : [{ title: "Chapter one" }]).slice(0, 100).map((item, i) => { const row = record(item); return { id: idFor(row.id, "chapter", i), title: text(row.title, 160), text: text(row.text, 98000) }; }),
        characters: (Array.isArray(value.characters) ? value.characters : []).slice(0, 50).map((item, i) => { const row = record(item); return { id: idFor(row.id, "character", i), name: text(row.name, 120), note: text(row.note, 2000) }; }), notes: text(value.notes, 12000) };
}

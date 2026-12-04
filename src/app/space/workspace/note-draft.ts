export type StoredNoteDraft = {
    text: string;
    base: string;
};
export type NoteDraft = StoredNoteDraft & {
    remote: string;
};
export const noteDraft = (text: string): NoteDraft => ({ text, base: text, remote: text });
export function receiveNote(draft: NoteDraft, text: string): NoteDraft {
    if (draft.remote === text)
        return draft;
    if (draft.text === draft.base || draft.text === text)
        return noteDraft(text);
    return { ...draft, remote: text };
}
export function commitNote(draft: NoteDraft, submitted: string, saved: string): NoteDraft {
    return { text: draft.text === submitted ? saved : draft.text, base: saved, remote: saved };
}
export const noteConflict = (draft: NoteDraft) => draft.text !== draft.base && draft.remote !== draft.base && draft.text !== draft.remote;
export const serializeNoteDraft = (draft: NoteDraft) => draft.text === draft.base ? null : JSON.stringify({ text: draft.text, base: draft.base });
export function parseNoteDraft(value: unknown): StoredNoteDraft | null {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return null;
    const saved = value as Record<string, unknown>;
    return typeof saved.text === "string" && typeof saved.base === "string" && saved.text.length <= 20000 && saved.base.length <= 20000
        ? { text: saved.text, base: saved.base } : null;
}
export function pendingNoteDrafts(saved: StoredNoteDraft[], remote: string): NoteDraft[] {
    const unique = new Map<string, NoteDraft>();
    for (const value of saved) {
        const draft = receiveNote({ ...value, remote: value.base }, remote);
        if (draft.text !== draft.base)
            unique.set(JSON.stringify([draft.text, draft.base]), draft);
    }
    return [...unique.values()];
}
export function recoverNoteDraft(raw: string | null, remote: string): NoteDraft {
    try {
        const saved = parseNoteDraft(raw ? JSON.parse(raw) : null);
        if (saved)
            return receiveNote({ ...saved, remote: saved.base }, remote);
    }
    catch { }
    return noteDraft(remote);
}

"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { currentNamespace } from "../../persist.ts";
import { commitNote, noteConflict, noteDraft, parseNoteDraft, pendingNoteDrafts, receiveNote, type NoteDraft, type StoredNoteDraft } from "../../note-draft.ts";
import { createDraftStore, type DraftReceipt } from "../../draft-store.ts";
import type { Page } from "./format.ts";
export type SavePage = (page: Page, text: string) => Promise<Page | null>;
export const draftPrefix = (id: string) => `itsha-note-draft:${currentNamespace()}:${id}`;
const pendingWrites = new Map<string, number>();
export const NOTE_WRITE_SETTLED_EVENT = "itsha-note-write-settled";
export const noteWritePending = (id: string) => pendingWrites.has(draftPrefix(id));
export function draftIds(confirmed?: ReadonlyMap<string, string>): Set<string> {
    const out = new Set<string>();
    try {
        const head = `itsha-note-draft:${currentNamespace()}:`;
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k?.startsWith(head))
                continue;
            const id = k.slice(head.length).split("__", 1)[0];
            if (!id || noteWritePending(id))
                continue;
            const raw = localStorage.getItem(k);
            try {
                const stored = parseNoteDraft(raw ? JSON.parse(raw) : null);
                if (stored && stored.text !== stored.base && stored.text !== confirmed?.get(id))
                    out.add(id);
            }
            catch { }
        }
    }
    catch { }
    return out;
}
const usedSeeds = new WeakSet<{
    text: string;
}>();
const SLOW_MS = 400;
export function useNoteDraft(page: Page, onSave: SavePage, canEdit: boolean, seed?: {
    text: string;
}, autosave = true) {
    const [recovery] = useState(() => {
        let store: ReturnType<typeof createDraftStore<StoredNoteDraft>> | null = null;
        let receipts: DraftReceipt<StoredNoteDraft>[] = [];
        try {
            store = createDraftStore(localStorage, draftPrefix(page.id), parseNoteDraft);
            if (canEdit)
                receipts = store.read();
        }
        catch { }
        const pending = pendingNoteDrafts(receipts.map((r) => r.value), page.text);
        const seeded = seed !== undefined && seed.text !== page.text && !usedSeeds.has(seed);
        const fresh: NoteDraft = seeded && seed ? { text: seed.text, base: page.text, remote: page.text } : noteDraft(page.text);
        return { key: draftPrefix(page.id), seed, store, receipts, draft: pending.length === 1 ? pending[0] : fresh, ambiguous: pending.length > 1, seeded: seeded && pending.length === 0 };
    });
    const seedPersisted = useRef(false);
    useEffect(() => {
        if (recovery.seed === undefined || seedPersisted.current)
            return;
        seedPersisted.current = true;
        usedSeeds.add(recovery.seed);
        if (recovery.seeded && recovery.draft.text !== page.text)
            try {
                recovery.store?.write({ text: recovery.draft.text, base: recovery.draft.base });
            }
            catch { }
    }, [page.id, page.text, recovery]);
    const receipts = useRef(recovery.receipts);
    const [draft, setDraft] = useState(recovery.draft);
    const [blocked, setBlocked] = useState(recovery.ambiguous);
    const [slow, setSlow] = useState(false);
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);
    const [cached, setCached] = useState(true);
    const flight = useRef(false);
    const mounted = useRef(true);
    const removing = useRef(false);
    const latest = useRef({ draft, page, onSave, canEdit, blocked, autosave });
    if (draft.remote !== page.text)
        setDraft(receiveNote(draft, page.text));
    const cache = useCallback((value: NoteDraft) => {
        if (!recovery.store)
            return value.text === value.base;
        try {
            if (value.text === value.base)
                recovery.store.clear();
            else
                recovery.store.write({ text: value.text, base: value.base });
            recovery.store.acknowledge(receipts.current);
            receipts.current = [];
            return true;
        }
        catch {
            return false;
        }
    }, [recovery]);
    useLayoutEffect(() => { latest.current = { draft, page, onSave, canEdit, blocked, autosave }; });
    const save = useCallback(async () => {
        const current = latest.current;
        if (current.draft.text === current.draft.base)
            return true;
        if (!current.canEdit || current.blocked || removing.current || flight.current || noteConflict(current.draft))
            return false;
        flight.current = true;
        if (mounted.current)
            setSaving(true);
        const writeKey = recovery.key;
        pendingWrites.set(writeKey, (pendingWrites.get(writeKey) ?? 0) + 1);
        const timer = window.setTimeout(() => {
            if (mounted.current)
                setSlow(true);
        }, SLOW_MS);
        const submitted = current.draft.text;
        let saved: Page | null = null;
        try {
            saved = await current.onSave({ ...current.page, text: current.draft.base }, submitted);
        }
        catch { }
        window.clearTimeout(timer);
        flight.current = false;
        if (mounted.current) {
            setSaving(false);
            setSlow(false);
            setFailed(!saved);
        }
        if (saved) {
            const next = commitNote(latest.current.draft, submitted, saved.text);
            latest.current = { ...latest.current, draft: next, page: saved };
            const stored = cache(next);
            if (mounted.current) {
                setDraft(next);
                setCached(stored);
            }
        }
        const remaining = (pendingWrites.get(writeKey) ?? 1) - 1;
        if (remaining)
            pendingWrites.set(writeKey, remaining);
        else {
            pendingWrites.delete(writeKey);
            window.dispatchEvent(new CustomEvent(NOTE_WRITE_SETTLED_EVENT, { detail: writeKey }));
        }
        return !!saved;
    }, [cache, recovery.key]);
    useEffect(() => {
        if (!canEdit || !autosave || blocked || draft.text === draft.base || noteConflict(draft))
            return;
        const timer = window.setTimeout(() => {
            if (latest.current.autosave)
                void save();
        }, 1200);
        return () => window.clearTimeout(timer);
    }, [canEdit, autosave, blocked, save, draft]);
    useEffect(() => {
        mounted.current = true;
        const flush = () => {
            if (latest.current.autosave)
                void save();
        };
        window.addEventListener("pagehide", flush);
        window.addEventListener("online", flush);
        return () => { mounted.current = false; window.removeEventListener("pagehide", flush); window.removeEventListener("online", flush); flush(); };
    }, [save]);
    return {
        text: draft.text, conflict: noteConflict(draft), blocked, slow, saving, failed, dirty: draft.text !== draft.base, cached,
        change: (text: string) => {
            if (!latest.current.canEdit || latest.current.blocked)
                return;
            if (text === latest.current.draft.text)
                return;
            const next = { ...latest.current.draft, text };
            latest.current = { ...latest.current, draft: next };
            setCached(cache(next));
            setDraft(next);
        },
        save: () => { void save(); },
        commit: save,
        remove: async (run: () => Promise<boolean>) => {
            removing.current = true;
            const ok = await run();
            if (ok)
                cache(noteDraft(latest.current.page.text));
            else
                removing.current = false;
            return ok;
        },
        download: () => {
            const current = latest.current;
            const drafts = pendingNoteDrafts([...receipts.current.map((r) => r.value), current.draft], current.page.text);
            const blob = new Blob([JSON.stringify({ pageId: current.page.id, savedText: current.page.text, drafts }, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `note-drafts-${current.page.id}.json`;
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
        takeLatest: () => {
            if (!latest.current.canEdit || flight.current)
                return;
            const next = noteDraft(latest.current.page.text);
            if (!cache(next)) {
                setCached(false);
                return;
            }
            latest.current = { ...latest.current, draft: next, blocked: false };
            setCached(true);
            setBlocked(false);
            setDraft(next);
        },
    };
}
export type NoteDraftApi = ReturnType<typeof useNoteDraft>;

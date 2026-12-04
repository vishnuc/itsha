"use client";
import { useLocalStyleFlags } from "../style-state.ts";
import { inputRefused, useUniversalReceiver } from "../universal-input.tsx";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { boardMeasurementHeld, boardObserverPriority } from "../board-motion.ts";
import { focusToolForDrag, useWidget } from "../widget-context.tsx";
import { loadTrouble, offlineOr, useMessageCard, useTrouble } from "../tool-alert.tsx";
import { WIcon } from "../WIcon.tsx";
import { toolOf } from "../modules.ts";
import { instanceOf, legacyRef, noteModules, presetIn, type NoteView, type ToolOptions } from "../tools.ts";
import { listKey, notifyList, subscribeList } from "../list-sync.ts";
import { act, dragAct } from "./tools-api.ts";
import "./note.css";
import { ToolFrame } from "./ToolFrame.tsx";
import { isPublicView } from "../public/public-mode.ts";
import { useTabbedScrollUnder } from "../compose-foot.ts";
import { PublicNotes } from "../public/PublicNotes.tsx";
import PanelLoader from "../PanelLoader.tsx";
import ToolSearch from "./ToolSearch.tsx";
import { CHROME } from "../icons.ts";
import { ToolHeaderSearch } from "./ToolMoreMenu.tsx";
import { matchesQuery } from "../tool-experience.ts";
import { ToolSaveStatus, useToolOptions } from "./useToolOptions.tsx";
import { cleanPage, clip, displayTitle, isNoteSort, sortPages, toggleTick, wallCols, wallGap, wallMove, wallSort, type NoteSort, type Page } from "./notes/format.ts";
import { deleteAudio, restoreAudio, stopIf, uploadAudio, type NoteAudio } from "../../../../local/adapters/unit_6dcd04af9482eeee.ts";
import { draftIds, NOTE_WRITE_SETTLED_EVENT } from "./notes/useNoteDraft.ts";
import { currentNamespace } from "../persist.ts";
import { FreshEditor, NoteEditor, freshSlot, writeSlot, type Focus, type Leave, type NoteActions, type NoteHeaderActions } from "./notes/Editor.tsx";
import { Wall } from "./notes/Wall.tsx";
import { wallGrid, type WallGeometry } from "./notes/wall-drag.ts";
import { PageList } from "./notes/PageList.tsx";
import { Composer } from "./notes/Composer.tsx";
import { NoteSetup } from "./notes/Setup.tsx";
import { NI } from "./notes/icons.ts";
import { useNoteUndo } from "./notes/Undo.tsx";
import { positionTreeCopy, useTreeDrag, type TreeDestination } from "./useTreeDrag.ts";
import type { TreeDrop } from "../tree-drag.ts";
import { useToolPrefs } from "../tool-prefs.ts";
import { noteScaffold } from "../note-templates.ts";
import { me } from "../../../../local/adapters/unit_4be34e7efb0605ac.ts";
const TWO_PANE = 680;
type NoteCopy = {
    pages: Page[];
    options: ToolOptions;
    at: number;
    name: string | null;
    id: string | null;
};
const noteCopies = new Map<string, NoteCopy>();
let copyOwner = "";
function noteCopyKey(toolId: string | null, foreign: boolean) {
    const owner = me();
    if (copyOwner !== owner) {
        noteCopies.clear();
        copyOwner = owner;
    }
    return owner && toolId && !foreign && !isPublicView() ? JSON.stringify([owner, currentNamespace(), toolId]) : null;
}
function rememberNoteCopy(key: string | null, copy: NoteCopy) {
    if (!key)
        return;
    noteCopies.delete(key);
    if (copy.pages.length > 2000 || copy.pages.reduce((n, p) => n + p.text.length, 0) > 512 * 1024)
        return;
    noteCopies.set(key, copy);
    while (noteCopies.size > 4)
        noteCopies.delete(noteCopies.keys().next().value!);
}
const noteStageFlags = { "data-editor-bar": ".wn-ed-bar", "data-add-bar": ".wn-add" };
export default function NoteBody({ wkey }: {
    wkey: string;
}) {
    const widget = useWidget();
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const canEdit = widget?.canEdit ?? true;
    const active = widget?.active ?? true;
    const toolId = instanceOf(wkey);
    const inRef = toolOf(wkey) ?? legacyRef("notes");
    const copyKey = noteCopyKey(toolId, !!widget?.foreign);
    const firstCopy = copyKey ? noteCopies.get(copyKey) : undefined;
    const { opts, receiveOptions, configure: saveOptions, status: optionStatus, version: optionVersion } = useToolOptions("note", inRef, firstCopy?.options ?? { view: "sticky" });
    const view: NoteView = (opts.view as NoteView) ?? "sticky";
    const template = useMemo(() => opts.template ?? [], [opts.template]);
    const [pages, setPages] = useState<Page[] | null>(() => firstCopy?.pages ?? null);
    const [openId, setOpenId] = useState<string | null>(null);
    const [fresh, setFresh] = useState<number | null>(null);
    const [freshRecord, setFreshRecord] = useState(false);
    const [freshName, setFreshName] = useState("Untitled");
    const [handoff, setHandoff] = useState<{
        id: string;
        seed: {
            text: string;
        };
        focus: Focus | null;
    } | null>(null);
    const [q, setQ] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    useMessageCard(err, () => setErr(null));
    const loadCard = useTrouble("load"), everLoaded = useRef(!!firstCopy);
    const nprefs = useToolPrefs().note;
    const sort: NoteSort = isNoteSort(opts.sort) ? opts.sort : nprefs.sort;
    const [realTool, setRealTool] = useState<string | null>(firstCopy?.id ?? null);
    const [toolName, setToolName] = useState<string | null>(firstCopy?.name ?? null);
    const audioTool = toolId ?? realTool;
    const mods = noteModules(opts);
    const audioOn = mods.has("audio");
    const [drafts, setDrafts] = useState<Set<string>>(() => firstCopy ? draftIds(new Map(firstCopy.pages.map(p => [p.id, p.text]))) : new Set());
    const [width, setWidth] = useState(0);
    const [readAt, setReadAt] = useState(firstCopy?.at ?? 0);
    const { arm: armUndo, node: undoNode } = useNoteUndo(setErr);
    const alive = useRef(true);
    const root = useRef<HTMLDivElement>(null);
    const tabbedNote = useTabbedScrollUnder(root, !isPublicView());
    const pagesRef = useRef<Page[] | null>(null);
    const confirmed = useRef<Map<string, string>>(null!);
    if (!confirmed.current)
        confirmed.current = new Map(firstCopy?.pages.map(p => [p.id, p.text]));
    const leaveRef = useRef<Leave | null>(null);
    const noteHeader = useRef<NoteHeaderActions | null>(null);
    const [noteHeaderFlags, setNoteHeaderFlags] = useState<Pick<NoteHeaderActions, "saveable" | "removable"> | null>(null);
    const publishNoteHeader = useCallback((next: NoteHeaderActions | null) => {
        noteHeader.current = next;
        setNoteHeaderFlags(old => next ? old && old.saveable === next.saveable && old.removable === next.removable ? old : { saveable: next.saveable, removable: next.removable } : null);
    }, []);
    const opened = useRef<{
        id: string;
        text: string;
    } | null>(null);
    const freshRef = useRef<number | null>(null);
    const wallTop = useRef<number | null>(null);
    const wallEl = useRef<HTMLDivElement | null>(null);
    const geometry = useRef<WallGeometry>({ cols: 0, colWidth: 0, gap: 0 });
    useLayoutEffect(() => { pagesRef.current = pages; });
    const [reload, setReload] = useState(0);
    const syncKey = useMemo(() => listKey("note", inRef), [inRef]);
    const origin = useRef<string | null>(null);
    const writing = useRef(0);
    const writeVersion = useRef(0);
    const queued = useRef(false);
    const queue = useRef<Promise<unknown>>(Promise.resolve());
    const held = useRef(0);
    const refresh = useCallback(() => {
        if (writing.current > 0 || held.current > 0) {
            queued.current = true;
            return;
        }
        setReload((n) => n + 1);
    }, []);
    const enqueue = useCallback(<T,>(run: () => Promise<T>): Promise<T> => {
        if (copyKey)
            noteCopies.delete(copyKey);
        writeVersion.current += 1;
        writing.current += 1;
        const next = queue.current.then(run, run);
        queue.current = next.catch(() => null);
        return next.finally(() => {
            writing.current = Math.max(0, writing.current - 1);
            if (writing.current === 0 && queued.current) {
                queued.current = false;
                setReload((n) => n + 1);
            }
        });
    }, [copyKey]);
    const nudge = useCallback(() => notifyList(syncKey, origin.current), [syncKey]);
    const configure = useCallback(async (patch: Record<string, unknown>) => {
        if (copyKey)
            noteCopies.delete(copyKey);
        return saveOptions(patch, canEdit, nudge);
    }, [saveOptions, canEdit, nudge, copyKey]);
    useEffect(() => {
        const sub = subscribeList(syncKey, refresh, widget?.id);
        origin.current = sub.origin;
        return () => { origin.current = null; sub.off(); };
    }, [syncKey, refresh, widget?.id]);
    useEffect(() => {
        alive.current = true;
        const ctl = new AbortController();
        const version = writeVersion.current;
        const optionsRead = optionVersion.current;
        act({ do: "read", tool: "note", in: inRef }, ctl.signal).then((r) => {
            if (!alive.current || ctl.signal.aborted || version !== writeVersion.current)
                return;
            if (writing.current) {
                queued.current = true;
                return;
            }
            if (r) {
                const rows = (r.data.pages as Page[]) || [];
                confirmed.current = new Map(rows.map(p => [p.id, p.text]));
                setPages(old => {
                    if (!old)
                        return rows;
                    const prior = new Map(old.map(p => [p.id, p]));
                    const next = rows.map(p => { const prev = prior.get(p.id); return prev && JSON.stringify(prev) === JSON.stringify(p) ? prev : p; });
                    return next.length === old.length && next.every((p, i) => p === old[i]) ? old : next;
                });
                const at = Date.now();
                setReadAt(at);
                setDrafts(draftIds(confirmed.current));
                const t = r.data.tool as {
                    id?: string;
                    name?: string;
                    options?: ToolOptions;
                } | undefined;
                if (t?.options)
                    receiveOptions(t.options, optionsRead);
                if (t?.name)
                    setToolName(t.name);
                if (t?.id && /^t_[0-9a-f]{16}$/.test(t.id))
                    setRealTool(t.id);
                if (t?.options && copyKey && copyKey === noteCopyKey(toolId, !!widget?.foreign) && optionsRead === optionVersion.current)
                    rememberNoteCopy(copyKey, { pages: rows, options: t.options, at, name: t.name ?? null, id: t.id ?? null });
                everLoaded.current = true;
                loadCard(null);
            }
            else if (!everLoaded.current)
                loadCard({ text: loadTrouble("notebook"), retry: refresh });
        });
        return () => { alive.current = false; ctl.abort(); };
    }, [inRef, reload, optionVersion, receiveOptions, loadCard, refresh, copyKey, toolId, widget?.foreign]);
    useLayoutEffect(() => {
        const el = root.current;
        if (!el || isPublicView() || view === "sticky" && openId)
            return;
        const fit = (w: number) => view === "sticky" ? Math.round(w) : w >= TWO_PANE ? TWO_PANE : 0;
        let previous: number | undefined;
        if (!boardMeasurementHeld(el) && el.clientWidth > 0) {
            previous = fit(el.clientWidth);
            setWidth(previous);
        }
        const ro = new ResizeObserver((entries) => {
            const w = entries[0]?.contentRect.width;
            if (!w)
                return;
            const next = fit(w);
            if (next === previous)
                return;
            previous = next;
            flushSync(() => setWidth(next));
        });
        boardObserverPriority(ro, 0, view === "sticky" && !openId);
        ro.observe(el);
        return () => ro.disconnect();
    }, [view, openId]);
    const replace = (id: string, saved: Page, only?: (p: Page) => boolean) => setPages((xs) => (xs || []).map((p) => (p.id === id ? (!only || only(p) ? saved : { ...p, updatedAt: saved.updatedAt }) : p)));
    const addRow = useCallback((text: string, colour?: string | null, audio?: NoteAudio | null) => enqueue(async () => {
        const r = await act({ do: "add", tool: "note", in: inRef, data: { items: [{ text, colour: colour ?? "", ...(audio ? { audio } : {}) }] } });
        const made = r ? (r.data.pages as Page[] | undefined)?.[0] : undefined;
        if (!made) {
            if (alive.current)
                setErr(offlineOr("Couldn’t add that note. It is kept here — try again."));
            return null;
        }
        confirmed.current.set(made.id, made.text);
        if (alive.current) {
            setPages((xs) => [...(xs || []), made]);
            setErr(null);
        }
        nudge();
        return made;
    }), [enqueue, inRef, nudge]);
    const save = useCallback((page: Page, text: string): Promise<Page | null> => {
        if (!canEdit)
            return Promise.resolve(null);
        if (text === page.text)
            return Promise.resolve(page);
        return enqueue(async () => {
            const r = await act({ do: "update", tool: "note", in: inRef, data: { match: page.id, text, baseText: page.text } });
            const saved = r?.data.page as Page | undefined;
            if (saved) {
                confirmed.current.set(saved.id, saved.text);
                if (alive.current) {
                    replace(page.id, saved);
                    setErr(null);
                }
                nudge();
                return saved;
            }
            if (alive.current)
                refresh();
            return null;
        });
    }, [canEdit, enqueue, inRef, nudge, refresh]);
    const tick = useCallback((page: Page, line: number) => {
        if (!canEdit)
            return;
        const cur = pagesRef.current?.find((p) => p.id === page.id);
        const next = cur ? toggleTick(cur.text, line) : null;
        if (!cur || next === null)
            return;
        setPages((xs) => (xs || []).map((p) => (p.id === page.id ? { ...p, text: next } : p)));
        void enqueue(async () => {
            const base = confirmed.current.get(page.id) ?? cur.text;
            const r = await act({ do: "update", tool: "note", in: inRef, data: { match: page.id, text: next, baseText: base } });
            const saved = r?.data.page as Page | undefined;
            if (saved) {
                confirmed.current.set(page.id, saved.text);
                if (alive.current)
                    replace(page.id, saved, (p) => p.text === next);
                nudge();
            }
            else if (alive.current) {
                setErr("Couldn’t tick that item — the note changed elsewhere. It has been reloaded.");
                refresh();
            }
        });
    }, [canEdit, enqueue, inRef, nudge, refresh]);
    const meta = useCallback((page: Page, patch: {
        colour?: string | null;
        pinned?: boolean;
    }, fail: string) => {
        if (!canEdit)
            return;
        const before = { colour: page.colour, pinned: page.pinned };
        setPages((xs) => (xs || []).map((p) => (p.id === page.id ? { ...p, ...patch } : p)));
        void enqueue(async () => {
            const data: Record<string, unknown> = { match: page.id };
            if ("colour" in patch)
                data.colour = patch.colour ?? "";
            if ("pinned" in patch)
                data.pinned = patch.pinned;
            const r = await act({ do: "update", tool: "note", in: inRef, data });
            const saved = r?.data.page as Page | undefined;
            if (saved) {
                if (alive.current)
                    setPages((xs) => (xs || []).map((p) => (p.id === page.id ? { ...p, colour: saved.colour, pinned: saved.pinned, updatedAt: saved.updatedAt } : p)));
                nudge();
            }
            else if (alive.current) {
                setPages((xs) => (xs || []).map((p) => (p.id === page.id ? { ...p, ...before } : p)));
                setErr(offlineOr(fail));
            }
        });
    }, [canEdit, enqueue, inRef, nudge]);
    const recolour = useCallback((p: Page, c: string | null) => meta(p, { colour: c }, "Couldn’t change that note’s color."), [meta]);
    const pin = useCallback((p: Page) => {
        const cur = pagesRef.current?.find((x) => x.id === p.id) ?? p;
        meta(cur, { pinned: !cur.pinned }, "Couldn’t pin this note.");
    }, [meta]);
    const restore = useCallback(async (gone: Page): Promise<boolean> => {
        if (!canEdit || (!cleanPage(gone.text) && !gone.audio))
            return false;
        const audio = gone.audio && await restoreAudio(gone.audio.id) ? gone.audio : null;
        const made = await addRow(gone.text, gone.colour, audio);
        if (!made)
            return false;
        if (gone.pinned)
            meta(made, { pinned: true }, "The note is back, but couldn’t be pinned again.");
        return true;
    }, [canEdit, addRow, meta]);
    const remove = useCallback((page: Page, undoText?: string, undoPage?: Page): Promise<boolean> => {
        if (!canEdit)
            return Promise.resolve(false);
        setPages((xs) => (xs || []).filter((p) => p.id !== page.id));
        setOpenId((cur) => (cur === page.id ? null : cur));
        return enqueue(async () => {
            const r = await act({ do: "remove", tool: "note", in: inRef, data: { match: page.id } });
            if (!r) {
                if (alive.current) {
                    setPages((xs) => [...(xs || []), page]);
                    setErr(offlineOr("Couldn’t delete that note."));
                }
                return false;
            }
            confirmed.current.delete(page.id);
            nudge();
            const gone = undoPage ?? (r.data.page as Page | undefined) ?? page;
            if (gone.audio) {
                stopIf([gone.audio.id]);
                void deleteAudio(gone.audio.id);
            }
            if (alive.current && (cleanPage(gone.text) || gone.audio))
                armUndo({ text: undoText ?? `Deleted “${clip(displayTitle(gone))}”`, run: () => restore(gone) });
            return true;
        });
    }, [canEdit, enqueue, inRef, nudge, armUndo, restore]);
    const setAudio = useCallback((page: Page, audio: NoteAudio | null, fail = "Couldn’t save the recording’s settings.") => {
        if (!canEdit)
            return Promise.resolve(false);
        const before = pagesRef.current?.find((p) => p.id === page.id)?.audio ?? page.audio ?? null;
        setPages((xs) => (xs || []).map((p) => (p.id === page.id ? { ...p, audio } : p)));
        return enqueue(async () => {
            const r = await act({ do: "update", tool: "note", in: inRef, data: { match: page.id, audio } });
            const saved = r?.data.page as Page | undefined;
            if (saved) {
                if (alive.current)
                    setPages((xs) => (xs || []).map((p) => (p.id === page.id ? { ...p, audio: saved.audio ?? null, updatedAt: saved.updatedAt } : p)));
                nudge();
                return true;
            }
            if (alive.current) {
                setPages((xs) => (xs || []).map((p) => (p.id === page.id ? { ...p, audio: before } : p)));
                setErr(fail);
            }
            return false;
        });
    }, [canEdit, enqueue, inRef, nudge]);
    const record = useMemo(() => {
        if (!audioTool || !canEdit || !audioOn)
            return undefined;
        const uploads = new WeakMap<Blob, Promise<NoteAudio | string>>();
        return (blob: Blob, ms: number) => {
            const pending = uploads.get(blob);
            if (pending)
                return pending;
            const job = uploadAudio(audioTool, blob, ms).then(result => {
                if (typeof result === "string")
                    uploads.delete(blob);
                return result;
            });
            uploads.set(blob, job);
            return job;
        };
    }, [audioTool, canEdit, audioOn]);
    const removeAudio = useCallback((page: Page) => {
        const a = page.audio;
        if (!a || !canEdit)
            return;
        stopIf([a.id]);
        if (!cleanPage(page.text)) {
            void remove(page, "Voice note deleted");
            return;
        }
        void setAudio(page, null, "Couldn’t remove the recording.").then((ok) => {
            if (!ok)
                return;
            void deleteAudio(a.id);
            armUndo({ text: "Recording removed", run: async () => (await restoreAudio(a.id)) && setAudio(page, a, "Couldn’t put the recording back.") });
        });
    }, [canEdit, remove, setAudio, armUndo]);
    useEffect(() => {
        const prefix = `itsha-note-draft:${currentNamespace()}:`;
        const settled = (event: Event) => {
            const key = (event as CustomEvent<string>).detail;
            if (!key?.startsWith(prefix) || !pagesRef.current?.some(page => key === prefix + page.id))
                return;
            setDrafts(draftIds(confirmed.current));
        };
        window.addEventListener(NOTE_WRITE_SETTLED_EVENT, settled);
        return () => window.removeEventListener(NOTE_WRITE_SETTLED_EVENT, settled);
    }, [inRef]);
    const markDraft = useCallback((id: string, dirty: boolean) => setDrafts((before) => {
        if (before.has(id) === dirty)
            return before;
        const next = new Set(before);
        if (dirty)
            next.add(id);
        else
            next.delete(id);
        return next;
    }), []);
    useEffect(() => () => stopIf((pagesRef.current ?? []).map((p) => p.audio?.id)), []);
    const actions: NoteActions = useMemo(() => ({
        onSave: save, onDraft: markDraft, onColour: recolour, onPin: pin, onRemove: (p) => remove(p),
        record, onAudio: (p, a) => setAudio(p, a), onRemoveAudio: removeAudio,
    }), [save, markDraft, recolour, pin, remove, record, setAudio, removeAudio]);
    const leaveCurrent = useCallback(() => {
        const was = opened.current, editor = leaveRef.current, text = editor?.text();
        opened.current = null;
        const ns = currentNamespace();
        if (editor && canEdit)
            void editor.settle().then(() => {
                if (alive.current && ns === currentNamespace())
                    setDrafts(draftIds(confirmed.current));
            });
        setDrafts(draftIds(confirmed.current));
        if (!was || text === undefined || cleanPage(text) || !canEdit)
            return;
        window.setTimeout(() => {
            const row = pagesRef.current?.find((p) => p.id === was.id);
            if (row && !row.audio)
                void remove(row, "Empty note discarded", { ...row, text: was.text });
        }, 0);
    }, [canEdit, remove]);
    const rearrange = useCallback((id: string, anchor: string, after: boolean): Promise<boolean> => {
        const cur = pagesRef.current ?? [];
        const moving = cur.find((p) => p.id === id), next = cur.find((p) => p.id === anchor);
        if (!canEdit || !moving || !next || anchor === id || !!moving.pinned !== !!next.pinned)
            return Promise.resolve(false);
        const group = wallSort(cur).filter((p) => p.id !== id && !!p.pinned === !!moving.pinned);
        const shown = wallMove(group, moving, group.findIndex((p) => p.id === anchor) + (after ? 1 : 0), Date.now() / 1000);
        const was = new Map(cur.map((p) => [p.id, p.position]));
        const place = (positions: Map<string, number | undefined>) => setPages((xs) => (xs || []).map((p) => (positions.has(p.id) ? { ...p, position: positions.get(p.id) } : p)));
        place(shown);
        return enqueue(async () => {
            let refusal = "";
            const r = await act({ do: "update", tool: "note", in: inRef, data: { match: id, [after ? "after" : "before"]: anchor } }, undefined, message => { refusal = message; });
            const saved = r?.data.page as Page | undefined;
            if (saved && typeof saved.position === "number") {
                const positions = new Map<string, number | undefined>(((r?.data.positions as {
                    id: string;
                    position: number;
                }[] | undefined) ?? []).map((x) => [x.id, x.position]));
                positions.set(saved.id, saved.position);
                if (alive.current)
                    place(positions);
                nudge();
                return true;
            }
            if (alive.current) {
                place(new Map([...shown.keys()].map((k) => [k, was.get(k)])));
                setErr(refusal || offlineOr("Couldn’t move that note. The wall has been reloaded — try again."));
                refresh();
            }
            return false;
        });
    }, [canEdit, enqueue, inRef, nudge, refresh]);
    const wallDrag = useMemo(() => wallGrid({ scroller: () => wallEl.current, pages: () => pagesRef.current ?? [], geometry: () => geometry.current }), []);
    const rearranging = canEdit && view === "sticky" && !q.trim() && !openId;
    const dragTool = audioTool && toolName ? { id: audioTool, name: toolName } : null;
    const copyOut = async (id: string, target: TreeDrop, destination: TreeDestination): Promise<boolean> => {
        const p = pagesRef.current?.find((x) => x.id === id);
        if (!p || !destination.valid())
            return false;
        const at = target.placement as {
            day?: string;
            slot?: string;
            section?: string;
            at?: number | null;
        };
        destination.hold();
        try {
            const r = await dragAct({ do: "add", tool: destination.kind, in: destination.id, data: { items: [{ text: displayTitle(p), section: at.section, day: at.day, slot: at.slot, at: destination.copyAt !== undefined ? destination.copyAt : at.at }], tz: new Date().getTimezoneOffset() } });
            const made = ((r.data.items as {
                id?: string;
            }[] | undefined)?.[0] ?? (r.data.item as {
                id?: string;
            } | undefined) ?? (r.data.pages as {
                id?: string;
            }[] | undefined)?.[0])?.id;
            if (made && (destination.offerUndo || alive.current))
                (destination.offerUndo ?? armUndo)({ text: `Copied to ${destination.name}`, run: async () => {
                        const back = await act({ do: "remove", tool: destination.kind, in: destination.id, data: { match: made } });
                        destination.refresh();
                        return !!back;
                    } });
            const placed = await positionTreeCopy(destination, target, r.data);
            if (!placed)
                setErr(`Copied to ${destination.name}, but its position could not be saved. Use Undo before trying again.`);
            return placed;
        }
        finally {
            destination.release();
            destination.refresh();
        }
    };
    const treeDrag = useTreeDrag({
        maxDepth: 1, whole: "As a new note", ownDrops: rearranging, grid: rearranging ? wallDrag : undefined,
        tool: dragTool ? { ...dragTool, kind: "note", refresh, paint: () => { }, remove: () => { } } : undefined,
        onTransfer: copyOut,
        undo: (undo) => armUndo({ text: undo.text, run: async () => (await undo.run()) !== false }),
        onFocus: () => {
            if (widget)
                focusToolForDrag(widget.id);
        },
        root, enabled: canEdit && !!dragTool && active, scope: syncKey,
        blocked: () => false,
        onStart: () => { held.current += 1; writeVersion.current += 1; },
        onEnd: () => {
            held.current = Math.max(0, held.current - 1);
            if (!held.current && !writing.current)
                refresh();
        },
        onDrop: (id, drop) => rearrange(id, drop.id, drop.below),
    });
    const pullNow = useRef<typeof treeDrag.pull | undefined>(undefined);
    const dragApi = useRef(treeDrag);
    useLayoutEffect(() => { pullNow.current = canEdit && dragTool && active ? treeDrag.pull : undefined; dragApi.current = treeDrag; });
    const pull = useCallback((e: React.PointerEvent<HTMLElement>, id: string) => pullNow.current?.(e, id), []);
    const consumeClick = useCallback(() => dragApi.current.consumeClick(), []);
    const open = useCallback((p: Page) => {
        if (opened.current?.id === p.id)
            return;
        setSearchOpen(false);
        leaveCurrent();
        if (wallEl.current)
            wallTop.current = wallEl.current.scrollTop;
        opened.current = { id: p.id, text: p.text };
        setFresh(null);
        setHandoff(null);
        setOpenId(p.id);
    }, [leaveCurrent]);
    const back = useCallback(() => { leaveCurrent(); setOpenId(null); setFresh(null); setHandoff(null); }, [leaveCurrent]);
    const startFresh = useCallback((recordNow = false) => {
        if (freshRef.current !== null && freshRef.current !== 0)
            return;
        setSearchOpen(false);
        leaveCurrent();
        setOpenId(null);
        setHandoff(null);
        setFreshName("Untitled");
        setFreshRecord(recordNow);
        setFresh(Date.now());
    }, [leaveCurrent]);
    const discardFresh = useCallback(() => {
        setOpenId(null);
        setHandoff(null);
        setFreshName("Untitled");
        setFreshRecord(false);
        setFresh(pagesRef.current?.length ? null : Date.now());
    }, []);
    const setSort = useCallback((s: NoteSort) => { void configure({ sort: s }); }, [configure]);
    const all = useMemo(() => pages || [], [pages]);
    const want = q.trim().toLowerCase();
    const found = useMemo(() => (want ? all.filter((p) => matchesQuery(want, p.text)) : all), [all, want]);
    const wallOrder = useMemo(() => wallSort(found), [found]);
    const listOrder = useMemo(() => sortPages(found, sort), [found, sort]);
    const twoPane = view !== "sticky" && width >= TWO_PANE;
    const empty = pages !== null && all.length === 0 && !want;
    const openPage = openId ? all.find((p) => p.id === openId) ?? null : null;
    const shown = openPage ?? (twoPane && fresh === null && !openId ? listOrder.find((p) => p.pinned) ?? listOrder[0] ?? null : null);
    const freshToken = view !== "sticky" && canEdit ? (fresh ?? (empty && !openId ? 0 : null)) : null;
    useLayoutEffect(() => { freshRef.current = freshToken; });
    const create = useCallback(async (token: number, text: string, h: {
        text: () => string;
        focus: () => Focus | null;
    }, audio?: NoteAudio) => {
        const made = await addRow(text, null, audio);
        if (!made)
            return false;
        if (alive.current && freshRef.current === token) {
            opened.current = { id: made.id, text: made.text };
            const textNow = h.text();
            setHandoff({ id: made.id, seed: { text: cleanPage(textNow) === made.text ? made.text : textNow }, focus: h.focus() });
            setFresh(null);
            setOpenId(made.id);
        }
        return true;
    }, [addRow]);
    const needsCapture = view === "sticky" ? !openId && !!q.trim() : !twoPane && !openId && freshToken === null;
    useUniversalReceiver({ enabled: needsCapture, text: value => {
            writeSlot(freshSlot(inRef, view), { title: "", body: value });
            setQ("");
            setOpenId(null);
            setFresh(0);
        }, send: () => inputRefused("The note draft is opening. Send again once it is ready."),
        unavailable: !pages ? "This notebook is still loading." : undefined });
    const catalogPurpose = view === "template" && !opts.noteStarter
        ? ["checklists", "bookmarks", "quotes"].find(id => JSON.stringify(template) === JSON.stringify(presetIn("note", id)?.options.template))
        : undefined;
    const purpose = opts.noteStarter || catalogPurpose;
    const scaffold = catalogPurpose === "checklists" ? "## Checklist\n\n- [ ] "
        : catalogPurpose === "bookmarks" ? "## Source\n\nURL: \n\n## Context\n"
            : noteScaffold(opts);
    const clipping = purpose === "clippings";
    const sourceNotes = clipping || purpose === "bookmarks";
    const itemName = clipping ? "clipping" : purpose === "bookmarks" ? "bookmark" : purpose === "quotes" ? "quote" : purpose === "checklists" ? "checklist" : view === "sheet" ? "sheet" : "note";
    const editorFor = (p: Page) => (<NoteEditor key={p.id} page={p} canEdit={canEdit} actions={actions} leaveRef={leaveRef} onHeader={mobileHeader && !twoPane && canEdit ? publishNoteHeader : undefined} pageView={view !== "sticky"} spreadsheet={view === "sheet"} scrollDocument={!twoPane && !isPublicView()} purpose={purpose} scaffold={scaffold} seed={handoff?.id === p.id ? handoff.seed : undefined} focus={handoff?.id === p.id ? handoff.focus : null}/>);
    const freshEditor = freshToken !== null
        ? <FreshEditor key={`fresh-${view}-${freshToken}`} slot={freshSlot(inRef, view)} scaffold={scaffold} onHeader={mobileHeader && !twoPane && canEdit ? publishNoteHeader : undefined} onDiscard={discardFresh} onName={setFreshName} spreadsheet={view === "sheet"} recordOnOpen={freshRecord && freshToken !== 0} scrollDocument={!twoPane && !isPublicView()} purpose={purpose} focusOnOpen={freshToken !== 0 && !freshRecord} onCreate={(text, h, a) => create(freshToken, text, h, a)} record={record}/>
        : null;
    const gone = openId && pages && !openPage ? <p className="wn-note-gone" role="status">This note was deleted elsewhere.</p> : null;
    const noMatch = want && !found.length
        ? <div className="wn-nomatch" role="status"><span>No {itemName}s match “{q.trim()}”.</span><button type="button" onClick={() => setQ("")}>Clear</button></div> : null;
    const stageRef = useRef<HTMLDivElement>(null);
    useLocalStyleFlags(stageRef, active, noteStageFlags);
    const cols = wallCols(width);
    const gap = wallGap(width);
    const colWidth = cols ? (width - 20 - gap * (cols - 1)) / cols : 0;
    useLayoutEffect(() => { geometry.current = { cols, colWidth, gap }; });
    const [pinned, others] = useMemo(() => [wallOrder.filter(p => p.pinned), wallOrder.filter(p => !p.pinned)], [wallOrder]);
    const wallProps = { cols, colWidth, gap, drafts, canEdit, onOpen: open, onTick: tick, onPin: pin, onPull: pull, consumeClick };
    let body: React.ReactNode;
    let onBack: (() => void) | undefined;
    if (view === "sticky") {
        if (openId) {
            onBack = back;
            body = openPage ? editorFor(openPage) : gone;
        }
        else {
            const wallHead = !mobileHeader || canEdit && !want && pages ? <>
        {!mobileHeader && <ToolSearch value={q} onChange={setQ} label={clipping ? "Search clippings" : "Search notes"} count={found.length}/>}
        {canEdit && !want && pages && <Composer slot={freshSlot(inRef, "sticky")} autoFocus={empty} onAdd={async (text, audio) => !!(await addRow(text, null, audio))} record={record}/>}
      </> : null;
            body = <>
      {tabbedNote && wallHead && <div key="wall-head" className="wn-wall-head" data-bar-glass="">{wallHead}</div>}
      <div key="wall-scroll" className="wn-scroll" data-bar-scroll={isPublicView() ? undefined : "full"} ref={(el) => {
                    wallEl.current = el;
                    if (el && wallTop.current !== null) {
                        el.scrollTop = wallTop.current;
                        wallTop.current = null;
                    }
                }}>
        {!tabbedNote && wallHead}
        {noMatch}
        {empty && <div className="wn-empty" role="status"><span className="wn-empty-ic" aria-hidden="true"><WIcon d={NI.sticky}/></span>
          <b>No notes yet</b><span>{canEdit ? "Take a note above. Each one lands here as a card." : "Notes added to this wall show up here."}</span></div>}
        {pinned.length > 0 && <>
          <h3 className="wn-wall-h">Pinned</h3>
          <Wall group="pinned" pages={pinned} {...wallProps}/>
          {others.length > 0 && <h3 className="wn-wall-h">Others</h3>}
        </>}
        {others.length > 0 && <Wall group="others" pages={others} {...wallProps}/>}
      </div></>;
        }
    }
    else {
        const addBar = canEdit && freshToken === null ? <div className="wn-add" data-reveal-cover="">
      <button type="button" className="wn-btn primary wn-add-new" onClick={() => startFresh()}><WIcon d={NI.plus}/><span>New {itemName}</span></button>
      {record && <button type="button" className="wn-add-mic" title="Record a voice note" aria-label="Record a voice note" onClick={() => startFresh(true)}><WIcon d={NI.mic}/></button>}
    </div> : null;
        const listSearch = !mobileHeader && (all.length > 0 || !!q) ? <ToolSearch value={q} onChange={setQ} label={`Search ${itemName}s`} count={found.length}/> : null;
        const list = <div className={`wn-side${addBar ? " has-add" : ""}`} data-bar-root={twoPane ? "" : undefined}>
      {tabbedNote && listSearch ? <div className="wn-list-head" data-bar-glass="">{listSearch}</div> : listSearch}
      <div className="wn-scroll" data-bar-scroll={isPublicView() ? undefined : "full"}>
        {noMatch}
        {freshEditor && <div className="wn-list"><button type="button" className="wn-row on" aria-current="true" onClick={() => startFresh()}>
          <span className="wn-row-t">{freshName}</span><span className="wn-row-s"><b className="wn-row-draft">Draft</b><span>Not saved yet</span></span>
        </button></div>}
        {pages && !all.length && !freshEditor && <p className="wn-list-empty">No {itemName}s yet.</p>}
        <PageList bounded={sourceNotes || !!catalogPurpose || view === "sheet"} sources={sourceNotes} pages={listOrder} sort={sort} openId={shown?.id ?? null} drafts={drafts} now={readAt} onOpen={open} onPull={pull} consumeClick={consumeClick}/>
      </div>
      {addBar}
    </div>;
        const editor = freshEditor ?? (shown ? editorFor(shown) : gone ?? (pages ? <p className="wn-note-gone">Select a {itemName}, or start a new one.</p> : null));
        if (twoPane) {
            body = <div className="wn-split">{list}<div className="wn-pane" onFocusCapture={() => {
                    if (!openId && shown) {
                        opened.current = { id: shown.id, text: shown.text };
                        setOpenId(shown.id);
                    }
                }}>{editor}</div></div>;
        }
        else if (openId || fresh !== null || (empty && freshToken !== null)) {
            if (openId || fresh !== null)
                onBack = back;
            body = editor;
        }
        else
            body = list;
    }
    if (pages === null) {
        body = <PanelLoader name="this notebook" delay/>;
        onBack = undefined;
    }
    const newButton = view !== "sticky" && canEdit && !twoPane && pages !== null && (openId || fresh !== null) && freshToken === null
        ? <button type="button" className="tf-tool" title="New note" aria-label="New note" onClick={() => startFresh()}><WIcon d={NI.newNote}/></button> : null;
    const canSearch = pages !== null && (view === "sticky" ? !openId : (twoPane || !(openId || fresh !== null || (empty && freshToken !== null))) && (all.length > 0 || !!q));
    const searchLabel = view === "sticky" ? clipping ? "Search clippings" : "Search notes" : `Search ${itemName}s`;
    if (isPublicView())
        return <ToolFrame kind="note" toolId={toolId}>
    <div ref={root} className="wn public-notebook">
      {pages === null ? <PanelLoader name="this notebook" delay/> : <PublicNotes pages={listOrder} query={q} onQuery={setQ}/>}
    </div>
  </ToolFrame>;
    return (<ToolFrame kind="note" toolId={toolId} onBack={onBack} aside={newButton} mobilePrimary={newButton && <button type="button" className="tf-create" aria-label="New note" onClick={() => startFresh()}>New</button>} mobileItems={[
            ...(canSearch ? [{ label: "Search", icon: CHROME.search, onSelect: () => setSearchOpen(true) }] : []),
            ...(mobileHeader && !twoPane && noteHeaderFlags ? [
                { label: "Save note", disabled: !noteHeaderFlags.saveable, onSelect: () => noteHeader.current?.save() },
                { label: "Delete note", icon: NI.trash, disabled: !noteHeaderFlags.removable, onSelect: () => noteHeader.current?.remove() }
            ] : [])
        ]} mobileSearch={canSearch && (searchOpen || !!q) ? <ToolHeaderSearch autoFocus={searchOpen} label={searchLabel} value={q} onChange={setQ} count={found.length} onClose={() => { setSearchOpen(false); setQ(""); }}/> : undefined} settings={<div className="wn-setwrap"><NoteSetup key={`${view}:${opts.noteStarter}:${template.join("|")}`} view={view} template={template} starter={opts.noteStarter} sort={sort} modules={mods} onChange={configure} onSort={setSort}/><ToolSaveStatus status={optionStatus}/></div>}>
      <div ref={root} data-bar-root="" data-bar-scroll="safe" className={`wn stu wn-${view === "sheet" ? "grid" : view}${twoPane ? " two" : ""}`} spellCheck={nprefs.spell} data-text={nprefs.size === "medium" ? undefined : nprefs.size} data-words={nprefs.words ? undefined : "off"}>
        <div ref={stageRef} className="wn-stage">
          {body}
          {undoNode && <div className="wn-toast" data-reveal-cover="">{undoNode}</div>}
        </div>
        
        <span className="wn-drag-status" role="status" aria-live="polite" aria-atomic="true">{treeDrag.message}</span>
      </div>
    </ToolFrame>);
}

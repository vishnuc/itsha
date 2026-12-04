"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { currentNamespace, loadWidgets, saveWidgets } from "./persist.ts";
import { WIDGET_EVENT } from "./widget-context.tsx";
import { cleanContent, contentKind, contentReference, mergeContent, recoverContent, type ContentSnapshot, type WidgetContent, type WidgetDraft } from "./widget-content.ts";
import type { WidgetState } from "./widget-state.ts";
import { spaceAccess } from "./space-access.ts";
import { createDraftStore, type DraftReceipt } from "./draft-store.ts";
import { pollWhenDisconnected, subscribeRealtime } from "../../../local/adapters/unit_d91ca45af96f51d0.ts";
import { isOffline, KEPT_ERROR, KEPT_OFFLINE } from "./tool-alert.tsx";
import { syncEnabled, toolCreatePending } from "../../../local/adapters/unit_065824c864489c5c.ts";
import { contentMax, lowerLabel, makerRecord, docContentKey, type DocKind } from "./tools.ts";
import { refreshTools } from "./tools-store.ts";
import { readWithRecovery } from "./read-recovery.ts";
import { CONNECTION_RESTORED } from "./connection-status.ts";
import { bootSnapshot } from "../boot-state.ts";
const NOUN: Record<string, string> = { flowchart: "flowchart", drawing: "drawing", ebook: "ebook", youtube: "video", image: "image", text: "text", ...makerRecord(m => lowerLabel(m.label)) };
const nounOf = (key: string) => NOUN[key.split(":")[1] ?? ""] ?? NOUN[key] ?? "tool";
export type ContentSyncState = {
    status: "loading" | "unloaded" | "saved" | "pending" | "error" | "conflict" | "readonly";
    message: string;
    canResolve: boolean;
    hasDraft: boolean;
    retry: () => void;
    useServer: () => void;
    download: () => void;
    pause: () => void;
    resume: () => void;
    flush: () => void;
    progress?: number | null;
};
const ANSWER_MS = 20000, STALL_MS = 20000;
type ContentReply = {
    ok: boolean;
    status: number;
    body: unknown;
};
async function readContent(address: string, signal: AbortSignal, progress?: (done: number, total: number) => void, attempt?: (restart: () => void) => void): Promise<ContentReply> {
    const stop = new AbortController(), both = AbortSignal.any([signal, stop.signal]);
    const give = (why: string) => () => stop.abort(new DOMException(why, "TimeoutError"));
    let timer = setTimeout(give("The server did not answer."), ANSWER_MS), heard = Date.now();
    attempt?.(() => {
        if (Date.now() - heard >= 3000)
            stop.abort(new DOMException("Trying again.", "AbortError"));
    });
    try {
        const response = await fetch(address, { cache: "no-store", signal: both });
        if (!response.ok) {
            if (![401, 403, 404].includes(response.status))
                throw response;
            void response.body?.cancel().catch(() => { });
            return { ok: false, status: response.status, body: null };
        }
        heard = Date.now();
        const total = Number(response.headers.get("X-Local-bytes")) || 0, reader = response.body?.getReader();
        const chunks: Uint8Array[] = [];
        let done = 0;
        if (reader)
            for (;;) {
                clearTimeout(timer);
                timer = setTimeout(give("The download stalled."), STALL_MS);
                const part = await reader.read();
                if (part.done)
                    break;
                heard = Date.now();
                chunks.push(part.value);
                done += part.value.byteLength;
                if (total)
                    progress?.(done, total);
            }
        const bytes = new Uint8Array(done);
        let at = 0;
        for (const chunk of chunks) {
            bytes.set(chunk, at);
            at += chunk.byteLength;
        }
        return { ok: true, status: response.status, body: JSON.parse(new TextDecoder().decode(bytes)) };
    }
    finally {
        clearTimeout(timer);
    }
}
type ContentFlight = {
    controller: AbortController;
    promise: Promise<ContentReply>;
    listeners: Set<(done: number, total: number) => void>;
    users: number;
    progress?: [
        number,
        number
    ];
    restart?: () => void;
};
const contentFlights = new Map<string, ContentFlight>();
function shareContentRead(namespace: string, address: string, signal: AbortSignal, progress?: (done: number, total: number) => void, attempt?: (restart: () => void) => void): Promise<ContentReply> {
    signal.throwIfAborted();
    const key = JSON.stringify([namespace, address]);
    let flight = contentFlights.get(key);
    if (!flight || flight.controller.signal.aborted) {
        const controller = new AbortController();
        const next: ContentFlight = { controller, users: 0, listeners: new Set(), promise: undefined! };
        next.promise = readContent(address, controller.signal, (done, total) => {
            next.progress = [done, total];
            next.listeners.forEach(fn => fn(done, total));
        }, restart => { next.restart = restart; }).finally(() => {
            if (contentFlights.get(key) === next)
                contentFlights.delete(key);
        });
        contentFlights.set(key, next);
        flight = next;
    }
    const shared = flight;
    shared.users++;
    if (progress) {
        shared.listeners.add(progress);
        if (shared.progress)
            progress(...shared.progress);
    }
    attempt?.(() => shared.restart?.());
    return new Promise((resolve, reject) => {
        let done = false;
        const leave = () => {
            if (done)
                return false;
            done = true;
            signal.removeEventListener("abort", abort);
            if (progress)
                shared.listeners.delete(progress);
            if (--shared.users === 0 && contentFlights.get(key) === shared) {
                setTimeout(() => {
                    if (!shared.users && contentFlights.get(key) === shared) {
                        contentFlights.delete(key);
                        shared.controller.abort();
                    }
                }, 0);
            }
            return true;
        };
        const abort = () => {
            if (leave())
                reject(signal.reason);
        };
        signal.addEventListener("abort", abort, { once: true });
        shared.promise.then(result => {
            if (leave())
                resolve(result);
        }, error => {
            if (leave())
                reject(error);
        });
        if (signal.aborted)
            abort();
    });
}
type Outbox = WidgetDraft;
export type DocBinding = {
    kind: DocKind;
    toolId: string;
};
const docShown = new Map<string, WidgetContent>();
const DOC_SHOWN_KEPT = 12;
const DOC_SHOWN_BYTES = 200 * 1024;
const shownStorageKey = (namespace: string) => `${namespace}tool_content_shown_v1`;
const shownValueKey = (namespace: string, toolId: string) => `${namespace}tool_content_shown_value_${encodeURIComponent(toolId)}`;
function storedShown(namespace: string): string[] {
    try {
        const raw = localStorage.getItem(shownStorageKey(namespace));
        if (!raw)
            return [];
        const entries: unknown = JSON.parse(raw);
        if (!Array.isArray(entries) || entries.length > DOC_SHOWN_KEPT || entries.some(id => typeof id !== "string" || !id || id.length > 1024))
            throw Error("cache");
        return [...new Set(entries)];
    }
    catch {
        try {
            localStorage.removeItem(shownStorageKey(namespace));
            const prefix = `${namespace}tool_content_shown_value_`;
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const key = localStorage.key(i);
                if (key?.startsWith(prefix))
                    localStorage.removeItem(key);
            }
        }
        catch { }
        return [];
    }
}
function persistShown(namespace: string, toolId: string, key: string, value: WidgetContent | null) {
    try {
        const kept = storedShown(namespace).filter(id => id !== toolId);
        const raw = value ? JSON.stringify({ key, value }) : "";
        if (raw && new TextEncoder().encode(raw).length <= DOC_SHOWN_BYTES) {
            while (kept.length >= DOC_SHOWN_KEPT)
                localStorage.removeItem(shownValueKey(namespace, kept.shift()!));
            localStorage.setItem(shownValueKey(namespace, toolId), raw);
            kept.push(toolId);
        }
        else
            localStorage.removeItem(shownValueKey(namespace, toolId));
        localStorage.setItem(shownStorageKey(namespace), JSON.stringify(kept));
    }
    catch {
        try {
            localStorage.removeItem(shownValueKey(namespace, toolId));
        }
        catch { }
    }
}
const rememberShown = (id: string, value: WidgetContent) => {
    docShown.delete(id);
    docShown.set(id, value);
    for (const old of docShown.keys()) {
        if (docShown.size <= DOC_SHOWN_KEPT)
            break;
        docShown.delete(old);
    }
};
function recallShown(namespace: string, toolId: string, key: string) {
    const id = `${namespace}${toolId}`, memory = docShown.get(id);
    if (memory) {
        rememberShown(id, memory);
        return memory;
    }
    try {
        if (!storedShown(namespace).includes(toolId))
            return null;
        const raw = localStorage.getItem(shownValueKey(namespace, toolId));
        if (!raw || new TextEncoder().encode(raw).length > DOC_SHOWN_BYTES)
            throw Error("cache");
        const entry = JSON.parse(raw), value = entry?.key === key ? cleanContent(key, entry.value) : null;
        if (!value)
            throw Error("cache");
        rememberShown(id, value);
        return value;
    }
    catch {
        persistShown(namespace, toolId, key, null);
        return null;
    }
}
export function warmDocCopy(namespace: string, toolId: string, kind: DocKind) {
    if (namespace === currentNamespace())
        recallShown(namespace, toolId, docContentKey(kind));
}
export const primeDocContent = (namespace: string, toolId: string, value: WidgetContent, key?: string) => {
    const id = `${namespace}${toolId}`;
    rememberShown(id, value);
    if (!key)
        return;
    if (bootSnapshot().phase === "loading" && typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => setTimeout(() => {
            if (docShown.get(id) === value)
                persistShown(namespace, toolId, key, value);
        }, 0));
    }
    else
        persistShown(namespace, toolId, key, value);
};
type Session = {
    update: (patch: WidgetState) => void;
    refresh: () => void;
    retry: () => void;
    useServer: () => void;
    download: () => void;
    pause: () => void;
    resume: () => void;
    flush: () => void;
};
const contentReceivers = new Map<string, Set<(snapshot: ContentSnapshot) => void>>();
export function local_a40bbb8c0074(path: string, snapshot: ContentSnapshot) {
    const receivers = contentReceivers.get(path);
    receivers?.forEach(receive => receive(snapshot));
    return !!receivers?.size;
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function useWidgetContent(tid: string, key: string, namespace: string, active: boolean, doc: DocBinding | null = null) {
    const toolId = doc?.toolId ?? null, docKind = doc?.kind ?? null;
    const ckey = docKind ? docContentKey(docKind) : key;
    const enabled = !!contentKind(ckey), spaceId = spaceAccess().spaceId;
    const binding = JSON.stringify([namespace, spaceId, tid, toolId, ckey]);
    const shownId = toolId ? `${namespace}${toolId}` : "";
    const cached = useMemo(() => toolId && typeof window !== "undefined" && namespace === currentNamespace() ? recallShown(namespace, toolId, ckey) : null, [namespace, toolId, ckey]);
    const [docValue, setDocValue] = useState<{
        id: string;
        value: WidgetContent | null;
    } | null>(null);
    const activeRef = useRef(active);
    const initialInfo = { binding, status: "loading" as ContentSyncState["status"], message: "Loading saved content…", canEdit: false, canResolve: true, hasDraft: false };
    const [savedInfo, setInfo] = useState(initialInfo);
    const info = savedInfo.binding === binding ? savedInfo : initialInfo;
    const [loadProgress, setLoadProgress] = useState<{
        binding: string;
        value: number;
    } | null>(null);
    const progress = loadProgress?.binding === binding ? loadProgress.value : null;
    const session = useRef<Session | null>(null);
    useEffect(() => {
        if (!enabled || (!toolId && !spaceId))
            return;
        if (toolId)
            setInfo({ binding, status: "loading", message: "Loading saved content…", canEdit: false, canResolve: true, hasDraft: false });
        const address = toolId ? `/api/v1/tools/${encodeURIComponent(toolId)}/content` : `/api/space/${encodeURIComponent(spaceId)}/widgets/${encodeURIComponent(tid)}`;
        const storageKey = toolId ? `${namespace}tool_content_${toolId}` : `${namespace}widget_content_${tid}`;
        const key = ckey;
        const drafts = createDraftStore<Outbox>(localStorage, storageKey, raw => {
            if (!raw || typeof raw !== "object")
                return null;
            const draft = raw as Partial<Outbox>, base = cleanContent(key, draft.base), value = cleanContent(key, draft.value);
            return typeof draft.scope === "string" && base && value ? { scope: draft.scope, base, value } : null;
        });
        let recovered: DraftReceipt<Outbox>[] = [], owned: DraftReceipt<Outbox> | null = null, ambiguous = false;
        let disposed = false, sending = false, reading = false, invalidated = false, timer: ReturnType<typeof setTimeout> | null = null;
        const readController = new AbortController();
        let snapshot: ContentSnapshot | null = null, queued: Outbox | null = null, blocked = false, storageError = false, paused = false;
        let held: ContentSnapshot | null = null, awaitingSlot = 0, awaitingCreate = false, shownStep = -1, restartRead: (() => void) | null = null;
        let lastSent = 0, retryTimer: ReturnType<typeof setTimeout> | null = null, retryIn = 0;
        let readTimer: ReturnType<typeof setTimeout> | null = null, readIn = 0, firstFailures = 0, lastReadAt = 0;
        const readLater = () => {
            const needed = () => !!queued || !!recovered.length || activeRef.current && !document.hidden;
            if (readTimer || disposed || !needed())
                return;
            readIn = Math.min(30000, readIn ? readIn * 2 : 2000);
            readTimer = setTimeout(() => {
                readTimer = null;
                if (needed())
                    void read();
            }, readIn);
        };
        const unreachable = (offline: boolean) => {
            if (queued || recovered.length) {
                status("error", offline ? KEPT_OFFLINE : KEPT_ERROR);
                retryLater();
                if (!snapshot)
                    readLater();
                return;
            }
            if (snapshot)
                return;
            const quiet = !offline && firstFailures++ < 1;
            status(offline || quiet ? "loading" : "unloaded", offline || quiet ? "Loading saved content…" : `Couldn't load this ${nounOf(key)}.`);
            readLater();
        };
        const visible = () => !disposed && namespace === currentNamespace();
        const status = (value: ContentSyncState["status"], message: string) => {
            if (visible())
                setInfo({ binding, status: value, message, canEdit: !!snapshot?.canEdit && !storageError && !ambiguous && (!queued || queued.scope === snapshot.scope), canResolve: !ambiguous && !(recovered.length > 1 && !snapshot), hasDraft: !!queued || recovered.length > 0 });
        };
        const retryLater = () => {
            if (retryTimer || disposed)
                return;
            retryIn = Math.min(30000, retryIn ? retryIn * 2 : 2000);
            retryTimer = setTimeout(() => { retryTimer = null; void pump(); }, retryIn);
        };
        const cache = (value: WidgetContent) => {
            if (!visible())
                return;
            if (toolId) {
                primeDocContent(namespace, toolId, value, key);
                setDocValue({ id: shownId, value });
                return;
            }
            const all = loadWidgets();
            all[tid] = { ...all[tid], ...value, ...(snapshot ? { contentRef: contentReference(spaceId, tid, key, snapshot.scope) } : {}) };
            saveWidgets(all);
            window.dispatchEvent(new CustomEvent(WIDGET_EVENT, { detail: tid }));
        };
        const keep = () => {
            try {
                if (queued)
                    owned = drafts.write(queued);
                else {
                    drafts.clear();
                    owned = null;
                }
                storageError = false;
                return true;
            }
            catch {
                storageError = true;
                status("error", "Browser storage is full. Download your draft before leaving.");
                return false;
            }
        };
        try {
            recovered = drafts.read();
        }
        catch { }
        const apply = (next: ContentSnapshot) => {
            if (snapshot?.scope === next.scope && next.rev < snapshot.rev || held?.scope === next.scope && next.rev < held.rev)
                return;
            if (paused && snapshot && !same(next, snapshot)) {
                held = next;
                return;
            }
            if (!snapshot && recovered.length) {
                const restored = recoverContent(next, recovered.map(r => r.value), contentMax(key));
                queued = restored.draft;
                ambiguous = restored.ambiguous;
                blocked = ambiguous;
                if (queued)
                    keep();
            }
            snapshot = next;
            if (ambiguous) {
                cache(next.value);
                status("conflict", "Several saved drafts conflict. Download all copies, then use the saved copy to continue.");
                return;
            }
            if (queued) {
                if (queued.scope !== next.scope) {
                    blocked = true;
                    cache(next.value);
                    status("conflict", "Sharing changed. Your earlier draft is kept; download it before using this copy.");
                    return;
                }
                cache(queued.value);
                if (!next.canEdit) {
                    blocked = true;
                    status("readonly", "Access changed. Your unsaved draft is kept on this device.");
                    return;
                }
                status(blocked ? "conflict" : "pending", blocked ? "Another person changed the same content. Review your draft before saving it." : "Saving…");
            }
            else {
                cache(next.value);
                status(next.canEdit ? "saved" : "readonly", next.canEdit ? "Saved" : "View only");
            }
        };
        const receive = (next: ContentSnapshot) => {
            if (!disposed && visible())
                apply(next);
        };
        const receivers = contentReceivers.get(address) ?? new Set<(snapshot: ContentSnapshot) => void>();
        receivers.add(receive);
        contentReceivers.set(address, receivers);
        async function pump(keepalive = false) {
            if (sending || reading || !queued || !snapshot || blocked || !snapshot.canEdit)
                return;
            const job = queued, receipt = owned, inherited = [...recovered];
            sending = true;
            lastSent = Date.now();
            const body = JSON.stringify(job);
            try {
                const res = await fetch(address, { method: "PATCH", headers: { "Content-Type": "application/json" }, body, keepalive: keepalive && new TextEncoder().encode(body).length < 60000 });
                const data = await res.json();
                if (res.ok) {
                    const next = data as ContentSnapshot;
                    if (disposed) {
                        try {
                            drafts.acknowledge([...(receipt ? [receipt] : []), ...inherited]);
                        }
                        catch { }
                        return;
                    }
                    if (queued === job)
                        queued = null;
                    else if (queued) {
                        const rebased = mergeContent(job.value, queued.value, next.value, contentMax(key));
                        if (rebased)
                            queued = { scope: next.scope, base: next.value, value: rebased };
                        else
                            blocked = true;
                    }
                    try {
                        drafts.acknowledge(inherited);
                        recovered = [];
                    }
                    catch { }
                    retryIn = 0;
                    if (retryTimer) {
                        clearTimeout(retryTimer);
                        retryTimer = null;
                    }
                    keep();
                    apply(next);
                }
                else if (res.status === 409) {
                    blocked = true;
                    if (data.snapshot)
                        apply(data.snapshot as ContentSnapshot);
                    status("conflict", "Another person changed the same content. Your draft is kept for review.");
                }
                else if (res.status === 403 || res.status === 404 || res.status === 401) {
                    blocked = true;
                    if (snapshot)
                        snapshot = { ...snapshot, canEdit: false };
                    status("readonly", "Access changed. Your unsaved draft is kept on this device.");
                }
                else {
                    status("error", KEPT_ERROR);
                    retryLater();
                }
            }
            catch {
                status("error", isOffline() ? KEPT_OFFLINE : KEPT_ERROR);
                retryLater();
            }
            finally {
                sending = false;
                if (invalidated && !queued && !disposed)
                    void read();
            }
            if (queued && queued !== job && !blocked && !disposed)
                schedule();
        }
        async function read(changed = false) {
            if (disposed)
                return;
            if (sending || reading) {
                if (changed)
                    invalidated = true;
                return;
            }
            if (isOffline() && !syncEnabled()) {
                if (!snapshot)
                    status("loading", "Loading saved content…");
                return;
            }
            if (queued && snapshot && !blocked) {
                void pump();
                return;
            }
            reading = true;
            invalidated = false;
            const loaded = snapshot || cached ? undefined : (done: number, total: number) => {
                const step = Math.floor(Math.min(1, done / total) * 50) / 50;
                if (step !== shownStep && visible()) {
                    shownStep = step;
                    setLoadProgress({ binding, value: step });
                }
            };
            try {
                const res = await readWithRecovery(signal => shareContentRead(namespace, address, signal, loaded, restart => { restartRead = restart; }), readController.signal, true, 0);
                if (res.ok) {
                    const next = res.body as ContentSnapshot;
                    if (disposed)
                        return;
                    lastReadAt = Date.now();
                    readIn = 0;
                    firstFailures = 0;
                    if (readTimer) {
                        clearTimeout(readTimer);
                        readTimer = null;
                    }
                    if (snapshot && same(snapshot, next) && !queued)
                        return;
                    apply(next);
                }
                else if (res.status === 404 && !snapshot && toolId && await toolCreatePending(toolId)) {
                    if (disposed)
                        return;
                    status("loading", `Saving this new ${nounOf(key)}…`);
                    awaitingCreate = true;
                    timer = setTimeout(() => { timer = null; void read(); }, 4000);
                }
                else if (res.status === 404 && !snapshot && (toolId || spaceAccess().access === "owner") && awaitingSlot++ < (toolId ? 8 : 4)) {
                    status("loading", toolId ? `Saving this new ${nounOf(key)}…` : "Saving this new app…");
                    timer = setTimeout(() => { timer = null; void read(); }, 750);
                }
                else if (res.status === 401 || res.status === 403 || res.status === 404) {
                    if (snapshot)
                        snapshot = { ...snapshot, canEdit: false };
                    if (toolId && visible()) {
                        docShown.delete(shownId);
                        persistShown(namespace, toolId, key, null);
                        setDocValue({ id: shownId, value: null });
                    }
                    status("readonly", "This content is no longer available to you.");
                    if (toolId)
                        void refreshTools();
                }
                else
                    unreachable(false);
            }
            catch {
                if (!disposed)
                    unreachable(isOffline());
            }
            finally {
                reading = false;
                restartRead = null;
                if (shownStep >= 0 && visible()) {
                    shownStep = -1;
                    setLoadProgress(null);
                }
                if (invalidated && !disposed)
                    void read();
            }
            if (queued && !blocked)
                void pump();
        }
        const SAVE_FIRST = 400, SAVE_GAP = 2500;
        const schedule = () => {
            if (timer)
                return;
            timer = setTimeout(() => { timer = null; void pump(); }, Math.max(SAVE_FIRST, lastSent + SAVE_GAP - Date.now()));
        };
        session.current = {
            refresh() { void read(true); },
            update(patch) {
                if (!snapshot?.canEdit || !visible() || ambiguous)
                    return;
                const value = cleanContent(key, { ...(queued?.value ?? snapshot.value), ...patch });
                if (!value)
                    return;
                queued = { scope: queued?.scope ?? snapshot.scope, base: queued?.base ?? snapshot.value, value };
                if (!keep())
                    return;
                cache(value);
                status(blocked ? "conflict" : "pending", blocked ? "Your draft has a conflict. Review it before saving." : "Saving…");
                if (!blocked)
                    schedule();
            },
            retry() {
                if (ambiguous) {
                    status("conflict", "Download all recovered drafts before choosing the saved copy.");
                    return;
                }
                if (!snapshot) {
                    status("loading", "Loading saved content…");
                    if (reading && restartRead)
                        restartRead();
                    else
                        void read();
                    return;
                }
                if (!snapshot.canEdit) {
                    void read();
                    return;
                }
                if (queued && blocked) {
                    if (queued.scope !== snapshot.scope) {
                        status("conflict", "Download your earlier draft, then use the current shared copy.");
                        return;
                    }
                    queued = { ...queued, base: snapshot.value };
                }
                blocked = false;
                if (!keep())
                    return;
                if (queued) {
                    status("pending", "Saving…");
                    void pump();
                }
                else
                    void read();
            },
            useServer() {
                try {
                    drafts.acknowledge(recovered);
                    recovered = [];
                }
                catch {
                    status("error", "Could not clear the recovered drafts. Download them before leaving.");
                    return;
                }
                queued = null;
                blocked = false;
                ambiguous = false;
                keep();
                if (snapshot)
                    apply(snapshot);
                void read();
            },
            pause() { paused = true; },
            flush() {
                if (timer) {
                    clearTimeout(timer);
                    timer = null;
                }
                void pump();
            },
            resume() {
                paused = false;
                const next = held;
                held = null;
                if (next)
                    apply(next);
            },
            download() {
                const value = queued?.value ?? recovered[0]?.value.value ?? snapshot?.value;
                if (!value)
                    return;
                const multiple = recovered.length > 1 && (ambiguous || !snapshot);
                const body = multiple ? JSON.stringify({ format: "itsha-recovered-drafts-v1", drafts: recovered.map(r => r.value.value) }, null, 2)
                    : value.canvas ? JSON.stringify(value.canvas, null, 2) : value.content ?? "";
                const blob = new Blob([body], { type: multiple || value.canvas ? "application/json" : "text/plain" });
                const url = URL.createObjectURL(blob), a = document.createElement("a");
                a.href = url;
                a.download = multiple ? "recovered-app-drafts.json" : value.canvas ? "canvas-draft.json" : "app-draft.txt";
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 2000);
            },
        };
        void read();
        const wake = (changed = false) => {
            if (!activeRef.current || document.visibilityState !== "visible")
                return;
            if (changed || !reading && (!snapshot || Date.now() - lastReadAt >= 10000))
                void read(changed);
        };
        const catchUp = () => wake();
        const settled = (event: Event) => {
            const path = (event as CustomEvent).detail?.path;
            if (awaitingCreate && path === "/api/v1/tools" && (event as CustomEvent).detail?.settled !== false && !disposed) {
                awaitingCreate = false;
                if (timer) {
                    clearTimeout(timer);
                    timer = null;
                }
                void read();
                return;
            }
            if (path === address)
                wake(true);
        };
        window.addEventListener("itsha:sync-resource", settled);
        let connectedOnce = false;
        const offRealtime = subscribeRealtime(topics => {
            const changed = toolId ? topics.includes("tools") : topics.includes("spaces") || topics.includes(`content:${spaceId}`);
            if (changed)
                wake(true);
            else if (topics.includes("*")) {
                wake(connectedOnce);
                connectedOnce = true;
            }
        });
        const hide = () => {
            if (document.visibilityState === "hidden")
                void pump(true);
        };
        const flush = () => { void pump(true); };
        const back = () => {
            if (queued && !blocked) {
                retryIn = 0;
                if (retryTimer) {
                    clearTimeout(retryTimer);
                    retryTimer = null;
                }
                void pump();
            }
            wake();
        };
        window.addEventListener("online", back);
        window.addEventListener(CONNECTION_RESTORED, back);
        window.addEventListener("focus", catchUp);
        document.addEventListener("visibilitychange", catchUp);
        document.addEventListener("visibilitychange", hide);
        window.addEventListener("pagehide", flush);
        return () => {
            void pump(true);
            disposed = true;
            readController.abort();
            session.current = null;
            receivers.delete(receive);
            if (!receivers.size)
                contentReceivers.delete(address);
            offRealtime();
            window.removeEventListener("itsha:sync-resource", settled);
            if (timer)
                clearTimeout(timer);
            if (retryTimer)
                clearTimeout(retryTimer);
            if (readTimer)
                clearTimeout(readTimer);
            window.removeEventListener("online", back);
            window.removeEventListener(CONNECTION_RESTORED, back);
            window.removeEventListener("focus", catchUp);
            document.removeEventListener("visibilitychange", catchUp);
            document.removeEventListener("visibilitychange", hide);
            window.removeEventListener("pagehide", flush);
        };
    }, [enabled, ckey, namespace, spaceId, tid, toolId, shownId, binding]);
    useEffect(() => {
        const wasActive = activeRef.current;
        activeRef.current = active;
        if (!active)
            return;
        if (!wasActive)
            session.current?.refresh();
        return enabled ? pollWhenDisconnected(() => {
            if (!isOffline())
                session.current?.refresh();
        }, 60000 + Math.random() * 15000) : undefined;
    }, [active, enabled]);
    const update = useCallback((patch: WidgetState) => session.current?.update(patch), []);
    const retry = useCallback(() => session.current?.retry(), []);
    const useServer = useCallback(() => session.current?.useServer(), []);
    const download = useCallback(() => session.current?.download(), []);
    const pause = useCallback(() => session.current?.pause(), []);
    const resume = useCallback(() => session.current?.resume(), []);
    const flush = useCallback(() => session.current?.flush(), []);
    const sync = useMemo(() => ({ status: info.status, message: info.message, canResolve: info.canResolve, hasDraft: info.hasDraft, retry, useServer, download, pause, resume, flush, progress }) satisfies ContentSyncState, [info.status, info.message, info.canResolve, info.hasDraft, retry, useServer, download, pause, resume, flush, progress]);
    const value = !toolId ? null : docValue?.id === shownId ? docValue.value : cached;
    return { enabled, canEdit: info.canEdit, update, sync, value };
}

"use client";
import { useSyncExternalStore } from "react";
import { createTarget, isDocKind, KIND_PLURAL, LEGACY_KEYS, PRESET_REF, savedToolCaps, toolRef, type ToolSummary, type ToolKind, type ToolOptions } from "./tools.ts";
import { autoBotPage, isGuest, openGate, paidPlan, type GateFeature } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import { FREE_TIER } from "./free-account.ts";
import { FREE_LIMIT } from "../../../lib/free-tier.ts";
import { rememberTool, setToolNames } from "./tool-names.ts";
import { noteRefusal } from "./plan-refusal.ts";
import { onReadWake, readWithRecovery } from "./read-recovery.ts";
import { ensureDefaultSummary, syncEnabled } from "../../../local/adapters/unit_065824c864489c5c.ts";
import { automaticDefault } from "./default-tools.ts";
import { rebaseResource } from "../../../local/adapters/unit_38c48e03b9b255e9.ts";
import { readSync, writeSync, syncLock, mergeSync, editableSnapshot, restoreSyncMetadata, holdSyncChoice } from "./sync-store.ts";
import { spaceSync, clearNamespace, spaceNamespace, invalidateInventory, type Space } from "./spaces.ts";
import { listKindKey, notifyList } from "./list-sync.ts";
import { guestNetworkAccount, guestRouterEpoch } from "../../../local/adapters/unit_aabb23877d28438c.ts";
import { local_8fb44461eac0, rememberNewList } from "./list-add-queue.ts";
import type { Item } from "./items.ts";
import { contentKind } from "./widget-content.ts";
import { currentNamespace } from "./persist.ts";
import { REMOVE_TABS_EVENT } from "../../../local/adapters/unit_9006826bb10a30c5.ts";
type State = {
    tools: ToolSummary[];
    loaded: boolean;
    busy: boolean;
    error?: boolean;
};
const EMPTY_STATE: State = { tools: [], loaded: false, busy: false };
let state: State = EMPTY_STATE;
const subs = new Set<(s: State) => void>();
let inflight: object | null = null;
let landing: Promise<void> = Promise.resolve();
let account = "";
let revision = 0;
let readController = new AbortController();
type ReadMode = "cache" | "network" | "authoritative";
let queued: ReadMode | null = null;
let readingMode: ReadMode = "cache";
let authoritativeError: unknown = null;
const emit = () => {
    const snap = { ...state };
    for (const cb of subs)
        cb(snap);
};
function sameDirectory(a: ToolSummary[], b: ToolSummary[]) {
    if (a === b)
        return true;
    if (a.length !== b.length)
        return false;
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i] && JSON.stringify(a[i]) !== JSON.stringify(b[i]))
            return false;
    }
    return true;
}
export function seedTools(tools: ToolSummary[], loaded = true, userId = "") {
    readController.abort();
    readController = new AbortController();
    const keepKnown = !loaded && !!userId && userId !== "guest_local" && userId === account && state.loaded;
    account = userId;
    revision++;
    inflight = null;
    queued = null;
    authoritativeError = null;
    if (!keepKnown)
        state = { tools, loaded, busy: false };
    setToolNames(state.tools);
}
export function refreshTools(cacheOnly = false, authoritative = false): Promise<void> {
    const mode: ReadMode = authoritative ? "authoritative" : cacheOnly && syncEnabled() ? "cache" : "network";
    if (inflight) {
        if (mode === "authoritative")
            queued = mode;
        else if (queued !== "authoritative" && (mode === "cache" || readingMode === "cache"))
            queued = queued === "network" ? queued : mode;
        return landing;
    }
    const flight = {};
    inflight = flight;
    landing = (async () => {
        const owner = account, controller = readController;
        const current = () => owner === account && readController === controller && !controller.signal.aborted && inflight === flight;
        let next = mode;
        try {
            do {
                queued = null;
                readingMode = next;
                const before = revision;
                try {
                    const read = async (signal: AbortSignal) => {
                        const r = await fetch(next === "authoritative" ? "/api/v1/tools?authoritative=1" : "/api/v1/tools", { cache: "no-store", signal,
                            ...(next === "cache" ? { headers: { "X-Local-Cache-Only": "1" } } : {}) });
                        if (!r.ok)
                            throw r;
                        const value = await r.json() as {
                            tools?: ToolSummary[];
                        };
                        if (!Array.isArray(value.tools))
                            throw Error("load");
                        return value;
                    };
                    const data = next === "authoritative" ? await read(AbortSignal.any([controller.signal, AbortSignal.timeout(20000)])) : await readWithRecovery(read, controller.signal, true);
                    if (!current())
                        return;
                    if (next === "authoritative")
                        authoritativeError = null;
                    if (before !== revision) {
                        queued = next === "authoritative" ? "authoritative" : queued ?? (syncEnabled() ? "cache" : "network");
                    }
                    else if (!state.loaded || state.error || !sameDirectory(state.tools, data.tools!)) {
                        state = { ...state, tools: data.tools!, loaded: true, error: false };
                        setToolNames(state.tools);
                        emit();
                    }
                }
                catch (error) {
                    if (!current())
                        return;
                    if (next === "authoritative")
                        authoritativeError = error;
                    if (!state.error) {
                        state = { ...state, error: true };
                        emit();
                    }
                }
                next = queued ?? "cache";
            } while (queued && current());
        }
        finally {
            if (inflight === flight) {
                inflight = null;
                queued = null;
            }
        }
    })();
    return landing;
}
export async function awaitTool(id: string): Promise<boolean> {
    const controller = readController;
    if (state.tools.some((t) => t.id === id))
        return true;
    revision++;
    for (let i = 0; i < 3 && !state.tools.some((t) => t.id === id); i++) {
        try {
            await refreshToolsAuthoritative();
        }
        catch {
            return false;
        }
        if (controller !== readController || controller.signal.aborted)
            return false;
    }
    return state.tools.some((t) => t.id === id);
}
export async function refreshToolsAuthoritative(): Promise<void> {
    const owner = account, controller = readController;
    revision++;
    await refreshTools(false, true);
    if (owner !== account || controller !== readController || controller.signal.aborted)
        throw Error("Your account changed.");
    if (authoritativeError || !state.loaded)
        throw Error("Could not refresh your apps. Try again when you’re online.");
}
export const SPACE_DELETED_EVENT = "itsha:space-deleted";
export async function local_42fe85d17bac(result: unknown, fallback?: {
    tool?: string;
    in?: string;
    to?: string;
    verb?: string;
}, expectedAccount = account): Promise<void> {
    if (expectedAccount !== account)
        throw Error("Your account changed.");
    const owner = account, controller = readController, epoch = guestRouterEpoch(), guestOwner = guestNetworkAccount();
    const current = () => owner === account && controller === readController && !controller.signal.aborted && epoch === guestRouterEpoch() && guestOwner === guestNetworkAccount();
    const data = (result ?? {}) as {
        tool?: {
            id?: string;
            kind?: string;
        };
        app?: {
            id?: string;
            kind?: string;
        };
        target?: {
            id?: string;
            kind?: string;
            spaceId?: string;
            panelId?: string;
            widgetKey?: string;
        };
        created?: {
            id?: string;
            kind?: string;
        }[];
        panels?: {
            toolId?: string;
            kind?: string;
        }[];
        spaceChanges?: {
            before?: Space;
            after: Space;
            own?: boolean;
        }[];
        spaceRefreshId?: string;
        space?: {
            id: string;
        };
        deleted?: boolean;
        removed?: boolean;
        items?: Item[];
        item?: Item;
    };
    const affected = new Map<string, string | undefined>();
    for (const value of [data.tool, data.app, data.target, ...(data.created ?? [])])
        if (value?.id?.startsWith("t_"))
            affected.set(value.id, value.kind);
    for (const panel of data.panels ?? [])
        if (panel.toolId)
            affected.set(panel.toolId, panel.kind);
    if (fallback?.in?.startsWith("t_"))
        affected.set(fallback.in, affected.get(fallback.in) ?? fallback.tool);
    if (fallback?.to?.startsWith("t_"))
        affected.set(fallback.to, affected.get(fallback.to) ?? fallback.tool);
    const kinds = new Set<string>([...(fallback?.tool ? [fallback.tool] : []), ...[...affected].flatMap(([id, kind]) => { const saved = state.tools.find(tool => tool.id === id); return saved?.kind ? [saved.kind] : kind ? [kind] : []; })]);
    const errors: unknown[] = [];
    const attempt = async (run: () => Promise<unknown>) => {
        try {
            await run();
        }
        catch (error) {
            errors.push(error);
        }
    };
    const removedSpace = (result as {
        removed_space?: {
            id?: unknown;
        };
    } | null)?.removed_space?.id;
    if (data.deleted && typeof removedSpace === "string" && removedSpace) {
        invalidateInventory();
        spaceSync.release(removedSpace);
        clearNamespace(spaceNamespace(owner, removedSpace));
        if (typeof window !== "undefined")
            window.dispatchEvent(new CustomEvent(SPACE_DELETED_EVENT, { detail: { owner, id: removedSpace } }));
    }
    try {
        if (data.tool?.id && ["add", "update", "done"].includes(fallback?.verb ?? ""))
            await attempt(async () => {
                const kind = toolRef(data.tool?.kind ?? fallback?.tool)?.kind, id = data.tool!.id!;
                if (!kind || !["todo", "grocery", "reminder", "planner"].includes(kind))
                    return;
                const record = syncEnabled() ? await readSync(owner, `tool:${id}`) : undefined;
                const rows = data.items ?? (data.item ? [data.item] : []);
                if (current() && !record?.jobs.length && !record?.choice && !record?.deleted && rows.every(row => typeof row.id === "string" && typeof row.text === "string"))
                    local_8fb44461eac0(owner, kind, id, rows);
            });
        if (data.spaceChanges?.length)
            await attempt(() => spaceSync.local_399ad10f2b81(owner, data.spaceChanges!, current));
        await attempt(() => refreshToolsAuthoritative());
        if (!current())
            throw Error("Your account changed.");
        if (data.app?.id?.startsWith("pl_"))
            await attempt(async () => {
                const { refreshLibrary } = await import("./planner-library-store.ts");
                await refreshLibrary();
                if (!current())
                    throw Error("Your account changed.");
                const response = await fetch("/api/tools/templates?authoritative=1", { cache: "no-store", signal: controller.signal });
                if (!response.ok)
                    throw Error("Could not refresh Templates.");
                if (current())
                    await refreshLibrary();
            });
        if (!affected.size && fallback?.tool && !(data.target?.spaceId && data.target.panelId))
            for (const saved of state.tools) {
                if (saved.kind === fallback.tool)
                    affected.set(saved.id, saved.kind);
            }
        const tools = [...affected].flatMap(([id, kind]) => {
            const saved = state.tools.find(tool => tool.id === id), canonical = toolRef(saved?.kind ?? kind ?? fallback?.tool)?.kind;
            if (canonical)
                kinds.add(canonical);
            return canonical ? [{ id, kind: canonical }] : [];
        });
        for (const tool of tools) {
            if (!current())
                throw Error("Your account changed.");
            if (isDocKind(tool.kind) && !data.deleted) {
                await attempt(() => local_066c5dcab570(`/api/v1/tools/${encodeURIComponent(tool.id)}/content`, owner, current));
            }
            else if (syncEnabled())
                await attempt(() => local_555322e3b762(tool, owner, current));
        }
        const target = data.target;
        if (target?.spaceId && target.panelId && contentKind(target.widgetKey ?? "") && !target.id?.startsWith("t_") && !data.deleted && !data.removed)
            await attempt(() => local_066c5dcab570(`/api/space/${encodeURIComponent(target.spaceId!)}/widgets/${encodeURIComponent(target.panelId!)}`, owner, current));
        if (data.space?.id || data.spaceRefreshId || data.spaceChanges?.length)
            await attempt(async () => {
                const response = await fetch("/api/space?authoritative=1", { cache: "no-store", signal: controller.signal });
                if (!response.ok)
                    throw Error("Could not refresh Spaces.");
                const value = await response.json() as {
                    spaces: Space[];
                };
                if (current())
                    spaceSync.receiveList(owner, value.spaces);
            });
    }
    finally {
        if (current())
            for (const kind of kinds)
                notifyList(listKindKey(kind));
    }
    if (!current())
        throw Error("Your account changed.");
    if (errors.length)
        throw errors[0];
}
async function local_555322e3b762(tool: {
    id: string;
    kind: string;
}, owner: string, current: () => boolean) {
    const resource = `tool:${tool.id}`;
    await syncLock(owner, resource, async () => {
        if (!current())
            throw Error("Your account changed.");
        const record = await readSync(owner, resource);
        const response = await fetch("/api/v1/sync/tool", { method: "POST", headers: { "content-type": "application/json", "X-Local-Sync-Account": owner },
            body: JSON.stringify({ mode: "read", body: { do: "read", tool: tool.kind, in: tool.id } }), signal: AbortSignal.timeout(20000) });
        if (!current())
            throw Error("Your account changed.");
        if (response.status === 404) {
            if (record && !record.choice) {
                if (record.jobs.length)
                    holdSyncChoice(record, "removed", null);
                else
                    record.deleted = true;
                await writeSync(record);
            }
            return;
        }
        const value = await response.json(), snapshot = value.replica;
        if (!current())
            throw Error("Your account changed.");
        if (!response.ok || snapshot?.parent?.id !== tool.id)
            throw Error(value.text ?? value.error ?? "Could not refresh this app.");
        if (record?.choice || record?.deleted || record && record.confirmed.rev > snapshot.rev)
            return;
        let projected = snapshot;
        if (record?.jobs.length) {
            const merged = mergeSync(editableSnapshot(resource, record.confirmed), editableSnapshot(resource, record.projected), editableSnapshot(resource, snapshot));
            if (!merged.ok)
                throw Error("This app has unsent edits to the same content. Its saved changes are kept.");
            const combined = restoreSyncMetadata(merged.value, record.projected, snapshot);
            const encode = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).map(([key, v]) => [key, (key === "options" || key === "meta") && v && typeof v === "object" ? JSON.stringify(v) : v]));
            projected = { ...snapshot, parent: encode(combined.parent), rows: combined.rows.map(encode) };
        }
        await writeSync({ ...record, account: owner, resource, confirmed: record?.jobs.length ? record.confirmed : snapshot, projected,
            jobs: record?.jobs ?? [], rejected: record?.rejected ?? [], complete: true });
        const saved = state.tools.find(t => t.id === tool.id);
        if (current() && saved)
            noteTool({ ...saved, name: projected.parent.name });
    });
}
async function local_066c5dcab570(path: string, owner: string, current: () => boolean) {
    const response = await fetch(path, { cache: "no-store", headers: { "X-Local-Fresh": "1" }, signal: AbortSignal.timeout(20000) });
    if (!current())
        throw Error("Your account changed.");
    if (!response.ok)
        throw Error("Could not refresh this document.");
    const snapshot = await response.json();
    let landed = snapshot;
    let deliver = true;
    if (!current())
        throw Error("Your account changed.");
    if (syncEnabled() && path.startsWith("/api/space/"))
        await syncLock(owner, `http:${path}`, async () => {
            const record = await readSync(owner, `http:${path}`);
            if (!current() || record?.choice || record?.deleted) {
                deliver = false;
                return;
            }
            if (record && record.confirmed.rev > snapshot.rev) {
                landed = record.projected;
                return;
            }
            if (record) {
                if (!await rebaseResource(record, snapshot))
                    throw Error("This document has unsent edits to the same content. Its saved changes are kept.");
                await writeSync(record);
                landed = record.projected;
            }
            else
                await writeSync({ account: owner, resource: `http:${path}`, confirmed: snapshot, projected: snapshot, jobs: [], rejected: [], complete: true });
        });
    if (current() && deliver) {
        const { local_a40bbb8c0074 } = await import("./use-widget-content.ts");
        if (current() && !local_a40bbb8c0074(path, landed))
            window.dispatchEvent(new CustomEvent("itsha:sync-resource", { detail: { path, source: "local_31e06f7d89fe" } }));
    }
}
export function subscribeTools(cb: (s: State) => void): () => void {
    subs.add(cb);
    cb({ ...state });
    if (!state.loaded)
        void refreshTools();
    return () => { subs.delete(cb); };
}
export function knownTools(): ToolSummary[] { return state.tools; }
export function knownTool(id: string): ToolSummary | undefined { return state.tools.find((t) => t.id === id); }
export function placementCreateKind(key: string, named: boolean): ToolKind | null {
    const target = createTarget(key);
    if (target)
        return target.kind;
    const [base, ...suffix] = key.split(":");
    const legacy = LEGACY_KEYS[base], ref = suffix.join(":");
    if (!legacy || isDocKind(legacy.kind) || (ref && !ref.startsWith(PRESET_REF)))
        return null;
    if (named && !ref && ["affirmations", "local_4e904c2bdd61", "musicplayer"].includes(base))
        return legacy.kind;
    const preset = ref ? ref.slice(PRESET_REF.length) : legacy.preset;
    return state.tools.some(t => t.kind === legacy.kind && t.preset === preset) ? null : legacy.kind;
}
export type AppLimit = {
    message: string;
    gated: boolean;
};
export type OnAppLimit = (limit: AppLimit) => boolean;
export const APP_LIMIT_EVENT = "itsha-app-limit";
export function knownAppLimit(kind: ToolKind): AppLimit | null {
    if (isGuest() && !autoBotPage())
        return state.tools.length >= FREE_TIER.toolsMax ? { message: FREE_LIMIT, gated: true } : null;
    const plan = autoBotPage() ? "pro" : paidPlan();
    const caps = savedToolCaps(plan);
    if (!caps)
        return null;
    const perKind = state.tools.filter(t => t.kind === kind).length >= caps.perKind;
    if (!perKind && state.tools.length < caps.total)
        return null;
    const cap = perKind ? caps.perKind : caps.total, pro = savedToolCaps("pro")!;
    const what = perKind ? KIND_PLURAL[kind] : "saved tools in all";
    return { message: `${plan === "pro" ? "Pro" : "Plus"} keeps up to ${cap} ${what}. Remove one to make room${plan === "plus" ? `, or move to Pro for up to ${perKind ? pro.perKind : pro.total}` : ""}.`, gated: false };
}
export function openAppLimit(limit: AppLimit, reason: GateFeature = "app-limit") {
    if (limit.gated) {
        openGate("signup", reason);
        return;
    }
    const plan = /^Plus keeps up to /.test(limit.message) ? "plus"
        : /^Pro keeps up to /.test(limit.message) ? "pro" : autoBotPage() ? "pro" : paidPlan();
    openGate("app-limit", { paidLimit: { message: limit.message, plan } });
}
export function blockAppCreate(kind: ToolKind | null, reason: GateFeature = "app-limit"): boolean {
    const limit = kind && knownAppLimit(kind);
    if (!limit)
        return false;
    if (limit.gated)
        openAppLimit(limit, reason);
    else
        window.dispatchEvent(new CustomEvent(APP_LIMIT_EVENT, { detail: { limit } }));
    return true;
}
type CreateRefusalBody = {
    error?: string;
    message?: string;
    text?: string;
    code?: string;
    data?: {
        code?: string;
    };
};
export function appLimitRefusal(status: number, said: CreateRefusalBody | null): AppLimit | null {
    const code = said?.code ?? said?.data?.code ?? said?.error ?? "";
    const free = status === 402 && code === "free_limit";
    const cap = /^(?:limit|total_limit|full|plan|plan_limit|plan_full|(?:saved_)?(?:tools?|apps?)_(?:limit|full))$/i.test(code);
    const words = !said?.code && !said?.data?.code && /\b(?:plan|apps?|tools?)\b.*\b(?:limit|full)\b|\b(?:limit|full)\b.*\b(?:plan|apps?|tools?)\b/i.test(code);
    if (!free && !((status === 403 || status === 409) && (cap || words)))
        return null;
    const message = said?.message || said?.text || (said?.error && /\s/.test(said.error) ? said.error : free ? FREE_LIMIT : "That is as many tools as one account can hold.");
    return { message, gated: free && isGuest() };
}
const getToolsSnapshot = () => state;
const getServerToolsSnapshot = () => EMPTY_STATE;
const subscribeToolsSnapshot = (notify: () => void) => subscribeTools(notify);
export function useToolsStore() {
    return useSyncExternalStore(subscribeToolsSnapshot, getToolsSnapshot, getServerToolsSnapshot);
}
export function useToolListed(id: string | null): boolean {
    return useSyncExternalStore(subscribeToolsSnapshot, () => !id || !state.loaded || state.tools.some((t) => t.id === id), () => true);
}
export function useToolPreset(id: string | null): string | null {
    return useSyncExternalStore(subscribeToolsSnapshot, () => (id && state.tools.find((t) => t.id === id)?.preset) || null, () => null);
}
export async function createTool(input: {
    kind: ToolKind;
    preset?: string;
    name?: string;
    options?: ToolOptions;
    automaticDefault?: boolean;
}, onLimit?: OnAppLimit): Promise<ToolSummary | null> {
    const owner = account, controller = readController;
    const current = () => owner === account && controller === readController && !controller.signal.aborted;
    state = { ...state, busy: true };
    emit();
    try {
        if (!current())
            return null;
        const r = await fetch("/api/v1/tools", {
            method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input),
        });
        if (!current())
            return null;
        if (!r.ok) {
            if (r.status === 402 || r.status === 403 || r.status === 409) {
                const said = (await r.json().catch(() => null)) as CreateRefusalBody | null;
                if (!current())
                    return null;
                if (r.status === 402 && (said?.code === "free_limit" || said?.code === "plan_required")) {
                    void refreshTools();
                    return null;
                }
                const limit = appLimitRefusal(r.status, said);
                if (limit && onLimit?.(limit)) {
                    void refreshTools();
                    return null;
                }
                if (limit && !limit.gated && !input.automaticDefault) {
                    openAppLimit(limit);
                    void refreshTools();
                }
                if (limit || r.status !== 403)
                    noteRefusal(limit?.message ?? said?.message ?? said?.text ?? (r.status === 402 ? said?.error : undefined));
            }
            return null;
        }
        const { tool } = (await r.json()) as {
            tool: ToolSummary;
        };
        if (!current())
            return null;
        revision++;
        rememberTool(tool);
        rememberNewList(tool);
        state = { tools: [...state.tools.filter(t => t.id !== tool.id), tool], loaded: true, busy: false };
        emit();
        return tool;
    }
    catch {
        return null;
    }
    finally {
        if (current() && state.busy) {
            state = { ...state, busy: false };
            emit();
        }
    }
}
export async function ensureDefaultTool(kind: ToolKind, preset: string): Promise<ToolSummary | null> {
    const owner = account, controller = readController, guestEpoch = guestRouterEpoch(), guestOwner = guestNetworkAccount();
    const current = () => owner === account && controller === readController && !controller.signal.aborted
        && guestEpoch === guestRouterEpoch() && guestOwner === guestNetworkAccount();
    const existing = () => state.tools.filter(t => t.kind === kind && t.preset === preset)
        .sort((a, b) => a.position - b.position || a.createdAt - b.createdAt || a.id.localeCompare(b.id))[0] ?? null;
    try {
        const cloud = syncEnabled();
        const resolved = cloud ? await ensureDefaultSummary(kind, preset) : await automaticDefault(JSON.stringify(["guest", owner, guestOwner]), kind, preset, async (sent) => {
            await refreshTools();
            if (!current())
                return null;
            const found = existing();
            if (found)
                return found;
            if (!state.loaded || state.error)
                return null;
            sent();
            return createTool({ kind, preset, automaticDefault: true });
        });
        if (!current() || !resolved)
            return null;
        const tool = cloud ? resolved : state.tools.find(t => t.id === resolved.id);
        if (!tool)
            return null;
        noteTool(tool);
        return tool;
    }
    catch {
        return null;
    }
}
export function noteTool(tool: ToolSummary) {
    if (JSON.stringify(state.tools.find(t => t.id === tool.id)) === JSON.stringify(tool))
        return;
    revision++;
    rememberTool(tool);
    state = { ...state, tools: state.tools.some(t => t.id === tool.id) ? state.tools.map((t) => (t.id === tool.id ? tool : t)) : [...state.tools, tool] };
    emit();
}
if (typeof document !== "undefined") {
    window.addEventListener("itsha:sync-resource", (event: Event) => {
        if ((event as CustomEvent).detail?.path === "/api/v1/tools" && subs.size)
            void refreshTools(true);
    });
    window.addEventListener("itsha:sync-tools", () => {
        if (subs.size)
            void refreshTools(true);
    });
    onReadWake(() => {
        if (subs.size)
            void refreshTools();
    });
}
export async function removeTools(ids: string[], fromMine = false): Promise<string[]> {
    const owner = account, controller = readController;
    const demoMine = fromMine && isGuest() && !autoBotPage(), namespace = currentNamespace();
    const guestEpoch = guestRouterEpoch(), guestOwner = guestNetworkAccount();
    const current = () => owner === account && controller === readController && !controller.signal.aborted
        && (!demoMine || (guestEpoch === guestRouterEpoch() && guestOwner === guestNetworkAccount()));
    const failed: string[] = [];
    for (const id of [...new Set(ids)]) {
        if (!current())
            throw Error("Account changed");
        revision++;
        const previousTools = state.tools;
        try {
            const response = await fetch(`/api/v1/tools/${encodeURIComponent(id)}`, { method: "DELETE" });
            if (!response.ok)
                throw Error("remove");
            if (!current())
                throw Error("Account changed");
            if (demoMine && isGuest() && namespace === currentNamespace()) {
                window.dispatchEvent(new CustomEvent(REMOVE_TABS_EVENT, { detail: { toolIds: [id], previousTools, namespace, demoMine: true } }));
            }
            revision++;
            state = { ...state, tools: state.tools.filter(tool => tool.id !== id) };
            setToolNames(state.tools);
            emit();
        }
        catch {
            failed.push(id);
        }
    }
    return failed;
}
const LAYOUT_KEY = "itsha-tool-layouts";
const readLayouts = (): Record<string, string> => {
    try {
        return JSON.parse(localStorage.getItem(LAYOUT_KEY) || "{}") as Record<string, string>;
    }
    catch {
        return {};
    }
};
export function knownLayout(id: string): string | undefined { return readLayouts()[id]; }
export function noteLayout(id: string, view: string) {
    const all = readLayouts();
    if (all[id] === view)
        return;
    all[id] = view;
    try {
        localStorage.setItem(LAYOUT_KEY, JSON.stringify(all));
    }
    catch { }
    if (state.tools.some(t => t.id === id)) {
        state = { ...state, tools: [...state.tools] };
        emit();
    }
}

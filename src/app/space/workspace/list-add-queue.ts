"use client";
import { me, local_3a41ba3771cc } from "../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { notifyList, listKey } from "./list-sync.ts";
import type { Item } from "./items.ts";
import { syncEnabled, localToolRequest, prepareLocalRead } from "../../../local/adapters/unit_065824c864489c5c.ts";
import { CONNECTION_RESTORED, connectionOffline } from "./connection-status.ts";
import { trackEvent } from "../../../local/adapters/unit_68f9db7fe6dff8bc.ts";
import { appKind } from "../../../local/adapters/unit_844f916d967a9e08.ts";
type Job = {
    id: string;
    account: string;
    kind: string;
    tool: string;
    body: Record<string, unknown>;
    row: Item;
    rows?: Item[];
    restore?: Record<string, unknown>;
    refused?: string;
    at: number;
    engine?: boolean;
};
type State = {
    jobs: Job[];
    rejected?: Job[];
    accepted?: Item[];
    error?: string;
};
const listeners = new Map<string, Set<(state: State) => void>>(), running = new Set<string>();
const retries = new Map<string, ReturnType<typeof setTimeout>>();
const prefix = (account: string, kind: string, tool: string) => `itsha_list_add_v1:${encodeURIComponent(account)}:${kind}:${tool}:`;
const cacheKey = (account: string, kind: string, tool: string) => `itsha_list_cache_v1:${encodeURIComponent(account)}:${kind}:${tool}`;
function read(account: string, kind: string, tool: string): Job[] {
    const head = prefix(account, kind, tool), jobs: Job[] = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(head))
            continue;
        const raw = localStorage.getItem(key);
        if (!raw)
            continue;
        const job = JSON.parse(raw) as Job;
        if (job.account !== account || job.kind !== kind || job.tool !== tool || key !== head + job.id || !job.row?.id?.startsWith("tmp_o_") || !job.body)
            throw Error("Saved changes need review. Their original data is kept.");
        jobs.push(job);
    }
    return jobs.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}
function emit(account: string, kind: string, tool: string, extra: Partial<State> = {}) {
    const key = prefix(account, kind, tool);
    let state: State;
    try {
        const saved = read(account, kind, tool);
        state = { jobs: saved.filter(job => !job.refused), rejected: saved.filter(job => !!job.refused), ...extra };
    }
    catch (error) {
        state = { jobs: [], error: error instanceof Error ? error.message : "Saved changes could not be read." };
    }
    listeners.get(key)?.forEach(callback => callback(state));
}
export function local_8fb44461eac0(account: string, kind: string, tool: string, rows: Item[]) {
    if (me() !== account || !rows.length || read(account, kind, tool).length)
        return;
    const cache = cachedList(account, kind, tool), ids = new Set(rows.map(row => row.id));
    if (cache && Array.isArray(cache.items))
        rememberList(account, kind, tool, { ...cache, items: [...(cache.items as Item[]).filter(row => !ids.has(row.id)), ...rows] });
    emit(account, kind, tool, { accepted: rows });
}
const parsedLists = new Map<string, {
    raw: string | null;
    epoch: number;
    data: Record<string, unknown>;
}>();
function keepParsed(key: string, raw: string | null, data: Record<string, unknown>) {
    parsedLists.delete(key);
    parsedLists.set(key, { raw, data, epoch: local_3a41ba3771cc() });
    while (parsedLists.size > 12)
        parsedLists.delete(parsedLists.keys().next().value!);
}
export function cachedList(account: string, kind: string, tool: string): Record<string, unknown> | null {
    try {
        const key = cacheKey(account, kind, tool), raw = localStorage.getItem(key), known = parsedLists.get(key);
        if (known && known.raw === raw && known.epoch === local_3a41ba3771cc())
            return known.data;
        parsedLists.delete(key);
        const value = raw ? JSON.parse(raw) : null;
        if (!value || !Array.isArray(value.items))
            return null;
        if (raw && raw.length <= 200000)
            keepParsed(key, raw, value);
        return value;
    }
    catch {
        return null;
    }
}
export async function warmListCopy(account: string, kind: string, tool: string, ref = tool) {
    if (!account || me() !== account || document.hidden || !["todo", "grocery", "reminder", "planner"].includes(kind))
        return;
    const key = cacheKey(account, kind, ref), prepared = parsedLists.get(key);
    if (prepared?.raw === null && prepared.epoch === local_3a41ba3771cc())
        return;
    if (cachedList(account, kind, ref))
        return;
    try {
        const data = await prepareLocalRead(account, kind, tool);
        if (data && Array.isArray(data.items) && me() === account && !document.hidden && !localStorage.getItem(key) && JSON.stringify(data).length <= 200000)
            keepParsed(key, null, data);
    }
    catch { }
}
export function rememberList(account: string, kind: string, tool: string, data: Record<string, unknown>) {
    if (!account || !tool)
        return;
    const key = cacheKey(account, kind, tool);
    parsedLists.delete(key);
    try {
        const raw = JSON.stringify(data);
        localStorage.setItem(key, raw);
        if (raw.length <= 200000)
            keepParsed(key, raw, data);
    }
    catch { }
}
export function rememberNewList(tool: {
    id: string;
    kind: string;
    name: string;
    preset?: string | null;
    options?: unknown;
}) {
    const account = me();
    if (!account || !["todo", "reminder", "planner"].includes(tool.kind) || cachedList(account, tool.kind, tool.id))
        return;
    rememberList(account, tool.kind, tool.id, { items: [], tool: { id: tool.id, name: tool.name, options: tool.options, ...(tool.preset ? { preset: tool.preset } : {}) } });
}
export function queueListAdd(account: string, kind: string, tool: string, body: Record<string, unknown>, row: Item, rows?: Item[], restore?: Record<string, unknown>) {
    if (!account || me() !== account)
        throw Error("Your account changed. Your input is kept.");
    const id = row.id.slice("tmp_o_".length);
    const input = { ...body, data: { tz: new Date().getTimezoneOffset(), ...(body.data as Record<string, unknown>), clientRequestId: id } };
    const job: Job = { id, account, kind, tool, body: input, row, ...(rows ? { rows } : {}), ...(restore ? { restore } : {}), at: Date.now(), engine: syncEnabled() };
    const key = prefix(account, kind, tool) + id, encoded = JSON.stringify(job);
    localStorage.setItem(key, encoded);
    if (localStorage.getItem(key) !== encoded)
        throw Error("This change could not be protected. Your input is kept.");
    trackEvent("item_create", { kind: appKind(kind) });
    emit(account, kind, tool);
    void drain(account, kind, tool);
}
export function takeListRejection(job: Job): boolean {
    if (me() !== job.account)
        return false;
    const key = prefix(job.account, job.kind, job.tool) + job.id;
    if (localStorage.getItem(key) !== JSON.stringify(job))
        return false;
    localStorage.removeItem(key);
    return true;
}
export function subscribeListQueue(account: string, kind: string, tool: string, callback: (state: State) => void) {
    const key = prefix(account, kind, tool), set = listeners.get(key) ?? new Set();
    set.add(callback);
    listeners.set(key, set);
    const update = () => {
        if (me() === account) {
            emit(account, kind, tool);
            void drain(account, kind, tool);
        }
    };
    const storage = (event: StorageEvent) => {
        if (event.key?.startsWith(key))
            update();
    };
    window.addEventListener("online", update);
    window.addEventListener(CONNECTION_RESTORED, update);
    window.addEventListener("storage", storage);
    update();
    return () => {
        set.delete(callback);
        if (!set.size)
            listeners.delete(key);
        window.removeEventListener("online", update);
        window.removeEventListener(CONNECTION_RESTORED, update);
        window.removeEventListener("storage", storage);
    };
}
async function drain(account: string, kind: string, tool: string) {
    const key = prefix(account, kind, tool), epoch = local_3a41ba3771cc();
    if (running.has(key) || me() !== account || (connectionOffline() && !syncEnabled()))
        return;
    running.add(key);
    let retry = false;
    clearTimeout(retries.get(key));
    retries.delete(key);
    const current = () => me() === account && local_3a41ba3771cc() === epoch;
    try {
        if (!read(account, kind, tool).some(job => !job.refused))
            return;
        const needsLegacy = read(account, kind, tool).some(job => !job.refused && !job.engine);
        if (needsLegacy && connectionOffline())
            return;
        const config = needsLegacy ? await fetch("/api/v1/app-config").then(r => r.ok ? r.json() : null) : { listOutboxVersion: 1 };
        if (!current())
            return;
        if (config?.listOutboxVersion !== 1) {
            retry = true;
            emit(account, kind, tool, { error: "Changes are saved here. Waiting for safe sync." });
            return;
        }
        while (current() && (!connectionOffline() || syncEnabled())) {
            const job = read(account, kind, tool).find(job => !job.refused);
            if (!job)
                break;
            const response = job.engine ? await localToolRequest(job.body) : await fetch("/api/v1/do", { method: "POST", headers: { "content-type": "application/json", "X-Local-List-Account": account }, body: JSON.stringify(job.body) });
            const result = await response.json().catch(() => null);
            if (!current())
                return;
            if (response.ok && result?.status === "done" && result.data?.clientRequestId === job.id && Array.isArray(result.data.items) && result.data.items.length > 0 && result.data.items.every((row: Item) => typeof row.id === "string" && !row.id.startsWith("tmp_") && typeof row.text === "string" && row.clientRequestId === job.id)) {
                const rows = result.data.items as Item[];
                const cache = cachedList(account, kind, tool);
                if (cache) {
                    const old = cache.items as Item[];
                    const ids = new Set(rows.map(row => row.id));
                    rememberList(account, kind, tool, { ...cache, items: [...old.filter(row => !ids.has(row.id)), ...rows] });
                }
                const stored = localStorage.getItem(key + job.id);
                if (stored === JSON.stringify(job))
                    localStorage.removeItem(key + job.id);
                emit(account, kind, tool, { accepted: rows });
                notifyList(listKey(kind, tool));
            }
            else if (result?.status === "error" && ([400, 402, 403, 404, 422].includes(response.status) || (response.status === 409 && (result.data?.code === "limit" || job.engine && ["refused", "conflict", "request_changed", "not_found"].includes(result.data?.code))))) {
                const error = result.text || "The server declined this add. Your input is kept.";
                localStorage.setItem(key + job.id, JSON.stringify({ ...job, refused: error }));
                emit(account, kind, tool, { error });
            }
            else {
                retry = response.status >= 500 || response.status === 429;
                emit(account, kind, tool, { error: result?.text || result?.error || "A saved change needs review before it can sync. Its local copy is kept." });
                break;
            }
        }
    }
    catch (error) {
        retry = true;
        const transport = error instanceof TypeError || error instanceof Error && (/^(AbortError|TimeoutError)$/.test(error.name) || /failed to fetch|load failed|networkerror/i.test(error.message));
        const message = connectionOffline() ? "Offline. Your saved changes will sync once you’re online." : transport || !(error instanceof Error) ? "Your changes are saved on this device. Sync will retry automatically." : error.message;
        if (current())
            emit(account, kind, tool, { error: message });
    }
    finally {
        running.delete(key);
        if (retry && current())
            retries.set(key, setTimeout(() => { retries.delete(key); void drain(account, kind, tool); }, 15000));
    }
}

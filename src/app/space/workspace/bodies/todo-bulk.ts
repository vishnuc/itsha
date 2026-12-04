"use client";
import { useCallback, useEffect, useState } from "react";
import type { Item } from "../items.ts";
import { me } from "../../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { listKey, notifyList } from "../list-sync.ts";
import { todoSubtree } from "../todo-tree.ts";
import { connectionOffline } from "../connection-status.ts";
type Job = {
    id: string;
    action: "reset" | "delete";
    rows: Item[];
    roots: string[];
    until: number;
    phase: "waiting" | "saving";
    confirmed: number;
};
type Receipt = {
    items: Item[];
    removed: string[];
};
type State = {
    job: Job | null;
    error?: string;
    message?: string;
    receipt?: Receipt;
};
type Reply = {
    data: Record<string, unknown>;
};
type Send = (body: Record<string, unknown>) => Promise<Reply | null>;
const sessions = new Map<string, {
    state: State;
    listeners: Set<() => void>;
    timer?: ReturnType<typeof setTimeout>;
}>();
const WINDOW = 6000;
const stable = (value: unknown): string => JSON.stringify(value, (_, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v) ?? "undefined";
export function useTodoBulk(account: string, kind: string, tool: string, enabled: boolean, send: Send, refresh: () => void) {
    const key = `itsha_todo_bulk_v1:${encodeURIComponent(account)}:${kind}:${encodeURIComponent(tool)}`;
    const [, render] = useState(0);
    const session = () => {
        let value = sessions.get(key);
        if (!value) {
            value = { state: { job: null }, listeners: new Set() };
            sessions.set(key, value);
        }
        return value;
    };
    const publish = (state: State) => { const value = session(); value.state = state; value.listeners.forEach(fn => fn()); };
    const read = (): Job | null => {
        const raw = localStorage.getItem(key);
        if (!raw)
            return null;
        const job = JSON.parse(raw) as Job;
        if (!job || !["reset", "delete"].includes(job.action) || !["waiting", "saving"].includes(job.phase)
            || typeof job.id !== "string" || !Number.isFinite(job.until) || !Number.isInteger(job.confirmed)
            || !Array.isArray(job.rows) || !Array.isArray(job.roots) || job.roots.some(id => typeof id !== "string")
            || job.rows.some(row => !row || typeof row.id !== "string" || typeof row.text !== "string"))
            throw Error("Saved bulk changes need review. The original items are kept.");
        return job;
    };
    const persist = (job: Job | null) => {
        if (job) {
            const raw = JSON.stringify(job);
            localStorage.setItem(key, raw);
            if (localStorage.getItem(key) !== raw)
                throw Error("Could not protect this change. Try again.");
        }
        else
            localStorage.removeItem(key);
    };
    const run = async () => {
        if (!navigator.locks) {
            persist(null);
            publish({ job: null, error: "Bulk changes aren’t available in this browser. Use individual task actions here." });
            return;
        }
        await navigator.locks.request(key, async () => {
            let job = read();
            if (!job)
                return;
            if (me() !== account) {
                publish({ job: null });
                return;
            }
            if (job.phase === "waiting" && connectionOffline()) {
                schedule({ ...job, until: Date.now() + 15000 });
                return;
            }
            if (job.phase === "saving") {
                persist(null);
                publish({ job: null, error: `A bulk change was interrupted after ${job.confirmed} confirmed saves. Review the list before trying again.` });
                refresh();
                return;
            }
            job = { ...job, phase: "saving" };
            persist(job);
            publish({ job });
            const captured = job;
            const receipt: Receipt = { items: [], removed: [] };
            try {
                for (const id of captured.roots) {
                    if (me() !== account)
                        throw Error("Your account changed. Review this list when you return.");
                    const fresh = await send({ do: "read", tool: kind, in: tool, data: { tz: new Date().getTimezoneOffset() } });
                    const rows = fresh?.data.items as Item[] | undefined;
                    if (!rows)
                        throw Error("Could not confirm the saved list. Remaining items were kept.");
                    const original = captured.rows.find(row => row.id === id), current = rows.find(row => row.id === id);
                    if (!original || !current)
                        throw Error("An item changed elsewhere. Remaining items were kept.");
                    if (captured.action === "delete") {
                        const branch = todoSubtree(rows, id), expected = todoSubtree(captured.rows, id);
                        if (stable(branch.sort((a, b) => a.id.localeCompare(b.id))) !== stable(expected.sort((a, b) => a.id.localeCompare(b.id))))
                            throw Error("A selected task changed elsewhere. Remaining items were kept.");
                    }
                    else if (current.doneAt !== original.doneAt || current.completionCount !== original.completionCount || current.nextAt !== original.nextAt || stable(current.recurrence) !== stable(original.recurrence))
                        throw Error("A completion changed elsewhere. Remaining items were kept.");
                    const result = await send({ do: captured.action === "delete" ? "remove" : "update", tool: kind, in: tool, data: { match: id, ...(captured.action === "reset" ? { done: false, expectedCompletionCount: current.completionCount ?? 0, tz: new Date().getTimezoneOffset() } : {}) } });
                    if (!result || (captured.action === "reset" && (result.data.item as Item | undefined)?.done !== false))
                        throw Error("A save could not be confirmed. Review the list before trying again.");
                    if (captured.action === "reset")
                        receipt.items.push(result.data.item as Item);
                    else
                        receipt.removed.push(...todoSubtree(captured.rows, id).map(row => row.id));
                    captured.confirmed++;
                    persist(captured);
                    publish({ job: { ...captured } });
                    notifyList(listKey(kind, tool));
                }
                persist(null);
                publish({ job: null, receipt, message: captured.action === "reset" ? `Reset ${captured.roots.length} ${captured.roots.length === 1 ? "task" : "tasks"}.` : `Removed ${captured.rows.length} ${captured.rows.length === 1 ? "item" : "items"}.` });
            }
            catch (error) {
                persist(null);
                publish({ job: null, receipt, error: `${captured.confirmed} of ${captured.roots.length} saved. ${error instanceof Error ? error.message : "Review the list before trying again."}` });
            }
            finally {
                refresh();
                notifyList(listKey(kind, tool));
            }
        });
    };
    const schedule = (job: Job) => { const value = session(); clearTimeout(value.timer); value.timer = setTimeout(() => void run().catch(() => { publish({ job: null, error: "Could not save the bulk change. Review the list." }); refresh(); }), Math.max(0, job.until - Date.now())); };
    useEffect(() => {
        if (!enabled || !tool)
            return;
        const value = session(), listener = () => render(n => n + 1);
        value.listeners.add(listener);
        const restore = () => {
            try {
                const job = read();
                publish({ job });
                if (job)
                    schedule(job);
                else
                    refresh();
            }
            catch {
                publish({ job: null, error: "Saved bulk changes could not be read. The original items are kept." });
            }
        };
        if (!value.state.job && !value.state.error && !value.state.message && !value.state.receipt)
            restore();
        else
            listener();
        const storage = (event: StorageEvent) => {
            if (event.key === key)
                restore();
        };
        window.addEventListener("storage", storage);
        return () => { value.listeners.delete(listener); window.removeEventListener("storage", storage); };
    }, [key, enabled, tool]);
    const stage = async (action: Job["action"], rows: Item[], roots: string[]) => {
        if (!enabled || !roots.length || session().state.job)
            return false;
        try {
            if (!navigator.locks)
                throw Error("Bulk changes aren’t available in this browser. Use individual task actions here.");
            return await navigator.locks.request(key, () => {
                if (me() !== account)
                    throw Error("Your account changed. Reopen the list to continue.");
                const existing = read();
                if (existing) {
                    publish({ job: existing, error: "Another bulk change is pending. Review it first." });
                    schedule(existing);
                    return false;
                }
                const job: Job = { id: crypto.randomUUID(), action, rows, roots, until: Date.now() + WINDOW, phase: "waiting", confirmed: 0 };
                persist(job);
                publish({ job });
                schedule(job);
                return true;
            });
        }
        catch (error) {
            publish({ job: null, error: error instanceof Error ? error.message : "Could not protect this change." });
            return false;
        }
    };
    const undo = async () => {
        if (!navigator.locks)
            return;
        await navigator.locks.request(key, () => {
            const job = read();
            if (!job || job.phase !== "waiting" || me() !== account)
                return;
            clearTimeout(session().timer);
            persist(null);
            publish({ job: null, message: "Restored all items." });
            refresh();
        });
    };
    const state = session().state;
    const dismiss = useCallback(() => {
        const value = sessions.get(key);
        if (value && !value.state.job) {
            value.state = { job: null };
            value.listeners.forEach(fn => fn());
        }
    }, [key]);
    const consumeReceipt = useCallback(() => {
        const value = sessions.get(key);
        if (value?.state.receipt) {
            value.state = { ...value.state, receipt: undefined };
            value.listeners.forEach(fn => fn());
        }
    }, [key]);
    return { ...state, stage, undo, dismiss, consumeReceipt };
}

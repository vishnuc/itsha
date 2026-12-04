"use client";
export type SyncChoice = {
    id: string;
    at: number;
    kind: "conflict" | "removed";
    name: string;
    base: any;
    local: any;
    remote: any;
    jobs: any[];
    copyable: boolean;
    decision?: "local" | "other" | "both";
    copyId?: string;
    source?: "live";
    problem?: string;
    removedRows?: any[];
    peer?: {
        resource: string;
        base: any;
        local: any;
        remote: any;
        jobs: any[];
    };
    prior?: {
        confirmed: any;
        jobs: any[];
    };
};
export type StoredSync = {
    account: string;
    resource: string;
    confirmed: any;
    projected: any;
    jobs: any[];
    rejected: any[];
    complete?: boolean;
    ownRevision?: {
        local: number;
        remote: number;
    };
    deleted?: boolean;
    handoffs?: Record<string, {
        input: string;
        result: any;
        http: number;
    }>;
    recoveryVersion?: 3;
    choice?: SyncChoice;
    notice?: {
        id: string;
        at: number;
        message: string;
        recovery?: boolean;
        announced?: boolean;
    };
    bases?: Record<string, any>;
};
const NAME = "itsha-sync-v1", TABLE = "resources";
let opened: Promise<IDBDatabase> | undefined;
function db() {
    return opened ??= new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open(NAME, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(TABLE);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => { opened = undefined; reject(r.error); };
    });
}
const key = (account: string, resource: string) => JSON.stringify([location.origin, account, resource]);
export async function readSync(account: string, resource: string): Promise<StoredSync | undefined> {
    const d = await db();
    return new Promise((resolve, reject) => {
        const r = d.transaction(TABLE).objectStore(TABLE).get(key(account, resource));
        r.onsuccess = () => {
            const v = r.result;
            if (v && (v.account !== account || v.resource !== resource || !Array.isArray(v.jobs) || !Array.isArray(v.rejected)))
                reject(Error("Saved changes need review. Their original data is kept."));
            else
                resolve(v);
        };
        r.onerror = () => reject(r.error);
    });
}
export async function writeSync(value: StoredSync) {
    return writeSyncMany([value]);
}
export async function writeSyncMany(values: StoredSync[]) {
    const d = await db();
    await new Promise<void>((resolve, reject) => {
        const tx = d.transaction(TABLE, "readwrite");
        for (const value of values)
            tx.objectStore(TABLE).put(value, key(value.account, value.resource));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}
export async function allSync(account: string): Promise<StoredSync[]> {
    const d = await db();
    return new Promise((resolve, reject) => {
        const prefix = JSON.stringify([location.origin, account]).slice(0, -1) + ",";
        const r = d.transaction(TABLE).objectStore(TABLE).getAll(IDBKeyRange.bound(prefix, prefix + "\uffff"));
        r.onsuccess = () => resolve(r.result.filter((v: StoredSync) => v.account === account));
        r.onerror = () => reject(r.error);
    });
}
export async function forgetSyncedAccount(account: string): Promise<boolean> {
    if (!account)
        return false;
    const d = await db();
    return new Promise((resolve, reject) => {
        const tx = d.transaction(TABLE, "readwrite"), store = tx.objectStore(TABLE), own: IDBValidKey[] = [], r = store.openCursor();
        let kept = false;
        r.onsuccess = () => {
            const cursor = r.result;
            if (!cursor) {
                if (!kept)
                    for (const k of own)
                        store.delete(k);
                return;
            }
            const v = cursor.value;
            if (v?.account === account && typeof v.resource === "string" && cursor.key === key(account, v.resource)) {
                if (!Array.isArray(v.jobs) || v.jobs.length || !Array.isArray(v.rejected) || v.rejected.length || v.choice)
                    kept = true;
                else
                    own.push(cursor.key);
            }
            else if (v?.account === account)
                kept = true;
            cursor.continue();
        };
        tx.oncomplete = () => resolve(!kept);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}
export function syncLock<T>(account: string, resource: string, run: () => Promise<T>): Promise<T> {
    if (!navigator.locks)
        return Promise.reject(Error("This browser cannot protect offline changes. Your input is kept."));
    return navigator.locks.request(key(account, resource), run) as Promise<T>;
}
const UNSAFE = new Set(["__proto__", "prototype", "constructor"]);
export const syncEqual = (a: any, b: any): boolean => stable(a) === stable(b);
function stable(value: any): string | undefined {
    return JSON.stringify(value, (_key, v) => v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(Object.keys(v).filter(k => !UNSAFE.has(k)).sort().map(k => [k, v[k]])) : v);
}
const object = (v: any) => v !== null && typeof v === "object" && !Array.isArray(v);
class SyncClash extends Error {
}
function part(base: any, local: any, remote: any, force: boolean): any {
    if (syncEqual(local, base))
        return structuredClone(remote);
    if (syncEqual(remote, base) || syncEqual(local, remote))
        return structuredClone(local);
    if (object(base) && object(local) && object(remote)) {
        const out: any = {};
        for (const key of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])) {
            if (UNSAFE.has(key))
                continue;
            const value = part(base[key], local[key], remote[key], force);
            if (value !== undefined)
                out[key] = value;
        }
        return out;
    }
    if (Array.isArray(base) && Array.isArray(local) && Array.isArray(remote)) {
        const key = ["id", "uid", "tid"].find(k => [base, local, remote].every(a => a.every(v => object(v) && typeof v[k] === "string") && new Set(a.map(v => v[k])).size === a.length));
        const strings = [base, local, remote].every(a => a.every(v => typeof v === "string") && new Set(a).size === a.length);
        if (key || strings) {
            const id = (v: any) => key ? v[key] : v, maps = [base, local, remote].map(a => new Map<string, any>(a.map(v => [id(v), v]))), merged = new Map<string, any>();
            for (const k of new Set([...maps[0].keys(), ...maps[1].keys(), ...maps[2].keys()])) {
                const v = part(maps[0].get(k), maps[1].get(k), maps[2].get(k), force);
                if (v !== undefined)
                    merged.set(k, v);
            }
            const common = base.map(id).filter(k => maps[1].has(k) && maps[2].has(k));
            const order = (a: any[]) => a.map(id).filter(k => common.includes(k));
            const changed = !syncEqual(order(base), order(local)), peerChanged = !syncEqual(order(base), order(remote));
            if (changed && peerChanged && !syncEqual(order(local), order(remote)) && !force)
                throw new SyncClash();
            const preferred = (changed ? local : remote).map(id), other = (changed ? remote : local).map(id);
            for (let i = 0; i < other.length; i++)
                if (!preferred.includes(other[i])) {
                    const prior = other.slice(0, i).reverse().find(k => preferred.includes(k));
                    preferred.splice(prior === undefined ? 0 : preferred.indexOf(prior) + 1, 0, other[i]);
                }
            return preferred.filter(k => merged.has(k)).map(k => merged.get(k));
        }
    }
    if (force)
        return structuredClone(local);
    throw new SyncClash();
}
export function mergeSync(base: any, local: any, remote: any, force = false): {
    ok: true;
    value: any;
} | {
    ok: false;
} {
    try {
        return { ok: true, value: part(base, local, remote, force) };
    }
    catch {
        return { ok: false };
    }
}
const META = new Set(["rev", "updatedAt", "updated_at", "createdAt", "created_at", "contentRef"]);
export function syncContent(value: any): any {
    if (Array.isArray(value))
        return value.map(syncContent);
    if (!object(value))
        return value;
    const out: any = {};
    for (const [key, v] of Object.entries(value)) {
        if (META.has(key) || UNSAFE.has(key))
            continue;
        if ((key === "options" || key === "meta") && v === null) {
            out[key] = {};
            continue;
        }
        if ((key === "options" || key === "meta") && typeof v === "string") {
            try {
                out[key] = syncContent(JSON.parse(v));
                continue;
            }
            catch { }
        }
        out[key] = syncContent(v);
    }
    return out;
}
export function editableSnapshot(resource: string, snapshot: any): any {
    if (!snapshot)
        return snapshot;
    if (resource.startsWith("tool:"))
        return syncContent({ parent: snapshot.parent, rows: [...(snapshot.rows ?? [])].sort((a: any, b: any) => String(a.id).localeCompare(String(b.id))) });
    if (snapshot.space)
        return syncContent({ space: { name: snapshot.space.name, state: snapshot.space.state } });
    if (snapshot.entry)
        return syncContent({ entry: snapshot.entry });
    if (snapshot.preferences)
        return syncContent({ preferences: snapshot.preferences });
    if ("value" in snapshot)
        return syncContent({ value: snapshot.value, scope: snapshot.scope });
    return syncContent(snapshot);
}
export function itemName(record: StoredSync, snapshot = record.projected): string {
    return snapshot?.space?.name ?? snapshot?.parent?.name ?? snapshot?.entry?.name ?? record.jobs[0]?.panel?.name ?? (record.resource.includes("/widgets/") ? "This app" : record.resource.endsWith("/preferences") ? "Your settings" : record.resource.endsWith("/local_e6f0a1fbb43c") ? "Local_f05807eaa6ed" : "This item");
}
export function needsSyncWork(record: StoredSync, base: any, local: any): boolean {
    return !syncEqual(editableSnapshot(record.resource, base), editableSnapshot(record.resource, local));
}
export function holdSyncChoice(record: StoredSync, kind: SyncChoice["kind"], remote: any, base = record.jobs[0]?.before ?? record.confirmed, local = record.projected, jobs = record.jobs) {
    if (record.choice)
        return;
    if (!needsSyncWork(record, base, local) && !jobs.some((j: any) => j.method === "DELETE" || j.body?.do === "deleteTool")) {
        record.jobs = [];
        record.confirmed = remote ?? record.confirmed;
        record.projected = record.confirmed;
        record.deleted = kind === "removed";
        return;
    }
    const at = Date.now();
    record.choice = { id: crypto.randomUUID(), at, kind, source: "live", name: itemName(record, local), base: structuredClone(base), local: structuredClone(local), remote: structuredClone(remote), jobs: structuredClone(jobs),
        copyable: !!(local?.space || local?.parent || local?.entry || local?.value) };
    record.jobs = [];
    record.deleted = kind === "removed";
    record.recoveryVersion = 3;
}
export function restoreSyncMetadata(value: any, local: any, remote: any): any {
    if (Array.isArray(value)) {
        const identity = (v: any) => v && typeof v === "object" ? (v.id ?? v.uid ?? v.tid) : undefined;
        return value.map((v, i) => {
            const id = identity(v), find = (a: any) => Array.isArray(a) ? id === undefined ? a[i] : a.find(x => identity(x) === id) : undefined;
            return restoreSyncMetadata(v, find(local), find(remote));
        });
    }
    if (!object(value))
        return value;
    const out: any = {};
    for (const [key, v] of Object.entries(value))
        out[key] = restoreSyncMetadata(v, local?.[key], remote?.[key]);
    for (const key of META)
        if (remote?.[key] !== undefined || local?.[key] !== undefined)
            out[key] = remote?.[key] ?? local?.[key];
    return out;
}

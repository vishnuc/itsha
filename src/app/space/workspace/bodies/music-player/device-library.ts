"use client";
export type DeviceTrack = {
    id: string;
    title: string;
    artist?: string;
    ms: number;
    mime: string;
    bytes: number;
    at: number;
    cloudId?: string;
};
type Row = DeviceTrack & {
    key: string;
    scope: string;
    blob: Blob;
};
const DB = "itsha-music", STORE = "tracks", VERSION = 1;
let opening: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
    if (opening)
        return opening;
    opening = new Promise<IDBDatabase>((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
            reject(Error("This browser cannot keep music on this device."));
            return;
        }
        const request = indexedDB.open(DB, VERSION);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE))
                db.createObjectStore(STORE, { keyPath: "key" }).createIndex("scope", "scope");
        };
        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => { db.close(); opening = null; };
            resolve(db);
        };
        request.onerror = () => reject(request.error ?? Error("This browser cannot keep music on this device."));
        request.onblocked = () => reject(Error("Close Itsha in your other tabs, then try again."));
    });
    opening.catch(() => { opening = null; });
    return opening;
}
const scopeOf = (account: string, tool: string) => `${account || "guest"}|${tool}`;
const done = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});
const finished = (tx: IDBTransaction) => new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? Error("This device could not save the track."));
    tx.onabort = () => reject(tx.error ?? Error("This device could not save the track."));
});
function storageError(error: unknown): Error {
    const name = (error as {
        name?: string;
    } | null)?.name;
    return name === "QuotaExceededError" ? Error("This device is out of space for music. Remove some tracks and try again.")
        : error instanceof Error ? error : Error("This device could not save the track.");
}
const listeners = new Map<string, Set<() => void>>();
let channel: BroadcastChannel | null = null;
function announce(scope: string) {
    listeners.get(scope)?.forEach(listener => listener());
    try {
        channel?.postMessage(scope);
    }
    catch { }
}
export function subscribeDeviceLibrary(account: string, tool: string, listener: () => void) {
    const scope = scopeOf(account, tool);
    if (!channel && typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel("itsha-music");
        channel.onmessage = event => {
            if (typeof event.data === "string")
                listeners.get(event.data)?.forEach(fn => fn());
        };
    }
    const set = listeners.get(scope) ?? new Set();
    set.add(listener);
    listeners.set(scope, set);
    return () => {
        set.delete(listener);
        if (!set.size)
            listeners.delete(scope);
    };
}
const strip = ({ key: _key, scope: _scope, blob: _blob, ...track }: Row): DeviceTrack => track;
export async function listDeviceTracks(account: string, tool: string): Promise<DeviceTrack[]> {
    const db = await open();
    const rows = await done(db.transaction(STORE).objectStore(STORE).index("scope").getAll(scopeOf(account, tool)) as IDBRequest<Row[]>);
    return rows.map(strip).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}
export async function addDeviceTrack(account: string, tool: string, blob: Blob, meta: Omit<DeviceTrack, "id" | "at" | "bytes"> & {
    at?: number;
}): Promise<DeviceTrack> {
    const db = await open(), scope = scopeOf(account, tool);
    const id = `dv_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const track: DeviceTrack = { ...meta, id, at: meta.at ?? Date.now(), bytes: blob.size };
    try {
        void navigator.storage?.persist?.();
    }
    catch { }
    try {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put({ ...track, key: `${scope}|${id}`, scope, blob } satisfies Row);
        await finished(tx);
    }
    catch (error) {
        throw storageError(error);
    }
    announce(scope);
    return track;
}
export async function deviceTrackBlob(account: string, tool: string, id: string): Promise<Blob | null> {
    const db = await open(), scope = scopeOf(account, tool);
    const row = await done(db.transaction(STORE).objectStore(STORE).get(`${scope}|${id}`) as IDBRequest<Row | undefined>);
    return row?.blob ?? null;
}
export async function updateDeviceTrack(account: string, tool: string, id: string, patch: Partial<Pick<DeviceTrack, "title" | "artist">>) {
    const db = await open(), scope = scopeOf(account, tool), key = `${scope}|${id}`;
    const tx = db.transaction(STORE, "readwrite"), store = tx.objectStore(STORE);
    const row = await done(store.get(key) as IDBRequest<Row | undefined>);
    if (row)
        store.put({ ...row, ...patch });
    await finished(tx);
    announce(scope);
}
export async function removeDeviceTrack(account: string, tool: string, id: string) {
    const db = await open(), scope = scopeOf(account, tool);
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(`${scope}|${id}`);
    await finished(tx);
    announce(scope);
}

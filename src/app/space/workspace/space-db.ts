const DB_NAME = "itsha_space";
const DB_VERSION = 2;
export const WALL_STORE = "wallpaper";
export const AUDIO_STORE = "audio";
export function openSpaceDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
            reject(new Error("no indexeddb"));
            return;
        }
        let req: IDBOpenDBRequest;
        try {
            req = indexedDB.open(DB_NAME, DB_VERSION);
        }
        catch (e) {
            reject(e);
            return;
        }
        req.onupgradeneeded = () => {
            for (const store of [WALL_STORE, AUDIO_STORE]) {
                if (!req.result.objectStoreNames.contains(store))
                    req.result.createObjectStore(store);
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error("blocked"));
    });
}
export function runStore<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
    return openSpaceDb().then((db) => new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        req.onsuccess = () => resolve(req.result as T);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
        tx.onabort = () => { db.close(); reject(tx.error); };
    }));
}
export type StoredMedia = {
    blob: Blob;
    name: string;
    size: number;
};
export type StoredMediaWithId = StoredMedia & {
    id: string;
};
export function listMedia(store: string): Promise<StoredMediaWithId[]> {
    return openSpaceDb().then((db) => new Promise<StoredMediaWithId[]>((resolve, reject) => {
        const tx = db.transaction(store, "readonly");
        const st = tx.objectStore(store);
        const keysReq = st.getAllKeys();
        const valsReq = st.getAll();
        tx.oncomplete = () => {
            db.close();
            const out: StoredMediaWithId[] = [];
            const keys = keysReq.result as unknown[];
            const vals = valsReq.result as StoredMedia[];
            for (let i = 0; i < keys.length; i++) {
                const id = keys[i], rec = vals[i];
                if (typeof id === "string" && rec && rec.blob instanceof Blob)
                    out.push({ id, ...rec });
            }
            out.sort((a, b) => (a.id < b.id ? -1 : 1));
            resolve(out);
        };
        tx.onabort = () => { db.close(); reject(tx.error); };
    })).catch(() => []);
}
export function addMedia(store: string, file: File, limit: number): Promise<string> {
    const id = `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const rec: StoredMedia = { blob: file, name: file.name, size: file.size };
    return openSpaceDb().then((db) => new Promise<string>((resolve, reject) => {
        const tx = db.transaction(store, "readwrite");
        const st = tx.objectStore(store);
        const countReq = st.count();
        countReq.onsuccess = () => {
            if (countReq.result >= limit) {
                tx.abort();
                return;
            }
            st.put(rec, id);
        };
        tx.oncomplete = () => { db.close(); resolve(id); };
        tx.onabort = () => {
            db.close();
            reject(tx.error ?? new Error("full"));
        };
    }));
}
export function removeMedia(store: string, id: string): Promise<void> {
    return runStore<void>(store, "readwrite", (s) => s.delete(id)).catch(() => undefined);
}

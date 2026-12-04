export type GuestExport = {
    v: 1;
    importId: string;
    snapshotHash: string;
    tools: unknown[];
    space: unknown;
};
type Reply = {
    status: number;
    body: unknown;
};
type Engine = {
    init(o: {
        bytes: Uint8Array | null;
        persist(bytes: Uint8Array): Promise<void>;
        wasmUrl: string;
    }): Promise<void>;
    handle(r: {
        method: string;
        path: string;
        body: unknown;
    }): Promise<Reply>;
    exportGuest(): Promise<GuestExport>;
    wipe(): Promise<void>;
};
const STORE = 'db', LOCK = 'self-hosted-sqlite-writer';
let database: Promise<IDBDatabase>, script: Promise<Engine>, engine: Engine | null = null, version = -1, stale = true;
let queue: Promise<unknown> = Promise.resolve();
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('self-hosted-sqlite') : null;
channel?.addEventListener('message', () => { stale = true; window.dispatchEvent(new Event('self-hosted-data-changed')); });
function idb() { return database ??= new Promise((resolve, reject) => { const open = indexedDB.open('self-hosted', 1); open.onupgradeneeded = () => open.result.createObjectStore(STORE); open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); }); }
async function read() {
    const db = await idb();
    return new Promise<{
        bytes: Uint8Array | null;
        version: number;
    }>((resolve, reject) => { const tx = db.transaction(STORE); const store = tx.objectStore(STORE); const bytes = store.get('data'), rev = store.get('version'); tx.oncomplete = () => resolve({ bytes: bytes.result ?? null, version: rev.result ?? 0 }); tx.onerror = () => reject(tx.error); });
}
async function persist(bytes: Uint8Array) { const db = await idb(); const next = version + 1; await new Promise<void>((resolve, reject) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(bytes, 'data'); tx.objectStore(STORE).put(next, 'version'); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); }); version = next; channel?.postMessage({ version }); }
function load() {
    return script ??= new Promise<Engine>((resolve, reject) => {
        const element = document.createElement('script');
        element.src = '/guest/engine.js';
        element.onload = () => resolve((window as unknown as {
            ItshaGuestEngine: Engine;
        }).ItshaGuestEngine);
        element.onerror = () => reject(Error('Local engine failed to load'));
        document.head.append(element);
    });
}
async function exclusive<T>(run: (engine: Engine) => Promise<T>): Promise<T> {
    if (!navigator.locks)
        throw Error('This browser needs Web Locks for safe local storage. Use a current browser on localhost or HTTPS.');
    const task = () => navigator.locks.request(LOCK, async () => {
        const stored = await read();
        const current = engine ?? await load();
        if (!engine || stored.version !== version || stale) {
            version = stored.version;
            stale = false;
            await current.init({ bytes: stored.bytes, persist, wasmUrl: '/guest/sql-wasm.wasm' });
            engine = current;
        }
        return run(current);
    });
    const next = queue.then(task, task);
    queue = next.catch(() => { });
    return next;
}
export function startGuestHost() { }
export async function openGuestStore(..._owner: unknown[]) { await exclusive(async () => { }); }
export const guestRequest = (method: string, path: string, body: unknown): Promise<Reply> => exclusive(engine => engine.handle({ method, path, body }));
export const guestExport = () => exclusive(engine => engine.exportGuest());
export const guestHasData = async () => !!(await read()).bytes;
export const deleteGuestStore = () => exclusive(engine => engine.wipe());
export const moveGuestStore = async (..._args: unknown[]) => false;
export const exportLocalBackup = () => exclusive(async () => {
    const stored = await read();
    if (!stored.bytes)
        throw Error('No local database');
    return stored.bytes;
});
export async function importLocalBackup(bytes: Uint8Array) {
    await exclusive(async (current) => {
        const before = await read();
        try {
            await current.init({ bytes, persist, wasmUrl: '/guest/sql-wasm.wasm' });
            await persist(bytes);
            const reply = await current.handle({ method: 'POST', path: '/api/v1/workspace/bootstrap', body: null });
            if (reply.status !== 200)
                throw Error('Invalid local backup');
        }
        catch (error) {
            if (before.bytes)
                await persist(before.bytes);
            await current.init({ bytes: before.bytes, persist, wasmUrl: '/guest/sql-wasm.wasm' });
            throw error;
        }
    });
    window.dispatchEvent(new Event('self-hosted-data-changed'));
}

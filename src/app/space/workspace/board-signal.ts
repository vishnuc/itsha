let version = 0;
let queued = false;
const listeners = new Set<() => void>();
export function bumpBoard() {
    version++;
    if (queued)
        return;
    queued = true;
    queueMicrotask(() => {
        queued = false;
        for (const fn of listeners)
            fn();
    });
}
export function subscribeBoard(fn: () => void) {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
}
export const boardVersion = () => version;

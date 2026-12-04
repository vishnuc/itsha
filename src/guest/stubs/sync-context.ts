import type { SyncExecution } from "../../local/adapters/unit_70608e6c3bb4e900.ts";
export type { SyncExecution } from "../../local/adapters/unit_70608e6c3bb4e900.ts";
let current: SyncExecution | undefined;
export const syncExecution = () => current;
export async function withSyncExecution<T>(value: SyncExecution, run: () => Promise<T>): Promise<T> {
    const before = current;
    current = value;
    try {
        return await run();
    }
    finally {
        current = before;
    }
}
export function mutationUUID() {
    if (!current)
        return crypto.randomUUID();
    const h = current.id.replace(/-/g, "").slice(0, 24) + (++current.sequence).toString(16).padStart(8, "0");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export const mutationTime = () => current?.at ?? Date.now();

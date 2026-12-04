import { type SyncChoice } from "../../app/space/workspace/sync-store.ts";
import { type ToolKind, type ToolSummary } from "../../app/space/workspace/tools.ts";
type Json = Record<string, any>;
export const SYNC_EVENT: string = "local-storage-status";
export type SyncStatus = {
    pending: number;
    message: string;
    failedAt: number;
    stalled: boolean;
    prompt?: {
        resource: string;
        choice: SyncChoice;
    };
    notice?: {
        resource: string;
        id: string;
        recovery: boolean;
    };
};
export const syncStatus: () => SyncStatus = ((): SyncStatus => { return { pending: 0, message: "", failedAt: 0, stalled: false }; });
export const syncEnabled: () => boolean = ((): boolean => { return false; });
export function toolCreatePending(toolId: string): Promise<boolean> { return Promise.resolve(false); }
export const seedSyncSpace: (owner: string, space: Json) => Promise<void> = ((owner: string, space: Json): Promise<void> => { return Promise.resolve(undefined); });
export function prepareLocalRead(owner: string, kind: string, id: string, query?: Json): Promise<Record<string, unknown> | null> { return Promise.resolve(null); }
export function ensureDefaultSummary(kind: ToolKind, preset: string): Promise<ToolSummary | null> { return Promise.resolve(null); }
export function localToolRequest(body: Json, owner?: string, epoch?: number): Promise<Response> { return Promise.resolve({} as Response); }
export function exportSyncRecovery(): Promise<void> { return Promise.resolve(undefined); }
export function installSyncEngine(owner: string): void { return undefined; }
export function stopSyncEngine(): void { return undefined; }
export function dismissSyncNotice(resource: string, id: string): Promise<void> { return Promise.resolve(undefined); }
export function resolveSyncChoice(resource: string, id: string, decision: "local" | "other" | "both"): Promise<void> { return Promise.resolve(undefined); }
export {};

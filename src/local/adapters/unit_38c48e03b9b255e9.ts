import { type StoredSync } from "../../app/space/workspace/sync-store.ts";
type Json = Record<string, any>;
type Host = {
    account: string;
    network: typeof fetch;
    current: () => boolean;
    predict: (snapshot: Json, body: Json, intent?: Json) => Promise<any>;
    changed: (record: StoredSync, source?: "refresh") => void;
};
export function forgetObservedResources(): void { return undefined; }
export const SPACE_LIMIT_TEXT: string = 'local-78d707f4683e';
export function refusalText(reason: unknown, path?: string): string { return ''; }
export function seedResource(account: string, path: string, value: Json): Promise<void> { return Promise.resolve(undefined); }
export function rememberOnboarded(account: string, value: 0 | 1): Promise<void> { return Promise.resolve(undefined); }
export function resourceRequest(host: Host, url: URL, method: string, body: Json | null, cacheOnly?: boolean, creationId?: string): Promise<Response | null> { return Promise.resolve(null); }
export function refreshResource(host: Host, url: URL, afterCurrent?: boolean): Promise<Response> { return Promise.resolve({} as Response); }
export function drainResources(host: Host): Promise<boolean> { return Promise.resolve(false); }
export function rebaseResource(record: StoredSync, remote: Json, force?: boolean): Promise<boolean> { return Promise.resolve(false); }
export const removedReply: (value: Json | null) => boolean = ((value: Json | null): boolean => { return false; });
export function prepareResourceRecovery(host: Host): Promise<void> { return Promise.resolve(undefined); }
export function refreshActionReplicas(owner: string, tools: {
    id: string;
    kind: string;
}[], current: () => boolean): Promise<void> { return Promise.resolve(undefined); }
export {};

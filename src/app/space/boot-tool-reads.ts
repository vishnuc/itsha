import { readSync } from "./workspace/sync-store.ts";
import { bootSnapshot } from "./boot-state.ts";
import { observeRequestLimit } from "./workspace/request-backoff.ts";
const keyOf = (kind: string, id: string) => `${kind}:${id}`;
export function warmBootTool(owner: string, kind: string, id: string) {
    const boot = window.__itshaBootReads;
    if (!boot?.replicas || boot.account !== owner || bootSnapshot().phase !== "loading" || !/^t_[a-z0-9]{1,40}$/.test(id) || navigator.onLine === false)
        return;
    const key = keyOf(kind, id);
    if (boot.replicas.has(key))
        return;
    const current = (): boolean => window.__itshaBootReads === boot && boot.replicas.get(key) === flight;
    const flight: Promise<Response | null> = (async () => {
        if (await readSync(owner, `tool:${id}`) || !current())
            return null;
        const response = await boot.network("/api/v1/sync/tool", {
            method: "POST", headers: { "content-type": "application/json", "X-Local-Sync-Account": owner },
            body: JSON.stringify({ mode: "read", body: { do: "read", tool: kind, in: id } }), signal: AbortSignal.timeout(20000),
        });
        if (response.status === 429 && current())
            await observeRequestLimit(response, owner);
        return current() && (response.ok || response.status === 429) ? response : null;
    })().catch(() => null);
    boot.replicas.set(key, flight);
}
export async function takeBootTool(owner: string, kind: string, id: string): Promise<Response | null> {
    const boot = window.__itshaBootReads, key = keyOf(kind, id);
    const flight = boot?.account === owner ? boot.replicas?.get(key) : undefined;
    if (!boot || !flight)
        return null;
    const result = await flight;
    if (window.__itshaBootReads !== boot || boot.replicas.get(key) !== flight)
        return null;
    boot.replicas.set(key, Promise.resolve(null));
    return result;
}

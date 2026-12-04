"use client";
import { deferredRequest, observeRequestLimit, requestAccount } from "./request-backoff.ts";
export const CONNECTION_RESTORED = "itsha:connection-restored";
const listeners = new Set<() => void>();
let offline: boolean | undefined, listening = false, network: typeof fetch | undefined, generation = 0;
export const connectionOffline = () => offline ?? (typeof navigator !== "undefined" && navigator.onLine === false);
function update(next: boolean, restored = true) {
    const previous = connectionOffline();
    offline = next;
    if (previous === next)
        return;
    listeners.forEach(listener => listener());
    if (!next && restored)
        window.dispatchEvent(new Event(CONNECTION_RESTORED));
}
function listen() {
    if (listening || typeof window === "undefined")
        return;
    listening = true;
    offline ??= navigator.onLine === false;
    window.addEventListener("offline", () => { generation++; update(true); });
    window.addEventListener("online", () => { generation++; update(false, false); });
}
export function subscribeConnection(listener: () => void) {
    listen();
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}
export function observeNetwork(fetcher: typeof fetch): typeof fetch {
    listen();
    const observed: typeof fetch = async (input, init) => {
        const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href);
        const api = url.origin === location.origin && url.pathname.startsWith("/api/")
            && url.pathname !== "/api/auth" && !url.pathname.startsWith("/api/auth/");
        const deferred = api ? deferredRequest(url.pathname) : null;
        if (deferred)
            return deferred;
        const owner = requestAccount();
        const started = generation;
        const response = await fetcher(input, init);
        if (api)
            await observeRequestLimit(response, owner);
        const uncached = /\bno-store\b/i.test(response.headers.get("cache-control") ?? "")
            || init?.cache === "no-store" || input instanceof Request && input.cache === "no-store";
        if (started === generation && url.origin === location.origin && url.pathname.startsWith("/api/") && uncached && response.status > 0)
            update(false);
        return response;
    };
    network = observed;
    return observed;
}
export async function retryConnection(): Promise<void> {
    listen();
    const started = generation;
    const response = await (network ?? window.fetch.bind(window))("/api/v1/app-config", {
        cache: "no-store", headers: { "X-Local-Fresh": "1" }, signal: AbortSignal.timeout(8000),
    });
    if (started === generation && response.status > 0) {
        const wasOffline = connectionOffline();
        update(false);
        if (!wasOffline)
            window.dispatchEvent(new Event(CONNECTION_RESTORED));
    }
}

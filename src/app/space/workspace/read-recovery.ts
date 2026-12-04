"use client";
import { CONNECTION_RESTORED, connectionOffline } from "./connection-status.ts";
import { observeRequestLimit, requestAccount, requestRetryAt } from "./request-backoff.ts";
export const canRead = () => typeof document === "undefined" || document.visibilityState !== "hidden" && !connectionOffline();
export function onReadWake(read: () => void) {
    if (typeof window === "undefined")
        return () => { };
    const wake = () => {
        if (canRead())
            read();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    window.addEventListener(CONNECTION_RESTORED, wake);
    return () => {
        document.removeEventListener("visibilitychange", wake);
        window.removeEventListener("online", wake);
        window.removeEventListener(CONNECTION_RESTORED, wake);
    };
}
function waitToRead(delay: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        const notBefore = Date.now() + delay;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const finish = (aborted = false) => {
            clearTimeout(timer);
            document.removeEventListener("visibilitychange", wake);
            window.removeEventListener("online", wake);
            window.removeEventListener(CONNECTION_RESTORED, wake);
            signal?.removeEventListener("abort", abort);
            if (aborted)
                reject(new DOMException("Read cancelled", "AbortError"));
            else
                resolve();
        };
        const wake = () => {
            clearTimeout(timer);
            if (!canRead())
                return;
            const remaining = Math.max(notBefore, requestRetryAt()) - Date.now();
            if (remaining > 0)
                timer = setTimeout(wake, Math.min(remaining, 2147483647));
            else
                finish();
        };
        const abort = () => finish(true);
        document.addEventListener("visibilitychange", wake);
        window.addEventListener("online", wake);
        window.addEventListener(CONNECTION_RESTORED, wake);
        signal?.addEventListener("abort", abort, { once: true });
        if (signal?.aborted) {
            abort();
            return;
        }
        wake();
    });
}
export async function readWithRecovery<T>(read: (signal: AbortSignal) => Promise<T>, signal?: AbortSignal, allowCached = false, attemptMs = 15000): Promise<T> {
    if (typeof document === "undefined")
        return read(signal ?? AbortSignal.timeout(15000));
    const owner = requestAccount();
    let since = 0, failures = 0, first = true;
    const reset = () => { since = 0; failures = 0; };
    document.addEventListener("visibilitychange", reset);
    window.addEventListener("offline", reset);
    window.addEventListener("online", reset);
    try {
        for (;;) {
            signal?.throwIfAborted();
            if (owner !== requestAccount())
                throw new DOMException("Account changed", "AbortError");
            if (!canRead() && !(first && allowCached && document.visibilityState !== "hidden")) {
                reset();
                await waitToRead(0, signal);
                continue;
            }
            if (requestRetryAt() > Date.now()) {
                await waitToRead(0, signal);
                continue;
            }
            first = false;
            const attempt = attemptMs > 0 ? AbortSignal.timeout(attemptMs) : undefined;
            try {
                const value = await read(signal && attempt ? AbortSignal.any([signal, attempt]) : signal ?? attempt ?? new AbortController().signal);
                signal?.throwIfAborted();
                if (owner !== requestAccount())
                    throw new DOMException("Account changed", "AbortError");
                if (value instanceof Response && value.status === 429)
                    throw value;
                return value;
            }
            catch (error) {
                signal?.throwIfAborted();
                if (owner !== requestAccount())
                    throw new DOMException("Account changed", "AbortError");
                if (error instanceof Response && error.status === 429)
                    await observeRequestLimit(error, owner);
                signal?.throwIfAborted();
                if (owner !== requestAccount())
                    throw new DOMException("Account changed", "AbortError");
                if (requestRetryAt() > Date.now()) {
                    await waitToRead(0, signal);
                    continue;
                }
                if (!canRead()) {
                    reset();
                    continue;
                }
                since ||= Date.now();
                failures++;
                if (failures >= 4 && Date.now() - since >= 8000)
                    throw error;
                await waitToRead(Math.min(500 * 2 ** (failures - 1), 4000), signal);
            }
        }
    }
    finally {
        document.removeEventListener("visibilitychange", reset);
        window.removeEventListener("offline", reset);
        window.removeEventListener("online", reset);
    }
}

"use client";
import { useEffect } from "react";
import { quietFor, retainPageActivity } from "./page-activity.ts";
import { BOOT_FADE_MS, bootHandoffTime } from "../boot-state.ts";
const HISTORY_LIMIT = 32;
const BOOT_LIMIT = 20;
const QUIET_MS = 1000;
const chunkPath = (name: string): string | null => {
    try {
        const url = new URL(name, location.href);
        return url.origin === location.origin && /^\/_next\/static\/chunks\/[\w-]+\.(?:js|css)$/.test(url.pathname) && !url.search
            ? url.pathname : null;
    }
    catch {
        return null;
    }
};
const historyKey = (owner: string) => `itsha_chunk_history_v1:${owner}`;
const bootChunkKey = (owner: string, mobile: boolean) => `itsha_boot_chunks_v1:${owner}:${mobile ? "small" : "big"}`;
const paths = (raw: unknown, limit: number): string[] => Array.isArray(raw)
    ? [...new Set(raw.flatMap(item => typeof item === "string" && chunkPath(item) === item ? [item] : []))].slice(0, limit) : [];
const readHistory = (key: string): string[] => {
    try {
        const saved = JSON.parse(localStorage.getItem(key) ?? "null");
        const shell = window.__itshaBootReads?.shell;
        return shell && saved?.shell === shell ? paths(saved.urls, HISTORY_LIMIT) : [];
    }
    catch {
        return [];
    }
};
const resources = () => performance.getEntriesByType("resource") as PerformanceResourceTiming[];
const allowed = () => {
    const connection = (navigator as Navigator & {
        connection?: {
            saveData?: boolean;
            effectiveType?: string;
        };
    }).connection;
    return !connection?.saveData && !/^(slow-)?2g$/.test(connection?.effectiveType ?? "");
};
const inputPending = () => (navigator as Navigator & {
    scheduling?: {
        isInputPending?: (options?: {
            includeContinuous?: boolean;
        }) => boolean;
    };
}).scheduling?.isInputPending?.({ includeContinuous: true }) ?? false;
export function rememberBootChunks(owner: string, spaceId: string, rev: number, mobile: boolean, started: number) {
    const boot = window.__itshaBootReads;
    if (!owner || owner === "guest_local" || boot?.account !== owner || !boot.shell)
        return;
    const shell = new Set(boot.shell.split("|")), handed = bootHandoffTime();
    const firstRequest = boot.warmSpaceId === spaceId && boot.warmStartedAt !== undefined ? Math.min(started, boot.warmStartedAt) : started;
    const urls = paths(resources().filter(e => e.startTime >= firstRequest && e.startTime <= handed && e.initiatorType !== "fetch" && e.initiatorType !== "xmlhttprequest")
        .map(e => chunkPath(e.name)).filter(path => path && !shell.has(path)), BOOT_LIMIT);
    if (!urls.length)
        return;
    requestAnimationFrame(() => setTimeout(() => {
        if (window.__itshaBootReads !== boot)
            return;
        try {
            localStorage.setItem(bootChunkKey(owner, mobile), JSON.stringify({ spaceId, rev, shell: boot.shell, urls }));
        }
        catch { }
    }, 0));
}
export function usePrefetch(ready: boolean, owner: string) {
    useEffect(() => {
        if (!ready || !owner || owner === "guest_local")
            return;
        const key = historyKey(owner), prior = readHistory(key);
        const seen = new Set(resources().map(e => chunkPath(e.name)).filter((p): p is string => !!p));
        const recent = new Set<string>();
        const observe = (entries: PerformanceEntry[]) => {
            for (const entry of entries) {
                const e = entry as PerformanceResourceTiming, path = chunkPath(e.name);
                if (!path || e.initiatorType === "fetch" || e.initiatorType === "xmlhttprequest")
                    continue;
                seen.add(path);
                recent.delete(path);
                recent.add(path);
                if (recent.size > HISTORY_LIMIT)
                    recent.delete(recent.values().next().value!);
            }
        };
        const observer = typeof PerformanceObserver === "undefined" ? null : new PerformanceObserver(list => observe(list.getEntries()));
        try {
            observer?.observe({ type: "resource", buffered: false });
        }
        catch { }
        const queue = prior.filter(path => !seen.has(path));
        const running = new Map<string, AbortController>();
        let timer = 0, idle = 0, stopped = false;
        let release: (() => void) | undefined;
        const events = ["pointerdown", "pointermove", "keydown", "wheel", "scroll"] as const;
        const cancelPlan = () => {
            clearTimeout(timer);
            timer = 0;
            if (idle)
                window.cancelIdleCallback?.(idle);
            idle = 0;
        };
        const busy = () => document.hidden || quietFor() < QUIET_MS || inputPending();
        const persist = () => {
            if (!recent.size)
                return;
            const shell = window.__itshaBootReads?.shell;
            if (!shell || window.__itshaBootReads?.account !== owner)
                return;
            try {
                localStorage.setItem(key, JSON.stringify({ shell, urls: [...new Set([...recent].reverse().concat(prior))].slice(0, HISTORY_LIMIT) }));
            }
            catch { }
        };
        const retire = () => {
            if (queue.length || running.size || !release)
                return;
            release();
            release = undefined;
            for (const event of events)
                window.removeEventListener(event, pause, true);
        };
        const schedule = (delay = QUIET_MS) => {
            if (!queue.length) {
                retire();
                return;
            }
            if (stopped || timer || idle || document.hidden || !allowed() || running.size >= 2)
                return;
            timer = window.setTimeout(() => {
                timer = 0;
                const run = (deadline?: IdleDeadline) => {
                    idle = 0;
                    if (stopped || !allowed())
                        return;
                    if (busy() || (deadline && deadline.timeRemaining() < 5)) {
                        schedule();
                        return;
                    }
                    while (running.size < 2 && queue.length && !busy()) {
                        const path = queue.shift()!;
                        if (seen.has(path))
                            continue;
                        const controller = new AbortController();
                        running.set(path, controller);
                        const init: RequestInit & {
                            priority: "low";
                        } = { cache: "force-cache", priority: "low", signal: controller.signal, credentials: "same-origin" };
                        void fetch(path, init).then(async (response) => {
                            if (response.ok)
                                await response.arrayBuffer();
                            else
                                void response.body?.cancel().catch(() => { });
                        }).catch(() => {
                            if (controller.signal.aborted && !stopped)
                                queue.push(path);
                        })
                            .finally(() => { running.delete(path); schedule(); });
                    }
                    schedule();
                };
                if (window.requestIdleCallback)
                    idle = window.requestIdleCallback(run);
                else
                    run();
            }, Math.max(delay, Number.isFinite(bootHandoffTime()) ? bootHandoffTime() + BOOT_FADE_MS + 10000 - performance.now() : 0));
        };
        const pause = () => {
            for (const controller of running.values())
                controller.abort();
            if (document.hidden)
                cancelPlan();
            else
                schedule();
        };
        const visibility = () => {
            if (document.hidden) {
                pause();
                persist();
            }
            else
                schedule();
        };
        if (queue.length && allowed()) {
            release = retainPageActivity();
            for (const event of events)
                window.addEventListener(event, pause, { capture: true, passive: true });
        }
        else
            queue.length = 0;
        document.addEventListener("visibilitychange", visibility);
        window.addEventListener("pagehide", persist);
        schedule();
        return () => {
            stopped = true;
            cancelPlan();
            observer?.disconnect();
            release?.();
            release = undefined;
            for (const controller of running.values())
                controller.abort();
            for (const event of events)
                window.removeEventListener(event, pause, true);
            document.removeEventListener("visibilitychange", visibility);
            window.removeEventListener("pagehide", persist);
            persist();
        };
    }, [ready, owner]);
}

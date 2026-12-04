"use client";
import { useSyncExternalStore } from "react";
import { me, local_3a41ba3771cc } from "../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { WALLPAPER_BYTES, VOICE_PREVIEW_BYTES } from "./media-download-sizes.ts";
export type MediaDownload = {
    phase: "checking" | "downloading" | "preparing" | "ready" | "offline" | "failed" | "cancelled";
    percent?: number;
    size?: string;
    received?: number;
    total?: number;
    prepared?: number;
    preparationTotal?: number;
};
const states = new Map<string, MediaDownload>();
const listeners = new Set<() => void>();
type Transfer = {
    controller: AbortController;
    promise: Promise<Blob>;
    readers: number;
    settled: boolean;
};
const jobs = new Map<string, Transfer>();
const CACHE = "itsha-wallpaper-media-v1";
const publicPhoto = (url: string) => url.startsWith("/placeholder.svg");
const publicPreview = (url: string) => url.startsWith("/audio/voices/") && url.endsWith(".mp3");
const mediaBytes = (url: string) => WALLPAPER_BYTES[url] || VOICE_PREVIEW_BYTES[url] || 0;
const privateVoice = (url: string) => /^\/api\/notes\/audio\/[^/?]+$/.test(url);
const privateMedia = (url: string) => privateVoice(url) || url.startsWith("/api/music/");
const resourceKey = (url: string) => privateMedia(url) ? `${me()}:${local_3a41ba3771cc()}:${url}` : url;
const cacheName = (url: string, owner = me()) => publicPhoto(url) ? CACHE : publicPreview(url) ? "itsha-voice-previews-v1" : privateVoice(url) && owner ? `itsha-affirmation-audio-v1:${encodeURIComponent(owner)}` : undefined;
const invalid = new Set<string>();
export const mediaDownload = (url: string) => states.get(resourceKey(url)) ?? null;
export function setMediaDownload(url: string, state: MediaDownload) { publish(resourceKey(url), state); }
function publish(resource: string, state: MediaDownload) {
    states.delete(resource);
    states.set(resource, state);
    if (states.size > 256)
        for (const [key, value] of states) {
            if (key !== resource && !jobs.has(key) && ["ready", "cancelled", "failed"].includes(value.phase)) {
                states.delete(key);
                break;
            }
        }
    listeners.forEach(listener => listener());
}
export const subscribeMediaDownload = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function useMediaDownload(url: string | undefined) {
    return useSyncExternalStore(subscribeMediaDownload, () => url ? mediaDownload(url) : null, () => null);
}
export function mediaTimeout<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
    return new Promise((resolve, reject) => {
        const expires = Date.now() + 45000;
        const finish = () => { clearTimeout(timer); signal?.removeEventListener("abort", abort); };
        const abort = () => { finish(); reject(new DOMException("Download stopped", "AbortError")); };
        const timer = setTimeout(() => { finish(); reject(Error("Media preparation timed out. Try again.")); }, 45000);
        promise.then(value => {
            finish();
            if (Date.now() >= expires)
                reject(Error("Media preparation timed out. Try again."));
            else
                resolve(value);
        }, error => { finish(); reject(error); });
        if (signal?.aborted) {
            abort();
            return;
        }
        signal?.addEventListener("abort", abort, { once: true });
    });
}
function mediaResult(job: Transfer, signal?: AbortSignal): Promise<Blob> {
    ++job.readers;
    return new Promise((resolve, reject) => {
        let done = false;
        const finish = () => {
            if (done)
                return false;
            done = true;
            signal?.removeEventListener("abort", abort);
            if (--job.readers === 0 && !job.settled)
                job.controller.abort(new DOMException("Download stopped", "AbortError"));
            return true;
        };
        const abort = () => {
            if (finish())
                reject(new DOMException("Download stopped", "AbortError"));
        };
        signal?.addEventListener("abort", abort, { once: true });
        job.promise.then(value => {
            if (finish())
                resolve(value);
        }, error => {
            if (finish())
                reject(error);
        });
        if (signal?.aborted)
            abort();
    });
}
export function cancelMediaDownload(url: string) {
    jobs.get(resourceKey(url))?.controller.abort();
    setMediaDownload(url, { ...mediaDownload(url), phase: "cancelled" });
}
export function failMediaDownload(url: string) {
    if (mediaDownload(url)?.phase === "cancelled")
        return;
    const name = cacheName(url);
    if (name) {
        invalid.add(url);
        if (typeof caches !== "undefined")
            void caches.open(name).then(cache => cache.delete(url)).catch(() => { });
    }
    setMediaDownload(url, { ...mediaDownload(url), phase: navigator.onLine === false ? "offline" : "failed" });
}
export async function savePreparedMedia(url: string, blob: Blob, owner = me()) {
    const name = cacheName(url, owner);
    if (!name || typeof caches === "undefined" || privateVoice(url) && owner !== me())
        return;
    invalid.delete(url);
    try {
        const cache = await caches.open(name);
        if (privateVoice(url)) {
            const keys = await cache.keys();
            for (const key of keys.slice(0, Math.max(0, keys.length - 23)))
                await cache.delete(key);
        }
        await cache.put(url, new Response(blob));
    }
    catch { }
}
export function downloadMedia(url: string, limit: number, signal?: AbortSignal, expectedBytes = 0): Promise<Blob> {
    if (signal?.aborted)
        return Promise.reject(new DOMException("Download stopped", "AbortError"));
    const key = resourceKey(url), name = cacheName(url);
    const existing = jobs.get(key);
    if (existing && !existing.controller.signal.aborted)
        return mediaResult(existing, signal);
    const controller = new AbortController();
    const expected = mediaBytes(url) || expectedBytes;
    const deadline = setTimeout(() => controller.abort(new DOMException("Media transfer timed out", "TimeoutError")), 90000);
    const run = async () => {
        if (controller.signal.aborted)
            throw new DOMException("Download stopped", "AbortError");
        publish(key, { phase: "checking", size: expected ? formatMediaSize(expected) : undefined });
        try {
            if (name && !invalid.has(url) && typeof caches !== "undefined") {
                try {
                    const hit = await mediaTimeout(caches.open(name).then(cache => cache.match(url)), controller.signal);
                    if (hit?.status === 200) {
                        const blob = await mediaTimeout(hit.blob(), controller.signal);
                        if (blob.size > 0 && blob.size <= limit && (!expected || blob.size === expected)) {
                            publish(key, { phase: "preparing", size: formatMediaSize(blob.size) });
                            return blob;
                        }
                    }
                }
                catch {
                    if (controller.signal.aborted)
                        throw new DOMException("Download stopped", "AbortError");
                }
            }
            const owner = privateMedia(url) ? me() : "";
            const response = await mediaTimeout(fetch(url, { credentials: "same-origin", cache: invalid.has(url) ? "reload" : "force-cache", signal: controller.signal,
                headers: owner ? { "X-Local-Sync-Account": owner } : undefined }), controller.signal);
            if (response.status !== 200)
                throw Error("Incomplete media download");
            const total = expected || Number(response.headers.get("content-length")) || 0;
            if (total > limit)
                throw Error("This media is too large to open here.");
            const size = total ? formatMediaSize(total) : undefined;
            publish(key, { phase: "downloading", size, percent: total ? 0 : undefined, received: 0, total: total || undefined });
            const reader = response.body?.getReader();
            let blob: Blob;
            if (!reader) {
                publish(key, { phase: "downloading", size });
                blob = await mediaTimeout(response.blob(), controller.signal);
            }
            else {
                const chunks: BlobPart[] = [];
                let received = 0, lastUpdate = 0;
                try {
                    for (;;) {
                        const { done, value } = await mediaTimeout(reader.read(), controller.signal);
                        if (done)
                            break;
                        received += value.byteLength;
                        if (received > limit || total && received > total)
                            throw Error("This media is too large or incomplete.");
                        chunks.push(new Uint8Array(value).buffer);
                        const percent = total ? Math.min(99, Math.floor(100 * received / total)) : undefined;
                        if (total && received === total)
                            publish(key, { phase: "preparing", size });
                        else if (Date.now() - lastUpdate >= 200) {
                            lastUpdate = Date.now();
                            publish(key, { phase: "downloading", size, percent, received, total: total || undefined });
                        }
                    }
                }
                catch (error) {
                    void reader.cancel().catch(() => { });
                    throw error;
                }
                finally {
                    reader.releaseLock();
                }
                blob = new Blob(chunks, { type: response.headers.get("content-type") ?? "application/octet-stream" });
            }
            if (!blob.size || blob.size > limit || total && blob.size !== total)
                throw Error("Incomplete media download");
            publish(key, { phase: "preparing", size: formatMediaSize(blob.size) });
            return blob;
        }
        catch (error) {
            const cancelled = controller.signal.aborted && controller.signal.reason?.name === "AbortError";
            controller.abort();
            if (jobs.get(key)?.controller === controller && resourceKey(url) === key) {
                if (cancelled)
                    publish(key, { ...states.get(key), phase: "cancelled" });
                else
                    failMediaDownload(url);
            }
            throw error;
        }
    };
    const promise = Promise.resolve().then(run).finally(() => {
        job.settled = true;
        clearTimeout(deadline);
        if (jobs.get(key) === job)
            jobs.delete(key);
    });
    const job: Transfer = { controller, promise, readers: 0, settled: false };
    jobs.set(key, job);
    return mediaResult(job, signal);
}
export const formatMediaSize = (bytes: number) => bytes < 1000000 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1000000).toFixed(1)} MB`;

"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Wallpaper } from "./space-state.ts";
import { thumbOf, wallPhoto } from "./assets.ts";
import { defaultWallImage, PICKER_WALLPAPERS, SILK_IMAGE_ID } from "./appearance-state.ts";
import { cancelMediaDownload, downloadMedia, failMediaDownload, mediaDownload, savePreparedMedia, setMediaDownload, subscribeMediaDownload, useMediaDownload, mediaTimeout } from "./media-download.ts";
type Entry = {
    image: HTMLImageElement;
    refs: number;
    warmRefs: number;
    revision: number;
    active: boolean;
    objectUrl: string;
    controller?: AbortController;
};
const warmed = new Map<string, Entry>();
const speculativeThumbs = new Set<string>();
const MAX_IDLE_PHOTOS = 12;
const MAX_IDLE_THUMBS = 36;
const isThumbSrc = (src: string) => src.includes("-thumb.");
function touchWarmed(src: string, entry: Entry) {
    warmed.delete(src);
    warmed.set(src, entry);
}
function trimIdlePhotos() {
    let idlePhotos = 0, idleThumbs = 0;
    for (const [src, entry] of warmed) {
        if (entry.refs || entry.active)
            continue;
        if (isThumbSrc(src))
            idleThumbs++;
        else
            idlePhotos++;
    }
    if (idlePhotos <= MAX_IDLE_PHOTOS && idleThumbs <= MAX_IDLE_THUMBS)
        return;
    for (const [src, entry] of [...warmed]) {
        if (idlePhotos <= MAX_IDLE_PHOTOS && idleThumbs <= MAX_IDLE_THUMBS)
            break;
        if (entry.refs || entry.active)
            continue;
        if (isThumbSrc(src)) {
            if (idleThumbs > MAX_IDLE_THUMBS) {
                forget(src);
                idleThumbs--;
            }
        }
        else if (idlePhotos > MAX_IDLE_PHOTOS) {
            forget(src);
            idlePhotos--;
        }
    }
}
function forget(src: string) {
    const entry = warmed.get(src);
    if (!entry || entry.refs)
        return;
    ++entry.revision;
    entry.controller?.abort();
    if (["checking", "downloading", "preparing"].includes(mediaDownload(src)?.phase ?? ""))
        cancelMediaDownload(src);
    entry.image.removeAttribute("src");
    if (entry.objectUrl)
        URL.revokeObjectURL(entry.objectUrl);
    warmed.delete(src);
}
function prepare(src: string, entry: Entry) {
    const revision = ++entry.revision;
    entry.controller?.abort();
    const controller = new AbortController();
    entry.controller = controller;
    entry.active = true;
    void (async () => {
        let objectUrl = "";
        try {
            const blob = await downloadMedia(src, 24 * 1024 * 1024, controller.signal);
            if (entry.revision !== revision)
                return;
            objectUrl = URL.createObjectURL(blob);
            const image = new Image();
            image.decoding = "async";
            image.src = objectUrl;
            await mediaTimeout(image.decode(), controller.signal);
            if (!image.naturalWidth)
                throw Error("Invalid wallpaper photo");
            if (entry.revision !== revision)
                return;
            entry.image.removeAttribute("src");
            entry.image = image;
            if (entry.objectUrl)
                URL.revokeObjectURL(entry.objectUrl);
            entry.objectUrl = objectUrl;
            objectUrl = "";
            setMediaDownload(src, { ...mediaDownload(src), phase: "ready" });
            void savePreparedMedia(src, blob);
        }
        catch {
            if (entry.revision === revision && !controller.signal.aborted)
                failMediaDownload(src);
        }
        finally {
            if (objectUrl)
                URL.revokeObjectURL(objectUrl);
            if (entry.revision === revision) {
                entry.active = false;
                if (!entry.refs)
                    trimIdlePhotos();
            }
        }
    })();
}
export function warmPhoto(src: string | undefined) {
    if (!src || (typeof navigator !== "undefined" && !navigator.onLine))
        return;
    const existing = warmed.get(src);
    if (existing) {
        touchWarmed(src, existing);
        if (!existing.active && !existing.objectUrl) {
            const phase = mediaDownload(src)?.phase;
            if (phase !== "failed" && phase !== "cancelled")
                prepare(src, existing);
        }
        return;
    }
    const phase = mediaDownload(src)?.phase;
    if (phase === "failed" || phase === "cancelled")
        return;
    const entry: Entry = { image: new Image(), refs: 0, warmRefs: 0, revision: 0, active: false, objectUrl: "" };
    warmed.set(src, entry);
    prepare(src, entry);
}
function retain(src: string, speculative = false) {
    const retryWarm = !speculative && speculativeThumbs.delete(src);
    let entry = warmed.get(src);
    const phase = mediaDownload(src)?.phase;
    if (!entry) {
        entry = { image: new Image(), refs: 0, warmRefs: 0, revision: 0, active: false, objectUrl: "" };
        warmed.set(src, entry);
        if (speculative)
            speculativeThumbs.add(src);
        if ((phase !== "failed" || retryWarm && navigator.onLine) && (phase !== "offline" || navigator.onLine))
            prepare(src, entry);
    }
    else {
        touchWarmed(src, entry);
        if (!speculative && !entry.active && !entry.objectUrl && entry.refs === entry.warmRefs &&
            (phase === "cancelled" || navigator.onLine && (phase === "offline" || retryWarm && phase === "failed"))) {
            prepare(src, entry);
        }
    }
    entry.refs++;
    if (speculative)
        entry.warmRefs++;
}
function release(src: string) {
    const entry = warmed.get(src);
    if (!entry || --entry.refs > 0)
        return;
    if (!entry.image.naturalWidth || !entry.objectUrl) {
        forget(src);
        return;
    }
    touchWarmed(src, entry);
    trimIdlePhotos();
}
export function warmWallpaperThumbnails(dark: boolean): () => void {
    const retained: string[] = [];
    for (const photo of [...PICKER_WALLPAPERS.map(wall => wallPhoto(wall, dark)), defaultWallImage(SILK_IMAGE_ID, dark)?.src]) {
        if (!photo)
            continue;
        const src = thumbOf(photo);
        if (!warmed.has(src) && ["failed", "cancelled", "offline"].includes(mediaDownload(src)?.phase ?? ""))
            continue;
        retain(src, true);
        retained.push(src);
    }
    return () => {
        for (const src of retained) {
            const entry = warmed.get(src);
            if (entry) {
                entry.warmRefs--;
                release(src);
            }
        }
    };
}
export function retryPhoto(src: string) {
    const entry = warmed.get(src);
    if (entry && !entry.active)
        prepare(src, entry);
}
export function stopPhoto(src: string) {
    const entry = warmed.get(src);
    if (entry) {
        ++entry.revision;
        entry.controller?.abort();
        entry.active = false;
    }
    cancelMediaDownload(src);
}
if (typeof window !== "undefined") {
    const reconnect = () => {
        if (!navigator.onLine)
            return;
        for (const [src, entry] of warmed)
            if (entry.refs > entry.warmRefs && !entry.active && mediaDownload(src)?.phase === "offline")
                prepare(src, entry);
    };
    window.addEventListener("online", reconnect);
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden)
            reconnect();
    });
}
export function usePhotoDownload(src: string | undefined) {
    const state = useMediaDownload(src);
    useEffect(() => {
        if (!src)
            return;
        retain(src);
        return () => release(src);
    }, [src]);
    return src && speculativeThumbs.has(src) && (state?.phase === "failed" || state?.phase === "offline") && navigator.onLine ? null : state;
}
function usePreparedPhotoUrl(src: string | undefined): string {
    const readyUrl = useSyncExternalStore(subscribeMediaDownload, () => {
        if (!src)
            return "";
        const entry = warmed.get(src);
        return mediaDownload(src)?.phase === "ready" && entry?.image.naturalWidth && entry.objectUrl ? entry.objectUrl : "";
    }, () => "");
    useEffect(() => {
        if (!src)
            return;
        retain(src);
        return () => release(src);
    }, [src]);
    return readyUrl;
}
export function usePhotoReady(src: string | undefined): boolean {
    const readyUrl = usePreparedPhotoUrl(src);
    return !src || !!readyUrl;
}
export const preparedPhotoSrc = (src: string) => warmed.get(src)?.objectUrl;
export function useWallpaperReady(wall: Wallpaper, dark = true): boolean {
    const src = wallPhoto(wall, dark);
    return usePhotoReady(src);
}
export function usePreparedWallpaper(wall: Wallpaper, src: string | undefined) {
    const prepared = usePreparedPhotoUrl(src) || undefined;
    const previous = useRef<{
        wall: Wallpaper;
        src?: string;
        original?: string;
    }>({ wall: "none" });
    if (!src && wall !== "custom" || prepared)
        previous.current = { wall, src: prepared, original: src };
    const held = previous.current.original;
    useEffect(() => {
        if (!held)
            return;
        retain(held);
        return () => release(held);
    }, [held]);
    return previous.current;
}

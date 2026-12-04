"use client";
import { useEffect, useRef } from "react";
import { useDeferredMount } from "./deferred-drawer-content.tsx";
import { LoaderRing } from "./PanelLoader.tsx";
import { PresentationWait } from "./presentation.tsx";
import { usePhotoDownload, retryPhoto, stopPhoto, preparedPhotoSrc } from "./useWallpaperReady.ts";
import { mediaDownload } from "./media-download.ts";
import { MediaDownloadStatus } from "./audio/focus-music/SoundDownloadStatus.tsx";
export function WallpaperDownloadStatus({ src }: {
    src?: string;
}) {
    const state = usePhotoDownload(src);
    return <MediaDownloadStatus state={state} noun="wallpaper" onStop={() => {
            if (src)
                stopPhoto(src);
        }} onRetry={() => {
            if (src)
                retryPhoto(src);
        }}/>;
}
export function PhotoLoader({ src, lazyImage = false, active = true, defer = false }: {
    src?: string;
    lazyImage?: boolean;
    active?: boolean;
    defer?: boolean;
}) {
    const { ref, ready } = useDeferredMount<HTMLSpanElement>(active, ".set-imgpop-body", !defer);
    return ready ? <PhotoPreview src={src} active={active} lazyImage={lazyImage}/> : <span ref={ref} className="set-photo-preview" aria-hidden="true"/>;
}
function PhotoPreview({ src, lazyImage, active }: {
    src?: string;
    lazyImage: boolean;
    active: boolean;
}) {
    const state = usePhotoDownload(active ? src : undefined);
    const marker = useRef<HTMLSpanElement>(null);
    const lastPrepared = useRef<string | undefined>(undefined);
    useEffect(() => {
        const button = marker.current?.closest("button");
        if (!active || !button || !src)
            return;
        const retry = () => {
            if (["failed", "cancelled", "offline"].includes(mediaDownload(src)?.phase ?? ""))
                retryPhoto(src);
        };
        button.addEventListener("click", retry);
        return () => button.removeEventListener("click", retry);
    }, [src, state?.phase, active]);
    const prepared = src ? preparedPhotoSrc(src) : undefined;
    const ready = !!prepared && (!active || state?.phase === "ready");
    if (ready)
        lastPrepared.current = prepared;
    if (!src) {
        lastPrepared.current = undefined;
        return null;
    }
    const failed = !!state && ["failed", "offline", "cancelled"].includes(state.phase);
    const shown = ready ? prepared : (!failed && active ? lastPrepared.current : undefined);
    if (shown)
        return lazyImage
            ? <span ref={marker} className="set-photo-preview" aria-hidden="true"><img src={shown} alt="" loading="lazy" decoding="async" width={84} height={46}/></span>
            : <span ref={marker} className="set-photo-preview" style={{ backgroundImage: `url("${shown}")` }} aria-hidden="true"/>;
    if (!active)
        return null;
    if (failed)
        return <span ref={marker} className="set-photo-unavailable" title="Thumbnail unavailable. Tap to try again." aria-hidden="true">!</span>;
    return <PresentationWait><LoaderRing className="set-spin set-visible-spin"/></PresentationWait>;
}

"use client";
import { useEffect, useRef } from "react";
import { cancelMediaDownload, mediaDownload, useMediaDownload } from "../media-download.ts";
import { MediaDownloadStatus } from "./focus-music/SoundDownloadStatus.tsx";
const reconnected = new WeakSet<object>();
export function AudioDownloadStatus({ src, onStop, onRetry, active = true }: {
    src?: string;
    onStop: () => void;
    onRetry: () => void;
    active?: boolean;
}) {
    const state = useMediaDownload(src), retry = useRef(onRetry);
    retry.current = onRetry;
    useEffect(() => {
        if (!active || !src)
            return;
        const reconnect = () => {
            const state = mediaDownload(src);
            if (!document.hidden && navigator.onLine && state?.phase === "offline" && !reconnected.has(state)) {
                reconnected.add(state);
                retry.current();
            }
        };
        window.addEventListener("online", reconnect);
        document.addEventListener("visibilitychange", reconnect);
        return () => { window.removeEventListener("online", reconnect); document.removeEventListener("visibilitychange", reconnect); };
    }, [active, src]);
    if (!src || !state)
        return null;
    return <MediaDownloadStatus state={state} noun="audio" onStop={() => { cancelMediaDownload(src); onStop(); }} onRetry={onRetry}/>;
}

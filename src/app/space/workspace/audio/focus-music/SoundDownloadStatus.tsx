"use client";
import { stopSoundDownload, retrySoundDownload, type SoundDownload } from "./focus-station.ts";
import { formatMediaSize, type MediaDownload } from "../../media-download.ts";
import "./sound-download.css";
export const soundBusy = (state: SoundDownload | null) => state?.phase === "checking" || state?.phase === "downloading";
export function SoundDownloadRing({ state }: {
    state: {
        percent?: number;
        preparing?: boolean;
        phase?: string;
        prepared?: number;
        preparationTotal?: number;
    };
}) {
    const preparing = state.preparing || state.phase === "preparing";
    const percent = state.phase === "checking" || (preparing && (state.prepared === undefined || (state.preparationTotal ?? 0) < 2)) ? undefined : state.percent;
    return <svg className="sound-download-ring" viewBox="0 0 24 24" aria-hidden="true" data-spin={percent === undefined || undefined}>
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" opacity=".2" strokeWidth="2"/>
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" pathLength="100" strokeDasharray={percent === undefined ? "28 72" : `${percent} ${100 - percent}`} transform="rotate(-90 12 12)"/>
  </svg>;
}
export function SoundDownloadStatus({ state, onStop, indicator = false }: {
    state: SoundDownload | null;
    onStop?: () => void;
    indicator?: boolean;
}) {
    return <MediaDownloadStatus state={state ? { ...state, phase: state.preparing ? "preparing" : state.phase } : null} noun="sounds" indicator={indicator} onStop={() => {
            if (state)
                stopSoundDownload(state.owner);
            onStop?.();
        }} onRetry={retrySoundDownload}/>;
}
export function MediaDownloadStatus({ state, noun, onStop, onRetry, indicator = true }: {
    state: MediaDownload | null;
    noun: "sounds" | "wallpaper" | "audio";
    onStop: () => void;
    onRetry: () => void;
    indicator?: boolean;
}) {
    if (!state || state.phase === "ready")
        return null;
    const busy = state.phase === "checking" || state.phase === "downloading" || state.phase === "preparing";
    const preparationKnown = state.prepared !== undefined && state.preparationTotal !== undefined && state.preparationTotal >= 2;
    const progress = state.phase === "checking" ? undefined : state.phase === "preparing" ? (preparationKnown ? Math.floor(100 * state.prepared! / state.preparationTotal!) : undefined) : state.percent;
    const message = state.phase === "checking" ? `Checking ${noun}…`
        : state.phase === "preparing" ? `Preparing ${noun}…${preparationKnown ? ` ${state.prepared} of ${state.preparationTotal}` : ""}`
            : state.phase === "downloading" ? `Downloading ${noun}…${state.percent === undefined ? "" : ` ${state.percent}%`}`
                : state.phase === "cancelled" ? "Download stopped."
                    : state.phase === "offline" ? `Internet connection is required to download ${noun}.` : `Couldn't download ${noun}.`;
    return <div className="sound-download-status" data-window-grip="off">
    {busy && indicator && <SoundDownloadRing state={state}/>}
    <div role="status" aria-live="polite" aria-atomic="true">
      <small>One-time download{state.phase === "downloading" && state.received !== undefined && state.total ? ` · ${formatMediaSize(state.received)} of ${formatMediaSize(state.total)}` : state.size ? ` · ${state.size}` : ""}</small>
      <span>{message}</span>
    </div>
    <button type="button" onMouseDown={event => event.preventDefault()} onClick={busy ? onStop : onRetry}>{busy ? "Stop" : "Try again"}</button>
    {busy && <div className="sound-download-bar" aria-hidden="true" data-indeterminate={progress === undefined || undefined} data-preparing={state.phase === "preparing" || undefined}>
      <i style={progress === undefined ? undefined : { width: `${Math.max(0, Math.min(100, progress))}%` }}/>
    </div>}
  </div>;
}

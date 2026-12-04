"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { AppArt } from "../AppArt.tsx";
import { FLOAT_DRAG_EVENT, isFrontWidgetWindow, minimiseOntoWindow, windowAtMiniWidget, useFloatingWidgetRegistration, type FloatingWidgetContentProps, type FloatingWidgetDef } from "../floating-widget.ts";
import { FloatingWidgetHeader } from "../FloatingWidgetLayer.tsx";
import { bindOpenDrag, forgetOpenSpot, placeAtOpenSpot } from "../widgets/open-drag.ts";
import { widgetArt } from "../widget-art.ts";
import { clock } from "../bodies/notes/clock.ts";
import { SK, SkIcon } from "../bodies/studio/Studio.tsx";
import { currentPlayback, openPlaybackSource, ownPlayerShown, playback, subscribeOwnPlayer, subscribePlayback, usePlayback, type PlaybackSession } from "./playback-hub.ts";
import "./mini-player.css";
import { AudioDownloadStatus } from "./AudioDownloadStatus.tsx";
import { stopSoundDownload, retrySoundDownload, useSoundDownload, STATION_KEY } from "./focus-music/focus-station.ts";
import { SoundDownloadRing, SoundDownloadStatus, soundBusy } from "./focus-music/SoundDownloadStatus.tsx";
const MINI_PLAYER: FloatingWidgetDef = {
    id: "mini-player",
    label: "Now playing",
    Content: MiniPlayerContent,
};
export function MiniPlayerWidget() {
    const live = useSyncExternalStore(subscribePlayback, () => currentPlayback() !== null, () => false);
    useFloatingWidgetRegistration(MINI_PLAYER, live);
    return null;
}
function MiniPlayerContent({ host, frame, consumeDrag, smallScreen }: FloatingWidgetContentProps) {
    const live = usePlayback();
    const request = useSoundDownload();
    const download = live && (live.source.key === STATION_KEY && !request?.owner.startsWith("affirmation:") || request?.owner === `affirmation:${live.source.key}`) ? request : null;
    const busy = soundBusy(download);
    const [open, setOpen] = useState(false);
    const sourceKey = live?.source.key;
    useEffect(() => { setOpen(false); }, [sourceKey]);
    useEffect(() => {
        const element = frame.current;
        if (!element)
            return;
        const close = () => setOpen(false);
        element.addEventListener(FLOAT_DRAG_EVENT, close);
        return () => element.removeEventListener(FLOAT_DRAG_EVENT, close);
    }, [frame]);
    const own = useSyncExternalStore(subscribeOwnPlayer, () => ownPlayerShown(sourceKey), () => false);
    useEffect(() => {
        if (own)
            setOpen(false);
    }, [own]);
    if (!live)
        return null;
    const playing = live.state === "playing", loading = live.state === "loading";
    const title = live.title || live.source.name;
    const stationRequest = live.source.key === STATION_KEY ? download : null;
    const transport = () => {
        if (stationRequest) {
            if (busy)
                stopSoundDownload();
            else
                retrySoundDownload();
        }
        else
            playback.toggle();
    };
    return <div className="mp-pill" data-state={live.state} data-open={open || undefined} data-own-shown={own || undefined}>
    <button type="button" className="mp-open" aria-haspopup="dialog" aria-expanded={open} aria-label={`Now playing: ${title}`} onClick={() => {
            if (!consumeDrag())
                setOpen(value => !value);
        }}>
      <span className="mp-icon" aria-hidden="true">{playing && !own && !open ? <span className="mp-eq"><i /><i /><i /></span> : <SourceIcon live={live}/>}</span>
      <span className="mp-title">{title}</span>
    </button>
    <button type="button" className="mp-play" aria-label={stationRequest ? (busy ? "Stop downloading sounds" : "Try again") : playing ? "Pause" : "Play"} disabled={loading && !stationRequest} aria-busy={loading || busy || undefined} onClick={() => {
            if (!consumeDrag())
                transport();
        }}>
      {stationRequest && busy ? <SoundDownloadRing state={stationRequest}/> : <SkIcon d={playing ? SK.pause : SK.play}/>}
    </button>
    {!open && download && <SoundDownloadStatus state={download} indicator={!stationRequest}/>}
    {!open && <AudioDownloadStatus src={live.controller.mediaUrl?.()} onStop={playback.stop} onRetry={playback.play}/>}
    {open && createPortal(<NowPlaying live={live} anchor={frame} host={host} small={smallScreen} onClose={() => setOpen(false)}/>, host)}
  </div>;
}
function SourceIcon({ live }: {
    live: PlaybackSession;
}) {
    const art = widgetArt(live.source.wkey);
    return art ? <AppArt mode="glyph" id={art} className="mp-art"/> : <SkIcon d={live.source.icon || SK.audio}/>;
}
function NowPlaying({ live, anchor, host, small, onClose }: {
    live: PlaybackSession;
    anchor: RefObject<HTMLDivElement | null>;
    host: HTMLElement;
    small: boolean;
    onClose: () => void;
}) {
    const pop = useRef<HTMLDivElement>(null);
    const request = useSoundDownload();
    const download = live.source.key === STATION_KEY && !request?.owner.startsWith("affirmation:") || request?.owner === `affirmation:${live.source.key}` ? request : null;
    const stationRequest = live.source.key === STATION_KEY ? download : null;
    const busy = soundBusy(stationRequest);
    const transport = () => {
        if (stationRequest) {
            if (busy)
                stopSoundDownload();
            else
                retrySoundDownload();
        }
        else
            playback.toggle();
    };
    const playing = live.state === "playing", loading = live.state === "loading";
    const { name, spaceName } = live.source;
    const place = useCallback(() => {
        const element = pop.current, pill = anchor.current;
        if (!element || !pill || "dragging" in element.dataset)
            return;
        if (placeAtOpenSpot(element, host, "mini-player", small ? "small" : "big", false))
            return;
        const box = host.getBoundingClientRect(), at = pill.getBoundingClientRect();
        const width = element.offsetWidth, height = element.offsetHeight;
        const room = host.querySelector<HTMLElement>(":scope > .fw-bounds")?.getBoundingClientRect();
        if (!small && room?.width) {
            const { left, row } = windowAtMiniWidget(at, room, width);
            const top = row === 0 ? at.top : row === 1 ? at.top + (at.height - height) / 2 : at.bottom - height;
            element.style.left = `${Math.round(left - box.left)}px`;
            element.style.top = `${Math.round(Math.max(room.top, Math.min(top, room.bottom - height)) - box.top)}px`;
            element.dataset.placed = "";
            return;
        }
        const onRight = at.left + at.width / 2 > box.left + box.width / 2;
        const left = Math.max(12, Math.min(onRight ? at.right - box.left - width : at.left - box.left, box.width - width - 12));
        const above = at.top - box.top >= box.bottom - at.bottom;
        element.style.left = `${Math.round(left)}px`;
        element.style.top = `${Math.round(Math.max(12, Math.min(above ? at.bottom - box.top - height : at.top - box.top, box.height - height - 12)))}px`;
        element.dataset.placed = "";
    }, [anchor, host, small]);
    useLayoutEffect(() => {
        place();
        let raf = 0;
        const schedule = () => {
            if (!raf)
                raf = requestAnimationFrame(() => { raf = 0; place(); });
        };
        const unbindDrag = pop.current ? bindOpenDrag(pop.current, host, "mini-player", small ? "small" : "big", false, place) : undefined;
        const sizes = new ResizeObserver(schedule);
        sizes.observe(host);
        if (anchor.current)
            sizes.observe(anchor.current);
        if (pop.current)
            sizes.observe(pop.current);
        window.addEventListener("resize", schedule, { passive: true });
        return () => { cancelAnimationFrame(raf); unbindDrag?.(); sizes.disconnect(); window.removeEventListener("resize", schedule); };
    }, [place, host, anchor, small]);
    const minimise = useCallback(() => { minimiseOntoWindow(anchor.current, pop.current); onClose(); }, [anchor, onClose]);
    useEffect(() => {
        const key = (event: globalThis.KeyboardEvent) => {
            if (event.key === "Escape" && isFrontWidgetWindow(pop.current))
                minimise();
        };
        document.addEventListener("keydown", key);
        return () => document.removeEventListener("keydown", key);
    }, [minimise]);
    return <div ref={pop} className="mp-pop" role="dialog" aria-label="Now playing" onMouseDown={event => event.preventDefault()}>
    
    <FloatingWidgetHeader title={spaceName ? `${spaceName} · ${name}` : name} onMinimise={minimise} onClose={() => { forgetOpenSpot("mini-player", "big"); playback.stop(); }} closeLabel="Stop"/>
    
    <div className="mp-pop-body">
    <span className="mp-pop-icon" aria-hidden="true"><SourceIcon live={live}/></span>
    <strong className="mp-pop-title">{live.title || name}</strong>
    {live.subtitle && <span className="mp-pop-sub">{live.subtitle}</span>}
    <SeekTrack live={live}/>
    <SoundDownloadStatus state={download} indicator={!stationRequest}/>
    <AudioDownloadStatus src={live.controller.mediaUrl?.()} onStop={playback.stop} onRetry={playback.play}/>
    <div className="mp-transport">
      <button type="button" className="mp-skip" aria-label="Previous" title="Previous" disabled={!live.canSkip || loading || busy} onClick={() => playback.previous()}><SkIcon d={SK.skipBack}/></button>
      <button type="button" className="mp-main" aria-label={stationRequest ? (busy ? "Stop downloading sounds" : "Try again") : playing ? "Pause" : "Play"} disabled={loading && !stationRequest} aria-busy={loading || busy || undefined} onClick={transport}>{stationRequest && busy ? <SoundDownloadRing state={stationRequest}/> : <SkIcon d={playing ? SK.pause : SK.play}/>}</button>
      <button type="button" className="mp-skip" aria-label="Next" title="Next" disabled={!live.canSkip || loading || busy} onClick={() => playback.next()}><SkIcon d={SK.skipFwd}/></button>
    </div>
    
    {live.source.tid && <button type="button" className="mp-app" onClick={() => {
                if (openPlaybackSource())
                    onClose();
            }}>Open app</button>}
    </div>
  </div>;
}
function SeekTrack({ live }: {
    live: PlaybackSession;
}) {
    const track = useRef<HTMLDivElement>(null);
    const [drag, setDrag] = useState<number | null>(null);
    const duration = Math.max(0, live.duration || 0), seekable = live.canSeek && duration > 0;
    const at = drag ?? Math.min(live.elapsed || 0, duration || live.elapsed || 0);
    const share = duration ? Math.max(0, Math.min(1, at / duration)) : 0;
    const pick = (event: ReactPointerEvent<HTMLDivElement>) => {
        const box = track.current?.getBoundingClientRect();
        return box && box.width ? Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * duration : 0;
    };
    const down = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!seekable)
            return;
        event.preventDefault();
        try {
            event.currentTarget.setPointerCapture(event.pointerId);
        }
        catch { }
        setDrag(pick(event));
    };
    const move = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (drag !== null)
            setDrag(pick(event));
    };
    const up = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (drag === null)
            return;
        const seconds = pick(event);
        setDrag(null);
        playback.seek(seconds);
    };
    const keys = (event: KeyboardEvent<HTMLDivElement>) => {
        if (!seekable)
            return;
        const step = event.key === "ArrowRight" || event.key === "ArrowUp" ? 5 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -5 : 0;
        if (!step)
            return;
        event.preventDefault();
        playback.seek(Math.max(0, Math.min(duration, (live.elapsed || 0) + step)));
    };
    return <div className="mp-seek">
    <div ref={track} className="mp-track" role="slider" tabIndex={seekable ? 0 : -1} aria-label="Position" aria-disabled={!seekable || undefined} aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(at)} aria-valuetext={`${clock(at)} of ${clock(duration)}`} data-seekable={seekable || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)} onKeyDown={keys}>
      <span className="mp-track-fill" style={{ width: `${share * 100}%` }}/>
      <span className="mp-track-knob" style={{ left: `${share * 100}%` }}/>
    </div>
    <div className="mp-times"><span>{clock(at)}</span>{live.count > 1 && <span className="mp-count">{live.index + 1} of {live.count}</span>}<span>{duration ? clock(duration) : "--:--"}</span></div>
  </div>;
}

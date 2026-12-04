"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Btn, SK, SkIcon, Slider } from "../studio/Studio.tsx";
import { durationOf, frame, length, MAX_TRACKS, move, ordered, trim, type Placement, type Project, type Segment } from "./model.ts";
import type { Assets } from "./engine.ts";
import { Action, timeText } from "./controls.tsx";
import { useThumbnails } from "./thumbnails.ts";
const LABEL = 64, ROW = 64, RULER = 32;
const SNAP = "M4 4v9a8 8 0 0 0 16 0V4h-5v9a3 3 0 0 1-6 0V4H4ZM4 8h5M15 8h5";
const FIT = "M4 6v12M20 6v12M4 12h16M8 9l-4 3 4 3M16 9l4 3-4 3";
type Drag = {
    pointer: number;
    x: number;
    y: number;
    scroll: number;
    project: Project;
    segment: Segment;
    side: "move" | "start" | "end";
    changed: boolean;
};
export default function Timeline({ project, assets, selected, current, range, disabled, playing, active, fitRequest, onAddAudio, onFiles, onSelect, onSeek, onBegin, onDraft, onFinish, onCancel, onChange }: {
    project: Project;
    assets: Assets;
    selected: string | null;
    current: number;
    range: [
        number,
        number
    ] | null;
    disabled: boolean;
    playing: boolean;
    active: boolean;
    fitRequest: number;
    onAddAudio: (track: number) => void;
    onFiles: (files: File[], placement: Placement) => void;
    onSelect: (id: string) => void;
    onSeek: (time: number) => void;
    onBegin: () => void;
    onDraft: (p: Project) => void;
    onFinish: () => void;
    onCancel: () => void;
    onChange: (p: Project) => void;
}) {
    const root = useRef<HTMLDivElement>(null), drag = useRef<Drag | null>(null), autoFit = useRef(true);
    const [drop, setDrop] = useState<Placement | null>(null);
    const thumbs = useThumbnails(assets, !disabled && !playing && active);
    const [zoom, setZoom] = useState(32), [snap, setSnap] = useState(true), [snapTime, setSnapTime] = useState<number | null>(null);
    const [view, setView] = useState({ left: 0, width: 400 });
    const total = durationOf(project), pixels = zoom, maxTrack = Math.max(2, ...project.segments.map(s => s.track));
    const width = Math.max(view.width, LABEL + total * pixels + 32), selectedClip = project.segments.find(s => s.id === selected);
    const low = Math.max(0, (view.left - LABEL - 100) / pixels), high = (view.left + view.width + 100) / pixels;
    const interval = [1 / project.frameRate, .1, .25, .5, 1, 2, 5, 10, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200].find(n => n * pixels >= 64) ?? 7200;
    const ticks: number[] = [];
    for (let t = Math.floor(low / interval) * interval; t <= Math.min(total, high); t += interval)
        ticks.push(t);
    useEffect(() => {
        const el = root.current;
        if (!el)
            return;
        const measure = () => setView({ left: el.scrollLeft, width: el.clientWidth });
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    function fit() {
        autoFit.current = true;
        setZoom(Math.max(2 ** -10, Math.min(2 ** 14, (view.width - LABEL - 32) / Math.max(1 / project.frameRate, total))));
        if (root.current)
            root.current.scrollLeft = 0;
    }
    useEffect(() => { fit(); }, [fitRequest]);
    useEffect(() => {
        if (autoFit.current && !drag.current)
            fit();
    }, [view.width]);
    useEffect(() => {
        const el = root.current;
        if (!el || !playing || drag.current)
            return;
        const x = LABEL + current * pixels;
        if (x > el.scrollLeft + el.clientWidth - 30 || x < el.scrollLeft + LABEL)
            el.scrollLeft = Math.max(0, x - LABEL - 40);
    }, [current, playing, pixels]);
    function snapped(value: number, d: Drag, tail = false) {
        const quantized = frame(Math.max(0, value), project.frameRate);
        if (!snap) {
            setSnapTime(null);
            return quantized;
        }
        const points = [0, current, ...d.project.segments.filter(s => s.id !== d.segment.id).flatMap(s => [s.at, s.at + length(s)])];
        let best = quantized, distance = 8 / pixels, marker: number | null = null;
        for (const point of points)
            for (const edge of tail ? [0, length(d.segment)] : [0]) {
                const delta = Math.abs(point - quantized - edge);
                if (delta <= distance) {
                    best = point - edge;
                    distance = delta;
                    marker = point;
                }
            }
        setSnapTime(marker);
        return Math.max(0, best);
    }
    function begin(event: PointerEvent<HTMLElement>, s: Segment, side: Drag["side"]) {
        if (disabled || event.button !== 0 || !event.isPrimary)
            return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        onSelect(s.id);
        onBegin();
        drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, scroll: root.current?.scrollLeft ?? 0, project, segment: s, side, changed: false };
    }
    function pointerMove(event: PointerEvent<HTMLDivElement>) {
        const d = drag.current, el = root.current;
        if (!d || d.pointer !== event.pointerId || !el)
            return;
        event.preventDefault();
        event.stopPropagation();
        const box = el.getBoundingClientRect();
        if (event.clientX > box.right - 30)
            el.scrollLeft += 12;
        else if (event.clientX < box.left + LABEL + 20)
            el.scrollLeft -= 12;
        const dx = (event.clientX - d.x + el.scrollLeft - d.scroll) / pixels;
        if (Math.abs(event.clientX - d.x) + Math.abs(event.clientY - d.y) < 3 && !d.changed)
            return;
        d.changed = true;
        if (d.side === "move") {
            const track = d.segment.kind === "audio" ? Math.max(1, Math.min(MAX_TRACKS, d.segment.track + Math.round((event.clientY - d.y) / ROW))) : 0;
            onDraft(move(d.project, d.segment.id, snapped(d.segment.at + dx, d, true), track));
        }
        else {
            const edge = d.segment.at + (d.side === "end" ? length(d.segment) : 0);
            onDraft(trim(d.project, d.segment.id, d.side, snapped(edge + dx, d)));
        }
    }
    function finish(cancel = false) {
        if (!drag.current)
            return;
        drag.current = null;
        setSnapTime(null);
        if (cancel)
            onCancel();
        else
            onFinish();
    }
    return <section className="ve-sequence" aria-label="Timeline">
    <div className="ve-timeline-tools"><span>Timeline</span><Btn className="ve-snap" icon={SNAP} aria-label={`Snap ${snap ? "on" : "off"}`} aria-pressed={snap} onClick={() => { setSnap(!snap); setSnapTime(null); }}>Snap <small>{snap ? "On" : "Off"}</small></Btn>
      <Action icon={FIT} label="Fit timeline" short="Fit" onClick={fit}/>
      <Slider bare label="Timeline zoom" value={Math.log2(zoom)} min={-10} max={14} step={.05} onChange={value => {
            autoFit.current = false;
            const el = root.current, anchor = el ? (el.scrollLeft + el.clientWidth / 2 - LABEL) / pixels : 0;
            const next = 2 ** value;
            setZoom(next);
            if (el)
                requestAnimationFrame(() => { el.scrollLeft = Math.max(0, LABEL + anchor * next - el.clientWidth / 2); });
        }}/>
      <span className="ve-zoom-label">{zoom >= 1 ? `${Math.round(zoom)} px/s` : `${zoom.toFixed(2)} px/s`}</span>
    </div>
    <div className="ve-tracks" ref={root} tabIndex={0} aria-label="Video and audio tracks" onScroll={e => setView({ left: e.currentTarget.scrollLeft, width: e.currentTarget.clientWidth })} onPointerMove={pointerMove} onPointerUp={() => finish()} onPointerCancel={() => finish(true)} onLostPointerCapture={() => finish(true)} onKeyDown={event => {
            if (event.target !== event.currentTarget)
                return;
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                event.stopPropagation();
                onSeek(current + (event.key === "ArrowLeft" ? -1 : 1) / project.frameRate);
            }
            if (event.key === "Escape")
                finish(true);
        }}>
      <div className="ve-track-content" style={{ width }}>
        <div className="ve-ruler" role="slider" tabIndex={0} aria-label="Playhead" aria-valuemin={0} aria-valuemax={total} aria-valuenow={current} aria-valuetext={timeText(current)} onKeyDown={event => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                event.stopPropagation();
                onSeek(current + (event.key === "ArrowLeft" ? -1 : 1) / project.frameRate);
            }
        }} onPointerDown={event => {
            if (event.button !== 0)
                return;
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.setPointerCapture(event.pointerId);
            const box = event.currentTarget.getBoundingClientRect();
            onSeek(frame((event.clientX - box.left - LABEL) / pixels, project.frameRate));
        }} onPointerMove={event => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId))
                return;
            const box = event.currentTarget.getBoundingClientRect();
            onSeek(frame((event.clientX - box.left - LABEL) / pixels, project.frameRate));
        }}>
          {ticks.map(t => <span key={t} style={{ left: LABEL + t * pixels }}>{timeText(t, interval < 1)}</span>)}<b className="ve-track-label">Time</b>
        </div>
        {Array.from({ length: maxTrack + 1 }, (_, track) => <div className="ve-track" key={track} aria-label={track ? `Audio ${track}` : "Video"} data-file-over={drop?.track === track || undefined} onDragOver={event => {
                if (!event.dataTransfer.types.includes("Files"))
                    return;
                event.preventDefault();
                event.stopPropagation();
                event.dataTransfer.dropEffect = disabled ? "none" : "copy";
                if (disabled)
                    return;
                const box = event.currentTarget.getBoundingClientRect(), raw = Math.max(0, frame((event.clientX - box.left - LABEL) / pixels, project.frameRate));
                let at = raw;
                if (snap) {
                    const points = [0, current, ...project.segments.flatMap(s => [s.at, s.at + length(s)])];
                    let distance = 8 / pixels;
                    for (const point of points)
                        if (Math.abs(point - raw) <= distance) {
                            distance = Math.abs(point - raw);
                            at = point;
                        }
                }
                setDrop({ track, at });
            }} onDragLeave={event => {
                if (!event.currentTarget.contains(event.relatedTarget as Node))
                    setDrop(null);
            }} onDrop={event => {
                if (!event.dataTransfer.types.includes("Files"))
                    return;
                event.preventDefault();
                event.stopPropagation();
                const box = event.currentTarget.getBoundingClientRect();
                const placement = drop?.track === track ? drop : { track, at: Math.max(0, frame((event.clientX - box.left - LABEL) / pixels, project.frameRate)) };
                setDrop(null);
                if (!disabled)
                    onFiles(Array.from(event.dataTransfer.files), placement);
            }} onPointerDown={event => {
                if (event.target !== event.currentTarget || event.button !== 0)
                    return;
                event.preventDefault();
                event.stopPropagation();
                const box = event.currentTarget.getBoundingClientRect();
                onSeek(frame((event.clientX - box.left - LABEL) / pixels, project.frameRate));
            }}>
          <b className="ve-track-label">{track ? `Audio ${track}` : "Video"}</b>
          {track > 0 && !project.segments.some(s => s.track === track) && <Btn className="ve-add-audio" icon={SK.plus} disabled={disabled} onClick={() => onAddAudio(track)}>Add audio</Btn>}
          {drop?.track === track && <i className="ve-drop-position" style={{ left: LABEL + drop.at * pixels }}><span>{track ? "Add audio" : "Add video"} · {timeText(drop.at)}</span></i>}
          {range && selectedClip?.track === track && <i className="ve-range" style={{ left: LABEL + Math.min(...range) * pixels, width: Math.abs(range[1] - range[0]) * pixels }}/>}
          {ordered(project, track).filter(s => s.at <= high && s.at + length(s) >= low).map(s => {
                const media = project.sources.find(m => m.id === s.sourceId), asset = assets.get(s.sourceId), active = selected === s.id, clipWidth = length(s) * pixels;
                return <div key={s.id} className="ve-clip" data-selected={active || undefined} data-kind={s.kind} data-missing={!asset || undefined} data-muted={s.mute || undefined} style={{ left: LABEL + s.at * pixels, width: Math.max(2, clipWidth) }}>
              <button type="button" className="ve-clip-body" aria-pressed={active} aria-label={`${media?.name ?? "Clip"}, ${track ? `audio ${track}` : "video"}, ${timeText(s.at)} to ${timeText(s.at + length(s))}, duration ${timeText(length(s))}${!asset ? ", missing source" : ""}`} disabled={disabled} onPointerDown={event => begin(event, s, "move")} onClick={() => {
                        onSelect(s.id);
                        if (!drag.current)
                            onSeek(Math.max(s.at, Math.min(current, s.at + length(s) - 1 / project.frameRate)));
                    }} onKeyDown={event => {
                        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                            event.preventDefault();
                            event.stopPropagation();
                            onChange(move(project, s.id, frame(s.at + (event.key === "ArrowLeft" ? -1 : 1) / project.frameRate, project.frameRate)));
                        }
                    }}>
                {s.kind === "video" && asset && clipWidth >= 90 && thumbs.get(asset.file)?.length ? <span className="ve-film" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => {
                            const images = thumbs.get(asset.file)!, local = s.start + (i + .5) / 7 * length(s), image = images[Math.min(images.length - 1, Math.floor(local / asset.duration * images.length))];
                            return <img key={i} src={image} alt="" draggable={false}/>;
                        })}</span> : null}
                {asset?.audio && clipWidth > 20 && <svg className="ve-wave" viewBox="0 0 200 36" preserveAspectRatio="none" aria-hidden="true"><path d={wave(asset, s)}/></svg>}
                <span className="ve-clip-name"><SkIcon d={s.kind === "video" ? SK.video : SK.audio}/><span>{media?.name ?? "Clip"}</span></span><small>{timeText(length(s))}{s.mute ? " · Muted" : s.volume !== 1 ? ` · ${Math.round(s.volume * 100)}%` : ""}</small>
              </button>
              {active && clipWidth >= 52 && (["start", "end"] as const).map(side => <button type="button" key={side} className="ve-edge" data-side={side} aria-label={`Trim clip ${side}`} disabled={disabled} onPointerDown={event => begin(event, s, side)} onKeyDown={event => {
                            if (!["ArrowLeft", "ArrowRight"].includes(event.key))
                                return;
                            event.preventDefault();
                            event.stopPropagation();
                            onChange(trim(project, s.id, side, (s.at + (side === "end" ? length(s) : 0)) + (event.key === "ArrowLeft" ? -1 : 1) / project.frameRate));
                        }}><i /></button>)}
            </div>;
            })}
        </div>)}
        <i className="ve-timeline-head" style={{ left: LABEL + current * pixels, height: RULER + (maxTrack + 1) * ROW }} aria-hidden="true"/>
        {snapTime !== null && <i className="ve-snap-line" style={{ left: LABEL + snapTime * pixels, height: RULER + (maxTrack + 1) * ROW }}/>}
      </div>
    </div>
    <p className="ve-timeline-note">Drop files onto a lane to place them. Drag a clip or its selected edges to edit. Zoom in for very short clips; Start and End always work in the inspector.</p>
  </section>;
}
const waves = new WeakMap<Segment, {
    asset: object;
    path: string;
}>();
function wave(asset: NonNullable<ReturnType<Assets["get"]>>, s: Segment) {
    const cached = waves.get(s);
    if (cached?.asset === asset)
        return cached.path;
    const audio = asset.audio!;
    let path = "";
    for (let i = 0; i < 100; i++) {
        const time = s.start + i / 100 * length(s) - asset.audioOffset, index = Math.floor(time / audio.duration * audio.peaks.length), peak = index >= 0 && index < audio.peaks.length ? audio.peaks[index] : 0;
        const h = Math.max(.4, Math.min(16, peak * gainForWave(s) * 16));
        path += `M${i * 2} ${18 - h}v${h * 2}`;
    }
    waves.set(s, { asset, path });
    return path;
}
function gainForWave(s: Segment) { return s.mute ? 0 : s.volume; }

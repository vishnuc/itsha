"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { isTyping } from "../others/ui.tsx";
import { clamp, clipsOf, durationOf, gainAt, pause, sourceOf, timeLabel, type Audio, type Span } from "./engine.ts";
export type Range = {
    start: number;
    end: number;
};
export type View = {
    start: number;
    duration: number;
};
type Peaks = {
    low: Float32Array[];
    high: Float32Array[];
};
const BIN = 512, cache = new WeakMap<Audio, Map<number, Peaks>>();
function sampleAt(audio: Audio, frame: number, channel: number, count: number) {
    let sum = 0, n = 0;
    for (let c = count === 1 ? 0 : channel % audio.channels.length; c < audio.channels.length; c += count === 1 ? 1 : count) {
        const value = audio.channels[c][clamp(frame, 0, audio.frames - 1)];
        sum += Number.isFinite(value) ? value : 0;
        n++;
    }
    return sum / Math.max(1, n);
}
async function peaksFor(audio: Audio, count: number, signal: AbortSignal): Promise<Peaks> {
    let entries = cache.get(audio);
    if (!entries) {
        entries = new Map();
        cache.set(audio, entries);
    }
    const existing = entries.get(count);
    if (existing)
        return existing;
    const bins = Math.ceil(audio.frames / BIN), low = Array.from({ length: count }, () => new Float32Array(bins)), high = low.map(() => new Float32Array(bins));
    for (let b = 0; b < bins; b++) {
        for (let c = 0; c < count; c++) {
            let min = 0, max = 0;
            for (let f = b * BIN; f < Math.min(audio.frames, (b + 1) * BIN); f++) {
                const value = sampleAt(audio, f, c, count);
                min = Math.min(min, value);
                max = Math.max(max, value);
            }
            low[c][b] = min;
            high[c][b] = max;
        }
        if (b % 128 === 0) {
            if (signal.aborted)
                throw new DOMException("Cancelled", "AbortError");
            await pause();
        }
    }
    if (signal.aborted)
        throw new DOMException("Cancelled", "AbortError");
    const result = { low, high };
    entries.set(count, result);
    return result;
}
export default function Waveform({ audio, spans, selection, view, playhead, disabled, onSelect, onSeek }: {
    audio: Audio;
    spans: Span[];
    selection: Range;
    view: View;
    playhead: number;
    disabled: boolean;
    onSelect: (range: Range) => void;
    onSeek: (time: number) => void;
}) {
    const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), peaks = useRef(new Map<Audio, Peaks>());
    const [revision, setRevision] = useState(0), [preparing, setPreparing] = useState(true), [waveError, setWaveError] = useState(false);
    const channels = (audio.sources ?? [audio]).some(source => source.channels.length > 1) ? 2 : 1, height = channels === 2 ? 236 : 180;
    const drag = useRef<{
        id: number;
        kind: "range" | "start" | "end";
        anchor: number;
        x: number;
        threshold: number;
        moved: boolean;
    } | null>(null);
    useEffect(() => {
        if (!root.current)
            return;
        const resize = new ResizeObserver(() => setRevision(n => n + 1));
        resize.observe(root.current);
        const theme = new MutationObserver(() => setRevision(n => n + 1));
        for (let node: HTMLElement | null = root.current; node; node = node.parentElement)
            theme.observe(node, { attributes: true, attributeFilter: ["class", "style", "data-theme", "data-appearance"] });
        return () => { resize.disconnect(); theme.disconnect(); };
    }, []);
    useEffect(() => {
        let alive = true;
        const controller = new AbortController();
        setPreparing(true);
        setWaveError(false);
        peaks.current = new Map();
        void (async () => {
            for (const source of audio.sources ?? [audio]) {
                const summary = await peaksFor(source, channels, controller.signal);
                if (!alive)
                    return;
                peaks.current.set(source, summary);
                setRevision(n => n + 1);
            }
            if (alive)
                setPreparing(false);
        })().catch(() => {
            if (alive) {
                setPreparing(false);
                setWaveError(true);
            }
        });
        return () => { alive = false; controller.abort(); };
    }, [audio, channels]);
    useEffect(() => {
        const element = canvas.current, host = root.current;
        if (!element || !host)
            return;
        const width = host.clientWidth, pixelRatio = Math.min(2, window.devicePixelRatio || 1);
        element.width = Math.round(width * pixelRatio);
        element.height = height * pixelRatio;
        const ctx = element.getContext("2d");
        if (!ctx || width <= 0)
            return;
        ctx.scale(pixelRatio, pixelRatio);
        const css = getComputedStyle(host), color = (name: string) => css.getPropertyValue(name).trim(), lane = (height - 28) / channels;
        ctx.fillStyle = color("--stu-wash");
        ctx.fillRect(0, 0, width, 28);
        ctx.strokeStyle = color("--ws-hair");
        ctx.beginPath();
        ctx.moveTo(0, 28);
        ctx.lineTo(width, 28);
        for (let c = 0; c < channels; c++) {
            const center = 28 + lane * (c + .5);
            ctx.moveTo(0, center);
            ctx.lineTo(width, center);
        }
        ctx.stroke();
        ctx.fillStyle = color("--ws-muted");
        ctx.font = "11px system-ui";
        const step = [.001, .002, .005, .01, .025, .05, .1, .25, .5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600].find(n => n >= view.duration / Math.max(1, width / 85)) ?? 3600;
        for (let t = Math.ceil(view.start / step) * step; t <= view.start + view.duration; t += step) {
            const x = (t - view.start) / view.duration * width;
            const label = step < .01 ? `${t.toFixed(3)}s` : timeLabel(t);
            ctx.fillText(label, Math.max(2, x + 3), 16);
            ctx.fillRect(x, 23, 1, 5);
        }
        let at = 0;
        for (const span of spans) {
            const start = at;
            at += span.duration;
            if (at < view.start || start > view.start + view.duration)
                continue;
            const source = sourceOf(audio, span), summary = peaks.current.get(source), left = Math.max(0, Math.floor((start - view.start) / view.duration * width)), right = Math.min(width, Math.ceil((at - view.start) / view.duration * width));
            for (let x = left; x < right; x++) {
                const local = clamp(view.start + x / width * view.duration - start, 0, span.duration), end = Math.min(span.duration, local + view.duration / width);
                const first = clamp(Math.floor((span.source + local * span.rate) * source.rate), 0, source.frames - 1), last = clamp(Math.ceil((span.source + end * span.rate) * source.rate), first + 1, source.frames);
                const gain = Math.max(gainAt(span, local), gainAt(span, end));
                for (let c = 0; c < channels; c++) {
                    let low = 0, high = 0;
                    if (last - first <= BIN * 2) {
                        for (let f = first; f < last; f++) {
                            const value = sampleAt(source, f, c, channels);
                            low = Math.min(low, value);
                            high = Math.max(high, value);
                        }
                    }
                    else if (summary) {
                        for (let bin = Math.floor(first / BIN); bin < Math.ceil(last / BIN); bin++) {
                            low = Math.min(low, summary.low[c][bin]);
                            high = Math.max(high, summary.high[c][bin]);
                        }
                    }
                    else
                        continue;
                    low *= gain;
                    high *= gain;
                    const center = 28 + lane * (c + .5), scale = lane * .4;
                    ctx.fillStyle = Math.max(high, -low) > 1 ? color("--stu-bad") : color("--stu-ink");
                    ctx.fillRect(x, center - Math.min(1, high) * scale, 1, Math.max(1, (Math.min(1, high) - Math.max(-1, low)) * scale));
                }
            }
        }
        ctx.strokeStyle = color("--ws-muted");
        ctx.setLineDash([3, 4]);
        for (const clip of clipsOf(audio, spans).slice(1)) {
            const x = (clip.start - view.start) / view.duration * width;
            if (x > 0 && x < width) {
                ctx.beginPath();
                ctx.moveTo(x, 28);
                ctx.lineTo(x, height);
                ctx.stroke();
            }
        }
        ctx.setLineDash([]);
        ctx.fillStyle = color("--ws-muted");
        if (channels === 2) {
            ctx.fillText("L", 6, 42);
            ctx.fillText("R", 6, 42 + lane);
        }
    }, [audio, spans, view, revision, height, channels]);
    const fraction = (time: number) => clamp((time - view.start) / view.duration, 0, 1) * 100;
    function timeAt(event: PointerEvent) { const bounds = root.current!.getBoundingClientRect(); const time = view.start + clamp((event.clientX - bounds.left) / bounds.width, 0, 1) * view.duration; return clamp(Math.round(time * audio.rate) / audio.rate, 0, durationOf(spans)); }
    function begin(event: PointerEvent<HTMLElement>, kind: "range" | "start" | "end") {
        if (disabled || event.button !== 0 || !event.isPrimary)
            return;
        event.preventDefault();
        event.stopPropagation();
        if (event.pointerType === "mouse" && !isTyping(document.activeElement))
            event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, kind, anchor: kind === "range" ? timeAt(event) : selection[kind] - timeAt(event), x: event.clientX, threshold: event.pointerType === "touch" ? 8 : 3, moved: false };
    }
    function move(event: PointerEvent) {
        const current = drag.current;
        if (!current || current.id !== event.pointerId || disabled)
            return;
        event.preventDefault();
        event.stopPropagation();
        const time = clamp(timeAt(event) + (current.kind === "range" ? 0 : current.anchor), 0, durationOf(spans));
        current.moved ||= Math.abs(event.clientX - current.x) >= current.threshold;
        if (!current.moved)
            return;
        if (current.kind === "start")
            onSelect({ start: Math.min(time, selection.end), end: selection.end });
        else if (current.kind === "end")
            onSelect({ start: selection.start, end: Math.max(time, selection.start) });
        else if (current.moved)
            onSelect({ start: Math.min(current.anchor, time), end: Math.max(current.anchor, time) });
    }
    const ranged = selection.end > selection.start;
    return <div className="ae-wave" ref={root} style={{ height }} onPointerMove={move} onPointerUp={event => {
            const current = drag.current;
            if (current?.id !== event.pointerId)
                return;
            event.stopPropagation();
            if (current.kind === "range" && !current.moved)
                onSeek(timeAt(event));
            drag.current = null;
        }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}>
    <canvas ref={canvas} style={{ height }} onPointerDown={event => begin(event, "range")} tabIndex={0} role="img" aria-label="Audio waveform. Drag to select audio, tap or use arrow keys to move the playhead." onKeyDown={event => {
            if (disabled || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
                return;
            event.preventDefault();
            event.stopPropagation();
            const time = event.key === "Home" ? 0 : event.key === "End" ? durationOf(spans) : clamp(playhead + (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 1 : Math.max(1 / audio.rate, view.duration / 100)), 0, durationOf(spans));
            onSeek(time);
        }}/>
    {(preparing || waveError) && <span className="ae-wave-status" role="status">{waveError ? "Waveform unavailable. Zoom in for detail." : "Preparing waveform…"}</span>}
    {ranged && <div className="ae-selection" style={{ left: `${fraction(selection.start)}%`, width: `${fraction(selection.end) - fraction(selection.start)}%` }}/>}
    {ranged && (["start", "end"] as const).filter(kind => selection[kind] >= view.start && selection[kind] <= view.start + view.duration).map(kind => <button key={kind} type="button" className={`ae-handle ${kind}`} disabled={disabled} style={{ left: `${fraction(selection[kind])}%` }} role="slider" aria-label={`Selection ${kind}`} aria-valuemin={kind === "start" ? 0 : selection.start} aria-valuemax={kind === "start" ? selection.end : durationOf(spans)} aria-valuenow={selection[kind]} aria-valuetext={timeLabel(selection[kind])} onPointerDown={event => begin(event, kind)} onKeyDown={event => {
                if (!["ArrowLeft", "ArrowRight"].includes(event.key))
                    return;
                event.preventDefault();
                event.stopPropagation();
                const amount = (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 1 : Math.max(1 / audio.rate, view.duration / 100));
                onSelect(kind === "start" ? { ...selection, start: clamp(selection.start + amount, 0, selection.end) } : { ...selection, end: clamp(selection.end + amount, selection.start, durationOf(spans)) });
            }}><span /></button>)}
    {playhead >= view.start && playhead <= view.start + view.duration && <div className="ae-playhead" style={{ left: `${fraction(playhead)}%` }}/>}
  </div>;
}

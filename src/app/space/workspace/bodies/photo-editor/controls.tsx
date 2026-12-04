"use client";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { Icon, Pop, Row, Rows } from "../others/ui.tsx";
import { Slider as StudioSlider, signed } from "../studio/Studio.tsx";
import { renderPhoto } from "./engine.ts";
import { clamp, outputSize, type Edit, type Filter, type Rect } from "./model.ts";
export function Choice<T extends string>({ label, value, options, onChange }: {
    label: string;
    value: T;
    options: readonly T[];
    onChange: (value: T) => void;
}) {
    const [anchor, setAnchor] = useState<DOMRect | null>(null), row = useRef<HTMLDivElement>(null);
    return <div ref={row} className="pe-choice"><Row label={label} value={value} chevron onClick={() => setAnchor(row.current?.getBoundingClientRect() ?? null)}/>
    {anchor && <Pop anchor={anchor} label={label} onClose={() => setAnchor(null)}><Rows label={label}>{options.map(option => <Row key={option} label={option} check={value === option} onClick={() => { onChange(option); setAnchor(null); }}/>)}</Rows></Pop>}
  </div>;
}
export function Slider({ label, value, min, max, step = 1, initial = 0, suffix = "", disabled, onChange, onCommit, onReset }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    initial?: number;
    suffix?: string;
    onChange: (value: number) => void;
    onCommit: () => void;
    onReset: () => void;
    disabled?: boolean;
}) {
    const changing = useRef(false), down = useRef({ x: 0, y: 0, time: 0 }), tap = useRef({ x: 0, y: 0, time: 0 });
    function release(event: PointerEvent<HTMLInputElement>) {
        changing.current = false;
        const now = performance.now(), start = down.current, last = tap.current;
        if (event.pointerType !== "mouse" && now - start.time < 350 && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8) {
            if (now - last.time < 320 && Math.hypot(event.clientX - last.x, event.clientY - last.y) < 24) {
                tap.current.time = 0;
                onReset();
                return;
            }
            tap.current = { x: event.clientX, y: event.clientY, time: now };
        }
        onCommit();
    }
    const commit = () => { changing.current = false; onCommit(); };
    return <StudioSlider label={label} value={value} min={min} max={max} step={step} reset={initial} disabled={disabled} format={v => `${min < 0 ? signed(v, step < 1 ? 1 : 0) : Number(v.toFixed(1))}${suffix}`} onChange={v => {
            if (v === initial && !changing.current)
                onReset();
            else
                onChange(v);
        }} inputProps={{ "aria-valuetext": `${Number(value.toFixed(1))}${suffix}`, onDoubleClick: onReset,
            onPointerDown: event => { changing.current = true; down.current = { x: event.clientX, y: event.clientY, time: performance.now() }; event.stopPropagation(); },
            onPointerUp: release, onPointerCancel: commit, onKeyDown: () => { changing.current = true; }, onKeyUp: commit, onBlur: commit }}/>;
}
export function NumberField({ label, value, onChange, max, min = 1, step = 1, invalid }: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    max?: number;
    min?: number;
    step?: number;
    invalid?: boolean;
}) {
    const id = useId();
    return <label className="stu-field" htmlFor={id}><span>{label}</span><input id={id} type="number" inputMode="decimal" min={min} max={max} step={step} value={value} aria-invalid={invalid || undefined} onChange={event => onChange(event.target.value)}/></label>;
}
const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
type Handle = (typeof HANDLES)[number] | "move";
const HANDLE_LABEL: Record<Handle, string> = { nw: "Crop top left", n: "Crop top", ne: "Crop top right", e: "Crop right", se: "Crop bottom right", s: "Crop bottom", sw: "Crop bottom left", w: "Crop left", move: "Move crop" };
function changedRect(start: Rect, handle: Handle, dx: number, dy: number, ratio: number | null): Rect {
    if (handle === "move")
        return { ...start, x: clamp(start.x + dx, 0, 1 - start.width), y: clamp(start.y + dy, 0, 1 - start.height) };
    const west = handle.includes("w"), east = handle.includes("e"), north = handle.includes("n"), south = handle.includes("s");
    if (!ratio) {
        const minWidth = Math.min(.01, start.width), minHeight = Math.min(.01, start.height);
        const left = west ? clamp(start.x + dx, 0, start.x + start.width - minWidth) : start.x;
        const right = east ? clamp(start.x + start.width + dx, start.x + minWidth, 1) : start.x + start.width;
        const top = north ? clamp(start.y + dy, 0, start.y + start.height - minHeight) : start.y;
        const bottom = south ? clamp(start.y + start.height + dy, start.y + minHeight, 1) : start.y + start.height;
        return { x: left, y: top, width: right - left, height: bottom - top };
    }
    let width = start.width + (west ? -dx : east ? dx : 0), height = start.height + (north ? -dy : south ? dy : 0);
    if ((!west && !east) || ((north || south) && Math.abs(dy) * ratio > Math.abs(dx)))
        width = height * ratio;
    const centerX = start.x + start.width / 2, centerY = start.y + start.height / 2;
    const maxWidth = west ? start.x + start.width : east ? 1 - start.x : Math.min(centerX, 1 - centerX) * 2;
    const maxHeight = north ? start.y + start.height : south ? 1 - start.y : Math.min(centerY, 1 - centerY) * 2;
    const limit = Math.min(maxWidth, maxHeight * ratio);
    width = clamp(width, Math.min(.01 * Math.max(1, ratio), limit), limit);
    height = width / ratio;
    return { x: west ? start.x + start.width - width : east ? start.x : centerX - width / 2, y: north ? start.y + start.height - height : south ? start.y : centerY - height / 2, width, height };
}
export function CropOverlay({ rect, ratio, onChange }: {
    rect: Rect;
    ratio: number | null;
    onChange: (rect: Rect) => void;
}) {
    const root = useRef<HTMLDivElement>(null), drag = useRef<{
        pointer: number;
        x: number;
        y: number;
        rect: Rect;
        handle: Handle;
        width: number;
        height: number;
    } | null>(null);
    function start(event: PointerEvent<HTMLButtonElement>, handle: Handle) {
        if (event.button !== 0 || !event.isPrimary)
            return;
        const box = root.current?.getBoundingClientRect();
        if (!box?.width || !box.height)
            return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, rect, handle, width: box.width, height: box.height };
        if (root.current)
            root.current.dataset.pointer = event.pointerType;
    }
    function move(event: PointerEvent) {
        const current = drag.current;
        if (!current || current.pointer !== event.pointerId)
            return;
        event.preventDefault();
        event.stopPropagation();
        onChange(changedRect(current.rect, current.handle, (event.clientX - current.x) / current.width, (event.clientY - current.y) / current.height, ratio));
    }
    return <div ref={root} className="pe-crop-overlay" onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}>
    <div className="pe-crop-shade" aria-hidden="true"><i style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%` }}/></div>
    <div className="pe-crop-box" style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%` }}>
      <div className="pe-thirds" aria-hidden="true"><i /><i /><i /><i /></div>
      {(["move", ...HANDLES] as Handle[]).map(handle => <button key={handle} type="button" className={handle === "move" ? "pe-crop-move" : "pe-handle"} data-handle={handle} aria-label={HANDLE_LABEL[handle]} onPointerDown={event => start(event, handle)} onKeyDown={event => {
                const dx = event.key === "ArrowRight" ? .005 : event.key === "ArrowLeft" ? -.005 : 0;
                const dy = event.key === "ArrowDown" ? .005 : event.key === "ArrowUp" ? -.005 : 0;
                if (dx || dy) {
                    event.preventDefault();
                    event.stopPropagation();
                    onChange(changedRect(rect, handle, dx, dy, ratio));
                }
            }}/>)}
    </div>
  </div>;
}
export function FilterThumbnail({ source, width, height, edit, filter, selected, onClick }: {
    source: ImageBitmap;
    width: number;
    height: number;
    edit: Edit;
    filter: Filter;
    selected: boolean;
    onClick: () => void;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const controller = new AbortController();
        const next = { ...edit, filter, intensity: 100 };
        const size = outputSize(width, height, next), scale = Math.min(120 / size.width, 90 / size.height);
        const frame = requestAnimationFrame(() => {
            void renderPhoto(source, width, height, next, { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)), signal: controller.signal }).then(result => {
                if (!controller.signal.aborted) {
                    const context = canvas.current?.getContext("2d");
                    context?.clearRect(0, 0, 120, 90);
                    context?.drawImage(result, (120 - result.width) / 2, (90 - result.height) / 2);
                }
                result.width = 1;
                result.height = 1;
            }).catch(() => { });
        });
        return () => { controller.abort(); cancelAnimationFrame(frame); };
    }, [source, width, height, edit.geometry, edit.adjustments, edit.curves, edit.hsl, edit.scaleX, edit.scaleY, filter]);
    return <button type="button" className="pe-filter" aria-label={`${filter} filter`} aria-pressed={selected} onClick={onClick}><canvas ref={canvas} width={120} height={90} aria-hidden="true"/><span>{filter}{selected && <Icon name="check"/>}</span></button>;
}

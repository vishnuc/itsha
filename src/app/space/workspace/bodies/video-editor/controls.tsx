"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { Rect } from "../video-convert/engine.ts";
import { Pop, Row, Rows } from "../others/ui.tsx";
import { SK, SkIcon } from "../studio/Studio.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { positionPanelPopover } from "../../panel-popover.ts";
export function Choice<T extends string>({ label, value, options, disabled, onChange }: {
    label: string;
    value: T;
    options: readonly T[];
    disabled: boolean;
    onChange: (value: T) => void;
}) {
    const anchor = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false);
    return <div ref={anchor}><Row label={label} value={value} chevron disabled={disabled} onClick={() => setOpen(true)}/>{open && !disabled && <Pop anchor={anchor.current?.getBoundingClientRect() ?? null} label={label} onClose={() => setOpen(false)}><Rows label={label}>{options.map(option => <Row key={option} label={option} check={option === value} onClick={() => { onChange(option); setOpen(false); }}/>)}</Rows></Pop>}</div>;
}
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export function timeText(seconds: number, cents = true) {
    const ticks = Math.max(0, Math.round(seconds * 100)), whole = Math.floor(ticks / 100);
    const hours = Math.floor(whole / 3600), minutes = Math.floor(whole % 3600 / 60), sec = whole % 60;
    return `${hours ? `${hours}:${String(minutes).padStart(2, "0")}` : minutes}:${String(sec).padStart(2, "0")}${cents ? `.${String(ticks % 100).padStart(2, "0")}` : ""}`;
}
function readTime(text: string, fps: number): number {
    const value = text.trim().toLowerCase();
    if (/^\d+\s*(f|frames?)$/.test(value))
        return parseInt(value) / fps;
    if (/^\d+(\.\d+)?s?$/.test(value))
        return parseFloat(value);
    const frames = /^(\d+):([0-5]\d):([0-9]{2})$/.exec(value);
    if (frames)
        return Number(frames[3]) < Math.round(fps) ? ((Number(frames[1]) * 60 + Number(frames[2])) * Math.round(fps) + Number(frames[3])) / fps : NaN;
    const parts = /^(?:(\d+):)?(\d+):([0-5]\d)(?:\.(\d+))?$/.exec(value);
    if (!parts || (parts[1] && Number(parts[2]) >= 60))
        return NaN;
    return Number(parts[1] || 0) * 3600 + Number(parts[2]) * 60 + Number(parts[3]) + (parts[4] ? Number(`0.${parts[4]}`) : 0);
}
export function TimeField({ label, value, min, max, fps, disabled, onChange }: {
    label: string;
    value: number;
    min: number;
    max: number;
    fps: number;
    disabled: boolean;
    onChange: (value: number) => void;
}) {
    const id = useId(), [text, setText] = useState(() => timeText(value)), [error, setError] = useState("");
    useEffect(() => { setText(timeText(value)); setError(""); }, [value, fps]);
    function commit() {
        if (disabled || text === timeText(value))
            return;
        const n = Math.round(readTime(text, fps) * fps) / fps;
        if (!Number.isFinite(n) || n < min - 1e-6 || n > max + 1e-6) {
            setError(`Enter ${timeText(min)} to ${timeText(max)}, or a frame count followed by f.`);
            return;
        }
        setError("");
        setText(timeText(n));
        onChange(n);
    }
    function step(direction: number) {
        const n = clamp(Math.round(value * fps) + direction, Math.ceil(min * fps - 1e-6), Math.floor(max * fps + 1e-6)) / fps;
        setError("");
        setText(timeText(n));
        if (Math.abs(n - value) > 1e-7)
            onChange(n);
    }
    return <div className="ve-time-row"><label htmlFor={id}>{label}</label><div className="ve-time-control">
    <button type="button" className="stu-icon ve-frame-step" aria-label={`${label}: one frame earlier`} disabled={disabled || value <= min + 1e-6} {...keepKeyboard} onMouseDown={event => event.preventDefault()} onClick={() => step(-1)}><SkIcon d={SK.minus}/></button>
    <input id={id} type="text" inputMode="text" autoComplete="off" spellCheck={false} value={text} disabled={disabled} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} onChange={event => { setText(event.target.value); setError(""); }} onBlur={commit} onKeyDown={event => {
            if (event.key === "Enter") {
                event.preventDefault();
                event.stopPropagation();
                commit();
            }
            else if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                setText(timeText(value));
                setError("");
            }
            else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                event.preventDefault();
                event.stopPropagation();
                step(event.key === "ArrowUp" ? 1 : -1);
            }
        }}/>
    <button type="button" className="stu-icon ve-frame-step" aria-label={`${label}: one frame later`} disabled={disabled || value >= max - 1e-6} {...keepKeyboard} onMouseDown={event => event.preventDefault()} onClick={() => step(1)}><SkIcon d={SK.plus}/></button>
  </div>{error && <small role="alert" id={`${id}-error`}>{error}</small>}</div>;
}
export function Action({ icon, label, short, reason, iconOnly, compact, primary, onClick }: {
    icon: string;
    label: string;
    short?: string;
    reason?: string;
    iconOnly?: boolean;
    compact?: boolean;
    primary?: boolean;
    onClick: () => void;
}) {
    const id = useId(), button = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null), pinned = useRef(false), wasPinned = useRef(false);
    const [open, setOpen] = useState(false);
    function hide() { pop.current?.hidePopover(); pinned.current = false; }
    function show() {
        const el = pop.current, trigger = button.current;
        if (!el || !trigger)
            return;
        if (!el.matches(":popover-open"))
            (el as unknown as {
                showPopover(options?: {
                    source: HTMLElement;
                }): void;
            }).showPopover({ source: trigger });
        positionPanelPopover(el, trigger, { align: "center", minWidth: 160 });
    }
    useEffect(() => {
        if (!open)
            return;
        window.addEventListener("scroll", hide, true);
        window.addEventListener("resize", hide);
        return () => { window.removeEventListener("scroll", hide, true); window.removeEventListener("resize", hide); };
    }, [open]);
    useEffect(() => { hide(); }, [reason]);
    return <span className={`ve-action${compact ? " ve-action-compact" : ""}`}><button ref={button} type="button" className={`${iconOnly ? "stu-icon" : "stu-btn"}${primary ? " primary" : ""}`} aria-label={label} aria-disabled={!!reason || undefined} aria-describedby={id} {...keepKeyboard} onPointerEnter={event => {
            if (event.pointerType !== "touch")
                show();
        }} onPointerLeave={() => {
            if (!pinned.current)
                hide();
        }} onFocus={show} onBlur={() => {
            if (!pinned.current)
                hide();
        }} onPointerDown={event => { keepKeyboard.onPointerDown(event); wasPinned.current = pinned.current && !!pop.current?.matches(":popover-open"); }} onClick={() => {
            if (reason) {
                if (pinned.current || wasPinned.current)
                    hide();
                else {
                    pinned.current = true;
                    show();
                }
                wasPinned.current = false;
            }
            else {
                hide();
                onClick();
            }
        }}>
    <SkIcon d={icon}/>{!iconOnly && <span>{short ?? label}</span>}
  </button><div id={id} ref={pop} popover="auto" role="tooltip" className="ve-action-tip" onToggle={event => {
            const next = event.newState === "open";
            setOpen(next);
            if (!next)
                pinned.current = false;
        }}>{reason ? `${label}: ${reason}` : label}</div></span>;
}
type Handle = "move" | "nw" | "ne" | "sw" | "se";
function cropRect(rect: Rect, handle: Handle, dx: number, dy: number, ratio: number | null): Rect {
    if (handle === "move")
        return { ...rect, x: clamp(rect.x + dx, 0, 1 - rect.width), y: clamp(rect.y + dy, 0, 1 - rect.height) };
    const west = handle.includes("w"), north = handle.includes("n");
    const right = rect.x + rect.width, bottom = rect.y + rect.height;
    if (!ratio) {
        const minWidth = Math.min(.03, rect.width), minHeight = Math.min(.03, rect.height);
        const x = west ? clamp(rect.x + dx, 0, right - minWidth) : rect.x, y = north ? clamp(rect.y + dy, 0, bottom - minHeight) : rect.y;
        return { x, y, width: west ? right - x : clamp(rect.width + dx, minWidth, 1 - x), height: north ? bottom - y : clamp(rect.height + dy, minHeight, 1 - y) };
    }
    const limit = Math.min(west ? right : 1 - rect.x, (north ? bottom : 1 - rect.y) * ratio);
    const w = clamp(rect.width + (Math.abs(dx) >= Math.abs(dy * ratio) ? west ? -dx : dx : (north ? -dy : dy) * ratio), Math.min(.03, limit), limit), h = w / ratio;
    return { x: west ? right - w : rect.x, y: north ? bottom - h : rect.y, width: w, height: h };
}
export function CropOverlay({ rect, ratio, disabled, onBegin, onDraft, onFinish, onCancel, onChange }: {
    rect: Rect;
    ratio: number | null;
    disabled: boolean;
    onBegin: () => void;
    onDraft: (rect: Rect) => void;
    onFinish: () => void;
    onCancel: () => void;
    onChange: (rect: Rect) => void;
}) {
    const root = useRef<HTMLDivElement>(null), drag = useRef<{
        pointer: number;
        x: number;
        y: number;
        width: number;
        height: number;
        rect: Rect;
        handle: Handle;
    } | null>(null);
    function finish(cancel = false) {
        if (drag.current) {
            drag.current = null;
            if (cancel)
                onCancel();
            else
                onFinish();
        }
    }
    return <div className="ve-crop-overlay" ref={root} onPointerMove={event => {
            const d = drag.current;
            if (!d || d.pointer !== event.pointerId)
                return;
            event.preventDefault();
            event.stopPropagation();
            onDraft(cropRect(d.rect, d.handle, (event.clientX - d.x) / d.width, (event.clientY - d.y) / d.height, ratio));
        }} onPointerUp={() => finish()} onPointerCancel={() => finish(true)} onLostPointerCapture={() => finish(true)} onKeyDown={event => {
            if (event.key === "Escape" && drag.current) {
                event.preventDefault();
                event.stopPropagation();
                finish(true);
            }
        }}>
    <div className="ve-crop-box" style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%` }}>
      <div className="ve-thirds" aria-hidden="true"><i /><i /><i /><i /></div>
      {(["move", "nw", "ne", "sw", "se"] as Handle[]).map(handle => <button type="button" key={handle} disabled={disabled} className={handle === "move" ? "ve-crop-move" : "ve-crop-handle"} data-handle={handle} aria-label={handle === "move" ? "Move crop" : `Resize crop ${handle === "nw" ? "top left" : handle === "ne" ? "top right" : handle === "sw" ? "bottom left" : "bottom right"}`} onPointerDown={event => {
                const box = root.current?.getBoundingClientRect();
                if (!box || !event.isPrimary || event.button !== 0)
                    return;
                event.preventDefault();
                event.stopPropagation();
                event.currentTarget.setPointerCapture(event.pointerId);
                event.currentTarget.dataset.pointer = event.pointerType;
                onBegin();
                drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, width: box.width, height: box.height, rect, handle };
            }} onKeyDown={event => {
                const dx = event.key === "ArrowLeft" ? -.01 : event.key === "ArrowRight" ? .01 : 0, dy = event.key === "ArrowUp" ? -.01 : event.key === "ArrowDown" ? .01 : 0;
                if (dx || dy) {
                    event.preventDefault();
                    event.stopPropagation();
                    onChange(cropRect(rect, handle, dx, dy, ratio));
                }
            }}/>)}
    </div>
  </div>;
}

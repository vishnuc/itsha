"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useCoarse } from "../../others/ui.tsx";
import { IconBtn, SK } from "../../studio/Studio.tsx";
import type { MakerDocState } from "../kit.tsx";
export type Bounds = {
    x: number;
    y: number;
    w: number;
    h: number;
};
export const snap = (n: number, grid: number) => Math.round(n / grid) * grid;
export const uid = () => `p-${crypto.randomUUID().slice(0, 12)}`;
export const decimal = (n: number) => Number(n.toFixed(2)).toLocaleString();
export function usePlanHistory<T>(maker: MakerDocState<T>, read: (raw: unknown) => T) {
    const [draft, setDraft] = useState<T | null>(null), [, refresh] = useState(0);
    const past = useRef<T[]>([]), future = useRef<T[]>([]), base = useRef<T | null>(null), pending = useRef<T | null>(null);
    const current = useRef(maker.doc), expected = useRef(JSON.stringify(maker.doc));
    const doc = draft ?? maker.doc;
    useLayoutEffect(() => { current.current = doc; });
    useLayoutEffect(() => {
        const raw = JSON.stringify(maker.doc);
        if (raw !== expected.current) {
            past.current = [];
            future.current = [];
            base.current = null;
            pending.current = null;
            setDraft(null);
            expected.current = raw;
            refresh(n => n + 1);
        }
    }, [maker.doc]);
    useEffect(() => {
        if (!maker.canEdit) {
            base.current = null;
            pending.current = null;
            setDraft(null);
        }
    }, [maker.canEdit]);
    function trim() { let size = 0; past.current = past.current.slice(-40).reverse().filter(d => { size += JSON.stringify(d).length; return size < 1000000; }).reverse(); }
    function change(update: T | ((prev: T) => T)) {
        if (!maker.canEdit)
            return false;
        const before = current.current, next = read(typeof update === "function" ? (update as (p: T) => T)(before) : update);
        if (JSON.stringify(before) === JSON.stringify(next))
            return true;
        past.current.push(before);
        trim();
        future.current = [];
        expected.current = JSON.stringify(next);
        current.current = next;
        base.current = null;
        pending.current = null;
        setDraft(null);
        const accepted = maker.set(next);
        refresh(n => n + 1);
        return accepted;
    }
    function begin() {
        if (maker.canEdit) {
            base.current = current.current;
            pending.current = null;
        }
    }
    function preview(update: (start: T) => T) {
        if (!maker.canEdit || base.current === null)
            return;
        const next = read(update(base.current));
        pending.current = next;
        current.current = next;
        setDraft(next);
    }
    function finish(accept: boolean) {
        const start = base.current, next = pending.current;
        base.current = null;
        pending.current = null;
        setDraft(null);
        if (start !== null)
            current.current = start;
        if (accept && start !== null && next !== null)
            change(next);
    }
    function step(back: boolean) {
        if (!maker.canEdit || base.current !== null)
            return;
        const from = back ? past : future, to = back ? future : past, next = from.current.pop();
        if (next === undefined)
            return;
        to.current.push(current.current);
        expected.current = JSON.stringify(next);
        current.current = next;
        maker.set(next, 0);
        refresh(n => n + 1);
    }
    return { doc, change, begin, preview, finish, undo: () => step(true), redo: () => step(false), hasUndo: !!past.current.length, hasRedo: !!future.current.length };
}
type StageProps = {
    toolbarStart?: ReactNode;
    toolbarEnd?: ReactNode;
    label: string;
    bounds: Bounds;
    grid: number;
    selected: string;
    canEdit: boolean;
    onSelect: (id: string) => void;
    onBegin: () => void;
    onMove: (id: string, dx: number, dy: number, tolerance: number) => void;
    onEnd: (accept: boolean) => void;
    onNudge: (id: string, dx: number, dy: number) => void;
    onSeat?: (table: string, seat: number) => void;
    seatAt?: (x: number, y: number, reach: number) => {
        table: string;
        seat: number;
    } | undefined;
    unit?: string;
    children: (hit: number, pixel: number) => ReactNode;
};
type View = {
    cx: number;
    cy: number;
    zoom: number;
};
type Pointer = {
    x: number;
    y: number;
};
type Gesture = {
    id: string;
    x: number;
    y: number;
    moved: boolean;
    touch: boolean;
    view: View;
    scale: number;
    seat?: {
        table: string;
        seat: number;
    };
};
export function PlanStage(props: StageProps) {
    const { bounds, grid, selected, canEdit } = props, coarse = useCoarse(), pattern = useId().replace(/:/g, "");
    const svg = useRef<SVGSVGElement>(null), live = useRef(props), points = useRef(new Map<number, Pointer>()), gesture = useRef<Gesture | null>(null);
    const animation = useRef(0), queuedMove = useRef<{
        id: string;
        dx: number;
        dy: number;
        tolerance: number;
    } | null>(null);
    const cancelMove = () => { cancelAnimationFrame(animation.current); animation.current = 0; queuedMove.current = null; };
    useEffect(() => () => cancelMove(), []);
    const pinch = useRef<{
        distance: number;
        x: number;
        y: number;
        view: View;
    } | null>(null);
    const [size, setSize] = useState({ w: 600, h: 420 }), [pan, setPan] = useState(false), [touch, setTouch] = useState(false);
    const [view, setView] = useState<View>({ cx: bounds.x + bounds.w / 2, cy: bounds.y + bounds.h / 2, zoom: 1 });
    const [frame, setFrame] = useState(bounds);
    const scale = Math.min(size.w / Math.max(1, frame.w), size.h / Math.max(1, frame.h)) * .88 * view.zoom;
    const box = { x: view.cx - size.w / scale / 2, y: view.cy - size.h / scale / 2, w: size.w / scale, h: size.h / scale };
    const viewRef = useRef({ view, scale, box });
    useLayoutEffect(() => { live.current = props; viewRef.current = { view, scale, box }; });
    useEffect(() => {
        const el = svg.current;
        if (!el)
            return;
        const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); setSize({ w: Math.max(1, r.width), h: Math.max(1, r.height) }); });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    useEffect(() => {
        const el = svg.current;
        if (!el)
            return;
        const wheel = (e: WheelEvent) => {
            e.preventDefault();
            if (points.current.size)
                return;
            const { view: v, scale: s } = viewRef.current, rect = el.getBoundingClientRect();
            if (e.shiftKey && !e.ctrlKey) {
                setView({ ...v, cx: v.cx + e.deltaX / s, cy: v.cy + e.deltaY / s });
                return;
            }
            const zoom = Math.max(.2, Math.min(12, v.zoom * Math.exp(-e.deltaY * .002)));
            const x = (e.clientX - rect.left - rect.width / 2) / s, y = (e.clientY - rect.top - rect.height / 2) / s;
            setView({ zoom, cx: v.cx + x * (1 - v.zoom / zoom), cy: v.cy + y * (1 - v.zoom / zoom) });
        };
        el.addEventListener("wheel", wheel, { passive: false });
        return () => el.removeEventListener("wheel", wheel);
    }, []);
    useEffect(() => {
        if (!canEdit && gesture.current?.id) {
            live.current.onEnd(false);
            gesture.current = null;
        }
    }, [canEdit]);
    function down(e: React.PointerEvent<SVGSVGElement>) {
        if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1)
            return;
        if (points.current.size >= 2)
            return;
        e.preventDefault();
        const finger = e.pointerType !== "mouse";
        setTouch(finger);
        if (!finger && !document.activeElement?.matches("input,textarea,select,[contenteditable=true]"))
            e.currentTarget.focus({ preventScroll: true });
        points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        e.currentTarget.setPointerCapture(e.pointerId);
        if (points.current.size === 2) {
            cancelMove();
            if (gesture.current?.id)
                props.onEnd(false);
            gesture.current = null;
            const [a, b] = [...points.current.values()];
            pinch.current = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, view };
            return;
        }
        if (points.current.size !== 1)
            return;
        const target = (e.target as Element).closest("[data-plan-id]"), rect = e.currentTarget.getBoundingClientRect();
        const seat = props.seatAt?.(box.x + (e.clientX - rect.left) / scale, box.y + (e.clientY - rect.top) / scale, (finger ? 22 : 14) / scale);
        if (seat && !pan && e.button !== 1) {
            gesture.current = { id: "", x: e.clientX, y: e.clientY, moved: false, touch: finger, view, scale, seat };
            return;
        }
        const id = !pan && e.button !== 1 ? target?.getAttribute("data-plan-id") ?? "" : "";
        if (!pan)
            props.onSelect(id);
        if (id && canEdit)
            props.onBegin();
        gesture.current = { id: canEdit ? id : "", x: e.clientX, y: e.clientY, moved: false, touch: finger, view, scale };
    }
    function move(e: React.PointerEvent<SVGSVGElement>) {
        if (!points.current.has(e.pointerId))
            return;
        points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (points.current.size >= 2 && pinch.current) {
            const [a, b] = [...points.current.values()], p = pinch.current, rect = e.currentTarget.getBoundingClientRect();
            const zoom = Math.max(.2, Math.min(12, p.view.zoom * Math.hypot(a.x - b.x, a.y - b.y) / p.distance));
            const baseScale = scale / view.zoom * p.view.zoom, ratio = zoom / p.view.zoom;
            setView({ zoom, cx: p.view.cx + (p.x - rect.left - rect.width / 2) / baseScale - ((a.x + b.x) / 2 - rect.left - rect.width / 2) / (baseScale * ratio), cy: p.view.cy + (p.y - rect.top - rect.height / 2) / baseScale - ((a.y + b.y) / 2 - rect.top - rect.height / 2) / (baseScale * ratio) });
            return;
        }
        const g = gesture.current;
        if (!g)
            return;
        const dx = e.clientX - g.x, dy = e.clientY - g.y;
        if (!g.moved && Math.hypot(dx, dy) < (g.touch ? 8 : 2))
            return;
        g.moved = true;
        if (g.id) {
            queuedMove.current = { id: g.id, dx: dx / g.scale, dy: dy / g.scale, tolerance: 6 / g.scale };
            if (!animation.current)
                animation.current = requestAnimationFrame(() => {
                    animation.current = 0;
                    const p = queuedMove.current;
                    queuedMove.current = null;
                    if (p && gesture.current?.id === p.id)
                        live.current.onMove(p.id, p.dx, p.dy, p.tolerance);
                });
        }
        else
            setView({ ...g.view, cx: g.view.cx - dx / g.scale, cy: g.view.cy - dy / g.scale });
    }
    function up(e: React.PointerEvent<SVGSVGElement>, accept: boolean) {
        if (!points.current.has(e.pointerId))
            return;
        points.current.delete(e.pointerId);
        cancelMove();
        const g = gesture.current;
        gesture.current = null;
        if (g?.id) {
            if (accept && g.moved)
                props.onMove(g.id, (e.clientX - g.x) / g.scale, (e.clientY - g.y) / g.scale, 6 / g.scale);
            props.onEnd(accept && g.moved);
        }
        if (!accept && g?.moved && !g.id)
            setView(g.view);
        if (g?.seat && accept && !g.moved)
            props.onSeat?.(g.seat.table, g.seat.seat);
        if (points.current.size < 2)
            pinch.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const hit = (coarse || touch ? 44 : 40) / scale;
    const ruler = Math.pow(10, Math.floor(Math.log10(80 / scale)));
    const visibleGrid = grid * Math.max(1, Math.ceil(9 / (grid * scale)));
    return <div className="sp-stage-wrap" data-coarse={coarse || touch || undefined}>
    <div className="stu-toolbar" aria-label="Stage view">
      {props.toolbarStart}<span className="stu-sep"/>
      <IconBtn icon="M5 3v17l5-5 4 6 3-2-4-6 7-1Z" label="Pan view" pressed={pan} onClick={() => setPan(v => !v)}/>
      <IconBtn icon={SK.zoomOut} label="Zoom out" onClick={() => setView(v => ({ ...v, zoom: Math.max(.2, v.zoom / 1.3) }))}/>
      <IconBtn icon={SK.zoomIn} label="Zoom in" onClick={() => setView(v => ({ ...v, zoom: Math.min(12, v.zoom * 1.3) }))}/>
      <IconBtn icon={SK.fit} label="Fit" onClick={() => { setFrame(bounds); setView({ cx: bounds.x + bounds.w / 2, cy: bounds.y + bounds.h / 2, zoom: 1 }); }}/>
      <span className="stu-meta">{Math.round(view.zoom * 100)}%</span>{props.toolbarEnd}
    </div>
    <svg ref={svg} className="sp-stage" role="group" aria-label={props.label} tabIndex={0} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} onPointerDown={down} onPointerMove={move} onPointerUp={e => up(e, true)} onPointerCancel={e => up(e, false)} onLostPointerCapture={e => up(e, false)} onKeyDown={e => {
            if (e.target !== e.currentTarget || !canEdit || !selected || points.current.size)
                return;
            const delta = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
            if (!delta)
                return;
            e.preventDefault();
            e.stopPropagation();
            const amount = grid * (e.shiftKey ? 10 : 1);
            props.onNudge(selected, delta[0] * amount, delta[1] * amount);
        }} onKeyUp={e => {
            if (e.target === e.currentTarget && canEdit && selected && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
                e.stopPropagation();
        }}>
      <defs><pattern id={pattern} width={visibleGrid} height={visibleGrid} patternUnits="userSpaceOnUse"><path d={`M ${visibleGrid} 0 H 0 V ${visibleGrid}`} fill="none" stroke="var(--ws-hair)" strokeWidth={1 / scale}/></pattern></defs>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={`url(#${pattern})`}/>
      {props.children(hit, 1 / scale)}
      {props.unit && <g pointerEvents="none" aria-hidden="true"><path d={`M${box.x + 16 / scale} ${box.y + box.h - 22 / scale}v${6 / scale}h${ruler}v${-6 / scale}`} fill="none" stroke="var(--ws-muted)" strokeWidth={1 / scale}/><text x={box.x + 16 / scale} y={box.y + box.h - 30 / scale} fontSize={11 / scale}>{decimal(ruler)} {props.unit}</text></g>}
    </svg>
  </div>;
}
export function PlanNumber({ label, value, min = -500, max = 500, onChange }: {
    label: string;
    value: number;
    min?: number;
    max?: number;
    onChange: (n: number) => void;
}) {
    const id = useId(), [text, setText] = useState(String(Number(value.toFixed(3))));
    useEffect(() => setText(String(Number(value.toFixed(3)))), [value]);
    return <div className="mk-field"><label htmlFor={id}>{label}</label><input id={id} value={text} inputMode="decimal" maxLength={16} onChange={e => setText(e.target.value)} onKeyDown={e => {
            e.stopPropagation();
            if (e.key === "Enter") {
                const n = Number(text.replace(",", "."));
                if (text.trim() && Number.isFinite(n)) {
                    const next = Math.max(min, Math.min(max, n));
                    setText(String(next));
                    onChange(next);
                }
            }
            if (e.key === "Escape")
                setText(String(Number(value.toFixed(3))));
        }} onKeyUp={e => e.stopPropagation()} onBlur={() => {
            const n = Number(text.replace(",", "."));
            if (text.trim() && Number.isFinite(n)) {
                const next = Math.max(min, Math.min(max, n));
                setText(String(next));
                onChange(next);
            }
            else
                setText(String(Number(value.toFixed(3))));
        }}/></div>;
}

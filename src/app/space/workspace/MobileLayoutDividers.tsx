"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { setSizes, type LayoutNode } from "./tree.ts";
import { layoutRects, type Rect } from "./floats.ts";
import { navbarCoordinate } from "./navbar-motion.ts";
import { arm, disarm, leave, prepareZones } from "./resize-hover.ts";
import "./mobile-layout-resize.css";
export const MOBILE_PANEL_GAP = 4;
type Seam = {
    key: string;
    uid: string;
    index: number;
    row: boolean;
    box: Rect;
    available: number;
    total: number;
    before: number;
    after: number;
    minimum: number;
};
type Flight = {
    pointerId: number;
    origin: number;
    seam: Seam;
    base: LayoutNode;
    next: LayoutNode;
    handle: HTMLButtonElement;
    frame: number;
};
function dividers(layout: LayoutNode, width: number, height: number, live: boolean): Seam[] {
    const boxes = layoutRects(layout, width, height, MOBILE_PANEL_GAP), seams: Seam[] = [];
    function visit(node: LayoutNode): Rect | null {
        if (node.t === "w")
            return boxes.get(node.uid) || null;
        const children = node.kids.map(visit);
        if (!children.length || children.some(box => !box))
            return null;
        const rects = children as Rect[];
        const x = Math.min(...rects.map(box => box.x)), y = Math.min(...rects.map(box => box.y));
        const box = { x, y, w: Math.max(...rects.map(rect => rect.x + rect.w)) - x,
            h: Math.max(...rects.map(rect => rect.y + rect.h)) - y };
        const row = node.dir === "row", total = node.sizes.reduce((sum, value) => sum + value, 0);
        const available = (row ? box.w : box.h) - MOBILE_PANEL_GAP * (rects.length - 1);
        if (available <= 0 || total <= 0)
            return box;
        for (let index = 1; index < rects.length; index++) {
            const previous = rects[index - 1], next = rects[index];
            const centre = row ? (previous.x + previous.w + next.x) / 2 : (previous.y + previous.h + next.y) / 2;
            const before = node.sizes[index - 1], after = node.sizes[index];
            const minimum = Math.min(before, after, Math.max(total * (live ? .08 : .12), total * (live ? 48 : 20) / available));
            seams.push({ key: `${node.uid}:${index}`, uid: node.uid, index, row, available, total, before, after, minimum,
                box: row ? { x: centre, y: box.y + 6, w: 0, h: Math.max(0, box.h - 12) }
                    : { x: box.x + 6, y: centre, w: Math.max(0, box.w - 12), h: 0 } });
        }
        return box;
    }
    visit(layout);
    return seams;
}
function resized(base: LayoutNode, seam: Seam, delta: number): LayoutNode {
    const pair = seam.before + seam.after;
    const before = Math.max(seam.minimum, Math.min(pair - seam.minimum, seam.before + delta));
    if (Math.abs(before - seam.before) < .001)
        return base;
    return setSizes(base, seam.uid, seam.index, before, pair - before)!;
}
function equalized(node: LayoutNode, uid: string): LayoutNode {
    if (node.t === "w")
        return node;
    if (node.uid === uid) {
        const each = node.sizes.reduce((sum, size) => sum + size, 0) / node.kids.length;
        return node.sizes.every(size => Math.abs(size - each) < .001) ? node : { ...node, sizes: node.kids.map(() => each) };
    }
    const kids = node.kids.map(kid => equalized(kid, uid));
    return kids.every((kid, i) => kid === node.kids[i]) ? node : { ...node, kids };
}
export function MobileLayoutDividers({ layout, width, height, live = false, active = true, onPreview, onCommit }: {
    layout: LayoutNode;
    width: number;
    height: number;
    live?: boolean;
    active?: boolean;
    onPreview: (layout: LayoutNode | null) => void;
    onCommit: (layout: LayoutNode) => void;
}) {
    const flight = useRef<Flight | null>(null);
    const surface = useRef<HTMLDivElement | null>(null);
    const lifted = () => live && !!surface.current?.closest(".tw-area")?.querySelector("[data-mobile-pane][data-kb-lift]");
    const callbacks = useRef({ onPreview, onCommit });
    const [preview, setPreview] = useState<{
        base: LayoutNode;
        next: LayoutNode;
        seam: string;
    } | null>(null);
    useLayoutEffect(() => { callbacks.current = { onPreview, onCommit }; }, [onPreview, onCommit]);
    const cancel = useCallback(() => {
        const current = flight.current;
        if (!current)
            return;
        flight.current = null;
        cancelAnimationFrame(current.frame);
        document.body.classList.remove("tw-resizing");
        document.body.style.removeProperty("--tw-resize-cursor");
        setPreview(null);
        callbacks.current.onPreview(null);
        try {
            current.handle.releasePointerCapture(current.pointerId);
        }
        catch { }
    }, []);
    useLayoutEffect(() => {
        const node = surface.current, board = live ? node?.closest(".tw-area") : null;
        if (!node || !board)
            return;
        const sync = () => {
            const blocked = lifted();
            if (node.inert !== blocked)
                node.inert = blocked;
            if (blocked) {
                cancel();
                disarm();
            }
        };
        const observer = new MutationObserver(sync);
        observer.observe(board, { subtree: true, attributes: true, attributeFilter: ["data-kb-lift"] });
        sync();
        return () => { observer.disconnect(); node.inert = false; };
    }, [live, cancel]);
    useEffect(prepareZones, []);
    useLayoutEffect(() => { cancel(); }, [layout, width, height, active, cancel]);
    useEffect(() => {
        const escape = (event: KeyboardEvent) => {
            if (event.key === "Escape" && flight.current) {
                event.preventDefault();
                event.stopPropagation();
                cancel();
            }
        };
        const hidden = () => {
            if (document.hidden)
                cancel();
        };
        window.addEventListener("keydown", escape, true);
        window.addEventListener("blur", cancel);
        window.addEventListener("resize", cancel);
        document.addEventListener("visibilitychange", hidden);
        return () => {
            window.removeEventListener("keydown", escape, true);
            window.removeEventListener("blur", cancel);
            window.removeEventListener("resize", cancel);
            document.removeEventListener("visibilitychange", hidden);
            cancel();
            disarm();
        };
    }, [cancel]);
    function start(event: PointerEvent<HTMLButtonElement>, seam: Seam) {
        if (lifted() || flight.current || !event.isPrimary || event.button !== 0 || document.body.classList.contains("tw-resizing"))
            return;
        event.preventDefault();
        event.stopPropagation();
        disarm();
        const current: Flight = { pointerId: event.pointerId, origin: seam.row ? event.clientX : event.clientY,
            seam, base: layout, next: layout, handle: event.currentTarget, frame: 0 };
        flight.current = current;
        document.body.style.setProperty("--tw-resize-cursor", seam.row ? "col-resize" : "row-resize");
        document.body.classList.add("tw-resizing");
        setPreview({ base: layout, next: layout, seam: seam.key });
        callbacks.current.onPreview(layout);
        try {
            current.handle.setPointerCapture(event.pointerId);
        }
        catch {
            cancel();
        }
    }
    function sample(event: PointerEvent<HTMLButtonElement>, current: Flight) {
        const pixels = (current.seam.row ? event.clientX : event.clientY) - current.origin;
        current.next = resized(current.base, current.seam, pixels / current.seam.available * current.seam.total);
    }
    function move(event: PointerEvent<HTMLButtonElement>) {
        const current = flight.current;
        if (!current || event.pointerId !== current.pointerId)
            return;
        if (lifted()) {
            cancel();
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        sample(event, current);
        if (!current.frame)
            current.frame = requestAnimationFrame(() => {
                current.frame = 0;
                if (flight.current !== current)
                    return;
                setPreview({ base: current.base, next: current.next, seam: current.seam.key });
                callbacks.current.onPreview(current.next);
            });
    }
    function finish(event: PointerEvent<HTMLButtonElement>) {
        const current = flight.current;
        if (!current || event.pointerId !== current.pointerId)
            return;
        if (lifted()) {
            cancel();
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        sample(event, current);
        cancel();
        if (current.next !== current.base)
            callbacks.current.onCommit(current.next);
    }
    const shown = preview?.base === layout ? preview.next : layout;
    const seams = dividers(shown, width, height, live);
    const grown = live ? new Map(dividers(shown, width + 1, height + 1, live).map(seam => [seam.key, seam.box])) : null;
    const coordinate = (seam: Seam, key: keyof Rect, axis: "width" | "height") => {
        const next = grown?.get(seam.key);
        return navbarCoordinate(seam.box[key], next ? next[key] - seam.box[key] : 0, axis);
    };
    return <div ref={surface} className={`mlp-dividers${live ? " live" : ""}${preview ? " resizing" : ""}`}>
    {seams.map(seam => <button key={seam.key} type="button" role="separator" data-resize-zone="" data-cursor={seam.row ? "col-resize" : "row-resize"} className={`mlp-resize ${seam.row ? "columns" : "rows"}${preview?.seam === seam.key ? " active" : ""}`} aria-label={seam.row ? "Resize columns" : "Resize rows"} aria-orientation={seam.row ? "vertical" : "horizontal"} aria-valuemin={Math.round(seam.minimum / seam.total * 100)} aria-valuemax={Math.round((seam.before + seam.after - seam.minimum) / seam.total * 100)} aria-valuenow={Math.round(seam.before / seam.total * 100)} title={`Drag to resize ${seam.row ? "columns" : "rows"}. Arrow keys adjust; double-click for equal sizes.`} style={{ left: coordinate(seam, "x", "width"), top: coordinate(seam, "y", "height"), ...(seam.row ? { height: coordinate(seam, "h", "height") } : { width: coordinate(seam, "w", "width") }) }} onPointerDown={event => start(event, seam)} onPointerMove={event => {
                if (flight.current)
                    move(event);
                else
                    arm(event.currentTarget, seam.row ? "col-resize" : "row-resize", event);
            }} onPointerEnter={event => arm(event.currentTarget, seam.row ? "col-resize" : "row-resize", event)} onPointerLeave={event => leave(event.currentTarget)} onPointerUp={finish} onPointerCancel={event => {
                if (flight.current?.pointerId === event.pointerId) {
                    event.stopPropagation();
                    cancel();
                }
            }} onLostPointerCapture={event => {
                if (flight.current?.pointerId === event.pointerId)
                    cancel();
            }} onDoubleClick={event => {
                event.preventDefault();
                event.stopPropagation();
                if (lifted() || flight.current)
                    return;
                const next = equalized(layout, seam.uid);
                if (next !== layout)
                    onCommit(next);
            }} onKeyDown={event => {
                const direction = event.key === (seam.row ? "ArrowLeft" : "ArrowUp") ? -1
                    : event.key === (seam.row ? "ArrowRight" : "ArrowDown") ? 1 : 0;
                if (lifted() || !direction || flight.current)
                    return;
                event.preventDefault();
                event.stopPropagation();
                const next = resized(layout, seam, direction * seam.total * (event.shiftKey ? .1 : .02));
                if (next !== layout)
                    onCommit(next);
            }}/>)}
  </div>;
}

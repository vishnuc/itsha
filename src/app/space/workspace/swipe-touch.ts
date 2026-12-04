"use client";
import { useLayoutEffect, useRef, type RefObject } from "react";
const TAP_PX = 6, TAP_MS = 350;
const DECIDE_PX = 3;
type Held = {
    id: number;
    x: number;
    y: number;
    at: number;
    target: Element;
    sideways: boolean | null;
    far: number;
};
let touch: Held | null = null;
let heard: TouchEvent | null = null;
export function touchHeld(): boolean { return !!touch?.sideways; }
const ours = (e: TouchEvent) => !!touch && Array.from(e.changedTouches).some(t => t.identifier === touch!.id);
function move(e: TouchEvent) {
    const held = touch;
    if (!held)
        return;
    if (e.touches.length > 1) {
        touch = null;
        return;
    }
    const t = Array.from(e.touches).find(p => p.identifier === held.id);
    if (!t)
        return;
    const dx = t.clientX - held.x, dy = t.clientY - held.y;
    held.far = Math.max(held.far, Math.hypot(dx, dy));
    if (held.sideways === null) {
        if (!e.cancelable)
            held.sideways = false;
        else if (Math.hypot(dx, dy) >= DECIDE_PX)
            held.sideways = Math.abs(dx) > Math.abs(dy);
    }
    if (held.sideways && e.cancelable)
        e.preventDefault();
}
function end(e: TouchEvent) {
    if (!ours(e))
        return;
    const held = touch!;
    touch = null;
    if (!held.sideways || held.far >= TAP_PX || e.timeStamp - held.at >= TAP_MS || !e.cancelable)
        return;
    e.preventDefault();
    const p = e.changedTouches[0];
    held.target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true, view: window, detail: 1,
        clientX: p?.clientX ?? held.x, clientY: p?.clientY ?? held.y, screenX: p?.screenX ?? 0, screenY: p?.screenY ?? 0 }));
}
function cancel(e: TouchEvent) {
    if (ours(e))
        touch = null;
}
export function useSwipeSurfaces(root: RefObject<HTMLElement | null>, enabled: boolean, rows: string, allow: (target: Element, x: number) => boolean) {
    const allowed = useRef(allow);
    allowed.current = allow;
    const mounted = useRef<{
        root: HTMLElement;
        rows: string;
        dispose: () => void;
    } | null>(null);
    useLayoutEffect(() => {
        const element = enabled ? root.current : null;
        if (mounted.current?.root === element && mounted.current?.rows === rows)
            return;
        mounted.current?.dispose();
        mounted.current = null;
        if (!element)
            return;
        const start = (e: TouchEvent) => {
            if (e === heard)
                return;
            heard = e;
            const t = e.changedTouches[0], target = e.target instanceof Element ? e.target : null;
            touch = e.touches.length === 1 && t && target && allowed.current(target, t.clientX)
                ? { id: t.identifier, x: t.clientX, y: t.clientY, at: e.timeStamp, target, sideways: null, far: 0 } : null;
        };
        const surfaces = new Set<HTMLElement>();
        const add = (row: HTMLElement) => {
            if (surfaces.has(row))
                return;
            row.addEventListener("touchstart", start, { passive: true });
            row.addEventListener("touchmove", move, { passive: false });
            row.addEventListener("touchend", end, { passive: false });
            row.addEventListener("touchcancel", cancel, { passive: true });
            surfaces.add(row);
        };
        const drop = (row: HTMLElement) => {
            row.removeEventListener("touchstart", start);
            row.removeEventListener("touchmove", move);
            row.removeEventListener("touchend", end);
            row.removeEventListener("touchcancel", cancel);
            surfaces.delete(row);
        };
        const visit = (node: Node) => {
            if (!(node instanceof HTMLElement))
                return;
            if (node.matches(rows))
                add(node);
            node.querySelectorAll<HTMLElement>(rows).forEach(add);
        };
        visit(element);
        const observer = new MutationObserver(records => {
            let removed = false;
            for (const record of records) {
                record.addedNodes.forEach(visit);
                removed ||= record.removedNodes.length > 0;
            }
            if (removed)
                for (const row of surfaces)
                    if (!element.contains(row))
                        drop(row);
        });
        observer.observe(element, { childList: true, subtree: true });
        mounted.current = { root: element, rows, dispose: () => { observer.disconnect(); surfaces.forEach(drop); } };
    });
    useLayoutEffect(() => () => { mounted.current?.dispose(); mounted.current = null; }, []);
}

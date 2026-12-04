"use client";
import type { FloatView } from "../floating-widget.ts";
type Spot = {
    x: number;
    y: number;
};
const key = (id: string) => `itsha-float-${id}-open`;
const share = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : null;
export function readOpenSpot(id: string, view: FloatView): Spot | null {
    try {
        const saved = JSON.parse(localStorage.getItem(key(id)) ?? "null")?.[view];
        const x = share(saved?.x), y = share(saved?.y);
        return x === null || y === null ? null : { x, y };
    }
    catch {
        return null;
    }
}
export function forgetOpenSpot(id: string, view: FloatView) { writeOpenSpot(id, view, null); }
function writeOpenSpot(id: string, view: FloatView, spot: Spot | null) {
    try {
        const all = JSON.parse(localStorage.getItem(key(id)) ?? "null") ?? {};
        if (spot)
            all[view] = spot;
        else
            delete all[view];
        if (Object.keys(all).length)
            localStorage.setItem(key(id), JSON.stringify(all));
        else
            localStorage.removeItem(key(id));
    }
    catch { }
}
function roomOf(host: HTMLElement) {
    const shell = host.getBoundingClientRect();
    const bounds = (host.querySelector<HTMLElement>(":scope > .fw-bounds") ?? host).getBoundingClientRect();
    return { left: bounds.left - shell.left, top: bounds.top - shell.top, width: bounds.width, height: bounds.height };
}
export function placeAtOpenSpot(element: HTMLElement, host: HTMLElement, id: string, view: FloatView, docked: boolean): boolean {
    const spot = readOpenSpot(id, view);
    if (!spot)
        return false;
    const room = roomOf(host), width = element.offsetWidth, height = element.offsetHeight;
    if (!docked)
        element.style.left = `${Math.round(room.left + spot.x * Math.max(0, room.width - width))}px`;
    element.style.top = `${Math.round(room.top + spot.y * Math.max(0, room.height - height))}px`;
    element.style.removeProperty("--fwp-t");
    element.style.removeProperty("--fwp-b");
    element.dataset.side = "free";
    element.dataset.placed = "";
    return true;
}
const CONTROL = "button, a, input, textarea, select, label, summary, [contenteditable], [role=slider], [role=option], [role=listbox], [role=menu], [data-no-drag]";
const HEADER = ".fwh";
function scrolls(target: Element, view: HTMLElement) {
    for (let node: Element | null = target; node && node !== view; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1)
            return true;
    }
    return false;
}
export function bindOpenDrag(element: HTMLElement, host: HTMLElement, id: string, view: FloatView, docked: boolean, place: () => void) {
    let start: {
        x: number;
        y: number;
        left: number;
        top: number;
        pointer: number;
    } | null = null;
    let moving = false, dx = 0, dy = 0;
    const stop = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
    };
    const down = (event: PointerEvent) => {
        if (event.button !== 0 || !(event.target instanceof Element) || event.target.closest(CONTROL))
            return;
        const header = !!event.target.closest(HEADER);
        if (event.pointerType !== "mouse" && !header)
            return;
        if (!header && scrolls(event.target, element))
            return;
        const shell = host.getBoundingClientRect(), box = element.getBoundingClientRect();
        start = { x: event.clientX, y: event.clientY, left: box.left - shell.left, top: box.top - shell.top, pointer: event.pointerId };
        moving = false;
        dx = 0;
        dy = 0;
        if (event.pointerType === "mouse")
            event.preventDefault();
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", cancel);
    };
    const move = (event: PointerEvent) => {
        if (!start || event.pointerId !== start.pointer)
            return;
        dx = docked ? 0 : event.clientX - start.x;
        dy = event.clientY - start.y;
        if (!moving) {
            if (Math.hypot(event.clientX - start.x, dy) < 4)
                return;
            moving = true;
            element.dataset.dragging = "";
            element.style.willChange = "transform";
            try {
                element.setPointerCapture(event.pointerId);
            }
            catch { }
        }
        event.preventDefault();
        element.style.transform = `translate3d(${dx}px,${dy}px,0)`;
    };
    const finish = (commit: boolean) => {
        stop();
        const from = start;
        start = null;
        if (!moving || !from)
            return;
        moving = false;
        element.style.removeProperty("transform");
        element.style.removeProperty("will-change");
        delete element.dataset.dragging;
        if (commit) {
            const room = roomOf(host), width = element.offsetWidth, height = element.offsetHeight;
            const left = Math.max(room.left, Math.min(from.left + dx, room.left + room.width - width));
            const top = Math.max(room.top, Math.min(from.top + dy, room.top + room.height - height));
            const spare = (size: number, own: number) => Math.max(1, size - own);
            writeOpenSpot(id, view, { x: docked ? 0 : (left - room.left) / spare(room.width, width), y: (top - room.top) / spare(room.height, height) });
        }
        place();
    };
    const up = (event: PointerEvent) => {
        if (start && event.pointerId === start.pointer)
            finish(true);
    };
    const cancel = (event: PointerEvent) => {
        if (start && event.pointerId === start.pointer)
            finish(false);
    };
    const reset = (event: MouseEvent) => {
        if (!(event.target instanceof Element) || !event.target.closest(HEADER) || event.target.closest(CONTROL))
            return;
        if (!readOpenSpot(id, view))
            return;
        writeOpenSpot(id, view, null);
        element.style.removeProperty("top");
        delete element.dataset.side;
        place();
    };
    element.addEventListener("pointerdown", down);
    element.addEventListener("dblclick", reset);
    return () => {
        stop();
        element.removeEventListener("pointerdown", down);
        element.removeEventListener("dblclick", reset);
    };
}

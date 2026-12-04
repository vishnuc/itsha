"use client";
import { useEffect, useRef, type RefObject } from "react";
import { getActiveSpaceDragPoint, isSpaceDragSwitching, prepareTabDragSwitch, type SpaceDragPoint } from "./space-drag-hover.ts";
type DeckHoverOptions = {
    root: RefObject<HTMLElement | null>;
    activeId: string | null;
    ids: readonly string[];
    onSelect?: (id: string) => void;
    disabled?: boolean;
    attr?: string;
    scroller?: string;
    within?: string;
};
type Target = {
    id: string;
    element: HTMLElement;
};
const DWELL_MS = 600;
const ARROW_SLOP = 6;
const SLIDE_SLOP = 6;
const END_ZONE = 12;
function edgeAt(root: HTMLElement, scroller: HTMLElement, point: Pick<SpaceDragPoint, "x" | "y">): {
    direction: 1 | -1;
    arrow: boolean;
} | null {
    const canLeft = scroller.scrollLeft > 1, canRight = scroller.scrollLeft < scroller.scrollWidth - scroller.clientWidth - 1;
    const bar = root.getBoundingClientRect();
    if ((!canLeft && !canRight) || point.y < bar.top || point.y > bar.bottom)
        return null;
    let arrows = false;
    for (const arrow of root.querySelectorAll<HTMLElement>(".mt-arw")) {
        const box = arrow.getBoundingClientRect(), right = arrow.classList.contains("r");
        if (!box.width || !box.height)
            continue;
        arrows = true;
        const on = right ? point.x >= box.left && point.x <= box.right + ARROW_SLOP : point.x >= box.left - ARROW_SLOP && point.x <= box.right;
        if (on && (right ? canRight : canLeft))
            return { direction: right ? 1 : -1, arrow: true };
    }
    if (arrows)
        return null;
    const bounds = scroller.getBoundingClientRect();
    return canRight && point.x <= bounds.right && point.x >= bounds.right - END_ZONE ? { direction: 1, arrow: false }
        : canLeft && point.x >= bounds.left && point.x <= bounds.left + END_ZONE ? { direction: -1, arrow: false } : null;
}
function targetAt(root: HTMLElement, ids: readonly string[], point: Pick<SpaceDragPoint, "x" | "y">, attr = "data-deck-tab-id", within?: string): Target | null {
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0, top = viewport?.offsetTop ?? 0;
    if (point.x < left || point.y < top || point.x >= left + (viewport?.width ?? window.innerWidth) || point.y >= top + (viewport?.height ?? window.innerHeight))
        return null;
    for (const element of root.querySelectorAll<HTMLElement>(`[${attr}]`)) {
        const id = element.getAttribute(attr);
        if (!id || !ids.includes(id) || element.closest("[hidden],[inert],[aria-hidden=true]"))
            continue;
        const box = element.getBoundingClientRect();
        if (!box.width || !box.height || point.x < box.left || point.x > box.right || point.y < box.top || point.y > box.bottom)
            continue;
        let clipped = false;
        for (let parent: HTMLElement | null = element; parent; parent = parent.parentElement) {
            const style = getComputedStyle(parent), bounds = parent.getBoundingClientRect();
            if (style.visibility === "hidden" || style.display === "none" || style.opacity === "0"
                || (/auto|scroll|hidden|clip/.test(style.overflowX) && (point.x < bounds.left || point.x > bounds.right))
                || (/auto|scroll|hidden|clip/.test(style.overflowY) && (point.y < bounds.top || point.y > bounds.bottom))) {
                clipped = true;
                break;
            }
        }
        if (clipped)
            continue;
        if (within && document.elementsFromPoint(point.x, point.y).find(el => !el.closest(".tw-grip,.tw-movezone"))?.closest(within) !== root.closest(within))
            return null;
        return { id, element };
    }
    return null;
}
function boardDrag() {
    return Array.from(document.querySelectorAll<HTMLElement>(".tw-dragchip:not(.drag-ghost-chip),.tw-float.moving,.mt-deck-drag-preview,.workspace-drag-preview,.wt-reordering")).some(element => {
        const box = element.getBoundingClientRect(), style = getComputedStyle(element);
        return !!box.width && !!box.height && box.right > 0 && box.bottom > 0 && box.left < window.innerWidth && box.top < window.innerHeight
            && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
    });
}
export function useDeckDragHover(options: DeckHoverOptions) {
    const latest = useRef(options);
    latest.current = options;
    const enabled = !options.disabled && !!options.onSelect;
    useEffect(() => {
        if (!enabled)
            return;
        let frame = 0, hover: (Target & {
            since: number;
        }) | null = null, activatedId: string | null = null;
        let lastSeen: {
            x: number;
            y: number;
            id: string | null;
        } | null = null, slid: {
            id: string;
            x: number;
            y: number;
        } | null = null;
        const slidUnder = (id: string | null, point: Pick<SpaceDragPoint, "x" | "y">) => {
            if (id && lastSeen && id !== lastSeen.id && Math.abs(point.x - lastSeen.x) <= 2 && Math.abs(point.y - lastSeen.y) <= 2)
                slid = { id, x: point.x, y: point.y };
            lastSeen = { x: point.x, y: point.y, id };
            if (slid && (slid.id !== id || Math.hypot(point.x - slid.x, point.y - slid.y) > SLIDE_SLOP))
                slid = null;
            return !!slid;
        };
        let edge: {
            direction: number;
            since: number;
            rail: HTMLElement | null;
        } | null = null;
        const clear = () => {
            hover?.element.removeAttribute("data-deck-drag-hover");
            hover?.element.style.removeProperty("--deck-drag-hover-progress");
            hover = null;
        };
        const clearEdge = () => {
            edge?.rail?.removeAttribute("data-deck-drag-edge");
            edge?.rail?.style.removeProperty("--deck-drag-hover-progress");
            edge = null;
        };
        const schedule = () => {
            if (!frame)
                frame = requestAnimationFrame(tick);
        };
        const tick = () => {
            frame = 0;
            const state = latest.current, root = state.root.current, point = getActiveSpaceDragPoint();
            if (state.disabled || !state.onSelect || !root?.isConnected || !point) {
                clear();
                clearEdge();
                activatedId = null;
                return;
            }
            if (isSpaceDragSwitching() || boardDrag()) {
                clear();
                clearEdge();
                activatedId = null;
                schedule();
                return;
            }
            const scroller = root.querySelector<HTMLElement>(state.scroller ?? ".mt-scroll");
            const hit = scroller ? edgeAt(root, scroller, point) : null;
            if (scroller && hit) {
                clear();
                activatedId = null;
                const now = performance.now(), rail = hit.arrow ? scroller.closest<HTMLElement>(".mt-rail") : null;
                if (edge?.direction !== hit.direction || edge.rail !== rail) {
                    clearEdge();
                    edge = { direction: hit.direction, since: now, rail };
                }
                else if (now - edge.since >= DWELL_MS) {
                    scroller.scrollLeft += hit.direction * 88;
                    edge.since = now;
                }
                if (rail) {
                    rail.setAttribute("data-deck-drag-edge", hit.direction > 0 ? "right" : "left");
                    rail.style.setProperty("--deck-drag-hover-progress", `${(Math.min(1, (now - edge.since) / DWELL_MS) * 100).toFixed(1)}%`);
                }
                schedule();
                return;
            }
            clearEdge();
            const target = targetAt(root, state.ids, point, state.attr, state.within);
            const still = slidUnder(target?.id ?? null, point);
            if (!target || target.id === state.activeId || still) {
                clear();
                activatedId = null;
                schedule();
                return;
            }
            if (target.id === activatedId) {
                schedule();
                return;
            }
            if (hover?.id !== target.id || hover.element !== target.element) {
                clear();
                hover = { ...target, since: performance.now() };
                target.element.setAttribute("data-deck-drag-hover", "true");
            }
            const progress = Math.min(1, (performance.now() - hover.since) / DWELL_MS);
            hover.element.style.setProperty("--deck-drag-hover-progress", `${(progress * 100).toFixed(1)}%`);
            if (progress === 1) {
                activatedId = target.id;
                clear();
                if (prepareTabDragSwitch())
                    state.onSelect(target.id);
            }
            schedule();
        };
        const stop = () => {
            if (!frame && !hover && !edge && !activatedId && !lastSeen && !slid)
                return;
            cancelAnimationFrame(frame);
            frame = 0;
            activatedId = null;
            lastSeen = null;
            slid = null;
            clearEdge();
            clear();
        };
        const onPointerMove = () => {
            if (getActiveSpaceDragPoint())
                schedule();
        };
        const over = (event: DragEvent) => {
            const state = latest.current, root = state.root.current;
            if (state.disabled || !state.onSelect || !root || boardDrag()) {
                stop();
                return;
            }
            const target = targetAt(root, state.ids, { x: event.clientX, y: event.clientY }, state.attr, state.within);
            if (target && event.cancelable)
                event.preventDefault();
            schedule();
        };
        const key = (event: KeyboardEvent) => {
            if (event.key === "Escape")
                stop();
        };
        const leave = (event: DragEvent) => {
            if (!event.relatedTarget)
                stop();
        };
        window.addEventListener("pointermove", onPointerMove, true);
        window.addEventListener("pointerup", stop, true);
        window.addEventListener("pointercancel", stop, true);
        window.addEventListener("dragover", over, true);
        window.addEventListener("dragleave", leave, true);
        window.addEventListener("drop", stop, true);
        window.addEventListener("dragend", stop, true);
        window.addEventListener("keydown", key, true);
        window.addEventListener("blur", stop);
        if (getActiveSpaceDragPoint())
            schedule();
        return () => {
            stop();
            window.removeEventListener("pointermove", onPointerMove, true);
            window.removeEventListener("pointerup", stop, true);
            window.removeEventListener("pointercancel", stop, true);
            window.removeEventListener("dragover", over, true);
            window.removeEventListener("dragleave", leave, true);
            window.removeEventListener("drop", stop, true);
            window.removeEventListener("dragend", stop, true);
            window.removeEventListener("keydown", key, true);
            window.removeEventListener("blur", stop);
        };
    }, [enabled]);
}

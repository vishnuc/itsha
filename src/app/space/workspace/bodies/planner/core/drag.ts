"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
export type GridDragOptions<T> = {
    enabled: boolean;
    onMove: (item: T, targetDay: string) => void;
    getId: (item: T) => string;
    getLabel: (item: T) => string;
    getDay: (item: T) => string | null;
    onReorder?: (item: T, targetId: string, below: boolean) => void;
    getGroup?: (item: T) => string;
};
export type GridDragState = {
    draggingId: string | null;
    overDay: string | null;
    ghost: {
        label: string;
        x: number;
        y: number;
    } | null;
    overRow: {
        id: string;
        below: boolean;
    } | null;
};
const MOUSE_SLOP = 5;
const TOUCH_HOLD_MS = 280;
const TOUCH_SLOP = 8;
export function useGridDrag<T>(opts: GridDragOptions<T>) {
    const optsRef = useRef(opts);
    optsRef.current = opts;
    const [state, setState] = useState<GridDragState>({ draggingId: null, overDay: null, ghost: null, overRow: null });
    const suppressUntil = useRef(0);
    const cleanupRef = useRef<(() => void) | null>(null);
    const stop = useCallback(() => {
        cleanupRef.current?.();
        cleanupRef.current = null;
    }, []);
    useEffect(() => stop, [stop]);
    const consumeClick = useCallback(() => {
        if (performance.now() < suppressUntil.current) {
            suppressUntil.current = 0;
            return true;
        }
        return false;
    }, []);
    const startDrag = useCallback((e: ReactPointerEvent, item: T) => {
        if (!optsRef.current.enabled)
            return;
        if (e.pointerType === "mouse" && e.button !== 0)
            return;
        const hit = e.target as Element | null;
        if (hit?.closest("button[data-pc-nodrag]"))
            return;
        stop();
        const pointerId = e.pointerId;
        const startX = e.clientX;
        const startY = e.clientY;
        const isTouch = e.pointerType !== "mouse";
        const id = optsRef.current.getId(item);
        const label = optsRef.current.getLabel(item);
        const sourceDay = optsRef.current.getDay(item);
        const group = optsRef.current.getGroup?.(item) ?? "";
        let active = false;
        let currentDay: string | null = null;
        let currentRow: {
            id: string;
            below: boolean;
        } | null = null;
        let holdTimer: number | null = null;
        const findDay = (x: number, y: number): string | null => {
            const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-pc-day]");
            return el?.dataset.pcDay ?? null;
        };
        const findRow = (x: number, y: number): {
            id: string;
            below: boolean;
        } | null => {
            if (!optsRef.current.onReorder)
                return null;
            const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-pc-row]");
            const rowId = el?.dataset.pcRow;
            if (!el || !rowId || rowId === id || el.dataset.pcRowDay !== sourceDay || (el.dataset.pcRowGroup ?? "") !== group)
                return null;
            const r = el.getBoundingClientRect();
            return { id: rowId, below: y > r.top + r.height / 2 };
        };
        const track = (x: number, y: number) => {
            currentRow = findRow(x, y);
            currentDay = currentRow ? null : findDay(x, y);
            setState({ draggingId: id, overDay: currentDay, ghost: { label, x, y }, overRow: currentRow });
        };
        const activate = (x: number, y: number) => {
            active = true;
            track(x, y);
        };
        const finish = (commit: boolean) => {
            if (holdTimer !== null) {
                window.clearTimeout(holdTimer);
                holdTimer = null;
            }
            window.removeEventListener("pointermove", onMove, true);
            window.removeEventListener("pointerup", onUp, true);
            window.removeEventListener("pointercancel", onCancel, true);
            window.removeEventListener("keydown", onKey, true);
            cleanupRef.current = null;
            if (active) {
                suppressUntil.current = performance.now() + 260;
                const target = currentDay, row = currentRow;
                setState({ draggingId: null, overDay: null, ghost: null, overRow: null });
                if (commit && row)
                    optsRef.current.onReorder?.(item, row.id, row.below);
                else if (commit && target && target !== sourceDay)
                    optsRef.current.onMove(item, target);
            }
        };
        const onMove = (ev: PointerEvent) => {
            if (ev.pointerId !== pointerId)
                return;
            const dx = ev.clientX - startX;
            const dy = ev.clientY - startY;
            if (!active) {
                const dist = Math.hypot(dx, dy);
                if (isTouch) {
                    if (dist > TOUCH_SLOP)
                        finish(false);
                }
                else if (dist >= MOUSE_SLOP) {
                    ev.preventDefault();
                    activate(ev.clientX, ev.clientY);
                }
                return;
            }
            ev.preventDefault();
            track(ev.clientX, ev.clientY);
        };
        const onUp = (ev: PointerEvent) => {
            if (ev.pointerId !== pointerId)
                return;
            finish(true);
        };
        const onCancel = (ev: PointerEvent) => {
            if (ev.pointerId !== pointerId)
                return;
            finish(false);
        };
        const onKey = (ev: KeyboardEvent) => {
            if (ev.key === "Escape" && active) {
                ev.preventDefault();
                finish(false);
            }
        };
        if (isTouch) {
            holdTimer = window.setTimeout(() => {
                holdTimer = null;
                activate(startX, startY);
            }, TOUCH_HOLD_MS);
        }
        window.addEventListener("pointermove", onMove, true);
        window.addEventListener("pointerup", onUp, true);
        window.addEventListener("pointercancel", onCancel, true);
        window.addEventListener("keydown", onKey, true);
        cleanupRef.current = () => finish(false);
    }, [stop]);
    return { ...state, startDrag, consumeClick };
}

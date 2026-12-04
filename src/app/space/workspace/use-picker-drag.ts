"use client";
import { holdRing } from "./bodies/hold-ring.ts";
import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { Drag } from "./tree.ts";
export function usePickerDrag<Payload = Drag>(mobile: boolean, onBeginDrag: (e: ReactPointerEvent<HTMLElement>, payload: Payload) => void, gateOnly = false) {
    const cleanup = useRef<(() => void) | null>(null);
    useEffect(() => () => cleanup.current?.(), []);
    return useCallback((e: ReactPointerEvent<HTMLElement>, payload: Payload) => {
        cleanup.current?.();
        if (e.button !== 0 || (mobile && !e.currentTarget.closest('[data-demo-unavailable="true"]')))
            return;
        if (e.pointerType !== "touch") {
            if (!gateOnly) {
                onBeginDrag(e, payload);
                return;
            }
            const id = e.pointerId, x = e.clientX, y = e.clientY;
            const finish = () => {
                window.removeEventListener("pointermove", move, true);
                window.removeEventListener("pointerup", end, true);
                window.removeEventListener("pointercancel", end, true);
                cleanup.current = null;
            };
            const move = (event: PointerEvent) => {
                if (event.pointerId !== id || Math.hypot(event.clientX - x, event.clientY - y) <= 6)
                    return;
                finish();
                onBeginDrag(e, payload);
            };
            const end = (event: PointerEvent) => {
                if (event.pointerId === id)
                    finish();
            };
            cleanup.current = finish;
            window.addEventListener("pointermove", move, true);
            window.addEventListener("pointerup", end, true);
            window.addEventListener("pointercancel", end, true);
            return;
        }
        if (!e.isPrimary)
            return;
        const target = e.currentTarget, x = e.clientX, y = e.clientY, id = e.pointerId;
        const ring = holdRing(target, 350);
        let held = false;
        const finish = () => {
            ring.cancel();
            clearTimeout(timer);
            target.removeAttribute("data-drag-held");
            target.closest(".tw-picker-item")?.removeAttribute("data-picker-drag-held");
            window.removeEventListener("pointermove", move, true);
            window.removeEventListener("pointerup", end, true);
            window.removeEventListener("pointercancel", end, true);
            window.removeEventListener("pointerdown", another, true);
            target.removeEventListener("touchmove", touchMove);
            window.removeEventListener("touchmove", touchMove);
            cleanup.current = null;
        };
        const move = (event: PointerEvent) => {
            if (event.pointerId !== id)
                return;
            const distance = Math.hypot(event.clientX - x, event.clientY - y);
            if (!held && distance > 8)
                finish();
            else if (held && distance > 6)
                ring.lift();
        };
        const end = (event: PointerEvent) => {
            if (event.pointerId === id)
                finish();
        };
        const another = (event: PointerEvent) => {
            if (event.pointerId !== id)
                finish();
        };
        const touchMove = (event: TouchEvent) => {
            if (held && event.cancelable)
                event.preventDefault();
        };
        const timer = setTimeout(() => { held = true; target.setAttribute("data-drag-held", "true"); target.closest(".tw-picker-item")?.setAttribute("data-picker-drag-held", ""); onBeginDrag(e, payload); }, 350);
        cleanup.current = () => {
            ring.cancel();
            if (!held)
                finish();
        };
        window.addEventListener("pointermove", move, true);
        window.addEventListener("pointerup", end, true);
        window.addEventListener("pointercancel", end, true);
        window.addEventListener("pointerdown", another, true);
        target.addEventListener("touchmove", touchMove, { passive: false });
        window.addEventListener("touchmove", touchMove, { passive: false });
    }, [mobile, onBeginDrag, gateOnly]);
}

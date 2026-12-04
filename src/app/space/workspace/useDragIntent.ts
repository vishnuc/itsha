"use client";
import { holdRing } from "./bodies/hold-ring.ts";
import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
export function isDragControl(event: ReactPointerEvent<HTMLElement>) {
    const control = (event.target as Element | null)?.closest?.("button,a,input,select,textarea,summary,[role=button],[contenteditable=true],[data-no-drag]");
    return !!control && control !== event.currentTarget;
}
export function useDragIntent() {
    const cleanup = useRef<(() => void) | null>(null), pending = useRef(false), suppressUntil = useRef(0);
    const cancel = useCallback(() => cleanup.current?.(), []);
    useEffect(() => () => {
        if (pending.current)
            cancel();
    }, [cancel]);
    const press = useCallback((event: ReactPointerEvent<HTMLElement>, lift: () => void) => {
        if (event.defaultPrevented || event.button !== 0 || !event.isPrimary || isDragControl(event))
            return;
        cleanup.current?.();
        const target = event.currentTarget, id = event.pointerId, x = event.clientX, y = event.clientY, touch = event.pointerType === "touch";
        const ring = touch ? holdRing(target, 420) : null;
        let active = false, ended = false, timer: ReturnType<typeof setTimeout> | undefined;
        pending.current = true;
        const finish = () => {
            if (ended)
                return;
            ended = true;
            ring?.cancel();
            clearTimeout(timer);
            pending.current = false;
            if (active)
                suppressUntil.current = Date.now() + 500;
            window.removeEventListener("pointermove", move, true);
            window.removeEventListener("pointerup", end, true);
            window.removeEventListener("pointercancel", end, true);
            window.removeEventListener("pointerdown", another, true);
            window.removeEventListener("blur", finish);
            window.removeEventListener("keydown", key, true);
            document.removeEventListener("visibilitychange", hidden);
            target.removeEventListener("touchmove", block);
            window.removeEventListener("touchmove", block);
            window.removeEventListener("contextmenu", menu, true);
            cleanup.current = null;
        };
        const activate = () => {
            if (ended || active || !target.isConnected) {
                if (!target.isConnected)
                    finish();
                return;
            }
            active = true;
            ring?.lift();
            pending.current = false;
            suppressUntil.current = Infinity;
            if (touch)
                window.addEventListener("touchmove", block, { passive: false });
            try {
                lift();
            }
            catch (error) {
                finish();
                throw error;
            }
        };
        const move = (e: PointerEvent) => {
            if (e.pointerId !== id || ended)
                return;
            const distance = Math.hypot(e.clientX - x, e.clientY - y);
            if (!active && touch && distance > 8) {
                finish();
                return;
            }
            if (!active && !touch && distance >= 5)
                activate();
            if (active && e.cancelable)
                e.preventDefault();
        };
        const end = (e: PointerEvent) => {
            if (e.pointerId === id)
                finish();
        };
        const another = (e: PointerEvent) => {
            if (e.pointerId !== id)
                finish();
        };
        const block = (e: TouchEvent) => {
            if (active && e.cancelable)
                e.preventDefault();
        };
        const menu = (e: Event) => {
            if (active)
                e.preventDefault();
        };
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape")
                finish();
        };
        const hidden = () => {
            if (document.hidden)
                finish();
        };
        cleanup.current = finish;
        window.addEventListener("pointermove", move, { capture: true, passive: false });
        window.addEventListener("pointerup", end, true);
        window.addEventListener("pointercancel", end, true);
        window.addEventListener("pointerdown", another, true);
        window.addEventListener("blur", finish);
        window.addEventListener("keydown", key, true);
        document.addEventListener("visibilitychange", hidden);
        if (touch)
            target.addEventListener("touchmove", block, { passive: false });
        window.addEventListener("contextmenu", menu, true);
        if (touch)
            timer = setTimeout(activate, 420);
    }, []);
    const consumeClick = useCallback(() => Date.now() < suppressUntil.current, []);
    return { press, cancel, consumeClick };
}

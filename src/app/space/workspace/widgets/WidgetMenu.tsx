"use client";
import { useCallback, useEffect, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { FLOAT_DRAG_EVENT } from "../floating-widget.ts";
import { focusOnOpen, keepKeyboard } from "../phone-viewport.ts";
import { WIcon } from "../WIcon.tsx";
import { useAnchoredPop } from "./anchor.ts";
const HOLD_MS = 450, SLOP = 8;
export function useWidgetHold(frame: RefObject<HTMLDivElement | null>, open: () => void) {
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const start = useRef<{
        x: number;
        y: number;
    } | null>(null);
    const held = useRef(false);
    const cancel = useCallback(() => { clearTimeout(timer.current); timer.current = undefined; start.current = null; }, []);
    useEffect(() => {
        const element = frame.current;
        if (!element)
            return;
        element.addEventListener(FLOAT_DRAG_EVENT, cancel);
        return () => { element.removeEventListener(FLOAT_DRAG_EVENT, cancel); cancel(); };
    }, [frame, cancel]);
    const handlers = {
        onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
            keepKeyboard.onPointerDown(event);
            held.current = false;
            cancel();
            if (event.pointerType === "mouse" || event.button !== 0)
                return;
            start.current = { x: event.clientX, y: event.clientY };
            timer.current = setTimeout(() => { timer.current = undefined; held.current = true; open(); }, HOLD_MS);
        },
        onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
            const from = start.current;
            if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > SLOP)
                cancel();
        },
        onPointerUp: cancel,
        onPointerCancel: cancel,
        onContextMenu: (event: ReactMouseEvent<HTMLElement>) => { event.preventDefault(); cancel(); open(); },
    };
    const consumeHold = () => {
        if (!held.current)
            return false;
        held.current = false;
        return true;
    };
    return { handlers, consumeHold };
}
export type WidgetMenuItem = {
    label: string;
    icon: string;
    danger?: boolean;
    onSelect: () => void;
};
export function WidgetMenu({ label, items, anchor, host, onClose }: {
    label: string;
    items: WidgetMenuItem[];
    anchor: RefObject<HTMLElement | null>;
    host: HTMLElement;
    onClose: () => void;
}) {
    const menu = useRef<HTMLDivElement>(null);
    useAnchoredPop(menu, anchor, host, false);
    useEffect(() => {
        const press = (event: PointerEvent) => {
            const target = event.target as Node | null;
            if (target && (menu.current?.contains(target) || anchor.current?.contains(target)))
                return;
            onClose();
        };
        const key = (event: KeyboardEvent) => {
            if (event.key === "Escape")
                onClose();
        };
        document.addEventListener("pointerdown", press, true);
        document.addEventListener("keydown", key);
        return () => { document.removeEventListener("pointerdown", press, true); document.removeEventListener("keydown", key); };
    }, [anchor, onClose]);
    useEffect(() => { focusOnOpen(menu.current?.querySelector<HTMLButtonElement>("button")); }, []);
    return createPortal(<div ref={menu} className="fw-pop wmenu" role="menu" aria-label={label} onMouseDown={event => event.preventDefault()}>
    {items.map(item => <button key={item.label} type="button" role="menuitem" className={item.danger ? "wmenu-danger" : undefined} {...keepKeyboard} onClick={() => { onClose(); item.onSelect(); }}><WIcon d={item.icon}/><span>{item.label}</span></button>)}
  </div>, host);
}

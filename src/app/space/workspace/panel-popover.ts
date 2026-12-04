"use client";
import { useCallback, useEffect, useRef, useState } from "react";
export function boundPanelPopover(pop: HTMLElement, trigger: HTMLElement) {
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0, right = left + (viewport?.width ?? window.innerWidth);
    const box = trigger.closest<HTMLElement>("local_86c7f22ef507");
    const rect = box?.getBoundingClientRect();
    const bounds = rect && rect.width > 0 && rect.height > 0 ? rect : undefined;
    const min = Math.max(left + 8, bounds?.left ?? left + 8);
    const max = Math.min(right - 8, bounds?.right ?? right - 8);
    pop.style.boxSizing = 'border-box';
    pop.style.minWidth = '0';
    pop.style.maxWidth = `${Math.max(0, max - min)}px`;
    return { left: min, right: Math.max(min, max) };
}
export function hasNestedOverlay(root: HTMLElement | null) {
    if (CSS.supports("selector(select:open)") && document.querySelector("select:open"))
        return true;
    return [...document.querySelectorAll<HTMLElement>('[popover]:popover-open, dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"]')].some(el => el !== root && !el.contains(root) && !el.closest('[inert], [aria-hidden="true"]') && el.getClientRects().length > 0);
}
export function positionPanelPopover(pop: HTMLElement, trigger: HTMLElement, { align = "end", place = "below", gap = 6, minWidth, anchor }: {
    align?: "start" | "center" | "end";
    place?: "above" | "below";
    gap?: number;
    minWidth?: number;
    anchor?: DOMRect;
} = {}) {
    let minimum = minWidth;
    if (minimum === undefined) {
        if (pop.style.minWidth)
            pop.style.minWidth = "";
        minimum = parseFloat(getComputedStyle(pop).minWidth) || 0;
    }
    const viewport = window.visualViewport;
    const viewLeft = viewport?.offsetLeft ?? 0, viewRight = viewLeft + (viewport?.width ?? window.innerWidth);
    const top = (viewport?.offsetTop ?? 0) + 8;
    const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight) - 8;
    const container = trigger.closest<HTMLElement>("local_86c7f22ef507");
    const containerRect = container?.getBoundingClientRect();
    const containerBounds = containerRect && containerRect.width > 0 && containerRect.height > 0 ? containerRect : undefined;
    const minLeft = Math.max(viewLeft + 8, containerBounds?.left ?? viewLeft + 8);
    const maxRight = Math.max(minLeft, Math.min(viewRight - 8, containerBounds?.right ?? viewRight - 8));
    const rect = anchor ?? trigger.getBoundingClientRect();
    const style = pop.style;
    style.position = "fixed";
    style.inset = "auto";
    style.margin = "0";
    style.transform = "none";
    style.overflowY = "auto";
    style.overscrollBehavior = "contain";
    style.boxSizing = "border-box";
    style.maxHeight = `${Math.max(0, bottom - top)}px`;
    style.maxWidth = `${Math.max(0, maxRight - minLeft)}px`;
    style.minWidth = `${Math.min(minimum, maxRight - minLeft)}px`;
    const box = pop.getBoundingClientRect();
    const left = align === "start" ? rect.left : align === "center" ? rect.left + (rect.width - box.width) / 2 : rect.right - box.width;
    style.left = `${Math.max(minLeft, Math.min(left, maxRight - box.width))}px`;
    const below = rect.bottom + gap, above = rect.top - box.height - gap;
    const preferred = place === "above" ? above >= top ? above : below : below + box.height <= bottom ? below : above;
    style.top = `${Math.max(top, Math.min(preferred, bottom - box.height))}px`;
}
export function moveMenuFocus(menu: HTMLElement, event: Pick<KeyboardEvent, "key" | "preventDefault" | "stopPropagation">) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
        return;
    event.preventDefault();
    event.stopPropagation();
    const buttons = [...menu.querySelectorAll<HTMLButtonElement>('button:is([role="menuitem"],[role="menuitemradio"]):not(:disabled)')];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
        : at < 0 ? event.key === "ArrowUp" ? buttons.length - 1 : 0 : (at + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next]?.focus({ preventScroll: true });
}
export function usePanelMenu(align: "start" | "end" = "end") {
    const trigger = useRef<HTMLButtonElement>(null), popup = useRef<HTMLDivElement>(null);
    const pressedOpen = useRef(false);
    const [open, setOpen] = useState(false);
    const close = useCallback((restore = false) => {
        if (popup.current?.matches(":popover-open"))
            popup.current.hidePopover();
        setOpen(false);
        if (restore)
            trigger.current?.focus({ preventScroll: true });
    }, []);
    useEffect(() => {
        if (!open)
            return;
        const key = (event: KeyboardEvent) => {
            if (event.key !== "Escape" || hasNestedOverlay(popup.current))
                return;
            event.preventDefault();
            event.stopPropagation();
            close(true);
        };
        const dismiss = (event: Event) => {
            if (event.type === "scroll" && event.target instanceof Node && popup.current?.contains(event.target))
                return;
            close();
        };
        window.addEventListener("keydown", key, true);
        window.addEventListener("scroll", dismiss, true);
        window.addEventListener("resize", dismiss);
        window.visualViewport?.addEventListener("resize", dismiss);
        window.visualViewport?.addEventListener("scroll", dismiss);
        return () => {
            window.removeEventListener("keydown", key, true);
            window.removeEventListener("scroll", dismiss, true);
            window.removeEventListener("resize", dismiss);
            window.visualViewport?.removeEventListener("resize", dismiss);
            window.visualViewport?.removeEventListener("scroll", dismiss);
        };
    }, [open, close]);
    return { trigger, popup, open, close, pressedOpen,
        toggle: (detail: number) => {
            const pop = popup.current, button = trigger.current, wasOpen = pressedOpen.current;
            pressedOpen.current = false;
            if (!pop || !button)
                return;
            if (wasOpen || pop.matches(":popover-open")) {
                close();
                return;
            }
            (pop as unknown as {
                showPopover(options?: {
                    source?: HTMLElement;
                }): void;
            }).showPopover({ source: button });
            positionPanelPopover(pop, button, { align });
            pop.scrollTop = 0;
            setOpen(true);
            const checked = pop.querySelector<HTMLButtonElement>('button[aria-checked="true"]:not(:disabled)');
            checked?.scrollIntoView({ block: "nearest" });
            if (detail === 0)
                (checked ?? pop.querySelector<HTMLButtonElement>('button:not(:disabled)'))?.focus({ preventScroll: true });
        },
        onToggle: () => setOpen(!!popup.current?.matches(":popover-open")),
    };
}

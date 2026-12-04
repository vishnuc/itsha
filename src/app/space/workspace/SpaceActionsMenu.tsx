"use client";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { BACK_LAYER, useBack } from "./back-stack.ts";
import type { NavbarPosition } from "../../../lib/space-chrome-hint.ts";
const ACTION_ITEM = 'button:is([role="menuitem"],[role="menuitemradio"]):not(:disabled)';
const FOCUS_ITEM = `${ACTION_ITEM},select:not(:disabled)`;
function placeMenu(menu: HTMLElement, trigger: HTMLElement, navbarPosition?: NavbarPosition) {
    const viewport = window.visualViewport;
    const left = (viewport?.offsetLeft ?? 0) + 8, top = (viewport?.offsetTop ?? 0) + 8;
    const right = (viewport?.offsetLeft ?? 0) + (viewport?.width ?? window.innerWidth) - 8;
    const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight) - 8;
    const anchor = trigger.getBoundingClientRect();
    const rail = trigger.closest<HTMLElement>(".tw-workspace-navbar")?.getBoundingClientRect() ?? anchor;
    let side = navbarPosition;
    const vertical = side === "left" || side === "right";
    const availableRight = Math.max(0, right - rail.right - 6), availableLeft = Math.max(0, rail.left - left - 6);
    if (side === "left" && availableRight < 180 && availableLeft > availableRight)
        side = "right";
    else if (side === "right" && availableLeft < 180 && availableRight > availableLeft)
        side = "left";
    const maxWidth = vertical ? Math.min(right - left, side === "left" ? availableRight : availableLeft) : right - left;
    menu.style.maxWidth = `${Math.max(0, maxWidth)}px`;
    menu.style.maxHeight = `${Math.max(0, bottom - top)}px`;
    const box = menu.getBoundingClientRect();
    const x = vertical ? (side === "left" ? rail.right + 6 : rail.left - box.width - 6) : anchor.right - box.width;
    const below = anchor.bottom + 6, above = anchor.top - box.height - 6;
    const preferAbove = side === "bottom";
    const y = vertical ? anchor.top : preferAbove ? (above >= top ? above : below) : (below + box.height <= bottom ? below : above);
    menu.style.left = `${Math.max(left, Math.min(x, right - box.width))}px`;
    menu.style.top = `${Math.max(top, Math.min(y, bottom - box.height))}px`;
}
export function SpaceActionsMenu({ name, disabled, tabbed, navbarPosition, triggerClassName, onOpen, children }: {
    name: string;
    disabled?: boolean;
    tabbed: boolean;
    navbarPosition?: NavbarPosition;
    triggerClassName?: string;
    onOpen?: (trigger: HTMLButtonElement) => void;
    children: ReactNode;
}) {
    const id = useId(), trigger = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
    const [built, setBuilt] = useState(false), [open, setOpen] = useState(false), wasOpen = useRef(false);
    const close = (restore = false) => {
        if (menu.current?.matches(":popover-open"))
            menu.current.hidePopover();
        if (restore)
            trigger.current?.focus({ preventScroll: true });
    };
    useBack(tabbed && open, () => close(true), BACK_LAYER.shell + 2);
    useEffect(() => {
        if (!open)
            return;
        const dismiss = (event: Event) => {
            if (event.type === "scroll" && event.target instanceof Node && menu.current?.contains(event.target))
                return;
            if (menu.current?.matches(":popover-open"))
                menu.current.hidePopover();
        };
        window.addEventListener("resize", dismiss);
        window.addEventListener("scroll", dismiss, true);
        window.visualViewport?.addEventListener("resize", dismiss);
        return () => {
            window.removeEventListener("resize", dismiss);
            window.removeEventListener("scroll", dismiss, true);
            window.visualViewport?.removeEventListener("resize", dismiss);
        };
    }, [open]);
    useEffect(() => {
        if (disabled && menu.current?.matches(":popover-open"))
            menu.current.hidePopover();
    }, [disabled]);
    const show = useCallback((last = false) => {
        if (!menu.current)
            flushSync(() => setBuilt(true));
        const popup = menu.current, button = trigger.current;
        if (!popup || !button)
            return;
        onOpen?.(button);
        if (!popup.matches(":popover-open"))
            popup.showPopover();
        placeMenu(popup, button, navbarPosition);
        const items = popup.querySelectorAll<HTMLElement>(FOCUS_ITEM);
        items[last ? items.length - 1 : 0]?.focus({ preventScroll: true });
    }, [onOpen, navbarPosition]);
    useEffect(() => {
        const tab = trigger.current?.closest<HTMLElement>(".workspace-space-tab,.mt-deck-tab");
        if (!tab || disabled)
            return;
        const context = (event: MouseEvent) => { event.preventDefault(); event.stopPropagation(); show(); };
        tab.addEventListener("contextmenu", context);
        return () => tab.removeEventListener("contextmenu", context);
    }, [disabled, show]);
    useEffect(() => {
        if (menu.current?.matches(":popover-open"))
            menu.current.hidePopover();
    }, [navbarPosition]);
    const keys = (event: KeyboardEvent<HTMLDivElement>) => {
        event.stopPropagation();
        if (event.target instanceof HTMLSelectElement && event.key !== "Tab")
            return;
        if (event.key === "Escape") {
            event.preventDefault();
            close(true);
            return;
        }
        if (!["Tab", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
            return;
        const items = [...event.currentTarget.querySelectorAll<HTMLElement>(FOCUS_ITEM)];
        const index = items.indexOf(document.activeElement as HTMLElement);
        if (event.key === "Tab") {
            const next = items[index + (event.shiftKey ? -1 : 1)];
            if (next) {
                event.preventDefault();
                next.focus({ preventScroll: true });
            }
            else
                close(true);
            return;
        }
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items[next]?.focus({ preventScroll: true });
    };
    return <>
    <button ref={trigger} type="button" className={`sl-icon sl-space-more${triggerClassName ? ` ${triggerClassName}` : ""}`} disabled={disabled} aria-label={`More actions for ${name}`} title="More actions" aria-haspopup="menu" aria-expanded={open} aria-controls={built ? id : undefined} onPointerDown={() => { wasOpen.current = !!menu.current?.matches(":popover-open"); }} onKeyDown={event => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                show(event.key === "ArrowUp");
            }
        }} onClick={event => {
            const dismiss = (event.detail !== 0 && wasOpen.current) || menu.current?.matches(":popover-open");
            wasOpen.current = false;
            if (dismiss)
                close(true);
            else
                show();
        }}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg>
    </button>
    {built && <div ref={menu} id={id} popover="auto" role="menu" aria-label={`Actions for ${name}`} className="sl-space-actions-pop" onToggle={event => setOpen(event.newState === "open")} onKeyDown={keys} onClickCapture={event => {
                if ((event.target as Element).closest(ACTION_ITEM))
                    close(true);
            }}>
      {children}
    </div>}
  </>;
}

"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { WIcon } from "./WIcon.tsx";
const openDismissers = new Set<() => void>();
let resizeAttached = false;
const onWindowResize = () => {
    for (const fn of [...openDismissers])
        fn();
};
function trackOpenTip(dismiss: () => void) {
    openDismissers.add(dismiss);
    if (!resizeAttached && typeof window !== "undefined") {
        resizeAttached = true;
        window.addEventListener("resize", onWindowResize);
    }
    return () => {
        openDismissers.delete(dismiss);
        if (!openDismissers.size && resizeAttached && typeof window !== "undefined") {
            resizeAttached = false;
            window.removeEventListener("resize", onWindowResize);
        }
    };
}
export function InfoTip({ label, children, ariaLabel, buttonClassName = "workspace-info-button", popClassName, hover = true, icon }: {
    label: string;
    children: ReactNode | (() => ReactNode);
    ariaLabel?: string;
    buttonClassName?: string;
    popClassName?: string;
    hover?: boolean;
    icon?: ReactNode;
}) {
    const lazyContent = typeof children === "function";
    const [mounted, setMounted] = useState(!lazyContent);
    const id = useId(), pop = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null), pinned = useRef(false), wasPinned = useRef(false), untrack = useRef<(() => void) | null>(null);
    useEffect(() => () => { untrack.current?.(); untrack.current = null; }, []);
    const show = () => {
        if (!pop.current && lazyContent)
            flushSync(() => setMounted(true));
        const el = pop.current, anchor = button.current;
        if (!el || !anchor)
            return;
        if (!el.matches(":popover-open"))
            (el as unknown as {
                showPopover(o?: {
                    source?: HTMLElement;
                }): void;
            }).showPopover({ source: anchor });
        const viewport = window.visualViewport, top = viewport?.offsetTop ?? 0;
        const viewLeft = viewport?.offsetLeft ?? 0, viewRight = viewLeft + (viewport?.width ?? innerWidth);
        let bottom = top + (viewport?.height ?? innerHeight);
        const b = anchor.getBoundingClientRect();
        const bar = document.querySelector<HTMLElement>(".tw-mobile nav.mt")?.getBoundingClientRect();
        if (bar && bar.height > 0 && b.bottom <= bar.top)
            bottom = Math.min(bottom, bar.top);
        const box = anchor.closest<HTMLElement>("local_86c7f22ef507")?.getBoundingClientRect();
        const containerBounds = box && box.width > 0 && box.height > 0 ? box : undefined;
        const minLeft = Math.max(viewLeft + 8, containerBounds?.left ?? viewLeft + 8);
        const maxRight = Math.max(minLeft, Math.min(viewRight - 8, containerBounds?.right ?? viewRight - 8));
        const widgetBar = anchor.closest<HTMLElement>(".fw-pop")?.getBoundingClientRect();
        const s = el.style;
        s.maxHeight = `${Math.max(0, bottom - top - 16)}px`;
        s.overflowY = "auto";
        s.boxSizing = "border-box";
        s.minWidth = "0";
        s.maxWidth = `${Math.max(0, maxRight - minLeft)}px`;
        const r = el.getBoundingClientRect();
        s.left = `${Math.max(minLeft, Math.min(b.left + b.width / 2 - r.width / 2, maxRight - r.width))}px`;
        const above = widgetBar && widgetBar.top - r.height - 8 >= top + 8 ? widgetBar.top - r.height - 8 : Math.max(top + 8, b.top - r.height - 8);
        s.top = `${b.bottom + 8 + r.height <= bottom - 8 ? b.bottom + 8 : above}px`;
    };
    const hide = () => {
        if (!pinned.current)
            pop.current?.hidePopover();
    };
    return <span className="workspace-info">
    <button ref={button} type="button" className={buttonClassName} aria-label={ariaLabel ?? `About ${label.toLowerCase()}`} aria-describedby={mounted ? id : undefined} aria-expanded={hover ? undefined : false} onPointerEnter={hover ? e => {
            if (e.pointerType !== "touch")
                show();
        } : undefined} onPointerLeave={hover ? hide : undefined} onFocus={hover ? show : undefined} onBlur={hover ? hide : undefined} onPointerDown={() => { wasPinned.current = pinned.current && !!pop.current?.matches(":popover-open"); }} onClick={() => {
            const close = pinned.current || wasPinned.current;
            wasPinned.current = false;
            if (close) {
                pinned.current = false;
                pop.current?.hidePopover();
            }
            else {
                pinned.current = true;
                show();
            }
        }}>
      {icon ?? <WIcon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5M12 8h.01"/>}
    </button>
    {mounted && <div id={id} ref={pop} popover="auto" role="tooltip" className={`workspace-info-pop${popClassName ? ` ${popClassName}` : ""}`} onToggle={e => {
                const open = e.newState === "open";
                if (open) {
                    untrack.current ??= trackOpenTip(() => {
                        const el = pop.current;
                        if (el?.matches(":popover-open")) {
                            pinned.current = false;
                            el.hidePopover();
                        }
                    });
                }
                else {
                    pinned.current = false;
                    untrack.current?.();
                    untrack.current = null;
                }
                if (!hover)
                    button.current?.setAttribute("aria-expanded", String(open));
            }}>{typeof children === "function" ? children() : children}</div>}
  </span>;
}

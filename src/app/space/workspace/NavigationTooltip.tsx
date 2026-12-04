"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SPACE_DRAG_REFUSED_EVENT, type SpaceDragRefusal } from "./space-drag-hover.ts";
import { NAVBAR_MOTION_START, afterBoardMotion, navbarMotionRoot } from "./board-motion.ts";
type Hint = {
    text: string;
    control: HTMLElement;
};
export function NavigationTooltip() {
    const root = useRef<HTMLDivElement>(null);
    const pointer = useRef<{
        x: number;
        y: number;
    } | null>(null);
    const reposition = useRef<(() => void) | null>(null);
    const [hint, setHint] = useState<Hint | null>(null);
    useEffect(() => {
        const shell = root.current?.closest(".tw");
        const navRoot = navbarMotionRoot(shell ?? null);
        let active: HTMLElement | null = null;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let cancelDeferred = () => { };
        let pinned = false;
        let moveRaf = 0;
        let trackingMove = false;
        const stopMove = () => {
            if (moveRaf) {
                cancelAnimationFrame(moveRaf);
                moveRaf = 0;
            }
            if (trackingMove) {
                trackingMove = false;
                document.removeEventListener("pointermove", move);
            }
        };
        const hide = () => {
            if (pinned)
                return;
            clearTimeout(timer);
            cancelDeferred();
            stopMove();
            active = null;
            setHint(null);
        };
        const refused = (e: Event) => {
            const detail = (e as CustomEvent<SpaceDragRefusal>).detail;
            clearTimeout(timer);
            cancelDeferred();
            stopMove();
            pinned = !!detail;
            active = detail?.control ?? null;
            setHint(detail && detail.control.isConnected ? { text: detail.text, control: detail.control } : null);
        };
        const target = (node: EventTarget | null) => node instanceof Element ? node.closest<HTMLElement>("[data-nav-tooltip]") : null;
        const move = (e: PointerEvent) => {
            if (e.pointerType === "touch" || active?.dataset.navTooltipKind !== "picker-title" || !active.contains(e.target as Node))
                return;
            pointer.current = { x: e.clientX, y: e.clientY };
            if (!moveRaf)
                moveRaf = requestAnimationFrame(() => { moveRaf = 0; reposition.current?.(); });
        };
        const show = (control: HTMLElement, immediate = false) => {
            if (active === control)
                return;
            hide();
            active = control;
            if (control.dataset.navTooltipKind === "picker-title" && !trackingMove) {
                trackingMove = true;
                document.addEventListener("pointermove", move, { passive: true });
            }
            const reveal = () => {
                cancelDeferred = afterBoardMotion(navRoot, () => {
                    const text = control.dataset.navTooltip;
                    if (active !== control || !text || !control.isConnected || control.closest("[inert]"))
                        return;
                    setHint({ text, control });
                }, 4);
            };
            if (immediate)
                reveal();
            else
                timer = setTimeout(reveal, 400);
        };
        const over = (e: PointerEvent) => {
            if (e.pointerType === "touch" || pinned)
                return;
            const control = target(e.target);
            if (control?.dataset.navTooltipKind === "picker-title")
                pointer.current = { x: e.clientX, y: e.clientY };
            if (control && shell?.contains(control))
                show(control);
            else
                hide();
        };
        const out = (e: PointerEvent) => {
            if (active && !active.contains(e.relatedTarget as Node | null))
                hide();
        };
        const focus = (e: FocusEvent) => {
            if (pinned)
                return;
            const control = target(e.target);
            if (control && shell?.contains(control) && control.matches(":focus-visible")) {
                pointer.current = null;
                show(control, true);
            }
        };
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape")
                hide();
        };
        window.addEventListener(SPACE_DRAG_REFUSED_EVENT, refused);
        navRoot?.addEventListener(NAVBAR_MOTION_START, hide);
        document.addEventListener("pointerover", over);
        document.addEventListener("pointerout", out);
        document.addEventListener("pointerdown", hide, true);
        document.addEventListener("focusin", focus);
        document.addEventListener("focusout", hide);
        document.addEventListener("keydown", key, true);
        window.addEventListener("resize", hide);
        window.addEventListener("scroll", hide, true);
        return () => {
            pinned = false;
            hide();
            stopMove();
            window.removeEventListener(SPACE_DRAG_REFUSED_EVENT, refused);
            navRoot?.removeEventListener(NAVBAR_MOTION_START, hide);
            document.removeEventListener("pointerover", over);
            document.removeEventListener("pointerout", out);
            document.removeEventListener("pointerdown", hide, true);
            document.removeEventListener("focusin", focus);
            document.removeEventListener("focusout", hide);
            document.removeEventListener("keydown", key, true);
            window.removeEventListener("resize", hide);
            window.removeEventListener("scroll", hide, true);
        };
    }, []);
    useLayoutEffect(() => {
        const tooltip = root.current;
        if (!hint || !tooltip)
            return;
        const { control } = hint;
        const shell = tooltip.closest(".tw");
        const place = () => {
            if (!control.isConnected) {
                tooltip.style.visibility = "hidden";
                return;
            }
            const viewport = window.visualViewport;
            const viewLeft = viewport?.offsetLeft ?? 0;
            const viewTop = viewport?.offsetTop ?? 0;
            const viewWidth = viewport?.width ?? window.innerWidth;
            const viewHeight = viewport?.height ?? window.innerHeight;
            const padding = 12, gap = 10;
            tooltip.style.maxWidth = `${Math.max(0, Math.min(230, viewWidth - padding * 2))}px`;
            const { width, height } = tooltip.getBoundingClientRect();
            const box = control.getBoundingClientRect();
            const navbar = control.closest(".tw-workspace-navbar,.workspace-navbar-reveal");
            const position = navbar ? shell?.getAttribute("data-navbar-position") : null;
            const bottomBar = !!control.closest(".mt, .tw-pfoot") || position === "bottom";
            const rightRail = position === "right" || !!control.closest('.tw[data-nav-side="right"]:not(.tw-mobile) .tw-navigation, .tw[data-nav-side="right"] .tw-navigation-reveal');
            const pickerTitle = control.dataset.navTooltipKind === "picker-title";
            const horizontal = bottomBar || position === "top" || pickerTitle;
            const point = pickerTitle ? pointer.current : null;
            const left = point ? (point.x + gap + width <= viewLeft + viewWidth - padding ? point.x + gap : point.x - gap - width)
                : horizontal ? box.left + (box.width - width) / 2 : rightRail ? box.left - width - gap : box.right + gap;
            const top = point ? (point.y + gap + height <= viewTop + viewHeight - padding ? point.y + gap : point.y - gap - height)
                : pickerTitle ? (box.bottom + gap + height <= viewTop + viewHeight - padding ? box.bottom + gap : box.top - height - gap)
                    : bottomBar ? box.top - height - gap : position === "top" ? box.bottom + gap : box.top + (box.height - height) / 2;
            tooltip.style.left = `${Math.max(viewLeft + padding, Math.min(left, viewLeft + viewWidth - width - padding))}px`;
            tooltip.style.top = `${Math.max(viewTop + padding, Math.min(top, viewTop + viewHeight - height - padding))}px`;
            tooltip.style.visibility = "visible";
        };
        reposition.current = place;
        place();
        const resize = new ResizeObserver(place);
        resize.observe(tooltip);
        resize.observe(control);
        const position = new MutationObserver(place);
        if (shell)
            position.observe(shell, { attributes: true, attributeFilter: ["data-navbar-position", "data-nav-side"] });
        return () => { reposition.current = null; resize.disconnect(); position.disconnect(); };
    }, [hint]);
    return <div ref={root} className={`tw-navigation-tooltip${hint?.control.dataset.navTooltipKind === "picker-title" ? " tw-picker-title-tooltip" : ""}`} role="tooltip" hidden={!hint} style={hint ? { left: 0, top: 0, visibility: "hidden", transform: "none" } : undefined}>{hint?.text}</div>;
}

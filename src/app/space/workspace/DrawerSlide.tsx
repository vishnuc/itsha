"use client";
import { observePresentation, PresentationSession } from "./presentation.tsx";
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
type DrawerKind = "menu" | "local_31e06f7d89fe" | "picker" | "panel" | "sharing";
type Props = {
    open: boolean;
    side: "left" | "right";
    kind: DrawerKind;
    identity?: string;
    instant?: boolean;
    bounded?: boolean;
    retainOnClose?: boolean;
    children: ReactNode | ((present: boolean) => ReactNode);
};
const DURATION = 230;
const EASING = "cubic-bezier(.22,1,.36,1)";
let handoff: {
    side: Props["side"];
    kind: DrawerKind;
    identity?: string;
    started: number;
    at: number;
} | null = null;
export function prewarmDrawer(kind: DrawerKind, active: boolean) {
    if (typeof document === "undefined")
        return;
    const frame = document.querySelector<HTMLElement>(`.workspace-drawer-frame[data-drawer-kind="${kind}"]`);
    if (!frame || frame.dataset.open === "true")
        return;
    if (active)
        frame.dataset.prewarm = "true";
    else
        delete frame.dataset.prewarm;
}
export function DrawerSlide({ open, side, kind, identity, instant = false, bounded = false, retainOnClose = false, children }: Props) {
    const root = useRef<HTMLDivElement>(null);
    const [present, setPresent] = useState(open);
    if (open && !present)
        setPresent(true);
    const phase = useRef({ open, side, kind, identity });
    const animations = useRef(new Map<HTMLElement, Animation>());
    const retained = useRef<ReactNode>(null);
    const clock = useRef(0);
    const shown = open || present;
    const content = useMemo(() => typeof children === "function" ? children(shown) : children, [children, shown]);
    const effectiveSide = open ? side : phase.current.side;
    const effectiveKind = open ? kind : phase.current.kind;
    const effectiveIdentity = open ? identity : phase.current.identity;
    const rendered = retainOnClose && !open && present ? retained.current : content;
    useLayoutEffect(() => {
        if (open && retainOnClose)
            retained.current = content;
        else if (!present)
            retained.current = null;
    }, [content, open, present, retainOnClose]);
    useLayoutEffect(() => {
        const frame = root.current;
        if (!frame)
            return;
        const previous = phase.current;
        const first = frame.querySelector<HTMLElement>(":scope > .ms:not(.menu-appearance), :scope > .tw-picker");
        const reversing = previous.open !== open && previous.side === effectiveSide && previous.identity === effectiveIdentity;
        const interrupted = reversing && first && animations.current.has(first) ? getComputedStyle(first).transform : null;
        animations.current.forEach(animation => animation.cancel());
        animations.current.clear();
        phase.current = { open, side: effectiveSide, kind: effectiveKind, identity: effectiveIdentity };
        delete frame.dataset.prewarm;
        const wasPreparing = frame.hasAttribute("data-preparing");
        if (open)
            frame.dataset.preparing = "";
        else {
            delete frame.dataset.preparing;
            if (wasPreparing && !clock.current) {
                setPresent(false);
                return;
            }
        }
        if (!open && !shown)
            return;
        let cancelled = false, finished = false, fallbackDone = 0;
        let stopPreparing: (() => void) | undefined;
        let replacement: MutationObserver | undefined;
        const finish = () => {
            if (cancelled || finished)
                return;
            finished = true;
            document.removeEventListener("visibilitychange", onHidden);
            replacement?.disconnect();
            window.clearTimeout(fallbackDone);
            delete frame.dataset.sliding;
            animations.current.forEach(animation => animation.cancel());
            animations.current.clear();
            if (!open)
                setPresent(false);
            frame.dispatchEvent(new Event("itsha-drawer-settled", { bubbles: true }));
        };
        const onHidden = () => {
            if (document.hidden && frame.hasAttribute("data-sliding"))
                finish();
        };
        document.addEventListener("visibilitychange", onHidden);
        const start = () => {
            if (cancelled || finished)
                return;
            delete frame.dataset.preparing;
            frame.dispatchEvent(new Event("itsha-presented"));
            if (instant || document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                finish();
                return;
            }
            const inherited = open && handoff?.side === effectiveSide && handoff.kind === effectiveKind && (handoff.identity === undefined || handoff.identity === effectiveIdentity) && performance.now() - handoff.at < 100 ? handoff.started : null;
            handoff = null;
            let started = inherited ?? performance.now();
            clock.current = started;
            if (inherited !== null && performance.now() - started >= DURATION) {
                finish();
                return;
            }
            frame.dataset.sliding = "true";
            const seen = new Set<HTMLElement>();
            const offset = effectiveSide === "left" ? "-100%" : "100%";
            const attach = () => {
                const sheet = frame.querySelector<HTMLElement>(":scope > .ms:not(.menu-appearance), :scope > .tw-picker");
                const elapsed = performance.now() - started;
                if (!sheet || seen.has(sheet) || (seen.size > 0 && elapsed >= DURATION))
                    return;
                const initial = inherited === null && seen.size === 0;
                seen.add(sheet);
                const from = interrupted ? interrupted : open ? `translateX(${offset})` : "translateX(0)";
                const to = open ? "translateX(0)" : `translateX(${offset})`;
                const animation = sheet.animate([{ transform: from }, { transform: to }], {
                    duration: DURATION, easing: EASING, fill: "both",
                });
                if (!initial)
                    animation.currentTime = elapsed;
                else
                    void animation.ready.then(() => {
                        if (!cancelled) {
                            started = performance.now();
                            clock.current = started;
                        }
                    }, () => { });
                void animation.finished.then(finish, () => { });
                animations.current.set(sheet, animation);
            };
            attach();
            replacement = new MutationObserver(attach);
            replacement.observe(frame, { childList: true });
            fallbackDone = window.setTimeout(finish, DURATION + 120);
        };
        if (open) {
            clock.current = 0;
            stopPreparing = observePresentation(frame, () => !!frame.querySelector(":scope > .ms:not(.menu-appearance), :scope > .tw-picker"), start, false);
        }
        else
            start();
        return () => {
            cancelled = true;
            document.removeEventListener("visibilitychange", onHidden);
            stopPreparing?.();
            if (frame.hasAttribute("data-preparing"))
                frame.dispatchEvent(new Event("itsha-presentation-cancelled"));
            replacement?.disconnect();
            window.clearTimeout(fallbackDone);
            delete frame.dataset.sliding;
        };
    }, [open, effectiveSide, effectiveKind, effectiveIdentity, instant]);
    useLayoutEffect(() => () => {
        if (phase.current.open && clock.current)
            handoff = { side: phase.current.side, kind: phase.current.kind, identity: phase.current.identity, started: clock.current, at: performance.now() };
        animations.current.forEach(animation => animation.cancel());
        animations.current.clear();
    }, []);
    return <div ref={root} className="workspace-drawer-frame" data-slide-side={effectiveSide} data-drawer-kind={effectiveKind} data-content-bounded={bounded || undefined} data-open={open} data-present={shown} aria-hidden={!open} inert={!open}>
    <PresentationSession identity={`${effectiveKind}:${effectiveIdentity ?? ""}`} active={open}>{rendered}</PresentationSession>
  </div>;
}
export default DrawerSlide;

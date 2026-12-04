"use client";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { WIcon } from "./WIcon.tsx";
import { CHROME } from "./icons.ts";
import { glideMeasuredScroll, handedStripShift, holdStrip, resumeStrip, spaceStripDragging, stripRun, stripShift, useSpaceTabLine } from "./space-tab-line.ts";
import { cancelChromeMeasure, flushChromeMeasures, queueChromeMeasure, type ChromeMeasure } from "./chrome-layout-batch.ts";
import type { NavbarPosition } from "../../../lib/space-chrome-hint.ts";
import "./space-tabs-overflow.css";
type Edges = {
    overflow: boolean;
    before: boolean;
    after: boolean;
};
const EMPTY: Edges = { overflow: false, before: false, after: false };
const kept = new Map<string, number>();
const keptEdges = new Map<string, Edges>();
const keptNaturalSize = new Map<string, string>();
const keptShown = new Map<string, {
    shift: number;
    start: number;
}>();
export function SpaceTabsOverflow({ scope, dragging, position, activeId, orderKey, children, footer, className, ariaLabel = "Spaces" }: {
    scope: string;
    dragging: boolean;
    position: NavbarPosition;
    activeId: string;
    orderKey: string;
    children: ReactNode;
    footer?: ReactNode;
    className?: string;
    ariaLabel?: string;
}) {
    const vertical = position === "left" || position === "right";
    const strip = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), footerBox = useRef<HTMLDivElement>(null);
    const hasFooter = !!footer;
    const keepKey = `${scope}|${ariaLabel}|${vertical ? "y" : "x"}`;
    const [edges, setEdges] = useState<Edges>(() => keptEdges.get(keepKey) ?? EMPTY), listId = useId();
    const { line, prepareLine } = useSpaceTabLine(list, keepKey, position, orderKey, dragging);
    const prepareLineRef = useRef(prepareLine), scheduleMeasure = useRef<() => void>(() => { }), requestCentre = useRef<() => void>(() => { });
    const requestReveal = useRef<(element: HTMLElement | null) => void>(() => { });
    useLayoutEffect(() => { prepareLineRef.current = prepareLine; }, [prepareLine]);
    useLayoutEffect(() => {
        const outer = strip.current, scroller = list.current;
        if (!outer || !scroller)
            return;
        const carryOffset = spaceStripDragging() ? kept.get(keepKey) : undefined;
        if (carryOffset) {
            if (vertical)
                scroller.scrollTop = carryOffset;
            else
                scroller.scrollLeft = carryOffset;
        }
        const remember = () => { kept.set(keepKey, vertical ? scroller.scrollTop : scroller.scrollLeft); };
        let initial = true, centreRequested = true, lastViewport = -1, lastSelected: Element | null = null;
        let revealRequested: HTMLElement | null = null, naturalDirty = true, naturalSize = keptNaturalSize.get(keepKey);
        const measure: ChromeMeasure = () => {
            if (!outer.isConnected || !scroller.isConnected)
                return;
            const style = getComputedStyle(outer);
            const padding = vertical ? (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0)
                : (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
            const fixedExtent = footerBox.current ? (vertical ? footerBox.current.offsetHeight : footerBox.current.offsetWidth) : 0;
            if (naturalDirty || naturalSize === undefined) {
                const listStyle = getComputedStyle(scroller), rows = Array.from(scroller.children).filter(row => row.classList.contains("workspace-space-tab"));
                const listPadding = vertical ? (parseFloat(listStyle.paddingTop) || 0) + (parseFloat(listStyle.paddingBottom) || 0)
                    : (parseFloat(listStyle.paddingLeft) || 0) + (parseFloat(listStyle.paddingRight) || 0);
                const gap = parseFloat(vertical ? listStyle.rowGap : listStyle.columnGap) || 0;
                const naturalExtent = rows.reduce((total, row) => {
                    const rowStyle = getComputedStyle(row);
                    const basis = parseFloat(rowStyle.flexBasis), minimum = parseFloat(vertical ? rowStyle.minHeight : rowStyle.minWidth) || 0;
                    const maximum = parseFloat(vertical ? rowStyle.maxHeight : rowStyle.maxWidth);
                    const preferred = Number.isFinite(basis) ? basis : vertical ? row.getBoundingClientRect().height : row.getBoundingClientRect().width;
                    const size = Math.max(minimum, Number.isFinite(maximum) ? Math.min(preferred, maximum) : preferred);
                    const margin = vertical ? (parseFloat(rowStyle.marginTop) || 0) + (parseFloat(rowStyle.marginBottom) || 0)
                        : (parseFloat(rowStyle.marginLeft) || 0) + (parseFloat(rowStyle.marginRight) || 0);
                    return total + size + margin;
                }, listPadding + gap * Math.max(0, rows.length - 1));
                naturalSize = `${naturalExtent + padding + fixedExtent}px`;
                naturalDirty = false;
            }
            const basis = naturalSize;
            const outerExtent = vertical ? outer.clientHeight : outer.clientWidth;
            const content = vertical ? scroller.scrollHeight : scroller.scrollWidth;
            const viewport = vertical ? scroller.clientHeight : scroller.clientWidth;
            const offset = vertical ? scroller.scrollTop : scroller.scrollLeft;
            const minimumExtent = parseFloat(vertical ? style.minHeight : style.minWidth) || 0;
            if (viewport <= 0 || outerExtent <= 0) {
                naturalDirty = true;
                return;
            }
            const maximum = Math.max(0, content - viewport), clamp = (value: number) => Math.max(0, Math.min(maximum, value));
            const first = initial, dragActive = spaceStripDragging();
            const restore = first ? clamp(kept.get(keepKey) ?? offset) : offset;
            const handed = first && !dragActive ? keptShown.get(keepKey) : undefined;
            const shift = stripShift(scroller, vertical);
            const selected = scroller.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
            const row = selected?.parentElement;
            let centre: number | null = null;
            if (!dragActive && row && maximum > 1 && (centreRequested || viewport !== lastViewport || selected !== lastSelected)) {
                const start = vertical ? row.offsetTop : row.offsetLeft, size = vertical ? row.offsetHeight : row.offsetWidth;
                const target = Math.round(clamp(start - (viewport - size) / 2));
                if (Math.abs(target - restore) > 1)
                    centre = target;
            }
            let revealTo: number | null = null;
            if (centre === null && !dragActive && revealRequested && scroller.contains(revealRequested)) {
                const box = scroller.getBoundingClientRect(), item = revealRequested.getBoundingClientRect();
                const start = vertical ? box.top : box.left, end = vertical ? box.bottom : box.right;
                const itemStart = vertical ? item.top : item.left, itemEnd = vertical ? item.bottom : item.right;
                const delta = itemStart < start ? itemStart - start : itemEnd > end ? itemEnd - end : 0;
                if (delta)
                    revealTo = clamp(restore + delta);
            }
            const writeLine = prepareLineRef.current({ extent: viewport, offset, shift });
            const baseShift = handed ? handedStripShift(handed) : shift;
            const nextOffset = centre ?? revealTo ?? restore;
            const extent = outerExtent - padding - fixedExtent;
            const atOverflowFloor = outer.dataset.overflow === "true" && outerExtent <= minimumExtent + 1;
            const overflow = extent > 0 && (content > extent + 1 || (atOverflowFloor && content > viewport + 1));
            const next = { overflow, before: overflow && nextOffset > 1, after: overflow && nextOffset < content - viewport - 1 };
            return () => {
                if (first) {
                    initial = false;
                    keptShown.delete(keepKey);
                }
                lastViewport = viewport;
                lastSelected = selected;
                centreRequested = false;
                revealRequested = null;
                writeLine?.();
                if (centre !== null)
                    glideMeasuredScroll(scroller, vertical, centre, restore, baseShift);
                else {
                    if (nextOffset !== offset) {
                        if (vertical)
                            scroller.scrollTop = nextOffset;
                        else
                            scroller.scrollLeft = nextOffset;
                    }
                    if (handed)
                        resumeStrip(scroller, vertical, handed);
                }
                kept.set(keepKey, nextOffset);
                keptNaturalSize.set(keepKey, basis);
                if (outer.style.getPropertyValue('--workspace-strip-natural-size') !== basis)
                    outer.style.setProperty('--workspace-strip-natural-size', basis);
                keptEdges.set(keepKey, next);
                setEdges(previous => previous.overflow === next.overflow && previous.before === next.before && previous.after === next.after ? previous : next);
            };
        };
        const schedule = () => queueChromeMeasure(measure, initial);
        scheduleMeasure.current = schedule;
        requestCentre.current = () => { centreRequested = true; schedule(); };
        requestReveal.current = element => { revealRequested = element; schedule(); };
        const resize = new ResizeObserver(() => {
            naturalDirty = true;
            schedule();
            if (initial)
                flushChromeMeasures();
        }), observed = new Set<Element>();
        const observeTabs = () => {
            const current = new Set<Element>(Array.from(scroller.children).filter(row => row.classList.contains("workspace-space-tab")));
            for (const element of observed)
                if (!current.has(element)) {
                    resize.unobserve(element);
                    observed.delete(element);
                    naturalDirty = true;
                }
            for (const element of current)
                if (!observed.has(element)) {
                    resize.observe(element);
                    observed.add(element);
                    naturalDirty = true;
                }
            schedule();
        };
        resize.observe(outer);
        resize.observe(scroller);
        if (footerBox.current)
            resize.observe(footerBox.current);
        observeTabs();
        const lastEdge = () => {
            const last = scroller.querySelector(":scope > .workspace-space-tab:last-of-type");
            outer.toggleAttribute("data-last-tab-marked", !!last?.matches(".active,:hover,[data-space-drag-hover='true']"));
        };
        const mutations = new MutationObserver(records => {
            lastEdge();
            if (records.some(record => record.type === "childList" || record.attributeName === "aria-selected"))
                observeTabs();
        });
        mutations.observe(scroller, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-selected", "data-space-drag-hover"] });
        scroller.addEventListener("pointerover", lastEdge);
        scroller.addEventListener("pointerout", lastEdge);
        lastEdge();
        let wasDragging = spaceStripDragging();
        const bodyChanges = new MutationObserver(() => {
            const nowDragging = spaceStripDragging();
            if (wasDragging === nowDragging)
                return;
            wasDragging = nowDragging;
            if (nowDragging) {
                centreRequested = false;
                holdStrip(scroller, vertical);
                scroller.scrollTo({ left: scroller.scrollLeft, top: scroller.scrollTop, behavior: "auto" });
            }
            schedule();
        });
        bodyChanges.observe(document.body, { attributes: true, attributeFilter: ["class"] });
        const released = () => {
            if (!line.current?.hasAttribute("data-on"))
                schedule();
        };
        window.addEventListener("pointerup", released, true);
        window.addEventListener("pointercancel", released, true);
        window.addEventListener("dragend", released, true);
        const takeOver = () => { centreRequested = false; holdStrip(scroller, vertical); };
        const wheel = (event: WheelEvent) => {
            takeOver();
            if (vertical || event.ctrlKey || event.deltaX || !event.deltaY)
                return;
            const maximum = scroller.scrollWidth - scroller.clientWidth;
            if (maximum <= 1)
                return;
            const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroller.clientWidth : 1;
            const next = Math.max(0, Math.min(maximum, scroller.scrollLeft + event.deltaY * scale));
            if (next === scroller.scrollLeft)
                return;
            event.preventDefault();
            scroller.scrollLeft = next;
        };
        scroller.addEventListener("scroll", schedule, { passive: true });
        scroller.addEventListener("scroll", remember, { passive: true });
        scroller.addEventListener("wheel", wheel, { passive: false });
        scroller.addEventListener("touchstart", takeOver, { passive: true });
        schedule();
        return () => {
            const run = stripRun(scroller);
            if (run)
                keptShown.set(keepKey, run);
            scheduleMeasure.current = () => { };
            requestCentre.current = () => { };
            requestReveal.current = () => { };
            cancelChromeMeasure(measure);
            bodyChanges.disconnect();
            window.removeEventListener("pointerup", released, true);
            window.removeEventListener("pointercancel", released, true);
            window.removeEventListener("dragend", released, true);
            resize.disconnect();
            mutations.disconnect();
            scroller.removeEventListener("pointerover", lastEdge);
            scroller.removeEventListener("pointerout", lastEdge);
            scroller.removeEventListener("scroll", schedule);
            scroller.removeEventListener("scroll", remember);
            scroller.removeEventListener("wheel", wheel);
            scroller.removeEventListener("touchstart", takeOver);
        };
    }, [vertical, hasFooter, keepKey, line]);
    useLayoutEffect(() => { scheduleMeasure.current(); }, [prepareLine, activeId, edges.overflow]);
    useLayoutEffect(() => {
        if (!dragging)
            requestCentre.current();
    }, [activeId, orderKey, position, edges.overflow, dragging]);
    const scroll = (direction: -1 | 1) => {
        const scroller = list.current;
        if (!scroller)
            return;
        holdStrip(scroller, vertical);
        const extent = vertical ? scroller.clientHeight : scroller.clientWidth;
        const distance = Math.max(48, extent * .75) * direction;
        const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
        scroller.scrollBy(vertical ? { top: distance, behavior } : { left: distance, behavior });
    };
    const arrow = (direction: -1 | 1) => {
        const available = direction < 0 ? edges.before : edges.after;
        const label = `${ariaLabel}: scroll ${vertical ? (direction < 0 ? "up" : "down") : (direction < 0 ? "left" : "right")}`;
        return <button type="button" className="workspace-space-scroll-arrow" data-direction={direction < 0 ? "before" : "after"} disabled={!available} aria-hidden={!available || undefined} aria-label={label} aria-controls={listId} data-nav-tooltip={label} tabIndex={available ? 0 : -1} onClick={() => scroll(direction)}>
      <WIcon d={direction < 0 ? CHROME.back : CHROME.forward}/>
    </button>;
    };
    return <div ref={strip} className={["workspace-space-strip", className].filter(Boolean).join(" ")} data-axis={vertical ? "y" : "x"} data-overflow={String(edges.overflow)} data-footer={String(hasFooter)} data-dragging={dragging || undefined} style={{ "--workspace-strip-natural-size": keptNaturalSize.get(keepKey) } as CSSProperties}>
    {edges.overflow && arrow(-1)}
    <div ref={list} id={listId} className="workspace-space-tabs" role="tablist" aria-label={ariaLabel} aria-orientation={vertical ? "vertical" : "horizontal"} data-navbar-position={position} data-space-order-list onFocusCapture={event => requestReveal.current(event.target.closest<HTMLElement>('[data-space-order-id]'))}>
      {children}
      <span ref={line} className="workspace-space-tab-line" aria-hidden="true"/>
    </div>
    {edges.overflow && arrow(1)}
    {hasFooter && <div ref={footerBox} className="workspace-space-strip-footer">{footer}</div>}
  </div>;
}

"use client";
import { useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { keepKeyboard } from "./phone-viewport.ts";
import { cancelChromeMeasure, flushChromeMeasures, queueChromeMeasure, type ChromeMeasure } from "./chrome-layout-batch.ts";
import { WIcon } from "./WIcon.tsx";
import "./scroll-row.css";
export function ScrollRow({ children, className = "", contentClassName = "", selectedKey, waitForInitialLayout = false, ...props }: {
    children: ReactNode;
    className?: string;
    contentClassName?: string;
    selectedKey?: string;
    waitForInitialLayout?: boolean;
} & HTMLAttributes<HTMLDivElement>) {
    const viewport = useRef<HTMLDivElement>(null);
    const [edges, setEdges] = useState({ left: false, right: false, ready: !waitForInitialLayout });
    const scheduleMeasure = useRef<(reveal?: boolean) => void>(() => { });
    useLayoutEffect(() => {
        const row = viewport.current;
        if (!row)
            return;
        let initial = true, revealPending = true;
        const measure: ChromeMeasure = () => {
            const width = row.clientWidth;
            if (!width)
                return;
            const offset = row.scrollLeft, maximum = Math.max(0, row.scrollWidth - width);
            const selected = revealPending ? row.querySelector<HTMLElement>('[aria-pressed="true"], [aria-selected="true"]') : null;
            revealPending = false;
            let dx = 0, dy = 0;
            if (selected) {
                const box = row.getBoundingClientRect(), item = selected.getBoundingClientRect();
                const start = box.left + (offset > 1 ? 32 : 0);
                const end = box.right - (maximum - offset > 1 ? 32 : 0);
                dx = item.width > end - start ? item.left - start : item.left < start ? item.left - start : item.right > end ? item.right - end : 0;
                dy = item.top < box.top ? item.top - box.top : item.bottom > box.bottom ? item.bottom - box.bottom : 0;
            }
            const nextOffset = Math.max(0, Math.min(maximum, offset + dx));
            const left = nextOffset > 1, right = maximum - nextOffset > 1;
            return () => {
                initial = false;
                if (nextOffset !== offset || dy)
                    row.scrollBy({ left: dx, top: dy, behavior: "instant" });
                setEdges(previous => previous.ready && previous.left === left && previous.right === right ? previous : { left, right, ready: true });
            };
        };
        const schedule = (reveal = false) => {
            revealPending ||= reveal;
            queueChromeMeasure(measure, initial);
        };
        scheduleMeasure.current = schedule;
        const resize = new ResizeObserver(() => {
            schedule();
            if (initial)
                flushChromeMeasures();
        });
        resize.observe(row);
        const observed = new Set<Element>();
        const observeChildren = () => {
            const children = new Set(Array.from(row.children));
            for (const child of observed)
                if (!children.has(child)) {
                    resize.unobserve(child);
                    observed.delete(child);
                }
            for (const child of children)
                if (!observed.has(child)) {
                    resize.observe(child);
                    observed.add(child);
                }
        };
        observeChildren();
        const changes = new MutationObserver(() => { observeChildren(); schedule(true); });
        changes.observe(row, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["aria-pressed", "aria-selected"] });
        const wheel = (event: WheelEvent) => {
            if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY) || row.scrollWidth <= row.clientWidth + 1)
                return;
            const unit = event.deltaMode === 1 ? parseFloat(getComputedStyle(row).lineHeight) || 16 : event.deltaMode === 2 ? row.clientWidth : 1;
            const next = Math.max(0, Math.min(row.scrollWidth - row.clientWidth, row.scrollLeft + event.deltaY * unit));
            if (next === row.scrollLeft)
                return;
            event.preventDefault();
            row.scrollLeft = next;
        };
        row.addEventListener("wheel", wheel, { passive: false });
        schedule();
        return () => { scheduleMeasure.current = () => { }; cancelChromeMeasure(measure); resize.disconnect(); changes.disconnect(); row.removeEventListener("wheel", wheel); };
    }, []);
    useLayoutEffect(() => { scheduleMeasure.current(true); }, [selectedKey]);
    const scroll = (direction: number) => {
        const row = viewport.current;
        if (row)
            row.scrollBy({ left: direction * row.clientWidth * .7,
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    };
    return <div className={`ws-scroll-row${className ? ` ${className}` : ""}`}>
    {waitForInitialLayout && !edges.ready && <span hidden aria-hidden="true" data-presentation-pending=""/>}
    <div {...props} ref={viewport} className={`ws-scroll-row-viewport${contentClassName ? ` ${contentClassName}` : ""}`} onScroll={event => { scheduleMeasure.current(); props.onScroll?.(event); }}>{children}</div>
    {(["left", "right"] as const).map(direction => edges[direction] && <span key={direction} className={`ws-scroll-row-edge ws-scroll-row-${direction}`}>
      <button type="button" className="ws-scroll-row-arrow" aria-label={`Scroll ${direction}`} title={`Scroll ${direction}`} {...keepKeyboard} onMouseDown={event => { keepKeyboard.onMouseDown(event); event.preventDefault(); }} onClick={() => scroll(direction === "left" ? -1 : 1)}>
        <span><WIcon d={direction === "left" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"}/></span>
      </button>
    </span>)}
  </div>;
}

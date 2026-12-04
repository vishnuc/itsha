import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import type { NavbarPosition } from "../../../lib/space-chrome-hint.ts";
import { getActiveSpaceDragPoint } from "./space-drag-hover.ts";
type Placement = {
    id: string;
    position: NavbarPosition;
    order: string;
    extent: number;
    offset: number;
    size: number;
};
type Run = {
    from: string;
    to: string;
    start: number;
};
const handoffs = new Map<string, {
    placement: Placement;
    run: Run | null;
    at: number;
}>();
export const SLIDE_MS = 260;
export const SLIDE_EASE = "cubic-bezier(.33,1,.68,1)";
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const shifts = new WeakMap<HTMLElement, {
    animations: Animation[];
    shift: number;
    start: number;
}>();
const lineRuns = new WeakMap<HTMLElement, Run>();
const live = (start: number) => performance.now() - start < SLIDE_MS;
export function stripShift(el: HTMLElement, vertical: boolean) {
    const target = (shifts.get(el)?.animations[0]?.effect as KeyframeEffect | null | undefined)?.target as Element | null | undefined;
    if (!target)
        return 0;
    const parts = getComputedStyle(target).translate.split(" ");
    if (parts[0] === "none")
        return 0;
    return parseFloat(vertical ? parts[1] ?? "0" : parts[0]) || 0;
}
function stopShift(el: HTMLElement) { shifts.get(el)?.animations.forEach(animation => animation.cancel()); shifts.delete(el); }
function startShift(el: HTMLElement, vertical: boolean, shift: number, start: number) {
    const frames = [{ translate: vertical ? `0 ${shift}px` : `${shift}px 0` }, { translate: "0 0" }];
    const elapsed = Math.max(0, performance.now() - start);
    const animations = Array.from(el.children).map(child => {
        const animation = child.animate(frames, { duration: SLIDE_MS, easing: SLIDE_EASE });
        animation.currentTime = elapsed;
        return animation;
    });
    const record = { animations, shift, start };
    shifts.set(el, record);
    animations[0]?.finished.then(() => {
        if (shifts.get(el) === record)
            shifts.delete(el);
    }, () => { });
}
export function stripRun(el: HTMLElement) { const run = shifts.get(el); return run && live(run.start) ? { shift: run.shift, start: run.start } : null; }
export function resumeStrip(el: HTMLElement, vertical: boolean, run: {
    shift: number;
    start: number;
}) {
    if (reduced() || !live(run.start))
        return;
    stopShift(el);
    startShift(el, vertical, run.shift, run.start);
}
export function glideScroll(el: HTMLElement, vertical: boolean, to: number) {
    const from = (vertical ? el.scrollTop : el.scrollLeft) - stripShift(el, vertical);
    stopShift(el);
    if (vertical)
        el.scrollTop = to;
    else
        el.scrollLeft = to;
    const shift = (vertical ? el.scrollTop : el.scrollLeft) - from;
    if (Math.abs(shift) < 1 || reduced())
        return;
    startShift(el, vertical, shift, performance.now());
}
export function glideMeasuredScroll(el: HTMLElement, vertical: boolean, to: number, offset: number, rest: number) {
    stopShift(el);
    if (vertical)
        el.scrollTop = to;
    else
        el.scrollLeft = to;
    const shift = to - offset + rest;
    if (Math.abs(shift) >= 1 && !reduced())
        startShift(el, vertical, shift, performance.now());
}
export function handedStripShift(run: {
    shift: number;
    start: number;
}) {
    const x = Math.max(0, Math.min(1, (performance.now() - run.start) / SLIDE_MS));
    if (x === 0 || x === 1)
        return run.shift * (1 - x);
    let low = 0, high = 1;
    for (let i = 0; i < 20; i++) {
        const t = (low + high) / 2, u = 1 - t;
        if (3 * u * u * t * .33 + 3 * u * t * t * .68 + t * t * t < x)
            low = t;
        else
            high = t;
    }
    return run.shift * Math.pow(1 - (low + high) / 2, 3);
}
export function holdStrip(el: HTMLElement, vertical: boolean) {
    if (!shifts.has(el))
        return;
    const rest = stripShift(el, vertical);
    stopShift(el);
    if (vertical)
        el.scrollTop -= rest;
    else
        el.scrollLeft -= rest;
}
export function glideLine(mark: HTMLElement, to: string, resume?: Run, measuredFrom?: string) {
    const from = resume?.from ?? measuredFrom ?? getComputedStyle(mark).transform;
    mark.getAnimations().forEach(animation => animation.cancel());
    mark.style.transform = to;
    lineRuns.delete(mark);
    const start = resume?.start ?? performance.now();
    if (reduced() || !from || from === "none" || from === to || !live(start))
        return;
    const animation = mark.animate([{ transform: from }, { transform: to }], { duration: SLIDE_MS, easing: SLIDE_EASE });
    animation.currentTime = Math.max(0, performance.now() - start);
    const run = { from, to, start };
    lineRuns.set(mark, run);
    animation.finished.then(() => {
        if (lineRuns.get(mark) === run)
            lineRuns.delete(mark);
    }, () => { });
}
export function spaceStripDragging() {
    return document.body.classList.contains("workspace-space-dragging") || document.body.classList.contains("tw-dragging") || !!getActiveSpaceDragPoint();
}
export function useSpaceTabLine(list: RefObject<HTMLDivElement | null>, key: string, position: NavbarPosition, order: string, dragging: boolean) {
    const line = useRef<HTMLSpanElement>(null), placed = useRef<Placement | null>(null);
    const initialized = useRef(false), placedAt = useRef<string | null>(null);
    const cancel = useCallback(() => { line.current?.getAnimations().forEach(animation => animation.cancel()); }, []);
    useLayoutEffect(() => {
        const mark = line.current;
        return () => {
            const running = mark ? lineRuns.get(mark) : undefined;
            const run = running && live(running.start) ? running : null;
            if (placed.current)
                handoffs.set(key, { placement: placed.current, run, at: performance.now() });
            else
                handoffs.delete(key);
        };
    }, [key, cancel]);
    const prepareLine = useCallback(({ extent, offset, shift }: {
        extent: number;
        offset: number;
        shift: number;
    }) => {
        const el = list.current, mark = line.current;
        if (!el || !mark)
            return;
        const vertical = position === "left" || position === "right";
        const row = el.querySelector<HTMLElement>('.workspace-space-tab > [aria-selected="true"]')?.parentElement;
        const id = row?.dataset.spaceOrderId;
        const anchorOf = (tab: HTMLElement | null | undefined) => vertical ? tab?.querySelector<HTMLElement>(".workspace-space-layout") : tab;
        const anchor = anchorOf(row);
        const previous = placed.current;
        const handoff = !initialized.current ? handoffs.get(key) : undefined;
        if (!id || !anchor || dragging || spaceStripDragging()) {
            return () => {
                cancel();
                if (mark.hasAttribute("data-on"))
                    mark.removeAttribute("data-on");
                if (mark.style.transform)
                    mark.style.transform = "";
                placed.current = null;
                placedAt.current = null;
            };
        }
        const frame = el.getBoundingClientRect();
        const unshiftedOffset = offset - shift;
        const lineSize = vertical ? mark.offsetHeight : 0;
        const measure = (rect: DOMRect) => vertical
            ? { at: Math.round(unshiftedOffset + rect.top - frame.top + (rect.height - lineSize) / 2), size: lineSize }
            : { at: Math.round(unshiftedOffset + rect.left - frame.left), size: Math.round(rect.width) };
        const transformOf = (p: {
            at: number;
            size: number;
        }) => vertical ? `translateY(${p.at}px)` : `translateX(${p.at}px) scaleX(${p.size / 100})`;
        const target = measure(anchor.getBoundingClientRect()), to = transformOf(target);
        const sameLayout = (p: Placement) => p.position === position && p.order === order && p.extent === extent;
        const on = mark.hasAttribute("data-on");
        const unchanged = placedAt.current === to && on;
        const slide = !!previous && previous.id !== id && sameLayout(previous) && on;
        const old = !slide && handoff && performance.now() - handoff.at < 500 && handoff.placement.position === position && handoff.placement.order === order ? handoff : null;
        const run = old?.run && old.run.to === to ? old.run : null;
        const from = !unchanged && !run && slide ? getComputedStyle(mark).transform : undefined;
        return () => {
            initialized.current = true;
            handoffs.delete(key);
            placed.current = { id, position, order, extent, offset: target.at, size: target.size };
            if (unchanged)
                return;
            placedAt.current = to;
            if (!on)
                mark.setAttribute("data-on", "");
            if (run)
                glideLine(mark, to, run);
            else if (slide)
                glideLine(mark, to, undefined, from);
            else {
                cancel();
                mark.style.transform = to;
            }
        };
    }, [list, key, position, order, dragging, cancel]);
    return { line, prepareLine };
}

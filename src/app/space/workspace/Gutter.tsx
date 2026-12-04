"use client";
import { useEffect, useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { Split } from "./tree.ts";
import { arm, disarm, leave, prepareZones } from "./resize-hover.ts";
const SNAP = 6;
export function Gutter({ node, i, onResize, }: {
    node: Split;
    i: number;
    onResize: (splitUid: string, i: number, a: number, b: number) => void;
}) {
    useEffect(prepareZones, []);
    const stopRef = useRef<((commit: boolean, committed?: Split) => void) | null>(null);
    useLayoutEffect(() => () => stopRef.current?.(false), []);
    useLayoutEffect(() => { stopRef.current?.(false, node); }, [node, i]);
    function onDown(e: ReactPointerEvent<HTMLDivElement>) {
        if (e.button !== 0 || !e.isPrimary || stopRef.current || document.body.classList.contains("tw-resizing"))
            return;
        e.preventDefault();
        e.stopPropagation();
        const dir = node.dir;
        const startPos = dir === "row" ? e.clientX : e.clientY;
        const pointerId = e.pointerId;
        const selfEl = e.currentTarget;
        const parentEl = selfEl.parentElement;
        const prevCell = selfEl.previousElementSibling as HTMLElement | null;
        const nextCell = selfEl.nextElementSibling as HTMLElement | null;
        if (!parentEl || !prevCell || !nextCell)
            return;
        const parentRect = parentEl.getBoundingClientRect();
        const prevRect = prevCell.getBoundingClientRect(), nextRect = nextCell.getBoundingClientRect();
        const pairPixels = dir === "row" ? prevRect.width + nextRect.width : prevRect.height + nextRect.height;
        const a0 = node.sizes[i - 1], b0 = node.sizes[i];
        const pairWeight = a0 + b0;
        if (!(pairPixels > 0) || !(a0 > 0) || !(b0 > 0))
            return;
        const minimum = Math.min(8, a0, b0);
        const mid = (el: Element) => {
            const r = el.getBoundingClientRect();
            return dir === "row" ? r.left + r.width / 2 : r.top + r.height / 2;
        };
        const c0 = mid(selfEl);
        const grab = startPos - c0;
        let live: [
            number,
            number
        ] | null = null;
        const board = selfEl.closest(".tw") ?? parentEl;
        const guides = [...board.querySelectorAll(`.tw-gutter.${dir}`)]
            .filter((g) => g !== selfEl && !prevCell.contains(g) && !nextCell.contains(g)
            && g.getBoundingClientRect().width > 0 && g.getBoundingClientRect().height > 0)
            .map((g) => ({ el: g, c: mid(g) }));
        let lit: {
            el: Element;
            c: number;
        } | null = null;
        const light = (g: {
            el: Element;
            c: number;
        } | null) => {
            if (lit === g)
                return;
            lit?.el.classList.remove("snap");
            lit = g;
            lit?.el.classList.add("snap");
        };
        let frame = 0, ended = false;
        let position = startPos, ignoreSnap = false;
        function paint() {
            frame = 0;
            if (ended || (position === startPos && !live))
                return;
            const raw = position - grab;
            let near: {
                el: Element;
                c: number;
            } | null = null;
            if (!ignoreSnap)
                for (const guide of guides) {
                    if (Math.abs(guide.c - raw) < SNAP && (!near || Math.abs(guide.c - raw) < Math.abs(near.c - raw)))
                        near = guide;
                }
            const d = (((near ? near.c : raw) - c0) / pairPixels) * pairWeight;
            const a = Math.min(Math.max(a0 + d, minimum), pairWeight - minimum);
            light(near && Math.abs(a - (a0 + d)) < 0.0001 ? near : null);
            live = [a, pairWeight - a];
            prevCell!.style.flexGrow = String(live[0]);
            nextCell!.style.flexGrow = String(live[1]);
        }
        function move(ev: PointerEvent) {
            if (ev.pointerId !== pointerId)
                return;
            ev.preventDefault();
            position = dir === "row" ? ev.clientX : ev.clientY;
            ignoreSnap = ev.altKey;
            if (!frame)
                frame = requestAnimationFrame(paint);
        }
        function finish(commit = true, committed?: Split) {
            if (ended)
                return;
            cancelAnimationFrame(frame);
            if (commit)
                paint();
            ended = true;
            stopRef.current = null;
            light(null);
            selfEl.classList.remove("resizing");
            document.body.classList.remove("tw-resizing");
            document.body.style.removeProperty("--tw-resize-cursor");
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
            window.removeEventListener("pointercancel", cancel);
            window.removeEventListener("blur", interrupted);
            window.removeEventListener("resize", interrupted);
            window.removeEventListener("keydown", keydown);
            document.removeEventListener("visibilitychange", visibility);
            geometry.disconnect();
            selfEl.removeEventListener("lostpointercapture", cancel);
            try {
                if (selfEl.hasPointerCapture(pointerId))
                    selfEl.releasePointerCapture(pointerId);
            }
            catch { }
            if (commit && live && (Math.abs(live[0] - a0) > 0.0001 || Math.abs(live[1] - b0) > 0.0001)) {
                onResize(node.uid, i, live[0], live[1]);
            }
            else if (committed) {
                const cells = [...parentEl!.children].filter(child => child.classList.contains("tw-cell"));
                cells.forEach((cell, index) => {
                    if (committed.sizes[index] != null)
                        (cell as HTMLElement).style.flexGrow = String(committed.sizes[index]);
                });
            }
            else {
                prevCell!.style.flexGrow = String(a0);
                nextCell!.style.flexGrow = String(b0);
            }
            if (!commit)
                disarm();
        }
        function up(ev: PointerEvent) {
            if (ev.pointerId !== pointerId)
                return;
            position = dir === "row" ? ev.clientX : ev.clientY;
            ignoreSnap = ev.altKey;
            finish();
        }
        function cancel(ev: PointerEvent) {
            if (ev.pointerId === pointerId)
                finish(false);
        }
        function interrupted() { finish(false); }
        function visibility() {
            if (document.hidden)
                finish(false);
        }
        function keydown(ev: KeyboardEvent) {
            if (ev.key === "Escape") {
                ev.preventDefault();
                ev.stopPropagation();
                finish(false);
            }
        }
        const geometry = new ResizeObserver(() => {
            const rect = parentEl!.getBoundingClientRect();
            if (Math.abs(rect.width - parentRect.width) > 0.5 || Math.abs(rect.height - parentRect.height) > 0.5)
                finish(false);
        });
        geometry.observe(parentEl);
        stopRef.current = finish;
        selfEl.classList.add("resizing");
        document.body.classList.add("tw-resizing");
        document.body.style.setProperty("--tw-resize-cursor", dir === "row" ? "col-resize" : "row-resize");
        window.addEventListener("pointermove", move, { passive: false });
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", cancel);
        window.addEventListener("blur", interrupted);
        window.addEventListener("resize", interrupted);
        window.addEventListener("keydown", keydown);
        document.addEventListener("visibilitychange", visibility);
        selfEl.addEventListener("lostpointercapture", cancel);
        try {
            selfEl.setPointerCapture(e.pointerId);
        }
        catch { }
    }
    return (<div className={`tw-gutter ${node.dir}`} data-cursor={node.dir === "row" ? "col-resize" : "row-resize"} data-resize-zone="tiled" onPointerMove={(e) => arm(e.currentTarget, node.dir === "row" ? "col-resize" : "row-resize", e)} onPointerLeave={(e) => leave(e.currentTarget)} onPointerDown={onDown} aria-hidden="true"><span className="tw-gutter-handle"/></div>);
}

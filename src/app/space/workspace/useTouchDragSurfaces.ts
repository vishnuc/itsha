"use client";
import { useLayoutEffect, useRef, type RefObject } from "react";
export const DRAG_ROWS = "[data-list-row], .wt-line, .wt-sub";
export function useTouchDragSurfaces(root: RefObject<HTMLElement | null>, enabled: boolean, rows = DRAG_ROWS) {
    const mounted = useRef<{
        root: HTMLElement;
        rows: string;
        dispose: () => void;
    } | null>(null);
    useLayoutEffect(() => {
        const element = enabled ? root.current : null;
        if (mounted.current?.root === element && mounted.current?.rows === rows)
            return;
        mounted.current?.dispose();
        mounted.current = null;
        if (!element)
            return;
        const ownsRoot = !element.hasAttribute('data-list-drag-root');
        if (ownsRoot)
            element.setAttribute('data-list-drag-root', '');
        const surfaces = new Set<HTMLElement>();
        const marked = new Set<HTMLElement>();
        const reserve = () => { };
        const add = (row: HTMLElement) => {
            if (surfaces.has(row))
                return;
            row.addEventListener("touchmove", reserve, { passive: false });
            if (!row.hasAttribute("data-hold-drag-surface")) {
                row.setAttribute("data-hold-drag-surface", "");
                marked.add(row);
            }
            surfaces.add(row);
        };
        const visit = (node: Node) => {
            if (!(node instanceof HTMLElement))
                return;
            if (node.matches(rows))
                add(node);
            node.querySelectorAll<HTMLElement>(rows).forEach(add);
        };
        visit(element);
        const observer = new MutationObserver(records => {
            let removed = false;
            for (const record of records) {
                record.addedNodes.forEach(visit);
                removed ||= record.removedNodes.length > 0;
            }
            if (removed)
                for (const row of surfaces) {
                    if (element.contains(row))
                        continue;
                    row.removeEventListener("touchmove", reserve);
                    if (marked.delete(row))
                        row.removeAttribute("data-hold-drag-surface");
                    surfaces.delete(row);
                }
        });
        observer.observe(element, { childList: true, subtree: true });
        mounted.current = { root: element, rows, dispose: () => {
                observer.disconnect();
                if (ownsRoot)
                    element.removeAttribute('data-list-drag-root');
                surfaces.forEach(row => row.removeEventListener("touchmove", reserve));
                marked.forEach(row => row.removeAttribute("data-hold-drag-surface"));
            } };
    });
    useLayoutEffect(() => () => { mounted.current?.dispose(); mounted.current = null; }, []);
}

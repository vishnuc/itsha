"use client";
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { edgeScroll } from "./chip.ts";
import type { Drag } from "./tree.ts";
export type DeckDropTarget = {
    beforeId: string | null;
    label: string;
};
export type DeckDropApi = {
    move: (x: number, y: number, drag: Drag) => string;
    drop: (drag: Drag) => void;
    cancel: () => void;
};
type Options = {
    enabled: boolean;
    root: RefObject<HTMLElement | null>;
    content: RefObject<HTMLElement | null>;
    canDrop: (drag: Drag) => boolean;
    onDrop: (drag: Drag, beforeId: string | null) => void;
};
export function useDeckDrop(options: Options): {
    api: DeckDropApi;
    target: DeckDropTarget | null;
} {
    const latest = useRef(options), point = useRef<{
        x: number;
        y: number;
        drag: Drag;
    } | null>(null);
    const targetRef = useRef<DeckDropTarget | null>(null), frame = useRef(0);
    const [target, setTarget] = useState<DeckDropTarget | null>(null);
    const publish = useCallback((next: DeckDropTarget | null) => {
        const before = targetRef.current;
        if (before?.beforeId === next?.beforeId && before?.label === next?.label && !!before === !!next)
            return;
        targetRef.current = next;
        setTarget(next);
    }, []);
    const stop = useCallback(() => {
        if (frame.current)
            cancelAnimationFrame(frame.current);
        frame.current = 0;
    }, []);
    const cancel = useCallback(() => { stop(); point.current = null; publish(null); }, [stop, publish]);
    const hit = useCallback((): HTMLElement | null => {
        const { enabled, root, content, canDrop } = latest.current, current = point.current;
        const strip = root.current?.querySelector<HTMLElement>("[data-deck-strip]");
        const scroll = strip?.querySelector<HTMLElement>("[data-deck-scroll]");
        if (!enabled || !current || !strip || !scroll || !canDrop(current.drag)) {
            publish(null);
            return null;
        }
        const rect = scroll.getBoundingClientRect(), bar = strip.getBoundingClientRect();
        const nearStrip = current.x >= rect.left && current.x <= rect.right && current.y >= bar.top - 18 && current.y <= bar.bottom;
        const main = content.current, bounds = main?.getBoundingClientRect();
        const inContent = bounds && current.x >= bounds.left && current.x <= bounds.right && current.y >= bounds.top && current.y <= bounds.bottom;
        if (!nearStrip && !inContent) {
            publish(null);
            return null;
        }
        const surface = nearStrip ? strip : main;
        const top = document.elementFromPoint(current.x, nearStrip ? Math.min(bar.bottom - 1, Math.max(bar.top + 1, current.y)) : current.y);
        const yieldingDrawer = top?.closest(".tw-picker,.tw-drawer-veil,.assets-panel,.ms-scrim");
        if (!top || !surface?.contains(top) && !(yieldingDrawer && root.current?.contains(yieldingDrawer))) {
            publish(null);
            return null;
        }
        if (!nearStrip) {
            publish({ beforeId: null, label: "Release to add at end" });
            return null;
        }
        const tabs = [...scroll.querySelectorAll<HTMLElement>("[data-deck-tab-id]")];
        const before = tabs.find(tab => { const box = tab.getBoundingClientRect(); return current.x < box.left + box.width / 2; });
        publish({ beforeId: before?.dataset.deckTabId ?? null, label: (current.drag.count ?? 1) > 1 ? "Insert panels in Deck" : "Insert in Deck" });
        return scroll;
    }, [publish]);
    const spin = useCallback(function nextFrame() {
        frame.current = 0;
        const scroll = hit(), current = point.current;
        if (!scroll || !current || !edgeScroll(scroll, current.x))
            return;
        hit();
        frame.current = requestAnimationFrame(nextFrame);
    }, [hit]);
    const move = useCallback((x: number, y: number, drag: Drag) => {
        point.current = { x, y, drag };
        const scroll = hit();
        if (scroll && !frame.current)
            frame.current = requestAnimationFrame(spin);
        if (!scroll)
            stop();
        return targetRef.current?.label ?? "Drag onto Deck or between its tabs";
    }, [hit, spin, stop]);
    const drop = useCallback((drag: Drag) => {
        if (point.current)
            point.current = { ...point.current, drag };
        hit();
        const chosen = targetRef.current;
        cancel();
        if (chosen && latest.current.enabled && latest.current.canDrop(drag))
            latest.current.onDrop(drag, chosen.beforeId);
    }, [hit, cancel]);
    useLayoutEffect(() => {
        latest.current = options;
        if (!options.enabled)
            cancel();
    }, [options, cancel]);
    useLayoutEffect(() => () => { stop(); point.current = null; targetRef.current = null; }, [stop]);
    return { api: useMemo(() => ({ move, drop, cancel }), [move, drop, cancel]), target };
}

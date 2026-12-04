"use client";
import { useLayoutEffect, type RefObject } from "react";
import { bindOpenDrag, placeAtOpenSpot } from "./open-drag.ts";
import { windowAtMiniWidget } from "../floating-widget.ts";
const GAP = 8, EDGE = 12;
export function useAnchoredPop(pop: RefObject<HTMLElement | null>, anchor: RefObject<HTMLElement | null>, host: HTMLElement, docked: boolean, id?: string) {
    useLayoutEffect(() => {
        let teardown: (() => void) | undefined, retry = 0, tries = 0;
        const setup = () => {
            retry = 0;
            const element = pop.current, pill = anchor.current;
            if (!element || !pill) {
                if (++tries < 20)
                    retry = requestAnimationFrame(setup);
                return;
            }
            const clear = () => {
                element.style.removeProperty("left");
                element.style.removeProperty("top");
                element.style.removeProperty("--fwp-t");
                element.style.removeProperty("--fwp-b");
                delete element.dataset.side;
            };
            const view = docked ? "small" : "big";
            let frame = 0;
            const place = () => {
                frame = 0;
                if (!pill.isConnected || !element.isConnected || "dragging" in element.dataset)
                    return;
                if (id && placeAtOpenSpot(element, host, id, view, docked))
                    return;
                if (docked) {
                    clear();
                    element.dataset.placed = "";
                    return;
                }
                const box = host.getBoundingClientRect(), at = pill.getBoundingClientRect();
                const width = element.offsetWidth;
                const room = host.querySelector<HTMLElement>(":scope > .fw-bounds")?.getBoundingClientRect();
                if (id && room?.width) {
                    const { left, row } = windowAtMiniWidget(at, room, width);
                    element.style.left = `${Math.round(left - box.left)}px`;
                    element.style.removeProperty("--fwp-t");
                    element.style.removeProperty("--fwp-b");
                    element.style.removeProperty("top");
                    if (row === 0) {
                        element.style.setProperty("--fwp-t", `${Math.round(at.top - box.top)}px`);
                        element.dataset.side = "below";
                    }
                    else if (row === 2) {
                        element.style.setProperty("--fwp-b", `${Math.round(box.bottom - at.bottom)}px`);
                        element.dataset.side = "above";
                    }
                    else {
                        const height = element.offsetHeight;
                        const top = Math.max(room.top, Math.min(at.top + (at.height - height) / 2, room.bottom - height));
                        element.style.top = `${Math.round(top - box.top)}px`;
                        element.dataset.side = "free";
                    }
                    element.dataset.placed = "";
                    return;
                }
                const onRight = at.left + at.width / 2 > box.left + box.width / 2;
                const left = onRight ? at.right - box.left - width : at.left - box.left;
                element.style.removeProperty("top");
                element.style.left = `${Math.round(Math.max(EDGE, Math.min(left, box.width - width - EDGE)))}px`;
                const over = !!id;
                if (at.top - box.top >= box.bottom - at.bottom) {
                    element.style.removeProperty("--fwp-t");
                    element.style.setProperty("--fwp-b", `${Math.round(box.bottom - (over ? at.bottom : at.top - GAP))}px`);
                    element.dataset.side = "above";
                }
                else {
                    element.style.removeProperty("--fwp-b");
                    element.style.setProperty("--fwp-t", `${Math.round((over ? at.top : at.bottom + GAP) - box.top)}px`);
                    element.dataset.side = "below";
                }
                element.dataset.placed = "";
            };
            const soon = () => {
                if (!frame)
                    frame = requestAnimationFrame(place);
            };
            place();
            const sizes = new ResizeObserver(soon);
            sizes.observe(host);
            sizes.observe(pill);
            sizes.observe(element);
            const widget = pill.closest<HTMLElement>("[data-floating-widget]") ?? pill;
            const moves = new MutationObserver(soon);
            moves.observe(widget, { attributes: true, attributeFilter: ["style", "data-dragging"] });
            widget.addEventListener("transitionend", soon);
            window.addEventListener("resize", soon);
            const bounds = host.querySelector<HTMLElement>(":scope > .fw-bounds");
            if (bounds)
                sizes.observe(bounds);
            const unbindDrag = id ? bindOpenDrag(element, host, id, view, docked, place) : undefined;
            teardown = () => {
                unbindDrag?.();
                cancelAnimationFrame(frame);
                sizes.disconnect();
                moves.disconnect();
                widget.removeEventListener("transitionend", soon);
                window.removeEventListener("resize", soon);
            };
        };
        setup();
        return () => { cancelAnimationFrame(retry); teardown?.(); };
    }, [pop, anchor, host, docked]);
}

"use client";
import type { Rect } from "./floats.ts";
import { navbarDestination, navbarGeometry } from "./board-motion.ts";
const baselines = new WeakMap<HTMLElement, {
    extent: number;
    animation: Animation;
}>();
export function disposeNavbarProjection(root: HTMLElement) {
    baselines.get(root)?.animation.cancel();
    baselines.delete(root);
}
export type NavbarProjectedRect = Rect & {
    navSlope?: Rect;
};
export function navbarCoordinate(value: number, slope: number | undefined, axis: "width" | "height") {
    return slope ? `calc(${value}px + ${slope} * var(--tw-nav-${axis}-delta, 0px))` : `${value}px`;
}
export function navbarProjectedStyle(frame: NavbarProjectedRect) {
    const s = frame.navSlope;
    return {
        left: navbarCoordinate(frame.x, s?.x, "width"),
        top: `calc(${navbarCoordinate(frame.y, s?.y, "height")} - var(--tw-pane-top, 0px))`,
        width: navbarCoordinate(frame.w, s?.w, "width"),
        height: `calc(${navbarCoordinate(frame.h, s?.h, "height")} + var(--tw-pane-top, 0px))`,
    };
}
export function setNavbarProjectionBase(root: HTMLElement, extent: number | undefined) {
    const value = extent !== undefined && Number.isFinite(extent) ? extent : navbarGeometry(root).full;
    const prior = baselines.get(root);
    if (prior?.extent === value)
        return;
    const frame = { "--tw-nav-projection-base": `${value}px` };
    const animation = root.animate([frame, frame], { duration: 0, fill: "both" });
    const start = root.ownerDocument.timeline.currentTime;
    if (start !== null)
        animation.startTime = start;
    prior?.animation.cancel();
    baselines.set(root, { extent: value, animation });
}
export function navbarRestingArea(shell: HTMLElement | null, area: HTMLElement) {
    const rect = area.getBoundingClientRect();
    if (!shell || shell.classList.contains("tw-public"))
        return { w: rect.width, h: rect.height, extent: 0, position: shell?.dataset.navbarPosition };
    const { position } = navbarGeometry(shell);
    const extent = navbarDestination(shell);
    return { w: rect.width, h: rect.height, extent, position };
}

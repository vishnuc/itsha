import { placeChip } from "./chip.ts";
export const TIP_GAP = 24;
export const TIP_SWITCH = 24;
export const TIP_PAD = 8;
export const TIP_LIFT = 8;
export type TipSide = "left" | "right";
export function tipSide(x: number, width: number, previous: TipSide | null): TipSide {
    const middle = width / 2;
    if (previous === "left")
        return x < middle - TIP_SWITCH ? "right" : "left";
    if (previous === "right")
        return x > middle + TIP_SWITCH ? "left" : "right";
    return x >= middle ? "left" : "right";
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
export function tipBox(x: number, y: number, w: number, h: number, side: TipSide, vw: number, vh: number) {
    let left = clamp(side === "left" ? x - TIP_GAP - w : x + TIP_GAP, TIP_PAD, vw - TIP_PAD - w);
    let top = clamp(y - h / 2 - TIP_LIFT, TIP_PAD, vh - TIP_PAD - h);
    if (left < x + TIP_GAP && left + w > x - TIP_GAP) {
        left = clamp(x - w / 2, TIP_PAD, vw - TIP_PAD - w);
        top = y - TIP_GAP - h >= TIP_PAD ? y - TIP_GAP - h : clamp(y + TIP_GAP * 2, TIP_PAD, vh - TIP_PAD - h);
    }
    return { left, top };
}
const sides = new WeakMap<HTMLElement, TipSide>();
const sizes = new WeakMap<HTMLElement, {
    key: string;
    w: number;
    h: number;
}>();
export function placeTouchTip(el: HTMLElement | null, x: number, y: number) {
    if (!el)
        return;
    const key = el.textContent ?? "";
    let size = sizes.get(el);
    if (!size || size.key !== key) {
        size = { key, w: el.offsetWidth, h: el.offsetHeight };
        sizes.set(el, size);
    }
    const side = tipSide(x, window.innerWidth, sides.get(el) ?? null);
    sides.set(el, side);
    const { left, top } = tipBox(x, y, size.w, size.h, side, window.innerWidth, window.innerHeight);
    el.style.transform = `translate3d(${left}px, ${top}px, 0)`;
}
export function placeDragChip(el: HTMLElement | null, x: number, y: number, touch: boolean) {
    if (touch)
        placeTouchTip(el, x, y);
    else
        placeChip(el, x, y, false);
}

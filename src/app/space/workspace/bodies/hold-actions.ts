import type { DragEvent, MouseEvent, PointerEvent } from "react";
const HOLD_MS = 420, SLOP = 10;
let timer = 0, from: {
    x: number;
    y: number;
    id: number;
    mark: HTMLElement;
    mouse: boolean;
} | null = null, shown: HTMLElement | null = null, held = false;
let pressed: HTMLElement | null = null;
function hide() {
    shown?.removeAttribute("data-acts");
    shown?.removeAttribute("data-acts-in");
    shown?.removeAttribute("data-acts-down");
    shown = null;
    document.removeEventListener("pointerdown", away, true);
}
function away(e: globalThis.PointerEvent) {
    const t = e.target as Element | null;
    if (t?.closest("[data-acts] :is(.wc-actions, .wr-acts), :popover-open, dialog[open]"))
        return;
    if (t && shown?.contains(t))
        return;
    hide();
}
function show(el: HTMLElement, kind = "") {
    hide();
    el.setAttribute("data-acts", kind);
    shown = el;
    if (kind === "click")
        fit(el);
    document.addEventListener("pointerdown", away, true);
}
function fit(el: HTMLElement) {
    const card = el.querySelector<HTMLElement>(":scope > .wr-acts");
    let clip = el.parentElement;
    while (clip && getComputedStyle(clip).overflowY === "visible")
        clip = clip.parentElement;
    if (!card || !clip || getComputedStyle(card).position !== "absolute")
        return;
    const room = clip.getBoundingClientRect();
    let box = card.getBoundingClientRect();
    if (box.left < room.left || box.right > room.right) {
        el.setAttribute("data-acts-in", "");
        box = card.getBoundingClientRect();
    }
    if (box.top < room.top)
        el.setAttribute("data-acts-down", "");
}
const noSelect = (e: Event) => e.preventDefault();
function release() {
    pressed?.removeEventListener("selectstart", noSelect);
    pressed?.removeAttribute("data-holding");
    pressed = null;
}
const stop = () => { clearTimeout(timer); timer = 0; from = null; };
const end = () => { stop(); release(); };
export const CLICK_ACTIONS = { click: true } as const;
export function holdActions(mark?: (bubble: HTMLElement) => HTMLElement | null, onHold?: () => void, options?: {
    click?: boolean;
}) {
    return {
        onPointerDown(e: PointerEvent<HTMLElement>) {
            end();
            held = false;
            const mouse = e.pointerType === "mouse";
            if ((mouse ? !options?.click || e.button !== 0 : !['touch', 'pen'].includes(e.pointerType)) || (e.target as Element).closest("button, a, input, textarea, select, img, video, audio, [contenteditable=true], dialog") || !window.getSelection()?.isCollapsed)
                return;
            const el = mark?.(e.currentTarget) ?? e.currentTarget;
            from = { x: e.clientX, y: e.clientY, id: e.pointerId, mark: el, mouse };
            if (mouse)
                return;
            pressed = e.currentTarget;
            timer = window.setTimeout(() => {
                timer = 0;
                from = null;
                held = true;
                pressed?.setAttribute("data-holding", "");
                pressed?.addEventListener("selectstart", noSelect);
                if (onHold)
                    onHold();
                else if (shown !== el)
                    show(el);
                navigator.vibrate?.(10);
            }, HOLD_MS);
        },
        onPointerMove(e: PointerEvent<HTMLElement>) {
            if (from && e.pointerId === from.id && Math.hypot(e.clientX - from.x, e.clientY - from.y) > SLOP)
                end();
        },
        onPointerUp(e: PointerEvent<HTMLElement>) {
            const tap = from;
            if (!onHold && tap && tap.id === e.pointerId && !held && window.getSelection()?.isCollapsed) {
                if (shown === tap.mark)
                    hide();
                else
                    show(tap.mark, tap.mouse ? "click" : "");
            }
            end();
        },
        onPointerCancel: end,
        onContextMenu(e: MouseEvent<HTMLElement>) {
            if (held || timer)
                e.preventDefault();
        },
        onClickCapture(e: MouseEvent<HTMLElement>) {
            if (held) {
                held = false;
                e.preventDefault();
                e.stopPropagation();
            }
        },
        onDragStartCapture(e: DragEvent<HTMLElement>) {
            if (held || timer)
                e.preventDefault();
        },
    };
}
export const local_d170a986526c = (bubble: HTMLElement) => bubble.closest<HTMLElement>(".wc-row");

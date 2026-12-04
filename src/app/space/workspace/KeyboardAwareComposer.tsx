"use client";
import { createElement, useCallback, useEffect, useRef, type ComponentPropsWithoutRef, type MouseEvent, type PointerEvent, type Ref } from "react";
import { bindComposer } from "./phone-viewport.ts";
import { bindFoot } from "./compose-foot.ts";
type Props = ComponentPropsWithoutRef<"form"> & {
    as?: "form" | "div";
    dock?: "bottom" | "inline";
    ref?: Ref<HTMLElement>;
};
const OWN_PRESS = "input, textarea, select, label, a, [contenteditable]";
const OPENED = "[popover], dialog, [role=dialog], [role=menu], [role=listbox]";
export function KeyboardAwareComposer({ as = "form", dock = "bottom", ref, onPointerDown, onMouseDown, children, ...rest }: Props) {
    const own = useRef<HTMLElement | null>(null);
    const finger = useRef(false);
    const setRef = useCallback((el: HTMLElement | null) => {
        own.current = el;
        if (typeof ref === "function")
            ref(el);
        else if (ref)
            ref.current = el;
    }, [ref]);
    useEffect(() => (own.current ? bindComposer(own.current) : undefined), []);
    useEffect(() => (own.current && dock === "bottom" ? bindFoot(own.current) : undefined), [dock]);
    return createElement(as, {
        ...rest,
        ref: setRef,
        "data-composer": dock,
        onPointerDown: (e: PointerEvent<HTMLFormElement>) => { finger.current = e.pointerType !== "mouse"; onPointerDown?.(e); },
        onMouseDown: (e: MouseEvent<HTMLFormElement>) => {
            onMouseDown?.(e);
            if (!finger.current || e.defaultPrevented || !(e.target instanceof Element))
                return;
            const box = e.currentTarget, target = e.target.closest(OWN_PRESS), opened = e.target.closest(OPENED);
            if ((target && box.contains(target)) || (opened && box.contains(opened)))
                return;
            e.preventDefault();
        },
    }, children);
}

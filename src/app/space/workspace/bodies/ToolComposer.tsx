"use client";
import { useCallback, useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { KeyboardAwareComposer } from "../KeyboardAwareComposer.tsx";
import "./tool-composer.css";
export function ToolComposerOptions({ open, children }: {
    open: boolean;
    children: ReactNode;
}) {
    return <div className="tool-compose-options" data-open={open || undefined} inert={!open} aria-hidden={!open}>
    <div className="tool-compose-options-inner">{children}</div>
  </div>;
}
export function ToolComposer({ onComposingChange, ref, onFocus, onBlur, ...props }: ComponentProps<typeof KeyboardAwareComposer> & {
    onComposingChange: (open: boolean) => void;
}) {
    const root = useRef<HTMLElement | null>(null);
    const composing = useRef(false);
    const change = useRef(onComposingChange);
    change.current = onComposingChange;
    const setRef = useCallback((el: HTMLElement | null) => {
        root.current = el;
        if (typeof ref === "function")
            ref(el);
        else if (ref)
            ref.current = el;
    }, [ref]);
    useEffect(() => {
        const el = root.current;
        if (!el)
            return;
        const toggled = (e: Event) => {
            if (e.target instanceof HTMLDetailsElement)
                return;
            queueMicrotask(() => {
                if (!el.isConnected)
                    return;
                const active = document.activeElement;
                const hidden = active?.closest("[popover]:not(:popover-open)");
                const open = !!el.querySelector(":popover-open, dialog[open]") || (!!active?.matches("input, textarea, select, [contenteditable=true]") && el.contains(active) && !hidden);
                composing.current = open;
                change.current(open);
            });
        };
        el.addEventListener("toggle", toggled, true);
        return () => el.removeEventListener("toggle", toggled, true);
    }, []);
    return <KeyboardAwareComposer {...props} ref={setRef} onFocus={e => {
            if (composing.current || e.target.matches("input, textarea, select, [contenteditable=true]")) {
                composing.current = true;
                change.current(true);
            }
            onFocus?.(e);
        }} onBlur={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null) && !e.currentTarget.querySelector(":popover-open, dialog[open]")) {
                composing.current = false;
                change.current(false);
            }
            onBlur?.(e);
        }}/>;
}

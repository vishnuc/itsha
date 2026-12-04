"use client";
import { useCallback, useId, useRef, useState, type ReactNode, type Ref } from "react";
import { revealRow } from "./bodies/reveal.ts";
export type Problems<K extends string> = Partial<Record<K, string | false | null | undefined>>;
type FieldProps = {
    ref: (el: HTMLElement | null) => void;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
};
export interface FieldCheck<K extends string = string> {
    error(k: K): string;
    field(k: K, opts?: {
        describedBy?: string;
        ref?: Ref<HTMLElement | null> | Ref<HTMLInputElement | null>;
    }): FieldProps;
    message(k: K, className?: string): ReactNode;
}
const assign = (ref: unknown, el: HTMLElement | null) => {
    if (typeof ref === "function")
        ref(el);
    else if (ref && typeof ref === "object" && "current" in ref)
        (ref as {
            current: HTMLElement | null;
        }).current = el;
};
export type FieldErrors<K extends string> = FieldCheck<K> & {
    stop(): boolean;
    reset(): void;
    tried: boolean;
};
export function useFieldErrors<K extends string>(problems: Problems<K>): FieldErrors<K> {
    const base = useId();
    const [tried, setTried] = useState(false);
    const els = useRef(new Map<K, HTMLElement>());
    const own = useRef(new Map<K, unknown>());
    const setters = useRef(new Map<K, (el: HTMLElement | null) => void>());
    const refOf = (k: K) => {
        let set = setters.current.get(k);
        if (!set) {
            set = (el) => {
                if (el)
                    els.current.set(k, el);
                else
                    els.current.delete(k);
                assign(own.current.get(k), el);
            };
            setters.current.set(k, set);
        }
        return set;
    };
    const reset = useCallback(() => setTried(false), []);
    const error = (k: K): string => { const problem = tried && problems[k]; return typeof problem === "string" ? problem : ""; };
    const idOf = (k: K) => `${base}${k}-error`;
    return {
        tried,
        error,
        field(k, opts) {
            const message = error(k), hint = opts?.describedBy;
            own.current.set(k, opts?.ref);
            return {
                ref: refOf(k),
                "aria-invalid": message ? true : undefined,
                "aria-describedby": [message ? idOf(k) : "", hint ?? ""].filter(Boolean).join(" ") || undefined,
            };
        },
        message(k, className) {
            const message = error(k);
            return message ? <span id={idOf(k)} className={`ws-field-error${className ? ` ${className}` : ""}`} role="alert">{message}</span> : null;
        },
        stop() {
            const bad = (Object.keys(problems) as K[]).filter((k) => problems[k]);
            if (!bad.length) {
                if (tried)
                    setTried(false);
                return false;
            }
            setTried(true);
            const first = bad.map((k) => els.current.get(k)).filter((el): el is HTMLElement => !!el?.isConnected)
                .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
            if (first)
                focusField(first);
            return true;
        },
        reset,
    };
}
const FOCUSABLE = "input:not([type=hidden]), textarea, select, button, [contenteditable], [tabindex]:not([tabindex='-1'])";
const TYPED = "input:not([type=hidden], [type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=button], [type=submit], [type=reset]), textarea, [contenteditable]:not([contenteditable=false])";
export function focusField(el: HTMLElement) {
    for (let d = el.parentElement?.closest("details"); d; d = d.parentElement?.closest("details"))
        if (!d.open)
            d.open = true;
    const target = el.matches(FOCUSABLE) ? el : el.querySelector<HTMLElement>(FOCUSABLE) ?? el;
    const typing = document.documentElement.hasAttribute("data-ws-touch") && !!(document.activeElement as HTMLElement | null)?.matches?.(TYPED);
    if (!(typing && !target.matches(TYPED)) && document.activeElement !== target && !el.contains(document.activeElement))
        target.focus({ preventScroll: true });
    requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!el.isConnected)
            return;
        const message = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).map((id) => (id ? document.getElementById(id) : null))
            .find((m): m is HTMLElement => !!m?.classList.contains("ws-field-error"));
        let target: HTMLElement = el;
        if (message) {
            let both = el.parentElement;
            while (both && !both.contains(message))
                both = both.parentElement;
            const span = el.getBoundingClientRect().height + message.getBoundingClientRect().height + 48;
            if (both && !/auto|scroll/.test(getComputedStyle(both).overflowY) && both.getBoundingClientRect().height <= span * 2)
                target = both;
            else if (message.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
                target = message;
        }
        revealRow(target, { light: false, margin: 16 });
    }));
}

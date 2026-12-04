"use client";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { recentRefusal } from "./plan-refusal.ts";
import { CONNECTION_RESTORED, connectionOffline, subscribeConnection } from "./connection-status.ts";
export const isOffline = connectionOffline;
export function useOnline(): boolean {
    return useSyncExternalStore(subscribeConnection, () => !connectionOffline(), () => true);
}
export type Trouble = {
    text: string;
    retry?: () => void;
    actions?: {
        label: string;
        run: () => void;
    }[];
    dismiss?: boolean | (() => void);
    tone?: "warn";
};
export const OFFLINE_SAVE = "Offline. That change wasn't saved. Try again when you're back online.";
export const offlineOr = (text: string) => (isOffline() ? OFFLINE_SAVE : recentRefusal() || text);
export function loadTrouble(noun: string): string {
    return isOffline() ? `Offline. This ${noun} will load when you're back online.` : `Couldn't load this ${noun}.`;
}
export function saveTrouble(what: string, said?: string | null): string {
    if (isOffline())
        return OFFLINE_SAVE;
    return said || recentRefusal() || `Couldn't ${what}. Try again.`;
}
export const KEPT_OFFLINE = "Offline. Your changes are kept on this device and will be saved when you're back online.";
export const KEPT_ERROR = "Couldn't save. Your changes are kept on this device and will be saved automatically.";
type Report = (key: string, trouble: Trouble | null) => void;
const Ctx = createContext<Report | null>(null);
export const ToolAlertContext = Ctx;
export function useTrouble(key = "load"): (trouble: Trouble | null) => void {
    const report = useContext(Ctx);
    useEffect(() => () => report?.(key, null), [report, key]);
    return useCallback((trouble: Trouble | null) => report?.(key, trouble), [report, key]);
}
export function useMessageCard(message: string | null | undefined, clear: () => void) {
    const report = useTrouble("message");
    const done = useRef(clear);
    useLayoutEffect(() => { done.current = clear; });
    useEffect(() => { report(message ? { text: message, dismiss: () => done.current() } : null); }, [message, report]);
}
export function useTroubles(): {
    troubles: Map<string, Trouble>;
    report: Report;
} {
    const [troubles, setTroubles] = useState<Map<string, Trouble>>(() => new Map());
    const report = useCallback<Report>((key, trouble) => setTroubles(prev => {
        if (!trouble && !prev.has(key))
            return prev;
        const next = new Map(prev);
        next.delete(key);
        if (trouble)
            next.set(key, trouble);
        return next;
    }), []);
    const current = useRef(troubles);
    useLayoutEffect(() => { current.current = troubles; });
    useEffect(() => {
        const back = () => {
            for (const [key, t] of current.current) {
                if (t.retry)
                    t.retry();
                else if (t.dismiss && t.text.startsWith("Offline.")) {
                    report(key, null);
                    if (typeof t.dismiss === "function")
                        t.dismiss();
                }
            }
        };
        window.addEventListener("online", back);
        window.addEventListener(CONNECTION_RESTORED, back);
        return () => { window.removeEventListener("online", back); window.removeEventListener(CONNECTION_RESTORED, back); };
    }, [report]);
    return { troubles, report };
}
export function ToolAlertCard({ trouble, onDismiss, status }: {
    trouble: Trouble;
    onDismiss?: () => void;
    status?: string;
}) {
    const online = useOnline();
    const card = useRef<HTMLDivElement>(null);
    const [bottom, setBottom] = useState(12);
    useLayoutEffect(() => {
        const host = card.current?.parentElement;
        if (!host)
            return;
        let scroller: HTMLElement | null = null;
        for (let el = host.parentElement; el && el !== document.body; el = el.parentElement) {
            const y = getComputedStyle(el).overflowY;
            if (y === "auto" || y === "scroll") {
                scroller = el;
                break;
            }
        }
        const bar = host.closest(".tw-mobile")?.querySelector<HTMLElement>(":scope > .mt:not(.mt-embedded)") ?? null;
        const place = () => {
            const h = host.getBoundingClientRect();
            const screen = window.visualViewport ? window.visualViewport.offsetTop + window.visualViewport.height : window.innerHeight;
            let floor = Math.min(scroller ? scroller.getBoundingClientRect().bottom : h.bottom, screen);
            const b = bar?.isConnected ? bar.getBoundingClientRect() : null;
            if (b && b.height > 0 && b.top < floor && b.bottom > h.top && b.left < h.right && b.right > h.left)
                floor = b.top;
            const above = host.querySelector<HTMLElement>("[data-alert-above]"), a = above?.getBoundingClientRect();
            const edge = a && a.height > 0 && a.top > h.top + 40 && a.top < floor ? a.top - 8 : floor - 12;
            const next = Math.round(h.bottom - edge);
            setBottom(b => (b === next ? b : next));
        };
        place();
        const ro = new ResizeObserver(place);
        ro.observe(host);
        const above = host.querySelector<HTMLElement>("[data-alert-above]");
        if (above)
            ro.observe(above);
        if (bar)
            ro.observe(bar);
        scroller?.addEventListener("scroll", place, { passive: true });
        window.visualViewport?.addEventListener("resize", place);
        return () => { ro.disconnect(); scroller?.removeEventListener("scroll", place); window.visualViewport?.removeEventListener("resize", place); };
    }, [trouble, online]);
    const dismiss = trouble.dismiss;
    const ok = dismiss ? () => {
        onDismiss?.();
        if (typeof dismiss === "function")
            dismiss();
    } : null;
    const buttons = [...(trouble.retry ? [{ label: "Retry", run: trouble.retry }] : []), ...(trouble.actions ?? []), ...(ok ? [{ label: "OK", run: ok }] : [])];
    if (!online || trouble.text.startsWith("Offline."))
        return null;
    return <div ref={card} className="tool-alert widget-content-alert" data-status={status ?? (trouble.tone === "warn" ? "conflict" : "error")} role="alert" style={{ bottom }}>
    <span>{trouble.text}</span>
    {buttons.length > 0 && <div>{buttons.map(b => <button key={b.label} type="button" onClick={b.run}>{b.label}</button>)}</div>}
  </div>;
}

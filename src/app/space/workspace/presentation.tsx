"use client";
import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode, type RefObject } from "react";
const WAIT_MS = 300;
const WaitElapsed = createContext(false);
type WaitClock = {
    started: number | null;
    waits: number;
};
const PresentationActive = createContext(true);
const WaitScope = createContext<WaitClock | null>(null);
export function PresentationSession({ children, identity, active = true }: {
    children: ReactNode;
    identity?: string;
    active?: boolean;
}) {
    const parent = useContext(WaitScope);
    const visible = useContext(PresentationActive) && active;
    const clock = useMemo<WaitClock>(() => ({ started: parent?.started ?? null, waits: 0 }), [parent, identity]);
    return <PresentationActive.Provider value={visible}><WaitScope.Provider value={clock}>{children}</WaitScope.Provider></PresentationActive.Provider>;
}
export function PresentationWait({ children }: {
    children: ReactNode;
}) {
    const parentElapsed = useContext(WaitElapsed);
    const clock = useContext(WaitScope);
    const active = useContext(PresentationActive);
    const [elapsed, setElapsed] = useState(false);
    useLayoutEffect(() => {
        if (!active)
            return;
        const started = performance.now();
        if (clock) {
            clock.started ??= performance.now();
            clock.waits++;
        }
        let timeout = 0;
        const schedule = () => {
            window.clearTimeout(timeout);
            if (!active || document.hidden)
                return;
            const remaining = WAIT_MS - (performance.now() - (clock?.started ?? started));
            if (parentElapsed || remaining <= 0)
                setElapsed(true);
            else {
                setElapsed(false);
                timeout = window.setTimeout(() => setElapsed(true), remaining);
            }
        };
        schedule();
        document.addEventListener("visibilitychange", schedule);
        return () => {
            window.clearTimeout(timeout);
            document.removeEventListener("visibilitychange", schedule);
            if (clock) {
                clock.waits--;
                queueMicrotask(() => {
                    if (!clock.waits)
                        clock.started = null;
                });
            }
        };
    }, [clock, parentElapsed, active]);
    return active && (parentElapsed || elapsed)
        ? <WaitElapsed.Provider value={true}>{children}</WaitElapsed.Provider>
        : null;
}
export function presentationPending(root: HTMLElement) {
    return Array.from(root.querySelectorAll("[data-presentation-pending]"))
        .some(marker => !marker.parentElement?.closest("[inert], [hidden]"));
}
export function observePresentation(root: HTMLElement, ready: () => boolean, present: () => void, waitForContent = true) {
    let disposed = false;
    const observer = new MutationObserver(check);
    function check() {
        if (disposed || !ready() || waitForContent && presentationPending(root))
            return;
        disposed = true;
        observer.disconnect();
        present();
    }
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "inert", "aria-hidden", "data-presentation-pending"] });
    check();
    return () => { disposed = true; observer.disconnect(); };
}
export function whenPresented(element: HTMLElement, action: () => void): () => void {
    const host = element.closest<HTMLElement>("[data-preparing]");
    if (!host) {
        action();
        return () => { };
    }
    const previous = document.activeElement;
    const cleanup = () => {
        host.removeEventListener("itsha-presented", present);
        host.removeEventListener("itsha-presentation-cancelled", cleanup);
    };
    const present = () => {
        cleanup();
        if (element.isConnected && (document.activeElement === previous || document.activeElement === document.body)) {
            whenPresented(element, action);
        }
    };
    host.addEventListener("itsha-presented", present, { once: true });
    host.addEventListener("itsha-presentation-cancelled", cleanup, { once: true });
    return cleanup;
}
export function useSurfacePresentation(ref: RefObject<HTMLElement | null>, active: boolean, identity?: string) {
    useLayoutEffect(() => {
        const surface = ref.current;
        if (!surface || !active)
            return;
        surface.dataset.preparing = "";
        const stop = observePresentation(surface, () => true, () => {
            delete surface.dataset.preparing;
            surface.dispatchEvent(new Event("itsha-presented"));
        });
        return () => {
            stop();
            if (surface.hasAttribute("data-preparing"))
                surface.dispatchEvent(new Event("itsha-presentation-cancelled"));
            delete surface.dataset.preparing;
        };
    }, [ref, active, identity]);
}

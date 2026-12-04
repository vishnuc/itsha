"use client";
import { useEffect, useRef, useState } from "react";
import { useWidget } from "./widget-context.tsx";
const SHOW_AFTER = 1000, MIN_SHOWN = 500, SAVED_FOR = 1400;
export function SaveStatus() {
    const widget = useWidget();
    const status = widget?.contentSync?.status ?? "saved";
    const active = widget?.visible ?? widget?.active ?? true;
    const [phase, setPhase] = useState<"idle" | "saving" | "saved">("idle");
    const since = useRef(0);
    useEffect(() => {
        if (!active) {
            since.current = 0;
            setPhase("idle");
            return;
        }
        if (status !== "pending" && !since.current)
            return;
        let timers: number[] = [];
        const clear = () => { timers.forEach(window.clearTimeout); timers = []; };
        const sync = () => {
            clear();
            if (document.hidden) {
                since.current = 0;
                setPhase("idle");
                return;
            }
            if (status === "pending") {
                timers.push(window.setTimeout(() => { since.current = Date.now(); setPhase("saving"); }, SHOW_AFTER));
                return;
            }
            if (!since.current)
                return;
            const wait = Math.max(0, since.current + MIN_SHOWN - Date.now());
            timers.push(window.setTimeout(() => setPhase(p => p === "saving" ? (status === "saved" ? "saved" : "idle") : p), wait), window.setTimeout(() => { since.current = 0; setPhase(p => p === "saved" ? "idle" : p); }, wait + SAVED_FOR));
        };
        sync();
        document.addEventListener("visibilitychange", sync);
        return () => { clear(); document.removeEventListener("visibilitychange", sync); };
    }, [status, active]);
    const shown = status === "error" ? { text: "Not saved", warn: true } : status === "conflict" ? { text: "Needs review", warn: true }
        : phase === "saving" ? { text: "Saving…", busy: true } : phase === "saved" ? { text: "Saved" } : null;
    return <span className={`save-status${shown ? " on" : ""}`} data-tone={shown && "warn" in shown ? "warn" : undefined} role="status" aria-live="polite">
    {shown && "busy" in shown && <svg className="spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.2-8.55"/></svg>}
    {shown && "warn" in shown && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>}
    {shown?.text ?? ""}
  </span>;
}

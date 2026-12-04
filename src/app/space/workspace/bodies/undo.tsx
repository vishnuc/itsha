"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import BusyLabel from "../BusyLabel.tsx";
import "./undo.css";
const HOLD_MS = 6000;
export type Undo = {
    text: string;
    run: () => Promise<unknown>;
};
export function useUndo() {
    const [job, setJob] = useState<Undo | null>(null);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        if (!job || busy)
            return;
        const t = window.setTimeout(() => setJob(null), HOLD_MS);
        return () => window.clearTimeout(t);
    }, [job, busy]);
    const arm = useCallback((next: Undo | null) => { setJob(next); setBusy(false); setFailed(false); }, []);
    const fire = useCallback(async () => {
        if (!job || busy)
            return;
        setBusy(true);
        setFailed(false);
        try {
            const result = await job.run();
            if (result === false)
                setFailed(true);
            else
                setJob(current => current === job ? null : current);
        }
        catch {
            setFailed(true);
        }
        finally {
            setBusy(false);
        }
    }, [job, busy]);
    const node: ReactNode = job ? (<div className="wu" role="status">
      <span className="wu-text">{failed ? "Couldn’t undo. Try again." : job.text}</span>
      
      <button type="button" className="wu-btn" aria-busy={busy || undefined} onClick={() => void fire()}><BusyLabel busy={busy} label="Undo" busyLabel="Undoing…"/></button>
      <button type="button" className="wu-x" title="Dismiss" aria-label="Dismiss" onClick={() => setJob(null)}>✕</button>
    </div>) : null;
    return { arm, node };
}

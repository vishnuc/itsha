"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { WIcon } from "../../WIcon.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import "../undo.css";
const HOLD_MS = 6000;
export type NoteUndo = {
    text: string;
    run: () => Promise<boolean>;
};
export function useNoteUndo(onFail: (message: string) => void) {
    const [job, setJob] = useState<NoteUndo | null>(null);
    const running = useRef(false);
    useEffect(() => {
        if (!job)
            return;
        const t = window.setTimeout(() => setJob(null), HOLD_MS);
        return () => window.clearTimeout(t);
    }, [job]);
    const arm = useCallback((next: NoteUndo | null) => setJob(next), []);
    const fire = () => {
        if (!job || running.current)
            return;
        running.current = true;
        setJob(null);
        void job.run().then((ok) => {
            if (!ok)
                onFail("Couldn’t undo that. Try again from a copy if you downloaded one.");
        })
            .catch(() => onFail("Couldn’t undo that."))
            .finally(() => { running.current = false; });
    };
    const node: ReactNode = job ? (<div className="wu" role="status">
      <span className="wu-text">{job.text}</span>
      <button type="button" className="wu-btn" {...keepKeyboard} onClick={fire}>Undo</button>
      <button type="button" className="wu-x" title="Dismiss" aria-label="Dismiss" {...keepKeyboard} onClick={() => setJob(null)}><WIcon d="M6 6l12 12M18 6 6 18"/></button>
    </div>) : null;
    return { arm, node };
}

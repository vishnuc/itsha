"use client";
import { useRef, useState, type ReactNode } from "react";
import { ButtonRow } from "./studio/Studio.tsx";
export function useLeaveGuard(dirty: boolean, leave: () => void, what: string) {
    const [asking, setAsking] = useState(false);
    const [nudge, setNudge] = useState(0);
    const pending = useRef<(() => void) | null>(null);
    const requestWithAction = (afterLeave?: () => void) => {
        pending.current = afterLeave ?? null;
        if (!dirty) {
            (afterLeave ?? leave)();
            return;
        }
        setAsking(true);
        setNudge((n) => n + 1);
        try {
            if (matchMedia("(pointer: coarse)").matches)
                navigator.vibrate?.(30);
        }
        catch { }
    };
    const request = () => requestWithAction();
    const bar: ReactNode = asking ? <div key={`leave-${nudge}`} className="todo-create-actions tc-leave" role="group" aria-label={`Discard ${what}?`}>
    <span className="tc-leave-q"><b>Discard {what}?</b><small>What you entered will be lost.</small></span>
    <ButtonRow align="end"><button type="button" className="tf-no" autoFocus onClick={(e) => { e.preventDefault(); pending.current = null; setAsking(false); }}>Keep editing</button>
    <button type="button" className="tf-no tc-discard" onClick={(e) => { e.preventDefault(); (pending.current ?? leave)(); }}>Discard</button></ButtonRow>
  </div> : null;
    return { request, requestWithAction, asking, bar };
}

"use client";
import { useEffect, useRef, useState } from "react";
import { clock } from "../../../../../local/adapters/unit_6dcd04af9482eeee.ts";
import { Slider } from "../studio/Studio.tsx";
export function Position({ id, at, duration, disabled, onSeek }: {
    id: string;
    at: number;
    duration: number;
    disabled: boolean;
    onSeek: (value: number) => void;
}) {
    const [draft, setDraft] = useState<number | null>(null), pending = useRef<number | null>(null);
    const dragging = useRef(false), settle = useRef(0);
    useEffect(() => {
        pending.current = null;
        dragging.current = false;
        setDraft(null);
        return () => window.clearTimeout(settle.current);
    }, [id, disabled]);
    const commit = () => {
        window.clearTimeout(settle.current);
        dragging.current = false;
        const value = pending.current;
        pending.current = null;
        if (value !== null && !disabled)
            onSeek(value);
    };
    const value = Math.min(duration, draft ?? at);
    return <div className="va-timeline">
    <Slider bare label="Affirmation position" min={0} max={Math.max(.01, duration)} step={.1} value={value} disabled={disabled} inputProps={{ "aria-valuetext": `${clock(value)} of ${clock(duration)}`, onPointerDown: () => { dragging.current = true; }, onPointerUp: commit,
            onKeyUp: commit, onBlur: commit, onPointerCancel: () => { dragging.current = false; pending.current = null; setDraft(null); } }} onChange={next => {
            pending.current = next;
            setDraft(next);
            if (!dragging.current) {
                window.clearTimeout(settle.current);
                settle.current = window.setTimeout(commit, 180);
            }
        }}/>
    <span aria-live="off">{clock(value)} / {clock(duration)}</span>
  </div>;
}

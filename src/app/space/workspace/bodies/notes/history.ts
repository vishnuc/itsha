"use client";
import { useRef, useState } from "react";
export function useBodyHistory(value: string, onChange: (value: string) => void) {
    const memory = useRef({ value, before: [] as string[], after: [] as string[], typedAt: 0 });
    const [, redraw] = useState(0);
    const h = memory.current;
    if (value !== h.value) {
        h.value = value;
        h.before = [];
        h.after = [];
        h.typedAt = 0;
    }
    const change = (next: string, discrete = false) => {
        if (next === h.value)
            return;
        const now = Date.now();
        if (discrete || !h.typedAt || now - h.typedAt > 600 || h.after.length) {
            h.before.push(h.value);
            if (h.before.length > 60)
                h.before.shift();
        }
        h.after = [];
        h.value = next;
        h.typedAt = discrete ? 0 : now;
        onChange(next);
        redraw(n => n + 1);
    };
    const step = (redo: boolean) => {
        const source = redo ? h.after : h.before, destination = redo ? h.before : h.after;
        const next = source.pop();
        if (next === undefined)
            return;
        destination.push(h.value);
        h.value = next;
        h.typedAt = 0;
        onChange(next);
        redraw(n => n + 1);
    };
    return { change, undo: () => step(false), redo: () => step(true), canUndo: !!h.before.length, canRedo: !!h.after.length,
        boundary: () => { h.typedAt = 0; } };
}

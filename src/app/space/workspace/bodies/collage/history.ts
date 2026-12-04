"use client";
import { useState, type SetStateAction } from "react";
import { useKeptState } from "../image-convert/queue-tools.tsx";
export function useHistory<T>(initial: T, keep?: string, slot = "history") {
    const [own] = useState(() => `history:${crypto.randomUUID()}`);
    const [box] = useKeptState(keep ?? own, slot, { live: initial, past: [] as T[], future: [] as T[], group: { key: "", at: 0 } });
    const [value, render] = useState(box.live);
    function set(next: SetStateAction<T>, key = "edit") {
        const result = typeof next === "function" ? (next as (previous: T) => T)(box.live) : next;
        if (result === box.live)
            return;
        const now = Date.now();
        if (key !== box.group.key || !key.startsWith("gesture:") && now - box.group.at > 450)
            box.past = [...box.past.slice(-29), box.live];
        box.group = { key, at: now };
        box.future = [];
        box.live = result;
        render(result);
    }
    function undo() {
        const previous = box.past.pop();
        if (previous === undefined)
            return;
        box.future.push(box.live);
        box.live = previous;
        box.group.key = "";
        render(previous);
    }
    function redo() {
        const next = box.future.pop();
        if (next === undefined)
            return;
        box.past.push(box.live);
        box.live = next;
        box.group.key = "";
        render(next);
    }
    function reset(next: T) { box.past = []; box.future = []; box.group.key = ""; box.live = next; render(next); }
    return { value, set, undo, redo, reset, canUndo: box.past.length > 0, canRedo: box.future.length > 0 };
}

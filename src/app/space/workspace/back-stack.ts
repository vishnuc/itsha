"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
const KEY = "itshaBack";
type Entry = {
    id: number;
    layer: number;
    run: () => void;
};
const entries: Entry[] = [];
let seq = 0, depth = 0, popping = false, listening = false, waiting = false;
const hrefs: string[] = [];
const touch = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
const activated = () => (navigator as Navigator & {
    userActivation?: {
        isActive: boolean;
    };
}).userActivation?.isActive ?? true;
const depthOf = (state: unknown) => { const n = (state as Record<string, unknown> | null)?.[KEY]; return typeof n === "number" && n > 0 ? n : 0; };
function top(): Entry | null {
    let best: Entry | null = null;
    for (const e of entries)
        if (!best || e.layer > best.layer || (e.layer === best.layer && e.id > best.id))
            best = e;
    return best;
}
export function runBack(): boolean {
    const entry = top();
    if (!entry)
        return false;
    entry.run();
    return true;
}
function waitForTap() {
    if (waiting)
        return;
    waiting = true;
    const arm = () => {
        waiting = false;
        for (const t of ["pointerup", "click", "keydown"])
            window.removeEventListener(t, arm, true);
        sync();
    };
    for (const t of ["pointerup", "click", "keydown"])
        window.addEventListener(t, arm, true);
}
function sync() {
    if (!touch() || popping)
        return;
    if (depth > entries.length) {
        if (depthOf(history.state) !== depth && hrefs[depth] !== undefined && location.href !== hrefs[depth])
            return;
        popping = true;
        history.go(entries.length - depth);
        return;
    }
    if (depth < entries.length) {
        if (!activated()) {
            waitForTap();
            return;
        }
        while (depth < entries.length) {
            depth += 1;
            history.pushState({ ...(history.state ?? {}), [KEY]: depth }, "");
            hrefs[depth] = location.href;
        }
    }
}
function onPop(e: PopStateEvent) {
    const at = depthOf(e.state);
    if (popping) {
        popping = false;
        depth = at;
        sync();
        return;
    }
    if (at >= depth) {
        depth = at;
        sync();
        return;
    }
    depth = at;
    top()?.run();
    window.setTimeout(sync, 80);
}
export function addBack(layer: number, run: () => void): () => void {
    if (typeof window === "undefined")
        return () => { };
    if (!listening) {
        listening = true;
        window.addEventListener("popstate", onPop);
    }
    const entry: Entry = { id: ++seq, layer, run };
    entries.push(entry);
    sync();
    return () => {
        const i = entries.indexOf(entry);
        if (i >= 0)
            entries.splice(i, 1);
        window.setTimeout(sync, 80);
    };
}
export const BACK_LAYER = { tool: 1, page: 2, options: 3, shell: 10 } as const;
export function useBack(on: boolean, run: () => void, layer: number) {
    const latest = useRef(run);
    useLayoutEffect(() => { latest.current = run; });
    useEffect(() => (on ? addBack(layer, () => latest.current()) : undefined), [on, layer]);
}

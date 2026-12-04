"use client";
import { useEffect, useRef } from "react";
import { currentNamespace } from "../../../persist.ts";
export type SavedTool = {
    id: string;
    name: string;
    kind: string;
    preset: string;
    basedOn: string;
};
export async function savedTools(kind: string, signal: AbortSignal): Promise<SavedTool[]> {
    const res = await fetch("/api/v1/tools", { credentials: "same-origin", signal });
    if (!res.ok)
        throw new Error("Saved apps could not load. Try again when connected.");
    const data = await res.json() as {
        tools?: unknown;
    };
    if (!Array.isArray(data.tools))
        throw new Error("Saved apps could not load.");
    return data.tools.filter((t): t is Record<string, unknown> => !!t && typeof t === "object").filter(t => t.kind === kind && typeof t.id === "string" && /^t_[a-z0-9]{1,40}$/.test(t.id)).slice(0, 500).map(t => ({ id: t.id as string, name: typeof t.name === "string" ? t.name.slice(0, 120) : kind, kind, preset: typeof t.preset === "string" ? t.preset : "", basedOn: typeof t.basedOn === "string" ? t.basedOn : "" }));
}
export function useSavedRead() {
    const ticket = useRef<AbortController | null>(null);
    useEffect(() => () => ticket.current?.abort(), []);
    return async <T,>(work: (signal: AbortSignal) => Promise<T>, apply: (result: T) => void, fail: (message: string) => void) => {
        ticket.current?.abort();
        const ctrl = new AbortController(), namespace = currentNamespace();
        ticket.current = ctrl;
        const safe = () => !ctrl.signal.aborted && namespace === currentNamespace();
        try {
            const value = await work(ctrl.signal);
            if (safe())
                apply(value);
        }
        catch (e) {
            if (safe())
                fail(e instanceof Error ? e.message : "This saved app could not load.");
        }
    };
}

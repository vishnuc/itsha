"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cleanOptions, type ToolKind, type ToolOptions } from "../tools.ts";
import { OFFLINE_SAVE, isOffline, saveTrouble, useTrouble } from "../tool-alert.tsx";
import { act } from "./tools-api.ts";
import { EditorNotice } from "./EditorNotice.tsx";
export const SLOW_SAVE_MS = 400;
export function useToolOptions(kind: ToolKind, inRef: string, initial: ToolOptions) {
    const [opts, paint] = useState(initial);
    const [status, setStatus] = useState<"" | "saving" | "saved" | "failed">("");
    const [slow, setSlow] = useState(false);
    const value = useRef(initial), confirmed = useRef(initial);
    const version = useRef(0), pending = useRef(0), queue = useRef<Promise<boolean>>(Promise.resolve(true));
    const runFailed = useRef(false), lastRunSaved = useRef(true);
    const slowTimer = useRef(0);
    const mounted = useRef(true);
    const trouble = useTrouble("options");
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; window.clearTimeout(slowTimer.current); }; }, []);
    const receiveOptions = useCallback((next: ToolOptions, readVersion: number) => {
        if (pending.current || readVersion !== version.current)
            return;
        value.current = confirmed.current = next;
        paint(next);
    }, []);
    const configure = useCallback((patch: Record<string, unknown>, allowed: boolean, onSaved: () => void, extra?: Record<string, unknown>) => {
        if (!allowed)
            return Promise.resolve(false);
        const wanted = cleanOptions(kind, { ...value.current, ...patch });
        if (JSON.stringify(wanted) === JSON.stringify(value.current))
            return Promise.resolve(true);
        const revision = ++version.current;
        value.current = wanted;
        if (!pending.current) {
            runFailed.current = false;
            window.clearTimeout(slowTimer.current);
            slowTimer.current = window.setTimeout(() => {
                if (mounted.current && pending.current)
                    setSlow(true);
            }, SLOW_SAVE_MS);
        }
        pending.current += 1;
        paint(wanted);
        setStatus("saving");
        const job = queue.current.catch(() => true).then(async () => {
            let accepted = false;
            try {
                const reply = await act({ do: "update", tool: kind, in: inRef, data: { ...extra, options: patch } });
                const saved = reply?.data.tool as {
                    options?: ToolOptions;
                } | undefined;
                accepted = !!saved?.options;
                if (saved?.options)
                    confirmed.current = saved.options;
                else {
                    const repair = await act({ do: "read", tool: kind, in: inRef });
                    const canonical = (repair?.data.tool as {
                        options?: ToolOptions;
                    } | undefined)?.options;
                    if (canonical) {
                        confirmed.current = canonical;
                        accepted = JSON.stringify(cleanOptions(kind, { ...canonical, ...patch })) === JSON.stringify(cleanOptions(kind, canonical));
                    }
                }
            }
            finally {
                pending.current -= 1;
            }
            if (!accepted)
                runFailed.current = true;
            if (mounted.current && revision === version.current) {
                value.current = confirmed.current;
                paint(confirmed.current);
                setStatus(accepted ? "saved" : "failed");
            }
            if (!pending.current) {
                window.clearTimeout(slowTimer.current);
                lastRunSaved.current = !runFailed.current;
                if (mounted.current) {
                    setSlow(false);
                    trouble(runFailed.current ? { text: saveTrouble("save that setting"), dismiss: true } : null);
                }
            }
            if (accepted)
                onSaved();
            return accepted;
        });
        queue.current = job;
        return job;
    }, [kind, inRef, trouble]);
    const settled = useCallback(async () => {
        if (!pending.current)
            return true;
        while (pending.current)
            await queue.current.catch(() => false);
        return lastRunSaved.current;
    }, []);
    return { opts, receiveOptions, configure, status, slow, settled, version, pending };
}
export function ToolSaveStatus({ status }: {
    status: "" | "saving" | "saved" | "failed";
}) {
    const [slow, setSlow] = useState(false);
    useEffect(() => {
        if (status !== "saving")
            return;
        const timer = window.setTimeout(() => setSlow(true), SLOW_SAVE_MS);
        return () => { window.clearTimeout(timer); setSlow(false); };
    }, [status]);
    const failed = status === "failed", shown = failed || (slow && status === "saving");
    const failText = useMemo(() => (failed ? (isOffline() ? OFFLINE_SAVE : "Couldn't save that setting. Try again.") : ""), [failed]);
    return <EditorNotice><p className={`to-save-status${failed ? " failed" : ""}`} role="status" aria-hidden={!shown} style={shown ? undefined : { visibility: "hidden" }}>
    {failed ? failText : shown ? "Saving…" : "\u00a0"}
  </p></EditorNotice>;
}

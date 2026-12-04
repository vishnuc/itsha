"use client";
import { registerListAlias } from "../list-sync.ts";
import { noteRefusal } from "../plan-refusal.ts";
import { appLimitRefusal, openAppLimit } from "../tools-store.ts";
export type Reply = {
    status: "done" | "choose" | "error";
    text: string;
    data: Record<string, unknown>;
};
export const tz = () => new Date().getTimezoneOffset();
export const timeZone = (): string | undefined => {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
    }
    catch {
        return undefined;
    }
};
export async function act(body: Record<string, unknown>, signal?: AbortSignal, onError?: (message: string) => void): Promise<Reply | null> {
    try {
        const payload = JSON.stringify(body);
        const res = await fetch("/api/v1/do", {
            method: "POST",
            headers: { "content-type": "application/json" },
            credentials: "same-origin",
            body: payload,
            keepalive: body.tool === "note" && body.do === "update" && new TextEncoder().encode(payload).length < 60000,
            signal,
        });
        const r = (await res.json()) as Reply & {
            error?: string;
        };
        if (!res.ok || r?.status !== "done") {
            if (res.status === 402)
                noteRefusal(r?.text);
            if (body.do === "create") {
                const limit = appLimitRefusal(res.status, { ...r, data: { code: typeof r?.data?.code === "string" ? r.data.code : undefined } });
                if (limit && !limit.gated)
                    openAppLimit(limit);
            }
            const message = r?.text ?? r?.error;
            if (message)
                onError?.(message);
            return null;
        }
        const tool = r?.data?.tool as {
            id?: string;
            kind?: string;
        } | undefined;
        if (r?.status === "done" && tool?.id && typeof body.tool === "string" && typeof body.in === "string") {
            registerListAlias(tool.kind ?? body.tool, body.in, tool.id);
        }
        return r && r.status === "done" ? r : null;
    }
    catch {
        return null;
    }
}
export async function dragAct(body: Record<string, unknown>): Promise<Reply> {
    let message = "";
    const result = await act(body, undefined, text => { message = text; });
    if (!result)
        throw new Error(message || (body.do === "read" ? "Could not load this list. Try again when you’re online." : "The request could not be confirmed. Refresh the list before trying again."));
    return result;
}

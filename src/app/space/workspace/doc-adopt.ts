"use client";
import { refreshTools } from "./tools-store.ts";
export async function adoptPanel(spaceId: string, tid: string): Promise<{
    toolId: string | null;
} | null> {
    try {
        const res = await fetch("/api/v1/tools/adopt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ space: spaceId, tab: tid }) });
        if (!res.ok)
            return null;
        const { panels } = await res.json() as {
            panels?: Record<string, string | null>;
        };
        return panels && tid in panels ? { toolId: panels[tid] } : null;
    }
    catch {
        return null;
    }
}
let recovering: Promise<void> | null = null;
export function recoverClosedDocs(namespace: string) {
    const flag = `${namespace}docs_recovered`;
    try {
        if (localStorage.getItem(flag))
            return;
    }
    catch {
        return;
    }
    recovering ??= fetch("/api/v1/tools/adopt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ recover: true }) })
        .then(async (res) => {
        if (!res.ok)
            return;
        const { made } = await res.json() as {
            made?: number;
        };
        try {
            localStorage.setItem(flag, "1");
        }
        catch { }
        if (made)
            await refreshTools();
    })
        .catch(() => { })
        .finally(() => { recovering = null; });
}

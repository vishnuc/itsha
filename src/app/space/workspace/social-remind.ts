"use client";
import { dragAct, tz } from "./bodies/tools-api.ts";
import { knownTools, refreshToolsAuthoritative, noteTool } from "./tools-store.ts";
import { notifyList, listKindKey } from "./list-sync.ts";
import { me } from "../../../local/adapters/unit_4be34e7efb0605ac.ts";
import type { ToolSummary } from "./tools.ts";
import type { Local_0e42875736f9 } from "./social-content.ts";
export type Local_36ce90fec703 = NonNullable<Local_0e42875736f9["remind"]>;
let tail: Promise<unknown> = Promise.resolve();
function serial<T>(work: () => Promise<T>): Promise<T> {
    const next = tail.then(work, work);
    tail = next.catch(() => undefined);
    return next;
}
export function local_ce64eef131ba({ title, at, existing }: {
    title: string;
    at: number;
    existing?: Local_36ce90fec703;
}): Promise<Local_36ce90fec703> {
    const account = me();
    return serial(async () => {
        const current = () => {
            if (me() !== account)
                throw Error("Your account changed. Try again.");
        };
        current();
        if (!Number.isSafeInteger(at) || at <= 0)
            throw Error("Choose a valid reminder time.");
        const text = `Post: ${title.trim().slice(0, 200)}`;
        if (existing) {
            await dragAct({ do: "update", tool: "reminder", in: existing.tool, data: { match: existing.item, text, at, done: false, tz: tz() } });
            current();
            notifyList(listKindKey("reminder"));
            return { ...existing, at };
        }
        await refreshToolsAuthoritative();
        current();
        let tool = knownTools().find(t => t.kind === "reminder" && t.name === "Social posts");
        if (!tool) {
            const made = await dragAct({ do: "create", tool: "reminder", data: { name: "Social posts", preset: "custom", options: {} } });
            current();
            tool = made.data.tool as ToolSummary | undefined;
            if (!tool?.id)
                throw Error("Could not create the Social posts reminders app.");
            noteTool(tool);
        }
        current();
        const result = await dragAct({ do: "add", tool: "reminder", in: tool.id, data: { items: [{ text, at, repeat: null }], tz: tz() } });
        current();
        const item = (result.data.items as {
            id: string;
        }[] | undefined)?.[0]?.id;
        if (!item)
            throw Error("Could not save the post reminder.");
        notifyList(listKindKey("reminder"));
        return { tool: tool.id, item, at };
    });
}
export function local_7135b50f825e(ref: Local_36ce90fec703): Promise<void> {
    const account = me();
    return serial(async () => {
        if (me() !== account)
            throw Error("Your account changed. Try again.");
        await dragAct({ do: "remove", tool: "reminder", in: ref.tool, data: { match: ref.item } });
        notifyList(listKindKey("reminder"));
        if (me() !== account)
            throw Error("Your account changed. Try again.");
    });
}

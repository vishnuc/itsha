"use client";
import { KIND_LABEL, TOOL_NAME_MAX, lowerLabel, presetIn, templateOf, type ToolKind, type ToolSummary } from "../tools.ts";
import { rememberTool } from "../tool-names.ts";
import { knownTool, refreshTools } from "../tools-store.ts";
import { listKindKey, notifyList } from "../list-sync.ts";
import { PanelRename } from "./PanelRename.tsx";
const isList = (kind: ToolKind) => kind === "todo" || kind === "reminder";
export async function renameTool(kind: ToolKind, toolId: string, name: string) {
    const response = await fetch("/api/v1/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ do: "update", tool: kind, in: toolId, data: { name } }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.status !== "done" || !data.data?.tool)
        throw Error(data.text || "The name could not be saved.");
    rememberTool(data.data.tool);
    if (isList(kind))
        notifyList(listKindKey(kind));
    void refreshTools();
}
export function renameToolCopy(kind: ToolKind, tool?: Pick<ToolSummary, "kind" | "preset" | "basedOn" | "options">) {
    if (isList(kind))
        return { label: "Rename list", heading: "Rename list", field: "List name" };
    const template = kind === "note" && tool?.kind === kind ? templateOf(tool) : null;
    const own = template ? presetIn(kind, template)?.noun : undefined;
    const noun = own ?? (kind === "youtube" ? "YouTube" : lowerLabel(KIND_LABEL[kind]));
    return { label: `Rename ${noun}`, heading: `Rename ${noun}`, field: own?.endsWith("library") ? "Library name" : "Name" };
}
export default function RenameTool({ kind, toolId, name }: {
    kind: ToolKind;
    toolId: string;
    name: string;
}) {
    return <PanelRename {...renameToolCopy(kind, knownTool(toolId))} name={name} max={TOOL_NAME_MAX} onSave={next => renameTool(kind, toolId, next)}/>;
}

"use client";
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { offlineOr, useMessageCard } from "../tool-alert.tsx";
import { TOOL_NAME_MAX, isListView, toolIcon, type ToolOptions, type ToolSummary } from "../tools.ts";
import { knownLayout, noteTool, removeTools } from "../tools-store.ts";
import { WIcon } from "../WIcon.tsx";
import { AppArt } from "../AppArt.tsx";
import { toolArt } from "../app-art.ts";
import { RowMenu } from "./RowMenu.tsx";
import { renameTool, renameToolCopy } from "./RenameTool.tsx";
const layoutOptions = (id: string): ToolOptions | undefined => { const view = knownLayout(id); return isListView(view) ? { listView: view } : undefined; };
export function useStars() {
    const [starring, setStarring] = useState(new Map<string, boolean>());
    const pending = useRef(new Set<string>());
    const [error, setError] = useState("");
    useMessageCard(error, () => setError(""));
    async function star(tool: ToolSummary) {
        if (pending.current.has(tool.id))
            return;
        pending.current.add(tool.id);
        setStarring(current => new Map(current).set(tool.id, !tool.favourite));
        setError("");
        try {
            const response = await fetch(`/api/v1/tools/${encodeURIComponent(tool.id)}`, {
                method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ favourite: !tool.favourite }),
            });
            if (!response.ok)
                throw Error();
            const result = await response.json() as {
                tool: ToolSummary;
            };
            noteTool(result.tool);
        }
        catch {
            setError(offlineOr("Could not change this favorite. Try again."));
        }
        finally {
            pending.current.delete(tool.id);
            setStarring(current => { const next = new Map(current); next.delete(tool.id); return next; });
        }
    }
    const apply = useCallback((tools: ToolSummary[]) => starring.size ? tools.map(t => starring.has(t.id) ? { ...t, favourite: starring.get(t.id)! } : t) : tools, [starring]);
    return { starring, star, apply };
}
export type Stars = ReturnType<typeof useStars>;
export function useRowMotion(list: RefObject<HTMLElement | null>, order: string) {
    const positions = useRef(new Map<string, number>());
    useLayoutEffect(() => {
        const next = new Map<string, number>();
        for (const row of list.current?.querySelectorAll<HTMLElement>('[data-saved-tool]') ?? []) {
            const id = row.dataset.savedTool!, top = row.offsetTop, previous = positions.current.get(id);
            next.set(id, top);
            if (previous !== undefined && previous !== top && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                row.getAnimations().forEach(animation => animation.cancel());
                row.animate([{ transform: `translateY(${previous - top}px)` }, { transform: 'translateY(0)' }], { duration: 160, easing: 'ease-out' });
            }
        }
        positions.current = next;
    }, [list, order]);
}
export function SavedToolRow({ tool, tag, canEdit, stars, onOpen }: {
    tool: ToolSummary;
    tag: ReactNode;
    canEdit: boolean;
    stars: Stars;
    onOpen: (tool: ToolSummary, element: Element) => void;
}) {
    const busy = stars.starring.has(tool.id);
    const art = toolArt(tool.kind, tool.preset);
    return <div role="listitem" className="tool-home-entry" data-saved-tool={tool.id}>
    <button type="button" className="tf-row tool-home-row" onClick={e => onOpen(tool, e.currentTarget)}>
      <span className="tool-home-icon">{art ? <AppArt id={art}/> : <WIcon d={toolIcon(tool.kind, tool.options ?? layoutOptions(tool.id), tool.preset)}/>}</span>
      <span className="tf-who"><b>{tool.name}</b>{tag}</span>
    </button>
    <button className="tool-home-star" type="button" disabled={!canEdit || busy} aria-label={`${tool.favourite ? "Unfavorite" : "Favorite"} ${tool.name}`} aria-pressed={tool.favourite} aria-busy={busy} onClick={() => void stars.star(tool)}>
      <WIcon d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>
    </button>
    {canEdit && <RowMenu name={tool.name} disabled={busy} rename={{ ...renameToolCopy(tool.kind, tool), max: TOOL_NAME_MAX, onSave: name => renameTool(tool.kind, tool.id, name) }} remove={{ label: `Delete ${tool.name}`, description: `Permanently delete “${tool.name}” and everything inside it. This affects every panel using this saved app and cannot be undone.`,
                onConfirm: async () => (await removeTools([tool.id])).length === 0 }}/>}
  </div>;
}

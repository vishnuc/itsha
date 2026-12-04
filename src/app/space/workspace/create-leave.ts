"use client";
import { useSyncExternalStore } from "react";
import { NAV_GROUPS, groupLevel, navKey, type NavLevel } from "./panel-nav.ts";
import { savedWidgetGroup } from "./widget-groups.ts";
import { knownTools, subscribeTools } from "./tools-store.ts";
import { bindTool, panelOf, tabOf } from "../../../local/adapters/unit_fe570c1505e40a82.ts";
import type { ToolKind, ToolSummary } from "./tools.ts";
type Target = {
    kind: ToolKind;
    preset: string;
};
export function leaveLevel(target: Target | null, tools: readonly ToolSummary[] = knownTools()): NavLevel {
    if (!target)
        return "root";
    const group = savedWidgetGroup({ kind: target.kind, preset: target.preset });
    if (!NAV_GROUPS.some(g => g.id === group))
        return "root";
    return tools.some(tool => savedWidgetGroup(tool) === group) ? groupLevel(group) : "root";
}
const noSubscribe = () => () => { };
export function useLeaveLevel(target: Target | null, enabled: boolean): NavLevel | null {
    return useSyncExternalStore(enabled ? subscribeTools : noSubscribe, () => enabled ? leaveLevel(target) : null, () => null);
}
export function placeOf(tid: string): {
    panel: string;
    tab: string;
} | null {
    const el = Array.from(document.querySelectorAll<HTMLElement>("[data-tw-tid]")).find(e => e.dataset.twTid === tid) ?? null;
    const panel = panelOf(el), tab = tabOf(el);
    return panel && tab ? { panel, tab } : null;
}
export function showLevelIn(to: string, tid: string): boolean {
    const place = placeOf(tid);
    if (!place)
        return false;
    bindTool(navKey(to), place.panel, place.tab);
    return true;
}

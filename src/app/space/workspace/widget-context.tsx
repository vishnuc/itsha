"use client";
import { createContext, useContext } from "react";
import { currentNamespace, loadWidgets, saveWidgets } from "./persist.ts";
import { spaceSync } from "./spaces.ts";
import type { WidgetState } from "./widget-state.ts";
import { baseKey, byKey } from "./modules.ts";
import { BASE_KEY_OF, LEGACY_KEYS } from "./tools.ts";
import { widgetLabel } from "./tool-names.ts";
export const TOOL_DRAG_FOCUS_EVENT = "itsha-tool-drag-focus";
export function focusToolForDrag(id: string) { window.dispatchEvent(new CustomEvent(TOOL_DRAG_FOCUS_EVENT, { detail: { id } })); }
export const COMPACT_PANEL_WIDTH = 440;
export const WIDE_HEADER_PANEL_WIDTH = 520;
export function compactPanelWidth(wkey: string) {
    const base = baseKey(wkey);
    return LEGACY_KEYS[base]?.kind === "todo"
        ? WIDE_HEADER_PANEL_WIDTH : COMPACT_PANEL_WIDTH;
}
export const WIDGET_EVENT = "itsha-widget-state";
export const Local_2497df22285e = "local_62cde29abbe6";
export const Local_1debe533f731 = "local_0fe7aeac0173";
export const PANEL_APPEARANCE_EVENT = "itsha-panel-appearance";
export const TOOL_OPTIONS_EVENT = "itsha-tool-options";
export type SettingsTarget = {
    local_65edc858a4a2?: "text" | "image" | "video";
    local_92135330bfcf?: string;
    local_4e972a936f6a?: boolean;
    area?: "itsha" | "local_a39a7ffad4a3" | "local_8edcc26c0f6c" | "audio" | "tools" | "local_3e860f41a5ea" | "others" | "local_10182ab855ff" | "backup" | "panel";
    module?: "itsha" | "local_a39a7ffad4a3" | "local_8edcc26c0f6c" | "tools" | "local_3e860f41a5ea" | "others";
    tool?: string;
    widgetId?: string;
    title?: string;
};
export function openSettings(target: SettingsTarget) {
    window.dispatchEvent(new CustomEvent(target.area === 'panel' ? PANEL_APPEARANCE_EVENT : "itsha-open-menu", { detail: { view: "settings", ...target } }));
}
export function openPanelAppearance(wkey: string, tid: string) {
    const kind = LEGACY_KEYS[baseKey(wkey)]?.kind, saved = loadWidgets()[tid];
    const fallback = byKey(wkey)?.name || wkey;
    const title = kind && saved?.toolId && !saved.home ? widgetLabel(`${BASE_KEY_OF[kind]}:${saved.toolId}`, fallback) : widgetLabel(wkey, fallback);
    openSettings({ area: 'panel', widgetId: tid, title, tool: kind ?? (baseKey(wkey) === 'ready' ? 'embed' : wkey === 'flowchart' || wkey === 'drawing' ? 'canvas' : undefined), module: kind ? 'tools' : 'others' });
}
export function updateWidget(id: string, patch: Partial<WidgetState>, namespace = currentNamespace()) {
    if (namespace !== currentNamespace())
        return;
    if (id.startsWith("side:"))
        return;
    const all = loadWidgets();
    all[id] = { ...all[id], ...patch };
    saveWidgets(all);
    spaceSync.touch();
    window.dispatchEvent(new CustomEvent(WIDGET_EVENT, { detail: id }));
}
export const WidgetContext = createContext<{
    id: string;
    wkey: string;
    state: WidgetState;
    update: (patch: Partial<WidgetState>) => void;
    backToHome?: () => void;
    active: boolean;
    visible?: boolean;
    retainActivity?: () => () => void;
    canEdit: boolean;
    contentSync?: import("./use-widget-content.ts").ContentSyncState;
    foreign: boolean;
    mobile?: boolean;
    compact?: boolean;
} | null>(null);
export const useWidget = () => useContext(WidgetContext);

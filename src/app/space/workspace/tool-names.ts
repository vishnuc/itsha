"use client";
import { useSyncExternalStore } from "react";
import { baseKey, byKey, toolOf } from "./modules.ts";
import { KIND_LABEL, KIND_ICON, legacyDocKind, LEGACY_KEYS, PRESET_REF, createTarget, presetName, templateOf, toolIcon, type ToolKind, type ToolOptions } from "./tools.ts";
import { Local_bd975f18c271 } from "../../../local/adapters/unit_8d4d634ab5cefb83.ts";
import { currentNamespace, loadFloats, loadLayout, loadWidgets } from "./persist.ts";
import type { LayoutNode } from "./tree.ts";
import { boardVersion } from "./board-signal.ts";
import { createCopy } from "./tool-create.ts";
import { familyOf, navIcon, navLabel, navTarget } from "./panel-nav.ts";
const names = new Map<string, string>();
const creationNames = new Map<string, string>();
const local_12f5a1e024f9 = new Map<string, {
    key: string;
    name: string;
}>();
const icons = new Map<string, string>();
type KindPreset = {
    kind: ToolKind;
    preset?: string;
};
const toolKinds = new Map<string, KindPreset>();
type Named = {
    id: string;
    name: string;
    kind?: ToolKind;
    preset?: string;
    basedOn?: string;
    options?: ToolOptions;
};
const templateIcon = (t: Named) => (t.kind === "reminder" && t.preset ? toolIcon("reminder", undefined, t.preset) : null);
const kindPreset = (t: Named): KindPreset | undefined => t.kind ? {
    kind: t.kind,
    preset: t.preset === undefined ? undefined : templateOf({ ...t, kind: t.kind, preset: t.preset }) ?? t.preset,
} : undefined;
export const toolKindPreset = (id: string): Readonly<KindPreset> | undefined => toolKinds.get(id);
let version = 0;
const listeners = new Set<() => void>();
let queued = false;
function changed() {
    version++;
    if (queued)
        return;
    queued = true;
    queueMicrotask(() => {
        queued = false;
        for (const listener of listeners)
            listener();
    });
}
const subscribe = (listener: () => void) => {
    if (!listeners.size)
        window.addEventListener('itsha-widget-state', changed);
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
        if (!listeners.size)
            window.removeEventListener('itsha-widget-state', changed);
    };
};
export const useToolLabels = () => useSyncExternalStore(subscribe, () => version, () => 0);
function put(map: Map<string, string>, id: string, name: string) {
    if (map.get(id) === name)
        return;
    map.set(id, name);
    changed();
}
export function resetAccountLabels() {
    names.clear();
    creationNames.clear();
    local_12f5a1e024f9.clear();
    sharedNames.clear();
    roomNames.clear();
    icons.clear();
    toolKinds.clear();
    changed();
}
export function local_c988fa0f5eba(tabId: string, wkey: string, name: string) {
    const id = `${currentNamespace()}${tabId}`, previous = local_12f5a1e024f9.get(id);
    if (previous?.key === wkey && previous.name === name)
        return;
    local_12f5a1e024f9.set(id, { key: wkey, name });
    changed();
}
export function noteCreationName(tabId: string, name: string) {
    const id = `${currentNamespace()}${tabId}`;
    put(creationNames, id, name);
    return () => {
        if (creationNames.get(id) === name) {
            creationNames.delete(id);
            changed();
        }
    };
}
export function setToolNames(tools: Named[]) {
    const nextIcons = new Map(tools.flatMap((t) => { const d = templateIcon(t); return d ? [[t.id, d] as const] : []; }));
    const nextKinds = new Map(tools.flatMap((t) => { const source = kindPreset(t); return source ? [[t.id, source] as const] : []; }));
    const sameIcons = icons.size === nextIcons.size && [...nextIcons].every(([id, d]) => icons.get(id) === d);
    const sameKinds = toolKinds.size === nextKinds.size && [...nextKinds].every(([id, source]) => {
        const previous = toolKinds.get(id);
        return previous?.kind === source.kind && previous?.preset === source.preset;
    });
    if (sameIcons && sameKinds && names.size === tools.length && tools.every(t => names.get(t.id) === t.name))
        return;
    names.clear();
    for (const t of tools)
        names.set(t.id, t.name);
    icons.clear();
    for (const [id, d] of nextIcons)
        icons.set(id, d);
    toolKinds.clear();
    for (const [id, source] of nextKinds)
        toolKinds.set(id, source);
    changed();
}
export function rememberTool(tool: Named) {
    const d = templateIcon(tool);
    if (d && icons.get(tool.id) !== d) {
        icons.set(tool.id, d);
        changed();
    }
    const source = kindPreset(tool), previous = toolKinds.get(tool.id);
    if (source && (previous?.kind !== source.kind || previous?.preset !== source.preset)) {
        toolKinds.set(tool.id, source);
        changed();
    }
    put(names, tool.id, tool.name);
}
export function widgetIcon(wkey: string, fallback: string | undefined): string | undefined {
    const doc = legacyDocKind(wkey);
    if (doc)
        return KIND_ICON[doc];
    const nav = navTarget(wkey);
    if (nav !== null)
        return navIcon(nav);
    const id = toolOf(wkey);
    if (!id)
        return fallback;
    if (id.startsWith(PRESET_REF))
        return LEGACY_KEYS[baseKey(wkey)]?.kind === "reminder" ? toolIcon("reminder", undefined, id.slice(PRESET_REF.length)) : fallback;
    return icons.get(id) ?? fallback;
}
const TRACK_NAMES_KEY = "itsha_track_names_v1";
const trackNames = new Map<string, string>();
let trackLoaded = false;
const loadTracks = () => {
    if (trackLoaded || typeof window === "undefined")
        return;
    trackLoaded = true;
    try {
        for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(TRACK_NAMES_KEY) ?? "{}") as Record<string, unknown>))
            if (typeof v === "string")
                trackNames.set(k, v);
    }
    catch { }
};
export function rememberTrack(ref: string, name: string) {
    loadTracks();
    if (trackNames.get(ref) === name)
        return;
    put(trackNames, ref, name);
    try {
        localStorage.setItem(TRACK_NAMES_KEY, JSON.stringify(Object.fromEntries([...trackNames].slice(-300))));
    }
    catch { }
}
const trackName = (ref: string) => { loadTracks(); return trackNames.get(ref); };
const sharedNames = new Map<string, string>();
export function rememberShared(rows: {
    id: string;
    name: string;
}[] | undefined) {
    for (const t of rows ?? [])
        put(sharedNames, t.id, t.name);
}
const local_63198166fb31 = new Map<string, string>();
const local_76153302481b = new Map<string, string>();
export const local_2662dc653521 = (id: string): string | undefined => local_76153302481b.get(id);
export function local_ac10f8d0c4a7(rows: {
    id: string;
    label: string;
    capability?: string;
}[]) {
    for (const m of rows) {
        put(local_63198166fb31, m.id, m.label);
        if (m.capability)
            put(local_76153302481b, m.id, m.capability);
    }
}
const local_360cf2ead5a6 = new Map<string, string>(Local_bd975f18c271.map((a) => [a.id, a.name]));
export function local_eeb7de9135c4(rows: {
    id: string;
    name: string;
}[]) {
    for (const a of rows)
        put(local_360cf2ead5a6, a.id, a.name);
}
export function local_54dbc4290975(id: string) {
    local_360cf2ead5a6.delete(id);
}
const roomNames = new Map<string, string>();
export function rememberRooms(rows: {
    id: string;
    name: string;
}[]) {
    for (const c of rows)
        put(roomNames, c.id, c.name);
}
export function rememberRoom(id: string, name: string) {
    if (name)
        put(roomNames, id, name);
}
const humanise = (id: string) => id.split(/[-_]/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
let titles: {
    at: string;
    map: Map<string, {
        key: string;
        text: string;
    }>;
} | null = null;
let boardWidgets: {
    at: string;
    all: ReturnType<typeof loadWidgets>;
} | null = null;
const widgetsNow = () => {
    const at = `${currentNamespace()}#${boardVersion()}`;
    if (boardWidgets?.at !== at)
        boardWidgets = { at, all: loadWidgets() };
    return boardWidgets.all;
};
function panelTitle(tabId: string, wkey: string): string | null {
    const at = `${currentNamespace()}#${boardVersion()}`;
    if (titles?.at !== at)
        titles = { at, map: new Map(Object.entries(widgetsNow()).flatMap(([id, w]) => w.title ? [[id, w.title] as const] : [])) };
    const title = titles.map.get(tabId);
    return title && title.key === wkey ? title.text : null;
}
export function widgetLabel(wkey: string, fallback: string, tabId?: string): string {
    if (baseKey(wkey) === "focusmusic")
        return "Background music";
    const creating = tabId ? creationNames.get(`${currentNamespace()}${tabId}`) : undefined;
    if (creating)
        return creating;
    const own = tabId ? panelTitle(tabId, wkey) : null;
    if (own) {
        const placed = toolOf(wkey), usual = placed?.startsWith("m_") ? local_63198166fb31.get(placed.slice(2)) || humanise(placed.slice(2)) : null;
        const answering = tabId ? local_12f5a1e024f9.get(`${currentNamespace()}${tabId}`) : null;
        if (!(usual && local_bcb478256de0(own, usual) && answering?.key === wkey && answering.name !== usual))
            return own;
    }
    const canvas = tabId && /^(flowchart|drawing)$/.test(wkey) ? widgetsNow()[tabId]?.canvas : null;
    if (canvas?.title)
        return canvas.title;
    const active = tabId ? local_12f5a1e024f9.get(`${currentNamespace()}${tabId}`) : null;
    if (active?.key === wkey)
        return active.name;
    if (wkey === "universal")
        return "Universal input";
    const nav = navTarget(wkey);
    if (nav !== null)
        return navLabel(nav);
    const creation = createTarget(wkey);
    const state = tabId ? widgetsNow()[tabId] : undefined;
    const legacy = LEGACY_KEYS[baseKey(wkey)];
    if (state?.home && legacy) {
        const ref = toolOf(wkey);
        return familyOf(legacy.kind, creation?.preset ?? (ref?.startsWith(PRESET_REF) ? ref.slice(PRESET_REF.length) : legacy.preset)).name;
    }
    if (creation) {
        const selected = state?.toolId;
        return selected ? names.get(selected) || sharedNames.get(selected) || fallback : createCopy(creation.kind, creation.preset).title;
    }
    if (wkey.startsWith("ready:")) {
        const kind = legacyDocKind(wkey);
        return kind ? KIND_LABEL[kind] : fallback;
    }
    const id = toolOf(wkey);
    if (!id)
        return fallback;
    ;
    ;
    ;
    ;
    if (wkey.startsWith("workout:") && id.includes("~w_"))
        return trackName(id) || "Workout";
    if (id.startsWith(PRESET_REF)) {
        const kind = LEGACY_KEYS[baseKey(wkey)]?.kind;
        return kind ? presetName(kind, id.slice(PRESET_REF.length)) : fallback;
    }
    if (id.startsWith("c_")) {
        const m = id.split("~")[1];
        return m ? local_63198166fb31.get(m) || humanise(m) : fallback;
    }
    if (id.startsWith("m_")) {
        const m = id.slice(2);
        return local_63198166fb31.get(m) || humanise(m);
    }
    return names.get(id) || sharedNames.get(id) || fallback;
}
export const local_bcb478256de0 = (name: string, base: string) => !!base && new RegExp(`^${base.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?: [2-9]\\d*| 1\\d+)?$`, "i").test(name.trim());
export function spacePanelNames(exceptTid: string): string[] {
    const out: string[] = [];
    const walk = (node: LayoutNode | null | undefined) => {
        if (!node)
            return;
        if (node.t === "w") {
            for (const t of node.tabs)
                if (t.tid !== exceptTid)
                    out.push(widgetLabel(t.w, byKey(t.w)?.name || "App", t.tid));
            return;
        }
        for (const kid of node.kids)
            walk(kid);
    };
    walk(loadLayout());
    for (const win of loadFloats() ?? [])
        walk(win);
    return out;
}

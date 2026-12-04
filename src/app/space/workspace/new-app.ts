"use client";
import { useSyncExternalStore } from "react";
import { currentNamespace, loadWidgets } from "./persist.ts";
import { byKey } from "./modules.ts";
import { LEGACY_KEYS, createTarget, legacyDocKind } from "./tools.ts";
import { createCopy } from "./tool-create.ts";
import { noteCreationName, spacePanelNames, widgetLabel } from "./tool-names.ts";
import { isItshaKey } from "./widget-state.ts";
import { libraryName } from "./planner-library-store.ts";
import { autoCreateOn, uniqueAppName } from "./auto-create.ts";
import { cachedPreferences } from "../../../local/adapters/unit_8636b9f6e4887382.ts";
import { canEditWidget, spaceAccess } from "./space-access.ts";
import { isViewOnly } from "./view-only.ts";
import { updateWidget } from "./widget-context.tsx";
import type { Drag } from "./tree.ts";
const LIBRARY_PRESETS = new Set(["affirmations", "local_4e904c2bdd61", "musicplayer"]);
const isLibraryPresetKey = (key: string) => {
    if (key.includes(":"))
        return false;
    const legacy = LEGACY_KEYS[key];
    return legacy?.kind === "note" && LIBRARY_PRESETS.has(legacy.preset);
};
export type NewApp = {
    name: string;
};
export const asksForAppName = (key: string) => !isItshaKey(key) && !/^focusmusic(:|$)/.test(key);
export function newAppIntent(key: string, name?: string): NewApp | undefined {
    if (!asksForAppName(key))
        return;
    const target = createTarget(key);
    return { name: name || (target ? libraryName(target.preset) || createCopy(target.kind, target.preset).name : widgetLabel(key, byKey(key)?.name || "App")) };
}
const drags = new WeakMap<Drag, NewApp>();
export function newAppDrag(drag: Drag, intent?: NewApp): Drag {
    if (intent)
        drags.set(drag, intent);
    return drag;
}
export const appDragIntent = (drag: Drag) => drags.get(drag);
const pending = new Map<string, {
    key: string;
    intent: NewApp;
    clearLabel: () => void;
}>();
const listeners = new Set<() => void>();
const emit = () => {
    for (const fn of listeners)
        fn();
};
const entryId = (tid: string) => `${currentNamespace()}new-app:${tid}`;
export function beginNewApp(tid: string, key: string, intent?: NewApp) {
    if (!intent || !asksForAppName(key))
        return;
    const prefs = cachedPreferences();
    if (prefs && autoCreateOn(prefs) && !createTarget(key) && !isLibraryPresetKey(key) && !legacyDocKind(key)
        && spaceAccess().access === "owner" && !isViewOnly()) {
        const existing = loadWidgets()[tid];
        if (!existing?.sessionId && canEditWidget(existing?.share)) {
            const named = uniqueAppName(intent.name, spacePanelNames(tid));
            updateWidget(tid, { title: { key, text: named } });
            return;
        }
    }
    const id = entryId(tid);
    pending.get(id)?.clearLabel();
    pending.set(id, { key, intent, clearLabel: noteCreationName(tid, `New ${intent.name}`) });
    emit();
}
export function finishNewApp(tid: string) {
    const id = entryId(tid);
    pending.get(id)?.clearLabel();
    pending.delete(id);
    emit();
}
export function pruneNewApps(tids: Set<string>) {
    const prefix = `${currentNamespace()}new-app:`;
    let changed = false;
    for (const [id, entry] of pending)
        if (id.startsWith(prefix) && !tids.has(id.slice(prefix.length))) {
            entry.clearLabel();
            pending.delete(id);
            changed = true;
        }
    if (changed)
        emit();
}
export function useNewApp(tid: string, key: string) {
    return useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => {
        const entry = pending.get(entryId(tid));
        return asksForAppName(key) && entry?.key === key ? entry.intent : undefined;
    }, () => undefined);
}

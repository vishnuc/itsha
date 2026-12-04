"use client";
import { useSyncExternalStore } from "react";
import { GUEST_ID, isDemoSignedIn } from "../../../../local/adapters/unit_ea991d43e61385a6.ts";
import { freshPreferences, savePreference } from "../../../../local/adapters/unit_8636b9f6e4887382.ts";
import { resetFocus } from "./focus-timer.ts";
import { closeAllWidgets, setWidgetOpen } from "./open-state.ts";
import { forgetOpenSpot } from "./open-drag.ts";
import { FLOATING_WIDGETS_KEY, cleanFloatingWidgets, type WidgetId } from "./widget-set-schema.ts";
const cacheKey = (userId: string) => `itsha_widgets_${userId}`;
const unsentKey = (userId: string) => `itsha_widgets_${userId}_unsent`;
const NONE: readonly WidgetId[] = [];
let account = "";
let on: readonly WidgetId[] = NONE;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
function readCache(userId: string): readonly WidgetId[] {
    try {
        return cleanFloatingWidgets(JSON.parse(localStorage.getItem(cacheKey(userId)) ?? "null")) ?? NONE;
    }
    catch {
        return NONE;
    }
}
function writeCache(userId: string, ids: readonly WidgetId[]) {
    try {
        localStorage.setItem(cacheKey(userId), JSON.stringify(ids));
    }
    catch { }
}
const unsent = (userId: string) => {
    try {
        return localStorage.getItem(unsentKey(userId)) === "1";
    }
    catch {
        return false;
    }
};
const markUnsent = (userId: string, value: boolean) => {
    try {
        if (value)
            localStorage.setItem(unsentKey(userId), "1");
        else
            localStorage.removeItem(unsentKey(userId));
    }
    catch { }
};
const same = (a: readonly WidgetId[], b: readonly WidgetId[]) => a.length === b.length && a.every((id, i) => id === b[i]);
const local = (userId: string) => userId === GUEST_ID && !isDemoSignedIn();
export function bindWidgetAccount(userId: string) {
    if (account === userId)
        return;
    if (account)
        queueMicrotask(closeAllWidgets);
    account = userId;
    const next = userId ? readCache(userId) : NONE;
    if (!same(next, on)) {
        on = next;
        queueMicrotask(notify);
    }
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const widgetAccount = () => account;
export const widgetsOn = () => on;
export function useWidgetsOn(): readonly WidgetId[] {
    return useSyncExternalStore(subscribe, widgetsOn, () => NONE);
}
export function useWidgetOn(id: WidgetId): boolean {
    return useSyncExternalStore(subscribe, () => on.includes(id), () => false);
}
let timer: ReturnType<typeof setTimeout> | undefined;
function send(userId: string) {
    if (!userId || local(userId))
        return;
    markUnsent(userId, true);
    clearTimeout(timer);
    timer = setTimeout(() => {
        timer = undefined;
        if (account !== userId)
            return;
        const ids = [...on];
        savePreference(FLOATING_WIDGETS_KEY, ids).then(() => {
            if (account === userId && same(readCache(userId), ids) && !timer)
                markUnsent(userId, false);
        }, () => { });
    }, 500);
}
export function setWidgetOn(id: WidgetId, value: boolean) {
    if (!account || on.includes(id) === value)
        return;
    const next = cleanFloatingWidgets(value ? [...on, id] : on.filter(other => other !== id)) ?? NONE;
    on = next;
    writeCache(account, next);
    notify();
    send(account);
}
export function removeWidget(id: WidgetId) {
    if (id === "focus-timer")
        resetFocus();
    forgetOpenSpot(id, "big");
    setWidgetOpen(id, false);
    setWidgetOn(id, false);
}
const adopted = new Set<string>();
export function adoptWidgets(userId: string, force = false) {
    if (!userId || local(userId) || (!force && adopted.has(userId)))
        return;
    adopted.add(userId);
    if (unsent(userId)) {
        send(userId);
        return;
    }
    freshPreferences(!force).then(preferences => {
        if (account !== userId || unsent(userId) || timer)
            return;
        const ids = cleanFloatingWidgets(preferences[FLOATING_WIDGETS_KEY]);
        if (!ids || same(ids, on))
            return;
        on = ids;
        writeCache(userId, ids);
        notify();
    }, () => { adopted.delete(userId); });
}

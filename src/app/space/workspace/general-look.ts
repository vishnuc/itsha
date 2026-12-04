"use client";
import { GENERAL_LOOK_KEY, cleanGeneralLook, type ThemeFace } from "./appearance-state.ts";
import { freshPreferences, savePreference } from "../../../local/adapters/unit_8636b9f6e4887382.ts";
import { GUEST_ID, isDemoSignedIn } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import { cacheHoldsBoard, currentNamespace, generalNamespace, hasGeneralLook, loadGeneralLook, saveGeneralLook, spaceLook, spaceNamespace } from "./persist.ts";
type Look = {
    light: ThemeFace;
    dark: ThemeFace;
};
const unsentKey = (userId: string) => generalNamespace(userId) + "unsent";
const unsent = (userId: string) => {
    try {
        return localStorage.getItem(unsentKey(userId)) === "1";
    }
    catch {
        return false;
    }
};
const markUnsent = (userId: string, on: boolean) => {
    try {
        if (on)
            localStorage.setItem(unsentKey(userId), "1");
        else
            localStorage.removeItem(unsentKey(userId));
    }
    catch { }
};
const same = (a: Look, b: Look) => JSON.stringify(a) === JSON.stringify(b);
const local = (userId: string) => userId === GUEST_ID && !isDemoSignedIn();
export function seedGeneralLook(userId: string, spaceId: string) {
    if (!userId || !spaceId || hasGeneralLook(userId))
        return;
    if (currentNamespace() !== spaceNamespace(userId, spaceId) || !cacheHoldsBoard())
        return;
    saveGeneralLook(userId, spaceLook(userId, spaceId));
}
const timers = new Map<string, ReturnType<typeof setTimeout>>();
export function sendGeneralLook(userId: string) {
    if (!userId || local(userId) || !hasGeneralLook(userId))
        return;
    markUnsent(userId, true);
    clearTimeout(timers.get(userId));
    timers.set(userId, setTimeout(() => {
        timers.delete(userId);
        const look = loadGeneralLook(userId);
        savePreference(GENERAL_LOOK_KEY, look).then(() => {
            if (same(loadGeneralLook(userId), look) && !timers.has(userId))
                markUnsent(userId, false);
        }, () => { });
    }, 600));
}
const adopted = new Set<string>();
export function adoptGeneralLook(userId: string, onChange: () => void, force = false) {
    if (!userId || local(userId) || (!force && adopted.has(userId)))
        return;
    adopted.add(userId);
    if (unsent(userId)) {
        if (!force)
            sendGeneralLook(userId);
        return;
    }
    freshPreferences(!force).then((p) => {
        if (unsent(userId))
            return;
        const look = cleanGeneralLook(p[GENERAL_LOOK_KEY]);
        if (!look) {
            if (hasGeneralLook(userId))
                sendGeneralLook(userId);
            else
                adopted.delete(userId);
            return;
        }
        if (same(look, loadGeneralLook(userId)))
            return;
        saveGeneralLook(userId, look);
        onChange();
    }, () => { adopted.delete(userId); });
}

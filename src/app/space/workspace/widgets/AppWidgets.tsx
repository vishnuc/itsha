"use client";
import { useEffect } from "react";
import { useFloatingWidgetRegistration } from "../floating-widget.ts";
import { useToolPrefs } from "../tool-prefs.ts";
import { ITSHA_WIDGET } from "../../../../local/adapters/unit_974f3e591819496b.ts";
import { UNIVERSAL_WIDGET } from "./UniversalWidget.tsx";
import { FOCUS_WIDGET } from "./FocusWidget.tsx";
import { setFocusSound, startFocusEngine } from "./focus-timer.ts";
import { adoptWidgets, useWidgetsOn } from "./widget-set.ts";
import "./widgets.css";
export function AppWidgets({ userId }: {
    userId: string;
}) {
    const on = useWidgetsOn();
    const itsha = on.includes("itsha"), universal = on.includes("universal-input"), focus = on.includes("focus-timer");
    useEffect(() => {
        adoptWidgets(userId);
        const changed = (event: Event) => {
            if ((event as CustomEvent<{
                path?: string;
            }>).detail?.path === "/api/preferences")
                adoptWidgets(userId, true);
        };
        const shown = () => {
            if (document.visibilityState === "visible")
                adoptWidgets(userId, true);
        };
        window.addEventListener("itsha:sync-resource", changed);
        document.addEventListener("visibilitychange", shown);
        return () => { window.removeEventListener("itsha:sync-resource", changed); document.removeEventListener("visibilitychange", shown); };
    }, [userId]);
    useFloatingWidgetRegistration(ITSHA_WIDGET, itsha);
    useFloatingWidgetRegistration(UNIVERSAL_WIDGET, universal);
    useFloatingWidgetRegistration(FOCUS_WIDGET, focus);
    useEffect(() => focus ? startFocusEngine(userId) : undefined, [focus, userId]);
    const sound = useToolPrefs().timer.sound;
    useEffect(() => { setFocusSound(sound); }, [sound]);
    return null;
}

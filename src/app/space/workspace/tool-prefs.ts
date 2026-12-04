"use client";
import { useEffect, useState } from "react";
import { PREFERENCES_EVENT, cachedPreferences, loadPreferences } from "../../../local/adapters/unit_8636b9f6e4887382.ts";
import { TOOL_PREFS_KEY, cleanToolPrefs, type ToolPrefs } from "./tool-prefs-schema.ts";
export * from "./tool-prefs-schema.ts";
export function useToolPrefs(): ToolPrefs {
    const [prefs, setPrefs] = useState<ToolPrefs>(() => cleanToolPrefs(cachedPreferences()?.[TOOL_PREFS_KEY]));
    useEffect(() => {
        let live = true;
        loadPreferences().then((p) => {
            if (live)
                setPrefs(cleanToolPrefs(p[TOOL_PREFS_KEY]));
        }, () => { });
        const on = (e: Event) => {
            const d = (e as CustomEvent<{
                key: string;
                value: unknown;
            }>).detail;
            if (d?.key === TOOL_PREFS_KEY)
                setPrefs(cleanToolPrefs(d.value));
        };
        window.addEventListener(PREFERENCES_EVENT, on);
        return () => { live = false; window.removeEventListener(PREFERENCES_EVENT, on); };
    }, []);
    return prefs;
}
let audio: AudioContext | null = null;
export function unlockChime() {
    try {
        audio ??= new AudioContext();
        void audio.resume();
    }
    catch { }
}
export function playChime() {
    try {
        audio ??= new AudioContext();
        if (audio.state === "suspended")
            void audio.resume();
        const t0 = audio.currentTime;
        [660, 880, 990].forEach((f, i) => {
            const o = audio!.createOscillator(), g = audio!.createGain();
            o.type = "sine";
            o.frequency.value = f;
            g.gain.setValueAtTime(0.0001, t0 + i * 0.14);
            g.gain.exponentialRampToValueAtTime(0.12, t0 + i * 0.14 + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.14 + 0.3);
            o.connect(g).connect(audio!.destination);
            o.start(t0 + i * 0.14);
            o.stop(t0 + i * 0.14 + 0.32);
        });
    }
    catch { }
}

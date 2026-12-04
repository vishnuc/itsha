"use client";
import { useSyncExternalStore } from "react";
import { playChime, unlockChime } from "../tool-prefs.ts";
export const FOCUS_PRESETS = [15, 25, 50] as const;
export const ROUND_FOCUS = 25, ROUND_BREAK = 5, FOCUS_MAX = 180, BREAK_MAX = 60;
const MINUTE = 60000;
const LATE = 15000;
export type FocusPhase = "focus" | "break";
export type FocusRun = {
    phase: FocusPhase;
    round: number;
    length: number;
    endsAt: number;
    left?: number;
};
export type FocusState = {
    minutes: number;
    rounds: boolean;
    focus: number;
    rest: number;
    run: FocusRun | null;
    fired: number;
};
export type FocusAnnouncement = {
    id: number;
    title: string;
    body: string;
};
const DEFAULT: FocusState = { minutes: 25, rounds: false, focus: ROUND_FOCUS, rest: ROUND_BREAK, run: null, fired: 0 };
const minutesIn = (value: number, max: number) => Math.min(max, Math.max(1, Math.round(value)));
const num = (v: unknown, fallback: number) => typeof v === "number" && Number.isFinite(v) ? v : fallback;
function clean(raw: unknown): FocusState {
    if (!raw || typeof raw !== "object")
        return DEFAULT;
    const o = raw as Record<string, unknown>, r = o.run as Record<string, unknown> | null | undefined;
    const minutes = minutesIn(num(o.minutes, 25), FOCUS_MAX);
    const run: FocusRun | null = r && typeof r === "object" && (r.phase === "focus" || r.phase === "break") && num(r.endsAt, 0) > 0 && num(r.length, 0) > 0
        ? { phase: r.phase, round: Math.max(1, Math.round(num(r.round, 1))), length: num(r.length, 0), endsAt: num(r.endsAt, 0),
            ...(typeof r.left === "number" && r.left >= 0 ? { left: r.left } : {}) } : null;
    return { minutes, rounds: o.rounds === true, focus: minutesIn(num(o.focus, ROUND_FOCUS), FOCUS_MAX), rest: minutesIn(num(o.rest, ROUND_BREAK), BREAK_MAX), run, fired: num(o.fired, 0) };
}
let key = "";
let state: FocusState = DEFAULT;
let snapshot = { state, now: 0 };
let active = 0;
let sound = true;
let tick: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const read = (): FocusState => {
    try {
        return clean(JSON.parse(localStorage.getItem(key) ?? "null"));
    }
    catch {
        return DEFAULT;
    }
};
const save = () => {
    try {
        if (key)
            localStorage.setItem(key, JSON.stringify(state));
    }
    catch { }
};
function emit() {
    snapshot = { state, now: Date.now() };
    listeners.forEach(listener => listener());
}
let announcement: FocusAnnouncement | null = null, nextId = 0;
const heard = new Set<() => void>();
function announce(title: string, body: string) {
    announcement = { id: ++nextId, title, body };
    heard.forEach(listener => listener());
    if (sound)
        playChime();
    if (typeof document === "undefined" || document.visibilityState !== "hidden")
        return;
    try {
        if (typeof Notification === "undefined" || Notification.permission !== "granted")
            return;
        const options = { body, tag: "itsha-focus-timer", icon: "/local_cdfa35c1dd5c.svg" };
        try {
            new Notification(title, options);
        }
        catch {
            void navigator.serviceWorker?.getRegistration().then(registration => registration?.showNotification(title, options)).catch(() => { });
        }
    }
    catch { }
}
export function dismissFocusAnnouncement(id: number) {
    if (announcement?.id !== id)
        return;
    announcement = null;
    heard.forEach(listener => listener());
}
export function useFocusAnnouncement() {
    return useSyncExternalStore(listener => { heard.add(listener); return () => { heard.delete(listener); }; }, () => announcement, () => null);
}
function advance(now: number) {
    const run = state.run;
    if (!run || run.left !== undefined || now < run.endsAt)
        return;
    let { phase, round, length, endsAt } = run, end = endsAt, title: string, body: string;
    if (!state.rounds) {
        state = { ...state, run: null };
        title = "Focus time is up";
        body = `${Math.round(length / MINUTE)} min done.`;
    }
    else {
        while (now >= endsAt) {
            end = endsAt;
            if (phase === "focus") {
                phase = "break";
                length = state.rest * MINUTE;
            }
            else {
                phase = "focus";
                round += 1;
                length = state.focus * MINUTE;
            }
            endsAt = end + length;
        }
        state = { ...state, run: { phase, round, length, endsAt } };
        [title, body] = phase === "break" ? ["Time for a break", `Round ${round} done. Back in ${state.rest} min.`] : [`Round ${round}`, "Break over. Time to focus."];
    }
    const stored = key ? read().fired : 0, fresh = end > Math.max(state.fired, stored);
    state = { ...state, fired: Math.max(end, state.fired, stored) };
    save();
    if (fresh && now - end < LATE)
        announce(title, body);
}
function schedule() {
    clearTimeout(tick);
    tick = undefined;
    const run = state.run;
    if (!active || !run || run.left !== undefined)
        return;
    const left = run.endsAt - Date.now();
    const wait = left <= 0 ? 0 : document.hidden ? left + 10 : (left % 1000 || 1000) + 10;
    tick = setTimeout(() => { advance(Date.now()); emit(); schedule(); }, wait);
}
const wake = () => { advance(Date.now()); emit(); schedule(); };
const external = (event: StorageEvent) => {
    if (event.key !== key)
        return;
    state = read();
    wake();
};
export function startFocusEngine(account: string) {
    key = `itsha-focus-timer-${account}`;
    state = read();
    active++;
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("storage", external);
    wake();
    return () => {
        active = Math.max(0, active - 1);
        document.removeEventListener("visibilitychange", wake);
        window.removeEventListener("storage", external);
        if (!active) {
            clearTimeout(tick);
            tick = undefined;
        }
    };
}
export function setFocusSound(on: boolean) { sound = on; }
function set(next: FocusState) {
    state = next;
    save();
    emit();
    schedule();
}
export function startFocus() {
    unlockChime();
    const length = (state.rounds ? state.focus : state.minutes) * MINUTE;
    set({ ...state, run: { phase: "focus", round: 1, length, endsAt: Date.now() + length } });
}
export function pauseFocus() {
    const run = state.run;
    if (!run || run.left !== undefined)
        return;
    set({ ...state, run: { ...run, left: Math.max(0, run.endsAt - Date.now()) } });
}
export function resumeFocus() {
    const run = state.run;
    if (!run || run.left === undefined)
        return;
    unlockChime();
    const { left, ...rest } = run;
    set({ ...state, run: { ...rest, endsAt: Date.now() + left } });
}
export function resetFocus() {
    if (state.run)
        set({ ...state, run: null });
}
export function setFocusMinutes(minutes: number) {
    if (state.run || !Number.isFinite(minutes))
        return;
    const next = Math.min(FOCUS_MAX, Math.max(1, Math.round(minutes)));
    if (next !== state.minutes || state.rounds)
        set({ ...state, minutes: next, rounds: false });
}
export function setRoundLength(part: "focus" | "rest", minutes: number) {
    if (state.run || !Number.isFinite(minutes))
        return;
    const next = minutesIn(minutes, part === "focus" ? FOCUS_MAX : BREAK_MAX);
    if (next !== state[part])
        set({ ...state, [part]: next });
}
export function setFocusRounds(on: boolean) {
    if (state.run || state.rounds === on)
        return;
    set({ ...state, rounds: on });
}
const SERVER = { state: DEFAULT, now: 0 };
export function useFocusTimer() {
    return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => snapshot, () => SERVER);
}
export function focusLeft(s: FocusState, now: number) {
    return s.run ? s.run.left ?? Math.max(0, s.run.endsAt - now) : (s.rounds ? s.focus : s.minutes) * MINUTE;
}
export function focusLength(s: FocusState) {
    return s.run ? s.run.length : (s.rounds ? s.focus : s.minutes) * MINUTE;
}
export function mmss(ms: number) {
    const total = Math.max(0, Math.ceil(ms / 1000)), minutes = Math.floor(total / 60), seconds = total % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

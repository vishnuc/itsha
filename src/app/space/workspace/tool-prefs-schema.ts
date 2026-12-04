export const TOOL_PREFS_KEY = "tool_settings";
export type WorkoutPrefs = {
    unit: "kg" | "lb";
    rest: 60 | 90 | 120 | 180 | 240;
    autoRest: boolean;
    restSound: boolean;
    bar: "standard" | "light";
};
export type ReminderPrefs = {
    morning: "07:00" | "08:00" | "09:00" | "10:00";
    view: "list" | "calendar";
    dueSound: boolean;
    showDone: boolean;
    tabCount: boolean;
};
export type PlannerPrefs = {
    repeat: boolean;
    sound: boolean;
    block: 15 | 30 | 45 | 60;
};
export type TrackerPrefs = {
    sound: boolean;
};
export type TimerPrefs = {
    sound: boolean;
    phaseSound: boolean;
    countIn: boolean;
    awake: boolean;
    tabTitle: boolean;
};
export type NotePrefs = {
    sort: "edited" | "created" | "title";
    size: "small" | "medium" | "large";
    spell: boolean;
    words: boolean;
};
export type ToolPrefs = {
    workout: WorkoutPrefs;
    reminder: ReminderPrefs;
    planner: PlannerPrefs;
    timer: TimerPrefs;
    note: NotePrefs;
    tracker: TrackerPrefs;
};
export const TOOL_PREF_DEFAULTS: ToolPrefs = {
    workout: { unit: "kg", rest: 60, autoRest: true, restSound: true, bar: "standard" },
    reminder: { morning: "09:00", view: "list", dueSound: false, showDone: true, tabCount: true },
    planner: { repeat: true, sound: false, block: 30 },
    timer: { sound: true, phaseSound: true, countIn: false, awake: true, tabTitle: true },
    note: { sort: "edited", size: "medium", spell: true, words: true },
    tracker: { sound: false },
};
const pick = <T,>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
const rec = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
export function cleanToolPrefs(v: unknown): ToolPrefs {
    const o = rec(v), w = rec(o.workout), r = rec(o.reminder), p = rec(o.planner), t = rec(o.timer), n = rec(o.note), k = rec(o.tracker), d = TOOL_PREF_DEFAULTS;
    return {
        workout: {
            unit: pick(w.unit, ["kg", "lb"] as const, d.workout.unit),
            rest: pick(w.rest, [60, 90, 120, 180, 240] as const, d.workout.rest),
            autoRest: bool(w.autoRest, d.workout.autoRest),
            restSound: bool(w.restSound, d.workout.restSound),
            bar: pick(w.bar, ["standard", "light"] as const, d.workout.bar),
        },
        reminder: {
            morning: pick(r.morning, ["07:00", "08:00", "09:00", "10:00"] as const, d.reminder.morning),
            view: pick(r.view, ["list", "calendar"] as const, d.reminder.view),
            dueSound: bool(r.dueSound, d.reminder.dueSound),
            showDone: bool(r.showDone, d.reminder.showDone),
            tabCount: bool(r.tabCount, d.reminder.tabCount),
        },
        planner: { repeat: bool(p.repeat, d.planner.repeat), sound: bool(p.sound, d.planner.sound), block: pick(p.block, [15, 30, 45, 60] as const, d.planner.block) },
        timer: {
            sound: bool(t.sound, d.timer.sound), phaseSound: bool(t.phaseSound, d.timer.phaseSound), countIn: bool(t.countIn, d.timer.countIn),
            awake: bool(t.awake, d.timer.awake), tabTitle: bool(t.tabTitle, d.timer.tabTitle),
        },
        note: {
            sort: pick(n.sort, ["edited", "created", "title"] as const, d.note.sort),
            size: pick(n.size, ["small", "medium", "large"] as const, d.note.size),
            spell: bool(n.spell, d.note.spell),
            words: bool(n.words, d.note.words),
        },
        tracker: { sound: bool(k.sound, d.tracker.sound) },
    };
}
export const barWeight = (bar: WorkoutPrefs["bar"], unit: "kg" | "lb") => (unit === "kg" ? (bar === "light" ? 15 : 20) : bar === "light" ? 35 : 45);

export const TODO_PREFS_KEY = "todo_settings";
export type WeekStart = 0 | 1 | 6;
export type TodoPrefs = {
    weekStart: WeekStart;
    newTasks: "bottom" | "top";
    defaultDue: "none" | "today" | "tomorrow";
    defaultPriority: 0 | 1 | 2 | 3;
    showCompleted: boolean;
    sound: boolean;
    layout: "list" | "board" | "calendar";
};
export const TODO_PREF_DEFAULTS: TodoPrefs = {
    weekStart: 1, newTasks: "bottom", defaultDue: "none", defaultPriority: 0, showCompleted: true, sound: false, layout: "list",
};
const pick = <T,>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
export function cleanTodoPrefs(v: unknown): TodoPrefs {
    const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
    const d = TODO_PREF_DEFAULTS;
    return {
        weekStart: pick(o.weekStart, [0, 1, 6] as const, d.weekStart),
        newTasks: pick(o.newTasks, ["bottom", "top"] as const, d.newTasks),
        defaultDue: pick(o.defaultDue, ["none", "today", "tomorrow"] as const, d.defaultDue),
        defaultPriority: pick(o.defaultPriority, [0, 1, 2, 3] as const, d.defaultPriority),
        showCompleted: typeof o.showCompleted === "boolean" ? o.showCompleted : d.showCompleted,
        sound: typeof o.sound === "boolean" ? o.sound : d.sound,
        layout: pick(o.layout, ["list", "board", "calendar"] as const, d.layout),
    };
}
export const weekOffset = (d: Date, weekStart: WeekStart) => (d.getDay() - weekStart + 7) % 7;
export function defaultDueDay(choice: TodoPrefs["defaultDue"]): string {
    if (choice === "none")
        return "";
    const d = new Date();
    if (choice === "tomorrow")
        d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
let audio: AudioContext | null = null;
export function playDoneSound() {
    try {
        audio ??= new AudioContext();
        const now = audio.currentTime;
        for (const [i, f] of [880, 1320].entries()) {
            const osc = audio.createOscillator(), gain = audio.createGain(), t = now + i * 0.07;
            osc.type = "sine";
            osc.frequency.value = f;
            gain.gain.setValueAtTime(0.0001, t);
            gain.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
            osc.connect(gain).connect(audio.destination);
            osc.start(t);
            osc.stop(t + 0.2);
        }
    }
    catch { }
}

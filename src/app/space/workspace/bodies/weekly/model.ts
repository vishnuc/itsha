export type Day = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Exercise = {
    id: string;
    name: string;
    sets: number;
    reps: number;
    weight: number | null;
    rest: number;
    timed: boolean;
    duration: number;
    setRows: SetRow[] | null;
    link: boolean;
    ticks: Record<string, number>;
    log: Record<string, {
        start?: number;
        sets: number[];
    }>;
};
export type SetRow = {
    reps: number;
    weight?: number | null;
    warm?: boolean;
};
export type Workout = {
    id: string;
    name: string;
    days: number[];
    minutes: number | null;
    colour: string | null;
    exercises: Exercise[];
};
export type HistoryRecord = {
    id: string;
    at: number;
    workoutId: string | null;
    workout: string;
    exerciseId: string | null;
    exercise: string;
    sets: number;
    reps: number;
    weight: number | null;
    unit: string;
    timed: boolean;
    duration: number | null;
    rest: number | null;
    day: number | null;
    seconds: number | null;
    setSeconds: number[];
    setRows?: SetRow[] | null;
};
export type DraftExercise = Omit<Exercise, "id" | "ticks" | "log"> & {
    id?: string;
    key: string;
};
export const NEW_EXERCISE = { sets: 3, reps: 10, weight: null, rest: 60, timed: false, duration: 300, setRows: null, link: false } as const;
export const COLOURS = ["blue", "green", "orange", "red", "purple", "pink", "teal", "yellow"] as const;
export const COLOUR_HEX: Record<string, string> = { blue: "#3b82f6", green: "#16a34a", orange: "#f97316", red: "#ef4444", purple: "#8b5cf6", pink: "#ec4899", teal: "#0d9488", yellow: "#ca8a04" };
export const COLOUR_NAME: Record<string, string> = { blue: "Blue", green: "Green", orange: "Orange", red: "Red", purple: "Purple", pink: "Pink", teal: "Teal", yellow: "Yellow" };
export const DAYS: Day[] = [1, 2, 3, 4, 5, 6, 7];
export const DAY_LETTER: Record<number, string> = { 1: "M", 2: "T", 3: "W", 4: "T", 5: "F", 6: "S", 7: "S" };
export const DAY_NAME: Record<number, string> = { 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday", 7: "Sunday" };
export const todayDay = (): Day => ((((new Date().getDay() + 6) % 7) + 1) as Day);
export function thisMonday(now = new Date()): string {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function dayEyebrow(day: number, now = new Date()): string {
    const d = new Date(now);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + (day - 1));
    return `${d.toLocaleDateString("en-US", { weekday: "short" })} · ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`.toUpperCase();
}
export const localMidnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return Math.floor(d.getTime() / 1000); };
export const weightText = (w: number) => w.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 2 });
export function durationText(s: number): string {
    if (s < 60)
        return `${s}s`;
    const m = Math.floor(s / 60), r = s % 60;
    return r ? `${m}m ${r}s` : `${m} min`;
}
export const restText = (s: number) => (s <= 0 ? "None" : durationText(s));
type Line = Pick<Exercise, "sets" | "reps" | "weight" | "rest" | "timed" | "duration"> & {
    setRows?: SetRow[] | null;
};
export const rowsOf = (e: Line): SetRow[] => (!e.timed && e.setRows?.length ? e.setRows : Array.from({ length: e.sets }, () => ({ reps: e.reps, weight: e.weight })));
const working = (e: Line) => rowsOf(e).filter((r) => !r.warm);
const repsText = (e: Line, sep = "/") => { const w = working(e); return w.every((r) => r.reps === w[0]?.reps) ? String(e.reps) : w.map((r) => r.reps).join(sep); };
const weightLine = (e: Line, unit: string) => {
    const ws = working(e).map((r) => r.weight ?? 0).filter((w) => w > 0);
    if (!ws.length)
        return "";
    const lo = Math.min(...ws), hi = Math.max(...ws);
    return `${lo === hi ? weightText(lo) : `${weightText(lo)}–${weightText(hi)}`} ${unit}`;
};
const warmCount = (e: Line) => (e.timed ? 0 : rowsOf(e).filter((r) => r.warm).length);
export function summary(e: Line, unit: string): string {
    const parts = [e.timed ? (e.sets === 1 ? durationText(e.duration) : `${e.sets} × ${durationText(e.duration)}`) : `${e.sets} × ${repsText(e)}`];
    const wl = e.timed ? "" : weightLine(e, unit.toLowerCase());
    if (wl)
        parts.push(wl);
    const wu = warmCount(e);
    if (wu)
        parts.push(`${wu} warm-up`);
    if (e.rest > 0)
        parts.push(`${e.rest}s rest`);
    return parts.join(" · ");
}
export function trackLine(e: Exercise, unit: string): string {
    if (e.timed)
        return summary(e, unit);
    const rt = repsText(e, ", "), reps = `${rt} ${rt === "1" ? "rep" : "reps"}`;
    const wu = warmCount(e);
    const s = `${wu ? `${wu} warm-up + ` : ""}${e.sets} ${e.sets === 1 ? "set" : "sets"} × ${reps}`;
    const wl = weightLine(e, unit.toUpperCase());
    return wl ? `${s} · ${wl}` : s;
}
export const setText = (r: SetRow, unit: string) => (r.weight && r.weight > 0 ? `${r.reps} × ${weightText(r.weight)} ${unit}` : `${r.reps} ${r.reps === 1 ? "rep" : "reps"}`);
export function supersetAt(list: Pick<Exercise, "link">[], i: number): "start" | "mid" | "end" | undefined {
    const joinsNext = !!list[i]?.link && i < list.length - 1, joinedTo = i > 0 && !!list[i - 1]?.link;
    return joinsNext && joinedTo ? "mid" : joinsNext ? "start" : joinedTo ? "end" : undefined;
}
export function lastText(r: HistoryRecord, unit: string, now = new Date()): string {
    const as: Line = { sets: r.sets, reps: r.reps, weight: r.weight, rest: 0, timed: r.timed, duration: r.duration ?? 0, setRows: r.setRows };
    const parts = [r.timed ? `${r.sets} × ${durationText(r.duration ?? 0)}` : `${r.sets} × ${repsText(as)}`];
    const wl = r.timed ? "" : weightLine(as, (r.unit || unit).toLowerCase());
    if (wl)
        parts.push(wl);
    const d = new Date(r.at * 1000), day0 = new Date(now);
    day0.setHours(0, 0, 0, 0);
    const days = Math.floor((day0.getTime() - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
    parts.push(days <= 0 ? "today" : days === 1 ? "yesterday" : days < 7 ? d.toLocaleDateString("en-US", { weekday: "short" }) : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }));
    return parts.join(" · ");
}
export function clock(s: number): string {
    const t = Math.max(0, Math.floor(s)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), r = t % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}
export const targetText = (min: number) => (min < 60 ? `${min}m` : min % 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}` : `${min / 60}h`);
const CATEGORY: [
    RegExp,
    string
][] = [
    [/leg|squat|lower/, "Legs"], [/cardio|run|hiit|sprint/, "Cardio"], [/glute/, "Glutes"], [/chest|push/, "Chest"],
    [/back|pull|row/, "Back"], [/shoulder/, "Shoulders"], [/arm|bicep|tricep/, "Arms"], [/core|ab/, "Core"],
    [/full|total|body/, "Full body"]
];
export const categoryOf = (name: string) => CATEGORY.find(([re]) => re.test(name.toLowerCase()))?.[1] ?? "Workout";
export const TARGET_CHIPS = [0, 15, 30, 45, 60, 90, 120];
export const DURATION_CHIPS = [30, 60, 90, 120, 180, 300, 600];
export const REST_CHIPS = [0, 15, 30, 45, 60, 90, 120, 180];
export const TARGET_STEPS = Array.from({ length: 49 }, (_, i) => i * 5);
export function secondSteps(max: number, min = 0): number[] {
    const out: number[] = [];
    for (let s = min; s <= max;) {
        out.push(s);
        s += s < 120 ? 15 : s < 600 ? 30 : s < 1800 ? 60 : 300;
    }
    return out;
}
export const need = (e: Pick<Exercise, "sets"> & {
    setRows?: SetRow[] | null;
    timed?: boolean;
}) => (!e.timed && e.setRows?.length) || e.sets;
export const doneCount = (e: Exercise, day: number) => Math.min(need(e), e.ticks[String(day)] ?? 0);
export const isDone = (e: Exercise, day: number) => doneCount(e, day) >= need(e);
export const DAY_SHORT: Record<number, string> = { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun" };
export const daysText = (days: number[]) => (days.length === 7 ? "Every day" : days.length ? days.map((d) => DAY_SHORT[d]).join(", ") : "No days");
export function weekDates(now = new Date()): Date[] {
    const monday = new Date(now);
    monday.setHours(12, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    return DAYS.map((d) => { const x = new Date(monday); x.setDate(monday.getDate() + d - 1); return x; });
}
export function weekRange(now = new Date()): string {
    const week = weekDates(now), a = week[0], b = week[6];
    const m = (x: Date) => x.toLocaleDateString("en-US", { month: "short" });
    return a.getMonth() === b.getMonth() ? `${m(a)} ${a.getDate()} – ${b.getDate()}` : `${m(a)} ${a.getDate()} – ${m(b)} ${b.getDate()}`;
}
export function dayProgress(w: Workout, day: number) {
    const total = w.exercises.length;
    const done = w.exercises.filter((e) => isDone(e, day)).length;
    const sets = w.exercises.reduce((n, e) => n + doneCount(e, day), 0);
    const totalSets = w.exercises.reduce((n, e) => n + need(e), 0);
    return { done, total, sets, totalSets, finished: total > 0 && done === total, started: sets > 0 };
}

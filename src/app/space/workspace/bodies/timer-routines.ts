import type { TimerMode, ToolOptions } from "../tools.ts";
export const TIMER_MODE_NAMES: Record<TimerMode, string> = {
    countdown: "Countdown", stopwatch: "Stopwatch", intervals: "Intervals", cycles: "Focus",
};
export const TIMER_ROUTINES: {
    id: string;
    name: string;
    options: ToolOptions;
}[] = [
    { id: "countdown", name: "Countdown · 5 min", options: { mode: "countdown", seconds: 300 } },
    { id: "reading", name: "Reading · 20 min", options: { mode: "countdown", seconds: 1200 } },
    { id: "study", name: "Study · 45 min", options: { mode: "countdown", seconds: 2700 } },
    { id: "pomodoro", name: "Pomodoro · 25 / 5 × 4", options: { mode: "cycles", focus: 1500, break: 300, rounds: 4 } },
    { id: "deep", name: "Focus · 50 / 10 × 2", options: { mode: "cycles", focus: 3000, break: 600, rounds: 2 } },
    { id: "hiit", name: "Tabata · 20 / 10 × 8", options: { mode: "intervals", work: 20, rest: 10, rounds: 8 } },
    { id: "balanced", name: "Intervals · 30 / 30 × 10", options: { mode: "intervals", work: 30, rest: 30, rounds: 10 } },
    { id: "training", name: "Intervals · 40 / 20 × 8", options: { mode: "intervals", work: 40, rest: 20, rounds: 8 } },
    { id: "rest", name: "Rest · 90 sec", options: { mode: "countdown", seconds: 90 } },
    { id: "meditation", name: "Countdown · 10 min", options: { mode: "countdown", seconds: 600 } },
    { id: "stopwatch", name: "Stopwatch", options: { mode: "stopwatch" } }
];
export function timerQuickChoices(mode: TimerMode, preset: string | null) {
    if (mode === "cycles")
        return TIMER_ROUTINES.filter(r => ["pomodoro", "deep"].includes(r.id));
    if (mode === "intervals")
        return TIMER_ROUTINES.filter(r => ["hiit", "balanced", "training"].includes(r.id));
    if (mode === "stopwatch")
        return [];
    const seconds = preset === "rest" ? [30, 60, 90, 120, 180]
        : preset === "meditation" ? [300, 600, 900, 1200, 1800]
            : preset === "reading" ? [600, 1200, 1800, 2700]
                : preset === "study" ? [1500, 2700, 3600, 5400] : [60, 300, 600, 900, 1500];
    return seconds.map(s => ({ id: String(s), name: s % 60 ? `${s} sec` : `${s / 60} min`, options: { seconds: s } as ToolOptions }));
}

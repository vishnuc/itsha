"use client";
const timers = new Map<string, string>();
const counts = new Map<string, number>();
let base: string | null = null;
function paint() {
    if (typeof document === "undefined")
        return;
    const timer = [...timers.values()].at(-1);
    const due = [...counts.values()].reduce((a, b) => a + b, 0);
    if (!timer && !due) {
        if (base !== null) {
            document.title = base;
            base = null;
        }
        return;
    }
    base ??= document.title;
    document.title = timer ?? `(${due}) ${base}`;
}
export function setTimerTitle(owner: string, text: string | null) {
    if (text)
        timers.set(owner, text);
    else
        timers.delete(owner);
    paint();
}
export function setDueCount(owner: string, n: number) {
    if (n > 0)
        counts.set(owner, n);
    else
        counts.delete(owner);
    paint();
}

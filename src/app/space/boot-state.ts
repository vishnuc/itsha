type Phase = "loading" | "leaving" | "done";
export type Boot = {
    phase: Phase;
};
export const BOOT_FADE_MS = 80;
const SERVER: Boot = { phase: "loading" };
let state: Boot = SERVER;
let handoffAt = Infinity;
export const bootHandoffTime = () => handoffAt;
const subs = new Set<() => void>();
const set = (next: Boot) => {
    state = next;
    for (const cb of subs)
        cb();
};
export const bootSnapshot = () => state;
export const bootServerSnapshot = () => SERVER;
export function subscribeBoot(cb: () => void) { subs.add(cb); return () => { subs.delete(cb); }; }
export function finishBoot() {
    if (state.phase !== "loading")
        return;
    handoffAt = performance.now();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        set({ phase: "done" });
        return;
    }
    set({ phase: "leaving" });
    setTimeout(() => set({ phase: "done" }), BOOT_FADE_MS);
}
export function dismissBoot() { finishBoot(); }

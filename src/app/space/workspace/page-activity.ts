let lastInput = 0;
let users = 0;
const pointers = new Set<number>();
const mark = () => { lastInput = performance.now(); };
const down = (event: PointerEvent) => { pointers.add(event.pointerId); mark(); };
const up = (event: PointerEvent) => { pointers.delete(event.pointerId); mark(); };
const reset = () => { pointers.clear(); mark(); };
const events = ["pointermove", "keydown", "scroll", "wheel"] as const;
const capture = { passive: true, capture: true } as const;
export function retainPageActivity() {
    if (users++ === 0) {
        mark();
        for (const name of events)
            window.addEventListener(name, mark, capture);
        window.addEventListener("pointerdown", down, capture);
        window.addEventListener("pointerup", up, capture);
        window.addEventListener("pointercancel", up, capture);
        window.addEventListener("blur", reset);
        document.addEventListener("visibilitychange", reset);
    }
    return () => {
        if (--users !== 0)
            return;
        for (const name of events)
            window.removeEventListener(name, mark, true);
        window.removeEventListener("pointerdown", down, true);
        window.removeEventListener("pointerup", up, true);
        window.removeEventListener("pointercancel", up, true);
        window.removeEventListener("blur", reset);
        document.removeEventListener("visibilitychange", reset);
        pointers.clear();
    };
}
export const quietFor = (now = performance.now()) => pointers.size ? 0 : Math.max(0, now - lastInput);
export const pointerHeld = () => pointers.size > 0;

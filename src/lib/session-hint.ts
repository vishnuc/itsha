export const SESSION_HINT_KEY = "itsha_session_hint";
const KEY = SESSION_HINT_KEY;
export function markSessionShape(on: boolean) {
    document.documentElement.dataset.session = on ? "in" : "out";
}
export function readSessionHint(): boolean {
    try {
        return localStorage.getItem(KEY) === "1";
    }
    catch {
        return false;
    }
}
export function setSessionHint(on: boolean) {
    markSessionShape(on);
    try {
        if (on)
            localStorage.setItem(KEY, "1");
        else
            localStorage.removeItem(KEY);
    }
    catch { }
}
export function subscribeSessionHint(onChange: () => void) {
    const onStorage = (e: StorageEvent) => {
        if (e.key === KEY || e.key === null)
            onChange();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
}
export const serverSessionHint = () => false;

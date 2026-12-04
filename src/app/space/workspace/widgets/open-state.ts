import { useCallback, useSyncExternalStore } from "react";
const open = new Set<string>();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const notify = () => listeners.forEach(listener => listener());
export function setWidgetOpen(id: string, value: boolean) {
    if (open.has(id) === value)
        return;
    if (value)
        open.add(id);
    else
        open.delete(id);
    notify();
}
export function closeAllWidgets() {
    if (!open.size)
        return;
    open.clear();
    notify();
}
export function useWidgetOpen(id: string) {
    const value = useSyncExternalStore(subscribe, () => open.has(id), () => false);
    const set = useCallback((next: boolean) => setWidgetOpen(id, next), [id]);
    return [value, set] as const;
}

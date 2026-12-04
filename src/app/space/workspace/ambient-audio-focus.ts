const holders = new Map<symbol, string | undefined>();
const listeners = new Set<() => void>();
export const ambientSoundQuiet = (except?: string) => {
    if (except === undefined)
        return holders.size > 0;
    for (const tag of holders.values())
        if (tag !== except)
            return true;
    return false;
};
export function onAmbientFocusChange(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}
export function holdAmbientSound(tag?: string) {
    const id = Symbol();
    holders.set(id, tag);
    listeners.forEach(listener => listener());
    return () => {
        if (holders.delete(id))
            listeners.forEach(listener => listener());
    };
}

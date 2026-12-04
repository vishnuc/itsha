export function handoffFocus(target: HTMLElement | null | undefined, outgoing: HTMLElement | null | undefined = target): boolean {
    const active = document.activeElement;
    if (!target || !outgoing || !active || active === target || !outgoing.contains(active) ||
        !target.isConnected || target.closest('[inert],[hidden]'))
        return false;
    target.focus({ preventScroll: true });
    return document.activeElement === target;
}

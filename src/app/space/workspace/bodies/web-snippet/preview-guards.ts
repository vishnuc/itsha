export function previewGuards(frame: HTMLIFrameElement, restart: (stopped: boolean) => void) {
    let port: MessagePort | undefined, loaded = false, stopped = false, disposed = false;
    let focusTimer = 0;
    let permitted = false, tabUntil = 0, lastParentIntent = 0;
    let previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    let resets: number[] = [];
    const disconnect = () => { port?.close(); port = undefined; };
    const reset = () => {
        if (disposed || stopped)
            return;
        disconnect();
        loaded = false;
        permitted = false;
        tabUntil = 0;
        const now = performance.now();
        resets = resets.filter(at => now - at < 5000);
        resets.push(now);
        stopped = resets.length >= 3;
        restart(stopped);
    };
    const load = () => {
        if (stopped || disposed)
            return;
        if (loaded) {
            reset();
            return;
        }
        loaded = true;
    };
    const lock = () => { permitted = false; tabUntil = 0; port?.postMessage({ type: "lock" }); };
    const reclaim = () => {
        if (disposed || document.activeElement !== frame)
            return;
        if (permitted || performance.now() < tabUntil) {
            permitted = true;
            tabUntil = 0;
            port?.postMessage({ type: "focus" });
            return;
        }
        lock();
        if (previous?.isConnected && previous !== document.body && !previous.closest("[inert]"))
            previous.focus({ preventScroll: true });
        if (document.activeElement === frame)
            frame.blur();
    };
    const focus = () => {
        window.clearTimeout(focusTimer);
        focusTimer = window.setTimeout(reclaim, 32);
    };
    const parentFocus = (event: FocusEvent) => {
        if (event.target === frame) {
            focus();
            return;
        }
        if (event.target instanceof HTMLElement) {
            previous = event.target;
            lastParentIntent = performance.timeOrigin + event.timeStamp;
            lock();
        }
    };
    const parentPointer = (event: PointerEvent) => {
        if (!event.isTrusted)
            return;
        lastParentIntent = performance.timeOrigin + event.timeStamp;
        lock();
    };
    const parentKey = (event: KeyboardEvent) => {
        if (!event.isTrusted)
            return;
        lastParentIntent = performance.timeOrigin + event.timeStamp;
        if (event.key === "Tab" && !event.altKey && !event.ctrlKey && !event.metaKey)
            tabUntil = performance.now() + 250;
        else
            lock();
    };
    frame.addEventListener("load", load);
    frame.addEventListener("error", reset);
    frame.addEventListener("focus", focus);
    window.addEventListener("blur", focus);
    document.addEventListener("focusin", parentFocus, true);
    document.addEventListener("pointerdown", parentPointer, true);
    document.addEventListener("keydown", parentKey, true);
    return {
        connect(next: MessagePort) {
            if (disposed) {
                next.close();
                return;
            }
            port?.close();
            port = next;
            next.onmessage = event => {
                if (port !== next || disposed)
                    return;
                const d = event.data;
                if (d?.type === "gesture" && Number.isFinite(d.at) && d.at >= lastParentIntent) {
                    permitted = true;
                }
                else if (d?.type === "leave")
                    lock();
            };
        },
        dispose() {
            disposed = true;
            disconnect();
            window.clearTimeout(focusTimer);
            frame.removeEventListener("load", load);
            frame.removeEventListener("error", reset);
            frame.removeEventListener("focus", focus);
            window.removeEventListener("blur", focus);
            document.removeEventListener("focusin", parentFocus, true);
            document.removeEventListener("pointerdown", parentPointer, true);
            document.removeEventListener("keydown", parentKey, true);
        },
    };
}

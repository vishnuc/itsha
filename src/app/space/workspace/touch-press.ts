"use client";
import { isHoldHost } from "./bodies/hold-ring.ts";
const PRESSABLE = 'button,[role="button"],[role="tab"],[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"],[role="option"],[role="switch"],[role="checkbox"],a[href],summary';
const NO_PRESS = '.mt-tab,input,[data-no-press],:disabled,[aria-disabled="true"]';
const ROWS = '.pl-row,.mlp-open,.tw-navigation-action,.workspace-menu-list>button,.tw-userentry,.sl-space-open,.sc-row-hit,.tw-picker-item-hit,[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"],[role="option"]';
const ATTR = "data-press";
const SLOP = 10, PRESS_DELAY = 110, MIN_SHOWN = 100, TAP_MS = 350;
const MAX_SHOWN = 4000;
const BIG_AREA = 9000;
const FAINT = 0.85;
function inScroller(el: Element): boolean {
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const y = n.scrollHeight > n.clientHeight + 1, x = n.scrollWidth > n.clientWidth + 1;
        if (!y && !x)
            continue;
        const s = getComputedStyle(n);
        if ((y && /auto|scroll/.test(s.overflowY)) || (x && /auto|scroll/.test(s.overflowX)))
            return true;
    }
    return false;
}
function held(el: Element): boolean {
    for (let n: Element | null = el; n && n !== document.body; n = n.parentElement)
        if (isHoldHost(n))
            return true;
    return false;
}
function look(el: Element): "row" | "big" | "dim" {
    if (el.matches(ROWS))
        return "row";
    const r = el.getBoundingClientRect();
    return r.width * r.height > BIG_AREA ? "big" : "dim";
}
export function installTouchPress(): () => void {
    let el: Element | null = null;
    let pointer = -1, x0 = 0, y0 = 0, downAt = 0, shownAt = 0;
    let wait = 0, end = 0, tracking = false;
    const untrack = () => {
        if (!tracking)
            return;
        tracking = false;
        document.removeEventListener("pointermove", move, true);
        document.removeEventListener("pointerup", up, true);
        document.removeEventListener("pointercancel", cancel, true);
    };
    const clear = () => {
        window.clearTimeout(wait);
        window.clearTimeout(end);
        wait = 0;
        end = 0;
        if (el?.hasAttribute(ATTR))
            el.removeAttribute(ATTR);
        el = null;
        shownAt = 0;
    };
    const show = (tap = false) => {
        wait = 0;
        if (!el?.isConnected || (!tap && held(el)))
            return;
        el.setAttribute(ATTR, look(el));
        shownAt = performance.now();
        window.clearTimeout(end);
        end = window.setTimeout(clear, MAX_SHOWN);
    };
    function move(e: PointerEvent) {
        if (e.pointerId !== pointer)
            return;
        if (Math.hypot(e.clientX - x0, e.clientY - y0) > SLOP) {
            untrack();
            clear();
        }
    }
    function cancel(e: PointerEvent) {
        if (e.pointerId !== pointer)
            return;
        untrack();
        clear();
    }
    function up(e: PointerEvent) {
        if (e.pointerId !== pointer)
            return;
        untrack();
        if (!el)
            return;
        window.clearTimeout(wait);
        wait = 0;
        if (!shownAt && performance.now() - downAt < TAP_MS)
            show(true);
        if (!shownAt) {
            clear();
            return;
        }
        window.clearTimeout(end);
        end = window.setTimeout(clear, Math.max(0, MIN_SHOWN - (performance.now() - shownAt)));
    }
    function down(e: PointerEvent) {
        if (e.pointerType === "mouse" || !e.isPrimary)
            return;
        untrack();
        clear();
        const origin = e.target instanceof Element ? e.target : null, target = origin?.closest(PRESSABLE) ?? null;
        if (!origin || !target || target.matches(NO_PRESS))
            return;
        const fence = origin.closest("[data-no-press]");
        if (fence && target.contains(fence))
            return;
        const style = getComputedStyle(target);
        if (style.touchAction === "none" || (!target.matches(ROWS) && Number(style.opacity) < FAINT))
            return;
        el = target;
        pointer = e.pointerId;
        x0 = e.clientX;
        y0 = e.clientY;
        downAt = performance.now();
        tracking = true;
        document.addEventListener("pointermove", move, { capture: true, passive: true });
        document.addEventListener("pointerup", up, { capture: true, passive: true });
        document.addEventListener("pointercancel", cancel, { capture: true, passive: true });
        wait = window.setTimeout(show, inScroller(target) ? PRESS_DELAY : 0);
    }
    document.addEventListener("pointerdown", down, { capture: true, passive: true });
    return () => {
        document.removeEventListener("pointerdown", down, true);
        untrack();
        clear();
    };
}

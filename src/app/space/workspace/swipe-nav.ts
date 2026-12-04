"use client";
import { useEffect, type RefObject } from "react";
import { flushSync } from "react-dom";
import { runBack } from "./back-stack.ts";
export const SWIPE = { edge: 40, lock: 10, ratio: 1.5, hold: 300, commit: 0.4, flick: 500, window: 60, rest: 80, settle: 220, parallax: 0.3 } as const;
export const SWIPE_EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
export type SwipeKind = "menu" | "local_31e06f7d89fe" | "assets" | "picker" | "panel" | "sharing" | "options";
type Side = "left" | "right";
export type SwipeHost = {
    busy: () => boolean;
    commit: (kind: SwipeKind, open: boolean) => void;
};
type Surface = {
    kind: SwipeKind | "page";
    side: Side;
    sheet: HTMLElement;
    scrim: HTMLElement | null;
    width: number;
    frame: HTMLElement | null;
    back?: HTMLElement;
};
type Plan = {
    act: "open";
    kind: "menu" | "local_31e06f7d89fe";
} | {
    act: "drawer";
} | {
    act: "page";
    page: Surface;
} | {
    act: "back";
};
type Session = {
    id: number;
    x0: number;
    y0: number;
    t0: number;
    target: Element;
    toLeft: Plan | null;
    toRight: Plan | null;
    locked: boolean;
    surface: Surface | null;
    home: 0 | 1;
    p0: number;
    lockX: number;
    p: number;
    samples: {
        t: number;
        x: number;
    }[];
    caught: boolean;
    planned?: boolean;
};
type Settling = {
    s: Surface;
    to: number;
    timer: number;
    waiting: boolean;
    page: boolean;
    done: () => void;
};
const IMPORTANT = "important";
const STYLE_KEYS = ["transform", "translate", "opacity", "transition", "visibility", "will-change", "box-shadow", "background-color", "z-index"];
const SHEET = ":scope > .ms:not(.menu-appearance):not(.swipe-ghost), :scope > .tw-picker:not(.swipe-ghost)";
const SCRIM = ":scope > .ms-scrim, :scope > .tw-drawer-veil";
const KEEPS_TOUCH = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),canvas,video,iframe,[role="slider"],.leaflet-container,.maplibregl-map,.mapboxgl-map';
const BACK = "local_6c282bf8e380";
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const set = (el: HTMLElement, prop: string, value: string) => el.style.setProperty(prop, value, IMPORTANT);
const noop = () => { };
const visible = (el: Element) => el.getClientRects().length > 0 && !el.closest("[inert],[hidden],[aria-hidden='true']");
function frameKind(frame: HTMLElement): SwipeKind | null {
    const kind = frame.dataset.drawerKind;
    if (kind === "menu" && frame.dataset.contentBounded !== undefined)
        return "menu";
    const assets = frame.querySelector<HTMLElement>(":scope > .ms.assets-panel");
    if (assets)
        return assets.classList.contains("local_9b7438bb2592") ? "local_31e06f7d89fe" : "assets";
    if (frame.querySelector(":scope > .ms.tool-options-panel"))
        return "options";
    return kind === "picker" || kind === "panel" || kind === "sharing" ? kind : null;
}
function surfaceOf(frame: HTMLElement, kind: SwipeKind): Surface | null {
    const sheet = frame.querySelector<HTMLElement>(SHEET);
    if (!sheet)
        return null;
    const width = sheet.offsetWidth;
    if (width < 40)
        return null;
    return {
        kind, frame, sheet, width,
        side: frame.dataset.slideSide === "left" ? "left" : "right",
        scrim: frame.querySelector<HTMLElement>(SCRIM),
    };
}
function topDrawer(root: HTMLElement): {
    frame: HTMLElement;
    kind: SwipeKind;
    z: number;
} | null {
    let best: {
        frame: HTMLElement;
        kind: SwipeKind;
        z: number;
    } | null = null;
    for (const frame of root.querySelectorAll<HTMLElement>(':scope > .workspace-drawer-frame[data-open="true"]')) {
        const kind = frameKind(frame);
        if (!kind)
            continue;
        const z = parseInt(getComputedStyle(frame).zIndex, 10) || 0;
        if (!best || z >= best.z)
            best = { frame, kind, z };
    }
    return best;
}
function keepsTouch(target: Element, root: HTMLElement): boolean {
    if (target.closest(KEEPS_TOUCH))
        return true;
    for (let el: Element | null = target; el && el !== root; el = el.parentElement) {
        const action = getComputedStyle(el).touchAction;
        if (action === "none" || action === "pinch-zoom" || (/pan-(y|up|down)/.test(action) && !/pan-(x|left|right)/.test(action)))
            return true;
    }
    return false;
}
function stripScrolls(target: Element, root: HTMLElement, dx: number): boolean {
    for (let el: Element | null = target; el && el !== root; el = el.parentElement) {
        if (!(el instanceof HTMLElement) || el.scrollWidth <= el.clientWidth + 1)
            continue;
        const overflow = getComputedStyle(el).overflowX;
        if (overflow !== "auto" && overflow !== "scroll")
            continue;
        if (dx > 0 ? el.scrollLeft > 0.5 : el.scrollLeft < el.scrollWidth - el.clientWidth - 0.5)
            return true;
    }
    return false;
}
function popupOpen(target: Element): boolean {
    try {
        if (document.querySelector("dialog:modal"))
            return true;
    }
    catch { }
    const inside = target.closest('dialog,[role="menu"],[role="listbox"],[role="alertdialog"],[aria-modal="true"]');
    if (inside && !inside.closest(".workspace-drawer-frame"))
        return true;
    const modal = document.querySelector('dialog[open],[aria-modal="true"]');
    return !!modal && !modal.closest(".workspace-drawer-frame");
}
function foreignLayer(): boolean {
    let open: Element[] = [];
    try {
        open = Array.from(document.querySelectorAll(":popover-open"));
    }
    catch { }
    open.push(...document.querySelectorAll("[data-space-menu-layer]"));
    return open.some(el => !el.closest(".workspace-drawer-frame") && visible(el));
}
const pageSurface = (sheet: HTMLElement, back: HTMLElement, frame: HTMLElement | null): Surface => ({ kind: "page", side: "right", sheet, scrim: null, width: sheet.offsetWidth, frame, back });
function rootPage(root: HTMLElement, target: Element, x: number): Surface | null {
    const page = target.closest<HTMLElement>(".tf");
    if (!page || !root.contains(page) || page.closest(".workspace-drawer-frame"))
        return null;
    const back = page.querySelector<HTMLElement>(":scope > .tf-main > .tf-bar > .tf-menu:not(.tf-home)");
    if (!back || !visible(back) || page.offsetWidth < 40)
        return null;
    return x <= page.getBoundingClientRect().left + SWIPE.edge ? pageSurface(page, back, null) : null;
}
function drawerPage(frame: HTMLElement, sheet: HTMLElement, target: Element, x: number): Surface | null {
    if (!sheet.contains(target) || x > sheet.getBoundingClientRect().left + SWIPE.edge)
        return null;
    const back = Array.from(sheet.querySelectorAll<HTMLElement>(BACK)).find(visible);
    if (!back)
        return null;
    let page: HTMLElement = back;
    while (page.parentElement && page.parentElement !== sheet)
        page = page.parentElement;
    if (page.offsetHeight < sheet.offsetHeight / 2 || !page.contains(target))
        page = sheet;
    return page.offsetWidth >= 40 ? pageSurface(page, back, frame) : null;
}
function opaqueBackground(el: HTMLElement | null): string {
    for (let at = el; at; at = at.parentElement) {
        const bg = getComputedStyle(at).backgroundColor;
        if (bg && bg !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(bg) && !/\/\s*0\)$/.test(bg))
            return bg;
    }
    return "var(--ws-card)";
}
function ghostOf(page: HTMLElement): HTMLElement | null {
    const holder = page.parentElement;
    if (!holder)
        return null;
    const ghost = page.cloneNode(true) as HTMLElement;
    const from = [page, ...page.querySelectorAll<HTMLElement>("*")];
    const to = [ghost, ...ghost.querySelectorAll<HTMLElement>("*")];
    ghost.classList.add("swipe-ghost");
    ghost.setAttribute("aria-hidden", "true");
    ghost.inert = true;
    for (const key of STYLE_KEYS)
        ghost.style.removeProperty(key);
    const box = page.getBoundingClientRect();
    const transform = getComputedStyle(page).transform;
    const shift = transform && transform !== "none" ? new DOMMatrixReadOnly(transform).m41 : 0;
    Object.assign(ghost.style, { position: "absolute", left: "0px", top: "0px", width: `${box.width}px`, height: `${box.height}px`,
        margin: "0", maxWidth: "none", maxHeight: "none", pointerEvents: "none", zIndex: "6" });
    holder.appendChild(ghost);
    const origin = ghost.getBoundingClientRect();
    ghost.style.left = `${box.left - shift - origin.left}px`;
    ghost.style.top = `${box.top - origin.top}px`;
    for (let i = 0; i < from.length && i < to.length; i++) {
        const a = from[i], b = to[i];
        if (b.id)
            b.removeAttribute("id");
        if (a.matches("iframe,video,audio,object,embed")) {
            const still = document.createElement("div");
            still.style.cssText = `width:${a.offsetWidth}px;height:${a.offsetHeight}px`;
            b.replaceWith(still);
            continue;
        }
        if (a instanceof HTMLInputElement && b instanceof HTMLInputElement) {
            b.value = a.value;
            b.checked = a.checked;
        }
        else if (a instanceof HTMLTextAreaElement && b instanceof HTMLTextAreaElement)
            b.value = a.value;
        else if (a instanceof HTMLSelectElement && b instanceof HTMLSelectElement)
            b.value = a.value;
        if (a.scrollTop)
            b.scrollTop = a.scrollTop;
        if (a.scrollLeft)
            b.scrollLeft = a.scrollLeft;
    }
    return ghost;
}
function begin(s: Surface) {
    set(s.sheet, "transition", "none");
    set(s.sheet, "will-change", "transform, translate");
    set(s.sheet, "visibility", "visible");
    if (s.kind === "page") {
        set(s.sheet, "background-color", opaqueBackground(s.sheet));
        set(s.sheet, "box-shadow", "-8px 0 28px rgb(0 0 0 / .14)");
    }
    if (s.scrim) {
        set(s.scrim, "transition", "none");
        set(s.scrim, "visibility", "visible");
        set(s.scrim, "will-change", "opacity");
    }
}
function place(s: Surface, p: number) {
    const offset = (1 - p) * s.width * (s.side === "right" ? 1 : -1);
    set(s.sheet, "transform", `translate3d(${offset}px,0,0)`);
    if (s.scrim)
        set(s.scrim, "opacity", String(p));
}
function animate(s: Surface, ms: number) {
    set(s.sheet, "transition", ms ? `transform ${ms}ms ${SWIPE_EASE}` : "none");
    if (s.scrim)
        set(s.scrim, "transition", ms ? `opacity ${ms}ms ${SWIPE_EASE}` : "none");
}
function release(s: Surface) {
    for (const el of [s.sheet, s.scrim])
        if (el)
            for (const key of STYLE_KEYS)
                el.style.removeProperty(key);
    if (s.kind === "page")
        return;
    for (const animation of s.sheet.getAnimations?.() ?? []) {
        if (animation.effect?.getComputedTiming().endTime === Infinity)
            continue;
        try {
            animation.finish();
        }
        catch { }
    }
}
function progressOf(s: Surface): number {
    const transform = getComputedStyle(s.sheet).transform;
    if (!transform || transform === "none")
        return 1;
    const x = new DOMMatrixReadOnly(transform).m41;
    return clamp01(1 - Math.abs(x) / s.width);
}
function isOpen(root: HTMLElement, s: Surface): boolean {
    if (s.kind === "menu")
        return root.hasAttribute("data-mobile-menu");
    return s.frame?.dataset.open === "true";
}
export function useSwipeNav(enabled: boolean, rootRef: RefObject<HTMLElement | null>, hostRef: RefObject<SwipeHost | null>) {
    useEffect(() => {
        const root = rootRef.current;
        if (!enabled || !root)
            return;
        let session: Session | null = null;
        let settling: Settling | null = null;
        let swallowClickUntil = 0;
        let listening: EventTarget | null = null;
        const listenMoves = (at: EventTarget | null) => {
            if (at === listening)
                return;
            if (listening) {
                listening.removeEventListener("touchmove", move as EventListener);
                listening.removeEventListener("touchend", end as EventListener);
                listening.removeEventListener("touchcancel", end as EventListener);
            }
            listening = at;
            if (!at)
                return;
            at.addEventListener("touchmove", move as EventListener, { passive: false });
            at.addEventListener("touchend", end as EventListener, { passive: true });
            at.addEventListener("touchcancel", end as EventListener, { passive: true });
        };
        const finishSettle = () => {
            const now = settling;
            if (!now)
                return;
            window.clearTimeout(now.timer);
            settling = null;
            now.done();
        };
        const settle = (s: Surface, to: number, waiting: boolean, afterward: () => void) => {
            if (settling && settling.s !== s)
                finishSettle();
            if (settling)
                window.clearTimeout(settling.timer);
            const ms = reduced() ? 0 : SWIPE.settle;
            animate(s, ms);
            place(s, to);
            const entry: Settling = { s, to, waiting, timer: 0, page: s.kind === "page", done: () => { release(s); afterward(); } };
            const rest = () => {
                if (settling !== entry)
                    return;
                if (entry.waiting) {
                    entry.timer = window.setTimeout(rest, 40);
                    return;
                }
                finishSettle();
            };
            entry.timer = window.setTimeout(rest, ms + 34);
            settling = entry;
        };
        const commit = (kind: SwipeKind, open: boolean) => {
            try {
                flushSync(() => hostRef.current?.commit(kind, open));
            }
            catch { }
        };
        const close = (s: Surface) => {
            settle(s, 0, true, noop);
            requestAnimationFrame(() => window.setTimeout(() => {
                if (s.kind !== "page")
                    commit(s.kind, false);
                const took = !isOpen(root, s);
                if (settling?.s !== s)
                    return;
                settling.waiting = false;
                if (!took)
                    settle(s, 1, false, noop);
            }, 0));
        };
        const finishDrawer = (s: Surface, open: boolean) => {
            if (open || !isOpen(root, s))
                settle(s, open ? 1 : 0, false, noop);
            else
                close(s);
        };
        const drop = (s: Session | null) => {
            if (s?.locked)
                swallowClickUntil = performance.now() + 400;
            session = null;
            listenMoves(null);
        };
        const giveBack = (s: Session) => {
            const surface = s.surface;
            if (!surface)
                return;
            if (surface.kind === "page")
                settle(surface, 1, false, noop);
            else
                finishDrawer(surface, s.home === 1);
        };
        const down = (e: TouchEvent) => {
            if (e.touches.length !== 1) {
                const s = session;
                drop(s);
                if (s && (s.locked || s.caught))
                    giveBack(s);
                return;
            }
            const t = e.touches[0];
            const target = e.target instanceof Element ? e.target : null;
            const host = hostRef.current;
            if (!target || !host)
                return;
            if (settling) {
                if (settling.page || settling.waiting)
                    return;
                const { s, to } = settling;
                window.clearTimeout(settling.timer);
                settling = null;
                const p = progressOf(s);
                animate(s, 0);
                place(s, p);
                if (!isOpen(root, s) && (s.kind === "menu" || s.kind === "local_31e06f7d89fe"))
                    commit(s.kind, true);
                if (!isOpen(root, s)) {
                    settle(s, to, false, noop);
                    return;
                }
                session = { id: t.identifier, x0: t.clientX, y0: t.clientY, t0: e.timeStamp, target, toLeft: { act: "drawer" }, toRight: { act: "drawer" },
                    locked: false, surface: s, home: to >= 0.5 ? 1 : 0, p0: p, lockX: t.clientX, p, samples: [], caught: true };
                listenMoves(target);
                return;
            }
            if (session) {
                const lost = session;
                drop(lost);
                swallowClickUntil = 0;
                if (lost.locked || lost.caught) {
                    giveBack(lost);
                    return;
                }
            }
            if (host.busy() || target.closest(KEEPS_TOUCH))
                return;
            session = { id: t.identifier, x0: t.clientX, y0: t.clientY, t0: e.timeStamp, target, toLeft: null, toRight: null,
                locked: false, surface: null, home: 1, p0: 1, lockX: t.clientX, p: 1, samples: [], caught: false };
            listenMoves(target);
        };
        const planSwipe = (s: Session) => {
            if (s.planned || s.caught)
                return;
            s.planned = true;
            const target = s.target, x = s.x0;
            if (popupOpen(target) || keepsTouch(target, root))
                return;
            const top = topDrawer(root);
            if (foreignLayer()) {
                if (x <= SWIPE.edge)
                    s.toRight = { act: "back" };
            }
            else if (top) {
                const sheet = top.frame.querySelector<HTMLElement>(SHEET);
                const page = sheet ? drawerPage(top.frame, sheet, target, x) : null;
                s.toLeft = { act: "drawer" };
                s.toRight = page ? { act: "page", page } : { act: "drawer" };
            }
            else {
                const navbar = target.closest(".tw-workspace-navbar");
                const onNavbar = !!navbar && root.contains(navbar) && !navbar.hasAttribute("data-navbar-hidden");
                const page = rootPage(root, target, x);
                const bounds = root.getBoundingClientRect(), style = getComputedStyle(root);
                const left = bounds.left + (parseFloat(style.getPropertyValue("--swipe-edge-left")) || 0);
                const right = bounds.right - (parseFloat(style.getPropertyValue("--swipe-edge-right")) || 0);
                if (onNavbar || x >= right - SWIPE.edge && x <= right)
                    s.toLeft = { act: "open", kind: "menu" };
                if (page)
                    s.toRight = { act: "page", page };
                else if (onNavbar || x >= left && x <= left + SWIPE.edge)
                    s.toRight = { act: "open", kind: "local_31e06f7d89fe" };
            }
        };
        const lockOn = (s: Session, plan: Plan): boolean => {
            if (s.caught)
                return !!s.surface;
            if (plan.act === "back")
                return true;
            let surface: Surface | null = null;
            if (plan.act === "page") {
                surface = plan.page;
                s.home = 1;
            }
            else if (plan.act === "drawer") {
                const top = topDrawer(root);
                surface = top && surfaceOf(top.frame, top.kind);
                s.home = 1;
            }
            else {
                commit(plan.kind, true);
                const top = topDrawer(root);
                surface = top && top.kind === plan.kind ? surfaceOf(top.frame, top.kind) : null;
                s.home = 0;
            }
            if (!surface)
                return false;
            s.surface = surface;
            s.p0 = s.p = s.home;
            begin(surface);
            place(surface, s.p);
            return true;
        };
        const move = (e: TouchEvent) => {
            const s = session;
            if (!s) {
                listenMoves(null);
                return;
            }
            const t = Array.from(e.changedTouches).find(touch => touch.identifier === s.id);
            if (!t)
                return;
            const dx = t.clientX - s.x0, dy = t.clientY - s.y0;
            if (!s.locked) {
                const travel = Math.hypot(dx, dy);
                const sideways = Math.abs(dx) > SWIPE.ratio * Math.abs(dy);
                if (sideways && Math.abs(dx) >= 4)
                    planSwipe(s);
                if (travel < SWIPE.lock) {
                    if (sideways && Math.abs(dx) >= 4 && (dx < 0 ? s.toLeft : s.toRight) && e.cancelable && !stripScrolls(s.target, root, dx))
                        e.preventDefault();
                    return;
                }
                if (!sideways && Math.abs(dy) < Math.abs(dx) && travel < SWIPE.lock * 2)
                    return;
                const plan = dx < 0 ? s.toLeft : s.toRight;
                const host = hostRef.current;
                if (!sideways || !plan || (!s.caught && e.timeStamp - s.t0 > SWIPE.hold) || !host || host.busy()
                    || stripScrolls(s.target, root, dx) || !lockOn(s, plan)) {
                    drop(s);
                    if (s.caught)
                        giveBack(s);
                    return;
                }
                s.locked = true;
                s.lockX = s.x0;
                swallowClickUntil = Number.POSITIVE_INFINITY;
            }
            if (e.cancelable)
                e.preventDefault();
            s.samples.push({ t: e.timeStamp, x: t.clientX });
            if (s.samples.length > 12)
                s.samples.shift();
            const surface = s.surface;
            if (!surface)
                return;
            const travel = t.clientX - s.lockX;
            s.p = clamp01(s.p0 + (surface.side === "right" ? -travel : travel) / surface.width);
            place(surface, s.p);
        };
        const velocity = (s: Session, at: number, x: number): number => {
            if (x !== s.samples[s.samples.length - 1]?.x)
                s.samples.push({ t: at, x });
            const last = s.samples[s.samples.length - 1];
            if (!last || at - last.t > SWIPE.rest)
                return 0;
            let i = s.samples.findIndex(sample => last.t - sample.t <= SWIPE.window);
            if (i === s.samples.length - 1 && i > 0 && last.t - s.samples[i - 1].t <= 100)
                i -= 1;
            const first = s.samples[i];
            return first && last.t - first.t >= 8 ? (last.x - first.x) / (last.t - first.t) * 1000 : 0;
        };
        const end = (e: TouchEvent) => {
            const s = session;
            if (!s)
                return;
            const t = Array.from(e.changedTouches).find(touch => touch.identifier === s.id);
            if (!t && e.type !== "touchcancel")
                return;
            drop(s);
            if (s.locked && !s.surface) {
                if (t && e.type !== "touchcancel" && (t.clientX - s.x0 > SWIPE.edge || velocity(s, e.timeStamp, t.clientX) > SWIPE.flick))
                    runBack();
                return;
            }
            if (!s.surface || (!s.locked && !s.caught))
                return;
            if (!s.locked || e.type === "touchcancel" || !t) {
                giveBack(s);
                return;
            }
            const surface = s.surface;
            const v = velocity(s, e.timeStamp, t.clientX);
            const toward = surface.side === "right" ? -v : v;
            const open = toward > SWIPE.flick ? true : toward < -SWIPE.flick ? false
                : s.caught ? s.p >= 0.5
                    : s.home === 0 ? s.p > SWIPE.commit : s.p > 1 - SWIPE.commit;
            if (surface.kind === "page") {
                if (open)
                    settle(surface, 1, false, noop);
                else
                    finishPage(surface);
                return;
            }
            finishDrawer(surface, open);
        };
        const finishPage = (s: Surface) => {
            const back = s.back;
            if (!back?.isConnected) {
                settle(s, 1, false, noop);
                return;
            }
            const progress = progressOf(s);
            const asked = s.sheet.querySelector(".tc-leave");
            const ghost = ghostOf(s.sheet);
            const copy: Surface | null = ghost && { ...s, sheet: ghost, frame: null };
            if (copy) {
                begin(copy);
                place(copy, progress);
            }
            set(s.sheet, "visibility", "hidden");
            const holdClicks = swallowClickUntil;
            swallowClickUntil = 0;
            try {
                flushSync(() => back.click());
            }
            catch { }
            swallowClickUntil = holdClicks;
            const ask = s.sheet.isConnected ? s.sheet.querySelector(".tc-leave") : null;
            if (ask && ask !== asked) {
                ghost?.remove();
                s.sheet.style.removeProperty("visibility");
                settle(s, 1, false, noop);
                return;
            }
            const frame = s.frame;
            let pinned: Surface | null = null;
            if (frame && frame.dataset.open === "false") {
                const top = topDrawer(root);
                if (top && top.frame !== frame) {
                    pinned = surfaceOf(top.frame, top.kind);
                    if (pinned) {
                        begin(pinned);
                        place(pinned, 1);
                    }
                    set(frame, "z-index", String(top.z + 1));
                }
            }
            else if (s.sheet.isConnected) {
                s.sheet.style.removeProperty("visibility");
                s.sheet.style.removeProperty("box-shadow");
                set(s.sheet, "transition", "none");
                set(s.sheet, "transform", `translate3d(${-SWIPE.parallax * progress * s.width}px,0,0)`);
                void s.sheet.offsetWidth;
                if (!reduced())
                    set(s.sheet, "transition", `transform ${SWIPE.settle}ms ${SWIPE_EASE}`);
                set(s.sheet, "transform", "translate3d(0,0,0)");
            }
            const cleanup = () => {
                ghost?.remove();
                release(s);
                if (frame)
                    frame.style.removeProperty("z-index");
                if (pinned)
                    release(pinned);
            };
            if (copy)
                settle(copy, 0, false, cleanup);
            else
                window.setTimeout(cleanup, reduced() ? 0 : SWIPE.settle + 34);
        };
        const swallow = (e: MouseEvent) => {
            if (performance.now() > swallowClickUntil)
                return;
            swallowClickUntil = 0;
            e.preventDefault();
            e.stopPropagation();
        };
        document.addEventListener("touchstart", down, { passive: true, capture: true });
        document.addEventListener("touchend", end, { passive: true, capture: true });
        document.addEventListener("touchcancel", end, { passive: true, capture: true });
        document.addEventListener("click", swallow, true);
        return () => {
            document.removeEventListener("touchstart", down, { capture: true });
            document.removeEventListener("touchend", end, { capture: true });
            document.removeEventListener("touchcancel", end, { capture: true });
            document.removeEventListener("click", swallow, true);
            listenMoves(null);
            if (session?.surface)
                release(session.surface);
            session = null;
            finishSettle();
        };
    }, [enabled, rootRef, hostRef]);
}

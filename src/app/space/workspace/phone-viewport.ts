"use client";
import { useEffect, type RefObject } from "react";
import { whenPresented } from "./presentation.tsx";
import { scrollport } from "./compose-foot.ts";
import { scheduleCoverage, cancelCoverage } from "./wallpaper-cover.ts";
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const KEYBOARD_MIN = 150;
const typing = (el: Element | EventTarget | null): el is HTMLElement => !!el && (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement
    || (el instanceof HTMLInputElement && !/^(checkbox|radio|range|color|file|button|submit|reset|image)$/.test(el.type))
    || (el instanceof HTMLElement && el.isContentEditable));
const keyboardField = (el: Element | EventTarget | null): el is HTMLElement => typing(el) && !(el instanceof HTMLSelectElement)
    && !(el instanceof HTMLInputElement && (/^(date|time|datetime-local|month|week)$/.test(el.type) || el.readOnly || el.disabled))
    && !(el instanceof HTMLTextAreaElement && (el.readOnly || el.disabled)) && el.inputMode !== "none";
const editableOf = (t: EventTarget | null): HTMLElement | null => {
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)
        return t;
    if (!(t instanceof HTMLElement) || !t.isContentEditable)
        return null;
    let host: HTMLElement = t;
    while (host.parentElement?.isContentEditable)
        host = host.parentElement;
    return host;
};
const TWIN = ["box-sizing", "padding-top", "padding-right", "padding-bottom", "padding-left", "border-top-width",
    "border-right-width", "border-bottom-width", "border-left-width", "border-style", "font-family", "font-size",
    "font-weight", "font-style", "font-variant", "font-stretch", "letter-spacing", "word-spacing", "line-height",
    "text-transform", "text-indent", "tab-size", "text-align", "direction", "overflow-wrap", "word-break"];
function twin(f: HTMLTextAreaElement | HTMLInputElement, text: string, mark = false, tail = "") {
    const cs = getComputedStyle(f), m = document.createElement("div");
    for (const p of TWIN)
        m.style.setProperty(p, cs.getPropertyValue(p));
    Object.assign(m.style, { position: "absolute", left: `${f.offsetLeft}px`, top: `${f.offsetTop}px`, boxSizing: "border-box",
        width: `${f.offsetWidth}px`, height: `${f.offsetHeight}px`, margin: "0", overflow: "hidden", opacity: "0",
        zIndex: "2147483647", pointerEvents: "auto", whiteSpace: f instanceof HTMLTextAreaElement ? "pre-wrap" : "pre" });
    m.textContent = text;
    const caret = mark ? m.appendChild(document.createElement("span")) : null;
    if (caret)
        caret.textContent = "\u200b";
    if (tail)
        m.append(tail);
    f.after(m);
    const a = f.getBoundingClientRect(), b = m.getBoundingClientRect();
    if (Math.abs(a.left - b.left) > 0.5 || Math.abs(a.top - b.top) > 0.5) {
        m.style.left = `${f.offsetLeft + a.left - b.left}px`;
        m.style.top = `${f.offsetTop + a.top - b.top}px`;
    }
    m.scrollTop = f.scrollTop;
    m.scrollLeft = f.scrollLeft;
    return { m, caret };
}
function offsetAt(f: HTMLTextAreaElement | HTMLInputElement, x: number, y: number): number | null {
    const { m } = twin(f, `${f.value}\u200b`);
    try {
        const at = document.caretRangeFromPoint?.(x, y);
        return at && at.startContainer.parentNode === m ? Math.min(at.startOffset, f.value.length) : null;
    }
    finally {
        m.remove();
    }
}
function caretOf(f: Element): DOMRect | null {
    if (f instanceof HTMLTextAreaElement || f instanceof HTMLInputElement) {
        let end: number | null = null;
        try {
            end = f.selectionEnd;
        }
        catch { }
        if (end === null)
            return null;
        const { m, caret } = twin(f, f.value.slice(0, end), true, f.value.slice(end));
        try {
            return caret!.getBoundingClientRect();
        }
        finally {
            m.remove();
        }
    }
    const sel = window.getSelection(), range = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
    if (!range || !f.contains(range.startContainer))
        return null;
    const r = range.getClientRects()[0] ?? range.getBoundingClientRect();
    return r.height ? r : null;
}
const STORE = "itsha-keyboard-heights";
const HOSTS = "[data-mobile-pane], .ms, .tw-picker, dialog, [role=dialog], .tw-pb";
const DOCK = '[data-composer="bottom"]';
const OWN_GESTURES = "[popover], dialog, [role=dialog], [role=menu], [role=listbox], [data-kb-exclusive], input[type=range]";
const REACH_SKIP = "[popover], dialog:modal, [role=menu], [role=listbox], [data-kb-exclusive], input[type=range]";
const FIELD_SKIP = "[popover], [role=menu], [role=listbox], [data-kb-exclusive]";
const CLASSIFY = 8, DOMINANCE = 1.25, REVERSE = 12, HOLD_MS = 300;
const FIRM = 3;
const CARET_ZONE = 22;
const BAND = 24;
const REVEAL_MARGIN = 16;
const CRAMPED = 180;
const UP_MS = 340, DOWN_MS = 120;
const UP = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20, s = t * (UP_MS / 1000);
    return [t, i === 20 ? 1 : 1 - (1 + 26.8 * s) * Math.exp(-26.8 * s)] as const;
});
const DOWN = [[0, 0], [0.139, 0.12], [0.278, 0.36], [0.417, 0.55], [0.556, 0.71], [0.694, 0.85], [0.833, 0.97], [1, 1]] as const;
const DOWN_LAG = 12;
const frames = (from: number, curve: readonly (readonly [
    number,
    number
])[]) => curve.map(([offset, p]) => ({ offset, transform: `translateY(${(from * (1 - p)).toFixed(2)}px)` }));
let fingerPress = false;
export const keepKeyboard = {
    onPointerDown: (e: {
        pointerType: string;
    }) => { fingerPress = e.pointerType !== "mouse"; },
    onMouseDown: (e: {
        preventDefault(): void;
    }) => {
        if (fingerPress)
            e.preventDefault();
    },
};
export function focusOnOpen(el: HTMLElement | null | undefined) {
    if (el && !document.documentElement.hasAttribute("data-ws-touch"))
        whenPresented(el, () => {
            if (!document.documentElement.hasAttribute("data-ws-touch"))
                el.focus({ preventScroll: true });
        });
}
let surfaceFinger = false;
const OWN_CONTROL = "input, textarea, select, label, button, a, [contenteditable], [role=button], [tabindex]";
export const keepKeyboardSurface = {
    onPointerDown: (e: {
        pointerType: string;
    }) => { surfaceFinger = e.pointerType !== "mouse"; },
    onMouseDown: (e: {
        target: EventTarget | null;
        currentTarget: EventTarget;
        preventDefault(): void;
    }) => {
        if (!surfaceFinger)
            return;
        const own = e.target instanceof Element ? e.target.closest(OWN_CONTROL) : null;
        if (own && e.currentTarget instanceof Node && e.currentTarget.contains(own))
            return;
        e.preventDefault();
    },
};
type ComposerTouches = {
    start(c: HTMLElement, e: TouchEvent): void;
    move(c: HTMLElement, e: TouchEvent): void;
    end(c: HTMLElement, e: TouchEvent): void;
    cancel(c: HTMLElement): void;
};
let owner: ComposerTouches | null = null;
let typedNow: () => HTMLElement | null = () => null;
export const typingInComposer = () => typedNow();
export function bindComposer(c: HTMLElement): () => void {
    const start = (e: TouchEvent) => { owner?.start(c, e); follow(e.target); };
    const move = (e: TouchEvent) => owner?.move(c, e);
    const end = (e: TouchEvent) => {
        owner?.end(c, e);
        if (!e.touches.length)
            follow(null);
    };
    const cancel = () => { owner?.cancel(c); follow(null); };
    let from: EventTarget | null = null;
    const gone = () => from instanceof Node && !c.contains(from);
    const strayMove = (e: TouchEvent) => {
        if (gone())
            move(e);
    };
    const strayEnd = (e: TouchEvent) => {
        if (gone())
            end(e);
    };
    const strayCancel = () => {
        if (gone())
            cancel();
    };
    const follow = (t: EventTarget | null) => {
        if (from) {
            from.removeEventListener("touchmove", strayMove as EventListener);
            from.removeEventListener("touchend", strayEnd as EventListener);
            from.removeEventListener("touchcancel", strayCancel);
        }
        from = t && t !== c ? t : null;
        if (!from)
            return;
        from.addEventListener("touchmove", strayMove as EventListener, { passive: false });
        from.addEventListener("touchend", strayEnd as EventListener, { passive: false });
        from.addEventListener("touchcancel", strayCancel, { passive: true });
    };
    c.addEventListener("touchstart", start, { capture: true, passive: true });
    c.addEventListener("touchmove", move, { capture: true, passive: false });
    c.addEventListener("touchend", end, { capture: true, passive: false });
    c.addEventListener("touchcancel", cancel, { capture: true, passive: true });
    c.addEventListener("pointercancel", cancel, { capture: true, passive: true });
    return () => {
        owner?.cancel(c);
        follow(null);
        c.removeEventListener("touchstart", start, true);
        c.removeEventListener("touchmove", move, true);
        c.removeEventListener("touchend", end, true);
        c.removeEventListener("touchcancel", cancel, true);
        c.removeEventListener("pointercancel", cancel, true);
    };
}
function readHeights(): Record<string, number> {
    try {
        return JSON.parse(localStorage.getItem(STORE) || "{}") ?? {};
    }
    catch {
        return {};
    }
}
export function usePhoneViewport(root: RefObject<HTMLElement | null>, phone: boolean) {
    useEffect(() => {
        if (!isIOS())
            return;
        const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
        if (!meta || /maximum-scale/.test(meta.content))
            return;
        const was = meta.content;
        meta.content = `${was}, maximum-scale=1`;
        return () => { meta.content = was; };
    }, []);
    useEffect(() => {
        const vv = window.visualViewport, el = root.current;
        if (!vv || !el)
            return;
        const coarse = window.matchMedia("(pointer: coarse)");
        if (!phone && !coarse.matches)
            return;
        const ios = isIOS();
        let full = Math.max(vv.height, window.innerHeight), width = vv.width;
        let kb = 0;
        let host: HTMLElement | null = null, inset = 0;
        let keyboardHost: HTMLElement | null = null;
        let focusPane: HTMLElement | null = null, focusArea: HTMLElement | null = null;
        const focus = (pane: HTMLElement | null) => {
            const area = pane?.closest<HTMLElement>(".tw-area") ?? null;
            if (!el.hasAttribute("data-small-screen") || !area || [...area.querySelectorAll<HTMLElement>("[data-mobile-pane]")].filter(p => !p.hasAttribute("data-pane-parked") && p.getClientRects().length).length < 2)
                pane = null;
            const nextArea = pane ? area : null;
            if (focusPane === pane && focusArea === nextArea)
                return;
            if (focusPane)
                delete focusPane.dataset.kbOwner;
            if (focusArea && focusArea !== nextArea)
                delete focusArea.dataset.kbFocus;
            focusPane = pane;
            focusArea = nextArea;
            if (pane)
                pane.dataset.kbOwner = "";
            if (nextArea && !("kbFocus" in nextArea.dataset))
                nextArea.dataset.kbFocus = "";
        };
        let ride: Animation | null = null;
        const paneFrame = (pane: HTMLElement) => [pane.style.left, pane.style.top, pane.style.width, pane.style.height, pane.hasAttribute("data-pane-parked"), pane.hasAttribute("data-mobile-pane")].join("|");
        let placedFrame = "";
        const heights = readHeights();
        const key = () => String(Math.round(vv.width));
        const expected = () => heights[key()] ?? Math.round(phone
            ? (full > vv.width ? vv.width * (ios ? 0.8 : 0.72) : full * 0.62)
            : (full > vv.width ? full * 0.36 : full * 0.5));
        const remember = (K: number) => {
            if (heights[key()] === K)
                return;
            heights[key()] = K;
            try {
                localStorage.setItem(STORE, JSON.stringify(heights));
            }
            catch { }
        };
        const cramped = (K: number) => ios && full - K < CRAMPED;
        const hostOf = (t: Element | null) => (t && el.contains(t)
            ? t.closest<HTMLElement>("[local_04b6c3b19b6e]") ?? (t.closest("[data-composer]") ?? t).closest<HTMLElement>(HOSTS)
            : null);
        const dockOf = (t: Element | EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>(DOCK) : null);
        const release = () => {
            paneChanges.disconnect();
            focus(null);
            if (host) {
                host.style.removeProperty("padding-bottom");
                host.style.removeProperty("margin-top");
                delete host.dataset.kbPane;
                delete host.dataset.kbLift;
            }
            host = null;
            inset = 0;
        };
        const keyboardTop = (K: number) => { const shell = el.getBoundingClientRect(); return shell.top + Math.min(shell.height, full - K); };
        const place = (K: number) => {
            const active = document.activeElement, next = typing(active) ? hostOf(active) : keyboardHost;
            claim(next);
            if (host && host !== next)
                release();
            if (!next)
                return;
            if (host === next) {
                next.style.removeProperty("padding-bottom");
                next.style.removeProperty("margin-top");
            }
            const box = next.getBoundingClientRect(), pane = next.matches("[data-mobile-pane]");
            const board = pane ? next.closest(".tw-area")?.getBoundingClientRect() ?? null : null, area = board?.bottom ?? Infinity;
            const I = Math.max(0, Math.round((pane ? box.bottom : Math.min(box.bottom, el.getBoundingClientRect().bottom)) - Math.min(keyboardTop(K), area)));
            if (!I) {
                release();
                return;
            }
            const lift = board ? Math.max(0, Math.min(I, Math.floor(box.top - board.top))) : 0;
            if (lift) {
                next.style.setProperty("margin-top", `${-lift}px`, "important");
                next.dataset.kbLift = "";
            }
            else {
                next.style.removeProperty("margin-top");
                delete next.dataset.kbLift;
            }
            if (I > lift)
                next.style.setProperty("padding-bottom", `${I - lift}px`, "important");
            next.dataset.kbPane = "";
            focus(pane ? next : null);
            if (!host)
                paneChanges.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "data-mobile-pane", "data-small-screen", "data-pane-parked"] });
            host = next;
            inset = I;
            placedFrame = paneFrame(next);
        };
        const reveal = (K: number) => {
            const field = document.activeElement;
            if (!keyboardField(field) || !el.contains(field))
                return;
            const limit = keyboardTop(K) - REVEAL_MARGIN, fieldHost = hostOf(field);
            const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            const overflows = (n: Element) => { const o = getComputedStyle(n).overflowY; return (o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight + 1; };
            const box = field.getBoundingClientRect(), caret = caretOf(field);
            let dy = 0;
            for (let n = field.parentElement; n && n !== el; n = n.parentElement) {
                if (overflows(n)) {
                    const sb = scrollport(n), top = sb.top + 8, bottom = Math.min(sb.bottom - 8, limit);
                    const target = field.isContentEditable || box.height > bottom - top ? caret : box;
                    if (target)
                        dy = target.bottom > bottom ? target.bottom - bottom : target.top < top ? target.top - top : 0;
                    dy = Math.max(-n.scrollTop, Math.min(dy, n.scrollHeight - n.clientHeight - n.scrollTop));
                    if (Math.abs(dy) >= 1)
                        n.scrollBy({ top: dy, behavior: smooth ? "smooth" : "auto" });
                    else
                        dy = 0;
                    break;
                }
                if (n === fieldHost)
                    break;
            }
            if (field instanceof HTMLTextAreaElement && caret && overflows(field)) {
                const top = box.top - dy + 4, bottom = Math.min(box.bottom - dy, limit);
                const d = caret.bottom - dy > bottom ? caret.bottom - dy - bottom : caret.top - dy < top ? caret.top - dy - top : 0;
                if (Math.abs(d) >= 1)
                    field.scrollTop += d;
            }
        };
        const rideDock = (dock: HTMLElement | null, from: number, down: boolean) => {
            ride?.cancel();
            ride = null;
            if (!ios || !dock || Math.abs(from) < 1)
                return;
            ride = dock.animate(frames(from, down ? DOWN : UP), { duration: down ? DOWN_MS : UP_MS, easing: "linear", delay: down ? DOWN_LAG : 0, fill: "backwards" });
            ride.onfinish = () => { ride = null; };
        };
        let up = false;
        let backHidden: HTMLElement | null = null;
        let guard: HTMLElement | null = null;
        let clickGuard: HTMLElement | null = null, clickGuardAt = 0;
        const CLICK_AFTER_LIFT_MS = 600;
        const lastField = new WeakMap<HTMLElement, HTMLElement>();
        type Drag = {
            c: HTMLElement;
            id: number;
            x: number;
            y: number;
            at: number;
            editor: HTMLElement | null;
            armed: boolean;
            canUp: boolean;
            canDown: boolean;
            canSide: boolean;
            captured: boolean;
            dir: number;
            ext: number;
            cy: number;
            lo: number;
            hi: number;
        };
        let drag: Drag | null = null;
        let held: HTMLElement | null = null, heldAt = 0, heldTimer = 0, settling: Animation | null = null;
        const hold = (c: HTMLElement, off: number) => {
            held = c;
            heldAt = off;
            c.style.setProperty("translate", `0 ${off.toFixed(1)}px`);
            c.dataset.kbDrag = off < -1 ? "lift" : "";
        };
        const take = (dock: Element | null) => {
            if (!held || held !== dock)
                return 0;
            const c = held, off = heldAt;
            held = null;
            heldAt = 0;
            window.clearTimeout(heldTimer);
            c.style.removeProperty("translate");
            delete c.dataset.kbDrag;
            return off;
        };
        const settle = () => {
            const c = held, off = take(held);
            if (!c || Math.abs(off) < 1 || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
                return;
            if (off < -1)
                c.dataset.kbDrag = "lift";
            const a = c.animate([{ translate: `0 ${off.toFixed(1)}px` }, { translate: "0 0" }], { duration: Math.round(180 + Math.min(60, Math.abs(off) / 5)), easing: "cubic-bezier(.2, .9, .3, 1)" });
            settling = a;
            a.onfinish = a.oncancel = () => {
                if (settling === a)
                    settling = null;
                if (held !== c)
                    delete c.dataset.kbDrag;
            };
        };
        const drawnOffset = (c: HTMLElement) => {
            const cs = getComputedStyle(c);
            const t = cs.transform && cs.transform !== "none" ? new DOMMatrixReadOnly(cs.transform).m42 : 0;
            const tr = cs.translate && cs.translate !== "none" ? parseFloat(cs.translate.split(/\s+/)[1] ?? "0") || 0 : 0;
            return t + tr;
        };
        const animates = (a: Animation | null, c: HTMLElement) => !!a && (a.effect as KeyframeEffect | null)?.target === c;
        const expect = (ms: number) => { window.clearTimeout(heldTimer); heldTimer = window.setTimeout(settle, ms); };
        const band = (d: number) => Math.sign(d) * BAND * (1 - 1 / (Math.abs(d) / BAND / 2 + 1));
        const ownGesture = (c: HTMLElement, n: Element) => { const x = n.closest(OWN_GESTURES); return !!x && c.contains(x); };
        const editorOf = (c: HTMLElement): HTMLElement | null => {
            const last = lastField.get(c);
            if (last?.isConnected && c.contains(last) && keyboardField(last))
                return last;
            for (const f of c.querySelectorAll<HTMLElement>("textarea, input, [contenteditable]")) {
                const ed = editableOf(f);
                if (ed && keyboardField(ed) && !ownGesture(c, ed) && ed.getClientRects().length)
                    return ed;
            }
            return null;
        };
        const startDrag = (c: HTMLElement, e: TouchEvent) => {
            if (drag?.captured)
                settle();
            drag = null;
            if (e.touches.length !== 1 || !coarse.matches)
                return;
            const t = e.target, p = e.touches[0];
            if (!(t instanceof Element) || !c.contains(t) || ownGesture(c, t))
                return;
            if (up && hostOf(document.activeElement) !== hostOf(c))
                return;
            if (!c.matches(DOCK) && !up)
                return;
            if (c.querySelector("dialog[open], [role=dialog]:not([popover]):not(dialog)"))
                return;
            try {
                if (c.querySelector(":popover-open"))
                    return;
            }
            catch { }
            const active = document.activeElement;
            if (active instanceof HTMLElement && c.contains(active)) {
                let selected = false;
                if (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) {
                    try {
                        selected = active.selectionStart !== active.selectionEnd;
                    }
                    catch { }
                }
                else if (active.isContentEditable) {
                    const s = window.getSelection();
                    selected = !!s && !s.isCollapsed && !!s.anchorNode && active.contains(s.anchorNode);
                }
                if (selected)
                    return;
            }
            const found = editableOf(t), editor = found && keyboardField(found) && c.contains(found) ? found : null;
            if (ios && editor && editor === active) {
                const r = caretOf(editor);
                if (r && Math.abs(p.clientX - r.left) <= CARET_ZONE && p.clientY >= r.top - 6 && p.clientY <= r.bottom + 6)
                    return;
            }
            for (let n: Element | null = t; n && n !== c; n = n.parentElement) {
                if (n === editor)
                    continue;
                const s = getComputedStyle(n);
                if (/auto|scroll/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1)
                    return;
            }
            drag = { c, id: p.identifier, x: p.clientX, y: p.clientY, at: performance.now(), editor, armed: !editor,
                canUp: !!editor && editor.scrollTop > 0, canDown: !!editor && editor.scrollTop < editor.scrollHeight - editor.clientHeight - 1,
                canSide: !!editor && editor.scrollWidth > editor.clientWidth + 1,
                captured: false, dir: 0, ext: p.clientY, cy: 0, lo: 0, hi: 0 };
        };
        const capture = (d: Drag, y: number) => {
            const c = d.c;
            d.captured = true;
            d.dir = y > d.y ? 1 : -1;
            d.ext = y;
            d.cy = y;
            const caught = animates(ride, c) || animates(settling, c) ? drawnOffset(c) : 0;
            if (animates(ride, c)) {
                ride?.cancel();
                ride = null;
            }
            if (animates(settling, c)) {
                settling?.cancel();
                settling = null;
            }
            if (held && held !== c)
                settle();
            const a = document.activeElement, typingHere = typing(a) && c.contains(a) && a !== backHidden;
            if (c.matches(DOCK) && kb > 0 && host?.contains(c)) {
                d.lo = 0;
                d.hi = inset;
            }
            else if (c.matches(DOCK) && !up && !typingHere && !cramped(expected())) {
                const h = hostOf(c);
                d.lo = h ? -Math.max(0, Math.round(Math.min(h.getBoundingClientRect().bottom, el.getBoundingClientRect().bottom) - keyboardTop(expected()))) : 0;
                d.hi = 0;
            }
            if (held === c)
                d.cy -= heldAt;
            else if (Math.abs(caught) >= 1) {
                hold(c, caught);
                d.cy -= caught;
            }
        };
        const moveDrag = (c: HTMLElement, e: TouchEvent) => {
            const d = drag;
            if (!d || d.c !== c)
                return;
            const p = Array.from(e.changedTouches).find((q) => q.identifier === d.id);
            if (!p)
                return;
            const dx = p.clientX - d.x, dy = p.clientY - d.y, far = Math.hypot(dx, dy);
            if (!d.armed) {
                if (far < FIRM)
                    return;
                const scrolls = dy > 0 ? d.canUp : dy < 0 ? d.canDown : d.canUp || d.canDown;
                if ((ios && performance.now() - d.at > HOLD_MS) || scrolls || (d.canSide && Math.abs(dx) > Math.abs(dy))) {
                    drag = null;
                    return;
                }
                d.armed = true;
            }
            if (!e.cancelable) {
                cancelDrag(c);
                return;
            }
            if (!d.captured) {
                if (far < CLASSIFY) {
                    if (d.editor)
                        e.preventDefault();
                    return;
                }
                if (Math.abs(dy) <= DOMINANCE * Math.abs(dx) || (dy < 0 && !c.matches(DOCK))) {
                    drag = null;
                    return;
                }
                capture(d, p.clientY);
            }
            e.preventDefault();
            const y = p.clientY;
            if (d.dir > 0 ? y > d.ext : y < d.ext)
                d.ext = y;
            else if (Math.abs(y - d.ext) > REVERSE) {
                d.dir = -d.dir;
                d.ext = y;
            }
            const off = y - d.cy;
            hold(c, off < d.lo ? d.lo + band(off - d.lo) : off > d.hi ? d.hi + band(off - d.hi) : off);
        };
        const endDrag = (c: HTMLElement, e: TouchEvent) => {
            const d = drag;
            if (!d || d.c !== c || !Array.from(e.changedTouches).some((q) => q.identifier === d.id))
                return;
            drag = null;
            if (!d.captured)
                return;
            if (e.cancelable)
                e.preventDefault();
            clickGuard = c;
            clickGuardAt = performance.now();
            const active = document.activeElement;
            if (d.dir > 0 && up && typing(active)) {
                guard = active.closest<HTMLElement>("[data-composer]") ?? c;
                expect(700);
                active.blur();
            }
            else if (d.dir < 0 && !(up && active instanceof Node && c.contains(active))) {
                const ed = editorOf(c);
                if (!ed) {
                    settle();
                    return;
                }
                if (ed === active && ed !== backHidden) {
                    settle();
                    return;
                }
                if (ed === active && ed === backHidden)
                    ed.blur();
                guard = null;
                expect(800);
                ed.focus({ preventScroll: true });
                if (document.activeElement !== ed)
                    settle();
            }
            else
                settle();
        };
        const cancelDrag = (c: HTMLElement) => {
            const d = drag;
            if (!d || d.c !== c)
                return;
            drag = null;
            if (d.captured)
                settle();
        };
        const mine: ComposerTouches = { start: startDrag, move: moveDrag, end: endDrag, cancel: cancelDrag };
        owner = mine;
        const onUserInput = () => { guard = null; clickGuard = null; };
        const onClick = (e: MouseEvent) => {
            const c = clickGuard;
            clickGuard = null;
            if (c && performance.now() - clickGuardAt < CLICK_AFTER_LIFT_MS && e.target instanceof Node && c.contains(e.target)) {
                e.preventDefault();
                e.stopImmediatePropagation();
            }
        };
        const onTouchFirst = () => { guard = null; clickGuard = null; };
        const onHidden = () => {
            if (document.hidden) {
                drag = null;
                fieldDrag = null;
                letGo(false);
                settle();
            }
        };
        const typedComposer = () => {
            const a = document.activeElement;
            return up && typing(a) ? a.closest<HTMLElement>("[data-composer]") : null;
        };
        typedNow = typedComposer;
        const reachComposer = (t: Element, x: number) => {
            const typed = typedComposer();
            if (typed)
                return hostOf(t) === hostOf(typed) ? typed : null;
            const a = document.activeElement;
            if (!up || kb <= 0 || !typing(a) || a.closest(".ms, .tw-picker, dialog, [role=dialog]") ||
                t.closest("input, textarea, select, [contenteditable]"))
                return null;
            const pane = hostOf(a);
            if (!pane || hostOf(t) !== pane)
                return null;
            let best: HTMLElement | null = null, distance = Infinity, height = 0;
            for (const c of pane.querySelectorAll<HTMLElement>(DOCK)) {
                if (hostOf(c) !== pane || !c.getClientRects().length)
                    continue;
                const rect = c.getBoundingClientRect(), gap = keyboardTop(kb) - rect.bottom;
                if (rect.width <= 0 || rect.height <= 0 || rect.height > full * 0.45 || gap <= -4 || gap >= 48 ||
                    x < rect.left || x > rect.right)
                    continue;
                let visible = true;
                for (let n: HTMLElement | null = c; n; n = n.parentElement) {
                    const style = getComputedStyle(n);
                    if (style.visibility !== "visible" || style.display === "none" || Number(style.opacity) <= 0.01) {
                        visible = false;
                        break;
                    }
                }
                if (!visible || Math.abs(gap) > distance || (Math.abs(gap) === distance && rect.height <= height))
                    continue;
                best = c;
                distance = Math.abs(gap);
                height = rect.height;
            }
            return best;
        };
        let pressFinger = false;
        const onPressFinger = (e: PointerEvent) => { pressFinger = e.pointerType !== "mouse"; };
        const onPressKeep = (e: MouseEvent) => {
            if (!pressFinger || !typedComposer())
                return;
            if (e.target instanceof Element && e.target.closest("input, textarea, select, label, [contenteditable]"))
                return;
            e.preventDefault();
        };
        let reach: {
            id: number;
            y: number;
            c: HTMLElement;
            t: Element;
            field: HTMLElement | null;
        } | null = null;
        let reached: {
            id: number;
            c: HTMLElement;
            field: HTMLElement | null;
            cy: number;
            dir: number;
            ext: number;
            hi: number;
            list: HTMLElement | null;
            overflow: string;
        } | null = null;
        const reachStillTyping = (r: {
            c: HTMLElement;
            field: HTMLElement | null;
        }) => r.field
            ? up && document.activeElement === r.field && r.c.isConnected && hostOf(r.field) === hostOf(r.c)
            : typedComposer() === r.c;
        const listOf = (t: Element) => {
            for (let n: Element | null = t; n && n !== el; n = n.parentElement) {
                if (n instanceof HTMLElement && /auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1)
                    return n;
            }
            return null;
        };
        const letList = (list: HTMLElement | null) => {
            if (!list)
                return "";
            const was = list.style.overflowY;
            list.style.overflowY = "hidden";
            if (ios)
                requestAnimationFrame(() => requestAnimationFrame(() => {
                    if (reached?.list === list)
                        list.style.overflowY = was;
                }));
            return was;
        };
        const letGo = (close: boolean) => {
            const f = reached;
            reached = null;
            if (!f)
                return;
            if (f.list)
                f.list.style.overflowY = f.overflow;
            const a = document.activeElement;
            if (close && up && typing(a) && (f.field ? a === f.field : f.c.contains(a))) {
                guard = f.field ?? f.c;
                expect(700);
                a.blur();
            }
            else
                settle();
        };
        const onReachStart = (e: TouchEvent) => {
            reach = null;
            if (reached)
                letGo(false);
            const t = e.target;
            if (e.touches.length !== 1 || !(t instanceof Element) || t.closest(REACH_SKIP))
                return;
            const c = reachComposer(t, e.touches[0].clientX);
            if (!c || !c.matches(DOCK) || c.contains(t))
                return;
            const y = e.touches[0].clientY;
            if (y >= c.getBoundingClientRect().top)
                return;
            const a = document.activeElement;
            reach = { id: e.touches[0].identifier, y, c, t, field: typing(a) && !c.contains(a) ? a : null };
        };
        const onReachMove = (e: TouchEvent) => {
            const f = reached;
            if (f) {
                const p = e.touches.length === 1 ? e.touches[0] : null;
                if (!p || p.identifier !== f.id || !reachStillTyping(f)) {
                    letGo(false);
                    return;
                }
                const y = p.clientY;
                if (f.dir > 0 ? y > f.ext : y < f.ext)
                    f.ext = y;
                else if (Math.abs(y - f.ext) > REVERSE) {
                    f.dir = -f.dir;
                    f.ext = y;
                }
                const off = y - f.cy;
                hold(f.c, off < 0 ? band(off) : off > f.hi ? f.hi + band(off - f.hi) : off);
                return;
            }
            const r = reach;
            if (!r)
                return;
            const p = e.touches.length === 1 ? e.touches[0] : null;
            if (!p || p.identifier !== r.id || !reachStillTyping(r)) {
                reach = null;
                return;
            }
            if (p.clientY - r.y < CLASSIFY || p.clientY < r.c.getBoundingClientRect().top)
                return;
            reach = null;
            if (held && held !== r.c)
                settle();
            const caught = animates(settling, r.c) ? drawnOffset(r.c) : held === r.c ? heldAt : 0;
            if (animates(settling, r.c)) {
                settling?.cancel();
                settling = null;
            }
            const list = listOf(r.t);
            reached = { id: r.id, c: r.c, field: r.field, cy: p.clientY - caught, dir: 1, ext: p.clientY, hi: kb > 0 && host?.contains(r.c) ? inset : 0, list, overflow: letList(list) };
            if (Math.abs(caught) >= 1)
                hold(r.c, caught);
        };
        const onReachEnd = (e: TouchEvent) => {
            reach = null;
            const f = reached;
            if (f && Array.from(e.changedTouches).some((q) => q.identifier === f.id))
                letGo(e.type === "touchend" && f.dir > 0);
        };
        type FieldDrag = {
            id: number;
            f: HTMLElement;
            x: number;
            y: number;
            at: number;
            armed: boolean;
            captured: boolean;
            dir: number;
            ext: number;
            canUp: boolean;
            canDown: boolean;
            canSide: boolean;
        };
        let fieldDrag: FieldDrag | null = null;
        const fieldTurn = (d: FieldDrag, y: number) => {
            if (d.dir > 0 ? y > d.ext : y < d.ext)
                d.ext = y;
            else if (Math.abs(y - d.ext) > REVERSE) {
                d.dir = -d.dir;
                d.ext = y;
            }
        };
        const onFieldStart = (e: TouchEvent) => {
            fieldDrag = null;
            const f = editableOf(e.target), p = e.touches.length === 1 ? e.touches[0] : null;
            if (!p || !up || !f || f !== document.activeElement || !keyboardField(f) || !el.contains(f))
                return;
            if (f.closest("[data-composer]") || f.closest(FIELD_SKIP))
                return;
            let selected = false;
            if (f instanceof HTMLTextAreaElement || f instanceof HTMLInputElement) {
                try {
                    selected = f.selectionStart !== f.selectionEnd;
                }
                catch { }
            }
            else {
                const s = window.getSelection();
                selected = !!s && !s.isCollapsed && !!s.anchorNode && f.contains(s.anchorNode);
            }
            if (selected)
                return;
            const r = ios ? caretOf(f) : null;
            if (r && Math.abs(p.clientX - r.left) <= CARET_ZONE && p.clientY >= r.top - 6 && p.clientY <= r.bottom + 6)
                return;
            const text = f instanceof HTMLTextAreaElement ? listOf(f) ?? f : f;
            fieldDrag = { id: p.identifier, f, x: p.clientX, y: p.clientY, at: performance.now(), armed: false, captured: false, dir: 0, ext: p.clientY,
                canUp: text.scrollTop > 0, canDown: text.scrollTop < text.scrollHeight - text.clientHeight - 1, canSide: f.scrollWidth > f.clientWidth + 1 };
        };
        const onFieldMove = (e: TouchEvent) => {
            const d = fieldDrag;
            if (!d)
                return;
            const p = e.touches.length === 1 ? e.touches[0] : null;
            if (!p || p.identifier !== d.id || !up || document.activeElement !== d.f) {
                fieldDrag = null;
                return;
            }
            const dx = p.clientX - d.x, dy = p.clientY - d.y, far = Math.hypot(dx, dy);
            if (!d.armed) {
                if (far < FIRM)
                    return;
                const scrolls = dy > 0 ? d.canUp : dy < 0 ? d.canDown : d.canUp || d.canDown;
                if ((ios && performance.now() - d.at > HOLD_MS) || scrolls || (d.canSide && Math.abs(dx) > Math.abs(dy))) {
                    fieldDrag = null;
                    return;
                }
                d.armed = true;
            }
            if (!d.captured) {
                if (far < CLASSIFY)
                    return;
                if (dy < 0 || Math.abs(dy) <= DOMINANCE * Math.abs(dx)) {
                    fieldDrag = null;
                    return;
                }
                d.captured = true;
                d.dir = 1;
                d.ext = p.clientY;
                return;
            }
            fieldTurn(d, p.clientY);
        };
        const onFieldEnd = (e: TouchEvent) => {
            const d = fieldDrag, p = d ? Array.from(e.changedTouches).find((q) => q.identifier === d.id) : undefined;
            if (!d || !p)
                return;
            fieldDrag = null;
            if (e.type !== "touchend" || !d.captured)
                return;
            fieldTurn(d, p.clientY);
            if (d.dir < 0 || !up || document.activeElement !== d.f)
                return;
            if (ios && e.cancelable)
                e.preventDefault();
            guard = d.f;
            d.f.blur();
        };
        const atEnd = new WeakMap<Element, number>();
        const endKeeper = new ResizeObserver((entries) => {
            const rows = entries.flatMap(({ target: n }) => {
                const was = atEnd.get(n);
                if (!n.isConnected) {
                    atEnd.delete(n);
                    endKeeper.unobserve(n);
                    return [];
                }
                if (was === undefined)
                    return [];
                const h = n.clientHeight;
                return [{ n, h, bottom: h > 0 && h < was - 0.5 && (!kb || keyboardHost?.contains(n)) ? n.scrollHeight - h : null }];
            });
            for (const { n, h, bottom } of rows) {
                if (!h)
                    continue;
                if (bottom !== null)
                    n.scrollTop = bottom;
                atEnd.set(n, h);
            }
        });
        const scrolled = new Set<HTMLElement>();
        const readScrolls = () => {
            const rows = [...scrolled].filter(n => n.isConnected && !n.closest("[inert],[hidden]")).map(n => {
                const h = n.clientHeight, top = n.scrollTop;
                return { n, h, end: top > 0 && n.scrollHeight - top - h <= 1 };
            });
            scrolled.clear();
            return () => {
                for (const { n, h, end } of rows) {
                    if (end) {
                        if (!atEnd.has(n))
                            endKeeper.observe(n);
                        atEnd.set(n, h);
                    }
                    else if (atEnd.delete(n))
                        endKeeper.unobserve(n);
                }
            };
        };
        const onScroll = (e: Event) => {
            const n = e.target;
            if (!(n instanceof HTMLElement) || !el.contains(n) || n instanceof HTMLTextAreaElement || n.isContentEditable ||
                n.matches(".mt-scroll,.tw-tabs,.set-scrollrow,[data-space-order-list]"))
                return;
            scrolled.add(n);
            if (kb || typing(document.activeElement))
                readScrolls()();
            else
                scheduleCoverage(readScrolls);
        };
        const claim = (next: HTMLElement | null) => {
            if (keyboardHost === next)
                return;
            if (keyboardHost && next) {
                drag = null;
                fieldDrag = null;
                reach = null;
                letGo(false);
                ride?.cancel();
                ride = null;
                take(held);
                settling?.cancel();
                settling = null;
            }
            if (keyboardHost)
                delete keyboardHost.dataset.kbHost;
            keyboardHost = next;
            if (next) {
                next.dataset.kbHost = "";
                el.dataset.keyboardHost = next.matches("[local_04b6c3b19b6e]") ? "itsha"
                    : next.closest('.workspace-drawer-frame[data-drawer-kind="picker"]') ? "picker" : "field";
            }
            else
                delete el.dataset.keyboardHost;
        };
        const show = (K: number) => {
            kb = K;
            el.style.setProperty("--ws-kb", `${Math.max(0, Math.round(el.getBoundingClientRect().bottom - keyboardTop(K)))}px`);
            if (!("keyboard" in el.dataset))
                el.dataset.keyboard = "";
            place(K);
        };
        const clear = () => {
            ride?.cancel();
            ride = null;
            kb = 0;
            el.style.removeProperty("--ws-kb");
            el.style.removeProperty("--ws-vvt");
            delete el.dataset.keyboard;
            const was = host;
            release();
            claim(null);
            if (held && held.matches(DOCK) && was?.contains(held))
                take(held);
            else
                settle();
        };
        const onViewport = () => {
            if (Math.abs(vv.width - width) > 1) {
                width = vv.width;
                full = Math.max(vv.height, window.innerHeight);
                drag = null;
                fieldDrag = null;
                settle();
            }
            full = Math.max(full, vv.height);
            const K = Math.round(full - vv.height), t = document.activeElement;
            const wasUp = up;
            up = coarse.matches && K > KEYBOARD_MIN && typing(t);
            if (wasUp && !up && typing(t))
                backHidden = t;
            else if (up)
                backHidden = null;
            if (coarse.matches && K > KEYBOARD_MIN && (typing(t) || (!ios && kb > 0))) {
                if (keyboardField(t))
                    remember(K);
                if (cramped(K)) {
                    if (kb)
                        clear();
                    return;
                }
                if (Math.abs(K - kb) > 1) {
                    const was = kb, before = inset, dock = dockOf(t);
                    if (drag?.captured)
                        drag = null;
                    if (held && held !== dock)
                        settle();
                    show(K);
                    rideDock(dock, inset - (was ? before : 0) + take(dock), false);
                    reveal(K);
                }
                const vt = Math.round(vv.offsetTop);
                if (phone && vt > 0)
                    el.style.setProperty("--ws-vvt", `${vt}px`);
                else
                    el.style.removeProperty("--ws-vvt");
            }
            else if (kb) {
                clear();
            }
            else if (held && !drag && typing(t) && K > 0) {
                settle();
            }
        };
        const onFocusIn = (e: FocusEvent) => {
            const c = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-composer]") : null;
            if (c && keyboardField(e.target) && !ownGesture(c, e.target))
                lastField.set(c, e.target);
            if (kb && typing(e.target)) {
                place(kb);
                reveal(kb);
            }
            else if (typing(e.target))
                onViewport();
        };
        const onFocusOut = (e: FocusEvent) => {
            if (e.target === backHidden)
                backHidden = null;
            if (!ios || typing(e.relatedTarget))
                return;
            up = false;
            if (!kb) {
                settle();
                return;
            }
            const dock = dockOf(e.target), I = inset, off = take(dock);
            clear();
            rideDock(dock, off - I, true);
        };
        let press: {
            x: number;
            y: number;
            at: number;
        } | null = null;
        const onTouchStart = (e: TouchEvent) => {
            const p = e.touches.length === 1 ? e.touches[0] : null;
            press = p ? { x: p.clientX, y: p.clientY, at: performance.now() } : null;
        };
        const onTouchEnd = (e: TouchEvent) => {
            const start = press, p = e.changedTouches[0];
            press = null;
            if (drag?.captured)
                return;
            if (!start || !p || e.touches.length || !e.cancelable)
                return;
            if (Math.hypot(p.clientX - start.x, p.clientY - start.y) > 10 || performance.now() - start.at > 500)
                return;
            const field = editableOf(e.target);
            if (!field || field === document.activeElement || !keyboardField(field))
                return;
            if (!kb) {
                if (cramped(expected()))
                    return;
                const box = (hostOf(field) ?? field).getBoundingClientRect();
                if (box.top > keyboardTop(expected()) - 60)
                    return;
            }
            const text = field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement ? field : null;
            const at = text ? offsetAt(text, p.clientX, p.clientY) : null;
            e.preventDefault();
            field.focus({ preventScroll: true });
            if (text) {
                try {
                    text.setSelectionRange(at ?? text.value.length, at ?? text.value.length);
                }
                catch { }
            }
            else {
                const range = document.caretRangeFromPoint?.(p.clientX, p.clientY), sel = window.getSelection();
                if (range && sel && field.contains(range.startContainer)) {
                    sel.removeAllRanges();
                    sel.addRange(range);
                }
            }
            if (kb)
                reveal(kb);
        };
        const nativeFocus = HTMLElement.prototype.focus;
        HTMLElement.prototype.focus = function (this: HTMLElement, options?: FocusOptions) {
            if (guard?.contains(this))
                return;
            if (!ios || options?.preventScroll || !keyboardField(this))
                return nativeFocus.call(this, options);
            nativeFocus.call(this, { ...options, preventScroll: true });
            if (document.activeElement === this)
                reveal(kb);
        };
        const paneChanges = new MutationObserver(records => {
            if (!host)
                return;
            if (!host.isConnected || !el.contains(host) || host.closest("[data-pane-parked]") || (host.hasAttribute("data-kb-lift") && !host.hasAttribute("data-mobile-pane"))) {
                release();
                return;
            }
            const frame = paneFrame(host);
            if (frame === placedFrame && records.every(record => record.type === "attributes" && record.target === host && record.attributeName === "style"))
                return;
            if (!host.getClientRects().length) {
                release();
                return;
            }
            focus(host.hasAttribute("data-mobile-pane") ? host : null);
            if (kb && host.hasAttribute("data-mobile-pane") && frame !== placedFrame)
                place(kb);
        });
        vv.addEventListener("resize", onViewport);
        vv.addEventListener("scroll", onViewport);
        document.addEventListener("focusin", onFocusIn, true);
        document.addEventListener("focusout", onFocusOut, true);
        document.addEventListener("touchstart", onTouchFirst, { capture: true, passive: true });
        document.addEventListener("pointerdown", onUserInput, { capture: true, passive: true });
        document.addEventListener("keydown", onUserInput, true);
        document.addEventListener("click", onClick, true);
        document.addEventListener("visibilitychange", onHidden);
        document.addEventListener("scroll", onScroll, { capture: true, passive: true });
        document.addEventListener("pointerdown", onPressFinger, { capture: true, passive: true });
        document.addEventListener("mousedown", onPressKeep, true);
        document.addEventListener("touchstart", onReachStart, { capture: true, passive: true });
        document.addEventListener("touchmove", onReachMove, { capture: true, passive: true });
        document.addEventListener("touchend", onReachEnd, { capture: true, passive: true });
        document.addEventListener("touchcancel", onReachEnd, { capture: true, passive: true });
        document.addEventListener("touchstart", onFieldStart, { capture: true, passive: true });
        document.addEventListener("touchmove", onFieldMove, { capture: true, passive: true });
        document.addEventListener("touchcancel", onFieldEnd, { capture: true, passive: true });
        if (ios) {
            document.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
            document.addEventListener("touchend", onTouchEnd, { capture: true, passive: false });
        }
        document.addEventListener("touchend", onFieldEnd, { capture: true, passive: !ios });
        return () => {
            paneChanges.disconnect();
            cancelCoverage(readScrolls);
            scrolled.clear();
            endKeeper.disconnect();
            document.removeEventListener("scroll", onScroll, true);
            if (typedNow === typedComposer)
                typedNow = () => null;
            document.removeEventListener("pointerdown", onPressFinger, true);
            document.removeEventListener("mousedown", onPressKeep, true);
            document.removeEventListener("touchstart", onReachStart, true);
            document.removeEventListener("touchmove", onReachMove, true);
            document.removeEventListener("touchend", onReachEnd, true);
            document.removeEventListener("touchcancel", onReachEnd, true);
            document.removeEventListener("touchstart", onFieldStart, true);
            document.removeEventListener("touchmove", onFieldMove, true);
            document.removeEventListener("touchend", onFieldEnd, true);
            document.removeEventListener("touchcancel", onFieldEnd, true);
            HTMLElement.prototype.focus = nativeFocus;
            if (owner === mine)
                owner = null;
            vv.removeEventListener("resize", onViewport);
            vv.removeEventListener("scroll", onViewport);
            document.removeEventListener("focusin", onFocusIn, true);
            document.removeEventListener("focusout", onFocusOut, true);
            document.removeEventListener("touchstart", onTouchFirst, true);
            document.removeEventListener("pointerdown", onUserInput, true);
            document.removeEventListener("keydown", onUserInput, true);
            document.removeEventListener("click", onClick, true);
            document.removeEventListener("visibilitychange", onHidden);
            document.removeEventListener("touchstart", onTouchStart, true);
            document.removeEventListener("touchend", onTouchEnd, true);
            drag = null;
            fieldDrag = null;
            letGo(false);
            clear();
        };
    }, [root, phone]);
}

"use client";
import { holdRing, type HoldRing } from "../hold-ring.ts";
import { useEffect, useRef, type RefObject } from "react";
import { createDragCursor, createDragGhost } from "../../drag-preview.ts";
import { useTouchDragSurfaces } from "../../useTouchDragSurfaces.ts";
import { DAY_NAME } from "./model.ts";
import { IC } from "./ui.tsx";
const LONG_PRESS_MS = 420;
const TOUCH_SLOP = 8, MOUSE_START = 5;
const EDGE = 56, STEP = 16;
type Press = {
    id: string;
    from: number | null;
    name: string;
    card: HTMLElement;
    x0: number;
    y0: number;
    pointer: number;
    touch: boolean;
    timer: number;
};
export function useDayDrag({ root, enabled, isOn, onMove }: {
    root: RefObject<HTMLElement | null>;
    enabled: boolean;
    isOn: (id: string, day: number) => boolean;
    onMove: (id: string, from: number | null, to: number, anchor?: string, below?: boolean) => void;
}) {
    const live = useRef({ isOn, onMove });
    useEffect(() => { live.current = { isOn, onMove }; }, [isOn, onMove]);
    useTouchDragSurfaces(root, enabled, "[data-day-card]");
    useEffect(() => {
        const el = root.current;
        if (!el || !enabled)
            return;
        let press: Press | null = null, lifted = false, target: HTMLElement | null = null, x = 0, y = 0, frame = 0, clickGuard = 0;
        let ring: HoldRing | null = null;
        let chip: ReturnType<typeof createDragCursor> | null = null;
        let marker: ReturnType<typeof createDragGhost> | null = null;
        let landing: {
            anchor?: string;
            below: boolean;
            noop: boolean;
        } | null = null;
        const scroller = () => el.closest<HTMLElement>(".wkw-scroll") ?? el;
        const dayAt = (px: number, py: number) => {
            const hit = document.elementFromPoint(px, py)?.closest<HTMLElement>("[data-day-section]");
            return hit && el.contains(hit) ? hit : null;
        };
        const paint = () => {
            if (!press || !chip)
                return;
            const section = dayAt(x, y), day = section ? Number(section.dataset.daySection) : null;
            if (section !== target) {
                target?.removeAttribute("data-drop");
                target = section;
                target?.setAttribute("data-drop", "");
            }
            if (section) {
                const all = [...section.querySelectorAll<HTMLElement>('[data-day-card]')], cards = all.filter(card => card.dataset.id !== press!.id);
                const before = cards.findIndex(card => y < (card.getBoundingClientRect().top + card.getBoundingClientRect().bottom) / 2), index = before < 0 ? cards.length : before;
                const anchor = cards[index] ?? cards.at(-1), below = index === cards.length;
                landing = { anchor: anchor?.dataset.id, below, noop: day === press.from && index === all.findIndex(card => card.dataset.id === press!.id) };
                const box = (anchor ?? section.querySelector('h3') ?? section).getBoundingClientRect();
                const top = anchor ? (below ? box.bottom + 4 : box.top - 4) : box.top + 2;
                marker?.render(scroller(), [{ id: 'carry:0', label: press.name, moving: true, depth: 0, rect: { left: box.left, right: box.right, top, bottom: top + 2 } }]);
            }
            else {
                landing = null;
                marker?.clear();
            }
            const duplicate = !!day && day !== press.from && live.current.isOn(press.id, day);
            if (duplicate)
                marker?.clear();
            const hint = !day ? "Drop on a day" : duplicate ? `Already on ${DAY_NAME[day]}` : landing?.noop ? 'Current position'
                : day === press.from ? `Reorder on ${DAY_NAME[day]}` : press.from === null ? `Add to ${DAY_NAME[day]}` : `Move to ${DAY_NAME[day]}`;
            chip.show(x, y, hint, press.touch);
        };
        const tick = () => {
            frame = 0;
            if (!lifted)
                return;
            const box = scroller(), r = box.getBoundingClientRect();
            const up = r.top + EDGE - y, down = y - (r.bottom - EDGE);
            const by = up > 0 ? -Math.ceil(STEP * Math.min(1, up / EDGE)) : down > 0 ? Math.ceil(STEP * Math.min(1, down / EDGE)) : 0;
            if (by) {
                box.scrollTop += by;
                paint();
            }
            frame = requestAnimationFrame(tick);
        };
        const end = (drop: boolean) => {
            ring?.cancel();
            ring = null;
            const p = press;
            window.clearTimeout(p?.timer ?? 0);
            if (lifted && p) {
                clickGuard = performance.now();
                const day = target ? Number(target.dataset.daySection) : null;
                if (drop && day && landing && !landing.noop && (day === p.from || !live.current.isOn(p.id, day)))
                    live.current.onMove(p.id, p.from, day, landing.anchor, landing.below);
            }
            p?.card.removeAttribute("data-lifted");
            p?.card.removeEventListener("touchmove", touchMove);
            target?.removeAttribute("data-drop");
            target = null;
            chip?.clear();
            chip = null;
            marker?.clear();
            marker = null;
            if (frame)
                cancelAnimationFrame(frame);
            frame = 0;
            press = null;
            lifted = false;
            landing = null;
            window.removeEventListener("pointermove", move, true);
            window.removeEventListener("pointerup", up, true);
            window.removeEventListener("pointercancel", cancel, true);
            window.removeEventListener("keydown", key, true);
            window.removeEventListener("blur", stop);
            document.removeEventListener("visibilitychange", hidden);
        };
        const lift = () => {
            if (!press || lifted)
                return;
            if (!press.card.isConnected) {
                end(false);
                return;
            }
            lifted = true;
            ring?.lift();
            ring = null;
            press.card.setAttribute("data-lifted", "");
            chip = createDragCursor(el, press.name, IC.dumbbell);
            marker = createDragGhost({ stationary: true });
            if (press.touch) {
                try {
                    navigator.vibrate?.(8);
                }
                catch { }
            }
            paint();
            frame = requestAnimationFrame(tick);
        };
        const move = (e: PointerEvent) => {
            if (!press || e.pointerId !== press.pointer)
                return;
            x = e.clientX;
            y = e.clientY;
            const far = Math.hypot(x - press.x0, y - press.y0);
            if (!lifted) {
                if (press.touch) {
                    if (far > TOUCH_SLOP)
                        end(false);
                }
                else if (far >= MOUSE_START)
                    lift();
                return;
            }
            if (e.cancelable)
                e.preventDefault();
            paint();
        };
        const up = (e: PointerEvent) => {
            if (press && e.pointerId === press.pointer)
                end(true);
        };
        const cancel = (e: PointerEvent) => {
            if (press && e.pointerId === press.pointer)
                end(false);
        };
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape" && press) {
                e.preventDefault();
                e.stopPropagation();
                end(false);
            }
        };
        const stop = () => end(false);
        const hidden = () => {
            if (document.hidden)
                end(false);
        };
        const down = (e: PointerEvent) => {
            if (press || e.button !== 0 || !e.isPrimary)
                return;
            const t = e.target as HTMLElement | null;
            const card = t?.closest<HTMLElement>("[data-day-card]");
            if (!card || !el.contains(card) || t?.closest("button, a, input, select, textarea, .wkw-menuwrap"))
                return;
            const id = card.dataset.id;
            if (!id || id.startsWith('tmp_'))
                return;
            if (e.pointerType === 'touch' && card.closest('.tw-mobile') && (e.clientX <= 40 || e.clientX >= window.innerWidth - 40))
                return;
            if (e.pointerType !== 'touch')
                e.preventDefault();
            press = { id, from: card.dataset.day ? Number(card.dataset.day) : null, name: card.querySelector(".wkw-dname")?.textContent ?? "Workout",
                card, x0: e.clientX, y0: e.clientY, pointer: e.pointerId, touch: e.pointerType === "touch", timer: 0 };
            x = e.clientX;
            y = e.clientY;
            if (press.touch) {
                ring = holdRing(card, LONG_PRESS_MS);
                press.timer = window.setTimeout(lift, LONG_PRESS_MS);
                card.addEventListener("touchmove", touchMove, { passive: false });
            }
            window.addEventListener("pointermove", move, { capture: true, passive: false });
            window.addEventListener("pointerup", up, true);
            window.addEventListener("pointercancel", cancel, true);
            window.addEventListener("keydown", key, true);
            window.addEventListener("blur", stop);
            document.addEventListener("visibilitychange", hidden);
        };
        const touchMove = (e: TouchEvent) => {
            const finger = e.touches[0];
            if (press && !lifted && (e.touches.length !== 1 || finger && Math.hypot(finger.clientX - press.x0, finger.clientY - press.y0) > TOUCH_SLOP))
                end(false);
            if (lifted && e.cancelable)
                e.preventDefault();
        };
        const click = (e: MouseEvent) => {
            if (performance.now() - clickGuard < 400) {
                e.preventDefault();
                e.stopPropagation();
            }
        };
        const menu = (e: Event) => {
            if (press || lifted)
                e.preventDefault();
        };
        el.addEventListener("pointerdown", down);
        el.addEventListener("click", click, true);
        el.addEventListener("contextmenu", menu);
        return () => {
            end(false);
            el.removeEventListener("pointerdown", down);
            el.removeEventListener("click", click, true);
            el.removeEventListener("contextmenu", menu);
        };
    }, [root, enabled]);
}

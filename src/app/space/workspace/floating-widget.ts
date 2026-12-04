"use client";
import { forgetOpenSpot } from "./widgets/open-drag.ts";
import { useEffect, useMemo, useRef, useSyncExternalStore, type ComponentType, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
export type FloatSpot = {
    x: number;
    y: number;
};
export const FLOAT_DRAG_EVENT = "itsha-floating-widget-drag";
export const FLOAT_PLACE_EVENT = "itsha-floating-widget-place";
export function minimiseOntoWindow(floater: HTMLElement | null | undefined, win: HTMLElement | null | undefined) {
    if (!floater || !win || "docked" in win.dataset || "smallScreen" in floater.dataset)
        return;
    const area = floater.parentElement?.querySelector(":scope > .fw-bounds")?.getBoundingClientRect();
    const box = win.getBoundingClientRect(), width = floater.offsetWidth, height = floater.offsetHeight;
    if (!area?.width || !area.height || !box.width || !width)
        return;
    const { column, row } = nineCell(box, area);
    const left = column === 0 ? box.left : column === 1 ? box.left + (box.width - width) / 2 : box.right - width;
    const top = row === 0 ? box.top : row === 1 ? box.top + (box.height - height) / 2 : box.bottom - height;
    floater.dispatchEvent(new CustomEvent(FLOAT_PLACE_EVENT, { detail: { left, top } }));
    const id = floater.dataset.floatingWidget;
    if (id)
        forgetOpenSpot(id, "big");
}
type Rect = {
    left: number;
    top: number;
    width: number;
    height: number;
};
export function nineCell(box: Rect, room: Rect) {
    const third = (centre: number, start: number, size: number) => Math.min(2, Math.max(0, Math.floor((centre - start) * 3 / size)));
    return { column: third(box.left + box.width / 2, room.left, room.width), row: third(box.top + box.height / 2, room.top, room.height) };
}
export function windowAtMiniWidget(mini: DOMRect, room: DOMRect, width: number) {
    const { column, row } = nineCell(mini, room);
    const left = column === 0 ? mini.left : column === 1 ? mini.left + (mini.width - width) / 2 : mini.right - width;
    return { left: Math.max(room.left, Math.min(left, room.right - width)), row };
}
export type FloatView = "small" | "big";
type Box = {
    left: number;
    top: number;
    width: number;
    height: number;
};
const isShare = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;
export function readFloatSpot(key: string, fallback: FloatSpot, view?: FloatView): FloatSpot {
    try {
        const raw = JSON.parse(localStorage.getItem(key) ?? "null") as Record<string, unknown> | null;
        const saved = (view ? raw?.[view] : raw) as {
            x?: unknown;
            y?: unknown;
        } | null | undefined;
        if (saved && isShare(saved.x) && isShare(saved.y))
            return { x: saved.x, y: saved.y };
    }
    catch { }
    return fallback;
}
export function readSavedSpot(key: string, view: FloatView): FloatSpot | null {
    const none = { x: -1, y: -1 }, spot = readFloatSpot(key, none, view);
    return spot === none ? null : spot;
}
export function saveFloatSpot(key: string, spot: FloatSpot, view?: FloatView) {
    try {
        if (!view) {
            localStorage.setItem(key, JSON.stringify(spot));
            return;
        }
        let all: Record<string, unknown> = {};
        try {
            const raw = JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
            if (raw && typeof raw === "object" && !Array.isArray(raw))
                all = raw as Record<string, unknown>;
        }
        catch { }
        localStorage.setItem(key, JSON.stringify({ ...all, [view]: spot }));
    }
    catch { }
}
export function spotIn(room: Box, box: Box): FloatSpot {
    const spanX = Math.max(0, room.width - box.width), spanY = Math.max(0, room.height - box.height);
    return { x: spanX > 0 ? Math.min(1, Math.max(0, (box.left - room.left) / spanX)) : 1,
        y: spanY > 0 ? Math.min(1, Math.max(0, (box.top - room.top) / spanY)) : 0 };
}
const SELECTOR = "[data-floating-widget]";
const MARGIN = 8;
const BAR_CLEAR = 72;
type Known = {
    room: RefObject<Element | null>;
    vars: readonly [
        string,
        string
    ];
};
const known = new WeakMap<Element, Known>();
const STACKED = "local_e189ba0a703f";
const LOWEST = 60, HIGHEST = 64;
const pressedAt = new WeakMap<Element, number>();
let pressClock = 0;
const tier = (element: Element) => element.matches(".local_bf46d9fca2de") ? 0 : element.matches(SELECTOR) ? 1 : 2;
export const STACKED_WIDGET = "local_8092f628034e";
export function raiseFloatingWidget(element: HTMLElement) {
    const host = element.parentElement;
    if (!host)
        return;
    pressedAt.set(element, ++pressClock);
    const order = Array.from(host.querySelectorAll<HTMLElement>(STACKED))
        .sort((a, b) => (pressedAt.get(a) ?? 0) - (pressedAt.get(b) ?? 0) || tier(a) - tier(b));
    order.forEach((item, i) => item.style.setProperty("--fw-z", String(Math.max(LOWEST, HIGHEST - (order.length - 1 - i)))));
}
export function isFrontWidgetWindow(element: HTMLElement | null) {
    const host = element?.parentElement;
    if (!element || !host)
        return false;
    const rank = (item: Element) => Number(getComputedStyle(item).zIndex) || 0, own = rank(element);
    return Array.from(host.querySelectorAll(":scope > :is(.fw-pop, .mp-pop)")).every(other => other === element || rank(other) <= own);
}
const drops = new Map<string, {
    x: number;
    y: number;
}>();
export function dropFloatingWidgetAt(id: string, point: {
    x: number;
    y: number;
}) { drops.set(id, point); }
export function takeDroppedSpot(id: string, element: HTMLElement, room: Element | null): FloatSpot | null {
    const point = drops.get(id);
    drops.delete(id);
    if (!point || !room)
        return null;
    const area = room.getBoundingClientRect(), width = element.offsetWidth, height = element.offsetHeight;
    if (!area.width || !width)
        return null;
    return spotIn(area, { left: point.x - width / 2, top: point.y - height / 2, width, height });
}
export function settleFloatingWidget(element: HTMLElement): FloatSpot | null {
    const meta = known.get(element), host = element.parentElement, room = meta?.room.current;
    if (!meta || !host || !room || !element.isConnected)
        return null;
    const area = room.getBoundingClientRect(), own = element.getBoundingClientRect();
    if (!own.width || !own.height)
        return null;
    const others = Array.from(host.querySelectorAll<HTMLElement>(`:scope > ${SELECTOR}`))
        .filter(other => other !== element && !("dragging" in other.dataset))
        .map(other => other.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0)
        .map(rect => ({ left: rect.left - MARGIN, top: rect.top - MARGIN, width: rect.width + 2 * MARGIN, height: rect.height + 2 * MARGIN }));
    const touches = (a: Box, b: Box) => a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
    const blocked = (box: Box) => others.some(other => touches(box, other));
    const start: Box = { left: own.left, top: own.top, width: own.width, height: own.height };
    if (!blocked(start))
        return null;
    const at = (left: number, top: number): Box => ({
        left: Math.max(area.left, Math.min(left, area.right - own.width)),
        top: Math.max(area.top, Math.min(top, area.bottom - own.height)), width: own.width, height: own.height,
    });
    const spots: Box[] = [];
    for (const other of others) {
        if (!touches(start, other))
            continue;
        spots.push(at(other.left - own.width, own.top), at(other.left + other.width, own.top), at(own.left, other.top - own.height), at(own.left, other.top + other.height));
    }
    const free = spots.filter(box => !blocked(box)), pool = free.length ? free : spots;
    if (!pool.length)
        return null;
    const distance = (box: Box) => Math.hypot(box.left - own.left, box.top - own.top);
    const best = pool.reduce((pick, box) => distance(box) < distance(pick) ? box : pick);
    const spot = spotIn({ left: area.left, top: area.top, width: area.width, height: area.height }, best);
    element.style.setProperty(meta.vars[0], String(spot.x));
    element.style.setProperty(meta.vars[1], String(spot.y));
    return spot;
}
export function placeFloatingWidget(element: HTMLElement, view: FloatView): FloatSpot | null {
    const meta = known.get(element), host = element.parentElement, room = meta?.room.current;
    if (!meta || !host || !room || !element.isConnected)
        return null;
    const area = room.getBoundingClientRect(), own = element.getBoundingClientRect();
    if (!own.width || !own.height || !area.width || !area.height)
        return null;
    const grow = (rect: DOMRect | Box): Box => ({ left: rect.left - MARGIN, top: rect.top - MARGIN, width: rect.width + 2 * MARGIN, height: rect.height + 2 * MARGIN });
    const widgets = Array.from(host.querySelectorAll<HTMLElement>(`:scope > ${SELECTOR}`))
        .filter(other => other !== element && !("dragging" in other.dataset) && !("placing" in other.dataset))
        .map(other => other.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0).map(grow);
    const touches = (a: Box, b: Box) => a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
    const roomBox: Box = { left: area.left, top: area.top, width: area.width, height: area.height };
    const composers = view === "big"
        ? Array.from(document.querySelectorAll<HTMLElement>('[data-composer="bottom"]'))
            .filter(el => el.closest(".tw-panel, .tw-float"))
            .map(el => el.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0)
            .map(grow).filter(rect => touches(rect, roomBox))
        : [];
    const width = own.width, height = own.height;
    let left = area.right - width, top = view === "small" ? area.top + area.height * 0.65 - height : area.bottom - BAR_CLEAR - height;
    top = Math.max(area.top, Math.min(top, area.bottom - height));
    let placed = false;
    for (let step = 0; step < 32; step++) {
        const box = { left, top, width, height };
        const under = composers.filter(composer => touches(box, composer));
        if (under.length) {
            top = Math.min(...under.map(composer => composer.top)) - height;
        }
        else {
            const hit = widgets.filter(other => touches(box, other));
            if (!hit.length) {
                placed = true;
                break;
            }
            if (view === "small")
                top = Math.min(...hit.map(other => other.top)) - height;
            else
                left = Math.min(...hit.map(other => other.left)) - width;
        }
        if (top < area.top || left < area.left)
            break;
    }
    const box = { left: Math.max(area.left, Math.min(left, area.right - width)), top: Math.max(area.top, Math.min(top, area.bottom - height)), width, height };
    const spot = spotIn({ left: area.left, top: area.top, width: area.width, height: area.height }, box);
    element.style.setProperty(meta.vars[0], String(spot.x));
    element.style.setProperty(meta.vars[1], String(spot.y));
    if (!placed)
        return settleFloatingWidget(element) ?? spot;
    return spot;
}
export type FloatingWidgetOptions = {
    id: string;
    room: RefObject<Element | null>;
    vars: readonly [
        string,
        string
    ];
    onDrop: (spot: FloatSpot) => void;
    onStart?: () => void;
    capture?: "press" | "drag";
    threshold?: (pointerType: string) => number;
};
export function useFloatingWidget(options: FloatingWidgetOptions) {
    const latest = useRef(options);
    latest.current = options;
    const held = useRef<{
        id: number;
        x: number;
        y: number;
        moved: boolean;
        type: string;
        detach?: () => void;
    } | null>(null);
    const dragged = useRef(false);
    const bind = useMemo(() => {
        const move = (element: HTMLElement, pointerId: number, clientX: number, clientY: number) => {
            const grip = held.current;
            if (!grip || grip.id !== pointerId)
                return;
            const dx = clientX - grip.x, dy = clientY - grip.y;
            if (!grip.moved) {
                if (Math.hypot(dx, dy) < (latest.current.threshold?.(grip.type) ?? 4))
                    return;
                grip.moved = true;
                element.dataset.dragging = "";
                element.style.willChange = "transform";
                if (latest.current.capture === "drag") {
                    try {
                        element.setPointerCapture(pointerId);
                    }
                    catch { }
                }
                latest.current.onStart?.();
            }
            element.style.transform = `translate3d(${dx}px,${dy}px,0)`;
        };
        const finish = (element: HTMLElement, pointerId: number) => {
            const grip = held.current;
            if (!grip || grip.id !== pointerId)
                return;
            held.current = null;
            grip.detach?.();
            const room = latest.current.room.current;
            element.style.removeProperty("will-change");
            if (!grip.moved || !room) {
                delete element.dataset.dragging;
                element.style.removeProperty("transform");
                return;
            }
            dragged.current = true;
            const next = spotIn(room.getBoundingClientRect(), element.getBoundingClientRect());
            const [x, y] = latest.current.vars;
            element.style.setProperty(x, String(next.x));
            element.style.setProperty(y, String(next.y));
            element.style.removeProperty("transform");
            latest.current.onDrop(next);
            requestAnimationFrame(() => {
                delete element.dataset.dragging;
                const settled = settleFloatingWidget(element);
                if (settled)
                    latest.current.onDrop(settled);
            });
        };
        const end = (event: ReactPointerEvent<HTMLElement>) => finish(event.currentTarget, event.pointerId);
        return {
            ref: (element: HTMLElement | null) => {
                if (element)
                    known.set(element, { room: latest.current.room, vars: latest.current.vars });
            },
            "data-floating-widget": latest.current.id,
            onMouseDown: (event: ReactMouseEvent<HTMLElement>) => {
                if (event.currentTarget.contains(event.target as Node))
                    event.preventDefault();
            },
            onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
                if (event.button !== 0 || !event.currentTarget.contains(event.target as Node))
                    return;
                dragged.current = false;
                held.current?.detach?.();
                const element = event.currentTarget, id = event.pointerId;
                const grip: NonNullable<typeof held.current> = { id, x: event.clientX, y: event.clientY, moved: false, type: event.pointerType };
                held.current = grip;
                raiseFloatingWidget(element);
                if ((latest.current.capture ?? "press") === "press") {
                    element.setPointerCapture(id);
                    return;
                }
                const away = (pointer: PointerEvent) => pointer.pointerId === id && !element.contains(pointer.target as Node);
                const onMove = (pointer: PointerEvent) => {
                    if (away(pointer))
                        move(element, id, pointer.clientX, pointer.clientY);
                };
                const onUp = (pointer: PointerEvent) => {
                    if (away(pointer))
                        finish(element, id);
                };
                grip.detach = () => {
                    window.removeEventListener("pointermove", onMove, true);
                    window.removeEventListener("pointerup", onUp, true);
                    window.removeEventListener("pointercancel", onUp, true);
                };
                window.addEventListener("pointermove", onMove, true);
                window.addEventListener("pointerup", onUp, true);
                window.addEventListener("pointercancel", onUp, true);
            },
            onPointerMove: (event: ReactPointerEvent<HTMLElement>) => move(event.currentTarget, event.pointerId, event.clientX, event.clientY),
            onPointerUp: end,
            onPointerCancel: end,
            onLostPointerCapture: (event: ReactPointerEvent<HTMLElement>) => {
                if (latest.current.capture === "drag" && event.target !== event.currentTarget)
                    return;
                end(event);
            },
        };
    }, []);
    return {
        bind,
        consumeDrag: () => {
            if (!dragged.current)
                return false;
            dragged.current = false;
            return true;
        },
    };
}
export type FloatingWidgetContentProps = {
    id: string;
    smallScreen: boolean;
    host: HTMLElement;
    frame: RefObject<HTMLDivElement | null>;
    consumeDrag: () => boolean;
    close: () => void;
};
export type FloatingWidgetDef = {
    id: string;
    label: string;
    Content: ComponentType<FloatingWidgetContentProps>;
    size?: {
        width: number;
        height: number;
    };
    spots?: Record<FloatView, FloatSpot>;
    storageKey?: string;
    onTap?: () => void;
    onClose?: () => void;
};
let entries: readonly FloatingWidgetDef[] = [];
const NONE: readonly FloatingWidgetDef[] = [];
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
export function registerFloatingWidget(def: FloatingWidgetDef) {
    const at = entries.findIndex(entry => entry.id === def.id);
    if (at >= 0 && entries[at] === def)
        return;
    entries = at >= 0 ? entries.map((entry, index) => index === at ? def : entry) : [...entries, def];
    notify();
}
export function unregisterFloatingWidget(id: string) {
    if (!entries.some(entry => entry.id === id))
        return;
    entries = entries.filter(entry => entry.id !== id);
    notify();
}
export function useFloatingWidgets(): readonly FloatingWidgetDef[] {
    return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => entries, () => NONE);
}
export function useFloatingWidgetRegistration(def: FloatingWidgetDef, visible: boolean) {
    useEffect(() => {
        if (!visible)
            return;
        registerFloatingWidget(def);
        return () => unregisterFloatingWidget(def.id);
    }, [def, visible]);
}

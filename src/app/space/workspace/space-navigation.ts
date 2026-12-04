"use client";
import { holdRing } from "./bodies/hold-ring.ts";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { DragEvent as ReactDragEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import type { Space } from "./spaces.ts";
export type SpaceView = "tiled" | "floating" | "tabbed" | "deck";
export type DefaultSpaceView = Exclude<SpaceView, "deck">;
export const DEFAULT_BOARD_VIEW = "tiled" as const;
type Navigation = {
    order: string[];
    navbar: boolean;
    defaultView: DefaultSpaceView | null;
    spaceViews: Record<string, SpaceView>;
};
type NavigationStore = {
    value: Navigation;
    listeners: Set<() => void>;
    volatile: boolean;
};
const DEFAULT_NAVIGATION: Navigation = { order: [], navbar: true, defaultView: null, spaceViews: {} };
const stores = new Map<string, NavigationStore>();
const navigationKey = (userId: string) => `itsha_space_navigation_v1_${userId}`;
const isDefaultSpaceView = (value: unknown): value is DefaultSpaceView => value === "tiled" || value === "floating" || value === "tabbed";
const isSpaceView = (value: unknown): value is SpaceView => isDefaultSpaceView(value) || value === "deck";
const workspaceView = (view: SpaceView): SpaceView => view === "tabbed" ? "deck" : view;
function parseNavigation(raw: string | null): Navigation {
    try {
        const value: unknown = raw ? JSON.parse(raw) : null;
        if (!value || typeof value !== "object")
            return DEFAULT_NAVIGATION;
        const data = value as {
            order?: unknown;
            navbar?: unknown;
            defaultView?: unknown;
            spaceViews?: unknown;
        };
        const overrides = data.spaceViews && typeof data.spaceViews === "object" && !Array.isArray(data.spaceViews)
            ? Object.entries(data.spaceViews).filter((entry): entry is [
                string,
                SpaceView
            ] => !!entry[0] && isSpaceView(entry[1]))
            : [];
        return {
            order: Array.isArray(data.order) ? [...new Set(data.order.filter((id): id is string => typeof id === "string" && !!id))] : [],
            navbar: data.navbar !== false,
            defaultView: isDefaultSpaceView(data.defaultView) ? data.defaultView : null,
            spaceViews: Object.fromEntries(overrides.map(([id, view]) => [id, workspaceView(view)])),
        };
    }
    catch {
        return DEFAULT_NAVIGATION;
    }
}
function readNavigation(userId: string): Navigation {
    try {
        return parseNavigation(localStorage.getItem(navigationKey(userId)));
    }
    catch {
        return DEFAULT_NAVIGATION;
    }
}
function navigationStore(userId: string): NavigationStore {
    let store = stores.get(userId);
    if (!store) {
        store = { value: readNavigation(userId), listeners: new Set(), volatile: false };
        stores.set(userId, store);
    }
    return store;
}
function sameNavigation(a: Navigation, b: Navigation) {
    const overrides = Object.entries(a.spaceViews);
    return a.navbar === b.navbar && a.defaultView === b.defaultView &&
        a.order.length === b.order.length && a.order.every((id, i) => id === b.order[i]) &&
        overrides.length === Object.keys(b.spaceViews).length &&
        overrides.every(([id, view]) => Object.prototype.hasOwnProperty.call(b.spaceViews, id) && b.spaceViews[id] === view);
}
function publishNavigation(store: NavigationStore, value: Navigation) {
    if (sameNavigation(store.value, value))
        return;
    store.value = value;
    store.listeners.forEach(notify => notify());
}
function saveNavigation(userId: string, value: Navigation) {
    const store = navigationStore(userId);
    if (sameNavigation(store.value, value))
        return;
    try {
        localStorage.setItem(navigationKey(userId), JSON.stringify(value));
        store.volatile = false;
    }
    catch {
        store.volatile = true;
    }
    publishNavigation(store, value);
}
function orderedIds(order: string[], incoming: string[]) {
    const live = new Set(incoming);
    const existing = new Set(order);
    return [...order.filter(id => live.has(id)), ...incoming.filter(id => !existing.has(id))];
}
export function useSpaceNavigation<T extends Pick<Space, "id">>(userId: string, spaces: T[]) {
    const subscribe = useCallback((notify: () => void) => {
        const store = navigationStore(userId);
        if (!store.listeners.size && !store.volatile) {
            try {
                publishNavigation(store, parseNavigation(localStorage.getItem(navigationKey(userId))));
            }
            catch { }
        }
        store.listeners.add(notify);
        const onStorage = (event: StorageEvent) => {
            if (event.key !== null && event.key !== navigationKey(userId))
                return;
            store.volatile = false;
            publishNavigation(store, event.key === null ? DEFAULT_NAVIGATION : parseNavigation(event.newValue));
        };
        window.addEventListener("storage", onStorage);
        return () => {
            store.listeners.delete(notify);
            window.removeEventListener("storage", onStorage);
        };
    }, [userId]);
    const getSnapshot = useCallback(() => navigationStore(userId).value, [userId]);
    const navigation = useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_NAVIGATION);
    const incomingIds = useMemo(() => spaces.map(space => space.id), [spaces]);
    const ids = useMemo(() => orderedIds(navigation.order, incomingIds), [navigation.order, incomingIds]);
    const sortedSpaces = useMemo(() => {
        const byId = new Map(spaces.map(space => [space.id, space]));
        return ids.map(id => byId.get(id)!);
    }, [spaces, ids]);
    useEffect(() => {
        const current = navigationStore(userId).value;
        const known = new Set(current.order);
        const added = incomingIds.filter(id => !known.has(id));
        if (added.length)
            saveNavigation(userId, { ...current, order: [...current.order, ...added] });
    }, [userId, incomingIds]);
    const setNavbar = useCallback((navbar: boolean) => {
        saveNavigation(userId, { ...navigationStore(userId).value, navbar });
    }, [userId]);
    const setDefaultView = useCallback((defaultView: DefaultSpaceView) => {
        if (!isDefaultSpaceView(defaultView))
            return;
        saveNavigation(userId, { ...navigationStore(userId).value, defaultView, spaceViews: {} });
    }, [userId]);
    const setSpaceView = useCallback((id: string, view: SpaceView | null) => {
        if (!id || (view !== null && !isSpaceView(view)))
            return;
        const current = navigationStore(userId).value;
        const spaceViews = { ...current.spaceViews };
        if (view === null)
            delete spaceViews[id];
        saveNavigation(userId, { ...current, spaceViews: view === null ? spaceViews : { ...spaceViews, [id]: workspaceView(view) } });
    }, [userId]);
    const move = useCallback((id: string, targetId: string) => {
        if (id === targetId)
            return;
        const current = navigationStore(userId).value;
        const order = orderedIds(current.order, incomingIds);
        const from = order.indexOf(id), to = order.indexOf(targetId);
        if (from < 0 || to < 0)
            return;
        order.splice(from, 1);
        order.splice(to, 0, id);
        const live = new Set(order);
        saveNavigation(userId, { ...current, order: [...order, ...current.order.filter(saved => !live.has(saved))] });
    }, [userId, incomingIds]);
    return {
        spaces: sortedSpaces, navbar: navigation.navbar, setNavbar, move,
        defaultView: navigation.defaultView, spaceViews: navigation.spaceViews, setDefaultView, setSpaceView,
    };
}
type ReorderOptions = {
    ids: string[];
    onMove: (id: string, targetId: string) => void;
    axis: "x" | "y";
    disabled?: boolean;
};
type DropSide = "before" | "after";
type DropTarget = {
    id: string;
    side: DropSide;
};
type DragSession = {
    valid: () => boolean;
    finish: (commit: boolean, updateUI?: boolean) => void;
};
type DragState = {
    draggingId: string | null;
    overId: string | null;
    dropSide: DropSide | null;
    preview: {
        x: number;
        y: number;
        width: number;
        pointerType: string;
    } | null;
};
type VisibleBounds = {
    left: number;
    top: number;
    right: number;
    bottom: number;
};
const NO_DRAG: DragState = { draggingId: null, overId: null, dropSide: null, preview: null };
export function useSpaceReorder({ ids, onMove, axis, disabled = false }: ReorderOptions) {
    const [state, setState] = useState<DragState>(NO_DRAG);
    const latest = useRef({ ids, onMove, axis, disabled });
    latest.current = { ids, onMove, axis, disabled };
    const session = useRef<DragSession | null>(null);
    const suppressedClick = useRef<{
        id: string;
    } | null>(null);
    useEffect(() => () => session.current?.finish(false, false), []);
    useEffect(() => {
        if (session.current && !session.current.valid())
            session.current.finish(false);
    }, [disabled, ids, axis]);
    const bind = useCallback((id: string) => ({
        onPointerDown(event: ReactPointerEvent<HTMLElement>, hold = false) {
            const options = latest.current;
            suppressedClick.current = null;
            if (options.disabled || event.button !== 0 || !event.isPrimary || !options.ids.includes(id))
                return;
            const surface = event.currentTarget;
            const target = event.target instanceof Element ? event.target : null;
            const control = target?.closest("button, a, input, textarea, select, [role=button], [contenteditable=true]");
            if (control && control !== surface)
                return;
            const row = surface.closest<HTMLElement>("[data-space-order-id]");
            const list = row?.closest<HTMLElement>("[data-space-order-list]") ?? row?.parentElement;
            if (!row || !list)
                return;
            session.current?.finish(false);
            suppressedClick.current = null;
            const pointerId = event.pointerId, pointerType = event.pointerType;
            const holdFirst = hold && pointerType !== "mouse";
            const ring = pointerType === "touch" || holdFirst ? holdRing(row, 420) : null;
            let holdTimer: ReturnType<typeof setTimeout> | undefined;
            const startX = event.clientX, startY = event.clientY;
            const dragAxis = options.axis;
            const initialIds = [...options.ids];
            const availableIds = new Set(initialIds);
            const fromIndex = initialIds.indexOf(id);
            let previewWidth = 180;
            const dragBody = document.body;
            let dragging = false, finished = false, ownsCursor = false, captured = false;
            let pointerX = startX, pointerY = startY, frame = 0;
            let dropTarget: DropTarget | null = null;
            let scroller: HTMLElement | null = null;
            const clips: {
                element: HTMLElement;
                x: boolean;
                y: boolean;
            }[] = [];
            const readDragGeometry = () => {
                previewWidth = Math.min(260, Math.max(180, row.offsetWidth));
                for (let element: HTMLElement | null = list; element; element = element.parentElement) {
                    const style = getComputedStyle(element);
                    const clipsX = /auto|scroll|hidden|clip/.test(style.overflowX);
                    const clipsY = /auto|scroll|hidden|clip/.test(style.overflowY);
                    if (element !== list && (clipsX || clipsY))
                        clips.push({ element, x: clipsX, y: clipsY });
                    if (!scroller && element !== document.body && element !== document.documentElement) {
                        const overflow = dragAxis === "x" ? style.overflowX : style.overflowY;
                        if (/auto|scroll/.test(overflow)) {
                            const overflows = dragAxis === "x" ? element.scrollWidth > element.clientWidth : element.scrollHeight > element.clientHeight;
                            if (overflows)
                                scroller = element;
                        }
                    }
                }
            };
            const valid = () => {
                const current = latest.current;
                return !current.disabled && current.axis === dragAxis && row.isConnected && surface.isConnected && list.isConnected &&
                    current.ids.length === initialIds.length && current.ids.every((value, index) => value === initialIds[index]);
            };
            const clipBounds = (): VisibleBounds => {
                const viewport = window.visualViewport;
                const viewportLeft = viewport?.offsetLeft ?? 0, viewportTop = viewport?.offsetTop ?? 0;
                const bounds = {
                    left: viewportLeft, top: viewportTop,
                    right: viewportLeft + (viewport?.width ?? document.documentElement.clientWidth),
                    bottom: viewportTop + (viewport?.height ?? document.documentElement.clientHeight),
                };
                for (const clip of clips) {
                    const rect = clip.element.getBoundingClientRect();
                    if (clip.x) {
                        bounds.left = Math.max(bounds.left, rect.left);
                        bounds.right = Math.min(bounds.right, rect.right);
                    }
                    if (clip.y) {
                        bounds.top = Math.max(bounds.top, rect.top);
                        bounds.bottom = Math.min(bounds.bottom, rect.bottom);
                    }
                }
                if (scroller) {
                    const rect = scroller.getBoundingClientRect();
                    bounds.left = Math.max(bounds.left, rect.left);
                    bounds.right = Math.min(bounds.right, rect.right);
                    bounds.top = Math.max(bounds.top, rect.top);
                    bounds.bottom = Math.min(bounds.bottom, rect.bottom);
                }
                return bounds;
            };
            const visibleBounds = (): VisibleBounds => {
                const rect = list.getBoundingClientRect(), clip = clipBounds();
                return dragAxis === "y"
                    ? { left: Math.max(rect.left, clip.left), right: Math.min(rect.right, clip.right), top: clip.top, bottom: clip.bottom }
                    : { left: clip.left, right: clip.right, top: Math.max(rect.top, clip.top), bottom: Math.min(rect.bottom, clip.bottom) };
            };
            const inside = (bounds: VisibleBounds, x: number, y: number) => bounds.right > bounds.left && bounds.bottom > bounds.top && x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
            const geometryTarget = (x: number, y: number): DropTarget | null => {
                if (!valid())
                    return null;
                const bounds = visibleBounds();
                if (!inside(bounds, x, y))
                    return null;
                const rows = Array.from(list.querySelectorAll<HTMLElement>("[data-space-order-id]")).flatMap(element => {
                    const elementId = element.dataset.spaceOrderId;
                    const owner = element.closest<HTMLElement>("[data-space-order-list]") ?? element.parentElement;
                    if (owner !== list || !elementId || !availableIds.has(elementId))
                        return [];
                    const rect = element.getBoundingClientRect();
                    return rect.width && rect.height ? [{ id: elementId, rect }] : [];
                });
                rows.sort((a, b) => dragAxis === "x" ? a.rect.left - b.rect.left : a.rect.top - b.rect.top);
                const sourceIndex = rows.findIndex(item => item.id === id);
                if (sourceIndex < 0)
                    return null;
                const remaining = rows.filter(item => item.id !== id);
                const coordinate = dragAxis === "x" ? x : y;
                const center = (rect: DOMRect) => dragAxis === "x" ? rect.left + rect.width / 2 : rect.top + rect.height / 2;
                const following = remaining.findIndex(item => coordinate < center(item.rect));
                const insertion = following < 0 ? remaining.length : following;
                if (insertion === sourceIndex)
                    return null;
                const next = insertion < sourceIndex ? remaining[insertion] : remaining[insertion - 1];
                if (!next || next.rect.right <= bounds.left || next.rect.left >= bounds.right || next.rect.bottom <= bounds.top || next.rect.top >= bounds.bottom)
                    return null;
                const side: DropSide = initialIds.indexOf(next.id) > fromIndex ? "after" : "before";
                if ((insertion > sourceIndex) !== (side === "after"))
                    return null;
                return { id: next.id, side };
            };
            const autoScroll = () => {
                if (!scroller)
                    return;
                const bounds = visibleBounds();
                if (!inside(bounds, pointerX, pointerY))
                    return;
                const coordinate = dragAxis === "x" ? pointerX : pointerY;
                const start = dragAxis === "x" ? bounds.left : bounds.top;
                const end = dragAxis === "x" ? bounds.right : bounds.bottom;
                const nearStart = Math.max(0, Math.min(1, (start + 32 - coordinate) / 32));
                const nearEnd = Math.max(0, Math.min(1, (coordinate - end + 32) / 32));
                const delta = 12 * (nearEnd - nearStart);
                if (delta) {
                    if (dragAxis === "x")
                        scroller.scrollLeft += delta;
                    else
                        scroller.scrollTop += delta;
                }
            };
            const paint = () => {
                frame = 0;
                if (finished || !dragging)
                    return;
                if (!valid()) {
                    finish(false);
                    return;
                }
                autoScroll();
                dropTarget = geometryTarget(pointerX, pointerY);
                const next: DragState = {
                    draggingId: id, overId: dropTarget?.id ?? null, dropSide: dropTarget?.side ?? null,
                    preview: { x: pointerX, y: pointerY, width: previewWidth, pointerType },
                };
                setState(previous => previous.draggingId === next.draggingId && previous.overId === next.overId && previous.dropSide === next.dropSide &&
                    previous.preview?.x === next.preview?.x && previous.preview?.y === next.preview?.y ? previous : next);
                frame = requestAnimationFrame(paint);
            };
            const lift = () => {
                if (dragging || finished)
                    return;
                readDragGeometry();
                dragging = true;
                ring?.lift();
                try {
                    surface.setPointerCapture(pointerId);
                    captured = true;
                }
                catch { }
                ownsCursor = !dragBody.classList.contains("workspace-space-dragging");
                if (ownsCursor)
                    dragBody.classList.add("workspace-space-dragging");
                if (!frame)
                    frame = requestAnimationFrame(paint);
            };
            const onMovePointer = (moveEvent: PointerEvent) => {
                if (moveEvent.pointerId !== pointerId)
                    return;
                if (!valid() || (moveEvent.pointerType === "mouse" && !(moveEvent.buttons & 1))) {
                    finish(false);
                    return;
                }
                const distance = Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY);
                if (holdFirst && !dragging) {
                    if (distance > 8)
                        finish(false);
                    else {
                        pointerX = moveEvent.clientX;
                        pointerY = moveEvent.clientY;
                    }
                    return;
                }
                if (!dragging && distance < 6)
                    return;
                if (moveEvent.cancelable)
                    moveEvent.preventDefault();
                pointerX = moveEvent.clientX;
                pointerY = moveEvent.clientY;
                lift();
                if (!frame)
                    frame = requestAnimationFrame(paint);
            };
            const onTouchMove = (touchEvent: TouchEvent) => {
                if (dragging && touchEvent.cancelable)
                    touchEvent.preventDefault();
            };
            const onContextMenu = (menuEvent: Event) => menuEvent.preventDefault();
            function finish(commit: boolean, updateUI = true) {
                if (finished)
                    return;
                const canCommit = commit && dragging && valid() && dropTarget;
                finished = true;
                ring?.cancel();
                clearTimeout(holdTimer);
                cancelAnimationFrame(frame);
                if (holdFirst) {
                    window.removeEventListener("touchmove", onTouchMove);
                    window.removeEventListener("contextmenu", onContextMenu, true);
                }
                window.removeEventListener("pointermove", onMovePointer, true);
                window.removeEventListener("pointerup", onUp, true);
                window.removeEventListener("pointercancel", onCancel, true);
                window.removeEventListener("keydown", onKeyDown, true);
                window.removeEventListener("blur", onBlur);
                surface.removeEventListener("lostpointercapture", onLostCapture);
                try {
                    if (surface.hasPointerCapture(pointerId))
                        surface.releasePointerCapture(pointerId);
                }
                catch { }
                if (ownsCursor)
                    dragBody.classList.remove("workspace-space-dragging");
                session.current = null;
                if (dragging || (!commit && !holdFirst))
                    suppressedClick.current = { id };
                if (updateUI)
                    setState(NO_DRAG);
                if (canCommit)
                    latest.current.onMove(id, canCommit.id);
            }
            const onUp = (upEvent: PointerEvent) => {
                if (upEvent.pointerId !== pointerId)
                    return;
                if (dragging) {
                    dropTarget = geometryTarget(upEvent.clientX, upEvent.clientY);
                    if (upEvent.cancelable)
                        upEvent.preventDefault();
                }
                finish(true);
            };
            const onCancel = (cancelEvent: PointerEvent) => {
                if (cancelEvent.pointerId === pointerId)
                    finish(false);
            };
            const onLostCapture = (lostEvent: PointerEvent) => {
                if (captured && lostEvent.pointerId === pointerId && lostEvent.target === surface)
                    finish(false);
            };
            const onKeyDown = (keyEvent: KeyboardEvent) => {
                if (keyEvent.key !== "Escape")
                    return;
                keyEvent.preventDefault();
                keyEvent.stopPropagation();
                finish(false);
            };
            const onBlur = () => finish(false);
            session.current = { valid, finish };
            window.addEventListener("pointermove", onMovePointer, { capture: true, passive: false });
            window.addEventListener("pointerup", onUp, true);
            window.addEventListener("pointercancel", onCancel, true);
            window.addEventListener("keydown", onKeyDown, true);
            window.addEventListener("blur", onBlur);
            surface.addEventListener("lostpointercapture", onLostCapture);
            if (holdFirst) {
                window.addEventListener("touchmove", onTouchMove, { passive: false });
                window.addEventListener("contextmenu", onContextMenu, true);
                holdTimer = setTimeout(() => {
                    if (!finished && valid())
                        lift();
                }, 420);
            }
        },
        onClickCapture(event: ReactMouseEvent<HTMLElement>) {
            const suppressed = suppressedClick.current;
            if (suppressed?.id !== id || event.detail === 0)
                return;
            event.preventDefault();
            event.stopPropagation();
            suppressedClick.current = null;
        },
        onDragStart(event: ReactDragEvent<HTMLElement>) {
            if (session.current)
                event.preventDefault();
        },
    }), []);
    return { ...state, bind };
}

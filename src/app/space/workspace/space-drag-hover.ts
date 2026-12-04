"use client";
import { useEffect, useRef } from "react";
import { listDragScroll } from "./list-reorder.ts";
export type SpaceDragPoint = {
    x: number;
    y: number;
    pointerId: number | null;
    pointerType: string;
    kind: "pointer" | "native";
};
export type SpaceDragRegistration = {
    beforeTabSwitch?: () => boolean | void;
    beforeSwitch?: (targetId: string, point: SpaceDragPoint) => boolean | void;
    refuse?: (targetId: string) => string | null | void;
    afterSwitch?: (targetId: string, point: SpaceDragPoint) => void;
    onEnd?: (reason: "drop" | "cancel") => void;
};
type HoverOptions = {
    activeId: string;
    spaceIds: readonly string[];
    onSwitch: (targetId: string) => void;
    disabled?: boolean;
};
type Host = {
    current: HoverOptions;
};
type Registration = {
    callbacks: SpaceDragRegistration;
    detached: boolean;
};
type Hover = {
    id: string;
    element: HTMLElement;
    since: number;
};
type Handoff = {
    targetId: string;
    point: SpaceDragPoint;
    owner: Registration | null;
    epoch: number;
    since: number;
};
type EndJob = {
    callback: (reason: "drop" | "cancel") => void;
    reason: "drop" | "cancel";
    timer: number;
};
const DWELL_MS = 600;
const SLIDE_SLOP = 6;
const HANDOFF_GRACE_MS = 180;
const hosts = new Set<Host>();
const pendingEnds = new Set<EndJob>();
let registration: Registration | null = null;
let handoff: Handoff | null = null;
let completion: {
    owner: Registration;
    since: number;
} | null = null;
let hover: Hover | null = null;
let blocked: {
    id: string;
    owner: Registration | null;
} | null = null;
let refused: {
    element: HTMLElement;
    reason: string;
} | null = null;
let point: SpaceDragPoint | null = null;
let pressed = false, nativeDrag = false, installed = false;
let frame = 0, epoch = 0, graceUntil = 0;
let unregisteredSwitch = false;
const hostOptions = () => Array.from(hosts).at(-1)?.current;
export const getSpaceDragPoint = (): SpaceDragPoint | null => point && (pressed || nativeDrag) ? { ...point } : null;
export const getActiveSpaceDragPoint = (): SpaceDragPoint | null => activeDrag() ? getSpaceDragPoint() : null;
export const isSpaceDragSwitching = () => handoff !== null || completion !== null;
export function prepareTabDragSwitch(): boolean {
    try {
        return registration?.callbacks.beforeTabSwitch?.() !== false;
    }
    catch {
        return false;
    }
}
function clearHover() {
    if (hover) {
        hover.element.removeAttribute("data-space-drag-hover");
        hover.element.style.removeProperty("--space-drag-hover-progress");
        hover = null;
    }
}
export const SPACE_DRAG_REFUSED_EVENT = "itsha-space-drag-refused";
export type SpaceDragRefusal = {
    control: HTMLElement;
    text: string;
} | null;
const REFUSED_LINE = "tw-dragchip-refused";
let tooltipShown = false;
function refusalTooltip(detail: SpaceDragRefusal) {
    tooltipShown = !!detail;
    window.dispatchEvent(new CustomEvent<SpaceDragRefusal>(SPACE_DRAG_REFUSED_EVENT, { detail }));
}
function clearRefusal() {
    if (!refused)
        return;
    refused.element.removeAttribute("data-space-drag-refused");
    refused = null;
    if (tooltipShown)
        refusalTooltip(null);
    for (const line of document.querySelectorAll(`.${REFUSED_LINE}`))
        line.remove();
    for (const chip of document.querySelectorAll("[data-space-refused]"))
        chip.removeAttribute("data-space-refused");
}
function showRefusal(element: HTMLElement, reason: string) {
    if (refused && (refused.element !== element || refused.reason !== reason))
        clearRefusal();
    refused = { element, reason };
    let chips = 0;
    for (const chip of document.querySelectorAll<HTMLElement>(".tw-dragchip:not(.drag-ghost-chip)")) {
        const text = chip.querySelector<HTMLElement>(".tw-dragchip-txt");
        if (!text)
            continue;
        chips++;
        let line = text.querySelector<HTMLElement>(`.${REFUSED_LINE}`);
        if (!line) {
            line = document.createElement("small");
            line.className = REFUSED_LINE;
            text.append(line);
        }
        if (line.textContent !== reason)
            line.textContent = reason;
        chip.setAttribute("data-space-refused", "");
    }
    const onTab = chips ? "" : reason;
    if (element.getAttribute("data-space-drag-refused") !== onTab)
        element.setAttribute("data-space-drag-refused", onTab);
    if (!chips && !tooltipShown)
        refusalTooltip({ control: element, text: reason });
    else if (chips && tooltipShown)
        refusalTooltip(null);
}
function refusalFor(targetId: string): string | null {
    try {
        return registration?.callbacks.refuse?.(targetId) || null;
    }
    catch {
        return null;
    }
}
function excludedGesture() {
    return document.body.classList.contains("workspace-space-dragging") || document.body.classList.contains("tw-resizing");
}
function visibleChip() {
    return Array.from(document.querySelectorAll<HTMLElement>(".drag-ghost-chip")).some(element => {
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height || rect.right <= 0 || rect.bottom <= 0 || rect.left >= window.innerWidth || rect.top >= window.innerHeight)
            return false;
        const style = getComputedStyle(element);
        return style.visibility !== "hidden" && style.display !== "none" && style.opacity !== "0";
    });
}
function activeDrag() {
    if (excludedGesture())
        return false;
    if (nativeDrag)
        return true;
    if (!pressed)
        return false;
    return !!registration || !!handoff || !!completion || performance.now() < graceUntil || document.body.classList.contains("tw-dragging") || visibleChip();
}
function tabAt(options: HoverOptions, position: SpaceDragPoint) {
    if (position.x < 0 || position.y < 0 || position.x >= window.innerWidth || position.y >= window.innerHeight)
        return null;
    const allowed = new Set(options.spaceIds);
    const tabs = document.querySelectorAll<HTMLElement>(`.workspace-space-tabs [data-space-hover-id], .workspace-space-tabs [data-space-order-id], ${CARRY_LIST} [data-space-hover-id]`);
    for (const element of tabs) {
        const id = element.dataset.spaceHoverId ?? element.dataset.spaceOrderId;
        if (!id || !allowed.has(id) || element.matches("[disabled], [aria-disabled=true]"))
            continue;
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height || position.x < rect.left || position.x > rect.right || position.y < rect.top || position.y > rect.bottom)
            continue;
        const style = getComputedStyle(element);
        if (style.visibility === "hidden" || style.display === "none")
            continue;
        let clipped = false;
        for (let parent = element.parentElement; parent; parent = parent.parentElement) {
            const parentStyle = getComputedStyle(parent), bounds = parent.getBoundingClientRect();
            if (/auto|scroll|hidden|clip/.test(parentStyle.overflowX) && (position.x < bounds.left || position.x > bounds.right)) {
                clipped = true;
                break;
            }
            if (/auto|scroll|hidden|clip/.test(parentStyle.overflowY) && (position.y < bounds.top || position.y > bounds.bottom)) {
                clipped = true;
                break;
            }
        }
        if (!clipped)
            return { id, element };
    }
    return null;
}
let edgeRest: {
    element: HTMLElement;
    since: number;
} | null = null;
let lastSeen: {
    x: number;
    y: number;
    id: string | null;
} | null = null;
let slid: {
    id: string;
    x: number;
    y: number;
} | null = null;
function slidUnder(id: string | null, position: SpaceDragPoint): boolean {
    if (id && lastSeen && id !== lastSeen.id && Math.abs(position.x - lastSeen.x) <= 2 && Math.abs(position.y - lastSeen.y) <= 2)
        slid = { id, x: position.x, y: position.y };
    lastSeen = { x: position.x, y: position.y, id };
    if (slid && (slid.id !== id || Math.hypot(position.x - slid.x, position.y - slid.y) > SLIDE_SLOP))
        slid = null;
    return !!slid;
}
function clearEdgeRest() {
    if (!edgeRest)
        return;
    edgeRest.element.removeAttribute("data-space-drag-edge");
    edgeRest.element.style.removeProperty("--space-drag-hover-progress");
    edgeRest = null;
}
function arrowAt(position: SpaceDragPoint) {
    for (const arrow of document.querySelectorAll<HTMLElement>(".workspace-space-strip > .workspace-space-scroll-arrow:not([disabled])")) {
        const rect = arrow.getBoundingClientRect();
        if (rect.width && rect.height && position.x >= rect.left && position.x <= rect.right && position.y >= rect.top && position.y <= rect.bottom)
            return arrow;
    }
    return null;
}
function restOnArrow(arrow: HTMLElement, now: number) {
    if (edgeRest?.element !== arrow) {
        clearEdgeRest();
        edgeRest = { element: arrow, since: now };
    }
    const progress = Math.min(1, (now - edgeRest.since) / DWELL_MS);
    arrow.setAttribute("data-space-drag-edge", "");
    arrow.style.setProperty("--space-drag-hover-progress", `${(progress * 100).toFixed(1)}%`);
    if (progress < 1)
        return;
    const strip = arrow.parentElement, list = strip?.querySelector<HTMLElement>(":scope > .workspace-space-tabs");
    if (list) {
        const vertical = strip?.dataset.axis === "y", direction = arrow.dataset.direction === "before" ? -1 : 1;
        const distance = Math.max(48, (vertical ? list.clientHeight : list.clientWidth) * .75) * direction;
        list.scrollBy(vertical ? { top: distance, behavior: "auto" } : { left: distance, behavior: "auto" });
    }
    edgeRest.since = now;
}
export const SPACE_CARRY_MENU_EVENT = "itsha-space-carry-menu";
export type SpaceCarryMenu = {
    open: boolean;
};
const CARRY_TITLE = "[data-space-carry-title]", CARRY_LIST = "[data-space-carry-list]";
const LIST_LEAVE_MS = 300;
let titleRest: {
    element: HTMLElement;
    since: number;
} | null = null;
let carryList: {
    outsideSince: number | null;
    scrolledAt: number;
} | null = null;
const within = (element: Element, position: {
    x: number;
    y: number;
}) => {
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && position.x >= rect.left && position.x <= rect.right && position.y >= rect.top && position.y <= rect.bottom;
};
function titleAt(position: SpaceDragPoint) {
    for (const title of document.querySelectorAll<HTMLElement>(CARRY_TITLE)) {
        if (!title.matches("[disabled], [aria-disabled=true]") && within(title, position))
            return title;
    }
    return null;
}
const carryListElement = () => Array.from(document.querySelectorAll<HTMLElement>(CARRY_LIST)).find(element => element.getClientRects().length) ?? null;
function clearTitleRest() {
    if (!titleRest)
        return;
    titleRest.element.removeAttribute("data-space-drag-hover");
    titleRest.element.style.removeProperty("--space-drag-hover-progress");
    titleRest = null;
}
function closeCarryList() {
    if (!carryList)
        return;
    carryList = null;
    window.dispatchEvent(new CustomEvent<SpaceCarryMenu>(SPACE_CARRY_MENU_EVENT, { detail: { open: false } }));
}
export function isOverSpaceCarryChrome(x: number, y: number): boolean {
    const position = { x, y };
    const list = carryList ? carryListElement() : null;
    return !!list && within(list, position) || Array.from(document.querySelectorAll(CARRY_TITLE)).some(title => within(title, position));
}
function carryMenuStep(position: SpaceDragPoint, now: number): boolean {
    const title = titleAt(position);
    if (carryList) {
        clearTitleRest();
        const list = carryListElement();
        if (title || list && within(list, position))
            carryList.outsideSince = null;
        else if (carryList.outsideSince === null)
            carryList.outsideSince = now;
        else if (now - carryList.outsideSince >= LIST_LEAVE_MS) {
            closeCarryList();
            return false;
        }
        const scroller = list?.querySelector<HTMLElement>(".sl-content");
        if (scroller && scroller.scrollHeight > scroller.clientHeight + 1) {
            const bounds = scroller.getBoundingClientRect();
            const delta = position.x >= bounds.left && position.x <= bounds.right ? listDragScroll(position.y, bounds, now - carryList.scrolledAt) : 0;
            if (delta)
                scroller.scrollTop = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, scroller.scrollTop + delta));
        }
        carryList.scrolledAt = now;
        return false;
    }
    if (!title) {
        clearTitleRest();
        return false;
    }
    if (titleRest?.element !== title) {
        clearTitleRest();
        titleRest = { element: title, since: now };
    }
    const progress = Math.min(1, (now - titleRest.since) / DWELL_MS);
    title.setAttribute("data-space-drag-hover", "true");
    title.style.setProperty("--space-drag-hover-progress", `${(progress * 100).toFixed(1)}%`);
    if (progress === 1) {
        clearTitleRest();
        carryList = { outsideSince: null, scrolledAt: now };
        window.dispatchEvent(new CustomEvent<SpaceCarryMenu>(SPACE_CARRY_MENU_EVENT, { detail: { open: true } }));
    }
    return true;
}
function requestFrame() {
    if (!frame && installed)
        frame = requestAnimationFrame(tick);
}
function runEnd(job: EndJob) {
    if (!pendingEnds.delete(job))
        return;
    window.clearTimeout(job.timer);
    job.callback(job.reason);
}
function flushPendingEnds() {
    for (const job of Array.from(pendingEnds))
        runEnd(job);
}
function notifyEnd(owner: Registration | null, reason: "drop" | "cancel") {
    const callback = owner?.callbacks.onEnd;
    if (!callback)
        return;
    const job: EndJob = { callback, reason, timer: 0 };
    pendingEnds.add(job);
    job.timer = window.setTimeout(() => runEnd(job), 0);
}
function finish(reason: "drop" | "cancel") {
    const owner = registration ?? handoff?.owner ?? completion?.owner ?? null;
    epoch++;
    clearHover();
    clearRefusal();
    clearEdgeRest();
    clearTitleRest();
    const list = carryList;
    if (list)
        window.setTimeout(() => {
            if (carryList === list)
                closeCarryList();
        }, 0);
    lastSeen = null;
    slid = null;
    blocked = null;
    registration = null;
    handoff = null;
    completion = null;
    pressed = false;
    nativeDrag = false;
    graceUntil = 0;
    unregisteredSwitch = false;
    cancelAnimationFrame(frame);
    frame = 0;
    notifyEnd(owner, reason);
    detachWhenIdle();
}
function completeHandoff() {
    const options = hostOptions(), pending = handoff;
    if (!options || !pending)
        return;
    if (!options.spaceIds.includes(pending.targetId)) {
        finish("cancel");
        return;
    }
    if (options.activeId !== pending.targetId)
        return;
    handoff = null;
    clearHover();
    graceUntil = performance.now() + HANDOFF_GRACE_MS;
    unregisteredSwitch = !pending.owner && !nativeDrag;
    if (pending.owner && (!registration || registration === pending.owner))
        completion = { owner: pending.owner, since: performance.now() };
    queueMicrotask(() => {
        if (pending.epoch !== epoch || (!pressed && !nativeDrag))
            return;
        pending.owner?.callbacks.afterSwitch?.(pending.targetId, { ...(point ?? pending.point) });
        if (pending.owner?.detached && registration === pending.owner)
            registration = null;
        if (registration && !registration.detached)
            completion = null;
        requestFrame();
    });
}
function beginSwitch(options: HoverOptions, targetId: string) {
    if (!point)
        return;
    const owner = registration;
    const pending: Handoff = { targetId, point: { ...point }, owner, epoch, since: performance.now() };
    handoff = pending;
    let accepted = true;
    try {
        accepted = owner?.callbacks.beforeSwitch?.(targetId, { ...point }) !== false;
    }
    catch {
        accepted = false;
    }
    if (!accepted || pending.epoch !== epoch) {
        if (handoff === pending)
            handoff = null;
        if (owner?.detached && registration === owner)
            registration = null;
        blocked = { id: targetId, owner: registration };
        clearHover();
        return;
    }
    clearHover();
    closeCarryList();
    try {
        options.onSwitch(targetId);
    }
    catch {
        finish("cancel");
    }
}
function tick() {
    frame = 0;
    if (!step())
        clearRefusal();
}
function step(): boolean {
    completeHandoff();
    const now = performance.now();
    if (unregisteredSwitch && now >= graceUntil) {
        unregisteredSwitch = false;
        if (!registration && !nativeDrag) {
            document.body.classList.remove("tw-dragging");
            pressed = false;
        }
    }
    if (handoff) {
        if (now - handoff.since > 5000) {
            finish("cancel");
            return false;
        }
        requestFrame();
        return false;
    }
    if (completion && (!registration || registration.detached)) {
        if (now - completion.since > 5000) {
            finish("cancel");
            return false;
        }
        requestFrame();
        return false;
    }
    const options = hostOptions();
    if (!options || options.disabled || !point || !activeDrag()) {
        clearHover();
        clearEdgeRest();
        clearTitleRest();
        closeCarryList();
        blocked = null;
        if (graceUntil > now || registration || nativeDrag)
            requestFrame();
        return false;
    }
    const arrow = arrowAt(point);
    if (arrow) {
        clearHover();
        blocked = null;
        restOnArrow(arrow, now);
        requestFrame();
        return false;
    }
    clearEdgeRest();
    if (carryMenuStep(point, now)) {
        clearHover();
        blocked = null;
        slidUnder(null, point);
        requestFrame();
        return false;
    }
    const target = tabAt(options, point);
    const still = slidUnder(target?.id ?? null, point);
    if (!target || target.id === options.activeId || still) {
        clearHover();
        blocked = null;
        requestFrame();
        return false;
    }
    const reason = refusalFor(target.id);
    if (reason) {
        clearHover();
        blocked = null;
        showRefusal(target.element, reason);
        requestFrame();
        return true;
    }
    clearRefusal();
    if (blocked?.id === target.id && blocked.owner === registration) {
        requestFrame();
        return false;
    }
    if (hover?.id !== target.id || hover.element !== target.element) {
        clearHover();
        blocked = null;
        hover = { ...target, since: now };
        target.element.setAttribute("data-space-drag-hover", "true");
    }
    const progress = Math.min(1, (now - hover.since) / DWELL_MS);
    hover.element.style.setProperty("--space-drag-hover-progress", `${(progress * 100).toFixed(1)}%`);
    if (progress === 1)
        beginSwitch(options, target.id);
    requestFrame();
    return false;
}
function pointerPoint(event: PointerEvent): SpaceDragPoint {
    return { x: event.clientX, y: event.clientY, pointerId: event.pointerId, pointerType: event.pointerType, kind: "pointer" };
}
function onPointerDown(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0)
        return;
    if (pressed || nativeDrag || registration || handoff || completion)
        finish("cancel");
    flushPendingEnds();
    epoch++;
    point = pointerPoint(event);
    pressed = true;
}
function onPointerMove(event: PointerEvent) {
    if (!event.isPrimary || nativeDrag || (pressed && point?.pointerId !== event.pointerId))
        return;
    if (!pressed)
        return;
    point = pointerPoint(event);
    if (event.pointerType === "mouse" && !(event.buttons & 1)) {
        finish("cancel");
        return;
    }
    requestFrame();
}
function onPointerUp(event: PointerEvent) {
    if (nativeDrag || (point?.pointerId !== null && point?.pointerId !== event.pointerId))
        return;
    point = pointerPoint(event);
    finish("drop");
}
function onPointerCancel(event: PointerEvent) {
    if (!nativeDrag && point?.pointerId === event.pointerId)
        finish("cancel");
}
function nativePoint(event: DragEvent): SpaceDragPoint {
    return { x: event.clientX, y: event.clientY, pointerId: null, pointerType: "mouse", kind: "native" };
}
function onNativeStart(event: DragEvent) {
    flushPendingEnds();
    const observedEpoch = epoch, position = nativePoint(event);
    window.setTimeout(() => {
        if (event.defaultPrevented || observedEpoch !== epoch || nativeDrag || !installed)
            return;
        epoch++;
        point = position;
        nativeDrag = true;
        pressed = false;
        clearHover();
        requestFrame();
    }, 0);
}
function onNativeOver(event: DragEvent) {
    if (!nativeDrag)
        flushPendingEnds();
    point = nativePoint(event);
    nativeDrag = true;
    pressed = false;
    const options = hostOptions();
    if (options && tabAt(options, point) && event.cancelable)
        event.preventDefault();
    requestFrame();
}
function onNativeLeave(event: DragEvent) {
    if (nativeDrag && event.relatedTarget === null && (event.clientX <= 0 || event.clientY <= 0 || event.clientX >= window.innerWidth || event.clientY >= window.innerHeight)) {
        point = nativePoint(event);
        finish("cancel");
    }
}
function onDrop(event: DragEvent) { point = nativePoint(event); finish("drop"); }
function onNativeEnd() { finish("cancel"); }
function onKey(event: KeyboardEvent) {
    if (event.key === "Escape")
        finish("cancel");
}
function onBlur() { finish("cancel"); }
function ensureListeners() {
    if (installed)
        return;
    installed = true;
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("pointermove", onPointerMove, true);
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerCancel, true);
    window.addEventListener("dragstart", onNativeStart, true);
    window.addEventListener("dragover", onNativeOver, true);
    window.addEventListener("dragleave", onNativeLeave, true);
    window.addEventListener("drop", onDrop, true);
    window.addEventListener("dragend", onNativeEnd, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("blur", onBlur);
}
function detachWhenIdle() {
    if (!installed || hosts.size || pressed || nativeDrag || registration || handoff || completion)
        return;
    installed = false;
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("pointermove", onPointerMove, true);
    window.removeEventListener("pointerup", onPointerUp, true);
    window.removeEventListener("pointercancel", onPointerCancel, true);
    window.removeEventListener("dragstart", onNativeStart, true);
    window.removeEventListener("dragover", onNativeOver, true);
    window.removeEventListener("dragleave", onNativeLeave, true);
    window.removeEventListener("drop", onDrop, true);
    window.removeEventListener("dragend", onNativeEnd, true);
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("blur", onBlur);
    clearHover();
    clearRefusal();
    clearEdgeRest();
    clearTitleRest();
    cancelAnimationFrame(frame);
    frame = 0;
}
export function registerSpaceDrag(callbacks: SpaceDragRegistration): () => void {
    if (typeof window === "undefined")
        return () => { };
    if (!handoff && !completion)
        flushPendingEnds();
    const owner: Registration = { callbacks, detached: false };
    registration = owner;
    completion = null;
    blocked = null;
    ensureListeners();
    requestFrame();
    return () => {
        owner.detached = true;
        if (registration === owner && handoff?.owner !== owner)
            registration = null;
        if (!registration && !handoff)
            clearHover();
        detachWhenIdle();
    };
}
export function useSpaceDragHover(options: HoverOptions) {
    const host = useRef<Host>({ current: options });
    host.current.current = options;
    useEffect(() => {
        const entry = host.current;
        hosts.add(entry);
        ensureListeners();
        completeHandoff();
        requestFrame();
        return () => {
            hosts.delete(entry);
            if (!handoff && !completion && !registration && !nativeDrag)
                clearHover();
            detachWhenIdle();
        };
    }, []);
    useEffect(() => { completeHandoff(); requestFrame(); }, [options.activeId, options.disabled, options.spaceIds]);
}

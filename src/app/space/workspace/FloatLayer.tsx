"use client";
import { holdRing } from "./bodies/hold-ring.ts";
import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import { Node, type NodeProps } from "./Node.tsx";
import { WIcon } from "./WIcon.tsx";
import { AppArt } from "./AppArt.tsx";
import { widgetArt } from "./widget-art.ts";
import "./tab-art.css";
import { caretBox, edgeScroll } from "./chip.ts";
import { placeDragChip } from "./touch-tip.ts";
import { byKey } from "./modules.ts";
import { FLOAT_HEAD, FLOAT_KEEP, FLOAT_MIN_H, FLOAT_MIN_W, GRIPS, clampRect, resizeRectBounded, type FloatWin, type Grip, type Rect } from "./floats.ts";
import { containsTid, type Drag } from "./tree.ts";
import { arm, disarm, leave, prepareZones } from "./resize-hover.ts";
import { isPublicView, publicStyle } from "./public/public-mode.ts";
export type FloatLayerProps = {
    floats: FloatWin[];
    area: RefObject<HTMLDivElement | null>;
    mobile: boolean;
    mobileTid: string | null;
    mobileFrames?: Record<string, Rect> | null;
    maxUid: string | null;
    onRect: (uid: string, r: Rect) => void;
    onFocus: (uid: string) => void;
    onClose: (uid: string) => void;
    onCloseTab: (panelUid: string, tid: string) => void;
    onActivate: (panelUid: string, idx: number) => void;
    onAdd: (panelUid: string) => void;
    onMax: (uid: string) => void;
    onMoveTab: (fromUid: string, tid: string, toUid: string, index: number) => void;
    onTearTab: (fromUid: string, tid: string, x: number, y: number, w: number, h: number) => void;
    onRearrange: () => void;
    onSpaceDrag: (payload: Drag, touch: boolean, stop: () => void) => () => void;
    pickerApi: RefObject<PickerDrop | null>;
    onDropWidget: (widget: string, to: {
        uid: string;
        index: number;
    } | {
        x: number;
        y: number;
    }) => boolean;
    markDragged: () => void;
    clearDragged: () => void;
};
type DropAt = {
    kind: "keep";
    uid: string;
} | {
    kind: "strip";
    uid: string;
    index: number;
    count: number;
    slot?: "front" | "end" | "here" | "already";
} | {
    kind: "tear";
    x: number;
    y: number;
};
export type PickerDrop = {
    move: (x: number, y: number) => string;
    drop: (widget: string) => boolean;
    cancel: () => void;
};
const addLabelFor = (to: DropAt | null) => !to ? "Drag onto the space" : to.kind === "tear" ? "New window here" : "Add tab here";
const dropLabelFor = (to: DropAt | null, fromUid: string, canTear: boolean) => {
    if (!to)
        return "Drop on the board";
    if (to.kind === "tear")
        return canTear ? "New window" : "Move window here";
    if (to.kind === "keep")
        return "Keep it here";
    if (to.slot) {
        return to.slot === "already" ? "Already here"
            : to.slot === "front" ? "Move to the front"
                : to.slot === "end" ? "Move to the end" : "Move here";
    }
    return to.uid === fromUid ? "Reorder in this window" : "Move to this window";
};
function drawnRect(r: Rect) {
    const width = `clamp(min(${FLOAT_MIN_W}px, 100%), ${r.w}px, max(${FLOAT_MIN_W}px, 100%))`;
    const height = `clamp(min(${FLOAT_MIN_H}px, 100%), ${r.h}px, max(${FLOAT_MIN_H}px, 100%))`;
    return {
        width, height,
        left: `clamp(min(0px, calc(${FLOAT_KEEP}px - ${width})), ${r.x}px, max(0px, calc(100% - ${FLOAT_KEEP}px)))`,
        top: `clamp(0px, ${r.y}px, max(0px, calc(100% - ${FLOAT_HEAD}px)))`,
    };
}
export const FloatLayer = memo(function FloatLayer(props: FloatLayerProps) {
    const { floats, area, mobile, mobileTid, mobileFrames, maxUid, onRect, onFocus, onClose, onCloseTab, onActivate, onAdd, onMax, onMoveTab, onTearTab, onRearrange, onSpaceDrag, pickerApi, onDropWidget, markDragged, clearDragged } = props;
    const elRef = useRef(new Map<string, HTMLDivElement>());
    const setEl = useCallback((uid: string, el: HTMLDivElement | null) => {
        if (el)
            elRef.current.set(uid, el);
        else
            elRef.current.delete(uid);
    }, []);
    useEffect(prepareZones, []);
    const raisedRef = useRef<string | null>(null);
    const raise = useCallback((uid: string | null) => {
        if (raisedRef.current === uid)
            return;
        const prev = raisedRef.current ? elRef.current.get(raisedRef.current) : null;
        if (prev)
            prev.classList.remove("peek");
        raisedRef.current = uid;
        if (uid)
            elRef.current.get(uid)?.classList.add("peek");
    }, []);
    const gestureRef = useRef<{
        uid: string;
        saved: Rect;
        cancel: (restore?: Rect | null) => void;
    } | null>(null);
    useEffect(() => () => gestureRef.current?.cancel(null), []);
    useLayoutEffect(() => {
        const gesture = gestureRef.current;
        if (!gesture)
            return;
        const current = floats.find(f => f.uid === gesture.uid);
        if (mobile || maxUid || !current) {
            gesture.cancel(null);
            return;
        }
        const saved = gesture.saved;
        if (current.x !== saved.x || current.y !== saved.y || current.w !== saved.w || current.h !== saved.h) {
            gesture.cancel(current);
        }
    }, [floats, mobile, maxUid]);
    const begin = useCallback((e: ReactPointerEvent<HTMLElement>, f: FloatWin, grip: Grip | "move") => {
        if (e.button !== 0 || !e.isPrimary || mobile || maxUid || gestureRef.current
            || document.body.classList.contains("tw-resizing") || document.body.classList.contains("tw-dragging"))
            return;
        const el = elRef.current.get(f.uid), areaEl = area.current;
        if (!el || !areaEl || areaEl.clientWidth <= 0 || areaEl.clientHeight <= 0)
            return;
        const aw = areaEl.clientWidth, ah = areaEl.clientHeight;
        const pointerId = e.pointerId, sx = e.clientX, sy = e.clientY;
        const ring = e.pointerType === "touch" && grip === "move" ? holdRing(e.currentTarget, 420) : null;
        const start: Rect = clampRect(f, aw, ah);
        const gripEl = grip === "move" ? null : e.currentTarget;
        const captureEl = gripEl ?? el;
        let live = start, moved = false, ended = false;
        let moveRaf = 0, lastX = sx, lastY = sy;
        let observer: ResizeObserver | null = null;
        let unregisterSpaceDrag: (() => void) | null = null;
        disarm();
        const paint = (r: Rect) => {
            el.style.left = `${r.x}px`;
            el.style.top = `${r.y}px`;
            el.style.width = `${r.w}px`;
            el.style.height = `${r.h}px`;
        };
        const settle = (r: Rect | null) => {
            el.style.transform = "";
            if (r)
                Object.assign(el.style, drawnRect(r));
            else
                for (const name of ["left", "top", "width", "height"])
                    el.style.removeProperty(name);
        };
        const grab = () => {
            try {
                captureEl.setPointerCapture(pointerId);
            }
            catch { }
        };
        const promote = () => {
            ring?.lift();
            if (grip === "move")
                el.classList.add("moving");
            if (gripEl) {
                gripEl.classList.add("on");
                document.body.classList.add("tw-resizing");
                document.body.style.setProperty("--tw-resize-cursor", GRIP_CURSOR[grip as Grip]);
            }
        };
        const stop = () => {
            if (moveRaf) {
                cancelAnimationFrame(moveRaf);
                moveRaf = 0;
            }
            ring?.cancel();
            ended = true;
            unregisterSpaceDrag?.();
            unregisterSpaceDrag = null;
            if (gestureRef.current === gesture)
                gestureRef.current = null;
            observer?.disconnect();
            el.classList.remove("moving");
            gripEl?.classList.remove("on");
            document.body.classList.remove("tw-dragging", "tw-resizing");
            document.body.style.removeProperty("--tw-resize-cursor");
            window.removeEventListener("pointermove", onMove, true);
            window.removeEventListener("pointerup", finish, true);
            window.removeEventListener("pointercancel", cancelled, true);
            window.removeEventListener("blur", interrupted);
            window.removeEventListener("resize", interrupted);
            window.removeEventListener("keydown", onKey, true);
            document.removeEventListener("visibilitychange", visibility);
            captureEl.removeEventListener("lostpointercapture", lost);
            try {
                if (captureEl.hasPointerCapture(pointerId))
                    captureEl.releasePointerCapture(pointerId);
            }
            catch { }
        };
        const cancel = (restore: Rect | null = f) => {
            if (ended)
                return;
            stop();
            settle(restore);
            disarm();
            if (moved)
                clearDragged();
        };
        const gesture = { uid: f.uid, saved: { x: f.x, y: f.y, w: f.w, h: f.h }, cancel };
        const apply = (x: number, y: number) => {
            const dx = x - sx, dy = y - sy;
            if (!moved && Math.hypot(dx, dy) <= (grip === "move" ? 6 : 0))
                return;
            if (!moved) {
                moved = true;
                markDragged();
                promote();
                if (!gripEl) {
                    document.body.classList.add("tw-dragging");
                    if (!isPublicView())
                        unregisterSpaceDrag = onSpaceDrag({ widget: f.tabs[f.active]?.w ?? f.tabs[0].w, movePanel: f.uid, count: f.tabs.length }, e.pointerType === 'touch', () => cancel());
                }
                grab();
            }
            live = grip === "move" ? clampRect({ ...start, x: start.x + dx, y: start.y + dy }, aw, ah)
                : resizeRectBounded(start, grip, dx, dy, aw, ah);
            if (grip === "move") {
                el.style.transform = `translate3d(${Math.round(live.x - start.x)}px, ${Math.round(live.y - start.y)}px, 0)`;
            }
            else
                paint(live);
        };
        function onMove(ev: PointerEvent) {
            if (ended || ev.pointerId !== pointerId)
                return;
            if (!el!.isConnected) {
                cancel(null);
                return;
            }
            if (ev.pointerType === "mouse" && ev.buttons === 0) {
                cancel();
                return;
            }
            ev.preventDefault();
            lastX = ev.clientX;
            lastY = ev.clientY;
            if (!moveRaf)
                moveRaf = requestAnimationFrame(() => {
                    moveRaf = 0;
                    if (!ended && el!.isConnected)
                        apply(lastX, lastY);
                });
        }
        function finish(ev: PointerEvent) {
            if (ended || ev.pointerId !== pointerId)
                return;
            if (!el!.isConnected) {
                cancel(null);
                return;
            }
            if (moveRaf) {
                cancelAnimationFrame(moveRaf);
                moveRaf = 0;
            }
            apply(ev.clientX, ev.clientY);
            stop();
            if (!moved)
                return;
            const changed = live.x !== start.x || live.y !== start.y || live.w !== start.w || live.h !== start.h;
            settle(changed ? live : f);
            try {
                if (changed)
                    onRect(f.uid, live);
            }
            finally {
                clearDragged();
            }
        }
        function cancelled(ev: PointerEvent) {
            if (ev.pointerId === pointerId)
                cancel();
        }
        function lost(ev: PointerEvent) {
            if (ev.target === captureEl)
                cancelled(ev);
        }
        function interrupted() { cancel(); }
        function visibility() {
            if (document.hidden)
                cancel();
        }
        function onKey(ev: KeyboardEvent) {
            if (ev.key === "Escape") {
                ev.preventDefault();
                ev.stopPropagation();
                cancel();
            }
        }
        gestureRef.current = gesture;
        promote();
        window.addEventListener("pointermove", onMove, { capture: true, passive: false });
        window.addEventListener("pointerup", finish, true);
        window.addEventListener("pointercancel", cancelled, true);
        window.addEventListener("blur", interrupted);
        window.addEventListener("resize", interrupted);
        window.addEventListener("keydown", onKey, true);
        document.addEventListener("visibilitychange", visibility);
        captureEl.addEventListener("lostpointercapture", lost);
        observer = new ResizeObserver(() => {
            if (areaEl.clientWidth !== aw || areaEl.clientHeight !== ah)
                cancel();
        });
        observer.observe(areaEl);
        if (gripEl)
            grab();
        onFocus(f.uid);
    }, [area, clearDragged, markDragged, maxUid, mobile, onFocus, onRect, onSpaceDrag]);
    const [dragTab, setDragTab] = useState<{
        tid: string;
        w: string;
        from: string;
        canTear: boolean;
    } | null>(null);
    const dropRef = useRef<DropAt | null>(null);
    const caretRef = useRef<HTMLElement | null>(null);
    const tearRef = useRef<HTMLElement | null>(null);
    const chipRef = useRef<HTMLDivElement | null>(null);
    const labelRef = useRef<HTMLElement | null>(null);
    const posRef = useRef({ x: 0, y: 0 });
    const chipTouchRef = useRef(false);
    const pickerRaf = useRef(0);
    const pickerPos = useRef({ x: 0, y: 0 });
    useLayoutEffect(() => {
        if (!dragTab)
            return;
        if (labelRef.current) {
            labelRef.current.textContent = dropLabelFor(dropRef.current, dragTab.from, dragTab.canTear);
        }
        placeDragChip(chipRef.current, posRef.current.x, posRef.current.y, chipTouchRef.current);
        if (chipRef.current)
            chipRef.current.style.visibility = "visible";
    }, [dragTab]);
    const hitTest = useCallback((cx: number, cy: number, size: Rect, keepUid?: string | null): DropAt | null => {
        const ar = area.current?.getBoundingClientRect();
        const caret = caretRef.current;
        const tear = tearRef.current;
        const hide = (el: HTMLElement | null) => {
            if (el)
                el.style.opacity = "0";
        };
        const under = document.elementsFromPoint(cx, cy)
            .find((el) => !el.closest(".tw-picker, .tw-drawer-veil, .assets-panel, .ms-scrim, .tw-grip, .tw-movezone")) as HTMLElement | undefined ?? null;
        const win = under?.closest<HTMLElement>(".tw-float");
        const uid = win?.dataset.floatUid;
        const bounds = win?.getBoundingClientRect();
        const inWindow = !!bounds && cx >= bounds.left && cx <= bounds.right && cy >= bounds.top && cy <= bounds.bottom;
        const strip = win?.querySelector<HTMLElement>(".tw-tabs");
        const tabs = strip ? Array.from(strip.querySelectorAll<HTMLElement>(".tw-tab")) : [];
        const stripRect = strip?.getBoundingClientRect();
        const tabRects = tabs.map(tab => tab.getBoundingClientRect());
        const header = win?.querySelector<HTMLElement>(".tw-ph");
        let emptyHeader = false;
        if (win && header && strip && stripRect && bounds && !win.classList.contains("is-max")) {
            const hr = header.getBoundingClientRect(), sr = stripRect, wr = bounds;
            const inHeader = hr.width > 0 && hr.height > 0 && cx >= wr.left && cx <= wr.right && cy >= wr.top && cy <= hr.bottom;
            if (inHeader) {
                const rects = tabRects.filter(rect => rect.width > 0 && rect.height > 0);
                const first = Math.max(sr.left, Math.min(...rects.map(rect => rect.left)));
                const last = Math.min(sr.right, Math.max(...rects.map(rect => rect.right)));
                const top = Math.max(sr.top, Math.min(...rects.map(rect => rect.top)));
                const bottom = Math.min(sr.bottom, Math.max(...rects.map(rect => rect.bottom)));
                const inTabLane = rects.length > 0 && cy >= top && cy <= bottom && cx >= first - 6 && cx <= last + 6;
                const onControl = Array.from(header.querySelectorAll<HTMLElement>("button")).some(control => {
                    const r = control.getBoundingClientRect();
                    if (strip.contains(control) && (cx < sr.left || cx > sr.right || cy < sr.top || cy > sr.bottom))
                        return false;
                    return r.width > 0 && r.height > 0 && cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom;
                });
                emptyHeader = !inTabLane && !onControl;
            }
        }
        if (win && uid && strip && stripRect && ar && inWindow && !emptyHeader) {
            hide(tear);
            if (keepUid && uid === keepUid) {
                hide(caret);
                return { kind: "keep", uid };
            }
            let index = tabs.length;
            for (let i = 0; i < tabs.length; i++) {
                const r = tabRects[i];
                if (cx < r.left + r.width / 2) {
                    index = i;
                    break;
                }
            }
            const count = tabs.length;
            if (caret) {
                const sr = stripRect;
                const at = tabRects[Math.min(index, tabs.length - 1)];
                const r = at ?? sr;
                const raw = !at ? r.left : index >= tabs.length ? r.right : r.left;
                caret.style.left = `${Math.max(sr.left + 1, Math.min(raw, sr.right - 1)) - ar.left}px`;
                const box = caretBox(r.top, r.height);
                caret.style.top = `${box.top - ar.top}px`;
                caret.style.height = `${box.height}px`;
                caret.style.opacity = "1";
            }
            return { kind: "strip", uid, index, count };
        }
        if (!ar || cx < ar.left || cx > ar.right || cy < ar.top || cy > ar.bottom) {
            hide(caret);
            hide(tear);
            return null;
        }
        const rect = clampRect({ x: cx - ar.left - TEAR_GRAB_X, y: cy - ar.top - TEAR_GRAB_Y, w: size.w, h: size.h }, area.current?.clientWidth ?? 0, area.current?.clientHeight ?? 0);
        hide(caret);
        if (tear) {
            tear.style.left = `${rect.x}px`;
            tear.style.top = `${rect.y}px`;
            tear.style.width = `${rect.w}px`;
            tear.style.height = `${rect.h}px`;
            tear.style.opacity = "1";
        }
        return { kind: "tear", x: rect.x, y: rect.y };
    }, [area]);
    const beginTab = useCallback((e: ReactPointerEvent<HTMLElement>, f: FloatWin, payload: Drag) => {
        if (e.button !== 0 || !e.isPrimary || mobile || gestureRef.current
            || document.body.classList.contains("tw-resizing"))
            return;
        onFocus(f.uid);
        const tid = payload.tid;
        if (!tid)
            return;
        const sx = e.clientX, sy = e.clientY;
        const ring = e.pointerType === "touch" ? holdRing(e.currentTarget, 420) : null;
        let started = false;
        let unregisterSpaceDrag: (() => void) | null = null;
        dropRef.current = null;
        chipTouchRef.current = e.pointerType !== "mouse";
        const canTear = f.tabs.length > 1;
        const from = f.tabs.findIndex((t) => t.tid === tid);
        const slotName = (i: number, count: number, ownWin: boolean): "front" | "end" | "here" | "already" => ownWin && (i === from || i === from + 1) ? "already"
            : i === 0 ? "front" : i >= count ? "end" : "here";
        const areaEl = area.current;
        const seen = areaEl && areaEl.clientWidth > 0 && areaEl.clientHeight > 0 ? clampRect(f, areaEl.clientWidth, areaEl.clientHeight) : f;
        const size: Rect = { x: 0, y: 0, w: seen.w, h: seen.h };
        function retest(px: number, py: number) {
            const to = hitTest(px, py, size, canTear ? null : f.uid);
            dropRef.current = to?.kind === "strip"
                ? { ...to, slot: slotName(to.index, to.count, to.uid === f.uid) }
                : to;
            raise(dropRef.current?.kind === "strip" ? dropRef.current.uid : null);
            const label = dropLabelFor(dropRef.current, f.uid, canTear);
            if (labelRef.current && labelRef.current.textContent !== label)
                labelRef.current.textContent = label;
            placeDragChip(chipRef.current, px, py, chipTouchRef.current);
        }
        let raf = 0;
        let moveRaf = 0;
        let movePending = false;
        function spin() {
            raf = 0;
            const to = dropRef.current;
            if (to?.kind !== "strip")
                return;
            const stripEl = elRef.current.get(to.uid)?.querySelector<HTMLElement>(".tw-tabs");
            if (!stripEl || !edgeScroll(stripEl, posRef.current.x))
                return;
            retest(posRef.current.x, posRef.current.y);
            raf = requestAnimationFrame(spin);
        }
        function onMove(ev: PointerEvent) {
            posRef.current = { x: ev.clientX, y: ev.clientY };
            let promoted = false;
            if (!started) {
                if (Math.hypot(ev.clientX - sx, ev.clientY - sy) <= 6)
                    return;
                started = true;
                promoted = true;
                ring?.lift();
                markDragged();
                document.body.classList.add("tw-dragging");
                onRearrange();
                setDragTab({ tid: tid!, w: payload.widget, from: f.uid, canTear });
                unregisterSpaceDrag = onSpaceDrag({ ...payload, moveUid: f.uid }, chipTouchRef.current, () => end(false));
            }
            if (promoted) {
                movePending = false;
                if (moveRaf) {
                    cancelAnimationFrame(moveRaf);
                    moveRaf = 0;
                }
                retest(ev.clientX, ev.clientY);
                if (!raf)
                    raf = requestAnimationFrame(spin);
                return;
            }
            movePending = true;
            if (!moveRaf) {
                moveRaf = requestAnimationFrame(() => {
                    moveRaf = 0;
                    if (!movePending)
                        return;
                    movePending = false;
                    retest(posRef.current.x, posRef.current.y);
                    if (!raf)
                        raf = requestAnimationFrame(spin);
                });
            }
        }
        function end(commit: boolean) {
            if (commit && started && movePending) {
                movePending = false;
                if (moveRaf) {
                    cancelAnimationFrame(moveRaf);
                    moveRaf = 0;
                }
                retest(posRef.current.x, posRef.current.y);
            }
            stop();
            if (!started)
                return;
            const to = dropRef.current;
            setDragTab(null);
            dropRef.current = null;
            if (caretRef.current)
                caretRef.current.style.opacity = "0";
            if (tearRef.current)
                tearRef.current.style.opacity = "0";
            clearDragged();
            if (!commit || !to)
                return;
            if (to.kind === "keep")
                return;
            if (to.kind === "strip" && to.slot === "already")
                return;
            if (to.kind === "strip")
                onMoveTab(f.uid, tid!, to.uid, to.index);
            else if (canTear)
                onTearTab(f.uid, tid!, to.x, to.y, size.w, size.h);
            else
                onRect(f.uid, { x: to.x, y: to.y, w: size.w, h: size.h });
        }
        const finish = () => end(true);
        const abort = () => end(false);
        function onKey(ev: KeyboardEvent) {
            if (ev.key === "Escape")
                abort();
        }
        const stop = () => {
            ring?.cancel();
            unregisterSpaceDrag?.();
            unregisterSpaceDrag = null;
            if (raf) {
                cancelAnimationFrame(raf);
                raf = 0;
            }
            if (moveRaf) {
                cancelAnimationFrame(moveRaf);
                moveRaf = 0;
            }
            movePending = false;
            raise(null);
            document.body.classList.remove("tw-dragging");
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", finish);
            window.removeEventListener("pointercancel", abort);
            window.removeEventListener("keydown", onKey);
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", finish);
        window.addEventListener("pointercancel", abort);
        window.addEventListener("keydown", onKey);
    }, [area, clearDragged, hitTest, markDragged, mobile, onFocus, onMoveTab, onRearrange, onRect,
        onTearTab, raise, onSpaceDrag]);
    useImperativeHandle(pickerApi, () => {
        const put = (el: HTMLElement | null) => {
            if (el)
                el.style.opacity = "0";
        };
        const clear = () => {
            if (pickerRaf.current) {
                cancelAnimationFrame(pickerRaf.current);
                pickerRaf.current = 0;
            }
            dropRef.current = null;
            raise(null);
            put(caretRef.current);
            put(tearRef.current);
        };
        const spin = () => {
            pickerRaf.current = 0;
            const to = dropRef.current;
            if (to?.kind !== "strip")
                return;
            const stripEl = elRef.current.get(to.uid)?.querySelector<HTMLElement>(".tw-tabs");
            if (!stripEl || !edgeScroll(stripEl, pickerPos.current.x))
                return;
            dropRef.current = hitTest(pickerPos.current.x, pickerPos.current.y, { x: 0, y: 0, w: NEW_WIN_W, h: NEW_WIN_H });
            raise(dropRef.current?.kind === "strip" ? dropRef.current.uid : null);
            pickerRaf.current = requestAnimationFrame(spin);
        };
        return {
            move(x, y) {
                if (mobile) {
                    clear();
                    return "";
                }
                pickerPos.current = { x, y };
                dropRef.current = hitTest(x, y, { x: 0, y: 0, w: NEW_WIN_W, h: NEW_WIN_H });
                raise(dropRef.current?.kind === "strip" ? dropRef.current.uid : null);
                if (!pickerRaf.current)
                    pickerRaf.current = requestAnimationFrame(spin);
                return addLabelFor(dropRef.current);
            },
            drop(widget) {
                const to = dropRef.current;
                clear();
                if (!to || to.kind === "keep")
                    return false;
                return onDropWidget(widget, to.kind === "strip"
                    ? { uid: to.uid, index: to.index }
                    : { x: to.x, y: to.y });
            },
            cancel: clear,
        };
    });
    const noop = useCallback(() => { }, []);
    const dragging = useMemo(() => (dragTab ? [dragTab.tid] : EMPTY), [dragTab]);
    const dragMeta = dragTab ? byKey(dragTab.w) : null;
    const dragArt = dragTab ? widgetArt(dragTab.w) : undefined;
    const { depth, stable } = useMemo(() => ({
        depth: new Map(floats.map((f, i) => [f.uid, i])),
        stable: [...floats].sort((a, b) => (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0)),
    }), [floats]);
    return (<>
    
    <div className={`tw-floats${floats.length ? "" : " bare"}`}>
      {stable.map((f) => {
            const i = depth.get(f.uid) ?? 0;
            const isMax = maxUid === f.uid;
            const projected = mobile && mobileFrames != null;
            const hidden = !projected && ((mobile && !!mobileTid && !containsTid(f, mobileTid))
                || (!!maxUid && !isMax));
            return (<div key={f.uid} ref={(el) => setEl(f.uid, el)} data-float-uid={f.uid} className={`tw-float${f.tabs.length === 1 ? " one" : ""}${isMax ? " is-max" : ""}${(maxUid ? isMax : i === floats.length - 1) ? " on" : ""}`} style={hidden
                    ? { display: "none" }
                    : mobile || isMax
                        ? undefined
                        : { ...drawnRect(f), zIndex: i + 1 }} onPointerDown={(e) => {
                    if (mobile || !e.isPrimary || e.button !== 0 || gestureRef.current
                        || document.body.classList.contains("tw-resizing"))
                        return;
                    onFocus(f.uid);
                    if (isMax || !(e.altKey || ((isPublicView() || f.tabs.length === 1) && titleRowPress(e))
                        || (f.tabs.length === 1 && gripPress(e))))
                        return;
                    e.preventDefault();
                    begin(e, f, "move");
                }}>
            <FloatNode f={f} begin={begin} beginTab={beginTab} onClose={onClose} onCloseTab={onCloseTab} onActivate={onActivate} onAdd={onAdd} onResize={noop} onMax={onMax} draggingTids={dragging} maxUid={maxUid} mobileTid={mobile ? mobileTid : null} mobileFrames={mobile ? mobileFrames : null}/>
            
            {!mobile && !isMax && (<i className="tw-movezone tw-movezone-b" onPointerDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        begin(e, f, "move");
                    }} aria-hidden="true"/>)}
            {!mobile && !isMax && GRIPS.map((g) => (<i key={g} className={`tw-grip tw-grip-${g}`} data-cursor={GRIP_CURSOR[g]} data-resize-zone="" onPointerMove={(e) => arm(e.currentTarget, GRIP_CURSOR[g], e)} onPointerLeave={(e) => leave(e.currentTarget)} onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); begin(e, f, g); }} aria-hidden="true"/>))}
          </div>);
        })}
      
      <i className="tw-tabcaret" ref={caretRef} aria-hidden="true"/>

      
      <i className="tw-tearprev" ref={tearRef} aria-hidden="true"/>
    </div>

      
      {dragTab && (<div className="tw-dragchip tw-dragchip-float" ref={chipRef} aria-hidden="true">
          {dragArt ? <AppArt mode="glyph" id={dragArt} className="tw-tab-art tw-dragchip-ic"/> : <WIcon d={dragMeta?.icon} className="tw-dragchip-ic"/>}
          <span className="tw-dragchip-txt">
            <b>{dragMeta?.name || dragTab.w}</b>
            <small ref={labelRef}>Drop on a window</small>
          </span>
        </div>)}
    </>);
});
const EMPTY: string[] = [];
const TITLE_ROWS = "local_9c44b705701c";
const ROW_CONTROLS = "button, a[href], input, textarea, select, label, summary, [role=button], [role=tab], [role=switch], [role=menuitem], [role=option], [role=link], [contenteditable]:not([contenteditable=false])";
function titleRowPress(e: ReactPointerEvent<HTMLElement>): boolean {
    const el = e.target instanceof Element ? e.target : null;
    if (isPublicView())
        return !!el && !!el.closest(publicStyle() === "framed" ? ".public-panel-title, .tf-bar" : ".public-panel-title") && !el.closest(ROW_CONTROLS);
    const row = el?.closest(TITLE_ROWS);
    return !!row && e.currentTarget.contains(row) && !el!.closest(ROW_CONTROLS) && !!row.closest(".tw.tw-compact");
}
const GRIP_CONTROLS = `${ROW_CONTROLS}, [role=slider], [role=spinbutton], [role=scrollbar], [role=progressbar], [role=menu], [role=listbox], [role=dialog], [role=alert], [role=status], .stu-slider, audio[controls], video[controls], [draggable=true]`;
function gripPress(e: ReactPointerEvent<HTMLElement>): boolean {
    const el = e.target instanceof Element ? e.target : null;
    const grip = el?.closest("[data-window-grip]");
    if (!grip || grip.getAttribute("data-window-grip") === "off" || !e.currentTarget.contains(grip))
        return false;
    const control = el!.closest(GRIP_CONTROLS);
    return !(control && grip.contains(control)) && !!grip.closest(".tw.tw-compact");
}
function FloatNode({ f, begin, beginTab, ...rest }: {
    f: FloatWin;
    begin: (e: ReactPointerEvent<HTMLElement>, f: FloatWin, grip: Grip | "move") => void;
    beginTab: (e: ReactPointerEvent<HTMLElement>, f: FloatWin, payload: Drag) => void;
} & Pick<NodeProps, "onClose" | "onCloseTab" | "onActivate" | "onAdd" | "onResize" | "onMax" | "draggingTids" | "maxUid" | "mobileTid" | "mobileFrames">) {
    const fRef = useRef(f);
    useLayoutEffect(() => { fRef.current = f; });
    const onMove = useCallback<NodeProps["onMove"]>((e, payload) => beginTab(e, fRef.current, payload), [beginTab]);
    const onMovePanel = useCallback<NodeProps["onMovePanel"]>((e) => begin(e, fRef.current, "move"), [begin]);
    return <Node node={f} onMove={onMove} onMovePanel={onMovePanel} {...rest}/>;
}
const GRIP_CURSOR: Record<Grip, string> = {
    n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize",
    nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize",
};
const TEAR_GRAB_X = 56;
const TEAR_GRAB_Y = 17;
const NEW_WIN_W = 420;
const NEW_WIN_H = 320;

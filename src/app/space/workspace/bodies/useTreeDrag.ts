"use client";
import { useCallback, useId, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import { createDragCursor, createDragGhost, type DragGhostBox } from "../drag-preview.ts";
import { scrollport } from "../compose-foot.ts";
import { byKey } from "../modules.ts";
import type { Item } from "../items.ts";
import { containsPoint, treeBranch, treeDrop, treeScrollDelta, treeSequence, treeStep, treeTarget, treeTargetAt, type TreeCarry, type TreeDrop, type TreeScene, type TreeTarget } from "../tree-drag.ts";
import { measureTreeScene, treeCarryFrom, treeInsertion } from "./tree-scene.ts";
import { holdRing, type HoldRing } from "./hold-ring.ts";
import { useTouchDragSurfaces } from "../useTouchDragSurfaces.ts";
import { registerSpaceDrag } from "../space-drag-hover.ts";
import { me } from "../../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { useTrouble } from "../tool-alert.tsx";
import { useWidget } from "../widget-context.tsx";
import { dragAct, tz } from "./tools-api.ts";
import { reminderGroup } from "../reminder-order.ts";
import { spaceAccess } from "../space-access.ts";
import { widgetAccess } from "../../../../local/adapters/unit_463180917e0dd516.ts";
import { loadWidgets } from "../persist.ts";
import { SHARE_TAG_NAME } from "../../../../local/adapters/unit_9006826bb10a30c5.ts";
export type TreeDestination = {
    id: string;
    name: string;
    kind: string;
    root: HTMLElement;
    valid: () => boolean;
    hold: () => void;
    release: () => void;
    refresh: () => void;
    paint: (rows: Item[], target: TreeDrop, rootId: string) => void;
    remove: (ids: string[]) => void;
    landed?: (rootId: string, target: TreeDrop, rows: Item[]) => unknown;
    copyAt?: number | null;
    normalizeDrop?: (target: TreeDrop) => TreeDrop;
    confirmTransfer?: (names: string[]) => Promise<boolean>;
    offerUndo?: (undo: TreeUndo) => void;
};
export type TreeUndo = {
    text: string;
    run: () => Promise<unknown>;
};
export type TreeOutside = {
    key: string;
    label: string;
    noop?: boolean;
    enter?: () => void;
    leave?: () => void;
    drop?: () => Promise<boolean>;
    target?: TreeDrop;
    landed?: TreeDestination["landed"];
    copyAt?: number | null;
    marker?: {
        host: HTMLElement;
        rect: DragGhostBox['rect'];
    };
};
export type TreeGridSlot = {
    anchor: string;
    below: boolean;
    index: number;
    count: number;
    label: string;
    noop: boolean;
    under?: string;
};
export type TreeGrid = {
    at: (id: string, x: number, y: number, shown: TreeGridSlot | null) => TreeGridSlot | null;
    preview: (id: string, slot: TreeGridSlot) => DragGhostBox[];
    scroller: () => HTMLElement | null;
};
export type TreeDragOptions = {
    maxDepth?: number;
    tool?: {
        id: string;
        name: string;
        kind?: string;
        refresh: () => void;
        paint: TreeDestination["paint"];
        remove: TreeDestination["remove"];
    };
    onTransfer?: (id: string, target: TreeDrop, destination: TreeDestination) => Promise<boolean>;
    confirmTransfer?: TreeDestination["confirmTransfer"];
    undo?: (undo: TreeUndo) => void;
    onFocus?: () => void;
    onSetCollapsed?: (id: string, collapsed: boolean) => void;
    landed?: TreeDestination["landed"];
    copyAt?: number | null;
    copyAtTarget?: (target: TreeDrop) => number | null | undefined;
    normalizeDrop?: (target: TreeDrop) => TreeDrop;
    outside?: (x: number, y: number, id: string, from: {
        id: string;
        name: string;
    } | null) => TreeOutside | null;
    root: RefObject<HTMLDivElement | null>;
    enabled: boolean;
    scope: string;
    ownDrops?: boolean;
    acceptDrop?: (id: string, target: TreeDrop) => boolean;
    outsideOnly?: boolean;
    whole?: string;
    wholePlacement?: TreeDrop["placement"];
    grid?: TreeGrid;
    blocked: () => boolean;
    onStart: () => void;
    onEnd: () => void;
    onDrop: (id: string, target: TreeDrop) => Promise<boolean>;
    onClone?: (id: string, target: TreeDrop) => Promise<boolean>;
};
type Options = TreeDragOptions;
type Peer = {
    current: Options;
};
const LONG_PRESS_MS = 420;
export async function positionTreeCopy(destination: {
    id: string;
    kind: string;
    valid?: () => boolean;
}, target: TreeDrop, data: Record<string, unknown>): Promise<boolean> {
    if (destination.valid?.() === false)
        return true;
    if (!target.id)
        return true;
    const item = ((data.items as Partial<Item>[] | undefined)?.[0] ?? data.item ?? (data.pages as Partial<Item>[] | undefined)?.[0]) as Partial<Item> | undefined;
    if (!item?.id)
        return false;
    const reminder = destination.kind === 'reminder';
    const result = await dragAct({ do: 'update', tool: destination.kind, in: destination.id, data: { match: item.id,
            [target.below ? 'after' : 'before']: target.id,
            ...(destination.kind === 'todo' ? { parentId: target.parentId } : {}),
            ...(reminder ? { reminderOrder: true, orderGroup: reminderGroup({ done: false, dueAt: item.dueAt ?? null }, Date.now() / 1000, Intl.DateTimeFormat().resolvedOptions().timeZone, tz()),
                expectedAt: item.dueAt ?? null, orderTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, tz: tz() } : {}),
        } }).catch(error => { throw new Error(`The copy was created, but its position could not be saved. ${error instanceof Error ? error.message : 'Refresh the destination before trying again.'}`); });
    return !!result;
}
const peers = new Set<Peer>();
const feedback = new WeakMap<Peer, {
    message: (text: string) => void;
    trouble: ReturnType<typeof useTrouble>;
}>();
export function showTreeDropError(destinationId: string, text: string) {
    for (const peer of peers) {
        const root = peer.current.root.current;
        if (peer.current.tool?.id !== destinationId || !peer.current.enabled || !root?.isConnected || !root.getBoundingClientRect().width)
            continue;
        feedback.get(peer)?.trouble({ text, dismiss: true });
        return;
    }
}
export function showTreeDropMessage(destinationId: string, text: string) {
    for (const peer of peers) {
        const root = peer.current.root.current;
        if (peer.current.tool?.id !== destinationId || !peer.current.enabled || !root?.isConnected || !root.getBoundingClientRect().width)
            continue;
        feedback.get(peer)?.message(text);
        return;
    }
}
let activeTreeSession: {
    cancel: () => void;
} | null = null;
let lastDragEnd = 0;
export function listDropAt(x: number, y: number): {
    id: string;
    name: string;
    kind: string;
    placement: Record<string, unknown>;
    el: HTMLElement;
    root: HTMLElement;
    target: TreeDrop;
    preview: DragGhostBox[];
    copyAt?: number | null;
    valid: () => boolean;
} | null {
    const hit = document.elementFromPoint?.(x, y) as HTMLElement | null;
    if (!hit)
        return null;
    for (const peer of peers) {
        const root = peer.current.root.current, tool = peer.current.tool;
        if (!root || !tool || !peer.current.enabled || peer.current.blocked() || !root.contains(hit))
            continue;
        if (peer.current.outsideOnly) {
            const zone = peer.current.outside?.(x, y, '__list_copy__', { id: '__external_copy__', name: 'Exercise' });
            if (!zone?.target)
                continue;
            return { id: tool.id, name: tool.name, kind: tool.kind ?? 'todo', placement: zone.target.placement, el: root, root,
                target: zone.target, copyAt: zone.copyAt, valid: destinationOf(peer)!.valid, preview: zone.marker ? [{ id: 'carry:0', label: 'Copy', moving: true, depth: 0, rect: zone.marker.rect }] : [] };
        }
        const lane = hit.closest<HTMLElement>('[data-list-lane]');
        const inside = lane && root.contains(lane) ? lane : root;
        let placement: Record<string, unknown> = {};
        try {
            placement = JSON.parse(inside.dataset.placement ?? '{}');
        }
        catch { }
        const scene = measureTreeScene(root), carry: TreeCarry = { id: '__list_copy__', depth: 0, levels: 1, height: 40, rightInset: 8, rows: [{ label: 'Copy', depth: 0, top: 0, height: 40 }] };
        const resolved = treeTarget(scene, carry.id, x, y, { maxDepth: tool.kind === 'todo' ? peer.current.maxDepth ?? Infinity : 1, levels: 1 });
        const rawTarget: TreeDrop | null = peer.current.whole ? { id: '', below: false, placement: peer.current.wholePlacement ?? (placement as TreeDrop['placement']), parentId: null } : resolved ? treeDrop(resolved) : null;
        const target = rawTarget ? (peer.current.normalizeDrop?.(rawTarget) ?? rawTarget) : null;
        if (!target)
            continue;
        const bounds = root.getBoundingClientRect();
        const preview = peer.current.whole ? [{ id: 'carry:0', label: 'Copy', moving: true, depth: 0, rect: { left: bounds.left + 8, right: bounds.right - 8, top: bounds.top + 2, bottom: bounds.top + 4 } }] : treeInsertion(scene, carry, resolved);
        const at = peer.current.copyAtTarget?.(target);
        return { id: tool.id, name: tool.name, kind: tool.kind ?? 'todo', placement: target.placement, el: inside, root, target, preview, valid: destinationOf(peer)!.valid, copyAt: at !== undefined ? at : peer.current.copyAt };
    }
    return null;
}
export const treeDragJustEnded = (ms = 250) => performance.now() - lastDragEnd < ms;
const destinationOf = (peer: Peer, adopt = false, target?: TreeDrop): TreeDestination | null => {
    const initial = peer.current, root = initial.root.current, tool = initial.tool, account = me();
    if (!root || !tool)
        return null;
    const at = target ? initial.copyAtTarget?.(target) : undefined;
    return { id: tool.id, name: tool.name, kind: tool.kind ?? "todo", root, hold: initial.onStart, release: initial.onEnd, refresh: tool.refresh, paint: tool.paint, remove: tool.remove,
        ...(adopt ? { landed: initial.landed, copyAt: at !== undefined ? at : initial.copyAt } : {}), confirmTransfer: initial.confirmTransfer, normalizeDrop: initial.normalizeDrop,
        valid: () => me() === account && peers.has(peer) && peer.current.enabled && peer.current.scope === initial.scope && peer.current.tool?.id === tool.id && peer.current.root.current === root && root.isConnected };
};
export const readDropHint = () => `${SHARE_TAG_NAME.readonly} access · can't drop here`;
let readMemo: {
    tid: string;
    at: number;
    read: boolean;
} | null = null;
export const readPanelAt = (x: number, y: number) => {
    const access = spaceAccess().access;
    if (access === "owner")
        return false;
    const tid = document.elementFromPoint?.(x, y)?.closest<HTMLElement>('[data-tw-tid]')?.dataset.twTid;
    if (!tid)
        return false;
    const now = performance.now();
    if (readMemo?.tid !== tid || now - readMemo.at > 1000)
        readMemo = { tid, at: now, read: widgetAccess(access, loadWidgets()[tid]?.share ?? "shared") === "view" };
    return readMemo.read;
};
const surfaceOf = (el: HTMLElement) => {
    const pop = el.closest<HTMLElement>('[popover]');
    if (pop)
        return pop;
    const win = el.closest<HTMLElement>('.tw-float');
    return win ? el.closest<HTMLElement>('[data-mobile-pane]') ?? win : el;
};
export function useTreeDrag(options: Options) {
    useTouchDragSurfaces(options.root, options.enabled);
    const widget = useWidget(), sourceWidget = useRef(widget);
    const latest = useRef(options);
    useLayoutEffect(() => { latest.current = options; sourceWidget.current = widget; });
    const session = useRef<{
        cancel: () => void;
        scope: string;
        keepOnUnmount: () => boolean;
    } | null>(null);
    useLayoutEffect(() => {
        peers.add(latest);
        return () => {
            peers.delete(latest);
            const drag = session.current;
            if (drag && !drag.keepOnUnmount())
                drag.cancel();
        };
    }, []);
    const [message, setMessage] = useState("");
    const feedbackId = useId(), reportTransfer = useTrouble(`tree-transfer-${feedbackId}`);
    useLayoutEffect(() => {
        feedback.set(latest, { message: setMessage, trouble: reportTransfer });
        return () => { feedback.delete(latest); };
    }, [reportTransfer]);
    const suppressClickUntil = useRef(0);
    const cancel = useCallback(() => session.current?.cancel(), []);
    useLayoutEffect(() => {
        if (session.current && (session.current.scope !== options.scope || !options.enabled))
            cancel();
    }, [cancel, options.scope, options.enabled]);
    const start = useCallback((handle: HTMLElement, id: string, event?: ReactPointerEvent<HTMLElement>, press = false, lazy = false) => {
        const config = latest.current, root = config.root.current, account = me();
        if (!config.enabled || config.blocked() || session.current || activeTreeSession || !root || id.startsWith("tmp_"))
            return;
        const row = handle.closest<HTMLElement>("[data-list-row]");
        if (!row || !root.contains(row))
            return;
        const keyboard = !event, touch = event?.pointerType === "touch";
        if (touch && row.closest(".tw-mobile") && (event!.clientX <= 40 || event!.clientX >= window.innerWidth - 40))
            return;
        if (event && (event.button !== 0 || !event.isPrimary))
            return;
        if (lazy)
            event?.preventDefault();
        else if (!press) {
            event?.preventDefault();
            event?.stopPropagation();
            handle.focus({ preventScroll: true });
        }
        const maxDepth = config.maxDepth ?? Infinity;
        const depthLimit = () => {
            const limit = Math.min(maxDepth, dropPeer.current.maxDepth ?? Infinity);
            if (dropPeer.current.tool?.kind !== 'todo') {
                if (other())
                    return Math.min(limit, 1);
                if (config.tool?.kind !== 'todo')
                    return Math.min(limit, Number(row.dataset.listDepth ?? 0) + (carry?.levels ?? 1));
            }
            return limit;
        };
        const name = (row.querySelector(".wt-text") ?? row.querySelector("[data-list-text]"))?.textContent ?? "Task";
        const pointerId = event?.pointerId;
        const box = row.getBoundingClientRect();
        const startX = event?.clientX ?? box.left + 28, startY = event?.clientY ?? box.top + 20;
        const card = (row.querySelector<HTMLElement>(".wt-row-main") ?? row.querySelector<HTMLElement>("[data-list-card]"))?.getBoundingClientRect() ?? box;
        const grabOffset = Math.max(0, Math.min(card.bottom - card.top, startY - card.top));
        const footprint = { above: grabOffset, below: card.bottom - card.top - grabOffset };
        let dropRoot = root, dropPeer: Peer = latest, dropScope = config.scope;
        let waitingDrop: {
            event: PointerEvent;
            pane: Element;
            deadline: number;
        } | null = null;
        let detached = false, spaceDragCleanup: (() => void) | null = null;
        let releaseActivity: (() => void) | undefined;
        const releaseSourceActivity = () => { releaseActivity?.(); releaseActivity = undefined; };
        const sourceValid = () => {
            const current = latest.current;
            return me() === account && current.enabled && current.scope === config.scope && current.tool?.id === config.tool?.id
                && (detached ? !!current.onTransfer : current.root.current === root && root.isConnected && row.isConnected && root.contains(row));
        };
        const fromPopover = !!root.closest("[popover]");
        let peeked: HTMLElement | null = null;
        const peek = (peer: Peer | null) => {
            const win = peer?.current.root.current?.closest<HTMLElement>(".tw-float") ?? null;
            if (win === peeked)
                return;
            peeked?.removeAttribute("data-drag-peek");
            peeked = win;
            win?.setAttribute("data-drag-peek", "");
        };
        const held = new Map<Peer, {
            scope: string;
            end: () => void;
        }>();
        let x = startX, y = startY, active = false, ended = false, frame = 0, last = 0, dirty = true;
        let cloning = !touch && !keyboard && !!event?.shiftKey;
        let pageAt = 0, seenLeft = -1, seenTop = -1;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let ring: HoldRing | null = null;
        let holdTimer: ReturnType<typeof setTimeout> | undefined;
        let hold: {
            id: string;
            collapsed: boolean;
            remaining: number;
            deadline: number;
        } | null = null;
        let target: TreeTarget | null = null, scene: TreeScene | null = null, carry: TreeCarry | null = null;
        type Zone = TreeOutside & {
            peer?: Peer;
        };
        let zone: Zone | null = null, inside = false;
        let readHere = false;
        const wholeOf = () => dropRoot !== root ? dropPeer.current.whole : undefined;
        const wholeTarget = (label: string): TreeTarget => ({ lane: "", label, placement: dropPeer.current.wholePlacement ?? {}, slot: 0, depth: 0, parentId: null, parentHadChildren: false, index: 0, count: 1, id: "", below: false, noop: false });
        let gridSlot: TreeGridSlot | null = null;
        const gridOf = () => !detached && dropRoot === root ? latest.current.grid : undefined;
        const gridTarget = (slot: TreeGridSlot): TreeTarget => ({ lane: "", label: slot.label, placement: {}, slot: slot.index, depth: 0, parentId: null, parentHadChildren: false,
            index: slot.index, count: slot.count, id: slot.anchor, below: slot.below, noop: slot.noop });
        let marked: HTMLElement | null = null;
        const mark = (el: HTMLElement | null) => {
            if (marked === el)
                return;
            marked?.removeAttribute("data-drop-target");
            marked = el;
            el?.setAttribute("data-drop-target", "");
        };
        const aim = (next: Zone | null) => {
            if (zone && next && zone.key === next.key && zone.peer === next.peer) {
                zone = next;
                return;
            }
            zone?.leave?.();
            zone = next;
            zone?.enter?.();
        };
        const zoneAt = (): Zone | null => {
            const from = config.tool ? { id: config.tool.id, name: config.tool.name } : null;
            const own = detached ? null : latest.current.outside?.(x, y, id, from);
            if (own)
                return own;
            for (const peer of peers) {
                if (peer === latest || !peer.current.enabled || !peer.current.outside || peer.current.blocked()
                    || (detached && (!peer.current.tool || peer.current.tool.id === config.tool?.id)))
                    continue;
                const found = peer.current.outside(x, y, id, from);
                if (found)
                    return { ...found, peer };
            }
            return null;
        };
        const descendants = row.querySelectorAll("[data-list-row]").length;
        let ghost: ReturnType<typeof createDragGhost> | null = null, cursor: ReturnType<typeof createDragCursor> | null = null;
        let wall: ReturnType<typeof createDragGhost> | null = null;
        let shaded: HTMLElement | null = null;
        const shade = (el: HTMLElement | null) => {
            if (shaded === el)
                return;
            shaded?.removeAttribute("data-drag-result");
            shaded = el;
            el?.setAttribute("data-drag-result", "");
        };
        let previousText = "";
        let holding = false;
        const claim = () => {
            if (!holding) {
                holding = true;
                config.onStart();
            }
        };
        if (!press && !lazy)
            claim();
        const clearHold = () => { clearTimeout(holdTimer); holdTimer = undefined; hold = null; };
        const choose = (peer: Peer) => {
            const next = peer.current;
            const sameTool = !!config.tool && next.tool?.id === config.tool.id;
            if ((held.has(peer) && held.get(peer)!.scope !== next.scope) || !next.root.current || !next.enabled || (peer !== latest && !sameTool && !held.has(peer) && next.blocked()))
                return false;
            if (peer !== latest && !held.has(peer)) {
                next.onStart();
                held.set(peer, { scope: next.scope, end: next.onEnd });
            }
            if (dropPeer !== peer) {
                clearHold();
                if (fromPopover)
                    peek(peer);
                else
                    next.onFocus?.();
                target = null;
                gridSlot = null;
            }
            dropRoot = next.root.current;
            dropPeer = peer;
            dropScope = next.scope;
            return true;
        };
        const other = () => dropRoot !== root && dropPeer.current.tool?.id !== config.tool?.id;
        const copiesTo = (peer: Peer) => peer.current.tool?.id !== config.tool?.id && ((peer.current.tool?.kind ?? "todo") !== "todo" || (config.tool?.kind ?? "todo") !== "todo");
        const copying = () => other() && copiesTo(dropPeer);
        const clones = () => cloning && !other() && !!latest.current.onClone && !!target && !target.noop;
        const zoneVerb = (area: Zone) => area.peer && copiesTo(area.peer) ? "copy" : "move";
        const destinationName = () => other() ? `${copying() ? "Copy to " : ""}${dropPeer.current.tool?.name ?? ""}` : "";
        const describe = (current: TreeTarget | null) => {
            if (!current)
                return "Outside a drop area";
            const whole = wholeOf();
            if (whole)
                return [destinationName(), whole].filter(Boolean).join(" · ");
            if (current.noop)
                return "Current position";
            if (gridOf())
                return [current.label, `${current.index + 1} of ${current.count}`].filter(Boolean).join(" · ");
            const parts = [destinationName(), current.parentId ? `Subtask of ${current.parentLabel ?? "task"}` : scene && scene.lanes.length > 1 ? current.label : "Main task", `${current.index + 1} of ${current.count}`];
            return parts.filter(Boolean).join(" · ");
        };
        const holdAction = () => hold && hold.remaining > 0 ? `Hold to ${hold.collapsed ? 'expand' : 'collapse'}` : '';
        const holdLabel = () => hold && hold.remaining > 0 ? `${holdAction()} · ${hold.remaining} ms` : '';
        const allowed = () => !target || target.noop || other() || dropPeer.current.acceptDrop?.(id, treeDrop(target)) !== false;
        const show = () => {
            if (!cursor || !ghost || !scene || !carry)
                return;
            const accepted = allowed();
            const whole = !!target && !!wholeOf(), grid = gridOf();
            const bounds = dropRoot.getBoundingClientRect();
            const boxes = zone?.marker ? [{ id: 'carry:0', label: name, moving: true, depth: 0, rect: zone.marker.rect }] : zone || !dropRoot.isConnected ? [] : whole ? [{ id: 'carry:0', label: name, moving: true, depth: 0,
                    rect: { left: bounds.left + 8, right: bounds.right - 8, top: bounds.top + 2, bottom: bounds.top + 4 } }] : grid ? [] : treeInsertion(scene, carry, accepted ? target : null);
            ghost.render(zone?.marker?.host ?? dropRoot, boxes);
            const port = grid?.scroller(), result = grid && port && gridSlot && target && dropRoot.isConnected ? grid.preview(id, gridSlot) : [];
            if (result.length) {
                (wall ??= createDragGhost({ stationary: true })).render(port!, result);
                shade(null);
            }
            else {
                wall?.clear();
                shade(null);
            }
            cursor.element.dataset.valid = String(zone ? !zone.noop : accepted && !!target && !target.noop);
            const cloneHere = !zone && accepted && clones();
            const action = zone ? zone.noop ? "Current position" : `${zoneVerb(zone) === "copy" ? "Copy" : "Move"} to ${zone.label}` : accepted ? `${cloneHere ? "Clone · " : ""}${describe(target)}` : "Choose another position";
            cursor.setBadge(cloneHere ? "Clone" : "");
            const text = holdAction() ? `${holdAction()} · ${action}` : action;
            const placement = zone ? zone.noop ? "Current position" : `Release to ${zoneVerb(zone)} to ${zone.label}`
                : !accepted ? "Choose another position" : target?.noop ? "Current position" : target ? `${keyboard ? "Space to place" : "Release to place"} · ${action}` : readHere ? readDropHint() : "Drag over the list";
            const anchor = keyboard ? boxes.find(b => b.moving)?.rect : null;
            cursor.show(anchor ? anchor.left + 28 : x, anchor ? anchor.top + 20 : y, placement, touch, holdLabel(), accepted && target && !zone && !whole ? {
                kind: target.parentId ? 'subtask' : depthLimit() <= 1 ? 'line' : 'main', index: target.index + 1, count: target.count,
                parent: target.parentId ? target.parentLabel ?? 'task' : undefined,
                destination: [destinationName(), grid || scene.lanes.length > 1 ? target.label : ''].filter(Boolean).join(' · '),
                action: target.noop ? 'Current position' : cloneHere ? (depthLimit() <= 1 ? 'Release to clone it here' : 'Release to clone here as a') : depthLimit() <= 1 ? (keyboard ? 'Press Space to place it here' : 'Release to place it here') : keyboard ? 'Press Space to place as a' : 'Release here as a',
            } : undefined);
            if (previousText !== text) {
                previousText = text;
                setMessage(`${name}. ${text}. ${keyboard ? "Up or Down to move, Left or Right to change level, Alt plus Left or Right for another To-do, Space to drop. " : ""}Escape to cancel.`);
            }
        };
        const holdCandidate = (measured: TreeScene) => {
            const lane = measured.lanes.find(l => containsPoint(l.rect, x, y));
            if (!lane)
                return null;
            return treeSequence(measured, lane.key, id).find(candidate => {
                if (!candidate.header || !candidate.childCount)
                    return false;
                if (treeBranch(measured.rows, candidate.id).some(row => row.id === id))
                    return false;
                const h = candidate.header;
                return containsPoint({ left: h.left - 6, right: h.right + 6, top: h.top - 4, bottom: h.bottom + 4 }, x, y);
            }) ?? null;
        };
        const scheduleHold = () => {
            if (!scene || keyboard || !dropPeer.current.onSetCollapsed) {
                clearHold();
                return;
            }
            const candidate = holdCandidate(scene);
            if (!candidate) {
                clearHold();
                return;
            }
            if (hold?.id === candidate.id)
                return;
            clearHold();
            const pending = { id: candidate.id, collapsed: !!candidate.collapsed, remaining: 1000, deadline: performance.now() + 1000 };
            hold = pending;
            const peer = dropPeer, scope = dropScope;
            const tick = () => {
                holdTimer = undefined;
                if (ended || !active || hold !== pending)
                    return;
                const valid = peer === dropPeer && peers.has(peer) && peer.current.enabled && peer.current.scope === scope && peer.current.root.current === dropRoot && dropRoot.isConnected;
                const fresh = valid ? holdCandidate(measureTreeScene(dropRoot)) : null;
                if (fresh?.id !== pending.id || !!fresh.collapsed !== pending.collapsed) {
                    clearHold();
                    dirty = true;
                    return;
                }
                pending.remaining = 0;
                dirty = true;
                peer.current.onSetCollapsed?.(pending.id, !pending.collapsed);
                target = null;
            };
            holdTimer = setTimeout(tick, 1000);
        };
        const paint = () => {
            if (!sourceValid()) {
                finish(false);
                return;
            }
            if (!keyboard) {
                const hit = document.elementFromPoint?.(x, y);
                const peer = [...peers].find(p => {
                    const el = p.current.root.current, surface = el && surfaceOf(el);
                    if (el && !el.getClientRects().length && !el.closest('[data-tw-tid]')?.getClientRects().length)
                        return false;
                    return el && surface && p.current.enabled && !p.current.outsideOnly && (p === latest ? p.current.ownDrops !== false : p.current.tool?.id !== config.tool?.id || !detached && p.current.ownDrops !== false)
                        && containsPoint(surface.getBoundingClientRect(), x, y) && (!hit || surface.contains(hit));
                });
                if (!peer || !choose(peer)) {
                    clearHold();
                    target = null;
                    gridSlot = null;
                    inside = false;
                    mark(null);
                    aim(zoneAt());
                    readHere = !zone && readPanelAt(x, y);
                    show();
                    return;
                }
                inside = true;
                readHere = false;
                aim(null);
            }
            if (!peers.has(dropPeer) || !dropRoot.isConnected || dropPeer.current.root.current !== dropRoot || dropPeer.current.scope !== dropScope) {
                clearHold();
                target = null;
                mark(null);
                show();
                return;
            }
            const whole = wholeOf();
            if (whole) {
                clearHold();
                target = wholeTarget(whole);
                mark(null);
                show();
                return;
            }
            mark(null);
            const grid = gridOf();
            if (grid) {
                clearHold();
                if (!keyboard) {
                    gridSlot = grid.at(id, x, y, gridSlot);
                    target = gridSlot ? gridTarget(gridSlot) : null;
                }
                show();
                return;
            }
            scene = measureTreeScene(dropRoot);
            scheduleHold();
            if (!keyboard)
                target = treeTarget(scene, id, x, y, { maxDepth: depthLimit(), levels: copying() ? 1 : carry?.levels ?? 1, previous: target, footprint });
            show();
        };
        const activate = () => {
            if (ended || active)
                return;
            if (!sourceValid() || !holding && latest.current.blocked()) {
                finish(false);
                return;
            }
            active = true;
            if (!keyboard)
                releaseActivity = sourceWidget.current?.retainActivity?.();
            if (press) {
                claim();
                try {
                    globalThis.navigator?.vibrate?.(12);
                }
                catch { }
                ring?.lift();
                ring = null;
            }
            if (lazy) {
                claim();
                try {
                    handle.setPointerCapture(pointerId!);
                }
                catch { }
            }
            config.onFocus?.();
            root.classList.add("list-dragging");
            row.setAttribute("data-list-source", "true");
            handle.setAttribute("aria-pressed", "true");
            scene = measureTreeScene(root);
            carry = treeCarryFrom(scene, id);
            const source = scene.rows.find(r => r.id === id), lane = source ? scene.lanes.find(l => l.key === source.lane) : null;
            ghost = createDragGhost({ stationary: true });
            cursor = createDragCursor(row, descendants ? `${name} +${descendants}` : name, byKey("todo")?.icon);
            cursor.element.dataset.hasSubtasks = String(descendants > 0 || row.dataset.listChildren === "true");
            if (!keyboard && config.tool && config.onTransfer)
                spaceDragCleanup = registerSpaceDrag({
                    beforeTabSwitch: () => {
                        if (ended || !active || !carry || !sourceValid())
                            return false;
                        handle.removeEventListener("lostpointercapture", interrupted);
                        try {
                            if (pointerId !== undefined && handle.hasPointerCapture(pointerId))
                                handle.releasePointerCapture(pointerId);
                        }
                        catch { }
                        if (touch)
                            window.addEventListener("touchmove", blockScroll, { capture: true, passive: false });
                        clearHold();
                        target = null;
                        gridSlot = null;
                        inside = false;
                        aim(null);
                        mark(null);
                        dirty = true;
                        return true;
                    },
                    beforeSwitch: () => {
                        if (ended || !active || !carry || !sourceValid())
                            return false;
                        detached = true;
                        clearHold();
                        target = null;
                        gridSlot = null;
                        inside = false;
                        aim(null);
                        mark(null);
                        peek(null);
                        ghost?.clear();
                        wall?.clear();
                        shade(null);
                        handle.removeEventListener("lostpointercapture", interrupted);
                        try {
                            if (pointerId !== undefined && handle.hasPointerCapture(pointerId))
                                handle.releasePointerCapture(pointerId);
                        }
                        catch { }
                        if (touch)
                            window.addEventListener("touchmove", blockScroll, { capture: true, passive: false });
                        for (const heldPeer of held.values())
                            heldPeer.end();
                        held.clear();
                        dirty = true;
                        return true;
                    },
                    afterSwitch: (_space, point) => {
                        if (!ended) {
                            x = point.x;
                            y = point.y;
                            dirty = true;
                        }
                    },
                    onEnd: reason => {
                        if (reason === "cancel")
                            finish(false);
                    },
                });
            if (keyboard && source && lane) {
                const seq = treeSequence(scene, lane.key, id), at = seq.findIndex(r => r.card.top > source.card.top);
                target = treeTargetAt(scene, id, lane.key, at < 0 ? seq.length : at, source.depth, { maxDepth: depthLimit(), levels: carry?.levels ?? 1 });
            }
            paint();
            frame = requestAnimationFrame(animate);
        };
        const animate = (time: number) => {
            if (ended || !active)
                return;
            if (waitingDrop) {
                dirty = true;
                if (!waitingDrop.pane.isConnected || document.elementFromPoint(x, y)?.closest("[data-tw-tid]") !== waitingDrop.pane || time > waitingDrop.deadline) {
                    finish(false);
                    setMessage("The destination could not load. Your original row is kept.");
                    return;
                }
                paint();
                if (target || zone) {
                    const release = waitingDrop.event;
                    waitingDrop = null;
                    finish(true, release);
                    return;
                }
                cursor?.show(x, y, "Opening destination…", touch);
            }
            const grid = gridOf(), calendarPort = zone?.marker?.host.querySelector<HTMLElement>('.tc-days');
            const port = calendarPort ?? grid?.scroller() ?? dropRoot;
            const bounds = scrollport(port), elapsed = last ? time - last : 16;
            last = time;
            if (!keyboard && (inside || !!zone) && containsPoint(bounds, x, y)) {
                const dy = treeScrollDelta(y, bounds.top, bounds.bottom, elapsed);
                if (dy)
                    port.scrollTop += dy;
                if (!grid && !calendarPort) {
                    const cols = (Array.from(dropRoot.children ?? []) as HTMLElement[]).filter((c) => (c.offsetWidth ?? 0) > 0);
                    if (cols.length > 1 && dropRoot.scrollWidth > dropRoot.clientWidth + 1 && cols[0].offsetWidth > dropRoot.clientWidth * 0.6) {
                        const edge = Math.min(44, bounds.width * 0.12), dir = x > bounds.right - edge ? 1 : x < bounds.left + edge ? -1 : 0;
                        if (!dir)
                            pageAt = 0;
                        else if (!pageAt)
                            pageAt = time + 500;
                        else if (time >= pageAt) {
                            const pad = parseFloat(getComputedStyle(dropRoot).scrollPaddingLeft) || 0, at = dropRoot.scrollLeft;
                            const lefts = cols.map((c) => c.getBoundingClientRect().left - bounds.left + at - pad);
                            const now = lefts.reduce((best, l, i) => (Math.abs(l - at) < Math.abs(lefts[best] - at) ? i : best), 0);
                            dropRoot.scrollTo({ left: Math.max(0, lefts[Math.max(0, Math.min(cols.length - 1, now + dir))]), behavior: "smooth" });
                            pageAt = time + 1100;
                        }
                    }
                    else {
                        const dx = treeScrollDelta(x, bounds.left, bounds.right, elapsed);
                        if (dx)
                            dropRoot.scrollLeft += dx;
                    }
                }
            }
            if (port.scrollLeft !== seenLeft || port.scrollTop !== seenTop) {
                dirty ||= seenLeft >= 0;
                seenLeft = port.scrollLeft;
                seenTop = port.scrollTop;
            }
            if (detached && (!dropRoot.isConnected || !peers.has(dropPeer)))
                dirty = true;
            if (dirty) {
                dirty = false;
                paint();
            }
            if (hold && hold.remaining > 0) {
                const remaining = Math.max(1, Math.ceil(hold.deadline - performance.now()));
                if (remaining !== hold.remaining) {
                    hold.remaining = remaining;
                    cursor?.setHoldHint(holdLabel());
                }
            }
            if (!ended)
                frame = requestAnimationFrame(animate);
        };
        const move = (e: PointerEvent) => {
            if (e.pointerId !== pointerId || ended)
                return;
            if (press && !active) {
                if (Math.hypot(e.clientX - startX, e.clientY - startY) > 8)
                    finish(false);
                return;
            }
            e.preventDefault();
            e.stopPropagation();
            x = e.clientX;
            y = e.clientY;
            if (!touch && !keyboard && e.pointerType === "mouse")
                cloning = e.shiftKey;
            const distance = Math.hypot(x - startX, y - startY);
            if (!active && touch && distance > 8) {
                finish(false);
                return;
            }
            if (!active && !touch && distance >= 5)
                activate();
            dirty = true;
        };
        const finish = (commit: boolean, e?: PointerEvent) => {
            if (ended || (e && e.pointerId !== pointerId))
                return;
            if (commit && e) {
                move(e);
                if (active && !ended)
                    paint();
            }
            if (ended)
                return;
            if (commit && e && active && !target && !zone) {
                const pane = document.elementFromPoint(x, y)?.closest("[data-tw-tid]");
                if (pane?.querySelector(".twl") && pane !== root.closest("[data-tw-tid]")) {
                    waitingDrop = { event: e, pane, deadline: performance.now() + 20000 };
                    window.removeEventListener("pointermove", move, true);
                    return;
                }
            }
            const chosen = zone;
            aim(null);
            if (active) {
                suppressClickUntil.current = Date.now() + 400;
                lastDragEnd = performance.now();
            }
            ended = true;
            clearTimeout(timer);
            clearHold();
            ring?.cancel();
            ring = null;
            cancelAnimationFrame(frame);
            spaceDragCleanup?.();
            spaceDragCleanup = null;
            window.removeEventListener("pointermove", move, true);
            window.removeEventListener("pointerup", up, true);
            window.removeEventListener("pointercancel", interrupted, true);
            window.removeEventListener("keydown", key, true);
            window.removeEventListener("keyup", shift, true);
            window.removeEventListener("blur", blurred);
            window.removeEventListener("resize", blurred);
            document.removeEventListener("visibilitychange", hidden);
            root.removeEventListener("scroll", scrolled, true);
            handle.removeEventListener("lostpointercapture", interrupted);
            handle.removeEventListener("touchmove", blockScroll);
            window.removeEventListener("touchmove", blockScroll, true);
            window.removeEventListener("contextmenu", noMenu, true);
            root.classList.remove("list-dragging");
            row.removeAttribute("data-list-source");
            handle.removeAttribute("aria-pressed");
            peek(null);
            ghost?.clear();
            wall?.clear();
            shade(null);
            cursor?.clear();
            mark(null);
            if (activeTreeSession === session.current)
                activeTreeSession = null;
            session.current = null;
            try {
                if (pointerId !== undefined && handle.hasPointerCapture(pointerId))
                    handle.releasePointerCapture(pointerId);
            }
            catch { }
            const current = latest.current;
            const sourceReady = sourceValid();
            const destinationReady = peers.has(dropPeer) && dropPeer.current.enabled && dropPeer.current.scope === dropScope
                && dropPeer.current.root.current === dropRoot && dropRoot.isConnected;
            const canCommit = commit && active && target && allowed() && !target.noop && sourceReady && destinationReady && (!detached || other());
            const zonePeer = chosen?.peer ?? null;
            const canLeave = commit && active && !target && !!chosen && !chosen.noop && sourceReady
                && (!detached || !!zonePeer && zonePeer.current.tool?.id !== config.tool?.id)
                && (!zonePeer || (peers.has(zonePeer) && zonePeer.current.enabled && !!zonePeer.current.root.current?.isConnected));
            const resultPeer = target ? dropPeer : zonePeer, resultTool = resultPeer?.current.tool?.id;
            const reportResult = (text: string, failed = false) => {
                if (!detached && (sourceWidget.current?.visible ?? true)) {
                    setMessage(text);
                    if (failed)
                        reportTransfer({ text, dismiss: true });
                    return;
                }
                if (me() !== account || !resultPeer || !peers.has(resultPeer) || resultPeer.current.tool?.id !== resultTool)
                    return;
                const receiver = feedback.get(resultPeer);
                receiver?.message(text);
                if (failed)
                    receiver?.trouble({ text, dismiss: true });
            };
            const away = detached || !(sourceWidget.current?.visible ?? true);
            const routed = (destination: TreeDestination | null, peer: Peer | null): TreeDestination | null => destination && peer && away && peer.current.undo
                ? { ...destination, offerUndo: undo => {
                        if (peers.has(peer) && me() === account)
                            peer.current.undo?.(undo);
                    } } : destination;
            const incomplete = `Move of ${name} was not completed. Check the list for details.`;
            const failure = (error: unknown) => {
                current.tool?.refresh();
                resultPeer?.current.tool?.refresh();
                reportResult(error instanceof Error ? error.message : `Could not move ${name}. Try again.`, true);
            };
            const leave = (area: Zone): Promise<boolean> => {
                if (area.drop && !detached)
                    return area.drop();
                const destination = area.peer ? routed(destinationOf(area.peer), area.peer) : null;
                if (!destination || !current.onTransfer)
                    return Promise.resolve(false);
                return current.onTransfer(id, area.target ?? { id: "", below: false, placement: {}, parentId: null }, { ...destination, landed: area.landed, copyAt: area.copyAt });
            };
            let completion: Promise<unknown> | null = null;
            try {
                if (canCommit && target) {
                    const cloned = clones() && !detached;
                    const placement = dropPeer.current.normalizeDrop?.(treeDrop(target)) ?? treeDrop(target), where = describe(target), verb = cloned ? "Cloned" : copying() ? "Copied" : "Moved";
                    const destination = other() ? routed(destinationOf(dropPeer, true, placement), dropPeer) : null;
                    const operation = cloned && latest.current.onClone ? latest.current.onClone(id, placement)
                        : destination && current.onTransfer ? current.onTransfer(id, placement, destination)
                            : !detached && !other() ? dropPeer.current.onDrop(id, placement) : Promise.resolve(false);
                    completion = operation.then(ok => {
                        reportResult(ok ? `${verb} ${name}: ${where}.` : incomplete);
                    }).catch(failure);
                    requestAnimationFrame(() => {
                        if (!dropRoot.isConnected)
                            return;
                        const moved = Array.from(dropRoot.querySelectorAll<HTMLElement>("[data-list-row]")).find(el => el.dataset.id === id);
                        if (keyboard)
                            (moved?.matches('[data-list-drag-surface][tabindex]') ? moved : moved?.querySelector<HTMLElement>(".wt-row-main[tabindex], [data-list-drag-surface][tabindex]") ?? moved?.querySelector<HTMLElement>(".wt-grip") ?? moved?.querySelector<HTMLElement>("[data-list-grip]"))?.focus({ preventScroll: true });
                        else if (document.activeElement === handle)
                            handle.blur();
                        moved?.scrollIntoView({ block: "nearest", inline: "nearest" });
                    });
                }
                else if (canLeave && chosen) {
                    completion = leave(chosen).then(ok => {
                        reportResult(ok ? `${zoneVerb(chosen) === "copy" ? "Copied" : "Moved"} ${name} to ${chosen.label}.` : incomplete);
                    }).catch(failure);
                }
                else if (active)
                    setMessage(commit && (target?.noop || chosen?.noop) ? `${name} stayed in place.` : `Move canceled. ${name} stayed in place.`);
            }
            finally {
                try {
                    if (holding)
                        config.onEnd();
                    for (const heldPeer of held.values())
                        heldPeer.end();
                }
                finally {
                    if (completion)
                        void completion.then(releaseSourceActivity, releaseSourceActivity);
                    else
                        releaseSourceActivity();
                }
            }
        };
        const up = (e: PointerEvent) => finish(true, e);
        const interrupted = (e: PointerEvent) => finish(false, e);
        const blurred = () => finish(false);
        const hidden = () => {
            if (document.hidden)
                finish(false);
        };
        const scrolled = () => {
            if (!active) {
                finish(false);
                return;
            }
            dirty = true;
        };
        const blockScroll = (e: TouchEvent) => {
            if (!active && press) {
                const finger = e.touches[0];
                if (e.touches.length !== 1 || finger && Math.hypot(finger.clientX - startX, finger.clientY - startY) > 8)
                    finish(false);
            }
            if (active && e.cancelable)
                e.preventDefault();
        };
        const noMenu = (e: Event) => {
            if (press)
                e.preventDefault();
        };
        const shift = (e: KeyboardEvent) => {
            if (e.key !== "Shift" || touch || keyboard || ended)
                return;
            const next = e.type === "keydown";
            if (next !== cloning) {
                cloning = next;
                dirty = true;
                if (active)
                    show();
            }
        };
        const key = (e: KeyboardEvent) => {
            shift(e);
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                finish(false);
                return;
            }
            if (!keyboard)
                return;
            if ([" ", "Enter"].includes(e.key)) {
                e.preventDefault();
                e.stopPropagation();
                finish(true);
                return;
            }
            if (e.key === "Tab") {
                finish(false);
                return;
            }
            if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                return;
            e.preventDefault();
            e.stopPropagation();
            const settings = { maxDepth: depthLimit(), levels: copying() ? 1 : carry?.levels ?? 1 };
            if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
                const shown = (peer: Peer) => {
                    const el = peer.current.root.current, pop = el?.closest<HTMLElement>('[popover]');
                    try {
                        return !pop || pop.matches(':popover-open');
                    }
                    catch {
                        return true;
                    }
                };
                const available = [...peers].filter(peer => peer.current.enabled && peer.current.tool && (peer === latest || peer.current.tool.id !== config.tool?.id) && (!peer.current.blocked() || peer === latest || held.has(peer)) && shown(peer));
                const index = available.indexOf(dropPeer), next = available[index + (e.key === 'ArrowRight' ? 1 : -1)];
                if (next && choose(next)) {
                    const whole = wholeOf();
                    if (whole) {
                        target = wholeTarget(whole);
                        mark(null);
                        show();
                        return;
                    }
                    mark(null);
                    scene = measureTreeScene(dropRoot);
                    const lane = scene.lanes[0];
                    target = lane ? treeTargetAt(scene, id, lane.key, 0, 0, { ...settings, levels: copying() ? 1 : carry?.levels ?? 1 }) : null;
                    show();
                }
                return;
            }
            if (!scene || !target || wholeOf() || gridOf())
                return;
            target = treeStep(scene, id, target, e.key, settings) ?? target;
            const anchor = Array.from(dropRoot.querySelectorAll<HTMLElement>("[data-list-row]")).find(el => el.dataset.id === (target!.id || target!.parentId))
                ?? Array.from(dropRoot.querySelectorAll<HTMLElement>("[data-list-lane]")).find(el => !el.dataset.listParent && el.dataset.listLane === target!.lane);
            anchor?.scrollIntoView({ block: "nearest", inline: "nearest" });
            scene = measureTreeScene(dropRoot);
            show();
        };
        session.current = { cancel: () => finish(false), scope: config.scope, keepOnUnmount: () => detached && !ended };
        activeTreeSession = session.current;
        window.addEventListener("pointermove", move, { capture: true, passive: false });
        window.addEventListener("pointerup", up, true);
        window.addEventListener("pointercancel", interrupted, true);
        window.addEventListener("keydown", key, true);
        window.addEventListener("keyup", shift, true);
        window.addEventListener("blur", blurred);
        window.addEventListener("resize", blurred);
        document.addEventListener("visibilitychange", hidden);
        root.addEventListener("scroll", scrolled, { capture: true, passive: true });
        handle.addEventListener("lostpointercapture", interrupted);
        if (touch)
            handle.addEventListener("touchmove", blockScroll, { passive: false });
        window.addEventListener("contextmenu", noMenu, true);
        if (keyboard)
            activate();
        else if (press) {
            timer = setTimeout(activate, LONG_PRESS_MS);
            ring = holdRing(handle, LONG_PRESS_MS);
        }
        else if (lazy) { }
        else {
            try {
                handle.setPointerCapture(pointerId!);
            }
            catch {
                finish(false);
                return;
            }
            if (touch) {
                timer = setTimeout(activate, 200);
                ring = holdRing(handle, 200);
            }
        }
    }, []);
    return { session, cancel, message,
        destinations: (kind?: string) => {
            const seen = new Set<string>();
            return [...peers].filter(peer => peer !== latest && peer.current.tool?.id !== latest.current.tool?.id && peer.current.enabled && !peer.current.blocked()
                && (!kind || (peer.current.tool?.kind ?? "todo") === kind))
                .map(peer => destinationOf(peer)).filter((value): value is TreeDestination => !!value && !seen.has(value.id) && !!seen.add(value.id));
        }, consumeClick: () => Date.now() < suppressClickUntil.current,
        grab: (e: ReactPointerEvent<HTMLElement>, id: string) => start(e.currentTarget, id, e),
        press: (e: ReactPointerEvent<HTMLElement>, id: string) => {
            if (e.pointerType !== "touch" || e.defaultPrevented)
                return;
            if ((e.target as Element | null)?.closest?.("button,a,select,textarea,input,summary,[role=button],[contenteditable=true],[data-no-drag],.wt-box"))
                return;
            start(e.currentTarget, id, e, true);
        },
        drag: (e: ReactPointerEvent<HTMLElement>, id: string) => {
            if (e.defaultPrevented)
                return;
            if ((e.target as Element | null)?.closest?.("button,a,select,textarea,input,summary,[role=button],[contenteditable=true],[data-no-drag],.wt-box"))
                return;
            if (e.pointerType === "touch")
                start(e.currentTarget, id, e, true);
            else if (e.button === 0)
                start(e.currentTarget, id, e, false, true);
        },
        pull: (e: ReactPointerEvent<HTMLElement>, id: string) => {
            if (e.defaultPrevented)
                return;
            const control = (e.target as Element | null)?.closest?.("button,a,select,textarea,input,summary,[role=button],[contenteditable=true],[data-no-drag]");
            if (control && control !== e.currentTarget)
                return;
            if (e.pointerType === "touch")
                start(e.currentTarget, id, e, true);
            else if (e.button === 0)
                start(e.currentTarget, id, e, false, true);
        },
        keyGrab: (e: ReactKeyboardEvent<HTMLElement>, id: string) => {
            if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                start(e.currentTarget, id);
            }
        }, };
}

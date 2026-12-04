import type { DragFootprint, DragGhostBox, DragRect } from "./drag-preview.ts";
export type TreePlacement = {
    section?: string;
    day?: string;
    slot?: string;
};
export type TreeDrop = {
    id: string;
    below: boolean;
    placement: TreePlacement;
    parentId: string | null;
};
export const stepLaneKey = (id: string) => `steps:${id}`;
export const placementKey = (p: TreePlacement) => JSON.stringify([p.section ?? '', p.day ?? '', p.slot ?? '']);
export const containsPoint = (r: DragRect, x: number, y: number) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
export type TreeRow = {
    id: string;
    parentId: string | null;
    depth: number;
    lane: string;
    label: string;
    done?: boolean;
    card: DragRect;
    block: DragRect;
    visible: boolean;
    inset?: number;
    header?: DragRect;
    headInset?: number;
    childCount?: number;
    childDone?: number;
    collapsed?: boolean;
};
export type TreeLane = {
    key: string;
    label: string;
    placement: TreePlacement;
    rect: DragRect;
    grip: number;
    step: number;
    gap: number;
    content?: DragRect;
    end?: DragRect;
    hint?: DragRect;
};
export type TreeScene = {
    bounds: DragRect;
    rows: TreeRow[];
    lanes: TreeLane[];
    headerHeight: number;
    headInset: number;
};
export type TreeCarry = {
    id: string;
    depth: number;
    levels: number;
    height: number;
    rightInset: number;
    rows: {
        label: string;
        done?: boolean;
        depth: number;
        top: number;
        height: number;
        inset?: number;
        header?: {
            top: number;
            height: number;
            label: string;
            inset?: number;
        };
    }[];
};
export type TreeTarget = {
    lane: string;
    label: string;
    placement: TreePlacement;
    slot: number;
    depth: number;
    parentId: string | null;
    parentLabel?: string;
    parentHadChildren: boolean;
    index: number;
    count: number;
    id: string;
    below: boolean;
    noop: boolean;
    subtaskId?: string;
};
export type TreeTargetOptions = {
    maxDepth: number;
    levels: number;
    previous?: TreeTarget | null;
    footprint?: DragFootprint;
};
const isAncestor = (rows: readonly TreeRow[], ancestor: string, id: string) => {
    for (let at = rows.find(row => row.id === id); at?.parentId; at = rows.find(row => row.id === at!.parentId))
        if (at.parentId === ancestor)
            return true;
    return false;
};
export const treeBranch = (rows: readonly TreeRow[], id: string) => rows.filter(row => row.id === id || isAncestor(rows, id, row.id));
export const treeSequence = (scene: TreeScene, lane: string, sourceId: string) => {
    const carried = new Set(treeBranch(scene.rows, sourceId).map(row => row.id));
    return scene.rows.filter(row => row.lane === lane && row.visible && !carried.has(row.id));
};
export const treeLaneAt = (scene: TreeScene, x: number, y: number) => [...scene.lanes].reverse().find(lane => containsPoint(lane.rect, x, y)) ?? null;
export function treeTargetAt(scene: TreeScene, sourceId: string, laneKey: string, slot: number, preferredDepth: number, options: TreeTargetOptions, forcedParent: TreeRow | null = null): TreeTarget | null {
    const lane = scene.lanes.find(l => l.key === laneKey);
    if (!lane)
        return null;
    const source = scene.rows.find(row => row.id === sourceId) ?? null;
    const carried = new Set(treeBranch(scene.rows, sourceId).map(row => row.id));
    const allowedMax = options.maxDepth - Math.max(1, options.levels);
    if (allowedMax < 0)
        return null;
    const seq = treeSequence(scene, laneKey, sourceId);
    let k = Math.max(0, Math.min(seq.length, slot));
    while (k < seq.length && seq[k].depth > allowedMax)
        k++;
    const prev = seq[k - 1] ?? null, next = seq[k] ?? null;
    let min = next ? next.depth : 0, max = prev ? prev.depth + 1 : 0;
    if (forcedParent && !carried.has(forcedParent.id)) {
        min = Math.max(min, forcedParent.depth + 1);
        max = forcedParent.depth + 1;
    }
    max = Math.min(max, allowedMax);
    if (max < min)
        return null;
    const depth = Math.max(min, Math.min(max, preferredDepth));
    const parent = depth ? forcedParent ?? [...seq.slice(0, k)].reverse().find(row => row.depth === depth - 1) ?? null : null;
    if (depth && !parent)
        return null;
    const parentId = parent?.id ?? null;
    const siblings = scene.rows.filter(row => row.lane === laneKey && row.parentId === parentId && !carried.has(row.id));
    let index = 0;
    if (next && next.parentId === parentId)
        index = siblings.indexOf(next);
    else if (parent && parent.collapsed)
        index = siblings.length;
    else if (prev && prev.id !== parentId) {
        const holder = siblings.find(row => row.id === prev.id || isAncestor(scene.rows, row.id, prev.id));
        index = holder ? siblings.indexOf(holder) + 1 : siblings.length;
    }
    const originalIndex = source ? scene.rows.filter(row => row.lane === source.lane && row.parentId === source.parentId).findIndex(row => row.id === sourceId) : -1;
    const noop = !!source && source.lane === laneKey && source.parentId === parentId && index === originalIndex;
    const anchor = siblings[index] ?? null, before = siblings[index - 1] ?? null;
    return { lane: laneKey, label: lane.label, placement: depth ? {} : lane.placement, slot: k, depth, parentId, parentLabel: parent?.label,
        parentHadChildren: !!parent && siblings.length > 0, index, count: siblings.length + 1,
        id: anchor?.id ?? before?.id ?? '', below: !anchor && !!before, noop };
}
export const TREE_ZONE_MARGIN = 3;
export const TREE_BAND = .5;
export function treeTarget(scene: TreeScene, sourceId: string, x: number, y: number, options: TreeTargetOptions): TreeTarget | null {
    if (![x, y].every(Number.isFinite) || !containsPoint(scene.bounds, x, y))
        return null;
    const lane = treeLaneAt(scene, x, y);
    if (!lane)
        return null;
    const seq = treeSequence(scene, lane.key, sourceId);
    if (lane.end && containsPoint(lane.end, x, y))
        return treeTargetAt(scene, sourceId, lane.key, seq.length, 0, options);
    const source = scene.rows.find(row => row.id === sourceId) ?? null;
    const resting = source && source.lane === lane.key ? (() => { const at = seq.findIndex(row => row.card.top > source.card.top); return at < 0 ? seq.length : at; })() : null;
    const resolve = (probe: number, px: number): TreeTarget | null => {
        const header = seq.find(row => row.header && containsPoint(row.header, px, probe)) ?? null;
        if (header) {
            const forced = treeTargetAt(scene, sourceId, lane.key, seq.indexOf(header) + 1, header.depth + 1, options, header);
            if (forced)
                return forced;
        }
        const firstChild = seq.find((row, index) => row.parentId && seq[index - 1]?.id === row.parentId &&
            !seq[index - 1].collapsed && px >= row.card.left && probe >= seq[index - 1].card.bottom && probe <= row.card.top + Math.min(10, (row.card.bottom - row.card.top) / 4));
        if (firstChild) {
            const parent = seq.find(row => row.id === firstChild.parentId)!;
            const first = treeTargetAt(scene, sourceId, lane.key, seq.indexOf(firstChild), firstChild.depth, options, parent);
            if (first)
                return first;
        }
        const hovered = seq.find(row => probe >= row.card.top && probe <= row.card.bottom) ?? null;
        let slot: number, preferred = 0, subtaskId: string | undefined;
        if (hovered) {
            const at = seq.indexOf(hovered), mid = (hovered.card.top + hovered.card.bottom) / 2, half = (hovered.card.bottom - hovered.card.top) / 2;
            if (!hovered.childCount && hovered.depth + options.levels < options.maxDepth && containsPoint(hovered.card, px, probe))
                subtaskId = hovered.id;
            if (subtaskId && px >= (hovered.card.left + hovered.card.right) / 2) {
                const nested = treeTargetAt(scene, sourceId, lane.key, at + 1, hovered.depth + 1, options, hovered);
                if (nested)
                    return { ...nested, subtaskId };
            }
            const edge = options.footprint && resting !== null ? (at < resting ? probe - Math.min(options.footprint.above, half) : probe + Math.min(options.footprint.below, half)) : probe;
            slot = at;
            preferred = hovered.depth;
            if (edge >= mid) {
                slot++;
                while (slot < seq.length && seq[slot].depth > hovered.depth)
                    slot++;
            }
        }
        else {
            slot = seq.findIndex(row => row.card.top > probe);
            if (slot < 0)
                slot = seq.length;
            const prev = seq[slot - 1] ?? null, next = seq[slot] ?? null;
            const home = !!source && source.lane === lane.key && probe >= source.block.top - lane.gap && probe <= source.block.bottom + lane.gap;
            if (home)
                preferred = source.depth;
            else if (prev && next && probe - prev.card.bottom <= (prev.card.bottom - prev.card.top) * TREE_BAND)
                preferred = Math.min(prev.depth, next.depth);
        }
        const resolved = treeTargetAt(scene, sourceId, lane.key, slot, preferred, options);
        return resolved ? { ...resolved, subtaskId } : null;
    };
    const fresh = resolve(y, x), previous = options.previous ?? null;
    const target = fresh;
    if (!target || !previous || previous.lane !== lane.key)
        return target;
    const same = (candidate: TreeTarget | null) => !!candidate && candidate.slot === previous.slot && candidate.depth === previous.depth && candidate.parentId === previous.parentId;
    if (same(target))
        return target;
    const m = TREE_ZONE_MARGIN;
    return same(resolve(y - m, x)) || same(resolve(y + m, x)) || same(resolve(y, x - m)) || same(resolve(y, x + m)) ? { ...previous, subtaskId: target.subtaskId } : target;
}
export const treeDrop = (target: TreeTarget): TreeDrop => ({ id: target.id, below: target.below, placement: target.placement, parentId: target.parentId });
const headerLabel = (done: number, count: number) => `Subtasks ${done}/${count}`;
export function treeProject(scene: TreeScene, carry: TreeCarry, target: TreeTarget | null): DragGhostBox[] {
    const live = !!target && !target.noop;
    const boxes: DragGhostBox[] = [];
    for (const row of scene.rows) {
        if (!row.visible)
            continue;
        const receiving = live && target.parentId === row.id;
        boxes.push({ id: row.id, label: row.label, done: row.done, receiving, inset: row.inset, depth: row.depth, rect: { ...row.card } });
        if (row.header && (row.childCount ?? 0) > 0)
            boxes.push({ id: `head:${row.id}`, head: true, label: headerLabel(row.childDone ?? 0, row.childCount!), inset: row.headInset, rect: { ...row.header } });
    }
    const subtask = target?.subtaskId ? scene.rows.find(row => row.id === target.subtaskId) : null;
    if (subtask)
        boxes.push({ id: `subtask:${subtask.id}`, zone: true, active: target?.parentId === subtask.id,
            label: 'Drop here to create subtask', rect: { ...subtask.card, left: (subtask.card.left + subtask.card.right) / 2 } });
    if (live) {
        const lane = scene.lanes.find(l => l.key === target.lane);
        if (!lane)
            return boxes;
        const seq = treeSequence(scene, target.lane, carry.id);
        const prev = seq[target.slot - 1] ?? null, next = seq[target.slot] ?? null;
        const parent = target.parentId ? scene.rows.find(row => row.id === target.parentId) ?? null : null;
        const siblings = scene.rows.filter(row => row.lane === target.lane && row.parentId === target.parentId && row.visible);
        const gap = parent && siblings.length > 1 ? Math.max(0, Math.min(20, siblings[1].card.top - siblings[0].block.bottom)) : lane.gap;
        let top: number, slot: DragRect | null = null;
        if (next && next.parentId === target.parentId)
            top = next.card.top - gap / 2;
        else if (parent?.collapsed && parent.header)
            top = Math.max(parent.card.bottom, parent.header.bottom) + gap / 2;
        else if (prev)
            top = prev.block.bottom + gap / 2;
        else if (next)
            top = next.card.top - gap / 2;
        else {
            const empty = lane.hint ?? lane.content ?? lane.rect;
            top = Math.max(empty.top, scene.bounds.top) + 2;
            slot = { left: empty.left, right: empty.right, top, bottom: Math.max(top + 32, Math.min(top + 40, Math.min(empty.bottom, scene.bounds.bottom) - 2)) };
        }
        const peer = seq.find(row => row.parentId === target.parentId);
        const anchor = peer ?? parent ?? seq.find(row => !row.parentId);
        const left = anchor ? anchor.card.left + (target.depth - anchor.depth) * lane.step : lane.grip + target.depth * lane.step - 8;
        const right = anchor?.card.right ?? lane.rect.right - carry.rightInset;
        boxes.push({ id: 'carry:0', label: carry.rows[0]?.label ?? 'Task', moving: true, depth: target.depth,
            ...slot ? { slot: true, rect: lane.hint ? slot : { ...slot, left, right } } : { rect: { left, right, top: top - 1, bottom: top + 2 } } });
    }
    return boxes;
}
export function treeStep(scene: TreeScene, sourceId: string, current: TreeTarget, key: string, options: TreeTargetOptions): TreeTarget | null {
    const seq = treeSequence(scene, current.lane, sourceId);
    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'Home' || key === 'End') {
        const slot = key === 'Home' ? 0 : key === 'End' ? seq.length : current.slot + (key === 'ArrowUp' ? -1 : 1);
        if (slot < 0 || slot > seq.length)
            return current;
        return treeTargetAt(scene, sourceId, current.lane, slot, 0, options) ?? current;
    }
    const direction = key === 'ArrowRight' ? 1 : -1;
    const stepped = treeTargetAt(scene, sourceId, current.lane, current.slot, current.depth + direction, options);
    if (stepped && stepped.depth !== current.depth)
        return stepped;
    const lanes = scene.lanes, at = lanes.findIndex(l => l.key === current.lane), lane = lanes[at + direction];
    return lane ? treeTargetAt(scene, sourceId, lane.key, 0, 0, options) ?? current : current;
}
export function treeScrollDelta(value: number, start: number, end: number, elapsed: number): number {
    if (![value, start, end, elapsed].every(Number.isFinite) || end <= start || value < start || value > end || elapsed <= 0)
        return 0;
    const edge = Math.min(64, (end - start) / 4);
    const distance = Math.min(value - start, end - value);
    if (distance >= edge)
        return 0;
    return (value < (start + end) / 2 ? -1 : 1) * Math.pow(1 - distance / edge, 2) * 780 * Math.min(elapsed, 32) / 1000;
}

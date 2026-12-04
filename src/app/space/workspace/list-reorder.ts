import { dragInsertionIndex, type DragFootprint, type DragRect } from "./drag-preview.ts";
export type ListDropTarget = {
    id: string;
    below: boolean;
};
export type ListDragRect = DragRect;
export type ListDragRow = {
    id: string;
    group: string;
    rect: ListDragRect;
};
const validRect = (rect: ListDragRect) => [rect.left, rect.right, rect.top, rect.bottom].every(Number.isFinite)
    && rect.right > rect.left && rect.bottom > rect.top;
const inside = (rect: ListDragRect, x: number, y: number) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
export function listDropTarget(rows: readonly ListDragRow[], sourceId: string, x: number, y: number, bounds: ListDragRect, preview?: {
    previous: ListDropTarget | null;
    footprint: DragFootprint;
}): ListDropTarget | null {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !validRect(bounds) || !inside(bounds, x, y))
        return null;
    const source = rows.find(row => row.id === sourceId);
    if (!source || !validRect(source.rect) || x < source.rect.left || x > source.rect.right)
        return null;
    const column = rows.filter(row => validRect(row.rect)
        && Math.min(row.rect.right, source.rect.right) > Math.max(row.rect.left, source.rect.left));
    const sourceIndex = column.findIndex(row => row.id === sourceId);
    if (sourceIndex < 0)
        return null;
    if (column.some(row => row.group !== source.group && inside(row.rect, x, y)))
        return null;
    let first = sourceIndex, last = sourceIndex;
    while (first > 0 && column[first - 1].group === source.group)
        first--;
    while (last + 1 < column.length && column[last + 1].group === source.group)
        last++;
    if (first === last)
        return null;
    const top = first === 0 ? bounds.top : (column[first - 1].rect.bottom + column[first].rect.top) / 2;
    const bottom = last === column.length - 1 ? bounds.bottom : (column[last].rect.bottom + column[last + 1].rect.top) / 2;
    if (y < top || y > bottom)
        return null;
    const group = column.slice(first, last + 1);
    let slot = group.findIndex(row => y <= (row.rect.top + row.rect.bottom) / 2);
    if (slot < 0)
        slot = group.length;
    const from = sourceIndex - first;
    const peers = group.filter(row => row.id !== sourceId);
    const anchor = preview?.previous ? peers.findIndex(row => row.id === preview.previous?.id) : -1;
    const destination = preview ? dragInsertionIndex(peers.map(row => row.rect), y, from, anchor < 0 ? null : anchor + Number(preview.previous?.below), preview.footprint) : slot > from ? slot - 1 : slot;
    if (destination === from)
        return null;
    const next = peers[destination];
    return next ? { id: next.id, below: false } : { id: peers[peers.length - 1].id, below: true };
}
export function listDragScroll(y: number, bounds: ListDragRect, elapsedMs: number): number {
    if (!Number.isFinite(y) || !Number.isFinite(elapsedMs) || elapsedMs <= 0 || !validRect(bounds) || y < bounds.top || y > bounds.bottom)
        return 0;
    const height = bounds.bottom - bounds.top;
    const edge = Math.min(36, height / 4);
    const distanceTop = y - bounds.top, distanceBottom = bounds.bottom - y;
    const direction = distanceTop < edge ? -1 : distanceBottom < edge ? 1 : 0;
    if (!direction)
        return 0;
    const distance = direction < 0 ? distanceTop : distanceBottom;
    const strength = 1 - distance / edge;
    const speed = Math.min(600, height * 3);
    return direction * strength * strength * speed * Math.min(elapsedMs, 50) / 1000;
}

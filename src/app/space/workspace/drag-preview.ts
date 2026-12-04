import { placeChip } from "./chip.ts";
import { scrollport } from "./compose-foot.ts";
export type DragRect = {
    left: number;
    right: number;
    top: number;
    bottom: number;
};
export type DragFootprint = {
    above: number;
    below: number;
};
export type DragPreviewItem = {
    id: string;
    label: string;
    rect: DragRect;
    detail?: string;
    done?: boolean;
    inset?: number;
};
export type DragCursorPlacement = {
    kind: 'main' | 'subtask' | 'line';
    index: number;
    count: number;
    action: string;
    parent?: string;
    destination?: string;
};
export type DragGhostBox = {
    id?: string;
    rect: DragRect;
    label: string;
    detail?: string;
    moving?: boolean;
    receiving?: boolean;
    head?: boolean;
    done?: boolean;
    position?: number;
    zone?: boolean;
    active?: boolean;
    slot?: boolean;
    inset?: number;
    depth?: number;
    card?: boolean;
    tint?: string;
};
export const DRAG_SWAP_MARGIN = .18;
const rectKey = (r: DragRect) => `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`;
function inheritDragTheme(element: HTMLElement, root: HTMLElement) {
    const styles = getComputedStyle(root);
    for (let i = 0; i < styles.length; i++) {
        const key = styles[i];
        if (key.startsWith('--ws-'))
            element.style.setProperty(key, styles.getPropertyValue(key));
    }
    element.style.fontFamily = styles.fontFamily;
}
function raise(element: HTMLElement) {
    try {
        if (typeof element.showPopover !== 'function' || element.matches(':popover-open') || !document.querySelector(':popover-open'))
            return;
        element.popover = 'manual';
        element.showPopover();
    }
    catch { }
}
export function createDragCursor(root: HTMLElement, label: string, icon?: string) {
    const element = document.createElement('div');
    element.className = 'tw-dragchip drag-ghost-chip';
    element.setAttribute('aria-hidden', 'true');
    element.inert = true;
    inheritDragTheme(element, root);
    let glyph: SVGElement | null = null;
    if (icon) {
        glyph = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        glyph.setAttribute('viewBox', '0 0 24 24');
        glyph.setAttribute('fill', 'none');
        glyph.setAttribute('stroke', 'currentColor');
        glyph.setAttribute('stroke-width', '1.7');
        glyph.setAttribute('stroke-linecap', 'round');
        glyph.setAttribute('stroke-linejoin', 'round');
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', icon);
        glyph.append(path);
    }
    glyph?.setAttribute('class', 'tw-dragchip-ic');
    const text = document.createElement('span');
    text.className = 'tw-dragchip-txt';
    const heading = document.createElement('span');
    heading.className = 'drag-ghost-heading';
    const title = document.createElement('b');
    title.className = 'drag-ghost-title';
    title.textContent = label;
    const caption = document.createElement('small');
    const placement = document.createElement('span');
    placement.className = 'drag-ghost-placement';
    placement.hidden = true;
    const kind = document.createElement('span');
    kind.className = 'drag-ghost-kind';
    const position = document.createElement('span');
    position.className = 'drag-ghost-position';
    position.hidden = true;
    const positionLabel = document.createElement('span');
    positionLabel.textContent = 'Position';
    const positionValue = document.createElement('b');
    position.append(positionLabel, positionValue);
    const badge = document.createElement('span');
    badge.className = 'drag-ghost-badge';
    badge.hidden = true;
    heading.append(title, badge, position);
    const context = document.createElement('small');
    context.className = 'drag-ghost-context';
    context.hidden = true;
    const contextLabel = document.createElement('span'), contextValue = document.createElement('b');
    context.append(contextLabel, contextValue);
    const action = document.createElement('small');
    action.className = 'drag-ghost-action';
    const instruction = document.createElement('span');
    instruction.className = 'drag-ghost-instruction';
    action.append(instruction, kind);
    placement.append(context, action);
    const hold = document.createElement('small');
    hold.className = 'drag-ghost-hold';
    hold.hidden = true;
    text.append(heading, caption, placement, hold);
    element.append(...(glyph ? [glyph] : []), text);
    let placementKey = '';
    const setPlacement = (info?: DragCursorPlacement) => {
        const key = JSON.stringify(info ?? null);
        if (key === placementKey)
            return;
        placementKey = key;
        placement.hidden = !info;
        position.hidden = !info;
        caption.hidden = !!info;
        if (info)
            element.dataset.placement = info.kind;
        else
            delete element.dataset.placement;
        if (!info)
            return;
        kind.textContent = info.kind === 'subtask' ? 'subtask' : 'main task';
        kind.hidden = info.kind === 'line';
        positionValue.textContent = `${info.index} of ${info.count}`;
        position.style.setProperty('--drag-position-progress', `${Math.max(0, Math.min(1, info.index / Math.max(1, info.count))) * 100}%`);
        context.hidden = !info.parent && !info.destination;
        contextLabel.textContent = info.parent ? 'Under' : 'In';
        contextValue.textContent = [info.parent, info.destination].filter(Boolean).join(' · ');
        instruction.textContent = info.action + ' ';
    };
    const setHoldHint = (hint: string) => {
        if (hold.textContent !== hint)
            hold.textContent = hint;
        hold.hidden = !hint;
    };
    const setBadge = (label: string) => {
        if (badge.textContent !== label)
            badge.textContent = label;
        badge.hidden = !label;
        if (label)
            element.dataset.badge = '';
        else
            delete element.dataset.badge;
    };
    return {
        element, setHoldHint, setBadge,
        show(x: number, y: number, hint: string, touch = false, holdHint = '', info?: DragCursorPlacement) {
            if (caption.textContent !== hint)
                caption.textContent = hint;
            setPlacement(info);
            setHoldHint(holdHint);
            if (!element.isConnected) {
                document.body.append(element);
                raise(element);
            }
            placeChip(element, x, touch ? y - element.offsetHeight - 46 : y);
        },
        clear() { element.remove(); },
    };
}
export function dragInsertionIndex(peers: readonly DragRect[], y: number, resting: number | null, previous?: number | null, footprint?: DragFootprint): number {
    const probe = (index: number) => {
        if (!footprint || resting === null)
            return y;
        const half = (peers[index].bottom - peers[index].top) / 2;
        return index < resting ? y - Math.min(footprint.above, half) : y + Math.min(footprint.below, half);
    };
    const resolve = (shift: number) => {
        const at = peers.findIndex((rect, index) => probe(index) + shift < (rect.top + rect.bottom) / 2);
        return at < 0 ? peers.length : at;
    };
    let index = resolve(0);
    const settled = previous ?? (footprint ? resting : null);
    if (settled !== null && settled !== undefined && index !== settled) {
        const anchor = peers[Math.min(peers.length - 1, Math.max(0, index > settled ? settled : settled - 1))];
        const margin = Math.max(2, (anchor ? anchor.bottom - anchor.top : 40) * DRAG_SWAP_MARGIN);
        if (resolve(index > settled ? -margin : margin) === settled)
            index = settled;
    }
    return index;
}
export function projectDragOrder(items: readonly DragPreviewItem[], source: DragPreviewItem, index: number, empty: DragRect): DragGhostBox[] {
    const ordered = items.filter(item => item.id !== source.id);
    ordered.splice(Math.max(0, Math.min(index, ordered.length)), 0, source);
    const gaps = items.slice(1).map((item, i) => Math.max(0, item.rect.top - items[i].rect.bottom));
    let top = items[0]?.rect.top ?? empty.top;
    const left = items[0]?.rect.left ?? empty.left, right = items[0]?.rect.right ?? empty.right;
    return ordered.map((item, i) => {
        const height = item.rect.bottom - item.rect.top;
        const box: DragGhostBox = { id: item.id, rect: { left, right, top, bottom: top + height }, label: item.label, detail: item.detail, done: item.done, inset: item.inset, position: i + 1, moving: item.id === source.id };
        top += height + (gaps[i] ?? gaps[gaps.length - 1] ?? 2);
        return box;
    });
}
export function dragStaticBoxes(items: readonly DragPreviewItem[]): DragGhostBox[] {
    return items.map(item => ({ id: item.id, rect: item.rect, label: item.label, detail: item.detail, done: item.done, inset: item.inset }));
}
const stationaryGhosts = new Set<HTMLElement>();
export function createDragGhost({ stationary = false }: {
    stationary?: boolean;
} = {}) {
    const layer = document.createElement('div');
    layer.className = stationary ? 'drag-ghost drag-ghost-stationary' : 'drag-ghost';
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    const content = document.createElement('div');
    content.className = 'drag-ghost-content';
    layer.append(content);
    let host: HTMLElement | null = null, painted = '';
    const clear = () => {
        layer.remove();
        if (stationary && stationaryGhosts.delete(layer) && !stationaryGhosts.size)
            document.body.removeAttribute('data-stationary-ghost');
        content.replaceChildren();
        host = null;
        painted = '';
    };
    const render = (next: HTMLElement, boxes: readonly DragGhostBox[]) => {
        if (!boxes.length) {
            clear();
            return;
        }
        const bounds = scrollport(next);
        const scrollTop = next.scrollTop || 0, scrollLeft = next.scrollLeft || 0;
        if (next !== host) {
            inheritDragTheme(layer, next);
            host = next;
            painted = '';
        }
        Object.assign(layer.style, { left: `${bounds.left}px`, top: `${bounds.top}px`, width: `${bounds.right - bounds.left}px`, height: `${bounds.bottom - bounds.top}px` });
        content.style.transform = `translate(${-scrollLeft}px,${-scrollTop}px)`;
        if (!layer.isConnected) {
            document.body.append(layer);
            raise(layer);
            if (stationary) {
                stationaryGhosts.add(layer);
                if (stationaryGhosts.size === 1)
                    document.body.setAttribute("data-stationary-ghost", "");
            }
        }
        const placed = boxes.map(box => ({ ...box, rect: { left: box.rect.left - bounds.left + scrollLeft, right: box.rect.right - bounds.left + scrollLeft, top: box.rect.top - bounds.top + scrollTop, bottom: box.rect.bottom - bounds.top + scrollTop } }));
        const signature = placed.map(box => `${box.id ?? ''}|${box.label}|${box.detail ?? ''}|${rectKey(box.rect)}|${box.moving ? 'm' : ''}${box.receiving ? 'r' : ''}${box.head ? 'h' : ''}${box.done ? 'd' : ''}${box.zone ? 'z' : ''}${box.active ? 'a' : ''}${box.slot ? 's' : ''}${box.position ?? ''}|${box.inset ?? ''}|${box.depth ?? ''}|${box.card ? 'c' : ''}${box.tint ?? ''}`).join('\n');
        if (signature === painted)
            return;
        painted = signature;
        content.replaceChildren();
        for (const box of placed) {
            if (box.rect.right <= box.rect.left || box.rect.bottom <= box.rect.top)
                continue;
            const el = document.createElement('div');
            el.className = box.zone ? 'drag-ghost-zone' : box.head ? 'drag-ghost-head' : 'drag-ghost-row';
            if (box.moving)
                el.dataset.moving = 'true';
            if (box.receiving)
                el.dataset.receiving = 'true';
            if (box.done)
                el.dataset.done = 'true';
            if (box.active)
                el.dataset.active = 'true';
            if (box.slot)
                el.dataset.slot = 'true';
            if (box.position !== undefined)
                el.dataset.position = String(box.position);
            if (box.depth !== undefined)
                el.dataset.depth = String(box.depth);
            if (box.card)
                el.dataset.card = 'true';
            if (box.tint) {
                el.dataset.tint = '';
                el.style.setProperty('--drag-tint', box.tint);
            }
            Object.assign(el.style, { left: `${box.rect.left}px`, top: `${box.rect.top}px`, width: `${box.rect.right - box.rect.left}px`, height: `${box.rect.bottom - box.rect.top}px` });
            if (box.inset !== undefined)
                el.style.paddingLeft = `${box.inset}px`;
            const title = document.createElement('b');
            title.textContent = box.label;
            el.append(title);
            if (box.detail) {
                const detail = document.createElement('small');
                detail.textContent = box.detail;
                el.append(detail);
            }
            content.append(el);
        }
    };
    return { layer, render, clear, get host() { return host; } };
}

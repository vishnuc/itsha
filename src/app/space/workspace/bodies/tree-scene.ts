import type { DragRect, DragGhostBox } from "../drag-preview.ts";
import type { TreeCarry, TreeLane, TreeRow, TreeScene } from "../tree-drag.ts";
import { treeProject, type TreeTarget } from "../tree-drag.ts";
const rect = (el: Element): DragRect => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; };
const overlaps = (a: DragRect, b: DragRect) => Math.min(a.right, b.right) > Math.max(a.left, b.left);
const ROOT_LANE = '__root';
export function treeInsertion(scene: TreeScene, carry: TreeCarry, target: TreeTarget | null): DragGhostBox[] {
    if (!target)
        return [];
    return treeProject(scene, carry, { ...target, noop: false }).filter(box => box.moving).map(box => ({
        ...box, slot: false, rect: { ...box.rect, bottom: box.rect.top + 2 },
    }));
}
export function measureTreeScene(root: HTMLElement): TreeScene {
    const bounds = rect(root), board = root.classList.contains('wt-board');
    const belongs = (el: HTMLElement) => !root.hasAttribute('data-list-drag-root') || el.closest('[data-list-drag-root]') === root;
    const laneElements = Array.from(root.querySelectorAll<HTMLElement>('[data-list-lane]')).filter(el => !el.dataset.listParent && belongs(el));
    if (root.dataset.listLane !== undefined)
        laneElements.unshift(root);
    const laneKeyOf = (el: HTMLElement) => {
        for (let at: HTMLElement | null = el.parentElement; at && at !== root; at = at.parentElement)
            if (at.dataset.listLane !== undefined && !at.dataset.listParent)
                return at.dataset.listLane!;
        return root.dataset.listLane ?? ROOT_LANE;
    };
    const visible = (el: HTMLElement) => {
        for (let at: HTMLElement | null = el; at && at !== root; at = at.parentElement)
            if (at.hidden)
                return false;
        return true;
    };
    const own = (el: HTMLElement, selector: string, levels: number) => {
        const found = el.querySelector<HTMLElement>(selector);
        if (!found)
            return null;
        let at: HTMLElement | null = found;
        for (let i = 0; i < levels && at; i++)
            at = at.parentElement;
        return at === el ? found : null;
    };
    const grips = new Map<string, DragRect>();
    const rows: TreeRow[] = Array.from(root.querySelectorAll<HTMLElement>('[data-list-row]')).filter(el => belongs(el) && !!el.dataset.id && !el.dataset.id.startsWith('tmp_')).map(el => {
        const cardElement = own(el, '.wt-row-main', 1) ?? own(el, '[data-list-card]', 1) ?? el, block = rect(el);
        const card = cardElement === el ? block : rect(cardElement);
        const grip = cardElement.querySelector<HTMLElement>('.wt-grip') ?? cardElement.querySelector<HTMLElement>('[data-list-grip]');
        const gripRect = grip ? rect(grip) : null;
        const gripped = !!gripRect && gripRect.right > gripRect.left && gripRect.left >= card.left - 1 && gripRect.right <= card.right + 1;
        if (gripped)
            grips.set(el.dataset.id!, gripRect!);
        const header = own(el, '.todo-subtasks-toggle', 2) ?? own(el, '[data-list-head]', 2), children = own(el, '.todo-step-children', 2) ?? own(el, '[data-list-kids]', 2);
        const text = el.querySelector<HTMLElement>('.wt-text') ?? el.querySelector<HTMLElement>('[data-list-text]'), headText = header?.querySelector<HTMLElement>('span');
        const inset = (target: HTMLElement | null | undefined, from: number) => { const r = target ? rect(target) : null; return r && r.right > r.left && r.left >= from ? r.left - from : undefined; };
        const headRect = header ? rect(header) : undefined;
        return { id: el.dataset.id!, parentId: el.dataset.parent || null, depth: Number(el.dataset.listDepth ?? 0) || 0, lane: laneKeyOf(el),
            label: text?.textContent ?? 'Task', done: own(el, '.wt-item', 2)?.classList.contains('done') || el.dataset.listDone === 'true' || undefined,
            card, block, visible: visible(el), inset: inset(text, card.left),
            header: headRect, headInset: headRect ? inset(headText, headRect.left) : undefined, collapsed: children ? children.hidden : undefined };
    });
    for (const row of rows) {
        const kids = rows.filter(r => r.parentId === row.id);
        if (kids.length) {
            row.childCount = kids.length;
            row.childDone = kids.filter(r => r.done).length;
        }
    }
    const headerHeight = rows.reduce((h, row) => row.header ? Math.max(h, row.header.bottom - row.header.top + 6) : h, 0) || 36;
    const headInset = rows.find(row => row.headInset !== undefined)?.headInset ?? 27;
    const lanes: TreeLane[] = (laneElements.length ? laneElements : [root]).map(el => {
        const key = el === root ? root.dataset.listLane ?? ROOT_LANE : el.dataset.listLane!;
        const area = el === root ? { ...bounds } : rect(el);
        const mine = rows.filter(row => row.lane === key && row.visible);
        const roots = mine.filter(row => !row.parentId);
        const g0 = roots.map(row => grips.get(row.id)).find(Boolean), g1 = mine.filter(row => row.depth === 1).map(row => grips.get(row.id)).find(Boolean);
        const measuredStep = g0 && g1 ? g1.left - g0.left : 0;
        const rowElement = el.querySelector<HTMLElement>('[data-list-row]');
        const configuredStep = rowElement ? parseFloat(getComputedStyle(rowElement).getPropertyValue('--wt-step')) : 0;
        const gap = roots.length > 1 ? Math.max(0, Math.min(20, roots[1].block.top - roots[0].block.bottom)) : 4;
        const end = el.querySelector<HTMLElement>('[data-list-end]');
        const hint = mine.length ? null : [...el.querySelectorAll<HTMLElement>('.todo-empty-lane,.wt-empty')].find(h => h.closest('[data-list-lane]') === el) ?? null;
        return { key, label: el.dataset.laneLabel ?? 'List', placement: JSON.parse(el.dataset.placement ?? '{}'), rect: area, content: { ...area },
            grip: g0 ? g0.left : area.left + 18, step: configuredStep > 0 ? configuredStep : measuredStep > 2 ? measuredStep : board ? 11 : 24, gap, end: end ? rect(end) : undefined, hint: hint ? rect(hint) : undefined };
    });
    const ordered = [...lanes].sort((a, b) => a.rect.top - b.rect.top);
    for (const lane of ordered) {
        const below = ordered.filter(other => other !== lane && overlaps(other.rect, lane.rect) && other.rect.top >= lane.rect.bottom - 1).sort((a, b) => a.rect.top - b.rect.top)[0];
        const above = ordered.filter(other => other !== lane && overlaps(other.rect, lane.rect) && other.rect.bottom <= lane.rect.top + 1).sort((a, b) => b.rect.bottom - a.rect.bottom)[0];
        if (below) {
            const mid = (lane.rect.bottom + below.rect.top) / 2;
            lane.rect.bottom = Math.max(lane.rect.bottom, mid);
            below.rect.top = Math.min(below.rect.top, mid);
        }
        else
            lane.rect.bottom = Math.max(lane.rect.bottom, bounds.bottom);
        if (!above)
            lane.rect.top = Math.min(lane.rect.top, bounds.top);
    }
    const beside = (a: DragRect, b: DragRect) => Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
    for (const lane of ordered) {
        const right = ordered.filter(other => other !== lane && beside(other.rect, lane.rect) && other.rect.left >= lane.rect.right - 1).sort((a, b) => a.rect.left - b.rect.left)[0];
        const left = ordered.filter(other => other !== lane && beside(other.rect, lane.rect) && other.rect.right <= lane.rect.left + 1).sort((a, b) => b.rect.right - a.rect.right)[0];
        if (right) {
            const mid = (lane.rect.right + right.rect.left) / 2;
            lane.rect.right = Math.max(lane.rect.right, mid);
            right.rect.left = Math.min(right.rect.left, mid);
        }
        else
            lane.rect.right = Math.max(lane.rect.right, bounds.right);
        if (!left)
            lane.rect.left = Math.min(lane.rect.left, bounds.left);
    }
    for (const lane of lanes)
        if (lane.end)
            lane.end = { ...lane.end, bottom: Math.max(lane.end.bottom, lane.rect.bottom) };
    return { bounds, rows, lanes, headerHeight, headInset };
}
export function treeCarryFrom(scene: TreeScene, id: string): TreeCarry | null {
    const source = scene.rows.find(row => row.id === id);
    if (!source)
        return null;
    const lane = scene.lanes.find(l => l.key === source.lane);
    const inBranch = (row: TreeRow) => {
        for (let at: TreeRow | undefined = row; at; at = scene.rows.find(r => r.id === at!.parentId))
            if (at.id === id)
                return true;
        return false;
    };
    const branch = scene.rows.filter(inBranch);
    const rows = branch.filter(row => row.visible).map(row => ({ label: row.label, done: row.done, depth: row.depth - source.depth, top: row.card.top - source.block.top, height: row.card.bottom - row.card.top, inset: row.inset,
        header: row.header && (row.childCount ?? 0) > 0 ? { top: row.header.top - source.block.top, height: row.header.bottom - row.header.top, label: `Subtasks ${row.childDone ?? 0}/${row.childCount ?? 0}`, inset: row.headInset } : undefined }));
    return { id, depth: source.depth, levels: Math.max(1, ...branch.map(row => row.depth - source.depth + 1)), height: source.block.bottom - source.block.top,
        rightInset: lane ? Math.max(0, lane.rect.right - source.card.right) : 0, rows };
}

import type { DragGhostBox } from "../../drag-preview.ts";
import { containsPoint } from "../../tree-drag.ts";
import type { TreeGrid, TreeGridSlot } from "../useTreeDrag.ts";
import { displayTitle, wallSort, type Page } from "./format.ts";
export type WallGeometry = {
    cols: number;
    colWidth: number;
    gap: number;
};
export const cardName = (p: Page) => (!p.text.trim() && p.audio ? "Voice note" : displayTitle(p));
export function wallGrid(get: {
    scroller: () => HTMLElement | null;
    pages: () => Page[];
    geometry: () => WallGeometry;
}): TreeGrid {
    const read = (id: string) => {
        const scroller = get.scroller(), g = get.geometry();
        if (!scroller || g.cols < 1)
            return null;
        const all = wallSort(get.pages());
        const moving = all.find((p) => p.id === id);
        if (!moving)
            return null;
        const masonry = scroller.querySelector<HTMLElement>(`.wn-masonry[data-wall-group="${moving.pinned ? "pinned" : "others"}"]`);
        if (!masonry)
            return null;
        const cards = new Map<string, DOMRect>();
        for (const el of scroller.querySelectorAll<HTMLElement>(".wn-card[data-id]"))
            cards.set(el.dataset.id ?? "", el.getBoundingClientRect());
        const own = all.filter((p) => !!p.pinned === !!moving.pinned);
        return {
            scroller, g, all, moving, cards,
            rest: own.filter((p) => p.id !== id), original: own.findIndex((p) => p.id === id),
            box: masonry.getBoundingClientRect(),
            label: all.length > own.length ? (moving.pinned ? "Pinned" : "Others") : "",
        };
    };
    type World = NonNullable<ReturnType<typeof read>>;
    const slot = (w: World, index: number, under: string | undefined): TreeGridSlot => {
        const last = index >= w.rest.length && w.rest.length > 0;
        return {
            anchor: w.rest.length ? (last ? w.rest[w.rest.length - 1] : w.rest[index]).id : w.moving.id, below: last,
            index, count: w.rest.length + 1, label: w.label, noop: index === w.original, under,
        };
    };
    return {
        scroller: get.scroller,
        at: (id, x, y, shown) => {
            const w = read(id);
            if (!w)
                return null;
            if (y < w.box.top)
                return slot(w, 0, undefined);
            if (y > w.box.bottom)
                return slot(w, w.rest.length, undefined);
            for (const page of [w.moving, ...w.rest]) {
                const rect = w.cards.get(page.id);
                if (!rect || !containsPoint(rect, x, y))
                    continue;
                if (page.id === id)
                    return slot(w, w.original, id);
                return slot(w, w.rest.findIndex(p => p.id === page.id) + Number(y >= (rect.top + rect.bottom) / 2), page.id);
            }
            return shown ?? slot(w, w.original, undefined);
        },
        preview: (id, s): DragGhostBox[] => {
            const w = read(id), rect = w?.cards.get(s.anchor);
            if (!w || !rect)
                return [];
            const top = (s.below ? rect.bottom : rect.top) + (s.below ? 1 : -1) * w.g.gap / 2;
            return [{ id: 'carry:0', label: cardName(w.moving), moving: true, depth: 0,
                    rect: { left: rect.left, right: rect.right, top, bottom: top + 2 } }];
        },
    };
}

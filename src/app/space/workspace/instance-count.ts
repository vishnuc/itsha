import type { SpaceState } from "./space-state.ts";
import type { LayoutNode } from "./tree.ts";
export function toolInstanceCount(state: SpaceState): number {
    const tiled = new Map<string, number>(), floating = new Map<string, number>();
    const visit = (node: LayoutNode | null, counts: Map<string, number>) => {
        if (!node)
            return;
        if (node.t === "w") {
            for (const tab of node.tabs)
                counts.set(tab.tid, (counts.get(tab.tid) ?? 0) + 1);
        }
        else
            for (const child of node.kids)
                visit(child, counts);
    };
    visit(state.layout, tiled);
    for (const win of state.floats ?? [])
        visit(win, floating);
    return [...new Set([...tiled.keys(), ...floating.keys()])]
        .reduce((n, id) => n + Math.max(tiled.get(id) ?? 0, floating.get(id) ?? 0), 0);
}

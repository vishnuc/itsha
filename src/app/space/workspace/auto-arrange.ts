import { isPanel, uid, type LayoutNode, type Panel } from "./tree.ts";
import { clampFloat, layoutRects, FLOAT_MIN_W, FLOAT_MIN_H, type FloatWin, type Rect } from "./floats.ts";
import { readTileGap } from "./appearance-gap.ts";
import { MAKERS, isMakerKind } from "./tools.ts";
import { isLocalUtility } from "./local-utilities.ts";
export function layoutPanels(node: LayoutNode | null): Panel[] {
    return !node ? [] : isPanel(node) ? [node] : node.kids.flatMap(layoutPanels);
}
type Needs = {
    width: number;
    height: number;
    aspect: number;
    local_31e06f7d89fe: boolean;
};
const Local_20dadf3e85fb = new Set(["local_31e06f7d89fe", "local_ac7c16fba407", "img", "vid", "room", "local_665b7ab379f3"]);
function needs(panel: Panel): Needs {
    if (panel.tabs.some(t => Local_20dadf3e85fb.has(t.w.split(":")[0])))
        return { width: 300, height: 420, aspect: .65, local_31e06f7d89fe: true };
    const key = panel.tabs[panel.active]?.w ?? panel.tabs[0]?.w ?? "";
    const kind = key.split(":")[0];
    if (kind === "websnippets" || key === "ready:websnippet")
        return { width: 560, height: 520, aspect: 1.35, local_31e06f7d89fe: false };
    const wide = isLocalUtility(kind) || isMakerKind(key.replace(/^ready:/, "")) || MAKERS.some(m => m.base === kind) || ["planner", "flowchart", "drawing", "embed"].includes(kind) || /^ready:(youtube|image)(:|$)/.test(key);
    const compact = kind === "timer";
    return { width: wide ? 360 : compact ? 240 : 280, height: compact ? 200 : 260,
        aspect: wide ? 1.6 : ["notes", "local_2e4b9cc2428b", "local_e6f0a1fbb43c", "workout"].includes(kind) ? 1 : 1.35, local_31e06f7d89fe: false };
}
function loss(p: Needs, width: number, height: number, boardHeight: number): number {
    const w = Math.max(1, width), h = Math.max(1, height);
    const physical = 10000 * (Math.max(0, FLOAT_MIN_W / w - 1) ** 2 + Math.max(0, FLOAT_MIN_H / h - 1) ** 2);
    const readable = 8 * (Math.max(0, p.width / w - 1) ** 2 + Math.max(0, p.height / h - 1) ** 2);
    const shape = .65 * Math.log(w / h / p.aspect) ** 2;
    const local_31e06f7d89fe = p.local_31e06f7d89fe ? 12 * Math.max(0, w / h - .95) ** 2 + 3 * (1 - h / boardHeight) ** 2 : 0;
    return physical + readable + shape + local_31e06f7d89fe;
}
const score = (losses: number[]) => losses.reduce((sum, v) => sum + v, 0) / losses.length + Math.max(...losses) * .4;
const split = (kids: LayoutNode[], dir: "row" | "col", sizes = kids.map(() => 100 / kids.length)): LayoutNode => kids.length === 1 ? kids[0] : { t: "s", uid: uid(), dir, kids, sizes };
const partitions = new Map<number, number[][]>();
function groupings(n: number): number[][] {
    const cached = partitions.get(n);
    if (cached)
        return cached;
    const result: number[][] = [];
    if (n <= 8) {
        const visit = (left: number, path: number[]) => {
            if (!left) {
                result.push(path);
                return;
            }
            for (let count = left; count >= 1; count--)
                visit(left - count, [...path, count]);
        };
        visit(n, []);
    }
    else {
        for (let groups = 1; groups <= n; groups++) {
            const counts = Array.from({ length: groups }, (_, i) => Math.floor(n / groups) + (i < n % groups ? 1 : 0));
            result.push(counts, [...counts].reverse());
        }
    }
    partitions.set(n, result);
    return result;
}
function grid(panels: Panel[], width: number, height: number): LayoutNode {
    if (panels.length === 1)
        return panels[0];
    const gap = readTileGap();
    const profiles = panels.map(needs);
    let best = { counts: [panels.length], columns: false, score: Infinity };
    for (const columns of [false, true])
        for (const counts of groupings(panels.length)) {
            if (columns && counts.some(count => count !== counts[0]))
                continue;
            const outer = Math.max(1, ((columns ? width : height) - gap * (counts.length - 1)) / counts.length);
            const losses: number[] = [];
            let at = 0;
            for (const count of counts) {
                const inner = Math.max(1, ((columns ? height : width) - gap * (count - 1)) / count);
                for (let j = 0; j < count; j++)
                    losses.push(loss(profiles[at++], columns ? outer : inner, columns ? inner : outer, height));
            }
            const value = score(losses);
            if (value < best.score - .000001)
                best = { counts, columns, score: value };
        }
    let at = 0;
    return split(best.counts.map(count => {
        const group = split(panels.slice(at, at + count), best.columns ? "col" : "row");
        at += count;
        return group;
    }), best.columns ? "row" : "col");
}
function layoutScore(tree: LayoutNode, panels: Panel[], width: number, height: number): number {
    const rects = layoutRects(tree, width, height);
    return score(panels.map(p => { const r = rects.get(p.uid) as Rect; return loss(needs(p), r.w, r.h, height); }));
}
export function arrangeTiles(panels: Panel[], width: number, height: number): LayoutNode | null {
    if (!panels.length)
        return null;
    const w = Number.isFinite(width) ? Math.max(1, width) : 1;
    const h = Number.isFinite(height) ? Math.max(1, height) : 1;
    const local_e3c260f121aa = panels.filter(p => needs(p).local_31e06f7d89fe), others = panels.filter(p => !needs(p).local_31e06f7d89fe);
    const leading = needs(panels[0]).local_31e06f7d89fe;
    const ordered = leading ? [...local_e3c260f121aa, ...others] : [...others, ...local_e3c260f121aa];
    const fallback = grid(ordered, w, h);
    let best: LayoutNode | null = null, bestScore = Infinity;
    if (!local_e3c260f121aa.length || !others.length)
        return fallback;
    const gap = readTileGap();
    const available = w - gap * local_e3c260f121aa.length;
    for (const counts of groupings(others.length)) {
        const columns = Math.max(...counts);
        const local_3bd2ccd6fd24 = (w - gap * (columns + local_e3c260f121aa.length - 1)) / (columns + local_e3c260f121aa.length);
        const rowHeight = (h - gap * (counts.length - 1)) / counts.length;
        if (local_3bd2ccd6fd24 < FLOAT_MIN_W || local_3bd2ccd6fd24 > h || rowHeight < FLOAT_MIN_H)
            continue;
        const restWidth = available - local_3bd2ccd6fd24 * local_e3c260f121aa.length;
        let at = 0;
        const rest = split(counts.map(count => {
            const row = split(others.slice(at, at + count), "row");
            at += count;
            return row;
        }), "col");
        const kids = leading ? [...local_e3c260f121aa, rest] : [rest, ...local_e3c260f121aa];
        const sizes = leading ? [...local_e3c260f121aa.map(() => local_3bd2ccd6fd24), restWidth] : [restWidth, ...local_e3c260f121aa.map(() => local_3bd2ccd6fd24)];
        const candidate = split(kids, "row", sizes.map(v => v / available * 100));
        const value = layoutScore(candidate, panels, w, h);
        if (value < bestScore - .000001) {
            best = candidate;
            bestScore = value;
        }
    }
    return best ?? fallback;
}
export function arrangeWindows(windows: FloatWin[], width: number, height: number): FloatWin[] {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0)
        return windows;
    const margin = 8;
    const rects = layoutRects(arrangeTiles(windows, width - margin * 2, height - margin * 2), Math.max(1, width - margin * 2), Math.max(1, height - margin * 2));
    return windows.map(win => {
        const r = rects.get(win.uid)!;
        const sized = clampFloat({ ...win, ...r, x: r.x + margin, y: r.y + margin }, width, height);
        return { ...sized, x: Math.min(sized.x, Math.max(0, width - sized.w)), y: Math.min(sized.y, Math.max(0, height - sized.h)) };
    });
}
export function arrangeAddedWindows(windows: FloatWin[], width: number, height: number): FloatWin[] {
    if (windows.length > 2)
        return arrangeWindows(windows, width, height);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0)
        return windows;
    const margin = 8, gap = readTileGap();
    const w = Math.max(1, (width - margin * 2 - gap) / 2), h = Math.max(1, height - margin * 2);
    return windows.map((win, i) => clampFloat({ ...win, x: margin + i * (w + gap), y: margin, w, h }, width, height));
}

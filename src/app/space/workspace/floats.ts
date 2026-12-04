import { addTabs, findByUid, flattenTabs, isPanel, mkTab, panel, rightmostPanel, splitAt, type FlatTab, type LayoutNode, type Panel, type Tab } from "./tree.ts";
import { readTileGap, TILE_GAP_DEFAULT } from "./appearance-gap.ts";
export type Rect = {
    x: number;
    y: number;
    w: number;
    h: number;
};
export type FloatWin = Panel & Rect;
export const FLOAT_MIN_W = 240;
export const FLOAT_MIN_H = 150;
export const FLOAT_KEEP = 76;
export const FLOAT_HEAD = 32;
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
export function clampRect(r: Rect, aw: number, ah: number): Rect {
    const w = clamp(r.w, Math.min(FLOAT_MIN_W, aw), Math.max(FLOAT_MIN_W, aw));
    const h = clamp(r.h, Math.min(FLOAT_MIN_H, ah), Math.max(FLOAT_MIN_H, ah));
    return {
        w,
        h,
        x: clamp(r.x, Math.min(FLOAT_KEEP - w, 0), Math.max(0, aw - FLOAT_KEEP)),
        y: clamp(r.y, 0, Math.max(0, ah - FLOAT_HEAD)),
    };
}
export function clampFloat(f: FloatWin, aw: number, ah: number): FloatWin {
    const r = clampRect(f, aw, ah);
    return r.x === f.x && r.y === f.y && r.w === f.w && r.h === f.h ? f : { ...f, ...r };
}
export function clampAll(floats: FloatWin[], aw: number, ah: number): FloatWin[] {
    if (aw <= 0 || ah <= 0)
        return floats;
    let changed = false;
    const next = floats.map((f) => {
        const c = clampFloat(f, aw, ah);
        if (c !== f)
            changed = true;
        return c;
    });
    return changed ? next : floats;
}
export function focusFloat(floats: FloatWin[], uid: string): FloatWin[] {
    const i = floats.findIndex((f) => f.uid === uid);
    if (i < 0 || i === floats.length - 1)
        return floats;
    return [...floats.slice(0, i), ...floats.slice(i + 1), floats[i]];
}
export function setRect(floats: FloatWin[], uid: string, r: Rect): FloatWin[] {
    return floats.map((f) => (f.uid === uid ? { ...f, ...r } : f));
}
export function closeFloat(floats: FloatWin[], uid: string): FloatWin[] {
    return floats.filter((f) => f.uid !== uid);
}
export function mapFloat(floats: FloatWin[], uid: string, fn: (w: FloatWin) => LayoutNode | null): FloatWin[] {
    const out: FloatWin[] = [];
    for (const f of floats) {
        if (f.uid !== uid) {
            out.push(f);
            continue;
        }
        const next = fn(f);
        if (next && isPanel(next))
            out.push({ ...next, x: f.x, y: f.y, w: f.w, h: f.h });
    }
    return out;
}
export function panelsOf(node: LayoutNode | null, out: Panel[] = []): Panel[] {
    if (!node)
        return out;
    if (isPanel(node))
        out.push(node);
    else
        node.kids.forEach((k) => panelsOf(k, out));
    return out;
}
export function cascade(i: number, aw: number, ah: number): Rect {
    const w = Math.max(FLOAT_MIN_W, Math.min(560, aw - 96));
    const h = Math.max(FLOAT_MIN_H, Math.min(400, ah - 96));
    const STEP = 30;
    const perCol = Math.max(1, Math.floor((ah - h - 48) / STEP) || 1);
    return clampRect({ x: 24 + (i % perCol) * STEP + Math.floor(i / perCol) * 48, y: 24 + (i % perCol) * STEP, w, h }, aw, ah);
}
export const FLOAT_SEED_INSET = 14;
export const TILE_GAP = TILE_GAP_DEFAULT;
export function layoutRects(node: LayoutNode | null, aw: number, ah: number, gap = readTileGap(), out: Map<string, Rect> = new Map(), box?: Rect): Map<string, Rect> {
    if (!node)
        return out;
    const r = box ?? { x: 0, y: 0, w: aw, h: ah };
    if (isPanel(node)) {
        out.set(node.uid, r);
        return out;
    }
    const n = node.kids.length;
    const total = node.sizes.reduce((a, b) => a + b, 0) || n;
    const row = node.dir === "row";
    const avail = Math.max(0, (row ? r.w : r.h) - gap * (n - 1));
    let at = row ? r.x : r.y;
    node.kids.forEach((k, i) => {
        const share = ((node.sizes[i] ?? total / n) / total) * avail;
        layoutRects(k, aw, ah, gap, out, row ? { x: at, y: r.y, w: share, h: r.h } : { x: r.x, y: at, w: r.w, h: share });
        at += share + gap;
    });
    return out;
}
function insetRect(r: Rect, by: number): Rect {
    return {
        x: r.x + by,
        y: r.y + by,
        w: Math.max(FLOAT_MIN_W, r.w - by * 2),
        h: Math.max(FLOAT_MIN_H, r.h - by * 2),
    };
}
export function seedFloats(layout: LayoutNode | null, rects: Map<string, Rect>, aw: number, ah: number, inset = FLOAT_SEED_INSET): FloatWin[] {
    const computed = aw > 0 && ah > 0 ? layoutRects(layout, aw, ah) : null;
    return panelsOf(layout).map((p, i) => {
        const tile = rects.get(p.uid) ?? computed?.get(p.uid);
        return clampFloat({ ...p, ...(tile ? insetRect(tile, inset) : cascade(i, aw, ah)) }, aw, ah);
    });
}
export function moveTab(floats: FloatWin[], fromUid: string, tid: string, toUid: string, index: number): FloatWin[] {
    const from = floats.find((f) => f.uid === fromUid);
    const tab = from?.tabs.find((t) => t.tid === tid);
    if (!from || !tab)
        return floats;
    if (!floats.some((f) => f.uid === toUid))
        return floats;
    if (fromUid === toUid) {
        const at0 = from.tabs.findIndex((t) => t.tid === tid);
        const rest = from.tabs.filter((t) => t.tid !== tid);
        const at = Math.max(0, Math.min(index - (at0 < index ? 1 : 0), rest.length));
        if (at === at0)
            return floats;
        const tabs = [...rest.slice(0, at), tab, ...rest.slice(at)];
        return floats.map((f) => (f.uid === fromUid ? { ...f, tabs, active: at } : f));
    }
    const out: FloatWin[] = [];
    for (const f of floats) {
        if (f.uid === fromUid) {
            const tabs = f.tabs.filter((t) => t.tid !== tid);
            if (!tabs.length)
                continue;
            out.push({ ...f, tabs, active: Math.max(0, Math.min(f.active ?? 0, tabs.length - 1)) });
        }
        else if (f.uid === toUid) {
            const at = Math.max(0, Math.min(index, f.tabs.length));
            out.push({ ...f, tabs: [...f.tabs.slice(0, at), tab, ...f.tabs.slice(at)], active: at });
        }
        else {
            out.push(f);
        }
    }
    return focusFloat(out, toUid);
}
export const GRIPS = ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as const;
export type Grip = (typeof GRIPS)[number];
export function resizeRect(s: Rect, grip: Grip, dx: number, dy: number): Rect {
    let { x, y, w, h } = s;
    if (grip.includes("e"))
        w = s.w + dx;
    if (grip.includes("w")) {
        w = s.w - dx;
        x = s.x + dx;
    }
    if (grip.includes("s"))
        h = s.h + dy;
    if (grip.includes("n")) {
        h = s.h - dy;
        y = s.y + dy;
    }
    if (w < FLOAT_MIN_W) {
        if (grip.includes("w"))
            x = s.x + s.w - FLOAT_MIN_W;
        w = FLOAT_MIN_W;
    }
    if (h < FLOAT_MIN_H) {
        if (grip.includes("n"))
            y = s.y + s.h - FLOAT_MIN_H;
        h = FLOAT_MIN_H;
    }
    return { x, y, w, h };
}
export function resizeRectBounded(s: Rect, grip: Grip, dx: number, dy: number, aw: number, ah: number): Rect {
    if (!(aw > 0) || !(ah > 0) || (!dx && !dy))
        return s;
    const minW = Math.min(FLOAT_MIN_W, aw), minH = Math.min(FLOAT_MIN_H, ah);
    const bounded = (v: number, lo: number, hi: number, previous: number) => lo <= hi ? clamp(v, lo, hi) : previous;
    let { x, y, w, h } = s;
    if (grip.includes("w")) {
        const right = s.x + s.w;
        w = bounded(s.w - dx, Math.max(minW, right - Math.max(0, aw - FLOAT_KEEP)), aw, s.w);
        x = right - w;
    }
    else if (grip.includes("e")) {
        w = bounded(s.w + dx, Math.max(minW, Math.min(FLOAT_KEEP, aw) - s.x), aw, s.w);
    }
    if (grip.includes("n")) {
        const bottom = s.y + s.h;
        h = bounded(s.h - dy, Math.max(minH, bottom - Math.max(0, ah - FLOAT_HEAD)), Math.min(ah, bottom), s.h);
        y = bottom - h;
    }
    else if (grip.includes("s"))
        h = bounded(s.h + dy, minH, ah, s.h);
    return { x, y, w, h };
}
export function floatTabs(floats: FloatWin[]): FlatTab[] {
    return floats.reduce<FlatTab[]>((acc, f) => flattenTabs(f, acc), []);
}
export function pruneTree(node: LayoutNode | null, keep: Set<string>): LayoutNode | null {
    if (!node)
        return null;
    if (isPanel(node)) {
        const tabs = node.tabs.filter((t) => keep.has(t.tid));
        if (tabs.length === node.tabs.length)
            return node;
        if (!tabs.length)
            return null;
        return { ...node, tabs, active: Math.min(node.active, tabs.length - 1) };
    }
    const kids = node.kids.map((k) => pruneTree(k, keep)).filter(Boolean) as LayoutNode[];
    if (!kids.length)
        return null;
    if (kids.length === node.kids.length && kids.every((k, i) => k === node.kids[i]))
        return node;
    if (kids.length === 1)
        return kids[0];
    const sizes = kids.length === node.kids.length ? node.sizes : kids.map(() => 100 / kids.length);
    return { ...node, kids, sizes };
}
export function pruneFloats(floats: FloatWin[], keep: Set<string>): FloatWin[] {
    let changed = false;
    const out: FloatWin[] = [];
    for (const f of floats) {
        const tabs = f.tabs.filter((t) => keep.has(t.tid));
        if (tabs.length === f.tabs.length) {
            out.push(f);
            continue;
        }
        changed = true;
        if (tabs.length)
            out.push({ ...f, tabs, active: Math.min(f.active, tabs.length - 1) });
    }
    return changed ? out : floats;
}
export function graftTree(layout: LayoutNode | null, want: FlatTab[]): LayoutNode | null {
    const have = new Set(flattenTabs(layout).map((t) => t.tid));
    let out = layout;
    for (const t of want) {
        if (have.has(t.tid))
            continue;
        have.add(t.tid);
        const tab: Tab = { tid: t.tid, w: t.w };
        const host = findByUid(out, t.panelUid);
        if (host && isPanel(host))
            out = addTabs(out, t.panelUid, [tab]);
        else if (!out)
            out = { ...panel([tab]), uid: t.panelUid };
        else
            out = splitAt(out, rightmostPanel(out).uid, "right", { ...panel([tab]), uid: t.panelUid });
    }
    return out;
}
export function graftFloats(floats: FloatWin[], want: FlatTab[], aw: number, ah: number, rects?: Map<string, Rect> | null): FloatWin[] {
    const have = new Set(floatTabs(floats).map((t) => t.tid));
    let out = floats;
    for (const t of want) {
        if (have.has(t.tid))
            continue;
        have.add(t.tid);
        const tab: Tab = { tid: t.tid, w: t.w };
        const i = out.findIndex((f) => f.uid === t.panelUid);
        if (i >= 0) {
            out = out.map((f, j) => (j === i ? { ...f, tabs: [...f.tabs, tab], active: f.tabs.length } : f));
        }
        else {
            const at = rects?.get(t.panelUid);
            const r = at ? insetRect(at, FLOAT_SEED_INSET) : cascade(out.length, aw, ah);
            out = [...out, {
                    ...panel([tab]), uid: t.panelUid,
                    ...(at && aw > 0 && ah > 0 ? clampRect(r, aw, ah) : r),
                }];
        }
    }
    return out;
}
function tabsByPanel(want: FlatTab[]): Map<string, Tab[]> {
    const byPanel = new Map<string, Tab[]>();
    for (const t of want) {
        const list = byPanel.get(t.panelUid);
        if (list)
            list.push({ tid: t.tid, w: t.w });
        else
            byPanel.set(t.panelUid, [{ tid: t.tid, w: t.w }]);
    }
    return byPanel;
}
export function regroupTree(layout: LayoutNode | null, want: FlatTab[]): LayoutNode | null {
    if (!layout)
        return null;
    const byPanel = tabsByPanel(want);
    const walk = (n: LayoutNode): LayoutNode | null => {
        if (isPanel(n)) {
            const tabs = byPanel.get(n.uid) ?? [];
            if (!tabs.length)
                return null;
            const same = tabs.length === n.tabs.length && tabs.every((t, i) => n.tabs[i].tid === t.tid && n.tabs[i].w === t.w);
            if (same)
                return n;
            const wasActive = n.tabs[Math.min(n.active ?? 0, n.tabs.length - 1)]?.tid;
            const at = tabs.findIndex((t) => t.tid === wasActive);
            return { ...n, tabs, active: at >= 0 ? at : Math.max(0, Math.min(n.active ?? 0, tabs.length - 1)) };
        }
        const kids = n.kids.map(walk).filter(Boolean) as LayoutNode[];
        if (!kids.length)
            return null;
        if (kids.length === n.kids.length && kids.every((k, i) => k === n.kids[i]))
            return n;
        if (kids.length === 1)
            return kids[0];
        const sizes = kids.length === n.kids.length ? n.sizes : kids.map(() => 100 / kids.length);
        return { ...n, kids, sizes };
    };
    return walk(layout);
}
export function regroupFloats(floats: FloatWin[], want: FlatTab[]): FloatWin[] {
    const byPanel = tabsByPanel(want);
    let changed = false;
    const out: FloatWin[] = [];
    for (const f of floats) {
        const tabs = byPanel.get(f.uid) ?? [];
        const same = tabs.length === f.tabs.length && tabs.every((t, i) => f.tabs[i].tid === t.tid && f.tabs[i].w === t.w);
        if (same) {
            out.push(f);
            continue;
        }
        changed = true;
        if (!tabs.length)
            continue;
        const wasActive = f.tabs[Math.min(f.active ?? 0, f.tabs.length - 1)]?.tid;
        const at = tabs.findIndex((t) => t.tid === wasActive);
        out.push({ ...f, tabs, active: at >= 0 ? at : Math.max(0, Math.min(f.active ?? 0, tabs.length - 1)) });
    }
    return changed ? out : floats;
}
export function syncTree(layout: LayoutNode | null, floats: FloatWin[]): LayoutNode | null {
    const want = floatTabs(floats);
    return graftTree(regroupTree(layout, want), want);
}
export function syncFloats(floats: FloatWin[], layout: LayoutNode | null, aw: number, ah: number): FloatWin[] {
    const want = flattenTabs(layout);
    const rects = aw > 0 && ah > 0 ? layoutRects(layout, aw, ah) : null;
    return graftFloats(regroupFloats(floats, want), want, aw, ah, rects);
}
export function withFloats(layout: LayoutNode | null, next: FloatWin[]): {
    layout: LayoutNode | null;
    floats: FloatWin[];
} {
    return { layout: syncTree(layout, next), floats: next };
}
export function withLayout(floats: FloatWin[] | null, next: LayoutNode | null, aw: number, ah: number): {
    layout: LayoutNode | null;
    floats: FloatWin[] | null;
} {
    return { layout: next, floats: floats ? syncFloats(floats, next, aw, ah) : floats };
}
export function tearTab(floats: FloatWin[], fromUid: string, tid: string, rect: Rect, aw: number, ah: number): FloatWin[] {
    const from = floats.find((f) => f.uid === fromUid);
    const tab = from?.tabs.find((t) => t.tid === tid);
    if (!from || !tab || from.tabs.length === 1)
        return floats;
    const out = floats.map((f) => {
        if (f.uid !== fromUid)
            return f;
        const tabs = f.tabs.filter((t) => t.tid !== tid);
        return { ...f, tabs, active: Math.max(0, Math.min(f.active ?? 0, tabs.length - 1)) };
    });
    out.push(clampFloat({ ...panel([tab]), ...rect }, aw, ah));
    return out;
}
export function addTabAt(floats: FloatWin[], uid: string, index: number, w: string): FloatWin[] {
    return floats.map((f) => {
        if (f.uid !== uid)
            return f;
        const at = Math.max(0, Math.min(index, f.tabs.length));
        const tabs = [...f.tabs.slice(0, at), mkTab(w), ...f.tabs.slice(at)];
        return { ...f, tabs, active: at };
    });
}
export function newWindow(floats: FloatWin[], w: string, rect: Rect, aw: number, ah: number): FloatWin[] {
    return [...floats, clampFloat({ ...panel([mkTab(w)]), ...rect }, aw, ah)];
}

export type Tab = {
    tid: string;
    w: string;
};
export type Panel = {
    t: "w";
    uid: string;
    tabs: Tab[];
    active: number;
};
export type Split = {
    t: "s";
    uid: string;
    dir: "row" | "col";
    kids: LayoutNode[];
    sizes: number[];
};
export type LayoutNode = Panel | Split;
export type Drag = {
    widget: string;
    templateName?: string;
    moveUid?: string;
    tid?: string;
    movePanel?: string;
    count?: number;
    deckTabs?: Tab[];
    incoming?: Panel;
};
export type Side = "left" | "right" | "top" | "bottom" | "center" | "tab";
export type Zone = {
    targetUid: string;
    side: Side;
    rect?: DOMRect;
    index?: number | null;
    caret?: {
        x: number;
        y: number;
        h: number;
    };
    group?: "row" | "column";
    self?: boolean;
    noop?: boolean;
    slot?: "front" | "end" | "here";
};
let uidSeq = 1;
export const uid = () => `n${Date.now().toString(36)}${uidSeq++}`;
export const mkTab = (w: string): Tab => ({ tid: uid(), w });
export const panel = (tabs: Tab[]): Panel => ({ t: "w", uid: uid(), tabs, active: tabs.length - 1 });
export const leaf = (w: string): Panel => panel([mkTab(w)]);
export const isPanel = (n: LayoutNode): n is Panel => n.t === "w";
export function singlePanel(node: LayoutNode | null): Panel | null {
    while (node && !isPanel(node)) {
        if (node.kids.length !== 1)
            return null;
        node = node.kids[0];
    }
    return node;
}
export function findByUid(node: LayoutNode | null, id: string): LayoutNode | null {
    if (!node)
        return null;
    if (node.uid === id)
        return node;
    if (!isPanel(node))
        for (const k of node.kids) {
            const f = findByUid(k, id);
            if (f)
                return f;
        }
    return null;
}
export function removeByUid(node: LayoutNode | null, id: string): LayoutNode | null {
    if (!node || node.uid === id)
        return null;
    if (isPanel(node))
        return node;
    const kids = node.kids.map((k) => removeByUid(k, id)).filter(Boolean) as LayoutNode[];
    if (kids.length === 0)
        return null;
    const sizes = kids.length === node.kids.length ? node.sizes : kids.map(() => 100 / kids.length);
    return { ...node, kids, sizes };
}
export function splitAt(node: LayoutNode | null, targetUid: string, side: Side, newNode: LayoutNode): LayoutNode {
    if (!node)
        return newNode;
    const dir: "row" | "col" = side === "left" || side === "right" ? "row" : "col";
    const before = side === "left" || side === "top";
    const wrap = (n: LayoutNode): Split => ({
        t: "s", uid: uid(), dir,
        kids: before ? [newNode, n] : [n, newNode],
        sizes: [50, 50],
    });
    if (isPanel(node))
        return node.uid === targetUid ? wrap(node) : node;
    const i = node.kids.findIndex((k) => k.uid === targetUid);
    if (i > -1 && node.dir === dir) {
        const sizes = [...node.sizes];
        const half = (sizes[i] ?? 100 / node.kids.length) / 2;
        sizes[i] = half;
        sizes.splice(before ? i : i + 1, 0, half);
        const kids = [...node.kids];
        kids.splice(before ? i : i + 1, 0, newNode);
        return { ...node, kids, sizes };
    }
    if (node.uid === targetUid) {
        if (node.dir === dir) {
            const n1 = node.kids.length + 1;
            const total = node.sizes.reduce((a, b) => a + b, 0) || 100;
            const sizes = node.sizes.map((v) => v * (node.kids.length / n1));
            const kids = [...node.kids];
            kids.splice(before ? 0 : kids.length, 0, newNode);
            sizes.splice(before ? 0 : sizes.length, 0, total / n1);
            return { ...node, kids, sizes };
        }
        return wrap(node);
    }
    return { ...node, kids: node.kids.map((k) => splitAt(k, targetUid, side, newNode)) };
}
export function attachRoot(root: LayoutNode | null, side: Side, newNode: LayoutNode): LayoutNode {
    if (!root)
        return newNode;
    const dir = side === "left" || side === "right" ? "row" : "col";
    const before = side === "left" || side === "top";
    if (!isPanel(root) && root.dir === dir) {
        const total = root.sizes.reduce((a, b) => a + b, 0) || 100;
        const share = total / 4;
        const sizes = root.sizes.map((v) => v * 0.75);
        const kids = [...root.kids];
        kids.splice(before ? 0 : kids.length, 0, newNode);
        sizes.splice(before ? 0 : sizes.length, 0, share);
        return { ...root, kids, sizes };
    }
    const first = before ? newNode : root;
    const second = first === newNode ? root : newNode;
    return { t: "s", uid: uid(), dir, kids: [first, second], sizes: first === newNode ? [25, 75] : [75, 25] };
}
export function setSizes(node: LayoutNode | null, splitUid: string, i: number, a: number, b: number): LayoutNode | null {
    if (!node || isPanel(node))
        return node;
    if (node.uid === splitUid) {
        const sizes = [...node.sizes];
        sizes[i - 1] = a;
        sizes[i] = b;
        return { ...node, sizes };
    }
    return { ...node, kids: node.kids.map((k) => setSizes(k, splitUid, i, a, b)!) };
}
export function addTabs(node: LayoutNode | null, targetUid: string, tabs: Tab[], at: number | null = null): LayoutNode | null {
    if (!node)
        return null;
    if (isPanel(node)) {
        if (node.uid !== targetUid)
            return node;
        const i = at == null ? node.tabs.length : Math.max(0, Math.min(at, node.tabs.length));
        const next = [...node.tabs.slice(0, i), ...tabs, ...node.tabs.slice(i)];
        return { ...node, tabs: next, active: i };
    }
    return { ...node, kids: node.kids.map((k) => addTabs(k, targetUid, tabs, at)!) };
}
export function selfTabTarget(layout: LayoutNode | null, d: Drag, targetUid: string): "front" | "end" | null {
    if (!d.moveUid || !d.tid || targetUid !== d.moveUid)
        return null;
    const from = tabIndex(layout, d.moveUid, d.tid);
    if (from < 0)
        return null;
    return from === 0 ? "end" : "front";
}
export function tabIndex(root: LayoutNode | null, panelUid: string, tid: string): number {
    const p = findByUid(root, panelUid);
    return p && isPanel(p) ? p.tabs.findIndex((t) => t.tid === tid) : -1;
}
export function removeTab(node: LayoutNode | null, panelUid: string, tid: string): LayoutNode | null {
    if (!node)
        return null;
    if (isPanel(node)) {
        if (node.uid !== panelUid)
            return node;
        const tabs = node.tabs.filter((t) => t.tid !== tid);
        if (!tabs.length)
            return null;
        return { ...node, tabs, active: Math.min(node.active, tabs.length - 1) };
    }
    const kids = node.kids.map((k) => removeTab(k, panelUid, tid)).filter(Boolean) as LayoutNode[];
    if (!kids.length)
        return null;
    const sizes = kids.length === node.kids.length ? node.sizes : kids.map(() => 100 / kids.length);
    return { ...node, kids, sizes };
}
export function setActiveTab(node: LayoutNode | null, panelUid: string, idx: number): LayoutNode | null {
    if (!node)
        return null;
    if (isPanel(node))
        return node.uid === panelUid ? { ...node, active: idx } : node;
    return { ...node, kids: node.kids.map((k) => setActiveTab(k, panelUid, idx)!) };
}
export function retab(node: LayoutNode | null, panelUid: string, tid: string, w: string): LayoutNode | null {
    if (!node)
        return null;
    if (isPanel(node)) {
        if (node.uid !== panelUid)
            return node;
        const at = node.tabs.findIndex((t) => t.tid === tid);
        if (at < 0 || node.tabs[at].w === w)
            return node;
        const tabs = node.tabs.slice();
        tabs[at] = { ...tabs[at], w };
        return { ...node, tabs, active: at };
    }
    const kids = node.kids.map((k) => retab(k, panelUid, tid, w)!);
    return kids.every((k, i) => k === node.kids[i]) ? node : { ...node, kids };
}
export function findTab(root: LayoutNode | null, panelUid: string, tid: string): Tab | null {
    const p = findByUid(root, panelUid);
    if (!p || !isPanel(p))
        return null;
    return p.tabs.find((t) => t.tid === tid) || null;
}
export function rightmostPanel(node: LayoutNode): Panel {
    return isPanel(node) ? node : rightmostPanel(node.kids[node.kids.length - 1]);
}
export type FlatTab = {
    tid: string;
    panelUid: string;
    w: string;
    idx: number;
    dup?: number;
};
export function flattenTabs(node: LayoutNode | null, out: FlatTab[] = []): FlatTab[] {
    if (!node)
        return out;
    if (isPanel(node))
        node.tabs.forEach((t, i) => out.push({ tid: t.tid, panelUid: node.uid, w: t.w, idx: i }));
    else
        node.kids.forEach((k) => flattenTabs(k, out));
    return out;
}
export function containsTid(node: LayoutNode | null, tid: string | null): boolean {
    if (!node || !tid)
        return false;
    if (isPanel(node))
        return node.tabs.some((t) => t.tid === tid);
    return node.kids.some((k) => containsTid(k, tid));
}
export function containsUid(node: LayoutNode | null, id: string | null): boolean {
    if (!node || !id)
        return false;
    if (node.uid === id)
        return true;
    if (isPanel(node))
        return false;
    return node.kids.some((k) => containsUid(k, id));
}
const thru = (n: LayoutNode): LayoutNode => (!isPanel(n) && n.kids.length === 1 ? thru(n.kids[0]) : n);
export function flatten(n: Split): {
    kids: LayoutNode[];
    shares: number[];
} {
    const total = (n.sizes || n.kids.map(() => 1)).reduce((a, b) => a + b, 0) || 1;
    const kids: LayoutNode[] = [];
    const shares: number[] = [];
    n.kids.forEach((kk, i) => {
        const k = thru(kk);
        const share = (n.sizes?.[i] ?? 1) / total;
        if (!isPanel(k) && k.dir === n.dir) {
            const sub = flatten(k);
            sub.kids.forEach((sk, j) => { kids.push(sk); shares.push(share * sub.shares[j]); });
        }
        else {
            kids.push(k);
            shares.push(share);
        }
    });
    return { kids, shares };
}
export function shape(node: LayoutNode | null): string {
    if (!node)
        return "-";
    const n = thru(node);
    if (isPanel(n))
        return `w${n.active}[${n.tabs.map((t) => t.w).join()}]`;
    const f = flatten(n);
    return `${n.dir}(${f.kids.map((k, i) => `${shape(k)}@${Math.round(f.shares[i] * 100)}`).join("|")})`;
}
export type DropResult = {
    layout: LayoutNode;
    newUid?: string;
    newTid?: string;
};
export function applyDrop(layout: LayoutNode | null, d: Drag, z: Zone): DropResult | null {
    let moving: Tab[];
    let at = z.index ?? null;
    let keepActive: number | null = null;
    let movedUid: string | null = null;
    if (d.incoming) {
        if (d.incoming.tabs.some(tab => flattenTabs(layout).some(existing => existing.tid === tab.tid)))
            return null;
        moving = d.incoming.tabs;
        keepActive = d.incoming.active;
        movedUid = findByUid(layout, d.incoming.uid) ? uid() : d.incoming.uid;
    }
    else if (d.movePanel) {
        const src = findByUid(layout, d.movePanel);
        if (!src || !isPanel(src))
            return null;
        moving = src.tabs;
        keepActive = src.active;
        movedUid = src.uid;
        layout = removeByUid(layout, d.movePanel);
    }
    else if (d.moveUid && d.tid) {
        const t = findTab(layout, d.moveUid, d.tid);
        if (!t)
            return null;
        moving = [t];
        const ownPanel = z.targetUid === d.moveUid;
        const from = ownPanel ? tabIndex(layout, d.moveUid, d.tid) : -1;
        const toward = (z.slot === "front" || z.slot === "end" ? z.slot : null)
            ?? selfTabTarget(layout, d, z.targetUid);
        if (at != null && ownPanel) {
            if (from > -1 && from < at)
                at -= 1;
        }
        else if (ownPanel && z.side === "tab" && from > -1) {
            at = toward === "end" ? null : 0;
        }
        layout = removeTab(layout, d.moveUid, d.tid);
        if (!findByUid(layout, d.moveUid))
            movedUid = d.moveUid;
    }
    else {
        moving = [mkTab(d.widget)];
    }
    if (z.targetUid !== "root" && z.targetUid !== "empty" && !findByUid(layout, z.targetUid))
        return null;
    if (z.side === "tab" && z.targetUid !== "root" && z.targetUid !== "empty") {
        const next = addTabs(layout, z.targetUid, moving, at);
        if (!next)
            return null;
        return { layout: next, newTid: moving[0].tid };
    }
    const node: Panel = movedUid == null
        ? panel(moving)
        : { ...panel(moving), uid: movedUid, active: keepActive ?? 0 };
    const newUid = node.uid;
    if (z.targetUid === "empty" || !layout)
        return { layout: node, newUid };
    if (z.targetUid === "root")
        return { layout: attachRoot(layout, z.side, node), newUid };
    return { layout: splitAt(layout, z.targetUid, z.side, node), newUid };
}
export type Preview = {
    layout: LayoutNode;
    newUid?: string;
    receivingUid?: string;
    newTid?: string;
    strip?: {
        uid: string;
        tabs: Tab[];
        tid: string;
    };
};
export function buildPreview(layout: LayoutNode | null, d: Drag, z: Zone): Preview | null {
    const res = applyDrop(layout, d, z);
    if (!res)
        return null;
    const isTabDrop = z.side === "tab" && z.targetUid !== "root" && z.targetUid !== "empty";
    if (!isTabDrop)
        return { layout: res.layout, newUid: res.newUid };
    const out: Preview = {
        layout: res.layout,
        receivingUid: z.targetUid,
        newTid: res.newTid,
    };
    if (z.slot && d.tid && layout) {
        const t = findByUid(layout, z.targetUid);
        if (t && isPanel(t)) {
            out.strip = { uid: t.uid, tabs: t.tabs, tid: d.tid };
            out.layout = layout;
        }
    }
    return out;
}

import { local_2ad1ab77a494, isGeo, type Doc, type El, type Side } from "./doc.ts";
import { route } from "./geom.ts";
export type Direction = "down" | "right";
const RANK_GAP = 80, NODE_GAP = 44;
export const flowNode = (e: El) => (isGeo(e) || e.kind === "sticky") && !e.locked && !e.hidden;
export function tidy(doc: Doc, only: string[] | null, dir: Direction): Doc | null {
    const nodes = doc.elements.filter(e => flowNode(e) && (!only || only.includes(e.id)));
    if (nodes.length < 2)
        return null;
    const ids = new Set(nodes.map(n => n.id)), byId = new Map(nodes.map(n => [n.id, n]));
    const edges = doc.elements.filter(e => local_2ad1ab77a494(e) && e.from && e.to && e.from !== e.to && ids.has(e.from) && ids.has(e.to)).map(e => [e.from!, e.to!] as const);
    const out = new Map(nodes.map(n => [n.id, [] as string[]]));
    for (const [a, b] of edges)
        out.get(a)!.push(b);
    const mark = new Map<string, 1 | 2>(), dag: [
        string,
        string
    ][] = [], back = new Set<string>();
    const reading = [...nodes].sort((a, b) => dir === "down" ? a.y - b.y || a.x - b.x : a.x - b.x || a.y - b.y);
    const visit = (v: string) => {
        mark.set(v, 1);
        for (const w of out.get(v)!) {
            if (mark.get(w) === 1) {
                dag.push([w, v]);
                back.add(`${v}>${w}`);
                continue;
            }
            dag.push([v, w]);
            if (!mark.has(w))
                visit(w);
        }
        mark.set(v, 2);
    };
    const incoming = new Set(edges.map(([, b]) => b));
    for (const n of reading)
        if (!incoming.has(n.id) && !mark.has(n.id))
            visit(n.id);
    for (const n of reading)
        if (!mark.has(n.id))
            visit(n.id);
    const preds = new Map(nodes.map(n => [n.id, [] as string[]])), succs = new Map(nodes.map(n => [n.id, [] as string[]]));
    for (const [a, b] of dag) {
        preds.get(b)!.push(a);
        succs.get(a)!.push(b);
    }
    const rank = new Map<string, number>(), indeg = new Map(nodes.map(n => [n.id, preds.get(n.id)!.length]));
    const queue = reading.filter(n => !indeg.get(n.id)).map(n => n.id);
    for (const v of queue)
        rank.set(v, 0);
    while (queue.length) {
        const v = queue.shift()!;
        for (const w of succs.get(v)!) {
            rank.set(w, Math.max(rank.get(w) ?? 0, rank.get(v)! + 1));
            indeg.set(w, indeg.get(w)! - 1);
            if (!indeg.get(w))
                queue.push(w);
        }
    }
    const ranks: string[][] = [];
    for (const n of reading) {
        const r = rank.get(n.id) ?? 0;
        (ranks[r] ??= []).push(n.id);
    }
    const pos = () => { const p = new Map<string, number>(); ranks.forEach(r => r.forEach((id, i) => p.set(id, i))); return p; };
    for (let sweep = 0; sweep < 4; sweep++) {
        const p = pos(), down = sweep % 2 === 0;
        const range = down ? ranks.map((_, i) => i).slice(1) : ranks.map((_, i) => i).reverse().slice(1);
        for (const r of range) {
            const near = (id: string) => (down ? preds : succs).get(id)!;
            const score = new Map(ranks[r].map((id, i) => { const n = near(id); return [id, n.length ? n.reduce((s, x) => s + p.get(x)!, 0) / n.length : i]; }));
            ranks[r].sort((a, b) => score.get(a)! - score.get(b)!);
        }
    }
    const main = (e: El) => dir === "down" ? e.h : e.w, cross = (e: El) => dir === "down" ? e.w : e.h;
    const first = nodes.reduce((a, b) => (dir === "down" ? a.y - b.y || a.x - b.x : a.x - b.x || a.y - b.y) <= 0 ? a : b);
    const origin = { x: first.x + first.w / 2, y: first.y };
    if (dir === "right") {
        origin.x = first.x;
        origin.y = first.y + first.h / 2;
    }
    const moved = new Map<string, {
        x: number;
        y: number;
    }>();
    let along = 0;
    for (const r of ranks) {
        if (!r?.length)
            continue;
        const size = Math.max(...r.map(id => main(byId.get(id)!)));
        const span = r.reduce((s, id) => s + cross(byId.get(id)!), 0) + NODE_GAP * (r.length - 1);
        let at = -span / 2;
        for (const id of r) {
            const e = byId.get(id)!, c = cross(e);
            const mid = at + c / 2, offset = (size - main(e)) / 2;
            moved.set(id, dir === "down" ? { x: Math.round(origin.x + mid - e.w / 2), y: Math.round(origin.y + along + offset) } : { x: Math.round(origin.x + along + offset), y: Math.round(origin.y + mid - e.h / 2) });
            at += c + NODE_GAP;
        }
        along += size + RANK_GAP;
    }
    const [fwdOut, fwdIn] = dir === "down" ? ["b", "t"] as const : ["r", "l"] as const;
    const outer = (id: string) => { const r = ranks[rank.get(id) ?? 0], i = r.indexOf(id); return i >= (r.length - 1) / 2 ? (dir === "down" ? "r" : "b") : (dir === "down" ? "l" : "t"); };
    const placed = new Map(doc.elements.map(e => [e.id, moved.has(e.id) ? { ...e, ...moved.get(e.id)! } : e]));
    const hits = (p: {
        x: number;
        y: number;
    }, q: {
        x: number;
        y: number;
    }, b: El) => {
        let t0 = 0, t1 = 1;
        const dx = q.x - p.x, dy = q.y - p.y;
        for (const [d, lo, hi] of [[dx, b.x + 2 - p.x, b.x + b.w - 2 - p.x], [dy, b.y + 2 - p.y, b.y + b.h - 2 - p.y]] as const) {
            if (Math.abs(d) < 1e-9) {
                if (lo > 0 || hi < 0)
                    return false;
                continue;
            }
            const a = lo / d, c = hi / d;
            t0 = Math.max(t0, Math.min(a, c));
            t1 = Math.min(t1, Math.max(a, c));
            if (t0 > t1)
                return false;
        }
        return true;
    };
    const clear = (e: El, fromSide: Side, toSide: Side) => {
        const pts = route({ ...e, fromSide, toSide, via: undefined }, placed).pts;
        return !nodes.some(n => n.id !== e.from && n.id !== e.to && pts.some((p, i) => i > 0 && hits(pts[i - 1], p, placed.get(n.id)!)));
    };
    const sides = (e: El): Partial<El> => {
        const a = e.from!, b = e.to!;
        if (back.has(`${a}>${b}`)) {
            const side = outer(a);
            return { fromSide: side, toSide: side };
        }
        if ((rank.get(b) ?? 0) > (rank.get(a) ?? 0)) {
            if ((rank.get(b) ?? 0) - (rank.get(a) ?? 0) > 1) {
                const A = placed.get(a)!, B = placed.get(b)!, before = dir === "down" ? A.x + A.w / 2 <= B.x + B.w / 2 : A.y + A.h / 2 <= B.y + B.h / 2;
                const [near, far]: [
                    Side,
                    Side
                ] = dir === "down" ? (before ? ["l", "r"] : ["r", "l"]) : (before ? ["t", "b"] : ["b", "t"]);
                for (const [from, to] of [[fwdOut, fwdIn], [fwdOut, near], [near, near], [far, far]] as [
                    Side,
                    Side
                ][])
                    if (clear(e, from, to))
                        return { fromSide: from, toSide: to };
            }
            return { fromSide: fwdOut, toSide: fwdIn };
        }
        return { fromSide: undefined, toSide: undefined };
    };
    return { ...doc, elements: doc.elements.map(e => moved.has(e.id) ? { ...e, ...moved.get(e.id)! }
            : local_2ad1ab77a494(e) && e.from && e.to && moved.has(e.from) && moved.has(e.to) ? { ...e, ...sides(e), via: undefined } : e) };
}

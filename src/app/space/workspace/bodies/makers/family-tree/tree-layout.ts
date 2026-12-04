import type { FamilyTreeDoc, Person } from "./model.ts";
export const CARD_W = 184, CARD_H = 76;
export type TreeNode = {
    person: Person;
    x: number;
    y: number;
    generation: number;
};
export type TreeLayout = {
    nodes: TreeNode[];
    paths: string[];
    width: number;
    height: number;
};
export function layoutFamily(doc: FamilyTreeDoc): TreeLayout {
    const roots = new Map(doc.people.map(p => [p.id, p.id]));
    const root = (id: string): string => {
        let current = id;
        while (roots.get(current) && roots.get(current) !== current)
            current = roots.get(current)!;
        return current;
    };
    const edges = doc.unions.flatMap(u => u.partners.flatMap(p => u.children.map(c => [p, c] as const)));
    const reaches = (a: string, b: string) => {
        const pending = [a], seen = new Set<string>();
        while (pending.length) {
            const next = pending.pop()!;
            if (next === b)
                return true;
            if (seen.has(next))
                continue;
            seen.add(next);
            for (const [p, c] of edges)
                if (root(p) === next)
                    pending.push(root(c));
        }
        return false;
    };
    for (const u of doc.unions) {
        if (u.partners.length !== 2)
            continue;
        const a = root(u.partners[0]), b = root(u.partners[1]);
        if (a !== b && !reaches(a, b) && !reaches(b, a))
            roots.set(b, a);
    }
    const groups = new Map<string, Person[]>();
    for (const p of doc.people) {
        const key = root(p.id);
        groups.set(key, [...(groups.get(key) ?? []), p]);
    }
    const children = new Map<string, Set<string>>(), incoming = new Map([...groups.keys()].map(k => [k, 0])), rank = new Map([...groups.keys()].map(k => [k, 0]));
    for (const [p, c] of edges) {
        const a = root(p), b = root(c), set = children.get(a) ?? new Set<string>();
        if (a === b || set.has(b))
            continue;
        set.add(b);
        children.set(a, set);
        incoming.set(b, (incoming.get(b) ?? 0) + 1);
    }
    const queue = [...groups.keys()].filter(k => !incoming.get(k));
    for (let i = 0; i < queue.length; i++)
        for (const child of children.get(queue[i]) ?? []) {
            rank.set(child, Math.max(rank.get(child) ?? 0, (rank.get(queue[i]) ?? 0) + 1));
            incoming.set(child, incoming.get(child)! - 1);
            if (!incoming.get(child))
                queue.push(child);
        }
    const levels = new Map<number, string[]>();
    for (const key of groups.keys()) {
        const r = rank.get(key) ?? 0;
        levels.set(r, [...(levels.get(r) ?? []), key]);
    }
    const centres = new Map<string, number>(), nodes: TreeNode[] = [];
    const levelWidth = (keys: string[]) => keys.reduce((n, key) => n + groups.get(key)!.length * (CARD_W + 20) + 28, 0) - 48;
    const width = Math.max(500, ...[...levels.values()].map(keys => levelWidth(keys) + 64));
    for (const [generation, original] of [...levels.entries()].sort(([a], [b]) => a - b)) {
        const desired = (key: string) => { const parents = edges.filter(([, c]) => root(c) === key).map(([p]) => centres.get(root(p))).filter((x): x is number => x !== undefined); return parents.length ? parents.reduce((a, b) => a + b, 0) / parents.length : width / 2; };
        const keys = [...original].sort((a, b) => desired(a) - desired(b));
        let x = (width - levelWidth(keys)) / 2;
        for (const key of keys) {
            const people = groups.get(key)!;
            centres.set(key, x + (people.length * (CARD_W + 20) - 20) / 2);
            for (const p of people) {
                nodes.push({ person: p, x, y: 72 + generation * 160, generation });
                x += CARD_W + 20;
            }
            x += 28;
        }
    }
    const byId = new Map(nodes.map(n => [n.person.id, n])), paths: string[] = [];
    for (const [index, u] of doc.unions.entries()) {
        const partners = u.partners.map(id => byId.get(id)).filter((p): p is TreeNode => !!p);
        if (!partners.length)
            continue;
        const points = partners.map(p => ({ x: p.x + CARD_W / 2, y: p.y + CARD_H }));
        const x = points.reduce((n, p) => n + p.x, 0) / points.length, y = Math.max(...points.map(p => p.y)) + 12 + index % 4 * 5;
        for (const p of points)
            paths.push(`M${p.x} ${p.y}V${y}H${x}`);
        for (const id of u.children) {
            const child = byId.get(id);
            if (!child)
                continue;
            const cx = child.x + CARD_W / 2, lane = Math.min(child.y - 16, y + 20);
            paths.push(`M${x} ${y}V${lane}H${cx}V${child.y}`);
        }
    }
    return { nodes, paths, width, height: Math.max(250, ...nodes.map(n => n.y + CARD_H + 40)) };
}

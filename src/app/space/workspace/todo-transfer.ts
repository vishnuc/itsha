export function todoTransferFamily<T extends {
    id: string;
    parentId?: string | null;
    blockedBy?: readonly string[];
}>(rows: readonly T[], rootId: string): T[] {
    const byId = new Map(rows.map(row => [row.id, row]));
    const root = byId.get(rootId);
    if (!root)
        return [];
    const edges = new Map(rows.map(row => [row.id, new Set<string>()]));
    for (const row of rows)
        for (const linked of [...(row.parentId && row.id !== rootId ? [row.parentId] : []), ...(row.blockedBy ?? [])]) {
            if (!byId.has(linked))
                continue;
            edges.get(row.id)!.add(linked);
            edges.get(linked)!.add(row.id);
        }
    const selected = new Set([rootId]), queue = [rootId];
    for (let index = 0; index < queue.length; index++)
        for (const id of edges.get(queue[index]) ?? []) {
            if (!selected.has(id)) {
                selected.add(id);
                queue.push(id);
            }
        }
    return rows.filter(row => selected.has(row.id));
}
export function projectTodoTransfer(rows: Record<string, any>[], payload: Record<string, any>[], request: Record<string, any>, now: number) {
    const parentId = request.parentId ?? null, roots = rows.filter(row => (row.parent_id ?? null) === parentId).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
    const at = request.anchor ? roots.findIndex(item => item.id === request.anchor) + Number(request.below) : 0;
    const moving = payload.filter(item => item.id === request.root || !item.parent_id).sort((a, b) => Number(b.id === request.root) - Number(a.id === request.root));
    const lo = roots[at - 1]?.position ?? (roots[at]?.position ?? 0) - 1024, hi = roots[at]?.position ?? lo + 1024;
    const ranks = moving.map((_, index) => lo + (hi - lo) * (index + 1) / (moving.length + 1));
    const valid = ranks.every((rank, index) => rank > (ranks[index - 1] ?? lo) && rank < hi), positions = new Map<string, number>();
    if (valid)
        moving.forEach((item, index) => positions.set(item.id, ranks[index]));
    else {
        const order = [...roots];
        order.splice(at, 0, ...moving);
        order.forEach((item, index) => positions.set(item.id, (index + 1) * 1024));
    }
    const updated = valid ? [] : roots.map(item => ({ ...item, position: positions.get(item.id) }));
    const incoming = payload.map(item => {
        let meta: Record<string, any>;
        try {
            meta = JSON.parse(item.meta || "{}");
        }
        catch {
            meta = {};
        }
        if (request.sourceOwner !== request.destinationOwner) {
            meta.by ??= request.sourceOwner;
            if (item.done_at)
                meta.doneBy ??= request.sourceOwner;
        }
        const isRoot = moving.some(root => root.id === item.id);
        if (isRoot)
            Object.assign(meta, request.placement);
        return { ...item, ...(isRoot ? { parent_id: parentId } : {}), user_id: request.destinationOwner, tool_id: request.destination,
            position: positions.get(item.id) ?? item.position, meta: JSON.stringify(meta), updated_at: now };
    });
    return { updated, incoming };
}

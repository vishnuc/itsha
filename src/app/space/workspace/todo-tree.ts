export const TODO_MAX_DEPTH = 2;
export const TODO_DEPTH_ERROR = TODO_MAX_DEPTH === 2
    ? "Subtasks cannot have their own subtasks."
    : `Tasks support up to ${TODO_MAX_DEPTH} nested levels.`;
type Node = {
    id: string;
    parentId?: string | null;
};
export function todoSubtree<T extends Node>(rows: readonly T[], id: string): T[] {
    const children = new Map<string, T[]>();
    for (const row of rows)
        if (row.parentId)
            children.set(row.parentId, [...(children.get(row.parentId) ?? []), row]);
    const root = rows.find(row => row.id === id), result: T[] = [], seen = new Set<string>(), queue = root ? [root] : [];
    for (let n = 0; n < queue.length; n++) {
        const row = queue[n];
        if (seen.has(row.id))
            continue;
        seen.add(row.id);
        result.push(row);
        queue.push(...children.get(row.id) ?? []);
    }
    return result;
}
export function todoDepth(rows: readonly Node[], id: string): number {
    const byId = new Map(rows.map(row => [row.id, row])), seen = new Set<string>();
    let at = byId.get(id), depth = 0;
    while (at) {
        if (seen.has(at.id))
            return Infinity;
        seen.add(at.id);
        depth++;
        if (!at.parentId)
            return depth;
        at = byId.get(at.parentId);
    }
    return Infinity;
}
export function todoRoot<T extends Node>(rows: readonly T[], id: string): T | undefined {
    const byId = new Map(rows.map(row => [row.id, row])), seen = new Set<string>();
    let at = byId.get(id);
    while (at?.parentId) {
        if (seen.has(at.id))
            return;
        seen.add(at.id);
        at = byId.get(at.parentId);
    }
    return at;
}
export function todoParentError(rows: readonly Node[], id: string, parentId: string | null): string | null {
    const branch = todoSubtree(rows, id);
    if (!branch.length)
        return 'That task no longer exists.';
    if (parentId !== null && !rows.some(row => row.id === parentId))
        return 'That parent task no longer exists.';
    if (branch.some(row => row.id === parentId))
        return 'A task cannot move inside itself or one of its subtasks.';
    const prefix = parentId === null ? 0 : todoDepth(rows, parentId);
    const levels = new Map<string, number>([[id, 1]]);
    for (const row of branch)
        if (row.id !== id)
            levels.set(row.id, (levels.get(row.parentId ?? "") ?? Infinity) + 1);
    const height = Math.max(...levels.values());
    return prefix + height > TODO_MAX_DEPTH ? TODO_DEPTH_ERROR : null;
}

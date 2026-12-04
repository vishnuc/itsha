import { spaceNamespace } from "./space-namespace.ts";
import type { LayoutNode } from "./tree.ts";
const KEY = "mobile_tab_groups_v2";
const MAX_TEXT = 512 * 1024;
const MAX_DEPTH = 32;
const MAX_NODES = 4096;
export const MOBILE_GROUP_MAX_PANELS = 4;
export type MobileGroup = {
    id: string;
    labelTid: string;
    layout: LayoutNode;
};
type Budget = {
    remaining: number;
};
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const identity = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 1024;
function cacheKey(userId: string, spaceId: string): string | null {
    return identity(userId) && identity(spaceId) ? spaceNamespace(userId, spaceId) + KEY : null;
}
function tree(value: unknown, budget: Budget, nodes: Set<string>, tids: Set<string>, depth = 0): LayoutNode | null {
    if (--budget.remaining < 0 || depth > MAX_DEPTH || !record(value) || !identity(value.uid) || nodes.has(value.uid))
        return null;
    nodes.add(value.uid);
    if (value.t === "w") {
        if (!Array.isArray(value.tabs) || value.tabs.length !== 1)
            return null;
        const tab: unknown = value.tabs[0];
        if (!record(tab) || !identity(tab.tid) || !identity(tab.w) || tids.has(tab.tid)
            || tids.size >= MOBILE_GROUP_MAX_PANELS)
            return null;
        tids.add(tab.tid);
        return { t: "w", uid: value.uid, tabs: [{ tid: tab.tid, w: tab.w }], active: 0 };
    }
    if (value.t !== "s" || (value.dir !== "row" && value.dir !== "col")
        || !Array.isArray(value.kids) || value.kids.length < 2 || value.kids.length > budget.remaining
        || !Array.isArray(value.sizes) || value.sizes.length !== value.kids.length)
        return null;
    const sizes: number[] = [];
    for (const size of value.sizes) {
        if (typeof size !== "number" || !Number.isFinite(size) || size <= 0)
            return null;
        sizes.push(size);
    }
    const total = sizes.reduce((sum, size) => sum + size, 0);
    if (!Number.isFinite(total))
        return null;
    const normalized = sizes.map(size => size / total * 100);
    if (normalized.some(size => !Number.isFinite(size) || size <= 0))
        return null;
    const kids: LayoutNode[] = [];
    for (const child of value.kids) {
        const next = tree(child, budget, nodes, tids, depth + 1);
        if (!next)
            return null;
        kids.push(next);
    }
    return { t: "s", uid: value.uid, dir: value.dir, kids, sizes: normalized };
}
function cleanGroups(value: unknown): MobileGroup[] | null {
    if (!Array.isArray(value) || value.length > MAX_NODES)
        return null;
    const budget = { remaining: MAX_NODES - value.length };
    const groups: MobileGroup[] = [];
    const groupIds = new Set<string>(), nodeIds = new Set<string>(), widgetTids = new Set<string>();
    for (const group of value) {
        if (!record(group) || !identity(group.id) || !identity(group.labelTid) || groupIds.has(group.id))
            return null;
        const members = new Set<string>();
        const layout = tree(group.layout, budget, nodeIds, members);
        if (!layout || !members.has(group.labelTid))
            return null;
        for (const tid of members) {
            if (widgetTids.has(tid))
                return null;
            widgetTids.add(tid);
        }
        groupIds.add(group.id);
        groups.push({ id: group.id, labelTid: group.labelTid, layout });
    }
    return groups;
}
export function loadMobileGroups(userId: string, spaceId: string): MobileGroup[] | null {
    try {
        const key = cacheKey(userId, spaceId);
        if (!key)
            return null;
        const raw = localStorage.getItem(key);
        if (!raw || raw.length > MAX_TEXT)
            return null;
        const value: unknown = JSON.parse(raw);
        return record(value) && value.version === 2 ? cleanGroups(value.groups) : null;
    }
    catch {
        return null;
    }
}
export function saveMobileGroups(userId: string, spaceId: string, groups: MobileGroup[]): boolean {
    try {
        const key = cacheKey(userId, spaceId), clean = cleanGroups(groups);
        if (!key || !clean)
            return false;
        const raw = JSON.stringify({ version: 2, groups: clean });
        if (raw.length > MAX_TEXT)
            return false;
        localStorage.setItem(key, raw);
        return true;
    }
    catch {
        return false;
    }
}

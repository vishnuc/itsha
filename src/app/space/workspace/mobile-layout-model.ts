import { MOBILE_GROUP_MAX_PANELS, type MobileGroup } from "./mobile-layout-memory.ts";
import { flattenTabs, type FlatTab, type LayoutNode } from "./tree.ts";
export type MobileGroupTab = FlatTab & {
    groupId: string;
    panelCount: number;
    members: FlatTab[];
    layout: LayoutNode;
};
export function seedMobileGroup(tab: FlatTab): MobileGroup {
    return {
        id: `mobile-tab-${tab.tid}`,
        labelTid: tab.tid,
        layout: { t: "w", uid: `mobile-preview-${tab.tid}`, active: 0, tabs: [{ tid: tab.tid, w: tab.w }] },
    };
}
function openTabs(tabs: FlatTab[]): Map<string, FlatTab> {
    const byTid = new Map<string, FlatTab>();
    for (const tab of tabs)
        if (!byTid.has(tab.tid))
            byTid.set(tab.tid, tab);
    return byTid;
}
function uniqueId(preferred: string, used: Set<string>): string {
    let id = preferred, suffix = 2;
    while (used.has(id))
        id = `${preferred}-${suffix++}`;
    used.add(id);
    return id;
}
function reconcileNode(node: LayoutNode, current: Map<string, FlatTab>, used: Set<string>, members: string[]): LayoutNode | null {
    if (node.t === "w") {
        const stored = node.tabs[0], tab = stored && current.get(stored.tid);
        if (!tab || used.has(tab.tid) || members.length >= MOBILE_GROUP_MAX_PANELS)
            return null;
        used.add(tab.tid);
        members.push(tab.tid);
        if (node.tabs.length === 1 && node.active === 0 && stored.w === tab.w)
            return node;
        return { ...node, active: 0, tabs: [{ tid: tab.tid, w: tab.w }] };
    }
    const kept: {
        node: LayoutNode;
        size: number;
    }[] = [];
    for (let i = 0; i < node.kids.length; i++) {
        const child = reconcileNode(node.kids[i], current, used, members);
        if (child)
            kept.push({ node: child, size: node.sizes[i] });
    }
    if (!kept.length)
        return null;
    if (kept.length === 1)
        return kept[0].node;
    const allKept = kept.length === node.kids.length;
    if (allKept && kept.every((child, i) => child.node === node.kids[i]))
        return node;
    const total = kept.reduce((sum, child) => sum + child.size, 0);
    return {
        ...node,
        kids: kept.map(child => child.node),
        sizes: allKept ? node.sizes : kept.map(child => child.size / total * 100),
    };
}
export function reconcileMobileGroups(groups: MobileGroup[], tabs: FlatTab[]): MobileGroup[] {
    const current = openTabs(tabs), usedTids = new Set<string>(), usedIds = new Set<string>();
    const next: MobileGroup[] = [];
    for (const group of groups) {
        const members: string[] = [];
        const layout = reconcileNode(group.layout, current, usedTids, members);
        if (!layout)
            continue;
        const labelTid = members.includes(group.labelTid) ? group.labelTid : members[0];
        const id = uniqueId(group.id, usedIds);
        next.push(layout === group.layout && labelTid === group.labelTid && id === group.id
            ? group : { ...group, id, labelTid, layout });
    }
    for (const tab of current.values()) {
        if (usedTids.has(tab.tid))
            continue;
        const group = seedMobileGroup(tab);
        group.id = uniqueId(group.id, usedIds);
        next.push(group);
        usedTids.add(tab.tid);
    }
    return next.length === groups.length && next.every((group, i) => group === groups[i]) ? groups : next;
}
export function mobileGroupTabs(groups: MobileGroup[], tabs: FlatTab[]): MobileGroupTab[] {
    const current = openTabs(tabs), result: MobileGroupTab[] = [];
    for (const group of groups) {
        const members = flattenTabs(group.layout).filter(tab => current.has(tab.tid)).map(tab => current.get(tab.tid)!);
        const label = members.find(tab => tab.tid === group.labelTid) || members[0];
        if (!label)
            continue;
        result.push({ ...current.get(label.tid)!, groupId: group.id, panelCount: members.length, members, layout: group.layout });
    }
    return result;
}

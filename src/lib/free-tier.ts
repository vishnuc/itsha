import { OSS_ALLOWED } from "../oss-flags.ts";
import appConfig from "../local/adapters/unit_cd9adae733bcf7e7.ts";
import { LOCAL_UTILITIES } from "../app/space/workspace/local-utilities.ts";
import { MAKERS, BASE_KEY_OF, LEGACY_KEYS, type ToolKind } from "../app/space/workspace/tools.ts";
import type { SpaceState } from "../app/space/workspace/space-state.ts";
import type { LayoutNode } from "../app/space/workspace/tree.ts";
export const FREE_TIER: Readonly<{
    kinds: readonly string[];
    toolsMax: number;
    itemsPerToolMax: number;
    ownedWorkspaces: number;
    toolInstancesPerWorkspace: number;
}> = { ...appConfig.freeAccount, toolsMax: appConfig.freeAccount.appsMax, toolInstancesPerWorkspace: appConfig.freeAccount.appsMax };
export const isFreeKind = (kind: string): boolean => FREE_TIER.kinds.includes(kind);
export const FREE_LIMIT = "You have reached the free account limit. Add to an existing app, remove an app you no longer use, or upgrade to Itsha Plus for more.";
export type FreeCap = {
    limit: "spaces" | "apps" | "items";
    used: number;
    max: number;
};
export const freeCap = (limit: FreeCap["limit"], used: number): FreeCap => ({ limit, used, max: limit === "spaces" ? FREE_TIER.ownedWorkspaces : limit === "apps" ? FREE_TIER.toolsMax : FREE_TIER.itemsPerToolMax });
export const isUncountedKind = (kind: string): boolean => appConfig.freeAccount.uncountedKinds.includes(kind);
export const isUncountedWidget = (key: string): boolean => isUncountedKind(key.split(":")[0]) || key === "ready:youtube" || LOCAL_UTILITIES.some(u => u.free && u.key === key);
export function countedPanels(state: SpaceState): number {
    const visit = (node: LayoutNode | null): number => !node ? 0 : node.t === "w" ? node.tabs.filter(tab => !isUncountedWidget(tab.w)).length : node.kids.reduce((n, child) => n + visit(child), 0);
    return visit(state.layout) + (state.floats ?? []).reduce((n, win) => n + visit(win), 0);
}
export const PLAN_NEEDED = "This feature comes with Itsha Plus.";
export type RefusalCode = "plan_required" | "free_limit";
export type CapCode = "limit" | "total_limit";
export class ToolRefusal extends Error {
    readonly code: RefusalCode | CapCode;
    readonly cap?: FreeCap;
    constructor(code: RefusalCode | CapCode, message?: string, cap?: FreeCap) { super(message ?? (code === "free_limit" ? FREE_LIMIT : PLAN_NEEDED)); this.code = code; this.cap = cap; }
}
const FREE_WIDGETS = new Set<string>(["local_31e06f7d89fe", "nav", "universal", "focusmusic", "exercises", "music", "videos", "library", ...LOCAL_UTILITIES.filter(u => u.free).map(u => u.key),
    ...Object.entries(LEGACY_KEYS).filter(([, v]) => isFreeKind(v.kind)).map(([key]) => key),
    ...FREE_TIER.kinds.map((kind) => BASE_KEY_OF[kind as ToolKind]).filter(Boolean)]);
const FREE_CONTENT_WIDGETS = new Set<string>(["flowchart", "drawing", "ready:youtube", "ready:text", ...MAKERS.filter(m => m.free).map(m => `ready:${m.kind}`)]);
export const isFreeWidget = (key: string): boolean => OSS_ALLOWED(key);
export function widgetKeysOf(state: SpaceState): Set<string> {
    const keys = new Set<string>();
    const visit = (node: LayoutNode | null) => {
        if (!node)
            return;
        if (node.t === "w")
            for (const tab of node.tabs)
                keys.add(tab.w);
        else
            for (const child of node.kids)
                visit(child);
    };
    visit(state.layout);
    for (const win of state.floats ?? [])
        visit(win);
    return keys;
}

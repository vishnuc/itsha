import appConfig from "../../../local/adapters/unit_cd9adae733bcf7e7.ts";
import type { LayoutNode, Panel } from "./tree.ts";
export const WORKSPACE_PANELS_MAX = appConfig.workspaceRules.panelsPerWorkspace;
export const PANEL_TABS_MAX = appConfig.workspaceRules.tabsPerPanel;
export const WORKSPACE_TABS_MAX = Math.max(...Object.values(appConfig.plans).map(plan => plan.toolInstancesPerWorkspace));
export const WORKSPACE_CAPACITY_HINT = "Unlimited local apps and tabs.";
export function capacityPanels(node: LayoutNode | null): Panel[] {
    return !node ? [] : node.t === 'w' ? [node] : node.kids.flatMap(capacityPanels);
}
const tabCount = (panels: readonly Panel[]) => panels.reduce((n, p) => n + p.tabs.length, 0);
export function capacityIssue(before: readonly Panel[], after: readonly Panel[]): string | null {
    if (tabCount(after) > WORKSPACE_TABS_MAX && tabCount(after) > tabCount(before))
        return `This space is limited to ${WORKSPACE_TABS_MAX} apps. Close an app to add another.`;
    if (after.length > WORKSPACE_PANELS_MAX && after.length > before.length)
        return `This space has ${WORKSPACE_PANELS_MAX} panels. Add a tab to a panel with room.`;
    const old = new Map(before.map(p => [p.uid, p.tabs.length]));
    if (after.some(p => p.tabs.length > PANEL_TABS_MAX && p.tabs.length > (old.get(p.uid) ?? 0)))
        return `This panel has ${PANEL_TABS_MAX} tabs. Choose another panel.`;
    return null;
}
export function additionIssue(panels: readonly Panel[], host?: string | null): string | null {
    if (tabCount(panels) >= WORKSPACE_TABS_MAX)
        return `This space is limited to ${WORKSPACE_TABS_MAX} apps. Close an app to add another.`;
    if (host && (panels.find(p => p.uid === host)?.tabs.length ?? 0) >= PANEL_TABS_MAX)
        return `This panel has ${PANEL_TABS_MAX} tabs. Choose another panel.`;
    return null;
}
export function additionPanel(panels: readonly Panel[], host?: string | null): Panel | undefined {
    const requested = host ? panels.find(p => p.uid === host) : undefined;
    if (requested)
        return requested;
    if (panels.length < WORKSPACE_PANELS_MAX)
        return undefined;
    return panels.filter(p => p.tabs.length < PANEL_TABS_MAX)
        .reduce<Panel | undefined>((best, p) => !best || p.tabs.length < best.tabs.length ? p : best, undefined);
}

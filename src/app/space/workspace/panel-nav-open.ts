import { local_2eab3319725a } from "../../../local/adapters/unit_8d4d634ab5cefb83.ts";
import { me } from "../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { isGuest } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import { guestNetworkAccount } from "../../../local/adapters/unit_aabb23877d28438c.ts";
import { currentNamespace, loadLayout, loadFloats } from "./persist.ts";
import type { LayoutNode } from "./tree.ts";
import { bindTool, panelOf, tabOf } from "../../../local/adapters/unit_fe570c1505e40a82.ts";
import { spaceAccess } from "./space-access.ts";
import { toolKey, type ToolSummary } from "./tools.ts";
import { navKey, navTarget } from "./panel-nav.ts";
import type { WidgetState } from "./widget-state.ts";
import { loadBody, readyBody } from "./bodies/loaders.ts";
import { preloadWidgetBodies, ToolHome } from "./panel-gates.tsx";
import { warmFamilyHome } from "./bodies/family-home-module.ts";
import { local_53da257d2a71, local_351e152e5976 } from "../../../local/adapters/unit_bb9011dbe6a5affd.ts";
import { panelNavigationIntents } from "./panel-navigation-intent.ts";
export function showTool(widget: {
    update: (patch: Partial<WidgetState>) => void;
}, tool: Pick<ToolSummary, "kind" | "id" | "preset" | "basedOn">, el: Element, created = false) {
    const key = toolKey(tool);
    const bodyKey = tool.kind === "note" && (tool.preset === "voice" || tool.basedOn === "voice") ? "voice-notes" : key;
    warmFamilyHome();
    afterBodyReady(el, created || !!readyBody(bodyKey) && ToolHome.isReady(), () => preloadWidgetBodies([bodyKey], true, true), (panel, tab) => {
        if (spaceAccess().access === "owner")
            widget.update({ toolId: undefined, home: false });
        bindTool(key, panel, tab);
    });
}
function afterBodyReady(el: Element, ready: boolean, prepare: () => Promise<unknown>, open: (panel: string, tab: string) => void) {
    const host = el.closest("[data-tw-tid]"), panel = panelOf(el), tab = tabOf(el);
    if (!host || !panel || !tab)
        return;
    panelNavigationIntents.delete(host);
    if (ready) {
        open(panel, tab);
        return;
    }
    const scope = currentNamespace(), intent = {};
    panelNavigationIntents.set(host, intent);
    const finish = () => {
        if (panelNavigationIntents.get(host) !== intent)
            return;
        panelNavigationIntents.delete(host);
        if (scope === currentNamespace() && el.isConnected && el.getClientRects().length && panelOf(el) === panel && tabOf(el) === tab)
            open(panel, tab);
    };
    void prepare().then(finish, finish);
}
const origins = new Map<string, string>();
export const rememberNavOrigin = (tabId: string | undefined, level: string) => {
    if (tabId)
        origins.set(tabId, level);
};
export const navOriginOf = (tabId: string | undefined) => tabId ? origins.get(tabId) ?? null : null;
const lefts = new Map<string, string>();
export const local_9b9e44f984bb = (key: string) => "";
const readyStorageKey = () => { const account = isGuest() ? guestNetworkAccount() || me() : me(); return account ? `local_07ed0501702c:${account}` : null; };
export function local_2aa45f3c2054(): string[] {
    try {
        const k = readyStorageKey(), raw: unknown = k ? JSON.parse(localStorage.getItem(k) ?? "[]") : [];
        return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string" && !!local_2eab3319725a(local_9b9e44f984bb(v))).slice(0, 30) : [];
    }
    catch {
        return [];
    }
}
export function local_fef46921bd0c(): string[] {
    const keys: string[] = [];
    const walk = (node: LayoutNode | null | undefined) => {
        if (!node)
            return;
        if (node.t === "w") {
            for (const tab of node.tabs)
                if (local_2eab3319725a(local_9b9e44f984bb(tab.w)))
                    keys.push(tab.w);
        }
        else
            node.kids.forEach(walk);
    };
    walk(loadLayout());
    for (const win of loadFloats() ?? [])
        walk(win);
    return keys;
}
export const rememberNavLeft = (tabId: string | undefined, key: string) => {
    if (tabId)
        lefts.set(`${readyStorageKey() ?? ""}:${tabId}`, key);
    const id = local_9b9e44f984bb(key);
    if (!local_2eab3319725a(id))
        return;
    try {
        const k = readyStorageKey();
        if (k)
            localStorage.setItem(k, JSON.stringify([key, ...local_2aa45f3c2054().filter(v => local_9b9e44f984bb(v) !== id)].slice(0, 30)));
    }
    catch { }
};
export const navLeftOf = (tabId: string | undefined) => tabId ? lefts.get(`${readyStorageKey() ?? ""}:${tabId}`) ?? null : null;
const local_19433c37b13a = (key: string) => ["root", "mine", "local_eea82f53ecae", "local_e3c260f121aa"].includes(navTarget(key) ?? "");
const preparePanel = (key: string) => Promise.all([loadBody(key), local_19433c37b13a(key) ? local_53da257d2a71() : undefined]);
export const warmPanelDestination = (key: string) => { void preparePanel(key).catch(() => { }); };
export function showPanelDestination(key: string, el: Element) {
    afterBodyReady(el, !!readyBody(key) && (!local_19433c37b13a(key) || !!local_351e152e5976()), () => preparePanel(key), (panel, tab) => bindTool(key, panel, tab));
}
export const showLevel = (to: string, el: Element) => showPanelDestination(navKey(to), el);

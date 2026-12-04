"use client";
import { preloadWidgetBodies } from "./workspace/panel-gates.tsx";
import { hasBody, warmBodies } from "./workspace/bodies/loaders.ts";
import { warmBootTool } from "./boot-tool-reads.ts";
import type { Space } from "./workspace/spaces.ts";
import { BASE_KEY_OF, LEGACY_KEYS, PRESET_REF, createTarget, instanceOf, isDocKind, type ToolSummary } from "./workspace/tools.ts";
import type { LayoutNode, Tab } from "./workspace/tree.ts";
import { bootSnapshot } from "./boot-state.ts";
import { loadMobileGroups } from "./workspace/mobile-layout-memory.ts";
const note = (preset: string) => preset === "voice" ? "voice-notes"
    : ["affirmations", "local_4e904c2bdd61", "musicplayer"].includes(preset) ? preset : "notes";
function selectedSpace(rows: Space[], owner: string): Space | undefined {
    const params = new URLSearchParams(location.search), link = params.get("weblink"), requested = params.get("space") ?? params.get("only");
    let saved: string | null = null;
    try {
        saved = localStorage.getItem(`itsha_ws_${owner}_active`);
    }
    catch { }
    return (link ? rows.find(row => row.access === "owner" && row.webLink?.slug === link) : undefined)
        ?? rows.find(row => row.id === requested) ?? rows.find(row => row.id === saved) ?? rows[0];
}
function visible(space: Pick<Space, "state" | "id">, owner: string): Tab[] {
    const { state } = space, active: Tab[] = [], all: Tab[] = [];
    let grouped = document.documentElement.hasAttribute("data-space-phone");
    let mode = grouped ? state.mode : "tiled";
    try {
        const navigation = JSON.parse(localStorage.getItem(`itsha_space_navigation_v1_${owner}`) ?? "null");
        const override = navigation?.spaceViews?.[space.id];
        const view = (override === "tabbed" ? "deck" : override) ?? navigation?.defaultView;
        if (view === "deck" || view === "tabbed") {
            grouped = true;
            mode = state.mode;
        }
        if (view === "tiled" || view === "floating")
            mode = view;
        if (view === "deck" && !document.documentElement.hasAttribute("data-space-phone"))
            return [];
    }
    catch { }
    const take = (tree: LayoutNode | null) => {
        if (!tree)
            return;
        if (tree.t === "w") {
            all.push(...tree.tabs);
            const tab = tree.tabs[Math.min(Math.max(0, tree.active), tree.tabs.length - 1)];
            if (tab)
                active.push(tab);
        }
        else
            tree.kids.forEach(take);
    };
    if (mode === "floating" && state.floats?.length)
        state.floats.forEach(take);
    else if (state.layout)
        take(state.layout);
    else
        state.floats?.forEach(take);
    if (!grouped)
        return active;
    const live = new Map(all.map(tab => [tab.tid, tab]));
    const collect = (node: LayoutNode) => {
        if (node.t === "w")
            for (const tab of node.tabs) {
                if (!live.has(tab.tid))
                    live.set(tab.tid, tab);
            }
        else
            node.kids.forEach(collect);
    };
    if (state.layout)
        collect(state.layout);
    state.floats?.forEach(collect);
    for (const group of loadMobileGroups(owner, space.id) ?? []) {
        const picked: Tab[] = [];
        const walk = (node: LayoutNode) => {
            if (node.t === "w")
                for (const tab of node.tabs) {
                    const current = live.get(tab.tid);
                    if (current)
                        picked.push(current);
                }
            else
                node.kids.forEach(walk);
        };
        walk(group.layout);
        if (picked.length)
            return picked;
    }
    const first = all.find(tab => tab.tid === state.mobileOrder[0]) ?? all[0];
    return first ? [first] : [];
}
export function warmOpening(space: Pick<Space, "state" | "id" | "access">, owner: string, current: () => boolean = () => true): Promise<void> {
    const tabs = visible(space, owner), keys = new Set<string>();
    const bindings: {
        kind: string;
        id: string | null;
        preset: string;
        personal: boolean;
    }[] = [];
    let home = false;
    for (const tab of tabs) {
        const widget = space.state.widgets?.[tab.tid], base = tab.w.split(":", 1)[0], legacy = LEGACY_KEYS[base];
        if (!legacy) {
            if (hasBody(tab.w))
                keys.add(tab.w);
            continue;
        }
        home = true;
        if (widget?.home === true)
            continue;
        const selected = widget?.toolId ?? instanceOf(tab.w);
        if (!selected && (createTarget(tab.w) || isDocKind(legacy.kind)))
            continue;
        const ref = tab.w.slice(base.length + 1), preset = ref.startsWith(PRESET_REF) ? ref.slice(PRESET_REF.length) : legacy.preset;
        if (legacy.kind !== "note")
            keys.add(BASE_KEY_OF[legacy.kind]);
        else if (!selected) {
            keys.add(note(preset));
        }
        bindings.push({ kind: legacy.kind, id: selected?.split("~", 1)[0] ?? null, preset, personal: widget?.share === "person" });
    }
    if (!tabs.length)
        return Promise.resolve();
    const first = preloadWidgetBodies(keys, home, true);
    const boot = window.__itshaBootReads;
    const directory = boot?.account === owner ? boot.tools : undefined;
    const extra = directory?.then(async (response) => {
        if (!boot || !response.ok || !current() || window.__itshaBootReads !== boot || boot.tools !== directory || bootSnapshot().phase !== "loading")
            return;
        const data = await response.clone().json() as {
            tools?: ToolSummary[];
        };
        if (!current() || window.__itshaBootReads !== boot || boot.tools !== directory || bootSnapshot().phase !== "loading")
            return;
        const byId = new Map((data.tools ?? []).map(tool => [tool.id, tool]));
        const resolved = new Set<string>();
        for (const { kind, id, preset, personal } of bindings) {
            const tool = id ? byId.get(id) : space.access === "owner" && !personal ? data.tools?.find(row => row.kind === kind && row.preset === preset) : undefined;
            if (!tool || tool.kind !== kind)
                continue;
            if (kind === "note")
                resolved.add(note(tool.preset === "voice" || tool.basedOn === "voice" ? "voice" : tool.basedOn ?? tool.preset));
            if (!isDocKind(kind))
                warmBootTool(owner, kind, tool.id);
        }
        await warmBodies(resolved);
    }).catch(() => { });
    return Promise.all([first, extra]).then(() => undefined);
}
export function startEarlyBodyWarmup() {
    let live = true, started: Window["__itshaBootReads"];
    const start = () => {
        const boot = window.__itshaBootReads, inventory = boot?.inventory;
        if (!boot || !inventory || started === boot || bootSnapshot().phase !== "loading")
            return;
        started = boot;
        try {
            if (localStorage.getItem("itsha-guest") === "1")
                return;
        }
        catch { }
        const current = () => live && window.__itshaBootReads === boot && boot.inventory === inventory && bootSnapshot().phase === "loading";
        void inventory.then(async (response) => {
            if (!response.ok || !current())
                return;
            const data = await response.clone().json() as {
                spaces?: Space[];
            };
            if (!current())
                return;
            const space = selectedSpace(data.spaces ?? [], boot.account);
            if (!space)
                return;
            try {
                const meta = JSON.parse(localStorage.getItem(`itsha_ws_${boot.account}_${space.id}_meta`) ?? "null");
                if (space.access === "owner" && (meta?.dirty || meta && meta.rev !== space.rev))
                    return;
            }
            catch {
                return;
            }
            boot.warmSpaceId = space.id;
            boot.warmStartedAt = performance.now();
            void warmOpening(space, boot.account, current);
        }).catch(() => { });
    };
    window.addEventListener("itsha-boot-reads", start);
    start();
    return () => { live = false; window.removeEventListener("itsha-boot-reads", start); };
}

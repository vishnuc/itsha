import { cleanName, starterState, type SpaceState } from "./space-state.ts";
import { flattenTabs, leaf, panel, mkTab, uid, type LayoutNode, type Tab } from "./tree.ts";
import { baseKey } from "./modules.ts";
import { isItshaKey } from "./widget-state.ts";
import { LEGACY_KEYS, legacyDocKind, presetIn, presetName, type ToolSummary } from "./tools.ts";
export const SPACE_TEMPLATES = [
    { id: "local_3e860f41a5ea", name: "Local_f1b7505afa5c", description: "Local_454054245c13", includes: ["Local_ef5b4049bb36", "Local_bd104d1b98d0", "Local_28c7d3f8b75d"], icon: "M21 11a7 7 0 0 1-7 7H7l-4 3V6a3 3 0 0 1 3-3h8a7 7 0 0 1 7 8Z" },
    { id: "lifestyle", name: "Lifestyle", description: "Your everyday lists and routines.", includes: ["To-do", "Grocery", "Reminders", "Habits"], icon: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" },
    { id: "productivity", name: "Productivity", description: "Plan the work, capture ideas and make time to focus.", includes: ["Tasks", "Planner", "Notes", "Pomodoro"], icon: "M4 7l2 2 3-4M4 17l2 2 3-4M13 8h7M13 17h7" }
] as const;
export type SpaceTemplateId = typeof SPACE_TEMPLATES[number]["id"];
export const isSpaceTemplate = (id: unknown): id is SpaceTemplateId => SPACE_TEMPLATES.some(t => t.id === id);
const split = (dir: "row" | "col", kids: LayoutNode[], sizes: number[]): LayoutNode => ({ t: "s", uid: uid(), dir, kids, sizes });
export function templateState(id: SpaceTemplateId): SpaceState {
    let layout: LayoutNode;
    if (id === "local_3e860f41a5ea")
        layout = split("row", [leaf("local_2e4b9cc2428b"), split("col", [leaf("local_2e4b9cc2428b:local_2e4b9cc2428b"), leaf("local_2e4b9cc2428b:new")], [52, 48])], [62, 38]);
    else if (id === "lifestyle")
        layout = split("col", [
            split("row", [leaf("todo"), leaf("grocery")], [50, 50]),
            split("row", [leaf("reminders"), leaf("tracker:preset:habits")], [50, 50])
        ], [52, 48]);
    else
        layout = split("row", [
            split("col", [leaf("todo:preset:project"), leaf("notes:preset:pages")], [62, 38]),
            split("col", [leaf("planner:preset:week"), leaf("timer:preset:pomodoro")], [66, 34])
        ], [55, 45]);
    return { ...starterState(), layout, compact: true, widgets: {} };
}
export function panelsLayout(tabs: Tab[]): LayoutNode | null {
    const even = (dir: "row" | "col", kids: LayoutNode[]): LayoutNode => kids.length === 1 ? kids[0] : split(dir, kids, kids.map(() => 100 / kids.length));
    const tiles = tabs.map(t => panel([t])), half = Math.ceil(tiles.length / 2);
    return tiles.length ? even("col", (tiles.length > 3 ? [tiles.slice(0, half), tiles.slice(half)] : [tiles]).map(row => even("row", row))) : null;
}
export function templatePanelLabel(key: string): string {
    const [base, ref, preset] = key.split(":"), legacy = LEGACY_KEYS[base];
    if (base === "local_31e06f7d89fe")
        return "Local_7520d9e41447";
    if (base === "local_2e4b9cc2428b")
        return ref === "local_2e4b9cc2428b" ? "Local_bd104d1b98d0" : ref === "new" ? "Local_28c7d3f8b75d" : "Local_ef5b4049bb36";
    return legacy ? presetName(legacy.kind, preset ?? legacy.preset) : base;
}
export function plannedSpace(template: unknown, labels: readonly string[]): {
    layout: LayoutNode;
    names: Map<string, string>;
} | null {
    if (template === "starter" || isSpaceTemplate(template)) {
        const layout = (template === "starter" ? starterState() : templateState(template)).layout;
        return layout ? { layout, names: new Map(flattenTabs(layout).map(tab => [tab.tid, templatePanelLabel(tab.w)])) } : null;
    }
    const tabs = labels.map(() => mkTab("panel")), layout = panelsLayout(tabs);
    return layout ? { layout, names: new Map(tabs.map((tab, i) => [tab.tid, labels[i]])) } : null;
}
export const SHAREABLE_SPACES_KEY = "shareable_space_ids";
export function shareableIds(value: unknown): string[] | undefined {
    if (!Array.isArray(value) || value.length > 12 || value.some(v => typeof v !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(v)))
        return undefined;
    return [...new Set(value)];
}
type RecipeNode = {
    tabs: string[];
    active: number;
} | {
    direction: "row" | "col";
    children: RecipeNode[];
    sizes: number[];
};
export type SharedLayout = {
    v: 1;
    name: string;
    layout: RecipeNode;
};
export const SHARE_TOKEN_MAX = 16000;
const TOOL_BASES = new Set(["todo", "grocery", "reminders", "planner", "tracker", "notes", "timer", "workout"]);
const Local_b5f2e3c8306a = new Set(["p_spanish", "p_tutor", "p_meditation", "p_meals", "p_writing"]);
function publicKey(key: string): string | null {
    const base = baseKey(key), suffix = key.slice(base.length + 1);
    if (base === "profile")
        return base;
    if (base === "flowchart" || base === "drawing")
        return base;
    if (TOOL_BASES.has(base)) {
        const preset = suffix.startsWith("preset:") ? suffix.slice(7) : "";
        return preset && presetIn(LEGACY_KEYS[base].kind, preset) ? `${base}:preset:${preset}` : base;
    }
    if (base === "local_2e4b9cc2428b")
        return ["local_2e4b9cc2428b", "new"].includes(suffix) ? `local_2e4b9cc2428b:${suffix}` : "local_2e4b9cc2428b";
    if (base === "room")
        return "local_2e4b9cc2428b";
    if (base === "ready")
        return !!legacyDocKind(key) ? key : null;
    if (["local_31e06f7d89fe", "img", "vid"].includes(base)) {
        const local_9372c470eead = suffix.split("~")[0];
        return /^m_[a-z0-9][a-z0-9-]{0,63}$/i.test(local_9372c470eead) ? `${base}:${local_9372c470eead}` : base === "local_31e06f7d89fe" ? "local_31e06f7d89fe" : null;
    }
    if (base === "local_ac7c16fba407")
        return Local_b5f2e3c8306a.has(suffix.split("~")[0]) ? `local_ac7c16fba407:${suffix.split("~")[0]}` : null;
    return null;
}
export function makeSharedLayout(name: string, state: SpaceState, tools: ToolSummary[] = []): SharedLayout | null {
    function visit(n: LayoutNode): RecipeNode | null {
        if (n.t === "w") {
            const tabs = n.tabs.map(t => {
                const selected = tools.find(tool => tool.id === (state.widgets?.[t.tid]?.toolId ?? t.w.split(":")[1]));
                let key = t.w;
                if (isItshaKey(key))
                    return null;
                if (selected && TOOL_BASES.has(baseKey(key)))
                    key = `${baseKey(key)}:preset:${selected.preset}`;
                const safe = publicKey(key);
                return safe;
            }).filter((w): w is string => !!w);
            return tabs.length ? { tabs, active: Math.min(n.active, tabs.length - 1) } : null;
        }
        const kept = n.kids.map((child, i) => ({ node: visit(child), size: n.sizes[i] })).filter(x => x.node);
        if (!kept.length)
            return null;
        if (kept.length === 1)
            return kept[0].node;
        return { direction: n.dir, children: kept.map(x => x.node!), sizes: kept.map(x => x.size) };
    }
    const source = state.mode === "floating" && state.floats?.length ? split("row", state.floats, state.floats.map(() => 1)) : state.layout;
    const layout = source ? visit(source) : null;
    return layout ? { v: 1, name: cleanName(name), layout } : null;
}
export function encodeSharedLayout(layout: SharedLayout): string {
    const bytes = new TextEncoder().encode(JSON.stringify(layout));
    const token = btoa(Array.from(bytes, b => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    if (token.length > SHARE_TOKEN_MAX)
        throw new Error("This layout is too large to share as a link.");
    return token;
}
export function decodeSharedLayout(token: unknown): SharedLayout | null {
    if (typeof token !== "string" || !token.length || token.length > SHARE_TOKEN_MAX || !/^[a-zA-Z0-9_-]+$/.test(token))
        return null;
    try {
        const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(token.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0))));
        if (!parsed || parsed.v !== 1 || typeof parsed.name !== "string")
            return null;
        let count = 0, itsha = 0;
        function read(value: unknown, depth: number): RecipeNode | null {
            if (depth > 12 || ++count > 80 || !value || typeof value !== "object")
                return null;
            const n = value as Record<string, unknown>;
            if (Array.isArray(n.tabs)) {
                if (!n.tabs.length || n.tabs.length > 20)
                    return null;
                const tabs: string[] = [];
                for (const w of n.tabs) {
                    if (typeof w !== "string" || publicKey(w) !== w || (w === "local_31e06f7d89fe" && ++itsha > 1))
                        return null;
                    tabs.push(w);
                }
                return { tabs, active: typeof n.active === "number" && Number.isInteger(n.active) ? Math.max(0, Math.min(n.active, tabs.length - 1)) : 0 };
            }
            if (!["row", "col"].includes(n.direction as string) || !Array.isArray(n.children) || !n.children.length || n.children.length > 20 || !Array.isArray(n.sizes) || n.sizes.length !== n.children.length || n.sizes.some(s => typeof s !== "number" || !Number.isFinite(s) || s <= 0 || s > 10000))
                return null;
            const children = n.children.map(child => read(child, depth + 1));
            if (children.some(c => !c))
                return null;
            return { direction: n.direction as "row" | "col", children: children as RecipeNode[], sizes: n.sizes as number[] };
        }
        const layout = read(parsed.layout, 0);
        return layout ? { v: 1, name: cleanName(parsed.name), layout } : null;
    }
    catch {
        return null;
    }
}
export function sharedLayoutState(shared: SharedLayout): SpaceState {
    const expand = (n: RecipeNode): LayoutNode | null => {
        if ("tabs" in n) {
            const tabs = n.tabs.filter(key => !isItshaKey(key));
            return tabs.length ? { ...panel(tabs.map(mkTab)), active: Math.min(n.active, tabs.length - 1) } : null;
        }
        const kept = n.children.map((child, i) => ({ node: expand(child), size: n.sizes[i] })).filter(child => child.node);
        return kept.length === 1 ? kept[0].node : kept.length ? split(n.direction, kept.map(child => child.node!), kept.map(child => child.size)) : null;
    };
    return { ...starterState(), layout: expand(shared.layout), compact: true, widgets: {} };
}

import appConfig from "../../../local/adapters/unit_cd9adae733bcf7e7.ts";
import type { FloatWin } from "./floats.ts";
import { sanitizeWidgets } from "./widget-state.ts";
import { mkTab, panel, uid, type LayoutNode, type Panel, type Split } from "./tree.ts";
export type SpaceMode = "tiled" | "floating";
export * from "./appearance-state.ts";
import { isHero, plainFace, sanitizeFace, THEMES_MAX, THEME_NAME_MAX, type ThemeSpec, type ThemeFace } from "./appearance-state.ts";
export function sanitizeThemes(v: unknown): ThemeSpec[] {
    if (!Array.isArray(v))
        return [];
    const out: ThemeSpec[] = [];
    for (const raw of v) {
        if (!raw || typeof raw !== "object")
            continue;
        const o = raw as Record<string, unknown>;
        const legacy = !o.light && !o.dark;
        if (legacy && !isHero(o.hero))
            continue;
        out.push({
            name: cleanName(o.name, "Theme").slice(0, THEME_NAME_MAX),
            light: sanitizeFace(legacy ? o : o.light),
            dark: sanitizeFace(legacy ? o : o.dark),
        });
        if (out.length >= THEMES_MAX)
            break;
    }
    return out;
}
export type SpaceState = {
    widgets?: import("./widget-state.ts").WidgetStates;
    layout: LayoutNode | null;
    floats: FloatWin[] | null;
    autoArrange?: boolean;
    mode: SpaceMode;
    compact: boolean;
    mobileOrder: string[];
    light: ThemeFace;
    dark: ThemeFace;
    ownLook?: true;
};
export function starterLayout(profile?: {
    goal?: string;
} | null): LayoutNode {
    void profile;
    const todo = panel([mkTab("todo")]);
    const grocery = panel([mkTab("grocery")]);
    const reminders = panel([mkTab("reminders")]);
    const top: Split = { t: "s", uid: uid(), dir: "row", kids: [todo, grocery], sizes: [50, 50] };
    return { t: "s", uid: uid(), dir: "col", kids: [top, reminders], sizes: [52, 48] };
}
export function emptyState(): SpaceState {
    return {
        widgets: {},
        layout: null,
        floats: [],
        mode: "tiled",
        compact: true,
        mobileOrder: [],
        light: plainFace(),
        dark: plainFace(),
    };
}
export function starterState(profile?: {
    goal?: string;
} | null): SpaceState {
    return { ...emptyState(), layout: starterLayout(profile), floats: null };
}
const MAX_LAYOUT_DEPTH = 64;
type StoredNode = Partial<Omit<Panel, "t"> & Omit<Split, "t">> & {
    t?: unknown;
};
export function sanitize(n: unknown): LayoutNode | null {
    const seen = new WeakSet<object>();
    const panelAt = (node: Partial<Panel>): Panel | null => {
        const tabs = Array.isArray(node.tabs)
            ? node.tabs.filter(t => t && typeof t.tid === "string" && typeof t.w === "string") : [];
        if (!tabs.length)
            return null;
        const active = typeof node.active === "number" ? Math.max(0, Math.min(node.active, tabs.length - 1)) : 0;
        return { t: "w", uid: typeof node.uid === "string" ? node.uid : uid(), tabs, active };
    };
    const foldTail = (raw: object): Panel | null => {
        const stack: unknown[] = [raw], tabs: Panel["tabs"] = [];
        let active = 0;
        while (stack.length) {
            const value = stack.pop();
            if (!value || typeof value !== "object" || seen.has(value))
                continue;
            seen.add(value);
            const node = value as StoredNode;
            if (node.t === "w") {
                const p = panelAt(node as Partial<Panel>);
                if (p) {
                    if (!tabs.length)
                        active = p.active ?? 0;
                    for (const tab of p.tabs)
                        tabs.push(tab);
                }
            }
            else if (node.t === "s" && Array.isArray(node.kids)) {
                for (let i = node.kids.length - 1; i >= 0; i--)
                    stack.push(node.kids[i]);
            }
        }
        const id = (raw as Partial<Split>).uid;
        return tabs.length ? { t: "w", uid: typeof id === "string" ? id : uid(), tabs, active } : null;
    };
    const visit = (raw: unknown, depth: number): LayoutNode | null => {
        if (!raw || typeof raw !== "object" || seen.has(raw))
            return null;
        const node = raw as StoredNode;
        if (node.t === "s" && depth >= MAX_LAYOUT_DEPTH)
            return foldTail(raw);
        seen.add(raw);
        if (node.t === "w")
            return panelAt(node as Partial<Panel>);
        if (node.t !== "s")
            return null;
        const kids = Array.isArray(node.kids) ? node.kids.map(child => visit(child, depth + 1)).filter((child): child is LayoutNode => !!child) : [];
        if (!kids.length)
            return null;
        if (kids.length === 1)
            return kids[0];
        const dir = node.dir === "col" ? "col" : "row";
        const sizes = Array.isArray(node.sizes) && node.sizes.length === kids.length
            && node.sizes.every(s => typeof s === "number" && s > 0)
            ? node.sizes : kids.map(() => 100 / kids.length);
        return { t: "s", uid: typeof node.uid === "string" ? node.uid : uid(), dir, kids, sizes };
    };
    return visit(n, 0);
}
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export function sanitizeFloat(v: unknown): FloatWin | null {
    const p = sanitize(v);
    if (!p || p.t !== "w")
        return null;
    const g = v as Partial<FloatWin>;
    if (!finite(g.x) || !finite(g.y) || !finite(g.w) || !finite(g.h))
        return null;
    if (g.w <= 0 || g.h <= 0)
        return null;
    return { ...p, x: g.x, y: g.y, w: g.w, h: g.h };
}
export function sanitizeState(v: unknown): SpaceState {
    const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
    const base = starterState();
    const flat = !o.light && !o.dark;
    const keys: Record<string, string> = {};
    const collect = (node: LayoutNode | null) => {
        if (!node)
            return;
        if (node.t === "w")
            for (const tab of node.tabs)
                keys[tab.tid] = tab.w;
        else
            node.kids.forEach(collect);
    };
    const layout = "layout" in o ? (o.layout === null ? null : sanitize(o.layout) ?? base.layout) : base.layout;
    const floats = Array.isArray(o.floats) ? o.floats.map(sanitizeFloat).filter(Boolean) as FloatWin[] : null;
    collect(layout);
    floats?.forEach(collect);
    return {
        widgets: sanitizeWidgets(o.widgets, keys),
        layout,
        floats,
        ...(o.autoArrange === false ? { autoArrange: false } : {}),
        mode: o.mode === "floating" ? "floating" : "tiled",
        compact: o.compact !== false,
        mobileOrder: Array.isArray(o.mobileOrder)
            ? o.mobileOrder.filter((t): t is string => typeof t === "string")
            : [],
        light: sanitizeFace(flat ? o : o.light),
        dark: sanitizeFace(flat ? o : o.dark),
        ...(o.ownLook === true ? { ownLook: true as const } : {}),
    };
}
export function withLook(state: SpaceState, light: unknown, dark: unknown): SpaceState {
    if (!light || typeof light !== "object" || !dark || typeof dark !== "object")
        return state;
    return { ...state, light: sanitizeFace(light), dark: sanitizeFace(dark) };
}
export const SPACE_NAME_MAX = 40;
export function cleanName(v: unknown, fallback = "Untitled space"): string {
    const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, SPACE_NAME_MAX) : "";
    return s || fallback;
}
export const DEFAULT_SPACE_NAME = "Default Space";
export const SPACES_MAX = Math.max(...Object.values(appConfig.plans).map(plan => plan.ownedWorkspaces));
export const STATE_MAX_BYTES = appConfig.toolDataLimits.workspaceStateBytes;

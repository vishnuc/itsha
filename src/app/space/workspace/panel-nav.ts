import { byKey } from "./modules.ts";
import { PICKER_GROUPS, type PickerGroup } from "./picker-catalog.ts";
import { savedWidgetGroup } from "./widget-groups.ts";
import { MAKERS, DEFAULT_PRESET, KIND_ICON, PRESETS_OF, offeredPresets, templateOf, type ToolKind, type ToolOptions } from "./tools.ts";
export type WidgetGroup = Exclude<PickerGroup, "mine" | "local_eea82f53ecae" | "local_8edcc26c0f6c">;
export type NavGroup = "tools" | "utilities" | `group-${WidgetGroup}`;
export type NavLevel = "root" | "mine" | "local_eea82f53ecae" | "local_e3c260f121aa" | NavGroup;
export const NAV_GROUPS = PICKER_GROUPS.filter((group): group is typeof group & {
    id: WidgetGroup;
} => group.id !== "mine" && group.id !== "local_eea82f53ecae" && group.id !== "local_8edcc26c0f6c");
export const groupLevel = (group: PickerGroup): NavGroup => group === "tools" ? "tools" : group === "others" ? "utilities" : `group-${group as WidgetGroup}`;
export const navGroup = (level: string): WidgetGroup | null => NAV_GROUPS.find(group => groupLevel(group.id) === level)?.id ?? null;
export type Family = {
    id: string;
    name: string;
    kinds: ToolKind[];
    group: NavGroup;
    preset?: string;
};
const FAMILY_KINDS: Omit<Family, "group">[] = [
    ...MAKERS.map(m => ({ id: m.kind, name: m.label, kinds: [m.kind] })),
    { id: "todo", name: "To-do", kinds: ["todo"] },
    { id: "tracker", name: "Tracker", kinds: ["tracker"] },
    { id: "planner", name: "Planner", kinds: ["planner", "workout"] },
    { id: "reminder", name: "Reminder", kinds: ["reminder"] },
    { id: "notes", name: "Notes", kinds: ["note"] },
    { id: "timer", name: "Timer", kinds: ["timer"] },
    { id: "affirmations", name: "Voice affirmations", kinds: ["note"], preset: "affirmations" },
    { id: "musicplayer", name: "Music player", kinds: ["note"], preset: "musicplayer" },
    { id: "flowchart", name: "Flowchart", kinds: ["flowchart"] },
    { id: "drawing", name: "Drawing", kinds: ["drawing"] },
    { id: "ebook", name: "Ebook", kinds: ["ebook"] },
    { id: "youtube", name: "YouTube", kinds: ["youtube"] },
    { id: "image", name: "Image", kinds: ["image"] },
    { id: "text", name: "Text", kinds: ["text"] },
    { id: "media", name: "Media", kinds: ["embed"] }
];
export const FAMILIES: Family[] = FAMILY_KINDS.map(family => ({ ...family,
    group: groupLevel(savedWidgetGroup({ kind: family.kinds[0], preset: family.preset ?? DEFAULT_PRESET[family.kinds[0]] })) }));
export const familyOf = (kind: ToolKind, preset?: string): Family => FAMILIES.find(f => f.preset === preset && !!f.preset && f.kinds.includes(kind))
    ?? FAMILIES.find(f => !f.preset && f.kinds.includes(kind)) ?? FAMILIES[0];
export const familyHasTool = (family: Family, tool: {
    kind: ToolKind;
    preset: string;
    basedOn?: string;
}) => familyOf(tool.kind, tool.basedOn ?? tool.preset).id === family.id;
export const familyLevel = (family: Family, group: WidgetGroup) => `${family.id}~${groupLevel(group)}`;
export function familyById(id: string | null): Family | null {
    if (!id)
        return null;
    const [familyId, parent, extra] = id.split("~");
    const family = FAMILIES.find(f => f.id === familyId);
    if (!family || extra !== undefined || (parent !== undefined && navGroup(parent) === null))
        return null;
    return parent ? { ...family, group: groupLevel(navGroup(parent)!) } : family;
}
export const familyIcon = (f: Family): string => (f.preset && byKey(f.id)?.icon) || KIND_ICON[f.kinds[0]];
const LEVELS = new Map<string, {
    name: string;
    icon: string;
}>([
    ["root", { name: "My Apps", icon: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 20a7 7 0 0 1 14 0" }],
    ["mine", { name: "All", icon: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 20a7 7 0 0 1 14 0" }],
    ["local_eea82f53ecae", { name: "Local_913101023d6a", icon: "M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z" }],
    ["local_e3c260f121aa", { name: "Local_27cb25c0952a", icon: "M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z" }],
    ...NAV_GROUPS.map(group => [groupLevel(group.id), { name: group.name, icon: group.icon }] as [
        NavGroup,
        {
            name: string;
            icon: string;
        }
    ])
]);
export const levelIcon = (level: NavLevel): string => LEVELS.get(level)?.icon ?? LEVELS.get("root")!.icon;
export const navKey = (to: NavLevel | string) => `nav:${to}`;
export const navTarget = (wkey: string): string | null => wkey.startsWith("nav:") ? wkey.slice(4) || "root" : null;
export const navLabel = (to: string) => LEVELS.get(to)?.name ?? familyById(to)?.name ?? "My Apps";
export const navIcon = (to: string) => LEVELS.get(to)?.icon ?? (familyById(to) ? familyIcon(familyById(to)!) : LEVELS.get("root")!.icon);
export function navParent(to: string): NavLevel | null {
    const family = familyById(to);
    return family ? family.group : to === "root" || !LEVELS.has(to) ? null : "root";
}
export const CUSTOM_TAB = "custom";
export type Template = {
    id: string;
    name: string;
    kind: ToolKind | null;
    preset: string | null;
};
export function familyTemplates(f: Family): Template[] {
    const [first, ...others] = f.kinds.map((k) => PRESETS_OF[k].filter(p => familyOf(k, p.id).id === f.id).map((p) => ({ id: `${k}/${p.id}`, name: p.name, kind: k, preset: p.id })));
    return [...first.slice(0, 1), ...others.flat(), ...first.slice(1), { id: CUSTOM_TAB, name: "Customized", kind: null, preset: null }];
}
export const templateTab = (t: {
    kind: ToolKind;
    preset: string;
    basedOn?: string;
    options?: ToolOptions;
}) => {
    const id = templateOf(t);
    return id ? `${t.kind}/${id}` : CUSTOM_TAB;
};
export const hasTemplates = (f: Family) => f.kinds.reduce((n, k) => n + offeredPresets(k).filter(p => familyOf(k, p.id).id === f.id).length, 0) > 1;

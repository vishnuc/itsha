import { CATEGORY_INFO, KINDS_OF, PICKER_TOOLS, groupOf, type PickerGroup } from "./picker-catalog.ts";
import { KIND_ICON, LEGACY_KEYS, PARENT_LABEL, presetIn, templateOf, toolIcon, type ToolSummary } from "./tools.ts";
type SavedWidget = Pick<ToolSummary, "kind" | "preset" | "basedOn" | "options">;
export function savedWidgetParent(tool: SavedWidget) {
    const id = templateOf(tool), preset = id ? presetIn(tool.kind, id) : null;
    return { name: preset?.name ?? PARENT_LABEL[tool.kind], icon: preset ? toolIcon(tool.kind, preset.options, id ?? tool.preset) : KIND_ICON[tool.kind], id };
}
function savedWidgetCard(tool: SavedWidget) {
    const id = templateOf(tool);
    return PICKER_TOOLS.find(card => card.kind === tool.kind && card.preset === id)
        ?? PICKER_TOOLS.find(card => card.id === (id ?? tool.kind))
        ?? PICKER_TOOLS.find(card => card.runtimeKey === `ready:${tool.kind}`);
}
export const savedWidgetLine = (tool: SavedWidget): string | undefined => {
    const id = templateOf(tool);
    const exact = id ? PICKER_TOOLS.find(card => card.kind === tool.kind && card.preset === id)
        ?? PICKER_TOOLS.find(card => !card.kind && !!card.runtimeKey && LEGACY_KEYS[card.runtimeKey]?.kind === tool.kind && LEGACY_KEYS[card.runtimeKey]?.preset === id) : undefined;
    return exact?.line ?? PICKER_TOOLS.find(card => card.id === tool.kind || card.id === `${tool.kind}s` || card.runtimeKey === `ready:${tool.kind}`)?.line;
};
export function savedWidgetGroup(tool: SavedWidget): PickerGroup {
    const direct = savedWidgetCard(tool);
    if (direct)
        return direct.group;
    const category = Object.entries(KINDS_OF).find(([, kinds]) => kinds?.includes(tool.kind))?.[0];
    return category ? groupOf(category as keyof typeof CATEGORY_INFO) : "others";
}

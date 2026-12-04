import { baseKey } from "./modules.ts";
import { defaultToolOf } from "./picker-catalog.ts";
import { createTarget, instanceOf, isDocKind, LEGACY_KEYS, PRESET_REF, type ToolSummary } from "./tools.ts";
import type { WidgetStates } from "./widget-state.ts";
export type DemoMineTab = {
    tid: string;
    w: string;
};
export function demoMineToolId(tab: DemoMineTab, widgets: WidgetStates, tools: ToolSummary[]): string | undefined {
    const widget = widgets[tab.tid];
    const instance = instanceOf(tab.w)?.split("~")[0];
    if (widget?.toolId)
        return widget.toolId;
    if (instance && /^t_[a-z0-9]{1,40}$/.test(instance))
        return instance;
    const legacy = LEGACY_KEYS[baseKey(tab.w)];
    if (!legacy || widget?.home || createTarget(tab.w) || isDocKind(legacy.kind))
        return undefined;
    const ref = tab.w.slice(baseKey(tab.w).length + 1);
    if (ref && !ref.startsWith(PRESET_REF))
        return undefined;
    return defaultToolOf(tools, legacy.kind, ref.startsWith(PRESET_REF) ? ref.slice(PRESET_REF.length) : legacy.preset)?.id;
}

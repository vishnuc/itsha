import { createElement as h } from "react";
import type { BodyProps } from "../../app/space/workspace/bodies/index.ts";
import { useWidget } from "../../app/space/workspace/widget-context.tsx";
import { useToolsStore } from "../../app/space/workspace/tools-store.ts";
import { familyById, navTarget } from "../../app/space/workspace/panel-nav.ts";
import { showTool, showLevel } from "../../app/space/workspace/panel-nav-open.ts";
import FamilyHome from "../../app/space/workspace/bodies/FamilyHome.tsx";
export default function Directory({ wkey }: BodyProps) {
    const widget = useWidget(), store = useToolsStore(), family = familyById(navTarget(wkey) ?? 'root');
    if (!widget)
        return null;
    if (family)
        return h(FamilyHome, { family, canEdit: widget.canEdit, onOpen: (tool, element, created) => showTool(widget, tool, element, created), onBack: element => showLevel('root', element) });
    return h('section', { className: 'tool-home' }, h('h2', null, 'My Apps'), ...store.tools.map(tool => h('button', { key: tool.id, type: 'button', onClick: (event: import("react").MouseEvent<HTMLButtonElement>) => showTool(widget, tool, event.currentTarget) }, tool.name)), store.loaded && !store.tools.length ? h('p', null, 'Nothing made yet. Add an app to start.') : null);
}

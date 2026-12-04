import type { Space } from "./spaces.ts";
import type { Drag, Panel } from "./tree.ts";
import type { WidgetStates } from "./widget-state.ts";
export type PanelSpaceDrag = {
    userId: string;
    source: Space;
    drag: Drag;
    panel: Panel | null;
    widgets: WidgetStates;
    point: {
        x: number;
        y: number;
    };
    touch: boolean;
};
let current: PanelSpaceDrag | null = null;
export function getPanelSpaceDrag(userId?: string): PanelSpaceDrag | null {
    return current && (userId === undefined || current.userId === userId) ? current : null;
}
export function setPanelSpaceDrag(carry: PanelSpaceDrag): void {
    current = carry;
}
export function clearPanelSpaceDrag(carry?: PanelSpaceDrag): void {
    if (!carry || current === carry)
        current = null;
}

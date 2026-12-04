export const ROOM_EVENT: string = "itsha-open-room";
export const panelOf = (el: Element | null): string | null => el?.closest<HTMLElement>("[data-tw-uid]")?.dataset.twUid ?? null;
export const tabOf = (el: Element | null): string | null => el?.closest<HTMLElement>("[data-tw-tid]")?.dataset.twTid ?? null;
export const BIND_EVENT: string = "itsha-bind-tool";
export function bindTool(wkey: string, panel: string | null, tab: string | null): void { window.dispatchEvent(new CustomEvent(BIND_EVENT, { detail: { wkey, panel, tab } })); }
export const TOOL_OPEN_EVENT: string = "itsha-open-tool";
export type ToolOpenTarget = {
    kind: string;
    id?: string;
    name: string;
    spaceId?: string;
    panelId?: string;
    widgetKey: string;
};
export const pendingToolOpen: {
    userId: string;
    target: ToolOpenTarget;
    expires: number;
} | null = (null) as {
    userId: string;
    target: ToolOpenTarget;
    expires: number;
} | null;
export function queueToolOpen(value: typeof pendingToolOpen): void { return undefined; }
export type OpenPlacement = "open" | "add";
export type ToolOpenDetail = {
    wkey?: string;
    from?: string;
    target?: ToolOpenTarget;
    dryRun?: boolean;
    placement?: OpenPlacement;
};
export const Local_3f8fe9e8c03e: string = "local_61c11b1dd353";

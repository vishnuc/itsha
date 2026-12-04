import type { SpaceState } from "../../app/space/workspace/space-state.ts";
export type Local_2817e000a9f2 = {
    spaceId: string;
    spaceName: string;
    widgetId: string;
    wkey: string;
    mode: "tiled" | "floating";
};
export function local_4826ceb68e43(spaces: {
    id: string;
    name: string;
    state: SpaceState;
}[]): Map<string, Local_2817e000a9f2> { return new Map(); }
export const local_748da17df7ac: {
    id: string;
    location: Local_2817e000a9f2;
} | null = (null);
export function local_786885962d37(value: typeof local_748da17df7ac): void { return undefined; }

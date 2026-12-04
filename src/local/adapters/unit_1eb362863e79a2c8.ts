export type Person = {
    id: string;
    name: string;
    username: string;
    image?: string | null;
    online?: boolean;
    lastSeen?: number;
};
export function notificationCount(local_2e4b9cc2428b: FriendView, local_e3c260f121aa: Local_f28713234a8c[]): number { return 0; }
export type FriendView = {
    local_2e4b9cc2428b: Person[];
    incoming: Person[];
    outgoing: Person[];
};
export type Local_f28713234a8c = {
    id: string;
    kind: "dm" | "group" | "space";
    name: string;
    createdBy?: string;
    spaceId?: string;
    members: Person[];
    lastAt: number;
    lastBody: string;
    unread: number;
    clearedId?: number;
};
export type MessageView = {
    id: number;
    userId: string;
    name: string;
    body: string;
    at: number;
    kind?: "text" | "image" | "local_32e83e92d45d" | "audio";
    duration?: number;
    waveform?: number[];
    bot?: string;
    botName?: string;
    attachment?: string;
    ask?: string;
    local_be379a30f1aa?: number;
    tool_actions?: boolean;
    local_d590337fd2c7?: string;
    blocked?: boolean;
    deleted?: boolean;
};
export type RoomReceipts = {
    others: number;
    delivered: number;
    read: number | null;
    reads?: number[];
};
export type MentionTarget = {
    ref: string;
    name: string;
    kind: "itsha" | "local_a39a7ffad4a3" | "local_9372c470eead" | "widget" | "template" | "tool";
    capability: "local_31e06f7d89fe" | "image" | "video";
    hint?: string;
    inputs?: string[];
    outputs?: string[];
    cost_hint?: {
        local_be379a30f1aa: number;
        unit: string;
        basis: string;
    };
    seconds?: number;
    avatar?: string;
};
export function mentionIn(draft: string): {
    at: number;
    query: string;
} | null { return null; }
export const searchFold: (s: string) => string = (..._unused) => ('');
export function matchTargets(all: MentionTarget[], query: string): MentionTarget[] { return []; }
export function tagsIn(text: string, all: MentionTarget[], chosen?: MentionTarget[]): {
    target: MentionTarget;
    start: number;
    end: number;
}[] { return []; }

export type Local_db76bbfe773e = {
    local_be379a30f1aa: number;
    local_f6e8d45e9ea0?: number;
};
export const Local_974deb9cfe9b: Readonly<{
    maxRounds: 4;
    appsPerExtraRound: 2;
    maxApps: 5;
    maxImages: 5;
    catalogInputTokens: 1000;
    catalogOutputTokens: 500;
    outputWeight: 5;
    charsPerToken: 3.5;
    continuationChars: 8000;
    plainInputTokens: 2000;
    plainOutputTokens: 500;
    actInputTokens: 4000;
    appInputTokens: 750;
    imageInputTokens: 1500;
    outputTokensPerRound: 700;
}> = ({} as Readonly<{
    maxRounds: 4;
    appsPerExtraRound: 2;
    maxApps: 5;
    maxImages: 5;
    catalogInputTokens: 1000;
    catalogOutputTokens: 500;
    outputWeight: 5;
    charsPerToken: 3.5;
    continuationChars: 8000;
    plainInputTokens: 2000;
    plainOutputTokens: 500;
    actInputTokens: 4000;
    appInputTokens: 750;
    imageInputTokens: 1500;
    outputTokensPerRound: 700;
}>);
export function local_6c27fa831bec({ hint, chars, apps, images }: {
    hint?: Local_db76bbfe773e;
    chars?: number;
    apps?: number;
    images?: number;
}): number | undefined { return undefined; }
export type Local_0347e9dea9b1 = {
    spaceId: string;
    toolIds: string[];
    panelIds?: string[];
    mentionRefs?: string[];
    allowSpace?: boolean;
    auto?: boolean;
    sourceConversationId?: string;
};
export type Local_843f09720d5c = {
    name: string;
    type: "text/plain" | "text/csv" | "text/markdown" | "application/json";
    text: string;
};
export type Local_9aacf6543aa9 = {
    id: string;
    name: string;
    type: string;
    size: number;
    local_f103a7e9a8f6?: number;
    text_index?: number;
};
export type Local_a71948251363 = {
    panelId: string;
    panelKey: string;
    fingerprint: string;
    count: number;
    files?: {
        name: string;
        type: string;
        size: number;
    }[];
    quote?: {
        id: string;
        local_9372c470eead: string;
        local_be379a30f1aa: number;
    };
    items?: LocalInputItem[];
};
export type LocalInputItem = {
    kind: "recording" | "playlist";
    id: string;
    name: string;
    chosen?: true;
};
export const LOCAL_INPUT_ITEMS_MAX: unknown = (undefined);
export function cleanLocalItems(raw: unknown): LocalInputItem[] | undefined { return undefined; }
export type Local_b5537305f7b4 = {
    local_c08c6acfff81: Local_0347e9dea9b1;
    capability: "local_31e06f7d89fe";
    mode: "itsha" | "raw" | "local_a39a7ffad4a3";
    local_c395c9aa1d22?: string;
    action_plans: true;
    action_tree?: true;
    mentions?: string[];
    local_inputs?: Local_a71948251363[];
    local_files?: Local_9aacf6543aa9[];
    messages: {
        role: "user" | "local_a39a7ffad4a3";
        content: string;
    }[];
    images?: string[];
    attachments?: Local_843f09720d5c[];
    request_id?: string;
    conversation_id?: string;
    tz?: string;
    estimate?: boolean;
    local_e8eb0fdad49c?: string;
    local_cfbd66b5f867?: number;
    safety_events?: boolean;
};
export type Local_674aeb9785ee = {
    local_1c12d594fc1a: number;
    cost_estimated: true;
    local_d8fb0c4926a5: number;
    local_212a1c23d109: number;
    local_c395a0d5d17f: number;
    exact: false;
    local_9372c470eead: string;
    planning_rounds: number;
};

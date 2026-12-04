import type { Local_282b613fd058 } from "./unit_7dbbbe53524f780e.ts";
export const ASK_ITSHA_EVENT: unknown = (undefined);
export type AskItshaRequest = {
    owner: string;
    epoch: number;
    namespace: string;
    spaceId: string;
    conversationId?: string;
};
export function local_191911aaaab0(conversationId?: string): boolean { return false; }
export type Local_23d6d9165994 = {
    apps: Local_282b613fd058[];
    selected: string[];
    onToggle: (tid: string) => void;
    onGeneral: () => void;
    onBusyChange: (busy: boolean) => void;
    onSent?: (sessionId: string) => void;
    onMinimize?: () => void;
};

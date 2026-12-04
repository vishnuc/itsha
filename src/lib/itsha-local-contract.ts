import type { LocalPanelCommand } from "../local/adapters/unit_9abbca52e3398fc9.ts";
export type LocalArtifact = {
    name: string;
    type: string;
    size: number;
};
export type LocalPanelHandoff = {
    version: 1;
    operationId: string;
    token: string;
    createdAt: number;
    target: {
        spaceId: string;
        panelId: string;
        widgetKey: string;
        name?: string;
        id?: string;
    };
    revision: number;
    command: LocalPanelCommand;
    instruction?: string;
    requiresQuote: boolean;
};
export type LocalPanelAck = {
    execution: "applied" | "needs_input" | "failed";
    text: string;
    artifacts?: LocalArtifact[];
};
export const localOperationId = (value: unknown): value is string => typeof value === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

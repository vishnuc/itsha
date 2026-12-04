import type { ToolOpenTarget } from "./unit_fe570c1505e40a82.ts";
import type { Item } from "../../app/space/workspace/items.ts";
import { type TimerRun } from "../../app/space/workspace/tools.ts";
type Local_cffccfffc303 = {
    key?: string;
    op?: string;
    refs?: Record<string, {
        action: string;
        path: string;
    }>;
    do: string;
    tool: string;
    in?: string;
    data?: Record<string, unknown>;
    auto?: boolean;
    gateway?: {
        name: string;
        arguments: Record<string, unknown>;
        operationId: string;
    };
};
type Local_1044f62cb721 = {
    items?: Item[];
    item?: Item;
    before?: Item;
    entries?: {
        id: string;
    }[];
    entry?: {
        id: string;
    };
    pages?: {
        id: string;
    }[];
    page?: {
        id: string;
    };
    ids?: string[];
    undo?: string;
    tool?: {
        id: string;
        name: string;
        kind?: string;
    };
    app?: {
        id: string;
        name: string;
        kind: string;
    };
    space?: {
        id: string;
        name: string;
    };
    panels?: {
        type: string;
        label: string;
        panelId: string;
        toolId?: string;
        kind?: string;
    }[];
    created?: {
        id: string;
        name: string;
        kind: string;
    }[];
    target?: ToolOpenTarget;
    code?: string;
    applied?: boolean;
    deleted?: boolean;
    run?: TimerRun | null;
    options?: {
        id: string;
        name: string;
    }[];
    status?: string;
    execution?: string;
    local_handoff?: import("../../lib/itsha-local-contract.ts").LocalPanelHandoff;
    localArtifacts?: import("./unit_5faf58fc95d2bd86.ts").LocalArtifact[];
    prepared_action?: Local_cffccfffc303;
    spaceChanges?: {
        before?: import("../../app/space/workspace/spaces.ts").Space;
        after: import("../../app/space/workspace/spaces.ts").Space;
        own?: boolean;
    }[];
    spaceRefreshId?: string;
};
export type Local_edc26c4b4637 = {
    status?: string;
    text?: string;
    data?: Local_1044f62cb721;
    refreshError?: string;
};

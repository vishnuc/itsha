import type { LocalPanelHandoff } from "../../lib/itsha-local-contract.ts";
import { type LocalInputItem } from "./unit_efc22afc92c6a243.ts";
import type { Local_edc26c4b4637 } from "./unit_fd6209a3c449df5b.ts";
import { type LocalPanelCommand } from "./unit_9abbca52e3398fc9.ts";
export type LocalArtifact = {
    id: string;
    name: string;
    type: string;
    size: number;
};
export type LocalInputSnapshot = {
    fingerprint: string;
    count: number;
    files: {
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
export type PanelCommandResult = {
    applied: boolean;
    text: string;
    artifacts?: LocalArtifact[];
    execution?: "needs_input" | "failed";
    receipt?: Local_edc26c4b4637;
};
export type PanelCommandContext = {
    signal: AbortSignal;
    files: File[];
    current: () => boolean;
    artifact: (blob: Blob, name: string) => LocalArtifact;
};
export type LocalHandoff = LocalPanelHandoff;
type Adapter<K extends LocalPanelCommand["name"]> = {
    describe: () => LocalInputSnapshot;
    preflight?: (command: Extract<LocalPanelCommand, {
        name: K;
    }>, files: File[]) => string | undefined;
    execute: (command: Extract<LocalPanelCommand, {
        name: K;
    }>, context: PanelCommandContext) => Promise<PanelCommandResult>;
};
export function describePanelFiles(files: readonly File[], settings: unknown): LocalInputSnapshot { return { fingerprint: '', count: 0, files: [] }; }
export function usePendingPanelReceipt(operationId?: string): "Completed on this device. Reconnecting to save its receipt; do not repeat this operation." | "Reconnecting to save the device result; its receipt is still unconfirmed." | undefined { return undefined; }
export const panelRuntimeScope: () => string = ((): string => { return ''; });
export const settlePanelRender: (signal: AbortSignal) => Promise<void> = ((signal: AbortSignal): Promise<void> => { return Promise.resolve(undefined); });
export const panelInputFingerprint: (parts: readonly unknown[]) => string = ((parts: readonly unknown[]): string => { return ''; });
export function keepPanelFile(id: string, file: File): void { return undefined; }
export function forgetPanelFile(id: string): void { return undefined; }
export function retainPanelFiles(ids: readonly string[], groupId: string, operationIds: readonly string[]): void { return undefined; }
export function releasePanelFileGroup(groupId: string, scope?: string): void { return undefined; }
export function replacePanelFileOperation(previous: string, next: string): void { return undefined; }
export function completePanelFileOperation(operationId: string): void { return undefined; }
export function localPanelInputs(panelIds: readonly string[]): {
    fingerprint: string;
    count: number;
    files: {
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
    panelId: string;
    panelKey: string;
}[] { return []; }
export function useLocalPanelInputs(panelIds: readonly string[]): {
    fingerprint: string;
    count: number;
    files: {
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
    panelId: string;
    panelKey: string;
}[] { return []; }
export function useCurrentLocalPanelInputs(): {
    fingerprint: string;
    count: number;
    files: {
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
    panelId: string;
    panelKey: string;
}[] { return []; }
export function useMentionLocalPanelInputs(refs: readonly string[]): {
    fingerprint: string;
    count: number;
    files: {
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
    panelId: string;
    panelKey: string;
}[] { return []; }
export function localPanelArtifact(id: string): {
    scope: string;
    blob: Blob;
    name: string;
} | undefined { return undefined; }
export function usePanelCommand<K extends LocalPanelCommand["name"]>(name: K, adapter: Adapter<K>): void { return undefined; }
export function executePanelHandoff(handoff: LocalHandoff): Promise<PanelCommandResult> { return Promise.resolve({} as PanelCommandResult); }
export function usePanelRuntimeBridge(spaceId: string, show: (panelId: string) => boolean): void { return undefined; }
export {};

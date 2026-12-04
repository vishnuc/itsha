let saved: Preferences | null = null;
export type Local_ad5f9d9d307f = {
    id: string;
    label: string;
    provider?: string;
    capability: "local_31e06f7d89fe" | "image" | "vision" | "video";
    seconds?: number;
    detail?: string;
    zdr?: boolean;
    inputs?: string[];
    outputs?: string[];
    cost_hint?: {
        local_be379a30f1aa: number;
        unit: string;
        basis: string;
        local_f6e8d45e9ea0?: number;
    };
    itsha_eligible?: boolean;
};
export const takesImages: (m: Local_ad5f9d9d307f) => boolean = ((m: Local_ad5f9d9d307f): boolean => { return false; });
export const local_3a52c41c7008: (m: {
    capability: string;
    provider?: string;
}) => string = ((m: {
    capability: string;
    provider?: string;
}): string => { return ''; });
export const Local_f4223b85905c: ({
    id: string;
    name: string;
    capability: null;
    limit: number;
    blurb: string;
} | {
    id: string;
    name: string;
    capability: "local_31e06f7d89fe";
    limit: number;
    blurb: string;
} | {
    id: string;
    name: string;
    capability: "image";
    limit: number;
    blurb: string;
} | {
    id: string;
    name: string;
    capability: "video";
    limit: number;
    blurb: string;
})[] = ([]);
export type Local_d48e142ba6fa = (typeof Local_f4223b85905c)[number];
export type Local_2f04a54233a8 = {
    id: string;
    label: string;
    capability: string;
    replaced_by: string;
    replaced_by_label: string;
    retired_on?: string;
};
export const replacementOf: (id: string | null | undefined, retired: Local_2f04a54233a8[]) => Local_2f04a54233a8 | null = ((id: string | null | undefined, retired: Local_2f04a54233a8[]): Local_2f04a54233a8 | null => { return null; });
export const retiredLabels: (retired: Local_2f04a54233a8[]) => {
    id: string;
    label: string;
}[] = ((retired: Local_2f04a54233a8[]): {
    id: string;
    label: string;
}[] => { return []; });
export const retiredNoticeSeen: (id: string) => boolean = ((id: string): boolean => { return false; });
export function markRetiredNoticeSeen(id: string): void { return undefined; }
type CatalogResponse = {
    configured?: boolean;
    debug?: boolean;
    catalog?: Local_ad5f9d9d307f[];
    local_8edcc26c0f6c?: (Local_ad5f9d9d307f & {
        host: string;
        role: string;
        note?: string;
    })[];
    defaults?: Record<string, string[]>;
    retired?: Local_2f04a54233a8[];
    itsha?: string;
};
export const CATALOG_EVENT: string = 'local-pref-e350aae83350';
export const cachedCatalog: () => Local_ad5f9d9d307f[] | null = ((): Local_ad5f9d9d307f[] | null => { return null; });
export function freshPickerCatalog(): Local_ad5f9d9d307f[] | null { return null; }
export function readDebugToken(): string { return ''; }
export const catalogDefaults: () => Record<string, string[]> = ((): Record<string, string[]> => { return {} as Record<string, string[]>; });
export const local_0fc1c39f04f9: () => string = ((): string => { return ''; });
export const local_d8095afb7313: () => string = ((): string => { return ''; });
export const Local_2b882ebe4f2f: string = 'local-pref-2b882ebe4f2f';
export const Local_ea103376b185: string = 'local-pref-ea103376b185';
export const local_26fe4d973c76: () => Local_2f04a54233a8[] = ((): Local_2f04a54233a8[] => { return []; });
export function local_5678b6044d35(id: string, retired?: Local_2f04a54233a8[]): string { return ''; }
export function loadCatalog(): Promise<Local_ad5f9d9d307f[]> { return Promise.resolve([]); }
export function loadCatalogResponse(token?: string, fresh?: boolean): Promise<CatalogResponse> { return Promise.resolve({} as CatalogResponse); }
export const local_55f80e07c0e2: (all: Local_ad5f9d9d307f[], tab: Local_d48e142ba6fa) => Local_ad5f9d9d307f[] = ((all: Local_ad5f9d9d307f[], tab: Local_d48e142ba6fa): Local_ad5f9d9d307f[] => { return []; });
export const local_c18ae53e73db: (m: {
    id: string;
    capability: string;
}) => string = ((m: {
    id: string;
    capability: string;
}): string => { return ''; });
export const Local_c877b880b72b: string = 'local-pref-c877b880b72b';
export function conversationKey(row: {
    id: string;
    mode?: string | null;
    local_c395c9aa1d22?: string | null;
    local_9372c470eead?: string | null;
    capability?: string | null;
}): string { return ''; }
export const local_e2a7a51fed7a: (wkey: string) => string | null = ((wkey: string): string | null => { return null; });
export function readPickerPreference(key: string): string | null { return null; }
export function savePickerPreference(key: string, value: string): void { return undefined; }
export function local_3720b801e1ad(): Local_d48e142ba6fa { return {} as Local_d48e142ba6fa; }
export function local_8c3113a940f1(rows: Local_ad5f9d9d307f[], direction: "asc" | "desc"): Local_ad5f9d9d307f[] { return []; }
export const Local_c3e97c7aaf31: number = (0);
export const Local_da1889d48e91: string = 'local-pref-da1889d48e91';
export const AUTO_APPROVE_KEY: string = 'local-pref-f18da2edf053';
export const Local_21b0287d9248: string = 'local-pref-21b0287d9248';
export const DEFAULT_LIST_KEY: string = 'itsha_default_list';
export const PANEL_HEADERS_KEY: string = 'panel_headers';
export const local_ac1ee860f548: (all: Local_ad5f9d9d307f[]) => Local_ad5f9d9d307f[] = ((all: Local_ad5f9d9d307f[]): Local_ad5f9d9d307f[] => { return []; });
export type Preferences = Record<string, unknown>;
export const PREFERENCES_EVENT: string = 'itsha-preferences';
export function setPreferencesAccount(account: string): void { saved = null; }
export const cachedPreferences: () => Preferences | null = ((): Preferences | null => { return saved; });
export function loadPreferences(): Promise<Preferences> { return freshPreferences(); }
export async function freshPreferences(startup?: boolean): Promise<Preferences> {
    const response = await fetch('/api/preferences');
    if (!response.ok)
        throw Error('Preferences unavailable');
    saved = ((await response.json()) as {
        preferences: Preferences;
    }).preferences ?? {};
    return saved;
}
export async function serverPreference(key: string): Promise<unknown> { return (await freshPreferences())[key]; }
export async function savePreference(key: string, value: unknown): Promise<void> {
    const response = await fetch('/api/preferences', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, value }) });
    if (!response.ok)
        throw Error('Could not save preference');
    saved = { ...(saved ?? {}), [key]: value };
    window.dispatchEvent(new CustomEvent(PREFERENCES_EVENT, { detail: { key, value } }));
}
export function local_0491a5aecae9(on: boolean): Promise<void> { return Promise.resolve(undefined); }
export {};

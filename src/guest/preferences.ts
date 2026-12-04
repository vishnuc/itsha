import { local_8b9987cb7bf8 } from "../local/adapters/unit_91c7b1b930e6f123.ts";
import { TOOL_KINDS } from "../app/space/workspace/tools.ts";
import { SHAREABLE_SPACES_KEY, shareableIds } from "../app/space/workspace/space-templates.ts";
import { TODO_PREFS_KEY, cleanTodoPrefs } from "../app/space/workspace/todo-prefs-schema.ts";
import { TOOL_PREFS_KEY, cleanToolPrefs } from "../app/space/workspace/tool-prefs-schema.ts";
import { ITSHA_FAVOURITE_KEY, WIDGET_FAVOURITES_KEY, cleanFavourites } from "../app/space/workspace/widget-favourites-schema.ts";
import { Local_eda315e18762, local_389c0795c606 } from "../local/adapters/unit_14ee0a8b916ec3dd.ts";
import { Local_1aa9d130257f, Local_5678bd604e5a, local_7ba1a685f20d } from "../local/adapters/unit_31adff7a4263a17c.ts";
import { GUEST_ID, localDb } from "./sqlite.ts";
type Reply = {
    status: number;
    body: unknown;
};
const Local_4a61f219ca7c = /^[a-z0-9][a-z0-9-]{0,63}$/i;
const TOOL_ID = /^t_[0-9a-f]{16}$/;
const KEYS: Record<string, (v: unknown) => unknown | undefined> = {
    [SHAREABLE_SPACES_KEY]: shareableIds,
    [TODO_PREFS_KEY]: v => v && typeof v === "object" && !Array.isArray(v) ? cleanTodoPrefs(v) : undefined,
    [TOOL_PREFS_KEY]: v => v && typeof v === "object" && !Array.isArray(v) ? cleanToolPrefs(v) : undefined,
    [Local_eda315e18762]: local_389c0795c606,
    local_a53bcf929b51: v => typeof v === "string" && (v === "" || Local_4a61f219ca7c.test(v)) ? v : undefined,
    local_1b49c238140c: v => typeof v === "string" && local_8b9987cb7bf8(v) ? v : undefined,
    local_fc500f272d85: v => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 10 ? v : undefined,
    local_0da7f3684ae0: v => (typeof v === "string" && (v === "" || Local_4a61f219ca7c.test(v)) ? v : undefined),
    [Local_1aa9d130257f]: local_7ba1a685f20d,
    itsha_auto_approve: v => (typeof v === "boolean" ? v : undefined),
    local_285511013843: v => (typeof v === "boolean" ? v : undefined),
    panel_headers: v => (typeof v === "boolean" ? v : undefined),
    auto_create_apps: v => (typeof v === "boolean" ? v : undefined),
    [WIDGET_FAVOURITES_KEY]: cleanFavourites,
    [ITSHA_FAVOURITE_KEY]: v => (typeof v === "boolean" ? v : undefined),
    itsha_default_list: (v) => {
        if (!v || typeof v !== "object" || Array.isArray(v))
            return undefined;
        const out: Record<string, string> = {};
        for (const kind of TOOL_KINDS) {
            const id = (v as Record<string, unknown>)[kind];
            if (id === undefined || id === null)
                continue;
            if (typeof id !== "string" || !TOOL_ID.test(id))
                return undefined;
            out[kind] = id;
        }
        return out;
    },
};
const PATCH_KEYS = new Set<string>([
    TOOL_PREFS_KEY, TODO_PREFS_KEY, Local_1aa9d130257f, "itsha_auto_approve", "local_fc500f272d85",
    "local_a53bcf929b51", "local_1b49c238140c", "local_0da7f3684ae0"
]);
const REVISION = /^sha256:[0-9a-f]{64}$/;
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
async function revisionOf(raw: string | null): Promise<string | null> {
    if (raw === null)
        return null;
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
    return "sha256:" + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
function canonical(key: string, raw: string): unknown | undefined {
    try {
        return KEYS[key](JSON.parse(raw));
    }
    catch {
        return undefined;
    }
}
function preferencePatch(key: string, path: string[], value: unknown, current: unknown): unknown | undefined {
    const check = KEYS[key];
    if (key === Local_1aa9d130257f) {
        if (path.length !== 1 || !["add", "remove"].includes(path[0]) || typeof value !== "boolean")
            return undefined;
        const base = local_7ba1a685f20d(current ?? Local_5678bd604e5a);
        return base ? { ...base, [path[0]]: value } : undefined;
    }
    if (key !== TOOL_PREFS_KEY && key !== TODO_PREFS_KEY) {
        if (path.length !== 0)
            return undefined;
        const c = check(value);
        return Object.is(c, value) ? c : undefined;
    }
    if (value === null || !["string", "number", "boolean"].includes(typeof value))
        return undefined;
    const base = check(current ?? {});
    if (!record(base))
        return undefined;
    if (key === TODO_PREFS_KEY) {
        if (path.length !== 1 || !Object.hasOwn(base, path[0]))
            return undefined;
        const c = check({ ...base, [path[0]]: value });
        return record(c) && Object.is(c[path[0]], value) ? c : undefined;
    }
    if (path.length !== 2 || !Object.hasOwn(base, path[0]))
        return undefined;
    const section = base[path[0]];
    if (!record(section) || !Object.hasOwn(section, path[1]))
        return undefined;
    const c = check({ ...base, [path[0]]: { ...section, [path[1]]: value } });
    const saved = record(c) ? c[path[0]] : undefined;
    return record(saved) && Object.is(saved[path[1]], value) ? c : undefined;
}
function rawOf(key: string): string | null {
    const r = localDb().exec("SELECT value_json FROM preference WHERE user_id=? AND key=?", [GUEST_ID, key]);
    const v = r[0]?.values[0]?.[0];
    return v === undefined || v === null ? null : String(v);
}
function store(key: string, json: string) {
    localDb().run("INSERT INTO preference(user_id,key,value_json,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at", [GUEST_ID, key, json, Date.now()]);
}
export async function getPreferences(): Promise<Reply> {
    const r = localDb().exec("SELECT key, value_json FROM preference WHERE user_id=?", [GUEST_ID]);
    const preferences: Record<string, unknown> = {};
    const revisions: Record<string, string | null> = Object.fromEntries([...PATCH_KEYS].map(k => [k, null]));
    for (const [key, json] of r[0]?.values ?? []) {
        try {
            preferences[String(key)] = JSON.parse(String(json));
        }
        catch { }
        if (PATCH_KEYS.has(String(key)))
            revisions[String(key)] = await revisionOf(String(json));
    }
    return { status: 200, body: { preferences, revisions } };
}
export async function putPreference(b: Record<string, unknown>): Promise<Reply> {
    const key = typeof b.key === "string" ? b.key : "";
    const check = Object.hasOwn(KEYS, key) ? KEYS[key] : undefined;
    if (!check)
        return { status: 400, body: { error: "Unknown preference." } };
    const value = check(b.value);
    if (value === undefined)
        return { status: 400, body: { error: "That value is not allowed." } };
    store(key, JSON.stringify(value));
    return { status: 200, body: { key, value } };
}
export async function patchPreference(b: Record<string, unknown>): Promise<Reply> {
    const key = typeof b.key === "string" ? b.key : "";
    if (!PATCH_KEYS.has(key) || Object.keys(b).length !== 4 ||
        !["key", "path", "value", "expectedRevision"].every(k => Object.hasOwn(b, k)) ||
        !Array.isArray(b.path) || b.path.some(p => typeof p !== "string" || p.length > 64) || b.path.length > 2 ||
        !(b.expectedRevision === null || typeof b.expectedRevision === "string" && REVISION.test(b.expectedRevision))) {
        return { status: 400, body: { error: "invalid_patch" } };
    }
    const path = b.path as string[];
    if (preferencePatch(key, path, b.value, undefined) === undefined)
        return { status: 400, body: { error: "invalid_patch" } };
    const raw = rawOf(key);
    const revision = await revisionOf(raw);
    const current = raw === null ? undefined : canonical(key, raw);
    if (raw !== null && current === undefined)
        return { status: 409, body: { error: "invalid_state", key, revision } };
    if (revision !== b.expectedRevision)
        return { status: 409, body: { error: "changed", key, value: raw === null ? null : current, revision } };
    const value = preferencePatch(key, path, b.value, current);
    if (value === undefined)
        return { status: 400, body: { error: "invalid_patch" } };
    const json = JSON.stringify(value);
    store(key, json);
    return { status: 200, body: { key, path, value, revision: await revisionOf(json) } };
}

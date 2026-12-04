import { OSS_DEMO } from "../oss-flags.ts";
import { starterState } from "../app/space/workspace/space-state.ts";
import { contentMax } from "../app/space/workspace/tools.ts";
import { DEFAULT_SPACE_NAME, STATE_MAX_BYTES, cleanName, sanitizeState, emptyState, type SpaceState } from "../app/space/workspace/space-state.ts";
import { spaceMembersVersion } from "../local/adapters/unit_463180917e0dd516.ts";
import { toolInstanceCount } from "../app/space/workspace/instance-count.ts";
import { capacityIssue, capacityPanels } from "../app/space/workspace/workspace-capacity.ts";
import { cleanContent, contentKind, contentReference, contentTabs, mergeContent, type ContentSnapshot, type WidgetContent } from "../app/space/workspace/widget-content.ts";
import { emptyDoc } from "../app/space/workspace/canvas/doc.ts";
import { isFreeWidget, widgetKeysOf } from "../lib/free-tier.ts";
import { GUEST_ID, localDb } from "./sqlite.ts";
import { autoBotHost } from "../local/adapters/unit_fe4abd1a6f7d8503.ts";
export const GUEST_SPACE_ID = `dsp_${GUEST_ID}`;
const OWNER = { id: GUEST_ID, name: "Guest", username: "" };
type Row = {
    id: string;
    name: string;
    position: number;
    state: string;
    rev: number;
    updatedAt: number;
};
function read(id?: string): Row | null {
    const r = localDb().exec(`SELECT id,name,position,state,rev,updated_at FROM space WHERE user_id=?${id ? " AND id=?" : ""} ORDER BY position, created_at, id LIMIT 1`, id ? [GUEST_ID, id] : [GUEST_ID]);
    const v = r[0]?.values[0];
    return v ? { id: String(v[0]), name: String(v[1]), position: Number(v[2]), state: String(v[3]), rev: Number(v[4]), updatedAt: Number(v[5]) } : null;
}
const parse = (text: string): unknown => {
    try {
        return JSON.parse(text);
    }
    catch {
        return null;
    }
};
function toClient(row: Row) {
    return {
        id: row.id, name: row.name, position: row.position, rev: row.rev, updatedAt: row.updatedAt,
        state: withContent(row.id, sanitizeState(parse(row.state))), ownerId: GUEST_ID, owner: OWNER, access: "owner" as const, members: [] as never[],
    };
}
export function listSpaces() { return (localDb().exec("SELECT id FROM space WHERE user_id=? ORDER BY position,created_at,id", [GUEST_ID])[0]?.values ?? []).map(([id]) => read(String(id))).filter((row): row is Row => !!row).map(toClient); }
const firstBoard = (): SpaceState => ({ ...emptyState(), compact: false });
export function ensureSpaces() {
    if (!read()) {
        const t = Math.floor(Date.now() / 1000);
        const initial = OSS_DEMO ? { ...starterState(), compact: false } : firstBoard();
        localDb().run("INSERT OR IGNORE INTO space(id,user_id,name,position,state,rev,created_at,updated_at) VALUES (?,?,?,0,?,1,?,?)", [GUEST_SPACE_ID, GUEST_ID, DEFAULT_SPACE_NAME, JSON.stringify(initial), t, t]);
    }
    return listSpaces();
}
export function createSpace(name: unknown, initial?: SpaceState) {
    const state = initial ? sanitizeState(initial) : firstBoard();
    if ([...widgetKeysOf(state)].some(key => !isFreeWidget(key)))
        return null;
    const t = Math.floor(Date.now() / 1000);
    const id = 's_' + crypto.randomUUID().replaceAll('-', '');
    localDb().run("INSERT INTO space(id,user_id,name,position,state,rev,created_at,updated_at) VALUES (?,?,?,?,?,1,?,?)", [id, GUEST_ID, cleanName(name, DEFAULT_SPACE_NAME), listSpaces().length, JSON.stringify(state), t, t]);
    return toClient(read(id)!);
}
export function refreshSpace(id: string, knownRev: number, knownMembers: string) {
    const row = read(id);
    if (!row)
        return { ok: false as const };
    if (row.rev === knownRev && spaceMembersVersion([]) === knownMembers)
        return { ok: true as const, unchanged: true as const };
    return { ok: true as const, unchanged: false as const, space: toClient(row) };
}
export function patchSpace(id: string, patch: {
    name?: unknown;
    state?: unknown;
    rev: number;
}) {
    const row = read(id);
    if (!row)
        return { ok: false as const, error: "notfound" as const };
    if (row.rev !== patch.rev)
        return { ok: false as const, error: "conflict" as const, space: toClient(row) };
    let name = row.name, stateJson = row.state;
    if (patch.name !== undefined)
        name = cleanName(patch.name, row.name);
    if (patch.state !== undefined) {
        const state = sanitizeState(patch.state);
        const json = JSON.stringify(state);
        if (new TextEncoder().encode(json).byteLength > STATE_MAX_BYTES)
            return { ok: false as const, error: "toobig" as const };
        const before = sanitizeState(parse(row.state));
        if (capacityIssue(capacityPanels(before.layout), capacityPanels(state.layout))
            || capacityIssue(before.floats ?? capacityPanels(before.layout), state.floats ?? [])) {
            return { ok: false as const, error: "layout_limit" as const, space: toClient(row) };
        }
        const count = toolInstanceCount(state);
        const had = widgetKeysOf(before);
        if (!autoBotHost() && [...widgetKeysOf(state)].some((key) => !had.has(key) && !isFreeWidget(key))) {
            return { ok: false as const, error: "limit" as const, space: toClient(row) };
        }
        stateJson = json;
    }
    const t = Math.floor(Date.now() / 1000);
    localDb().run("UPDATE space SET name=?,state=?,rev=rev+1,updated_at=? WHERE id=? AND user_id=? AND rev=?", [name, stateJson, t, id, GUEST_ID, patch.rev]);
    return { ok: true as const, rev: row.rev + 1, updatedAt: t };
}
export function deleteSpace(id: string) {
    if (!read(id))
        return { ok: false as const, error: 'notfound' as const };
    if (listSpaces().length === 1)
        return { ok: false as const, error: 'last' as const };
    localDb().run("DELETE FROM space_widget_content WHERE space_id=? AND user_id=?", [id, GUEST_ID]);
    localDb().run("DELETE FROM space WHERE id=? AND user_id=?", [id, GUEST_ID]);
    return { ok: true as const };
}
export function spaceStateForExport(): SpaceState | null {
    const row = read();
    return row ? sanitizeState(parse(row.state)) : null;
}
type ContentContext = {
    spaceId: string;
    state: SpaceState;
    key: string;
};
type ContentRow = {
    kind: string;
    valueJson: string;
    rev: number;
};
type ContentFailure = {
    ok: false;
    error: "notfound" | "invalid" | "conflict";
    snapshot?: ContentSnapshot;
};
function contentContext(id: string, tid: string): ContentContext | null {
    const row = read(id);
    if (!row)
        return null;
    const state = sanitizeState(parse(row.state)), tab = contentTabs(state).find((t) => t.tid === tid);
    return tab ? { spaceId: row.id, state, key: tab.w } : null;
}
function contentRow(spaceId: string, tid: string): ContentRow | null {
    const v = localDb().exec("SELECT kind,value_json,rev FROM space_widget_content WHERE space_id=? AND tid=? AND user_id=?", [spaceId, tid, GUEST_ID])[0]?.values[0];
    return v ? { kind: String(v[0]), valueJson: String(v[1]), rev: Number(v[2]) } : null;
}
function storedContent(c: ContentContext, tid: string): ContentSnapshot {
    let row = contentRow(c.spaceId, tid);
    if (!row) {
        const initial: WidgetContent = cleanContent(c.key, c.state.widgets?.[tid]) ?? (contentKind(c.key) === "canvas"
            ? { canvas: c.key === "flowchart" ? emptyDoc("Untitled flowchart", "dots") : emptyDoc("Untitled drawing", "none") }
            : { content: "" });
        localDb().run("INSERT OR IGNORE INTO space_widget_content(space_id,tid,user_id,kind,value_json,rev,updated_at) VALUES (?,?,?,?,?,1,?)", [c.spaceId, tid, GUEST_ID, c.key, JSON.stringify(initial), Math.floor(Date.now() / 1000)]);
        row = contentRow(c.spaceId, tid);
    }
    const value = row?.kind === c.key ? cleanContent(c.key, parse(row.valueJson)) : null;
    if (!row || !value)
        throw new Error("Widget content is unavailable");
    return { value, rev: row.rev, canEdit: true, scope: GUEST_ID };
}
function withContent(spaceId: string, state: SpaceState): SpaceState {
    const tabs = contentTabs(state);
    if (!tabs.length)
        return state;
    const widgets = { ...state.widgets };
    for (const tab of tabs) {
        const w = { ...widgets[tab.tid] };
        delete w.contentRef;
        const row = contentRow(spaceId, tab.tid);
        const value = row?.kind === tab.w ? cleanContent(tab.w, parse(row.valueJson)) : null;
        widgets[tab.tid] = { ...w, ...value, ...(value ? { contentRef: contentReference(spaceId, tab.tid, tab.w, GUEST_ID) } : {}) };
    }
    return { ...state, widgets };
}
export function readWidgetContent(id: string, tid: string): {
    ok: true;
    snapshot: ContentSnapshot;
} | ContentFailure {
    const c = contentContext(id, tid);
    return c ? { ok: true, snapshot: storedContent(c, tid) } : { ok: false, error: "notfound" };
}
export function writeWidgetContent(id: string, tid: string, body: Record<string, unknown>): {
    ok: true;
    snapshot: ContentSnapshot;
} | ContentFailure {
    const c = contentContext(id, tid);
    if (!c)
        return { ok: false, error: "notfound" };
    if (body.scope !== GUEST_ID)
        return { ok: false, error: "conflict" };
    const base = cleanContent(c.key, body.base), next = cleanContent(c.key, body.value);
    if (!base || !next)
        return { ok: false, error: "invalid" };
    const snapshot = storedContent(c, tid), value = mergeContent(base, next, snapshot.value, contentMax(c.key));
    if (!value)
        return { ok: false, error: "conflict", snapshot };
    if (JSON.stringify(value) === JSON.stringify(snapshot.value))
        return { ok: true, snapshot };
    localDb().run("UPDATE space_widget_content SET value_json=?,rev=?,updated_at=? WHERE space_id=? AND tid=? AND user_id=? AND rev=?", [JSON.stringify(value), snapshot.rev + 1, Math.floor(Date.now() / 1000), c.spaceId, tid, GUEST_ID, snapshot.rev]);
    return { ok: true, snapshot: { ...snapshot, value, rev: snapshot.rev + 1 } };
}
export function widgetContentForExport(state: SpaceState): Record<string, {
    w: string;
    value: WidgetContent;
}> {
    const row = read();
    if (!row)
        return {};
    const out: [
        string,
        {
            w: string;
            value: WidgetContent;
        }
    ][] = [];
    for (const tab of contentTabs(state)) {
        const stored = contentRow(row.id, tab.tid);
        const value = (stored?.kind === tab.w ? cleanContent(tab.w, parse(stored.valueJson)) : null)
            ?? cleanContent(tab.w, state.widgets?.[tab.tid]);
        if (value)
            out.push([tab.tid, { w: tab.w, value }]);
    }
    return Object.fromEntries(out);
}

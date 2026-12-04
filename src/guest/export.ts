import { GUEST_ID, localDb } from "./sqlite.ts";
import { spaceStateForExport, widgetContentForExport } from "./space.ts";
const parse = (text: unknown): unknown => {
    try {
        return JSON.parse(String(text));
    }
    catch {
        return {};
    }
};
export function importId(): string {
    const db = localDb();
    const r = db.exec("SELECT value FROM guest_meta WHERE key='import_id'");
    const have = r[0]?.values[0]?.[0];
    if (have)
        return String(have);
    const id = "gi_" + crypto.randomUUID().replace(/-/g, "");
    db.run("INSERT OR IGNORE INTO guest_meta(key,value) VALUES('import_id',?)", [id]);
    return id;
}
export function exportGuest() {
    const db = localDb();
    const tools = (db.exec("SELECT id,kind,preset,name,options,position,favourite_at,created_at FROM tool WHERE user_id=? ORDER BY position, created_at, id", [GUEST_ID])[0]?.values ?? []).map(([id, kind, preset, name, options, position, favouriteAt, createdAt]) => {
        const items = (db.exec(`SELECT id,parent_id,kind,position,text,done_at,at,value,unit,tag,meta,created_at,updated_at FROM item
       WHERE tool_id=? AND user_id=? ORDER BY parent_id IS NOT NULL, position, created_at, id`, [String(id), GUEST_ID])[0]?.values ?? []).map(([ref, parentRef, k, pos, text, doneAt, at, value, unit, tag, meta, c, u]) => ({
            ref: String(ref), parentRef: parentRef === null ? null : String(parentRef),
            kind: String(k), position: Number(pos), text: String(text),
            doneAt: doneAt as number | null, at: at as number | null, value: value as number | null,
            unit: unit as string | null, tag: tag as string | null,
            meta: meta as string | null,
            createdAt: Number(c), updatedAt: Number(u),
        }));
        return {
            ref: String(id), kind: String(kind), preset: String(preset), name: String(name), options: parse(options),
            position: Number(position), favourite: favouriteAt !== null, createdAt: Number(createdAt), items,
        };
    });
    const state = spaceStateForExport();
    const widgets = state ? widgetContentForExport(state) : {};
    const space = state ? { state, ...(Object.keys(widgets).length ? { widgets } : {}) } : null;
    return { v: 1 as const, importId: importId(), tools, space };
}

import "./polyfills.ts";
import { predict, type ReplicaSnapshot } from "./replica.ts";
import initSqlJs from "sql.js/dist/sql-wasm-browser.js";
import { runDo } from "../lib/do.ts";
import { createTool, deleteTool, getTool, listTools, setFavourite } from "../lib/list-tools.ts";
import { TOOL_BODY_MAX_BYTES } from "../app/space/workspace/tools.ts";
import { STATE_MAX_BYTES } from "../app/space/workspace/space-state.ts";
import { FREE_LIMIT } from "../lib/free-tier.ts";
import { PLAN_REQUIRED } from "../local/adapters/unit_988965bbc735f118.ts";
import { GUEST_ID, exportBytes, freshDb, localDb, openDb, totalChanges, type SqlJsStatic } from "./sqlite.ts";
import { CONTENT_BODY_MAX } from "../app/space/workspace/widget-content.ts";
import { createSpace, deleteSpace, ensureSpaces, listSpaces, patchSpace, readWidgetContent, refreshSpace, writeWidgetContent } from "./space.ts";
import { getPreferences, patchPreference, putPreference } from "./preferences.ts";
import { exportGuest as buildExport } from "./export.ts";
import { snapshotFingerprint } from "../lib/guest-snapshot.ts";
import { cleanPayload, isAppKind, isLibraryType, LIBRARY_CAPS, LIBRARY_DESCRIPTION_MAX, LIBRARY_MAX_BYTES, LIBRARY_NAME_MAX, type LibraryEntry } from "../app/space/workspace/planner-library.ts";
import { FIELD_NAME_MAX } from "../app/space/workspace/planner-fields.ts";
type Reply = {
    status: number;
    body: unknown;
};
type Request = {
    method?: string;
    path: string;
    body?: unknown;
};
type InitOptions = {
    bytes?: Uint8Array | null;
    persist: (bytes: Uint8Array) => void | Promise<void>;
    tz?: number;
    wasmBinary?: ArrayBuffer | Uint8Array;
    wasmUrl?: string;
};
const GUEST_REFUSAL: Reply = { "status": 501, "body": { "code": "not_available", "error": "Not available in this edition" } };
const NETWORK_PATHS = ["/api/v1/app-config", "/api/v1/workspace/catalog"];
const SPACE_BODY_MAX = STATE_MAX_BYTES + 4096;
const WIDGET_BODY_MAX = CONTENT_BODY_MAX;
const scriptBase: string | null = (() => {
    try {
        const doc = (globalThis as {
            document?: {
                currentScript?: {
                    src?: string;
                } | null;
            };
        }).document;
        if (doc?.currentScript?.src)
            return new URL(".", doc.currentScript.src).href;
        const loc = (globalThis as {
            location?: {
                href?: string;
            };
        }).location;
        if (loc?.href && typeof (globalThis as {
            importScripts?: unknown;
        }).importScripts === "function")
            return new URL(".", loc.href).href;
    }
    catch { }
    return null;
})();
let persist: InitOptions["persist"] | null = null;
let tz = 0;
let ready = false;
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
    const run = queue.then(job, job);
    queue = run.catch(() => undefined);
    return run;
}
const bytesOf = (v: unknown) => new TextEncoder().encode(JSON.stringify(v ?? {})).byteLength;
const objectBody = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const json = (body: unknown, status = 200): Reply => ({ status, body });
function libraryRoute(method: string, url: URL, body: Record<string, unknown>): Reply {
    const db = localDb(), key = "custom-app-library";
    const stored = db.exec("SELECT value FROM guest_meta WHERE key=?", [key])[0]?.values[0]?.[0];
    type Saved = LibraryEntry & {
        payload: unknown;
    };
    const entries: Saved[] = typeof stored === "string" ? JSON.parse(stored) : [];
    const id = String(url.searchParams.get("id") ?? body.id ?? ""), current = method === "POST" ? undefined : entries.find(e => e.id === id);
    const fail = (error: string, message: string, status = 400) => json({ error, message }, status);
    const directory = ({ payload: _payload, ...entry }: Saved) => entry;
    if (method === "GET")
        return id ? current ? json({ entry: current }) : fail("not_found", "That doesn’t exist.", 404)
            : json({ entries: entries.filter(e => !isLibraryType(url.searchParams.get("type")) || e.type === url.searchParams.get("type")).map(directory) });
    if (!["POST", "PATCH", "DELETE"].includes(method))
        return json({ error: "method" }, 405);
    if (method !== "POST" && !current)
        return fail("not_found", "That doesn’t exist.", 404);
    if (bytesOf(body) > LIBRARY_MAX_BYTES + 4096)
        return fail("toobig", "That’s too big to save. Try without what’s planned.", 413);
    if (method === "DELETE") {
        db.run("INSERT OR REPLACE INTO guest_meta(key,value) VALUES(?,?)", [key, JSON.stringify(entries.filter(e => e.id !== id))]);
        return json({ ok: true });
    }
    const type = current?.type ?? body.type, kind = current?.kind ?? (body.kind === undefined ? "planner" : body.kind);
    if (!isLibraryType(type))
        return fail("type", "Choose an app, a block or a field.");
    if (!isAppKind(kind) || (type !== "template" && kind !== "planner"))
        return fail("payload", "That can’t be saved.");
    const words = (v: unknown, max: number) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
    const name = words(body.name ?? current?.name, type === "field" ? FIELD_NAME_MAX : LIBRARY_NAME_MAX);
    if (!name)
        return fail("name", "Give it a short name.");
    const payload = body.payload === undefined && current ? current.payload : cleanPayload(type, body.payload, kind);
    if (!payload)
        return fail("payload", "That can’t be saved.");
    if (bytesOf(payload) > LIBRARY_MAX_BYTES)
        return fail("toobig", "That’s too big to save. Try without what’s planned.", 413);
    if (method === "POST" && entries.filter(e => e.type === type).length >= LIBRARY_CAPS[type])
        return fail("limit", "You’ve reached the limit. Delete one to save another.", 409);
    const entry: Saved = { id: current?.id ?? `pl_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`, kind, type, name,
        description: words(body.description ?? current?.description ?? "", LIBRARY_DESCRIPTION_MAX), payload, updatedAt: Math.floor(Date.now() / 1000), rev: (current?.rev ?? 0) + 1 };
    db.run("INSERT OR REPLACE INTO guest_meta(key,value) VALUES(?,?)", [key, JSON.stringify(current ? entries.map(e => e.id === id ? entry : e) : [...entries, entry])]);
    return json({ entry: directory(entry) }, method === "POST" ? 201 : 200);
}
async function save() {
    if (persist)
        await persist(exportBytes());
}
async function route(method: string, path: string, raw: unknown): Promise<Reply> {
    const url = new URL(path, "http://guest.local");
    const p = url.pathname.replace(/\/+$/, "") || "/";
    if (!p.startsWith("/api/"))
        return json({ error: "notfound" }, 404);
    const body = objectBody(raw);
    const seg = p.split("/").slice(1).map(decodeURIComponent);
    if (p === "/api/v1/do") {
        if (method !== "POST")
            return json({ error: "method" }, 405);
        if (bytesOf(raw) > TOOL_BODY_MAX_BYTES)
            return json({ error: "toobig" }, 413);
        const data = objectBody(body.data);
        if (data.tz === undefined)
            body.data = { ...data, tz };
        const { result, http } = await runDo(GUEST_ID, body);
        return json(result, http);
    }
    if (p === "/api/v1/tools") {
        if (method === "GET")
            return json({ tools: await listTools(GUEST_ID, true) });
        if (method !== "POST")
            return json({ error: "method" }, 405);
        if (bytesOf(raw) > TOOL_BODY_MAX_BYTES)
            return json({ error: "toobig" }, 413);
        const r = await createTool(GUEST_ID, { kind: body.kind, preset: body.preset, name: body.name, options: body.options }, { defaultOnly: body.automaticDefault === true });
        if (!r.ok && (r.error === "plan_required" || r.error === "free_limit"))
            return json({ error: r.error === "free_limit" ? FREE_LIMIT : PLAN_REQUIRED, code: r.error }, 402);
        if (!r.ok)
            return json({ error: r.error }, r.error === "limit" ? 409 : 400);
        return json({ tool: r.tool }, 201);
    }
    if (seg.length === 4 && seg[1] === "v1" && seg[2] === "tools") {
        const id = seg[3];
        if (method === "GET") {
            const tool = await getTool(GUEST_ID, id);
            return tool ? json({ tool }) : json({ error: "notfound" }, 404);
        }
        if (method === "PATCH") {
            if (bytesOf(raw) > TOOL_BODY_MAX_BYTES)
                return json({ error: "toobig" }, 413);
            if (typeof body.favourite !== "boolean")
                return json({ error: "empty" }, 400);
            const tool = await setFavourite(GUEST_ID, id, body.favourite);
            return tool ? json({ tool }) : json({ error: "notfound" }, 404);
        }
        if (method === "DELETE") {
            if (!/^t_[a-z0-9]{1,40}$/.test(id))
                return json({ error: "id" }, 400);
            await deleteTool(GUEST_ID, id);
            return json({ ok: true });
        }
        return json({ error: "method" }, 405);
    }
    if (p === "/api/space") {
        if (method === "GET")
            return json({ spaces: listSpaces() });
        if (method !== "POST")
            return json({ error: "method" }, 405);
        if (bytesOf(raw) > SPACE_BODY_MAX)
            return json({ error: "toobig" }, 413);
        if (body.template !== undefined || body.shared !== undefined)
            return GUEST_REFUSAL;
        const space = createSpace(body.name);
        return space ? json({ space }, 201) : GUEST_REFUSAL;
    }
    if (seg.length === 5 && seg[1] === "space" && seg[3] === "widgets") {
        const id = seg[2], tid = seg[4];
        if (method === "GET") {
            const r = readWidgetContent(id, tid);
            return r.ok ? json(r.snapshot) : json({ error: r.error }, 404);
        }
        if (method === "PATCH") {
            if (bytesOf(raw) > WIDGET_BODY_MAX)
                return json({ error: "toobig" }, 413);
            const r = writeWidgetContent(id, tid, body);
            return r.ok ? json(r.snapshot)
                : json({ error: r.error, snapshot: r.snapshot }, r.error === "notfound" ? 404 : r.error === "invalid" ? 400 : 409);
        }
        return json({ error: "method" }, 405);
    }
    if (seg.length === 3 && seg[1] === "space") {
        const id = seg[2];
        if (method === "GET") {
            const rev = Number(url.searchParams.get("rev"));
            const r = refreshSpace(id, Number.isFinite(rev) ? rev : -1, url.searchParams.get("members") ?? "");
            if (!r.ok)
                return json({ error: "notfound" }, 404);
            if (r.unchanged)
                return json(null, 204);
            return json({ space: r.space });
        }
        if (method === "PATCH") {
            if (bytesOf(raw) > SPACE_BODY_MAX)
                return json({ error: "toobig" }, 413);
            const rev = typeof body.rev === "number" && Number.isFinite(body.rev) ? body.rev : NaN;
            if (!Number.isFinite(rev))
                return json({ error: "rev required" }, 400);
            const r = patchSpace(id, { name: body.name, state: body.state, rev });
            if (r.ok)
                return json(r);
            if (r.error === "notfound")
                return json({ error: "notfound" }, 404);
            if (r.error === "toobig")
                return json({ error: "toobig" }, 413);
            if (r.error === "limit" || r.error === "layout_limit")
                return json({ error: r.error, space: r.space }, 409);
            return json({ error: "conflict", space: r.space }, 409);
        }
        if (method === "DELETE") {
            const r = deleteSpace(id);
            return r.ok ? json({ ok: true }) : r.error === "notfound" ? json({ error: "notfound" }, 404) : json({ error: "last" }, 409);
        }
        return json({ error: "method" }, 405);
    }
    if (p === "/api/v1/workspace/bootstrap") {
        if (method !== "POST")
            return json({ error: "method" }, 405);
        if (Object.keys(body).length)
            return json({ error: "unexpected_fields" }, 400);
        return json({ v: 1, account: GUEST_ID, spaces: ensureSpaces() });
    }
    if (p === "/api/preferences") {
        if (method === "GET")
            return getPreferences();
        if (bytesOf(raw) > 16384)
            return json({ error: "toobig" }, 413);
        if (method === "PUT")
            return putPreference(body);
        if (method === "PATCH")
            return patchPreference(body);
        return json({ error: "method" }, 405);
    }
    ;
    if (p === "/api/tools/templates")
        return libraryRoute(method, url, body);
    ;
    ;
    ;
    return GUEST_REFUSAL;
}
async function handle(req: Request): Promise<Reply> {
    if (!ready)
        throw new Error("ItshaGuestEngine.init() first");
    const method = String(req.method ?? "GET").toUpperCase();
    const path = String(req.path ?? "");
    return serial(async () => {
        const db = localDb();
        const before = totalChanges();
        db.run("SAVEPOINT guest_req");
        let reply: Reply;
        try {
            reply = await route(method, path, req.body ?? null);
            db.run("RELEASE guest_req");
        }
        catch (e) {
            try {
                db.run("ROLLBACK TO guest_req");
                db.run("RELEASE guest_req");
            }
            catch { }
            console.error("guest engine:", e);
            return { status: 500, body: { error: "Something went wrong on this device. Please try again." } };
        }
        if (totalChanges() !== before)
            await save();
        return reply;
    });
}
async function init(o: InitOptions): Promise<void> {
    if (!o || typeof o.persist !== "function")
        throw new Error("init({ persist }) is required");
    persist = o.persist;
    tz = typeof o.tz === "number" && Number.isFinite(o.tz) ? o.tz : new Date().getTimezoneOffset();
    const wasm: Record<string, unknown> = {};
    if (o.wasmBinary)
        wasm.wasmBinary = o.wasmBinary;
    else {
        const base = o.wasmUrl ? null : scriptBase;
        wasm.locateFile = (file: string) => o.wasmUrl ?? (base ? new URL(file, base).href : file);
    }
    await serial(async () => {
        await openDb(initSqlJs as unknown as (o: object) => Promise<SqlJsStatic>, wasm, o.bytes ?? null);
        ready = true;
    });
}
async function exportGuest() {
    if (!ready)
        throw new Error("ItshaGuestEngine.init() first");
    return serial(async () => {
        const before = totalChanges();
        const payload = buildExport();
        if (totalChanges() !== before)
            await save();
        return { ...payload, snapshotHash: await snapshotFingerprint(payload) };
    });
}
async function wipe(): Promise<void> {
    if (!ready)
        throw new Error("ItshaGuestEngine.init() first");
    await serial(async () => { freshDb(); await save(); });
}
const replica = (snapshot: ReplicaSnapshot, body: Record<string, unknown>, intent?: {
    id: string;
    at: number;
}) => serial(() => predict(snapshot, body, intent));
const api = { init, handle, exportGuest, wipe, replica, replicaVersion: 1, guestId: GUEST_ID, networkPaths: NETWORK_PATHS, version: 1 };
(globalThis as unknown as {
    ItshaGuestEngine: typeof api;
}).ItshaGuestEngine = api;
export default api;

import { mutationUUID, mutationTime } from "../guest/stubs/sync-context.ts";
import { and, asc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "../guest/db.ts";
import { entityDb, hydrateTool, deleteEntityTool } from "../guest/stubs/entity-db.ts";
import { hasPlan } from "../local/adapters/unit_988965bbc735f118.ts";
import type { ResourceReceipt } from "./resource-receipt.ts";
import { ToolRefusal, isFreeKind, freeCap, type FreeCap } from "./free-tier.ts";
import { paidToolLimit } from "../guest/stubs/plan-limits.ts";
import { PLANS } from "../local/adapters/unit_52eafa0a0bce39cb.ts";
import { CUSTOM_PRESET, DEFAULT_PRESET, KIND_PLURAL, TYPE_OF, cleanOptions, cleanToolName, effectiveOptions, isToolKind, presetIn, presetName, type ClientTool, type ToolKind, type ToolSummary } from "../app/space/workspace/tools.ts";
type Row = typeof schema.tool.$inferSelect;
type Db = Awaited<ReturnType<typeof getDb>>;
export function toClientTool(row: Row): ClientTool {
    let parsed: unknown = null;
    try {
        parsed = JSON.parse(row.options);
    }
    catch {
        parsed = null;
    }
    const kind: ToolKind = isToolKind(row.kind) ? row.kind : "todo";
    const legacy = parsed && typeof parsed === "object" ? (parsed as {
        view?: unknown;
    }).view : undefined;
    const cleaned = cleanOptions(kind, parsed);
    if (TYPE_OF[kind] === "list" && !cleaned.features && (legacy === "board" || legacy === "grouped"))
        cleaned.features = ["sections"];
    return {
        id: row.id,
        kind,
        type: TYPE_OF[kind],
        preset: row.preset,
        name: row.name,
        options: kind === "reminder" ? cleaned : effectiveOptions(kind, row.preset, cleaned),
        position: row.position,
        favourite: row.favouriteAt !== null,
        createdAt: Math.floor(row.createdAt.getTime() / 1000),
    };
}
export function toToolSummary(row: Row, template?: string): ToolSummary {
    const kind: ToolKind = isToolKind(row.kind) ? row.kind : "todo";
    const basedOn = row.preset === CUSTOM_PRESET && template && presetIn(kind, template) ? template : undefined;
    return { id: row.id, kind, type: TYPE_OF[kind], preset: row.preset, name: row.name, position: row.position,
        favourite: row.favouriteAt !== null, createdAt: Math.floor(row.createdAt.getTime() / 1000), ...(basedOn ? { basedOn } : {}) };
}
async function templatesOf(db: Db, userId: string): Promise<Map<string, string>> {
    try {
        const rows = await db.select({ id: schema.toolTemplate.toolId, template: schema.toolTemplate.template })
            .from(schema.toolTemplate).where(eq(schema.toolTemplate.userId, userId));
        return new Map(rows.map((r) => [r.id, r.template]));
    }
    catch {
        return new Map();
    }
}
const newId = () => "t_" + mutationUUID().replace(/-/g, "").slice(0, 16);
const ORDER = [asc(schema.tool.position), asc(schema.tool.createdAt), asc(schema.tool.id)];
export async function listTools(userId: string, templates = false, authoritative?: (row: Row) => boolean): Promise<ToolSummary[]> {
    const db = await getDb();
    const directory = db.select().from(schema.tool).where(eq(schema.tool.userId, userId)).orderBy(...ORDER);
    const [all, made] = await Promise.all([directory, templates ? templatesOf(db, userId) : null]);
    const rows = authoritative ? all.filter(authoritative) : all;
    if (authoritative)
        for (let start = 0; start < rows.length; start += 4) {
            const current = await Promise.all(rows.slice(start, start + 4).map((row) => hydrateTool(row).catch(() => row)));
            rows.splice(start, current.length, ...current);
        }
    return rows.map((row) => toToolSummary(row, made?.get(row.id)));
}
export async function getTool(userId: string, id: string): Promise<ClientTool | null> {
    const db = await getDb();
    const rows = await db.select().from(schema.tool)
        .where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, id))).limit(1);
    return rows[0] ? toClientTool(await hydrateTool(rows[0])) : null;
}
export async function getToolSummary(userId: string, id: string): Promise<ToolSummary | null> {
    const db = await getDb();
    const rows = await db.select().from(schema.tool)
        .where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, id))).limit(1);
    return rows[0] ? toToolSummary(rows[0]) : null;
}
export type ReadTiming = (stage: "directory" | "metadata" | "rows" | "spaces" | "content" | "local_eea82f53ecae" | "local_e6f0a1fbb43c", elapsedMs: number) => void;
export async function measureRead<T>(stage: Parameters<ReadTiming>[0], record: ReadTiming | undefined, read: () => Promise<T>): Promise<T> {
    const started = performance.now();
    try {
        return await read();
    }
    finally {
        record?.(stage, performance.now() - started);
    }
}
export function createToolReadCache(record?: ReadTiming) {
    const owned = new Map<string, Promise<ClientTool | null>>();
    return {
        record,
        get(userId: string, id: string): Promise<ClientTool | null> {
            const key = JSON.stringify([userId, id]);
            let pending = owned.get(key);
            if (!pending) {
                const started = performance.now();
                pending = getTool(userId, id).finally(() => record?.("metadata", performance.now() - started));
                owned.set(key, pending);
            }
            return pending;
        },
    };
}
export type ToolReadCache = ReturnType<typeof createToolReadCache>;
export type CreateToolResult = {
    ok: true;
    tool: ClientTool;
} | {
    ok: false;
    error: "kind" | "name" | "preset" | "limit" | "total_limit" | "plan_required" | "free_limit";
    message?: string;
    cap?: FreeCap;
};
export function capMessage(kind: ToolKind, code: "limit" | "total_limit", cap: number): string {
    const pro = PLANS.pro[code === "limit" ? "savedToolsPerKind" : "savedToolsTotal"];
    const plan = cap >= pro ? "Pro" : "Plus";
    const what = code === "limit" ? KIND_PLURAL[kind] : "saved tools in all";
    return `${plan} keeps up to ${cap} ${what}. Remove one to make room${plan === "Plus" ? `, or move to Pro for up to ${pro}` : ""}.`;
}
async function capRefusal(db: Db, userId: string, kind: ToolKind): Promise<CreateToolResult> {
    const [row] = await db.select({
        n: sql<number> `count(*)`,
        perKind: sql<number> `${paidToolLimit(userId, "savedToolsPerKind")}`,
        total: sql<number> `${paidToolLimit(userId, "savedToolsTotal")}`,
    }).from(schema.tool).where(and(eq(schema.tool.userId, userId), eq(schema.tool.kind, kind)));
    const perKind = Number(row?.perKind) || 0, total = Number(row?.total) || 0;
    if (!perKind || !total)
        return { ok: false, error: "plan_required" };
    const code = Number(row?.n) >= perKind ? "limit" : "total_limit";
    return { ok: false, error: code, message: capMessage(kind, code, code === "limit" ? perKind : total) };
}
export async function createTool(userId: string, input: {
    kind: unknown;
    preset?: unknown;
    name?: unknown;
    options?: unknown;
}, { id, receipt, uncapped = false, defaultOnly = false, ownOptions, sqlPosition = false }: {
    id?: string;
    receipt?: ResourceReceipt | null;
    uncapped?: boolean;
    defaultOnly?: boolean;
    ownOptions?: unknown;
    sqlPosition?: boolean;
} = {}): Promise<CreateToolResult> {
    const db = await getDb();
    const replay = async () => {
        if (!receipt)
            return;
        const [saved] = await db.select().from(schema.accountSyncReceipt).where(eq(schema.accountSyncReceipt.key, receipt.key));
        if (!saved)
            return;
        if (saved.input !== receipt.input)
            throw Response.json({ error: "This request belongs to different saved input." }, { status: 409 });
        return JSON.parse(saved.result) as CreateToolResult;
    };
    const previous = await replay();
    if (previous)
        return previous;
    if (!isToolKind(input.kind))
        return { ok: false, error: "kind" };
    const kind = input.kind;
    let preset = typeof input.preset === "string" ? input.preset : CUSTOM_PRESET;
    if (kind === "reminder" && input.preset === undefined)
        preset = DEFAULT_PRESET.reminder;
    if (preset !== CUSTOM_PRESET && !presetIn(kind, preset))
        return { ok: false, error: "preset" };
    const wanted = input.name === undefined ? presetName(kind, preset) : cleanToolName(input.name);
    if (!wanted)
        return { ok: false, error: "name" };
    const options = cleanOptions(kind, preset === CUSTOM_PRESET ? input.options
        : ownOptions !== undefined ? ownOptions : presetIn(kind, preset)?.options ?? {});
    const resolvedDefault = async (tool: ClientTool): Promise<CreateToolResult> => {
        const result = { ok: true as const, tool };
        if (receipt) {
            await db.insert(schema.accountSyncReceipt).values({ key: receipt.key, userId, input: receipt.input,
                result: JSON.stringify(result), createdAt: Date.now() }).onConflictDoNothing();
            return await replay() ?? result;
        }
        return result;
    };
    if (defaultOnly) {
        const found = await findDefault(userId, kind, preset);
        if (found)
            return resolvedDefault(found);
    }
    const paid = await hasPlan(userId);
    if (!paid && !isFreeKind(kind) && !(kind === "embed" && options.media === "url" && (options.src ?? []).every(src => /^https?:\/\//.test(src))))
        return { ok: false, error: "plan_required" };
    const existing = sqlPosition && !receipt ? null : await db.select({ name: schema.tool.name }).from(schema.tool)
        .where(and(eq(schema.tool.userId, userId), eq(schema.tool.kind, kind)));
    const cap = sql ` where 1`;
    const defaultGuard = defaultOnly ? sql ` and not exists (select 1 from tool where user_id=${userId} and kind=${kind} and preset=${preset})` : sql ``;
    const now = new Date(mutationTime());
    const row: Row = {
        id: id && /^t_[a-z0-9]{1,40}$/.test(id) ? id : newId(), userId, kind, type: TYPE_OF[kind], preset, name: wanted,
        options: JSON.stringify(options), position: existing?.length ?? 0, favouriteAt: null, createdAt: now, updatedAt: now,
    };
    const t = Math.floor(now.getTime() / 1000);
    const nameSql = sql `(with recursive names(n,label) as (
    select 1,${wanted} union all select n+1,${wanted} || ' ' || (n+1) from names
    where n<(select count(*)+1 from tool where user_id=${userId} and kind=${kind})
  ) select label from names where not exists (
    select 1 from tool where user_id=${userId} and kind=${kind} and lower(name)=lower(names.label)
  ) order by n limit 1)`;
    const position = existing ? sql `${row.position}` : sql `(select count(*) from tool where user_id=${userId} and kind=${kind})`;
    const write = db.insert(schema.tool).select(sql `select ${row.id},${userId},${kind},${row.type},${preset},${nameSql},${row.options},${position},NULL,${t},${t}${cap}${defaultGuard}`).returning();
    const result = { ok: true as const, tool: toClientTool(row) };
    let inserted;
    try {
        inserted = receipt ? (await db.batch([write, db.insert(schema.accountSyncReceipt).select(sql `select ${receipt.key},${userId},${receipt.input},json_set(${JSON.stringify(result)},'$.tool.name',(select name from tool where id=${row.id} and user_id=${userId})),${Date.now()} where changes()>0`)]))[0] : await write;
    }
    catch (error) {
        const saved = await replay();
        if (saved)
            return saved;
        throw error;
    }
    if (!inserted.length) {
        if (defaultOnly) {
            const found = await findDefault(userId, kind, preset);
            if (found)
                return resolvedDefault(found);
        }
        return paid ? await capRefusal(db, userId, kind) : { ok: false, error: 'free_limit', cap: freeCap('apps', Number((await db.select({ n: sql<number> `count(*)` }).from(schema.tool).where(and(eq(schema.tool.userId, userId), sql `${schema.tool.kind} not in ('timer','youtube','embed')`)))[0].n)) };
    }
    if (preset === CUSTOM_PRESET && options.basedOn)
        await db.insert(schema.toolTemplate).values({ toolId: row.id, userId, template: options.basedOn }).onConflictDoNothing().catch(() => { });
    return { ok: true, tool: toClientTool(inserted[0]) };
}
async function findDefault(userId: string, kind: ToolKind, preset: string): Promise<ClientTool | null> {
    const db = await getDb();
    const rows = await db.select().from(schema.tool)
        .where(and(eq(schema.tool.userId, userId), eq(schema.tool.kind, kind), eq(schema.tool.preset, preset)))
        .orderBy(...ORDER).limit(1);
    return rows[0] ? toClientTool(await hydrateTool(rows[0])) : null;
}
export async function ensureDefault(userId: string, kind: ToolKind, preset: string): Promise<ClientTool> {
    const found = await findDefault(userId, kind, preset);
    if (found)
        return found;
    const made = await createTool(userId, { kind, preset }, { defaultOnly: true });
    if (!made.ok && (made.error === "plan_required" || made.error === "free_limit" || made.error === "limit" || made.error === "total_limit"))
        throw new ToolRefusal(made.error, made.message, made.cap);
    if (!made.ok)
        throw new Error(`default tool: ${made.error}`);
    return made.tool;
}
export type ResolveResult = {
    ok: true;
    tool: ClientTool;
} | {
    ok: false;
    choose: ToolSummary[];
} | {
    ok: false;
    notFound: true;
};
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export async function resolveTool(userId: string, kind: ToolKind, ref?: unknown, create = true): Promise<ResolveResult> {
    const fallback = async (preset: string): Promise<ResolveResult> => {
        if (create)
            return { ok: true, tool: await ensureDefault(userId, kind, preset) };
        const tool = await findDefault(userId, kind, preset);
        return tool ? { ok: true, tool } : { ok: false, notFound: true };
    };
    if (ref === undefined || ref === null || ref === "")
        return fallback(DEFAULT_PRESET[kind]);
    if (typeof ref !== "string")
        return { ok: false, notFound: true };
    if (ref.startsWith("preset:")) {
        const preset = ref.slice(7);
        if (presetIn(kind, preset))
            return fallback(preset);
        return { ok: false, notFound: true };
    }
    if (/^t_[a-z0-9]{1,40}$/.test(ref)) {
        const tool = await getTool(userId, ref);
        return tool?.kind === kind ? { ok: true, tool } : { ok: false, notFound: true };
    }
    const db = await getDb();
    const directory = await db.select().from(schema.tool)
        .where(and(eq(schema.tool.userId, userId), eq(schema.tool.kind, kind))).orderBy(...ORDER);
    const rows = directory;
    const want = norm(ref);
    if (!want)
        return { ok: false, notFound: true };
    const exact = rows.filter((r) => norm(r.name) === want);
    if (exact.length === 1)
        return { ok: true, tool: toClientTool(await hydrateTool(exact[0])) };
    const loose = exact.length ? exact : rows.filter((r) => norm(r.name).includes(want) || want.includes(norm(r.name)));
    if (loose.length === 1)
        return { ok: true, tool: toClientTool(await hydrateTool(loose[0])) };
    if (loose.length > 1)
        return { ok: false, choose: loose.map((row) => toToolSummary(row)) };
    return { ok: false, notFound: true };
}
export async function countItems(toolId: string, userId: string): Promise<number> {
    const db = await entityDb('tool', toolId, userId);
    const [{ n }] = await db.select({ n: sql<number> `count(*)` }).from(schema.item).where(eq(schema.item.toolId, toolId));
    return n;
}
export async function updateTool(userId: string, id: string, patch: {
    name?: string;
    options?: Record<string, unknown>;
}): Promise<ClientTool | null> {
    const set: Record<string, unknown> = { updatedAt: new Date(mutationTime()) };
    if (patch.name !== undefined) {
        const name = cleanToolName(patch.name);
        if (!name)
            return null;
        set.name = name;
    }
    if (patch.options !== undefined)
        set.options = JSON.stringify(patch.options);
    const db = await entityDb('tool', id, userId);
    const updated = await db.update(schema.tool).set(set)
        .where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, id))).returning();
    return updated[0] ? toClientTool(updated[0]) : null;
}
export async function setFavourite(userId: string, id: string, favourite: boolean): Promise<ClientTool | null> {
    if (!await getTool(userId, id))
        return null;
    const db = await entityDb('tool', id, userId);
    const updated = await db.update(schema.tool)
        .set({ favouriteAt: favourite ? Math.floor(mutationTime() / 1000) : null, updatedAt: new Date(mutationTime()) })
        .where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, id)))
        .returning();
    return updated[0] ? toClientTool(updated[0]) : null;
}
export async function deleteTool(userId: string, id: string): Promise<void> {
    await deleteEntityTool(id, userId);
}

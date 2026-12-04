import { retrieveRows } from "../local/adapters/unit_8be9a92b43034605.ts";
import { mutationUUID, mutationTime, syncExecution } from "../guest/stubs/sync-context.ts";
import { listAddReceipt, canonicalAdd, addRequest } from "./list-add-receipt.ts";
import { TODO_DEPTH_ERROR, TODO_MAX_DEPTH, todoDepth, todoParentError, todoSubtree } from "../app/space/workspace/todo-tree.ts";
import { cleanRepeatRule, nextOccurrence, reminderDate, type ReminderFields } from "../app/space/workspace/bodies/reminders/schedule.ts";
import { local_fcc8bc927d55, plannerImagesOn, type Local_0e42875736f9 } from "../app/space/workspace/social-content.ts";
import { bindListImages } from "../guest/stubs/list-images.ts";
import { moveReminder, reminderGroup, type ReminderOrder } from "../app/space/workspace/reminder-order.ts";
import { listImageURL, storedListImage } from "../app/space/workspace/list-images.ts";
import { cleanTaskPatch, dependencyError, nextTaskAt, taskDone, type TaskDetails } from "../app/space/workspace/todo-details.ts";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "../guest/db.ts";
import { entityDb } from "../guest/stubs/entity-db.ts";
import { transferTodo } from "../guest/stubs/todo-transfer.ts";
import { DURATION_MAX_S, ENTRIES_MAX, ITEMS_MAX, QTY_MAX, TAG_MAX, cleanDue, cleanRating, cleanShort, cleanText, cleanValue, type Entry, type Item, type Page, cleanNoteAudio, type NoteAudio } from "../app/space/workspace/items.ts";
import { SPEECH, STORAGE } from "../local/adapters/unit_5d4ef5431400dbe5.ts";
import { isTableAt, parseTable, tableEnd, tableSummary } from "../app/space/workspace/bodies/notes/table.ts";
import { DEFAULT_GRID, EMBED_MAX, KIND_LABEL, PAGE_MAX, REST_DEFAULT, TIMER_MAX_SECONDS, TYPE_OF, WORKOUT_ROWS_MAX, cleanOptions, cleanPriority, cleanToolName, cleanUrl, fmtSeconds, gridCell, gridDayKnown, GRID_DAY_ERROR, isIsoDay, isSetTag, plannerModules, logValueOf, mainSection, reminderDefaults, renameColMeta, slotRenames, timerLength, timerPhase, timerRunElapsed, timerRunRemaining, timerRunDeadline, timerRunId, timerIsPaused, TIMER_RUN_REVISION_MAX, toolRef, type ClientTool, type ExpenseEntryFields, type ToolKind, type ToolOptions, type TimerRun } from "../app/space/workspace/tools.ts";
import { createTool, resolveTool, toClientTool, updateTool, type ToolReadCache } from "./list-tools.ts";
import { DAY, dayKey, dayStart, trackerSummary, writtenTz, type TrackerSummary } from "./tracker-summary.ts";
import { isCurrency, faceOf } from "../app/space/workspace/tracker-format.ts";
import { isHue } from "../app/space/workspace/tool-palette.ts";
import { applyFieldPatch, mergeFieldDefs, readFieldValues, type FieldValue } from "../app/space/workspace/planner-fields.ts";
import { grantedTool, isPrivateCopy } from "../local/adapters/unit_115b027ef769453a.ts";
import { hasPlan, PLAN_REQUIRED } from "../local/adapters/unit_988965bbc735f118.ts";
import { FREE_LIMIT, type FreeCap, ToolRefusal, isFreeKind } from "./free-tier.ts";
import { local_2a82d8a1ee2c, spendDaily } from "../guest/stubs/daily-cap.ts";
import { claimAccountDaily, ROW_BUDGET_TEXT, RowBudgetRefusal } from "../guest/stubs/write-limit.ts";
import { REMINDER_EVERY_MAX, dayOfMonthIn, everyOf, isReminderRepeat, routineStart, type ReminderRepeat } from "../app/space/workspace/list-data.ts";
export type DoStatus = "done" | "choose" | "error";
export type DoResult = {
    status: DoStatus;
    id: string;
    text: string;
    data: Record<string, unknown>;
};
export type DoOutcome = {
    result: DoResult;
    http: number;
};
const VERBS = ["create", "add", "done", "update", "remove", "read", "start", "stop", "pause", "resume"] as const;
type Verb = (typeof VERBS)[number];
const isVerb = (v: unknown): v is Verb => typeof v === "string" && (VERBS as readonly string[]).includes(v);
type ItemRow = typeof schema.item.$inferSelect;
type Meta = TaskDetails & ReminderFields & {
    local_3e860f41a5ea?: Local_0e42875736f9;
    clientRequestId?: string;
    reminderOrder?: ReminderOrder;
    qty?: string;
    section?: string;
    colour?: string;
    pinned?: boolean;
    priority?: number;
    audio?: NoteAudio;
    day?: string;
    slot?: string;
    reps?: number;
    sets?: number;
    rest?: number;
    vol?: number;
    from?: number;
    rate?: number;
    description?: string;
    payer?: string;
    time?: string;
    mins?: number;
    place?: string;
    who?: string;
    f?: Record<string, FieldValue>;
    ex?: {
        n: string;
        w: number;
        s: number;
        r: number;
        v: number;
    }[];
    by?: string;
    doneBy?: string;
    repeat?: ReminderRepeat;
    timeZone?: string;
    anchor?: number;
    dom?: number;
    every?: number;
    lead?: number;
    amount?: string;
    year?: number;
    skips?: number[];
    firedAt?: number;
    days?: number[];
    minutes?: number;
    weight?: number;
    timed?: boolean;
    duration?: number;
    ticks?: Record<string, number>;
    log?: Record<string, {
        start?: number;
        sets: number[];
    }>;
    rec?: 1;
    wid?: string;
    wn?: string;
    eid?: string;
    wd?: number;
    secs?: number;
    ss?: number[];
    setRows?: SetRow[];
    link?: boolean;
    sr?: SetRow[];
};
type SetRow = {
    reps: number;
    weight?: number;
    warm?: true;
};
const metaOf = (row: ItemRow): Meta => {
    try {
        const m = row.meta ? JSON.parse(row.meta) : null;
        return m && typeof m === "object" ? (m as Meta) : {};
    }
    catch {
        return {};
    }
};
const toClient = (row: ItemRow, kind: ToolKind): Item => {
    const m = metaOf(row);
    return {
        ...Object.fromEntries(["local_3e860f41a5ea", "images", "notes", "links", "tags", "scheduledAt", "remindAt", "assignee", "blockedBy", "recurrence", "nextAt", "history", "completionCount", "anchor",
            "every", "lead", "amount", "year", "skips", "reminderOrder", "leads", "repeatRule", "seriesCount", "occurrenceLog", "dose", "dom"].filter(k => k in m).map(k => [k, m[k as keyof Meta]])),
        ...(m.images && row.toolId && (kind === "todo" || kind === "reminder" || kind === "planner") ? { images: m.images.map(image => { const stored = storedListImage(image); return stored ? listImageURL({ ...stored, kind, tool: row.toolId! }) : image; }) } : {}),
        ...(m.clientRequestId ? { clientRequestId: m.clientRequestId } : {}),
        id: row.id,
        kind: kind === "reminder" ? "reminder" : "todo",
        text: row.text,
        done: row.doneAt !== null,
        doneAt: row.doneAt ?? null,
        dueAt: row.at ?? null,
        qty: typeof m.qty === "string" ? m.qty : null,
        section: typeof m.section === "string" ? m.section : null,
        day: typeof m.day === "string" ? m.day : null,
        slot: typeof m.slot === "string" ? m.slot : null,
        parentId: row.parentId ?? null,
        priority: typeof m.priority === "number" ? m.priority : null,
        position: row.position,
        createdAt: Math.floor(row.createdAt.getTime() / 1000),
        by: typeof m.by === "string" ? m.by : null,
        doneBy: typeof m.doneBy === "string" ? m.doneBy : null,
        repeat: isReminderRepeat(m.repeat) ? m.repeat : null,
        ...(typeof m.time === "string" ? { time: m.time } : {}), ...(typeof m.mins === "number" ? { mins: m.mins } : {}),
        ...(typeof m.colour === "string" ? { colour: m.colour } : {}), ...(typeof m.place === "string" ? { place: m.place } : {}),
        ...(typeof m.who === "string" ? { who: m.who } : {}),
        ...(readFieldValues(m.f) ? { f: readFieldValues(m.f) } : {}),
        timeZone: typeof m.timeZone === "string" ? m.timeZone : null,
    };
};
const toEntry = (row: ItemRow): Entry & ExpenseEntryFields => ({
    id: row.id,
    at: row.at ?? Math.floor(row.createdAt.getTime() / 1000),
    value: row.value ?? null,
    unit: row.unit ?? null,
    tag: row.tag ?? null,
    text: row.text || null,
    createdAt: Math.floor(row.createdAt.getTime() / 1000),
    by: typeof metaOf(row).by === "string" ? metaOf(row).by! : null,
    from: typeof metaOf(row).from === "number" ? metaOf(row).from! : null,
    rating: typeof metaOf(row).rate === "number" ? metaOf(row).rate! : null,
    ...(typeof metaOf(row).description === "string" ? { description: cleanShort(metaOf(row).description, 120) } : {}),
    ...(typeof metaOf(row).payer === "string" ? { payer: cleanShort(metaOf(row).payer, 40) } : {}),
});
const NOTE_AUDIO_MAX_MS = STORAGE.noteAudioMaxSeconds * 1000 + 2000;
const toPage = (row: ItemRow): Page => ({
    id: row.id,
    text: row.text,
    colour: metaOf(row).colour ?? null,
    pinned: metaOf(row).pinned === true,
    audio: metaOf(row).audio ?? null,
    position: row.position,
    createdAt: Math.floor(row.createdAt.getTime() / 1000),
    updatedAt: Math.floor(row.updatedAt.getTime() / 1000),
    by: typeof metaOf(row).by === "string" ? metaOf(row).by! : null,
});
function fieldsFor(tool: ClientTool) {
    const f = tool.options.features ?? [];
    const pm = tool.kind === "planner" ? plannerModules(tool.options) : new Set<string>();
    const board = tool.options.listView === "board";
    return {
        due: tool.kind === "reminder" || f.includes("due"),
        qty: f.includes("qty"),
        sections: f.includes("sections") || board
            ? (tool.options.sections?.length ? tool.options.sections : ["To do", "Doing", "Done"]) : null,
        grid: tool.options.listView === "grid" ? (tool.options.grid ?? DEFAULT_GRID) : null,
        priority: f.includes("priority"),
        cell: { dated: pm.has("dated") || tool.options.period === "range", someday: pm.has("someday"), norows: tool.options.period === "range" && !tool.options.range },
        time: pm.has("time"), colour: pm.has("colour"), place: pm.has("place"),
        fields: tool.kind === "planner" ? tool.options.fields ?? [] : [],
    };
}
const REMINDER_LEAD_MAX = 60 * 86400, REMINDER_AMOUNT_MAX = 24;
export function applyReminderExtras(src: Record<string, unknown>, meta: Meta): boolean {
    let changed = false;
    const cleared = (v: unknown) => v === null || v === "" || v === 0;
    const int = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
    const drop = (k: "every" | "lead" | "amount" | "year") => {
        if (meta[k] !== undefined) {
            delete meta[k];
            changed = true;
        }
    };
    if (src.every !== undefined) {
        if (cleared(src.every) || src.every === 1)
            drop("every");
        else if (!int(src.every, 2, REMINDER_EVERY_MAX))
            throw Error(`Repeat every 1 to ${REMINDER_EVERY_MAX}.`);
        else {
            meta.every = src.every as number;
            changed = true;
        }
    }
    if (meta.every !== undefined) {
        if (meta.repeat === "weekly" && meta.every === 2) {
            meta.repeat = "biweekly";
            drop("every");
        }
        else if (everyOf(meta.repeat, meta.every) === 1)
            drop("every");
    }
    if (src.lead !== undefined) {
        if (cleared(src.lead))
            drop("lead");
        else if (!int(src.lead, 60, REMINDER_LEAD_MAX))
            throw Error("Choose an early reminder up to 60 days before.");
        else {
            meta.lead = src.lead as number;
            changed = true;
        }
    }
    if (src.amount !== undefined) {
        if (src.amount !== null && typeof src.amount !== "string")
            throw Error("Write the amount as text, like $1,200.");
        const a = cleanShort(src.amount, REMINDER_AMOUNT_MAX);
        if (a) {
            meta.amount = a;
            changed = true;
        }
        else
            drop("amount");
    }
    if (src.year !== undefined) {
        if (cleared(src.year))
            drop("year");
        else if (!int(src.year, 1900, 2100))
            throw Error("Choose a year between 1900 and 2100.");
        else {
            meta.year = src.year as number;
            changed = true;
        }
    }
    if (src.leads !== undefined) {
        if (src.leads !== null && (!Array.isArray(src.leads) || src.leads.length > 6 || src.leads.some(v => !int(v, 60, REMINDER_LEAD_MAX))))
            throw Error("Choose up to six early alerts, 1 minute to 60 days before.");
        meta.leads = [...new Set((src.leads ?? []) as number[])].sort((a, b) => b - a);
        if (meta.leads.length)
            meta.lead = meta.leads[0];
        else
            delete meta.lead;
        changed = true;
    }
    else if (src.lead !== undefined && meta.leads) {
        delete meta.leads;
        changed = true;
    }
    if (src.dose !== undefined) {
        if (src.dose !== null && typeof src.dose !== "string")
            throw Error("Write the dose as text.");
        meta.dose = cleanShort(src.dose, 120) || undefined;
        changed = true;
    }
    if (src.repeatRule !== undefined) {
        meta.repeatRule = cleanRepeatRule(src.repeatRule, meta.repeat);
        meta.seriesCount = 0;
        changed = true;
    }
    else if (src.repeat !== undefined && meta.repeatRule && meta.repeat) {
        const { weekdays, ordinal, afterCompletion, ...end } = meta.repeatRule;
        meta.repeatRule = cleanRepeatRule({ ...end,
            ...(["weekly", "biweekly"].includes(meta.repeat ?? "") && weekdays ? { weekdays } : {}),
            ...(meta.repeat === "monthly" && ordinal ? { ordinal } : {}),
            ...(afterCompletion && ["daily", "weekly", "biweekly", "monthly", "yearly"].includes(meta.repeat ?? "") ? { afterCompletion } : {}),
        }, meta.repeat);
        changed = true;
    }
    if (!meta.repeat && meta.repeatRule) {
        delete meta.repeatRule;
        changed = true;
    }
    return changed;
}
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
function applyPlanFields(src: Record<string, unknown>, meta: Meta, f: ReturnType<typeof fieldsFor>, adding = false): boolean {
    let changed = false;
    const clear = (v: unknown) => v === null || v === "";
    if (f.time && src.time !== undefined) {
        if (clear(src.time))
            delete meta.time;
        else if (typeof src.time === "string" && CLOCK.test(src.time.trim()))
            meta.time = src.time.trim();
        else
            throw Error("Use a time like 07:30.");
        changed = true;
    }
    if (f.time && src.mins !== undefined) {
        const n = Number(src.mins);
        if (clear(src.mins))
            delete meta.mins;
        else if (Number.isInteger(n) && n >= 1 && n <= 1440)
            meta.mins = n;
        else
            throw Error("A length is between 1 minute and 24 hours.");
        changed = true;
    }
    if (f.colour && src.colour !== undefined) {
        if (clear(src.colour))
            delete meta.colour;
        else if (isHue(src.colour))
            meta.colour = src.colour;
        else
            throw Error("Choose one of the colors.");
        changed = true;
    }
    if (f.place)
        for (const k of ["place", "who"] as const)
            if (src[k] !== undefined) {
                const v = cleanShort(src[k], 40);
                if (v)
                    meta[k] = v;
                else
                    delete meta[k];
                changed = true;
            }
    if (src.f !== undefined && src.f !== null) {
        const known = new Set(f.fields.map((d) => d.id));
        const patch = adding ? Object.fromEntries(Object.entries(rec(src.f)).filter(([k]) => known.has(k))) : src.f;
        if (!adding || Object.keys(rec(patch)).length) {
            const next = applyFieldPatch(readFieldValues(meta.f) ?? undefined, patch, f.fields);
            if (next)
                meta.f = next;
            else
                delete meta.f;
            changed = true;
        }
    }
    return changed;
}
const sectionOf = (v: unknown, sections: string[] | null): string | null => {
    if (!sections)
        return null;
    const want = typeof v === "string" ? v.trim().toLowerCase() : "";
    return sections.find((x) => x.toLowerCase() === want) ?? sections[0];
};
const actionId = () => "a_" + mutationUUID().replace(/-/g, "").slice(0, 10);
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const quote = (s: string) => `“${s.length > 40 ? s.slice(0, 39) + "…" : s}”`;
const nowS = () => Math.floor(mutationTime() / 1000);
const INSERT_CHUNK_BYTES = 512 * 1024;
const ASSIGNEES_PER_REQUEST_MAX = 32;
export async function insertItems(db: Awaited<ReturnType<typeof getDb>>, rows: ItemRow[], { skipExisting = false, budgeted = false, pageLimit }: {
    skipExisting?: boolean;
    budgeted?: boolean;
    pageLimit?: number;
} = {}) {
    if (!budgeted && rows.length) {
        const claim = await claimAccountDaily(rows[0].userId, "rows", rows.length);
        if (!claim.allowed)
            throw new RowBudgetRefusal(claim.retryAfter);
    }
    const secs = (d: Date) => Math.floor(d.getTime() / 1000);
    const json = rows.map((r) => JSON.stringify({ ...r, createdAt: secs(r.createdAt), updatedAt: secs(r.updatedAt) }));
    let inserted = 0;
    for (let i = 0; i < json.length;) {
        let bytes = 0, j = i;
        while (j < json.length && (j === i || bytes + json[j].length <= INSERT_CHUNK_BYTES))
            bytes += json[j++].length + 1;
        if (pageLimit !== undefined)
            j = json.length;
        const incoming = `[${json.slice(i, j).join(",")}]`;
        const capacity = pageLimit === undefined ? sql `true` : sql `(SELECT count(*) FROM item
      WHERE user_id=${rows[0].userId} AND tool_id=${rows[0].toolId} AND kind='item') + ${rows.length} <= ${pageLimit}`;
        const saved: unknown = await db.run(sql `INSERT INTO item (id,user_id,tool_id,parent_id,kind,position,text,done_at,at,value,unit,tag,meta,created_at,updated_at)
      SELECT json_extract(value,'$.id'),json_extract(value,'$.userId'),json_extract(value,'$.toolId'),json_extract(value,'$.parentId'),
        coalesce(json_extract(value,'$.kind'),'item'),coalesce(json_extract(value,'$.position'),0),coalesce(json_extract(value,'$.text'),''),
        json_extract(value,'$.doneAt'),json_extract(value,'$.at'),json_extract(value,'$.value'),json_extract(value,'$.unit'),json_extract(value,'$.tag'),
        json_extract(value,'$.meta'),json_extract(value,'$.createdAt'),json_extract(value,'$.updatedAt')
      FROM json_each(${incoming}) WHERE ${capacity} ${skipExisting ? sql `ON CONFLICT DO NOTHING` : sql ``}`);
        if (pageLimit !== undefined) {
            const changes = (saved as {
                meta?: {
                    changes?: unknown;
                };
            } | null)?.meta?.changes;
            inserted += typeof changes === "number" ? changes : j - i;
        }
        i = j;
    }
    return inserted;
}
async function insertCardItems(db: Awaited<ReturnType<typeof getDb>>, made: ItemRow[], actor: string, data: Record<string, unknown>, result: Record<string, unknown>, options: {
    skipExisting?: boolean;
    pageLimit?: number;
} = {}): Promise<{
    inserted: number;
    data: Record<string, unknown>;
    changed?: boolean;
}> {
    const request = addRequest(data.clientRequestId);
    if (!request)
        return { inserted: await insertItems(db, made, options), data: result };
    const key = JSON.stringify([actor, made[0].toolId, request]), input = canonicalAdd(data);
    const replay = async () => {
        const [prior] = await db.select().from(listAddReceipt).where(eq(listAddReceipt.key, key));
        return prior ? { inserted: made.length, data: JSON.parse(prior.result) as Record<string, unknown>, ...(prior.input !== input ? { changed: true } : {}) } : null;
    };
    const previous = await replay();
    if (previous)
        return previous;
    const claim = await claimAccountDaily(made[0].userId, "rows", made.length);
    if (!claim.allowed)
        throw new RowBudgetRefusal(claim.retryAfter);
    const incoming = JSON.stringify(made.map(r => ({ ...r, createdAt: Math.floor(r.createdAt.getTime() / 1000), updatedAt: Math.floor(r.updatedAt.getTime() / 1000) })));
    const capacity = options.pageLimit === undefined ? sql `true` : sql `(SELECT count(*) FROM item
    WHERE user_id=${made[0].userId} AND tool_id=${made[0].toolId} AND kind='item')+${made.length}<=${options.pageLimit}`;
    const insert = db.insert(schema.item).select(sql `SELECT
    json_extract(value,'$.id'),json_extract(value,'$.userId'),json_extract(value,'$.toolId'),json_extract(value,'$.parentId'),
    json_extract(value,'$.kind'),json_extract(value,'$.position'),json_extract(value,'$.text'),json_extract(value,'$.doneAt'),
    json_extract(value,'$.at'),json_extract(value,'$.value'),json_extract(value,'$.unit'),json_extract(value,'$.tag'),
    json_extract(value,'$.meta'),json_extract(value,'$.createdAt'),json_extract(value,'$.updatedAt')
    FROM json_each(${incoming}) WHERE ${capacity} ${options.skipExisting ? sql `ON CONFLICT DO NOTHING` : sql ``}`);
    const landed = db.select({ count: sql<number> `count(*)` }).from(schema.item)
        .where(sql `${schema.item.id} IN (SELECT json_extract(value,'$.id') FROM json_each(${incoming}))`);
    try {
        const saved = await db.batch([insert, db.insert(listAddReceipt).select(sql `SELECT ${key},${input},${JSON.stringify(result)},${nowS()}
      WHERE (SELECT count(*) FROM item WHERE id IN (SELECT json_extract(value,'$.id') FROM json_each(${incoming})))=${made.length}`), landed]);
        const inserted = (saved[2] as unknown as {
            count: number;
        }[])[0].count;
        if (inserted !== made.length) {
            const prior = await replay();
            if (prior)
                return prior;
        }
        return { inserted, data: result };
    }
    catch (error) {
        const prior = await replay();
        if (prior)
            return prior;
        throw error;
    }
}
function fail(id: string, code: string, text: string, http = 400, cap?: FreeCap): DoOutcome {
    return { result: { status: "error", id, text, data: { code, ...cap } }, http };
}
const ok = (id: string, text: string, data: Record<string, unknown> = {}, http = 200): DoOutcome => ({ http, result: { status: "done", id, text, data } });
const tzOf = (v: unknown): number => {
    const n = typeof v === "number" ? v : NaN;
    return Number.isFinite(n) && Math.abs(n) <= 900 ? Math.round(n) * 60 : 0;
};
const DAY_END = 23 * 3600 + 59 * 60, REMINDER_MORNING = 9 * 3600, TRACKER_NOON = 12 * 3600;
const onDay = (v: unknown, at: number, tz: unknown): unknown => {
    if (typeof v !== "string" || typeof tz !== "number" || !Number.isFinite(tz) || Math.abs(tz) > 900 || !/^\d{4}-\d{2}-\d{2}$/.test(v.trim()))
        return v;
    const day = Date.parse(`${v.trim()}T00:00:00Z`);
    return Number.isFinite(day) ? Math.floor(day / 1000) + at + tzOf(tz) : v;
};
const RANGES: Record<string, number> = { today: 1, "7d": 7, "30d": 30, "90d": 90, "365d": 365 };
type DoOptions = {
    create?: boolean;
    readCache?: ToolReadCache;
    keep?: boolean;
};
const keepRefusal = (id: string, what: string, hint = "") => fail(id, "remove_off", `${what} is not allowed from a connected app${hint}. The person can do it in Itsha itself.`, 403);
export async function runDo(actor: string, body: Record<string, unknown>, options: DoOptions = {}): Promise<DoOutcome> {
    try {
        return await runDoUnbudgeted(actor, body, options);
    }
    catch (e) {
        if (e instanceof RowBudgetRefusal)
            return { http: 429, result: { status: "error", id: actionId(), text: ROW_BUDGET_TEXT, data: { code: "row_budget", retryAfter: e.retryAfter } } };
        throw e;
    }
}
async function runDoUnbudgeted(actor: string, body: Record<string, unknown>, { create = true, readCache: suppliedReadCache, keep = false }: DoOptions = {}): Promise<DoOutcome> {
    const id = actionId();
    if (!isVerb(body.do))
        return fail(id, "verb", "That is not something a tool can do.");
    const which = toolRef(body.tool);
    if (!which)
        return fail(id, "tool", "Which tool? To-do, grocery, reminders, tracker, notes, timer or media.");
    const data = rec(body.data);
    const readCache = body.do === "read" ? suppliedReadCache : undefined;
    const actorPlan = body.do === "add" ? hasPlan(actor) : null;
    if (body.do === 'update' && data.to !== undefined) {
        if (which.kind !== 'todo')
            return fail(id, 'transfer', 'Only To-do tasks can move between tools.');
        const moved = await transferTodo(actor, body.in, data);
        if (moved.error)
            return fail(id, 'transfer', moved.error, 'http' in moved ? moved.http as number : 409);
        if (moved.pending)
            return { http: 503, result: { status: 'error', id, text: 'The move is syncing. Retry this same move shortly.', data: { pending: true } } };
        const destination = await resolveTool(actor, "todo", data.to, false);
        const destinationTool = destination.ok ? destination.tool : typeof data.to === "string" ? (await grantedTool(actor, "todo", data.to))?.tool : undefined;
        return ok(id, 'Task moved.', { ids: moved.ids, ...(destinationTool ? { tool: { id: destinationTool.id, name: destinationTool.name, kind: destinationTool.kind, preset: destinationTool.preset } } : {}) });
    }
    if (body.do === "create") {
        const made = await createTool(actor, { kind: which.kind, preset: data.preset ?? which.preset, name: data.name, options: data.options });
        if (!made.ok && made.error === "plan_required")
            return fail(id, "plan_required", PLAN_REQUIRED, 402);
        if (!made.ok && made.error === "free_limit")
            return fail(id, "free_limit", FREE_LIMIT, 402, made.cap);
        const capped = !made.ok && (made.error === "limit" || made.error === "total_limit");
        if (!made.ok)
            return fail(id, made.error, capped ? made.message ?? "That is as many tools as one account can hold." : "A tool needs a short name.", capped ? 409 : 400);
        return { http: 201, result: { status: "done", id, text: `Created ${made.tool.name}.`, data: { tool: made.tool } } };
    }
    const ref = body.in ?? (which.preset ? `preset:${which.preset}` : undefined);
    let found: Awaited<ReturnType<typeof resolveTool>>;
    try {
        if (readCache && typeof ref === "string" && /^t_[a-z0-9]{1,40}$/.test(ref)) {
            const owned = await readCache.get(actor, ref);
            found = owned?.kind === which.kind ? { ok: true, tool: owned } : { ok: false, notFound: true };
        }
        else
            found = await resolveTool(actor, which.kind, ref, create);
    }
    catch (e) {
        if (e instanceof ToolRefusal)
            return fail(id, e.code, e.message, e.code === "limit" || e.code === "total_limit" ? 409 : 402, e.cap);
        throw e;
    }
    let userId = actor;
    let access: "owner" | "edit" | "view" = "owner";
    let by: string | null = null;
    let tool: ClientTool;
    if (found.ok)
        tool = found.tool;
    else {
        if ("choose" in found) {
            return {
                http: 202,
                result: { status: "choose", id, text: "Which one?", data: { options: found.choose.map((t) => ({ id: t.id, name: t.name })) } },
            };
        }
        const grant = typeof ref === "string" && /^t_[a-z0-9]{1,40}$/.test(ref) ? await grantedTool(actor, which.kind, ref) : null;
        if (!grant)
            return fail(id, "not_found", "That tool does not exist.", 404);
        tool = grant.tool;
        userId = grant.owner;
        access = grant.access;
        by = actor;
    }
    if (userId !== actor && (!await hasPlan(actor) || !await hasPlan(userId)))
        return fail(id, "plan_required", "Shared apps come with Itsha Plus.", 402);
    const identified = (outcome: DoOutcome): DoOutcome => body.do === "read" || outcome.result.status !== "done" ? outcome : {
        ...outcome, result: { ...outcome.result, data: { ...outcome.result.data, tool: outcome.result.data.tool ?? { id: tool.id, name: tool.name, kind: tool.kind, preset: tool.preset } } },
    };
    if (found.ok && body.do === "update" && data.match === undefined && await isPrivateCopy(actor, tool.id))
        access = "edit";
    const type = TYPE_OF[tool.kind];
    if ((body.do === "pause" || body.do === "resume") && type !== "timer")
        return fail(id, "verb", "Only a timer can pause or resume.");
    const embedData = rec(data.options ?? data);
    const embedContentOnly = type === "embed" && body.do === "update" && data.match === undefined
        && Object.keys(data).every((key) => key === "src" || key === "options")
        && Object.keys(embedData).length === 1 && Array.isArray(embedData.src);
    const weeklyRows = type === "workout" && tool.options.layout === "weekly" && body.do === "update"
        && data.match === undefined && (data.reset !== undefined || Array.isArray(data.order));
    const reminderRows = tool.kind === "reminder" && body.do === "update"
        && (typeof data.undo === "string" || data.reminderOrder === "time");
    if (access === "view" && body.do !== "read")
        return fail(id, "readonly", "You can only view this in this space.", 403);
    if (access === "edit" && body.do === "update" && data.match === undefined && !embedContentOnly && !weeklyRows && !reminderRows)
        return fail(id, "readonly", "Only the owner can change this tool's settings.", 403);
    const startsRun = (type === "timer" || type === "workout") && (body.do === "start" || body.do === "resume");
    const logsTick = type === "workout" && tool.options.layout === "weekly"
        && (body.do === "done" || (body.do === "update" && (data.tick !== undefined || Array.isArray(data.exercises))));
    let freeRows: number | null = null;
    const restoreSpend = async (n: number) => {
        if (!syncExecution())
            return spendDaily(`restore:${actor}:${tool.id}`, n);
        const store = await entityDb('tool', tool.id, userId), day = new Date().toISOString().slice(0, 10);
        const result = await store.all(sql `UPDATE sync_restore_credit SET n=n-${n} WHERE actor=${actor} AND day=${day} AND n>=${n} RETURNING n`);
        return result.length > 0;
    };
    const local_d013b197478b = async (n: number) => {
        if (!syncExecution())
            return local_2a82d8a1ee2c(`restore:${actor}:${tool.id}`, n);
        const store = await entityDb('tool', tool.id, userId), day = new Date().toISOString().slice(0, 10);
        await store.run(sql `INSERT INTO sync_restore_credit(actor,day,n) VALUES(${actor},${day},${n}) ON CONFLICT(actor,day) DO UPDATE SET n=n+excluded.n`);
    };
    if (body.do === "add" || startsRun || logsTick) {
        const actorPaid = await (actorPlan ?? hasPlan(actor));
        const paid = actorPaid && (userId === actor || await hasPlan(userId));
        if (!paid && userId === actor && (isFreeKind(tool.kind) || (tool.kind === "embed" && tool.options.media === "url"))) {
            freeRows = body.do === "add" ? rowsIn(data) : body.do === "start" || logsTick ? 1 : 0;
        }
        else if (!paid && !(body.do === "add" && await restoreSpend(rowsIn(data)).catch(() => false)))
            return fail(id, "plan_required", PLAN_REQUIRED, 402);
    }
    if (embedContentOnly)
        return identified(await embedDo(userId, id, tool, "update", embedData));
    if (body.do === "update" && data.match === undefined && !weeklyRows && !reminderRows)
        return identified(await configure(userId, id, tool, data));
    if (type === "embed")
        return identified(await embedDo(userId, id, tool, body.do, data));
    if (type === "doc")
        return identified(await docDo(id, tool, body.do));
    const receiptedAdd = ["list", "log", "note"].includes(type) && body.do === "add";
    if (receiptedAdd && data.clientRequestId !== undefined && !addRequest(data.clientRequestId))
        return fail(id, "invalid_request", "A valid saved-change request ID is required.", 400);
    const db = await entityDb('tool', tool.id, userId);
    const rowsStarted = readCache ? performance.now() : 0;
    const rowsQuery = db.select().from(schema.item)
        .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id)))
        .orderBy(asc(schema.item.position), asc(schema.item.id));
    let rows: ItemRow[];
    if (receiptedAdd && addRequest(data.clientRequestId)) {
        const key = JSON.stringify([actor, tool.id, data.clientRequestId]);
        const [receipts, loaded] = await db.batch([db.select().from(listAddReceipt).where(eq(listAddReceipt.key, key)), rowsQuery]);
        const [receipt] = receipts;
        if (receipt)
            return receipt.input === canonicalAdd(data)
                ? identified(ok(id, "Added.", JSON.parse(receipt.result))) : fail(id, "request_changed", "This request belongs to different saved input.", 409);
        rows = loaded;
    }
    else
        rows = await rowsQuery;
    readCache?.record?.("rows", performance.now() - rowsStarted);
    const outcome = type === "workout" ? await workoutDo(userId, id, tool, body.do, data, rows, by)
        : type === "log" ? await logDo(userId, id, tool, body.do, data, rows, by)
            : type === "note" ? await noteDo(userId, id, tool, body.do, data, rows, by, keep)
                : type === "timer" ? await timerDo(userId, id, tool, body.do, data, rows, by)
                    : await listDo(userId, id, tool, body.do, data, rows, by, 0, keep);
    if (body.do === "remove" && outcome.http === 200 && outcome.result.status === "done") {
        try {
            if (!(await hasPlan(actor)) || (userId !== actor && !(await hasPlan(userId)))) {
                const ids = outcome.result.data?.ids;
                await local_d013b197478b(Array.isArray(ids) ? ids.length : 1);
            }
        }
        catch {
            console.warn(JSON.stringify({ event: "local_e8563e1f482e" }));
        }
    }
    return identified(outcome);
}
function rowsIn(data: Record<string, unknown>): number {
    const lines = (list: unknown[]): number => list.reduce<number>((n, x) => {
        const kids = rec(x).children;
        return n + 1 + (Array.isArray(kids) ? lines(kids) : 0);
    }, 0);
    if (Array.isArray(data.items))
        return lines(data.items);
    if (Array.isArray(data.entries))
        return data.entries.length;
    const workout = rec(data.workout);
    if (Object.keys(workout).length)
        return 1 + (Array.isArray(workout.exercises) ? workout.exercises.length : 0);
    return 1;
}
async function configure(userId: string, id: string, tool: ClientTool, data: Record<string, unknown>): Promise<DoOutcome> {
    const patch: {
        name?: string;
        options?: ToolOptions;
    } = {};
    if (data.name !== undefined) {
        const name = cleanToolName(data.name);
        if (!name)
            return fail(id, "name", "A tool needs a short name.");
        patch.name = name;
    }
    const raw = rec(data.options ?? data);
    if (tool.kind === "embed" && !await hasPlan(userId) && raw.media !== undefined && raw.media !== "url")
        return fail(id, "plan_required", PLAN_REQUIRED, 402);
    if (tool.kind === "timer") {
        const db = await entityDb('tool', tool.id, userId);
        const [row] = await db.select().from(schema.tool).where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id)));
        if (!row)
            return fail(id, "not_found", "That tool does not exist.", 404);
        const current = toClientTool(row);
        const timerRaw = { ...raw };
        if (current.options.run && Object.keys(timerRaw).some((key) => ["mode", "seconds", "work", "rest", "focus", "break", "rounds", "run", "unit", "sections"].includes(key))) {
            return fail(id, "running", "Stop the timer before changing its settings.", 409);
        }
        delete timerRaw.run;
        const merged = cleanOptions("timer", { ...current.options, ...timerRaw });
        if (JSON.stringify(merged) !== JSON.stringify(cleanOptions("timer", current.options)))
            patch.options = merged;
        if (!patch.name && !patch.options)
            return fail(id, "empty", "Nothing to change.");
        const [saved] = await db.update(schema.tool).set({
            ...(patch.name ? { name: patch.name } : {}),
            ...(patch.options ? { options: JSON.stringify(patch.options) } : {}),
            updatedAt: new Date(mutationTime()),
        }).where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id), eq(schema.tool.options, row.options))).returning();
        if (!saved)
            return fail(id, "changed", "This timer changed. Refresh before changing its settings.", 409);
        const next = toClientTool(saved);
        return ok(id, `Updated ${next.name}.`, { tool: next });
    }
    if (tool.kind === "workout" && tool.options.run && Object.keys(raw).some((key) => ["mode", "seconds", "work", "rest", "focus", "break", "rounds", "run", "unit", "sections"].includes(key))) {
        return fail(id, "running", "Stop the timer before changing its settings.", 409);
    }
    if (tool.kind === "workout")
        delete raw.run;
    let renames: Record<string, string> = {};
    const oldCols = tool.kind === "planner" ? tool.options.grid?.cols ?? null : null;
    const rawGrid = rec(raw.grid);
    if (oldCols && Array.isArray(rawGrid.cols)) {
        const typed = rawGrid.cols.filter((c): c is string => typeof c === "string");
        renames = data.renames !== undefined
            ? Object.fromEntries(Object.entries(rec(data.renames)).filter((e): e is [
                string,
                string
            ] => typeof e[1] === "string"))
            : slotRenames(oldCols, typed);
        if (!("colMeta" in rawGrid))
            raw.grid = { ...rawGrid, colMeta: renameColMeta(tool.options.grid?.colMeta, renames) };
    }
    const merged = cleanOptions(tool.kind, { ...tool.options, ...raw });
    if (tool.kind === "planner" && merged.fields)
        merged.fields = mergeFieldDefs(tool.options.fields, merged.fields);
    const changed = JSON.stringify(merged) !== JSON.stringify(cleanOptions(tool.kind, tool.options));
    if (changed)
        patch.options = merged;
    if (!patch.name && !patch.options)
        return fail(id, "empty", "Nothing to change.");
    const newCols = merged.grid?.cols ?? [];
    const moves = new Map(Object.entries(renames).flatMap(([was, now]) => {
        const to = newCols.find((c) => c.toLowerCase() === now.trim().toLowerCase());
        return oldCols?.some((c) => c.toLowerCase() === was.trim().toLowerCase()) && to ? [[was.trim().toLowerCase(), to] as const] : [];
    }));
    if (patch.options && moves.size) {
        const db = await entityDb('tool', tool.id, userId);
        const lines = await db.select().from(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id)));
        const at = new Date(mutationTime());
        const set: Record<string, unknown> = { options: JSON.stringify(patch.options), updatedAt: at };
        if (patch.name)
            set.name = patch.name;
        const moved = lines.flatMap((r) => {
            const m = metaOf(r), to = typeof m.slot === "string" ? moves.get(m.slot.trim().toLowerCase()) : undefined;
            return to && to !== m.slot ? [{ id: r.id, meta: JSON.stringify({ ...m, slot: to }) }] : [];
        });
        const payload = JSON.stringify(moved);
        const [updated] = await db.batch([
            db.update(schema.tool).set(set).where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id))).returning(),
            ...(moved.length ? [db.update(schema.item)
                    .set({ meta: sql `(SELECT json_extract(value,'$.meta') FROM json_each(${payload}) WHERE json_extract(value,'$.id')=item.id)`, updatedAt: at })
                    .where(and(eq(schema.item.userId, userId), sql `item.id IN (SELECT json_extract(value,'$.id') FROM json_each(${payload}))`))] : [])
        ]);
        const saved = updated[0] ? toClientTool(updated[0]) : null;
        if (!saved)
            return fail(id, "not_found", "That tool does not exist.", 404);
        const n = moved.length;
        return ok(id, `Updated ${saved.name}.${n ? ` ${n} ${n === 1 ? "line" : "lines"} moved with ${moves.size === 1 ? "its column" : "their columns"}.` : ""}`, { tool: saved, moved: n });
    }
    const next = await updateTool(userId, tool.id, patch);
    if (!next)
        return fail(id, "not_found", "That tool does not exist.", 404);
    const said = patch.name ? `Renamed to ${quote(next.name)}.` : `Updated ${next.name}.`;
    return ok(id, said, { tool: next });
}
function readPage<T>(key: string, rows: T[], data: Record<string, unknown>, legacyLimit?: number): Record<string, unknown> {
    if (data.query !== undefined || data.byte_budget !== undefined)
        return retrieveRows(key, rows, data);
    if (data.offset === undefined && data.limit === undefined)
        return { [key]: legacyLimit ? rows.slice(-legacyLimit) : rows };
    const offset = Number.isSafeInteger(data.offset) && Number(data.offset) >= 0 ? Number(data.offset) : 0;
    const limit = Number.isSafeInteger(data.limit) ? Math.max(1, Math.min(100, Number(data.limit))) : 100;
    const next = offset + limit;
    return { [key]: rows.slice(offset, next), pagination: { offset, limit, total: rows.length, has_more: next < rows.length, next_offset: next < rows.length ? next : null } };
}
async function listDo(userId: string, id: string, tool: ClientTool, verb: Verb, data: Record<string, unknown>, rows: ItemRow[], by: string | null = null, attempt = 0, keep = false): Promise<DoOutcome> {
    const db = await entityDb('tool', tool.id, userId);
    if (verb === "start" || verb === "stop")
        return fail(id, "verb", "A list cannot be started or stopped.");
    if (verb === "read") {
        const items = rows.map((r) => {
            const item = toClient(r, tool.kind);
            if (tool.kind === "planner" && isIsoDay(item.day))
                return item;
            if (item.recurrence && tool.options.features?.includes("routine"))
                item.done = taskDone(item, nowS());
            else if (tool.options.features?.includes("routine") && item.recurrence !== null) {
                item.done = item.doneAt !== null && item.doneAt >= routineStart(nowS(), tool.options.reset ?? "daily", tzOf(data.tz) / 60);
            }
            return item;
        });
        const open = items.filter((i) => !i.done).length;
        const filter = data.filter === "open" || data.filter === "done" ? data.filter : "all";
        const shown = filter === "open" ? items.filter((i) => !i.done) : filter === "done" ? items.filter((i) => i.done) : items;
        return ok(id, items.length ? `${open} open of ${items.length} in ${tool.name}.` : `${tool.name} is empty.`, { tool: pub(tool), ...readPage("items", shown, data) });
    }
    const fields = fieldsFor(tool);
    const taskFeatures = tool.kind === "todo" ? tool.options.features ?? []
        : tool.kind === "reminder" ? ["notes", ...(tool.options.features?.includes("images") ? ["images"] : [])]
            : tool.kind === "planner" ? [...(plannerModules(tool.options).has("notes") ? ["notes"] : []), ...(plannerImagesOn(tool.options) ? ["images"] : [])] : [];
    const access = new Map<string, Promise<unknown>>();
    const validateDetails = async (details: TaskDetails, rowId: string) => {
        if (details.images) {
            const error = await bindListImages(by ?? userId, tool.id, details.images);
            if (error)
                return error;
        }
        if (details.blockedBy) {
            const error = dependencyError(rowId, details.blockedBy, rows.map(r => ({ id: r.id, blockedBy: metaOf(r).blockedBy })));
            if (error)
                return error;
        }
        if (details.assignee && details.assignee !== userId) {
            let grant = access.get(details.assignee);
            if (!grant) {
                if (access.size >= ASSIGNEES_PER_REQUEST_MAX)
                    return "Choose someone who has access to this list.";
                access.set(details.assignee, grant = grantedTool(details.assignee, tool.kind, tool.id));
            }
            if (!await grant)
                return "Choose someone who has access to this list.";
        }
        return null;
    };
    const undoKey = (token: string) => `reminder-undo:${by ?? userId}:${tool.id}:${token}`;
    const undoToken = tool.kind === "reminder" && verb !== "add" && data.undo === undefined && data.undoOccurrence !== true ? mutationUUID() : null;
    const undoReceipt = (before: ItemRow[], after: ItemRow | null) => db.insert(listAddReceipt).select(sql `SELECT
    ${undoKey(undoToken!)},${JSON.stringify({ before, after, occurrence: verb === "done" })},'ready',${nowS()} WHERE changes()>0`);
    const exactRow = (r: ItemRow) => and(eq(schema.item.id, r.id), eq(schema.item.toolId, tool.id), eq(schema.item.userId, userId), sql `${schema.item.at} IS ${r.at}`, sql `${schema.item.doneAt} IS ${r.doneAt}`, eq(schema.item.text, r.text), eq(schema.item.position, r.position), sql `json_remove(coalesce(${schema.item.meta},'{}'),'$.firedAt') = json_remove(coalesce(${r.meta},'{}'),'$.firedAt')`);
    if (tool.kind === "reminder" && verb === "update" && data.undoOccurrence === true) {
        const target = match(rows, data.match, r => r.text);
        if (!("row" in target) || !target.row)
            return fail(id, "undo", "Choose the recorded reminder.");
        const [prior] = await db.select().from(listAddReceipt).where(and(sql `substr(${listAddReceipt.key},1,${undoKey("").length})=${undoKey("")}`, eq(listAddReceipt.result, "ready"), sql `json_extract(${listAddReceipt.input},'$.occurrence')=1`, sql `json_extract(${listAddReceipt.input},'$.after.id')=${target.row.id}`)).orderBy(sql `${listAddReceipt.createdAt} DESC`, sql `rowid DESC`).limit(1);
        if (!prior)
            return fail(id, "undo", "There is no reversible occurrence recorded by you on this reminder.", 409);
        return listDo(userId, id, tool, "update", { undo: prior.key.slice(undoKey("").length) }, rows, by, attempt, keep);
    }
    if (tool.kind === "reminder" && verb === "update" && typeof data.undo === "string") {
        if (keep)
            return keepRefusal(id, "Undoing a reminder change");
        const key = undoKey(data.undo), [receipt] = await db.select().from(listAddReceipt).where(eq(listAddReceipt.key, key));
        if (!receipt || receipt.createdAt < nowS() - 86400)
            return fail(id, "undo", "This Undo has expired.", 409);
        if (receipt.result === "used")
            return ok(id, "Already restored.", {});
        const snapshot = JSON.parse(receipt.input) as {
            before: ItemRow[];
            after: ItemRow | null;
        };
        const restore = snapshot.before.map(r => ({ ...r, createdAt: new Date(String(r.createdAt)), updatedAt: new Date(String(r.updatedAt)) }));
        const ready = sql `EXISTS (SELECT 1 FROM list_add_receipt WHERE key=${key} AND result='ready')`;
        if (snapshot.after) {
            const old = restore[0];
            const restoreUpdate = db.update(schema.item).set({ text: old.text, at: old.at, doneAt: old.doneAt, meta: old.meta, position: old.position, updatedAt: old.updatedAt })
                .where(and(exactRow(snapshot.after), ready)).returning();
            const [[restored]] = await db.batch([restoreUpdate, db.update(listAddReceipt).set({ result: "used" }).where(and(eq(listAddReceipt.key, key), sql `changes()=1`))]);
            if (!restored)
                return fail(id, "conflict", "This reminder changed after that action. Undo was not applied.", 409);
            return ok(id, "Restored reminder.", { item: toClient(restored, tool.kind) });
        }
        if (rows.length + restore.length > ITEMS_MAX)
            return fail(id, "limit", "Make room in this list before restoring the reminder.", 409);
        const incoming = JSON.stringify(restore.map(r => ({ ...r, createdAt: Math.floor(r.createdAt.getTime() / 1000), updatedAt: Math.floor(r.updatedAt.getTime() / 1000) })));
        const absent = sql `NOT EXISTS (SELECT 1 FROM item WHERE id IN (SELECT json_extract(value,'$.id') FROM json_each(${incoming})))`;
        const restoreInsert = db.insert(schema.item).select(sql `SELECT
      json_extract(value,'$.id'),json_extract(value,'$.userId'),json_extract(value,'$.toolId'),json_extract(value,'$.parentId'),
      json_extract(value,'$.kind'),json_extract(value,'$.position'),json_extract(value,'$.text'),json_extract(value,'$.doneAt'),
      json_extract(value,'$.at'),json_extract(value,'$.value'),json_extract(value,'$.unit'),json_extract(value,'$.tag'),
      json_extract(value,'$.meta'),json_extract(value,'$.createdAt'),json_extract(value,'$.updatedAt')
      FROM json_each(${incoming}) WHERE ${absent} AND ${ready}
        AND (SELECT count(*) FROM item WHERE tool_id=${tool.id})+json_array_length(${incoming})<=${ITEMS_MAX}`).returning();
        const [inserted] = await db.batch([restoreInsert, db.update(listAddReceipt).set({ result: "used" }).where(and(eq(listAddReceipt.key, key), sql `changes()=${restore.length}`))]);
        if (inserted.length !== restore.length)
            return fail(id, "conflict", "This reminder already exists or the list changed. Refresh before Undo.", 409);
        return ok(id, "Restored reminder.", { items: inserted.map(r => toClient(r, tool.kind)) });
    }
    if (verb === "add") {
        let parentId: string | null = null;
        let underSection: string | null = null;
        if (data.under !== undefined && data.under !== null && data.under !== "") {
            const want = typeof data.under === "string" ? norm(data.under) : "";
            const asSection = fields.sections?.find((x) => norm(x) === want);
            if (asSection)
                underSection = asSection;
            else {
                const hit = match(rows.filter((r) => r.kind === "item" && (tool.kind === "todo" || r.parentId === null)), data.under, (r) => r.text);
                if ("choose" in hit)
                    return chooseRows(id, tool, hit.choose, (r) => r.text);
                if (!hit.row)
                    return fail(id, "no_match", `Nothing in ${tool.name} is called that.`, 404);
                parentId = hit.row.id;
            }
        }
        const raw = Array.isArray(data.items) ? data.items : data.text !== undefined ? [data] : [];
        const lines: {
            id: string;
            text: string;
            at: number | null;
            doneAt: number | null;
            position?: number;
            meta: Meta;
            parentId: string | null;
        }[] = [];
        let detailsError: string | null = null;
        const take = (entry: unknown, parent: string | null, depth: number) => {
            const o = typeof entry === "string" ? { text: entry } : rec(entry);
            const text = cleanText(o.text);
            if (!text)
                return;
            if (tool.kind === "todo" && depth + (parentId ? todoDepth(rows, parentId) : 0) >= TODO_MAX_DEPTH) {
                detailsError = TODO_DEPTH_ERROR;
                return;
            }
            const due = cleanDue(onDay(o.at ?? o.dueAt, tool.kind === "reminder" ? REMINDER_MORNING : DAY_END, data.tz));
            const meta: Meta = {};
            try {
                Object.assign(meta, cleanTaskPatch(o, taskFeatures));
                if (tool.kind === "planner" && o.local_3e860f41a5ea !== undefined) {
                    const local_3e860f41a5ea = local_fcc8bc927d55(o.local_3e860f41a5ea);
                    if (local_3e860f41a5ea)
                        meta.local_3e860f41a5ea = local_3e860f41a5ea;
                }
            }
            catch (error) {
                detailsError = (error as Error).message;
                return;
            }
            if (tool.kind === 'todo' && taskFeatures.includes('routine') && o.recurrence === undefined)
                meta.recurrence = { every: 1, unit: tool.options.reset === 'weekly' ? 'week' : 'day', afterCompletion: false, weekdays: [], timeZone: typeof o.timeZone === 'string' ? o.timeZone : 'UTC' };
            if (meta.recurrence) {
                try {
                    Object.assign(meta, cleanTaskPatch({ recurrence: meta.recurrence }, taskFeatures));
                }
                catch (error) {
                    detailsError = (error as Error).message;
                    return;
                }
            }
            if (fields.qty) {
                const q = cleanShort(o.qty, QTY_MAX);
                if (q)
                    meta.qty = q;
            }
            if (fields.sections)
                meta.section = sectionOf(o.section ?? underSection, fields.sections) ?? undefined;
            if (fields.grid && !gridDayKnown(fields.grid, o.day, fields.cell)) {
                detailsError = GRID_DAY_ERROR;
                return;
            }
            const sentDay = typeof o.day === "string" && o.day.trim() ? o.day : fields.due && typeof due === "number" ? dayKey(due, data.tz === undefined ? writtenTz(o.at ?? o.dueAt) ?? 0 : tzOf(data.tz)) : o.day;
            if (fields.grid) {
                const c = gridCell(fields.grid, sentDay, o.slot, fields.cell);
                meta.day = c.day;
                meta.slot = c.slot;
            }
            try {
                applyPlanFields(o, meta, fields, true);
            }
            catch (error) {
                detailsError = (error as Error).message;
                return;
            }
            if (fields.priority) {
                const pr = cleanPriority(o.priority);
                if (pr)
                    meta.priority = pr;
            }
            if (by)
                meta.by = by;
            const reminderRepeat = o.repeat === undefined ? reminderDefaults(tool.preset, tool.options).repeat : o.repeat;
            if (tool.kind === "reminder" && isReminderRepeat(reminderRepeat)) {
                meta.repeat = reminderRepeat;
                if (typeof o.timeZone === "string") {
                    try {
                        new Intl.DateTimeFormat("en", { timeZone: o.timeZone });
                        meta.timeZone = o.timeZone;
                    }
                    catch { }
                }
                if ((reminderRepeat === "monthly" || reminderRepeat === "yearly") && typeof due === "number")
                    meta.dom = dayOfMonthIn(due, meta.timeZone);
            }
            if (tool.kind === "reminder") {
                try {
                    applyReminderExtras(o, meta);
                }
                catch (error) {
                    detailsError = (error as Error).message;
                    return;
                }
            }
            if (tool.kind === "reminder" && meta.repeatRule?.endDate && typeof due === "number" && reminderDate(due, meta.timeZone) > meta.repeatRule.endDate) {
                detailsError = "Choose an end date on or after the first occurrence.";
                return;
            }
            const restoredDone = cleanDue(o.doneAt);
            if (meta.recurrence && typeof restoredDone === 'number')
                meta.nextAt = nextTaskAt(restoredDone, meta.recurrence, restoredDone);
            const request = addRequest(data.clientRequestId);
            if (request)
                meta.clientRequestId = request;
            const lineId = mutationUUID();
            lines.push({ id: lineId, text, at: fields.due && typeof due === "number" ? due : null,
                doneAt: typeof restoredDone === "number" ? Math.min(nowS(), restoredDone) : o.done === true ? nowS() : null,
                position: typeof o.position === "number" && Number.isFinite(o.position) ? o.position : undefined,
                meta, parentId: parent });
            if (Array.isArray(o.children) && (tool.kind === "todo" || (depth === 0 && parent === null)))
                for (const kid of o.children)
                    take(kid, lineId, depth + 1);
        };
        for (const entry of raw)
            take(entry, parentId, 0);
        if (detailsError)
            return fail(id, "details", detailsError);
        if (!lines.length)
            return fail(id, "text", "What should I add?");
        if (rows.length + lines.length > ITEMS_MAX)
            return fail(id, "limit", `${tool.name} is full.`, 409);
        for (const line of lines) {
            const error = await validateDetails(line.meta, 'new');
            if (error)
                return fail(id, 'details', error);
        }
        const now = new Date(mutationTime());
        const base = now.getTime() / 1000;
        const made: ItemRow[] = lines.map((l, i) => {
            return {
                id: l.id, userId, toolId: tool.id, parentId: l.parentId, kind: "item", position: l.position ?? base + i / 1000,
                text: l.text, doneAt: l.doneAt, at: l.at, value: null, unit: null, tag: null,
                meta: Object.keys(l.meta).length ? JSON.stringify(l.meta) : null, createdAt: now, updatedAt: now,
            };
        });
        const request = addRequest(data.clientRequestId);
        const receiptKey = request ? JSON.stringify([by ?? userId, tool.id, request]) : null;
        const incoming = JSON.stringify(made.map(r => ({ ...r, createdAt: Math.floor(r.createdAt.getTime() / 1000), updatedAt: Math.floor(r.updatedAt.getTime() / 1000) })));
        const treeSnapshot = JSON.stringify(rows.map(r => ({ id: r.id, parentId: r.parentId })));
        const dependsOnTree = parentId !== null || lines.some(line => line.meta.blockedBy?.length);
        const insert = tool.kind === "todo" ? db.insert(schema.item).select(sql `SELECT json_extract(value,'$.id'),${userId},${tool.id},json_extract(value,'$.parentId'),'item',json_extract(value,'$.position'),json_extract(value,'$.text'),json_extract(value,'$.doneAt'),json_extract(value,'$.at'),NULL,NULL,NULL,json_extract(value,'$.meta'),json_extract(value,'$.createdAt'),json_extract(value,'$.updatedAt') FROM json_each(${incoming})
        WHERE (${Number(!dependsOnTree)} OR ((SELECT count(*) FROM item WHERE tool_id=${tool.id} AND user_id=${userId})=${rows.length}
        AND NOT EXISTS (SELECT 1 FROM json_each(${treeSnapshot}) AS expected LEFT JOIN item AS parent ON parent.id=json_extract(expected.value,'$.id') AND parent.tool_id=${tool.id} AND parent.user_id=${userId} WHERE parent.id IS NULL OR parent.parent_id IS NOT json_extract(expected.value,'$.parentId'))))
        AND NOT EXISTS (SELECT 1 FROM json_each(${incoming}) AS incoming, json_each(json_extract(json_extract(incoming.value,'$.meta'),'$.blockedBy')) AS edge
          WHERE NOT EXISTS (SELECT 1 FROM item AS target WHERE target.tool_id=${tool.id} AND target.user_id=${userId} AND target.id=edge.value))`) : db.insert(schema.item).select(sql `
      SELECT json_extract(value,'$.id'),json_extract(value,'$.userId'),json_extract(value,'$.toolId'),json_extract(value,'$.parentId'),
        'item',json_extract(value,'$.position'),json_extract(value,'$.text'),json_extract(value,'$.doneAt'),json_extract(value,'$.at'),NULL,NULL,NULL,
        json_extract(value,'$.meta'),json_extract(value,'$.createdAt'),json_extract(value,'$.updatedAt') FROM json_each(${incoming})`);
        const landed = db.select({ count: sql<number> `count(*)` }).from(schema.item).where(sql `${schema.item.id} IN (SELECT json_extract(value,'$.id') FROM json_each(${incoming}))`);
        let inserted = -1;
        try {
            const results = receiptKey
                ? await db.batch([insert, db.insert(listAddReceipt).select(sql `SELECT ${receiptKey},${canonicalAdd(data)},${JSON.stringify({ items: made.map(r => toClient(r, tool.kind)), clientRequestId: request })},${nowS()}
          WHERE (SELECT count(*) FROM item WHERE id IN (SELECT json_extract(value,'$.id') FROM json_each(${incoming})))=${made.length}`), landed])
                : await db.batch([insert, landed]);
            inserted = (results[results.length - 1] as unknown as {
                count: number;
            }[])[0].count;
        }
        catch (error) {
            if (receiptKey) {
                const [prior] = await db.select().from(listAddReceipt).where(eq(listAddReceipt.key, receiptKey));
                if (prior)
                    return prior.input === canonicalAdd(data) ? ok(id, "Added.", JSON.parse(prior.result)) : fail(id, "request_changed", "This request belongs to different saved input.", 409);
            }
            throw error;
        }
        if (inserted !== made.length)
            return fail(id, 'conflict', 'A parent or blocking task changed. Refresh and try again.', 409);
        const names = lines.filter((l) => l.parentId === parentId).map((l) => l.text);
        const said = names.length <= 3 && names.length ? names.map(quote).join(", ") : `${lines.length} lines`;
        const where = underSection ? ` under ${quote(underSection)}` : parentId ? ` under ${quote(rows.find((r) => r.id === parentId)?.text ?? "")}` : "";
        return ok(id, `Added ${said} to ${tool.name}${where}.`, { items: made.map((r) => toClient(r, tool.kind)), ...(request ? { clientRequestId: request } : {}) });
    }
    if (verb === "remove" && tool.kind === "planner" && data.before !== undefined && data.match === undefined) {
        if (!isIsoDay(data.before))
            return fail(id, "before", "Choose the date to clear before.");
        const old = new Set(rows.filter((r) => { const d = metaOf(r).day; return typeof d === "string" && isIsoDay(d) && d < (data.before as string); }).map((r) => r.id));
        for (const r of rows)
            if (r.parentId && old.has(r.parentId))
                old.add(r.id);
        if (!old.size)
            return ok(id, `Nothing in ${tool.name} is dated before then.`, { ids: [] });
        const ids = [...old];
        await db.delete(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), sql `${schema.item.id} IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`));
        return ok(id, `Cleared ${ids.length} ${ids.length === 1 ? "line" : "lines"} from ${tool.name}.`, { ids });
    }
    if (tool.kind === "reminder" && verb === "update" && data.reminderOrder === "time" && data.match === undefined) {
        await db.update(schema.item).set({ meta: sql `json_remove(coalesce(${schema.item.meta}, '{}'), '$.reminderOrder')` })
            .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.kind, "item")));
        return ok(id, "Sorted by time.", {});
    }
    const target = match(rows, data.match, (r) => r.text);
    if ("choose" in target)
        return chooseRows(id, tool, target.choose, (r) => r.text);
    if (!target.row)
        return fail(id, "no_match", `Nothing in ${tool.name} matches that.`, 404);
    const row = target.row;
    if (tool.kind === "reminder" && verb === "update" && data.reminderOrder === true) {
        if ((typeof data.before === "string") === (typeof data.after === "string"))
            return fail(id, "order", "Choose one neighboring reminder.");
        const zone = typeof data.orderTimeZone === "string" ? data.orderTimeZone : undefined;
        try {
            if (zone)
                new Intl.DateTimeFormat("en-US", { timeZone: zone }).format();
        }
        catch {
            return fail(id, "order", "Choose a valid time zone.");
        }
        const clock = nowS(), source = toClient(row, tool.kind);
        const group = reminderGroup(source, clock, zone, tzOf(data.tz));
        if (source.done || source.parentId || data.orderGroup !== group || data.expectedAt !== source.dueAt)
            return fail(id, "order", "This reminder changed groups. Try again.", 409);
        const peers = rows.map(r => toClient(r, tool.kind)).filter(r => !r.parentId && reminderGroup(r, clock, zone, tzOf(data.tz)) === group);
        const changed = moveReminder(peers, row.id, String(data.after ?? data.before), data.after !== undefined);
        if (!changed)
            return fail(id, "order", "Move within the same reminder group.", 409);
        const snapshot = JSON.stringify(rows.map(r => ({ id: r.id, meta: r.meta, at: r.at, doneAt: r.doneAt, position: r.position })));
        const updates = JSON.stringify(changed.map(r => ({ id: r.id, order: r.reminderOrder })));
        const guard = sql `(SELECT count(*) FROM item AS live WHERE live.user_id=${userId} AND live.tool_id=${tool.id})=json_array_length(${snapshot})
      AND NOT EXISTS (SELECT 1 FROM json_each(${snapshot}) AS expected LEFT JOIN item AS live ON live.id=json_extract(expected.value,'$.id') AND live.user_id=${userId} AND live.tool_id=${tool.id}
        WHERE live.id IS NULL OR live.meta IS NOT json_extract(expected.value,'$.meta') OR live.at IS NOT json_extract(expected.value,'$.at') OR live.done_at IS NOT json_extract(expected.value,'$.doneAt') OR live.position IS NOT json_extract(expected.value,'$.position'))`;
        const updated = await db.update(schema.item).set({ meta: sql `json_set(coalesce(${schema.item.meta},'{}'),'$.reminderOrder',json((SELECT json_extract(change.value,'$.order') FROM json_each(${updates}) AS change WHERE json_extract(change.value,'$.id')=${schema.item.id})))` })
            .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), sql `${schema.item.id} IN (SELECT json_extract(value,'$.id') FROM json_each(${updates}))`, guard)).returning();
        if (!updated.length)
            return fail(id, "order", "The list changed while you were moving it. Try again.", 409);
        return ok(id, "Moved reminder.", { items: updated.map(r => toClient(r, tool.kind)) });
    }
    if (verb === "remove") {
        const removed = tool.kind === "todo" ? todoSubtree(rows, row.id) : rows.filter(r => r.id === row.id || r.parentId === row.id);
        const selected = new Set(removed.map(r => r.id));
        if (tool.kind === 'todo' && rows.some(r => !selected.has(r.id) && (metaOf(r).blockedBy ?? []).some(id => selected.has(id))))
            return fail(id, 'dependency', 'Remove the links from dependent tasks before deleting this task.', 409);
        const selectedJson = JSON.stringify([...selected]);
        const snapshot = JSON.stringify(removed.map(r => ({ id: r.id, parentId: r.parentId })));
        const contents = JSON.stringify(removed.map(r => ({ id: r.id, text: r.text, meta: r.meta, position: r.position, doneAt: r.doneAt, at: r.at, value: r.value, unit: r.unit, tag: r.tag })));
        const unchanged = sql `(SELECT (SELECT count(*) FROM item WHERE tool_id=${tool.id} AND user_id=${userId}
      AND (id IN (SELECT value FROM json_each(${selectedJson})) OR parent_id IN (SELECT value FROM json_each(${selectedJson}))))=${removed.length}
      AND NOT EXISTS (SELECT 1 FROM json_each(${snapshot}) AS expected LEFT JOIN item AS live ON live.id=json_extract(expected.value,'$.id') AND live.tool_id=${tool.id}
        WHERE live.id IS NULL OR live.parent_id IS NOT json_extract(expected.value,'$.parentId'))
      AND NOT EXISTS (SELECT 1 FROM json_each(${contents}) AS expected JOIN item AS live ON live.id=json_extract(expected.value,'$.id') AND live.tool_id=${tool.id}
        WHERE live.text IS NOT json_extract(expected.value,'$.text') OR live.meta IS NOT json_extract(expected.value,'$.meta') OR live.position IS NOT json_extract(expected.value,'$.position')
          OR live.done_at IS NOT json_extract(expected.value,'$.doneAt') OR live.at IS NOT json_extract(expected.value,'$.at') OR live.value IS NOT json_extract(expected.value,'$.value')
          OR live.unit IS NOT json_extract(expected.value,'$.unit') OR live.tag IS NOT json_extract(expected.value,'$.tag'))
      AND NOT EXISTS (SELECT 1 FROM item AS source,json_each(json_extract(source.meta,'$.blockedBy')) AS edge
        WHERE source.tool_id=${tool.id} AND source.id NOT IN (SELECT value FROM json_each(${selectedJson})) AND edge.value IN (SELECT value FROM json_each(${selectedJson}))))`;
        const deletion = db.delete(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), sql `${schema.item.id} IN (SELECT value FROM json_each(${selectedJson}))`, tool.kind === 'todo' || tool.kind === 'reminder' ? unchanged : undefined)).returning({ id: schema.item.id });
        const deleted = undoToken ? (await db.batch([deletion, undoReceipt(removed, null)]))[0] : await deletion;
        if (!deleted.length)
            return fail(id, 'conflict', tool.kind === 'reminder' ? 'This reminder changed before deletion. Refresh and try again.' : 'This task changed or gained a dependent task. Refresh and try again.', 409);
        return ok(id, `Removed ${quote(row.text)} from ${tool.name}.`, { ids: removed.map(r => r.id), item: toClient(row, tool.kind), items: removed.map(r => toClient(r, tool.kind)), ...(undoToken ? { undo: undoToken } : {}) });
    }
    if (verb === "update" && data.parentId !== undefined && data.after === undefined && data.before === undefined)
        return fail(id, "order", "Choose where to place the moved task.");
    if (verb === "update" && (data.after !== undefined || data.before !== undefined)) {
        if ((data.after !== undefined && data.before !== undefined) || row.kind !== "item") {
            return fail(id, "order", "Choose one neighboring line to move before or after.");
        }
        const placement = rec(data.placement);
        const location: Record<string, string> = {};
        const plannerDrop = tool.kind === "planner";
        if (data.placement !== undefined) {
            if ((tool.kind !== "todo" && !plannerDrop) || !data.placement || typeof data.placement !== "object" || Array.isArray(data.placement) || Object.keys(placement).some(key => !["section", "day", "slot"].includes(key)))
                return fail(id, "placement", plannerDrop ? "Choose a planner cell." : "Choose a To-do column or cell.");
            if (placement.section !== undefined) {
                const sections = tool.options.sections ?? ["To do", "Doing", "Done"];
                if (!(tool.options.listView === "board" || tool.options.features?.includes("sections")) || typeof placement.section !== "string" || !sections.includes(placement.section))
                    return fail(id, "placement", "That section no longer exists. Refresh and try again.", 409);
                location.section = placement.section;
            }
            if (placement.day !== undefined || placement.slot !== undefined) {
                const grid = tool.options.grid ?? DEFAULT_GRID;
                if (tool.options.listView !== "grid" || typeof placement.day !== "string" || typeof placement.slot !== "string"
                    || JSON.stringify(gridCell(grid, placement.day, placement.slot, plannerDrop ? fields.cell : undefined)) !== JSON.stringify({ day: placement.day, slot: placement.slot }))
                    return fail(id, "placement", "That cell no longer exists. Refresh and try again.", 409);
                location.day = placement.day;
                location.slot = placement.slot;
            }
        }
        const parentId = data.parentId === undefined ? row.parentId : data.parentId;
        if (data.parentId !== undefined && (tool.kind !== "todo" || (parentId !== null && (typeof parentId !== "string" || !parentId))))
            return fail(id, "parent", "Choose a parent task or make this task standalone.");
        const reparent = parentId !== row.parentId;
        const treeError = reparent ? todoParentError(rows.filter(r => r.kind === "item"), row.id, parentId as string | null) : null;
        if (treeError)
            return fail(id, "parent", treeError, 409);
        const treeSnapshot = JSON.stringify(rows.map(r => ({ id: r.id, parentId: r.parentId })));
        const parentGuard = reparent ? sql `(SELECT count(*) FROM item WHERE tool_id=${tool.id} AND user_id=${userId})=${rows.length}
      AND NOT EXISTS (SELECT 1 FROM json_each(${treeSnapshot}) AS expected LEFT JOIN item AS node
        ON node.id=json_extract(expected.value,'$.id') AND node.tool_id=${tool.id} AND node.user_id=${userId}
        WHERE node.id IS NULL OR node.parent_id IS NOT json_extract(expected.value,'$.parentId'))` : sql `1`;
        let movedMeta = sql `${schema.item.meta}`;
        for (const [key, value] of Object.entries(location))
            movedMeta = sql `json_set(COALESCE(${movedMeta}, '{}'), ${'$.'.concat(key)}, ${value})`;
        const sourceLocation = Object.keys(location).map(key => sql `json_extract(${schema.item.meta}, ${'$.'.concat(key)}) IS ${metaOf(row)[key as keyof Meta] ?? null}`);
        const sibs = rows.filter((r) => r.parentId === parentId && r.id !== row.id && r.kind === "item")
            .sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
        const anchor = data.after !== undefined ? data.after : data.before;
        if (anchor !== null && typeof anchor !== "string")
            return fail(id, "order", "Choose a neighboring line id.");
        let slot = 0;
        if (anchor === "" || anchor === null)
            slot = 0;
        else {
            const i = sibs.findIndex((r) => r.id === anchor);
            if (i < 0)
                return fail(id, "no_match", "That line is not in this list.", 404);
            slot = i + (data.after !== undefined ? 1 : 0);
        }
        const lower = sibs[slot - 1], upper = sibs[slot];
        const lo = lower?.position ?? (upper?.position ?? 1) - 2;
        const hi = upper?.position ?? (lower?.position ?? -1) + 2;
        const at = (lo + hi) / 2;
        const conflict = () => fail(id, "conflict", "The list order changed elsewhere. Refresh before moving it.", 409);
        const sourceScope = sql `source.user_id = ${userId} AND source.tool_id = ${tool.id}
      AND source.kind = 'item' AND source.parent_id IS ${parentId}`;
        const scope = and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.kind, "item"), sql `${schema.item.parentId} IS ${row.parentId}`);
        if (Number.isFinite(at) && lo < at && at < hi) {
            const unchanged = (neighbor: ItemRow | undefined) => neighbor ? sql `EXISTS (
        SELECT 1 FROM item AS source WHERE ${sourceScope} AND source.id = ${neighbor.id}
          AND source.position = ${neighbor.position}
          ${Object.keys(location).length ? sql `AND ${sql.join(Object.keys(location).map(key => sql `json_extract(source.meta, ${'$.'.concat(key)}) IS ${metaOf(neighbor)[key as keyof Meta] ?? null}`), sql ` AND `)}` : sql ``})` : sql `1`;
            const lowerBound = lower ? sql `(source.position, source.id) >= (${lower.position}, ${lower.id})` : sql `1`;
            const upperBound = upper ? sql `(source.position, source.id) <= (${upper.position}, ${upper.id})` : sql `1`;
            const gap = sql `(SELECT count(*) FROM item AS source WHERE ${sourceScope}
        AND source.id != ${row.id} AND ${lowerBound} AND ${upperBound})`;
            const [moved] = await db.update(schema.item).set({ position: at, ...(reparent ? { parentId: parentId as string | null } : {}), ...(Object.keys(location).length ? { meta: movedMeta } : {}) }).where(and(scope, eq(schema.item.id, row.id), eq(schema.item.position, row.position), ...sourceLocation, parentGuard, unchanged(lower), unchanged(upper), sql `${gap} = ${Number(!!lower) + Number(!!upper)}`)).returning();
            if (!moved)
                return conflict();
            return ok(id, `Moved ${quote(moved.text)}.`, { item: toClient(moved, tool.kind), before: toClient(row, tool.kind) });
        }
        const before = [...sibs, row];
        if (before.length > ITEMS_MAX)
            return fail(id, "limit", "This list is too large to repair its order safely.", 409);
        const order = [...sibs];
        order.splice(slot, 0, row);
        const snapshot = JSON.stringify(before.map(item => ({ id: item.id, position: item.position, parentId: item.parentId })));
        const unchanged = sql `(SELECT count(*) FROM item AS source WHERE ${sourceScope} AND source.id != ${row.id}) = ${sibs.length}
      AND NOT EXISTS (SELECT 1 FROM json_each(${snapshot}) AS expected
        LEFT JOIN item AS source ON source.id = json_extract(expected.value, '$.id')
          AND source.user_id=${userId} AND source.tool_id=${tool.id} AND source.kind='item'
          AND source.parent_id IS json_extract(expected.value, '$.parentId')
        WHERE source.id IS NULL OR source.position != json_extract(expected.value, '$.position'))`;
        const rank = sql `CAST((SELECT key FROM json_each(${JSON.stringify(order.map(item => item.id))})
      WHERE value = ${schema.item.id}) AS REAL) * 1024`;
        const locatedMeta = sql `CASE WHEN ${schema.item.id} = ${row.id} THEN ${movedMeta} ELSE ${schema.item.meta} END`;
        const anchorRow = sibs.find(item => item.id === anchor);
        const anchorLocation = anchorRow && Object.keys(location).length ? sql `EXISTS (SELECT 1 FROM item AS source WHERE source.id=${anchorRow.id}
      AND ${sql.join(Object.keys(location).map(key => sql `json_extract(source.meta, ${'$.'.concat(key)}) IS ${metaOf(anchorRow)[key as keyof Meta] ?? null}`), sql ` AND `)})` : sql `1`;
        const originalLocation = sql `EXISTS (SELECT 1 FROM item WHERE id = ${row.id} ${sourceLocation.length ? sql `AND ${sql.join(sourceLocation, sql ` AND `)}` : sql ``}) AND ${anchorLocation}`;
        const updated = await db.update(schema.item).set({ position: rank, ...(reparent ? { parentId: sql `CASE WHEN ${schema.item.id}=${row.id} THEN ${parentId} ELSE ${schema.item.parentId} END` } : {}), ...(Object.keys(location).length ? { meta: locatedMeta } : {}) }).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.kind, "item"), sql `${schema.item.id} IN (SELECT json_extract(value,'$.id') FROM json_each(${snapshot}))`, unchanged, originalLocation, parentGuard, sql `(${schema.item.position} != ${rank} OR ${schema.item.id} = ${row.id})`)).returning();
        const moved = updated.find(item => item.id === row.id);
        if (!moved)
            return conflict();
        return ok(id, `Moved ${quote(moved.text)}.`, {
            item: toClient(moved, tool.kind), before: toClient(row, tool.kind),
            positions: order.map((item, index) => ({ id: item.id, position: index * 1024 })),
        });
    }
    const patch: Partial<ItemRow> = {};
    const wantDone = verb === "done" ? (data.done === false ? false : true) : data.done;
    if (typeof wantDone === "boolean")
        patch.doneAt = wantDone ? nowS() : null;
    if (data.text !== undefined) {
        const text = cleanText(data.text);
        if (!text)
            return fail(id, "text", "A line cannot be empty.");
        patch.text = text;
    }
    const due = cleanDue(data.at !== undefined ? data.at : data.dueAt);
    if (due === "invalid")
        return fail(id, "due", "That time is not one I can use.");
    if (tool.kind === "reminder" && due !== undefined && data.expectedAt !== undefined && data.expectedAt !== row.at)
        return fail(id, "conflict", "This occurrence moved elsewhere. Refresh before changing its time.", 409);
    if (due !== undefined && fields.due)
        patch.at = due;
    const meta = metaOf(row);
    let metaChanged = false;
    if (tool.kind === "reminder" && fields.due && due !== undefined) {
        if (meta.firedAt !== undefined && due !== row.at) {
            delete meta.firedAt;
            metaChanged = true;
        }
        if (data.snooze === true && isReminderRepeat(meta.repeat) && row.at !== null) {
            if (meta.anchor === undefined) {
                meta.anchor = row.at;
                metaChanged = true;
            }
        }
        else {
            if (meta.anchor !== undefined) {
                delete meta.anchor;
                metaChanged = true;
            }
            if (typeof due === "number") {
                meta.dom = dayOfMonthIn(due, meta.timeZone);
                metaChanged = true;
            }
        }
    }
    let details: TaskDetails;
    try {
        details = cleanTaskPatch(data, taskFeatures);
        if (tool.kind === "planner" && data.local_3e860f41a5ea !== undefined) {
            const local_3e860f41a5ea = local_fcc8bc927d55(data.local_3e860f41a5ea);
            if (local_3e860f41a5ea)
                meta.local_3e860f41a5ea = local_3e860f41a5ea;
            else
                delete meta.local_3e860f41a5ea;
            metaChanged = true;
        }
    }
    catch (error) {
        return fail(id, 'details', (error as Error).message);
    }
    const invalidDetails = await validateDetails(details, row.id);
    if (invalidDetails)
        return fail(id, 'details', invalidDetails);
    if (keep && details.images) {
        const ids = new Set(details.images.map(image => storedListImage(image)?.id ?? image));
        if ((meta.images ?? []).some(image => !ids.has(storedListImage(image)?.id ?? image)))
            return keepRefusal(id, "Removing a picture");
    }
    if (Object.keys(details).length) {
        Object.assign(meta, details);
        metaChanged = true;
    }
    if (details.recurrence !== undefined) {
        meta.nextAt = details.recurrence && row.doneAt ? nextTaskAt(row.doneAt, details.recurrence, row.doneAt) : null;
    }
    if (tool.kind === 'planner' && wantDone === true && (tool.options.features ?? []).includes('routine') && !isIsoDay(metaOf(row).day ?? '')
        && (!row.doneAt || row.doneAt < routineStart(nowS(), tool.options.reset ?? 'daily', tzOf(data.tz) / 60))) {
        meta.history = [...(meta.history ?? []), nowS()].slice(-100);
        meta.completionCount = (meta.completionCount ?? 0) + 1;
        metaChanged = true;
    }
    if (tool.kind === 'todo' && wantDone === true) {
        const blockers = taskFeatures.includes('dependencies') ? (meta.blockedBy ?? []).filter(targetId => {
            const r = rows.find(x => x.id === targetId);
            if (!r)
                return true;
            const target = toClient(r, tool.kind);
            return taskFeatures.includes('routine') ? (target.recurrence ? !taskDone(target, nowS()) : target.recurrence === null ? !target.done : !target.doneAt || target.doneAt < routineStart(nowS(), tool.options.reset ?? 'daily', tzOf(data.tz) / 60)) : !target.done;
        }) : [];
        if (blockers.length)
            return fail(id, 'blocked', 'Complete the blocking tasks first.', 409);
        if (data.expectedCompletionCount !== undefined && data.expectedCompletionCount !== (meta.completionCount ?? 0))
            return ok(id, 'This completion was already recorded.', { item: toClient(row, tool.kind) });
        if (!row.doneAt || (meta.recurrence && meta.nextAt && nowS() >= meta.nextAt) || (taskFeatures.includes('routine') && !meta.recurrence && row.doneAt < routineStart(nowS(), tool.options.reset ?? 'daily', tzOf(data.tz) / 60))) {
            meta.history = [...(meta.history ?? []), nowS()].slice(-100);
            meta.completionCount = (meta.completionCount ?? 0) + 1;
            metaChanged = true;
            if (taskFeatures.includes('routine') && meta.recurrence) {
                const anchor = meta.nextAt ?? meta.scheduledAt ?? row.at ?? nowS();
                meta.nextAt = nextTaskAt(anchor, meta.recurrence, nowS());
                if (meta.scheduledAt)
                    meta.scheduledAt = meta.nextAt;
                if (meta.remindAt)
                    meta.remindAt = nextTaskAt(meta.remindAt, meta.recurrence, nowS());
                if (row.at)
                    patch.at = nextTaskAt(row.at, meta.recurrence, nowS());
            }
        }
    }
    if (typeof wantDone === "boolean") {
        if (wantDone && by) {
            meta.doneBy = by;
            metaChanged = true;
        }
        else if (meta.doneBy) {
            delete meta.doneBy;
            metaChanged = true;
        }
    }
    if (fields.qty && data.qty !== undefined) {
        const q = cleanShort(data.qty, QTY_MAX);
        if (q)
            meta.qty = q;
        else
            delete meta.qty;
        metaChanged = true;
    }
    if (fields.sections && data.section !== undefined) {
        meta.section = sectionOf(data.section, fields.sections) ?? undefined;
        metaChanged = true;
    }
    if (fields.priority && data.priority !== undefined) {
        const pr = cleanPriority(data.priority);
        if (pr)
            meta.priority = pr;
        else
            delete meta.priority;
        metaChanged = true;
    }
    if (fields.grid && (data.day !== undefined || data.slot !== undefined)) {
        if (!gridDayKnown(fields.grid, data.day, fields.cell))
            return fail(id, "details", GRID_DAY_ERROR);
        const c = gridCell(fields.grid, data.day ?? meta.day, data.slot ?? meta.slot, fields.cell);
        meta.day = c.day;
        meta.slot = c.slot;
        metaChanged = true;
    }
    try {
        if (applyPlanFields(data, meta, fields))
            metaChanged = true;
    }
    catch (error) {
        return fail(id, "details", (error as Error).message);
    }
    if (tool.kind === "reminder" && data.repeat !== undefined) {
        if (isReminderRepeat(data.repeat))
            meta.repeat = data.repeat;
        else
            delete meta.repeat;
        if (typeof data.timeZone === "string") {
            try {
                new Intl.DateTimeFormat("en", { timeZone: data.timeZone });
                meta.timeZone = data.timeZone;
            }
            catch { }
        }
        metaChanged = true;
    }
    if (tool.kind === "reminder") {
        try {
            if (applyReminderExtras(data, meta))
                metaChanged = true;
        }
        catch (error) {
            return fail(id, "details", (error as Error).message);
        }
    }
    if (tool.kind === "reminder" && meta.repeatRule?.endDate && (data.repeatRule !== undefined || due !== undefined)) {
        const first = data.snooze === true ? meta.anchor ?? row.at : typeof patch.at === "number" ? patch.at : row.at;
        if (first && reminderDate(first, meta.timeZone) > meta.repeatRule.endDate)
            return fail(id, "repeat", "Choose an end date on or after the first occurrence.");
    }
    if (tool.kind === "reminder" && wantDone === false && row.doneAt && !meta.repeat && meta.occurrenceLog?.at(-1)?.recordedAt === row.doneAt) {
        meta.occurrenceLog = meta.occurrenceLog.slice(0, -1);
        metaChanged = true;
    }
    if (tool.kind === "reminder" && wantDone === true && (data.expectedAt === undefined || data.expectedAt === row.at) && !row.doneAt) {
        meta.occurrenceLog = [...(meta.occurrenceLog ?? []), { at: meta.anchor ?? row.at ?? nowS(), recordedAt: nowS(), state: data.skip === true ? "skipped" as const : "done" as const,
                ...(meta.dose ? { dose: meta.dose } : {}), ...(meta.amount ? { amount: meta.amount } : {}) }].slice(-100);
        metaChanged = true;
    }
    const repeats = tool.kind === "reminder" && isReminderRepeat(meta.repeat) && row.at !== null && wantDone === true;
    const skipping = tool.kind === "reminder" && data.skip === true;
    if (skipping && !repeats)
        return fail(id, "skip", "Only a repeating reminder can be skipped.");
    if (repeats) {
        if (row.doneAt !== null)
            return ok(id, "This series has already ended.", { item: toClient(row, tool.kind) });
        if (data.expectedAt !== undefined && data.expectedAt !== row.at)
            return ok(id, "This reminder has already moved to its next occurrence.", { item: toClient(row, tool.kind) });
        meta.seriesCount = (meta.seriesCount ?? 0) + 1;
        const next = nextOccurrence(meta.anchor ?? row.at!, meta.repeat!, nowS(), meta.timeZone, meta.dom, meta.every, skipping && meta.repeatRule ? { ...meta.repeatRule, afterCompletion: false } : meta.repeatRule, meta.seriesCount);
        patch.at = next ?? row.at;
        patch.doneAt = next === null ? nowS() : null;
        if (skipping)
            meta.skips = [...(meta.skips ?? []), meta.anchor ?? row.at!].slice(-100);
        else {
            meta.history = [...(meta.history ?? []), nowS()].slice(-100);
            meta.completionCount = (meta.completionCount ?? 0) + 1;
        }
        delete meta.doneBy;
        delete meta.anchor;
        metaChanged = true;
    }
    if (metaChanged)
        patch.meta = Object.keys(meta).length ? JSON.stringify(meta) : null;
    if (!Object.keys(patch).length && data.images !== undefined && !taskFeatures.includes("images"))
        return fail(id, "images_off", "Turn on Images in this list's options to attach pictures.", 409);
    if (!Object.keys(patch).length)
        return fail(id, "empty", "Nothing to change.");
    patch.updatedAt = new Date(mutationTime());
    const graphFence = tool.kind === 'todo' && (details.blockedBy !== undefined || (wantDone === true && taskFeatures.includes('dependencies'))) ? sql `NOT EXISTS (
    SELECT 1 FROM item AS graph LEFT JOIN json_each(${JSON.stringify(rows.map(r => ({ id: r.id, edges: metaOf(r).blockedBy ?? [], next: metaOf(r).nextAt ?? null, done: r.doneAt })))}) AS snapshot
      ON json_extract(snapshot.value,'$.id')=graph.id
    WHERE graph.tool_id=${tool.id} AND (snapshot.value IS NULL OR coalesce(json_extract(graph.meta,'$.blockedBy'),'[]') IS NOT json_extract(snapshot.value,'$.edges') OR json_extract(graph.meta,'$.nextAt') IS NOT json_extract(snapshot.value,'$.next') OR graph.done_at IS NOT json_extract(snapshot.value,'$.done'))
  ) AND (SELECT count(*) FROM item WHERE tool_id=${tool.id})=${rows.length}` : undefined;
    const updating = db.update(schema.item).set(patch)
        .where(and(eq(schema.item.userId, userId), eq(schema.item.id, row.id), graphFence, sql `${schema.item.meta} IS ${row.meta}`, sql `${schema.item.doneAt} IS ${row.doneAt}`, sql `${schema.item.at} IS ${row.at}`)).returning();
    const updated = undoToken ? (await db.batch([updating, undoReceipt([row], { ...row, ...patch } as ItemRow)]))[0][0] : (await updating)[0];
    if (!updated) {
        if (attempt >= 3)
            return fail(id, "conflict", "This line changed while saving. Try again.", 409);
        const current = await db.select().from(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id))).orderBy(asc(schema.item.position), asc(schema.item.id));
        return listDo(userId, id, tool, verb, { ...data, ...(repeats ? { expectedAt: data.expectedAt ?? row.at } : {}), ...(tool.kind === 'todo' && wantDone === true ? { expectedCompletionCount: data.expectedCompletionCount ?? metaOf(row).completionCount ?? 0 } : {}) }, current, by, attempt + 1, keep);
    }
    const verbWord = repeats ? "Rescheduled" : typeof wantDone === "boolean" ? (wantDone ? "Ticked off" : "Unticked") : data.section !== undefined ? "Moved" : "Updated";
    return ok(id, `${verbWord} ${quote(updated.text)} in ${tool.name}.`, { item: toClient(updated, tool.kind), before: toClient(row, tool.kind), ...(undoToken ? { undo: undoToken } : {}) });
}
async function logDo(userId: string, id: string, tool: ClientTool, verb: Verb, data: Record<string, unknown>, rows: ItemRow[], by: string | null = null): Promise<DoOutcome> {
    const db = await entityDb('tool', tool.id, userId);
    const o = tool.options;
    const spec = logValueOf(o.value);
    const unit = o.unit || spec.unit;
    const tz = tzOf(data.tz);
    const entries = rows.filter((r) => r.kind === "entry");
    if (verb === "done")
        return fail(id, "verb", "A tracker entry is not something to tick — log a number instead.");
    if (verb === "start" || verb === "stop")
        return fail(id, "verb", "A tracker cannot be started or stopped.");
    const fmt = (n: number) => {
        if (unit && isCurrency(unit))
            return `${n < 0 ? "−" : ""}${unit.trim()}${Math.abs(n).toLocaleString("en-US", Number.isInteger(n) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        const s = spec.dp === 0 ? Math.round(n).toLocaleString("en-US") : n.toFixed(spec.dp);
        return unit ? `${s} ${unit}` : s;
    };
    const spoken = (n: number) => (o.value === "scale" && (o.modules ?? []).includes("faces") ? faceOf(n)?.name : undefined) ?? fmt(n);
    const tick = o.value === "yesno";
    const habitId = (at: number, tag: string) => `habit_${tool.id}_${dayKey(at, tz)}_${encodeURIComponent(tag)}`;
    const periodWord = (per: string) => per === "day" ? "today" : per === "week" ? "this week" : per === "month" ? "this month" : per === "year" ? "this year" : "so far";
    const goalClause = (s: TrackerSummary): string => {
        const goal = s.goal;
        if (!goal)
            return "";
        if (goal.kind === "reach") {
            if (s.progress === null)
                return `no reading yet towards ${fmt(goal.target)}`;
            return s.reached ? `${fmt(s.progress)} — goal of ${fmt(goal.target)} reached` : `${fmt(s.progress)}, ${fmt(s.left ?? 0)} to go to ${fmt(goal.target)}`;
        }
        const said = `${fmt(s.progress ?? 0)} of ${fmt(goal.target)} ${periodWord(goal.per)}`;
        if (goal.kind === "max")
            return (s.left ?? 0) >= 0 ? `${said} — ${fmt(s.left ?? 0)} left` : `${said} — ${fmt(-(s.left ?? 0))} over`;
        return said;
    };
    const sumRow = (r: ItemRow) => ({ id: r.id, at: r.at ?? Math.floor(r.createdAt.getTime() / 1000), value: r.value ?? null, tag: r.tag ?? null });
    if (verb === "read") {
        const days = RANGES[String(data.range)] ?? (data.range === "all" ? 0 : 30);
        const now = nowS();
        const s = trackerSummary(entries.map(sumRow), o, now, tz, days, data.insights === true, data.timeZone);
        const latest = s.latest ? toEntry(entries.find((r) => r.id === s.latest!.id)!) : null;
        const text = !entries.length ? `${tool.name} has nothing logged yet.`
            : s.goal ? `${goalClause(s)} in ${tool.name}.`
                : s.sums ? `${fmt(s.today)} today, ${fmt(s.total)} over ${days ? `${days} days` : "all time"} in ${tool.name}.`
                    : `${tool.name} is ${fmt(latest?.value ?? s.today)}${s.change === null ? "" : `, ${s.change === 0 ? "level" : `${s.change > 0 ? "up" : "down"} ${fmt(Math.abs(s.change))}`} over ${days ? `${days} days` : "all time"}`}.`;
        return ok(id, text, {
            note: `Totals only: today and ${days ? `the last ${days} days` : "all time"}. No other date range, no per-day, per-category or per-payer sums: answer those only from listed entries, else say only these totals can be read.`,
            tool: pub(tool), unit, sums: s.sums, change: s.change,
            total: s.total, count: s.count, today: s.today, goal: s.goal, progress: s.progress,
            left: s.left, start: s.start, reached: s.reached,
            window: s.window && Number.isFinite(s.window.to) ? s.window : null,
            streak: s.streak, best: s.best, stats: s.stats, tagStats: s.tagStats, tagSeries: s.tagSeries,
            latest, series: s.series, tags: s.tags,
            ...readPage("entries", entries.filter(r => (r.at ?? 0) >= s.from).map(toEntry), data, 200),
            ...(data.insights === true ? { hours: s.hours, tagDaily: s.tagDaily } : {}),
        });
    }
    if (verb === "add") {
        const raw = Array.isArray(data.entries) ? data.entries
            : Array.isArray(data.items) ? data.items
                : (data.value !== undefined || data.text !== undefined || data.tag !== undefined) ? [data] : [];
        const made: ItemRow[] = [];
        const now = new Date(mutationTime());
        for (const one of raw) {
            const e = typeof one === "number" || typeof one === "string" ? { value: one } : rec(one);
            let value = cleanValue(e.value);
            if (value === "invalid" || (typeof value === "number" && ((o.value === "scale" && (value < 1 || value > 5 || !Number.isInteger(value))) || (o.value === "yesno" && value !== 1))))
                return fail(id, "value", "That is not a number I can record.");
            const bare = typeof e.at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.at.trim());
            const day = bare ? onDay(e.at, TRACKER_NOON, data.tz) : e.at;
            const at = cleanDue(bare && day === e.at ? `${String(e.at).trim()}T12:00:00Z` : day);
            if (at === "invalid")
                return fail(id, "at", "That time is not one I can use.");
            const when = typeof at === "number" ? bare && at > nowS() && at - nowS() <= TRACKER_NOON ? nowS() : at : nowS();
            const start = cleanDue(e.from);
            if (start === "invalid" || (typeof start === "number" && (start >= when || when - start > DURATION_MAX_S)))
                return fail(id, "from", "The start has to be before the end, and within three days of it.");
            if (value === null && typeof start === "number")
                value = o.value !== "minutes" && /^(?:h|hrs?|hours?)$/i.test(String(unit ?? "").trim()) ? Math.round((when - start) / 36) / 100 : Math.round((when - start) / 60);
            const rating = cleanRating(e.rating);
            if (rating === "invalid")
                return fail(id, "rating", "A rating is one to five stars.");
            const text = cleanText(e.text ?? e.note);
            if (value === null && !text)
                continue;
            const meta: Meta = {};
            if (by)
                meta.by = by;
            if (typeof start === "number")
                meta.from = start;
            if (rating !== null)
                meta.rate = rating;
            for (const [key, cap] of [["description", 120], ["payer", 40]] as const) {
                if (e[key] !== undefined && e[key] !== null && typeof e[key] !== "string")
                    return fail(id, key, `The ${key} must be text.`);
                const value = cleanShort(e[key], cap);
                if (value)
                    meta[key] = value;
            }
            made.push({
                id: tick && e.tag ? habitId(when, cleanShort(e.tag, TAG_MAX) ?? "") : mutationUUID(), userId, toolId: tool.id, parentId: null, kind: "entry",
                position: when + made.length / 1000, text: text ?? "", doneAt: null, at: when,
                value, unit: e.unit === undefined ? unit || null : cleanShort(e.unit, 12), tag: cleanShort(e.tag, TAG_MAX), meta: Object.keys(meta).length ? JSON.stringify(meta) : null, createdAt: now, updatedAt: now,
            });
        }
        if (!made.length)
            return fail(id, "value", `What should I log to ${tool.name}?`);
        if (tick) {
            const seen = new Set<string>();
            made.splice(0, made.length, ...made.filter((r) => !seen.has(r.id) && !!seen.add(r.id)));
        }
        if (entries.length + made.length > ENTRIES_MAX)
            return fail(id, "limit", `${tool.name} is full.`, 409);
        const saved = await insertCardItems(db, made, by ?? userId, data, { entries: made.map(toEntry) }, { skipExisting: tick });
        if (saved.changed)
            return fail(id, "request_changed", "This request belongs to different saved input.", 409);
        const where = o.goal ? ` ${goalClause(trackerSummary([...entries, ...made].map(sumRow), o, nowS(), tz, 30, false))}.` : "";
        if (tick) {
            const named = [...new Set(made.map((r) => r.tag || r.text).filter(Boolean))];
            const said = named.length && named.length <= 3 ? named.map(quote).join(", ")
                : `${made.length} ${made.length === 1 ? "day" : "days"}`;
            return ok(id, `Marked ${said} done in ${tool.name}.`, saved.data);
        }
        const what = made.length === 1
            ? (made[0].value !== null ? spoken(made[0].value) : quote(made[0].text))
            : `${made.length} entries`;
        return ok(id, `Logged ${what} to ${tool.name}.${where}`, saved.data);
    }
    const target = matchEntry(entries, data.match);
    if ("choose" in target)
        return chooseRows(id, tool, target.choose, (r) => r.text || fmt(r.value ?? 0));
    if (!target.row)
        return fail(id, "no_match", `Nothing in ${tool.name} matches that.`, 404);
    const row = target.row;
    if (verb === "remove") {
        if (tick && data.today === true && row.tag) {
            const today = dayStart(nowS(), tz);
            const removed = await db.delete(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.tag, row.tag), sql `${schema.item.at} >= ${today}`, sql `${schema.item.at} < ${today + DAY}`)).returning();
            return ok(id, `Unticked ${quote(row.tag)} in ${tool.name}.`, { ids: removed.map(r => r.id), entry: toEntry(row) });
        }
        await db.delete(schema.item).where(and(eq(schema.item.userId, userId), inArray(schema.item.id, [row.id])));
        return ok(id, `Removed ${row.value !== null ? spoken(row.value) : quote(row.text)} from ${tool.name}.`, { ids: [row.id], entry: toEntry(row) });
    }
    const patch: Partial<ItemRow> = {};
    if (data.value !== undefined) {
        const v = cleanValue(data.value);
        if (v === "invalid" || (typeof v === "number" && ((o.value === "scale" && (v < 1 || v > 5 || !Number.isInteger(v))) || (o.value === "yesno" && v !== 1))))
            return fail(id, "value", "That is not a number I can record.");
        patch.value = v;
    }
    if (data.inc !== undefined && data.value === undefined) {
        const d = cleanValue(data.inc);
        if (d === "invalid" || d === null || o.value === "scale" || o.value === "yesno")
            return fail(id, "value", "That is not a number I can add.");
        const next = cleanValue((row.value ?? 0) + d);
        if (next === "invalid" || next === null)
            return fail(id, "value", "That is not a number I can record.");
        patch.value = next;
    }
    if (data.tag !== undefined)
        patch.tag = cleanShort(data.tag, TAG_MAX);
    if (data.unit !== undefined)
        patch.unit = cleanShort(data.unit, 12);
    if (data.text !== undefined)
        patch.text = cleanText(data.text) ?? "";
    const at = cleanDue(data.at);
    if (at === "invalid")
        return fail(id, "at", "That time is not one I can use.");
    if (typeof at === "number") {
        patch.at = at;
        patch.position = at;
    }
    if (data.from !== undefined || data.rating !== undefined || data.description !== undefined || data.payer !== undefined) {
        const meta = metaOf(row);
        for (const [key, cap] of [["description", 120], ["payer", 40]] as const) {
            if (data[key] === undefined)
                continue;
            if (data[key] !== null && typeof data[key] !== "string")
                return fail(id, key, `The ${key} must be text.`);
            const value = cleanShort(data[key], cap);
            if (value)
                meta[key] = value;
            else
                delete meta[key];
        }
        if (data.from !== undefined) {
            const start = data.from === null ? null : cleanDue(data.from);
            const end = patch.at ?? row.at ?? nowS();
            if (start === "invalid" || (typeof start === "number" && (start >= end || end - start > DURATION_MAX_S)))
                return fail(id, "from", "The start has to be before the end, and within three days of it.");
            if (typeof start === "number")
                meta.from = start;
            else
                delete meta.from;
        }
        const oldFrom = metaOf(row).from, oldEnd = row.at;
        if (data.value === undefined && data.inc === undefined && typeof meta.from === "number" && (data.from !== undefined || typeof at === "number")
            && typeof oldFrom === "number" && typeof oldEnd === "number" && row.value === Math.round((oldEnd - oldFrom) / 60))
            patch.value = Math.round(((patch.at ?? oldEnd) - meta.from) / 60);
        if (data.rating !== undefined) {
            const rating = cleanRating(data.rating);
            if (rating === "invalid")
                return fail(id, "rating", "A rating is one to five stars.");
            if (rating === null)
                delete meta.rate;
            else
                meta.rate = rating;
        }
        patch.meta = Object.keys(meta).length ? JSON.stringify(meta) : null;
    }
    const oldFrom = metaOf(row).from, newFrom = patch.meta !== undefined ? (patch.meta ? (JSON.parse(patch.meta) as Meta).from : undefined) : oldFrom;
    if (data.value === undefined && data.inc === undefined && (patch.at !== undefined || newFrom !== oldFrom) && typeof oldFrom === "number" && typeof newFrom === "number"
        && typeof row.at === "number" && row.value === Math.round((row.at - oldFrom) / 60))
        patch.value = Math.round(((patch.at ?? row.at) - newFrom) / 60);
    if (!Object.keys(patch).length)
        return fail(id, "empty", "Nothing to change.");
    const nextTag = patch.tag !== undefined ? patch.tag : row.tag;
    if (tick && (data.at !== undefined || data.tag !== undefined))
        patch.id = nextTag
            ? habitId(patch.at ?? row.at ?? nowS(), nextTag) : mutationUUID();
    patch.updatedAt = new Date(mutationTime());
    const [updated] = await db.update(schema.item).set(patch)
        .where(and(eq(schema.item.userId, userId), eq(schema.item.id, row.id), patch.id
        ? sql `NOT EXISTS (SELECT 1 FROM item AS occupied WHERE occupied.id = ${patch.id} AND occupied.id <> ${row.id})` : undefined)).returning();
    if (!updated)
        return fail(id, "conflict", "That habit is already recorded on that day, or this entry changed. Reload and try again.", 409);
    return ok(id, `Updated ${tool.name}.`, { entry: toEntry(updated), before: toEntry(row) });
}
async function noteDo(userId: string, id: string, tool: ClientTool, verb: Verb, data: Record<string, unknown>, rows: ItemRow[], by: string | null = null, keep = false): Promise<DoOutcome> {
    const db = await entityDb('tool', tool.id, userId);
    if (verb === "done")
        return fail(id, "verb", "A note is not something to tick.");
    if (verb === "start" || verb === "stop")
        return fail(id, "verb", "A note cannot be started or stopped.");
    const pages = rows.filter((r) => r.kind === "item");
    if (verb === "read") {
        return ok(id, pages.length ? `${pages.length} ${pages.length === 1 ? "page" : "pages"} in ${tool.name}.` : `${tool.name} is empty.`, { tool: pub(tool), ...readPage("pages", pages.map(toPage), data) });
    }
    if (verb === "add") {
        const raw = Array.isArray(data.items) ? data.items
            : Array.isArray(data.pages) ? data.pages
                : data.text !== undefined ? [data] : [];
        const now = new Date(mutationTime());
        const base = now.getTime() / 1000;
        const made: ItemRow[] = [];
        for (const one of raw) {
            const p = typeof one === "string" ? { text: one } : rec(one);
            const audio = cleanNoteAudio(p.audio, NOTE_AUDIO_MAX_MS);
            const text = cleanPage(p.text) ?? (audio ? "" : null);
            if (text === null)
                continue;
            const colour = cleanShort(p.colour, 16);
            const meta: Meta = {};
            if (colour)
                meta.colour = colour;
            if (p.pinned === true)
                meta.pinned = true;
            if (audio)
                meta.audio = audio;
            if (by)
                meta.by = by;
            made.push({
                id: mutationUUID(), userId, toolId: tool.id, parentId: null, kind: "item",
                position: base + made.length / 1000, text, doneAt: null, at: null, value: null, unit: null,
                tag: null, meta: Object.keys(meta).length ? JSON.stringify(meta) : null, createdAt: now, updatedAt: now,
            });
        }
        if (!made.length)
            return fail(id, "text", `What should I write in ${tool.name}?`);
        const affirmation = tool.preset === "local_4e904c2bdd61" || tool.options.basedOn === "local_4e904c2bdd61";
        const clipLimit = () => fail(id, "clip_limit", `This app holds ${SPEECH.maxClipsPerWidget} affirmations. Remove one to add another.`, 409);
        if (affirmation && pages.length + made.length > SPEECH.maxClipsPerWidget)
            return clipLimit();
        if (pages.length + made.length > ITEMS_MAX)
            return fail(id, "limit", `${tool.name} is full.`, 409);
        const saved = await insertCardItems(db, made, by ?? userId, data, { pages: made.map(toPage) }, { pageLimit: affirmation ? SPEECH.maxClipsPerWidget : undefined });
        if (saved.changed)
            return fail(id, "request_changed", "This request belongs to different saved input.", 409);
        if (affirmation && saved.inserted !== made.length)
            return clipLimit();
        return ok(id, `Added ${made.length === 1 ? "a note" : `${made.length} notes`} to ${tool.name}.`, saved.data);
    }
    const target = match(pages, data.match, (r) => r.text);
    if ("choose" in target)
        return chooseRows(id, tool, target.choose, (r) => title(r.text));
    if (!target.row)
        return fail(id, "no_match", `Nothing in ${tool.name} matches that.`, 404);
    const row = target.row;
    if (verb === "remove") {
        await db.delete(schema.item).where(and(eq(schema.item.userId, userId), inArray(schema.item.id, [row.id])));
        return ok(id, `Removed ${quote(title(row.text))} from ${tool.name}.`, { ids: [row.id], page: toPage(row) });
    }
    if (verb === "update" && (data.before !== undefined || data.after !== undefined)) {
        if (data.before !== undefined && data.after !== undefined)
            return fail(id, "order", "Choose one neighboring note to move before or after.");
        if (["text", "append", "colour", "pinned", "audio"].some((key) => data[key] !== undefined))
            return fail(id, "order", "Move a note on its own, without changing it.");
        const side = data.before !== undefined ? "before" : "after";
        const anchorId = data[side];
        if (typeof anchorId !== "string" || !anchorId)
            return fail(id, "order", "Choose a neighboring note.");
        if (anchorId === row.id)
            return fail(id, "order", "Choose another note to move this one next to.");
        const anchor = pages.find((p) => p.id === anchorId);
        if (!anchor)
            return fail(id, "no_match", `That note is not in ${tool.name}.`, 404);
        const isPinned = (r: ItemRow) => metaOf(r).pinned === true;
        const pinned = isPinned(row);
        if (isPinned(anchor) !== pinned)
            return fail(id, "pinned", "Pinned notes and other notes keep their own order. Pin or unpin it first.", 409);
        const group = pages.filter((p) => p.id !== row.id && isPinned(p) === pinned)
            .sort((a, b) => b.position - a.position || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
        const slot = group.findIndex((p) => p.id === anchor.id) + (side === "after" ? 1 : 0);
        const above = group[slot - 1], below = group[slot];
        const hi = above?.position ?? mutationTime() / 1000;
        const lo = below?.position ?? hi - 2;
        const at = (lo + hi) / 2;
        const conflict = () => fail(id, "conflict", "The notes' order changed elsewhere. Refresh before moving it.", 409);
        const flag = pinned ? 1 : 0;
        const sourceScope = sql `source.user_id = ${userId} AND source.tool_id = ${tool.id} AND source.kind = 'item'
      AND (json_type(coalesce(source.meta, '{}'), '$.pinned') IS 'true') = ${flag}`;
        const inGroup = sql `(json_type(coalesce(${schema.item.meta}, '{}'), '$.pinned') IS 'true') = ${flag}`;
        const scope = and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.kind, "item"), inGroup);
        if (Number.isFinite(at) && lo < at && at < hi) {
            const unchanged = (n: ItemRow | undefined) => n
                ? sql `EXISTS (SELECT 1 FROM item AS source WHERE ${sourceScope} AND source.id = ${n.id} AND source.position = ${n.position})` : sql `1`;
            const lowBound = below ? sql `(source.position, source.id) >= (${below.position}, ${below.id})` : sql `1`;
            const highBound = above ? sql `(source.position, source.id) <= (${above.position}, ${above.id})` : sql `1`;
            const gap = sql `(SELECT count(*) FROM item AS source WHERE ${sourceScope} AND source.id != ${row.id} AND ${lowBound} AND ${highBound})`;
            const [moved] = await db.update(schema.item).set({ position: at }).where(and(scope, eq(schema.item.id, row.id), eq(schema.item.position, row.position), unchanged(above), unchanged(below), sql `${gap} = ${Number(!!above) + Number(!!below)}`)).returning();
            if (!moved)
                return conflict();
            return ok(id, `Moved ${quote(title(moved.text))}.`, { page: toPage(moved), before: toPage(row) });
        }
        const order = [...group];
        order.splice(slot, 0, row);
        if (order.length > ITEMS_MAX)
            return fail(id, "limit", "These notes are too many to repair their order safely.", 409);
        const snapshot = JSON.stringify(order.map((p) => ({ id: p.id, position: p.position })));
        const unchanged = sql `(SELECT count(*) FROM item AS source WHERE ${sourceScope}) = ${order.length}
      AND NOT EXISTS (SELECT 1 FROM json_each(${snapshot}) AS expected
        LEFT JOIN item AS source ON source.id = json_extract(expected.value, '$.id') AND ${sourceScope}
        WHERE source.id IS NULL OR source.position != json_extract(expected.value, '$.position'))`;
        const ids = JSON.stringify(order.map((p) => p.id));
        const rank = sql `CAST(${order.length - 1} - (SELECT key FROM json_each(${ids}) WHERE value = ${schema.item.id}) AS REAL) * 1024`;
        const updated = await db.update(schema.item).set({ position: rank }).where(and(scope, sql `${schema.item.id} IN (SELECT value FROM json_each(${ids}))`, unchanged, sql `(${schema.item.position} != ${rank} OR ${schema.item.id} = ${row.id})`)).returning();
        const moved = updated.find((p) => p.id === row.id);
        if (!moved)
            return conflict();
        return ok(id, `Moved ${quote(title(moved.text))}.`, { page: toPage(moved), before: toPage(row),
            positions: order.map((p, k) => ({ id: p.id, position: (order.length - 1 - k) * 1024 })) });
    }
    if (Object.prototype.hasOwnProperty.call(data, "baseMetadata")) {
        const value = data.baseMetadata;
        if (!value || typeof value !== "object" || Array.isArray(value))
            return fail(id, "metadata", "Send the saved pin and color before changing them.", 400);
        const base = value as Record<string, unknown>;
        if (Object.keys(base).length !== 2 || !Object.prototype.hasOwnProperty.call(base, "pinned") ||
            !Object.prototype.hasOwnProperty.call(base, "colour") || typeof base.pinned !== "boolean" ||
            !(base.colour === null || typeof base.colour === "string" && base.colour.length > 0 &&
                base.colour.length <= 16 && cleanShort(base.colour, 16) === base.colour))
            return fail(id, "metadata", "Send the saved pin and color before changing them.", 400);
        const saved = toPage(row);
        if (saved.pinned !== base.pinned || saved.colour !== base.colour)
            return fail(id, "conflict", "This note's pin or color changed elsewhere. Review the saved note before changing it.", 409);
    }
    const patch: Partial<ItemRow> = {};
    if (data.append !== undefined) {
        const add = cleanPage(data.append);
        if (add === null)
            return fail(id, "text", "Nothing to append.");
        patch.text = `${row.text}${row.text ? "\n" : ""}${add}`.slice(0, PAGE_MAX);
    }
    else if (data.text !== undefined) {
        const t = typeof data.text === "string" ? cleanPage(data.text) ?? "" : null;
        if (t === null)
            return fail(id, "text", "A note needs text.");
        if (keep && row.text && !t.includes(row.text))
            return keepRefusal(id, "Rewriting a note", " (append to it instead)");
        patch.text = t;
    }
    if (data.colour !== undefined || data.pinned !== undefined || data.audio !== undefined) {
        const meta = metaOf(row);
        if (data.colour !== undefined) {
            const c = cleanShort(data.colour, 16);
            if (c)
                meta.colour = c;
            else
                delete meta.colour;
        }
        if (data.pinned !== undefined) {
            if (data.pinned)
                meta.pinned = true;
            else
                delete meta.pinned;
        }
        if (data.audio !== undefined) {
            const a = cleanNoteAudio(data.audio, NOTE_AUDIO_MAX_MS);
            if (a)
                meta.audio = a;
            else
                delete meta.audio;
        }
        patch.meta = Object.keys(meta).length ? JSON.stringify(meta) : null;
    }
    if (!Object.keys(patch).length)
        return fail(id, "empty", "Nothing to change.");
    if (typeof data.baseText === "string" && data.baseText !== row.text) {
        return fail(id, "conflict", "This note changed elsewhere. Your draft has been kept; load the saved version before replacing it.", 409);
    }
    if (data.audio !== undefined && Object.prototype.hasOwnProperty.call(data, "baseAudio")) {
        const expected = data.baseAudio === null ? null : cleanNoteAudio(data.baseAudio, NOTE_AUDIO_MAX_MS);
        if (data.baseAudio !== null && !expected)
            return fail(id, "audio", "Send the saved recording before changing it.", 400);
        const current = cleanNoteAudio(metaOf(row).audio, NOTE_AUDIO_MAX_MS);
        if ((expected?.id ?? null) !== (current?.id ?? null) || (expected?.ms ?? null) !== (current?.ms ?? null))
            return fail(id, "conflict", "This recording changed elsewhere. Your recording has been kept; load the saved version before replacing it.", 409);
    }
    patch.updatedAt = new Date(mutationTime());
    const [updated] = await db.update(schema.item).set(patch)
        .where(and(eq(schema.item.userId, userId), eq(schema.item.id, row.id), ...(patch.text !== undefined ? [eq(schema.item.text, row.text)] : []), ...(patch.meta !== undefined ? [sql `coalesce(${schema.item.meta}, '') = ${row.meta ?? ""}`] : []))).returning();
    if (!updated)
        return fail(id, "conflict", "This note changed elsewhere. Your draft has been kept; try again after it refreshes.", 409);
    return ok(id, `Updated ${quote(title(updated.text))} in ${tool.name}.`, { page: toPage(updated), before: toPage(row) });
}
const TIMER_LOG: ToolOptions = { value: "minutes", view: "bars", modules: ["stats", "streaks"] };
function timerPages(sessions: ItemRow[], tz: number, range: unknown, timeZone?: unknown) {
    const days = RANGES[String(range)] ?? (range === "all" ? 0 : 30);
    const asMinutes = (r: ItemRow) => ({ ...toEntry(r), value: (r.value ?? 0) / 60, unit: "min", tag: null });
    const s = trackerSummary(sessions.map((r) => ({ id: r.id, at: r.at ?? Math.floor(r.createdAt.getTime() / 1000), value: (r.value ?? 0) / 60, tag: null })), TIMER_LOG, nowS(), tz, days, true, timeZone);
    const shown = sessions.filter((r) => (r.at ?? 0) >= s.from && (r.at ?? 0) <= nowS());
    const latest = s.latest ? sessions.find((r) => r.id === s.latest!.id) : null;
    return {
        unit: "min", sums: s.sums, change: s.change, total: s.total, count: s.count, today: s.today, goal: s.goal, progress: s.progress,
        left: s.left, start: s.start, reached: s.reached, window: s.window && Number.isFinite(s.window.to) ? s.window : null,
        streak: s.streak, best: s.best, stats: s.stats, tagStats: s.tagStats, tagSeries: s.tagSeries,
        latest: latest ? asMinutes(latest) : null, series: s.series, tags: s.tags,
        entries: shown.slice(-200).map(asMinutes), hours: s.hours, tagDaily: s.tagDaily,
        longest: shown.reduce((n, r) => Math.max(n, (r.value ?? 0) / 60), 0),
    };
}
async function timerDo(userId: string, id: string, tool: ClientTool, verb: Verb, data: Record<string, unknown>, rows: ItemRow[], by: string | null = null): Promise<DoOutcome> {
    const db = await entityDb('tool', tool.id, userId);
    const o = tool.options;
    const sessions = rows.filter((r) => r.kind === "entry");
    if (verb === "update")
        return fail(id, "verb", "Timer sessions can be added or removed, not edited.");
    if (verb === "done")
        return fail(id, "verb", "A timer is not something to tick — start or stop it.");
    const sameRun = (run: TimerRun) => and(run.id ? sql `json_extract(${schema.tool.options}, '$.run.id') = ${run.id}`
        : sql `json_extract(${schema.tool.options}, '$.run.at') = ${run.at} AND coalesce(json_extract(${schema.tool.options}, '$.run.until'), -1) = ${run.until ?? -1}`, sql `coalesce(json_extract(${schema.tool.options}, '$.run.revision'), 0) = ${run.revision ?? 0}`);
    const replyRun = (current: ClientTool, text: string) => {
        const run = current.options.run ?? null;
        const clockOptions = run && current.options.mode === "countdown" && run.until !== null
            ? { ...current.options, seconds: run.until - run.at } : current.options;
        const elapsed = run ? timerRunElapsed(run, nowS()) : 0;
        return ok(id, text, { tool: pub(current), run, elapsed, remaining: run ? timerRunRemaining(run, nowS()) : null, phase: run ? timerPhase(clockOptions, elapsed) : null });
    };
    const record = async (seconds: number, tag: string | null, at = nowS()) => {
        if (sessions.length + 1 > ENTRIES_MAX)
            return null;
        const now = new Date(mutationTime());
        const row: ItemRow = {
            id: mutationUUID(), userId, toolId: tool.id, parentId: null, kind: "entry",
            position: at, text: "", doneAt: null, at, value: Math.min(TIMER_MAX_SECONDS, Math.max(1, Math.round(seconds))),
            unit: "s", tag, meta: by ? JSON.stringify({ by }) : null, createdAt: now, updatedAt: now,
        };
        await db.insert(schema.item).values(row);
        return row;
    };
    if (verb === "read") {
        const tz = tzOf(data.tz);
        const today = dayStart(nowS(), tz);
        const todaySecs = sessions.filter((r) => (r.at ?? 0) >= today).reduce((n, r) => n + (r.value ?? 0), 0);
        const total = sessions.reduce((n, r) => n + (r.value ?? 0), 0);
        const paged = data.offset !== undefined || data.limit !== undefined;
        const rangeDays = RANGES[String(data.range)] ?? (data.range === "all" ? 0 : 30);
        const from = !rangeDays ? 0 : data.range === "today" ? today : today - (rangeDays - 1) * DAY;
        const history = paged ? sessions.filter(r => (r.at ?? Math.floor(r.createdAt.getTime() / 1000)) >= from) : sessions;
        const run = o.run ?? null;
        const elapsed = run ? timerRunElapsed(run, nowS()) : 0;
        const left = run ? timerRunRemaining(run, nowS()) : null;
        const clockOptions = run && o.mode === "countdown" && run.until !== null ? { ...o, seconds: run.until - run.at } : o;
        const at = timerPhase(clockOptions, elapsed);
        const text = run
            ? (timerIsPaused(run) ? `${tool.name} is paused — ${fmtSeconds(elapsed)} active time${left !== null ? `, ${fmtSeconds(at.left)} left in this phase` : ""}.`
                : left === null ? `${tool.name} is counting up, ${fmtSeconds(elapsed)} so far.`
                    : at.rounds > 1 ? `${tool.name}: ${fmtSeconds(at.left)} of ${at.phase === "work" ? "the work" : "the rest"}, round ${at.round} of ${at.rounds}.`
                        : `${tool.name} has ${fmtSeconds(at.left)} left.`)
            : sessions.length ? `${tool.name}: ${fmtSeconds(todaySecs)} today, ${sessions.length} ${sessions.length === 1 ? "session" : "sessions"} in all.`
                : `${tool.name} is ready — ${toolLine(tool)}.`;
        return ok(id, text, {
            tool: pub(tool), run, elapsed, remaining: left, phase: run ? at : null,
            today: todaySecs, total, count: sessions.length,
            time_words: { today: fmtSeconds(todaySecs), total: fmtSeconds(total) },
            note: "today, total and each session's value are seconds: say a length as time_words writes it (5m 18s, 25 min, 1h 30m), never in seconds.",
            ...readPage("sessions", history.map(toEntry), data, 100),
            ...(data.insights === true ? { pages: timerPages(sessions, tz, data.range, data.timeZone) } : {}),
        });
    }
    if (verb === "start") {
        const asked = cleanValue(data.seconds ?? data.value);
        if (asked === "invalid")
            return fail(id, "seconds", "That is not a length I can use.");
        const [row] = await db.select().from(schema.tool).where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id)));
        if (!row)
            return fail(id, "not_found", "That tool does not exist.", 404);
        const current = toClientTool(row);
        if (current.options.run)
            return fail(id, "running", "This timer is already running. Refresh to see its current session.", 409);
        const freshOptions = current.options;
        const mode = freshOptions.mode ?? "countdown";
        const whole = timerLength({ ...freshOptions, seconds: asked !== null && asked > 0 ? Math.round(asked) : freshOptions.seconds });
        const at = nowS();
        const run: TimerRun = { id: mutationUUID(), at, until: whole === null ? null : at + Math.min(TIMER_MAX_SECONDS, whole), revision: 0, pausedAt: null, pausedSeconds: 0 };
        const options = data.configureSeconds === true && typeof asked === "number" && asked > 0
            ? sql `json_set(${schema.tool.options}, '$.seconds', ${Math.round(asked)}, '$.run', json(${JSON.stringify(run)}))`
            : sql `json_set(${schema.tool.options}, '$.run', json(${JSON.stringify(run)}))`;
        const [started] = await db.update(schema.tool)
            .set({ options, updatedAt: new Date(mutationTime()) })
            .where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id), eq(schema.tool.options, row.options), sql `json_extract(${schema.tool.options}, '$.run') IS NULL`)).returning();
        if (!started)
            return fail(id, "changed", "This timer changed. Refresh before starting a session.", 409);
        const next = toClientTool(started);
        const first = timerPhase(mode === "countdown" && run.until !== null ? { ...next.options, seconds: run.until - run.at } : next.options, 0);
        const said = mode === "stopwatch" ? `Started ${tool.name}.`
            : first.rounds > 1 ? `${tool.name} started — ${fmtSeconds(first.left)} of work, ${first.rounds} rounds.`
                : `${tool.name} started — ${fmtSeconds(first.left)}.`;
        return ok(id, said, { tool: next, run: next.options.run ?? null, phase: first });
    }
    if (verb === "pause" || verb === "resume") {
        const run = o.run ?? null;
        if (!run)
            return fail(id, "idle", `${tool.name} has no active session.`, 409);
        if (typeof data.runId !== "string" || data.runId !== timerRunId(run))
            return fail(id, "changed", "This timer session changed. Refresh before continuing.", 409);
        if (typeof data.revision !== "number" || !Number.isSafeInteger(data.revision) || data.revision < 0 || data.revision > TIMER_RUN_REVISION_MAX)
            return fail(id, "revision", "Send the timer revision from its latest read.");
        const revision = run.revision ?? 0;
        const paused = verb === "pause";
        const alreadyApplied = (current: TimerRun) => timerRunId(current) === data.runId
            && timerIsPaused(current) === paused
            && ((current.revision ?? 0) === data.revision || (current.revision ?? 0) === Number(data.revision) + 1);
        if (alreadyApplied(run))
            return replyRun(tool, `${tool.name} is already ${paused ? "paused" : "running"}.`);
        if (revision !== data.revision)
            return fail(id, "changed", "The timer changed in another window. Refresh before continuing.", 409);
        if (revision >= TIMER_RUN_REVISION_MAX)
            return fail(id, "revision", "Finish this session before starting a new one.", 409);
        const now = nowS(), deadline = timerRunDeadline(run);
        if (paused && deadline !== null && now >= deadline)
            return fail(id, "finished", "This timer has finished. Stop it to record the session.", 409);
        const pausedSeconds = (run.pausedSeconds ?? 0) + (paused ? 0 : Math.max(0, now - (run.pausedAt ?? now)));
        if (!Number.isSafeInteger(pausedSeconds) || !Number.isSafeInteger((run.until ?? run.at) + pausedSeconds))
            return fail(id, "clock", "This timer's clock is outside the supported range.", 409);
        const nextRun: TimerRun = { ...run, revision: revision + 1, pausedAt: paused ? now : null, pausedSeconds };
        const [updated] = await db.update(schema.tool)
            .set({ options: sql `json_set(${schema.tool.options}, '$.run', json(${JSON.stringify(nextRun)}))`, updatedAt: new Date(mutationTime()) })
            .where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id), sameRun(run))).returning();
        if (updated)
            return replyRun(toClientTool(updated), `${paused ? "Paused" : "Resumed"} ${tool.name}.`);
        const [latest] = await db.select().from(schema.tool).where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id)));
        if (latest) {
            const current = toClientTool(latest);
            if (current.options.run && alreadyApplied(current.options.run))
                return replyRun(current, `${tool.name} is already ${paused ? "paused" : "running"}.`);
        }
        return fail(id, "changed", "The timer changed in another window. Refresh before continuing.", 409);
    }
    if (verb === "stop") {
        const run = o.run ?? null;
        if (!run) {
            const done = typeof data.runId === "string" ? sessions.find((row) => row.id === `timer:${tool.id}:${data.runId}`) : null;
            if (done)
                return ok(id, "This session has already been recorded.", { run: null, entry: toEntry(done) });
            return fail(id, "idle", `${tool.name} is not running.`, 409);
        }
        if (data.runId !== undefined && data.runId !== timerRunId(run)) {
            return fail(id, "changed", "A new timer session has started. Refresh to see it.", 409);
        }
        const revision = run.revision ?? 0;
        if (data.revision !== undefined && (typeof data.revision !== "number" || !Number.isSafeInteger(data.revision) || data.revision < 0 || data.revision > TIMER_RUN_REVISION_MAX))
            return fail(id, "revision", "Send the timer revision from its latest read.");
        if ((revision > 0 && (data.revision === undefined || data.runId === undefined)) || (data.revision !== undefined && data.revision !== revision))
            return fail(id, "changed", "The timer was paused or resumed elsewhere. Refresh before stopping it.", 409);
        if (sessions.length >= ENTRIES_MAX)
            return fail(id, "limit", "Timer history is full. Remove a session before stopping this timer.", 409);
        const finishedAt = Math.min(timerRunDeadline(run) ?? nowS(), nowS());
        const elapsed = Math.min(TIMER_MAX_SECONDS, Math.max(1, timerRunElapsed(run, nowS())));
        const entryId = `timer:${tool.id}:${timerRunId(run)}`;
        const made: ItemRow = {
            id: entryId, userId, toolId: tool.id, parentId: null, kind: "entry", position: finishedAt,
            text: "", doneAt: null, at: finishedAt, value: elapsed, unit: "s", tag: o.mode ?? null,
            meta: by ? JSON.stringify({ by }) : null, createdAt: new Date(mutationTime()), updatedAt: new Date(mutationTime()),
        };
        const timestamp = Math.floor(made.createdAt.getTime() / 1000);
        const [inserted, cleared] = await db.batch([
            db.insert(schema.item).select(sql `SELECT ${made.id}, ${userId}, ${tool.id}, NULL, 'entry', ${finishedAt}, '', NULL,
        ${finishedAt}, ${elapsed}, 's', ${made.tag}, ${made.meta}, ${timestamp}, ${timestamp}
        WHERE EXISTS (SELECT 1 FROM tool WHERE id = ${tool.id} AND user_id = ${userId} AND ${sameRun(run)})
        AND (SELECT count(*) FROM item WHERE tool_id = ${tool.id} AND kind = 'entry') < ${ENTRIES_MAX}`).onConflictDoNothing().returning(),
            db.update(schema.tool).set({ options: sql `json_set(${schema.tool.options}, '$.run', null)`, updatedAt: new Date(mutationTime()) })
                .where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id), sameRun(run), sql `EXISTS (SELECT 1 FROM item WHERE id = ${entryId} AND tool_id = ${tool.id})`)).returning()
        ]);
        if (!cleared.length) {
            const [recorded] = await db.select().from(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.id, entryId)));
            if (recorded)
                return ok(id, "This session has already been recorded.", { run: null, entry: toEntry(recorded) });
            return fail(id, "changed", "The timer or its history changed. Refresh before stopping it.", 409);
        }
        return ok(id, `Stopped ${tool.name} — ${fmtSeconds(elapsed)} recorded.`, { run: null, entry: toEntry(inserted[0] ?? made) });
    }
    if (verb === "add") {
        const secs = cleanValue(data.seconds ?? data.value);
        if (secs === "invalid" || secs === null || secs <= 0)
            return fail(id, "seconds", "How long was the session?");
        const at = cleanDue(data.at);
        if (at === "invalid")
            return fail(id, "at", "That time is not one I can use.");
        const made = await record(secs, cleanShort(data.tag, TAG_MAX) ?? o.mode ?? null, typeof at === "number" ? at : nowS());
        if (!made)
            return fail(id, "limit", `${tool.name} is full.`, 409);
        return ok(id, `Recorded ${fmtSeconds(secs)} in ${tool.name}.`, { entry: toEntry(made) });
    }
    const target = matchEntry(sessions, data.match);
    if ("choose" in target)
        return chooseRows(id, tool, target.choose, (r) => fmtSeconds(r.value ?? 0));
    if (!target.row)
        return fail(id, "no_match", `Nothing in ${tool.name} matches that.`, 404);
    await db.delete(schema.item).where(and(eq(schema.item.userId, userId), inArray(schema.item.id, [target.row.id])));
    return ok(id, `Removed a ${fmtSeconds(target.row.value ?? 0)} session from ${tool.name}.`, { ids: [target.row.id], entry: toEntry(target.row) });
}
function docDo(id: string, tool: ClientTool, verb: Verb): DoOutcome {
    const what = KIND_LABEL[tool.kind].toLowerCase();
    if (verb === "read")
        return ok(id, `${tool.name} is a saved ${what}.`, { tool: pub(tool) });
    return fail(id, "verb", `A ${what} is changed in its own panel.`);
}
async function embedDo(userId: string, id: string, tool: ClientTool, verb: Verb, data: Record<string, unknown>): Promise<DoOutcome> {
    if (verb === "read") {
        const src = tool.options.src ?? [];
        return ok(id, src.length ? `${tool.name}: ${src.length} ${src.length === 1 ? "source" : "sources"}.` : `${tool.name} has nothing in it yet.`, { tool: pub(tool), src });
    }
    if (!await hasPlan(userId) && tool.options.media !== "url")
        return fail(id, "plan_required", PLAN_REQUIRED, 402);
    if (verb !== "add" && verb !== "remove" && verb !== "update")
        return fail(id, "verb", "An embed only takes read, add, remove and update.");
    const raw = Array.isArray(data.src) ? data.src : (data.src ?? data.url) !== undefined ? [data.src ?? data.url] : [];
    const urls = raw.map(cleanUrl);
    if (verb !== "remove" && (urls.some((url) => !url) || (verb === "add" && !urls.length)))
        return fail(id, "src", "Use a complete http or https address for every source.");
    const db = await entityDb('tool', tool.id, userId);
    for (let attempt = 0; attempt < 4; attempt++) {
        const [row] = await db.select().from(schema.tool).where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id))).limit(1);
        if (!row)
            return fail(id, "not_found", "That media tool no longer exists.", 404);
        const current = toClientTool(row), src = current.options.src ?? [];
        let next: string[];
        if (verb === "remove") {
            const want = typeof data.match === "string" ? data.match.trim() : "";
            const chosen = src.includes(want) ? want : want ? src.find((value) => value.includes(want)) : src.at(-1);
            if (!chosen)
                return fail(id, "no_match", `Nothing in ${tool.name} matches that.`, 404);
            next = src.filter((value) => value !== chosen);
        }
        else
            next = [...new Set([...(verb === "add" ? src : []), ...urls as string[]])];
        if (next.length > EMBED_MAX)
            return fail(id, "limit", `Keep up to ${EMBED_MAX} sources in one media tool.`, 409);
        const [updated] = await db.update(schema.tool)
            .set({ options: JSON.stringify(cleanOptions(tool.kind, { ...current.options, src: next })), updatedAt: new Date(mutationTime()) })
            .where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id), eq(schema.tool.options, row.options))).returning();
        if (updated)
            return ok(id, verb === "remove" ? "Removed the source." : "Saved the sources.", { tool: toClientTool(updated), src: next });
    }
    return fail(id, "conflict", "The sources changed in another window. Try again.", 409);
}
const WEEKLY_RECORDS_MAX = Math.max(50, WORKOUT_ROWS_MAX - 100);
const WEEKLY_BATCH = 32;
const WORKOUT_COLOURS = new Set(["blue", "green", "orange", "red", "purple", "pink", "teal", "yellow"]);
const colourIn = (v: unknown) => (typeof v === "string" && WORKOUT_COLOURS.has(v) ? v : null);
const OPTIONAL_SETTINGS = ["weight", "link", "setRows"] as const;
const needOf = (s: {
    sets: number;
    setRows: SetRow[] | null;
}) => s.setRows?.length || s.sets;
const weekdayOf = (t: number, tz: number) => ((new Date((t - tz) * 1000).getUTCDay() + 6) % 7) + 1;
const cleanDays = (v: unknown): number[] => Array.isArray(v) ? [...new Set(v.map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort((a, b) => a - b) : [];
const byPos = (a: ItemRow, b: ItemRow) => a.position - b.position || a.id.localeCompare(b.id);
async function weeklyDo(userId: string, id: string, tool: ClientTool, verb: Verb, data: Record<string, unknown>, rows: ItemRow[], by: string | null = null): Promise<DoOutcome> {
    const db = await entityDb('tool', tool.id, userId);
    const unit = tool.options.unit === "lb" ? "lb" : "kg";
    const workouts = rows.filter((r) => r.kind === "item" && r.parentId === null).sort(byPos);
    const exOf = (w: ItemRow) => rows.filter((r) => r.kind === "item" && r.parentId === w.id).sort(byPos);
    const exercisesAll = rows.filter((r) => r.kind === "item" && r.parentId !== null);
    const records = rows.filter((r) => r.kind === "entry" && metaOf(r).rec === 1).sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
    const tz = tzOf(data.tz);
    const now = nowS();
    const num2 = (v: unknown) => { const n = cleanValue(v); return n === "invalid" || n === null ? null : n; };
    const clampInt = (v: unknown, lo: number, hi: number, d: number) => { const n = num2(v); return n === null ? d : Math.min(hi, Math.max(lo, Math.round(n))); };
    const settingsOf = (m: Meta) => {
        const timed = m.timed === true;
        return {
            sets: typeof m.sets === "number" ? m.sets : 3, reps: typeof m.reps === "number" ? m.reps : 10,
            weight: typeof m.weight === "number" && m.weight > 0 ? m.weight : null,
            rest: typeof m.rest === "number" ? m.rest : 60, timed,
            duration: typeof m.duration === "number" ? m.duration : 300,
            setRows: !timed && Array.isArray(m.setRows) && m.setRows.length ? m.setRows : null,
            link: m.link === true,
        };
    };
    const exerciseOut = (r: ItemRow) => { const m = metaOf(r); return { id: r.id, name: r.text, ...settingsOf(m), ticks: m.ticks ?? {}, log: m.log ?? {} }; };
    const workoutOut = (w: ItemRow, kids = exOf(w)) => {
        const m = metaOf(w);
        return { id: w.id, name: w.text, days: cleanDays(m.days), minutes: typeof m.minutes === "number" ? m.minutes : null, colour: colourIn(m.colour), exercises: kids.map(exerciseOut) };
    };
    const recordOut = (r: ItemRow) => {
        const m = metaOf(r);
        return { id: r.id, at: r.at ?? 0, workoutId: m.wid ?? null, workout: m.wn ?? "", exerciseId: m.eid ?? null, exercise: r.text,
            sets: m.sets ?? 0, reps: m.reps ?? 0, weight: m.weight ?? null, unit: r.unit ?? unit, timed: m.timed === true,
            duration: m.duration ?? null, rest: m.rest ?? null, day: m.wd ?? null, seconds: m.secs ?? null, setSeconds: m.ss ?? [],
            setRows: Array.isArray(m.sr) ? m.sr : null };
    };
    const settingsIn = (e: Record<string, unknown>, was: Meta = {}): Meta => {
        const cur = settingsOf(was);
        const timed = typeof e.timed === "boolean" ? e.timed : cur.timed;
        const out: Meta = {
            sets: clampInt(e.sets, 1, 30, cur.sets), reps: clampInt(e.reps, 1, 200, cur.reps),
            rest: e.rest === null ? 0 : clampInt(e.rest, 0, 600, cur.rest), timed,
            duration: clampInt(e.duration, 5, 7200, cur.duration),
        };
        const w = e.weight === undefined ? cur.weight : num2(e.weight);
        if (w !== null && w > 0 && w <= 5000)
            out.weight = Math.round(w * 100) / 100;
        if (typeof e.link === "boolean" ? e.link : cur.link)
            out.link = true;
        const plain = e.sets !== undefined || e.reps !== undefined || e.weight !== undefined;
        const raw = timed ? null : e.setRows !== undefined ? e.setRows : plain ? null : cur.setRows;
        if (Array.isArray(raw) && raw.length) {
            const rows: SetRow[] = raw.slice(0, 30).map((x) => {
                const o = rec(x), reps = clampInt(o.reps, 1, 200, cur.reps), wt = num2(o.weight);
                return { reps, ...(wt !== null && wt > 0 && wt <= 5000 ? { weight: Math.round(wt * 100) / 100 } : {}), ...(o.warm === true ? { warm: true as const } : {}) };
            });
            const work = rows.filter((r) => !r.warm);
            if (work.length) {
                out.sets = work.length;
                out.reps = work[0].reps;
                if (work[0].weight)
                    out.weight = work[0].weight;
                else
                    delete out.weight;
                const same = rows.every((r) => !r.warm && r.reps === rows[0].reps && r.weight === rows[0].weight);
                if (!same)
                    out.setRows = rows;
            }
        }
        return out;
    };
    const mergeSettings = (was: Meta, settings: Meta): Meta => {
        const m: Meta = { ...was, ...settings };
        for (const k of OPTIONAL_SETTINGS)
            if (!(k in settings))
                delete m[k];
        const need = needOf(settingsOf(m));
        if (m.ticks)
            m.ticks = Object.fromEntries(Object.entries(m.ticks).map(([d, n]) => [d, Math.min(n, need)]));
        return m;
    };
    const mk = (over: Partial<ItemRow>, i = 0): ItemRow => {
        const at = new Date(mutationTime());
        return { id: mutationUUID(), userId, toolId: tool.id, parentId: null, kind: "item", position: at.getTime() / 1000 + i / 1000,
            text: "", doneAt: null, at: null, value: null, unit: null, tag: null, createdAt: at, updatedAt: at, meta: null, ...over };
    };
    const withBy = (m: Meta): string => JSON.stringify(by ? { ...m, by } : m);
    const saveMeta = async (r: ItemRow, m: Meta, extra: Partial<ItemRow> = {}) => {
        await db.update(schema.item).set({ meta: JSON.stringify(m), updatedAt: new Date(mutationTime()), ...extra })
            .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.id, r.id)));
    };
    const updateOf = (rid: string, set: Partial<ItemRow>) => db.update(schema.item).set(set)
        .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.id, rid)));
    const runBatched = async (qs: ReturnType<typeof updateOf>[]) => {
        for (let k = 0; k < qs.length; k += WEEKLY_BATCH) {
            const c = qs.slice(k, k + WEEKLY_BATCH);
            await db.batch(c as [
                typeof c[number],
                ...typeof c
            ]);
        }
    };
    const makeRoom = async (n: number, { record = false, freed = 0 } = {}): Promise<boolean> => {
        const spare = WORKOUT_ROWS_MAX - (rows.length - freed);
        const cut = records.slice(0, Math.min(records.length, Math.max(0, n - spare, record ? records.length + n - WEEKLY_RECORDS_MAX : 0)));
        if (cut.length)
            await db.delete(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), inArray(schema.item.id, cut.map((x) => x.id))));
        return spare + cut.length >= n;
    };
    const findWorkout = (v: unknown) => match(workouts, v, (r) => r.text);
    const findExercise = (v: unknown) => match(exercisesAll, v, (r) => r.text);
    const findAny = (v: unknown) => { const w = findWorkout(v); return "choose" in w || w.row ? w : findExercise(v); };
    const dayIn = (v: unknown) => { const d = Number(v); return Number.isInteger(d) && d >= 1 && d <= 7 ? d : null; };
    const itemCount = rows.filter((r) => r.kind === "item").length;
    if (verb === "start" || verb === "stop")
        return fail(id, "verb", "Tick an exercise's sets instead — a weekly planner has no sessions to start.");
    if (verb === "read") {
        const list = workouts.map((w) => workoutOut(w));
        const today = weekdayOf(now, tz);
        const onToday = list.filter((w) => w.days.includes(today));
        const text = !list.length ? `${tool.name} has no workouts yet.`
            : `${tool.name}: ${list.length} ${list.length === 1 ? "workout" : "workouts"}. Today: ${onToday.length ? onToday.map((w) => quote(w.name)).join(", ") : "rest day"}.`;
        return ok(id, text, { tool: pub(tool), unit, layout: "weekly", workouts: list, history: records.map(recordOut), now, today });
    }
    if (verb === "add") {
        const raw = data.workout !== undefined ? [data.workout] : Array.isArray(data.items) ? data.items : data.text !== undefined || data.name !== undefined ? [data] : [];
        if (!raw.length)
            return fail(id, "text", `What should I add to ${tool.name}?`);
        const under = data.under ?? data.workoutId;
        if (under !== undefined && under !== null && under !== "") {
            const w = findWorkout(under);
            if ("choose" in w)
                return chooseRows(id, tool, w.choose, (r) => r.text);
            if (!w.row)
                return fail(id, "no_match", `No workout in ${tool.name} matches that.`, 404);
            const last = exOf(w.row).at(-1)?.position ?? 0;
            const made = raw.map((one, i) => {
                const e = typeof one === "string" ? { name: one } : rec(one);
                const text = cleanText(e.name ?? e.text);
                return text ? mk({ parentId: w.row!.id, text, position: last + 1 + i, meta: withBy(settingsIn(e)) }) : null;
            }).filter((r): r is ItemRow => !!r);
            if (!made.length)
                return fail(id, "text", "What is the exercise called?");
            if (itemCount + made.length > WORKOUT_ROWS_MAX || !(await makeRoom(made.length)))
                return fail(id, "limit", `${tool.name} is full.`, 409);
            await insertItems(db, made);
            return ok(id, `Added ${made.length <= 3 ? made.map((r) => quote(r.text)).join(", ") : `${made.length} exercises`} to ${quote(w.row.text)}.`, { items: made.map((r) => ({ id: r.id, text: r.text })), workout: workoutOut(w.row, [...exOf(w.row), ...made]) });
        }
        const last = workouts.at(-1)?.position ?? 0;
        const made: ItemRow[] = [], out: ReturnType<typeof workoutOut>[] = [];
        raw.forEach((one, i) => {
            const w = typeof one === "string" ? { name: one } : rec(one);
            const text = cleanText(w.name ?? w.text);
            if (!text)
                return;
            const minutes = num2(w.minutes);
            const colour = colourIn(w.colour);
            const row = mk({ text, position: last + 1 + i, meta: withBy({ days: cleanDays(w.days), ...(minutes !== null && minutes > 0 ? { minutes: Math.min(600, Math.round(minutes)) } : {}), ...(colour ? { colour } : {}) }) });
            const kids = (Array.isArray(w.exercises) ? w.exercises : []).map((x, k) => {
                const e = typeof x === "string" ? { name: x } : rec(x);
                const name = cleanText(e.name ?? e.text);
                return name ? mk({ parentId: row.id, text: name, position: k, meta: withBy(settingsIn(e)) }, k) : null;
            }).filter((r): r is ItemRow => !!r);
            made.push(row, ...kids);
            out.push(workoutOut(row, kids));
        });
        if (!out.length)
            return fail(id, "text", "What is the workout called?");
        if (itemCount + made.length > WORKOUT_ROWS_MAX || !(await makeRoom(made.length)))
            return fail(id, "limit", `${tool.name} is full.`, 409);
        await insertItems(db, made);
        return ok(id, `Added ${out.length === 1 ? quote(out[0].name) : `${out.length} workouts`} to ${tool.name}.`, { items: out.map((w) => ({ id: w.id, text: w.name })), workout: out[0], workouts: out });
    }
    if (verb === "update" && Array.isArray(data.order)) {
        const ids = data.order.filter((v): v is string => typeof v === "string");
        if (ids.length !== workouts.length || new Set(ids).size !== ids.length || ids.some((v) => !workouts.find((w) => w.id === v)))
            return fail(id, "conflict", "The workouts changed elsewhere. Refresh before moving one.", 409);
        await runBatched(ids.flatMap((wid, i) => (workouts.find((w) => w.id === wid)?.position === i + 1 ? [] : [updateOf(wid, { position: i + 1 })])));
        return ok(id, `Reordered ${tool.name}.`, { order: ids });
    }
    if (verb === "update" && data.reset !== undefined) {
        if (data.reset === "week" && data.weekStart !== undefined && data.match === undefined) {
            const to = data.weekStart, stored = typeof tool.options.weekStart === "string" ? tool.options.weekStart : "";
            if (!isIsoDay(to))
                return fail(id, "week", "That is not a week start.");
            const ceiling = new Date((now + 8 * 86400) * 1000).toISOString().slice(0, 10);
            if ((to as string) <= stored || (to as string) > ceiling)
                return ok(id, `${tool.name} is already on this week.`, { rolled: false });
            if (stored)
                for (const r of exercisesAll) {
                    const m = metaOf(r);
                    if (!m.ticks && !m.log)
                        continue;
                    const next: Meta = { ...m };
                    delete next.ticks;
                    delete next.log;
                    await saveMeta(r, next);
                }
            const moved = await updateTool(userId, tool.id, { options: { ...tool.options, weekStart: to } });
            return ok(id, stored ? `Started a new week in ${tool.name}.` : `${tool.name} starts its week.`, { rolled: !!stored, tool: moved ? pub(moved) : pub(tool) });
        }
        const week = data.reset === "week", day = week ? null : dayIn(data.reset);
        if (!week && day === null)
            return fail(id, "day", "Which day? 1 is Monday, 7 is Sunday.");
        const wm = data.match !== undefined ? findWorkout(data.match) : null;
        const workoutHit = wm && !("choose" in wm) ? wm.row : null;
        const one = data.match !== undefined && !workoutHit ? findExercise(data.match) : null;
        if (one && "choose" in one)
            return chooseRows(id, tool, one.choose, (r) => r.text);
        if (one && !one.row)
            return fail(id, "no_match", "That exercise does not exist.", 404);
        const targets = workoutHit ? exOf(workoutHit) : one?.row ? [one.row] : exercisesAll;
        for (const r of targets) {
            const m = metaOf(r);
            if (week ? !m.ticks && !m.log : !m.ticks?.[String(day)] && !m.log?.[String(day)])
                continue;
            const next: Meta = { ...m };
            if (week) {
                delete next.ticks;
                delete next.log;
            }
            else {
                const ticks = { ...(m.ticks ?? {}) }, log = { ...(m.log ?? {}) };
                delete ticks[String(day)];
                delete log[String(day)];
                if (Object.keys(ticks).length)
                    next.ticks = ticks;
                else
                    delete next.ticks;
                if (Object.keys(log).length)
                    next.log = log;
                else
                    delete next.log;
            }
            await saveMeta(r, next);
        }
        let removed: string | null = null;
        const since = num2(data.since);
        if (one?.row && since !== null) {
            const latest = [...records].reverse().find((r) => metaOf(r).eid === one.row!.id && (r.at ?? 0) >= since);
            if (latest) {
                await db.delete(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.id, latest.id)));
                removed = latest.id;
            }
        }
        return ok(id, week ? `Reset this week in ${tool.name}.` : workoutHit ? `Reset ${quote(workoutHit.text)}.` : one?.row ? `Reset ${quote(one.row.text)}.` : "Reset the day.", { removed });
    }
    if (verb === "update" || verb === "done") {
        const target = data.match !== undefined ? findAny(data.match) : { row: null };
        if ("choose" in target)
            return chooseRows(id, tool, target.choose, (r) => r.text);
        if (!target.row)
            return fail(id, "no_match", `Nothing in ${tool.name} matches that.`, 404);
        const row = target.row;
        if (row.parentId === null) {
            if (verb === "done")
                return fail(id, "verb", "Tick an exercise, not a whole workout.");
            const m = metaOf(row);
            if (data.baseDays !== undefined) {
                const base = data.baseDays;
                if (!Array.isArray(base) || base.some(d => typeof d !== "number" || !Number.isInteger(d) || d < 1 || d > 7)
                    || new Set(base).size !== base.length)
                    return fail(id, "days", "Send the complete original weekday set (unique integers 1–7).");
                if (JSON.stringify([...base].sort((a, b) => a - b)) !== JSON.stringify(cleanDays(m.days)))
                    return fail(id, "conflict", "This workout's days changed elsewhere. Refresh before saving.", 409);
            }
            if (data.exercises !== undefined && !Array.isArray(data.exercises))
                return fail(id, "exercises", "Send the complete exercise list.");
            const next: Meta = { ...m };
            if (data.days !== undefined)
                next.days = cleanDays(data.days);
            if (data.minutes !== undefined) {
                const n = num2(data.minutes);
                if (n !== null && n > 0)
                    next.minutes = Math.min(600, Math.round(n));
                else
                    delete next.minutes;
            }
            if (data.colour !== undefined) {
                const c = colourIn(data.colour);
                if (c)
                    next.colour = c;
                else
                    delete next.colour;
            }
            const name = data.name !== undefined ? cleanText(data.name) : row.text;
            if (!name)
                return fail(id, "text", "A workout needs a name.");
            const kids = exOf(row), made: ItemRow[] = [];
            const changed: {
                id: string;
                text: string;
                meta: string;
                position: number;
            }[] = [];
            let dropped: ItemRow[] = [];
            if (Array.isArray(data.exercises)) {
                if (data.exercises.length > WORKOUT_ROWS_MAX)
                    return fail(id, "limit", `A workout holds at most ${WORKOUT_ROWS_MAX} exercises.`, 413);
                const seen = new Set<string>();
                const want = data.exercises.map((x) => rec(x)).filter((e) => typeof e.id !== "string" || (!seen.has(e.id) && !!seen.add(e.id)));
                const keep = new Set(want.map((e) => e.id).filter((v): v is string => typeof v === "string"));
                dropped = kids.filter((k) => !keep.has(k.id));
                for (const [i, e] of want.entries()) {
                    const was = typeof e.id === "string" ? kids.find((k) => k.id === e.id) : undefined;
                    if (was) {
                        const wm = metaOf(was), merged = JSON.stringify(mergeSettings(wm, settingsIn(e, wm)));
                        const text = e.name !== undefined ? cleanText(e.name) || was.text : was.text;
                        if (merged !== JSON.stringify(wm) || text !== was.text || i !== was.position)
                            changed.push({ id: was.id, meta: merged, position: i, text });
                    }
                    else {
                        const text = cleanText(e.name ?? e.text);
                        if (text)
                            made.push(mk({ parentId: row.id, text, position: i, meta: withBy(settingsIn(e)) }, i));
                    }
                }
            }
            if (itemCount - dropped.length + made.length > WORKOUT_ROWS_MAX)
                return fail(id, "limit", `${tool.name} is full.`, 409);
            const pruneCount = Math.max(0, rows.length - dropped.length + made.length - WORKOUT_ROWS_MAX);
            if (pruneCount > records.length)
                return fail(id, "limit", `${tool.name} is full.`, 409);
            const removeIds = JSON.stringify([...dropped, ...records.slice(0, pruneCount)].map(r => r.id));
            const expected = JSON.stringify(kids.map(r => ({ id: r.id, text: r.text, meta: r.meta, position: r.position })));
            const token = mutationUUID(), nextMeta = JSON.stringify(next), updatedAt = new Date(mutationTime());
            const admitted = sql `EXISTS (SELECT 1 FROM item AS receipt WHERE receipt.id = ${row.id}
        AND receipt.user_id = ${userId} AND receipt.tool_id = ${tool.id}
        AND json_extract(receipt.meta, '$.__weeklySave') = ${token})`;
            const snapshotMatches = sql `
        (SELECT count(*) FROM item WHERE user_id = ${userId} AND tool_id = ${tool.id}) = ${rows.length}
        AND (SELECT count(*) FROM item WHERE user_id = ${userId} AND tool_id = ${tool.id}
          AND parent_id = ${row.id} AND kind = 'item') = ${kids.length}
        AND NOT EXISTS (SELECT 1 FROM json_each(${expected}) AS expected
          LEFT JOIN item AS current ON current.id = json_extract(expected.value, '$.id')
            AND current.user_id = ${userId} AND current.tool_id = ${tool.id} AND current.parent_id = ${row.id} AND current.kind = 'item'
          WHERE current.id IS NULL OR current.text IS NOT json_extract(expected.value, '$.text')
            OR current.meta IS NOT json_extract(expected.value, '$.meta')
            OR current.position IS NOT json_extract(expected.value, '$.position'))`;
            const changes = JSON.stringify(changed);
            const changedValue = (field: "text" | "meta" | "position") => sql `(SELECT json_extract(change.value, ${"$." + field})
        FROM json_each(${changes}) AS change WHERE json_extract(change.value, '$.id') = ${schema.item.id})`;
            const incoming = JSON.stringify(made.map(r => ({ ...r, createdAt: Math.floor(r.createdAt.getTime() / 1000), updatedAt: Math.floor(r.updatedAt.getTime() / 1000) })));
            const [claimed, , , , , fresh] = await db.batch([
                db.update(schema.item).set({ text: name, meta: sql `json_set(${nextMeta}, '$.__weeklySave', ${token})`, updatedAt })
                    .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.id, row.id), sql `${schema.item.text} IS ${row.text}`, sql `${schema.item.meta} IS ${row.meta}`, snapshotMatches)).returning({ id: schema.item.id }),
                db.delete(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), admitted, sql `${schema.item.id} IN (SELECT value FROM json_each(${removeIds}))`)),
                db.update(schema.item).set({ text: changedValue("text"), meta: changedValue("meta"), position: changedValue("position"), updatedAt })
                    .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.parentId, row.id), admitted, sql `${schema.item.id} IN (SELECT json_extract(value, '$.id') FROM json_each(${changes}))`)),
                db.insert(schema.item).select(sql `SELECT json_extract(value,'$.id'),json_extract(value,'$.userId'),json_extract(value,'$.toolId'),json_extract(value,'$.parentId'),
          json_extract(value,'$.kind'),json_extract(value,'$.position'),json_extract(value,'$.text'),json_extract(value,'$.doneAt'),
          json_extract(value,'$.at'),json_extract(value,'$.value'),json_extract(value,'$.unit'),json_extract(value,'$.tag'),
          json_extract(value,'$.meta'),json_extract(value,'$.createdAt'),json_extract(value,'$.updatedAt')
          FROM json_each(${incoming}) WHERE ${admitted}`),
                db.update(schema.item).set({ meta: nextMeta }).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.id, row.id), admitted)),
                db.select().from(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.parentId, row.id), eq(schema.item.kind, "item")))
            ]);
            if (!claimed.length)
                return fail(id, "conflict", "This workout changed elsewhere. Refresh before saving.", 409);
            return ok(id, `Saved ${quote(name)}.`, { workout: workoutOut({ ...row, text: name, meta: nextMeta }, fresh.sort(byPos)) });
        }
        const m = metaOf(row);
        const settings = settingsOf(m);
        const tickDay = verb === "done" ? dayIn(data.day ?? data.tick) ?? weekdayOf(now, tz) : data.tick !== undefined ? dayIn(data.tick) : null;
        if (tickDay !== null) {
            const d = String(tickDay), done = m.ticks?.[d] ?? 0, need = needOf(settings);
            if (done >= need)
                return ok(id, `${quote(row.text)} is already done.`, { exercise: exerciseOut(row), record: null });
            const log = m.log?.[d];
            let setsSecs = log?.sets ?? [];
            if (log?.start !== undefined)
                setsSecs = [...setsSecs, Math.max(0, now - (log.start + setsSecs.reduce((a, b) => a + b, 0)))];
            const next: Meta = { ...m, ticks: { ...(m.ticks ?? {}), [d]: done + 1 } };
            if (log)
                next.log = { ...(m.log ?? {}), [d]: { ...log, sets: setsSecs } };
            await saveMeta(row, next);
            let record = null;
            if (done + 1 >= need) {
                const w = workouts.find((x) => x.id === row.parentId);
                const secs = log?.start !== undefined ? setsSecs.reduce((a, b) => a + b, 0) : undefined;
                const r = mk({ kind: "entry", text: row.text, at: now, unit, value: settings.weight,
                    meta: withBy({ rec: 1, wid: row.parentId ?? undefined, wn: w?.text ?? "", eid: row.id, sets: settings.sets, reps: settings.reps,
                        ...(settings.setRows ? { sr: settings.setRows } : {}),
                        ...(settings.weight ? { weight: settings.weight } : {}), timed: settings.timed, duration: settings.duration, rest: settings.rest, wd: tickDay,
                        ...(secs !== undefined ? { secs, ss: setsSecs } : {}) }) });
                if (await makeRoom(1, { record: true })) {
                    await insertItems(db, [r]);
                    record = recordOut(r);
                }
            }
            return ok(id, `${quote(row.text)}: set ${done + 1} of ${need}.`, { exercise: exerciseOut({ ...row, meta: JSON.stringify(next) }), record });
        }
        if (data.start !== undefined) {
            const day = dayIn(data.start);
            if (day === null)
                return fail(id, "day", "Which day? 1 is Monday, 7 is Sunday.");
            const d = String(day);
            if (m.log?.[d]?.start !== undefined)
                return ok(id, "The stopwatch is already running.", { exercise: exerciseOut(row) });
            const next: Meta = { ...m, log: { ...(m.log ?? {}), [d]: { start: now, sets: [] } } };
            await saveMeta(row, next);
            return ok(id, `Timing ${quote(row.text)}.`, { exercise: exerciseOut({ ...row, meta: JSON.stringify(next) }) });
        }
        const merged = mergeSettings(m, settingsIn(data, m));
        const text = data.name !== undefined ? cleanText(data.name) || row.text : row.text;
        await saveMeta(row, merged, { text });
        return ok(id, `Saved ${quote(text)}.`, { exercise: exerciseOut({ ...row, text, meta: JSON.stringify(merged) }) });
    }
    if (verb === "remove") {
        const target = findAny(data.match);
        if ("choose" in target)
            return chooseRows(id, tool, target.choose, (r) => r.text);
        if (!target.row)
            return fail(id, "no_match", `Nothing in ${tool.name} matches that.`, 404);
        const ids = target.row.parentId === null ? [target.row.id, ...exOf(target.row).map((k) => k.id)] : [target.row.id];
        await db.delete(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), inArray(schema.item.id, ids)));
        return ok(id, `Removed ${quote(target.row.text)} from ${tool.name}.`, { ids });
    }
    return fail(id, "verb", "That action is not supported by this workout planner.");
}
async function workoutDo(userId: string, id: string, tool: ClientTool, verb: Verb, data: Record<string, unknown>, rows: ItemRow[], by: string | null = null): Promise<DoOutcome> {
    if (tool.options.layout === "weekly")
        return weeklyDo(userId, id, tool, verb, data, rows, by);
    if (!["read", "add", "start", "stop", "done", "update", "remove"].includes(verb))
        return fail(id, "verb", "That action is not supported by workouts.");
    const db = await entityDb('tool', tool.id, userId);
    const o = tool.options;
    const unit = o.unit === "lb" ? "lb" : "kg";
    const sections = o.sections?.length ? o.sections : ["Main"];
    const main = mainSection(sections);
    const exercises = rows.filter((r) => r.kind === "item" && r.parentId === null);
    const setsOf = (ex: ItemRow) => rows.filter((r) => r.parentId === ex.id);
    const sessions = rows.filter((r) => r.kind === "entry");
    const num2 = (v: unknown) => { const n = cleanValue(v); return n === "invalid" || n === null ? null : n; };
    const exercise = (r: ItemRow) => {
        const m = metaOf(r);
        const sets = setsOf(r);
        return {
            id: r.id, text: r.text,
            section: typeof m.section === "string" ? m.section : main,
            rest: typeof m.rest === "number" ? m.rest : (o.rest ?? REST_DEFAULT),
            sets: sets.map((x) => {
                const sm = metaOf(x);
                return { id: x.id, reps: typeof sm.reps === "number" ? sm.reps : null, weight: x.value ?? null,
                    tag: isSetTag(x.tag) ? x.tag : "normal", done: x.doneAt !== null };
            }),
        };
    };
    const doneNow = () => {
        let count = 0, reps = 0, vol = 0;
        const per: NonNullable<Meta["ex"]> = [];
        for (const ex of exercises) {
            let s2 = 0, r2 = 0, v2 = 0, w2 = 0;
            for (const st of setsOf(ex)) {
                if (st.doneAt === null)
                    continue;
                const m = metaOf(st);
                const r = typeof m.reps === "number" ? m.reps : 0;
                count += 1;
                if (st.tag === "warmup")
                    continue;
                reps += r;
                vol += (st.value ?? 0) * r;
                s2 += 1;
                r2 += r;
                v2 += (st.value ?? 0) * r;
                w2 = Math.max(w2, st.value ?? 0);
            }
            if (s2)
                per.push({ n: ex.text.slice(0, 40), w: w2, s: s2, r: r2, v: Math.round(v2 * 10) / 10 });
        }
        return { count, reps, vol: Math.round(vol * 10) / 10, per: per.slice(0, 24) };
    };
    if (verb === "read") {
        const tz = tzOf(data.tz);
        const today = dayStart(nowS(), tz);
        const todaySecs = sessions.filter((r) => (r.at ?? 0) >= today).reduce((n, r) => n + (r.value ?? 0), 0);
        const run = o.run ?? null;
        const at = doneNow();
        const plan = sections
            .map((sec) => ({ section: sec, exercises: exercises.map(exercise).filter((e) => e.section === sec) }))
            .filter((g) => g.exercises.length || sections.length === 1);
        const total = exercises.reduce((n, e) => n + setsOf(e).length, 0);
        const text = !exercises.length ? `${tool.name} has no exercises yet.`
            : run ? `${tool.name} is running — ${at.count} of ${total} sets done, ${fmtSeconds(nowS() - run.at)} in.`
                : `${tool.name}: ${exercises.length} ${exercises.length === 1 ? "exercise" : "exercises"}, ${total} sets. ${sessions.length} ${sessions.length === 1 ? "session" : "sessions"} logged.`;
        const history: Record<string, {
            at: number;
            w: number;
            s: number;
            r: number;
            v: number;
        }[]> = {};
        for (const r of sessions) {
            for (const e of metaOf(r).ex ?? []) {
                const k = norm(e.n);
                (history[k] ??= []).push({ at: r.at ?? 0, w: e.w, s: e.s, r: e.r, v: e.v });
            }
        }
        for (const k of Object.keys(history))
            history[k] = history[k].sort((a, b) => a.at - b.at).slice(-30);
        return ok(id, text, {
            tool: pub(tool), unit, sections, plan, run, done: at, totalSets: total,
            today: todaySecs, count: sessions.length, history,
            sessions: sessions.slice(-60).map((r) => ({ ...toEntry(r), ...metaOf(r) })),
        });
    }
    const findExercise = (v: unknown) => match(exercises, v, (r) => r.text);
    const underRef = data.under ?? data.exercise;
    if (verb === "update" && data.move !== undefined) {
        if ((data.move !== "up" && data.move !== "down") || typeof data.match !== "string"
            || typeof data.section !== "string" || !sections.includes(data.section)
            || !Array.isArray(data.order) || !data.order.length || data.order.length > WORKOUT_ROWS_MAX
            || data.order.some(value => typeof value !== "string") || new Set(data.order).size !== data.order.length
            || Object.keys(data).some(key => !["match", "move", "section", "order", "tz"].includes(key))) {
            return fail(id, "order", "Send an exercise id, direction, block and complete current exercise order.");
        }
        const target = exercises.find(row => row.id === data.match);
        if (!target)
            return fail(id, "no_match", "That exercise does not exist in this workout.", 404);
        const blockOf = (row: ItemRow) => typeof metaOf(row).section === "string" ? metaOf(row).section : main;
        if (blockOf(target) !== data.section)
            return fail(id, "conflict", "This exercise changed blocks. Refresh before moving it.", 409);
        const siblings = exercises.filter(row => blockOf(row) === data.section);
        const before = siblings.map(row => row.id);
        if (JSON.stringify(data.order) !== JSON.stringify(before))
            return fail(id, "conflict", "The exercise order changed elsewhere. Refresh before moving it.", 409);
        const from = before.indexOf(target.id), to = from + (data.move === "up" ? -1 : 1);
        if (to < 0 || to >= before.length)
            return fail(id, "boundary", "This exercise is already at the edge of its block.", 409);
        const order = [...before];
        [order[from], order[to]] = [order[to], order[from]];
        const currentOrder = sql `(SELECT json_group_array(id) FROM (
      SELECT source.id FROM item AS source
      WHERE source.user_id = ${userId} AND source.tool_id = ${tool.id}
        AND source.kind = 'item' AND source.parent_id IS NULL
        AND CASE WHEN json_type(CASE WHEN json_valid(source.meta) THEN source.meta ELSE '{}' END, '$.section') = 'text'
          THEN json_extract(source.meta, '$.section') ELSE ${main} END = ${data.section}
      ORDER BY source.position, source.id
    ))`;
        const rank = sql `CAST((SELECT key FROM json_each(${JSON.stringify(order)}) WHERE value = ${schema.item.id}) AS REAL)`;
        const updated = await db.update(schema.item).set({ position: rank })
            .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), eq(schema.item.kind, "item"), sql `${schema.item.parentId} IS NULL`, sql `${schema.item.id} IN (SELECT value FROM json_each(${JSON.stringify(before)}))`, sql `${currentOrder} = ${JSON.stringify(before)}`, sql `${schema.item.position} != ${rank}`)).returning({ id: schema.item.id });
        if (!updated.length)
            return fail(id, "conflict", "The exercise order changed elsewhere. Refresh before moving it.", 409);
        return ok(id, `Moved ${quote(target.text)} ${data.move} in ${data.section}.`, { exerciseId: target.id, section: data.section, order });
    }
    if (verb === "add") {
        const raw = Array.isArray(data.items) ? data.items : data.text !== undefined || data.reps !== undefined ? [data] : [];
        if (!raw.length)
            return fail(id, "text", `What should I add to ${tool.name}?`);
        const now = new Date(mutationTime());
        const base = now.getTime() / 1000;
        const made: ItemRow[] = [];
        const mk = (over: Partial<ItemRow>): ItemRow => ({
            id: mutationUUID(), userId, toolId: tool.id, parentId: null, kind: "item",
            position: base + made.length / 1000, text: "", doneAt: null, at: null, value: null,
            unit: null, tag: null, createdAt: now, updatedAt: now, ...over,
            meta: by ? JSON.stringify({ ...(over.meta ? JSON.parse(over.meta) : {}), by }) : over.meta ?? null,
        });
        const setRow = (parent: string, one: unknown): ItemRow => {
            const sv = typeof one === "number" ? { reps: one } : rec(one);
            const meta: Meta = {};
            const reps = num2(sv.reps);
            if (reps !== null)
                meta.reps = Math.max(1, Math.round(reps));
            return mk({ parentId: parent, value: num2(sv.value ?? sv.weight), unit,
                tag: isSetTag(sv.tag) ? sv.tag : "normal",
                meta: Object.keys(meta).length ? JSON.stringify(meta) : null });
        };
        const ex = underRef !== undefined && underRef !== null && underRef !== "" ? findExercise(underRef) : { row: null };
        if ("choose" in ex)
            return chooseRows(id, tool, ex.choose, (r) => r.text);
        if (ex.row) {
            for (const one of raw)
                made.push(setRow(ex.row.id, one));
            if (!made.length)
                return fail(id, "text", "How many reps?");
            if (rows.length + made.length > WORKOUT_ROWS_MAX)
                return fail(id, "limit", `${tool.name} is full.`, 409);
            await insertItems(db, made);
            return ok(id, `Added ${made.length} ${made.length === 1 ? "set" : "sets"} to ${quote(ex.row.text)}.`, { items: made.map((r) => ({ id: r.id })), exercise: exercise(ex.row) });
        }
        const wantSection = typeof underRef === "string"
            ? sections.find((x) => norm(x) === norm(underRef)) ?? null : null;
        for (const one of raw) {
            const e = typeof one === "string" ? { text: one } : rec(one);
            const text = cleanText(e.text ?? e.name);
            if (!text)
                continue;
            const named = e.section ?? wantSection;
            const meta: Meta = { section: (named !== undefined && named !== null ? sectionOf(named, sections) : null) ?? main };
            const rest = num2(e.rest);
            if (e.rest !== undefined) {
                if (rest === null || rest < 0 || rest > 900)
                    return fail(id, "rest", "Rest is between 0 and 900 seconds.");
                meta.rest = Math.round(rest);
            }
            const row = mk({ text, meta: JSON.stringify(meta) });
            made.push(row);
            const kids = Array.isArray(e.children) ? e.children
                : num2(e.sets) !== null ? Array.from({ length: Math.min(20, Math.max(1, Math.round(num2(e.sets)!))) }, () => ({ reps: e.reps, value: e.weight ?? e.value })) : [];
            for (const kid of kids)
                made.push(setRow(row.id, kid));
        }
        if (!made.length)
            return fail(id, "text", "What should I add?");
        if (rows.length + made.length > WORKOUT_ROWS_MAX)
            return fail(id, "limit", `${tool.name} is full.`, 409);
        await insertItems(db, made);
        const names = made.filter((r) => r.parentId === null).map((r) => r.text);
        return ok(id, `Added ${names.length <= 3 ? names.map(quote).join(", ") : `${names.length} exercises`} to ${tool.name}.`, { items: made.filter((r) => r.parentId === null).map((r) => ({ id: r.id, text: r.text })) });
    }
    if (verb === "start") {
        const run = { id: mutationUUID(), at: nowS(), until: null };
        const [started] = await db.batch([
            db.update(schema.tool).set({ options: sql `json_set(${schema.tool.options}, '$.run', json(${JSON.stringify(run)}))`, updatedAt: new Date(mutationTime()) })
                .where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id), sql `json_extract(${schema.tool.options}, '$.run') IS NULL`)).returning(),
            db.update(schema.item).set({ doneAt: null, updatedAt: new Date(mutationTime()) })
                .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), sql `${schema.item.parentId} IS NOT NULL`, sql `EXISTS (SELECT 1 FROM tool WHERE id = ${tool.id} AND user_id = ${userId} AND json_extract(options, '$.run.id') = ${run.id})`))
        ]);
        if (!started[0])
            return fail(id, "running", "This workout is already running. Refresh to see its session.", 409);
        const next = toClientTool(started[0]);
        return ok(id, `Started ${tool.name}.`, { tool: next, run: next.options.run ?? null });
    }
    if (verb === "stop") {
        const run = o.run ?? null;
        if (!run) {
            const done = typeof data.runId === "string" ? sessions.find((row) => row.id === `workout:${tool.id}:${data.runId}`) : null;
            if (done)
                return ok(id, "This workout has already been recorded.", { run: null, entry: toEntry(done) });
            return fail(id, "idle", `${tool.name} is not running.`, 409);
        }
        if (data.runId !== undefined && data.runId !== (run.id ?? `${run.at}:null`))
            return fail(id, "changed", "A new workout has started. Refresh before finishing it.", 409);
        const at = doneNow(), seconds = Math.max(1, nowS() - run.at);
        const meta: Meta = { sets: at.count, reps: at.reps, vol: at.vol, ex: at.per, ...(by ? { by } : {}) };
        const dayName = typeof data.day === "string" ? sections.find((x) => norm(x) === norm(data.day as string)) : undefined;
        if (dayName)
            meta.day = dayName;
        const row: ItemRow = {
            id: `workout:${tool.id}:${run.id ?? `${run.at}:null`}`, userId, toolId: tool.id, parentId: null, kind: "entry",
            position: nowS(), text: "", doneAt: null, at: nowS(), value: seconds, unit: "s", tag: null,
            meta: JSON.stringify(meta), createdAt: new Date(mutationTime()), updatedAt: new Date(mutationTime()),
        };
        const sameRun = run.id ? sql `json_extract(${schema.tool.options}, '$.run.id') = ${run.id}` : sql `json_extract(${schema.tool.options}, '$.run.at') = ${run.at}`;
        const clear = db.update(schema.tool).set({ options: sql `json_set(${schema.tool.options}, '$.run', null)`, updatedAt: new Date(mutationTime()) })
            .where(and(eq(schema.tool.userId, userId), eq(schema.tool.id, tool.id), sameRun));
        if (at.count)
            await db.batch([db.insert(schema.item).values(row).onConflictDoNothing(), clear]);
        else
            await clear;
        return ok(id, at.count
            ? `Finished ${tool.name} — ${at.count} sets, ${at.vol.toLocaleString("en-US")} ${unit}, ${fmtSeconds(seconds)}.`
            : `Stopped ${tool.name}. Nothing was ticked, so no session was recorded.`, { run: null, entry: at.count ? toEntry(row) : null, done: at });
    }
    const ex = underRef !== undefined && underRef !== null && underRef !== "" ? findExercise(underRef) : { row: null };
    if ("choose" in ex)
        return chooseRows(id, tool, ex.choose, (r) => r.text);
    let target: ItemRow | null = null;
    let isSet = false;
    if (ex.row) {
        const mySets = setsOf(ex.row);
        const n = typeof data.match === "number" ? data.match
            : typeof data.match === "string" && /^\s*(set\s*)?\d+\s*$/i.test(data.match) ? parseInt(data.match.replace(/\D+/g, ""), 10) : null;
        if (n !== null) {
            target = mySets[n - 1] ?? null;
            isSet = true;
            if (!target)
                return fail(id, "no_match", `${quote(ex.row.text)} has no set ${n}.`, 404);
        }
        else if (typeof data.match === "string" && data.match) {
            const byId = mySets.find((r) => r.id === data.match);
            if (byId) {
                target = byId;
                isSet = true;
            }
        }
        if (!target) {
            target = ex.row;
            isSet = false;
        }
    }
    else {
        const hit = match([...exercises, ...rows.filter((r) => r.parentId !== null)], data.match, (r) => r.text);
        if ("choose" in hit)
            return chooseRows(id, tool, hit.choose, (r) => r.text);
        if (!hit.row)
            return fail(id, "no_match", `Nothing in ${tool.name} matches that.`, 404);
        target = hit.row;
        isSet = hit.row.parentId !== null;
    }
    if (verb === "remove") {
        const doomed = isSet ? [target.id] : [target.id, ...setsOf(target).map((r) => r.id)];
        await db.delete(schema.item).where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), isSet ? eq(schema.item.id, target.id) : sql `(${schema.item.id} = ${target.id} OR ${schema.item.parentId} = ${target.id})`));
        return ok(id, isSet ? `Removed a set from ${quote(ex.row?.text ?? "")}.` : `Removed ${quote(target.text)} from ${tool.name}.`, { ids: doomed });
    }
    if (verb === "done") {
        const want = data.done === false ? null : nowS();
        const ids = isSet ? [target.id] : setsOf(target).map((r) => r.id);
        if (!ids.length)
            return fail(id, "empty", `${quote(target.text)} has no sets to tick.`);
        await db.update(schema.item).set({ doneAt: want, updatedAt: new Date(mutationTime()),
            meta: by && want !== null ? sql `json_set(coalesce(${schema.item.meta}, '{}'), '$.doneBy', ${by})` : sql `json_remove(coalesce(${schema.item.meta}, '{}'), '$.doneBy')` })
            .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id), isSet ? eq(schema.item.id, target.id) : eq(schema.item.parentId, target.id)));
        const word = want === null ? "Unticked" : "Ticked";
        return ok(id, isSet ? `${word} a set of ${quote(ex.row?.text ?? "")}.` : `${word} ${ids.length} sets of ${quote(target.text)}.`, { ids, done: want !== null });
    }
    if (data.base && typeof data.base === "object") {
        const base = rec(data.base), m = metaOf(target);
        const current = isSet ? { reps: m.reps ?? null, weight: target.value, tag: target.tag ?? "normal" }
            : { text: target.text, section: m.section ?? main, rest: m.rest ?? o.rest ?? REST_DEFAULT };
        if (Object.entries(current).some(([key, value]) => base[key] !== value))
            return fail(id, "conflict", "This exercise changed elsewhere. Reset the editor to its latest values before saving.", 409);
    }
    const patch: Partial<ItemRow> = {};
    const meta = metaOf(target);
    let metaChanged = false;
    if (isSet) {
        const reps = num2(data.reps);
        if (data.reps !== undefined) {
            if (reps === null || reps < 1 || reps > 1000)
                return fail(id, "reps", "Use between 1 and 1000 reps.");
            meta.reps = Math.round(reps);
            metaChanged = true;
        }
        if (data.value !== undefined || data.weight !== undefined) {
            const w = num2(data.value ?? data.weight);
            if (w === null || w < 0)
                return fail(id, "value", "Use a non-negative weight.");
            patch.value = w;
            patch.unit = unit;
        }
        if (isSetTag(data.tag))
            patch.tag = data.tag;
    }
    else {
        if (data.text !== undefined) {
            const t = cleanText(data.text);
            if (!t)
                return fail(id, "text", "An exercise needs a name.");
            patch.text = t;
        }
        if (data.section !== undefined) {
            meta.section = sectionOf(data.section, sections) ?? main;
            metaChanged = true;
        }
        const rest = num2(data.rest);
        if (data.rest !== undefined) {
            if (rest === null || rest < 0 || rest > 900)
                return fail(id, "rest", "Use between 0 and 900 seconds of rest.");
            meta.rest = Math.round(rest);
            metaChanged = true;
        }
    }
    if (metaChanged)
        patch.meta = Object.keys(meta).length ? JSON.stringify(meta) : null;
    if (!Object.keys(patch).length)
        return fail(id, "empty", "Nothing to change.");
    patch.updatedAt = new Date(mutationTime());
    const [updated] = await db.update(schema.item).set(patch)
        .where(and(eq(schema.item.userId, userId), eq(schema.item.id, target.id), sql `${schema.item.meta} IS ${target.meta}`, sql `${schema.item.value} IS ${target.value}`, sql `${schema.item.tag} IS ${target.tag}`, eq(schema.item.text, target.text))).returning();
    if (!updated)
        return fail(id, "conflict", "This exercise changed elsewhere. Refresh and try again.", 409);
    return ok(id, `Updated ${quote(isSet ? (ex.row?.text ?? "a set") : updated.text)} in ${tool.name}.`, { id: updated.id });
}
const pub = (t: ClientTool) => ({ id: t.id, name: t.name, kind: t.kind, type: t.type, preset: t.preset, options: t.options });
const title = (text: string) => {
    const lines = text.split("\n");
    if (isTableAt(lines, 0))
        return tableSummary(parseTable(lines.slice(0, tableEnd(lines, 0)))).slice(0, 60);
    return (lines[0] || text).replace(/^\s*(?:#{1,6}\s+|>\s*|[-*]\s+\[[ xX]\]\s+|[-*]\s+)/, "").trim().slice(0, 60) || "note";
};
const toolLine = (t: ClientTool) => {
    const o = t.options, m = o.mode ?? "countdown";
    if (m === "stopwatch")
        return "a stopwatch";
    if (m === "intervals")
        return `${fmtSeconds(o.work ?? 20)} on, ${fmtSeconds(o.rest ?? 10)} off × ${o.rounds ?? 8}`;
    if (m === "cycles")
        return `${fmtSeconds(o.focus ?? 1500)} focus, ${fmtSeconds(o.break ?? 300)} break × ${o.rounds ?? 4}`;
    return fmtSeconds(o.seconds ?? 300);
};
const PAGE_KEEP_SPACE = /^(?:\s*(?:[-*+]|\d+[.)])|[^\s#|>][^:\n]{0,39}:)$/;
export function cleanPage(v: unknown): string | null {
    if (typeof v !== "string")
        return null;
    const t = v.replace(/\r\n/g, "\n").replace(/^(.*?)[ \t]+$/gm, (_, line: string) => PAGE_KEEP_SPACE.test(line) ? `${line} ` : line)
        .trimStart().replace(/\n\s*$/, "").replace(/^(\s*[-*+]\s+\[[ xX]\])$/gm, "$1 ").slice(0, PAGE_MAX);
    return t ? t : null;
}
function chooseRows(id: string, tool: ClientTool, rows: ItemRow[], label: (r: ItemRow) => string): DoOutcome {
    return {
        http: 202,
        result: { status: "choose", id, text: `Which one in ${tool.name}?`, data: { options: rows.map((r) => ({ id: r.id, name: label(r) })) } },
    };
}
function match(rows: ItemRow[], m: unknown, label: (r: ItemRow) => string): {
    row: ItemRow | null;
} | {
    choose: ItemRow[];
} {
    if (typeof m !== "string" || !m.trim())
        return { row: null };
    const byId = rows.find((r) => r.id === m);
    if (byId)
        return { row: byId };
    const want = norm(m);
    if (!want)
        return { row: null };
    const pools = [rows.filter((r) => r.doneAt === null), rows];
    for (const pool of pools) {
        const exact = pool.filter((r) => norm(label(r)) === want);
        if (exact.length === 1)
            return { row: exact[0] };
        if (exact.length > 1)
            return { choose: exact };
        const loose = pool.filter((r) => norm(label(r)).includes(want));
        if (loose.length === 1)
            return { row: loose[0] };
        if (loose.length > 1)
            return { choose: loose.slice(0, 6) };
    }
    return { row: null };
}
function matchEntry(rows: ItemRow[], m: unknown): {
    row: ItemRow | null;
} | {
    choose: ItemRow[];
} {
    if (rows.length && (m === undefined || m === null || m === "" || m === "last" || m === "latest")) {
        return { row: rows[rows.length - 1] };
    }
    const byNumber = typeof m === "number" || (typeof m === "string" && m.trim() !== "" && Number.isFinite(Number(m)));
    if (byNumber) {
        const want = Number(m);
        const hit = rows.filter((r) => r.value === want);
        if (hit.length === 1)
            return { row: hit[0] };
        if (hit.length > 1)
            return { row: hit[hit.length - 1] };
    }
    const textMatch = match(rows, m, (r) => r.text);
    if (!("row" in textMatch) || textMatch.row)
        return textMatch;
    return match(rows, m, (r) => r.value === null ? r.text : `${r.value}${r.unit ? ` ${r.unit}` : ""}`);
}
export type ItemMatchPreview = {
    status: "found";
} | {
    status: "choose";
    tool: string;
    options: {
        id: string;
        name: string;
    }[];
} | {
    status: "missing";
    tool: string;
    items: string[];
    total: number;
};
export async function previewItemMatch(actor: string, body: Record<string, unknown>, pending: string[] = []): Promise<ItemMatchPreview> {
    const which = toolRef(body.tool), data = rec(body.data), found = { status: "found" as const };
    if (!which || !["remove", "done", "update"].includes(String(body.do)) || typeof data.match !== "string" || !norm(data.match))
        return found;
    const ref = body.in ?? (which.preset ? `preset:${which.preset}` : undefined);
    let tool: ClientTool, userId = actor;
    try {
        const own = await resolveTool(actor, which.kind, ref, false);
        if (own.ok)
            tool = own.tool;
        else {
            const grant = !("choose" in own) && typeof ref === "string" && /^t_[a-z0-9]{1,40}$/.test(ref) ? await grantedTool(actor, which.kind, ref) : null;
            if (!grant)
                return found;
            tool = grant.tool;
            userId = grant.owner;
        }
    }
    catch {
        return found;
    }
    const type = TYPE_OF[tool.kind];
    if (type !== "list" && type !== "log" && type !== "note" && type !== "timer")
        return found;
    const want = norm(data.match);
    if (pending.some((text) => { const have = norm(text); return !!have && (have === want || have.includes(want)); }))
        return found;
    let rows: ItemRow[];
    try {
        const db = await entityDb("tool", tool.id, userId);
        rows = await db.select().from(schema.item)
            .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id)))
            .orderBy(asc(schema.item.position), asc(schema.item.id));
    }
    catch {
        return found;
    }
    const pool = type === "list" ? rows : rows.filter((r) => r.kind === (type === "note" ? "item" : "entry"));
    const label = (r: ItemRow) => type === "note" ? title(r.text) : r.text || (r.value === null ? "" : `${r.value}${r.unit ? ` ${r.unit}` : ""}`);
    const hit = type === "list" || type === "note" ? match(pool, data.match, (r) => r.text) : matchEntry(pool, data.match);
    if ("choose" in hit)
        return { status: "choose", tool: tool.name, options: hit.choose.map((r) => ({ id: r.id, name: label(r) })).filter((o) => o.name) };
    if (hit.row)
        return found;
    const ordered = [...pool.filter((r) => r.doneAt === null), ...pool.filter((r) => r.doneAt !== null)];
    return { status: "missing", tool: tool.name, items: ordered.slice(0, 20).map(label).filter(Boolean), total: pool.length };
}
export async function resolveItemNames(actor: string, body: Record<string, unknown>, texts: string[]): Promise<({
    id: string;
    name: string;
} | null)[]> {
    const which = toolRef(body.tool), none = texts.map(() => null);
    if (!which)
        return none;
    const ref = body.in ?? (which.preset ? `preset:${which.preset}` : undefined);
    let tool: ClientTool, userId = actor;
    try {
        const own = await resolveTool(actor, which.kind, ref, false);
        if (own.ok)
            tool = own.tool;
        else {
            const grant = !("choose" in own) && typeof ref === "string" && /^t_[a-z0-9]{1,40}$/.test(ref) ? await grantedTool(actor, which.kind, ref) : null;
            if (!grant)
                return none;
            tool = grant.tool;
            userId = grant.owner;
        }
    }
    catch {
        return none;
    }
    const type = TYPE_OF[tool.kind];
    if (type !== "list" && type !== "note")
        return none;
    let rows: ItemRow[];
    try {
        const db = await entityDb("tool", tool.id, userId);
        rows = await db.select().from(schema.item)
            .where(and(eq(schema.item.userId, userId), eq(schema.item.toolId, tool.id)))
            .orderBy(asc(schema.item.position), asc(schema.item.id));
    }
    catch {
        return none;
    }
    const pool = type === "list" ? rows : rows.filter((r) => r.kind === "item");
    return texts.map((text) => {
        const hit = match(pool, text, (r) => r.text), name = "row" in hit && hit.row ? (type === "note" ? title(hit.row.text) : hit.row.text) : "";
        return "row" in hit && hit.row && name ? { id: hit.row.id, name } : null;
    });
}
export type { ClientTool };

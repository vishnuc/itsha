import { localDb, freshDb } from "./sqlite.ts";
import { runDo } from "../lib/do.ts";
import { setFavourite } from "../lib/list-tools.ts";
import { withSyncExecution } from "./stubs/sync-context.ts";
import { predictPlan } from "./stubs/plan-limits.ts";
export let predicting = false;
export let predictionAccess = "owner";
type Row = Record<string, string | number | null>;
export type ReplicaSnapshot = {
    account: string;
    owner: string;
    access: string;
    rev: number;
    parent: Row;
    rows: Row[];
    directory?: Row[];
    plan?: string | null;
};
const TOOL = ["id", "user_id", "kind", "type", "preset", "name", "options", "position", "created_at", "updated_at", "favourite_at"];
const ITEM = ["id", "user_id", "tool_id", "parent_id", "kind", "position", "text", "done_at", "at", "value", "unit", "tag", "meta", "created_at", "updated_at"];
function insert(table: string, columns: string[], row: Row) {
    localDb().run(`INSERT INTO ${table}(${columns.join(",")}) VALUES(${columns.map(() => "?").join(",")})`, columns.map(c => row[c] ?? null));
}
function rows(table: string): Row[] {
    const r = localDb().exec(`SELECT * FROM ${table}`)[0];
    return r ? r.values.map(values => Object.fromEntries(r.columns.map((key, i) => [key, values[i]])) as Row) : [];
}
export async function predict(snapshot: ReplicaSnapshot, body: Record<string, unknown>, intent?: {
    id: string;
    at: number;
}) {
    freshDb();
    localDb().run("PRAGMA foreign_keys=OFF");
    for (const id of new Set([snapshot.account, snapshot.owner]))
        localDb().run("INSERT OR IGNORE INTO user(id,name,email) VALUES(?,?,?)", [id, "", `${id}@replica.invalid`]);
    if (body.do === "create")
        snapshot.directory?.forEach(row => insert("tool", TOOL, row));
    else
        insert("tool", TOOL, snapshot.parent);
    snapshot.rows.forEach(row => insert("item", ITEM, row));
    localDb().run("PRAGMA foreign_keys=ON");
    predicting = true;
    predictionAccess = snapshot.access;
    predictPlan(snapshot.plan);
    try {
        const run = async () => body.do === "favourite"
            ? { http: 200, result: { status: "done" as const, id: intent?.id ?? "", text: "Saved.", data: { tool: await setFavourite(snapshot.owner, String(snapshot.parent.id), !!(body.data as {
                            favourite?: boolean;
                        })?.favourite) } } }
            : runDo(snapshot.account, { ...body, ...(body.do === "create" ? {} : { in: snapshot.parent.id }) }, { create: false });
        const reply = intent ? await withSyncExecution({ ...intent, sequence: 0 }, run) : await run();
        const made = (reply.result.data.tool as {
            id?: string;
        } | undefined)?.id;
        const parent = body.do === "create" ? rows("tool").find(row => row.id === made) : rows("tool")[0];
        return { reply, snapshot: { ...snapshot, parent, rows: rows("item").filter(row => row.tool_id === parent?.id), directory: undefined } };
    }
    finally {
        predicting = false;
    }
}

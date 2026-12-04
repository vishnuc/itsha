import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "../local/adapters/unit_2aa80304b8ec7b50.ts";
type SqlValue = string | number | null | Uint8Array;
type Statement = {
    bind(v: SqlValue[]): boolean;
    step(): boolean;
    get(): SqlValue[];
    free(): boolean;
};
export type Database = {
    run(sql: string, params?: SqlValue[]): Database;
    exec(sql: string, params?: SqlValue[]): {
        columns: string[];
        values: SqlValue[][];
    }[];
    prepare(sql: string): Statement;
    getRowsModified(): number;
    export(): Uint8Array;
    close(): void;
};
export type SqlJsStatic = {
    Database: new (bytes?: Uint8Array) => Database;
};
export const GUEST_ID = "guest_local";
const DDL = `
PRAGMA foreign_keys = ON; CREATE TABLE IF NOT EXISTS account_sync_receipt(key TEXT PRIMARY KEY,user_id TEXT NOT NULL,input TEXT NOT NULL,result TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS list_add_receipt(key TEXT PRIMARY KEY,input TEXT NOT NULL,result TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS user (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0, image TEXT, created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()));
CREATE TABLE IF NOT EXISTS space (id text PRIMARY KEY NOT NULL, user_id text NOT NULL, name text NOT NULL,
  position integer DEFAULT 0 NOT NULL, state text NOT NULL, rev integer DEFAULT 1 NOT NULL,
  created_at integer DEFAULT (unixepoch()) NOT NULL, updated_at integer DEFAULT (unixepoch()) NOT NULL,
  FOREIGN KEY (user_id) REFERENCES user(id) ON UPDATE no action ON DELETE cascade);
CREATE INDEX IF NOT EXISTS space_user_idx ON space (user_id, position);
CREATE TABLE IF NOT EXISTS tool (id text PRIMARY KEY NOT NULL, user_id text NOT NULL, kind text NOT NULL,
  type text NOT NULL, preset text NOT NULL, name text NOT NULL, options text DEFAULT '{}' NOT NULL,
  position real DEFAULT 0 NOT NULL, created_at integer DEFAULT (unixepoch()) NOT NULL,
  updated_at integer DEFAULT (unixepoch()) NOT NULL, favourite_at integer,
  FOREIGN KEY (user_id) REFERENCES user(id) ON UPDATE no action ON DELETE cascade);
CREATE INDEX IF NOT EXISTS tool_user_kind_idx ON tool (user_id, kind, position);
CREATE TABLE IF NOT EXISTS tool_template (tool_id TEXT PRIMARY KEY NOT NULL REFERENCES tool(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE, template TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS tool_template_user_idx ON tool_template (user_id);
CREATE TABLE IF NOT EXISTS item (id text PRIMARY KEY NOT NULL, user_id text NOT NULL, tool_id text NOT NULL,
  parent_id text, kind text DEFAULT 'item' NOT NULL, position real DEFAULT 0 NOT NULL, text text DEFAULT '' NOT NULL,
  done_at integer, at integer, value real, unit text, tag text, meta text,
  created_at integer DEFAULT (unixepoch()) NOT NULL, updated_at integer DEFAULT (unixepoch()) NOT NULL,
  FOREIGN KEY (user_id) REFERENCES user(id) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (tool_id) REFERENCES tool(id) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (parent_id) REFERENCES item(id) ON UPDATE no action ON DELETE cascade);
CREATE INDEX IF NOT EXISTS item_tool_tree_idx ON item (tool_id, parent_id, position);
CREATE INDEX IF NOT EXISTS item_tool_at_idx ON item (tool_id, kind, at);
CREATE INDEX IF NOT EXISTS item_tool_tag_idx ON item (tool_id, tag, at);
CREATE TABLE IF NOT EXISTS preference (user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE, key TEXT NOT NULL,
  value_json TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, key));
CREATE TABLE IF NOT EXISTS space_member (space_id TEXT NOT NULL REFERENCES space(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE, access TEXT NOT NULL DEFAULT 'view',
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (space_id, user_id));
CREATE TABLE IF NOT EXISTS space_slot (space_id TEXT NOT NULL REFERENCES space(id) ON DELETE CASCADE, tid TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE, tool_id TEXT NOT NULL REFERENCES tool(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL, PRIMARY KEY (space_id, tid, user_id));
CREATE TABLE IF NOT EXISTS space_widget_content (space_id TEXT NOT NULL REFERENCES space(id) ON DELETE CASCADE,
  tid TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE, kind TEXT NOT NULL,
  value_json TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL, PRIMARY KEY (space_id, tid, user_id));
CREATE INDEX IF NOT EXISTS space_widget_content_user ON space_widget_content(user_id);
CREATE TABLE IF NOT EXISTS daily_cap (day TEXT NOT NULL, scope TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, scope));
CREATE TABLE IF NOT EXISTS guest_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
INSERT OR IGNORE INTO user (id, name, email) VALUES ('${GUEST_ID}', 'Guest', 'you@example.com');
`;
let SQL: SqlJsStatic | null = null;
let db: Database | null = null;
let client: ReturnType<typeof makeClient> | null = null;
export function localDb(): Database {
    if (!db)
        throw new Error("guest engine: not initialised");
    return db;
}
const bind = (params: unknown[]): SqlValue[] => params.map((p) => p === undefined ? null : typeof p === "boolean" ? (p ? 1 : 0) : typeof p === "bigint" ? Number(p) : p as SqlValue);
function rowsOf(sql: string, params: unknown[]): SqlValue[][] {
    const stmt = localDb().prepare(sql);
    try {
        if (params.length)
            stmt.bind(bind(params));
        const out: SqlValue[][] = [];
        while (stmt.step())
            out.push(stmt.get());
        return out;
    }
    finally {
        stmt.free();
    }
}
function one(sql: string, params: unknown[], method: string): {
    rows: unknown;
} {
    if (method === "run") {
        rowsOf(sql, params);
        return { rows: [] };
    }
    const rows = rowsOf(sql, params);
    return { rows: method === "get" ? (rows[0] ?? []) : rows };
}
function makeClient() {
    return drizzle(async (sql, params, method) => one(sql, params, method) as never, async (queries) => {
        const d = localDb();
        d.run("SAVEPOINT guest_batch");
        try {
            const out = queries.map((q) => one(q.sql, q.params, q.method));
            d.run("RELEASE guest_batch");
            return out as never;
        }
        catch (e) {
            d.run("ROLLBACK TO guest_batch");
            d.run("RELEASE guest_batch");
            throw e;
        }
    }, { schema });
}
export function getClient() {
    if (!client)
        throw new Error("guest engine: not initialised");
    return client;
}
export async function openDb(initSqlJs: (o: object) => Promise<SqlJsStatic>, wasm: object, bytes: Uint8Array | null) {
    if (!SQL)
        SQL = await initSqlJs(wasm);
    db?.close();
    try {
        db = new SQL.Database(bytes ?? undefined);
        db.exec("SELECT count(*) FROM sqlite_master");
    }
    catch {
        db = new SQL.Database();
    }
    db.exec(DDL);
    client = makeClient();
}
export function freshDb() {
    if (!SQL)
        throw new Error("guest engine: not initialised");
    db?.close();
    db = new SQL.Database();
    db.exec(DDL);
    client = makeClient();
}
export function exportBytes(): Uint8Array {
    const bytes = localDb().export();
    localDb().exec("PRAGMA foreign_keys = ON;");
    return bytes;
}
export function totalChanges(): number {
    return Number(localDb().exec("SELECT total_changes()")[0].values[0][0]);
}

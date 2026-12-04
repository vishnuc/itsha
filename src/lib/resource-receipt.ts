import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { addRequest, canonicalAdd } from "./list-add-receipt.ts";
import { eq, sql } from "drizzle-orm";
import type { getDb } from "../guest/db.ts";
export const resourceReceipt = sqliteTable("sync_receipt", {
    key: text("key").primaryKey(), input: text("input").notNull(), result: text("result").notNull(),
    rev: integer("rev").notNull(), createdAt: integer("created_at").notNull(),
});
export type ResourceReceipt = {
    key: string;
    input: string;
};
export async function receiptInput(body: unknown): Promise<string> {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonicalAdd(body)));
    return "sha256:" + Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
}
export async function requestReceipt(req: Request, account: string, body: unknown): Promise<ResourceReceipt | null> {
    const id = req.headers.get("X-Local-Sync-Id");
    if (!id)
        return null;
    if (!addRequest(id) || req.headers.get("X-Local-Sync-Account") !== account)
        throw Response.json({ error: "Your account changed. Saved input remains on its original account.", code: "account_changed" }, { status: 409 });
    return { key: JSON.stringify([account, new URL(req.url).pathname, req.method, id]), input: await receiptInput(body) };
}
type DB = Awaited<ReturnType<typeof getDb>>;
export const savedResourceQuery = (db: DB, r: ResourceReceipt) => db.select().from(resourceReceipt).where(eq(resourceReceipt.key, r.key));
export function savedFromRow<T>(r: ResourceReceipt, row?: typeof resourceReceipt.$inferSelect): T | undefined {
    if (!row)
        return;
    if (row.input !== r.input)
        throw Response.json({ error: "This request belongs to different saved input." }, { status: 409 });
    return JSON.parse(row.result) as T;
}
export async function savedResource<T>(db: DB, receipt?: ResourceReceipt | null): Promise<T | undefined> {
    if (!receipt)
        return;
    const [row] = await savedResourceQuery(db, receipt);
    return savedFromRow<T>(receipt, row);
}
export function recordResource(db: DB, r: ResourceReceipt, result: unknown, rev: number, changed = true) {
    return db.insert(resourceReceipt).select(sql `select ${r.key},${r.input},${JSON.stringify(result)},${rev},${Date.now()} where ${changed ? sql `changes()>0` : sql `1`}`);
}

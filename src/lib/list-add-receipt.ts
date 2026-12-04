import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const listAddReceipt = sqliteTable("list_add_receipt", {
    key: text("key").primaryKey(), input: text("input").notNull(), result: text("result").notNull(), createdAt: integer("created_at").notNull(),
});
export function canonicalAdd(value: unknown): string {
    if (Array.isArray(value))
        return "[" + value.map(canonicalAdd).join(",") + "]";
    if (value && typeof value === "object")
        return "{" + Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => JSON.stringify(k) + ":" + canonicalAdd(v)).join(",") + "}";
    return JSON.stringify(value) ?? "null";
}
export function addRequest(value: unknown): string | null {
    return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value) ? value : null;
}

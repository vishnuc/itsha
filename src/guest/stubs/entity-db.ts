import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../db.ts";
export const entityDb = (_kind: "space" | "tool", _id: string, _owner: string) => { void _kind; void _id; void _owner; return getDb(); };
export async function hydrateSpace(row: typeof schema.space.$inferSelect) {
    const db = await getDb();
    return (await db.select().from(schema.space).where(eq(schema.space.id, row.id)))[0] ?? row;
}
export async function hydrateTool(row: typeof schema.tool.$inferSelect) {
    const db = await getDb();
    return (await db.select().from(schema.tool).where(eq(schema.tool.id, row.id)))[0] ?? row;
}
export async function deleteEntityTool(id: string, owner: string) {
    const db = await getDb();
    await db.delete(schema.tool).where(and(eq(schema.tool.id, id), eq(schema.tool.userId, owner)));
}

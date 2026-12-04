import { sql } from "drizzle-orm";
import { PLANS } from "../../local/adapters/unit_52eafa0a0bce39cb.ts";
export type ToolLimit = "savedToolsPerKind" | "savedToolsTotal";
let plan: "plus" | "pro" = "pro";
export function predictPlan(p: unknown) { plan = p === "plus" ? "plus" : "pro"; }
export function paidToolLimit(_userId: string, key: ToolLimit) { void _userId; return sql `${PLANS[plan][key]}`; }

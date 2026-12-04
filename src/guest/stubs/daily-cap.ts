import { localDb } from "../sqlite.ts";
const day = (now: Date) => now.toISOString().slice(0, 10);
export async function claimDaily(scope: string, max: number, now = new Date()): Promise<boolean> {
    const db = localDb();
    db.run("INSERT INTO daily_cap(day,scope,count) VALUES (?,?,1) ON CONFLICT(day,scope) DO UPDATE SET count=count+1 WHERE count<?", [day(now), scope, max]);
    return db.getRowsModified() > 0;
}
export async function local_2a82d8a1ee2c(scope: string, n: number, now = new Date()): Promise<void> {
    if (!(n > 0))
        return;
    localDb().run("INSERT INTO daily_cap(day,scope,count) VALUES (?,?,?) ON CONFLICT(day,scope) DO UPDATE SET count=count+excluded.count", [day(now), scope, Math.floor(n)]);
}
export async function spendDaily(scope: string, n: number, now = new Date()): Promise<boolean> {
    if (!(n > 0))
        return false;
    const db = localDb();
    db.run("UPDATE daily_cap SET count=count-? WHERE day=? AND scope=? AND count>=?", [Math.floor(n), day(now), scope, Math.floor(n)]);
    return db.getRowsModified() > 0;
}
export async function readDaily(scope: string, now = new Date()): Promise<number> {
    const r = localDb().exec("SELECT count FROM daily_cap WHERE day=? AND scope=?", [day(now), scope]);
    return Number(r[0]?.values[0]?.[0] ?? 0);
}

import { rowsOf, type Exercise, type HistoryRecord, type SetRow } from "./model.ts";
export function settingsFromRows(rows: SetRow[]): Pick<Exercise, "sets" | "reps" | "weight" | "setRows"> {
    const work = rows.filter(r => !r.warm), first = work[0] ?? rows[0];
    const same = rows.every(r => !r.warm && r.reps === first.reps && (r.weight ?? null) === (first.weight ?? null));
    return { sets: work.length || 1, reps: first.reps, weight: first.weight ?? null, setRows: same ? null : rows };
}
export function recordInUnit(record: HistoryRecord, unit: string): HistoryRecord {
    if (!record.unit || record.unit === unit || record.timed)
        return record;
    const factor = record.unit === "lb" && unit === "kg" ? 0.45359237 : record.unit === "kg" && unit === "lb" ? 1 / 0.45359237 : 1;
    const convert = (n: number | null | undefined) => n == null ? null : n * factor;
    return { ...record, unit, weight: convert(record.weight), setRows: record.setRows?.map(r => ({ ...r, weight: convert(r.weight) })) };
}
export const recordRows = (r: HistoryRecord) => rowsOf({ ...r, rest: 0, duration: r.duration ?? 0 }).filter(x => !x.warm);
export function bestLoad(records: HistoryRecord[], e: Exercise, unit: string): number {
    const name = e.name.trim().toLowerCase();
    let best = 0;
    for (const r of records) {
        if (r.timed || (r.exerciseId !== e.id && r.exercise.trim().toLowerCase() !== name))
            continue;
        for (const row of recordRows(recordInUnit(r, unit)))
            best = Math.max(best, row.weight ?? 0);
    }
    return best;
}
export function plateLoad(target: number, bar: number, sizes: number[]) {
    const total = Math.round(target * 100), base = Math.round(bar * 100);
    if (!Number.isFinite(total) || !Number.isFinite(base) || total < base || total > 500000 || base < 0)
        return null;
    const side = Math.floor((total - base) / 2), denominations = [...new Set(sizes.filter(n => Number.isFinite(n) && n > 0).map(n => Math.round(n * 100)))].sort((a, b) => b - a);
    if (!denominations.length)
        return { plates: [] as {
                weight: number;
                count: number;
            }[], loaded: bar, short: target - bar };
    const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a;
    const step = denominations.reduce(gcd), cap = Math.floor(side / step);
    const count = new Int32Array(cap + 1).fill(1000000), chosen = new Int32Array(cap + 1).fill(-1);
    count[0] = 0;
    for (let n = 1; n <= cap; n++)
        for (let i = 0; i < denominations.length; i++) {
            const size = denominations[i] / step;
            if (size <= n && count[n - size] + 1 < count[n]) {
                count[n] = count[n - size] + 1;
                chosen[n] = i;
            }
        }
    let reached = cap;
    while (reached > 0 && chosen[reached] < 0)
        reached--;
    const quantities = new Map<number, number>();
    for (let n = reached; n > 0;) {
        const size = denominations[chosen[n]];
        quantities.set(size, (quantities.get(size) ?? 0) + 1);
        n -= size / step;
    }
    const loaded = (base + reached * step * 2) / 100;
    return { plates: [...quantities].map(([weight, count]) => ({ weight: weight / 100, count })), loaded, short: Math.round((target - loaded) * 100) / 100 };
}

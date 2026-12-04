import type { Goal } from "./tools.ts";
export type Day = {
    day: string;
    at: number;
    total: number;
    count: number;
    last: number | null;
};
export type Grain = 'day' | 'week' | 'month';
const DAY_MS = 86400000;
const noon = (key: string) => new Date(`${key}T12:00:00`);
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const weekdayOf = (key: string) => (noon(key).getDay() + 6) % 7;
export const mondayOf = (key: string) => { const d = noon(key); d.setDate(d.getDate() - weekdayOf(key)); return ymd(d); };
export const dayValue = (d: Day, sums: boolean): number | null => (sums ? (d.count ? d.total : 0) : d.last);
export const grainFor = (days: number): Grain => (days <= 31 ? 'day' : days <= 120 ? 'week' : 'month');
export type Bucket = {
    key: string;
    from: string;
    to: string;
    days: number;
    logged: number;
    value: number | null;
    stack?: Record<string, number>;
};
export type BucketMode = 'avg' | 'sum' | 'logged';
export const bucketMode = (goal: Goal | null): BucketMode => (goal && goal.kind !== 'reach' && goal.per === 'day' ? 'avg' : 'sum');
export function bucketize(series: readonly Day[], sums: boolean, grain: Grain, mode: BucketMode = 'sum', tagDaily?: Record<string, number[]>): Bucket[] {
    const keyOf = (d: string) => (grain === 'day' ? d : grain === 'week' ? mondayOf(d) : `${d.slice(0, 7)}-01`);
    const out: Bucket[] = [];
    const at = new Map<string, {
        b: Bucket;
        sum: number;
        readings: number;
        stack: Record<string, number>;
    }>();
    series.forEach((s, i) => {
        const key = keyOf(s.day);
        let e = at.get(key);
        if (!e) {
            e = { b: { key, from: s.day, to: s.day, days: 0, logged: 0, value: null }, sum: 0, readings: 0, stack: {} };
            at.set(key, e);
            out.push(e.b);
        }
        e.b.to = s.day;
        e.b.days += 1;
        if (s.count)
            e.b.logged += 1;
        const v = dayValue(s, sums);
        if (v !== null && (sums || s.count)) {
            e.sum += v;
            e.readings += 1;
        }
        if (tagDaily)
            for (const [tag, xs] of Object.entries(tagDaily))
                if (xs[i])
                    e.stack[tag] = (e.stack[tag] ?? 0) + xs[i];
    });
    for (const e of at.values()) {
        const per = sums && mode === 'avg' ? e.b.days : sums && mode === 'logged' ? Math.max(1, e.b.logged) : 1;
        e.b.value = sums ? e.sum / per : e.readings ? e.sum / e.readings : null;
        if (tagDaily)
            e.b.stack = Object.fromEntries(Object.entries(e.stack).map(([k, v]) => [k, v / per]));
    }
    return out;
}
export function goalLine(goal: Goal | null, grain: Grain, mode: BucketMode): number | null {
    if (!goal)
        return null;
    if (goal.kind === 'reach')
        return goal.target;
    if (goal.per === 'day')
        return grain === 'day' || mode === 'avg' || mode === 'logged' ? goal.target : null;
    return mode === 'sum' && goal.per === grain ? goal.target : null;
}
export const metGoal = (value: number | null, line: number | null, goal: Goal | null) => value !== null && line !== null && !!goal && (goal.kind === 'max' ? value <= line : value >= line);
export function goalDays(series: readonly Day[], goal: Goal | null, sums: boolean): {
    met: number;
    days: number;
} | null {
    if (!goal || goal.per !== 'day' || goal.kind === 'reach')
        return null;
    let met = 0;
    for (const s of series) {
        const v = dayValue(s, sums) ?? 0;
        if (goal.kind === 'max' ? v <= goal.target : v >= goal.target)
            met += 1;
    }
    return { met, days: series.length };
}
export function weekdayPattern(series: readonly Day[], sums: boolean): {
    avg: number | null;
    days: number;
}[] {
    const acc = Array.from({ length: 7 }, () => ({ sum: 0, n: 0, days: 0 }));
    for (const s of series) {
        const w = acc[weekdayOf(s.day)], v = dayValue(s, sums);
        w.days += 1;
        if (v !== null && (sums || s.count)) {
            w.sum += v;
            w.n += 1;
        }
    }
    return acc.map((w) => ({ avg: w.n ? w.sum / w.n : null, days: w.days }));
}
export function weekPair(series: readonly Day[], sums: boolean, today: string): {
    now: (number | null)[];
    before: (number | null)[];
} {
    const by = new Map(series.map((s) => [s.day, s]));
    const monday = noon(mondayOf(today));
    const pick = (offset: number) => Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday);
        d.setDate(d.getDate() + offset + i);
        const key = ymd(d);
        if (key > today)
            return null;
        const s = by.get(key);
        return s ? dayValue(s, sums) : null;
    });
    return { now: pick(0), before: pick(-7) };
}
export function paceOf(s: {
    goal: Goal | null;
    window: {
        from: number;
        to: number;
    } | null;
    progress: number | null;
}, today: string): number | null {
    const g = s.goal, w = s.window;
    if (!g || !w || !Number.isFinite(w.to) || w.to <= w.from)
        return null;
    const now = noon(today).getTime() / 1000, share = Math.max(0, Math.min(1, (now - w.from) / (w.to - w.from)));
    return Math.round((s.progress ?? 0) - g.target * share);
}
export function niceCeil(n: number): number {
    if (!(n > 0))
        return 1;
    const p = 10 ** Math.floor(Math.log10(n)), f = n / p;
    return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => f <= s + 1e-9) ?? 10) * p;
}
export function smooth(values: readonly (number | null)[], alpha = 0.3): (number | null)[] {
    let prev: number | null = null;
    return values.map((v) => {
        if (v === null)
            return prev === null ? null : prev;
        prev = prev === null ? v : prev + alpha * (v - prev);
        return prev;
    });
}
export function daysBetween(from: string, to: string): string[] {
    const out: string[] = [];
    for (let d = noon(from); ymd(d) <= to; d = new Date(d.getTime() + DAY_MS))
        out.push(ymd(d));
    return out;
}
export function pack<T extends {
    wide?: boolean;
}>(slots: readonly T[]): T[] {
    const rest = [...slots], out: T[] = [];
    while (rest.length) {
        const c = rest.shift()!;
        if (c.wide) {
            out.push(c);
            continue;
        }
        const j = rest.findIndex((x) => !x.wide);
        if (j === -1) {
            out.push({ ...c, wide: true });
            continue;
        }
        out.push(c, rest.splice(j, 1)[0]);
    }
    return out;
}

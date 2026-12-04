import { logValueOf, type Goal, type ToolOptions } from "../app/space/workspace/tools.ts";
export const DAY = 86400;
export const dayStart = (ts: number, tz: number) => Math.floor((ts - tz) / DAY) * DAY + tz;
export const dayKey = (ts: number, tz: number) => new Date((ts - tz) * 1000).toISOString().slice(0, 10);
export const writtenTz = (at: unknown): number | undefined => {
    const m = typeof at === "string" ? /T[\d:.]+([+-])(\d{2}):?(\d{2})$/.exec(at.trim()) : null;
    return m ? (m[1] === "-" ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3])) * 60 : undefined;
};
export const weekStart = (ts: number, tz: number) => {
    const d = dayStart(ts, tz);
    const dow = (Math.floor((d - tz) / DAY) + 4) % 7;
    return d - ((dow + 6) % 7) * DAY;
};
export const monthStart = (ts: number, tz: number) => {
    const local = new Date((ts - tz) * 1000);
    return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) / 1000 + tz;
};
export const monthEnd = (ts: number, tz: number) => {
    const local = new Date((ts - tz) * 1000);
    return Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1) / 1000 + tz;
};
export type SumRow = {
    id: string;
    at: number;
    value: number | null;
    tag: string | null;
};
export type Point = {
    value: number;
    at: number;
};
export type Series = {
    day: string;
    at: number;
    total: number;
    count: number;
    last: number | null;
}[];
const r2 = (n: number) => Math.round(n * 100) / 100;
export function goalWindow(goal: Goal, now: number, tz: number): {
    from: number;
    to: number;
} {
    switch (goal.per) {
        case "day": return { from: dayStart(now, tz), to: dayStart(now, tz) + DAY };
        case "week": return { from: weekStart(now, tz), to: weekStart(now, tz) + 7 * DAY };
        case "month": return { from: monthStart(now, tz), to: monthEnd(now, tz) };
        case "year": {
            const y = new Date((now - tz) * 1000).getUTCFullYear();
            return { from: Date.UTC(y, 0, 1) / 1000 + tz, to: Date.UTC(y + 1, 0, 1) / 1000 + tz };
        }
        default: return { from: 0, to: Infinity };
    }
}
function currentStreak(seen: Set<string>, now: number, tz: number): number {
    let streak = 0;
    for (let d = dayStart(now, tz);; d -= DAY) {
        if (seen.has(dayKey(d, tz)))
            streak += 1;
        else if (d < dayStart(now, tz))
            break;
        if (streak > 3650)
            break;
    }
    return streak;
}
function bestStreak(seen: Set<string>): number {
    const days = [...seen].map((k) => Date.parse(`${k}T00:00:00Z`) / 1000).sort((a, b) => a - b);
    let best = 0, run = 0, prev = NaN;
    for (const d of days) {
        run = d - prev === DAY ? run + 1 : 1;
        best = Math.max(best, run);
        prev = d;
    }
    return best;
}
const TAG_DAILY_MAX = 32;
export function zoneHour(timeZone: unknown): ((ts: number) => number) | null {
    if (typeof timeZone !== "string" || !timeZone)
        return null;
    try {
        const f = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" });
        return (ts) => Number(f.formatToParts(new Date(ts * 1000)).find((p) => p.type === "hour")?.value) % 24;
    }
    catch {
        return null;
    }
}
export function trackerSummary(rows: readonly SumRow[], o: ToolOptions, now: number, tz: number, days: number, insights = true, timeZone?: unknown) {
    const spec = logValueOf(o.value);
    const sums = spec.sums;
    const counts = spec.id === "count" && !(o.unit ?? "").trim();
    const all = [...rows].map((r) => (counts && r.value === null ? { ...r, value: 1 } : r)).sort((a, b) => a.at - b.at);
    const past = all.filter((r) => r.at <= now);
    const from = days ? dayStart(now, tz) - (days - 1) * DAY : 0;
    const inRange = past.filter((r) => r.at >= from);
    const total = inRange.reduce((n, r) => n + (r.value ?? 0), 0);
    const latestRow = past.findLast((r) => r.value !== null) ?? past.at(-1) ?? null;
    const buckets = new Map<string, {
        at: number;
        total: number;
        count: number;
        last: number | null;
    }>();
    for (const r of inRange) {
        const at = dayStart(r.at, tz), k = dayKey(at, tz);
        const b = buckets.get(k) ?? { at, total: 0, count: 0, last: null };
        b.total += r.value ?? 0;
        b.count += 1;
        b.last = r.value ?? b.last;
        buckets.set(k, b);
    }
    if (days)
        for (let d = from; d <= now; d += DAY) {
            const k = dayKey(d, tz);
            if (!buckets.has(k))
                buckets.set(k, { at: d, total: 0, count: 0, last: null });
        }
    const series: Series = [...buckets.entries()].sort((a, b) => a[1].at - b[1].at)
        .map(([day, b]) => ({ day, at: b.at, total: r2(b.total), count: b.count, last: b.last }));
    const byTag = new Map<string, number>();
    for (const r of inRange)
        if (r.tag)
            byTag.set(r.tag, (byTag.get(r.tag) ?? 0) + (r.value ?? 0));
    const tags = [...byTag.entries()].map(([tag, value]) => ({ tag, value: r2(value) })).sort((a, b) => b.value - a.value);
    const seen = new Set(past.map((r) => dayKey(r.at, tz)));
    const streak = currentStreak(seen, now, tz);
    const best = bestStreak(seen);
    const todayBucket = series.find((s) => s.day === dayKey(now, tz));
    const today = (sums ? todayBucket?.total : todayBucket?.last ?? undefined) ?? 0;
    const goal = o.goal ?? null;
    const kind = goal?.kind ?? "min";
    let progress: number | null = null, left: number | null = null, start: number | null = null, window: {
        from: number;
        to: number;
    } | null = null;
    let reached = false;
    if (goal && kind === "reach") {
        const first = past.find((r) => r.value !== null)?.value ?? null;
        start = goal.from ?? first;
        progress = latestRow?.value ?? null;
        if (progress !== null) {
            reached = start === null || start === goal.target ? progress === goal.target
                : start > goal.target ? progress <= goal.target : progress >= goal.target;
            left = reached ? 0 : r2(Math.abs(goal.target - progress));
        }
    }
    else if (goal) {
        window = goalWindow(goal, now, tz);
        const inWindow = past.filter((r) => r.at >= window!.from && r.at < window!.to);
        progress = r2(sums ? inWindow.reduce((n, r) => n + (r.value ?? 0), 0) : inWindow.findLast((r) => r.value !== null)?.value ?? 0);
        left = r2(goal.target - progress);
    }
    const logged = series.filter((s) => s.count > 0);
    const daily = logged.map((s) => ({ day: s.day, value: sums ? s.total : s.last ?? 0 }));
    const readings = inRange.filter((r) => r.value !== null) as (SumRow & {
        value: number;
    })[];
    const pick = (cmp: (a: number, b: number) => boolean) => readings.reduce<SumRow & {
        value: number;
    } | null>((m, r) => !m || cmp(r.value, m.value) ? r : m, null);
    const low = pick((a, b) => a < b), high = pick((a, b) => a > b);
    const bestDay = daily.reduce<{
        day: string;
        value: number;
    } | null>((m, d) => !m || d.value > m.value ? d : m, null);
    const sumBetween = (a: number, b: number) => r2(past.filter((r) => r.at >= a && r.at < b).reduce((n, r) => n + (r.value ?? 0), 0));
    const wk = weekStart(now, tz), mo = monthStart(now, tz);
    const prevMonth = monthStart(mo - DAY, tz);
    const changeOver = (n: number) => {
        const edge = dayStart(now, tz) - (n - 1) * DAY;
        const before = past.findLast((r) => r.value !== null && r.at < edge) ?? past.find((r) => r.value !== null && r.at >= edge && r !== latestRow);
        return latestRow?.value !== null && latestRow && before ? r2(latestRow.value! - before.value!) : null;
    };
    const firstRow = past.find((r) => r.value !== null) ?? null;
    const stats = {
        days: logged.length,
        avg: logged.length ? r2(daily.reduce((n, d) => n + d.value, 0) / logged.length) : null,
        bestDay,
        low: low ? { value: low.value, at: low.at } : null,
        high: high ? { value: high.value, at: high.at } : null,
        first: firstRow && firstRow.value !== null ? { value: firstRow.value, at: firstRow.at } : null,
        week: sumBetween(wk, wk + 7 * DAY), lastWeek: sumBetween(wk - 7 * DAY, wk),
        lastWeekSoFar: sumBetween(wk - 7 * DAY, now - 7 * DAY),
        month: sumBetween(mo, monthEnd(now, tz)), lastMonth: sumBetween(prevMonth, mo),
        change7: changeOver(7), change30: changeOver(30), change90: changeOver(90),
    };
    const names = [...new Set([...(o.tags ?? []), ...past.map((r) => r.tag).filter((t): t is string => !!t)])];
    const tagStats = names.map((tag) => {
        const mine = past.filter((r) => r.tag === tag);
        const mineSeen = new Set(mine.filter((r) => r.value !== null).map((r) => dayKey(r.at, tz)));
        const last7 = Array.from({ length: 7 }, (_, i) => {
            const k = dayKey(dayStart(now, tz) - (6 - i) * DAY, tz);
            const vals = mine.filter((r) => dayKey(r.at, tz) === k);
            return r2(sums ? vals.reduce((n, r) => n + (r.value ?? 0), 0) : vals.findLast((r) => r.value !== null)?.value ?? 0);
        });
        const lastRow = mine.findLast((r) => r.value !== null) ?? null;
        const inR = mine.filter((r) => r.at >= from);
        const firstIn = inR.find((r) => r.value !== null) ?? null;
        return {
            tag,
            total: r2(inR.reduce((n, r) => n + (r.value ?? 0), 0)), count: inR.length,
            today: last7[6], streak: currentStreak(mineSeen, now, tz), best: bestStreak(mineSeen),
            last7, latest: lastRow ? { value: lastRow.value as number, at: lastRow.at } : null,
            change: lastRow && firstIn && firstIn !== lastRow ? r2((lastRow.value as number) - (firstIn.value as number)) : null,
            done: last7[6] !== 0,
        };
    });
    const tagSeries: Record<string, {
        day: string;
        at: number;
        last: number;
    }[]> = {};
    if (!sums)
        for (const tag of names) {
            const byDay = new Map<string, {
                at: number;
                last: number;
            }>();
            for (const r of inRange)
                if (r.tag === tag && r.value !== null)
                    byDay.set(dayKey(r.at, tz), { at: dayStart(r.at, tz), last: r.value });
            if (byDay.size)
                tagSeries[tag] = [...byDay.entries()].sort((a, b) => a[1].at - b[1].at).map(([day, b]) => ({ day, ...b }));
        }
    const hours = Array.from({ length: 24 }, () => 0);
    const hourOf = insights ? zoneHour(timeZone) : null;
    if (insights)
        for (const r of inRange) {
            const h = hourOf?.(r.at);
            hours[h !== undefined && h >= 0 && h < 24 ? h : Math.floor(((((r.at - tz) % DAY) + DAY) % DAY) / 3600)] += 1;
        }
    const tagDaily: Record<string, number[]> = {};
    if (sums && insights) {
        const index = new Map(series.map((s, i) => [s.day, i]));
        const size = new Map<string, number>();
        for (const r of inRange)
            if (r.tag)
                size.set(r.tag, (size.get(r.tag) ?? 0) + Math.abs(r.value ?? 0));
        const keep = size.size <= TAG_DAILY_MAX ? size
            : new Map([...size].sort((a, b) => b[1] - a[1]).slice(0, TAG_DAILY_MAX));
        for (const r of inRange) {
            const i = r.tag && keep.has(r.tag) ? index.get(dayKey(r.at, tz)) : undefined;
            if (i === undefined)
                continue;
            (tagDaily[r.tag!] ??= series.map(() => 0))[i] += r.value ?? 0;
        }
        for (const tag of Object.keys(tagDaily))
            tagDaily[tag] = tagDaily[tag].map(r2);
    }
    const withLast = series.filter((s) => s.last !== null);
    const change = withLast.length > 1 ? r2(withLast[withLast.length - 1].last! - withLast[0].last!) : null;
    return {
        sums, total: r2(total), count: inRange.length, today, goal, progress, left, start, reached,
        window, streak, best, latest: latestRow, series, tags, change, stats, tagStats, tagSeries, from,
        hours, tagDaily,
    };
}
export type TrackerSummary = ReturnType<typeof trackerSummary>;

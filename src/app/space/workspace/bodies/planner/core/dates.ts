import { fromYmd, toYmd } from "../../../DatePicker.tsx";
import { formatDate } from "../../../date-format.ts";
import { timeLabel } from "../../../TimePicker.tsx";
import { weekOffset, type WeekStart } from "../../../todo-prefs.ts";
export { fromYmd, toYmd };
export type PlannerView = "month" | "week" | "day";
const pad = (n: number) => String(n).padStart(2, "0");
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const weekOf = (d: Date, weekStart: WeekStart = 1) => addDays(startOfDay(d), -weekOffset(d, weekStart));
export function monthGridDays(anchor: Date, weekStart: WeekStart = 1): Date[] {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const start = weekOf(first, weekStart);
    const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    const weeks = Math.ceil(((last.getTime() - start.getTime()) / 86400000 + 1) / 7);
    return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
}
export function weekGridDays(anchor: Date, weekStart: WeekStart = 1): Date[] {
    const from = weekOf(anchor, weekStart);
    return Array.from({ length: 7 }, (_, i) => addDays(from, i));
}
export function weekdayLabels(weekStart: WeekStart = 1, style: "short" | "narrow" = "short"): string[] {
    const base = new Date(2024, 0, 7 + weekStart);
    return Array.from({ length: 7 }, (_, i) => formatDate(addDays(base, i), { weekday: style }));
}
export function stepAnchor(anchor: Date, view: PlannerView, dir: -1 | 1): Date {
    if (view === "day")
        return addDays(anchor, dir);
    if (view === "week")
        return addDays(anchor, 7 * dir);
    return new Date(anchor.getFullYear(), anchor.getMonth() + dir, 1);
}
export function isCurrentPeriod(anchor: Date, view: PlannerView, todayYmd: string, weekStart: WeekStart = 1): boolean {
    if (view === "day")
        return toYmd(anchor) === todayYmd;
    if (view === "month")
        return toYmd(anchor).slice(0, 7) === todayYmd.slice(0, 7);
    const days = weekGridDays(anchor, weekStart);
    return todayYmd >= toYmd(days[0]) && todayYmd <= toYmd(days[6]);
}
export function formatPeriodTitle(anchor: Date, view: PlannerView, weekStart: WeekStart = 1, compact = false): string {
    if (view === "month") {
        return formatDate(anchor, { month: compact ? "short" : "long", year: "numeric" });
    }
    if (view === "week") {
        const days = weekGridDays(anchor, weekStart);
        const a = days[0], b = days[6];
        const sameMonth = a.getMonth() === b.getMonth();
        const sameYear = a.getFullYear() === b.getFullYear();
        if (compact) {
            return sameMonth
                ? `${a.getDate()}–${b.getDate()} ${formatDate(b, { month: "short" })}`
                : `${formatDate(a, { day: "numeric", month: "short" })} – ${formatDate(b, { day: "numeric", month: "short" })}`;
        }
        return `${formatDate(a, { day: "numeric", ...(sameMonth ? {} : { month: "short" }), ...(sameYear ? {} : { year: "numeric" }) })} – ${formatDate(b, { day: "numeric", month: "short", year: "numeric" })}`;
    }
    return formatDate(anchor, compact
        ? { weekday: "short", day: "numeric", month: "short" }
        : { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
export function formatDayHeading(ymd: string): string {
    const d = fromYmd(ymd);
    return d ? formatDate(d, { weekday: "long", day: "numeric", month: "short" }) : ymd;
}
export function formatShortDay(ymd: string): string {
    const d = fromYmd(ymd);
    return d ? formatDate(d, { weekday: "short", day: "numeric", month: "short" }) : ymd;
}
export function isAnytime(dueAt: number | null | undefined): boolean {
    if (!dueAt)
        return true;
    const d = new Date(dueAt * 1000);
    return d.getHours() === 23 && d.getMinutes() === 59;
}
export function extractHm(dueAt: number | null | undefined): string {
    if (!dueAt || isAnytime(dueAt))
        return "";
    const d = new Date(dueAt * 1000);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function toDueAt(ymd: string, hm?: string): number {
    const d = fromYmd(ymd) ?? startOfDay(new Date());
    const match = hm ? /^(\d{1,2}):(\d{2})$/.exec(hm.trim()) : null;
    if (match) {
        d.setHours(Number(match[1]), Number(match[2]), 0, 0);
    }
    else {
        d.setHours(23, 59, 0, 0);
    }
    return Math.floor(d.getTime() / 1000);
}
export function moveDueAtToDay(dueAt: number | null | undefined, targetYmd: string): number {
    return toDueAt(targetYmd, extractHm(dueAt));
}
export function formatDueTime(dueAt: number | null | undefined): string {
    const hm = extractHm(dueAt);
    return hm ? timeLabel(hm) : "";
}
export function dayKeyOf(dueAt: number | null | undefined): string {
    return dueAt ? toYmd(new Date(dueAt * 1000)) : "";
}
export function sortDayItems<T extends {
    dueAt?: number | null;
    position?: number;
    id?: string;
}>(items: readonly T[]): T[] {
    return [...items].sort((a, b) => {
        const aAny = isAnytime(a.dueAt), bAny = isAnytime(b.dueAt);
        if (aAny !== bAny)
            return aAny ? 1 : -1;
        if (!aAny && !bAny && a.dueAt !== b.dueAt)
            return (a.dueAt ?? 0) - (b.dueAt ?? 0);
        return (a.position ?? 0) - (b.position ?? 0) || (a.id ?? "").localeCompare(b.id ?? "");
    });
}
export function groupByDay<T extends {
    dueAt?: number | null;
    position?: number;
    id?: string;
}>(items: readonly T[]): Map<string, T[]> {
    const map = new Map<string, T[]>();
    for (const item of items) {
        const key = dayKeyOf(item.dueAt);
        if (!key)
            continue;
        const bucket = map.get(key);
        if (bucket)
            bucket.push(item);
        else
            map.set(key, [item]);
    }
    for (const [k, list] of map)
        map.set(k, sortDayItems(list));
    return map;
}

import type { Item } from "./items.ts";
export const REMINDER_REPEATS = ["daily", "weekdays", "weekly", "biweekly", "monthly", "yearly"] as const;
export type ReminderRepeat = (typeof REMINDER_REPEATS)[number];
export const isReminderRepeat = (v: unknown): v is ReminderRepeat => (REMINDER_REPEATS as readonly unknown[]).includes(v);
export const REPEAT_WORDS: Record<ReminderRepeat, string> = {
    daily: "Every day", weekdays: "Weekdays", weekly: "Every week", biweekly: "Every 2 weeks", monthly: "Every month", yearly: "Every year",
};
export const REMINDER_EVERY_MAX = 99;
const EVERY_UNIT: Partial<Record<ReminderRepeat, [
    string,
    string
]>> = { daily: ["day", "days"], weekly: ["week", "weeks"], monthly: ["month", "months"], yearly: ["year", "years"] };
export const takesEvery = (r: unknown): boolean => typeof r === "string" && r in EVERY_UNIT;
export const everyOf = (repeat: unknown, every: unknown): number => takesEvery(repeat) && Number.isInteger(every) && (every as number) >= 2 && (every as number) <= REMINDER_EVERY_MAX ? every as number : 1;
export function repeatText(repeat: ReminderRepeat, every?: number | null): string {
    const n = everyOf(repeat, every), unit = EVERY_UNIT[repeat];
    return n > 1 && unit ? `Every ${n} ${unit[1]}` : REPEAT_WORDS[repeat];
}
export function listSection(sections: string[], value: string | null | undefined): string {
    return sections.find(s => s.toLowerCase() === value?.toLowerCase()) ?? sections[0];
}
export function routineStart(now: number, reset: "daily" | "weekly" | "monthly", tz = 0): number {
    const day = 86400;
    if (reset === "monthly") {
        const local = new Date((now - tz * 60) * 1000);
        return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) / 1000 + tz * 60;
    }
    let start = Math.floor((now - tz * 60) / day) * day + tz * 60;
    if (reset === "weekly")
        start -= ((Math.floor((start - tz * 60) / day) + 3) % 7) * day;
    return start;
}
export function dayOfMonthIn(at: number, zone = "UTC"): number {
    try {
        return Number(new Intl.DateTimeFormat("en-CA", { timeZone: zone, day: "numeric" }).format(new Date(at * 1000)));
    }
    catch {
        return new Date(at * 1000).getUTCDate();
    }
}
export function nextReminderAt(at: number, repeat: ReminderRepeat, now: number, zone = "UTC", dayOfMonth?: number, every?: number | null): number {
    const times = everyOf(repeat, every);
    let formatter: Intl.DateTimeFormat;
    try {
        formatter = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    }
    catch {
        formatter = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    }
    const wall = (ts: number) => {
        const parts = Object.fromEntries(formatter.formatToParts(new Date(ts * 1000)).map(p => [p.type, p.value]));
        return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second)) / 1000;
    };
    const DAY = 86400;
    const original = wall(at), nowWall = wall(now);
    const o = new Date(original * 1000);
    let target: number;
    if (repeat === "monthly" || repeat === "yearly") {
        const dom = dayOfMonth && dayOfMonth >= 1 && dayOfMonth <= 31 ? dayOfMonth : o.getUTCDate();
        const n = new Date(nowWall * 1000);
        const monthsBehind = (n.getUTCFullYear() - o.getUTCFullYear()) * 12 + (n.getUTCMonth() - o.getUTCMonth());
        const every = (repeat === "yearly" ? 12 : 1) * times;
        const at_ = (k: number) => {
            const y = o.getUTCFullYear(), m = o.getUTCMonth() + k * every;
            const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
            return Date.UTC(y, m, Math.min(dom, last), o.getUTCHours(), o.getUTCMinutes(), o.getUTCSeconds()) / 1000;
        };
        let k = Math.max(1, Math.floor(monthsBehind / every) - 1);
        while (at_(k) <= nowWall)
            k++;
        target = at_(k);
    }
    else if (repeat === "weekdays") {
        let t = original + Math.max(1, Math.floor((nowWall - original) / DAY)) * DAY;
        while (t <= nowWall || [0, 6].includes(new Date(t * 1000).getUTCDay()))
            t += DAY;
        target = t;
    }
    else {
        const step = (repeat === "weekly" ? 7 : repeat === "biweekly" ? 14 : 1) * times * DAY;
        target = original + Math.max(1, Math.floor((nowWall - original) / step) + 1) * step;
    }
    let next = target;
    for (let i = 0; i < 3; i++)
        next = target - (wall(next) - next);
    if (next <= now)
        next += DAY;
    return next;
}
const restoreWire = (row: Item): Record<string, unknown> => ({
    local_3e860f41a5ea: row.local_3e860f41a5ea, images: row.images, notes: row.notes, links: row.links, tags: row.tags, scheduledAt: row.scheduledAt, remindAt: row.remindAt, assignee: row.assignee, blockedBy: row.blockedBy, recurrence: row.recurrence,
    text: row.text, at: row.dueAt, qty: row.qty, section: row.section, day: row.day, slot: row.slot, priority: row.priority, doneAt: row.doneAt, position: row.position, repeat: row.repeat ?? null, timeZone: row.timeZone,
});
export function restoreListData(rows: Item[], rootId: string): Record<string, unknown> {
    const root = rows.find(row => row.id === rootId);
    if (!root)
        return { items: [] };
    const build = (row: Item, seen: Set<string>): Record<string, unknown> => ({ ...restoreWire(row), children: rows.filter(child => child.parentId === row.id && !seen.has(child.id)).map(child => build(child, new Set([...seen, child.id]))) });
    return { ...(root.parentId ? { under: root.parentId } : {}), items: [build(root, new Set([root.id]))] };
}
export function restoreListJob(rows: Item[], rootId: string, send: (data: Record<string, unknown>) => Promise<{
    items?: Item[];
} | null>, link?: (id: string, blockedBy: string[]) => Promise<boolean>): () => Promise<boolean> {
    const root = rows.find(row => row.id === rootId), ids = new Map<string, string>(), original = new Set(rows.map(row => row.id));
    const jobs: {
        parentId: string | null;
        rows: Item[];
        offset: number;
    }[] = root ? [{ parentId: root.parentId, rows: [root], offset: 0 }] : [];
    let index = 0, edge = 0;
    return async () => {
        if (!root)
            return false;
        while (index < jobs.length) {
            const job = jobs[index], batch = job.rows.slice(job.offset, job.offset + 8);
            const parent = job.parentId ? (ids.get(job.parentId) ?? job.parentId) : null;
            const made = await send({ ...parent ? { under: parent } : {}, items: batch.map(row => ({ ...restoreWire(row), blockedBy: row.blockedBy?.filter(id => !original.has(id)) })) });
            if (!made?.items || made.items.length !== batch.length)
                return false;
            batch.forEach((row, n) => ids.set(row.id, made.items![n].id));
            job.offset += batch.length;
            for (const row of batch) {
                const children = rows.filter(child => child.parentId === row.id && !ids.has(child.id));
                if (children.length)
                    jobs.push({ parentId: row.id, rows: children, offset: 0 });
            }
            if (job.offset >= job.rows.length)
                index++;
        }
        const linked = rows.filter(row => row.blockedBy?.some(id => original.has(id)));
        while (edge < linked.length) {
            const row = linked[edge];
            if (!link || !await link(ids.get(row.id)!, row.blockedBy!.map(id => ids.get(id) ?? id)))
                return false;
            edge++;
        }
        return true;
    };
}

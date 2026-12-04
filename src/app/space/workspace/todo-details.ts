import { cleanListImages } from "./list-images.ts";
export type TaskRecurrence = {
    every: number;
    unit: 'day' | 'week';
    afterCompletion: boolean;
    weekdays: number[];
    timeZone: string;
};
export type TaskDetails = {
    images?: string[];
    notes?: string;
    links?: string[];
    tags?: string[];
    scheduledAt?: number | null;
    remindAt?: number | null;
    assignee?: string | null;
    blockedBy?: string[];
    recurrence?: TaskRecurrence | null;
    nextAt?: number | null;
    history?: number[];
    completionCount?: number;
};
export const LIST_NOUNS: Readonly<Record<string, readonly [
    string,
    string
]>> = {
    grocery: ["item", "items"], packing: ["item", "items"], assignments: ["assignment", "assignments"],
    project: ["card", "cards"], chores: ["chore", "chores"],
};
export const TASK_NOUN = ["task", "tasks"] as const;
export const listNoun = (preset?: string | null): readonly [
    string,
    string
] => (preset && Object.hasOwn(LIST_NOUNS, preset) ? LIST_NOUNS[preset] : TASK_NOUN);
export const articleOf = (noun: string) => (/^[aeiou]/i.test(noun) ? "an" : "a");
export function inListWords(text: string, noun: readonly [
    string,
    string
]): string {
    if (noun[0] === "task")
        return text;
    const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
    return text.replace(/\b([Aa]) task\b/g, (_, a: string) => `${a === "A" ? cap(articleOf(noun[0])) : articleOf(noun[0])} ${noun[0]}`)
        .replace(/\bTasks\b/g, cap(noun[1])).replace(/\btasks\b/g, noun[1]).replace(/\bTask\b/g, cap(noun[0])).replace(/\btask\b/g, noun[0]);
}
export const TASK_GROUPS = [
    { name: 'Task details', ids: ['subtasks', 'notes', 'qty', 'images'] },
    { name: 'Dates & repeat', ids: ['due', 'schedule', 'remind', 'routine'] },
    { name: 'Organization', ids: ['sections', 'priority', 'tags', 'assign', 'dependencies', 'progress'] }
];
export function cleanRecurrence(v: unknown): TaskRecurrence | null {
    if (v === null)
        return null;
    if (!v || typeof v !== 'object')
        throw Error('Choose a valid repeat schedule.');
    const r = v as TaskRecurrence;
    if (!Number.isInteger(r.every) || r.every < 1 || r.every > 365 || !['day', 'week'].includes(r.unit) || typeof r.afterCompletion !== 'boolean' || !Array.isArray(r.weekdays) || r.weekdays.length > 7 || r.weekdays.some(d => !Number.isInteger(d) || d < 0 || d > 6))
        throw Error('Choose days or an interval between 1 and 365.');
    if (typeof r.timeZone !== 'string')
        throw Error('Choose a valid time zone.');
    try {
        new Intl.DateTimeFormat('en', { timeZone: r.timeZone });
    }
    catch {
        throw Error('Choose a valid time zone.');
    }
    return { every: r.every, unit: r.unit, afterCompletion: r.afterCompletion, weekdays: [...new Set(r.weekdays)].sort(), timeZone: r.timeZone };
}
export function cleanTaskPatch(data: Record<string, unknown>, features: readonly string[]): TaskDetails {
    const out: TaskDetails = {};
    if (features.includes('images') && data.images !== undefined)
        out.images = cleanListImages(data.images);
    const strings = (value: unknown, max: number, length: number): string[] => {
        if (!Array.isArray(value) || value.length > max || value.some(x => typeof x !== 'string' || x.length > length))
            throw Error(`Use up to ${max} values, each under ${length} characters.`);
        return [...new Set((value as string[]).map(x => x.trim()).filter(Boolean))];
    };
    if (features.includes('notes')) {
        if (data.notes !== undefined) {
            if (typeof data.notes !== 'string' || data.notes.length > 6000)
                throw Error('Notes can contain up to 6,000 characters.');
            out.notes = data.notes;
        }
        if (data.links !== undefined) {
            out.links = strings(data.links, 8, 1000);
            for (const link of out.links) {
                let url: URL;
                try {
                    url = new URL(link);
                }
                catch {
                    throw Error('Use complete https:// or http:// links.');
                }
                if (!['https:', 'http:'].includes(url.protocol))
                    throw Error('Use complete https:// or http:// links.');
            }
        }
    }
    if (features.includes('tags') && data.tags !== undefined)
        out.tags = strings(data.tags, 8, 24);
    for (const [module, key] of [['schedule', 'scheduledAt'], ['remind', 'remindAt']] as const)
        if (features.includes(module) && data[key] !== undefined) {
            const n = data[key];
            if (n !== null && (typeof n !== 'number' || !Number.isSafeInteger(n) || n <= 0 || n > 253402300799))
                throw Error('Choose a valid date and time.');
            out[key] = n as number | null;
        }
    if (features.includes('assign') && data.assignee !== undefined) {
        if (data.assignee !== null && (typeof data.assignee !== 'string' || data.assignee.length > 128))
            throw Error('Choose someone with access to this list.');
        out.assignee = data.assignee as string | null;
    }
    if (features.includes('dependencies') && data.blockedBy !== undefined)
        out.blockedBy = strings(data.blockedBy, 20, 128);
    if (features.includes('routine') && data.recurrence !== undefined)
        out.recurrence = cleanRecurrence(data.recurrence);
    return out;
}
export function dependencyError(id: string, dependencies: readonly string[], rows: readonly ({
    id: string;
    blockedBy?: string[];
})[]): string | null {
    const graph = new Map(rows.map(r => [r.id, r.blockedBy ?? []]));
    graph.set(id, [...dependencies]);
    for (const target of dependencies) {
        if (target === id)
            return 'A task cannot depend on itself.';
        if (!rows.some(r => r.id === target))
            return 'Dependencies must be existing tasks in this list.';
    }
    const visiting = new Set<string>(), visited = new Set<string>();
    const cycle = (key: string): boolean => {
        if (visiting.has(key))
            return true;
        if (visited.has(key))
            return false;
        visiting.add(key);
        for (const target of graph.get(key) ?? [])
            if (cycle(target))
                return true;
        visiting.delete(key);
        visited.add(key);
        return false;
    };
    return cycle(id) ? 'These dependencies would create a loop.' : null;
}
export function nextTaskAt(at: number, r: TaskRecurrence, now: number): number {
    const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: r.timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    const wall = (ts: number) => { const p = Object.fromEntries(formatter.formatToParts(new Date(ts * 1000)).map(p => [p.type, p.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) / 1000; };
    const origin = wall(r.afterCompletion ? now : at), current = wall(now), step = r.every * (r.unit === 'week' ? 7 : 1) * 86400;
    let target = origin + Math.max(1, Math.floor((current - origin) / step) + 1) * step;
    if (r.weekdays.length) {
        const start = origin - ((new Date(origin * 1000).getUTCDay() + 6) % 7) * 86400;
        const candidate = new Date((Math.max(origin, current) + 86400) * 1000);
        candidate.setUTCHours(new Date(origin * 1000).getUTCHours(), new Date(origin * 1000).getUTCMinutes(), new Date(origin * 1000).getUTCSeconds(), 0);
        target = candidate.getTime() / 1000;
        for (let n = 0; n < 2560; n++, target += 86400)
            if (r.weekdays.includes(new Date(target * 1000).getUTCDay()) && Math.floor((target - start) / (7 * 86400)) % r.every === 0)
                break;
    }
    let instant = target;
    for (let n = 0; n < 3; n++)
        instant = target - (wall(instant) - instant);
    return instant > now ? instant : instant + 3600;
}
export function taskDone(item: {
    done: boolean;
    nextAt?: number | null;
    recurrence?: TaskRecurrence | null;
}, now: number): boolean {
    return item.recurrence && item.nextAt ? item.done && now < item.nextAt : item.done;
}

export type ReminderOrder = {
    rank: number;
    at: number | null;
};
type Row = {
    id: string;
    dueAt: number | null;
    position: number;
    reminderOrder?: ReminderOrder;
};
export function reminderRank(row: Row): number {
    const order = row.reminderOrder;
    return order && order.at === row.dueAt && Number.isFinite(order.rank) ? order.rank : row.dueAt ?? row.position;
}
export function compareReminders(a: Row, b: Row): number {
    return reminderRank(a) - reminderRank(b) || a.position - b.position || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
export function moveReminder<T extends Row>(rows: T[], id: string, anchor: string, below: boolean): T[] | null {
    const source = rows.find(row => row.id === id);
    if (!source || id === anchor)
        return null;
    const sorted = [...rows].sort(compareReminders), peers = sorted.filter(row => row.id !== id);
    const index = peers.findIndex(row => row.id === anchor);
    if (index < 0)
        return null;
    const slot = index + Number(below), lo = peers[slot - 1], hi = peers[slot];
    const lower = lo ? reminderRank(lo) : reminderRank(hi) - 2;
    const upper = hi ? reminderRank(hi) : lower + 2;
    const rank = lower + (upper - lower) / 2;
    if (rank > lower && rank < upper)
        return [{ ...source, reminderOrder: { rank, at: source.dueAt } }];
    const slots: number[] = [];
    for (const row of sorted)
        slots.push(Math.max(reminderRank(row), (slots.at(-1) ?? -Infinity) + .001));
    peers.splice(slot, 0, source);
    return peers.map((row, i) => ({ ...row, reminderOrder: { rank: slots[i], at: row.dueAt } }));
}
export function reminderGroup(row: {
    done: boolean;
    dueAt: number | null;
    lead?: number;
    leads?: number[];
}, now: number, zone?: string, offset = 0): string {
    if (row.done)
        return "done";
    if (!row.dueAt)
        return "none";
    if (row.dueAt < now)
        return "overdue";
    const day = (at: number) => {
        if (zone) {
            const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date(at * 1000));
            const value = (type: string) => Number(parts.find(p => p.type === type)!.value);
            return Date.UTC(value("year"), value("month") - 1, value("day")) / 86400000;
        }
        return Math.floor((at - offset) / 86400);
    };
    const ahead = day(row.dueAt) - day(now);
    if (ahead < 1)
        return "today";
    if (ahead < 2)
        return "tomorrow";
    const lead = row.leads ? Math.max(0, ...row.leads) : row.lead;
    if (lead && row.dueAt - lead <= now)
        return "coming";
    return ahead < 7 ? "week" : "later";
}

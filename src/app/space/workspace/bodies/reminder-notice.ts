export type DueReminder = {
    id: string;
    text: string;
    dueAt: number | null;
    done: boolean;
};
export const reminderOccurrenceKey = (item: Pick<DueReminder, "id" | "dueAt">) => JSON.stringify([item.id, item.dueAt]);
function savedReminder(item: DueReminder) {
    return !!item.id && !item.id.startsWith("tmp_") && item.dueAt !== null && Number.isFinite(item.dueAt) && item.dueAt > 0;
}
export function dueReminders<T extends DueReminder>(items: readonly T[], nowS: number, dismissed: ReadonlySet<string>): T[] {
    if (!Number.isFinite(nowS))
        return [];
    return items.filter(item => savedReminder(item) && !item.done && item.dueAt! <= nowS && !dismissed.has(reminderOccurrenceKey(item)))
        .sort((a, b) => a.dueAt! - b.dueAt! || a.id.localeCompare(b.id));
}
export function dismissDueReminders(items: readonly DueReminder[], nowS: number, dismissed: ReadonlySet<string>): Set<string> {
    const current = new Set(items.filter(savedReminder).map(reminderOccurrenceKey));
    const next = new Set([...dismissed].filter(key => current.has(key)));
    for (const item of dueReminders(items, nowS, dismissed))
        next.add(reminderOccurrenceKey(item));
    return next;
}

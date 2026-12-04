import type { Item } from "./items.ts";
import { storedListImage } from "./list-images.ts";
import { PRIORITIES } from "./tools.ts";
export type CopyModules = {
    due?: boolean;
    priority?: boolean;
    qty?: boolean;
    sections?: boolean;
    tags?: boolean;
    notes?: boolean;
    images?: boolean;
    reminder?: boolean;
};
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const copyDay = (d: Date) => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
export const copyClock = (d: Date) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "AM" : "PM"}`;
export function copyListText(name: string, items: readonly Item[], done: (item: Item) => boolean, on: CopyModules = {}): string {
    const children = new Map<string | null, Item[]>(), seen = new Set<string>(), ids = new Set(items.map((item) => item.id));
    for (const item of items) {
        const parent = item.parentId && ids.has(item.parentId) ? item.parentId : null;
        children.set(parent, [...(children.get(parent) ?? []), item]);
    }
    for (const siblings of children.values())
        siblings.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
    const lines = [`*${name}* — ${items.filter(done).length} of ${items.length} done`];
    if (items.length)
        lines.push("");
    const walk = (item: Item, depth: number) => {
        if (seen.has(item.id))
            return;
        seen.add(item.id);
        const pad = " ".repeat(depth * 4), under = " ".repeat(depth * 4 + 4);
        const when = item.dueAt && (on.due || on.reminder) ? new Date(item.dueAt * 1000) : null;
        const details = [
            when ? (on.reminder ? `${copyDay(when)}, ${copyClock(when)}` : `Due ${copyDay(when)}`) : "",
            on.priority && item.priority ? PRIORITIES.find((p) => p.n === item.priority)?.name ?? "" : "",
            on.qty && item.qty ? item.qty : "",
            on.sections && item.section ? item.section : "",
            on.tags && item.tags?.length ? item.tags.map((tag) => `#${tag}`).join(" ") : ""
        ].filter(Boolean);
        lines.push(`${pad}${done(item) ? "☑" : "☐"} ${item.text}${details.length ? ` — ${details.join(" · ")}` : ""}`);
        if (on.notes) {
            for (const line of (item.notes ?? "").split("\n"))
                if (line.trim())
                    lines.push(`${under}${line.trimEnd()}`);
            for (const link of item.links ?? [])
                lines.push(`${under}${link}`);
        }
        if (on.images) {
            const images = item.images ?? [];
            for (const image of images)
                if (!storedListImage(image))
                    lines.push(`${under}${image}`);
            const uploads = images.filter((image) => storedListImage(image)).length;
            if (uploads)
                lines.push(`${under}${uploads} image${uploads === 1 ? "" : "s"} attached`);
        }
        for (const child of children.get(item.id) ?? [])
            walk(child, depth + 1);
    };
    for (const item of children.get(null) ?? [])
        walk(item, 0);
    return lines.join("\n");
}

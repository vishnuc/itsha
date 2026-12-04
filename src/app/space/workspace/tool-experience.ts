export const searchText = (value: string) => value.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase();
export function matchesQuery(query: string, ...values: (string | number | null | undefined)[]) {
    const haystack = searchText(values.filter(value => value != null).join(" "));
    return searchText(query).trim().split(/\s+/).every(word => haystack.includes(word));
}
export function matchingItemIds<T extends {
    id: string;
    parentId?: string | null;
    text: string;
}>(items: T[], query: string) {
    const found = new Set(items.filter(item => matchesQuery(query, item.text)).map(item => item.id));
    const result = new Set(found);
    const byId = new Map(items.map(item => [item.id, item]));
    for (const item of items) {
        const visited = new Set<string>([item.id]);
        let parent = item.parentId;
        while (parent && !visited.has(parent)) {
            visited.add(parent);
            if (found.has(item.id))
                result.add(parent);
            if (found.has(parent))
                result.add(item.id);
            parent = byId.get(parent)?.parentId;
        }
    }
    return result;
}
export type ToolSort = "recent" | "name" | "favourites";
export function findTools<T extends {
    name: string;
    favourite: boolean;
    createdAt: number;
}>(tools: T[], query: string, sort: ToolSort) {
    return tools.filter(tool => matchesQuery(query, tool.name)).sort((a, b) => (sort === "favourites" ? Number(b.favourite) - Number(a.favourite) : 0)
        || (sort === "name" ? a.name.localeCompare(b.name, undefined, { numeric: true }) : b.createdAt - a.createdAt)
        || a.name.localeCompare(b.name));
}
export function csvText(rows: (string | number | null | undefined)[][]) {
    return "\uFEFF" + rows.map(row => row.map(value => {
        let text = String(value ?? "");
        if (typeof value === "string" && /^[\s\u0000-\u001f]*[=+@-]/u.test(text))
            text = "'" + text;
        return `"${text.replaceAll('"', '""')}"`;
    }).join(",")).join("\r\n");
}
export function csvTime(ts: number | null | undefined): string {
    if (ts === null || ts === undefined || !Number.isFinite(ts))
        return "";
    const d = new Date(ts * 1000), two = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}
export function downloadText(name: string, text: string, mime = "text/plain;charset=utf-8") {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").slice(0, 120);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

import { formatDate } from "../../date-format.ts";
import { voiceLabel, type NoteAudio } from "../../../../../local/adapters/unit_6dcd04af9482eeee.ts";
import { isTableAt, parseTable, tableEnd, tableSummary, tableText, type Table } from "./table.ts";
export type Page = {
    id: string;
    text: string;
    colour: string | null;
    pinned?: boolean;
    createdAt: number;
    updatedAt: number;
    audio?: NoteAudio | null;
    position?: number;
};
export const displayTitle = (p: Pick<Page, "text" | "audio">) => (p.text.trim() ? noteTitle(p.text) : p.audio ? voiceLabel(p.audio.ms) : "Untitled");
const KEEP_SPACE = /^(?:\s*(?:[-*+]|\d+[.)])|[^\s#|>][^:\n]{0,39}:)$/;
export const cleanPage = (text: string) => text.replace(/\r\n/g, "\n").replace(/^(.*?)[ \t]+$/gm, (_, line: string) => KEEP_SPACE.test(line) ? `${line} ` : line)
    .trimStart().replace(/\n\s*$/, "").replace(/^(\s*[-*+]\s+\[[ xX]\])$/gm, "$1 ");
const MARKER = /^\s*(?:#{1,6}\s+|[-*+]\s+\[[ xX]\]\s+|[-*+•]\s+|\d+[.)]\s+|>\s?)/;
export const stripMarker = (line: string) => line.replace(MARKER, "").replace(/\*\*|__|~~|`/g, "").trim();
export function noteTitle(text: string): string {
    const lines = text.split("\n");
    if (isTableAt(lines, 0))
        return tableSummary(parseTable(lines.slice(0, tableEnd(lines, 0)))).slice(0, 80);
    const first = lines[0] ?? "";
    return stripMarker(first).slice(0, 80) || "Untitled";
}
export const clip = (text: string, n = 28) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);
export function hasTitle(text: string): boolean {
    const lines = text.split("\n");
    if (lines.filter((l) => l.trim()).length < 2)
        return false;
    const first = lines[0] ?? "";
    return first.trim().length <= 80 && !/^\s*([-*+•]\s|\d+[.)]\s|>|\||`{3,}|~{3,})/.test(first);
}
export function splitNote(text: string): {
    title: string;
    body: string;
} {
    if (!hasTitle(text))
        return { title: "", body: text };
    const at = text.indexOf("\n");
    return { title: text.slice(0, at), body: text.slice(at + 1) };
}
export const joinNote = (title: string, body: string) => (title.trim() ? `${title}\n${body}` : body);
export type Line = {
    kind: "blank";
    i: number;
} | {
    kind: "heading";
    i: number;
    level: number;
    text: string;
} | {
    kind: "task";
    i: number;
    done: boolean;
    text: string;
    indent: number;
} | {
    kind: "bullet";
    i: number;
    text: string;
    indent: number;
    mark: string;
} | {
    kind: "quote";
    i: number;
    text: string;
} | {
    kind: "rule";
    i: number;
} | {
    kind: "para";
    i: number;
    text: string;
} | {
    kind: "code";
    i: number;
    text: string;
    language: string;
} | {
    kind: "table";
    i: number;
    end: number;
    table: Table;
};
const HEADING = /^(#{1,6})\s+(.*)$/;
const TASK = /^(\s*)[-*+]\s+\[([ xX])\]\s?(.*)$/;
const BULLET = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
export function parseLines(text: string, from = 0): Line[] {
    const out: Line[] = [];
    const lines = text.split("\n");
    for (let i = from; i < lines.length; i++) {
        const l = lines[i];
        const fence = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(l);
        if (fence) {
            const start = i, content: string[] = [];
            for (i++; i < lines.length; i++) {
                const close = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(lines[i]);
                if (close && close[1][0] === fence[1][0] && close[1].length >= fence[1].length)
                    break;
                content.push(lines[i]);
            }
            out.push({ kind: "code", i: start, text: content.join("\n"), language: fence[2].trim() });
            continue;
        }
        if (!l.trim()) {
            out.push({ kind: "blank", i });
            continue;
        }
        if (isTableAt(lines, i)) {
            const end = tableEnd(lines, i);
            out.push({ kind: "table", i, end, table: parseTable(lines.slice(i, end)) });
            i = end - 1;
            continue;
        }
        let m = HEADING.exec(l);
        if (m) {
            out.push({ kind: "heading", i, level: m[1].length, text: m[2].trim() });
            continue;
        }
        m = TASK.exec(l);
        if (m) {
            out.push({ kind: "task", i, done: m[2] !== " ", text: m[3], indent: Math.min(3, Math.floor(m[1].length / 2)) });
            continue;
        }
        if (RULE.test(l)) {
            out.push({ kind: "rule", i });
            continue;
        }
        m = BULLET.exec(l);
        if (m) {
            out.push({ kind: "bullet", i, text: m[3], indent: Math.min(3, Math.floor(m[1].length / 2)), mark: /\d/.test(m[2]) ? m[2] : "•" });
            continue;
        }
        m = QUOTE.exec(l);
        if (m) {
            out.push({ kind: "quote", i, text: m[1] });
            continue;
        }
        out.push({ kind: "para", i, text: l });
    }
    return out;
}
export function toggleTick(text: string, i: number): string | null {
    if (!parseLines(text).some(l => l.kind === "task" && l.i === i))
        return null;
    const lines = text.split("\n");
    const m = TASK.exec(lines[i] ?? "");
    if (!m)
        return null;
    lines[i] = lines[i].replace(/\[([ xX])\]/, m[2] === " " ? "[x]" : "[ ]");
    return lines.join("\n");
}
export function progress(text: string): {
    done: number;
    total: number;
} | null {
    let done = 0, total = 0;
    for (const l of parseLines(text)) {
        if (l.kind === "task") {
            total++;
            if (l.done)
                done++;
        }
    }
    return total ? { done, total } : null;
}
const plainInline = (t: string) => t
    .replace(/!?\[([^\]\n]*)\]\(https?:\/\/[^\s)]+\)/g, "$1")
    .replace(/\*([^*\s][^*\n]*)\*/g, "$1")
    .replace(/(^|[^\p{L}\p{N}_])_([^_\s][^_\n]*)_(?![\p{L}\p{N}_])/gu, "$1$2");
export function previewText(text: string, n = 140): string {
    for (const l of parseLines(text, hasTitle(text) ? 1 : 0)) {
        if (l.kind === "blank" || l.kind === "heading" || l.kind === "rule")
            continue;
        if (l.kind === "table")
            return tableSummary(l.table).slice(0, n);
        const t = plainInline(stripMarker(l.text)).trim();
        if (t)
            return t.slice(0, n);
    }
    return "";
}
export function countWords(text: string): number {
    let n = 0;
    const words = (t: string) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    for (const line of parseLines(text)) {
        if (line.kind === "table") {
            n += words(tableText(line.table));
            continue;
        }
        if (!("text" in line))
            continue;
        const t = line.kind === "code" ? line.text : stripMarker(line.text);
        if (t)
            n += words(t);
    }
    return n;
}
const EMPTY_FIELD = /^\s*[A-Za-z][A-Za-z ]{0,23}:\s*$/;
export function countOwnWords(text: string, frame?: string): number {
    if (!frame?.trim())
        return countWords(text);
    const left = new Map<string, number>(), labels = new Set<string>();
    for (const line of frame.split("\n")) {
        const t = line.trim();
        if (!t)
            continue;
        left.set(t, (left.get(t) ?? 0) + 1);
        if (EMPTY_FIELD.test(t))
            labels.add(t);
    }
    const own = text.split("\n").map((line) => {
        const t = line.trim(), n = left.get(t);
        if (n) {
            left.set(t, n - 1);
            return "";
        }
        const label = [...labels].find((l) => t.startsWith(l));
        return label ? t.slice(label.length) : line;
    });
    return countWords(own.join("\n"));
}
export const withoutEmptyFields = (text: string) => text.split("\n").map((l, i) => (i && EMPTY_FIELD.test(l) ? "" : l)).join("\n");
export const readMinutes = (words: number) => (words >= 200 ? Math.max(1, Math.round(words / 238)) : null);
const DAY = 86400000;
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export function dateGroup(sec: number, now = Date.now()): string {
    const t = sec * 1000, today = startOfDay(now);
    if (t >= today)
        return "Today";
    if (t >= today - DAY)
        return "Yesterday";
    if (t >= today - 7 * DAY)
        return "Previous 7 days";
    if (t >= today - 30 * DAY)
        return "Previous 30 days";
    const d = new Date(t);
    return d.getFullYear() === new Date(now).getFullYear()
        ? formatDate(d, { month: "long" }) : formatDate(d, { month: "long", year: "numeric" });
}
export function rowDate(sec: number, now = Date.now()): string {
    const t = sec * 1000, today = startOfDay(now), d = new Date(t);
    if (t >= today)
        return formatDate(d, { hour: "numeric", minute: "2-digit" });
    if (t >= today - DAY)
        return "Yesterday";
    if (t >= today - 6 * DAY)
        return formatDate(d, { weekday: "long" });
    return new Date(now).getFullYear() === d.getFullYear()
        ? formatDate(d, { day: "numeric", month: "short" }) : formatDate(d, { day: "numeric", month: "short", year: "numeric" });
}
export function editedLabel(sec: number, now = Date.now()): string {
    const s = Math.max(0, Math.round(now / 1000 - sec));
    if (s < 45)
        return "Edited just now";
    if (s < 3600) {
        const m = Math.max(1, Math.round(s / 60));
        return `Edited ${m} min ago`;
    }
    return `Edited ${rowDate(sec, now)}`;
}
export const wallGap = (w: number) => (w < 560 ? 8 : 12);
export function wallCols(w: number): number {
    if (w <= 0)
        return 2;
    if (w < 280)
        return 1;
    const g = wallGap(w);
    return Math.max(2, Math.floor((w - 20 + g) / (200 + g)));
}
export const cardLineCap = (cols: number, colWidth: number) => (cols <= 2 && colWidth < 200 ? 8 : 12);
export const linesOf = (text: string, chars: number) => Math.max(1, Math.ceil(text.length / Math.max(8, chars)));
export function estimateCard(p: Page, colWidth: number, cap: number): number {
    const inner = colWidth - 28;
    const bodyChars = Math.floor(inner / 6.9), titleChars = Math.floor(inner / 8.1);
    const titled = hasTitle(p.text);
    let h = 24 + (p.audio ? 40 : 0);
    if (titled)
        h += Math.min(2, linesOf(noteTitle(p.text), titleChars)) * 20 + 4;
    let used = 0, checked = 0;
    for (const l of parseLines(p.text, titled ? 1 : 0)) {
        if (used >= cap)
            break;
        if (l.kind === "blank" || l.kind === "rule")
            continue;
        if (l.kind === "task" && l.done) {
            checked++;
            continue;
        }
        if (l.kind === "table") {
            const rows = Math.min(cap - used, l.table.rows.length);
            used += rows;
            h += 8;
            continue;
        }
        const t = "text" in l ? stripMarker(l.text) : "";
        const n = Math.min(cap - used, linesOf(t, l.kind === "task" || l.kind === "bullet" ? bodyChars - 3 : bodyChars));
        used += n;
    }
    h += used * 20;
    if (checked)
        h += 22;
    return h;
}
export function placeCards(pages: Page[], cols: number, colWidth: number, estimate?: (p: Page) => number): string[][] {
    const out: string[][] = Array.from({ length: cols }, () => []);
    const h = new Array<number>(cols).fill(0);
    const cap = cardLineCap(cols, colWidth);
    const size = estimate ?? ((p: Page) => estimateCard(p, colWidth, cap));
    for (const p of pages) {
        let c = 0;
        for (let k = 1; k < cols; k++)
            if (h[k] < h[c] - 1)
                c = k;
        out[c].push(p.id);
        h[c] += size(p) + 10;
    }
    return out;
}
export const wallKey = (p: Page) => p.position ?? p.createdAt;
export const wallSort = (pages: Page[]) => [...pages].sort((a, b) => wallKey(b) - wallKey(a) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
export function wallMove(group: Page[], moving: Page, slot: number, now: number): Map<string, number> {
    const above = group[slot - 1], below = group[slot];
    const hi = above ? wallKey(above) : Math.max(now, below ? wallKey(below) + 2 : now);
    const lo = below ? wallKey(below) : hi - 2;
    const at = (lo + hi) / 2;
    if (Number.isFinite(at) && lo < at && at < hi)
        return new Map([[moving.id, at]]);
    const order = [...group];
    order.splice(slot, 0, moving);
    return new Map(order.map((p, k) => [p.id, (order.length - 1 - k) * 1024]));
}
export type NoteSort = "edited" | "created" | "title";
export const NOTE_SORTS: {
    id: NoteSort;
    name: string;
}[] = [
    { id: "edited", name: "Date edited" }, { id: "created", name: "Date created" }, { id: "title", name: "Title" }
];
export const isNoteSort = (v: unknown): v is NoteSort => v === "edited" || v === "created" || v === "title";
export function sortPages(pages: Page[], sort: NoteSort): Page[] {
    const rows = [...pages];
    if (sort === "title")
        rows.sort((a, b) => noteTitle(a.text).localeCompare(noteTitle(b.text), undefined, { sensitivity: "base", numeric: true }));
    else if (sort === "created")
        rows.sort((a, b) => b.createdAt - a.createdAt);
    else
        rows.sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt);
    return rows;
}

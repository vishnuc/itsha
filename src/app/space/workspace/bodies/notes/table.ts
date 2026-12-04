export type Table = {
    head: boolean;
    rows: string[][];
};
export type Segment = {
    kind: "text";
    text: string | null;
} | {
    kind: "table";
    raw: string;
    table: Table;
};
const ZW = "\u200B";
const SEP = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;
export function cellsOf(line: string): string[] {
    let s = line.trim();
    if (s.startsWith("|"))
        s = s.slice(1);
    if (s.endsWith("|") && !s.endsWith("\\|"))
        s = s.slice(0, -1);
    return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}
export function isTableAt(lines: string[], i: number): boolean {
    const l = lines[i], next = lines[i + 1];
    if (l === undefined || next === undefined || !l.includes("|") || !SEP.test(next))
        return false;
    const n = cellsOf(l).length;
    if (n !== cellsOf(next).length)
        return false;
    return n > 1 || /^\s*\|.*\|\s*$/.test(l);
}
export function tableEnd(lines: string[], i: number): number {
    let j = i + 2;
    while (j < lines.length && lines[j].includes("|") && lines[j].trim())
        j++;
    return j;
}
export function parseTable(lines: string[]): Table {
    const header = cellsOf(lines[0]);
    const body = lines.slice(2).map(cellsOf);
    const cols = Math.max(header.length, ...body.map((r) => r.length), 1);
    const fit = (r: string[]) => Array.from({ length: cols }, (_, k) => (r[k] ?? "").replace(new RegExp(ZW, "g"), ""));
    const head = !header.every((c) => !c.trim());
    const rows = head ? [fit(header), ...body.map(fit)] : body.map(fit);
    return { head, rows: rows.length ? rows : [fit([])] };
}
const esc = (c: string) => c.replace(/\r?\n/g, " ").replace(/\|/g, "\\|").replace(new RegExp(ZW, "g"), "");
export function serializeTable(t: Table): string {
    const cols = Math.max(1, ...t.rows.map((r) => r.length));
    const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
    const fill = (r: string[]) => Array.from({ length: cols }, (_, k) => esc(r[k] ?? ""));
    const typed = fill(t.rows[0]);
    const head = !t.head ? fill([]) : typed.some((c) => c.trim()) ? typed : typed.map((c, k) => (k ? c : ZW));
    const body = t.head ? t.rows.slice(1) : t.rows;
    return [line(head), `|${Array.from({ length: cols }, () => " --- ").join("|")}|`, ...body.map((r) => line(fill(r)))].join("\n");
}
export function segments(body: string): Segment[] {
    const lines = body.split("\n");
    const out: Segment[] = [];
    let run: string[] | null = null;
    let fence: string | null = null;
    for (let i = 0; i < lines.length;) {
        const marker = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(lines[i]);
        if (marker && !fence) {
            fence = marker[1];
            (run ??= []).push(lines[i++]);
            continue;
        }
        if (marker && fence && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) {
            fence = null;
            (run ??= []).push(lines[i++]);
            continue;
        }
        if (!fence && isTableAt(lines, i)) {
            out.push({ kind: "text", text: run ? run.join("\n") : null });
            run = null;
            const end = tableEnd(lines, i);
            out.push({ kind: "table", raw: lines.slice(i, end).join("\n"), table: parseTable(lines.slice(i, end)) });
            i = end;
        }
        else {
            (run ??= []).push(lines[i]);
            i++;
        }
    }
    out.push({ kind: "text", text: run ? run.join("\n") : null });
    return out;
}
export const joinSegments = (segs: Segment[]) => segs.map((s) => (s.kind === "text" ? s.text : s.raw)).filter((x): x is string => x !== null).join("\n");
export const hasTable = (body: string) => body.includes("|") && segments(body).length > 1;
const width = (t: Table) => Math.max(1, ...t.rows.map((r) => r.length));
export const blankTable = (rows: number, cols: number, head: boolean): Table => ({ head, rows: Array.from({ length: Math.max(1, rows) }, () => Array.from({ length: Math.max(1, cols) }, () => "")) });
export function addRow(t: Table, at: number): Table {
    const rows = t.rows.map((r) => [...r]);
    const k = Math.max(t.head ? 1 : 0, Math.min(at, rows.length));
    rows.splice(k, 0, Array.from({ length: width(t) }, () => ""));
    return { ...t, rows };
}
export function addCol(t: Table, at: number): Table {
    return { ...t, rows: t.rows.map((r) => { const x = [...r]; x.splice(Math.max(0, Math.min(at, x.length)), 0, ""); return x; }) };
}
export function delRow(t: Table, at: number): Table {
    if (t.rows.length <= 1)
        return t;
    const rows = t.rows.filter((_, i) => i !== at);
    return { ...t, rows };
}
export function delCol(t: Table, at: number): Table {
    if (width(t) <= 1)
        return t;
    return { ...t, rows: t.rows.map((r) => r.filter((_, i) => i !== at)) };
}
export const lastRowHasText = (t: Table) => (t.rows[t.rows.length - 1] ?? []).some((c) => c.trim());
export const lastColHasText = (t: Table) => t.rows.some((r) => (r[width(t) - 1] ?? "").trim());
export const PASTE_MAX = { rows: 200, cols: 20 };
export function readBlock(text: string): string[][] | null {
    const s = text.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
    if (!s.includes("\t") && !s.includes("\n"))
        return null;
    const rows: string[][] = [];
    let row: string[] = [], cell = "", quoted = false;
    for (let i = 0; i <= s.length; i++) {
        const ch = s[i];
        if (ch === '"' && (quoted || cell === "")) {
            if (quoted && s[i + 1] === '"') {
                cell += '"';
                i++;
            }
            else
                quoted = !quoted;
        }
        else if (ch === undefined || (!quoted && (ch === "\t" || ch === "\n"))) {
            row.push(cell.replace(/\s+/g, " ").trim());
            cell = "";
            if (row.length > PASTE_MAX.cols)
                return [];
            if (ch !== "\t") {
                rows.push(row);
                row = [];
                if (rows.length > PASTE_MAX.rows)
                    return [];
            }
        }
        else
            cell += ch;
    }
    return rows;
}
export function tableDelimited(t: Table, delimiter: "\t" | ","): string {
    return t.rows.map((row) => row.map((value) => {
        const safe = /^\s*[=+@-]/.test(value) && !/^-?\d+(\.\d+)?$/.test(value.trim()) ? `'${value}` : value;
        return safe.includes(delimiter) || /["\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    }).join(delimiter)).join("\n");
}
export function columnLetter(index: number): string {
    let name = "";
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
        name = String.fromCharCode(65 + (n - 1) % 26) + name;
    return name;
}
export function pasteBlock(t: Table, r: number, c: number, block: string[][]): {
    table: Table;
    end: {
        r: number;
        c: number;
    };
} {
    const cols = Math.max(width(t), c + Math.max(...block.map((b) => b.length)));
    let x = resize(t, Math.max(t.rows.length, r + block.length), cols);
    x = { ...x, rows: x.rows.map((row, i) => {
            const b = block[i - r];
            return b ? row.map((v, j) => (j >= c && j - c < b.length ? b[j - c] : v)) : row;
        }) };
    const lastRow = block[block.length - 1] ?? [];
    return { table: x, end: { r: r + block.length - 1, c: c + Math.max(0, lastRow.length - 1) } };
}
export function resize(t: Table, rows: number, cols: number): Table {
    let x = t;
    while (x.rows.length < rows)
        x = addRow(x, x.rows.length);
    while (x.rows.length > Math.max(1, rows))
        x = delRow(x, x.rows.length - 1);
    while (width(x) < cols)
        x = addCol(x, width(x));
    while (width(x) > Math.max(1, cols))
        x = delCol(x, width(x) - 1);
    return x;
}
export const setHead = (t: Table, head: boolean): Table => ({ ...t, head });
export const colCount = width;
export const tableText = (t: Table) => t.rows.flat().filter((c) => c.trim()).join(" ");
export const tableSummary = (t: Table) => {
    const first = t.rows.find((r) => r.some((c) => c.trim())) ?? [];
    const s = first.filter((c) => c.trim()).join(", ");
    return s ? `Table: ${s}` : "Table";
};

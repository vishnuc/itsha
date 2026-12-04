import { checkCells, type Cell } from "./model.ts";
export type Delimiter = "," | ";" | "\t";
export function detectDelimiter(source: string): Delimiter {
    const counts = new Map<Delimiter, number>([[",", 0], [";", 0], ["\t", 0]]);
    let quoted = false;
    for (let i = 0; i < Math.min(source.length, 64000); i++) {
        const c = source[i];
        if (c === '"') {
            if (quoted && source[i + 1] === '"')
                i++;
            else
                quoted = !quoted;
        }
        else if (!quoted) {
            if (c === "\n" || c === "\r")
                break;
            if (counts.has(c as Delimiter))
                counts.set(c as Delimiter, counts.get(c as Delimiter)! + 1);
        }
    }
    return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}
export function parseCsv(source: string, delimiter = detectDelimiter(source)): string[][] {
    const text = source.replace(/^\ufeff/, ""), rows: string[][] = [];
    let row: string[] = [], value = "", quoted = false, closed = false, cells = 0;
    function cell() {
        if (++cells > 500000 || row.length >= 16384)
            throw new Error("This table exceeds 500,000 cells or 16,384 columns.");
        row.push(value);
        value = "";
        closed = false;
    }
    function end() {
        cell();
        rows.push(row);
        row = [];
        if (rows.length > 100000)
            throw new Error("This table exceeds 100,000 rows.");
    }
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
            if (c === '"') {
                if (text[i + 1] === '"') {
                    value += '"';
                    i++;
                }
                else {
                    quoted = false;
                    closed = true;
                }
            }
            else
                value += c;
        }
        else if (c === delimiter)
            cell();
        else if (c === "\r" || c === "\n") {
            if (c === "\r" && text[i + 1] === "\n")
                i++;
            end();
        }
        else if (c === '"' && value === "" && !closed)
            quoted = true;
        else {
            if (closed || c === '"')
                throw new Error("This table has invalid CSV quoting.");
            value += c;
        }
    }
    if (quoted)
        throw new Error("This table has an unclosed quoted field.");
    if (value || row.length || closed)
        end();
    return rows;
}
export function writeCsv(rows: Cell[][], delimiter: Delimiter): string {
    checkCells(rows);
    return "\ufeff" + rows.map(row => row.map(value => {
        const s = value === null ? "" : String(value);
        return /["\r\n]/.test(s) || s.includes(delimiter) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(delimiter)).join("\r\n");
}
export function rowsToJson(rows: Cell[][]): Record<string, Cell>[] {
    if (!rows.length)
        return [];
    const used = new Set<string>();
    const width = rows.reduce((n, r) => Math.max(n, r.length), 0);
    if (width * Math.max(0, rows.length - 1) > 500000)
        throw new Error("The JSON would exceed 500,000 values after filling blank columns. Split this table first.");
    const headers = Array.from({ length: width }, (_, i) => {
        const base = String(rows[0][i] ?? "").trim() || `Column ${i + 1}`;
        let name = base, n = 2;
        while (used.has(name))
            name = `${base} ${n++}`;
        used.add(name);
        return name;
    });
    return rows.slice(1).map(row => Object.fromEntries(headers.map((h, i) => [h, row[i] ?? null])));
}
export function jsonToRows(text: string): Cell[][] {
    const value: unknown = JSON.parse(text.replace(/^\ufeff/, ""));
    if (Array.isArray(value) && value.every(Array.isArray)) {
        const rows = value.map(row => (row as unknown[]).map((item): Cell => item == null ? null : typeof item === "number" || typeof item === "boolean" || typeof item === "string" ? item : JSON.stringify(item)));
        checkCells(rows);
        return rows;
    }
    if (!Array.isArray(value) || value.some(v => !v || typeof v !== "object" || Array.isArray(v)))
        throw new Error("Choose JSON containing an array of objects or rows.");
    if (value.length > 100000)
        throw new Error("This JSON exceeds 100,000 rows.");
    const headers = [...new Set(value.flatMap(v => Object.keys(v)))];
    if (headers.length * (value.length + 1) > 500000)
        throw new Error("This JSON exceeds 500,000 cells.");
    const rows: Cell[][] = [headers, ...value.map(v => headers.map(h => { const item: unknown = v[h]; return item == null ? null : typeof item === "object" ? JSON.stringify(item) : typeof item === "string" || typeof item === "number" || typeof item === "boolean" ? item : String(item); }))];
    checkCells(rows);
    return rows;
}
export function inferRows(rows: Cell[][]): Cell[][] {
    return rows.map((row, index) => row.map(value => {
        if (!index || typeof value !== "string")
            return value;
        if (value === "true")
            return true;
        if (value === "false")
            return false;
        if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value))
            return value;
        if (value.replace(/[^0-9]/g, "").length > 15)
            return value;
        const n = Number(value);
        return Number.isFinite(n) && !(Number.isInteger(n) && !Number.isSafeInteger(n)) ? n : value;
    }));
}

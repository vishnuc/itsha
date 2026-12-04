import type { Table } from "./table.ts";
const number = (value: string): number | null => {
    const text = value.trim();
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text))
        return null;
    const n = Number(text);
    return Number.isFinite(n) ? n : null;
};
export function sortSheet(table: Table, column: number, descending: boolean): Table {
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    const rows = table.rows.slice(table.head ? 1 : 0).map((row, index) => ({ row, index }));
    rows.sort((a, b) => {
        const x = (a.row[column] ?? "").trim(), y = (b.row[column] ?? "").trim();
        if (!x || !y)
            return !x && !y ? a.index - b.index : !x ? 1 : -1;
        const nx = number(x), ny = number(y);
        const order = nx !== null && ny !== null ? (nx < ny ? -1 : nx > ny ? 1 : 0) : collator.compare(x, y);
        return (descending ? -order : order) || a.index - b.index;
    });
    return { ...table, rows: [...(table.head ? [table.rows[0]] : []), ...rows.map(item => item.row)] };
}
export function sheetSummary(table: Table, column: number) {
    let count = 0, sum = 0, filled = 0;
    for (const row of table.rows.slice(table.head ? 1 : 0)) {
        const value = row[column] ?? "";
        if (value.trim())
            filled++;
        const n = number(value);
        if (n !== null) {
            count++;
            sum += n;
        }
    }
    return { count, filled, sum, average: count ? sum / count : 0 };
}
export function readCsv(text: string): string[][] | null {
    const input = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    const rows: string[][] = [];
    let row: string[] = [], cell = "", quoted = false, closed = false;
    const push = () => { row.push(cell.replace(/\n/g, " ")); cell = ""; closed = false; return row.length <= 20; };
    for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (quoted) {
            if (ch === '"') {
                if (input[i + 1] === '"') {
                    cell += '"';
                    i++;
                }
                else {
                    quoted = false;
                    closed = true;
                }
            }
            else
                cell += ch;
        }
        else if (ch === "," || ch === "\n") {
            if (!push())
                return null;
            if (ch === "\n") {
                rows.push(row);
                row = [];
                if (rows.length > 200)
                    return null;
            }
        }
        else if (ch === '"' && !cell && !closed)
            quoted = true;
        else if (closed || ch === '"')
            return null;
        else
            cell += ch;
    }
    if (quoted)
        return null;
    if (cell || row.length || closed || !rows.length) {
        if (!push())
            return null;
        rows.push(row);
    }
    return rows.length <= 200 ? rows : null;
}

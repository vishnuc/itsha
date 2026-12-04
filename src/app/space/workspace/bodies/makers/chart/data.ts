import { chartNumber, type ChartDoc } from "./model.ts";
export const MAX_IMPORT = 2 * 1024 * 1024;
export function parseTable(source: string, separator: "," | "\t"): string[][] {
    if (source.length > MAX_IMPORT)
        throw new Error("Choose a CSV or TSV under 2 MB.");
    const input = source.replace(/^\uFEFF/, ""), rows: string[][] = [];
    let row: string[] = [], cell = "", quoted = false, closed = false;
    const field = () => {
        row.push(cell);
        cell = "";
        closed = false;
        if (row.length > 12)
            throw new Error("Use at most twelve columns.");
    };
    const end = () => {
        field();
        rows.push(row);
        row = [];
        if (rows.length > 501)
            throw new Error("Use at most five hundred data rows and a header row.");
    };
    for (let i = 0; i < input.length; i++) {
        const c = input[i];
        if (quoted) {
            if (c === '"') {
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
                cell += c;
        }
        else if (c === separator)
            field();
        else if (c === "\n" || c === "\r") {
            if (c === "\r" && input[i + 1] === "\n")
                i++;
            end();
        }
        else if (c === '"' && !cell && !closed)
            quoted = true;
        else {
            if (closed || c === '"')
                throw new Error("A quoted cell is malformed. Export the sheet as CSV or TSV and try again.");
            cell += c;
        }
        if (cell.length > 240)
            throw new Error("Keep each cell under two hundred forty characters.");
    }
    if (quoted)
        throw new Error("A quoted cell is unfinished.");
    if (cell || row.length || closed)
        end();
    return rows;
}
export function chartCsv(doc: ChartDoc): string {
    const field = (v: string | number) => { const s = typeof v === "string" && chartNumber(v) === null && /^[\s]*[=+@-]/.test(v) ? `'${v}` : String(v); return `"${s.replace(/"/g, '""')}"`; };
    return "\uFEFF" + [doc.columns, ...doc.rows].map(row => row.map(field).join(",")).join("\r\n");
}

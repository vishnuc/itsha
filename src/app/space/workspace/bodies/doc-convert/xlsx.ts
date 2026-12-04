import { decode, readZip, writeZip } from "./archive.ts";
import { attr, children, descendants, escapeXml as x, first, resolvePart, xml, checkCells, type Cell, type Sheet } from "./model.ts";
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
function column(index: number): string {
    let s = "";
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
        s = String.fromCharCode(65 + (n - 1) % 26) + s;
    return s;
}
function columnIndex(ref: string): number {
    let n = 0;
    for (const c of ref.toUpperCase().replace(/\d/g, "")) {
        if (c < "A" || c > "Z")
            return -1;
        n = n * 26 + c.charCodeAt(0) - 64;
    }
    return n - 1;
}
function isDate(format: string): boolean { return /[ymdhis]/i.test(format.replace(/"[^"]*"|\\.|_.|\*.|\[(?![hms]+\])[^\]]*\]/gi, "")); }
function excelDate(n: number, date1904: boolean, format: string): string {
    if (!date1904 && Math.floor(n) === 60)
        return "1900-02-29";
    const millis = (date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 31)) + (n - (!date1904 && n >= 60 ? 1 : 0)) * 86400000;
    const d = new Date(Math.round(millis));
    if (!Number.isFinite(d.getTime()))
        return String(n);
    const iso = d.toISOString(), time = /[hs]/i.test(format.replace(/"[^"]*"/g, ""));
    return time ? (n < 1 ? iso.slice(11, 19) : iso.replace(/\.000Z$/, "Z")) : iso.slice(0, 10);
}
export async function readXlsx(bytes: Uint8Array): Promise<Sheet[]> {
    const files = await readZip(bytes), workbook = files["xl/workbook.xml"];
    if (!workbook)
        throw new Error("This file has no Excel workbook. Save it as .xlsx first.");
    const doc = xml(decode(workbook)), rels = new Map<string, string>();
    if (files["xl/_rels/workbook.xml.rels"])
        for (const r of descendants(xml(decode(files["xl/_rels/workbook.xml.rels"])), "Relationship"))
            if (attr(r, "TargetMode") !== "External")
                rels.set(attr(r, "Id"), resolvePart("xl/workbook.xml", attr(r, "Target")));
    const shared: string[] = files["xl/sharedStrings.xml"] ? descendants(xml(decode(files["xl/sharedStrings.xml"])), "si").map(si => descendants(si, "t").map(t => t.textContent ?? "").join("")) : [];
    const date1904 = ["1", "true"].includes(attr(first(doc, "workbookPr"), "date1904"));
    const formats = new Map<number, string>();
    for (let id = 14; id <= 22; id++)
        formats.set(id, id >= 18 && id <= 21 ? "hh:mm:ss" : id === 22 ? "yyyy-mm-dd hh:mm:ss" : "yyyy-mm-dd");
    let styles: number[] = [];
    if (files["xl/styles.xml"]) {
        const s = xml(decode(files["xl/styles.xml"]));
        for (const f of descendants(s, "numFmt")) {
            const code = attr(f, "formatCode");
            if (isDate(code))
                formats.set(Number(attr(f, "numFmtId")), code);
        }
        const xfs = first(s, "cellXfs");
        if (xfs)
            styles = children(xfs, "xf").map(f => Number(attr(f, "numFmtId")));
    }
    const sheets: Sheet[] = [];
    let total = 0;
    for (const sheet of descendants(doc, "sheet")) {
        if (sheets.length >= 100)
            throw new Error("This workbook exceeds 100 sheets.");
        const path = rels.get(attr(sheet, "id"));
        if (!path || !files[path])
            throw new Error("A workbook sheet is missing or unsupported.");
        const source = xml(decode(files[path])), rows: Cell[][] = [], widths: number[] = [], dates: Record<string, string> = {};
        for (const col of descendants(source, "col")) {
            const min = Number(attr(col, "min")), max = Number(attr(col, "max")), width = Number(attr(col, "width"));
            if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 16384 || max < min)
                throw new Error("This worksheet has invalid column widths.");
            for (let c = min - 1; c < max; c++)
                widths[c] = Math.max(1, Math.min(255, width || 10));
        }
        for (const row of descendants(source, "row")) {
            const index = Number(attr(row, "r") || rows.length + 1) - 1;
            if (!Number.isInteger(index) || index < 0 || index >= 100000)
                throw new Error("This workbook exceeds 100,000 rows per sheet.");
            while (rows.length <= index)
                rows.push([]);
            const values = rows[index];
            for (const cell of children(row, "c")) {
                const col = attr(cell, "r") ? columnIndex(attr(cell, "r")) : values.length;
                if (col < 0 || col >= 16384)
                    throw new Error("This workbook has an invalid column.");
                const extra = Math.max(0, col + 1 - values.length);
                total += extra;
                if (total > 500000)
                    throw new Error("This workbook exceeds 500,000 cells including blank gaps.");
                while (values.length <= col)
                    values.push(null);
                const type = attr(cell, "t"), raw = first(cell, "v")?.textContent ?? "";
                let value: Cell = null;
                if (type === "s")
                    value = shared[Number(raw)] ?? "";
                else if (type === "inlineStr")
                    value = descendants(cell, "t").map(t => t.textContent ?? "").join("");
                else if (type === "b")
                    value = raw === "1";
                else if (type === "str" || type === "e" || type === "d") {
                    value = raw;
                    if (type === "d")
                        dates[`${index}:${col}`] = "yyyy-mm-dd";
                }
                else if (raw !== "") {
                    const n = Number(raw);
                    const format = formats.get(styles[Number(attr(cell, "s") || 0)]);
                    value = Number.isFinite(n) ? format ? excelDate(n, date1904, format) : n : raw;
                    if (format && Number.isFinite(n))
                        dates[`${index}:${col}`] = format;
                }
                values[col] = value;
            }
        }
        checkCells(rows);
        sheets.push({ name: attr(sheet, "name") || `Sheet ${sheets.length + 1}`, rows, widths, dates });
    }
    if (!sheets.length)
        throw new Error("This workbook has no worksheets.");
    return sheets;
}
export async function writeXlsx(rows: Cell[][], name = "Sheet 1", widths?: number[], dates?: Record<string, string>): Promise<Uint8Array<ArrayBuffer>> {
    checkCells(rows);
    if (rows.some(r => r.some(c => typeof c === "string" && c.length > 32767)))
        throw new Error("An Excel cell exceeds 32,767 characters. Shorten that cell first.");
    const width = rows.reduce((n, r) => Math.max(n, r.length), 0);
    const cols = Array.from({ length: width }, (_, i) => { const length = rows.slice(0, 100).reduce((n, r) => Math.max(n, String(r[i] ?? "").length), 0); return `<col min="${i + 1}" max="${i + 1}" width="${Math.min(255, Math.max(1, widths?.[i] ?? Math.min(60, Math.max(10, length + 2))))}" customWidth="1"/>`; }).join("");
    const data = rows.map((row, r) => `<row r="${r + 1}">${row.map((c, i) => {
        const ref = `${column(i)}${r + 1}`, style = r === 0 ? ' s="1"' : "";
        if (c === null)
            return `<c r="${ref}"${style}/>`;
        if (dates?.[`${r}:${i}`] && typeof c === "string" && /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(c) && c !== "1900-02-29")
            return `<c r="${ref}" t="d" s="2"><v>${x(c)}</v></c>`;
        if (typeof c === "number" && Number.isFinite(c))
            return `<c r="${ref}"${style}><v>${c}</v></c>`;
        if (typeof c === "boolean")
            return `<c r="${ref}" t="b"${style}><v>${c ? 1 : 0}</v></c>`;
        return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${x(c === null ? "" : String(c))}</t></is></c>`;
    }).join("")}</row>`).join("");
    const relns = "http://schemas.openxmlformats.org/package/2006/relationships";
    const sheetName = name.replace(/[\\/*?:\[\]]/g, " ").replace(/^'|'$/g, "").slice(0, 31) || "Sheet 1";
    return writeZip({
        "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[["workbook", "sheet.main"], ["styles", "styles"], ["worksheets/sheet1", "worksheet"]].map(([part, type]) => `<Override PartName="/xl/${part}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${type}+xml"/>`).join("")}</Types>`,
        "_rels/.rels": `<Relationships xmlns="${relns}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
        "xl/workbook.xml": `<workbook xmlns="${NS}" xmlns:r="${R}"><sheets><sheet name="${x(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
        "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${relns}"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
        "xl/worksheets/sheet1.xml": `<worksheet xmlns="${NS}">${width ? `<cols>${cols}</cols>` : ""}<sheetData>${data}</sheetData></worksheet>`,
        "xl/styles.xml": `<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    });
}

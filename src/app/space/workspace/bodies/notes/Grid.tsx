"use client";
import { useLayoutEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { WIcon } from "../../WIcon.tsx";
import { MenuIcon } from "../../MenuIcon.tsx";
import { MENU_ICON } from "../../icons.ts";
import { NI } from "./icons.ts";
import { Pop } from "./Menus.tsx";
import { addCol, addRow, colCount, columnLetter, delCol, delRow, lastColHasText, lastRowHasText, pasteBlock, readBlock, resize, serializeTable, setHead, tableDelimited, type Table } from "./table.ts";
import { PAGE_MAX } from "../../tools.ts";
import { keepKeyboard } from "../../phone-viewport.ts";
import { readCsv, sheetSummary, sortSheet } from "./sheet.ts";
import "./special.css";
import { downloadText } from "../../tool-experience.ts";
export type CellFocus = {
    t: number;
    r: number;
    c: number;
    start?: number;
    end?: number;
};
type Pending = {
    r: number;
    c: number;
    at?: "start" | "end" | number;
};
const STEP_MINUS = "M6 12h12";
export function Grid({ index, table, raw, onChange, onDelete, onExit, focusReq, onFocused, readOnly, room, spreadsheet, title }: {
    title?: string;
    index: number;
    table: Table;
    raw: string;
    readOnly?: boolean;
    room?: number;
    spreadsheet?: boolean;
    onChange: (raw: string, discrete?: boolean) => void;
    onDelete: () => void;
    onExit: (where: "before" | "after") => void;
    focusReq?: CellFocus | null;
    onFocused?: () => void;
}) {
    const [local, setLocal] = useState(table);
    const [seen, setSeen] = useState(raw);
    if (raw !== seen) {
        setSeen(raw);
        if (serializeTable(local) !== raw)
            setLocal(table);
    }
    const [cur, setCur] = useState<{
        r: number;
        c: number;
    } | null>(null);
    const [confirm, setConfirm] = useState(false);
    const [arm, setArm] = useState<{
        what: "rows" | "cols";
        raw: string;
    } | null>(null);
    const [hint, setHint] = useState<string | null>(null);
    const [refused, setRefused] = useState(false);
    const [importStatus, setImportStatus] = useState("");
    const latest = useRef({ local, readOnly });
    latest.current = { local, readOnly };
    const [copyStatus, setCopyStatus] = useState("");
    const cells = useRef(new Map<string, HTMLTextAreaElement>());
    const pending = useRef<Pending | null>(null);
    const rows = local.rows.length, cols = colCount(local);
    useLayoutEffect(() => {
        const p = pending.current;
        if (!p)
            return;
        pending.current = null;
        const el = cells.current.get(`${p.r}:${p.c}`);
        if (!el)
            return;
        el.focus({ preventScroll: false });
        const at = p.at === "start" ? 0 : p.at === undefined || p.at === "end" ? el.value.length : Math.min(p.at, el.value.length);
        el.setSelectionRange(at, at);
    });
    useLayoutEffect(() => {
        if (!focusReq || focusReq.t !== index)
            return;
        const el = cells.current.get(`${focusReq.r}:${focusReq.c}`);
        if (el) {
            el.focus({ preventScroll: false });
            el.setSelectionRange(focusReq.start ?? el.value.length, focusReq.end ?? focusReq.start ?? el.value.length);
        }
        onFocused?.();
    }, [focusReq, index, onFocused]);
    const commit = (next: Table, focus?: Pending, discrete = true) => {
        if (readOnly)
            return;
        const serialized = serializeTable(next);
        if ((next.rows.length > 200 && next.rows.length > rows) || (colCount(next) > 20 && colCount(next) > cols)
            || (room !== undefined && serialized.length > room && serialized.length > raw.length)) {
            setRefused(true);
            return;
        }
        if (focus)
            pending.current = focus;
        setRefused(false);
        setLocal(next);
        onChange(serialized, discrete);
    };
    const setCell = (r: number, c: number, v: string) => {
        const next = { ...local, rows: local.rows.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) };
        commit(next, undefined, false);
    };
    const go = (r: number, c: number, at: Pending["at"] = "end") => {
        const el = cells.current.get(`${r}:${c}`);
        if (el) {
            el.focus();
            const p = at === "start" ? 0 : at === "end" ? el.value.length : at;
            el.setSelectionRange(p, p);
        }
    };
    const lineOf = (el: HTMLTextAreaElement) => {
        const s = getComputedStyle(el), lh = parseFloat(s.lineHeight) || 20;
        return el.scrollHeight - (parseFloat(s.paddingTop) || 0) - (parseFloat(s.paddingBottom) || 0) <= lh * 1.5;
    };
    const key = (e: KeyboardEvent<HTMLTextAreaElement>, r: number, c: number) => {
        if (e.nativeEvent.isComposing)
            return;
        const el = e.currentTarget;
        if (readOnly || e.metaKey || e.ctrlKey || e.altKey)
            return;
        if (e.key === "Tab") {
            e.preventDefault();
            if (e.shiftKey) {
                if (c > 0)
                    go(r, c - 1);
                else if (r > 0)
                    go(r - 1, cols - 1);
                else
                    onExit("before");
                return;
            }
            if (c < cols - 1)
                go(r, c + 1);
            else if (r < rows - 1)
                go(r + 1, 0);
            else
                commit(addRow(local, rows), { r: rows, c: 0, at: "start" });
            return;
        }
        if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            if (r < rows - 1)
                go(r + 1, c);
            else
                commit(addRow(local, rows), { r: rows, c, at: "start" });
            return;
        }
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onExit("after");
            return;
        }
        if (e.shiftKey || el.selectionStart !== el.selectionEnd)
            return;
        const single = lineOf(el);
        if (e.key === "ArrowUp" && (single || el.selectionStart === 0)) {
            e.preventDefault();
            if (r > 0)
                go(r - 1, c);
            else
                onExit("before");
            return;
        }
        if (e.key === "ArrowDown" && (single || el.selectionEnd === el.value.length)) {
            e.preventDefault();
            if (r < rows - 1)
                go(r + 1, c);
            else
                onExit("after");
        }
    };
    const at = cur ? { r: Math.min(cur.r, rows - 1), c: Math.min(cur.c, cols - 1) } : { r: rows - 1, c: cols - 1 };
    const run = (fn: () => void) => { setConfirm(false); setArm(null); setHint(null); fn(); };
    const fewer = (what: "rows" | "cols") => {
        setConfirm(false);
        if (what === "rows" ? rows <= 1 : cols <= 1)
            return;
        const full = what === "rows" ? lastRowHasText(local) : lastColHasText(local);
        if (full && !(arm?.what === what && arm.raw === serializeTable(local))) {
            setArm({ what, raw: serializeTable(local) });
            setHint(`The last ${what === "rows" ? "row" : "column"} has text. Tap − again to remove it.`);
            return;
        }
        setArm(null);
        setHint(null);
        commit(what === "rows" ? resize(local, rows - 1, cols) : resize(local, rows, cols - 1));
    };
    const paste = (e: ClipboardEvent<HTMLTextAreaElement>, r: number, c: number) => {
        if (readOnly)
            return;
        const block = readBlock(e.clipboardData.getData("text/plain"));
        if (!block)
            return;
        e.preventDefault();
        if (!block.length || r + block.length > 200 || c + Math.max(...block.map(row => row.length)) > 20) {
            setRefused(true);
            return;
        }
        const { table: next, end } = pasteBlock(local, r, c, block);
        if (room !== undefined && serializeTable(next).length > room) {
            setRefused(true);
            return;
        }
        commit(next, { r: end.r, c: end.c });
    };
    const copy = () => {
        if (!navigator.clipboard?.writeText) {
            setCopyStatus("Couldn’t copy. Try Download CSV.");
            return;
        }
        void navigator.clipboard.writeText(tableDelimited(local, "\t")).then(() => setCopyStatus("Table copied"), () => setCopyStatus("Couldn’t copy. Try Download CSV."));
    };
    const column = cur?.c === undefined ? 0 : Math.min(cur.c, cols - 1);
    const summary = spreadsheet ? sheetSummary(local, column) : null;
    const formatNumber = (n: number) => Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "Outside numeric range";
    const csvName = `${(title ?? "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Table"}${index ? ` ${index + 1}` : ""}.csv`;
    const importAt = cur ? at : { r: 0, c: 0 };
    const importCsv = async (file: File) => {
        const base = local, cell = { ...importAt };
        setImportStatus("");
        if (file.size > PAGE_MAX * 4) {
            setImportStatus("This CSV is too large for a sheet note.");
            return;
        }
        try {
            const text = await file.text();
            if (latest.current.local !== base || latest.current.readOnly) {
                setImportStatus("The sheet changed. Select the CSV again to import.");
                return;
            }
            const block = text.length <= PAGE_MAX ? readCsv(text) : null;
            if (!block || !block.length || block.every(row => row.every(value => !value.trim()))) {
                setImportStatus("Use a valid CSV with content, up to 200 rows and 20 columns.");
                return;
            }
            if (cell.r + block.length > 200 || cell.c + Math.max(...block.map(row => row.length)) > 20) {
                setImportStatus("The CSV does not fit here. Start closer to A1 or use a smaller file.");
                return;
            }
            const next = pasteBlock(base, cell.r, cell.c, block);
            if (room !== undefined && serializeTable(next.table).length > room) {
                setImportStatus("The CSV exceeds this note’s character limit. Nothing changed.");
                return;
            }
            commit(next.table, { r: next.end.r, c: next.end.c });
            setImportStatus(`Imported ${block.length} ${block.length === 1 ? "row" : "rows"} at ${columnLetter(cell.c)}${cell.r + 1}. Undo restores the previous cells.`);
        }
        catch {
            setImportStatus("Couldn’t read this CSV. Select the file again.");
        }
    };
    return (<div className={`wn-tbl${spreadsheet ? " wn-tbl-sheet" : ""}`} data-head={local.head ? "" : undefined} data-readonly={readOnly || undefined}>
      {(spreadsheet || !readOnly) && <div className="wn-tbl-bar">
        {spreadsheet && <>
          <span className="wn-sheet-size">{rows} {rows === 1 ? "row" : "rows"} · {cols} columns{cur ? ` · ${columnLetter(column)}${Math.min(cur.r, rows - 1) + 1}` : ""}</span>
          <span className="wn-ed-gap"/>
          <button type="button" className="wn-sheet-action" {...keepKeyboard} onClick={copy}>Copy table</button>
          <button type="button" className="wn-sheet-action" {...keepKeyboard} onClick={() => downloadText(csvName, tableDelimited(local, ","), "text/csv;charset=utf-8")}>Download CSV</button>
        </>}
        {spreadsheet && !readOnly && <label className="wn-sheet-action wn-sheet-import">Import CSV
          <input type="file" accept=".csv,text/csv" aria-label={`Import CSV at ${columnLetter(importAt.c)}${importAt.r + 1}`} onChange={event => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file)
                        void importCsv(file);
                }}/></label>}
        {spreadsheet && !readOnly && <Pop icon="M4 6h10M4 12h7M4 18h4M18 4v16m-3-3 3 3 3-3" label={`Sort by column ${columnLetter(column)}`}>
          <div className="wn-menu" role="menu">
            <button type="button" role="menuitem" onClick={() => run(() => commit(sortSheet(local, column, false)))}><WIcon d="m6 15 6-6 6 6"/>Sort ascending</button>
            <button type="button" role="menuitem" onClick={() => run(() => commit(sortSheet(local, column, true)))}><WIcon d="m6 9 6 6 6-6"/>Sort descending</button>
          </div>
          <p className="wn-tbl-hint">Moves whole rows. Heading stays in place. Undo restores the order.</p>
        </Pop>}
        {!readOnly && <Pop icon={NI.table} label="Table options" className="wn-tbl-menu">
          <div className="wn-tblmenu" role="group" aria-label="Table options">
            <div className="wn-stepper">
              <span>Rows</span>
              <button type="button" data-keep aria-label="Remove a row" aria-disabled={rows <= 1 || undefined} data-armed={arm?.what === "rows" || undefined} onClick={() => fewer("rows")}><WIcon d={STEP_MINUS}/></button>
              <b data-n="rows">{rows}</b>
              <button type="button" data-keep aria-label="Add a row" onClick={() => run(() => commit(resize(local, rows + 1, cols)))}><WIcon d={NI.plus}/></button>
            </div>
            <div className="wn-stepper">
              <span>Columns</span>
              <button type="button" data-keep aria-label="Remove a column" aria-disabled={cols <= 1 || undefined} data-armed={arm?.what === "cols" || undefined} onClick={() => fewer("cols")}><WIcon d={STEP_MINUS}/></button>
              <b data-n="cols">{cols}</b>
              <button type="button" data-keep aria-label="Add a column" onClick={() => run(() => commit(resize(local, rows, cols + 1)))}><WIcon d={NI.plus}/></button>
            </div>
            {hint && <p className="wn-tbl-hint" role="status">{hint}</p>}
            <label className="wn-setrow wn-tbl-head">
              <span>Heading row</span>
              <span className="pl-switch"><input type="checkbox" role="switch" checked={local.head} onChange={(e) => run(() => commit(setHead(local, e.target.checked)))}/><i /></span>
            </label>
            
            <div className="wn-menu">
              {!spreadsheet && <>
                <button type="button" onClick={copy}><WIcon d={NI.copy}/>Copy table</button>
                <button type="button" onClick={() => downloadText(csvName, tableDelimited(local, ","), "text/csv;charset=utf-8")}><WIcon d={NI.download}/>Download CSV</button>
              </>}
              <button type="button" data-act="rowabove" onClick={() => run(() => commit(addRow(local, at.r), { r: Math.max(local.head ? 1 : 0, at.r), c: at.c, at: "start" }))}><MenuIcon d={MENU_ICON.addRowAbove}/>Add row above</button>
              <button type="button" data-act="rowbelow" onClick={() => run(() => commit(addRow(local, at.r + 1), { r: at.r + 1, c: at.c, at: "start" }))}><MenuIcon d={MENU_ICON.addRowBelow}/>Add row below</button>
              <button type="button" data-act="colleft" onClick={() => run(() => commit(addCol(local, at.c), { r: at.r, c: at.c, at: "start" }))}><MenuIcon d={MENU_ICON.addColumnLeft}/>Add column left</button>
              <button type="button" data-act="colright" onClick={() => run(() => commit(addCol(local, at.c + 1), { r: at.r, c: at.c + 1, at: "start" }))}><MenuIcon d={MENU_ICON.addColumnRight}/>Add column right</button>
              <button type="button" data-act="delrow" aria-disabled={rows <= 1 || undefined} onClick={() => run(() => {
                    if (rows > 1)
                        commit(delRow(local, at.r), { r: Math.min(at.r, rows - 2), c: at.c });
                })}><MenuIcon d={MENU_ICON.delete}/>Delete row</button>
              <button type="button" data-act="delcol" aria-disabled={cols <= 1 || undefined} onClick={() => run(() => {
                    if (cols > 1)
                        commit(delCol(local, at.c), { r: at.r, c: Math.min(at.c, cols - 2) });
                })}><MenuIcon d={MENU_ICON.delete}/>Delete column</button>
              <button type="button" data-act="deltable" data-keep={confirm ? undefined : ""} className="wn-menu-danger" onClick={() => {
                    setArm(null);
                    setHint(null);
                    if (confirm) {
                        setConfirm(false);
                        onDelete();
                    }
                    else
                        setConfirm(true);
                }}><MenuIcon d={MENU_ICON.delete}/>{confirm ? "Tap again to delete the table" : "Delete table"}</button>
            </div>
          </div>
        </Pop>}
      </div>}
      <div className="wn-tbl-scroll">
        <div className="wn-tbl-inner">
          <table>
            {spreadsheet && <thead><tr><th className="wn-sheet-index" aria-hidden="true"/>
              {Array.from({ length: cols }, (_, c) => <th key={c} className="wn-sheet-letter" scope="col">{columnLetter(c)}</th>)}
            </tr></thead>}
            <tbody>
              {local.rows.map((row, r) => (<tr key={r}>
                  {spreadsheet && <th className="wn-sheet-index" scope="row">{r + 1}</th>}
                  {Array.from({ length: cols }, (_, c) => {
                const Cell = local.head && r === 0 ? "th" : "td";
                return <Cell key={c} className={cur?.r === r && cur?.c === c ? "on" : undefined}>
                      <textarea className="wn-cell" rows={1} data-cell={`${index}:${r}:${c}`} value={row[c] ?? ""} readOnly={readOnly} placeholder={local.head && r === 0 ? "Heading" : ""} aria-label={spreadsheet ? `Cell ${columnLetter(c)}${r + 1}${local.head && r === 0 ? ", heading" : ""}` : `${local.head && r === 0 ? "Heading" : `Row ${local.head ? r : r + 1}`}, column ${c + 1}`} ref={(el) => {
                        if (el)
                            cells.current.set(`${r}:${c}`, el);
                        else
                            cells.current.delete(`${r}:${c}`);
                    }} onFocus={() => setCur({ r, c })} onChange={(e) => setCell(r, c, e.target.value.replace(/\r?\n/g, " "))} onPaste={(e) => paste(e, r, c)} onKeyDown={(e) => key(e, r, c)}/>
                    </Cell>;
            })}
                </tr>))}
            </tbody>
          </table>
          {!readOnly && <button type="button" className="wn-tbl-addc" aria-label="Add a column at the end" title="Add a column" onClick={() => run(() => commit(addCol(local, cols), { r: at.r, c: cols, at: "start" }))}><WIcon d={NI.plus}/></button>}
        </div>
        {!readOnly && <button type="button" className="wn-tbl-addr" aria-label="Add a row at the end" title="Add a row" onClick={() => run(() => commit(addRow(local, rows), { r: rows, c: 0, at: "start" }))}><WIcon d={NI.plus}/></button>}
      </div>
      {spreadsheet && summary && <div className="wn-sheet-summary" aria-label={`Column ${columnLetter(column)} summary`}>
        <span>Column {columnLetter(column)} · {summary.filled} filled</span>
        {summary.count > 0 && <><span>{summary.count} numeric</span><span>Sum {formatNumber(summary.sum)}</span><span>Average {formatNumber(summary.average)}</span></>}
      </div>}
      {importStatus && <p className="wn-tbl-hint wn-sheet-message" role="status">{importStatus}</p>}
      {refused && <p className="wn-tbl-hint wn-tbl-refused" role="status">That edit exceeds this note’s limit. Use fewer characters, up to 200 rows and 20 columns. Nothing changed.</p>}
      {copyStatus && <p className="wn-tbl-hint" role="status">{copyStatus}</p>}
    </div>);
}

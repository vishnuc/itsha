"use client";
import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { MakerChoice, MakerField, MakerFrame, MakerSplit, downloadBlob, printDocument, safeFileName, useMakerDoc, type MakerAction } from "../kit.tsx";
import { Icon, SwitchRow, useToast, useMobileAppHeader } from "../../others/ui.tsx";
import { KINDS, chartNumber, readChart, validNumberFormat, type ChartDoc } from "./model.ts";
import { MAX_IMPORT, chartCsv, parseTable } from "./data.ts";
import { chartSvg, chartDocument } from "./render.ts";
import { DesignToolbar, useDesignHistory } from "../design-kit/DesignTools.tsx";
import { pngDensity } from "../layout-kit/art.ts";
import { svgPng } from "./exports.ts";
import { ButtonRow, Btn, IconBtn, SK } from "../../studio/Studio.tsx";
import { ChoiceTiles, MakerStage, InspectorGroup as MakerGroup } from "../layout-kit/controls.tsx";
import "./chart.css";
function AxisField({ label, value, other, minimum, onChange }: {
    label: string;
    value?: number;
    other?: number;
    minimum: boolean;
    onChange: (v?: number) => void;
}) {
    const [draft, setDraft] = useState(value === undefined ? "" : String(value)), [error, setError] = useState("");
    useEffect(() => { setDraft(value === undefined ? "" : String(value)); setError(""); }, [value]);
    return <MakerField label={label} value={draft} maxLength={24} inputMode="decimal" placeholder="Automatic" hint={error || undefined} onChange={v => { setDraft(v); setError(""); }} onBlur={() => {
            if (!draft.trim()) {
                onChange(undefined);
                return;
            }
            const v = chartNumber(draft);
            if (v === null || other !== undefined && (minimum ? v >= other : v <= other))
                setError("Use a number within the chart limits, with minimum below maximum.");
            else
                onChange(v);
        }}/>;
}
function CurrencyField({ value, onChange }: {
    value: string;
    onChange: (v: string) => void;
}) {
    const [draft, setDraft] = useState(value), [error, setError] = useState(false);
    useEffect(() => { setDraft(value); setError(false); }, [value]);
    return <MakerField label="Currency code" value={draft} maxLength={3} placeholder="USD" hint={error ? "Enter a supported ISO currency code." : undefined} onChange={v => { setDraft(v.toUpperCase()); setError(false); }} onBlur={() => {
            if (validNumberFormat(`currency:${draft}`))
                onChange(draft);
            else
                setError(true);
        }}/>;
}
function cellKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        const input = e.currentTarget, row = input.closest("tr"), cell = input.closest("td"), index = cell ? cell.cellIndex - 1 : undefined;
        if (index !== undefined)
            ((e.shiftKey ? row?.previousElementSibling : row?.nextElementSibling)?.querySelectorAll("td input")[index] as HTMLInputElement | undefined)?.focus();
    }
    else if (e.key.length === 1 || e.key === "Backspace" || e.key === "Delete")
        e.stopPropagation();
}
export default function ChartBody() {
    const mobileHeader = useMobileAppHeader();
    const maker = useDesignHistory(useMakerDoc(readChart)), { doc, set, canEdit } = maker, toast = useToast();
    const art = useMemo(() => chartSvg(doc), [doc]), file = useRef<HTMLInputElement>(null), live = useRef({ doc, canEdit });
    const [busy, setBusy] = useState(false), [opening, setOpening] = useState(false), [dropping, setDropping] = useState(false), [dataPage, setDataPage] = useState(0);
    const pageSize = 25, page = Math.min(dataPage, Math.max(0, Math.ceil(doc.rows.length / pageSize) - 1)), pageStart = page * pageSize;
    live.current = { doc, canEdit };
    const patch = (next: Partial<ChartDoc>) => set(prev => ({ ...prev, ...next }));
    const option = (next: Partial<ChartDoc["options"]>) => set(prev => ({ ...prev, options: { ...prev.options, ...next } }));
    const columnOptions = doc.columns.map((name, i) => ({ value: String(i), label: `${i + 1} · ${name || "Untitled"}` }));
    const pie = doc.kind === "pie" || doc.kind === "donut";
    const replaceData = (next: ChartDoc, message: string) => {
        if (!live.current.canEdit)
            return;
        if (JSON.stringify(next).length > 16384) {
            toast.show("This data exceeds the saved document limit. Import fewer rows or shorter cells.");
            return;
        }
        const before = live.current.doc;
        set(next, 0);
        toast.show(message, () => { set(before, 0); });
    };
    const open = async (source?: File) => {
        if (!source || !live.current.canEdit || opening)
            return;
        if (!/\.(csv|tsv)$/i.test(source.name)) {
            toast.show("Choose a CSV or TSV file.");
            return;
        }
        if (source.size > MAX_IMPORT) {
            toast.show("Choose a CSV or TSV under 2 MB.");
            return;
        }
        setOpening(true);
        try {
            const table = parseTable(await source.text(), /\.tsv$/i.test(source.name) ? "\t" : ","), [columns, ...rows] = table;
            if (!columns?.length)
                throw new Error("The file has no header row.");
            if (columns.some(c => c.length > 60))
                throw new Error("Keep column names under sixty characters.");
            if (rows.length > 500)
                throw new Error("Use at most five hundred data rows.");
            if (rows.some(r => r.length > columns.length))
                throw new Error("A data row has more cells than the header. Add a heading for every column.");
            replaceData(readChart({ ...live.current.doc, columns, rows, labelColumn: 0, series: columns.map((_, i) => i).slice(1) }), "Data imported. The first row supplies column names.");
        }
        catch (e) {
            toast.show(e instanceof Error ? e.message : "The file could not be read.");
        }
        finally {
            setOpening(false);
        }
    };
    const paste = (e: ClipboardEvent<HTMLInputElement>, row: number, col: number) => {
        const text = e.clipboardData.getData("text/plain");
        if (!/[\t\r\n]/.test(text))
            return;
        e.preventDefault();
        try {
            const table = parseTable(text, "\t"), current = live.current.doc, width = Math.max(current.columns.length, col + Math.max(0, ...table.map(r => r.length))), height = Math.max(current.rows.length, row + table.length);
            if (width > 12 || height > 500)
                throw new Error("That paste would exceed twelve columns or five hundred rows.");
            const columns = Array.from({ length: width }, (_, i) => current.columns[i] ?? `Column ${i + 1}`), rows = Array.from({ length: height }, (_, r) => Array.from({ length: width }, (_, c) => current.rows[r]?.[c] ?? ""));
            table.forEach((line, r) => line.forEach((v, c) => { rows[row + r][col + c] = v; }));
            replaceData(readChart({ ...current, columns, rows }), "Cells pasted.");
        }
        catch (e) {
            toast.show(e instanceof Error ? e.message : "Those cells could not be pasted.");
        }
    };
    const removeColumn = (index: number) => {
        const before = doc;
        set(prev => ({ ...prev, columns: prev.columns.filter((_, i) => i !== index), rows: prev.rows.map(r => r.filter((_, i) => i !== index)), labelColumn: prev.labelColumn === index ? 0 : prev.labelColumn - (prev.labelColumn > index ? 1 : 0), series: prev.series.filter(i => i !== index).map(i => i - (i > index ? 1 : 0)) }), 0);
        toast.show("Column removed.", () => { set(before, 0); });
    };
    const dataTable = <details className="dch-fallback"><summary>Data table</summary><div className="dch-scroll"><table><caption>{doc.title || "Chart data"}</caption><thead><tr>{doc.columns.map((c, i) => <th key={i} scope="col">{c || `Column ${i + 1}`}</th>)}</tr></thead><tbody>{doc.rows.map((r, i) => <tr key={i}>{r.map((v, c) => c === doc.labelColumn ? <th scope="row" key={c}>{v}</th> : <td key={c}>{v}</td>)}</tr>)}</tbody></table></div></details>;
    const run = async (work: () => Promise<void>) => {
        if (busy)
            return;
        setBusy(true);
        maker.flush();
        try {
            await work();
        }
        catch (e) {
            toast.show(e instanceof Error ? e.message : "The export could not finish.");
        }
        finally {
            setBusy(false);
        }
    };
    const actions: MakerAction[] = [
        { label: "Export SVG", icon: "download", disabled: busy || maker.loading, onClick: () => { downloadBlob(new Blob([art.svg], { type: "image/svg+xml;charset=utf-8" }), safeFileName(doc.title, "svg")); } },
        { label: "Export PNG", icon: "download", disabled: busy || maker.loading, onClick: () => run(async () => { downloadBlob(await pngDensity(await svgPng(art.svg, art.width, art.height, 2.5), 300), safeFileName(doc.title, "png")); toast.show("PNG exported: 2400 × 1550 px, 300 pixels per inch (8 inches wide)."); }) },
        { label: "Export CSV", icon: "download", disabled: maker.loading, onClick: () => { downloadBlob(new Blob([chartCsv(doc)], { type: "text/csv;charset=utf-8" }), safeFileName(doc.title, "csv")); toast.show("CSV exported. Formula-like text is prefixed for spreadsheet safety."); } },
        { label: "Print or save PDF", icon: "page", disabled: busy || maker.loading, onClick: () => run(async () => { await printDocument(chartDocument(doc)); }) }
    ];
    const editor = <div className="dch-editor" onDragOver={e => {
            if (canEdit && e.dataTransfer.types.includes("Files")) {
                e.preventDefault();
                setDropping(true);
            }
        }} onDragLeave={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
                setDropping(false);
        }} onDrop={e => {
            e.preventDefault();
            setDropping(false);
            if (e.dataTransfer.files.length > 1)
                toast.show("Import one data file at a time.");
            else
                void open(e.dataTransfer.files[0]);
        }} data-dropping={dropping || undefined}>{mobileHeader && <p className="mk-note">{doc.rows.length} {doc.rows.length === 1 ? "row" : "rows"} · {doc.columns.length} {doc.columns.length === 1 ? "column" : "columns"}</p>}
    <MakerGroup title="Chart">
      <MakerField label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/>
      <MakerField label="Subtitle" value={doc.subtitle} maxLength={160} multiline onChange={subtitle => patch({ subtitle })}/>
      <MakerField label="Source or note" value={doc.source} maxLength={200} multiline onChange={source => patch({ source })}/>
      <ChoiceTiles label="Type" value={doc.kind} options={KINDS.map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} onChange={kind => patch({ kind })}/>
      <MakerChoice label={doc.kind === "scatter" ? "X column" : "Label column"} value={String(doc.labelColumn)} options={columnOptions} onChange={value => { const labelColumn = Number(value); set(prev => ({ ...prev, labelColumn, series: prev.series.filter(i => i !== labelColumn) }), 0); }}/>
    </MakerGroup>
    <MakerGroup title="Value series">{doc.columns.map((name, i) => i !== doc.labelColumn && <SwitchRow key={i} label={`${i + 1} · ${name || "Untitled"}`} on={doc.series.includes(i)} onChange={on => set(prev => ({ ...prev, series: on ? [...prev.series, i].sort((a, b) => a - b) : prev.series.filter(s => s !== i) }), 0)}/>)}
      <p className="mk-note">{pie ? "Slices use positive values from the first selected series." : doc.kind === "scatter" ? "X and selected Y columns need numeric values." : "Blank and non-numeric values appear as gaps."}</p>
    </MakerGroup>
    <MakerGroup title="Data">
      <ButtonRow className="dch-actions"><Btn icon={SK.upload} disabled={opening} onClick={() => file.current?.click()}>{opening ? "Importing…" : "Import data"}</Btn><Btn icon={SK.plus} disabled={doc.columns.length >= 12} onClick={() => set(prev => ({ ...prev, columns: [...prev.columns, `Column ${prev.columns.length + 1}`], rows: prev.rows.map(r => [...r, ""]) }), 0)}>Add column</Btn></ButtonRow>
      <input ref={file} type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" hidden onChange={e => { void open(e.target.files?.[0]); e.target.value = ""; }}/>
      <p className="mk-note">Import CSV or TSV, or paste cells; values save with this chart.</p>
      <div className="dch-scroll"><table className="dch-grid"><caption className="dch-caption">{doc.rows.length} {doc.rows.length === 1 ? "row" : "rows"} · {doc.columns.length} {doc.columns.length === 1 ? "column" : "columns"}</caption><thead><tr><th scope="col">Row</th>{doc.columns.map((c, i) => <th scope="col" key={i}><div><input aria-label={`Column ${i + 1} name`} value={c} maxLength={60} onKeyDown={cellKey} onChange={e => set(prev => ({ ...prev, columns: prev.columns.map((old, n) => n === i ? e.target.value : old) }))}/><IconBtn icon={SK.close} disabled={doc.columns.length <= 1} label={`Remove column ${i + 1}`} onClick={() => removeColumn(i)}/></div></th>)}</tr></thead><tbody>{doc.rows.slice(pageStart, pageStart + pageSize).map((row, localRow) => { const r = pageStart + localRow; return <tr key={r}><th scope="row"><button type="button" aria-label={`Remove row ${r + 1}`} onClick={() => { const before = doc; patch({ rows: doc.rows.filter((_, i) => i !== r) }); toast.show("Row removed.", () => { set(before, 0); }); }}><span>{r + 1}</span><Icon name="trash"/></button></th>{row.map((v, c) => <td key={c}><input aria-label={`Row ${r + 1}, ${doc.columns[c] || `column ${c + 1}`}`} value={v} maxLength={240} onKeyDown={cellKey} onPaste={e => paste(e, r, c)} onChange={e => { const value = e.target.value; set(prev => ({ ...prev, rows: prev.rows.map((old, i) => i === r ? old.map((cell, j) => j === c ? value : cell) : old) })); }}/></td>)}</tr>; })}</tbody></table></div>
      {doc.rows.length > pageSize && <div className="dch-actions"><Btn disabled={page === 0} onClick={() => setDataPage(page - 1)}>Previous rows</Btn><span className="design-note">{pageStart + 1}–{Math.min(doc.rows.length, pageStart + pageSize)} of {doc.rows.length}</span><Btn disabled={pageStart + pageSize >= doc.rows.length} onClick={() => setDataPage(page + 1)}>Next rows</Btn></div>}
      {!doc.rows.length && <ButtonRow className="dch-actions"><Btn onClick={() => replaceData(readChart({ ...doc, columns: ["Quarter", "Revenue", "Costs"], rows: [["Q1", 42, 29], ["Q2", 58, 34], ["Q3", 51, 37], ["Q4", 72, 43]], labelColumn: 0, series: [1, 2] }), "Example data added.")}>Use example data</Btn></ButtonRow>}
    </MakerGroup>
    <MakerGroup title="Appearance">
      <MakerChoice label="Palette" value={doc.options.palette} options={[{ value: "default", label: "Default" }, { value: "mono", label: "Monochrome" }, { value: "warm", label: "Warm" }, { value: "cool", label: "Cool" }]} onChange={palette => option({ palette })}/>
      <MakerChoice label="Legend" value={doc.options.legend} options={[{ value: "top", label: "Top" }, { value: "right", label: "Right" }, { value: "bottom", label: "Bottom" }, { value: "none", label: "None" }]} onChange={legend => option({ legend })}/>
      <SwitchRow label="Stack series" on={doc.options.stacked} disabled={!["bar", "column", "area"].includes(doc.kind)} onChange={stacked => option({ stacked })}/>
      <SwitchRow label="Show values" on={doc.options.showValues} onChange={showValues => option({ showValues })}/>
      <MakerChoice label="Number format" value={doc.options.numberFormat.startsWith("currency:") ? "currency" : doc.options.numberFormat} options={[{ value: "plain", label: "Number" }, { value: "percent", label: "Percent" }, { value: "currency", label: "Currency" }]} onChange={value => option({ numberFormat: value === "currency" ? "currency:USD" : value })}/>
      {doc.options.numberFormat.startsWith("currency:") && <CurrencyField value={doc.options.numberFormat.slice(9)} onChange={currency => option({ numberFormat: `currency:${currency}` })}/>}
      {doc.options.numberFormat === "percent" && <p className="mk-note">Use fractions: 0.25 is displayed as 25 percent.</p>}
      {!pie && <><AxisField label="Axis minimum" value={doc.options.axisMin} other={doc.options.axisMax} minimum onChange={axisMin => option({ axisMin })}/><AxisField label="Axis maximum" value={doc.options.axisMax} other={doc.options.axisMin} minimum={false} onChange={axisMax => option({ axisMax })}/></>}
    </MakerGroup>
  </div>;
    const preview = <div className="dch-preview">{mobileHeader && <p className="mk-note">{doc.rows.length} {doc.rows.length === 1 ? "row" : "rows"} · {doc.columns.length} {doc.columns.length === 1 ? "column" : "columns"}</p>}<MakerStage><div className="dch-art stu-media" dangerouslySetInnerHTML={{ __html: art.svg }}/></MakerStage>{art.notices.map(note => <p className="mk-note" key={note}>{note}</p>)}{dataTable}</div>;
    const addRow = () => { set(prev => ({ ...prev, rows: [...prev.rows, prev.columns.map(() => "")] }), 0); };
    return <MakerFrame name="Data chart" {...maker} editor={editor} preview={preview} actions={actions} toast={toast} mobilePrimary={canEdit && <IconBtn icon={SK.plus} label="Add row" disabled={doc.rows.length >= 500} onClick={addRow}/>} mobileActions={canEdit ? [{ label: "Undo", icon: "undo", disabled: !maker.canUndo, onClick: maker.undo }, { label: "Redo", icon: "redo", disabled: !maker.canRedo, onClick: maker.redo }] : []}>
    {!mobileHeader && <div className="stu-toolbar" data-bar-glass=""><DesignToolbar history={maker}/><span className="stu-meta">{doc.rows.length} {doc.rows.length === 1 ? "row" : "rows"} · {doc.columns.length} {doc.columns.length === 1 ? "column" : "columns"}</span>{canEdit && <Btn tone="primary" icon={SK.plus} disabled={doc.rows.length >= 500} onClick={addRow}>Add row</Btn>}</div>}
    <MakerSplit editable={canEdit} editor={editor} preview={preview} flush={maker.flush}/>
  </MakerFrame>;
}

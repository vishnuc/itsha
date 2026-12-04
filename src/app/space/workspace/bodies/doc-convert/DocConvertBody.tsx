"use client";
import { useEffect, useRef, useState } from "react";
import { useWidget } from "../../widget-context.tsx";
import { usePanelCommand, describePanelFiles, settlePanelRender } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { ScrollDropZone, Bar, useCoarse } from "../others/ui.tsx";
import { Card, FileRow, FormatTiles, IconBtn, Notice, Section, SK, bytes } from "../studio/Studio.tsx";
import { ConverterChoice as Choice, ConverterFile, ConverterFoot, ConverterFrame, fileStatus, outputMeta } from "../image-convert/converter-frame.tsx";
import { useKeptState } from "../image-convert/queue-tools.tsx";
import { ACCEPT, LABELS, download, validTargets, validateFiles, type Input, type Options, type Result, type Target } from "./convert.ts";
import { convertInputs, disposeInputs, loadInput, runJob } from "./worker-client.ts";
import "./doc-convert.css";
const DEFAULTS: Options = { size: "a4", margin: 14, format: "png", dpi: 150, sheet: "0", delimiter: ",", mode: "editable", preservePage: true, inferTypes: false, jsonShape: "objects" };
export default function DocConvertBody({ wkey }: {
    wkey: string;
}) {
    const widget = useWidget(), coarse = useCoarse(), canEdit = widget?.canEdit ?? true, panelId = widget?.id ?? wkey;
    const [inputs, setInputs] = useKeptState<Input[]>(panelId, "inputs", []), [target, setTarget] = useKeptState<Target>(panelId, "target", "pdf"), [options, setOptions] = useKeptState<Options>(panelId, "options", DEFAULTS);
    const [results, setResults] = useKeptState<Result[]>(panelId, "results", []), [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(""), [dropping, setDropping] = useState(false);
    const picker = useRef<HTMLInputElement>(null), source = useRef<Input[]>(inputs), operation = useRef<AbortController | null>(null), dragDepth = useRef(0), allowed = useRef(canEdit), mounted = useRef(true), shown = useRef(panelId);
    allowed.current = canEdit;
    useEffect(() => {
        mounted.current = true;
        if (shown.current !== panelId) {
            shown.current = panelId;
            disposeInputs(source.current);
            source.current = [];
            setInputs([]);
            setResults([]);
            setError("");
            setNotice("");
            setBusy("");
        }
        return () => { mounted.current = false; operation.current?.abort(); operation.current = null; };
    }, [panelId]);
    useEffect(() => {
        if (process.env.NODE_ENV !== "development")
            return;
        const host = window as Window & {
            __docConvertSelfTest?: () => Promise<unknown>;
        };
        const selfCheck = () => runJob({ action: "self-check" }, new AbortController().signal);
        host.__docConvertSelfTest = selfCheck;
        return () => {
            if (host.__docConvertSelfTest === selfCheck)
                delete host.__docConvertSelfTest;
        };
    }, []);
    useEffect(() => {
        if (!canEdit)
            operation.current?.abort();
    }, [canEdit]);
    const kind = inputs[0]?.kind, printPath = target === "pdf" && kind !== "image";
    function change<K extends keyof Options>(key: K, value: Options[K]) { setOptions(o => ({ ...o, [key]: value })); setResults([]); setNotice(""); }
    function clear() {
        if (operation.current || !allowed.current)
            return;
        disposeInputs(source.current);
        source.current = [];
        setInputs([]);
        setResults([]);
        setError("");
        setNotice("");
    }
    async function intake(files: File[]) {
        if (!files.length || operation.current || !allowed.current)
            return;
        const controller = new AbortController(), opened: Input[] = [];
        operation.current = controller;
        setBusy("Opening files");
        setError("");
        setNotice("");
        setResults([]);
        try {
            const nextKind = validateFiles(files);
            for (const [index, file] of files.entries()) {
                if (controller.signal.aborted)
                    throw new DOMException("Cancelled", "AbortError");
                setBusy(`Opening file ${index + 1} of ${files.length}`);
                opened.push(await loadInput(file, controller.signal));
            }
            if (controller.signal.aborted)
                throw new DOMException("Cancelled", "AbortError");
            disposeInputs(source.current);
            source.current = opened;
            setInputs(opened);
            setTarget(validTargets(nextKind)[0]);
            setOptions(DEFAULTS);
        }
        catch (e) {
            disposeInputs(opened);
            if (operation.current === controller) {
                if (controller.signal.aborted)
                    setNotice("Opening canceled.");
                else
                    setError(e instanceof Error ? e.message : "These files could not be opened.");
            }
        }
        finally {
            if (operation.current === controller) {
                operation.current = null;
                setBusy("");
            }
        }
    }
    async function print(result: Result, signal?: AbortSignal) {
        if (!result.print || !allowed.current || !mounted.current || signal?.aborted)
            return;
        const { printDocument } = await import("../makers/kit.tsx");
        if (!allowed.current || !mounted.current || signal?.aborted)
            return;
        await printDocument(result.print);
    }
    async function openPrint(result: Result) {
        if (operation.current || !allowed.current)
            return;
        const controller = new AbortController();
        operation.current = controller;
        setBusy("Opening print window");
        setError("");
        try {
            await print(result, controller.signal);
        }
        catch (e) {
            if (operation.current === controller && !controller.signal.aborted)
                setError(e instanceof Error ? e.message : "Printing is unavailable in this browser.");
        }
        finally {
            if (operation.current === controller) {
                operation.current = null;
                setBusy("");
            }
        }
    }
    async function convert() {
        if (operation.current || !inputs.length || !allowed.current)
            return;
        const controller = new AbortController();
        operation.current = controller;
        setBusy("Converting");
        setError("");
        setNotice("");
        setResults([]);
        try {
            const next = await convertInputs(inputs, target, options, controller.signal, text => {
                if (!controller.signal.aborted)
                    setBusy(text);
            });
            if (controller.signal.aborted)
                throw new DOMException("Cancelled", "AbortError");
            setResults(next);
            if (next[0]?.print) {
                await print(next[0], controller.signal);
                if (!controller.signal.aborted)
                    setNotice("Choose Save as PDF in the print window.");
            }
            else
                setNotice("Files are ready to download.");
        }
        catch (e) {
            if (operation.current === controller) {
                if (controller.signal.aborted)
                    setNotice("Conversion canceled.");
                else
                    setError(e instanceof Error ? e.message : "Conversion could not finish in this browser.");
            }
        }
        finally {
            if (operation.current === controller) {
                operation.current = null;
                setBusy("");
            }
        }
    }
    function remove(index: number) {
        if (operation.current || !allowed.current)
            return;
        disposeInputs(source.current.filter((_, i) => i === index));
        const next = source.current.filter((_, i) => i !== index);
        source.current = next;
        setInputs(next);
        setResults([]);
        setNotice("");
    }
    async function downloadAll() {
        if (operation.current || !allowed.current || !results.length)
            return;
        if (results.length === 1) {
            if (results[0].print)
                await openPrint(results[0]);
            else
                download(results[0]);
            return;
        }
        const controller = new AbortController();
        operation.current = controller;
        setBusy("Preparing ZIP…");
        setError("");
        try {
            const blob = await runJob<Blob>({ action: "bundle", files: results.filter((r): r is Result & {
                    blob: Blob;
                } => !!r.blob).map(r => ({ name: r.name, blob: r.blob })) }, controller.signal);
            if (!controller.signal.aborted)
                download({ name: "converted-documents.zip", blob });
        }
        catch (e) {
            if (!controller.signal.aborted)
                setError(e instanceof Error ? e.message : "The ZIP could not be prepared. Download each file individually.");
        }
        finally {
            if (operation.current === controller) {
                operation.current = null;
                setBusy("");
            }
        }
    }
    const disabled = !!busy || !canEdit;
    const activeMatch = /File (\d+) of (\d+)/i.exec(busy), pageMatch = /page (\d+) of (\d+)/i.exec(busy);
    const activeIndex = activeMatch ? Number(activeMatch[1]) - 1 : 0;
    const converting = !!busy && !busy.startsWith("Opening") && !busy.startsWith("Preparing");
    const hints: Record<Target, string> = { pdf: "Print ready", docx: "Editable", html: "Web page", markdown: "Plain markup", text: "Plain text", images: "Pages in ZIP", xlsx: "Spreadsheet", csv: "Table", json: "Structured" };
    const caveat = printPath ? "Choose Save as PDF in the print window." : kind === "pdf" ? target === "docx" ? options.mode === "exact" ? "Text stays editable at page positions. Artwork stays pictures." : "Text and detected structure stay editable. Scanned pages stay pictures." : "Reading order and headings are reconstructed. OCR is not included." : kind === "xlsx" ? "Uses saved values from the chosen sheet; formulas are not calculated."
        : kind === "image" ? "Images combine in selection order, one per page." : kind === "docx" || kind === "html" || kind === "markdown" ? "Styles, lists, tables and embedded images are kept. Pagination may differ." : "Text conversions use UTF-8.";
    const local_c08c6acfff81 = useRef({ inputs, target, options, results, intake, convert, error });
    local_c08c6acfff81.current = { inputs, target, options, results, intake, convert, error };
    usePanelCommand("docconvert", {
        describe: () => describePanelFiles(source.current.map(input => input.file), { target, options }),
        preflight: (command, incoming) => {
            if (operation.current)
                return "Finish the current document operation first.";
            if (command.arguments.action === "export" && !source.current.length && !incoming.length)
                return "Open a document in this converter first.";
            try {
                const kind = incoming.length ? validateFiles(incoming) : source.current[0]?.kind;
                const requested = command.arguments.format;
                const target = requested === "txt" ? "text" : requested === "md" ? "markdown" : requested === "tsv" ? "csv" : requested;
                if (kind && target && !validTargets(kind).includes(target))
                    return "This source document cannot be converted to the requested format by this converter.";
                if (command.arguments.action === "export" && (target ?? local_c08c6acfff81.current.target) === "pdf" && kind && kind !== "image")
                    return "PDF export for this document uses the browser print dialog. Open the converter and choose Save as PDF; no output has been claimed.";
            }
            catch (error) {
                return error instanceof Error ? error.message : "Unsupported document input.";
            }
        },
        execute: async (command, ctx) => {
            const args = command.arguments;
            if (ctx.files.length) {
                await local_c08c6acfff81.current.intake(ctx.files);
                await settlePanelRender(ctx.signal);
                if (source.current.length !== ctx.files.length || local_c08c6acfff81.current.error)
                    throw Error(local_c08c6acfff81.current.error || "The approved document could not be opened.");
            }
            if (!ctx.current())
                throw Error("The selected converter changed.");
            const format = args.format, output: Target = format === "txt" ? "text" : format === "md" ? "markdown" : format === "tsv" ? "csv" : format ?? local_c08c6acfff81.current.target;
            const next: Options = { ...local_c08c6acfff81.current.options, ...(args.paper ? { size: args.paper } : {}), ...(args.margin !== undefined ? { margin: args.margin } : {}), ...(args.image_format ? { format: args.image_format } : {}), ...(args.dpi !== undefined ? { dpi: args.dpi } : {}), ...(args.mode ? { mode: args.mode } : {}), ...(format === "tsv" ? { delimiter: "\t" } : {}) };
            setTarget(output);
            setOptions(next);
            setResults([]);
            await settlePanelRender(ctx.signal);
            if (!ctx.current())
                throw Error("The selected converter changed.");
            if (args.action === "configure")
                return { applied: true, text: "Document converter settings updated in this app." };
            const abort = () => operation.current?.abort();
            ctx.signal.addEventListener("abort", abort, { once: true });
            try {
                await local_c08c6acfff81.current.convert();
            }
            finally {
                ctx.signal.removeEventListener("abort", abort);
            }
            await settlePanelRender(ctx.signal);
            const outputs = local_c08c6acfff81.current.results.filter((result): result is Result & {
                blob: Blob;
            } => !!result.blob);
            if (!outputs.length)
                throw Error(local_c08c6acfff81.current.error || "This export requires the converter's print or download controls. No completed output was confirmed.");
            if (format === "tsv") {
                for (const result of outputs)
                    result.name = result.name.replace(/\.csv$/i, ".tsv");
                setResults([...local_c08c6acfff81.current.results]);
            }
            return { applied: true, text: `${outputs.length} document output${outputs.length === 1 ? "" : "s"} ready to download.`, artifacts: outputs.map(result => ctx.artifact(result.blob, result.name)) };
        },
    });
    return <div className="tf ot stu dc" data-coarse={coarse || undefined} aria-busy={!!busy} onDragEnter={e => {
            if (!e.dataTransfer.types.includes("Files"))
                return;
            e.preventDefault();
            e.stopPropagation();
            dragDepth.current++;
            setDropping(true);
        }} onDragOver={e => {
            if (!e.dataTransfer.types.includes("Files"))
                return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = busy || !canEdit ? "none" : "copy";
        }} onDragLeave={e => {
            e.preventDefault();
            e.stopPropagation();
            if (--dragDepth.current <= 0) {
                dragDepth.current = 0;
                setDropping(false);
            }
        }} onDrop={e => { e.preventDefault(); e.stopPropagation(); dragDepth.current = 0; setDropping(false); void intake(Array.from(e.dataTransfer.files)); }}>
    <Bar name="Document converter" mobilePrimary={<IconBtn icon={SK.plus} label="Open other files" disabled={disabled} onClick={() => picker.current?.click()}/>} mobileItems={[{ label: "Clear files", icon: SK.trash, disabled: disabled || !inputs.length, onSelect: clear }]}><IconBtn icon={SK.plus} label="Open other files" disabled={disabled} onClick={() => picker.current?.click()}/>
      <IconBtn icon={SK.trash} label="Clear files" disabled={disabled || !inputs.length} onClick={clear}/></Bar>
    <input ref={picker} type="file" hidden multiple accept={ACCEPT} aria-label="Choose documents or images" disabled={disabled} onChange={e => { const files = Array.from(e.currentTarget.files ?? []); e.currentTarget.value = ""; void intake(files); }}/>
    {!canEdit && <Notice>This app is read only.</Notice>}
    {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
    {notice && <Notice tone="done" onDismiss={() => setNotice("")}>{notice}</Notice>}
    {!inputs.length ? <><ScrollDropZone icon={SK.doc} title="Convert documents" line="Change formats for documents, tables and images." action={{ label: "Choose files", disabled, onClick: () => picker.current?.click() }} formats={["DOCX", "PDF", "TXT", "MD", "HTML", "CSV", "TSV", "XLSX", "JSON", "JPG", "PNG", "WebP"]}/>
      {busy && <div className="dc-opening" data-bar-glass=""><ConverterFoot busy={{ label: busy, onCancel: () => operation.current?.abort() }}/></div>}</>
            : <ConverterFrame label="Open files" inspector={<fieldset className="cf-options" disabled={disabled}><legend>Conversion options</legend>
        <Section title="Convert to"><FormatTiles label="Convert to" value={target} disabled={disabled} options={validTargets(kind!).map(value => ({ value, label: LABELS[value], hint: hints[value] }))} onChange={value => { setTarget(value); setResults([]); setNotice(""); }}/></Section>
        {(kind === "xlsx" || kind === "csv" || kind === "tsv" || target === "json" || target === "pdf" || target === "images" || target === "csv" || (kind === "pdf" && target === "docx")) && <Section title="Options"><Card>
          {kind === "pdf" && target === "docx" && <Choice<"editable" | "exact"> label="Word layout" value={options.mode ?? "editable"} disabled={disabled} options={[{ value: "editable", label: "Editable (flowing)" }, { value: "exact", label: "Exact layout" }]} onChange={value => change("mode", value)}/>}
          {(kind === "csv" || kind === "tsv") && <Choice label="Cell types" value={options.inferTypes ? "infer" : "text"} disabled={disabled} options={[{ value: "text", label: "Keep as text" }, { value: "infer", label: "Detect numbers and booleans" }]} onChange={value => change("inferTypes", value === "infer")}/>}
          {target === "json" && <Choice label="JSON layout" value={options.jsonShape ?? "objects"} disabled={disabled} options={[{ value: "objects", label: "Objects (first row is keys)" }, { value: "rows", label: "Rows (keep every cell)" }]} onChange={value => change("jsonShape", value as Options["jsonShape"])}/>}
          {kind === "xlsx" && inputs.map((input, index) => <Choice key={index} label={inputs.length === 1 ? "Sheet" : input.file.name} value={input.sheetIndex ?? "0"} disabled={disabled} options={input.sheets!.map((sheet, n) => ({ value: String(n), label: sheet.name }))} onChange={value => {
                                const next = source.current.map((item, i) => i === index ? { ...item, sheetIndex: value } : item);
                                source.current = next;
                                setInputs(next);
                                setResults([]);
                                setNotice("");
                            }}/>)}
          {target === "pdf" && kind === "docx" && <Choice label="Page layout" value={options.preservePage === false ? "custom" : "source"} disabled={disabled} options={[{ value: "source", label: "Keep source sections" }, { value: "custom", label: "Custom page size" }]} onChange={value => change("preservePage", value === "source")}/>}
          {target === "pdf" && (kind !== "docx" || options.preservePage === false) && <><Choice<Options["size"]> label="Page size" value={options.size} disabled={disabled} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "Letter" }, ...(kind === "image" ? [{ value: "fit" as const, label: "Fit image" }] : [])]} onChange={value => change("size", value)}/>
            <Choice label="Margins" value={String(options.margin)} disabled={disabled} options={[{ value: "5", label: "Narrow" }, { value: "14", label: "Standard" }, { value: "25", label: "Wide" }]} onChange={value => change("margin", Number(value))}/></>}
          {target === "images" && <><Choice<Options["format"]> label="Format" value={options.format} disabled={disabled} options={[{ value: "png", label: "PNG" }, { value: "jpeg", label: "JPG" }]} onChange={value => change("format", value)}/>
            <Choice label="Resolution" value={String(options.dpi)} disabled={disabled} options={[{ value: "72", label: "72 DPI" }, { value: "150", label: "150 DPI" }, { value: "300", label: "300 DPI" }]} onChange={value => change("dpi", Number(value))}/></>}
          {target === "csv" && <Choice<Options["delimiter"]> label="Delimiter" value={options.delimiter} disabled={disabled} options={[{ value: ",", label: "Comma" }, { value: ";", label: "Semicolon" }, { value: "\t", label: "Tab" }]} onChange={value => change("delimiter", value)}/>}
        </Card></Section>}
      </fieldset>} note={caveat} foot={<ConverterFoot busy={busy ? { label: busy, onCancel: () => operation.current?.abort() } : undefined} summary={inputs.length + (inputs.length === 1 ? " file" : " files")} primary={results.length ? { label: results[0].print ? "Open print window" : "Download all", disabled: !canEdit, onClick: () => void downloadAll() }
                        : { label: "Convert " + inputs.length + (inputs.length === 1 ? " file" : " files"), disabled: !canEdit, onClick: () => void convert() }} secondary={results.length ? { label: "Convert again", disabled: !canEdit, onClick: () => void convert() } : undefined}/>}>
        {inputs.map((input, index) => <ConverterFile key={index} name={input.file.name} kind="doc" ext={input.file.name.split(".").pop()} status={converting && index === activeIndex ? fileStatus("busy", pageMatch ? `Page ${pageMatch[1]} of ${pageMatch[2]}` : "Converting") : results.length ? fileStatus("done", "Done") : fileStatus("idle", "Ready")} progress={converting && index === activeIndex ? pageMatch ? Math.min(.98, Number(pageMatch[1]) / Number(pageMatch[2])) : -1 : undefined} meta={<>{LABELS[input.kind]} · {bytes(input.file.size)}{input.pageCount ? " · " + input.pageCount + (input.pageCount === 1 ? " page" : " pages") : ""}{input.sheets ? " · " + input.sheets.length + (input.sheets.length === 1 ? " sheet" : " sheets") + " · " + (input.sheets[Number(input.sheetIndex) || 0]?.rowCount ?? 0).toLocaleString() + ((input.sheets[Number(input.sheetIndex) || 0]?.rowCount ?? 0) === 1 ? " row" : " rows") : ""}</>} actions={<IconBtn icon={SK.close} label={"Remove " + input.file.name} disabled={disabled} onClick={() => remove(index)}/>}/>)}
        {!!results.length && <Section title="Results"><div className="stu-files" aria-label="Converted files">{results.map((result, index) => <div className="dc-result" key={index}>
          <FileRow name={result.name} kind="doc" ext={result.name.split(".").pop()} status={fileStatus("done", "Done")} meta={result.blob ? outputMeta(results.length === inputs.length ? inputs[index].file.size : inputs.reduce((sum, input) => sum + input.file.size, 0), result.blob.size) : "Ready to print"} actions={<IconBtn icon={result.print ? SK.doc : SK.download} label={result.print ? "Open print window" : "Download " + result.name} disabled={disabled} onClick={() => {
                                if (result.print)
                                    void openPrint(result);
                                else
                                    download(result);
                            }}/>}/>
          {!!result.warnings?.length && <div className="dc-warnings" role="status">{result.warnings.slice(0, 8).map((warning, i) => <p key={i}>{warning}</p>)}{result.warnings.length > 8 && <p>{result.warnings.length - 8} more pages have the same limitation.</p>}</div>}
          {result.preview !== undefined && <pre className="dc-preview" aria-label={"Preview of " + result.name}>{result.preview || "Empty text"}{result.blob && result.blob.size > 2000 ? "\n…" : ""}</pre>}
        </div>)}</div></Section>}
      </ConverterFrame>}
    {dropping && <div className="cf-drop" aria-hidden="true">{!canEdit ? "This app is read only" : busy ? "Wait for the current operation" : "Drop files to convert"}</div>}
  </div>;
}

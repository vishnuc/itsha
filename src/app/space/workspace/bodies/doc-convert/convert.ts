import { checkCells, MAX_BYTES, plainText, tableDocument, textDocument, type Local_58f2a647b436, type Sheet, type Structure } from "./model.ts";
import type { PdfHandle } from "./pdf.ts";
export type Kind = "docx" | "pdf" | "text" | "markdown" | "html" | "csv" | "tsv" | "xlsx" | "json" | "image";
export type Target = "pdf" | "html" | "markdown" | "text" | "docx" | "images" | "xlsx" | "json" | "csv";
export type Options = {
    size: "a4" | "letter" | "fit";
    margin: number;
    format: "png" | "jpeg";
    dpi: number;
    sheet: string;
    delimiter: "," | ";" | "\t";
    mode?: "editable" | "exact";
    preservePage?: boolean;
    inferTypes?: boolean;
    jsonShape?: "objects" | "rows";
};
export type Input = {
    file: File;
    kind: Kind;
    document?: Local_58f2a647b436;
    sheets?: Sheet[];
    sheetIndex?: string;
    pdf?: PdfHandle;
    pageCount?: number;
};
export type Print = {
    title: string;
    html: string;
    css: string;
    page: {
        size: "a4" | "letter";
        margin: number;
    };
};
export type Result = {
    name: string;
    blob?: Blob;
    preview?: string;
    print?: Print;
    warnings?: string[];
    structure?: Structure;
};
export const ACCEPT = ".docx,.pdf,.txt,.md,.markdown,.html,.htm,.csv,.tsv,.xlsx,.json,.jpg,.jpeg,.png,.webp,.doc,.xls,.ppt,.pptx";
export const LABELS: Record<Target | Kind, string> = { docx: "Word", pdf: "PDF", text: "Plain text", markdown: "Markdown", html: "HTML", csv: "CSV", tsv: "TSV", xlsx: "Excel", json: "JSON", image: "Image", images: "Page images" };
const targets: Record<Kind, Target[]> = { docx: ["pdf", "html", "markdown", "text"], pdf: ["docx", "markdown", "text", "images"], text: ["docx", "pdf", "html", "markdown", "text"], markdown: ["docx", "pdf", "html", "markdown", "text"], html: ["docx", "pdf", "html", "markdown", "text"], csv: ["xlsx", "json", "pdf"], tsv: ["xlsx", "json", "pdf"], xlsx: ["csv", "json", "pdf"], json: ["csv", "xlsx"], image: ["pdf"] };
export const validTargets = (kind: Kind) => targets[kind];
export function fileKind(file: File): Kind {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (["doc", "xls", "ppt"].includes(ext))
        throw new Error("Save it as .docx/.xlsx first. Old binary Office files are not supported.");
    if (ext === "pptx")
        throw new Error("PowerPoint conversion is out of scope for now.");
    const kinds: Record<string, Kind> = { docx: "docx", pdf: "pdf", txt: "text", md: "markdown", markdown: "markdown", html: "html", htm: "html", csv: "csv", tsv: "tsv", xlsx: "xlsx", json: "json", jpg: "image", jpeg: "image", png: "image", webp: "image" };
    if (!kinds[ext])
        throw new Error(`“${file.name}” is not supported. Choose a modern document, table or JPG, PNG or WebP image.`);
    return kinds[ext];
}
export function validateFiles(files: File[]): Kind {
    if (!files.length)
        throw new Error("Choose a file first.");
    const kind = fileKind(files[0]);
    if (files.some(f => fileKind(f) !== kind))
        throw new Error("Choose files of the same type together.");
    if (files.length > (kind === "image" ? 100 : 20))
        throw new Error(`Choose up to ${kind === "image" ? 100 : 20} files at a time.`);
    if (files.some(f => !f.size) || files.reduce((n, f) => n + f.size, 0) > MAX_BYTES)
        throw new Error("Choose non-empty files totaling up to 60 MB.");
    return kind;
}
export async function loadInputLocal(file: File, signal: AbortSignal): Promise<Input> {
    const kind = fileKind(file), input: Input = { file, kind };
    if (signal.aborted)
        throw new DOMException("Cancelled", "AbortError");
    if (kind === "pdf") {
        input.pdf = await (await import("./pdf.ts")).openPdf(new Uint8Array(await file.arrayBuffer()), signal);
        input.pageCount = input.pdf.doc.numPages;
    }
    else if (kind === "docx")
        input.document = await (await import("./docx.ts")).readDocx(new Uint8Array(await file.arrayBuffer()));
    else if (kind === "xlsx")
        input.sheets = await (await import("./xlsx.ts")).readXlsx(new Uint8Array(await file.arrayBuffer()));
    else if (kind !== "image") {
        if (file.size > 12 * 1024 * 1024)
            throw new Error("Use a text, HTML or table file under 12 MB.");
        let text: string;
        try {
            text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()).replace(/^\ufeff/, "");
        }
        catch {
            throw new Error("This text file is not readable as UTF-8. Save it as UTF-8 first.");
        }
        if (kind === "text")
            input.document = textDocument(text);
        else if (kind === "markdown")
            input.document = (await import("./markdown.ts")).readMarkdown(text);
        else if (kind === "html")
            input.document = (await import("./html.ts")).readHtml(text);
        else if (kind === "json") {
            const rows = (await import("./csv.ts")).jsonToRows(text), raw = JSON.parse(text) as unknown[];
            const nested = raw.some(row => row && typeof row === "object" && Object.values(row).some(value => value !== null && typeof value === "object"));
            input.sheets = [{ name: "Sheet 1", rows, nested }];
        }
        else {
            const { parseCsv } = await import("./csv.ts");
            input.sheets = [{ name: "Sheet 1", rows: parseCsv(text, kind === "tsv" ? "\t" : undefined) }];
        }
    }
    if (signal.aborted) {
        input.pdf?.dispose();
        throw new DOMException("Cancelled", "AbortError");
    }
    return input;
}
export function disposeInputsLocal(inputs: Input[]) { inputs.forEach(i => i.pdf?.dispose()); }
function binary(data: Uint8Array, type: string): Blob { return new Blob([new Uint8Array(data).buffer], { type }); }
export function baseName(file: File): string { return file.name.replace(/\.[^.]+$/, "").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 150) || "document"; }
export async function convertInputsLocal(inputs: Input[], target: Target, options: Options, signal: AbortSignal, progress: (s: string) => void): Promise<Result[]> {
    const { check } = await import("./pdf.ts");
    check(signal);
    if (!inputs.length || !validTargets(inputs[0].kind).includes(target))
        throw new Error("Choose a supported conversion.");
    if (inputs[0].kind === "image") {
        const bytes = await (await import("./pdf.ts")).imagesPdf(inputs.map(i => i.file), options.size, options.margin, signal, progress);
        return [{ name: `${inputs.length === 1 ? baseName(inputs[0].file) : "images"}.pdf`, blob: binary(bytes, "application/pdf") }];
    }
    const out: Result[] = [];
    let total = 0;
    for (const [index, input] of inputs.entries()) {
        check(signal);
        progress(`Converting file ${index + 1} of ${inputs.length}`);
        const name = baseName(input.file);
        if (target === "images") {
            const bytes = await (await import("./pdf.ts")).pdfImages(input.pdf!, options.format, options.dpi, signal, progress);
            out.push({ name: `${name}-pages.zip`, blob: binary(bytes, "application/zip") });
        }
        else {
            let sheet = input.sheets?.[Math.min(input.sheets.length - 1, Math.max(0, Number(input.sheetIndex ?? options.sheet) || 0))];
            if (sheet && options.inferTypes && ["csv", "tsv"].includes(input.kind))
                sheet = { ...sheet, rows: (await import("./csv.ts")).inferRows(sheet.rows) };
            if (sheet)
                checkCells(sheet.rows);
            const needsDocument = ["pdf", "docx", "html", "markdown", "text"].includes(target);
            const doc = needsDocument ? input.document ?? (input.pdf ? await (await import("./pdf-layout.ts")).extractPdf(input.pdf, target === "docx" ? options.mode ?? "editable" : "editable", signal, progress, target === "docx") : sheet ? tableDocument(sheet.rows, sheet.widths) : textDocument("")) : textDocument("");
            if (target === "pdf") {
                const html = await import("./html.ts"), preserved = options.preservePage === false ? { ...doc, pages: undefined } : doc;
                out.push({ name: `${name}.pdf`, print: { title: name, html: html.htmlFragment(preserved), css: html.DOCUMENT_CSS + html.pageCss(preserved), page: { size: options.size === "letter" ? "letter" : "a4", margin: options.margin } }, warnings: doc.warnings, structure: doc.structure });
            }
            else if (target === "docx") {
                progress("Writing Word document");
                out.push({ name: `${name}.docx`, blob: binary(await (await import("./docx.ts")).writeDocx(doc), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"), warnings: doc.warnings, structure: doc.structure });
            }
            else if (target === "xlsx")
                out.push({ name: `${name}.xlsx`, blob: binary(await (await import("./xlsx.ts")).writeXlsx(sheet!.rows, sheet!.name, sheet!.widths, sheet!.dates), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") });
            else {
                let text: string, extension: string, mime: string;
                if (target === "html") {
                    text = (await import("./html.ts")).writeHtml(doc, name);
                    extension = "html";
                    mime = "text/html";
                }
                else if (target === "markdown") {
                    text = (await import("./markdown.ts")).writeMarkdown(doc);
                    extension = "md";
                    mime = "text/markdown";
                }
                else if (target === "json") {
                    text = JSON.stringify(options.jsonShape === "rows" ? sheet!.rows : (await import("./csv.ts")).rowsToJson(sheet!.rows), null, 2);
                    extension = "json";
                    mime = "application/json";
                }
                else if (target === "csv") {
                    text = (await import("./csv.ts")).writeCsv(sheet!.rows, options.delimiter);
                    extension = options.delimiter === "\t" ? "tsv" : "csv";
                    mime = extension === "tsv" ? "text/tab-separated-values" : "text/csv";
                }
                else {
                    text = plainText(doc);
                    extension = "txt";
                    mime = "text/plain";
                }
                out.push({ name: `${name}.${extension}`, blob: new Blob([text], { type: `${mime};charset=utf-8` }), preview: text.slice(0, 2000), warnings: doc.warnings, structure: doc.structure });
            }
        }
        const lastResult = out.at(-1), sourceSheet = input.sheets?.[Number(input.sheetIndex ?? options.sheet) || 0];
        if (lastResult && sourceSheet?.nested)
            lastResult.warnings = [...(lastResult.warnings ?? []), "Nested JSON values are kept as JSON text inside cells."];
        if (lastResult && target === "csv" && input.kind === "xlsx")
            lastResult.warnings = [...(lastResult.warnings ?? []), "CSV keeps values. Cell types, column widths and formulas are not stored in CSV."];
        total += out.at(-1)?.blob?.size ?? out.at(-1)?.print?.html.length ?? 0;
        if (total > 180 * 1024 * 1024)
            throw new Error("The converted files exceed 180 MB. Convert fewer files at a time.");
        await new Promise<void>(r => setTimeout(r, 0));
    }
    check(signal);
    return combinePrintResults(out);
}
export function combinePrintResults(out: Result[]): Result[] {
    if (out.length < 2 || !out.every(r => r.print))
        return out;
    const scoped = out.map((r, index) => ({ html: r.print!.html.replace(/dc-page-(\d+)/g, `dc-page-${index}-$1`), css: r.print!.css.replace(/dc-page-(\d+)/g, `dc-page-${index}-$1`).replace(/\bdc(\d+)\b/g, `dc${index}_$1`) }));
    return [{ name: "converted-documents.pdf", print: { ...out[0].print!, title: "Converted documents", html: scoped.map(r => r.html).join('<div style="break-before:page"></div>'), css: scoped.map(r => r.css).join("\n") }, warnings: out.flatMap(r => r.warnings ?? []) }];
}
export function download(result: Result) {
    if (!result.blob)
        return;
    const url = URL.createObjectURL(result.blob), a = document.createElement("a");
    a.href = url;
    a.download = result.name;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

"use client";
import { useEffect, useRef, useState } from "react";
import { useWidget } from "../../widget-context.tsx";
import { usePanelCommand, panelInputFingerprint, type LocalArtifact } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { barPage, ScrollDropZone, Bar, Pop, Row, Rows, Toast, Tool, useCoarse, useToast, useMobileAppHeader } from "../others/ui.tsx";
import { Btn, Card, FormatTiles, IconBtn, Notice, Progress, Section, SK, Slider } from "../studio/Studio.tsx";
import PageGrid from "./PageGrid.tsx";
import DocumentPreview from "./DocumentPreview.tsx";
import SignatureTools, { SignatureDrawing } from "./SignatureTools.tsx";
import FormTools from "./FormTools.tsx";
import { compressPdf, fileSize, sourceBytes, splitZip, type Compression } from "./operations.ts";
import EditOptions, { BackBar, Choice, Group, NumberField, TITLES, TextField, type View } from "./Options.tsx";
import { ACCEPT, IMAGE_ACCEPT, MAX_PAGES, addFiles, baseName, changePages, check, clear, contentStamp, dimensions, download, exportImages, fail, insertBlank, move, notify, pdfBlob, rangeName, ranges, reason, redo, sameContent, selectedPages, turn, uid, undo, useSession, validateForms, writePdf, type Ink, type Session } from "./engine.ts";
import "./pdf-tools.css";
import "../media-fields/media-fields.css";
export default function PdfToolsBody({ wkey }: {
    wkey: string;
}) {
    const widget = useWidget(), s = useSession(widget?.id ?? wkey), coarse = useCoarse(), toast = useToast();
    const mobileHeader = useMobileAppHeader();
    const files = useRef<HTMLInputElement>(null), images = useRef<HTMLInputElement>(null), dragDepth = useRef(0), removal = useRef<Session["undo"]>(null);
    const [view, setView] = useState<View>("pages"), [menu, setMenu] = useState<DOMRect | null>(null), [dropping, setDropping] = useState(false), [reordering, setReordering] = useState(false);
    const [splitMode, setSplitMode] = useState<"ranges" | "every">("ranges"), [rangeText, setRangeText] = useState(""), [every, setEvery] = useState(1);
    const [imageType, setImageType] = useState<"png" | "jpeg">("png"), [dpi, setDpi] = useState<"72" | "150" | "300">("150"), [imageScope, setImageScope] = useState<"all" | "selected">("all");
    const [canShare, setCanShare] = useState(false), [prepared, setPrepared] = useState<{
        session: Session;
        file: File;
        stamp: ReturnType<typeof contentStamp>;
    } | null>(null);
    const [pageIndex, setPageIndex] = useState(0), [ink, setInk] = useState<Ink>({ strokes: [], x: .1, y: .72, width: .35 }), [showDraft, setShowDraft] = useState(true);
    const [compression, setCompression] = useState<Compression>({ method: "raster", dpi: 150, quality: 75 });
    const [compressed, setCompressed] = useState<{
        bytes: Uint8Array;
        stamp: ReturnType<typeof contentStamp>;
        options: Compression;
    } | null>(null);
    const busy = !!s.task, count = s.selected.size, hasPages = s.pages.length > 0;
    const previewIndex = Math.max(0, Math.min(pageIndex, s.pages.length - 1)), previewPage = s.pages[previewIndex];
    const shareReady = prepared?.session === s && sameContent(prepared.stamp, s);
    const compressReady = compressed && compressed.options === compression && sameContent(compressed.stamp, s);
    const usedSources = new Set(s.pages.map(p => p.source));
    const formCount = [...s.sources.values()].filter(f => usedSources.has(f.id)).reduce((n, f) => n + (f.fields?.length ?? 0), 0);
    useEffect(() => {
        try {
            setCanShare(typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [new File([""], "document.pdf", { type: "application/pdf" })] }));
        }
        catch {
            setCanShare(false);
        }
    }, []);
    useEffect(() => {
        if (removal.current && removal.current !== s.undo) {
            toast.hide();
            removal.current = null;
        }
    }, [s.version, s.undo, toast.hide]);
    useEffect(() => { setView("pages"); setPrepared(null); setReordering(false); setMenu(null); setCompressed(null); setInk({ strokes: [], x: .1, y: .72, width: .35 }); setPageIndex(0); }, [s]);
    function open(next: View) {
        if (next === "sign" || next === "forms") {
            const first = s.pages.findIndex(p => s.selected.has(p.id));
            if (first >= 0)
                setPageIndex(first);
        }
        setMenu(null);
        setView(next);
        setPrepared(null);
        setReordering(false);
        s.error = "";
        notify(s);
    }
    async function run(label: string, work: (signal: AbortSignal) => Promise<void>) {
        if (s.task)
            return;
        toast.hide();
        s.error = "";
        s.notice = "";
        s.task = { controller: new AbortController(), label, done: 0, total: 1 };
        notify(s);
        const signal = s.task.controller.signal;
        try {
            if (label !== "Opening files")
                validateForms(s);
            await work(signal);
        }
        catch (e) {
            if (signal.aborted)
                s.notice = label === "Opening files" ? "Opening canceled. No files were added." : "Canceled. Your pages and edits are kept.";
            else {
                s.error = reason(e);
                if (s.error.startsWith("Fill the required field"))
                    setView("forms");
            }
        }
        finally {
            s.task = null;
            notify(s);
        }
    }
    function intake(list: File[], insert = false, imagesOnly = false) {
        if (!list.length || busy)
            return;
        setReordering(false);
        setPrepared(null);
        void run("Opening files", signal => addFiles(s, list, signal, insert, imagesOnly));
    }
    function action(work: () => void) {
        if (busy)
            return;
        toast.hide();
        setPrepared(null);
        try {
            work();
        }
        catch (e) {
            s.error = reason(e);
            notify(s);
        }
    }
    function rotate(by: number) { action(() => changePages(s, s.pages.map(p => s.selected.has(p.id) ? { ...p, rotation: turn(p.rotation + by) } : p))); }
    function duplicate() {
        action(() => {
            if (s.pages.length + count > MAX_PAGES)
                fail("Duplicating these pages would exceed 1,000 pages. Select fewer pages so this device can keep up.");
            const duplicated = new Set<string>();
            const pages = s.pages.flatMap(p => {
                if (!s.selected.has(p.id))
                    return [p];
                const copy = { ...p, id: uid() };
                duplicated.add(copy.id);
                return [p, copy];
            });
            changePages(s, pages, duplicated);
        });
    }
    function removePages() {
        action(() => {
            const n = count;
            changePages(s, s.pages.filter(p => !s.selected.has(p.id)), new Set());
            removal.current = s.undo;
            const snapshot = s.undo;
            toast.show(`${n} ${n === 1 ? "page removed" : "pages removed"}.`, () => {
                if (s.undo === snapshot)
                    undo(s);
            });
        });
    }
    function selectAll(all: boolean) { s.selected = new Set(all ? s.pages.map(p => p.id) : []); s.notice = ""; notify(s); }
    function save(extract = false) {
        void run(extract ? "Extracting pages" : "Saving PDF", async (signal) => {
            const pages = extract ? selectedPages(s) : [...s.pages], indices = pages.map(p => s.pages.findIndex(item => item.id === p.id));
            const bytes = await writePdf(s, pages, signal);
            check(signal);
            download(pdfBlob(bytes), `${baseName(s)}-${extract ? `pages-${rangeName(indices)}` : "edited"}.pdf`);
            s.notice = "PDF downloaded.";
        });
    }
    function split() {
        void run("Splitting PDF", async (signal) => {
            let groups: number[][];
            if (splitMode === "ranges")
                groups = ranges(rangeText, s.pages.length);
            else {
                if (!Number.isInteger(every) || every < 1 || every > s.pages.length)
                    fail(`Choose a whole number between 1 and ${s.pages.length}.`);
                groups = Array.from({ length: Math.ceil(s.pages.length / every) }, (_, i) => Array.from({ length: Math.min(every, s.pages.length - i * every) }, (_, n) => i * every + n));
            }
            if (groups.length === 1) {
                const bytes = await writePdf(s, groups[0].map(n => s.pages[n]), signal);
                check(signal);
                download(pdfBlob(bytes), `${baseName(s)}-pages-${rangeName(groups[0])}.pdf`);
            }
            else {
                const zip = await splitZip(s, groups, signal);
                check(signal);
                download(zip, `${baseName(s)}-split.zip`);
            }
            s.notice = `${groups.length} ${groups.length === 1 ? "PDF downloaded" : "PDFs downloaded in one ZIP"}.`;
        });
    }
    function prepareShare() {
        void run("Preparing PDF to share", async (signal) => {
            const bytes = await writePdf(s, [...s.pages], signal);
            check(signal);
            const file = new File([pdfBlob(bytes)], `${baseName(s)}-edited.pdf`, { type: "application/pdf" });
            if (!navigator.canShare?.({ files: [file] }))
                fail("This browser cannot share this PDF as a file. Use Save as PDF to download it.");
            setPrepared({ session: s, file, stamp: contentStamp(s) });
            s.notice = "PDF ready to share.";
        });
    }
    function share() {
        if (!prepared || !shareReady || busy)
            return;
        void navigator.share({ files: [prepared.file], title: prepared.file.name }).then(() => { s.notice = "PDF shared."; notify(s); }).catch(e => {
            if (!(e instanceof Error && e.name === "AbortError")) {
                s.error = "This browser could not share the PDF. Use Save as PDF to download it.";
                notify(s);
            }
        });
    }
    function compress() {
        if (compressReady && compressed) {
            download(pdfBlob(compressed.bytes), `${baseName(s)}-compressed.pdf`);
            s.notice = "PDF downloaded.";
            notify(s);
            return;
        }
        void run("Compressing PDF", async (signal) => {
            const bytes = await compressPdf(s, compression, signal);
            check(signal);
            setCompressed({ bytes, stamp: contentStamp(s), options: compression });
            s.notice = "PDF ready. Review the size before downloading.";
        });
    }
    function placeSignature() {
        if (!previewPage || !ink.strokes.length)
            return;
        if ((previewPage.ink?.length ?? 0) >= 8) {
            s.error = "This page already has eight signatures. Remove one before placing another.";
            notify(s);
            return;
        }
        const [w, h] = dimensions(previewPage), safe = { ...ink, rotation: previewPage.rotation, y: Math.min(ink.y, Math.max(0, 1 - ink.width * w * .3 / h)) };
        action(() => { changePages(s, s.pages.map(p => p.id === previewPage.id ? { ...p, ink: [...(p.ink ?? []), safe] } : p)); s.notice = "Signature placed. Undo is available."; notify(s); });
        setShowDraft(false);
    }
    const editRows = <>
    <Row icon="text" label="Sign PDF" chevron disabled={!hasPages} onClick={() => open("sign")}/>
    <Row icon="note" label="Fill forms" value={formCount ? String(formCount) : undefined} chevron disabled={!hasPages} onClick={() => open("forms")}/>
  </>;
    const multipleDownloads = <p className="stu-note">Your browser may ask to allow multiple downloads.</p>;
    usePanelCommand("pdftools", {
        describe: () => ({ fingerprint: panelInputFingerprint([[...s.sources.values()].map(source => [source.id, source.fields]), s.pages, [...s.selected], s.options, imageType, dpi]), count: s.sources.size,
            files: [...s.sources.values()].map(source => ({ name: source.name, type: source.kind === "pdf" ? "application/pdf" : source.mime ?? "image/*", size: source.buffer.byteLength + (source.image?.byteLength ?? 0) })) }),
        preflight: (command, incoming) => s.task ? "Finish the current PDF operation first." : !s.pages.length && !incoming.length ? "Open PDF or image files in this PDF app first." : command.arguments.pages !== undefined && command.arguments.pages !== "all" && !incoming.length && command.arguments.pages.some(page => page > s.pages.length) ? "The requested page range exceeds this PDF." : undefined,
        execute: async (command, ctx) => {
            const args = command.arguments;
            if (ctx.files.length) {
                await run("Opening files", signal => addFiles(s, ctx.files, signal, false, false));
                if (s.error)
                    throw Error(s.error);
            }
            if (!ctx.current())
                throw Error("The selected PDF app changed.");
            const indices = args.pages === "all" ? s.pages.map((_, index) => index) : Array.isArray(args.pages) ? args.pages.map(page => page - 1) : s.selected.size ? s.pages.flatMap((page, index) => s.selected.has(page.id) ? [index] : []) : s.pages.map((_, index) => index);
            if (!indices.length || indices.some(index => !s.pages[index]))
                throw Error("The reviewed PDF page selection is no longer available.");
            s.selected = new Set(indices.map(index => s.pages[index].id));
            notify(s);
            if (args.rotate !== undefined)
                changePages(s, s.pages.map(page => s.selected.has(page.id) ? { ...page, rotation: turn(page.rotation + args.rotate!) } : page));
            if (args.format && args.format !== "pdf") {
                setImageType(args.format);
                setImageScope("selected");
                setView("export-images");
            }
            if (args.split) {
                setSplitMode("every");
                setEvery(1);
                setView("split");
            }
            if (args.action === "configure")
                return { applied: true, text: "PDF page selection and edits updated in this app. Undo remains available." };
            const artifacts: LocalArtifact[] = [], abort = () => s.task?.controller.abort();
            ctx.signal.addEventListener("abort", abort, { once: true });
            try {
                await run("Exporting reviewed PDF", async (signal) => {
                    const pages = indices.map(index => s.pages[index]);
                    if (args.format === "png" || args.format === "jpeg")
                        await exportImages(s, pages, args.format, Number(dpi), signal, (blob, name) => artifacts.push(ctx.artifact(blob, name)));
                    else if (args.split)
                        artifacts.push(ctx.artifact(await splitZip(s, indices.map(index => [index]), signal), `${baseName(s)}-split.zip`));
                    else if (args.merge === false && new Set(pages.map(page => page.source)).size > 1) {
                        for (const source of new Set(pages.map(page => page.source))) {
                            const name = source === undefined ? baseName(s) : s.sources.get(source)?.name.replace(/\.pdf$/i, "") ?? baseName(s);
                            artifacts.push(ctx.artifact(pdfBlob(await writePdf(s, pages.filter(page => page.source === source), signal)), `${name}-edited.pdf`));
                        }
                    }
                    else
                        artifacts.push(ctx.artifact(pdfBlob(await writePdf(s, pages, signal)), `${baseName(s)}-edited.pdf`));
                });
            }
            finally {
                ctx.signal.removeEventListener("abort", abort);
            }
            if (s.error || !artifacts.length)
                throw Error(s.error || "The PDF export did not complete.");
            return { applied: true, text: `${artifacts.length} PDF output${artifacts.length === 1 ? "" : "s"} ready to download.`, artifacts };
        },
    });
    return <div className="tf ot pt stu" data-coarse={coarse || undefined} data-drop-files={dropping || undefined} data-editing={view !== "pages" || undefined} onDragEnter={e => {
            if (!e.dataTransfer.types.includes("Files"))
                return;
            e.preventDefault();
            e.stopPropagation();
            dragDepth.current++;
            setDropping(true);
        }} onDragOver={e => {
            if (e.dataTransfer.types.includes("Files")) {
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = busy ? "none" : "copy";
            }
        }} onDragLeave={e => {
            e.preventDefault();
            e.stopPropagation();
            if (--dragDepth.current <= 0) {
                dragDepth.current = 0;
                setDropping(false);
            }
        }} onDrop={e => { e.preventDefault(); e.stopPropagation(); dragDepth.current = 0; setDropping(false); intake(Array.from(e.dataTransfer.files)); }}>
    <Bar name="PDF tools">
      {mobileHeader && <Tool icon="plus" label="Add files" disabled={busy} onClick={() => files.current?.click()}/>}
      {!mobileHeader && hasPages && canShare && <Tool icon="external" label="Share PDF" disabled={busy} onClick={() => open("share")}/>}
      <Tool icon="more" label="PDF tools options" menu on={!!menu} disabled={busy} onClick={e => setMenu(menu ? null : e.currentTarget.getBoundingClientRect())}/>
    </Bar>
    <input ref={files} hidden type="file" multiple accept={ACCEPT} aria-label="Choose PDF files or images" onChange={e => { const list = Array.from(e.target.files ?? []); e.target.value = ""; intake(list); }}/>
    <input ref={images} hidden type="file" multiple accept={IMAGE_ACCEPT} aria-label="Choose images" onChange={e => { const list = Array.from(e.target.files ?? []); e.target.value = ""; intake(list, true, true); }}/>

    {s.task && <div className="pt-progress" data-bar-glass="" role="status" aria-live="polite">
      <div><span>{s.task.label}</span><Progress label="PDF operation progress" value={s.task.done / Math.max(1, s.task.total)}/></div>
      <Btn disabled={s.task.controller.signal.aborted} onClick={() => { s.task?.controller.abort(); notify(s); }}>Cancel</Btn>
    </div>}
    {s.error && <Notice tone="error" onDismiss={() => { s.error = ""; notify(s); }}>{s.error}</Notice>}
    {s.notice && !s.task && <Notice tone="done" onDismiss={() => { s.notice = ""; notify(s); }}>{s.notice}</Notice>}

    {!hasPages && view === "pages" ? <ScrollDropZone icon={SK.doc} title="Make your PDF" line="Merge PDFs, arrange pages or turn images into a PDF." action={{ label: "Choose PDF files", disabled: busy, onClick: () => files.current?.click() }} formats={["PDF", "JPG", "PNG", "WebP", "GIF", "AVIF"]}>{s.undo && <Btn icon={SK.undo} tone="ghost" disabled={busy} onClick={() => action(() => undo(s))}>Undo page edit</Btn>}</ScrollDropZone> : <>
      {!mobileHeader && <div className="stu-toolbar pt-toolbar" data-bar-glass="" role="group" aria-label="Page actions">
        
        <span className="pt-tool-group">
        <IconBtn icon={SK.undo} label="Undo page edit" disabled={busy || !s.undo} onClick={() => action(() => undo(s))}/>
        <IconBtn icon={SK.redo} label="Redo page edit" disabled={busy || !s.future.length} onClick={() => action(() => redo(s))}/>
        <IconBtn icon={SK.plus} label="Add files" disabled={busy} onClick={() => files.current?.click()}/>
        </span>
        <span className="stu-sep"/>
        <span className="pt-tool-group pt-page-tools">
        <IconBtn icon={SK.rotate} className="pt-rotate-left" label="Rotate left" disabled={busy || !count} onClick={() => rotate(-90)}/>
        <IconBtn icon={SK.rotate} label="Rotate right" disabled={busy || !count} onClick={() => rotate(90)}/>
        <IconBtn icon="M8 8h12v13H8zM4 16V3h12" label="Duplicate selected pages" disabled={busy || !count} onClick={duplicate}/>
        <IconBtn icon={SK.left} label="Move selected pages earlier" disabled={busy || !count} onClick={() => action(() => move(s, -1))}/>
        <IconBtn icon={SK.right} label="Move selected pages later" disabled={busy || !count} onClick={() => action(() => move(s, 1))}/>
        <IconBtn icon={SK.doc} label="Insert blank page" disabled={busy} onClick={() => action(() => insertBlank(s))}/>
        <IconBtn icon={SK.grid} label="Reorder pages" pressed={reordering} disabled={busy} onClick={() => setReordering(!reordering)}/>
        <IconBtn icon={SK.trash} label="Delete selected pages" disabled={busy || !count} onClick={removePages}/>
        </span>
        <span className="stu-meta">{s.pages.length} {s.pages.length === 1 ? "page" : "pages"} · {count} selected</span>
      </div>}
      {reordering && <div className="pt-reorder-note" data-bar-glass=""><span>Drag pages to move them.</span><Btn tone="ghost" onClick={() => setReordering(false)}>Done</Btn></div>}
      <div className="stu-work" data-bar-scroll={barPage()}>
        <div className="stu-stage top pt-scroll pt-stage">{["watermark", "numbers", "details", "sign", "forms", "compress"].includes(view) && hasPages ?
                <DocumentPreview session={s} index={previewIndex} onIndex={setPageIndex} compression={view === "compress" ? compression : undefined} overlay={view === "sign" && ink.strokes.length > 0 && showDraft ? <span className="pt-sign-draft" aria-label="Unplaced signature" style={{ left: `${ink.x * 100}%`, top: `${Math.min(ink.y, Math.max(0, 1 - ink.width * dimensions(previewPage)[0] * .3 / dimensions(previewPage)[1])) * 100}%`, width: `${ink.width * 100}%` }}><SignatureDrawing strokes={ink.strokes}/></span> : undefined}/> :
                <PageGrid session={s} pages={s.pages} selection={s.selected} disabled={busy} reordering={reordering}/>}</div>
        <div className="stu-inspector">
        {view !== "pages" && <BackBar title={TITLES[view]} disabled={busy} onBack={() => open("pages")}>
          <IconBtn icon={SK.undo} label="Undo page edit" disabled={busy || !s.undo} onClick={() => action(() => undo(s))}/>
          <IconBtn icon={SK.redo} label="Redo page edit" disabled={busy || !s.future.length} onClick={() => action(() => redo(s))}/>
        </BackBar>}
        <div className="stu-scroll">{mobileHeader && <p className="stu-note" role="status">{s.pages.length} {s.pages.length === 1 ? "page" : "pages"} · {count} selected</p>}<fieldset className="pt-options" disabled={busy}>
          {view === "pages" && <>
            <Section title="Selection"><Card><Row label="Select all" disabled={busy || count === s.pages.length} onClick={() => selectAll(true)}/>
              <Row label="Select none" disabled={busy || !count} onClick={() => selectAll(false)}/></Card></Section>
            <Section title="Edit"><Card>{editRows}<Row icon="image" label="Insert images" chevron onClick={() => open("insert-images")}/>
              <Row icon="text" label="Watermark" value={s.options.watermark.enabled ? "On" : "Off"} chevron onClick={() => open("watermark")}/>
              <Row icon="toc" label="Page numbers" value={s.options.numbers.enabled ? "On" : "Off"} chevron onClick={() => open("numbers")}/>
              <Row icon="note" label="Document details" chevron onClick={() => open("details")}/></Card></Section>
            <Section title="Export"><Card><Row icon="download" label="Compress PDF" disabled={!hasPages} chevron onClick={() => open("compress")}/><Row icon="page" label="Split PDF" disabled={!hasPages} chevron onClick={() => open("split")}/>
              <Row icon="image" label="Pages to images" disabled={!hasPages} chevron onClick={() => { setImageScope(count ? "selected" : "all"); open("export-images"); }}/>
              {canShare && <Row icon="external" label="Share PDF" disabled={!hasPages} chevron onClick={() => open("share")}/>}</Card></Section>
          </>}
          {(view === "watermark" || view === "numbers" || view === "details" || view === "insert-images") && <EditOptions session={s} view={view}/>}
          {view === "split" && <>
            <Group title="Split into files"><Choice label="Method" value={splitMode} options={[{ value: "ranges", label: "Page ranges" }, { value: "every", label: "Every few pages" }]} onChange={setSplitMode}/>
              {splitMode === "ranges" ? <TextField label="Ranges" value={rangeText} onChange={setRangeText} maxLength={6000} placeholder="e.g. 1-3, 4, 5-9"/>
                    : <NumberField label="Pages per file" value={every} onChange={setEvery} min={1} max={s.pages.length}/>}</Group>
            <p className="stu-note">One PDF per range in the current page order. Multiple files download as one ZIP.</p>
          </>}
          {view === "export-images" && <>
            <Group title="Image export"><Choice label="Pages" value={imageScope} options={[{ value: "all", label: "All pages" }, { value: "selected", label: "Selected pages", disabled: !count }]} onChange={setImageScope}/>
              <Choice label="Resolution" value={dpi} options={[{ value: "72", label: "72 DPI" }, { value: "150", label: "150 DPI" }, { value: "300", label: "300 DPI" }]} onChange={setDpi}/></Group>
            <Section title="Format"><FormatTiles label="Format" value={imageType} options={[{ value: "png", label: "PNG", hint: "Lossless" }, { value: "jpeg", label: "JPEG", hint: "Compact" }]} onChange={setImageType}/></Section>{multipleDownloads}
          </>}
          {view === "forms" && <FormTools session={s}/>}
          {view === "sign" && <SignatureTools ink={ink} onInk={value => { setInk(value); setShowDraft(true); }} page={previewPage} disabled={busy} onPlace={placeSignature} onRemove={() => action(() => changePages(s, s.pages.map(p => p.id === previewPage?.id ? { ...p, ink: p.ink?.slice(0, -1) } : p)))}/>}
          {view === "compress" && <>
            <Group title="Compression"><Choice label="Method" value={compression.method} options={[{ value: "raster", label: "Smaller page images" }, { value: "pack", label: "Pack objects · keep text" }]} onChange={method => setCompression({ ...compression, method })}/>
              {compression.method === "raster" && <><Choice label="Resolution" value={String(compression.dpi)} options={[{ value: "72", label: "72 DPI · screen" }, { value: "150", label: "150 DPI · balanced" }, { value: "200", label: "200 DPI · detail" }, { value: "300", label: "300 DPI · print" }]} onChange={dpi => setCompression({ ...compression, dpi: Number(dpi) })}/>
                <Slider label="JPEG quality" value={compression.quality} min={25} max={95} reset={75} format={v => `${v}%`} onChange={quality => setCompression({ ...compression, quality })}/></>}
            </Group>
            <p className="stu-note">{compression.method === "raster" ? "Converts pages to JPEG images. Searchable text, links, forms and accessibility tags are removed." : "Packs PDF objects without reducing image quality. Already compact files may not shrink."}</p>
            {compressReady && compressed && <div className="pt-size-result" role="status"><div><span>Source files</span><strong>{fileSize(sourceBytes(s))}</strong></div><div><span>Output PDF</span><strong>{fileSize(compressed.bytes.length)}</strong></div>
              <p>{sourceBytes(s) > compressed.bytes.length ? `${((1 - compressed.bytes.length / sourceBytes(s)) * 100).toFixed(1)}% smaller than source files` : "No size reduction. Keep your source files or lower the quality."}</p></div>}
            <p className="stu-note">Size includes your current page edits. Inspect full resolution in the preview before downloading.</p>
          </>}
          {view === "share" && <p className="stu-note">Prepare your file, then open your device’s share options.</p>}
          {view === "clear" && <p className="stu-note">Clear these files and edits? Downloads stay on your device. This cannot be undone.</p>}
        </fieldset></div>
        <div className="stu-inspector-foot">
          {view === "pages" && <Btn disabled={busy || !count} onClick={() => save(true)}>Extract selected</Btn>}
          <p className="stu-note">Stays on this device. Form values become page content; bookmarks, attachments and certificate signatures are not preserved.</p>
          {view === "pages" ? <Btn tone="primary" wide disabled={busy || !hasPages} onClick={() => save()}>Save as PDF</Btn>
                : view === "sign" && showDraft && ink.strokes.length > 0 ? <Btn tone="primary" wide disabled={busy || !hasPages} onClick={placeSignature}>Place signature</Btn>
                    : view === "compress" ? <Btn tone="primary" wide disabled={busy || !hasPages} onClick={compress}>{compressReady ? "Download PDF" : "Create compressed PDF"}</Btn>
                        : view === "insert-images" ? <Btn tone="primary" wide disabled={busy} onClick={() => images.current?.click()}>Choose images</Btn>
                            : view === "split" ? <Btn tone="primary" wide disabled={busy || !hasPages} onClick={split}>Split and download</Btn>
                                : view === "export-images" ? <Btn tone="primary" wide disabled={busy || !hasPages || (imageScope === "selected" && !count)} onClick={() => void run("Exporting page images", async (signal) => {
                                        const pages = imageScope === "selected" ? selectedPages(s) : [...s.pages];
                                        await exportImages(s, pages, imageType, Number(dpi), signal);
                                        s.notice = `${pages.length} page images downloaded.`;
                                    })}>Download images</Btn>
                                    : view === "share" ? <Btn tone="primary" wide disabled={busy || !hasPages} onClick={shareReady ? share : prepareShare}>{shareReady ? "Share PDF" : "Prepare PDF"}</Btn>
                                        : view === "clear" ? <><Btn disabled={busy} onClick={() => open("pages")}>Keep files</Btn><Btn tone="primary" className="pt-danger" disabled={busy} onClick={() => { clear(s); setCompressed(null); setPrepared(null); setInk({ strokes: [], x: .1, y: .72, width: .35 }); toast.hide(); open("pages"); }}>Clear files</Btn></>
                                            : <><Btn tone="primary" wide disabled={busy || !hasPages} onClick={() => save()}>Save as PDF</Btn><Btn tone="ghost" disabled={busy} onClick={() => open("pages")}>Done</Btn></>}
        </div></div></div>
      </>}

    {menu && <Pop anchor={menu} onClose={() => setMenu(null)} label="PDF tools options" headerOptions>
      <Rows label="Pages"><Row icon="plus" label="Add files" onClick={() => { setMenu(null); files.current?.click(); }}/>
        <Row icon="image" label="Insert images" chevron onClick={() => open("insert-images")}/>
        <Row icon="page" label="Insert blank page" onClick={() => { setMenu(null); action(() => insertBlank(s)); }}/>
        <Row icon="retry" label="Undo page edit" disabled={!s.undo} onClick={() => { setMenu(null); action(() => undo(s)); }}/>
        <Row icon="retry" label="Redo page edit" disabled={!s.future.length} onClick={() => { setMenu(null); action(() => redo(s)); }}/></Rows>
      {mobileHeader && (hasPages || view !== "pages") && <Rows label="Selected pages">
        <Row icon="rotate" label="Rotate left" disabled={busy || !count} onClick={() => { setMenu(null); rotate(-90); }}/>
        <Row icon="rotate" label="Rotate right" disabled={busy || !count} onClick={() => { setMenu(null); rotate(90); }}/>
        <Row label="Duplicate selected pages" disabled={busy || !count} onClick={() => { setMenu(null); duplicate(); }}/>
        <Row icon="left" label="Move selected pages earlier" disabled={busy || !count} onClick={() => { setMenu(null); action(() => move(s, -1)); }}/>
        <Row icon="right" label="Move selected pages later" disabled={busy || !count} onClick={() => { setMenu(null); action(() => move(s, 1)); }}/>
        <Row label="Reorder pages" check={reordering} disabled={busy} onClick={() => { setMenu(null); setReordering(!reordering); }}/>
        <Row icon="trash" label="Delete selected pages" disabled={busy || !count} onClick={() => { setMenu(null); removePages(); }}/>
      </Rows>}
      <Rows label="Edit">{editRows}<Row icon="text" label="Watermark" value={s.options.watermark.enabled ? "On" : "Off"} chevron onClick={() => open("watermark")}/>
        <Row icon="toc" label="Page numbers" value={s.options.numbers.enabled ? "On" : "Off"} chevron onClick={() => open("numbers")}/>
        <Row icon="note" label="Document details" chevron onClick={() => open("details")}/></Rows>
      <Rows label="Export"><Row icon="download" label="Compress PDF" disabled={!hasPages} chevron onClick={() => open("compress")}/><Row icon="page" label="Split PDF" disabled={!hasPages} chevron onClick={() => open("split")}/>
        <Row icon="image" label="Pages to images" disabled={!hasPages} chevron onClick={() => { setImageScope(count ? "selected" : "all"); open("export-images"); }}/>
        {canShare && <Row icon="external" label="Share PDF" disabled={!hasPages} chevron onClick={() => open("share")}/>}</Rows>
      <Rows label="Files"><Row icon="clear" label="Clear open files" danger disabled={!s.sources.size && !hasPages} onClick={() => open("clear")}/></Rows>
    </Pop>}
    {dropping && <div className="pt-drop-overlay" aria-hidden="true">{busy ? "Wait for the current operation" : "Drop PDFs or images to add pages"}</div>}
    <Toast toast={toast.toast} hide={toast.hide}/>
  </div>;
}

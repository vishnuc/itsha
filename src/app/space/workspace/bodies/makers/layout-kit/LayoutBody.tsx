"use client";
import { EditorNotice } from "../../EditorNotice.tsx";
import { useMemo, useState } from "react";
import { DesignToolbar, useDesignHistory } from "../design-kit/DesignTools.tsx";
import { ButtonRow, Btn } from "../../studio/Studio.tsx";
import { DateField, MakerChoice, MakerField, MakerFrame, downloadBlob, printDocument, safeFileName, useMakerDoc, type MakerAction } from "../kit.tsx";
import { InspectorGroup as MakerGroup, StudioRepeatRows as RepeatRows } from "./controls.tsx";
import { useToast } from "../../others/ui.tsx";
import { BLOCK_LABELS, BLOCK_OPTIONS, TEMPLATE_OPTIONS, blockCap, emptyBlock, templateBlocks, type LayoutDoc } from "./model.ts";
import { layoutSheet, pngSheet, sheetDocument, type Photos } from "./art.ts";
import { ChoiceTiles, DesignChoices, PHOTO_NOTE, PhotoField, SheetPreview, useQrs } from "./controls.tsx";
function TimeField({ value, onChange }: {
    value: string;
    onChange: (value: string) => void;
}) {
    return <MakerField label="Time" type="time" maxLength={5} value={value} onChange={onChange}/>;
}
export default function LayoutBody({ kind, read }: {
    kind: "poster" | "flyer";
    read: (raw: unknown) => LayoutDoc;
}) {
    const maker = useDesignHistory(useMakerDoc(read)), { doc, set, canEdit } = maker, toast = useToast();
    const [photos, setPhotos] = useState<Photos>({}), [busy, setBusy] = useState(false), [dpi, setDpi] = useState("300"), [guides, setGuides] = useState(false);
    const qr = useQrs(doc.blocks.filter(b => b.type === "qr").map(b => b.text));
    const sheet = useMemo(() => layoutSheet(doc, photos, qr.qrs), [doc, photos, qr.qrs]);
    const patch = (next: Partial<LayoutDoc>, wait = 600) => set(prev => ({ ...prev, ...next }), wait);
    const name = kind === "poster" ? "Poster" : "Flyer", blocked = busy || maker.loading || qr.pending || !!qr.error;
    const status = qr.error || (qr.pending ? "Preparing QR codes…" : busy ? "Preparing export…" : "");
    async function run(format: "png" | "svg" | "pdf") {
        if (blocked)
            return;
        maker.flush();
        setBusy(true);
        try {
            if (format === "svg")
                downloadBlob(new Blob([sheet.svg], { type: "image/svg+xml;charset=utf-8" }), safeFileName(doc.title, "svg"));
            else if (format === "png") {
                downloadBlob(await pngSheet(sheet, Number(dpi)), safeFileName(doc.title, "png"));
                toast.show(`PNG downloaded at ${dpi} pixels per inch.`);
            }
            else
                await printDocument(sheetDocument(doc.title, [sheet]));
        }
        catch (error) {
            toast.show(error instanceof Error ? error.message : "The export could not finish.");
        }
        finally {
            setBusy(false);
        }
    }
    const actions: MakerAction[] = [
        { label: "Export SVG", icon: "download", disabled: blocked, onClick: () => run("svg") },
        { label: "Print or save PDF", icon: "page", disabled: blocked, onClick: () => run("pdf") },
        { label: "Export PNG", icon: "download", disabled: blocked, onClick: () => run("png") }
    ];
    const editor = <>
    <DesignToolbar history={maker} detail={`${sheet.width} × ${sheet.height} mm`}/>
    <MakerGroup title="Design">
      <MakerField label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/>
      <ChoiceTiles label="Template" value={doc.template} options={TEMPLATE_OPTIONS} onChange={template => patch({ template }, 0)}/>
      <MakerChoice label="Paper size" value={doc.size} options={[...(kind === "flyer" ? [{ value: "a5" as const, label: "A5" }] : []), { value: "a4", label: "A4" }, { value: "a3", label: "A3" }, { value: "letter", label: "Letter" }, { value: "tabloid", label: "Tabloid" }]} onChange={size => patch({ size }, 0)}/>
      <DesignChoices palette={doc.palette} font={doc.font} onPalette={palette => patch({ palette }, 0)} onFont={font => patch({ font }, 0)}/>
      <MakerChoice label="Alignment" value={doc.alignment} options={[{ value: "auto", label: "Template default" }, { value: "left", label: "Left" }, { value: "center", label: "Center" }, { value: "right", label: "Right" }]} onChange={alignment => patch({ alignment }, 0)}/>
      <MakerChoice label="Block spacing" value={String(doc.spacing)} options={[...new Set([8, 16, 24, 32, 48, doc.spacing])].sort((a, b) => a - b).map(n => ({ value: String(n), label: ({ 8: "Tight", 16: "Compact", 24: "Standard", 32: "Relaxed", 48: "Open" } as Record<number, string>)[n] ?? String(n) }))} onChange={spacing => patch({ spacing: Number(spacing) }, 0)}/>
      <div className="lk-sample"><button type="button" className="stu-link" onClick={() => {
            const before = doc;
            patch({ blocks: templateBlocks(doc.template) }, 0);
            toast.show("Sample content applied.", () => { set(before, 0); });
        }}>Use sample content</button></div>
    </MakerGroup>
    <MakerGroup title="Blocks">
      <RepeatRows label="Block" items={doc.blocks} max={12} itemKey={b => b.id} create={() => emptyBlock("body", crypto.randomUUID())} onChange={blocks => {
            patch({ blocks }, 0);
        }} renderItem={(block, _index, change) => <>
        <MakerChoice label="Type" value={block.type} options={BLOCK_OPTIONS.map(value => ({ value, label: BLOCK_LABELS[value] }))} onChange={type => change({ ...block, type })}/>
        {block.type === "details" ? <>
          <DateField label="Date" value={block.date} onChange={date => change({ ...block, date })}/>
          <TimeField value={block.time} onChange={time => change({ ...block, time })}/>
          <MakerField label="Place" value={block.place} maxLength={180} onChange={place => change({ ...block, place })}/>
        </> : block.type === "image" ? <>
          <PhotoField maxEdge={2400} value={photos[block.id] ?? ""} onChange={value => {
                    const before = photos[block.id] ?? "";
                    setPhotos(prev => {
                        const next = Object.entries({ ...prev, [block.id]: value }), active = new Set(doc.blocks.map(b => b.id));
                        return Object.fromEntries([...next.filter(([id]) => active.has(id)), ...next.filter(([id]) => !active.has(id)).slice(-20)]);
                    });
                    if (before && !value)
                        toast.show("Photo removed.", () => setPhotos(prev => ({ ...prev, [block.id]: before })));
                }} report={toast.show}/>
          <MakerField label="Description" value={block.text} maxLength={120} onChange={text => change({ ...block, text })}/>
        </> : <MakerField label={block.type === "qr" ? "QR text or link" : "Text"} value={block.text} maxLength={blockCap(block.type)} multiline={block.type === "body" || block.type === "contact"} onChange={text => change({ ...block, text })}/>}
      </>}/>
      <p className="mk-note">{PHOTO_NOTE}</p>
    </MakerGroup>
    <MakerGroup title="Export">
      <MakerChoice label="PNG resolution" value={dpi} options={[{ value: "150", label: "150 pixels per inch" }, { value: "300", label: "300 pixels per inch" }]} onChange={setDpi}/>
      <p className="mk-note">{Math.round(sheet.width / 25.4 * Number(dpi))} × {Math.round(sheet.height / 25.4 * Number(dpi))} px. Print at actual size; check QR codes on paper.</p>
      {status && <p className="lk-status" role="status">{status}</p>}
      <ButtonRow className="lk-export"><Btn tone="primary" disabled={blocked} onClick={() => { void run("pdf"); }}>Print or save PDF</Btn>
      <Btn disabled={blocked} onClick={() => { void run("png"); }}>Export PNG</Btn><Btn disabled={blocked} onClick={() => { void run("svg"); }}>Export SVG</Btn></ButtonRow>
    </MakerGroup>
  </>;
    return <MakerFrame name={name} {...maker} canEdit={canEdit} toast={toast} actions={actions} editor={editor} preview={<><EditorNotice>{status && <p className="lk-status" role="status">{status}</p>}</EditorNotice><DesignToolbar guides={guides} onGuides={() => setGuides(v => !v)} detail="Guides stay out of exports"/><SheetPreview sheets={[sheet]} guides={guides}/>{doc.blocks.some(b => b.type === "image") && <EditorNotice><p className="mk-note">{PHOTO_NOTE}</p></EditorNotice>}</>}/>;
}

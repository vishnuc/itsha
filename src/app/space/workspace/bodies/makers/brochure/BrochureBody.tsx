"use client";
import { EditorNotice } from "../../EditorNotice.tsx";
import { useMemo, useState } from "react";
import { ButtonRow, Btn, SK } from "../../studio/Studio.tsx";
import { MakerChoice, MakerField, MakerFrame, downloadBlob, printDocument, safeFileName, useMakerDoc } from "../kit.tsx";
import { SwitchRow, useToast } from "../../others/ui.tsx";
import { DesignChoices, InspectorGroup as MakerGroup, PHOTO_NOTE, PhotoField, SheetPreview } from "../layout-kit/controls.tsx";
import { pngSheet, sheetDocument, type Photos } from "../layout-kit/art.ts";
import { DesignToolbar, useDesignHistory } from "../design-kit/DesignTools.tsx";
import { readBrochure, type BrochureDoc, type BrochurePanel } from "./model.ts";
import { brochureSheets } from "./document.ts";
export default function BrochureBody() {
    const maker = useDesignHistory(useMakerDoc(readBrochure)), { doc, set } = maker, toast = useToast();
    const [photos, setPhotos] = useState<Photos>({}), [busy, setBusy] = useState(false), [selected, select] = useState(0);
    const sheets = useMemo(() => brochureSheets(doc, photos), [doc, photos]);
    const patch = (next: Partial<BrochureDoc>, wait = 600) => set(prev => ({ ...prev, ...next }), wait);
    const panel = (index: number, next: Partial<BrochurePanel>) => set(prev => ({ ...prev, panels: prev.panels.map((p, i) => i === index ? { ...p, ...next } : p) }));
    async function run(format: "pdf" | "png" | "svg") {
        if (busy || maker.loading)
            return;
        setBusy(true);
        maker.flush();
        try {
            if (format === "pdf")
                await printDocument(sheetDocument(doc.title, sheets));
            else {
                const files: Record<string, Uint8Array> = {};
                for (const sheet of sheets)
                    files[`${sheet.label.toLowerCase()}.${format}`] = new Uint8Array(await (format === "png" ? await pngSheet(sheet, 300) : new Blob([sheet.svg], { type: "image/svg+xml;charset=utf-8" })).arrayBuffer());
                const { zipSync } = await import("fflate");
                downloadBlob(new Blob([zipSync(files, { level: format === "svg" ? 6 : 0 })], { type: "application/zip" }), safeFileName(`${doc.title}-${format}`, "zip"));
                toast.show(`Both sides exported as ${format.toUpperCase()}.`);
            }
        }
        catch (error) {
            toast.show(error instanceof Error ? error.message : "The export could not finish.");
        }
        finally {
            setBusy(false);
        }
    }
    const labels = doc.fold === "tri" ? ["Front cover", "Inside left", "Inside center", "Inside right", "Tuck flap", "Back cover"] : ["Front cover", "Inside left", "Inside right", "Back cover"];
    const index = Math.min(selected, labels.length - 1), p = doc.panels[index], blocked = busy || maker.loading;
    const editor = <>
    <DesignToolbar history={maker} detail={`${labels.length} panels · ${sheets[0].width} × ${sheets[0].height} mm`}/>
    <MakerGroup title="Brochure">
      <MakerField label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/>
      <MakerChoice label="Fold" value={doc.fold} options={[{ value: "tri", label: "Tri-fold" }, { value: "bi", label: "Bi-fold" }]} onChange={fold => patch({ fold }, 0)}/>
      <MakerChoice label="Paper size" value={doc.size} options={[{ value: "a4", label: "A4 landscape" }, { value: "letter", label: "Letter landscape" }]} onChange={size => patch({ size }, 0)}/>
      <DesignChoices palette={doc.palette} font={doc.font} onPalette={palette => patch({ palette }, 0)} onFont={font => patch({ font }, 0)}/>
      <SwitchRow label="Print fold guides" on={doc.guides} onChange={guides => patch({ guides }, 0)}/>
      <p className="mk-note">Print both sides at actual size with short-edge binding. Fold guides {doc.guides ? "will print" : "are off"}.</p>
    </MakerGroup>
    <MakerGroup title="Panels in reading order">
      <nav className="design-panel-nav" aria-label="Brochure panels">{labels.map((label, i) => <button type="button" key={i} aria-pressed={i === index} onClick={() => { maker.flush(); select(i); }}><span>{i + 1} · {label}</span><small>{doc.panels[i].heading || "Empty heading"}</small></button>)}</nav>
    </MakerGroup>
    <MakerGroup key={p.id} title={`${index + 1} · ${labels[index]}`}>
      <MakerField label="Heading" value={p.heading} maxLength={100} onChange={heading => panel(index, { heading })}/>
      <MakerField label="Body" multiline value={p.body} maxLength={1400} onChange={body => panel(index, { body })}/>
      <MakerField label="Contact or footer" multiline value={p.contact} maxLength={240} onChange={contact => panel(index, { contact })}/>
      <PhotoField maxEdge={2400} value={photos[p.id] ?? ""} onChange={value => {
            const before = photos[p.id] ?? "";
            setPhotos(prev => ({ ...prev, [p.id]: value }));
            if (before && !value)
                toast.show("Photo removed.", () => setPhotos(prev => ({ ...prev, [p.id]: before })));
        }} report={toast.show}/>
    </MakerGroup>
    <p className="mk-note">{PHOTO_NOTE}</p>
    <MakerGroup title="Export">
      <p className="mk-note">PNG: 300 pixels per inch. SVG and PDF preserve vector text. Photos retain their source resolution.</p>
      <ButtonRow className="lk-export"><Btn tone="primary" icon={SK.doc} disabled={blocked} onClick={() => { void run("pdf"); }}>Print or save PDF</Btn><Btn disabled={blocked} onClick={() => { void run("png"); }}>PNG sides ZIP</Btn><Btn disabled={blocked} onClick={() => { void run("svg"); }}>SVG sides ZIP</Btn></ButtonRow>
    </MakerGroup>
  </>;
    return <MakerFrame name="Brochure" {...maker} toast={toast} editor={editor} preview={<><EditorNotice>{busy && <p className="lk-status" role="status">Preparing export…</p>}</EditorNotice><SheetPreview sheets={sheets}/><EditorNotice><p className="mk-note">{PHOTO_NOTE}</p></EditorNotice></>} actions={[{ label: "Print both sides or save PDF", icon: "page", disabled: blocked, onClick: () => run("pdf") }, { label: "Export both sides PNG", icon: "download", disabled: blocked, onClick: () => run("png") }, { label: "Export both sides SVG", icon: "download", disabled: blocked, onClick: () => run("svg") }]}/>;
}

"use client";
import { useRef, useState } from "react";
import { Btn, FormatTiles, IconBtn, Notice, Progress, SK, SkIcon } from "../bodies/studio/Studio.tsx";
import { local_2ad1ab77a494, isGeo, isInk, type El } from "./doc.ts";
import { boxOf, useEditor, type Editor } from "./editor.ts";
import { copyPng, download, fileName, pngSize, toPng, toSvg, toSvgAsync } from "./export.ts";
import { GEO_LABEL } from "./Chrome.tsx";
export function ExportPanel({ editor, back }: {
    editor: Editor;
    back: () => void;
}) {
    const doc = useEditor(editor, s => s.doc), selection = useEditor(editor, s => s.selection);
    const [format, setFormat] = useState<"png" | "svg">("png"), [scope, setScope] = useState<"all" | "selection">("all");
    const [background, setBackground] = useState<"paper" | "transparent">("paper"), [scale, setScale] = useState<"1" | "2" | "3">("2");
    const [busy, setBusy] = useState(false), [result, setResult] = useState<{
        error: boolean;
        text: string;
    } | null>(null);
    const running = useRef(false);
    const selected = doc.elements.filter(e => !e.hidden && selection.includes(e.id)).map(e => e.id);
    const only = scope === "selection" ? selected : undefined, transparent = background === "transparent";
    const out = scope === "selection" && !selected.length ? null : toSvg(doc, only, transparent);
    const size = out && (format === "png" ? pngSize(out.width, out.height, Number(scale)) : out);
    const run = (copy: boolean) => {
        if (!out || running.current)
            return;
        running.current = true;
        setBusy(true);
        setResult(null);
        let work: Promise<unknown>;
        try {
            work = copy ? copyPng(doc, only, transparent, Number(scale)) : format === "png"
                ? toPng(doc, only, transparent, Number(scale)).then(blob => download(blob, fileName(doc, "png")))
                : toSvgAsync(doc, only, transparent).then(file => {
                    if (!file)
                        throw new Error("There is nothing to export yet.");
                    download(new Blob([file.svg], { type: "image/svg+xml" }), fileName(doc, "svg"));
                });
        }
        catch (error) {
            work = Promise.reject(error);
        }
        void work.then(() => setResult({ error: false, text: copy ? "Picture copied." : "Export ready." }), error => setResult({ error: true, text: error instanceof Error ? error.message : "Export failed. Try again." }))
            .finally(() => { running.current = false; setBusy(false); });
    };
    return <div className="stu cv-panel" aria-busy={busy}>
    <div className="cv-panel-head"><IconBtn icon={SK.left} label="Back to options" onClick={back} disabled={busy}/><strong>Export</strong></div>
    <FormatTiles label="Format" value={format} onChange={setFormat} disabled={busy} options={[{ value: "png", label: "PNG", hint: "Picture" }, { value: "svg", label: "SVG", hint: "Vector" }]}/>
    <FormatTiles label="Export area" value={scope} onChange={setScope} disabled={busy} options={[{ value: "all", label: "Canvas" }, { value: "selection", label: "Selection", disabled: !selected.length }]}/>
    <FormatTiles label="Background" value={background} onChange={setBackground} disabled={busy} options={[{ value: "paper", label: "White" }, { value: "transparent", label: "Transparent" }]}/>
    {format === "png" && <FormatTiles label="Resolution" value={scale} onChange={setScale} disabled={busy} options={[{ value: "1", label: "1×" }, { value: "2", label: "2×" }, { value: "3", label: "3×" }]}/>}
    <p className="cv-panel-meta">{size ? `${size.width.toLocaleString()} × ${size.height.toLocaleString()} px${format === "svg" ? " · Scalable" : ""}` : "Select visible objects to export."}</p>
    {format === "png" && out && size && size.width < out.width * Number(scale) - 1 && <p className="cv-panel-meta">Sized to this browser’s image limit.</p>}
    {doc.elements.some(e => e.kind === "image" && !e.hidden && (!only || only.includes(e.id))) && <p className="cv-panel-meta">Linked pictures need a connection. SVG keeps their links.</p>}
    <div className="cv-panel-actions"><Btn tone="primary" icon={SK.download} disabled={!out || busy} onClick={() => run(false)}>Export {format.toUpperCase()}</Btn>
      {format === "png" && <Btn icon={SK.doc} disabled={!out || busy} onClick={() => run(true)}>Copy picture</Btn>}</div>
    {busy && <Progress label="Preparing export"/>}
    {result && <Notice tone={result.error ? "error" : "done"}>{result.text}</Notice>}
  </div>;
}
const objectName = (e: El) => e.text?.trim().replace(/\s+/g, " ") || (isInk(e) ? e.kind === "pen" ? "Pen stroke" : "Highlighter stroke" : local_2ad1ab77a494(e) ? "Local_8f0d706fff25" : e.kind === "sticky" ? "Sticky note" : isGeo(e) ? GEO_LABEL[e.kind as keyof typeof GEO_LABEL] : e.kind === "section" ? "Section" : e.kind[0].toUpperCase() + e.kind.slice(1));
const eye = "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z";
const eyeOff = "m3 3 18 18M9.5 5.3A13 13 0 0 1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-3.5 4.3M6.2 6.2A21 21 0 0 0 2 12s3.5 7 10 7a13 13 0 0 0 5.8-1.5";
export function ObjectsPanel({ editor, back }: {
    editor: Editor;
    back: () => void;
}) {
    const doc = useEditor(editor, s => s.doc), selection = useEditor(editor, s => s.selection), editable = useEditor(editor, s => s.canEdit && s.ready);
    const [limit, setLimit] = useState(60);
    const elements = [...doc.elements].reverse(), picked = editor.selected(), single = picked.length === 1 ? picked[0] : null;
    const index = single ? doc.elements.findIndex(e => e.id === single.id) : -1;
    const choose = (e: El) => {
        editor.chooseTool("select");
        editor.set({ selection: [e.id] });
        if (!e.hidden)
            editor.reveal(boxOf(doc, e));
    };
    return <div className="stu cv-panel cv-objects">
    <div className="cv-panel-head"><IconBtn icon={SK.left} label="Back to options" onClick={back}/><strong>Objects</strong><span>{elements.length}</span></div>
    {editable && <div className="cv-object-actions" role="toolbar" aria-label="Object actions">
      <IconBtn icon={SK.up} label="Move forward" disabled={!single || single.locked || index === doc.elements.length - 1} onClick={() => single && editor.stepOrder(single.id, true)}/>
      <IconBtn icon={SK.down} label="Move backward" disabled={!single || single.locked || index <= 0} onClick={() => single && editor.stepOrder(single.id, false)}/>
      <IconBtn icon={SK.doc} label="Duplicate selected objects" disabled={!picked.length} onClick={() => editor.duplicateSelection()}/>
      <IconBtn icon={SK.trash} label="Delete selected objects" disabled={!picked.some(e => !e.locked)} onClick={() => editor.deleteSelection()}/>
    </div>}
    {!elements.length && <p className="cv-panel-meta">No objects yet.</p>}
    <div className="cv-object-list" role="group" aria-label="Objects, front to back">
      {elements.slice(0, limit).map(e => <div key={e.id} className="cv-object" data-selected={selection.includes(e.id) || undefined} data-hidden={e.hidden || undefined}>
        {null}
        {editable ? <><IconBtn icon={e.hidden ? eyeOff : eye} label={`${e.hidden ? "Show" : "Hide"} ${objectName(e).slice(0, 50)}`} pressed={!!e.hidden} onClick={() => editor.patch([e.id], { hidden: e.hidden ? undefined : true }, true)}/>
          <IconBtn icon={SK.lock} label={`${e.locked ? "Unlock" : "Lock"} ${objectName(e).slice(0, 50)}`} pressed={!!e.locked} onClick={() => editor.patch([e.id], { locked: e.locked ? undefined : true }, true)}/></>
                : <span className="cv-object-flags">{e.hidden && <SkIcon d={eyeOff}/>}{e.locked && <SkIcon d={SK.lock}/>}</span>}
      </div>)}
    </div>
    {elements.length > limit && <Btn onClick={() => setLimit(n => n + 60)}>Show more ({elements.length - limit})</Btn>}
  </div>;
}

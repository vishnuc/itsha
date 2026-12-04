"use client";
import { inputSent, inputRefused, useUniversalReceiver } from "../universal-input.tsx";
import { fitted } from "../canvas/text.ts";
import { PanelMaximise, usePanelMaximiseItem } from "../PanelMaximise.tsx";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useWidget } from "../widget-context.tsx";
import { SaveStatus } from "../save-status.tsx";
import { EditorNotice } from "./EditorNotice.tsx";
import { Editor, useEditor, type Defaults, type Mode } from "../canvas/editor.ts";
import { CanvasEditor } from "../canvas/CanvasEditor.tsx";
import { CANVAS_MAX_BYTES, duplicate, sanitize, type Background, type Doc } from "../canvas/doc.ts";
import { route } from "../canvas/geom.ts";
import { Glyph } from "../canvas/icons.tsx";
import { Pop } from "../canvas/Chrome.tsx";
import { download, fileName } from "../canvas/export.ts";
import { ExportPanel, ObjectsPanel } from "../canvas/Panels.tsx";
import { STARTERS, starter } from "../canvas/templates.ts";
import { touchScreen } from "../canvas/input.ts";
import { baseKey } from "../modules.ts";
import { BASE_KEY_OF, KIND_PLURAL, TOOL_NAME_MAX, instanceOf } from "../tools.ts";
import { rememberTool, useToolLabels, widgetLabel } from "../tool-names.ts";
import { refreshTools } from "../tools-store.ts";
import { useIsBoardOwner, useOwnBoard } from "../space-access.ts";
import { BACK_LAYER, useBack } from "../back-stack.ts";
import { WIcon } from "../WIcon.tsx";
import { BodyShareTag } from "../../../../local/adapters/unit_befc00792236243c.ts";
import { CHROME } from "../icons.ts";
import { PanelRename, RenameDialog } from "./PanelRename.tsx";
import { isPublicView } from "../public/public-mode.ts";
import { ToolMoreMenu, type ToolMoreItem } from "./ToolMoreMenu.tsx";
import { renameTool } from "./RenameTool.tsx";
import { LoaderRing } from "../PanelLoader.tsx";
import { PresentationWait } from "../presentation.tsx";
const DEFAULTS_KEY = (mode: Mode) => `itsha-canvas-defaults-${mode}`;
function readDefaults(mode: Mode): Partial<Defaults> {
    try {
        const v = JSON.parse(localStorage.getItem(DEFAULTS_KEY(mode)) ?? "null");
        return v && typeof v === "object" ? v : {};
    }
    catch {
        return {};
    }
}
type Saved = {
    kind: "flowchart" | "drawing";
    id: string;
};
export default function CanvasBody({ wkey }: {
    wkey: string;
}) {
    const widget = useWidget()!;
    const base = baseKey(wkey), mode: Mode = base === "flowchart" || base === "flowcharts" ? "flow" : "draw";
    const toolId = instanceOf(wkey), saved: Saved | null = toolId ? { kind: mode === "flow" ? "flowchart" : "drawing", id: toolId } : null;
    const status = widget.contentSync?.status;
    const loadFailed = (status === "error" || status === "conflict" || status === "unloaded") && !widget.state.canvas && !widget.contentSync?.hasDraft;
    const ready = status !== "loading" && status !== "unloaded" && !loadFailed;
    const [slow, setSlow] = useState(false), [tries, setTries] = useState(0);
    useEffect(() => {
        if (ready || loadFailed || !widget.active) {
            setSlow(false);
            return;
        }
        const timer = setTimeout(() => setSlow(true), 8000);
        return () => clearTimeout(timer);
    }, [ready, loadFailed, tries, widget.active]);
    const [editor] = useState(() => {
        const value = new Editor(mode, sanitize(widget.state.canvas), readDefaults(mode));
        value.set({ canEdit: widget.canEdit, ready });
        return value;
    });
    const live = useRef(widget);
    useLayoutEffect(() => { live.current = widget; });
    const sent = useRef(JSON.stringify(editor.state.doc));
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const flush = useCallback(() => {
        if (timer.current) {
            clearTimeout(timer.current);
            timer.current = null;
        }
        const doc = editor.state.doc, json = JSON.stringify(doc);
        if (json === sent.current)
            return;
        sent.current = json;
        live.current.update({ canvas: doc });
    }, [editor]);
    useEffect(() => {
        editor.setCommitHandler(() => {
            if (timer.current)
                clearTimeout(timer.current);
            timer.current = setTimeout(flush, 350);
        });
    }, [editor, flush]);
    useLayoutEffect(() => { editor.set({ canEdit: widget.canEdit, ready }); }, [editor, widget.canEdit, ready]);
    const busy = useEditor(editor, s => s.gesture || !!s.editing);
    const inputNode = useRef<string | null>(null), inputProblem = useRef("");
    useUniversalReceiver({ enabled: !busy, text: value => {
            inputProblem.current = "";
            if (value.length > 4000) {
                inputProblem.current = "Canvas labels hold up to 4,000 characters.";
                editor.notice(inputProblem.current);
                return;
            }
            const existing = inputNode.current ? editor.el(inputNode.current) : undefined;
            if (existing) {
                const next = fitted({ ...existing, text: value });
                if (!editor.commit({ ...editor.state.doc, elements: editor.state.doc.elements.map(element => element.id === existing.id ? next : element) }))
                    inputProblem.current = "The canvas is full or could not save this label.";
            }
            else if (value.trim()) {
                const label = editor.newShape("text", editor.toWorld(editor.size.w / 2, editor.size.h / 2));
                label.text = value;
                if (editor.add([fitted(label)], { select: false }))
                    inputNode.current = label.id;
                else
                    inputProblem.current = "The canvas is full or could not add this label.";
            }
        }, send: () => {
            if (inputProblem.current)
                return inputRefused(inputProblem.current);
            flush();
            widget.contentSync?.flush();
            inputNode.current = null;
            return inputSent();
        }, unavailable: !ready ? "This canvas is still loading." : undefined });
    const incoming = widget.state.canvas;
    useEffect(() => {
        if (!incoming || busy)
            return;
        const clean = sanitize(incoming);
        if (!clean)
            return;
        const json = JSON.stringify(clean);
        if (json === sent.current || json === JSON.stringify(editor.state.doc)) {
            sent.current = json;
            return;
        }
        if (timer.current) {
            flush();
            return;
        }
        sent.current = json;
        editor.replace(clean);
    }, [incoming, busy, editor, flush]);
    useEffect(() => {
        if (busy)
            widget.contentSync?.pause();
        else
            widget.contentSync?.resume();
    }, [busy, widget.contentSync]);
    useEffect(() => {
        const now = () => { flush(); live.current.contentSync?.flush(); };
        const hidden = () => {
            if (document.visibilityState === "hidden")
                now();
        };
        window.addEventListener("pagehide", now);
        document.addEventListener("visibilitychange", hidden);
        return () => { window.removeEventListener("pagehide", now); document.removeEventListener("visibilitychange", hidden); flush(); };
    }, [flush]);
    const defaults = useEditor(editor, s => s.defaults);
    useEffect(() => {
        try {
            localStorage.setItem(DEFAULTS_KEY(mode), JSON.stringify(defaults));
        }
        catch { }
    }, [defaults, mode]);
    useEffect(() => () => editor.dispose(), [editor]);
    const noun = mode === "flow" ? "flowchart" : "drawing";
    const name = saved ? widgetLabel(`${BASE_KEY_OF[saved.kind]}:${saved.id}`, noun) : noun;
    const progress = widget.contentSync?.progress ?? null, known = !!widget.state.canvas;
    const creating = status === "loading" && !!widget.contentSync?.message.startsWith("Saving this new");
    const retry = () => { setSlow(false); setTries(n => n + 1); widget.contentSync?.retry(); };
    const retryLoad = !ready && known && status !== "unloaded" && slow ? retry : undefined;
    const loader = loadFailed ? <div className="cv-state error" data-cv-ui="" role="alert"><div className="cv-load">
      <p className="cv-load-line"><span>Couldn’t load this {noun}.</span><button type="button" onClick={retry}>Try again</button></p>
    </div></div>
        : known ? undefined
            : <PresentationWait><div className="cv-state" data-cv-ui="" role="status" aria-live="polite" aria-busy="true"><div className="cv-load">
      <LoaderRing />
      <p className="cv-load-line">
        <small>{creating ? `Saving this new ${noun}…` : slow ? `Still loading ${name}…` : `Loading ${name}…`}</small>
        {slow && <button type="button" onClick={retry}>Try again</button>}
      </p>
      {progress !== null && <span className="cv-progress" aria-hidden="true"><i style={{ transform: `scaleX(${progress})` }}/></span>}
    </div></div></PresentationWait>;
    return <div className="cv-host" onBlur={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                flush();
                widget.contentSync?.flush();
            }
        }}>
    <CanvasEditor editor={editor} label={mode === "flow" ? "Flowchart" : "Drawing"} header={<Header editor={editor} saved={saved} retryLoad={retryLoad}/>} status={!ready ? loader : !widget.canEdit ? <EditorNotice><div className="cv-readonly" data-cv-ui=""><Glyph name="lock"/>View only</div></EditorNotice> : undefined}/>
  </div>;
}
function Header({ editor, saved, retryLoad }: {
    editor: Editor;
    saved: Saved | null;
    retryLoad?: () => void;
}) {
    const widget = useWidget()!, owner = useIsBoardOwner(), ownBoard = useOwnBoard();
    useToolLabels();
    const docTitle = useEditor(editor, s => s.doc.title), editable = useEditor(editor, s => s.canEdit), ready = useEditor(editor, s => s.ready);
    const typing = useEditor(editor, s => !!s.editing);
    useEditor(editor, s => s.doc);
    const [renaming, setRenaming] = useState(false), [anchor, setAnchor] = useState<DOMRect | null>(null);
    const menu = useEditor(editor, s => s.menu);
    const header = useRef<HTMLDivElement>(null);
    const [renameDialog, setRenameDialog] = useState(false);
    const flow = editor.mode === "flow";
    const title = saved ? widgetLabel(`${BASE_KEY_OF[saved.kind]}:${saved.id}`, docTitle) : docTitle;
    const canEdit = editable && ready, canRename = canEdit && (!saved || (owner && !widget.foreign));
    const home = !!saved && !widget.foreign && ownBoard;
    useBack(home && !!widget.mobile && !!widget.active, () => widget.update({ home: true }), BACK_LAYER.tool);
    const rename = async (name: string) => {
        editor.setTitle(name);
        if (!saved)
            return;
        try {
            const res = await fetch("/api/v1/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ do: "update", tool: saved.kind, in: saved.id, data: { name } }) });
            const data = await res.json().catch(() => null);
            if (!res.ok || data?.status !== "done" || !data.data?.tool) {
                editor.notice(data?.text || "The name could not be saved.");
                return;
            }
            rememberTool(data.data.tool);
            void refreshTools();
        }
        catch {
            editor.notice("Could not connect. The name was not saved.");
        }
    };
    const maximise = usePanelMaximiseItem();
    if ((widget.compact ?? widget.mobile) && !isPublicView()) {
        const items: ToolMoreItem[] = [
            ...(canEdit || !ready ? [
                { label: "Redo", icon: "M15 14l-4-4 4-4M20 10H9a5 5 0 0 0 0 10", disabled: !canEdit || typing || !editor.canRedo(), onSelect: () => editor.undo(true) }
            ] : []),
            ...(retryLoad ? [{ label: "Try again", onSelect: retryLoad }] : []),
            ...(canRename ? [{ label: "Rename", icon: CHROME.pencil, onSelect: () => setRenameDialog(true), separator: true }] : []),
            { label: "Options", icon: CHROME.sliders, disabled: typing, onSelect: () => {
                    const at = header.current?.querySelector(".tf-more")?.getBoundingClientRect();
                    if (at) {
                        setAnchor(at);
                        editor.openMenu("options");
                    }
                } },
            ...(maximise ? [{ ...maximise, separator: true }] : [])
        ];
        return <div ref={header} className="tf-bar cv-bar tf-mobile-bar" data-bar-glass="" data-cv-ui="">
      {home && <button type="button" className="tf-menu" aria-label={`Back to saved ${KIND_PLURAL[saved.kind]}`} onClick={() => widget.update({ home: true })}><WIcon d={CHROME.back}/></button>}
      <span className="tf-title" title={title}><span className="cv-title tf-mobile-canvas-title">
        <span>{title}</span>
        <EditorNotice><SaveStatus /></EditorNotice>
      </span></span>
      {(canEdit || !ready) && <button type="button" className="tf-tool" aria-label="Undo" title="Undo" disabled={!canEdit || typing || !editor.canUndo()} onClick={() => editor.undo()}><Glyph name="undo"/></button>}
      <ToolMoreMenu title={title} items={items}/>
      {!widget.mobile && <BodyShareTag />}
      {renameDialog && canRename && <RenameDialog heading={`Rename ${flow ? "flowchart" : "drawing"}`} field="Name" max={saved ? TOOL_NAME_MAX : 100} name={title} onSave={async (name) => {
                    editor.setTitle(name);
                    if (saved)
                        await renameTool(saved.kind, saved.id, name);
                }} onClose={() => setRenameDialog(false)}/>}
      {menu === "options" && anchor && <Pop anchor={anchor} place="below" label="Options" onClose={() => editor.set({ menu: null })}><Options editor={editor} close={() => editor.set({ menu: null })}/></Pop>}
    </div>;
    }
    return <div className="tf-bar cv-bar" data-cv-ui="">
    {home && <button type="button" className="tf-menu" title={`Back to saved ${KIND_PLURAL[saved.kind]}`} aria-label={`Back to saved ${KIND_PLURAL[saved.kind]}`} onClick={() => widget.update({ home: true })}><WIcon d={CHROME.back}/></button>}
    <span className="tf-title"><span className="cv-title">
      {renaming ? <input className="cv-title-in" autoFocus defaultValue={title} maxLength={saved ? TOOL_NAME_MAX : 100} aria-label="Name" onFocus={e => e.currentTarget.select()} onBlur={e => {
                setRenaming(false);
                const v = e.target.value.trim();
                if (v && v !== title)
                    void rename(v);
            }} onKeyDown={e => {
                e.stopPropagation();
                if (e.key === "Enter")
                    e.currentTarget.blur();
                if (e.key === "Escape") {
                    e.currentTarget.value = title;
                    e.currentTarget.blur();
                }
            }}/>
            : <button type="button" className="cv-title-btn" title={canRename ? "Rename" : title} onClick={() => canRename && setRenaming(true)}><span>{title}</span></button>}
      <EditorNotice><SaveStatus /></EditorNotice>
    </span></span>
    
    {canRename && !renaming && <PanelRename label="Rename" heading={`Rename ${flow ? "flowchart" : "drawing"}`} field="Name" max={saved ? TOOL_NAME_MAX : 100} name={title} onSave={async (name) => {
                editor.setTitle(name);
                if (saved)
                    await renameTool(saved.kind, saved.id, name);
            }}/>}
    <span className="tf-aside">
      {(canEdit || !ready) && <>
        <button type="button" className="tf-tool" aria-label="Undo" title="Undo" disabled={!canEdit || typing || !editor.canUndo()} onClick={() => editor.undo()}><Glyph name="undo"/></button>
        <button type="button" className="tf-tool" aria-label="Redo" title="Redo" disabled={!canEdit || typing || !editor.canRedo()} onClick={() => editor.undo(true)}><Glyph name="redo"/></button>
      </>}
      <button type="button" className="tf-tool" data-pop-anchor="" disabled={typing} aria-label={flow ? "Flowchart options" : "Drawing options"} title="Options" aria-expanded={menu === "options"} onClick={e => { setAnchor(e.currentTarget.getBoundingClientRect()); editor.openMenu("options"); }}><Glyph name="more"/></button>
    </span>
    <PanelMaximise />
    <BodyShareTag />
    {menu === "options" && anchor && <Pop anchor={anchor} place="below" label="Options" onClose={() => editor.set({ menu: null })}><Options editor={editor} close={() => editor.set({ menu: null })}/></Pop>}
  </div>;
}
function Options({ editor, close }: {
    editor: Editor;
    close: () => void;
}) {
    const doc = useEditor(editor, s => s.doc), canEdit = useEditor(editor, s => s.canEdit && s.ready), penMode = useEditor(editor, s => s.penMode);
    const ready = useEditor(editor, s => s.ready);
    const [page, setPage] = useState<"main" | "starters" | "keys" | "export" | "objects">("main");
    const flow = editor.mode === "flow", empty = !doc.elements.length;
    const file = useRef<HTMLInputElement>(null);
    const run = (f: () => unknown) => {
        close();
        try {
            const r = f();
            if (r instanceof Promise)
                r.catch(err => editor.notice(err instanceof Error ? err.message : "That did not work."));
        }
        catch (err) {
            editor.notice(err instanceof Error ? err.message : "That did not work.");
        }
    };
    const addStarter = (id: (typeof STARTERS)[number]["id"]) => run(() => {
        const box = editor.contentBox(), at = box ? { x: box.x + box.w + 400, y: box.y + box.h / 2 } : editor.toWorld(editor.size.w / 2, editor.size.h / 2);
        const els = starter(id, at);
        editor.add(els, { select: false });
        editor.set({ selection: els.filter(e => e.kind !== "arrow").map(e => e.id) });
        requestAnimationFrame(() => editor.fit(null, 1));
    });
    const importJson = async (f?: File) => {
        if (!f)
            return;
        try {
            if (f.size > CANVAS_MAX_BYTES * 2 + 16384)
                throw new Error("That file is too large. Choose a smaller Itsha canvas file.");
            const data = sanitize(JSON.parse(await f.text()));
            if (!data)
                throw new Error("Choose an Itsha canvas file.");
            const byId = new Map(data.elements.map(e => [e.id, e]));
            const copies = duplicate(data.elements, 0, 0, (e, w) => { const r = route(e, byId); const p = w === "a" ? r.start : r.end; return [p.x, p.y]; });
            editor.add(copies);
            requestAnimationFrame(() => editor.fit(null, 1));
        }
        catch (err) {
            editor.notice(err instanceof Error ? err.message : "That file could not be read.");
        }
    };
    if (page === "export")
        return <ExportPanel editor={editor} back={() => setPage("main")}/>;
    if (page === "objects")
        return <ObjectsPanel editor={editor} back={() => setPage("main")}/>;
    if (page === "starters")
        return <div className="cv-menu"><div className="cv-list">
    <button type="button" onClick={() => setPage("main")}><Glyph name="prev" className="menu-ic"/><span>Starters</span></button><hr />
    {STARTERS.map(t => <button key={t.id} type="button" onClick={() => addStarter(t.id)}><Glyph name={t.icon} className="menu-ic"/><span>{t.name}</span></button>)}
  </div></div>;
    if (page === "keys")
        return <div className="cv-menu"><div className="cv-list cv-keys">
    <button type="button" onClick={() => setPage("main")}><Glyph name="prev" className="menu-ic"/><span>Keyboard shortcuts</span></button><hr />
    {(flow ? [["Select / pan", "V / H"], ["Rectangle, ellipse, decision", "R, O, D"], ["Local_faf974ea4e45", "S, T, C"], ["Next connected shape", "⌘/Ctrl Enter"], ["Connected shape that way", "⌥/Alt + arrow"], ["Edit label", "Enter, or just type"]]
                : [["Pen, highlighter, eraser", "P, M, E"], ["Rectangle, ellipse", "R, O"], ["Line, arrow", "L, A"], ["Text, sticky note", "T, S"], ["Undo / redo by touch", "Two / three-finger tap"]]).concat([
                ["Undo / redo", "⌘/Ctrl Z, ⇧⌘/Ctrl Z"], ["Duplicate, copy, paste", "⌘/Ctrl D, C, V"], ["Duplicate while dragging", "⌥/Alt drag"], ["Nudge", "Arrows (⇧ for 10)"],
                ["Pan", "Space-drag, scroll"], ["Zoom", "⌘/Ctrl scroll, pinch"], ["Fit / 100% / selection", "⇧1, ⇧0, ⇧2"], ["Front / back", "] / ["], ["Group", "⌘/Ctrl G"]
            ]).map(([a, k]) => <div key={a} className="cv-key"><span>{a}</span><kbd>{k}</kbd></div>)}
  </div></div>;
    return <div className="cv-menu"><div className="cv-list">
    {flow && canEdit && <button type="button" onClick={() => setPage("starters")}><Glyph name="rounded" className="menu-ic"/><span>Add a starter</span><Glyph name="more"/></button>}
    {flow && canEdit && doc.elements.filter(e => e.kind !== "arrow" && e.kind !== "line").length >= 2 && <>
      <button type="button" onClick={() => run(() => editor.tidy("down"))}><Glyph name="tidyDown" className="menu-ic"/><span>Tidy up, top to bottom</span></button>
      <button type="button" onClick={() => run(() => editor.tidy("right"))}><Glyph name="tidyRight" className="menu-ic"/><span>Tidy up, left to right</span></button>
    </>}
    <button type="button" disabled={empty || !ready} onClick={() => setPage("export")}><Glyph name="download" className="menu-ic"/><span>Export</span><Glyph name="more"/></button>
    <button type="button" disabled={!ready} onClick={() => setPage("objects")}><Glyph name="front" className="menu-ic"/><span>Objects</span><Glyph name="more"/></button>
    <hr />
    {canEdit && (flow
            ? <button type="button" role="switch" aria-checked={doc.bg !== "none"} onClick={() => editor.setBackground(doc.bg === "none" ? "dots" : "none")}><Glyph name="dots" className="menu-ic"/><span>Dot grid</span><i className={`cv-switch${doc.bg !== "none" ? " on" : ""}`}/></button>
            : <div className="cv-seg" role="group" aria-label="Background">{(["none", "dots", "lines", "grid"] as Background[]).map(b => <button key={b} type="button" className={doc.bg === b ? "on" : ""} aria-label={b === "none" ? "Blank" : b[0].toUpperCase() + b.slice(1)} title={b === "none" ? "Blank" : b[0].toUpperCase() + b.slice(1)} onClick={() => editor.setBackground(b)}><Glyph name={b === "none" ? "blank" : b}/></button>)}</div>)}
    {!flow && canEdit && <button type="button" role="switch" aria-checked={penMode} onClick={() => editor.set({ penMode: !penMode })}><Glyph name="pen" className="menu-ic"/><span>Pen only (fingers pan)</span><i className={`cv-switch${penMode ? " on" : ""}`}/></button>}
    <button type="button" disabled={empty} onClick={() => run(() => editor.fit(null, 2))}><Glyph name="fit" className="menu-ic"/><span>Zoom to fit</span></button>
    {canEdit && <button type="button" disabled={empty} onClick={() => run(() => editor.selectAll())}><Glyph name="select" className="menu-ic"/><span>Select all</span></button>}
    {!touchScreen() && <button type="button" onClick={() => setPage("keys")}><Glyph name="text" className="menu-ic"/><span>Keyboard shortcuts</span><Glyph name="more"/></button>}
    <hr />
    <button type="button" disabled={empty} onClick={() => run(() => download(new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }), fileName(doc, "json")))}><Glyph name="download" className="menu-ic"/><span>Save a copy (JSON)</span></button>
    {canEdit && <button type="button" onClick={() => file.current?.click()}><Glyph name="plus" className="menu-ic"/><span>Import a copy</span></button>}
    {canEdit && <button type="button" className="danger" disabled={empty} onClick={() => run(() => { editor.clear(); editor.notice("Canvas cleared — Undo brings it back."); })}><Glyph name="eraser" className="menu-ic"/><span>Clear canvas</span></button>}
    <input ref={file} type="file" accept=".json,application/json" hidden onChange={e => { void importJson(e.target.files?.[0]); e.target.value = ""; close(); }}/>
  </div></div>;
}
export type { Doc };

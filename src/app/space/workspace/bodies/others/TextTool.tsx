"use client";
import { PresentationWait } from "../../presentation.tsx";
import { EditorNotice } from "../EditorNotice.tsx";
import { inputSent, inputRefused, useUniversalReceiver } from "../../universal-input.tsx";
import { Fragment, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { inline } from "../md.tsx";
import { useWidget } from "../../widget-context.tsx";
import { downloadText } from "../../tool-experience.ts";
import { CONTENT_MAX, TEXT_COLORS, TEXT_MAX, readText, writeText, type Align, type TextColor, type TextDoc, type TextMode } from "./content.ts";
import { barPage, Bar, Icon, MenuHead, Pop, Row, Rows, Seg, Toast, Tool, useToast, useWriter, useMobileAppHeader } from "./ui.tsx";
import { NoteMarkdown, continueList, sourceIndex, toggleTaskLine } from "./note-md.tsx";
const WAIT = 800;
const COLOR_LABEL: Record<TextColor, string> = { blue: "Blue", green: "Green", orange: "Orange", red: "Red", violet: "Violet" };
const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);
const sizesItself = () => typeof CSS !== "undefined" && CSS.supports?.("field-sizing", "content");
function autosize(ta: HTMLTextAreaElement) {
    if (sizesItself())
        return;
    const sc = ta.closest<HTMLElement>(".ot-text-scroll"), top = sc?.scrollTop ?? 0;
    ta.style.height = "0px";
    ta.style.height = `${ta.scrollHeight}px`;
    if (sc)
        sc.scrollTop = top;
}
function caretTop(ta: HTMLTextAreaElement, index: number): number {
    const cs = getComputedStyle(ta), m = document.createElement("div");
    for (const p of ["boxSizing", "width", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight", "textTransform", "wordSpacing", "tabSize", "textIndent"] as const)
        m.style[p] = cs[p];
    m.style.cssText += ";position:absolute;visibility:hidden;left:-9999px;top:0;white-space:pre-wrap;overflow-wrap:anywhere;border-style:solid;border-color:transparent";
    m.textContent = ta.value.slice(0, index);
    const mark = document.createElement("span");
    mark.textContent = "​";
    m.append(mark);
    document.body.append(m);
    const y = mark.offsetTop;
    m.remove();
    return y;
}
function headingLines(text: string): ReactNode[] {
    return text.split("\n").flatMap((line, i) => {
        const clean = line.replace(/^\s*(#{1,6}\s+|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+|>\s?)/, "");
        return i ? [<br key={`b${i}`}/>, <Fragment key={i}>{inline(clean)}</Fragment>] : [<Fragment key={i}>{inline(clean)}</Fragment>];
    });
}
function fitHeading(box: HTMLElement, el: HTMLElement) {
    const cs = getComputedStyle(box);
    const W = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), H = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (W <= 0 || H <= 0)
        return;
    const ta = el instanceof HTMLTextAreaElement && !sizesItself() ? el : null;
    const tall = () => {
        if (ta) {
            ta.style.height = "0px";
            ta.style.height = `${ta.scrollHeight}px`;
        }
        return el.scrollHeight;
    };
    let lo = 14, hi = 200, best = 14;
    for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2;
        el.style.fontSize = `${mid}px`;
        if (tall() <= H + 1 && el.scrollWidth <= W + 1) {
            best = mid;
            lo = mid;
        }
        else
            hi = mid;
    }
    el.style.fontSize = `${Math.floor(best)}px`;
    tall();
}
export default function TextTool() {
    const widget = useWidget()!;
    const mobileHeader = useMobileAppHeader();
    const raw = widget.state.content ?? "";
    const saved = useMemo(() => readText(raw), [raw]);
    const loading = widget.contentSync?.status === "loading" || widget.contentSync?.status === "unloaded", canEdit = widget.canEdit && !loading;
    const writer = useWriter();
    const { toast, show, hide } = useToast();
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState<string | null>(null);
    const [full, setFull] = useState(false);
    const history = useRef<{
        undo: TextDoc[];
        redo: TextDoc[];
        at: number;
    }>({ undo: [], redo: [], at: 0 });
    const [menu, setMenu] = useState<DOMRect | null>(null);
    const root = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null), area = useRef<HTMLTextAreaElement>(null), headingEl = useRef<HTMLDivElement>(null);
    const entry = useRef<{
        index: number;
        y: number | null;
    } | null>(null);
    if (!editing && draft !== null && saved.text === draft)
        setDraft(null);
    const text = draft ?? saved.text;
    const doc: TextDoc = { ...saved, text };
    const size = useMemo(() => writeText({ ...saved, text }).length, [saved, text]);
    const heading = doc.mode === "heading";
    const align: Align = doc.align ?? (heading ? "center" : "left");
    function remember(group = false) {
        const h = history.current, now = Date.now(), before = readText(writer.latest());
        if ((!group || now - h.at > 1000) && writeText(h.undo[h.undo.length - 1] ?? { text: "", mode: "note" }) !== writeText(before))
            h.undo = [...h.undo.slice(-39), before];
        if (!h.undo.length)
            h.undo.push(before);
        h.redo = [];
        h.at = now;
    }
    function save(next: TextDoc, wait: number) {
        if (next.text.length > TEXT_MAX || writeText(next).length > CONTENT_MAX) {
            setFull(true);
            return false;
        }
        remember();
        const ok = writer.write(writeText(next), wait);
        if (ok) {
            setDraft(next.text);
            setFull(false);
        }
        return ok;
    }
    function travel(direction: "undo" | "redo") {
        const h = history.current, from = h[direction], to = h[direction === "undo" ? "redo" : "undo"], previous = from.pop();
        if (!previous)
            return;
        const current = readText(writer.latest());
        if (!writer.write(writeText(previous))) {
            from.push(previous);
            return;
        }
        to.push(current);
        h.at = 0;
        setDraft(previous.text);
        setFull(false);
    }
    function startEdit(index: number, y: number | null) {
        if (!canEdit)
            return;
        entry.current = { index, y };
        setDraft(text);
        history.current.at = 0;
        setEditing(true);
    }
    function stopEdit() { writer.flush(); setEditing(false); }
    useLayoutEffect(() => {
        if (!editing)
            return;
        const ta = area.current, sc = scroller.current, e = entry.current;
        entry.current = null;
        if (!ta)
            return;
        autosize(ta);
        ta.focus({ preventScroll: true });
        const at = e ? Math.min(e.index, ta.value.length) : ta.value.length;
        ta.setSelectionRange(at, at);
        if (sc && e && e.y !== null && !heading)
            sc.scrollTop = Math.max(0, ta.offsetTop + caretTop(ta, at) - e.y);
    }, [editing, heading]);
    useLayoutEffect(() => {
        if (editing && area.current && !heading)
            autosize(area.current);
    }, [text, editing, heading]);
    useLayoutEffect(() => {
        if (!heading)
            return;
        const box = headingEl.current;
        if (!box)
            return;
        const target = () => box.querySelector<HTMLElement>(".ot-heading-text");
        const run = () => {
            const el = target();
            if (el)
                fitHeading(box, el);
        };
        run();
        const ro = new ResizeObserver(run);
        ro.observe(box);
        return () => ro.disconnect();
    }, [heading, text, editing]);
    function readClick(e: React.MouseEvent) {
        if (!canEdit || editing)
            return;
        const t = e.target as HTMLElement;
        if (t.closest("a, button"))
            return;
        if (window.getSelection()?.toString())
            return;
        const sc = scroller.current, y = sc ? e.clientY - sc.getBoundingClientRect().top : null;
        const block = t.closest<HTMLElement>("[data-line]");
        if (!block || heading) {
            startEdit(text.length, heading ? null : y);
            return;
        }
        let within = 0;
        const doc2 = document as Document & {
            caretPositionFromPoint?: (x: number, y: number) => {
                offsetNode: Node;
                offset: number;
            } | null;
        };
        const pos = doc2.caretPositionFromPoint?.(e.clientX, e.clientY), range = pos ? null : document.caretRangeFromPoint?.(e.clientX, e.clientY);
        const node = pos?.offsetNode ?? range?.startContainer, offset = pos?.offset ?? range?.startOffset ?? 0;
        if (node && block.contains(node)) {
            const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
            for (let n = walker.nextNode(); n; n = walker.nextNode()) {
                if (n === node) {
                    within += offset;
                    break;
                }
                within += n.textContent?.length ?? 0;
            }
        }
        startEdit(sourceIndex(text, Number(block.dataset.line) || 0, within), y);
    }
    function onKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.blur();
            return;
        }
        if (e.key !== "Enter" || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing || heading)
            return;
        const ta = e.currentTarget;
        if (ta.selectionStart !== ta.selectionEnd)
            return;
        const edit = continueList(ta.value, ta.selectionStart);
        if (!edit)
            return;
        e.preventDefault();
        ta.setSelectionRange(edit.from, edit.to);
        if (!document.execCommand?.("insertText", false, edit.insert)) {
            const next = ta.value.slice(0, edit.from) + edit.insert + ta.value.slice(edit.to);
            change(next);
            requestAnimationFrame(() => { const c = edit.from + edit.insert.length; area.current?.setSelectionRange(c, c); });
        }
    }
    function change(value: string) {
        if (!canEdit)
            return;
        if (value.length > TEXT_MAX || writeText({ ...doc, text: value }).length > CONTENT_MAX) {
            setFull(true);
            return;
        }
        remember(true);
        setFull(false);
        setDraft(value);
        writer.write(writeText({ ...doc, text: value }), WAIT);
    }
    const set = (patch: Partial<TextDoc>) => save({ ...doc, ...patch }, 0);
    const toggle = canEdit ? (line: number) => save({ ...doc, text: toggleTaskLine(text, line) }, 0) : undefined;
    useUniversalReceiver({ enabled: canEdit, text: change, send: () => {
            if (full)
                return inputRefused("This text block exceeds its size limit.");
            writer.flush();
            return inputSent();
        }, unavailable: loading ? "This text block is still loading." : undefined });
    async function copyText() {
        try {
            await navigator.clipboard.writeText(text);
            show("Text copied.");
        }
        catch {
            show("Couldn’t copy. Select the text or download it.");
        }
    }
    const near = text.length >= TEXT_MAX * 0.9 || size >= CONTENT_MAX * 0.9;
    const placeholder = heading ? "Add a heading" : "Write something…";
    return <div ref={root} className="tf ot stu ot-text" data-full-scroll={!!barPage() || undefined} data-color={doc.color} data-align={align} data-mode={doc.mode} onBlur={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
                writer.flush();
        }}>
    <Bar name="Text">
      {canEdit && <Tool icon={editing ? "check" : "note"} label={editing ? "Done editing" : "Edit text"} onClick={() => {
                if (editing)
                    stopEdit();
                else
                    startEdit(text.length, null);
            }}/>}
      {!mobileHeader && (canEdit || loading) && <Seg<TextMode> label="Text style" value={doc.mode} disabled={!canEdit} onChange={mode => set({ mode })} options={[{ value: "note", label: "Note" }, { value: "heading", label: "Heading" }]}/>}
      <Tool icon="more" label="Text options" menu on={!!menu} onClick={e => setMenu(menu ? null : e.currentTarget.getBoundingClientRect())}/>
    </Bar>
    <div ref={scroller} className="ot-text-scroll" data-bar-scroll={barPage()} onClick={readClick}>
      {loading && widget.state.content === undefined ? <PresentationWait><div className="ot-empty" role="status" aria-busy="true"><span className="ot-loading-line"/>Loading…</div></PresentationWait> : heading ? <div ref={headingEl} className="ot-heading">
        {editing ? <textarea ref={area} readOnly={!canEdit} className="ot-heading-text ot-textarea ot-bare" aria-label="Heading" value={text} placeholder={placeholder} rows={1} maxLength={TEXT_MAX} onChange={e => change(e.target.value)} onKeyDown={onKey} onBlur={stopEdit}/>
                : <div className={`ot-heading-text${text ? "" : " ot-placeholder"}`} role={canEdit ? "button" : undefined} tabIndex={canEdit ? 0 : undefined} aria-label={canEdit ? "Edit heading" : undefined} onKeyDown={e => {
                        if (canEdit && (e.key === "Enter" || e.key === " ")) {
                            e.preventDefault();
                            startEdit(text.length, null);
                        }
                    }}>
            {text ? headingLines(text) : (canEdit || loading ? placeholder : "No text yet.")}</div>}
      </div> : editing
            ? <textarea ref={area} readOnly={!canEdit} className="ot-note ot-textarea ot-bare" aria-label="Text" value={text} placeholder={placeholder} maxLength={TEXT_MAX} onChange={e => change(e.target.value)} onKeyDown={onKey} onBlur={stopEdit} spellCheck/>
            : <div className={`ot-note ot-prose${text ? "" : " ot-placeholder"}`} aria-label="Text" tabIndex={canEdit ? 0 : undefined} onKeyDown={e => {
                    if (canEdit && e.key === "Enter" && e.target === e.currentTarget) {
                        e.preventDefault();
                        startEdit(text.length, null);
                    }
                }}>
          {text ? <NoteMarkdown text={text} toggle={toggle}/> : <p>{canEdit || loading ? placeholder : "No text yet."}</p>}
        </div>}
    </div>
    {(near || full) && <EditorNotice><div className={`ot-count${full ? " full" : ""}`} role="status">{full ? `This text is at its limit of ${TEXT_MAX.toLocaleString()} characters.` : `${text.length.toLocaleString()} / ${TEXT_MAX.toLocaleString()}`}</div></EditorNotice>}
    <Toast toast={toast} hide={hide}/>
    {menu && <Pop anchor={menu} label="Text options" headerOptions onClose={() => setMenu(null)}>
      {mobileHeader && (canEdit || loading) && <Rows label="Text style">
        <Row label="Note" check={doc.mode === "note"} disabled={!canEdit} onClick={() => { setMenu(null); set({ mode: "note" }); }}/>
        <Row label="Heading" check={doc.mode === "heading"} disabled={!canEdit} onClick={() => { setMenu(null); set({ mode: "heading" }); }}/>
      </Rows>}
      {canEdit && <Rows label="History">
        <Row icon="undo" label="Undo" disabled={!history.current.undo.length} onClick={() => travel("undo")}/>
        <Row icon="redo" label="Redo" disabled={!history.current.redo.length} onClick={() => travel("redo")}/>
      </Rows>}
      {canEdit && <Rows label="Look">
        <MenuHead>Align</MenuHead>
        <Seg<Align> label="Align" value={align} onChange={a => set({ align: a === (heading ? "center" : "left") ? undefined : a })} options={[
                    { value: "left", label: <Icon name="alignL"/>, title: "Left" }, { value: "center", label: <Icon name="alignC"/>, title: "Center" }, { value: "right", label: <Icon name="alignR"/>, title: "Right" }
                ]}/>
        <MenuHead>Color</MenuHead>
        <div className="ot-swatches" role="radiogroup" aria-label="Color">
          <button type="button" role="radio" aria-checked={!doc.color} className={`ot-swatch${!doc.color ? " on" : ""}`} title="Default" aria-label="Default" onClick={() => set({ color: undefined })}><span data-c=""/></button>
          {TEXT_COLORS.map(c => <button key={c} type="button" role="radio" aria-checked={doc.color === c} className={`ot-swatch${doc.color === c ? " on" : ""}`} title={COLOR_LABEL[c]} aria-label={COLOR_LABEL[c]} onClick={() => set({ color: c })}><span data-c={c}/></button>)}
        </div>
      </Rows>}
      <Rows label="About this text">
        <div className="ot-info">{words(text).toLocaleString()} {words(text) === 1 ? "word" : "words"} · {Math.max(1, Math.round(words(text) / 230))} min read · {text.length.toLocaleString()} characters</div>
        <Row icon="text" label="Copy text" disabled={!text} onClick={() => { setMenu(null); void copyText(); }}/>
        <Row icon="download" label="Download as Markdown" disabled={!text} onClick={() => { setMenu(null); downloadText("text.md", text, "text/markdown;charset=utf-8"); }}/>
      </Rows>
      {canEdit && <Rows label="Clear">
        <Row icon="clear" label="Clear text" danger disabled={!text} onClick={() => {
                    setMenu(null);
                    const before = writer.latest();
                    if (save({ ...doc, text: "" }, 0))
                        show("Text cleared.", () => {
                            if (writer.write(before, 0)) {
                                setDraft(readText(before).text);
                                setFull(false);
                            }
                        });
                }}/>
      </Rows>}
    </Pop>}
  </div>;
}

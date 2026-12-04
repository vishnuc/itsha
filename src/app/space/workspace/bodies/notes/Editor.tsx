"use client";
import { inputSent, inputRefused, useUniversalReceiver } from "../../universal-input.tsx";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { WIcon } from "../../WIcon.tsx";
import { PAGE_MAX } from "../../tools.ts";
import { hueHex } from "../../tool-palette.ts";
import { downloadText } from "../../tool-experience.ts";
import { currentNamespace } from "../../persist.ts";
import ConfirmAction, { ConfirmDialog } from "../ConfirmAction.tsx";
import { cleanPage, clip, countOwnWords, displayTitle, joinNote, noteTitle, progress, readMinutes, splitNote, type Page } from "./format.ts";
import { continueList, replace, toggleBold, toggleChecklist, toggleHeading, toggleInline, toggleList, toggleNumbered, toggleQuote, toggleTicks } from "./edits.ts";
import { MenuItems, Pop, Swatches } from "./Menus.tsx";
import { NI } from "./icons.ts";
import { Preview } from "./Preview.tsx";
import { BodyFlow, type Active } from "./Flow.tsx";
import type { CellFocus } from "./Grid.tsx";
import { blankTable, hasTable, segments, serializeTable } from "./table.ts";
import { PagePlayer } from "./Player.tsx";
import { Recorder } from "./Recorder.tsx";
import type { NoteAudio } from "../../../../../local/adapters/unit_6dcd04af9482eeee.ts";
import { useNoteDraft, type NoteDraftApi, type SavePage } from "./useNoteDraft.ts";
import { withTranscript } from "../../../../../local/adapters/unit_422e8767db633b4b.ts";
import { isOffline, KEPT_ERROR, KEPT_OFFLINE, useTrouble } from "../../tool-alert.tsx";
import { ButtonRow, IconBtn, Notice, SK } from "../studio/Studio.tsx";
import { useBodyHistory } from "./history.ts";
import { SourceCard } from "./Source.tsx";
import { LinkPicker, NoteFind } from "./DocumentTools.tsx";
import { LiveText } from "./LiveText.tsx";
import { noteField, type NoteField, type NoteKeyEvent } from "./field.ts";
function useSaveCard(failed: boolean, cached: boolean, retry: () => void) {
    const card = useTrouble("note-save");
    const again = useRef(retry);
    useLayoutEffect(() => { again.current = retry; });
    useEffect(() => {
        card(!failed ? null : {
            text: cached ? (isOffline() ? KEPT_OFFLINE : KEPT_ERROR)
                : isOffline() ? "Offline. This note isn't saved yet — keep this page open until you're back online." : "Couldn't save this note. Keep this page open; it will try again.",
            retry: () => again.current(),
        });
    }, [failed, cached, card]);
}
export type Focus = {
    field: "title" | "body";
    start: number;
    end: number;
    seg?: number;
    cell?: [
        number,
        number,
        number
    ];
};
export type Leave = {
    text: () => string;
    settle: () => Promise<boolean>;
};
const WARN_AT = 18000;
const n = (x: number) => x.toLocaleString();
function stats(text: string, frame?: string): string {
    const words = countOwnWords(text, frame), mins = readMinutes(words);
    const parts = [`${n(words)} ${words === 1 ? "word" : "words"}`];
    if (mins)
        parts.push(`${mins} min read`);
    if (text.length > WARN_AT)
        parts.push(`${n(text.length)} / ${n(PAGE_MAX)} characters`);
    return parts.join(" · ");
}
export type NoteHeaderActions = {
    save: () => void;
    saveable: boolean;
    remove: () => void;
    removable: boolean;
};
type HeaderPublisher = (actions: NoteHeaderActions | null) => void;
type ShellProps = {
    onHeader?: HeaderPublisher;
    headerRemove?: () => void;
    headerRemoveDisabled?: boolean;
    headerDialog?: ReactNode;
    title: string;
    body: string;
    onTitle: (v: string) => void;
    onBody: (v: string) => void;
    canEdit: boolean;
    locked?: boolean;
    status: ReactNode;
    statusTone?: "warn";
    saveable: boolean;
    banner?: ReactNode;
    colour: string | null;
    pinned: boolean;
    onColour?: (c: string | null) => void;
    onPin?: () => void;
    onDelete?: ReactNode;
    onSaveNow: () => void;
    onBlur: () => void;
    focus?: Focus | null;
    titlePlaceholder?: string;
    spreadsheet?: boolean;
    scrollDocument?: boolean;
    source?: boolean;
    bodyPlaceholder?: string;
    frame?: string;
    media?: ReactNode;
    sheet?: ReactNode;
    onMic?: () => void;
};
function Shell(p: ShellProps) {
    const titleEl = useRef<HTMLInputElement>(null);
    const [mark] = useState(() => /^#{1,6}[ \t]+/.exec(p.title)?.[0] ?? "");
    const marked = !!mark && p.title.startsWith(mark);
    const titleShown = marked ? p.title.slice(mark.length) : p.title;
    const bodyEl = useRef<NoteField | null>(null);
    const rootEl = useRef<HTMLDivElement>(null);
    const editable = p.canEdit && !p.locked;
    useLayoutEffect(() => {
        if (p.onHeader && p.headerRemove)
            p.onHeader({
                save: p.onSaveNow, saveable: editable && p.saveable,
                remove: p.headerRemove, removable: !p.headerRemoveDisabled,
            });
    });
    useLayoutEffect(() => () => { p.onHeader?.(null); }, [p.onHeader]);
    const history = useBodyHistory(p.body, p.onBody);
    const changeBody = (value: string, discrete?: boolean) => {
        if (!editable)
            return;
        if (joinNote(p.title, value).length > PAGE_MAX && value.length > p.body.length) {
            setNotice("This note is too long. Shorten it before adding more.");
            return;
        }
        history.change(value, discrete);
    };
    const [finding, setFinding] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const text = joinNote(p.title, p.body);
    const name = noteTitle(text);
    const tasks = progress(p.body);
    const focus = p.focus;
    const flow = hasTable(p.body);
    const active = useRef<Active | null>(null);
    const previousField = useRef<EventTarget | null>(null);
    const travelHistory = (redo: boolean) => {
        const el = noteField(document.activeElement);
        if (el?.noteComposing?.())
            return;
        const selector = el?.dataset.cell ? `[data-cell="${el.dataset.cell}"]`
            : el?.dataset.seg !== undefined ? `[data-seg="${el.dataset.seg}"]` : ".wn-ed-body";
        const start = el?.selectionStart ?? 0;
        if (redo)
            history.redo();
        else
            history.undo();
        requestAnimationFrame(() => {
            const next = rootEl.current?.querySelector<NoteField>(selector) ?? rootEl.current?.querySelector<NoteField>(".wn-ed-body, .wn-seg, .wn-cell");
            if (next && !preview) {
                next.focus({ preventScroll: true });
                next.setSelectionRange(Math.min(start, next.value.length), Math.min(start, next.value.length));
            }
        });
    };
    const [preview, setPreview] = useState(false);
    const flowView = flow && ((p.canEdit && !preview) || (p.spreadsheet && !p.canEdit));
    const documentScroll = p.scrollDocument && (flowView || !p.canEdit || preview) ? "full" : undefined;
    const [slash, setSlash] = useState<{
        el: NoteField;
        from: number;
        to: number;
        query: string;
    } | null>(null);
    const [commandIndex, setCommandIndex] = useState(0);
    const trackSlash = useCallback((target: EventTarget) => {
        const el = noteField(target);
        if (!el || !(el.classList.contains("wn-ed-body") || el.classList.contains("wn-seg")) || !p.canEdit || p.locked || el.noteComposing?.()) {
            setSlash(null);
            return;
        }
        const end = el.selectionStart, match = /(?:^|\n)\/([a-z ]*)$/i.exec(el.value.slice(0, end));
        setSlash(match ? { el, from: end - match[1].length - 1, to: end, query: match[1] } : null);
        setCommandIndex(0);
    }, [p.canEdit, p.locked, setSlash, setCommandIndex]);
    useEffect(() => {
        const root = rootEl.current;
        const selected = (event: Event) => {
            if (event.target)
                trackSlash(event.target);
        };
        root?.addEventListener("note-selection", selected);
        return () => root?.removeEventListener("note-selection", selected);
    }, [trackSlash]);
    const commands = [
        { label: "Heading", hint: "Section title", text: "## " },
        { label: "Checklist", hint: "Tasks you can tick off", text: "- [ ] " },
        { label: "Bulleted list", hint: "A simple list", text: "- " },
        { label: "Quote", hint: "An excerpt or reference", text: "> " },
        { label: "Table", hint: "Rows and columns", text: serializeTable(blankTable(4, 3, true)) },
        { label: "Divider", hint: "Separate sections", text: "---\n" }
    ].filter(c => !slash?.query || c.label.toLowerCase().includes(slash.query.toLowerCase()));
    const [cellFocus, setCellFocus] = useState<CellFocus | null>(() => (focus?.cell ? { t: focus.cell[0], r: focus.cell[1], c: focus.cell[2], start: focus.start, end: focus.end } : null));
    useLayoutEffect(() => {
        if (!focus || (focus.field === "body" && (focus.cell || focus.seg !== undefined)))
            return;
        const el = focus.field === "title" ? titleEl.current : bodyEl.current;
        if (!el)
            return;
        el.focus({ preventScroll: true });
        try {
            el.setSelectionRange(focus.start, focus.end);
        }
        catch { }
        const frame = requestAnimationFrame(() => {
            if (el.isConnected)
                trackSlash(el);
        });
        return () => cancelAnimationFrame(frame);
    }, [focus, trackSlash]);
    const target = (): Active | null => (flow ? active.current : bodyEl.current ? { el: bodyEl.current, set: changeBody, seg: -1 } : null);
    const fmt = (fn: (el: NoteField, fb: (v: string) => void) => void) => {
        const a = target();
        if (a && a.el.isConnected && editable) {
            history.boundary();
            fn(a.el, a.set);
            history.boundary();
        }
    };
    const insertTable = (rows: number, cols: number, head: boolean) => {
        if (!p.canEdit || p.locked)
            return;
        const md = serializeTable(blankTable(rows, cols, head));
        const a = target();
        if (a?.el.noteComposing?.())
            return;
        let index = 0;
        if (!a || !a.el.isConnected) {
            index = segments(p.body).filter((x) => x.kind === "table").length;
            changeBody(p.body.trim() ? `${p.body.replace(/\n+$/, "")}\n\n${md}` : md, true);
        }
        else {
            const v = a.el.value, at = a.el.selectionStart ?? v.length;
            const before = v.slice(0, at), after = v.slice(a.el.selectionEnd ?? at);
            const pre = before ? `${before.replace(/\n+$/, "")}\n\n` : "";
            const post = after ? `\n\n${after.replace(/^\n+/, "")}` : "";
            if (flow)
                index = segments(p.body).slice(0, a.seg).filter((x) => x.kind === "table").length;
            history.boundary();
            a.set(pre + md + post);
            history.boundary();
        }
        setCellFocus({ t: index, r: 0, c: 0 });
    };
    const keysFor = (set: (v: string) => void) => (e: NoteKeyEvent) => {
        const mod = e.metaKey || e.ctrlKey;
        if (e.nativeEvent.isComposing)
            return;
        if (e.key === "Enter" && mod) {
            e.preventDefault();
            p.onSaveNow();
            return;
        }
        const el = e.currentTarget;
        if (!editable)
            return;
        if (e.key === "Enter" && !mod && !e.shiftKey && !e.altKey) {
            if (continueList(el, set))
                e.preventDefault();
            return;
        }
        if (!mod)
            return;
        const k = e.key.toLowerCase();
        if (k === "b" && !e.shiftKey) {
            e.preventDefault();
            toggleBold(el, set);
        }
        else if (k === "i" && !e.shiftKey) {
            e.preventDefault();
            toggleInline(el, set, "*");
        }
        else if (k === "l" && e.shiftKey) {
            e.preventDefault();
            toggleChecklist(el, set);
        }
        else if (k === "u" && e.shiftKey) {
            e.preventDefault();
            toggleTicks(el, set);
        }
    };
    const bodyKey = keysFor(changeBody);
    const clearCell = useCallback(() => setCellFocus(null), []);
    const insertCommand = (index: number) => {
        const command = commands[index], a = target();
        if (!slash || !command || !a || a.el !== slash.el || !p.canEdit || p.locked)
            return;
        const { el, from, to } = slash;
        const suffix = el.value.slice(to), value = el.value.slice(0, from) + command.text + suffix;
        history.boundary();
        a.set(value);
        history.boundary();
        setSlash(null);
        if (command.label === "Table") {
            const t = flow ? segments(p.body).slice(0, a.seg).filter(s => s.kind === "table").length : 0;
            setCellFocus({ t, r: 0, c: 0 });
        }
        else
            requestAnimationFrame(() => {
                if (el.isConnected) {
                    el.focus();
                    el.setSelectionRange(from + command.text.length, from + command.text.length);
                }
            });
    };
    const hex = hueHex(p.colour);
    const style = hex ? ({ ["--wn-hue" as string]: hex } as CSSProperties) : undefined;
    const openFind = () => {
        rootEl.current?.querySelectorAll<HTMLElement>("[popover]:popover-open").forEach(el => el.hidePopover());
        setPreview(false);
        setFinding(true);
        setSlash(null);
        requestAnimationFrame(() => rootEl.current?.querySelector<HTMLInputElement>(".wn-find input")?.focus({ preventScroll: true }));
    };
    const closeFind = () => { setFinding(false); (bodyEl.current ?? rootEl.current?.querySelector<NoteField>(".wn-seg, .wn-cell"))?.focus({ preventScroll: true }); };
    return (<div ref={rootEl} className={`wn-ed${p.spreadsheet ? " wn-ed-spreadsheet" : ""}`} data-bar-root={documentScroll ? "" : undefined} data-hue={hex ? "" : undefined} style={style} onInputCapture={e => trackSlash(e.target)} onFocusCapture={e => {
            trackSlash(e.target);
            const field = noteField(e.target);
            if (field && previousField.current !== field) {
                history.boundary();
                previousField.current = field;
            }
        }} onSelect={e => trackSlash(e.target)} onKeyDownCapture={e => {
            if (e.nativeEvent.isComposing || noteField(e.target)?.noteComposing?.())
                return;
            if (!e.nativeEvent.isComposing && (e.metaKey || e.ctrlKey)) {
                const key = e.key.toLowerCase();
                if (key === "f" && p.canEdit) {
                    e.preventDefault();
                    e.stopPropagation();
                    openFind();
                    return;
                }
                if (editable && noteField(e.target) && !preview && (key === "z" || key === "y")) {
                    e.preventDefault();
                    e.stopPropagation();
                    travelHistory(key === "y" || e.shiftKey);
                    return;
                }
            }
            if (!slash || noteField(e.target) !== slash.el || e.nativeEvent.isComposing || slash.el.noteComposing?.())
                return;
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setSlash(null);
            }
            else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                e.stopPropagation();
                setCommandIndex(i => Math.max(0, Math.min(commands.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))));
            }
            else if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && commands.length) {
                e.preventDefault();
                e.stopPropagation();
                insertCommand(commandIndex);
            }
        }} onKeyDown={(e) => {
            if (!e.nativeEvent.isComposing && !noteField(e.target)?.noteComposing?.() && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
                e.preventDefault();
                e.stopPropagation();
                if (editable)
                    p.onSaveNow();
            }
        }} onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                p.onBlur();
        }}>
      {p.canEdit && !p.onHeader && <div className="wn-ed-actions" data-bar-glass={documentScroll ? "" : undefined} role="group" aria-label="Save note">
          <span className={`wn-save-status${p.statusTone ? " warn" : ""}`} role="status" title={typeof p.status === "string" ? p.status : undefined}>
            {p.status === "All changes saved" && <WIcon d={NI.check}/>}<span>{p.status === "All changes saved" ? "Saved" : p.status}</span>
          </span>
          <div className="wn-ed-action-buttons">
            <button type="button" className="wn-btn primary wn-save-action" aria-label="Save note" title={p.saveable ? "Save note" : "Saved"} disabled={!editable || !p.saveable} onClick={() => {
                if (editable && p.saveable)
                    p.onSaveNow();
            }}><span>Save</span></button>
            {p.onDelete && <><span className="wn-action-divider" aria-hidden="true"/>{p.onDelete}</>}
          </div>
        </div>}
      <div className="wn-ed-head" data-bar-glass={documentScroll ? "" : undefined}>
        {p.canEdit ? (<input ref={titleEl} data-view-control className="wn-ed-title" value={titleShown} readOnly={!editable} aria-label="Title" placeholder={p.titlePlaceholder ?? "Untitled"} maxLength={Math.max(0, Math.min(200, PAGE_MAX - p.body.length - 1) - (marked ? mark.length : 0))} onChange={(e) => { const v = e.target.value.replace(/\n/g, " "); p.onTitle(marked && v ? mark + v : v); }} onKeyDown={(e) => {
                if (e.nativeEvent.isComposing)
                    return;
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    p.onSaveNow();
                    return;
                }
                if (e.key === "Enter" || (e.key === "ArrowDown" && e.currentTarget.selectionStart === titleShown.length)) {
                    e.preventDefault();
                    const next = bodyEl.current ?? rootEl.current?.querySelector<NoteField>(".wn-seg, .wn-cell");
                    next?.focus();
                    next?.setSelectionRange(0, 0);
                }
            }}/>) : <h2 className="wn-ed-title" data-view-control>{name}</h2>}
        
        {p.onHeader && <div className={`wn-save-status${p.statusTone ? " warn" : ""}`} role="status" title={typeof p.status === "string" ? p.status : undefined}>
          {p.status === "All changes saved" && <WIcon d={NI.check}/>}<span>{p.status === "All changes saved" ? "Saved" : p.status}</span>
        </div>}
        <p className="wn-ed-meta"><span className="wn-ed-stats">{stats(p.title.trim() === "Untitled" ? p.body : text, p.frame)}{tasks ? ` · ${tasks.done} of ${tasks.total} checked` : ""}</span></p>
      </div>
      {p.banner}
      {notice && <div className="wn-document-notice"><Notice onDismiss={() => setNotice(null)}>{notice}</Notice></div>}
      {finding && <NoteFind root={rootEl} version={text} onClose={closeFind}/>}
      {p.source && <SourceCard body={p.body} editable={editable} max={Math.max(0, PAGE_MAX - p.title.length - 1)} onChange={value => changeBody(value, true)}/>}
      {p.media}
      {p.spreadsheet && p.canEdit && <p className="wn-sheet-help">Paste cells or import CSV. Select a column to sort or see totals. Formulas stay as text.</p>}
      {flowView ? (<BodyFlow title={p.title} body={p.body} onBody={changeBody} keysFor={keysFor} onActive={(a) => { active.current = a; }} readOnly={!editable} scrollDocument={!!documentScroll} onUndo={travelHistory} onLimit={() => setNotice("This note is too long. Shorten it before adding more.")} max={Math.max(0, PAGE_MAX - p.title.length - 1)} cellFocus={cellFocus} onCellFocused={clearCell} segFocus={focus?.seg !== undefined ? { seg: focus.seg, start: focus.start, end: focus.end } : null} spreadsheet={p.spreadsheet}/>) : p.canEdit && !preview ? (<LiveText onField={field => { bodyEl.current = field; }} value={p.body} readOnly={!editable} label={`${name}, note text`} placeholder={p.bodyPlaceholder ?? "Start writing, or type / to insert…"} maxLength={Math.max(0, PAGE_MAX - p.title.length - 1)} onChange={changeBody} onKeyDown={bodyKey} onUndo={travelHistory} onLimit={() => setNotice("This note is too long. Shorten it before adding more.")}/>) : (<div className="wn-ed-read" data-view-control data-bar-scroll={documentScroll}><Preview text={p.body} from={0} full outline onTick={editable ? i => {
                const lines = p.body.split("\n");
                lines[i] = lines[i].replace(/\[([ xX])\]/, (_, mark) => mark === " " ? "[x]" : "[ ]");
                changeBody(lines.join("\n"), true);
            } : undefined}/></div>)}
      {slash && commands.length > 0 && <div className="wn-command-menu" role="listbox" aria-label="Insert a block">
        {commands.map((command, i) => <button key={command.label} type="button" role="option" aria-selected={i === commandIndex} onMouseDown={e => e.preventDefault()} onClick={() => insertCommand(i)}><strong>{command.label}</strong><span>{command.hint}</span></button>)}
      </div>}
      <div className="wn-ed-bar" data-bar-glass={documentScroll ? "" : undefined} role="toolbar" aria-label="Note tools">
        <div className="wn-format-tools">
        {editable && <>
          <IconBtn icon={SK.undo} label="Undo" disabled={!history.canUndo} onMouseDown={e => e.preventDefault()} onClick={() => travelHistory(false)}/>
          <IconBtn icon={SK.redo} label="Redo" disabled={!history.canRedo} onMouseDown={e => e.preventDefault()} onClick={() => travelHistory(true)}/>
        </>}
        {editable && !preview && <>
          <Pop icon={NI.heading} label="Format"><MenuItems items={[
                { label: "Heading", icon: NI.heading, run: () => fmt(toggleHeading) },
                { label: "Bold", icon: NI.bold, run: () => fmt(toggleBold) },
                { label: "Italic", icon: "M10 4h9M5 20h9M15 4 9 20", run: () => fmt((el, set) => toggleInline(el, set, "*")) },
                { label: "Strikethrough", icon: "M5 12h14M17 6c-2-3-10-3-10 1 0 2 2 3 5 3m0 4c3 0 5 1 5 3 0 4-9 4-11 0", run: () => fmt((el, set) => toggleInline(el, set, "~~")) },
                { label: "Code", icon: "m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18", run: () => fmt((el, set) => toggleInline(el, set, "`")) },
                { label: "Bulleted list", icon: NI.list, run: () => fmt(toggleList) },
                { label: "Numbered list", icon: "M10 6h11M10 12h11M10 18h11M3 4h2v5M3 12h3l-3 6h3", run: () => fmt(toggleNumbered) },
                { label: "Quote", icon: "M4 6h6v7H5c0 3 1 4 3 5M14 6h6v7h-5c0 3 1 4 3 5", run: () => fmt(toggleQuote) },
                { label: "Checklist", icon: NI.checklist, run: () => fmt(toggleChecklist) },
                { label: "Check or uncheck", icon: NI.check, run: () => fmt(toggleTicks) }
            ]}/>
            <details className="wn-format-detail"><summary><WIcon d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>Link</summary>
              <LinkPicker onInsert={(url, label) => fmt((el, set) => {
                const a = el.selectionStart, b = el.selectionEnd;
                const words = (label || el.value.slice(a, b) || url).replace(/[\\[\]]/g, "\\$&").replace(/\n/g, " ");
                const md = `[${words}](${url.replace(/[()<>]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)})`;
                replace(el, a, b, md, a + md.length, a + md.length, set);
            })}/>
            </details>
            <details className="wn-format-detail"><summary><WIcon d={NI.table}/>Table</summary><TablePicker onInsert={insertTable}/></details>
          </Pop>
          <button type="button" className="wn-tool" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt(toggleChecklist)} title="Checklist" aria-label="Checklist"><WIcon d={NI.checklist}/></button>
        </>}
        </div>
        {p.canEdit && <button type="button" className="wn-tool" aria-pressed={preview} title={preview ? "Edit note" : "Read view"} aria-label={preview ? "Edit note" : "Read view"} onClick={() => { setPreview(v => !v); setSlash(null); }}><WIcon d={preview ? NI.compose : NI.preview}/></button>}
        {p.onMic && <button type="button" className="wn-tool" onClick={p.onMic} title="Record a voice note" aria-label="Record a voice note"><WIcon d={NI.mic}/></button>}
        <Pop icon={NI.more} label="More"><MenuItems items={[
            ...(p.canEdit ? [{ label: "Find in note", icon: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4-4", run: openFind }] : []),
            ...(p.onPin ? [{ label: p.pinned ? "Unpin" : "Pin", icon: NI.pin, run: p.onPin }] : []),
            { label: "Download .md", icon: NI.download, run: () => downloadText(`${name}.md`, text) },
            { label: "Download .txt", icon: NI.download, run: () => downloadText(`${name}.txt`, text, "text/plain;charset=utf-8") },
            { label: "Copy text", icon: NI.copy, run: () => {
                    if (!navigator.clipboard?.writeText) {
                        setNotice("Couldn’t copy. Download a copy instead.");
                        return;
                    }
                    void navigator.clipboard.writeText(text).then(() => setNotice("Note copied."), () => setNotice("Couldn’t copy. Download a copy instead."));
                } }
        ]}/>{p.onColour && <details className="wn-format-detail"><summary><WIcon d={NI.palette}/>Color</summary><Swatches value={p.colour} onPick={p.onColour}/></details>}</Pop>
      </div>
      {p.headerDialog}
      {p.sheet && <div className="wn-sheet" data-bar-glass={documentScroll ? "" : undefined}>{p.sheet}</div>}
    </div>);
}
function TablePicker({ onInsert }: {
    onInsert: (rows: number, cols: number, head: boolean) => void;
}) {
    const [cols, setCols] = useState(3), [rows, setRows] = useState(3), [head, setHead] = useState(true);
    const step = (label: string, n: number, set: (n: number) => void, key: string, max: number) => (<div className="wn-stepper">
      <span>{label}</span>
      <button type="button" data-keep aria-label={`Fewer ${label.toLowerCase()}`} onClick={() => set(Math.max(1, n - 1))}><WIcon d="M6 12h12"/></button>
      <b data-n={key}>{n}</b>
      <button type="button" data-keep aria-label={`More ${label.toLowerCase()}`} onClick={() => set(Math.min(max, n + 1))}><WIcon d={NI.plus}/></button>
    </div>);
    return <div className="wn-tblpick wn-tblmenu" role="group" aria-label="Insert a table">
    {step("Columns", cols, setCols, "cols", 12)}
    {step("Rows", rows, setRows, "rows", 50)}
    <label className="wn-setrow wn-tbl-head">
      <span>Heading row</span>
      <span className="pl-switch"><input type="checkbox" role="switch" checked={head} onChange={(e) => setHead(e.target.checked)}/><i /></span>
    </label>
    <button type="button" className="wn-btn primary" data-autofocus onClick={() => onInsert(rows, cols, head)}>Insert table</button>
  </div>;
}
function DraftBanner({ draft }: {
    draft: NoteDraftApi;
}) {
    if (draft.blocked)
        return <div className="wn-banner" role="status">
    <span>Several unsaved drafts were found. Download them before loading the saved note.</span>
    <ButtonRow className="wn-banner-actions"><button type="button" onClick={draft.download}>Download all drafts</button>
      <button type="button" onClick={draft.takeLatest}>Discard drafts and load saved note</button></ButtonRow>
    {!draft.cached && <span>Couldn’t update local drafts. Keep this page open and try again.</span>}
  </div>;
    if (draft.conflict)
        return <div className="wn-banner" role="status">
    <span>Changed elsewhere. {draft.cached ? "Your draft is kept on this device." : "Keep this page open to retain your draft."}</span>
    <ButtonRow className="wn-banner-actions"><button type="button" onClick={draft.download}>Download draft</button>
      <button type="button" onClick={draft.takeLatest}>Discard draft and load saved note</button></ButtonRow>
  </div>;
    return null;
}
export type NoteActions = {
    onSave: SavePage;
    onDraft: (id: string, dirty: boolean) => void;
    onColour?: (p: Page, c: string | null) => void;
    onPin?: (p: Page) => void;
    onRemove: (p: Page) => Promise<boolean>;
    record?: (blob: Blob, ms: number) => Promise<NoteAudio | string>;
    onAudio?: (p: Page, audio: NoteAudio | null) => Promise<boolean>;
    onRemoveAudio?: (p: Page) => void;
};
export function NoteEditor({ page, canEdit, actions, seed, focus, leaveRef, pageView, spreadsheet, purpose, scaffold, scrollDocument, onHeader }: {
    onHeader?: HeaderPublisher;
    page: Page;
    canEdit: boolean;
    actions: NoteActions;
    seed?: {
        text: string;
    };
    focus?: Focus | null;
    scaffold?: string;
    leaveRef: {
        current: Leave | null;
    };
    pageView: boolean;
    spreadsheet?: boolean;
    scrollDocument?: boolean;
    purpose?: string;
}) {
    const [confirming, setConfirming] = useState(false);
    const draft = useNoteDraft(page, actions.onSave, canEdit, seed, !confirming);
    const onDraft = actions.onDraft;
    useEffect(() => { onDraft(page.id, (draft.dirty && !draft.saving) || draft.blocked); }, [onDraft, page.id, draft.dirty, draft.saving, draft.blocked]);
    const split = (text: string) => {
        const at = text.indexOf("\n"), first = at < 0 ? text : text.slice(0, at);
        if (pageView && first.trim() && first.length <= 200 && !/^\s*(?:[-*+•]\s|\d+[.)]\s|>|\||`{3,}|~{3,})/.test(first)) {
            return { title: first, body: at < 0 ? "" : text.slice(at + 1) };
        }
        return splitNote(text);
    };
    const [fields, setFields] = useState(() => split(draft.text));
    const [seen, setSeen] = useState(draft.text);
    if (draft.text !== seen) {
        setSeen(draft.text);
        if (cleanPage(joinNote(fields.title, fields.body)) !== cleanPage(draft.text))
            setFields(split(draft.text));
    }
    const [recording, setRecording] = useState(false);
    const [transcribing, setTranscribing] = useState(false);
    const latest = useRef(draft.text);
    useLayoutEffect(() => { latest.current = draft.text; leaveRef.current = { text: () => latest.current, settle: draft.commit }; return () => { leaveRef.current = null; }; }, [draft.text, draft.commit, leaveRef]);
    const set = (title: string, body: string) => { setFields({ title, body }); draft.change(joinNote(title, body)); };
    const broadcastBase = useRef<string | null>(null);
    useUniversalReceiver({
        text: value => {
            broadcastBase.current ??= latest.current;
            draft.change([broadcastBase.current, value].filter(Boolean).join("\n\n"));
        },
        send: async () => {
            if (draft.text.length > PAGE_MAX)
                return inputRefused("This note exceeds the character limit.");
            const saved = await draft.commit();
            if (saved)
                broadcastBase.current = null;
            return saved ? inputSent() : inputRefused(draft.conflict || draft.blocked ? "Resolve the note’s draft conflict in this app." : "Could not save that note. Your draft is kept in this app.");
        }, unavailable: draft.conflict || draft.blocked ? "Resolve the note’s draft conflict in this app." : undefined,
    });
    const applyTranscript = async (text: string, keep?: {
        blob: Blob;
        ms: number;
    }) => {
        let audio: NoteAudio | undefined;
        if (keep && actions.record) {
            const result = await actions.record(keep.blob, keep.ms);
            if (typeof result === "string")
                return result;
            audio = result;
        }
        const current = split(latest.current), body = withTranscript(current.body, text);
        if (joinNote(current.title, body).length > PAGE_MAX)
            return "This transcript would make the note too long. Shorten it or copy it to a new note.";
        if (audio && (!actions.onAudio || !await actions.onAudio(page, audio)))
            return "Couldn’t attach the audio. Your transcript is kept here.";
        const fresh = split(latest.current), next = withTranscript(fresh.body, text);
        if (joinNote(fresh.title, next).length > PAGE_MAX)
            return "The note grew while saving. Shorten the transcript before inserting it.";
        set(fresh.title, next);
        setTranscribing(false);
        return null;
    };
    useSaveCard(draft.failed, draft.cached, draft.save);
    const status = draft.blocked || draft.conflict ? "Not saved"
        : draft.failed ? "Not saved"
            : draft.slow ? "Saving…"
                : draft.dirty ? (draft.cached ? "Changes pending…" : "Not saved yet · keep this page open")
                    : "All changes saved";
    const deleteLabel = `Delete “${clip(noteTitle(draft.text))}”`;
    const deleteDescription = "This deletes the note for everyone with access. Undo is offered for a few seconds afterwards — download a copy first if you need to keep it.";
    const remove = () => draft.remove(() => actions.onRemove(page));
    return <Shell title={fields.title} body={fields.body} canEdit={canEdit} locked={draft.blocked} onHeader={onHeader} headerRemove={() => setConfirming(true)} headerDialog={onHeader && confirming && <ConfirmDialog label={deleteLabel} description={deleteDescription} onConfirm={remove} onClose={() => setConfirming(false)}/>} onTitle={(t) => set(t, fields.body)} onBody={(b) => set(fields.title, b)} status={status} saveable={status !== "All changes saved"} statusTone={draft.failed || draft.conflict || draft.blocked || !draft.cached ? "warn" : undefined} banner={<DraftBanner draft={draft}/>} colour={page.colour} pinned={!!page.pinned} onColour={canEdit && actions.onColour ? (c) => actions.onColour?.(page, c) : undefined} onPin={canEdit && actions.onPin ? () => actions.onPin?.(page) : undefined} onDelete={canEdit && !onHeader ? <ConfirmAction className="wn-btn wn-delete-action" label={deleteLabel} description={deleteDescription} onOpenChange={setConfirming} onConfirm={remove}><WIcon d={NI.trash}/><span>Delete</span></ConfirmAction> : undefined} spreadsheet={spreadsheet} scrollDocument={scrollDocument} source={purpose === "clippings" || purpose === "bookmarks"} titlePlaceholder={pageView ? undefined : "Title"} bodyPlaceholder={purposePrompt(purpose)} frame={scaffold} onSaveNow={draft.save} onBlur={() => {
            if (!confirming)
                draft.save();
        }} focus={focus} media={page.audio ? <PagePlayer key={page.audio.id} audio={page.audio} label={displayTitle(page)} onTranscribe={canEdit && !draft.blocked ? () => setTranscribing(true) : undefined} onRemove={canEdit && actions.onRemoveAudio ? () => actions.onRemoveAudio?.(page) : undefined}/> : undefined} onMic={canEdit && actions.record && !page.audio && !recording ? () => setRecording(true) : undefined} sheet={transcribing && page.audio ? null : recording && actions.record ? <Recorder onText={applyTranscript} onClose={() => setRecording(false)} onSave={async (blob, ms) => {
                const saved = await actions.record!(blob, ms);
                if (typeof saved === "string")
                    return saved;
                return actions.onAudio && await actions.onAudio(page, saved) ? null : "Couldn’t attach the recording. Try Save again.";
            }}/> : undefined}/>;
}
export const freshSlot = (inRef: string, view: string) => `itsha-note-new:${currentNamespace()}:${inRef}:${view}`;
export function readSlot(key: string): {
    title: string;
    body: string;
} | null {
    try {
        const v = JSON.parse(localStorage.getItem(key) ?? "null") as {
            title?: unknown;
            body?: unknown;
        } | null;
        return v && typeof v.title === "string" && typeof v.body === "string" ? { title: v.title, body: v.body } : null;
    }
    catch {
        return null;
    }
}
export function writeSlot(key: string, v: {
    title: string;
    body: string;
} | null) {
    try {
        if (v && (v.title || v.body))
            localStorage.setItem(key, JSON.stringify(v));
        else
            localStorage.removeItem(key);
        return true;
    }
    catch {
        return false;
    }
}
const purposePrompt = (purpose?: string) => ({
    journal: "What would you like to remember about today?",
    study: "Capture the idea, then explain it in your own words…",
    meeting: "Capture decisions and the next actions…",
    recipe: "Write the ingredients and the steps…",
    clippings: "Keep an excerpt, its source and why it matters…",
    checklists: "Write a step. Tick it when it is done…",
    bookmarks: "Save the source link and why you want to keep it…",
    quotes: "Write a quote, who said it and why you keep it…",
} as Record<string, string>)[purpose ?? ""];
const slotFlights = new Map<string, Promise<boolean>>();
export function FreshEditor({ slot, scaffold, focusOnOpen, onCreate, record, onDiscard, onName, spreadsheet, recordOnOpen, purpose, scrollDocument, onHeader }: {
    onHeader?: HeaderPublisher;
    slot: string;
    scaffold: string;
    recordOnOpen?: boolean;
    onDiscard: () => void;
    onName: (name: string) => void;
    spreadsheet?: boolean;
    scrollDocument?: boolean;
    purpose?: string;
    focusOnOpen: boolean;
    onCreate: (text: string, handoff: {
        text: () => string;
        focus: () => Focus | null;
    }, audio?: NoteAudio) => Promise<boolean>;
    record?: (blob: Blob, ms: number) => Promise<NoteAudio | string>;
}) {
    const [recording, setRecording] = useState(() => !!recordOnOpen && !!record);
    const [initialScaffold] = useState(() => {
        if (purpose !== "journal" && purpose !== "meeting")
            return scaffold;
        const date = new Date(), day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        return scaffold.replace(/^Date:[ \t]*$/m, `Date: ${day}`);
    });
    const [fields, setFields] = useState(() => readSlot(slot) ?? { title: "Untitled", body: initialScaffold });
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);
    const [cached, setCached] = useState(true);
    const [confirming, setConfirming] = useState(false);
    useEffect(() => { onName(fields.title.trim() || "Untitled"); }, [fields.title, onName]);
    const mounted = useRef(true);
    const latest = useRef(fields);
    const flight = useRef<Promise<boolean> | null>(null);
    const made = useRef(false);
    const root = useRef<HTMLDivElement>(null);
    const worth = (f: {
        title: string;
        body: string;
    }) => (!!f.title.trim() && f.title.trim() !== "Untitled") || cleanPage(f.body) !== cleanPage(initialScaffold);
    const create = (explicit: boolean, audio?: NoteAudio) => {
        if (made.current || flight.current)
            return flight.current;
        const shared = slotFlights.get(slot);
        if (shared)
            return (flight.current = shared.then((ok) => {
                flight.current = null;
                if (ok)
                    made.current = true;
                return ok;
            }));
        if (recording && !audio)
            return null;
        if (!explicit && confirming)
            return null;
        const f = latest.current;
        if (!explicit && !audio && !worth(f))
            return null;
        const untouched = !worth(f);
        const title = f.title.trim() ? f.title : "Untitled";
        const text = audio && untouched ? "" : joinNote(title, f.body);
        const handoff = {
            text: () => audio && !worth(latest.current) ? "" : joinNote(latest.current.title.trim() ? latest.current.title : "Untitled", latest.current.body),
            focus: (): Focus | null => {
                const el = document.activeElement;
                if (!root.current || !el || !root.current.contains(el))
                    return null;
                if (el instanceof HTMLInputElement)
                    return { field: "title", start: el.selectionStart ?? 0, end: el.selectionEnd ?? 0 };
                const field = noteField(el);
                if (field) {
                    const cell = field.dataset.cell?.split(":").map(Number) as [
                        number,
                        number,
                        number
                    ] | undefined;
                    const seg = field.dataset.seg !== undefined ? Number(field.dataset.seg) : undefined;
                    return { field: "body", start: field.selectionStart, end: field.selectionEnd, ...(cell?.length === 3 ? { cell } : {}), ...(seg !== undefined ? { seg } : {}) };
                }
                return null;
            },
        };
        setSaving(true);
        setFailed(false);
        const run = onCreate(text, handoff, audio).then((ok) => {
            flight.current = null;
            if (slotFlights.get(slot) === run)
                slotFlights.delete(slot);
            if (ok) {
                made.current = true;
                writeSlot(slot, null);
            }
            if (mounted.current) {
                setSaving(false);
                setFailed(!ok);
            }
            return ok;
        });
        slotFlights.set(slot, run);
        flight.current = run;
        return run;
    };
    const createRef = useRef(create);
    useLayoutEffect(() => { createRef.current = create; });
    useEffect(() => {
        if (recording || confirming)
            return;
        const t = window.setTimeout(() => { void createRef.current(false); }, 1200);
        return () => window.clearTimeout(t);
    }, [fields, recording, confirming]);
    useEffect(() => {
        mounted.current = true;
        const shared = slotFlights.get(slot);
        if (shared && !flight.current)
            flight.current = shared.then((ok) => {
                flight.current = null;
                if (ok)
                    made.current = true;
                return ok;
            });
        const flush = () => { void createRef.current(false); };
        window.addEventListener("pagehide", flush);
        window.addEventListener("online", flush);
        return () => { mounted.current = false; window.removeEventListener("pagehide", flush); window.removeEventListener("online", flush); flush(); };
    }, []);
    const set = (title: string, body: string) => {
        const f = { title, body };
        latest.current = f;
        setFields(f);
        setCached(writeSlot(slot, worth(f) ? f : null));
    };
    useUniversalReceiver({ text: value => set(latest.current.title, value),
        send: async () => {
            if (joinNote(latest.current.title, latest.current.body).length > PAGE_MAX)
                return inputRefused("This note exceeds the character limit.");
            return await create(true) ? inputSent() : inputRefused("Could not create the note. Your draft is kept in this app.");
        }, unavailable: recording ? "Finish the recording in this notebook first." : undefined });
    const [focus] = useState<Focus | null>(focusOnOpen ? { field: "title", start: 0, end: fields.title.length } : null);
    useSaveCard(failed, cached, () => { void createRef.current(true); });
    const status = failed ? "Not saved"
        : saving ? "Saving…" : !cached ? "Not saved yet · keep this page open"
            : worth(fields) ? "Draft" : "";
    const deleteLabel = `Delete “${clip(fields.title.trim() || "Untitled")}”`;
    const deleteDescription = "This discards the new note and its draft on this device. It has not been saved.";
    const remove = async () => {
        if (flight.current || !writeSlot(slot, null))
            return false;
        made.current = true;
        onDiscard();
        return true;
    };
    return <div ref={root} className="wn-ed-wrap">
    <Shell onHeader={onHeader} headerRemove={() => setConfirming(true)} headerRemoveDisabled={saving} headerDialog={onHeader && confirming && <ConfirmDialog label={deleteLabel} description={deleteDescription} onConfirm={remove} onClose={() => setConfirming(false)}/>} title={fields.title} body={fields.body} canEdit onTitle={(t) => set(t, fields.body)} onBody={(b) => set(fields.title, b)} status={status} saveable={worth(fields) && !saving} statusTone={failed || !cached ? "warn" : undefined} colour={null} pinned={false} spreadsheet={spreadsheet} scrollDocument={scrollDocument} source={purpose === "clippings" || purpose === "bookmarks"} bodyPlaceholder={purposePrompt(purpose)} frame={initialScaffold} onDelete={!onHeader && <ConfirmAction className="wn-btn wn-delete-action" label={deleteLabel} description={deleteDescription} disabled={saving} onOpenChange={setConfirming} onConfirm={remove}><WIcon d={NI.trash}/><span>Delete</span></ConfirmAction>} onSaveNow={() => void create(true)} onBlur={() => void create(false)} focus={focus} onMic={record && !recording ? () => setRecording(true) : undefined} sheet={recording && record ? <Recorder onClose={() => setRecording(false)} onText={async (text, keep) => {
                let audio: NoteAudio | undefined;
                if (keep) {
                    const result = await record(keep.blob, keep.ms);
                    if (typeof result === "string")
                        return result;
                    audio = result;
                }
                const current = latest.current, body = withTranscript(current.body, text);
                if (joinNote(current.title, body).length > PAGE_MAX)
                    return "This transcript would make the note too long. Shorten it before inserting.";
                set(current.title, body);
                return audio && !await create(true, audio) ? "Couldn’t save the note. Your transcript and audio are kept for retry." : null;
            }} onSave={async (blob, ms) => {
                const saved = await record(blob, ms);
                if (typeof saved === "string")
                    return saved;
                return (await create(true, saved)) ? null : "Couldn’t add the note. Your recording is kept — try Save again.";
            }}/> : undefined} titlePlaceholder="Untitled"/>
  </div>;
}

"use client";
import { inputSent, inputRefused, useUniversalReceiver } from "../../universal-input.tsx";
import { useLayoutEffect, useRef, useState } from "react";
import { WIcon } from "../../WIcon.tsx";
import { ToolComposer as KeyboardAwareComposer, ToolComposerOptions } from "../ToolComposer.tsx";
import { PAGE_MAX } from "../../tools.ts";
import { cleanPage, joinNote } from "./format.ts";
import { continueList, toggleChecklist } from "./edits.ts";
import { readSlot, writeSlot } from "./Editor.tsx";
import { NI } from "./icons.ts";
import { Recorder } from "./Recorder.tsx";
import type { NoteAudio } from "../../../../../local/adapters/unit_6dcd04af9482eeee.ts";
import ConfirmAction from "../ConfirmAction.tsx";
import { withTranscript } from "../../../../../local/adapters/unit_422e8767db633b4b.ts";
import { useTrouble } from "../../tool-alert.tsx";
import { LiveText } from "./LiveText.tsx";
import type { NoteField, NoteKeyEvent } from "./field.ts";
export function Composer({ slot, autoFocus, onAdd, record }: {
    slot: string;
    autoFocus: boolean;
    onAdd: (text: string, audio?: NoteAudio) => Promise<boolean>;
    record?: (blob: Blob, ms: number) => Promise<NoteAudio | string>;
}) {
    const [recording, setRecording] = useState(false);
    const [saving, setSaving] = useState(false);
    const [f, setF] = useState(() => readSlot(slot) ?? { title: "", body: "" });
    const [open, setOpen] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const composing = open || confirming || recording;
    const root = useRef<HTMLElement>(null);
    const body = useRef<NoteField | null>(null);
    const title = useRef<HTMLInputElement>(null);
    const flight = useRef(false);
    const latest = useRef(f);
    const pending = useRef<typeof f | null>(null);
    const storageCard = useTrouble("note-capture-storage");
    useLayoutEffect(() => { latest.current = f; }, [f]);
    useLayoutEffect(() => {
        if (!autoFocus)
            return;
        const el = root.current;
        let done = false;
        const go = () => {
            if (done)
                return;
            done = true;
            if (document.activeElement === document.body)
                body.current?.focus({ preventScroll: true });
        };
        el?.addEventListener("note-field-ready", go);
        const late = window.setTimeout(go, 1500);
        return () => { done = true; el?.removeEventListener("note-field-ready", go); window.clearTimeout(late); };
    }, [autoFocus]);
    useLayoutEffect(() => {
        const el = body.current;
        if (!(el instanceof HTMLTextAreaElement))
            return;
        el.style.height = "0px";
        el.style.height = `${Math.min(el.scrollHeight, 280)}px`;
    }, [f.body, open]);
    const combine = (first: typeof f, next: typeof f) => {
        const since = cleanPage(joinNote(next.title, next.body));
        return since ? { title: first.title, body: [first.body, since].filter(Boolean).join("\n\n") } : first;
    };
    const set = (next: {
        title: string;
        body: string;
    }) => {
        latest.current = next;
        setF(next);
        const kept = pending.current ? combine(pending.current, next) : next;
        storageCard(writeSlot(slot, kept) ? null : { text: "Couldn’t keep this draft on this device. Keep this page open until it saves." });
    };
    const hasText = !!cleanPage(joinNote(f.title, f.body));
    const history = useRef<{
        back: string[];
        ahead: string[];
        at: number;
    }>({ back: [], ahead: [], at: 0 });
    const forget = () => { history.current = { back: [], ahead: [], at: 0 }; };
    const changeBody = (value: string, discrete?: boolean) => {
        const h = history.current, now = Date.now(), before = latest.current.body;
        if (value === before)
            return;
        if (discrete || now - h.at > 600 || !h.back.length) {
            h.back.push(before);
            if (h.back.length > 200)
                h.back.shift();
        }
        h.ahead = [];
        h.at = discrete ? 0 : now;
        if (!open)
            setOpen(true);
        set({ ...latest.current, body: value });
    };
    const travel = (redo: boolean) => {
        const h = history.current, from = redo ? h.ahead : h.back, to = redo ? h.back : h.ahead, value = from.pop();
        if (value === undefined)
            return;
        to.push(latest.current.body);
        h.at = 0;
        set({ ...latest.current, body: value });
    };
    const bodyKey = (e: NoteKeyEvent) => {
        const fb = (v: string) => changeBody(v, true);
        if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.nativeEvent.isComposing && continueList(e.currentTarget, fb))
            e.preventDefault();
        else if (e.key.toLowerCase() === "l" && e.shiftKey && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            toggleChecklist(e.currentTarget, fb);
        }
    };
    const close = async () => {
        if (flight.current)
            return;
        const draft = latest.current, text = cleanPage(joinNote(draft.title, draft.body));
        if (!text) {
            set({ title: "", body: "" });
            forget();
            setOpen(false);
            return;
        }
        if (text.length > PAGE_MAX) {
            storageCard({ text: "This note is too long. Shorten it before saving." });
            return;
        }
        flight.current = true;
        pending.current = draft;
        set({ title: "", body: "" });
        forget();
        setOpen(false);
        let ok = false;
        try {
            ok = await onAdd(text);
        }
        catch {
            storageCard({ text: "Couldn’t save this note. Your draft is kept here." });
        }
        flight.current = false;
        pending.current = null;
        set(ok ? latest.current : combine(draft, latest.current));
        if (!ok)
            setOpen(true);
    };
    const saveNote = async (broadcast = false) => {
        const draft = latest.current, text = cleanPage(joinNote(draft.title, draft.body));
        if (flight.current)
            return inputRefused("This notebook is still saving.");
        if (!text) {
            void close();
            return inputRefused("Enter a note.");
        }
        if (joinNote(draft.title, draft.body).length > PAGE_MAX)
            return inputRefused("This note exceeds the character limit.");
        flight.current = true;
        setSaving(true);
        pending.current = draft;
        set({ title: "", body: "" });
        forget();
        if (!broadcast && document.activeElement !== body.current)
            body.current?.focus({ preventScroll: true });
        let ok = false;
        try {
            ok = await onAdd(text);
        }
        catch {
            storageCard({ text: "Couldn’t save this note. Your draft is kept here." });
        }
        flight.current = false;
        pending.current = null;
        setSaving(false);
        if (ok) {
            set(latest.current);
            return inputSent();
        }
        set(combine(draft, latest.current));
        return inputRefused("Could not save this note. Your input is kept in this app.");
    };
    useUniversalReceiver({ text: value => set({ ...latest.current, body: value }), send: () => saveNote(true),
        unavailable: recording ? "Finish the recording in this notebook first." : undefined });
    const endEdit = () => {
        const a = document.activeElement;
        if (a instanceof HTMLElement && root.current?.contains(a))
            a.blur();
    };
    const keys = (e: React.KeyboardEvent) => {
        if (e.nativeEvent.isComposing)
            return;
        const save = (e.key === "Enter" || e.key.toLowerCase() === "s") && (e.metaKey || e.ctrlKey);
        if (save) {
            e.preventDefault();
            e.stopPropagation();
            void saveNote();
        }
        else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            void close();
        }
    };
    return (<KeyboardAwareComposer onComposingChange={setOpen} ref={root} dock="inline" className={`wn-compose${composing ? " open" : ""}${recording ? " rec" : ""}`} onSubmit={(e) => {
            e.preventDefault();
            if (!saving)
                void saveNote();
        }} onKeyDown={keys}>
      <ToolComposerOptions open={composing}><input ref={title} className="wn-compose-title" value={f.title} placeholder="Title" aria-label="Title" maxLength={Math.max(0, Math.min(200, PAGE_MAX - f.body.length - 1))} onChange={(e) => set({ ...f, title: e.target.value })} onKeyDown={(e) => {
            if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                body.current?.focus();
            }
        }}/></ToolComposerOptions>
      <div className="wn-compose-live" onFocus={() => setOpen(true)}>
        <LiveText fieldClass="wn-compose-body" value={f.body} placeholder="Take a note…" label="Take a note" maxLength={Math.max(0, PAGE_MAX - (f.title.trim() ? f.title.length + 1 : 0))} onField={(field) => { body.current = field; }} onChange={changeBody} onKeyDown={bodyKey} onUndo={travel} onLimit={() => storageCard({ text: "This note is too long. Shorten it before saving." })}/>
      </div>
      {!composing && !recording && record && <button type="button" className="wn-tool wn-compose-mic" title="Record a voice note" aria-label="Record a voice note" onClick={() => { setOpen(true); setRecording(true); }}><WIcon d={NI.mic}/></button>}
      {recording && record && <Recorder onClose={() => { setRecording(false); setOpen(false); }} onText={async (text, keep) => {
                let audio: NoteAudio | undefined;
                if (keep) {
                    const result = await record(keep.blob, keep.ms);
                    if (typeof result === "string")
                        return result;
                    audio = result;
                }
                const current = latest.current, next = { ...current, body: withTranscript(current.body, text) };
                if (joinNote(next.title, next.body).length > PAGE_MAX)
                    return "This transcript would make the note too long. Shorten it before inserting.";
                set(next);
                if (audio) {
                    if (!await onAdd(cleanPage(joinNote(next.title, next.body)), audio))
                        return "Couldn’t save the voice note. Your transcript is kept for retry.";
                    set({ title: "", body: "" });
                    forget();
                    setOpen(false);
                }
                return null;
            }} onSave={async (blob, ms) => {
                const saved = await record(blob, ms);
                if (typeof saved === "string")
                    return saved;
                const text = cleanPage(joinNote(f.title, f.body));
                const ok = await onAdd(text, saved);
                if (!ok)
                    return "Couldn’t add the note. Your recording is kept — try Save again.";
                set({ title: "", body: "" });
                forget();
                setOpen(false);
                return null;
            }}/>}
      {!recording && <ToolComposerOptions open={composing || hasText || saving}><div className="wn-compose-bar">
        {composing && <button type="button" className="wn-tool" title="Checklist" aria-label="Checklist" onMouseDown={(e) => e.preventDefault()} onClick={() => {
                    if (body.current)
                        toggleChecklist(body.current, (v) => changeBody(v, true));
                }}><WIcon d={NI.checklist}/></button>}
        {composing && record && <button type="button" className="wn-tool" title="Record a voice note" aria-label="Record a voice note" onClick={() => { endEdit(); setRecording(true); }}><WIcon d={NI.mic}/></button>}
        <span className="wn-ed-gap"/>
        {composing && hasText && <ConfirmAction className="wn-tool wn-del" label="Delete draft" description="Discard this new note and its local draft?" onOpenChange={value => {
                    setConfirming(value);
                    if (!value)
                        queueMicrotask(() => setOpen(!!root.current?.contains(document.activeElement) && !!document.activeElement?.matches("input, textarea, [contenteditable=true]")));
                }} onConfirm={async () => {
                    if (flight.current || !writeSlot(slot, null))
                        return false;
                    latest.current = { title: "", body: "" };
                    setF(latest.current);
                    forget();
                    setOpen(false);
                    return true;
                }}><WIcon d={NI.trash}/></ConfirmAction>}
        {hasText || saving ? <button type="submit" className="wn-btn primary wn-compose-save" aria-label="Save note" aria-busy={saving || undefined} aria-disabled={saving || undefined}>Save</button>
                : <button type="button" className="wn-compose-close" onClick={() => { void close(); endEdit(); }}>Close</button>}
      </div></ToolComposerOptions>}
    </KeyboardAwareComposer>);
}

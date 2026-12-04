"use client";
import { useLayoutEffect, useRef, useState } from "react";
import type { NoteField, NoteKeyEvent } from "./field.ts";
export type LiveTextProps = {
    value: string;
    onChange: (value: string, discrete?: boolean) => void;
    readOnly?: boolean;
    maxLength?: number;
    label: string;
    placeholder?: string;
    segment?: number;
    fieldClass?: string;
    onField: (field: NoteField) => void;
    onKeyDown: (event: NoteKeyEvent) => void;
    onUndo: (redo: boolean) => void;
    onLimit: () => void;
};
let loadedEditor: typeof import("./live-editor.ts") | null = null;
export function LiveText(props: LiveTextProps) {
    const host = useRef<HTMLDivElement>(null), fallback = useRef<HTMLTextAreaElement>(null);
    const live = useRef(props);
    live.current = props;
    const api = useRef<ReturnType<typeof import("./live-editor.ts").mountLiveEditor> | null>(null);
    const [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
    useLayoutEffect(() => {
        let gone = false;
        const mount = () => {
            if (gone || !loadedEditor || !host.current || api.current)
                return;
            if (fallback.current === document.activeElement)
                return;
            try {
                const previous = fallback.current;
                const selection = previous ? { start: previous.selectionStart, end: previous.selectionEnd, scroll: previous.scrollTop } : null;
                api.current = loadedEditor.mountLiveEditor(host.current, () => live.current);
                if (selection)
                    api.current.restore(selection.start, selection.end, selection.scroll);
                setReady(true);
            }
            catch {
                host.current.replaceChildren();
                host.current.hidden = true;
                setFailed(true);
            }
        };
        if (loadedEditor)
            mount();
        else
            void import("./live-editor.ts").then(module => { loadedEditor = module; mount(); }).catch(() => {
                if (!gone)
                    setFailed(true);
            });
        const field = fallback.current;
        field?.addEventListener("blur", mount);
        return () => { gone = true; field?.removeEventListener("blur", mount); api.current?.destroy(); api.current = null; };
    }, []);
    useLayoutEffect(() => { api.current?.sync(); });
    useLayoutEffect(() => {
        if (!api.current && fallback.current)
            props.onField(fallback.current);
    });
    useLayoutEffect(() => {
        if (ready)
            host.current?.dispatchEvent(new Event("note-field-ready", { bubbles: true }));
    }, [ready]);
    return <div className={`wn-live${props.segment !== undefined ? " wn-live-segment" : ""}`}>
    <div ref={host} className="wn-live-host" hidden={!ready}/>
    {!ready && <textarea ref={fallback} className={`${props.segment !== undefined ? "wn-seg" : "wn-ed-body"}${props.fieldClass ? ` ${props.fieldClass}` : ""}`} data-seg={props.segment} data-view-control value={props.value} readOnly={props.readOnly} maxLength={props.maxLength} aria-label={props.label} placeholder={props.placeholder} onFocus={e => props.onField(e.currentTarget)} onSelect={e => props.onField(e.currentTarget)} onChange={e => props.onChange(e.target.value)} onKeyDown={props.onKeyDown}/>}
    {failed && !ready && <span className="wn-live-fallback" role="status">Styling unavailable. You can keep writing.</span>}
  </div>;
}

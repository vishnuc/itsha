"use client";
import { useEffect, useRef, useState } from "react";
import type { EditorView } from "@codemirror/view";
import type { EditorState, Extension } from "@codemirror/state";
import type { SnippetLanguage } from "./model.ts";
import { SNIPPET_LIMITS } from "./model.ts";
import { keepKeyboard } from "../../phone-viewport.ts";
export default function CodeEditor({ language, value, disabled, autocomplete, wrap, onChange, onLimit }: {
    language: SnippetLanguage;
    value: string;
    disabled: boolean;
    autocomplete: boolean;
    wrap: boolean;
    onChange: (code: string) => void;
    onLimit: () => void;
}) {
    const host = useRef<HTMLDivElement>(null), view = useRef<EditorView | null>(null);
    const live = useRef({ language, value, disabled, autocomplete, wrap, onChange, onLimit });
    live.current = { language, value, disabled, autocomplete, wrap, onChange, onLimit };
    const saved = useRef<Partial<Record<SnippetLanguage, EditorState>>>({}), current = useRef(language), external = useRef(false);
    const configure = useRef<((state?: EditorState, fresh?: boolean) => void) | null>(null);
    const [failed, setFailed] = useState(false), [ready, setReady] = useState(false), [retry, setRetry] = useState(0);
    useEffect(() => {
        let gone = false;
        setReady(false);
        setFailed(false);
        void Promise.all([import("codemirror"), import("@codemirror/state"), import("@codemirror/view"), import("@codemirror/language"),
            import("@codemirror/lang-html"), import("@codemirror/lang-css"), import("@codemirror/lang-javascript"), import("@codemirror/autocomplete"), import("@lezer/highlight")]).then(([cm, state, ui, syntax, html, css, js, complete, highlight]) => {
            if (gone || !host.current)
                return;
            const extensions = (): Extension[] => {
                const p = live.current;
                return [cm.minimalSetup, ui.lineNumbers(), syntax.bracketMatching(), syntax.indentOnInput(),
                    p.language === "html" ? html.html({ autoCloseTags: false }) : p.language === "css" ? css.css() : js.javascript(),
                    p.autocomplete ? complete.autocompletion() : [],
                    state.EditorState.readOnly.of(p.disabled), p.wrap ? ui.EditorView.lineWrapping : [],
                    ui.EditorView.contentAttributes.of({ "aria-label": `${p.language.toUpperCase()} code`, spellcheck: "false", autocapitalize: "off", autocorrect: "off" }),
                    state.EditorState.transactionFilter.of(tr => {
                        if (tr.docChanged && tr.newDoc.length > SNIPPET_LIMITS[live.current.language]) {
                            queueMicrotask(() => live.current.onLimit());
                            return [];
                        }
                        return tr;
                    }),
                    ui.EditorView.updateListener.of(update => {
                        if (update.docChanged && !external.current)
                            live.current.onChange(update.state.doc.toString());
                    }),
                    syntax.syntaxHighlighting(syntax.HighlightStyle.define([
                        { tag: [highlight.tags.keyword, highlight.tags.tagName, highlight.tags.operator], color: "var(--ws-primary)" },
                        { tag: [highlight.tags.string, highlight.tags.number, highlight.tags.bool], color: "var(--ws-text)" },
                        { tag: [highlight.tags.comment, highlight.tags.meta], color: "var(--ws-muted)", fontStyle: "italic" },
                        { tag: [highlight.tags.attributeName, highlight.tags.propertyName], color: "var(--ws-primary)" },
                        { tag: highlight.tags.invalid, color: "var(--ws-danger)" }
                    ])),
                    ui.EditorView.theme({ "&": { height: "100%", color: "var(--ws-text)", backgroundColor: "var(--ws-card)" }, ".cm-scroller": { fontFamily: "ui-monospace, SFMono-Regular, monospace", fontSize: "13px", overflow: "auto" }, ".cm-content": { padding: "12px 0", caretColor: "var(--ws-text)" }, ".cm-gutters": { backgroundColor: "var(--ws-bg)", color: "var(--ws-muted)", border: "none" }, "&.cm-focused": { outline: "none" }, ".cm-activeLineGutter": { backgroundColor: "var(--ws-hover)" }, ".cm-cursor": { borderLeftColor: "var(--ws-text)" }, ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection": { backgroundColor: "var(--ws-hover)" } })];
            };
            current.current = live.current.language;
            const editor = new ui.EditorView({ parent: host.current, state: state.EditorState.create({ doc: live.current.value, extensions: extensions() }) });
            view.current = editor;
            configure.current = (previous, fresh) => {
                if (fresh)
                    editor.setState(state.EditorState.create({ doc: live.current.value, extensions: extensions() }));
                else if (previous)
                    editor.setState(previous);
                editor.dispatch({ effects: state.StateEffect.reconfigure.of(extensions()) });
            };
            setReady(true);
        }).catch(() => {
            if (!gone)
                setFailed(true);
        });
        return () => { gone = true; view.current?.destroy(); view.current = null; configure.current = null; saved.current = {}; };
    }, [retry]);
    useEffect(() => {
        const editor = view.current;
        if (!editor || !configure.current)
            return;
        external.current = true;
        if (current.current !== language) {
            saved.current[current.current] = editor.state;
            const state = saved.current[language];
            current.current = language;
            configure.current(state, !state);
        }
        else
            configure.current();
        if (value !== editor.state.doc.toString())
            editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
        external.current = false;
    }, [language, disabled, autocomplete, wrap, ready]);
    useEffect(() => {
        const editor = view.current;
        if (editor && value !== editor.state.doc.toString()) {
            external.current = true;
            editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
            external.current = false;
        }
    }, [value]);
    return <div className="snip-code"><div className="snip-cm" ref={host}/>
    {!ready && <div className="snip-editor-wait" role="status">{failed ? <>Code editor unavailable. <button type="button" {...keepKeyboard} onClick={() => setRetry(n => n + 1)}>Try again</button></> : "Loading editor…"}</div>}
  </div>;
}

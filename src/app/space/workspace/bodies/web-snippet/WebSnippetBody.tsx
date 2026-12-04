"use client";
import { claimStyleFlag } from "../../style-state.ts";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { MakerField, MakerLoader, useMakerDoc } from "../makers/kit.tsx";
import { downloadBlob, safeFileName } from "../makers/kit-render.ts";
import { Bar, Toast, Tool, useCoarse, useToast } from "../others/ui.tsx";
import { Btn, IconBtn, Notice, SK } from "../studio/Studio.tsx";
import { local_35d18ee9cee4 } from "../../../../../local/adapters/unit_21e543bde93b6865.ts";
import { keepKeyboard, keepKeyboardSurface } from "../../phone-viewport.ts";
import { isPublicView } from "../../public/public-mode.ts";
import { useWidget } from "../../widget-context.tsx";
import { canEditWidget } from "../../space-access.ts";
import { readSnippet, SNIPPET_LIMITS, type SnippetDoc, type SnippetLanguage } from "./model.ts";
import CodeEditor from "./CodeEditor.tsx";
import SnippetPreview from "./SnippetPreview.tsx";
import "./web-snippet.css";
export default function WebSnippetBody() {
    const widget = useWidget()!, maker = useMakerDoc(readSnippet), { doc, set, canEdit, flush, loading, hasContent } = maker;
    const local_32e83e92d45d = local_35d18ee9cee4(), toast = useToast(), coarse = useCoarse(), publicView = isPublicView();
    const mobileHeader = !!(widget.compact ?? widget.mobile) && !publicView;
    const [language, setLanguage] = useState<SnippetLanguage>("html"), [local_4e7bc7d42089, local_e7aa2d0c4904] = useState(false);
    const [local_c6fa085ea18b, local_63f812f732f2] = useState(false), locked = local_32e83e92d45d.busy || local_c6fa085ea18b;
    const [settings, showSettings] = useState(false), [preview, setPreview] = useState(doc), [narrow, setNarrow] = useState(true);
    const [revision, setRevision] = useState(0), [undo, setUndo] = useState<SnippetDoc | null>(null), [undone, setUndone] = useState(false), [error, setError] = useState("");
    const snippetRef = useRef<HTMLDivElement>(null);
    const root = useRef<HTMLDivElement>(null), latest = useRef(doc);
    latest.current = doc;
    const editing = doc.settings.view !== "preview";
    const lastLayout = useRef<"edit" | "split">(doc.settings.view === "edit" ? "edit" : "split");
    if (doc.settings.view !== "preview")
        lastLayout.current = doc.settings.view;
    useEffect(() => {
        if (locked)
            toast.hide();
    }, [locked, toast.hide]);
    useLayoutEffect(() => {
        const host = root.current;
        if (!host)
            return;
        const measure = () => setNarrow(host.clientWidth < 640);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(host);
        return () => observer.disconnect();
    }, [canEdit, publicView]);
    const code = JSON.stringify([doc.html, doc.css, doc.js]);
    useEffect(() => {
        if (!doc.settings.live && editing && canEdit && !publicView)
            return;
        const first = !preview.html.trim() && !preview.css.trim() && !preview.js.trim();
        const timer = setTimeout(() => setPreview(latest.current), first || !editing ? 0 : 450);
        return () => clearTimeout(timer);
    }, [code, doc.settings.live, publicView, canEdit, editing]);
    const change = <K extends keyof SnippetDoc["settings"],>(key: K, value: SnippetDoc["settings"][K]) => set(d => ({ ...d, settings: { ...d.settings, [key]: value } }));
    const empty = !preview.html.trim() && !preview.css.trim() && !preview.js.trim();
    const page = editing ? preview : doc, pageEmpty = !page.html.trim() && !page.css.trim() && !page.js.trim();
    const readOnly = loading ? hasContent && (editing || !canEditWidget(widget.state.share)) : !canEdit;
    const blank = !doc.html.trim() && !doc.css.trim() && !doc.js.trim();
    const run = () => { flush(); setPreview(doc); setRevision(n => n + 1); };
    const view = narrow && doc.settings.view === "split" ? "edit" : doc.settings.view;
    const restoreCode = (snapshot: SnippetDoc, nextUndone: boolean) => {
        toast.hide();
        const before = latest.current, next = { ...before, html: snapshot.html, css: snapshot.css, js: snapshot.js };
        setError(set(next, 0) ? "" : "This draft is too large to save. Shorten it to keep your changes.");
        setUndo(before);
        setUndone(nextUndone);
        setPreview(next);
        setRevision(n => n + 1);
    };
    const local_b9294e758a1d = () => {
        if (view !== "preview" && root.current?.querySelector(".local_7f3052a82e2b")?.contains(document.activeElement))
            root.current.querySelector<HTMLElement>(".cm-content")?.focus({ preventScroll: true });
        local_e7aa2d0c4904(false);
    };
    const edit = (on: boolean) => {
        flush();
        if (!on) {
            local_e7aa2d0c4904(false);
            showSettings(false);
            setPreview(latest.current);
        }
        change("view", on ? lastLayout.current : "preview");
    };
    const save = () => {
        flush();
        const d = latest.current, title = d.title.trim() || "Web snippet";
        const text = (value: string) => value.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]!);
        const page = ["<!doctype html>", "<html lang=\"en\">", "<head>", "<meta charset=\"utf-8\">", "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">", `<title>${text(title)}</title>`,
            ...(d.css.trim() ? ["<style>", d.css.replace(/<\/style/gi, "<\\/style"), "</style>"] : []), "</head>", "<body>", d.html,
            ...(d.js.trim() ? ["<script>", d.js.replace(/<\/script/gi, "<\\/script"), "</script>"] : []), "</body>", "</html>", ""].join("\n");
        downloadBlob(new Blob([page], { type: "text/html;charset=utf-8" }), safeFileName(title, "html"));
        toast.show("Saved as an HTML file");
    };
    useLayoutEffect(() => {
        if (!publicView)
            return;
        const element = snippetRef.current;
        const releases = [".public-panel", ".public-panel-body", ".tw-panel", ".tw-pb", ".tw-pb-tab"]
            .map(selector => claimStyleFlag(element?.closest<HTMLElement>(selector), "data-public-snippet"));
        return () => releases.forEach(release => release());
    }, [publicView, readOnly]);
    if (publicView || readOnly)
        return <div ref={snippetRef} className="snip-public" data-bar-scroll={publicView ? undefined : "full"} role="region" aria-label={doc.title || "Web snippet"} tabIndex={0}><SnippetPreview doc={doc}/></div>;
    return <div ref={root} className="tf ot stu snip" data-maker-id={widget.id} data-coarse={coarse || undefined} data-view={view} data-editing={editing || undefined} {...keepKeyboardSurface} onBlur={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
                flush();
        }}>
    <Bar name="Web snippet" mobilePrimary={<Tool icon="code" label={editing ? "Done editing" : "Edit snippet"} on={editing} disabled={loading || locked} onClick={() => edit(!editing)}/>} mobileItems={[
            { label: "Save as HTML file", icon: SK.download, disabled: loading || blank, onSelect: save },
            ...(editing ? [
                { label: "Web snippet settings", checked: settings, disabled: locked, onSelect: () => { showSettings(v => !v); local_b9294e758a1d(); } },
                { label: "Code language", submenu: (["html", "css", "js"] as const).map(key => ({ label: key.toUpperCase(), checked: language === key, onSelect: () => { flush(); setLanguage(key); } })) },
                ...(undo ? [{ label: undone ? "Local_c770dae93068" : "Local_b0a211d63b04", icon: undone ? SK.redo : SK.undo, disabled: locked, onSelect: () => restoreCode(undo, !undone) }] : []),
                ...(!doc.settings.live ? [{ label: "Run preview", icon: SK.play, disabled: locked, onSelect: run }] : []),
                ...(!narrow ? [{ label: view === "split" ? "Hide preview" : "Show preview beside code", icon: SK.compare, checked: view === "split", disabled: locked, onSelect: () => { change("view", view === "split" ? "edit" : "split"); flush(); } }] : []),
                { label: "Local_ea9e45ac7083", icon: SK.wand, checked: local_4e7bc7d42089, disabled: locked, onSelect: () => {
                        if (local_4e7bc7d42089)
                            local_b9294e758a1d();
                        else {
                            showSettings(false);
                            local_e7aa2d0c4904(true);
                        }
                    } }
            ] : [])
        ]}>
      {editing && <Tool icon="adjust" label="Web snippet settings" on={settings} disabled={locked} {...keepKeyboard} onClick={() => { showSettings(v => !v); local_b9294e758a1d(); }}/>}
      <Tool icon="download" label="Save as HTML file" disabled={loading || blank} {...keepKeyboard} onClick={save}/>
      <Tool icon="code" label={editing ? "Done editing" : "Edit snippet"} on={editing} disabled={loading || locked} onClick={() => edit(!editing)}/>
    </Bar>
    {loading && !hasContent ? <MakerLoader /> : !editing ? <div className="snip-stage" data-bar-scroll="full" role="region" aria-label={doc.title || "Web snippet"} tabIndex={0}>
      {pageEmpty ? <div className="snip-empty"><strong>Your mini web page</strong><span>Nothing here yet.</span><Btn tone="ghost" icon={SK.plus} disabled={loading} onClick={() => edit(true)}>Write code</Btn></div>
                : <SnippetPreview doc={{ ...page, title: doc.title }} revision={revision}/>}
    </div> : <div className="snip-scroll">
      {!mobileHeader && <div className="snip-toolbar" data-bar-glass="">
        <div className="snip-tabs" role="tablist" aria-label="Code language" onKeyDown={tabKeys}>{(["html", "css", "js"] as const).map(key => <button type="button" key={key} role="tab" aria-selected={language === key} tabIndex={language === key ? 0 : -1} aria-label={`${key.toUpperCase()}${doc[key].trim() ? ", has code" : ""}`} aria-controls={`snip-code-${widget.id}`} id={`snip-tab-${widget.id}-${key}`} {...keepKeyboard} onClick={() => { flush(); setLanguage(key); }}>{key.toUpperCase()}{doc[key].trim() && <i className="snip-content-dot" aria-hidden="true"/>}</button>)}</div>
        <div className="snip-actions">
          {undo && <IconBtn icon={undone ? SK.redo : SK.undo} label={undone ? "Local_c770dae93068" : "Local_b0a211d63b04"} disabled={locked} {...keepKeyboard} onClick={() => restoreCode(undo, !undone)}/>}
          {!doc.settings.live && <IconBtn icon={SK.play} label="Run preview" onClick={run} disabled={locked} {...keepKeyboard}/>}
          {!narrow && <IconBtn icon={SK.compare} label={view === "split" ? "Hide preview" : "Show preview beside code"} pressed={view === "split"} disabled={locked} {...keepKeyboard} onClick={() => { change("view", view === "split" ? "edit" : "split"); flush(); }}/>}
          {null}
        </div>
      </div>}
      <div className="snip-edit-page" data-bar-scroll="full">
        {null}
        {settings && <div className="snip-settings">
          <MakerField label="Preview title" value={doc.title} maxLength={80} onChange={title => set(d => ({ ...d, title }))}/>
          {([["live", "Live preview"], ["wrap", "Wrap lines"], ["autocomplete", "Code suggestions"]] as const).map(([key, label]) => <button type="button" className="ot-row snip-switch" key={key} role="switch" aria-checked={doc.settings[key]} disabled={local_32e83e92d45d.busy} {...keepKeyboard} onClick={() => change(key, !doc.settings[key])}><span className="ot-row-label">{label}</span><i className={`ot-switch${doc.settings[key] ? " on" : ""}`} aria-hidden="true"/></button>)}
          <p>Code runs in an isolated frame. Fetch requests, form submissions and external scripts are blocked. HTTPS pictures, fonts and media can load.</p>
        </div>}
        {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
        {maker.tooBig && <Notice tone="error">This draft is too large to save. Shorten it to keep your changes.</Notice>}
        <div className="snip-work">
          <section className="snip-editor" aria-label="Code editor">
            <div role={mobileHeader ? "region" : "tabpanel"} id={`snip-code-${widget.id}`} aria-label={mobileHeader ? `${language.toUpperCase()} code` : undefined} aria-labelledby={mobileHeader ? undefined : `snip-tab-${widget.id}-${language}`} className="snip-editor-body">
              <CodeEditor language={language} value={doc[language]} disabled={locked} autocomplete={doc.settings.autocomplete} wrap={doc.settings.wrap} onChange={value => set(d => ({ ...d, [language]: value }))} onLimit={() => setError(`${language.toUpperCase()} allows ${SNIPPET_LIMITS[language].toLocaleString()} characters. This edit was not inserted.`)}/>
            </div>
            <div className="snip-count">{mobileHeader && `${language.toUpperCase()} · `}{doc[language].length.toLocaleString()} / {SNIPPET_LIMITS[language].toLocaleString()}</div>
          </section>
          <section className="snip-preview" aria-label={doc.settings.live ? "Live preview" : "Preview"}>
            {empty ? <div className="snip-empty"><strong>Your mini web page</strong><span></span></div> : <SnippetPreview doc={{ ...preview, title: doc.title }} revision={revision}/>}
          </section>
        </div>
      </div>
    </div>}
    <div {...keepKeyboard}><Toast toast={toast.toast} hide={toast.hide}/></div>
  </div>;
}
function tabKeys(e: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
        return;
    const tabs = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]")], index = tabs.indexOf(e.target as HTMLButtonElement);
    if (index < 0)
        return;
    const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (index + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    e.preventDefault();
    tabs[next]?.focus();
    tabs[next]?.click();
}

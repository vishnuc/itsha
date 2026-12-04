"use client";
import { useState } from "react";
import { WIcon } from "../../WIcon.tsx";
import { NOTE_MODULES, NOTE_VIEWS, type NoteModule, type NoteView } from "../../tools.ts";
import { NOTE_SORTS, type NoteSort } from "./format.ts";
import { NI } from "./icons.ts";
import { NOTE_STARTERS } from "../../note-templates.ts";
import Choice from "../../Choice.tsx";
import "../note.css";
const VIEW_NAMES: Record<NoteView, {
    name: string;
    hint: string;
}> = {
    sticky: { name: "Sticky notes", hint: "A wall of cards, each its own color" },
    page: { name: "Pages", hint: "A list of notes and one page open" },
    template: { name: "Template", hint: "New pages start with your headings" },
    sheet: { name: "Sheet notes", hint: "A wide grid for pasted information" },
};
const MAX = 8;
export function NoteSetup({ view, template, starter, sort, modules, onChange, onSort }: {
    view: NoteView;
    template: string[];
    starter?: string;
    sort: NoteSort;
    modules: Set<NoteModule>;
    onChange: (p: Record<string, unknown>) => void;
    onSort: (s: NoteSort) => void;
}) {
    const [rows, setRows] = useState(template);
    const commit = (next: string[]) => {
        const clean = next.map((s) => s.trim().slice(0, 32)).filter(Boolean).slice(0, MAX);
        if (clean.join("\u0000") !== template.join("\u0000"))
            onChange({ template: clean });
    };
    return (<div className="wn-set">
      <h4 className="pl-h">Look</h4>
      <div className="pl-group" role="radiogroup" aria-label="Look">
        {NOTE_VIEWS.map((v) => (<button key={v} type="button" role="radio" aria-checked={view === v} className="pl-row" onClick={() => onChange({ view: v })}>
            <span className="pl-label">{VIEW_NAMES[v].name}<small>{VIEW_NAMES[v].hint}</small></span>
            <span className="pl-check" aria-hidden="true">{view === v ? <WIcon d={NI.check}/> : null}</span>
          </button>))}
      </div>
      <h4 className="pl-h">Modules</h4>
      <div className="pl-group">
        {NOTE_MODULES.map((m) => (<label key={m.id} className="pl-row">
            <span className="pl-label">{m.name}<small>{m.hint}</small></span>
            <span className="pl-switch"><input type="checkbox" role="switch" checked={modules.has(m.id)} onChange={(e) => {
                const next = new Set(modules);
                if (e.target.checked)
                    next.add(m.id);
                else
                    next.delete(m.id);
                onChange({ modules: NOTE_MODULES.map((x) => x.id).filter((id) => next.has(id)) });
            }}/><i /></span>
          </label>))}
      </div>
      {view === "template" && <>
        <h4 className="pl-h">Page template</h4>
        <div className="pl-group"><Choice label="Start new notes with" value={starter ?? ""} onChange={noteStarter => onChange({ noteStarter })}>
          <option value="">Custom headings</option>
          {NOTE_STARTERS.filter((s) => s.body).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Choice></div>
        <p className="pl-footer">Applies to new notes. Your existing notes keep their content.</p>
      </>}
      {(view === "sheet" || (view === "template" && !starter)) && <>
        <h4 className="pl-h">{view === "sheet" ? "Starting columns" : "Headings"}</h4>
        <div className="pl-group">
          {rows.map((h, i) => (<div key={i} className="pl-row wn-set-row">
              <input className="pl-in wn-set-in" value={h} maxLength={32} aria-label={`${view === "sheet" ? "Column" : "Heading"} ${i + 1}`} placeholder={view === "sheet" ? "Column" : "Heading"} onChange={(e) => setRows((r) => r.map((x, j) => (j === i ? e.target.value : x)))} onBlur={() => commit(rows)} onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        commit(rows);
                    }
                }}/>
              <button type="button" className="wn-set-x" aria-label={`Remove ${h || "heading"}`} title="Remove" onClick={() => { const next = rows.filter((_, j) => j !== i); setRows(next); commit(next); }}><WIcon d={NI.close}/></button>
            </div>))}
          {rows.length < MAX && <button type="button" className="pl-row wn-set-add" onClick={() => setRows((r) => [...r, ""])}>
            <span className="pl-label">Add {view === "sheet" ? "column" : "heading"}</span><WIcon d={NI.plus}/>
          </button>}
        </div>
        <p className="pl-footer">New {view === "sheet" ? "sheets start with these columns" : "pages start with these headings"}, up to {MAX}. Existing notes stay as they are.</p>
      </>}
      {view !== "sticky" && <>
        <h4 className="pl-h">Sort pages by</h4>
        <div className="pl-group" role="radiogroup" aria-label="Sort pages by">
          {NOTE_SORTS.map((s) => (<button key={s.id} type="button" role="radio" aria-checked={sort === s.id} className="pl-row" onClick={() => onSort(s.id)}>
              <span className="pl-label">{s.name}</span>
              <span className="pl-check" aria-hidden="true">{sort === s.id ? <WIcon d={NI.check}/> : null}</span>
            </button>))}
        </div>
      </>}
    </div>);
}

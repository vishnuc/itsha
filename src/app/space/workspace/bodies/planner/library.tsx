"use client";
import { useEffect, useState } from "react";
import BusyLabel from "../../BusyLabel.tsx";
import { Group, Row, Switch } from "../../TrackerSettings.tsx";
import { act } from "../tools-api.ts";
import { subscribeTools } from "../../tools-store.ts";
import { captureTemplate, libraryKind } from "../../planner-library.ts";
import { deleteLibrary, libraryOf, saveLibrary, subscribeLibrary, updateLibrary } from "../../planner-library-store.ts";
import type { Item } from "../../items.ts";
import type { LibraryEntry, LibraryType } from "../../planner-library.ts";
import type { ToolOptions } from "../../tools.ts";
import { useFieldErrors } from "../../field-errors.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { MENU_ICON } from "../../icons.ts";
import { RowMenu } from "../RowMenu.tsx";
import "./library.css";
import { ButtonRow } from "../studio/Studio.tsx";
async function readPlanner(toolId: string): Promise<{
    options: ToolOptions;
    items: Item[];
} | null> {
    const r = await act({ do: "read", tool: "planner", in: toolId });
    if (!r)
        return null;
    const tool = r.data.tool as {
        options?: ToolOptions;
    } | undefined;
    return { options: tool?.options ?? {}, items: (r.data.items as Item[] | undefined) ?? [] };
}
export function SaveTemplate({ toolId, canEdit = true }: {
    toolId: string;
    canEdit?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [toolName, setToolName] = useState("");
    const [templates, setTemplates] = useState<LibraryEntry[]>([]);
    const [name, setName] = useState(""), [description, setDescription] = useState("");
    const [lines, setLines] = useState(false), [people, setPeople] = useState(false);
    const [madeFrom, setMadeFrom] = useState<string | null>(null), [mode, setMode] = useState<"update" | "new">("new");
    const [busy, setBusy] = useState(false), [note, setNote] = useState<string | null>(null), [error, setError] = useState("");
    useEffect(() => subscribeTools((s) => setToolName(s.tools.find((t) => t.id === toolId)?.name ?? "")), [toolId]);
    useEffect(() => subscribeLibrary((s) => setTemplates(libraryOf(s, "template").filter(e => libraryKind(e) === "planner"))), []);
    const source = madeFrom ? templates.find((t) => t.id === madeFrom) ?? null : null;
    const check = useFieldErrors({ name: !name.trim() && "Enter a name." });
    const begin = async () => {
        check.reset();
        setOpen(true);
        setNote(null);
        setError("");
        setName(toolName);
        setDescription("");
        setLines(false);
        setPeople(false);
        const p = await readPlanner(toolId);
        const from = p?.options.madeFrom ?? null;
        setMadeFrom(from);
        const mine = from ? templates.find((t) => t.id === from) : null;
        setMode(mine ? "update" : "new");
        if (mine) {
            setName(mine.name);
            setDescription(mine.description);
        }
    };
    const save = async () => {
        if (busy || check.stop())
            return;
        const title = name.replace(/\s+/g, " ").trim();
        if (!title)
            return;
        setBusy(true);
        setError("");
        const p = await readPlanner(toolId);
        if (!p) {
            setBusy(false);
            setError("Couldn’t read this planner. Try again.");
            return;
        }
        const payload = captureTemplate(p.options, p.items, { lines, people });
        const r = mode === "update" && source ? await updateLibrary(source.id, { name: title, description, payload }) : await saveLibrary("template", title, payload, description);
        setBusy(false);
        if (!r.ok) {
            setError(r.message);
            return;
        }
        setOpen(false);
        setNote(mode === "update" && source ? `Updated “${r.entry.name}”.` : `Saved “${r.entry.name}” to Templates.`);
    };
    if (!open)
        return <Group title="Templates">
    <button type="button" className="pl-row" data-save-template onClick={() => void begin()} disabled={!canEdit}>
      <span className="pl-label">Save as template…<small>{note ?? "Reuse this planner’s layout and modules — and its lines, if you like."}</small></span>
      <span className="pl-chevron" aria-hidden="true"/>
    </button>
  </Group>;
    return <section className="todo-module-group pn-lib-sheet" aria-label="Save as template">
    <h4 className="pl-h">Save as template</h4>
    <div className="pl-group">
      {source && <div className="pl-row pn-lib-seg" role="radiogroup" aria-label="Save">
        <button type="button" role="radio" aria-checked={mode === "update"} onClick={() => { setMode("update"); setName(source.name); setDescription(source.description); }}>Update “{source.name}”</button>
        <button type="button" role="radio" aria-checked={mode === "new"} onClick={() => { setMode("new"); setName(toolName); setDescription(""); }}>Save as new</button>
      </div>}
      <Row label="Name"><input className="pl-in" aria-label="Template name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} {...check.field("name")}/></Row>
      {check.message("name", "pl-error")}
      <Row label="Description"><input className="pl-in" aria-label="Description" maxLength={200} placeholder="Optional" value={description} onChange={(e) => setDescription(e.target.value)}/></Row>
      <Switch label="Include what’s planned" hint={lines ? "Lines come too. Their dates become days from the start, like “Day 3”." : "Only the layout, modules and fields."} on={lines} onChange={setLines}/>
      {lines && <Switch label="Include people’s details" hint="Who’s there, and Person fields. Off keeps them out." on={people} onChange={setPeople}/>}
    </div>
    <p className="pl-footer">Ticks, history and spending are never saved.</p>
    {error && <p className="pn-lib-error" role="alert">{error}</p>}
    <ButtonRow align="end" className="pn-lib-actions">
      <button type="button" className="tf-no" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
      <button type="button" className="tf-go" data-save-template-go disabled={busy} onClick={() => void save()} {...keepKeyboard}><BusyLabel busy={busy} label="Save" busyLabel="Saving…"/></button>
    </ButtonRow>
  </section>;
}
const TITLES: Record<LibraryType, [
    string,
    string
]> = {
    template: ["Templates", "Save one from a planner’s settings: Save as template."],
    block: ["Your blocks", "Save lines from a planner as a block, then Add from… in any planner."],
    field: ["Your fields", "Add a field in a planner’s settings and keep it here for every planner."],
};
function EntryRow({ e }: {
    e: LibraryEntry;
}) {
    const [edit, setEdit] = useState(false), [name, setName] = useState(e.name), [description, setDescription] = useState(e.description);
    const [busy, setBusy] = useState(false), [error, setError] = useState("");
    const check = useFieldErrors({ name: !name.trim() && "Enter a name." });
    if (edit)
        return <div className="pn-lib-edit" data-library-edit={e.id}>
    <input className="pn-lib-in" aria-label="Name" maxLength={e.type === "field" ? 25 : 60} value={name} onChange={(x) => setName(x.target.value)} {...check.field("name")}/>
    {check.message("name")}
    {e.type !== "field" && <input className="pn-lib-in" aria-label="Description" maxLength={200} placeholder="Description" value={description} onChange={(x) => setDescription(x.target.value)}/>}
    {error && <small role="alert">{error}</small>}
    <ButtonRow align="end" className="pn-lib-actions">
      <button type="button" className="tf-no" disabled={busy} onClick={() => { setEdit(false); setName(e.name); setDescription(e.description); check.reset(); }}>Cancel</button>
      <button type="button" className="tf-go" disabled={busy} {...keepKeyboard} onClick={async () => {
                if (check.stop())
                    return;
                setBusy(true);
                const r = await updateLibrary(e.id, { name, ...(e.type !== "field" ? { description } : {}) });
                setBusy(false);
                if (r.ok)
                    setEdit(false);
                else
                    setError(r.message);
            }}>Save</button>
    </ButtonRow>
  </div>;
    return <div className="pl-row pn-lib-row" data-library-row={e.id}>
    <span className="pl-label">{e.name}{e.description && <small>{e.description}</small>}</span>
    
    <RowMenu name={e.name} actions={[{ label: e.type === "field" ? "Rename" : "Edit", icon: MENU_ICON.edit, onSelect: () => { setError(""); setEdit(true); } }]} remove={{ label: `Delete ${e.name}`, description: "It is removed from your library on every device. Apps already made from a template keep their data.",
            onConfirm: async () => {
                setError("");
                if (!(await deleteLibrary(e.id)))
                    setError("Couldn’t delete. Try again.");
                return true;
            } }}/>
    {error && <small role="alert">{error}</small>}
  </div>;
}
export function LibraryManager() {
    const [entries, setEntries] = useState<LibraryEntry[]>([]), [loaded, setLoaded] = useState(false);
    useEffect(() => subscribeLibrary((s) => { setEntries(s.entries); setLoaded(s.loaded); }), []);
    return <>{(["template", "block", "field"] as const).map((type) => {
            const list = entries.filter((e) => e.type === type && (type !== "template" || libraryKind(e) === "planner"));
            return <div key={type} className="pn-lib-manage" data-library={type}>
      <h4 className="pl-tool-subhead">{TITLES[type][0]}</h4>
      <div className="pl-group pl-tool-rows">
        {list.length ? list.map((e) => <EntryRow key={e.id} e={e}/>) : <p className="pn-lib-empty">{loaded ? TITLES[type][1] : "Loading…"}</p>}
      </div>
    </div>;
        })}</>;
}

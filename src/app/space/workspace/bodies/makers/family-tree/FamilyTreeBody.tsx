"use client";
import { useEffect, useMemo, useState } from "react";
import { MakerChoice, MakerField, MakerFrame, MakerSplit, PaperPreview, downloadBlob, printDocument, safeFileName, useMakerDoc, type MakerAction } from "../kit.tsx";
import { isPublicView } from "../../../public/public-mode.ts";
import { Row, useToast, useMobileAppHeader } from "../../others/ui.tsx";
import { connectFamily, familyDate, readFamilyTree, unlinkParent, unlinkPartners, type FamilyTreeDoc, type Person, type Relation } from "./model.ts";
import { layoutFamily } from "./tree-layout.ts";
import { familyDocument, familyPng, familySvg } from "./export.ts";
import { usePlanHistory } from "../seating/stage.tsx";
import TreeView from "./TreeView.tsx";
import { Btn, IconBtn, SK } from "../../studio/Studio.tsx";
import { MakerStage, InspectorGroup as MakerGroup } from "../layout-kit/controls.tsx";
import "./family-tree.css";
const RELATIONS = [{ value: "parent", label: "Parent" }, { value: "partner", label: "Partner" }, { value: "child", label: "Child" }, { value: "sibling", label: "Sibling" }] as const;
function FamilyDateField({ label, value, onChange }: {
    label: string;
    value?: string;
    onChange: (v: string) => void;
}) {
    const [draft, setDraft] = useState(value ?? ""), [invalid, setInvalid] = useState(false);
    useEffect(() => { setDraft(value ?? ""); setInvalid(false); }, [value]);
    return <MakerField label={label} value={draft} maxLength={10} placeholder="YYYY or YYYY-MM-DD" onChange={v => { setDraft(v); setInvalid(false); }} onBlur={() => {
            if (draft && !familyDate(draft))
                setInvalid(true);
            else
                onChange(draft);
        }} hint={invalid ? "Enter a real year or date, such as 1980 or 1980-04-23." : undefined}/>;
}
export default function FamilyTreeBody() {
    const mobileHeader = useMobileAppHeader();
    const maker = useMakerDoc(readFamilyTree), history = usePlanHistory(maker, readFamilyTree), { doc, change: set } = history, { canEdit } = maker, toast = useToast();
    const [selected, select] = useState(""), [view, setView] = useState<"auto" | "tree" | "list">("auto"), [busy, setBusy] = useState(false);
    const [relation, setRelation] = useState<Relation>("parent"), [target, setTarget] = useState(""), [query, setQuery] = useState(""), [childUnion, setChildUnion] = useState("");
    const person = doc.people.find(p => p.id === selected) ?? doc.people[0], selectedId = person?.id ?? "";
    const families = doc.unions.filter(u => u.partners.includes(selectedId));
    const chosenFamily = families.some(u => u.id === childUnion) || childUnion === "new" ? childUnion : families.length === 1 ? families[0].id : "";
    const peopleById = new Map(doc.people.map(p => [p.id, p]));
    const related = (kind: "parents" | "partners" | "children") => [...new Set(doc.unions.flatMap(u => kind === "parents" && u.children.includes(selectedId) ? u.partners : kind === "partners" && u.partners.includes(selectedId) ? u.partners.filter(id => id !== selectedId) : kind === "children" && u.partners.includes(selectedId) ? u.children : []))];
    const parents = related("parents"), partners = related("partners"), children = related("children");
    const matching = doc.people.filter(p => `${p.name} ${p.born || ""} ${p.died || ""}`.toLowerCase().includes(query.toLowerCase()));
    function unlink(next: FamilyTreeDoc | null) {
        if (!next)
            toast.show("This change needs more relationship groups than the tree can hold.");
        else
            set(next);
    }
    const layout = useMemo(() => layoutFamily(doc), [doc]);
    const updatePerson = (patch: Partial<Person>) => set(prev => ({ ...prev, people: prev.people.map(p => p.id === selectedId ? { ...p, ...patch } : p) }));
    const blank = (name = ""): Person => ({ id: crypto.randomUUID().replace(/-/g, "").slice(0, 12), name });
    function addPerson() {
        if (!canEdit || doc.people.length >= 300)
            return;
        const next = blank();
        set(prev => ({ ...prev, people: [...prev.people, next] }));
        select(next.id);
    }
    function addRelative(kind: Relation, existing?: string) {
        if (!canEdit || !person)
            return;
        if (kind === "child" && families.length > 1 && !chosenFamily) {
            toast.show("Choose the child’s family group first.");
            return;
        }
        const nextPerson = existing ? doc.people.find(p => p.id === existing) : blank();
        if (!nextPerson)
            return;
        if (!existing && doc.people.length >= 300) {
            toast.show("This tree has reached 300 people.");
            return;
        }
        const base = existing ? doc : { ...doc, people: [...doc.people, nextPerson] };
        const next = connectFamily(base, person.id, nextPerson.id, kind, crypto.randomUUID(), blank("Unknown parent"), chosenFamily);
        if (!next) {
            toast.show("That relationship already exists, would create an ancestry cycle, or exceeds this family's limits.");
            return;
        }
        const saved = set(next);
        select(nextPerson.id);
        toast.show(saved ? "Relationship added." : "This draft is too large to save. Shorten it to keep your changes.");
    }
    const run = async (work: () => void | Promise<void>) => {
        if (busy)
            return;
        setBusy(true);
        try {
            await work();
        }
        catch (e) {
            toast.show(e instanceof Error ? e.message : "Export could not finish.");
        }
        finally {
            setBusy(false);
        }
    };
    const actions: MakerAction[] = [
        { label: "Export SVG", icon: "download", disabled: maker.loading || busy || !doc.people.length, onClick: () => run(() => downloadBlob(new Blob([familySvg(doc, layout)], { type: "image/svg+xml;charset=utf-8" }), safeFileName(doc.title, "svg"))) },
        { label: "Export PNG", icon: "download", disabled: maker.loading || busy || !doc.people.length, onClick: () => run(async () => downloadBlob(await familyPng(familySvg(doc, layout), layout), safeFileName(doc.title, "png"))) },
        { label: "Print or save PDF", icon: "page", disabled: maker.loading || busy || !doc.people.length, onClick: () => run(() => printDocument(familyDocument(doc))) }
    ];
    const peopleCount = `${doc.people.length} ${doc.people.length === 1 ? "person" : "people"}`;
    const editor = <>
    <p className="mk-note">A public web link shows names, dates and relationships. Share links and exports only with permission.</p>
    <MakerGroup title="Family"><MakerField label="Title" value={doc.title} maxLength={80} onChange={title => set(prev => ({ ...prev, title }))}/>
      {doc.people.length > 0 && <MakerChoice label="Selected person" value={selectedId} options={doc.people.map(p => ({ value: p.id, label: p.name || "Unnamed person" }))} onChange={select}/>}
    </MakerGroup>
    {person && <>
      <MakerGroup title="Person">
        <MakerField label="Name" value={person.name} maxLength={100} onChange={name => updatePerson({ name })}/>
        <FamilyDateField key={`${person.id}-born`} label="Born" value={person.born} onChange={born => updatePerson({ born })}/>
        <FamilyDateField key={`${person.id}-died`} label="Died" value={person.died} onChange={died => updatePerson({ died })}/>
        <MakerChoice label="Gender" value={person.gender ?? "unknown"} options={[{ value: "unknown", label: "Unknown" }, { value: "female", label: "Female" }, { value: "male", label: "Male" }, { value: "other", label: "Other" }]} onChange={gender => updatePerson({ gender })}/>
        <MakerField label="Note" multiline value={person.note ?? ""} maxLength={500} onChange={note => updatePerson({ note })}/>
      </MakerGroup>
      <MakerGroup title="Add a relative">{families.length > 0 && <MakerChoice label="Family for new children" value={chosenFamily} options={[{ value: "", label: "Choose family" }, ...families.map(u => ({ value: u.id, label: u.partners.filter(id => id !== selectedId).map(id => peopleById.get(id)?.name || "Unnamed person").join(" + ") || "One known parent" })), { value: "new", label: "New single-parent group" }]} onChange={setChildUnion}/>}{RELATIONS.map(r => <Row key={r.value} label={`Add ${r.value}`} icon="plus" onClick={() => addRelative(r.value)}/>)}
      </MakerGroup>
      {doc.people.length > 1 && <MakerGroup title="Link an existing person">
        <MakerChoice label="Relationship" value={relation} options={RELATIONS} onChange={setRelation}/>
        <MakerChoice label="Person" value={target} options={[{ value: "", label: "Choose person" }, ...doc.people.filter(p => p.id !== selectedId).map(p => ({ value: p.id, label: p.name || "Unnamed person" }))]} onChange={setTarget}/>
        <Row label="Add relationship" disabled={!target || target === selectedId || !doc.people.some(p => p.id === target)} onClick={() => { addRelative(relation, target); setTarget(""); }}/>
      </MakerGroup>}
      <MakerGroup title="Relationships">{([["Parents", parents], ["Partners", partners], ["Children", children]] as const).map(([kind, ids]) => ids.length > 0 && <div key={kind} className="ft-union"><p>{kind}</p>{ids.map(id => <div key={id} className="ft-relation-row"><button type="button" onClick={() => select(id)}>{peopleById.get(id)?.name || "Unnamed person"}</button><IconBtn icon={SK.trash} label={`Unlink ${peopleById.get(id)?.name || "person"} as ${kind === "Parents" ? "parent" : kind === "Partners" ? "partner" : "child"}`} onClick={() => unlink(kind === "Partners" ? unlinkPartners(doc, selectedId, id, crypto.randomUUID()) : kind === "Parents" ? unlinkParent(doc, id, selectedId, crypto.randomUUID()) : unlinkParent(doc, selectedId, id, crypto.randomUUID()))}/></div>)}</div>)}
        {!parents.length && !partners.length && !children.length && <p className="mk-note">No relationships yet.</p>}
        <Row label="Remove person" danger onClick={() => { set(prev => ({ ...prev, people: prev.people.filter(p => p.id !== selectedId), unions: prev.unions.map(u => ({ ...u, partners: u.partners.filter(id => id !== selectedId), children: u.children.filter(id => id !== selectedId) })) })); select(""); toast.show("Person removed. Undo restores their relationships."); }}/>
      </MakerGroup>
      <p className="mk-note">Unlink keeps both people. Siblings may add an Unknown parent.</p>
    </>}
  </>;
    const preview = <div className="ft-preview" data-mode={view} data-searching={!!query || undefined}>
    <MakerGroup title="View"><MakerField label="Find person" value={query} maxLength={100} onChange={setQuery}/><MakerChoice label="Presentation" value={view} options={[{ value: "auto", label: "Automatic" }, { value: "tree", label: "Diagram" }, { value: "list", label: "List" }]} onChange={setView}/></MakerGroup>
    {!doc.people.length ? <div className="mk-empty">Add a person to begin your family tree.</div> : <>
      <div className="ft-tree-view"><MakerStage><TreeView layout={layout} selected={selectedId} onSelect={select}/></MakerStage></div>
      <div className="ft-list-view"><MakerGroup title={peopleCount}>{matching.map(p => <Row key={p.id} label={p.name || "Unnamed person"} value={p.born ?? ""} check={selectedId === p.id} onClick={() => select(p.id)}/>)}{!matching.length && <p className="mk-note">No matching people.</p>}</MakerGroup></div>
      {person && <MakerGroup title="Selected person"><div className="ft-detail"><strong>{person.name || "Unnamed person"}</strong><p>{[person.born ? `Born ${person.born}` : "", person.died ? `Died ${person.died}` : ""].filter(Boolean).join(" · ")}</p>{person.note && <p>{person.note}</p>}
        {doc.unions.filter(u => u.children.includes(selectedId) || u.partners.includes(selectedId)).map(u => <p key={u.id}>{u.children.includes(selectedId) ? "Parents: " : "Family: "}{u.partners.map(id => doc.people.find(p => p.id === id)?.name || "Unnamed person").join(" + ")}{(() => { const others = u.children.filter(id => id !== selectedId); return others.length ? ` · ${u.children.includes(selectedId) ? "Siblings" : "Children"}: ${others.map(id => doc.people.find(p => p.id === id)?.name || "Unnamed person").join(", ")}` : ""; })()}</p>)}
      </div></MakerGroup>}
      <p className="mk-note">Share exported copies and web links only with permission.</p>
    </>}
  </div>;
    if (isPublicView())
        return <MakerFrame name="Family tree" {...maker} preview={<PaperPreview {...familyDocument(doc)}/>}/>;
    return <MakerFrame name="Family tree" {...maker} editor={editor} preview={preview} actions={actions} toast={toast} mobilePrimary={canEdit && <IconBtn icon={SK.plus} label="Add a person" disabled={doc.people.length >= 300} onClick={addPerson}/>} mobileActions={canEdit ? [{ label: "Undo", icon: "undo", disabled: !history.hasUndo, onClick: history.undo }, { label: "Redo", icon: "redo", disabled: !history.hasRedo, onClick: history.redo }] : []}>
    {!mobileHeader && <div className="stu-toolbar ft-toolbar" data-bar-glass="">{canEdit && <><IconBtn icon={SK.undo} label="Undo" disabled={!history.hasUndo} onClick={history.undo}/><IconBtn icon={SK.redo} label="Redo" disabled={!history.hasRedo} onClick={history.redo}/></>}<span className="stu-meta">{peopleCount}</span>{canEdit && <Btn tone="primary" icon={SK.plus} disabled={doc.people.length >= 300} onClick={addPerson}>Add a person</Btn>}</div>}
    <MakerSplit className="ft-split" editable={canEdit} editor={editor} preview={preview} flush={maker.flush}/>
  </MakerFrame>;
}

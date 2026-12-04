"use client";
import { DocumentPreview as PaperPreview } from "../docs-kit/Preview.tsx";
import { useTypeset } from "../docs-kit/use-typeset.ts";
import { DocumentRows as StudioRows } from "../docs-kit/Rows.tsx";
import { useId, useRef } from "react";
import { Btn, SK } from "../../studio/Studio.tsx";
import { DateField, MakerChoice, MakerField, MakerFrame, MakerGroup, NumberField, downloadBlob, printDocument, safeFileName, useMakerDoc, type MakerAction } from "../kit.tsx";
import { SwitchRow, useToast } from "../../others/ui.tsx";
import { agendaTimes, readAgenda, type AgendaDoc, type AgendaItem } from "./model.ts";
import "./agenda.css";
import { agendaText, agendaDocument } from "./document.ts";
export default function AgendaBody() {
    const maker = useMakerDoc(readAgenda), { doc, set, canEdit } = maker, toast = useToast(), typeset = useTypeset(doc), paper = agendaDocument(typeset), times = agendaTimes(doc), startId = useId();
    const importInput = useRef<HTMLInputElement>(null);
    const patch = (next: Partial<AgendaDoc>) => set(prev => ({ ...prev, ...next }));
    const actions: MakerAction[] = [
        { label: "Export Word", icon: "download", disabled: maker.loading, onClick: async () => { const { exportWord } = await import("../docs-kit/word.ts"); await exportWord(agendaDocument(doc)); } },
        { label: "Print or save PDF", icon: "page", onClick: () => printDocument(agendaDocument(doc)) },
        { label: "Copy as plain text", icon: "copy", onClick: async () => {
                try {
                    await navigator.clipboard.writeText(agendaText(doc));
                    toast.show("Agenda copied.");
                }
                catch {
                    toast.show("Clipboard unavailable in this browser.");
                }
            } },
        ...(canEdit ? [{ label: "Carry forward unfinished items", icon: "download", onClick: () => { const copy = readAgenda({ ...doc, date: "", items: doc.items.filter(item => !item.done) }); downloadBlob(new Blob([JSON.stringify(copy, null, 2)], { type: "application/json" }), safeFileName(`${doc.title} carry forward`, "json")); toast.show("Unfinished items downloaded as a JSON copy."); } }] : [])
    ];
    return <MakerFrame name="Meeting agenda" {...maker} toast={toast} actions={actions} preview={<PaperPreview {...paper}/>} editor={<div className="ag-editor">
    <MakerGroup title="Meeting"><MakerField label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/><DateField label="Date" value={doc.date} onChange={date => patch({ date })}/>
      <div className="mk-field"><label htmlFor={startId}>Start time</label><input id={startId} type="time" value={doc.start} onChange={e => patch({ start: e.target.value })}/></div>
      <MakerChoice label="Paper" value={doc.page} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={page => patch({ page })}/><MakerField label="Place or link" value={doc.place} maxLength={300} onChange={place => patch({ place })}/><MakerField label="Attendees" multiline value={doc.attendees} maxLength={1000} onChange={attendees => patch({ attendees })}/><NumberField label="Planned length in minutes" decimals={0} value={String(doc.planned)} onChange={v => patch({ planned: Number(v) })}/><p className="mk-note">Items: {times.total} {times.total === 1 ? "minute" : "minutes"} · {doc.planned ? `planned: ${doc.planned} minutes` : "No time budget set"} {doc.planned > 0 && (times.total > doc.planned ? `${times.total - doc.planned} ${(times.total - doc.planned) === 1 ? "minute" : "minutes"} over` : `${doc.planned - times.total} ${(doc.planned - times.total) === 1 ? "minute" : "minutes"} remaining`)}</p></MakerGroup>
    <MakerGroup title="Agenda items"><StudioRows<AgendaItem> label="Item" max={50} items={doc.items} itemKey={item => item.id} create={() => ({ id: crypto.randomUUID(), topic: "", owner: "", minutes: 0, goal: "discuss", notes: "", done: false })} onChange={items => patch({ items })} renderItem={(item, i, change) => <>
      <p className="mk-note">Starts {times.starts[i]}</p><MakerField label="Topic" value={item.topic} maxLength={160} onChange={topic => change({ ...item, topic })}/><MakerField label="Owner" value={item.owner} maxLength={100} onChange={owner => change({ ...item, owner })}/><NumberField label="Minutes" decimals={0} value={String(item.minutes)} onChange={v => change({ ...item, minutes: Number(v) })}/><MakerChoice label="Goal" value={item.goal} options={[{ value: "inform", label: "Inform" }, { value: "discuss", label: "Discuss" }, { value: "decide", label: "Decide" }]} onChange={goal => change({ ...item, goal })}/><MakerField label="Notes" multiline value={item.notes} maxLength={500} onChange={notes => change({ ...item, notes })}/><SwitchRow label="Finished" on={item.done} onChange={done => change({ ...item, done })}/>
    </>}/><p className="mk-note">Carry forward exports unfinished items as a local JSON copy.</p></MakerGroup>
    <MakerGroup title="Import carry-forward copy"><p className="mk-note">Importing replaces this agenda.</p><div className="ag-import"><Btn icon={SK.upload} onClick={() => importInput.current?.click()}>Replace this agenda from JSON</Btn></div><input ref={importInput} hidden aria-label="Replace this agenda from JSON" type="file" accept=".json,application/json" onChange={async (event) => {
                const input = event.currentTarget, file = input.files?.[0];
                input.value = "";
                if (!file)
                    return;
                try {
                    if (file.size > 65536)
                        throw new Error();
                    const raw: unknown = JSON.parse(await file.text());
                    if (!raw || typeof raw !== "object" || Array.isArray(raw) || (raw as Record<string, unknown>).v !== 1 || !Array.isArray((raw as Record<string, unknown>).items))
                        throw new Error();
                    const value = raw as Record<string, unknown>;
                    if (typeof value.start !== "string" || typeof value.planned !== "number" || !(value.items as unknown[]).every(item => !!item && typeof item === "object" && typeof (item as Record<string, unknown>).topic === "string" && typeof (item as Record<string, unknown>).minutes === "number"))
                        throw new Error();
                    const before = doc;
                    const saved = set(readAgenda(raw), 0);
                    toast.show(saved ? "Agenda imported." : "This draft is too large to save.", () => { set(before, 0); });
                }
                catch {
                    toast.show("Choose a valid agenda JSON copy under 64 KB.");
                }
            }}/></MakerGroup></div>}/>;
}

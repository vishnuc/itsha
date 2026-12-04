"use client";
import { useEditorDoc } from "../writer/use-editor-doc.ts";
import { keepKeyboard } from "../../../phone-viewport.ts";
import { EditorVersions } from "../writer/EditorVersions.tsx";
import { copyWriting } from "../writer/shared.tsx";
import { StudioRows } from "../writer/StudioRows.tsx";
import { lazy, useMemo, useState } from "react";
import { DateField, MakerChoice, MakerField, MakerFrame, MakerGroup, PaperPreview, formatMoney, printDocument, downloadBlob, safeFileName, type MakerAction } from "../kit.tsx";
import { Row, SwitchRow, useToast } from "../../others/ui.tsx";
import { Btn, SK } from "../../studio/Studio.tsx";
import { readTrip, tripTotals, type PackingItem, type TripDay, type TripDoc } from "./model.ts";
import { tripDocument, tripMarkdown } from "./document.ts";
import { CostField } from "./fields.tsx";
import DayEditor from "./DayEditor.tsx";
import "./trip.css";
const Local_8179099340c6 = lazy(() => import("../../../../../../local/adapters/unit_f5e19a47951b208c.ts"));
const CURRENCIES = ["USD", "EUR", "GBP", "INR", "AUD", "CAD", "JPY", "CNY", "SGD", "AED", "CHF", "NZD", "THB", "KRW", "IDR", "VND", "MYR", "PHP", "BRL", "MXN", "ZAR", "KWD", "BHD"];
export default function TripBody() {
    const toast = useToast(), maker = useEditorDoc(readTrip, toast.show), { doc, set, canEdit } = maker;
    const [local_e7aa2d0c4904, local_1354cc7dc1c2] = useState(false), [printing, setPrinting] = useState(false);
    const document = useMemo(() => tripDocument(doc), [doc]), totals = useMemo(() => tripTotals(doc), [doc]);
    const patch = (next: Partial<TripDoc>) => set(prev => ({ ...prev, ...next }));
    const money = (n: number) => formatMoney(BigInt(n), doc.budget.currency);
    const undoChange = (change: (prev: TripDoc) => TripDoc, message: string) => {
        const before = doc, saved = set(change, 0);
        toast.show(saved ? message : "This draft is too large to save. Shorten it to keep your changes.", maker.undo(before));
        return saved;
    };
    const insertDays = (days: TripDay[]) => {
        if (!canEdit)
            return false;
        if (doc.days.length + days.length > 30) {
            toast.show("A trip can have up to 30 days.");
            return false;
        }
        const candidate = readTrip({ ...doc, days: [...doc.days, ...days] });
        if (JSON.stringify(candidate).length > JSON.stringify(doc).length + maker.left) {
            toast.show("These days would make the trip too large to save. Shorten the trip first.");
            return false;
        }
        return undoChange(prev => ({ ...prev, days: [...prev.days, ...days] }), "Suggested days inserted. Review the details before you go.");
    };
    const itineraryText = tripMarkdown(doc);
    const actions: MakerAction[] = [
        { label: "Copy itinerary", disabled: maker.loading, onClick: async () => { await copyWriting(itineraryText); toast.show("Copied."); } },
        { label: "Export Markdown", disabled: maker.loading, onClick: () => downloadBlob(new Blob([itineraryText], { type: "text/markdown;charset=utf-8" }), safeFileName(doc.title, "md")) },
        { label: "Export trip data", disabled: maker.loading, onClick: () => downloadBlob(new Blob([JSON.stringify(doc, null, 2)], { type: "application/json;charset=utf-8" }), safeFileName(doc.title, "json")) },
        { label: "Print itinerary or save PDF", icon: "page", disabled: maker.loading || printing, onClick: async () => {
                setPrinting(true);
                try {
                    await printDocument(document);
                }
                catch (e) {
                    toast.show(e instanceof Error ? e.message : "Printing could not open.");
                }
                finally {
                    setPrinting(false);
                }
            } }
    ];
    const currencies = [...new Set([doc.budget.currency, ...CURRENCIES])].sort().map(value => ({ value, label: value }));
    const editor = <>
    <MakerGroup title="Trip">
      <MakerField label="Title" value={doc.title} maxLength={80} placeholder="e.g. Autumn in Kyoto" onChange={title => patch({ title })}/>
      <MakerField label="Destination" value={doc.destination} maxLength={500} onChange={destination => patch({ destination })}/>
      <DateField label="Start date" value={doc.start ?? ""} onChange={start => patch({ start })} hint="Days follow this date unless overridden."/>
    </MakerGroup>
    <MakerGroup title="Itinerary">
      <DayEditor doc={doc} onChange={change => { set(change); }} notify={toast.show} onRemoveDay={id => undoChange(prev => ({ ...prev, days: prev.days.filter(d => d.id !== id) }), "Day removed.")} onRemoveItem={(day, id) => undoChange(prev => ({ ...prev, days: prev.days.map(d => d.id === day ? { ...d, items: d.items.filter(i => i.id !== id) } : d) }), "Stop removed.")}/>
      {!doc.days.length && <p className="mk-note">No days yet.</p>}
      <div className="tp-add"><Btn {...keepKeyboard} icon={SK.plus} disabled={doc.days.length >= 30} onClick={() => set(prev => prev.days.length >= 30 ? prev : ({ ...prev, days: [...prev.days, { id: crypto.randomUUID(), items: [] }] }), 0)}>Add day</Btn></div>
    </MakerGroup>
    {null}
    {local_e7aa2d0c4904 && null}
    <MakerGroup title="Budget">
      <MakerChoice label="Currency" value={doc.budget.currency} options={currencies} onChange={currency => set(prev => ({ ...prev, budget: { ...prev.budget, currency } }), 0)}/>
      <CostField label="Planned budget" value={doc.budget.total} currency={doc.budget.currency} onChange={total => set(prev => ({ ...prev, budget: { ...prev.budget, total } }))}/>
      {doc.days.map((day, index) => <div className="mk-summary" key={day.id}><span>Day {index + 1}</span><strong>{money(totals.days[index])}</strong></div>)}
      <div className="mk-summary"><span>Entered costs</span><strong>{money(totals.total)}</strong></div>
      {totals.remaining !== undefined && <div className="mk-summary"><span>{totals.remaining < 0 ? "Over budget" : "Remaining"}</span><strong>{money(Math.abs(totals.remaining))}</strong></div>}
      <p className="mk-note">{totals.unknown ? `${totals.unknown} without costs · ` : ""}Changing currency relabels amounts without converting them.</p>
    </MakerGroup>
    <MakerGroup title="Packing">
      <StudioRows<PackingItem> label="Packing item" items={doc.packing} max={100} itemKey={p => p.id} create={() => ({ id: crypto.randomUUID(), text: "", done: false })} onChange={packing => {
            const before = doc;
            patch({ packing });
            if (packing.length < doc.packing.length)
                toast.show("Packing item removed.", maker.undo(before));
        }} renderItem={(p, _i, change) => <>
        <MakerField label="Item" value={p.text} maxLength={160} onChange={text => change({ ...p, text })}/>
        <SwitchRow label="Packed" on={p.done} onChange={done => change({ ...p, done })}/>
      </>}/>
      <div className="mk-summary"><span>Packed</span><span>{doc.packing.filter(p => p.done).length} of {doc.packing.length}</span></div>
      {doc.packing.some(p => p.done) && <Row label="Uncheck all" onClick={() => undoChange(prev => ({ ...prev, packing: prev.packing.map(p => ({ ...p, done: false })) }), "Packing checklist reset.")}/>}
    </MakerGroup>
    <MakerGroup title="Notes"><MakerField label="Trip notes" multiline value={doc.notes ?? ""} maxLength={2000} onChange={notes => patch({ notes })}/></MakerGroup>
    <EditorVersions doc={doc} read={readTrip} set={set} limit={16384} notify={toast.show}/>
    <p className="mk-note">Check times and prices before you go.</p>
  </>;
    return <MakerFrame name="Trip planner" {...maker} editor={editor} preview={<PaperPreview {...document}/>} actions={actions} toast={toast}/>;
}

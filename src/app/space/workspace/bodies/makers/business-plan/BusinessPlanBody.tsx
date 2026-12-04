"use client";
import { useMemo, useRef } from "react";
import { DateField, MakerChoice, MakerField, MakerFrame, MakerGroup, NumberField, PaperPreview, RepeatRows, currencyDigits, formatMoney, useMakerDoc, type MakerAction } from "../kit.tsx";
import { Row, SwitchRow, useToast } from "../../others/ui.tsx";
import { IconBtn, SK } from "../../studio/Studio.tsx";
import { activeSections, CURRENCIES, planMinor, planTotals, readBusinessPlan, SECTIONS, type BusinessPlan, type PlanFigure, type PlanLine, type PlanSection, type SectionId } from "./model.ts";
import { BusinessReview, useBusinessPreview, printBusinessDocument } from "../business-ui.tsx";
import { businessPlanDocument } from "./document.ts";
import "./business-plan.css";
export default function BusinessPlanBody({ wkey }: {
    wkey: string;
}) {
    void wkey;
    const maker = useMakerDoc(readBusinessPlan), { doc, set, canEdit } = maker, toast = useToast();
    const anchors = useRef(new Map<SectionId, HTMLElement>()), sections = activeSections(doc), visible = sections.filter(s => !s.hidden);
    const document = useMemo(() => businessPlanDocument(doc), [doc]), totals = useMemo(() => planTotals(doc), [doc]);
    const previewPaper = useBusinessPreview(document);
    const patch = (next: Partial<BusinessPlan>, wait = 600) => set(prev => ({ ...prev, ...next }), wait);
    const changeSection = (id: SectionId, next: Partial<PlanSection>, wait = 600) => set(prev => ({ ...prev, sections: prev.sections.map(s => s.id === id ? { ...s, ...next } : s) }), wait);
    const undoable = (next: BusinessPlan, message: string) => { const before = doc; const saved = set(next, 0); toast.show(saved ? message : "This draft is too large to save.", () => { set(before, 0); }); };
    const changeList = <K extends "revenues" | "costs" | "startup" | "uses">(key: K, next: BusinessPlan[K]) => {
        if (next.length < doc[key].length)
            undoable({ ...doc, [key]: next }, "Planning line removed.");
        else {
            const tapped = next.length !== doc[key].length || next.some((line, i) => line.id !== doc[key][i].id) || key === "costs" && (next as PlanLine[]).some((line, i) => line.kind !== doc.costs[i].kind);
            patch({ [key]: next }, tapped ? 0 : 600);
        }
    };
    const move = (id: SectionId, delta: number) => {
        const next = [...doc.sections], index = next.findIndex(s => s.id === id), target = sections[sections.findIndex(s => s.id === id) + delta];
        if (!target)
            return;
        const other = next.findIndex(s => s.id === target.id);
        [next[index], next[other]] = [next[other], next[index]];
        patch({ sections: next }, 0);
    };
    const copy = async (s: PlanSection) => {
        const label = SECTIONS.find(d => d.id === s.id)!.label;
        let text = `${label}\n\n${s.text}`;
        if (s.id === "financial") {
            const money = (value: bigint) => formatMoney(value, doc.currency), minor = (value: string) => planMinor(value, currencyDigits(doc.currency));
            const lines = [`Planning figures (${doc.currency})`, "Line\tYear 1\tYear 2\tYear 3", ...doc.revenues.map(line => [line.name || "Revenue", ...line.amounts.map(a => money(minor(a)))].join("\t")), ...doc.costs.map(line => [`${line.name || "Cost"} (${line.kind})`, ...line.amounts.map(a => money(minor(a)))].join("\t"))];
            for (const [name, key] of [["Revenue", "revenue"], ["Direct costs", "direct"], ["Gross profit", "gross"], ["Operating costs", "operating"], ["Total costs", "costs"], ["Net profit", "net"]] as const)
                lines.push([name, ...totals.years.map(year => money(year[key]))].join("\t"));
            lines.push(["Net margin", ...totals.years.map(year => year.margin)].join("\t"), "", "Startup costs", ...doc.startup.map(line => `${line.name || "Item"}: ${money(minor(line.amount))}`), `Startup total: ${money(totals.startup)}`, `Funding needed: ${money(totals.funding)}`, "Use of funds", ...doc.uses.map(line => `${line.name || "Item"}: ${money(minor(line.amount))}`), `Allocated uses: ${money(totals.uses)}`, `Funding less allocated uses: ${money(totals.funding - totals.uses)}`);
            text += `\n\n${lines.join("\n")}`;
        }
        try {
            await navigator.clipboard.writeText(text);
            toast.show(`${label} copied.`);
        }
        catch {
            toast.show("Copy is unavailable. Select the section text to copy it.");
        }
    };
    const actions: MakerAction[] = [
        { label: "Print or save PDF", icon: "page", disabled: maker.loading, onClick: async () => {
                try {
                    await printBusinessDocument(document);
                }
                catch (error) {
                    toast.show(error instanceof Error ? error.message : "Printing could not open.");
                }
            } },
        ...sections.map(s => ({ label: `Copy ${SECTIONS.find(d => d.id === s.id)!.label.toLowerCase()}`, icon: "note", onClick: () => copy(s) })),
        ...(canEdit ? [{ label: "Clear", icon: "clear", danger: true, onClick: () => undoable(readBusinessPlan(null), "Business plan cleared.") }] : [])
    ];
    const money = (value: bigint) => formatMoney(value, doc.currency), digits = currencyDigits(doc.currency);
    const lineEditor = (key: "revenues" | "costs", title: string) => <MakerGroup title={title}>
    <RepeatRows<PlanLine> label={key === "revenues" ? "Revenue line" : "Cost line"} max={8} items={doc[key]} itemKey={line => line.id} create={() => ({ id: crypto.randomUUID().slice(0, 24), name: "", amounts: ["0", "0", "0"], kind: "direct" })} onChange={next => changeList(key, next)} renderItem={(line, _index, change) => <>
        <MakerField label="Line name" value={line.name} maxLength={32} onChange={name => change({ ...line, name })}/>
        {key === "costs" && <MakerChoice label="Cost type" value={line.kind} options={[{ value: "direct", label: "Direct cost" }, { value: "operating", label: "Operating cost" }]} onChange={kind => change({ ...line, kind })}/>}
        {([0, 1, 2] as const).map(year => <NumberField key={year} label={`Year ${year + 1}`} value={line.amounts[year]} maxLength={12} decimals={digits} onChange={value => { const amounts: PlanLine["amounts"] = [...line.amounts]; amounts[year] = value; change({ ...line, amounts }); }}/>)}
      </>}/>
  </MakerGroup>;
    const figureEditor = (key: "startup" | "uses", title: string) => <MakerGroup title={title}>
    <RepeatRows<PlanFigure> label={key === "startup" ? "Startup cost" : "Use of funds"} max={8} items={doc[key]} itemKey={f => f.id} create={() => ({ id: crypto.randomUUID().slice(0, 24), name: "", amount: "0" })} onChange={next => changeList(key, next)} renderItem={(f, _index, change) => <>
        <MakerField label="Name" value={f.name} maxLength={32} onChange={name => change({ ...f, name })}/>
        <NumberField label="Amount" value={f.amount} maxLength={12} decimals={digits} onChange={amount => change({ ...f, amount })}/>
      </>}/>
    <div className="mk-summary"><span>Total</span><strong>{money(totals[key])}</strong></div>
  </MakerGroup>;
    const editor = <div className="bp-editor business-editor"><BusinessReview issues={[...(!doc.template ? ["Choose a Lean or Standard plan to begin."] : []), ...(!doc.business.trim() ? ["Add the business name."] : []), ...(doc.template && visible.some(s => !s.text.trim()) ? ["Some included sections are empty. Only written sections appear in the document."] : []), ...(totals.funding < totals.uses ? ["Allocated uses exceed the funding figure."] : [])]}/>
    <MakerGroup title={doc.template ? "Plan" : "Choose a starting point"}>
      <MakerChoice label="Template" value={doc.template} options={[...(!doc.template ? [{ value: "" as const, label: "Choose a template" }] : []), { value: "lean", label: "Lean plan" }, { value: "standard", label: "Standard plan" }]} onChange={template => patch({ template }, 0)}/>
      <p className="mk-note">Switching templates keeps your text.</p>
      <MakerField label="Business name" value={doc.business} maxLength={100} onChange={business => patch({ business })}/>
      <DateField label="Plan date" value={doc.date} onChange={date => patch({ date })}/>
      <MakerChoice label="Page size" value={doc.page} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={page => patch({ page }, 0)}/>
    </MakerGroup>
    <p className="mk-note" role="status">{Math.max(0, maker.left).toLocaleString()} {Math.max(0, maker.left) === 1 ? "character" : "characters"} of document room left.</p>
    {!!doc.template && <>
      <MakerGroup title={`Sections · ${visible.filter(s => s.done).length} of ${visible.length} done`}>
        {sections.map(s => <Row key={s.id} label={SECTIONS.find(d => d.id === s.id)!.label} value={s.hidden ? "Hidden" : s.done ? "Done" : "Draft"} check={s.done && !s.hidden} chevron onClick={() => anchors.current.get(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}/>)}
      </MakerGroup>
      {sections.map((s, index) => {
                const definition = SECTIONS.find(d => d.id === s.id)!;
                return <div key={s.id} ref={el => {
                        if (el)
                            anchors.current.set(s.id, el);
                        else
                            anchors.current.delete(s.id);
                    }} className="bp-section-editor">
          <MakerGroup title={definition.label}>
            <MakerField label={definition.label} multiline value={s.text} maxLength={definition.limit} hint={`${definition.hints} · ${s.text.length} / ${definition.limit}`} onChange={text => changeSection(s.id, { text, done: false })}/>
            <SwitchRow label="Done" on={s.done} onChange={done => changeSection(s.id, { done }, 0)}/>
            <SwitchRow label="Include in document" on={!s.hidden} onChange={shown => changeSection(s.id, { hidden: !shown }, 0)}/>
            <div className="bp-section-tools">
              <IconBtn icon={SK.up} label={`Move ${definition.label.toLowerCase()} up`} disabled={index === 0} onClick={() => move(s.id, -1)}/>
              <IconBtn icon={SK.down} label={`Move ${definition.label.toLowerCase()} down`} disabled={index === sections.length - 1} onClick={() => move(s.id, 1)}/>
              <button type="button" className="mk-secondary" onClick={() => { void copy(s); }}>Copy section</button>
            </div>
          </MakerGroup>
        </div>;
            })}
      <MakerGroup title="Financial planning">
        <MakerChoice label="Currency" value={doc.currency} options={CURRENCIES.map(value => ({ value, label: value }))} onChange={currency => patch({ currency }, 0)}/>
        <p className="mk-note">Changing currency relabels amounts; it does not convert them.</p>
        {doc.template === "lean" && <p className="mk-note">Financial figures print after the one-page Lean summary.</p>}
      </MakerGroup>
      {lineEditor("revenues", "Revenue lines")}{lineEditor("costs", "Cost lines")}
      <MakerGroup title="Three-year overview">
        <div className="bp-table-scroll" role="region" aria-label="Three-year financial overview" tabIndex={0}><table className="bp-totals"><thead><tr><th scope="col">Line</th>{[1, 2, 3].map(y => <th scope="col" key={y}>Year {y}</th>)}</tr></thead><tbody>
          {[...doc.revenues, ...doc.costs].map(line => <tr key={line.id}><th scope="row">{line.name || "Unnamed line"}</th>{line.amounts.map((a, i) => <td key={i}>{money(planMinor(a, digits))}</td>)}</tr>)}
          {([["Revenue", "revenue"], ["Direct costs", "direct"], ["Gross profit", "gross"], ["Operating costs", "operating"], ["Total costs", "costs"], ["Net profit", "net"]] as const).map(([label, key]) => <tr key={key}><th scope="row">{label}</th>{totals.years.map((y, i) => <td key={i}>{money(y[key])}</td>)}</tr>)}
          <tr><th scope="row">Net margin</th>{totals.years.map((y, i) => <td key={i}>{y.margin}</td>)}</tr>
        </tbody></table></div>
      </MakerGroup>
      {figureEditor("startup", "Startup costs")}
      <MakerGroup title="Funding needed"><NumberField label="Planning figure" value={doc.funding} maxLength={12} decimals={digits} onChange={funding => patch({ funding })}/></MakerGroup>
      {figureEditor("uses", "Use of funds")}
      <div className="mk-summary"><span>Funding less allocated uses</span><strong>{money(totals.funding - totals.uses)}</strong></div>
    </>}
  </div>;
    return <MakerFrame name="Business plan" {...maker} editor={editor} preview={<PaperPreview {...previewPaper}/>} actions={actions} toast={toast}/>;
}

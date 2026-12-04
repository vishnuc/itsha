"use client";
import { useMemo, useState } from "react";
import { DateField, MakerChoice, MakerField, MakerFrame, MakerGroup, NumberField, PaperPreview, downloadBlob, safeFileName, useMakerDoc, type MakerAction } from "../kit.tsx";
import { Row, SwitchRow, useToast } from "../../others/ui.tsx";
import { IconBtn, SK } from "../../studio/Studio.tsx";
import { addDays, dayReview, decimalHours, emptyDay, emptyWeek, estimate, hours, readTimeCard, totals, validDate, weekStart, type Day, type TimeCard, type Week } from "./model.ts";
import { BusinessReview, useBusinessPreview, printBusinessDocument } from "../business-ui.tsx";
import { timeCardDocument, timeCardCsv } from "./document.ts";
import "./timecard.css";
function TimeField({ label, value, onChange }: {
    label: string;
    value: string;
    onChange: (value: string) => void;
}) { return <div className="mk-field"><label>{label}<input aria-label={label} type="time" value={value} onChange={e => onChange(e.target.value)} onKeyDown={e => e.stopPropagation()} onKeyUp={e => e.stopPropagation()}/></label></div>; }
export default function TimeCardBody({ wkey }: {
    wkey: string;
}) {
    void wkey;
    const maker = useMakerDoc(readTimeCard), { doc, set, canEdit } = maker, toast = useToast();
    const [copySchedule, setCopySchedule] = useState(false);
    const total = useMemo(() => totals(doc), [doc]), paper = useMemo(() => timeCardDocument(doc), [doc]);
    const previewPaper = useBusinessPreview(paper);
    const withRoom = (change: (prev: TimeCard) => TimeCard, wait = 600) => set(change, wait);
    const patch = (next: Partial<TimeCard>, wait = 600) => withRoom(prev => ({ ...prev, ...next }), wait);
    const changeDay = (index: number, change: Partial<Day>, wait = 600) => withRoom(prev => ({ ...prev, week: { ...prev.week, days: prev.week.days.map((d, i) => i === index ? { ...d, ...change } : d) } }), wait);
    const undo = (next: TimeCard, message: string) => { const before = doc; const saved = set(next, 0); toast.show(saved ? message : "This draft is too large to save.", () => set(before, 0)); };
    const newWeek = () => {
        let start = weekStart(addDays(doc.week.start, 7), doc.startDay);
        if (start < addDays(doc.week.start, 7))
            start = addDays(start, 7);
        if (!validDate(start)) {
            toast.show("The next week is outside the supported date range.");
            return;
        }
        const existing = doc.history.find(w => w.start === start);
        const nextWeek: Week = existing ?? (copySchedule ? { start, days: doc.week.days.map(d => ({ ...d, pairs: d.pairs.map(p => ({ ...p })), note: "" })) } : emptyWeek(start));
        const history = [...doc.history.filter(w => w.start !== doc.week.start && w.start !== start), doc.week].sort((a, b) => a.start.localeCompare(b.start));
        const next = { ...doc, week: nextWeek, history };
        if (history.length > 26 || JSON.stringify(next).length > 16384) {
            toast.show("Past weeks are full. Export and remove a past week before creating another.");
            return;
        }
        undo(readTimeCard(next), existing ? "Opened the saved week." : "New week created.");
    };
    const download = () => { downloadBlob(new Blob([timeCardCsv(doc)], { type: "text/csv;charset=utf-8" }), safeFileName(doc.title, "csv")); };
    const actions: MakerAction[] = [{ label: "Print or save PDF", icon: "page", disabled: maker.loading, onClick: async () => {
                try {
                    await printBusinessDocument(paper);
                }
                catch (e) {
                    toast.show(e instanceof Error ? e.message : "Printing could not open.");
                }
            } }, { label: "Download CSV", icon: "download", disabled: maker.loading, onClick: download }, ...(canEdit ? [{ label: "New week", icon: "plus", onClick: newWeek }, { label: "Clear week", icon: "clear", danger: true, onClick: () => undo(readTimeCard({ ...doc, week: emptyWeek(doc.week.start) }), "Week cleared.") }] : [])];
    const editor = <div className="business-editor"><BusinessReview issues={[...(!doc.name.trim() ? ["Add the name for this time sheet."] : []), ...(doc.week.days.some(d => dayReview(d, doc.rounding).length) ? ["Review the flagged shifts before sharing or using the estimate."] : [])]}/>
    <MakerGroup title="Details"><MakerField label="Your name" value={doc.name} maxLength={100} onChange={name => patch({ name })}/><MakerField label="Employer or client" value={doc.client} maxLength={100} onChange={client => patch({ client })}/><MakerField label="Project" value={doc.project} maxLength={100} onChange={project => patch({ project })}/><DateField label="Week containing" value={doc.week.start} onChange={date => {
            if (validDate(date)) {
                const start = weekStart(date, doc.startDay);
                if (!validDate(start)) {
                    toast.show("Choose a week within 1900–9998.");
                    return;
                }
                const before = doc.week;
                patch({ week: { ...doc.week, start } }, 0);
                toast.show("Week dates changed.", () => { set(prev => ({ ...prev, week: before }), 0); });
            }
        }}/></MakerGroup>
    <MakerGroup title="Settings"><MakerChoice label="New weeks start" value={doc.startDay} options={[{ value: "monday", label: "Monday" }, { value: "sunday", label: "Sunday" }]} onChange={startDay => patch({ startDay }, 0)}/><p className="mk-note">Changing the start day applies to new weeks. This week keeps its dates.</p><MakerChoice label="Round each time" value={doc.rounding} options={[{ value: "0", label: "None" }, ...(["5", "6", "15"] as const).map(value => ({ value, label: `${value} minutes` }))]} onChange={rounding => patch({ rounding }, 0)}/><NumberField label="Daily overtime after hours" value={doc.daily} decimals={2} onChange={daily => {
            if (/^\d{0,3}(?:\.\d{0,2})?$/.test(daily))
                patch({ daily });
        }} hint="Leave blank to turn off."/><NumberField label="Weekly overtime after hours" value={doc.weekly} decimals={2} onChange={weekly => {
            if (/^\d{0,3}(?:\.\d{0,2})?$/.test(weekly))
                patch({ weekly });
        }} hint="Leave blank to turn off. Hours are counted once when both limits apply."/><NumberField label="Hourly rate (your currency)" value={doc.rate} decimals={2} onChange={rate => {
            if (/^\d{0,7}(?:\.\d{0,2})?$/.test(rate))
                patch({ rate });
        }}/><NumberField label="Overtime multiplier" value={doc.multiplier} decimals={2} onChange={multiplier => {
            if (/^\d{0,2}(?:\.\d{0,2})?$/.test(multiplier))
                patch({ multiplier });
        }}/><MakerChoice label="Page size" value={doc.page} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={page => patch({ page }, 0)}/><SwitchRow label="Copy schedule to new week" on={copySchedule} onChange={setCopySchedule}/></MakerGroup>
    <MakerGroup title="Quick actions"><Row label="Copy Monday to other weekdays" onClick={() => { const startWeekday = new Date(`${doc.week.start}T00:00:00Z`).getUTCDay(), monday = (1 - startWeekday + 7) % 7; const days = doc.week.days.map((d, i) => { const weekday = (i + startWeekday) % 7; return weekday >= 1 && weekday <= 5 && i !== monday ? { ...d, pairs: doc.week.days[monday].pairs.map(p => ({ ...p })), break: doc.week.days[monday].break } : d; }); undo(readTimeCard({ ...doc, week: { ...doc.week, days } }), "Monday copied to weekdays."); }}/><Row label="New week" onClick={newWeek}/></MakerGroup>
    {doc.week.days.map((day, i) => <MakerGroup key={i} title={`${new Date(`${addDays(doc.week.start, i)}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "long", timeZone: "UTC" })} · ${addDays(doc.week.start, i)}`}>
      {day.pairs.map((pair, j) => <div className="tc-pair" key={j}><TimeField label={`In ${j + 1}`} value={pair.in} onChange={value => changeDay(i, { pairs: day.pairs.map((p, n) => n === j ? { ...p, in: value } : p) })}/><TimeField label={`Out ${j + 1}`} value={pair.out} onChange={value => changeDay(i, { pairs: day.pairs.map((p, n) => n === j ? { ...p, out: value } : p) })}/>{day.pairs.length > 1 && <IconBtn icon={SK.trash} label="Remove pair" onClick={() => undo(readTimeCard({ ...doc, week: { ...doc.week, days: doc.week.days.map((d, n) => n === i ? { ...d, pairs: d.pairs.filter((_, k) => k !== j) } : d) } }), "Shift removed.")}/>}</div>)}
      {day.pairs.length < 3 && <Row label="Add in / out pair" icon="plus" onClick={() => changeDay(i, { pairs: [...day.pairs, { in: "", out: "" }] }, 0)}/>}<BusinessReview issues={dayReview(day, doc.rounding)}/><NumberField label="Unpaid break minutes" maxLength={4} value={day.break} decimals={0} onChange={value => changeDay(i, { break: value })}/><MakerField label="Note" value={day.note} maxLength={100} onChange={note => changeDay(i, { note })}/><div className="mk-summary"><span>Hours · overtime</span><strong>{hours(total.days[i].total)} ({decimalHours(total.days[i].total)}) · {hours(total.days[i].overtime)} ({decimalHours(total.days[i].overtime)})</strong></div><Row label="Clear day" onClick={() => { const days = doc.week.days.map((d, n) => n === i ? emptyDay() : d); undo(readTimeCard({ ...doc, week: { ...doc.week, days } }), "Day cleared."); }}/>
    </MakerGroup>)}
    <MakerGroup title="Week total"><p className="mk-note">Hours use h:mm, followed by decimal hours. Out before In ends the next day. Estimates use your rate and currency; overtime rules are your settings.</p><div className="mk-summary"><span>Hours</span><strong>{hours(total.total)} ({decimalHours(total.total)})</strong></div><div className="mk-summary"><span>Overtime</span><strong>{hours(total.overtime)} ({decimalHours(total.overtime)})</strong></div>{doc.rate && (doc.multiplier || !total.overtime) ? <div className="mk-summary"><span>Estimate before tax</span><strong>{estimate(total.cents)}</strong></div> : doc.rate && total.overtime ? <p className="mk-note">Enter an overtime multiplier to see the estimate.</p> : null}</MakerGroup>
    <MakerGroup title="Past weeks">{doc.history.length ? [...doc.history].reverse().map((week, i) => <div className="tc-history-row" key={`${week.start}-${i}`}><Row label={`Week of ${week.start}`} chevron onClick={() => { const history = doc.history.filter(w => w !== week); history.push(doc.week); undo(readTimeCard({ ...doc, week, history }), `Opened week of ${week.start}.`); }}/><IconBtn icon={SK.trash} label={`Remove saved week of ${week.start}`} onClick={() => undo(readTimeCard({ ...doc, history: doc.history.filter(w => w !== week) }), "Past week removed.")}/></div>) : <p className="mk-note">No past weeks yet.</p>}</MakerGroup>
  </div>;
    return <MakerFrame name="Time card" {...maker} editor={editor} preview={<PaperPreview {...previewPaper}/>} actions={actions} toast={toast}/>;
}

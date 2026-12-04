"use client";
import { DocumentRows as RepeatRows } from "../docs-kit/Rows.tsx";
import { useTypeset } from "../docs-kit/use-typeset.ts";
import { useMemo, useState } from "react";
import { Btn } from "../../studio/Studio.tsx";
import { DateField, MakerChoice, MakerField, MakerFrame, NumberField, printDocument, useMakerDoc } from "../kit.tsx";
import { InspectorGroup as MakerGroup } from "../layout-kit/controls.tsx";
import { useToast } from "../../others/ui.tsx";
import { ChoiceTiles, PHOTO_NOTE, PhotoField, SheetPreview } from "../layout-kit/controls.tsx";
import { sheetDocument, type Photos } from "../layout-kit/art.ts";
import { MONTHS, calendarMonths, readPrintCalendar, type CalendarHoliday, type PrintCalendarDoc } from "./model.ts";
import { calendarSheets } from "./document.ts";
import "./print-calendar.css";
export default function PrintCalendarBody() {
    const maker = useMakerDoc(readPrintCalendar), { doc, set } = maker, toast = useToast();
    const [photos, setPhotos] = useState<Photos>({}), [busy, setBusy] = useState(false), [selected, setSelected] = useState(""), [yearDraft, setYearDraft] = useState<string | null>(null), [yearError, setYearError] = useState(false);
    const typeset = useTypeset(doc);
    const sheets = useMemo(() => calendarSheets(typeset, photos), [typeset, photos]), months = calendarMonths(doc);
    const active = months.find(m => m.key === selected) ?? months[0], note = doc.notes.find(n => n.month === active.key)?.text ?? "";
    const patch = (next: Partial<PrintCalendarDoc>, wait = 600) => set(prev => ({ ...prev, ...next }), wait);
    function changeNote(value: string) {
        if (value && doc.notes.length >= 12 && !doc.notes.some(n => n.month === active.key)) {
            toast.show("Twelve month notes are already saved. Clear an earlier month note before adding another.");
            return;
        }
        set(prev => ({ ...prev, notes: [...prev.notes.filter(n => n.month !== active.key), ...(value ? [{ month: active.key, text: value }] : [])] }));
    }
    async function print() {
        if (busy || maker.loading)
            return;
        if (yearError || yearDraft !== null) {
            toast.show("Finish entering a valid start year before printing.");
            return;
        }
        setBusy(true);
        maker.flush();
        try {
            await printDocument(sheetDocument(doc.title, calendarSheets(doc, photos)));
        }
        catch (error) {
            toast.show(error instanceof Error ? error.message : "Printing could not open.");
        }
        finally {
            setBusy(false);
        }
    }
    const editor = <>
    <MakerGroup title="Calendar">
      <MakerField label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/>
      <ChoiceTiles label="Calendar" value={doc.mode} options={[{ value: "month", label: "One month" }, { value: "year", label: "Twelve months" }]} onChange={mode => patch({ mode }, 0)}/>
      <MakerChoice label="Start month" value={String(doc.startMonth)} options={MONTHS.map((label, i) => ({ value: String(i + 1), label }))} onChange={value => patch({ startMonth: Number(value) }, 0)}/>
      <NumberField label="Start year" value={yearDraft ?? String(doc.startYear)} maxLength={4} decimals={0} hint={yearError ? "Enter a year from 1900 to 2199." : undefined} onChange={value => {
            setYearError(false);
            if (/^\d{4}$/.test(value) && Number(value) >= 1900 && Number(value) <= 2199) {
                patch({ startYear: Number(value) }, 0);
                setYearDraft(null);
            }
            else
                setYearDraft(value);
        }} onBlur={() => {
            if (yearDraft === null)
                return;
            const value = Number(yearDraft);
            if (!/^\d{4}$/.test(yearDraft) || value < 1900 || value > 2199)
                setYearError(true);
            else {
                patch({ startYear: value }, 0);
                setYearDraft(null);
            }
        }}/>
      <MakerChoice label="Week starts" value={doc.weekStart} options={[{ value: "mon", label: "Monday" }, { value: "sun", label: "Sunday" }]} onChange={weekStart => patch({ weekStart }, 0)}/>
      <MakerChoice label="Paper size" value={doc.size} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "Letter" }]} onChange={size => patch({ size }, 0)}/>
      <MakerChoice label="Orientation" value={doc.orientation} options={[{ value: "portrait", label: "Portrait" }, { value: "landscape", label: "Landscape" }]} onChange={orientation => patch({ orientation }, 0)}/>
      <MakerChoice label="Notes lines" value={String(doc.notesLines)} options={Array.from({ length: 7 }, (_, i) => ({ value: String(i), label: i ? String(i) : "None" }))} onChange={value => patch({ notesLines: Number(value) }, 0)}/>
      <p className="pc-month-note">{months.length === 12 ? `Twelve monthly sheets from ${months[0].label} through ${months[11].label}.` : `One sheet for ${active.label}.`} </p>
    </MakerGroup>
    <MakerGroup title="Holidays and occasions">
      <p className="mk-note">{doc.holidays.filter(h => h.date && !months.some(m => h.date.startsWith(m.key))).length ? `${doc.holidays.filter(h => h.date && !months.some(m => h.date.startsWith(m.key))).length} occasions fall outside these months; their dates are kept.` : "Add your own dates; holidays are not filled automatically."}</p>
      <RepeatRows<CalendarHoliday> label="Occasion" items={doc.holidays} max={96} itemKey={h => h.id} create={() => ({ id: crypto.randomUUID(), date: `${active.key}-01`, label: "" })} onChange={holidays => patch({ holidays })} renderItem={(holiday, _index, change) => <>
        <DateField label="Date" value={holiday.date} onChange={date => change({ ...holiday, date })}/>
        <MakerField label="Label" value={holiday.label} maxLength={60} onChange={label => change({ ...holiday, label })}/>
      </>}/>
    </MakerGroup>
    <MakerGroup title="Month details">
      <MakerChoice label="Month to edit" value={active.key} options={months.map(m => ({ value: m.key, label: m.label }))} onChange={setSelected}/>
      <MakerField label="Month note" multiline value={note} maxLength={300} onChange={changeNote}/>
      <PhotoField key={active.key} label={`${active.label} photo`} value={photos[active.key] ?? ""} onChange={value => setPhotos(prev => ({ ...Object.fromEntries(Object.entries(prev).filter(([key]) => months.some(m => m.key === key))), [active.key]: value }))} report={toast.show}/>
      <p className="mk-note">{PHOTO_NOTE}</p>
    </MakerGroup>
    <p className="mk-note">Print {months.length === 1 ? "this month" : "all twelve months"} at actual size.</p>
    <Btn tone="primary" wide disabled={busy || maker.loading || yearError || yearDraft !== null} onClick={() => { void print(); }}>Print {months.length === 12 ? "all months" : "month"} or save PDF</Btn>
  </>;
    return <MakerFrame name="Printable calendar" {...maker} toast={toast} editor={editor} preview={<>{busy && <p className="lk-status" role="status">Preparing all months…</p>}<SheetPreview sheets={sheets}/>{sheets.some(s => s.smallText) && <p className="mk-note" role="status">Some labels are small. Shorten crowded occasions or remove the photo for more writing room.</p>}<p className="mk-note">{PHOTO_NOTE}</p></>} actions={[{ label: "Print all months or save PDF", icon: "page", disabled: busy || maker.loading || yearError || yearDraft !== null, onClick: print }]}/>;
}

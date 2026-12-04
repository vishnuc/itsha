"use client";
import { EditorNotice } from "../../EditorNotice.tsx";
import { DocumentRows as RepeatRows } from "../docs-kit/Rows.tsx";
import { useTypeset } from "../docs-kit/use-typeset.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import { keepKeyboard } from "../../../phone-viewport.ts";
import { MakerField, MakerFrame, MakerSplit, downloadBlob, printDocument, safeFileName, useMakerDoc, type MakerAction } from "../kit.tsx";
import { Btn, ColorRow, IconBtn, SK } from "../../studio/Studio.tsx";
import { MakerStage, InspectorGroup as MakerGroup } from "../layout-kit/controls.tsx";
import { useToast, useMobileAppHeader } from "../../others/ui.tsx";
import { svgPng } from "../chart/exports.ts";
import { readTimeline, sortedEvents, timelineDate, timelineStamp, type TimelineDoc, type TimelineEvent } from "./model.ts";
import { timelineDocument, timelineTextDocument, timelinePages, timelineSvg } from "./render.ts";
import { writtenDate } from "../format.ts";
import "./timeline.css";
function PartialDateField({ label, value, start, end, onChange }: {
    label: string;
    value: string;
    start?: string;
    end?: string;
    onChange: (date: string) => void;
}) {
    const [draft, setDraft] = useState(value), [error, setError] = useState("");
    useEffect(() => { setDraft(value); setError(""); }, [value]);
    return <MakerField label={label} value={draft} maxLength={10} placeholder="YYYY-MM-DD" hint={error || "Year, year and month, or full date."} onChange={v => {
            setDraft(v);
            setError("");
            const next = v.trim();
            if (!next && end) {
                setError("Clear the end date before removing the start.");
                return;
            }
            if ((!next || timelineDate(next)) && (!next || start === undefined || start && timelineStamp(next) >= timelineStamp(start)) && (!next || !end || timelineStamp(next) <= timelineStamp(end)))
                onChange(next);
        }} onBlur={() => {
            const date = draft.trim();
            if (!date) {
                if (end)
                    setError("Clear the end date before removing the start.");
                else
                    onChange("");
                return;
            }
            if (!timelineDate(date)) {
                setError("Enter a valid calendar date, year, or year and month.");
                return;
            }
            if (start !== undefined && (!start || timelineStamp(date) < timelineStamp(start))) {
                setError("Add a start date and use an end on or after it.");
                return;
            }
            if (end && timelineStamp(date) > timelineStamp(end)) {
                setError("The start date must be on or before the end. Change the end first.");
                return;
            }
            setDraft(date);
            onChange(date);
        }}/>;
}
function ColourField({ value, onChange }: {
    value: string;
    onChange: (v: string) => void;
}) {
    return <><ColorRow label="Color" value={value || "#276A93"} swatches={["#276A93", "#3D8060", "#B65D35", "#85599B", "#B44969"]} onChange={onChange}/><div className="tlm-color-reset"><button type="button" className="stu-link" disabled={!value} onClick={() => onChange("")}>Use default color</button></div></>;
}
export default function TimelineBody() {
    const mobileHeader = useMobileAppHeader();
    const [added, setAdded] = useState<string>();
    const maker = useMakerDoc(readTimeline), { doc, set } = maker, toast = useToast();
    const typeset = useTypeset(doc);
    const art = useMemo(() => timelineSvg(typeset), [typeset]), ordered = useMemo(() => sortedEvents(doc), [doc]);
    const [busy, setBusy] = useState(false), [progress, setProgress] = useState(""), [fit, setFit] = useState(true);
    const job = useRef<AbortController | null>(null);
    useEffect(() => () => { job.current?.abort(); }, []);
    const patch = (next: Partial<TimelineDoc>) => set(prev => ({ ...prev, ...next }));
    const run = async (work: (signal: AbortSignal) => Promise<void>) => {
        if (job.current)
            return;
        const controller = new AbortController();
        job.current = controller;
        setBusy(true);
        maker.flush();
        try {
            await work(controller.signal);
        }
        catch (e) {
            toast.show(controller.signal.aborted ? "Export stopped." : e instanceof Error ? e.message : "The export could not finish.");
        }
        finally {
            job.current = null;
            setBusy(false);
            setProgress("");
        }
    };
    const check = (signal: AbortSignal) => {
        if (signal.aborted)
            throw new Error("Export stopped.");
    };
    const png = () => run(async (signal) => {
        const art = timelineSvg(doc);
        if (art.width * 2 <= 32760 && art.height * 2 <= 32760 && art.width * art.height * 4 <= 32000000) {
            setProgress("Preparing PNG…");
            const blob = await svgPng(art.svg, art.width, art.height);
            check(signal);
            downloadBlob(blob, safeFileName(doc.title, "png"));
            toast.show("PNG exported at twice the SVG dimensions.");
            return;
        }
        const pages = timelinePages(doc), files: Record<string, Uint8Array> = {};
        for (let i = 0; i < pages.length; i++) {
            check(signal);
            setProgress(`Preparing page ${i + 1} of ${pages.length}…`);
            const page = pages[i], blob = await svgPng(page.svg, page.width, page.height);
            files[safeFileName(`${String(i + 1).padStart(3, "0")} ${doc.title}`, "png")] = new Uint8Array(await blob.arrayBuffer());
        }
        check(signal);
        const { zipSync } = await import("fflate");
        check(signal);
        downloadBlob(new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }), safeFileName(doc.title, "zip"));
        toast.show(`${pages.length} PNG pages exported in a ZIP.`);
    });
    const actions: MakerAction[] = [
        { label: "Export Word event list", icon: "download", disabled: busy || maker.loading, onClick: () => run(async (signal) => { const { exportWord } = await import("../docs-kit/word.ts"); check(signal); await exportWord(timelineTextDocument(doc)); }) },
        { label: "Print event list or save PDF", icon: "page", disabled: busy || maker.loading, onClick: () => printDocument(timelineTextDocument(doc)) },
        { label: "Export SVG", icon: "download", disabled: busy || maker.loading, onClick: () => { downloadBlob(new Blob([timelineSvg(doc).svg], { type: "image/svg+xml;charset=utf-8" }), safeFileName(doc.title, "svg")); } },
        { label: "Export PNG", icon: "download", disabled: busy || maker.loading, onClick: png },
        { label: "Print or save PDF", icon: "page", disabled: busy || maker.loading, onClick: () => run(async (signal) => { check(signal); await printDocument(timelineDocument(doc)); }) }
    ];
    const editor = <div className="tlm-editor">{mobileHeader && <p className="mk-note">{doc.events.length} {doc.events.length === 1 ? "event" : "events"}</p>}
    <MakerGroup title="Timeline">
      <MakerField label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/>
      <div className="tlm-seg-row">
        <span>Orientation</span>
        <div className="tlm-seg" role="radiogroup" aria-label="Orientation">
          {([{ value: "horizontal", label: "Horizontal" }, { value: "vertical", label: "Vertical" }] as const).map(opt => (<button key={opt.value} type="button" role="radio" aria-checked={doc.orientation === opt.value} {...keepKeyboard} onClick={() => patch({ orientation: opt.value })}>{opt.label}</button>))}
        </div>
      </div>
      <div className="tlm-seg-row">
        <span>Spacing</span>
        <div className="tlm-seg" role="radiogroup" aria-label="Scale">
          {([{ value: "proportional", label: "Calendar" }, { value: "even", label: "Even" }] as const).map(opt => (<button key={opt.value} type="button" role="radio" aria-checked={doc.scale === opt.value} {...keepKeyboard} onClick={() => patch({ scale: opt.value })}>{opt.label}</button>))}
        </div>
      </div>
      <p className="mk-note">Events appear in date order; partial dates start on their first day.</p>
    </MakerGroup>
    <MakerGroup title="Events">
      <RepeatRows<TimelineEvent> label="Event" openKey={added} items={doc.events} max={200} itemKey={event => event.id} create={() => ({ id: crypto.randomUUID(), date: "", title: "" })} onChange={events => patch({ events })} renderItem={(event, _index, change) => <>
        <MakerField label="Title" value={event.title} maxLength={120} onChange={title => change({ ...event, title })}/>
        <PartialDateField label="Start" value={event.date} end={event.end} onChange={date => change({ ...event, date })}/>
        <PartialDateField label="End" value={event.end || ""} start={event.date} onChange={end => change({ ...event, end: end || undefined })}/>
        <MakerField label="Note" multiline value={event.note || ""} maxLength={1200} onChange={note => change({ ...event, note })}/>
        <ColourField value={event.color || ""} onChange={color => change({ ...event, color: color || undefined })}/>
      </>}/>
      <p className="mk-note">Undated events remain drafts; leave End blank for a single event.</p>
    </MakerGroup>
    <p className="mk-note">Large PNG exports download as numbered pages in a ZIP.</p>
  </div>;
    const preview = <div className="tlm-preview">
    <div className="stu-toolbar"><IconBtn icon={SK.fit} label="Fit width" pressed={fit} onClick={() => setFit(v => !v)}/><span className="stu-meta">{fit ? "Fit width" : "Actual size"}</span></div>
    {progress && <EditorNotice><div className="tlm-progress" role="status"><span>{progress}</span><Btn onClick={() => job.current?.abort()}>Stop</Btn></div></EditorNotice>}
    <MakerStage><div className="tlm-scroll" data-fit={fit || undefined}><div className="tlm-art" style={fit ? undefined : { width: art.width }} dangerouslySetInnerHTML={{ __html: art.svg }}/></div></MakerStage>
    {doc.events.length > ordered.length && <EditorNotice><p className="mk-note">{doc.events.length - ordered.length} undated {doc.events.length - ordered.length === 1 ? "event is" : "events are"} kept in the editor.</p></EditorNotice>}
    <details className="tlm-fallback" open={ordered.length <= 12}><summary>Event list</summary>{ordered.length ? <ol>{ordered.map(event => <li key={event.id}><span>{writtenDate(event.date, "medium")}{event.end ? ` — ${writtenDate(event.end, "medium")}` : ""}</span><strong>{event.title || "Untitled event"}</strong>{event.note && <p>{event.note}</p>}</li>)}</ol> : <EditorNotice fallback={<p className="mk-note">No events yet.</p>}><p className="mk-note">Add dated events to begin.</p></EditorNotice>}</details>
  </div>;
    const addEvent = () => { const id = crypto.randomUUID(); setAdded(id); patch({ events: [...doc.events, { id, date: "", title: "" }] }); };
    return <MakerFrame name="Timeline" {...maker} editor={editor} preview={preview} actions={actions} toast={toast} mobilePrimary={maker.canEdit && <IconBtn icon={SK.plus} label="Add event" disabled={doc.events.length >= 200} onClick={addEvent}/>}>
    {!mobileHeader && <div className="stu-toolbar" data-bar-glass=""><span className="stu-meta">{doc.events.length} {doc.events.length === 1 ? "event" : "events"}</span>{maker.canEdit && <Btn tone="primary" icon={SK.plus} disabled={doc.events.length >= 200} onClick={addEvent}>Add event</Btn>}</div>}
    <MakerSplit editable={maker.canEdit} editor={editor} preview={preview} flush={maker.flush}/>
  </MakerFrame>;
}

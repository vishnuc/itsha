"use client";
import { DocumentRows as RepeatRows } from "../docs-kit/Rows.tsx";
import { DocumentPreview as PaperPreview } from "../docs-kit/Preview.tsx";
import { useTypeset } from "../docs-kit/use-typeset.ts";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MakerChoice, MakerField, MakerFrame, MakerGroup, NumberField, downloadBlob, printDocument, safeFileName, useMakerDoc, type MakerAction, type MakerDocument } from "../kit.tsx";
import { Icon, SwitchRow, useToast } from "../../others/ui.tsx";
import { IconBtn, SK } from "../../studio/Studio.tsx";
import { ACCENTS, SECTION_NAMES, emptyMonth, emptyPeriod, readResume, resumeChecks, type Bullet, type Certification, type Education, type Experience, type Language, type MonthDate, type Project, type ResumeDoc, type ResumeLink, type ResumePeriod, type ResumeSection, type SkillGroup } from "./model.ts";
import { resumeDocument, resumePlainText } from "./document.ts";
import "./resume.css";
const MONTHS = [{ value: "", label: "Year only" }, ...["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((label, i) => ({ value: String(i + 1).padStart(2, "0"), label }))];
function MonthFields({ label, value, onChange }: {
    label: string;
    value: MonthDate;
    onChange: (value: MonthDate) => void;
}) {
    return <><NumberField label={`${label} year`} value={value.year} decimals={0} maxLength={4} placeholder="YYYY" onChange={year => onChange({ ...value, year })}/><MakerChoice label={`${label} month`} value={value.month} options={MONTHS} onChange={month => onChange({ ...value, month })}/></>;
}
function PeriodFields({ value, onChange }: {
    value: ResumePeriod;
    onChange: (value: ResumePeriod) => void;
}) {
    return <><MonthFields label="Start" value={value.start} onChange={start => onChange({ ...value, start })}/><SwitchRow label="Present" on={value.present} onChange={present => onChange({ ...value, present })}/>{!value.present && <MonthFields label="End" value={value.end} onChange={end => onChange({ ...value, end })}/>}</>;
}
function SectionEditor({ section, index, count, move, remove, children, onChange }: {
    section: ResumeSection;
    index: number;
    count: number;
    move: (delta: number) => void;
    remove: () => void;
    children: ReactNode;
    onChange: (section: ResumeSection) => void;
}) {
    const [open, setOpen] = useState(section.kind === "contact");
    const name = section.heading || SECTION_NAMES[section.kind];
    return <MakerGroup title={name}><div className="rs-section-bar"><button className="rs-disclosure" type="button" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name={open ? "down" : "right"}/><span>{open ? "Close section" : "Edit section"}</span></button><div className="rs-section-actions">
    <IconBtn icon={SK.up} label={`Move ${name} up`} disabled={index === 0} onClick={() => move(-1)}/>
    <IconBtn icon={SK.down} label={`Move ${name} down`} disabled={index === count - 1} onClick={() => move(1)}/>
    {section.kind === "custom" && <IconBtn icon={SK.trash} label={`Remove ${name}`} onClick={remove}/>}
  </div></div><SwitchRow label="Show in resume" on={section.visible} onChange={visible => onChange({ ...section, visible })}/>{open && children}</MakerGroup>;
}
function ResumePreview({ document, onPages }: {
    document: MakerDocument;
    onPages: (pages: number) => void;
}) {
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const frame = root.current?.querySelector("iframe");
        if (!frame)
            return;
        let observer: MutationObserver | undefined;
        const observe = () => {
            observer?.disconnect();
            const body = frame.contentDocument?.body;
            if (!body)
                return;
            const count = () => onPages(body.querySelectorAll(".md-sheet").length);
            observer = new MutationObserver(count);
            observer.observe(body, { childList: true, subtree: true });
            count();
        };
        onPages(0);
        frame.addEventListener("load", observe);
        observe();
        return () => { observer?.disconnect(); frame.removeEventListener("load", observe); };
    }, [document, onPages]);
    return <div ref={root}><PaperPreview {...document}/></div>;
}
export default function ResumeBody({ wkey }: {
    wkey: string;
}) {
    void wkey;
    const maker = useMakerDoc(readResume), { doc, set, canEdit } = maker, toast = useToast();
    const typeset = useTypeset(doc);
    const document = useMemo(() => resumeDocument(typeset), [typeset]), plain = useMemo(() => resumePlainText(doc), [doc]);
    const [pageCount, setPageCount] = useState(0);
    const checks = resumeChecks(doc);
    if (pageCount > 2)
        checks.push(`Your resume is ${pageCount} pages. Consider keeping it to two pages.`);
    const patch = (next: Partial<ResumeDoc>, wait = 600) => set(prev => ({ ...prev, ...next }), wait);
    const contact = (next: Partial<ResumeDoc["contact"]>) => set(prev => ({ ...prev, contact: { ...prev.contact, ...next } }));
    const rows = <T extends {
        id: string;
    }>(before: T[], next: T[], apply: (items: T[], wait: number) => boolean) => {
        const structural = before.length !== next.length || before.some((item, i) => item.id !== next[i]?.id);
        apply(next, structural ? 0 : 600);
    };
    const sectionChange = (section: ResumeSection) => set(prev => ({ ...prev, sections: prev.sections.map(s => s.id === section.id ? section : s) }), 0);
    const bulletFields = (items: Bullet[], change: (items: Bullet[], wait: number) => boolean) => <RepeatRows<Bullet> label="Bullet" items={items} max={8} itemKey={b => b.id} create={() => ({ id: crypto.randomUUID(), text: "" })} onChange={next => rows(items, next, change)} renderItem={(bullet, _i, update) => <MakerField label="Bullet" multiline value={bullet.text} maxLength={400} onChange={text => update({ ...bullet, text })}/>}/>;
    const actions: MakerAction[] = [
        { label: "Export Word", icon: "download", disabled: maker.loading, onClick: async () => { const { exportWord } = await import("../docs-kit/word.ts"); await exportWord(resumeDocument(doc)); } },
        { label: "Print or save PDF", icon: "page", disabled: maker.loading, onClick: async () => {
                try {
                    await printDocument(resumeDocument(doc));
                }
                catch (e) {
                    toast.show(e instanceof Error ? e.message : "Printing could not open.");
                }
            } },
        { label: "Copy as plain text", icon: "text", disabled: maker.loading, onClick: async () => {
                try {
                    await navigator.clipboard.writeText(plain);
                    toast.show("Resume copied.");
                }
                catch {
                    toast.show("Copy is unavailable. Download the text file instead.");
                }
            } },
        { label: "Download as text", icon: "download", disabled: maker.loading, onClick: () => downloadBlob(new Blob([plain], { type: "text/plain;charset=utf-8" }), safeFileName(doc.title, "txt")) },
        ...(canEdit ? [{ label: "Clear", icon: "clear", danger: true, onClick: () => { const before = doc; set(readResume(null), 0); toast.show("Resume cleared.", () => { set(before, 0); }); } }] : [])
    ];
    const content = (section: ResumeSection): ReactNode => {
        switch (section.kind) {
            case "contact": return <>
        <MakerField label="Full name" value={doc.contact.name} maxLength={100} onChange={name => contact({ name })}/>
        <MakerField label="Headline" value={doc.contact.headline} maxLength={120} onChange={headline => contact({ headline })}/>
        <MakerField label="Email" type="email" value={doc.contact.email} maxLength={160} onChange={email => contact({ email })}/>
        <MakerField label="Phone" type="tel" value={doc.contact.phone} maxLength={50} onChange={phone => contact({ phone })}/>
        <MakerField label="City and country" value={doc.contact.location} maxLength={120} onChange={location => contact({ location })}/>
        <RepeatRows<ResumeLink> label="Link" items={doc.contact.links} max={4} itemKey={l => l.id} create={() => ({ id: crypto.randomUUID(), label: "", url: "" })} onChange={next => rows(doc.contact.links, next, (links, wait) => set(prev => ({ ...prev, contact: { ...prev.contact, links } }), wait))} renderItem={(l, _i, change) => <><MakerField label="Label" value={l.label} maxLength={40} placeholder="e.g. Portfolio" onChange={label => change({ ...l, label })}/><MakerField label="Link" type="url" value={l.url} maxLength={240} placeholder="https://" onChange={url => change({ ...l, url })}/></>}/>
      </>;
            case "summary": return <MakerField label="Summary" multiline value={doc.summary} maxLength={1000} onChange={summary => patch({ summary })}/>;
            case "experience": return <RepeatRows<Experience> label="Experience" items={doc.experience} max={12} itemKey={e => e.id} create={() => ({ id: crypto.randomUUID(), role: "", organisation: "", location: "", ...emptyPeriod(), bullets: [] })} onChange={next => rows(doc.experience, next, (experience, wait) => patch({ experience }, wait))} renderItem={(e, _i, change) => <>
        <MakerField label="Role" value={e.role} maxLength={100} onChange={role => change({ ...e, role })}/><MakerField label="Organization" value={e.organisation} maxLength={120} onChange={organisation => change({ ...e, organisation })}/><MakerField label="Location" value={e.location} maxLength={100} onChange={location => change({ ...e, location })}/><PeriodFields value={e} onChange={period => change({ ...e, ...period })}/>
        {bulletFields(e.bullets, (bullets, wait) => set(prev => ({ ...prev, experience: prev.experience.map(item => item.id === e.id ? { ...item, bullets } : item) }), wait))}
      </>}/>;
            case "education": return <RepeatRows<Education> label="Education" items={doc.education} max={8} itemKey={e => e.id} create={() => ({ id: crypto.randomUUID(), school: "", qualification: "", field: "", grade: "", details: "", ...emptyPeriod() })} onChange={next => rows(doc.education, next, (education, wait) => patch({ education }, wait))} renderItem={(e, _i, change) => <>
        <MakerField label="School" value={e.school} maxLength={140} onChange={school => change({ ...e, school })}/><MakerField label="Qualification" value={e.qualification} maxLength={120} onChange={qualification => change({ ...e, qualification })}/><MakerField label="Field" value={e.field} maxLength={120} onChange={field => change({ ...e, field })}/><PeriodFields value={e} onChange={period => change({ ...e, ...period })}/><MakerField label="Grade" value={e.grade} maxLength={60} onChange={grade => change({ ...e, grade })}/><MakerField label="Details" multiline value={e.details} maxLength={500} onChange={details => change({ ...e, details })}/>
      </>}/>;
            case "skills": return <RepeatRows<SkillGroup> label="Skill group" items={doc.skills} max={12} itemKey={s => s.id} create={() => ({ id: crypto.randomUUID(), name: "", skills: "" })} onChange={next => rows(doc.skills, next, (skills, wait) => patch({ skills }, wait))} renderItem={(s, _i, change) => <><MakerField label="Group" value={s.name} maxLength={70} placeholder="e.g. Technical skills" onChange={name => change({ ...s, name })}/><MakerField label="Skills" multiline value={s.skills} maxLength={400} hint="Separate skills with commas." onChange={skills => change({ ...s, skills })}/></>}/>;
            case "projects": return <RepeatRows<Project> label="Project" items={doc.projects} max={12} itemKey={p => p.id} create={() => ({ id: crypto.randomUUID(), name: "", link: "", ...emptyPeriod(), bullets: [] })} onChange={next => rows(doc.projects, next, (projects, wait) => patch({ projects }, wait))} renderItem={(p, _i, change) => <><MakerField label="Name" value={p.name} maxLength={120} onChange={name => change({ ...p, name })}/><MakerField label="Link" type="url" value={p.link} maxLength={240} placeholder="https://" onChange={link => change({ ...p, link })}/><PeriodFields value={p} onChange={period => change({ ...p, ...period })}/>{bulletFields(p.bullets, (bullets, wait) => set(prev => ({ ...prev, projects: prev.projects.map(item => item.id === p.id ? { ...item, bullets } : item) }), wait))}</>}/>;
            case "certifications": return <RepeatRows<Certification> label="Certification" items={doc.certifications} max={16} itemKey={c => c.id} create={() => ({ id: crypto.randomUUID(), name: "", issuer: "", date: emptyMonth(), link: "" })} onChange={next => rows(doc.certifications, next, (certifications, wait) => patch({ certifications }, wait))} renderItem={(c, _i, change) => <><MakerField label="Name" value={c.name} maxLength={140} onChange={name => change({ ...c, name })}/><MakerField label="Issuer" value={c.issuer} maxLength={120} onChange={issuer => change({ ...c, issuer })}/><MonthFields label="Issued" value={c.date} onChange={date => change({ ...c, date })}/><MakerField label="Credential link" type="url" value={c.link} maxLength={240} placeholder="https://" onChange={link => change({ ...c, link })}/></>}/>;
            case "languages": return <RepeatRows<Language> label="Language" items={doc.languages} max={12} itemKey={l => l.id} create={() => ({ id: crypto.randomUUID(), name: "", level: "" })} onChange={next => rows(doc.languages, next, (languages, wait) => patch({ languages }, wait))} renderItem={(l, _i, change) => <><MakerField label="Language" value={l.name} maxLength={60} onChange={name => change({ ...l, name })}/><MakerField label="Level" value={l.level} maxLength={70} placeholder="e.g. Native or B2" onChange={level => change({ ...l, level })}/></>}/>;
            case "custom": return <><MakerField label="Heading" value={section.heading} maxLength={70} onChange={heading => set(prev => ({ ...prev, sections: prev.sections.map(s => s.id === section.id ? { ...s, heading } : s) }))}/>{bulletFields(section.bullets, (bullets, wait) => set(prev => ({ ...prev, sections: prev.sections.map(s => s.id === section.id ? { ...s, bullets } : s) }), wait))}</>;
        }
    };
    const editor = <div className="rs-editor"><p className="mk-note">Use your own experience and qualifications. All content is written by you.</p>
    {checks.length > 0 && <aside className="rs-checks" aria-label="Gentle checks"><ul>{checks.map(check => <li key={check}>{check}</li>)}</ul></aside>}
    {doc.sections.map((section, index) => <SectionEditor key={section.id} section={section} index={index} count={doc.sections.length} onChange={sectionChange} move={delta => { const sections = [...doc.sections]; [sections[index], sections[index + delta]] = [sections[index + delta], sections[index]]; patch({ sections }, 0); }} remove={() => { const before = doc.sections; patch({ sections: before.filter(s => s.id !== section.id) }, 0); toast.show("Section removed.", () => { patch({ sections: before }, 0); }); }}>{content(section)}</SectionEditor>)}
    <button type="button" className="mk-secondary rs-add" disabled={doc.sections.filter(s => s.kind === "custom").length >= 3} onClick={() => patch({ sections: [...doc.sections, { id: crypto.randomUUID(), kind: "custom", visible: true, heading: "Custom section", bullets: [] }] }, 0)}><Icon name="plus"/>Add custom section</button>
    <MakerGroup title="Appearance"><MakerChoice label="Template" value={doc.template} options={[{ value: "classic", label: "Classic serif" }, { value: "modern", label: "Modern sans" }, { value: "compact", label: "Compact" }]} onChange={template => patch({ template }, 0)}/><MakerChoice label="Accent" value={doc.accent} options={ACCENTS} onChange={accent => patch({ accent }, 0)}/><MakerChoice label="Font size" value={doc.fontSize} options={[{ value: "small", label: "Small" }, { value: "medium", label: "Medium" }, { value: "large", label: "Large" }]} onChange={fontSize => patch({ fontSize }, 0)}/><MakerChoice label="Page size" value={doc.page} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={page => patch({ page }, 0)}/><MakerChoice label="Dates" value={doc.dateFormat} options={[{ value: "short", label: "Jan 2024" }, { value: "numeric", label: "01/2024" }, { value: "year", label: "2024" }]} onChange={dateFormat => patch({ dateFormat }, 0)}/></MakerGroup>
  </div>;
    return <MakerFrame name="Resume" {...maker} editor={editor} preview={<ResumePreview document={document} onPages={setPageCount}/>} actions={actions} toast={toast}/>;
}

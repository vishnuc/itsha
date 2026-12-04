"use client";
import { DocumentPreview as PaperPreview } from "../docs-kit/Preview.tsx";
import { useTypeset } from "../docs-kit/use-typeset.ts";
import { Row, Rows, useToast } from "../../others/ui.tsx";
import { useMemo, useState } from "react";
import { DateField, MakerChoice, MakerField, MakerFrame, MakerGroup, printDocument, useMakerDoc } from "../kit.tsx";
import { local_35d18ee9cee4 } from "../../../../../../local/adapters/unit_21e543bde93b6865.ts";
import { readResume } from "../resume/model.ts";
import { resumePlainText } from "../resume/document.ts";
import { letterDocument } from "./document.ts";
import { writtenDate } from "../format.ts";
import { COVER_TEMPLATES, readCoverLetter, type CoverLetterDoc, type LetterFields } from "./model.ts";
import { COVER_SAMPLES, type CoverSample } from "./samples.ts";
import { readLetter, type LetterDoc } from "../letter/model.ts";
import "../docs-kit/documents.css";
type Doc = CoverLetterDoc | LetterDoc;
const purposes: LetterDoc["purpose"][] = ["general", "complaint", "request", "thank you", "resignation", "reference request", "apology", "notice to a landlord"];
const templates: Record<LetterDoc["purpose"], string> = {
    general: "", complaint: "I am writing about [describe the issue].\n\nI would appreciate [describe the resolution you are requesting].",
    request: "I am writing to request [describe your request].\n\n[Add relevant details and timing.]", "thank you": "Thank you for [describe what you appreciate].\n\n[Add a personal detail.]",
    resignation: "Please accept this letter as notice of my resignation from [position]. My intended last day is [date].\n\n[Add any further details.]",
    "reference request": "I am writing to ask whether you would be willing to provide a reference for [purpose].\n\n[Add relevant details and timing.]",
    apology: "I am sorry for [describe what happened].\n\n[Explain how you intend to address it.]",
    "notice to a landlord": "I am writing regarding [address and subject of notice].\n\n[Provide the relevant dates and details.]",
};
const fieldDefs: {
    key: keyof LetterFields;
    label: string;
    cap: number;
    multiline?: boolean;
}[] = [
    { key: "senderName", label: "Name", cap: 120 }, { key: "senderEmail", label: "Email", cap: 160 }, { key: "senderPhone", label: "Phone", cap: 60 }, { key: "senderCity", label: "City", cap: 120 },
    { key: "recipientName", label: "Name", cap: 120 }, { key: "recipientCompany", label: "Company", cap: 120 }, { key: "recipientAddress", label: "Address", cap: 500, multiline: true },
    { key: "greeting", label: "Greeting", cap: 120 }, { key: "body", label: "Body paragraphs", cap: 8000, multiline: true }, { key: "closing", label: "Closing", cap: 120 }, { key: "signature", label: "Signature name", cap: 120 }
];
export default function LetterEditor({ cover }: {
    cover: boolean;
}) {
    const maker = useMakerDoc<Doc>(cover ? readCoverLetter : readLetter), { doc, set } = maker, toast = useToast();
    const [resumeBusy, setResumeBusy] = useState(false);
    const [resume, setResume] = useState(""), [job, setJob] = useState(""), [facts, setFacts] = useState(""), [tone, setTone] = useState("professional"), [draft, setDraft] = useState(""), [saved, setSaved] = useState<{
        id: string;
        name: string;
    }[]>([]), [status, setStatus] = useState("");
    const local_32e83e92d45d = local_35d18ee9cee4(), typeset = useTypeset(doc), document = useMemo(() => letterDocument(typeset, "template" in typeset ? typeset.template : typeset.layout), [typeset]);
    const liveDocument = () => letterDocument(doc, "template" in doc ? doc.template : doc.layout);
    const replaceBody = (body: string) => { const before = doc.body; patch({ body }); toast.show("Letter body replaced.", () => { patch({ body: before }); }); };
    const patch = (p: Partial<Doc>) => set(prev => ({ ...prev, ...p } as Doc));
    const applySample = (sample: CoverSample) => { const before = { greeting: doc.greeting, body: doc.body, closing: doc.closing }; patch({ greeting: sample.greeting, body: sample.body, closing: sample.closing }); toast.show(`${sample.label} sample added.`, () => { patch(before); }); };
    const fields = (start: number, end: number) => fieldDefs.slice(start, end).map(f => <MakerField key={f.key} label={f.label} value={doc[f.key] as string} maxLength={f.cap} multiline={f.multiline} onChange={value => patch({ [f.key]: value })}/>);
    async function listResumes() {
        if (resumeBusy)
            return;
        setResumeBusy(true);
        setStatus("Loading saved resumes…");
        try {
            const res = await fetch("/api/v1/tools");
            if (!res.ok)
                throw new Error();
            const data = await res.json() as {
                tools?: {
                    id: string;
                    name: string;
                    kind: string;
                }[];
            };
            const items = (data.tools ?? []).filter(t => t.kind === "resume").map(t => ({ id: t.id, name: t.name }));
            setSaved(items);
            setStatus(items.length ? "Choose a saved resume below." : "No saved resumes found. Paste your resume instead.");
        }
        catch {
            setStatus("Could not load saved resumes. Paste your resume instead.");
        }
        finally {
            setResumeBusy(false);
        }
    }
    async function loadResume(id: string) {
        if (resumeBusy)
            return;
        setResumeBusy(true);
        setStatus("Loading resume…");
        try {
            const res = await fetch(`/api/v1/tools/${encodeURIComponent(id)}/content`);
            if (!res.ok)
                throw new Error();
            const data = await res.json() as {
                value?: {
                    content?: string;
                };
            };
            if (!data.value?.content)
                throw new Error();
            const value = resumePlainText(readResume(JSON.parse(data.value.content)));
            if (!value.trim())
                throw new Error();
            setResume(value.slice(0, 16000));
            setStatus(value.length > 16000 ? "Resume loaded up to 16,000 characters. Review the text before drafting." : "Resume loaded. Review the text before drafting.");
        }
        catch {
            setStatus("Could not read this resume. Paste your resume instead.");
        }
        finally {
            setResumeBusy(false);
        }
    }
    const editor = <>
    <MakerGroup title="Document"><MakerField label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/>
      {"template" in doc ? <MakerChoice label="Template" value={doc.template} options={COVER_TEMPLATES.map(t => ({ value: t.value, label: t.label }))} onChange={template => patch({ template })}/> : <><MakerChoice label="Purpose" value={doc.purpose} options={purposes.map(value => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))} onChange={purpose => patch({ purpose })}/><MakerChoice label="Layout" value={doc.layout} options={[{ value: "formal", label: "Formal" }, { value: "informal", label: "Informal" }]} onChange={layout => patch({ layout })}/></>}
      <MakerChoice label="Accent" value={doc.accent} options={(["navy", "teal", "plum", "slate"] as const).map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} onChange={accent => patch({ accent })}/>
      <MakerChoice label="Font size" value={String(doc.fontSize)} options={[10, 11, 12, 13, 14, 15, 16, 17, 18].map(n => ({ value: String(n), label: `${n} pt` }))} onChange={size => patch({ fontSize: Number(size) })}/>
      <MakerChoice label="Paper" value={doc.page} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={page => patch({ page })}/>
    </MakerGroup>
    {cover && <MakerGroup title="Start from a sample"><p className="mk-note">Replaces the greeting, body and closing. Fill in the [bracketed] details.</p><Rows>{COVER_SAMPLES.map(sample => <Row key={sample.id} label={sample.label} value={sample.hint} chevron onClick={() => applySample(sample)}/>)}</Rows></MakerGroup>}
    <MakerGroup title="Sender">{fields(0, 4)}<DateField label="Date" value={doc.date} onChange={date => patch({ date })}/></MakerGroup>
    <MakerGroup title="Recipient">{fields(4, 7)}</MakerGroup><MakerGroup title="Letter">{(!doc.senderName.trim() || !doc.body.trim() || /\[[^\]]+\]/.test(doc.body)) && <p className="mk-note">{!doc.senderName.trim() ? "Add your name." : !doc.body.trim() ? "Write the letter body." : "Replace bracketed prompts before sending."}</p>}{!("template" in doc) && <><p className="mk-note">The purpose template replaces the body.</p><Row label="Use purpose template" chevron disabled={doc.purpose === "general"} onClick={() => replaceBody(templates[doc.purpose])}/></>}{fields(7, 11)}</MakerGroup>
    {null}
  </>;
    return <MakerFrame name={cover ? "Cover letter" : "Letter"} {...maker} editor={editor} preview={<PaperPreview {...document}/>} toast={toast} actions={[{ label: "Export Word", icon: "download", disabled: maker.loading, onClick: async () => { const { exportWord } = await import("../docs-kit/word.ts"); await exportWord(liveDocument()); } }, { label: "Print or save PDF", icon: "page", disabled: maker.loading, onClick: () => printDocument(liveDocument()) }, { label: "Copy as plain text", icon: "copy", disabled: maker.loading, onClick: async () => { await navigator.clipboard.writeText([doc.senderName, [doc.senderEmail, doc.senderPhone, doc.senderCity].filter(Boolean).join(" · "), writtenDate(doc.date), doc.recipientName, doc.recipientCompany, doc.recipientAddress, doc.greeting, doc.body, doc.closing, doc.signature].filter(Boolean).join("\n\n")); toast.show("Letter copied."); } }]}/>;
}

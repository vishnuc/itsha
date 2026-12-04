"use client";
import { useMemo } from "react";
import { BusinessReview, useBusinessPreview, printBusinessDocument } from "../business-ui.tsx";
import { certificateDocument } from "./document.ts";
import { DateField, MakerChoice, MakerField, MakerFrame, PaperPreview, useMakerDoc, type MakerAction } from "../kit.tsx";
import { Btn } from "../../studio/Studio.tsx";
import { ChoiceTiles, InspectorGroup as MakerGroup } from "../layout-kit/controls.tsx";
import { useToast } from "../../others/ui.tsx";
import { readGiftCertificate, type GiftCertificateDoc } from "./model.ts";
import "./gift-certificate.css";
export default function GiftCertificateBody() {
    const maker = useMakerDoc(readGiftCertificate), { doc, set } = maker, toast = useToast(), paper = useMemo(() => certificateDocument(doc), [doc]);
    const previewPaper = useBusinessPreview(paper);
    const patch = (next: Partial<GiftCertificateDoc>) => set(prev => ({ ...prev, ...next }));
    const actions: MakerAction[] = [{ label: "Print or save PDF", icon: "page", disabled: maker.loading, onClick: async () => {
                try {
                    await printBusinessDocument(paper);
                }
                catch (e) {
                    toast.show(e instanceof Error ? e.message : "Printing could not open.");
                }
            } }];
    const generate = () => {
        try {
            const bytes = new Uint8Array(6);
            crypto.getRandomValues(bytes);
            const before = doc.code;
            set(prev => ({ ...prev, code: Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("").toUpperCase() }), 0);
            toast.show("Certificate code generated.", () => { set(prev => ({ ...prev, code: before }), 0); });
        }
        catch {
            toast.show("Code generation is unavailable in this browser; enter a code instead.");
        }
    };
    return <MakerFrame name="Gift certificate" {...maker} toast={toast} actions={actions} preview={<PaperPreview {...previewPaper}/>} editor={<div className="gc-editor business-editor"><BusinessReview issues={[...(!doc.business.trim() ? ["Add the issuing business name."] : []), ...(!doc.to.trim() ? ["Add the recipient."] : []), ...(!doc.value.trim() ? ["Add the amount or item being given."] : [])]}/><MakerGroup title="Certificate"><ChoiceTiles label="Template" value={doc.template} options={[{ value: "classic", label: "Classic" }, { value: "modern", label: "Modern" }, { value: "playful", label: "Playful" }, { value: "elegant", label: "Elegant" }]} onChange={template => patch({ template })}/><MakerField label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/><MakerField label="To" value={doc.to} maxLength={100} onChange={to => patch({ to })}/><MakerField label="From" value={doc.from} maxLength={100} onChange={from => patch({ from })}/><MakerField label="Amount or item" value={doc.value} maxLength={200} onChange={value => patch({ value })}/><MakerField label="Code" value={doc.code} maxLength={80} onChange={code => patch({ code })}/><div className="gc-action"><Btn onClick={generate}>Generate code</Btn></div><DateField label="Valid until" value={doc.validUntil} onChange={validUntil => patch({ validUntil })}/></MakerGroup>
    <MakerGroup title="Business"><MakerField label="Business name" value={doc.business} maxLength={120} onChange={business => patch({ business })}/><MakerField label="Contact" value={doc.contact} maxLength={200} onChange={contact => patch({ contact })}/><MakerField label="Terms" multiline value={doc.terms} maxLength={1000} onChange={terms => patch({ terms })}/><p className="mk-note">You honor this certificate; codes are for your records.</p></MakerGroup>
    <MakerGroup title="Print"><MakerChoice label="Paper" value={doc.page} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={page => patch({ page })}/><MakerChoice label="Copies" value={doc.count} options={[{ value: "1", label: "One" }, { value: "2", label: "Two" }, { value: "4", label: "Four" }]} onChange={count => patch({ count })}/><p className="mk-note">Each copy uses the same code. Long terms can continue onto another sheet.</p></MakerGroup></div>}/>;
}

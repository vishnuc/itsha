"use client";
import { useEffect, useRef, useState } from "react";
import { isPublicView } from "../../../public/public-mode.ts";
import { MakerField, MakerFrame, downloadBlob, safeFileName, useMakerDoc, type MakerAction } from "../kit.tsx";
import { ChoiceTiles, InspectorGroup as MakerGroup } from "../layout-kit/controls.tsx";
import { Btn, ColorRow, UploadRow } from "../../studio/Studio.tsx";
import { useToast } from "../../others/ui.tsx";
import { BusinessReview, prepareBusinessLogo, printBusinessDocument } from "../business-ui.tsx";
import { cardContrast, cardLogo } from "../business-card/model.ts";
import { readEmailSignature, type EmailSignatureDoc } from "./model.ts";
import { signatureHtml, signaturePlain } from "./document.ts";
import "./email-signature.css";
function ValidatedField({ label, value, validate, onChange, hint, maxLength }: {
    label: string;
    value: string;
    validate: (s: string) => string;
    onChange: (s: string) => void;
    hint: string;
    maxLength: number;
}) {
    const [draft, setDraft] = useState(value), [error, setError] = useState(false);
    useEffect(() => { setDraft(value); }, [value]);
    return <MakerField label={label} value={draft} maxLength={maxLength} hint={error ? "Enter a valid value or clear this field." : hint} onChange={v => { setDraft(v); setError(false); }} onBlur={() => {
            if (!draft && !value)
                return;
            const next = validate(draft);
            if (draft && !next)
                setError(true);
            else
                onChange(next);
        }}/>;
}
export default function EmailSignatureBody({ wkey }: {
    wkey: string;
}) {
    void wkey;
    const maker = useMakerDoc(readEmailSignature), { doc, set, canEdit } = maker, toast = useToast(), logoRequest = useRef(0);
    const patch = (next: Partial<EmailSignatureDoc>) => {
        if (!set(prev => ({ ...prev, ...next })))
            toast.show("This draft is too large to save. Use a smaller logo or shorten the details.");
    };
    const html = signatureHtml(doc), plain = signaturePlain(doc);
    const review = [...(!doc.name.trim() && !doc.company.trim() ? ["Add a name or company before using this signature."] : []), ...(cardContrast(doc.color, "#ffffff") < 4.5 || cardContrast(doc.accent, "#ffffff") < 4.5 ? ["Increase text or link contrast against white email backgrounds."] : [])];
    const copy = async () => {
        try {
            if (!doc.name.trim() && !doc.company.trim())
                throw new Error("Add a name or company before copying.");
            if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
                try {
                    await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([plain], { type: "text/plain" }) })]);
                    toast.show("Signature copied with formatting.");
                    return;
                }
                catch { }
            }
            if (!navigator.clipboard?.writeText)
                throw new Error("Clipboard access is unavailable. Download the HTML instead.");
            await navigator.clipboard.writeText(plain);
            toast.show("Plain text copied. Rich clipboard is unavailable in this browser.");
        }
        catch (e) {
            toast.show(e instanceof Error ? e.message : "Copy failed. Download the HTML instead.");
        }
    };
    const actions: MakerAction[] = [
        { label: "Download plain text", icon: "download", onClick: () => downloadBlob(new Blob([plain], { type: "text/plain;charset=utf-8" }), safeFileName(doc.name || doc.title, "txt")) },
        { label: "Print or save PDF", icon: "page", onClick: async () => {
                try {
                    await printBusinessDocument({ title: doc.title, html, page: { size: "a4", margin: 18 } });
                }
                catch (e) {
                    toast.show(e instanceof Error ? e.message : "Printing could not open.");
                }
            } }, { label: "Copy signature", icon: "copy", onClick: copy }, { label: "Download HTML", icon: "download", onClick: () => downloadBlob(new Blob([`<!doctype html><html><head><meta charset="utf-8"><title>Email signature</title></head><body>${html}</body></html>`], { type: "text/html;charset=utf-8" }), safeFileName(doc.name || doc.title, "html")) }
    ].map(action => ({ ...action, disabled: maker.loading }));
    const fields: [
        keyof Pick<EmailSignatureDoc, "name" | "job" | "company" | "phone" | "email" | "website" | "address" | "local_3e860f41a5ea" | "disclaimer">,
        string,
        number,
        boolean
    ][] = [["name", "Name", 120, false], ["job", "Title", 120, false], ["company", "Company", 120, false], ["phone", "Phone", 80, false], ["email", "Email", 160, false], ["website", "Website", 300, false], ["address", "Address", 400, true], ["local_3e860f41a5ea", "Social links or handles", 800, true], ["disclaimer", "Disclaimer", 1500, true]];
    const editor = <div className="business-editor"><BusinessReview issues={review}/><MakerGroup title="Details">{fields.map(([key, label, maxLength, multiline]) => <MakerField key={key} label={label} value={doc[key]} maxLength={maxLength} multiline={multiline} hint={key === "local_3e860f41a5ea" ? "One handle or complete link per line." : undefined} onChange={value => patch({ [key]: value })}/>)}</MakerGroup><MakerGroup title="Appearance"><ChoiceTiles label="Template" value={doc.template} options={[{ value: "simple", label: "Simple" }, { value: "stacked", label: "Stacked" }, { value: "side-by-side", label: "Side by side" }, { value: "minimal", label: "Minimal" }]} onChange={template => patch({ template })}/><ColorRow label="Text color" value={doc.color} onChange={color => patch({ color })}/><ColorRow label="Link color" value={doc.accent} onChange={accent => patch({ accent })}/><ValidatedField label="Logo URL" value={doc.logo.startsWith("https:") ? doc.logo : ""} validate={cardLogo} maxLength={600} hint="HTTPS only; the image host receives recipient requests." onChange={logo => { logoRequest.current++; patch({ logo }); }}/><UploadRow label="Upload business logo" src={doc.logo} hint="Resized on this device. Some email apps hide embedded images." accept="image/png,image/jpeg,image/webp" onFile={file => {
            const request = ++logoRequest.current;
            void prepareBusinessLogo(file).then(logo => {
                if (request === logoRequest.current)
                    patch({ logo });
            }).catch(e => toast.show(e instanceof Error ? e.message : "The logo could not be read."));
        }} onRemove={() => { logoRequest.current++; const before = doc.logo; patch({ logo: "" }); toast.show("Logo removed.", () => { set(prev => ({ ...prev, logo: before }), 0); }); }}/></MakerGroup></div>;
    const preview = <div className="es-preview"><BusinessReview issues={review}/><div className="es-paper"><div dangerouslySetInnerHTML={{ __html: html }}/></div><Btn tone="primary" onClick={copy}>Copy signature</Btn><MakerGroup title="Add to your email"><div className="es-help"><p><strong>Gmail</strong> · Open email settings and find Signature.</p><p><strong>Outlook</strong> · Open email settings and find Signatures.</p><p><strong>Apple Mail</strong> · Open Mail settings and find Signatures.</p><p>Paste the formatted signature and send yourself a message to check it. Email apps may change fonts, colors or images.</p></div></MakerGroup></div>;
    if (isPublicView())
        return <MakerFrame name="Email signature" {...maker} preview={<div className="es-preview"><div className="es-paper" dangerouslySetInnerHTML={{ __html: html }}/></div>}/>;
    return <MakerFrame name="Email signature" {...maker} editor={canEdit ? editor : undefined} preview={preview} actions={actions} toast={toast}/>;
}

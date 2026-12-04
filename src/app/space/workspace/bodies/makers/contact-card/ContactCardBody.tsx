"use client";
import { useMemo, useRef, useState } from "react";
import { MakerField, MakerFrame, downloadBlob, safeFileName, useMakerDoc, type MakerAction } from "../kit.tsx";
import { ChoiceTiles, InspectorGroup as MakerGroup } from "../layout-kit/controls.tsx";
import { Btn, UploadRow } from "../../studio/Studio.tsx";
import { useToast } from "../../others/ui.tsx";
import { BusinessReview, prepareBusinessLogo, printBusinessDocument } from "../business-ui.tsx";
import { blankCode, svg as qrSvg } from "../qr/model.ts";
import { raster, contactArtwork, contactDocument, contactLines, contactLink, contactVCard } from "./document.ts";
import { readContactCard, type ContactCardDoc } from "./model.ts";
import "./contact-card.css";
export default function ContactCardBody({ wkey }: {
    wkey: string;
}) {
    void wkey;
    const maker = useMakerDoc(readContactCard), { doc, set, canEdit } = maker, toast = useToast();
    const [qr, setQr] = useState({ key: "", svg: "" }), [busy, setBusy] = useState(false), running = useRef(false), logoRequest = useRef(0), qrRef = useRef<HTMLDivElement>(null);
    const card = useMemo(() => contactArtwork(doc), [doc]), payload = useMemo(() => contactVCard(doc), [doc]);
    const patch = (next: Partial<ContactCardDoc>) => {
        if (!set(prev => ({ ...prev, ...next })))
            toast.show("This draft is too large to save. Use a smaller logo or shorten the details.");
    };
    const requireIdentity = () => {
        if (!doc.name.trim() && !doc.company.trim())
            throw new Error("Add a name or company before sharing the card.");
    };
    const createQr = async () => {
        requireIdentity();
        try {
            const { encode } = await import("uqr");
            return qrSvg(blankCode("contact"), encode(payload, { ecc: "M", border: 4 }).data);
        }
        catch {
            throw new Error("The QR code could not be created. Shorten the details or download the full vCard.");
        }
    };
    const run = async (f: () => Promise<void>) => {
        if (running.current)
            return;
        running.current = true;
        setBusy(true);
        try {
            await f();
        }
        catch (e) {
            toast.show(e instanceof Error ? e.message : "The action could not finish.");
        }
        finally {
            running.current = false;
            setBusy(false);
        }
    };
    const actions: MakerAction[] = [
        { label: "Download vCard", icon: "download", onClick: () => {
                try {
                    requireIdentity();
                    downloadBlob(new Blob([payload], { type: "text/vcard;charset=utf-8" }), safeFileName(doc.name || doc.title, "vcf"));
                }
                catch (e) {
                    toast.show((e as Error).message);
                }
            } },
        { label: "Show QR code", icon: "image", preview: true, onClick: () => run(async () => { setQr({ key: payload, svg: await createQr() }); requestAnimationFrame(() => qrRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })); }) },
        { label: "Download QR PNG", icon: "download", onClick: () => run(async () => downloadBlob(await raster(await createQr(), 800, 800, true), safeFileName(doc.name || "contact QR", "png"))) },
        { label: "Download card PNG", icon: "download", onClick: () => run(async () => { requireIdentity(); downloadBlob(await raster(card.svg, 600, card.height), safeFileName(doc.name || "contact card", "png")); }) },
        { label: "Print or save PDF", icon: "page", onClick: () => run(async () => { requireIdentity(); await printBusinessDocument(contactDocument(doc)); }) },
        { label: "Copy details", icon: "copy", onClick: () => run(async () => {
                requireIdentity();
                if (!navigator.clipboard?.writeText)
                    throw new Error("Copy is unavailable in this browser.");
                await navigator.clipboard.writeText([doc.name, doc.job, doc.company, doc.phones, doc.emails, doc.website, doc.address, doc.local_3e860f41a5ea].filter(Boolean).join("\n"));
                toast.show("Details copied.");
            }) }
    ].map(action => ({ ...action, disabled: maker.loading || busy }));
    const fields: [
        keyof Pick<ContactCardDoc, "name" | "job" | "company" | "phones" | "emails" | "website" | "address" | "local_3e860f41a5ea">,
        string,
        number,
        boolean
    ][] = [["name", "Name", 120, false], ["job", "Title", 120, false], ["company", "Company", 120, false], ["phones", "Phones", 400, true], ["emails", "Emails", 400, true], ["website", "Website", 300, false], ["address", "Address", 400, true], ["local_3e860f41a5ea", "Social handles or links", 600, true]];
    const editor = <div className="business-editor"><BusinessReview issues={!doc.name.trim() && !doc.company.trim() ? ["Add a name or company to create a shareable contact."] : []}/><MakerGroup title="Contact">{fields.map(([key, label, maxLength, multiline]) => <MakerField key={key} label={label} value={doc[key]} maxLength={maxLength} multiline={multiline} type={key === "website" ? "url" : "text"} hint={multiline && key !== "address" ? "One per line, up to eight." : undefined} onChange={value => patch({ [key]: value })}/>)}</MakerGroup><MakerGroup title="Appearance"><ChoiceTiles label="Theme" value={doc.theme} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "navy", label: "Navy" }]} onChange={theme => patch({ theme })}/><UploadRow label="Business logo" src={doc.logo} hint="Resized on this device and saved with the card." accept="image/png,image/jpeg,image/webp" onFile={file => {
            if (running.current)
                return;
            const request = ++logoRequest.current;
            void run(async () => {
                const logo = await prepareBusinessLogo(file);
                if (request === logoRequest.current)
                    patch({ logo });
            });
        }} onRemove={() => { logoRequest.current++; const before = doc.logo; patch({ logo: "" }); toast.show("Logo removed.", () => { set(prev => ({ ...prev, logo: before }), 0); }); }}/></MakerGroup></div>;
    const contactGroup = (label: string, value: string, type?: "phone" | "email" | "url") => value ? <section className="cc-contact-group"><h3>{label}</h3>{contactLines(value).map((text, i) => { const href = type ? contactLink(text, type) : ""; return <p key={i}>{href ? <a href={href} target={type === "url" ? "_blank" : undefined} rel="noreferrer">{text}</a> : text}</p>; })}</section> : null;
    const preview = <div className="cc-stage"><article className={`cc-art cc-${doc.theme}`}>{doc.logo && <img className="cc-logo" src={doc.logo} alt="Business logo"/>}<header><h2>{doc.name || doc.company || "Your name"}</h2>{doc.job && <p>{doc.job}</p>}{doc.name && doc.company && <p>{doc.company}</p>}</header>{contactGroup("Phone", doc.phones, "phone")}{contactGroup("Email", doc.emails, "email")}{contactGroup("Website", doc.website, "url")}{contactGroup("Address", doc.address)}{contactGroup("Local_f1b7505afa5c", doc.local_3e860f41a5ea, "url")}</article>{qr.key === payload && qr.svg && <div className="cc-qr" ref={qrRef}><img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr.svg)}`} alt="vCard QR code"/><Btn onClick={() => setQr({ key: "", svg: "" })}>Close QR code</Btn></div>}{busy && <p className="mk-note" role="status">Preparing…</p>}</div>;
    return <MakerFrame name="Digital business card" {...maker} editor={canEdit ? editor : undefined} preview={preview} actions={actions} toast={toast}/>;
}

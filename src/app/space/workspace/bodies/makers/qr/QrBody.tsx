"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { MakerChoice, MakerField, MakerFrame, MakerGroup, downloadBlob, printDocument, safeFileName, useMakerDoc, type MakerAction, type MakerOption } from "../kit.tsx";
import { Icon, Row, SwitchRow, useToast } from "../../others/ui.tsx";
import { ColorRow } from "../../studio/Studio.tsx";
import { isPublicView } from "../../../public/public-mode.ts";
import { BusinessReview } from "../business-ui.tsx";
import { blankCode, contrastWarning, payload, readQr, svg, type Code, type QrDoc, type QrType } from "./model.ts";
import "./qr.css";
const TYPES: MakerOption<QrType>[] = [{ value: "link", label: "Link" }, { value: "text", label: "Text" }, { value: "wifi", label: "Wi-Fi" }, { value: "contact", label: "Contact" }, { value: "email", label: "Email" }, { value: "phone", label: "Phone" }, { value: "sms", label: "SMS" }];
const ICONS: Record<QrType, string> = { link: "link", text: "text", wifi: "speed", contact: "people", email: "page", phone: "note", sms: "note" };
function TypeIcon({ type }: {
    type: QrType;
}) {
    if (type === "phone" || type === "email" || type === "wifi")
        return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={type === "phone" ? "M5 3h4l2 5-2 2c1.2 2.5 2.5 3.8 5 5l2-2 5 2v4c0 1-1 2-2 2C10 20 4 14 3 5c0-1 1-2 2-2Z" : type === "email" ? "M3 5h18v14H3zM3 6l9 7 9-7" : "M3 9a14 14 0 0 1 18 0M6 12a9 9 0 0 1 12 0M9 15a5 5 0 0 1 6 0M12 19h.01"}/></svg>;
    return <Icon name={ICONS[type]}/>;
}
const COLORS = [{ value: "#000000", label: "Black" }, { value: "#ffffff", label: "White" }, { value: "#183153", label: "Navy" }, { value: "#145a4c", label: "Green" }, { value: "#633b71", label: "Plum" }, { value: "#a52727", label: "Red" }, { value: "#f7f1e3", label: "Cream" }];
const uri = (source: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
function ColorField({ label, value, onChange }: {
    label: string;
    value: string;
    onChange: (value: string) => void;
}) {
    const [draft, setDraft] = useState(value), [error, setError] = useState(false);
    useEffect(() => { setDraft(value); }, [value]);
    return <><ColorRow label={label} value={value} swatches={COLORS.map(c => c.value)} names={COLORS.map(c => c.label)} onChange={onChange} hex={false}/><MakerField label={`${label} hex`} value={draft} maxLength={7} onChange={v => { setDraft(v); setError(false); }} onBlur={() => {
            if (/^#[0-9a-f]{6}$/i.test(draft))
                onChange(draft.toLowerCase());
            else {
                setError(true);
                setDraft(value);
            }
        }} hint={error ? "Use a six-digit hex color, such as #000000." : undefined}/></>;
}
import { png, printQr } from "./document.ts";
export default function QrBody({ wkey }: {
    wkey: string;
}) {
    void wkey;
    const maker = useMakerDoc(readQr), { doc, set, canEdit } = maker, toast = useToast(), visitor = isPublicView();
    const [selected, select] = useState(""), [generated, setGenerated] = useState<{
        key: string;
        images: Record<string, string>;
        errors: Record<string, string>;
    }>({ key: "", images: {}, errors: {} });
    const code = doc.codes.find(c => c.id === selected) ?? doc.codes[0], result = payload(code), warning = contrastWarning(code);
    const key = useMemo(() => JSON.stringify(doc.codes), [doc.codes]);
    const images = generated.key === key ? generated.images : {}, errors = generated.key === key ? generated.errors : {};
    const cache = useRef(new Map<string, string>());
    useEffect(() => {
        let active = true;
        const timer = window.setTimeout(() => {
            void (async () => {
                try {
                    const { encode } = await import("uqr"), next: Record<string, string> = {}, issues: Record<string, string> = {};
                    for (const c of doc.codes) {
                        const p = payload(c);
                        if (p.error)
                            continue;
                        const design = visitor ? { ...c, caption: "" } : c;
                        const cacheKey = JSON.stringify([p.text, c.ecc, c.border, c.shape, c.foreground, c.background, design.caption]);
                        try {
                            let source = cache.current.get(cacheKey);
                            if (!source) {
                                source = svg(design, encode(p.text, { ecc: c.ecc, border: Number(c.border), boostEcc: false }).data);
                                cache.current.set(cacheKey, source);
                            }
                            next[c.id] = source;
                        }
                        catch {
                            issues[c.id] = "This content is too long for this correction level. Shorten it or choose a lower level.";
                        }
                    }
                    while (cache.current.size > 64)
                        cache.current.delete(cache.current.keys().next().value!);
                    if (active)
                        setGenerated({ key, images: next, errors: issues });
                }
                catch {
                    if (active)
                        setGenerated({ key, images: {}, errors: Object.fromEntries(doc.codes.map(c => [c.id, "QR generation is unavailable. Reopen this app to retry."])) });
                }
            })();
        }, 180);
        return () => { active = false; window.clearTimeout(timer); };
    }, [key, visitor]);
    const patchDoc = (next: Partial<QrDoc>, wait = 600) => set(prev => ({ ...prev, ...next }), wait);
    const patch = (next: Partial<Code>, wait = 600) => set(prev => ({ ...prev, codes: prev.codes.map(c => c.id === code.id ? { ...c, ...next } : c) }), wait);
    const undo = (next: QrDoc, message: string) => { const before = doc; const saved = set(next, 0); toast.show(saved ? message : "This draft is too large to save.", () => set(before, 0)); };
    const add = () => {
        if (doc.codes.length >= 24)
            return;
        const c = blankCode(crypto.randomUUID());
        if (set(prev => ({ ...prev, codes: [...prev.codes, c] }), 0))
            select(c.id);
        else
            toast.show("This draft is too large to save. Shorten another code first.");
    };
    const remove = () => { const next = doc.codes.filter(c => c.id !== code.id); undo(readQr({ ...doc, codes: next.length ? next : [blankCode(crypto.randomUUID())] }), "Code removed."); select(next[0]?.id ?? ""); };
    const image = images[code.id], problem = result.error || errors[code.id];
    const requireImage = () => {
        if (!image)
            throw new Error(problem || "The code is still being prepared.");
        return image;
    };
    const actions: MakerAction[] = [
        { label: "Print or save PDF", icon: "page", disabled: maker.loading, onClick: async () => {
                try {
                    const codes = doc.codes;
                    const missing = codes.find(c => !images[c.id]);
                    if (missing)
                        throw new Error(`${missing.name || "A code"}: ${payload(missing).error || errors[missing.id] || "still being prepared."}`);
                    await printDocument(printQr(doc, codes, images));
                }
                catch (e) {
                    toast.show(e instanceof Error ? e.message : "Printing could not open.");
                }
            } },
        { label: "Download PNG", icon: "download", disabled: maker.loading, onClick: async () => {
                try {
                    downloadBlob(await png(requireImage(), Number(doc.pngSize), code.background), safeFileName(code.name, "png"));
                }
                catch (e) {
                    toast.show(e instanceof Error ? e.message : "Image export failed.");
                }
            } },
        { label: "Download SVG", icon: "download", disabled: maker.loading, onClick: () => {
                try {
                    downloadBlob(new Blob([requireImage()], { type: "image/svg+xml" }), safeFileName(code.name, "svg"));
                }
                catch (e) {
                    toast.show(e instanceof Error ? e.message : "Image export failed.");
                }
            } },
        { label: "Copy image", icon: "image", disabled: maker.loading, onClick: async () => {
                try {
                    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined")
                        throw new Error("Copy image is not supported here. Download the PNG instead.");
                    await navigator.clipboard.write([new ClipboardItem({ "image/png": png(requireImage(), Number(doc.pngSize), code.background) })]);
                    toast.show("Image copied.");
                }
                catch (e) {
                    toast.show(e instanceof Error ? e.message : "Image could not be copied.");
                }
            } },
        ...(canEdit ? [{ label: "Remove code", icon: "trash", danger: true, onClick: remove }] : [])
    ];
    const field = (label: string, key: "value" | "network" | "password" | "person" | "organisation" | "job" | "phones" | "email" | "website" | "address" | "subject" | "body", maxLength: number, extra: {
        multiline?: boolean;
        hint?: string;
        placeholder?: string;
        type?: "email" | "tel" | "url";
    } = {}) => <MakerField label={label} value={code[key]} maxLength={maxLength} onChange={value => patch({ [key]: value })} {...extra}/>;
    const editor = <div className="business-editor"><BusinessReview issues={[...(warning ? [warning] : []), ...(code.type === "wifi" ? ["The code contains the Wi-Fi password. Anyone who can view this app or scan the code can read it."] : [])]}/>
    <p className="mk-note">Static codes hold their content: nothing is hosted or tracked.</p>
    <MakerGroup title="Code"><MakerField label="Name" value={code.name} maxLength={80} onChange={name => patch({ name })}/><MakerChoice label="Type" value={code.type} options={TYPES} onChange={type => patch({ type }, 0)}/>
      {code.type === "link" && field("Link", "value", 1000, { type: "url", placeholder: "https://" })}{code.type === "text" && field("Text", "value", 1000, { multiline: true })}
      {code.type === "wifi" && <>{field("Network name", "network", 120)}<MakerChoice label="Security" value={code.security} options={[{ value: "WPA", label: "WPA / WPA2 / WPA3" }, { value: "WEP", label: "WEP" }, { value: "none", label: "None" }]} onChange={security => patch({ security }, 0)}/>{code.security !== "none" && field("Password", "password", 120, { hint: "Saved in this app" })}<SwitchRow label="Hidden network" on={code.hidden} onChange={hidden => patch({ hidden }, 0)}/></>}
      {code.type === "contact" && <>{field("Name", "person", 120)}{field("Organization", "organisation", 120)}{field("Title", "job", 120)}{field("Phone numbers", "phones", 200, { multiline: true, hint: "One phone number per line." })}{field("Email", "email", 160, { type: "email" })}{field("Website", "website", 300, { type: "url" })}{field("Address", "address", 300, { multiline: true })}</>}
      {code.type === "email" && <>{field("Email address", "email", 160, { type: "email" })}{field("Subject", "subject", 200)}{field("Body", "body", 800, { multiline: true })}</>}
      {(code.type === "phone" || code.type === "sms") && field("Phone number", "value", 40, { type: "tel" })}{code.type === "sms" && field("Message", "body", 800, { multiline: true })}
      {problem && <p className="mk-note" role="status">{problem}</p>}
    </MakerGroup>
    <MakerGroup title="Design"><ColorField label="Foreground" value={code.foreground} onChange={foreground => patch({ foreground }, 0)}/><ColorField label="Background" value={code.background} onChange={background => patch({ background }, 0)}/><MakerChoice label="Error correction" value={code.ecc} options={[{ value: "L", label: "Low (L)" }, { value: "M", label: "Medium (M)" }, { value: "Q", label: "Quartile (Q)" }, { value: "H", label: "High (H)" }]} onChange={ecc => patch({ ecc }, 0)}/><MakerChoice label="Quiet zone" value={code.border} options={(["0", "1", "2", "3", "4", "5", "6", "7", "8"] as const).map(value => ({ value, label: `${value} modules` }))} onChange={border => patch({ border }, 0)}/><MakerChoice label="Modules" value={code.shape} options={[{ value: "square", label: "Square" }, { value: "rounded", label: "Rounded" }]} onChange={shape => patch({ shape }, 0)}/><MakerField label="Caption" value={code.caption} maxLength={120} onChange={caption => patch({ caption })}/>{warning && <p className="mk-note" role="status">{warning}</p>}</MakerGroup>
    <MakerGroup title="Export"><MakerChoice label="PNG size" value={doc.pngSize} options={(["256", "512", "1024", "2048"] as const).map(value => ({ value, label: `${value} × ${value} px` }))} onChange={pngSize => patchDoc({ pngSize }, 0)}/><MakerChoice label="Print layout" value={doc.printMode} options={[{ value: "one", label: "One code per page" }, { value: "sheet", label: "Sheet of all codes" }]} onChange={printMode => patchDoc({ printMode }, 0)}/><MakerChoice label="Print size" value={doc.printSize} options={(["40", "60", "80", "100"] as const).map(value => ({ value, label: `${value} mm` }))} onChange={printSize => patchDoc({ printSize }, 0)}/><MakerChoice label="Page size" value={doc.page} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={page => patchDoc({ page }, 0)}/></MakerGroup>
  </div>;
    if (visitor)
        return <MakerFrame name="QR code" {...maker}><div className="public-qr-output">
    {doc.codes.map(c => <figure key={c.id} className="qr-preview">
      {images[c.id] ? <img src={uri(images[c.id])} alt={`QR code: ${c.name || c.caption || "Code"}`}/>
                    : <p role="status">{payload(c).error || errors[c.id] || "Preparing code…"}</p>}
      {(c.name || c.caption) && <figcaption>{c.name && <strong>{c.name}</strong>}{c.caption && c.caption !== c.name && <span>{c.caption}</span>}</figcaption>}
    </figure>)}
  </div></MakerFrame>;
    return <MakerFrame name="QR code" {...maker} actions={actions} toast={toast}><div className="qr-layout" data-bar-scroll="full"><div className="qr-list"><MakerGroup title="Saved codes">{doc.codes.map(c => <button type="button" className="qr-list-row" aria-current={c.id === code.id ? "true" : undefined} key={c.id} onClick={() => select(c.id)}><TypeIcon type={c.type}/><span>{c.name || "Untitled code"}</span>{c.id === code.id && <Icon name="check"/>}</button>)}{canEdit && <Row label="Add code" icon="plus" disabled={doc.codes.length >= 24} onClick={add}/>}</MakerGroup>{doc.codes.length >= 24 && <p className="mk-note">A document holds up to 24 codes.</p>}</div><div className="qr-content"><div className="qr-preview">{image ? <img src={uri(image)} alt={`QR code: ${code.name || "Untitled code"}`}/> : <p role="status">{problem || "Preparing code…"}</p>}</div>{canEdit ? editor : <p className="mk-note">{problem || warning || "Static codes hold their content: nothing is hosted or tracked."}</p>}</div></div></MakerFrame>;
}

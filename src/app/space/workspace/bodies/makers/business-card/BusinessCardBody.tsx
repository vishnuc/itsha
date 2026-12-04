"use client";
import { EditorNotice } from "../../EditorNotice.tsx";
import { useEffect, useMemo, useState } from "react";
import { MakerChoice, MakerField, MakerFrame, MakerGroup, downloadBlob, printDocument, safeFileName, useMakerDoc, type MakerAction } from "../kit.tsx";
import { SwitchRow, useToast } from "../../others/ui.tsx";
import { ColorRow } from "../../studio/Studio.tsx";
import { CARD_FIELDS, PALETTE, TEMPLATES, cardContrast, cardDimensions, cardHex, cardLogo, cardQrPayload, readBusinessCard, type CardDoc, type CardField, type CardSide } from "./model.ts";
import { BusinessReview } from "../business-ui.tsx";
import { cardSvg, cardTextScale } from "./svg.ts";
import { canPrintTen, cardPng, cardPrintDocument, exportLogo } from "./exports.ts";
import "./business-card.css";
function LogoField({ value, onChange }: {
    value: string;
    onChange: (value: string) => void;
}) {
    const [draft, setDraft] = useState(value), [error, setError] = useState(false);
    useEffect(() => { setDraft(value); setError(false); }, [value]);
    return <MakerField label="Logo link" type="url" value={draft} maxLength={600} placeholder="https://" hint={error ? "Use a complete HTTPS image link, without a username or password." : "Business logo only. No portraits or uploads. The linked host receives the image request. Exports need a direct image link under 4 MB that allows cross-origin access."} onChange={next => { setDraft(next); setError(false); }} onBlur={() => {
            const next = cardLogo(draft);
            if (draft && !next)
                setError(true);
            else
                onChange(next);
        }}/>;
}
function ColourField({ label, value, onChange }: {
    label: string;
    value: string;
    onChange: (value: string) => void;
}) {
    const [draft, setDraft] = useState(value), [error, setError] = useState(false);
    useEffect(() => { setDraft(value); setError(false); }, [value]);
    return <>
    <ColorRow label={label} value={value} swatches={PALETTE.map(c => c.value)} onChange={onChange} hex={false}/>
    <MakerField label={`${label} hex`} value={draft} maxLength={7} placeholder="#244B73" hint={error ? "Use a three- or six-digit hex color beginning with #." : undefined} onChange={next => { setDraft(next); setError(false); }} onBlur={() => {
            const next = cardHex(draft);
            if (!next)
                setError(true);
            else {
                setDraft(next);
                onChange(next);
            }
        }}/>
  </>;
}
export default function BusinessCardBody({ wkey }: {
    wkey: string;
}) {
    void wkey;
    const maker = useMakerDoc(readBusinessCard), { doc, set, canEdit } = maker, toast = useToast();
    const [side, setSide] = useState<CardSide>("front"), [busy, setBusy] = useState(false);
    const payload = useMemo(() => cardQrPayload(doc), [doc]);
    const [encoded, setEncoded] = useState<{
        payload: string;
        matrix?: boolean[][];
        error?: string;
    }>({ payload: "" });
    useEffect(() => {
        let cancelled = false;
        if (!payload)
            return;
        void (async () => {
            try {
                const { encode } = await import("uqr");
                const matrix = encode(payload, { ecc: "M", border: 0 }).data;
                if (!cancelled)
                    setEncoded({ payload, matrix });
            }
            catch {
                if (!cancelled)
                    setEncoded({ payload, error: "The contact details are too long for this QR code. Shorten them or choose a website QR." });
            }
        })();
        return () => { cancelled = true; };
    }, [payload]);
    const qr = encoded.payload === payload && payload ? encoded.matrix : undefined, qrError = encoded.payload === payload ? encoded.error : undefined;
    const patch = (next: Partial<CardDoc>, wait = 600) => set(prev => ({ ...prev, ...next }), wait);
    const field = (key: CardField, value: string) => set(prev => ({ ...prev, fields: { ...prev.fields, [key]: value } }));
    const visible = (key: CardField, shown: boolean) => set(prev => ({ ...prev, visible: { ...prev.visible, [side]: { ...prev.visible[side], [key]: shown } } }), 0);
    const dimensions = cardDimensions(doc), contrast = cardContrast(doc.background, doc.text);
    const front = useMemo(() => cardSvg(doc, "front"), [doc]);
    const back = useMemo(() => cardSvg(doc, "back", { qr }), [doc, qr]);
    const guided = useMemo(() => cardSvg(doc, side, { guide: true, qr }), [doc, side, qr]);
    const qrStatus = !payload ? "Enter a complete website and enable it on the back to create the website QR." : qrError || (!qr ? "Preparing QR code…" : qr.length > 65 ? "This QR is dense. Shorter contact details will make it easier to scan at card size." : "QR code ready.");
    const runExport = async (sides: readonly CardSide[], action: (matrix?: boolean[][], logo?: string) => Promise<void> | void) => {
        if (busy)
            return;
        setBusy(true);
        maker.flush();
        try {
            if (!doc.fields.name.trim() && !doc.fields.company.trim())
                throw new Error("Add a name or company before exporting the card.");
            if (sides.some(s => cardTextScale(doc, s) < .8))
                throw new Error("Text is too small for a readable card. Shorten details or hide fields on the selected side.");
            let matrix: boolean[][] | undefined;
            if (sides.includes("back") && doc.qr !== "none") {
                if (!payload)
                    throw new Error("For a website QR, enter a complete HTTP or HTTPS website and enable Website on the back.");
                const { encode } = await import("uqr");
                matrix = encode(payload, { ecc: "M", border: 0 }).data;
            }
            const logo = await exportLogo({ ...doc, logos: { front: sides.includes("front") && doc.logos.front, back: sides.includes("back") && doc.logos.back } });
            await action(matrix, logo);
        }
        catch (error) {
            toast.show(error instanceof Error ? error.message : "The export could not finish.");
        }
        finally {
            setBusy(false);
        }
    };
    const actions: MakerAction[] = [
        { label: "Print sheet", icon: "page", disabled: maker.loading || busy, onClick: () => runExport(doc.printSide === "both" ? ["front", "back"] : [doc.printSide], async (matrix, logo) => {
                if (doc.count === "10" && !canPrintTen(doc))
                    throw new Error("Ten cards with bleed fit US size on A4. Choose eight for this size or paper.");
                await printDocument(cardPrintDocument(doc, matrix, logo));
            }) },
        ...(["front", "back"] as const).flatMap(exportSide => [
            { label: `Export ${exportSide} PNG`, icon: "download", disabled: maker.loading || busy, onClick: () => runExport([exportSide], async (matrix, logo) => { const svg = cardSvg(doc, exportSide, { qr: matrix, logo }); downloadBlob(await cardPng(svg, doc), safeFileName(`${doc.title} ${exportSide}`, "png")); toast.show(`${exportSide === "front" ? "Front" : "Back"} PNG exported at 300 DPI.`); }) },
            { label: `Export ${exportSide} SVG`, icon: "download", disabled: maker.loading || busy, onClick: () => runExport([exportSide], (matrix, logo) => { downloadBlob(new Blob([cardSvg(doc, exportSide, { qr: matrix, logo })], { type: "image/svg+xml;charset=utf-8" }), safeFileName(`${doc.title} ${exportSide}`, "svg")); toast.show(`${exportSide === "front" ? "Front" : "Back"} SVG exported.`); }) }
        ]),
        ...(canEdit ? [{ label: "Clear", icon: "clear", danger: true, disabled: busy, onClick: () => { const before = doc; const saved = set(readBusinessCard(null), 0); toast.show(saved ? "Business card cleared." : "The card could not be cleared.", () => { set(before, 0); }); } }] : [])
    ];
    const chooseTemplate = (template: CardDoc["template"]) => {
        const before = doc, saved = set({ ...doc, template, ...(template === "dark" ? { background: "#17212B", text: "#FFFFFF", accent: "#67D4C1" } : {}) }, 0);
        toast.show(saved ? "Template changed." : "This draft is too large to save.", () => { set(before, 0); });
    };
    const editor = <div className="bcs-editor business-editor"><BusinessReview issues={[
            ...(!doc.fields.name.trim() && !doc.fields.company.trim() ? ["Add a name or company."] : []),
            ...(contrast < 4.5 ? ["Increase text contrast for easier reading."] : []),
            ...((["front", "back"] as const).some(s => cardTextScale(doc, s) < .8) ? ["Too much text for this size. Shorten details or hide fields before exporting."] : []),
            ...(qr && Math.min(28, dimensions.width * .42, dimensions.height * .48) / (qr.length + 8) < .3 ? ["The QR is dense at card size. Use a website or fewer contact details and check a printed scan."] : [])
        ]}/>
    <MakerGroup title="Card">
      <MakerChoice label="Size" value={doc.size} options={[{ value: "us", label: "US · 3.5 × 2 in" }, { value: "eu", label: "EU · 85 × 55 mm" }, { value: "japan", label: "Japan · 91 × 55 mm" }]} onChange={size => patch({ size, ...(size !== "us" ? { count: "8" } : {}) }, 0)}/>
      <MakerChoice label="Orientation" value={doc.orientation} options={[{ value: "landscape", label: "Landscape" }, { value: "portrait", label: "Portrait" }]} onChange={orientation => patch({ orientation }, 0)}/>
      <MakerChoice label="Template" value={doc.template} options={TEMPLATES} onChange={chooseTemplate}/>
      <MakerChoice label="Font" value={doc.font} options={[{ value: "sans", label: "Sans" }, { value: "serif", label: "Serif" }, { value: "rounded", label: "Rounded" }, { value: "mono", label: "Mono" }]} onChange={font => patch({ font }, 0)}/>
      <MakerChoice label="Weight" value={doc.weight} options={[{ value: "400", label: "Regular" }, { value: "500", label: "Medium" }, { value: "600", label: "Semibold" }, { value: "700", label: "Bold" }]} onChange={weight => patch({ weight }, 0)}/>
    </MakerGroup>
    <MakerGroup title="Design preview">
      <MakerChoice label="Side" value={side} options={[{ value: "front", label: "Front" }, { value: "back", label: "Back" }]} onChange={setSide}/>
      <div className="bcs-design"><div className="bcs-art" dangerouslySetInnerHTML={{ __html: guided }}/></div>
      <p className="mk-note">Dotted line: 3 mm safe area. Guides appear only here and are excluded from exports.</p>
      {cardTextScale(doc, side) < .8 && <p className="mk-note">Text has been reduced to fit. Shorten details or hide fields for easier reading.</p>}
    </MakerGroup>
    <MakerGroup title="Details">
      {CARD_FIELDS.map(f => <MakerField key={f.key} label={f.label} value={doc.fields[f.key]} maxLength={f.cap} multiline={f.key === "address" || f.key === "tagline"} type={f.key === "phone" ? "tel" : f.key === "email" ? "email" : f.key === "website" ? "url" : "text"} onChange={value => field(f.key, value)}/>)}
    </MakerGroup>
    <MakerGroup title="Business logo"><LogoField value={doc.logo} onChange={logo => patch({ logo }, 0)}/></MakerGroup>
    <MakerGroup title={`Show on ${side}`}>
      {CARD_FIELDS.map(f => <SwitchRow key={f.key} label={f.label} on={doc.visible[side][f.key]} onChange={shown => visible(f.key, shown)}/>)}
      <SwitchRow label="Business logo" on={doc.logos[side]} onChange={shown => patch({ logos: { ...doc.logos, [side]: shown } }, 0)}/>
    </MakerGroup>
    <MakerGroup title="Colors">
      <ColourField label="Background" value={doc.background} onChange={background => patch({ background }, 0)}/>
      <ColourField label="Text" value={doc.text} onChange={text => patch({ text }, 0)}/>
      <ColourField label="Accent" value={doc.accent} onChange={accent => patch({ accent }, 0)}/>
      <p className="mk-note" role="status">Text contrast {contrast.toFixed(1)} to one.{contrast < 4.5 ? " Text may be hard to read. Choose colors with more contrast." : ""}</p>
    </MakerGroup>
    <MakerGroup title="Back QR code">
      <MakerChoice label="QR code" value={doc.qr} options={[{ value: "none", label: "None" }, { value: "website", label: "Website" }, { value: "vcard", label: "Contact vCard" }]} onChange={next => patch({ qr: next }, 0)}/>
      <p className="mk-note">QR codes use the fields enabled on the back.</p>
      {doc.qr !== "none" && <p className="mk-note" role="status">{qrStatus}</p>}
    </MakerGroup>
    <MakerGroup title="Print sheet">
      <MakerChoice label="Paper" value={doc.page} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={page => patch({ page, ...(page !== "a4" ? { count: "8" } : {}) }, 0)}/>
      <MakerChoice label="Cards per sheet" value={doc.count} options={[{ value: "8", label: "Eight" }, ...(canPrintTen(doc) ? [{ value: "10" as const, label: "Ten" }] : [])]} onChange={count => patch({ count }, 0)}/>
      <MakerChoice label="Sides to print" value={doc.printSide} options={[{ value: "front", label: "Front" }, { value: "back", label: "Back" }, { value: "both", label: "Front and back sheets" }]} onChange={printSide => patch({ printSide }, 0)}/>
      <p className="mk-note">Print at actual size; front and back alignment may vary.</p>
    </MakerGroup>
  </div>;
    const preview = <div className="bcs-preview">
    <p className="bcs-caption">{dimensions.width} × {dimensions.height} mm · Business card</p>
    {(["front", "back"] as const).map(previewSide => <section className="bcs-side" key={previewSide} aria-label={`${previewSide} preview`}>
      <h3>{previewSide === "front" ? "Front" : "Back"}</h3>
      <div className="bcs-art" dangerouslySetInnerHTML={{ __html: previewSide === "front" ? front : back }}/>
      {cardTextScale(doc, previewSide) < .8 && <EditorNotice><p className="mk-note">Text has been reduced to fit. Shorten details or hide fields for easier reading.</p></EditorNotice>}
    </section>)}
    <EditorNotice>{doc.qr !== "none" && <p className="bcs-status" role="status">{qrStatus}</p>}
    {contrast < 4.5 && <p className="bcs-status" role="status">Text may be hard to read. Increase the text and background contrast.</p>}
    {busy && <p className="bcs-status" role="status">Preparing export…</p>}</EditorNotice>
  </div>;
    return <MakerFrame name="Business card" {...maker} editor={editor} preview={preview} actions={actions} toast={toast}/>;
}

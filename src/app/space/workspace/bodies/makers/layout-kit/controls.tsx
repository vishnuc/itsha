"use client";
import { Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Btn, Card, IconBtn, Section, SK, SkIcon, UploadRow } from "../../studio/Studio.tsx";
import type { RepeatRowsProps } from "../kit.tsx";
import { FONTS, PALETTES, type FontPair, type Palette } from "./model.ts";
import type { Qrs, Sheet } from "./art.ts";
import { GuideOverlay } from "../design-kit/DesignTools.tsx";
import { EditorNotice } from "../../EditorNotice.tsx";
import "./layout-kit.css";
export function DesignChoices({ palette, font, onPalette, onFont }: {
    palette: Palette;
    font: FontPair;
    onPalette: (p: Palette) => void;
    onFont: (f: FontPair) => void;
}) {
    return <><ChoiceTiles label="Palette" value={palette} options={PALETTES.map(p => ({ ...p, sample: <span className="lk-palette-sample">{[p.paper, p.ink, p.accent, p.wash].map((color, i) => <i key={i} style={{ background: color }}/>)}</span> }))} onChange={onPalette}/>
    <ChoiceTiles label="Font pair" value={font} options={FONTS.map(f => ({ ...f, sample: <span className="lk-font-sample" style={{ fontFamily: f.heading }}>Aa</span> }))} onChange={onFont}/></>;
}
export function InspectorGroup({ title, children }: {
    title: string;
    children: ReactNode;
}) {
    const nodes = Children.toArray(children), note = (node: ReactNode) => isValidElement(node) && node.type === "p";
    return <Section title={title}><Card>{nodes.filter(node => !note(node))}</Card>{nodes.filter(note)}</Section>;
}
export function MakerStage({ children }: {
    children: ReactNode;
}) {
    const id = useId();
    return <div className="stu-stage top lk-stage"><svg className="lk-stage-grid" aria-hidden="true"><defs><pattern id={id} width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="var(--ws-hair)"/></pattern></defs><rect width="100%" height="100%" fill={`url(#${id})`}/></svg>{children}</div>;
}
export function ChoiceTiles<T extends string>({ label, value, options, onChange, disabled }: {
    label: string;
    value: T;
    options: readonly {
        value: T;
        label: string;
        sample?: ReactNode;
    }[];
    onChange: (value: T) => void;
    disabled?: boolean;
}) {
    return <div className="lk-choices"><span>{label}</span><div className="lk-tiles" role="radiogroup" aria-label={label}>{options.map(o => <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className="lk-tile" disabled={disabled} onClick={() => onChange(o.value)}>{o.sample}<span>{o.label}</span></button>)}</div></div>;
}
export function StudioRepeatRows<T>({ items, onChange, create, renderItem, itemKey, label, max, min = 0 }: RepeatRowsProps<T>) {
    const move = (index: number, delta: number) => { const next = [...items]; [next[index], next[index + delta]] = [next[index + delta], next[index]]; onChange(next); };
    return <div className="lk-blocks">{items.map((item, index) => <Card key={itemKey(item, index)}><div className="lk-block-head"><span>{label} {index + 1}</span><IconBtn icon={SK.up} label={`Move ${label.toLowerCase()} ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}/><IconBtn icon={SK.down} label={`Move ${label.toLowerCase()} ${index + 1} down`} disabled={index === items.length - 1} onClick={() => move(index, 1)}/><IconBtn icon={SK.trash} label={`Remove ${label.toLowerCase()} ${index + 1}`} disabled={items.length <= min} onClick={() => onChange(items.filter((_, i) => i !== index))}/></div>{renderItem(item, index, next => onChange(items.map((old, i) => i === index ? next : old)))}</Card>)}<Btn icon={SK.plus} disabled={items.length >= max} onClick={() => onChange([...items, create()])}>Add {label.toLowerCase()}</Btn></div>;
}
export function SheetPreview({ sheets, guides = false }: {
    sheets: Sheet[];
    guides?: boolean;
}) {
    const root = useRef<HTMLDivElement>(null), [room, setRoom] = useState({ width: 0, height: 0 }), [whole, setWhole] = useState(false);
    useLayoutEffect(() => {
        const el = root.current, pane = el?.closest<HTMLElement>(".mk-preview");
        if (!el || !pane)
            return;
        const measure = () => {
            const proof = el.querySelector<HTMLElement>(".design-proof");
            if (!proof)
                return;
            const top = proof.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop;
            setRoom({ width: el.clientWidth, height: pane.clientHeight - top - parseFloat(getComputedStyle(pane).paddingBottom) });
        };
        const seen = new ResizeObserver(measure);
        seen.observe(el);
        seen.observe(pane);
        measure();
        return () => seen.disconnect();
    }, []);
    const drawn = Math.min(room.width, room.width >= 700 ? 800 : room.width);
    const tall = room.height > 120 && sheets.some(sheet => drawn * sheet.height / sheet.width > room.height + 1);
    const width = (sheet: Sheet) => whole && tall ? Math.min(drawn, room.height * sheet.width / sheet.height) : undefined;
    return <div className="lk-preview" ref={root}>{tall && <button type="button" className="mk-secondary mk-zoom" aria-pressed={whole} onClick={() => setWhole(on => !on)}><SkIcon d={whole ? SK.zoomIn : SK.zoomOut}/>{whole ? "Fit to width" : "Whole page"}</button>}
    {sheets.map((sheet, i) => <section key={i} aria-label={sheet.label}>
    <p className="lk-caption">{sheet.label} · {sheet.width} × {sheet.height} mm</p>
    <div className="design-proof" style={width(sheet) ? { width: width(sheet), marginInline: "auto" } : undefined}><div className="lk-art" dangerouslySetInnerHTML={{ __html: sheet.svg }}/>{guides && <GuideOverlay width={800} height={800 * sheet.height / sheet.width}/>}</div>
    <EditorNotice>{sheet.notices?.map(note => <p className="stu-note" role="status" key={note}>{note}</p>)}
    {sheet.smallText && <p className="stu-note" role="status">Text reduced to fit; shorten it for easier reading.</p>}</EditorNotice>
  </section>)}</div>;
}
export function useQrs(payloads: string[]) {
    const key = JSON.stringify([...new Set(payloads.filter(Boolean))].sort());
    const [state, setState] = useState<{
        key: string;
        qrs: Qrs;
        error: string;
    }>({ key: "", qrs: {}, error: "" });
    useEffect(() => {
        let live = true;
        const values = JSON.parse(key) as string[];
        if (!values.length)
            return;
        const timer = setTimeout(() => {
            void (async () => {
                try {
                    const { encode } = await import("uqr"), qrs: Qrs = Object.create(null) as Qrs;
                    for (const value of values)
                        qrs[value] = encode(value, { ecc: "M", border: 4 }).data;
                    if (live)
                        setState({ key, qrs, error: "" });
                }
                catch {
                    if (live)
                        setState({ key, qrs: {}, error: "A QR code could not be created. Shorten its text and try again." });
                }
            })();
        }, 200);
        return () => { live = false; clearTimeout(timer); };
    }, [key]);
    const needed = key !== "[]";
    return { qrs: state.key === key ? state.qrs : {}, pending: needed && state.key !== key, error: needed && state.key === key ? state.error : "" };
}
export const PHOTO_NOTE = "Photos stay on this device; reattach them after reopening.";
export function PhotoField({ value, label = "Photo", onChange, report, maxEdge = 1400 }: {
    value: string;
    label?: string;
    onChange: (value: string) => void;
    report: (message: string) => void;
    maxEdge?: number;
}) {
    const [busy, setBusy] = useState(false), alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    async function open(file?: File) {
        if (!file || busy)
            return;
        setBusy(true);
        let url = "";
        try {
            if (!/\.(png|jpe?g|webp|avif|heic|heif)$/i.test(file.name))
                throw new Error("Choose a PNG, JPEG, WebP, AVIF or browser-readable HEIC photo.");
            if (file.size > 20 * 1024 * 1024)
                throw new Error("Choose an image smaller than 20 MB.");
            const { imageDimensions } = await import("../../photo-editor/intake.ts");
            const dimensions = await imageDimensions(file);
            if (dimensions && (dimensions.width <= 0 || dimensions.height <= 0 || dimensions.width * dimensions.height > 40000000))
                throw new Error("Choose an image with at most 40 million pixels.");
            url = URL.createObjectURL(file);
            const image = new Image();
            image.src = url;
            try {
                await image.decode();
            }
            catch {
                throw new Error("This browser cannot read that image format. Try a JPEG or PNG.");
            }
            if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 40000000)
                throw new Error("Choose an image with at most 40 million pixels.");
            const ratio = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight)), canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
            const context = canvas.getContext("2d");
            if (!context)
                throw new Error("This browser cannot prepare photos.");
            context.fillStyle = "#FFFFFF";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const data = canvas.toDataURL("image/jpeg", .85);
            canvas.width = canvas.height = 1;
            if (!data.startsWith("data:image/jpeg;base64,") || data.length > 3000000)
                throw new Error("This browser could not prepare this photo. Try a smaller JPEG.");
            if (alive.current)
                onChange(data);
        }
        catch (error) {
            if (alive.current)
                report(error instanceof Error ? error.message : "The photo could not open.");
        }
        finally {
            if (url)
                URL.revokeObjectURL(url);
            if (alive.current)
                setBusy(false);
        }
    }
    return <div className="lk-photo" onDragOver={e => {
            if (e.dataTransfer.types.includes("Files"))
                e.preventDefault();
        }} onDrop={e => {
            e.preventDefault();
            e.stopPropagation();
            if (e.dataTransfer.files.length > 1)
                report("Add one photo at a time.");
            else
                void open(e.dataTransfer.files[0]);
        }}>
    <UploadRow label={label} src={value} hint={busy ? "Opening photo…" : undefined} accept="image/png,image/jpeg,image/webp,image/avif,image/heic,image/heif,.heic,.heif" disabled={busy} onFile={file => { void open(file); }} onRemove={() => onChange("")}/>
  </div>;
}

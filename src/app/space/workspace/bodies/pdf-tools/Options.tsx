"use client";
import { useRef, useState, type ReactNode } from "react";
import { Pop, Row, Rows, SwitchRow } from "../others/ui.tsx";
import { Card, IconBtn, Section, SK } from "../studio/Studio.tsx";
import { COLORS, notify, type Options, type Session } from "./engine.ts";
export type View = "pages" | "watermark" | "numbers" | "details" | "split" | "export-images" | "insert-images" | "share" | "clear" | "compress" | "sign" | "forms";
export const TITLES: Record<Exclude<View, "pages">, string> = { watermark: "Watermark", numbers: "Page numbers", details: "Document details", split: "Split PDF", "export-images": "Pages to images", "insert-images": "Insert images", share: "Share PDF", clear: "Clear open files", compress: "Compress PDF", sign: "Sign PDF", forms: "Fill forms" };
export function Choice<T extends string>({ label, value, options, onChange }: {
    label: string;
    value: T;
    options: {
        value: T;
        label: string;
        disabled?: boolean;
    }[];
    onChange: (v: T) => void;
}) {
    const [anchor, setAnchor] = useState<DOMRect | null>(null), row = useRef<HTMLDivElement>(null);
    return <div ref={row}>
    <Row label={label} value={options.find(o => o.value === value)?.label} chevron onClick={() => setAnchor(row.current?.getBoundingClientRect() ?? null)}/>
    {anchor && <Pop anchor={anchor} label={label} onClose={() => setAnchor(null)}><Rows label={label}>{options.map(o => <Row key={o.value} label={o.label} check={o.value === value} disabled={o.disabled} onClick={() => { onChange(o.value); setAnchor(null); }}/>)}</Rows></Pop>}
  </div>;
}
function Field({ label, children }: {
    label: string;
    children: ReactNode;
}) {
    return <label className="pt-field-row"><span>{label}</span>{children}</label>;
}
export function TextField({ label, value, onChange, placeholder, maxLength = 250 }: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    maxLength?: number;
}) {
    return <Field label={label}><input className="ot-field" type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength}/></Field>;
}
export function NumberField({ label, value, onChange, min, max, step = 1 }: {
    label: string;
    value: number;
    onChange: (value: number) => void;
    min: number;
    max: number;
    step?: number;
}) {
    const [draft, setDraft] = useState<string | null>(null);
    return <Field label={label}><input className="ot-field pt-number" type="number" value={draft ?? String(value)} min={min} max={max} step={step} onChange={e => { setDraft(e.target.value); const n = e.target.valueAsNumber; onChange(Number.isFinite(n) ? n : 0); }} onBlur={() => { setDraft(null); onChange(Math.max(min, Math.min(max, Math.round(value / step) * step))); }}/></Field>;
}
export function Group({ title, children }: {
    title: string;
    children: ReactNode;
}) {
    return <Section title={title}><Card>{children}</Card></Section>;
}
export default function EditOptions({ session: s, view }: {
    session: Session;
    view: "watermark" | "numbers" | "details" | "insert-images";
}) {
    const o = s.options;
    function set<K extends "watermark" | "numbers" | "details">(key: K, value: Partial<Options[K]>) {
        if (s.task)
            return;
        s.options = { ...s.options, [key]: { ...s.options[key], ...value } };
        s.notice = "";
        notify(s);
    }
    if (view === "watermark")
        return <>
    <Group title="Watermark"><SwitchRow label="Add watermark" on={o.watermark.enabled} onChange={enabled => set("watermark", { enabled })}/>
      <TextField label="Text" value={o.watermark.text} placeholder="e.g. Draft" maxLength={120} onChange={text => set("watermark", { text })}/>
      <Choice label="Apply to" value={o.watermark.scope} options={[{ value: "all", label: "All pages" }, { value: "selected", label: "Selected pages", disabled: !s.selected.size }]} onChange={scope => set("watermark", { scope })}/>
    </Group>
    <Group title="Appearance">
      <NumberField label="Text size" value={o.watermark.size} min={8} max={144} onChange={size => set("watermark", { size })}/>
      <NumberField label="Opacity percent" value={o.watermark.opacity} min={1} max={100} onChange={opacity => set("watermark", { opacity })}/>
      <NumberField label="Angle in degrees" value={o.watermark.angle} min={-180} max={180} onChange={angle => set("watermark", { angle })}/>
      <Choice label="Color" value={o.watermark.color} options={COLORS} onChange={color => set("watermark", { color })}/>
    </Group>
    <p className="stu-note">The preview shows the exported watermark. Use Western European characters.</p>
  </>;
    if (view === "numbers")
        return <>
    <Group title="Page numbers"><SwitchRow label="Add page numbers" on={o.numbers.enabled} onChange={enabled => set("numbers", { enabled })}/>
      <Choice label="Position" value={o.numbers.position} options={[{ value: "bottom-centre", label: "Bottom center" }, { value: "bottom-right", label: "Bottom right" }, { value: "top-right", label: "Top right" }]} onChange={position => set("numbers", { position })}/>
      <Choice label="Format" value={o.numbers.format} options={[{ value: "number", label: "1" }, { value: "page", label: "Page 1" }, { value: "total", label: "Page 1 of N" }]} onChange={format => set("numbers", { format })}/>
      <NumberField label="First number" value={o.numbers.first} min={1} max={999999} onChange={first => set("numbers", { first })}/>
      <SwitchRow label="Skip the first page" on={o.numbers.skip} onChange={skip => set("numbers", { skip })}/>
    </Group>
    <p className="stu-note">Added on export in file order; N is the last printed number.</p>
  </>;
    if (view === "details")
        return <>
    <Group title="Document details">
      <TextField label="Title" value={o.details.title} onChange={title => set("details", { title })}/>
      <TextField label="Author" value={o.details.author} onChange={author => set("details", { author })}/>
      <TextField label="Subject" value={o.details.subject} onChange={subject => set("details", { subject })}/>
    </Group>
    <Group title="Privacy"><SwitchRow label="Remove all metadata on save" on={o.details.remove} onChange={remove => set("details", { remove })}/></Group>
    <p className="stu-note">Removing metadata overrides document details. It does not redact visible text or images.</p>
  </>;
    return <>
    <Group title="Image pages"><Choice label="Page size" value={o.imageSize} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "Letter" }, { value: "own", label: "Image size" }]} onChange={imageSize => { s.options = { ...s.options, imageSize }; notify(s); }}/></Group>
    <p className="stu-note">Still frames fit without cropping, after the last selected page.</p>
  </>;
}
export function BackBar({ title, onBack, disabled, children }: {
    title: string;
    onBack: () => void;
    disabled: boolean;
    children?: ReactNode;
}) {
    return <div className="pt-view-bar"><IconBtn icon={SK.left} label="Back" onClick={onBack} disabled={disabled}/><h2>{title}</h2>{children}</div>;
}

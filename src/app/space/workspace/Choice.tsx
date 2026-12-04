'use client';
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
export default function Choice({ label, hint, value, displayLabel, disabled, onChange, children }: {
    label: string;
    hint?: string;
    value: string;
    displayLabel?: string;
    disabled?: boolean;
    onChange: (value: string) => void;
    children: ReactNode;
}) {
    const select = useRef<HTMLSelectElement>(null);
    const [display, setDisplay] = useState({ text: '', labels: [] as string[] });
    useLayoutEffect(() => {
        const el = select.current!;
        const text = el.selectedOptions[0]?.label ?? '', labels = Array.from(el.options, option => option.label);
        setDisplay(old => old.text === text && old.labels.length === labels.length && old.labels.every((s, i) => s === labels[i]) ? old : { text, labels });
    });
    return <label className="pl-row pl-choice">
    <span className="pl-label">{label}{hint && <small>{hint}</small>}</span>
    <span className="pl-value">
      <span className="pl-choice-text" aria-hidden="true"><span title={displayLabel ?? display.text}>{displayLabel ?? display.text}</span>
        {display.labels.map((text, i) => <span key={i} className="pl-choice-size">{text}</span>)}
      </span>
      <select ref={select} className="pl-choice-native" aria-label={label} value={value} disabled={disabled} onChange={e => onChange(e.target.value)}>{children}</select>
      <i className="pl-chevron" aria-hidden="true"/>
    </span>
  </label>;
}

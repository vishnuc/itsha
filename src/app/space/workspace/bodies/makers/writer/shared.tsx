"use client";
import { useId, type Ref, type ReactNode } from "react";
import { Md } from "../../md.tsx";
import { keepKeyboard } from "../../../phone-viewport.ts";
import { Btn, ButtonRow } from "../../studio/Studio.tsx";
import "./writing.css";
export const wordCount = (text: string) => text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
export function WritingArea({ label, value, onChange, maxLength = 98000, readOnly = false, onSelect, inputRef, placeholder, grouped = false, footer }: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    maxLength?: number;
    readOnly?: boolean;
    onSelect?: (start: number, end: number) => void;
    inputRef?: Ref<HTMLTextAreaElement>;
    placeholder?: string;
    grouped?: boolean;
    footer?: ReactNode;
}) {
    const id = useId();
    return <div className={`b09-writing${grouped ? " b09-card" : ""}`}><div className="b09-label"><label htmlFor={id}>{label}</label><span>{wordCount(value).toLocaleString()} {wordCount(value) === 1 ? "word" : "words"} · {value.length.toLocaleString()} / {maxLength.toLocaleString()}</span></div>
    <textarea ref={inputRef} id={id} value={value} readOnly={readOnly} maxLength={maxLength} rows={15} placeholder={placeholder} onChange={e => onChange(e.target.value)} onSelect={e => onSelect?.(e.currentTarget.selectionStart, e.currentTarget.selectionEnd)} onKeyDown={e => {
            if (e.key.length === 1 || ["Backspace", "Delete", "Enter"].includes(e.key))
                e.stopPropagation();
        }} onKeyUp={e => {
            if (e.key.length === 1 || ["Backspace", "Delete", "Enter"].includes(e.key))
                e.stopPropagation();
        }}/>
    {footer}
  </div>;
}
export function WritingPreview({ text, title }: {
    text: string;
    title?: string;
}) {
    return <article className="b09-preview">{title && <h2>{title}</h2>}{text ? <Md text={text}/> : <p className="b09-hint">Your writing will appear here.</p>}</article>;
}
export function Review({ title = "Review suggestion", children, actions, grouped = false }: {
    title?: string;
    children: ReactNode;
    actions: ReactNode;
    grouped?: boolean;
}) {
    return <section className={`b09-review${grouped ? " b09-card" : ""}`} aria-label={title}><h3>{title}</h3>{children}{grouped ? (actions != null && <div className="b09-actions">{actions}</div>) : <ButtonRow className="b09-actions">{actions}</ButtonRow>}</section>;
}
export function WritingButton({ children, onClick, disabled, primary = false }: {
    children: ReactNode;
    onClick: () => void;
    disabled?: boolean;
    primary?: boolean;
}) {
    return <Btn tone={primary ? "primary" : undefined} onClick={onClick} disabled={disabled} {...keepKeyboard}>{children}</Btn>;
}
export async function copyWriting(text: string) {
    if (!navigator.clipboard?.writeText)
        throw new Error("Copy is unavailable in this browser. Select the result text and copy it from your device's menu.");
    try {
        await navigator.clipboard.writeText(text);
    }
    catch {
        throw new Error("Copy was blocked. Select the result text and copy it from your device's menu.");
    }
}
export { writingDocument } from "./document.ts";

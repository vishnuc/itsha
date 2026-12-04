"use client";
import { useId, type ChangeEvent, type KeyboardEvent } from "react";
import type { MakerFieldProps } from "../kit.tsx";
export function EditorialField({ label, value, onChange, maxLength, placeholder, multiline, type = "text", disabled = false, hint, inputMode, onBlur, hideLabel = false }: MakerFieldProps & {
    hideLabel?: boolean;
}) {
    const id = useId();
    const key = (event: KeyboardEvent) => {
        if (event.key.length === 1 || ["Backspace", "Delete", "Enter"].includes(event.key))
            event.stopPropagation();
    };
    const props = { id, value, maxLength, placeholder, readOnly: disabled, inputMode, onBlur,
        onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            if (!disabled)
                onChange(event.target.value);
        },
        onKeyDown: key, onKeyUp: key, "aria-label": hideLabel ? label : undefined, "aria-describedby": hint ? `${id}-hint` : undefined };
    return <div className={`mk-field${multiline ? " mk-multiline" : ""}`}>{!hideLabel && <label htmlFor={id}>{label}</label>}
    {multiline ? <textarea {...props} rows={3}/> : <input {...props} type={type}/>}
    {hint && <small id={`${id}-hint`}>{hint}</small>}
  </div>;
}

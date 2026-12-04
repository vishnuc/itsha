"use client";
import { useEffect, useRef, type ChangeEvent, type ReactNode } from "react";
import { SwitchRow } from "../others/ui.tsx";
import { Choice, Group } from "./Options.tsx";
import { notify, type Session } from "./engine.ts";
import type { FormField } from "./forms.ts";
export default function FormTools({ session: s }: {
    session: Session;
}) {
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!s.error.startsWith("Fill the required field"))
            return;
        const row = root.current?.querySelector<HTMLElement>("[data-pdf-invalid]"), control = row?.querySelector<HTMLElement>("input, textarea, button");
        if (!row)
            return;
        const activeField = document.activeElement?.matches("input,textarea,[contenteditable=true]");
        if (!activeField || control?.matches("input,textarea"))
            control?.focus({ preventScroll: true });
        const inner = row.closest<HTMLElement>(".stu-scroll"), scroll = inner && inner.scrollHeight > inner.clientHeight ? inner : row.closest<HTMLElement>(".stu-work");
        if (scroll) {
            const a = row.getBoundingClientRect(), b = scroll.getBoundingClientRect();
            if (a.top < b.top || a.bottom > b.bottom)
                scroll.scrollTop += a.top - b.top - 12;
        }
    }, [s.error]);
    const used = new Set(s.pages.map(p => p.source)), sources = [...s.sources.values()].filter(f => used.has(f.id) && (f.fields?.length || f.formWarning));
    if (!sources.length)
        return <p className="stu-note">No fillable fields found. Open a PDF with standard form fields.</p>;
    return <div ref={root}>{sources.map(source => <div key={source.id} className="pt-form-source">
    {!!source.fields?.length && <Group title={source.name}>{source.fields.map(field => {
                    const label = `${field.name}${field.required ? " (required)" : ""}${field.readOnly ? " · Read-only" : ""}`;
                    function set(value: FormField["value"]) {
                        if (s.task || field.readOnly)
                            return;
                        source.fields = source.fields!.map(f => f.name === field.name ? { ...f, value } : f);
                        source.formEdited = true;
                        s.error = "";
                        s.notice = "";
                        notify(s);
                    }
                    const disabled = !!s.task || field.readOnly;
                    const invalid = s.error.startsWith("Fill the required field") && field.required && !field.readOnly && (field.value === "" || field.value === false || Array.isArray(field.value) && !field.value.length);
                    const wrap = (control: ReactNode) => <div key={field.name} className="pt-form-entry" data-pdf-invalid={invalid || undefined}>{control}{invalid && <p className="pt-field-error">Complete this required field.</p>}</div>;
                    if (field.kind === "check")
                        return wrap(<SwitchRow label={label} on={field.value === true} disabled={disabled} onChange={set}/>);
                    if (field.kind === "choice")
                        return wrap(<fieldset disabled={disabled} className="pt-options">
        <Choice label={label} value={String(field.value)} options={[{ value: "", label: "Choose…" }, ...(field.options ?? []).map(v => ({ value: v, label: v }))]} onChange={set}/>
      </fieldset>);
                    if (field.kind === "multi")
                        return wrap(<Group title={label}>{field.options?.map(option => <SwitchRow key={option} label={option} disabled={disabled} on={(field.value as string[]).includes(option)} onChange={on => set(on ? [...(field.value as string[]), option] : (field.value as string[]).filter(v => v !== option))}/>)}</Group>);
                    const props = { value: String(field.value), disabled, required: field.required, "aria-invalid": invalid || undefined, maxLength: field.maxLength ?? 6000, onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(e.target.value) };
                    return wrap(<label className="pt-form-field"><span>{label}{field.readOnly && <small>Read-only</small>}</span>
        {field.multiline ? <textarea className="ot-field" rows={3} {...props}/> : <input className="ot-field" type="text" {...props}/>}</label>);
                })}</Group>}
    {source.formWarning && <p className="stu-note">{source.formWarning}</p>}
  </div>)}<p className="stu-note">Values are saved as page content. Exported fields cannot be edited again. Changes apply to every copy of a source page.</p></div>;
}

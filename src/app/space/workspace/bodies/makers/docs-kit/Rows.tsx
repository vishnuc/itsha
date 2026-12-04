"use client";
import { useEffect, useState } from "react";
import { Btn, IconBtn, SK } from "../../studio/Studio.tsx";
import type { RepeatRowsProps } from "../kit.tsx";
import "./documents.css";
export function DocumentRows<T>({ items, onChange, create, renderItem, itemKey, label, max, min = 0, openKey }: RepeatRowsProps<T>) {
    const [open, setOpen] = useState<string | null>(null), [removed, setRemoved] = useState<{
        item: T;
        index: number;
    } | null>(null);
    useEffect(() => {
        if (openKey)
            setOpen(openKey);
    }, [openKey]);
    const move = (i: number, delta: number) => { const copy = [...items]; [copy[i], copy[i + delta]] = [copy[i + delta], copy[i]]; onChange(copy); };
    return <div className="md-rows">{!items.length && <p className="mk-note">No {label.toLowerCase()} entries yet.</p>}{items.map((item, i) => {
            const key = itemKey(item, i), expanded = open === key;
            const record = item as Record<string, unknown>, title = typeof item === "string" ? item.trim().split("\n")[0] : [record.title, record.topic, record.text, record.label, record.role, record.school, record.name, [record.given, record.family].filter(Boolean).join(" "), record.organisation, record.url, record.skills].find(v => typeof v === "string" && v.trim()) as string | undefined;
            return <section className="md-row" key={key}><div className="md-row-head"><button type="button" className="md-row-toggle" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : key)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d={expanded ? "m6 9 6 6 6-6" : "m9 6 6 6-6 6"}/></svg><span>{title || `${label} ${i + 1}`}</span></button><div className="md-row-actions"><IconBtn icon={SK.up} label={`Move ${label.toLowerCase()} ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}/><IconBtn icon={SK.down} label={`Move ${label.toLowerCase()} ${i + 1} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}/><IconBtn icon={SK.trash} label={`Remove ${label.toLowerCase()} ${i + 1}`} disabled={items.length <= min} onClick={() => { setRemoved({ item, index: i }); onChange(items.filter((_, n) => n !== i)); }}/></div></div>{expanded && <div className="md-row-fields">{renderItem(item, i, next => onChange(items.map((old, n) => n === i ? next : old)))}</div>}</section>;
        })}{removed && <div className="md-undo" role="status"><span>{label} removed</span><Btn icon={SK.undo} disabled={items.length >= max} onClick={() => { const copy = [...items]; copy.splice(Math.min(removed.index, copy.length), 0, removed.item); onChange(copy); setRemoved(null); }}>Undo</Btn></div>}<Btn icon={SK.plus} disabled={items.length >= max} onClick={() => { const next = create(); setOpen(itemKey(next, items.length)); onChange([...items, next]); }}>Add {label.toLowerCase()}</Btn></div>;
}

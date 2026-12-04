"use client";
import { keepKeyboard } from "../../../phone-viewport.ts";
import type { RepeatRowsProps } from "../kit.tsx";
import { Btn, Card, IconBtn, SK } from "../../studio/Studio.tsx";
import "./studio-rows.css";
export function StudioRows<T>({ items, onChange, create, renderItem, itemKey, label, max, min = 0, disabled = false, emptyHint }: RepeatRowsProps<T> & {
    disabled?: boolean;
    emptyHint?: string;
}) {
    const move = (index: number, delta: number) => { const next = [...items]; [next[index], next[index + delta]] = [next[index + delta], next[index]]; onChange(next); };
    return <div className="wrs-list">
    {!items.length && <p className="stu-note">{emptyHint ?? `No ${label.toLowerCase()}s yet.`}</p>}
    {items.map((item, index) => <Card key={itemKey(item, index)}>
      <div className="wrs-head"><span>{label} {index + 1}</span><div className="wrs-actions">
        <IconBtn {...keepKeyboard} icon={SK.up} label={`Move ${label.toLowerCase()} ${index + 1} up`} disabled={disabled || index === 0} onClick={() => move(index, -1)}/>
        <IconBtn {...keepKeyboard} icon={SK.down} label={`Move ${label.toLowerCase()} ${index + 1} down`} disabled={disabled || index === items.length - 1} onClick={() => move(index, 1)}/>
        <IconBtn {...keepKeyboard} icon={SK.trash} label={`Remove ${label.toLowerCase()} ${index + 1}`} disabled={disabled || items.length <= min} onClick={() => onChange(items.filter((_, i) => i !== index))}/>
      </div></div>
      <div className="wrs-fields">{renderItem(item, index, next => onChange(items.map((old, i) => i === index ? next : old)))}</div>
    </Card>)}
    <div className="wrs-add"><Btn {...keepKeyboard} icon={SK.plus} disabled={disabled || items.length >= max} onClick={() => onChange([...items, create()])}>Add {label.toLowerCase()}</Btn></div>
  </div>;
}

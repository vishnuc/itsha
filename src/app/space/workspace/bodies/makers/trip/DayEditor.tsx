"use client";
import { keepKeyboard } from "../../../phone-viewport.ts";
import { Btn, IconBtn, SK } from "../../studio/Studio.tsx";
import { useState } from "react";
import { DateField, MakerChoice, MakerField } from "../kit.tsx";
import { Icon } from "../../others/ui.tsx";
import { CostField, TimeField } from "./fields.tsx";
import { dayDate, moveTripItem, type TripDoc, type TripItem } from "./model.ts";
import { writtenDate } from "../format.ts";
type Props = {
    doc: TripDoc;
    onChange: (change: (doc: TripDoc) => TripDoc) => void;
    onRemoveDay: (id: string) => void;
    onRemoveItem: (day: string, item: string) => void;
    notify: (message: string) => void;
};
export default function DayEditor({ doc, onChange, onRemoveDay, onRemoveItem, notify }: Props) {
    const [opened, setOpened] = useState<string[]>([]);
    const updateItem = (day: string, id: string, patch: Partial<TripItem>) => onChange(prev => ({ ...prev, days: prev.days.map(d => d.id === day ? { ...d, items: d.items.map(item => item.id === id ? { ...item, ...patch } : item) } : d) }));
    const move = (id: string, day: string, before = "") => {
        if (doc.days.find(d => d.id === day)?.items.length === 20 && !doc.days.find(d => d.id === day)?.items.some(i => i.id === id)) {
            notify("Each day can hold up to 20 stops.");
            return false;
        }
        if (moveTripItem(doc, id, day, before) === doc)
            return false;
        onChange(prev => moveTripItem(prev, id, day, before));
        return true;
    };
    const moveDay = (id: string, delta: number) => onChange(prev => {
        const index = prev.days.findIndex(d => d.id === id), days = [...prev.days];
        if (index < 0 || index + delta < 0 || index + delta >= days.length)
            return prev;
        [days[index], days[index + delta]] = [days[index + delta], days[index]];
        return { ...prev, days };
    });
    return <div className="tp-days">
    {doc.days.map((day, index) => {
            const open = opened.includes(day.id) || index === 0 && !opened.includes(`closed-${day.id}`);
            const date = writtenDate(dayDate(doc, index)), title = `Day ${index + 1}${day.title ? ` · ${day.title}` : ""}`;
            return <section className="tp-day" key={day.id}>
        <div className="tp-day-head">
          <button type="button" className="tp-expand" aria-expanded={open} onClick={() => setOpened(prev => open ? [...prev.filter(id => id !== day.id), `closed-${day.id}`] : [...prev.filter(id => id !== `closed-${day.id}`), day.id])}><span><strong>{title}</strong><small>{date || "Date not set"} · {day.items.length} {day.items.length === 1 ? "stop" : "stops"}</small></span><Icon name={open ? "up" : "down"}/></button>
          <div className="tp-mini-actions">
            <IconBtn {...keepKeyboard} icon={SK.up} label={`Move day ${index + 1} up`} disabled={!index} onClick={() => moveDay(day.id, -1)}/>
            <IconBtn {...keepKeyboard} icon={SK.down} label={`Move day ${index + 1} down`} disabled={index === doc.days.length - 1} onClick={() => moveDay(day.id, 1)}/>
            <IconBtn {...keepKeyboard} icon={SK.trash} label={`Remove day ${index + 1}`} onClick={() => onRemoveDay(day.id)}/>
          </div>
        </div>
        {open && <>
          <MakerField label="Day title" value={day.title ?? ""} maxLength={100} onChange={title => onChange(prev => ({ ...prev, days: prev.days.map(d => d.id === day.id ? { ...d, title } : d) }))}/>
          <DateField label="Date override" value={day.date ?? ""} onChange={date => onChange(prev => ({ ...prev, days: prev.days.map(d => d.id === day.id ? { ...d, date } : d) }))} hint={doc.start ? `Leave empty to use ${date || "the start date and day order"}.` : "Set a trip start date to date each day automatically."}/>
          <div className="tp-items">
            {day.items.map((item, i) => <section key={item.id} className="tp-item">
              <div className="tp-item-head"><span>Stop {i + 1}</span>
                <div className="tp-mini-actions">
                  <IconBtn {...keepKeyboard} icon={SK.up} label={`Move stop ${i + 1} up`} disabled={i === 0} onClick={() => move(item.id, day.id, day.items[i - 1].id)}/>
                  <IconBtn {...keepKeyboard} icon={SK.down} label={`Move stop ${i + 1} down`} disabled={i === day.items.length - 1} onClick={() => move(item.id, day.id, day.items[i + 2]?.id)}/>
                  <IconBtn {...keepKeyboard} icon={SK.trash} label={`Remove stop ${i + 1}`} onClick={() => onRemoveItem(day.id, item.id)}/>
                </div>
              </div>
              <TimeField value={item.time} onChange={time => updateItem(day.id, item.id, { time })}/>
              <MakerField label="Plan" value={item.title} maxLength={160} onChange={title => updateItem(day.id, item.id, { title })}/>
              <MakerField label="Place" value={item.place ?? ""} maxLength={200} onChange={place => updateItem(day.id, item.id, { place })}/>
              <MakerField label="Note" multiline value={item.note ?? ""} maxLength={1000} onChange={note => updateItem(day.id, item.id, { note })}/>
              <CostField label={`Cost (${doc.budget.currency})`} value={item.cost} currency={doc.budget.currency} onChange={cost => updateItem(day.id, item.id, { cost })}/>
              {doc.days.length > 1 && <MakerChoice label="Move to day" value={day.id} options={doc.days.map((d, j) => ({ value: d.id, label: `Day ${j + 1}${d.title ? ` · ${d.title}` : ""}${d.items.length >= 20 && d.id !== day.id ? " (full)" : ""}` }))} onChange={id => move(item.id, id)}/>}
            </section>)}
            <div className="tp-day-end">
              {!day.items.length && <p className="stu-note">No stops yet.</p>}
              <Btn {...keepKeyboard} icon={SK.plus} disabled={day.items.length >= 20} onClick={() => onChange(prev => ({ ...prev, days: prev.days.map(d => d.id === day.id && d.items.length < 20 ? { ...d, items: [...d.items, { id: crypto.randomUUID(), title: "" }] } : d) }))}>Add stop</Btn>
            </div>
          </div>
        </>}
      </section>;
        })}
  </div>;
}

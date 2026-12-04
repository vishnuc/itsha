'use client';
import { useState } from "react";
import { Card } from "../tracker-kit.tsx";
import { splitEmoji } from "../../tool-palette.ts";
import { DatePicker } from "../../DatePicker.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { localDay } from "../../tracker-format.ts";
import type { Summary } from "../tracker-views.tsx";
import "./habit-calendar.css";
export function HabitCalendar({ tag, sum, today, isOn, onToggle }: {
    tag: string;
    sum: Summary;
    today: string;
    isOn: (day: string) => boolean;
    onToggle?: (day: string) => void;
}) {
    const [picked, setPicked] = useState(today);
    const selected = picked > today ? today : picked;
    const date = new Date(`${selected}T12:00:00`);
    const month = selected.slice(0, 7), first = new Date(`${month}-01T12:00:00`);
    const lead = (first.getDay() + 6) % 7, size = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    const days = Array.from({ length: size }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
    const counts = new Map(sum.series.filter(d => isOn(d.day)).map(d => [d.day, 1]));
    const monthDone = days.filter(key => key <= today && isOn(key)).length;
    const on = isOn(selected);
    const move = (by: number) => {
        const d = new Date(first);
        d.setMonth(d.getMonth() + by);
        const key = localDay(d.getTime() / 1000);
        setPicked(key > today ? today : key);
    };
    const arrow = (right: boolean) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={right ? 'm9 5 7 7-7 7' : 'm15 5-7 7 7 7'}/></svg>;
    return <Card title={splitEmoji(tag).label} className="tkhc">
    <div className="tkhc-nav">
      <button type="button" {...keepKeyboard} aria-label="Previous month" disabled={month <= '2000-01'} onClick={() => move(-1)}>{arrow(false)}</button>
      <b>{first.toLocaleDateString([], { month: 'long', year: 'numeric' })}</b>
      <button type="button" {...keepKeyboard} aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => move(1)}>{arrow(true)}</button>
    </div>
    <div className="tkhc-grid" role="group" aria-label="Choose a recorded day">
      {Array.from({ length: 7 }, (_, i) => <small key={`w${i}`}>{new Date(2024, 0, i + 1).toLocaleDateString([], { weekday: 'narrow' })}</small>)}
      {Array.from({ length: lead }, (_, i) => <span key={`b${i}`}/>)}
      {days.map(key => <button key={key} type="button" {...keepKeyboard} disabled={key > today} data-on={isOn(key) || undefined} data-today={key === today || undefined} aria-pressed={selected === key} aria-label={`${new Date(`${key}T12:00:00`).toLocaleDateString([], { month: 'long', day: 'numeric' })}: ${isOn(key) ? 'done' : 'not marked'}`} onClick={() => setPicked(key)}>{Number(key.slice(8)).toLocaleString()}</button>)}
    </div>
    <p className="tkhc-summary">{monthDone.toLocaleString()} {monthDone === 1 ? 'day' : 'days'} marked this month · once per day</p>
    <div className="tkhc-selected">
      <DatePicker value={selected} onChange={key => {
            if (key >= '2000-01-01' && key <= today)
                setPicked(key);
        }} counts={counts} past clearable={false} label="Habit day"/>
      <span role="status">{on ? 'Done' : 'Not marked'}</span>
      {onToggle && <button type="button" {...keepKeyboard} className="tkhc-mark" aria-pressed={on} onClick={() => onToggle(selected)}>{on ? 'Unmark day' : 'Mark done'}</button>}
    </div>
  </Card>;
}

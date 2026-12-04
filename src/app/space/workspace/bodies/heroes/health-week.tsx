'use client';
import { useState } from "react";
import { dayName, faceOf, fmtValue } from "../../tracker-format.ts";
import { MoodFace } from "../tracker-kit.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import type { HeroProps } from "./types.ts";
import "./health-week.css";
export function HealthWeek({ sum, opts, today, mode = 'bars', start, goal, summary }: Pick<HeroProps, 'sum' | 'opts' | 'today'> & {
    mode?: 'bars' | 'rings' | 'faces';
    start?: string;
    goal?: number | null;
    summary?: string;
}) {
    const [selected, setSelected] = useState<string | null>(null);
    const by = new Map(sum.series.map(d => [d.day, d]));
    const days = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(`${start ?? today}T12:00:00`);
        d.setDate(d.getDate() + (start ? i : i - 6));
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const row = by.get(key), count = row?.count ?? 0;
        const value = count ? (mode === 'faces' ? row!.total / count : row!.total) : null;
        return { key, date: d, count, value };
    });
    const picked = days.find(d => d.key === selected) ?? days.find(d => d.key === today) ?? days[6];
    const max = Math.max(goal ?? 0, ...days.map(d => d.value ?? 0), 1);
    const valueText = (d: typeof picked) => d.key > today ? 'Upcoming day' : d.value === null ? 'No entries'
        : mode === 'faces' ? `${faceOf(d.value)?.name ?? 'Mood'} · ${d.value.toLocaleString(undefined, { maximumFractionDigits: 1 })} average`
            : fmtValue(d.value, opts);
    return <section className="tkhw" aria-label={mode === 'faces' ? 'Daily mood averages' : 'Daily totals'}>
    <div className="tkhw-heading"><span>{start ? 'This week' : 'Last 7 days'}</span>{summary && <span>{summary}</span>}</div>
    <div className="tkhw-days" role="group" aria-label="Choose a day to inspect">
      {days.map(d => {
            const on = d.key === picked.key, fraction = goal && d.value !== null ? Math.max(0, Math.min(1, d.value / goal)) : 0;
            return <button key={d.key} type="button" {...keepKeyboard} className="tkhw-day" data-selected={on || undefined} data-today={d.key === today || undefined} data-future={d.key > today || undefined} aria-pressed={on} aria-label={`${d.date.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}: ${valueText(d)}${d.count ? `, ${d.count} ${mode === 'faces' ? 'check-ins' : 'entries'}` : ''}`} onClick={() => setSelected(d.key)} onKeyDown={e => {
                    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')
                        return;
                    e.preventDefault();
                    const buttons = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('button');
                    const i = days.findIndex(day => day.key === d.key), next = (i + (e.key === 'ArrowRight' ? 1 : 6)) % 7;
                    setSelected(days[next].key);
                    buttons?.[next]?.focus({ preventScroll: true });
                }}>
          <small>{d.date.toLocaleDateString([], { weekday: 'narrow' })}</small>
          <span className="tkhw-plot" aria-hidden="true">
            {mode === 'faces' ? (d.value === null ? <i className="tkhw-empty"/> : <MoodFace n={Math.round(d.value)}/>)
                    : mode === 'rings' ? <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" className="tkhw-track"/><circle cx="20" cy="20" r="15" className="tkhw-ring" transform="rotate(-90 20 20)" strokeDasharray={`${fraction * 94.248} 94.248`}/>
                {fraction >= 1 && <path d="m13 20 5 5 9-10" className="tkhw-tick"/>}</svg>
                        : <span className="tkhw-bar"><i style={{ height: `${Math.max(0, (d.value ?? 0) / max) * 100}%` }}/></span>}
          </span>
          <span className="tkhw-date">{d.date.getDate().toLocaleString()}</span>
        </button>;
        })}
    </div>
    <p className="tkhw-detail" role="status"><span>{dayName(picked.key, today)}</span><b>{valueText(picked)}</b>
      {picked.count > 0 && <small>{picked.count.toLocaleString()} {mode === 'faces' ? (picked.count === 1 ? 'check-in' : 'check-ins') : (picked.count === 1 ? 'entry' : 'entries')}</small>}</p>
  </section>;
}

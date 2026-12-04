'use client';
import { useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { splitEmoji } from "../../tool-palette.ts";
import { dayName, localDay } from "../../tracker-format.ts";
import { keepKeyboard } from "../../phone-viewport.ts";
import { markKey, useHealthMarks } from "./health-marks.ts";
import { mondayOf, weekdayOf } from "../../tracker-insights.ts";
import { logHue, tagHue, type Summary, type TagStat } from "../tracker-views.tsx";
import type { HeroProps } from "./types.ts";
import { HabitCalendar } from "./habit-calendar.tsx";
import { revealSoon } from "../reveal.ts";
import "./yesno.css";
const LETTER = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString([], { weekday: 'narrow' }));
const keyAgo = (today: string, n: number) => { const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() - n); return localDay(d.getTime() / 1000); };
const ageOf = (key: string, today: string) => Math.round((new Date(`${today}T12:00:00`).getTime() - new Date(`${key}T12:00:00`).getTime()) / 86400000);
const longDay = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' });
const hueVar = (hue: string) => ({ ['--h' as string]: hue } as CSSProperties);
const zero = (tag: string): TagStat => ({ tag, total: 0, count: 0, today: 0, streak: 0, best: 0, last7: [0, 0, 0, 0, 0, 0, 0], latest: null, change: null, done: false });
const Tick = ({ className }: {
    className: string;
}) => <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9" pathLength={1}/></svg>;
function habitStats(sum: Summary, tags: string[]): TagStat[] {
    if (!sum.tagStats)
        return tags.map(zero);
    const by = new Map(sum.tagStats.map((s) => [s.tag, s]));
    return [...tags.map((t) => by.get(t) ?? zero(t)), ...sum.tagStats.filter((s) => !tags.includes(s.tag))];
}
const shortDay = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
const PAST = [6, 5, 4, 3, 2, 1];
export function HabitsHero({ sum, tags, today, onToggle }: HeroProps) {
    const stats = habitStats(sum, tags);
    const [inspected, setInspected] = useState<string | null>(null);
    const calendar = useRef<HTMLDivElement>(null), calendarId = useId();
    const observed = useMemo(() => {
        const map = new Map<string, boolean>();
        for (const s of habitStats(sum, tags)) {
            sum.series.forEach((d, i) => map.set(markKey(d.day, s.tag), (sum.tagDaily?.[s.tag]?.[i] ?? 0) > 0));
            for (let n = 0; n < 7; n++)
                map.set(markKey(keyAgo(today, n), s.tag), n === 0 ? s.done : (s.last7[6 - n] ?? 0) > 0);
        }
        return map;
    }, [sum, tags, today]);
    const marks = useHealthMarks(observed, onToggle, sum);
    const isOn = (s: TagStat, n: number) => marks.isOn(markKey(keyAgo(today, n), s.tag));
    const toggle = (s: TagStat, n: number) => marks.toggle(markKey(keyAgo(today, n), s.tag), s.tag, n);
    const active = stats.filter(s => tags.includes(s.tag));
    const done = active.filter(s => isOn(s, 0)).length, all = active.length > 0 && done === active.length;
    const selected = stats.find(s => s.tag === inspected);
    if (!stats.length)
        return <p className="tky-note">{onToggle ? 'Add a habit below to start.' : 'No habits yet.'}</p>;
    return <div className="tky tky-habits" data-ro={onToggle ? undefined : ''}>
    <div className="tky-today">
      <div className="tky-todayline">
        <h4>Today<small>{shortDay(today)}</small></h4>
        <b className={`tky-todayof${all ? ' all' : ''}`}>{all ? 'All done' : `${done} of ${active.length} done`}</b>
      </div>
      <span className="tky-segs" role="img" aria-label={`${done} of ${active.length} configured habits done today`}>
        {active.map(s => <i key={s.tag} className={isOn(s, 0) ? 'on' : ''}/>)}</span>
      <p className="tky-note tky-hint">{all ? 'Done for today. ' : ''}Choose a habit name for its calendar.</p>
    </div>
    
    <div className="tky-week" aria-hidden="true">
      <span className="tky-wdays">{PAST.map(n => { const key = keyAgo(today, n); return <span key={key} className="tky-wday"><small>{LETTER[weekdayOf(key)]}</small><b>{Number(key.slice(8))}</b></span>; })}</span>
      <span className="tky-wday tky-wtoday"><small>{LETTER[weekdayOf(today)]}</small><b>{Number(today.slice(8))}</b></span>
    </div>
    <ul className="tky-list">
      {stats.map(s => {
            const { label } = splitEmoji(s.tag), on0 = isOn(s, 0), historical = !tags.includes(s.tag);
            const week = [0, 1, 2, 3, 4, 5, 6].filter(n => isOn(s, n)).length;
            const ago = s.latest ? ageOf(localDay(s.latest.at), today) : null;
            const meta = s.streak > 0 ? `${s.streak}-day streak · best ${s.best}`
                : ago !== null && ago > 0 ? `Last done ${ago === 1 ? 'yesterday' : `${ago} days ago`}${s.best ? ` · best ${s.best}` : ''}` : s.best ? `Best ${s.best} days` : 'Not started';
            const cell = (n: number, cls: string) => {
                const on = isOn(s, n), labelText = `${label}, ${longDay(keyAgo(today, n))}: ${on ? 'done' : 'not done'}`;
                const content = cls === 'tky-cell' ? <i><Tick className="tky-tick"/></i> : <Tick className="tky-tick"/>;
                return onToggle ? <button key={n} type="button" {...keepKeyboard} className={`${cls}${on ? ' on' : ''}`} aria-pressed={on} aria-label={labelText} onClick={() => toggle(s, n)}>{content}</button>
                    : <span key={n} className={`${cls}${on ? ' on' : ''}`} role="img" aria-label={labelText}>{content}</span>;
            };
            return <li key={s.tag} data-habit={s.tag} className={`tky-habit${on0 ? ' on' : ''}`} style={hueVar(tagHue(s.tag, tags))}>
          <span className="tky-icon" aria-hidden="true"><Tick className="tky-tick"/></span>
          <button type="button" {...keepKeyboard} className="tky-name" aria-expanded={inspected === s.tag} aria-controls={selected ? calendarId : undefined} onClick={() => {
                    setInspected(inspected === s.tag ? null : s.tag);
                    if (inspected !== s.tag)
                        revealSoon(() => calendar.current, { light: false });
                }}>
            <b>{label}</b><small>{historical ? 'History · ' : ''}{meta}</small><small>{week} of last 7 days</small>
          </button>
          <span className="tky-cells" role="group" aria-label={`${label}, the six days before today`}>{PAST.map(n => cell(n, 'tky-cell'))}</span>
          {cell(0, 'tky-check')}
        </li>;
        })}
    </ul>
    {selected && <div ref={calendar} id={calendarId}><HabitCalendar key={selected.tag} tag={selected.tag} today={today} sum={sum} isOn={key => marks.isOn(markKey(key, selected.tag))} onToggle={onToggle ? key => marks.toggle(markKey(key, selected.tag), selected.tag, ageOf(key, today)) : undefined}/></div>}
  </div>;
}
export function LogHero({ sum, tags, today, onToggle }: HeroProps) {
    const [selected, setSelected] = useState<string | null>(null);
    const stats = habitStats(sum, tags);
    const mAge = ageOf(mondayOf(today), today);
    const week = Array.from({ length: 7 }, (_, i) => {
        const n = mAge - i;
        return { key: keyAgo(today, n), n, future: n < 0 };
    });
    const picked = week.find(d => d.key === selected && !d.future) ?? week[mAge];
    const observed = new Map<string, boolean>();
    for (const d of week)
        for (const s of stats)
            observed.set(markKey(d.key, s.tag), !d.future && (s.last7[6 - d.n] ?? 0) !== 0);
    const marks = useHealthMarks(observed, onToggle, sum);
    const logged = stats.filter(s => marks.isOn(markKey(picked.key, s.tag))).length;
    if (!stats.length)
        return <p className="tky-note">{onToggle ? 'Add categories in settings to start logging.' : 'No categories configured.'}</p>;
    return <div className="tky tky-log" data-ro={onToggle ? undefined : ''}>
    <div className="tky-logtop">
      <span className="tky-kicker">Recorded categories</span>
      <b className="tky-headline">{dayName(picked.key, today)}</b>
      <span className="tky-note">{logged} of {stats.length} {stats.length === 1 ? "category" : "categories"} marked</span>
    </div>
    <div className="tky-strip" role="group" aria-label="Choose a day this week">
      {week.map(d => {
            const recorded = stats.filter(s => marks.isOn(markKey(d.key, s.tag)));
            return <button key={d.key} type="button" {...keepKeyboard} className={`tky-sday${d.future ? ' future' : ''}${d.key === today ? ' today' : ''}${d.key === picked.key ? ' selected' : ''}`} aria-pressed={d.key === picked.key} aria-disabled={d.future || undefined} aria-label={`${longDay(d.key)}: ${d.future ? 'upcoming' : recorded.length ? recorded.map(s => splitEmoji(s.tag).label).join(', ') : 'no categories marked'}`} onClick={() => {
                    if (!d.future)
                        setSelected(d.key);
                }}>
          <small>{LETTER[weekdayOf(d.key)]}</small>
          <span className="tky-sdate"><b>{Number(d.key.slice(8)).toLocaleString()}</b></span>
          <span className="tky-sdots" aria-hidden="true">{recorded.slice(0, 4).map(s => <i key={s.tag} style={hueVar(logHue(s.tag, tags))}/>)}{recorded.length > 4 && <em>+</em>}</span>
        </button>;
        })}
    </div>
    <p className="tky-mark-caption">{onToggle ? 'Mark categories for' : 'Categories for'} {dayName(picked.key, today).toLowerCase()}.{onToggle && ' Add notes in the entry bar.'}</p>
    <div className="tky-tiles">
      {stats.map(s => {
            const { label } = splitEmoji(s.tag), key = markKey(picked.key, s.tag), on = marks.isOn(key);
            return <button key={s.tag} type="button" {...keepKeyboard} className={`tky-tile${on ? ' on' : ''}`} style={hueVar(logHue(s.tag, tags))} aria-pressed={on} aria-busy={marks.pending.has(key) || undefined} disabled={!onToggle} aria-label={`${label}, ${longDay(picked.key)}: ${on ? 'marked' : 'not marked'}`} onClick={() => marks.toggle(key, s.tag, picked.n)}>
          <span className="tky-label"><b>{label}</b><small>{on ? 'Marked' : 'Not marked'}</small></span>
          <span className="tky-mark" aria-hidden="true"><Tick className="tky-tick"/></span>
        </button>;
        })}
    </div>
  </div>;
}
export function DaysHero({ sum, opts, today, onToggle }: HeroProps) {
    const observed = new Map(sum.series.map(d => [markKey(d.day, null), d.count > 0]));
    const marks = useHealthMarks(observed, onToggle, sum);
    const on = (n: number) => marks.isOn(markKey(keyAgo(today, n), null));
    const toggle = (n: number) => marks.toggle(markKey(keyAgo(today, n), null), null, n);
    const done = on(0), off = !onToggle;
    const mAge = ageOf(mondayOf(today), today);
    const days7 = Array.from({ length: 7 }, (_, i) => { const n = mAge - i; return { n, on: n >= 0 && on(n), future: n < 0 }; });
    const weekDone = days7.filter((d) => d.on).length;
    const g = opts.goal, target = g && g.per === 'week' && g.kind !== 'max' && g.target >= 1 ? Math.min(7, Math.round(g.target)) : 0;
    const week = target ? Array.from({ length: target }, (_, i) => ({ n: -1, on: i < weekDone, future: false })) : days7;
    const of = target || 7;
    const R = 46, C = 2 * Math.PI * R, gap = 10, seg = C / week.length - gap;
    const best = sum.best ?? 0;
    return <div className="tky tky-days" data-ro={onToggle ? undefined : ''}>
    <div className="tky-orb">
      <svg className="tky-week7" viewBox="0 0 100 100" aria-hidden="true">
        {week.map((d, i) => <circle key={i} cx="50" cy="50" r={R} className={`tky-seg${d.on ? ' on' : ''}${d.n === 0 ? ' today' : ''}${d.future ? ' future' : ''}`} strokeDasharray={`${seg.toFixed(2)} ${(C - seg).toFixed(2)}`} transform={`rotate(${-90 + (i * 360) / week.length + (gap / C) * 180} 50 50)`}/>)}
      </svg>
      <button type="button" {...keepKeyboard} className={`tky-big${done ? ' on' : ''}`} aria-pressed={done} disabled={off} aria-label={`Today: ${done ? 'done' : 'not done'} — ${weekDone > of ? `${weekDone} days this week, goal ${of}` : `${weekDone} of ${of} days this week`}`} onClick={() => toggle(0)}>
        <Tick className="tky-tick"/><span>{done ? 'Marked today' : 'Mark today'}</span>
      </button>
    </div>
    <span className="tky-weekword">{weekDone > of ? <><b>{weekDone}</b> days this week · goal {of}</> : <><b>{weekDone}</b> of {of} days this week</>}</span>
    
    <div className="tky-streak" hidden={!opts.modules?.includes('streaks')}>
      <b className="tky-count">{sum.streak}</b>
      <span>{sum.streak === 1 ? 'day in a row' : 'days in a row'}<small>{best > 0 ? (sum.streak > 0 && best <= sum.streak ? 'Longest so far' : `Best ${best}`) : 'No streak yet'}</small></span>
    </div>
    <div className="tky-dots" role="group" aria-label="The last seven days">
      {Array.from({ length: 7 }, (_, i) => 6 - i).map((n) => {
            const key = keyAgo(today, n), d = on(n);
            return <button key={key} type="button" {...keepKeyboard} className={`tky-dot${d ? ' on' : ''}${n === 0 ? ' today' : ''}`} aria-pressed={d} disabled={off} title={longDay(key)} aria-label={`${n === 0 ? 'Today' : n === 1 ? 'Yesterday' : longDay(key)}: ${d ? 'done' : 'not done'}`} onClick={() => toggle(n)}>
          <small>{LETTER[weekdayOf(key)]}</small><i><Tick className="tky-tick"/></i></button>;
        })}
    </div>
  </div>;
}

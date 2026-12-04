'use client';
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FACES, dayName, faceOf, localDay } from "../../tracker-format.ts";
import { HealthWeek } from "./health-week.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { hueHex } from "../../tool-palette.ts";
import { MoodFace } from "../tracker-kit.tsx";
import type { HeroProps } from "./types.ts";
import "./mood.css";
const hueOf = (n: number) => hueHex(faceOf(n)?.hue) ?? null;
const hueVar = (n: number): CSSProperties => ({ ['--tkmd-hue' as string]: hueOf(n) ?? 'var(--tk-accent)' });
const Face = ({ n, className }: {
    n: number;
    className?: string;
}) => <MoodFace n={n} className={`tkmd-face${className ? ` ${className}` : ''}`}/>;
export function MoodHero(p: HeroProps) {
    const { sum, opts, today, busy, onLog } = p;
    const by = new Map(sum.series.map((d) => [d.day, d]));
    const now = by.get(today);
    const [pending, setPending] = useState<{
        day: string;
        value: number;
        count: number;
        token: number;
        saved: boolean;
        read: HeroProps['sum'];
    } | null>(null);
    const sequence = useRef(0), inflight = useRef(new Set<string>());
    useEffect(() => {
        if (!pending?.saved)
            return;
        const observed = sum.series.find(d => d.day === pending.day);
        if (sum !== pending.read || (observed && observed.count > pending.count && observed.last === pending.value))
            setPending(null);
    }, [sum, pending]);
    const picked = pending?.day === today ? faceOf(pending.value) : now?.count ? faceOf(now.last) : null;
    const checkIn = (value: number) => {
        const key = JSON.stringify([today, value]);
        if (!onLog || inflight.current.has(key))
            return;
        inflight.current.add(key);
        const token = ++sequence.current;
        setPending({ day: today, value, count: now?.count ?? 0, token, saved: false, read: sum });
        void Promise.resolve().then<boolean | void>(() => onLog(value)).then(ok => {
            setPending(p => p?.token === token ? (ok === false ? null : { ...p, saved: true }) : p);
        }, () => setPending(p => p?.token === token ? null : p)).finally(() => inflight.current.delete(key));
    };
    const currentDay = localDay(p.now), current = today === currentDay;
    const day = dayName(today, currentDay);
    const off = !onLog || busy;
    const streak = opts.modules?.includes('streaks') && sum.streak > 1 ? sum.streak : 0;
    return <div className="tkmd" data-picked={picked ? 'yes' : undefined} data-ro={onLog ? undefined : ''}>
    <div className="tkmd-head">
      <h3 className="tkmd-title">{picked
            ? <>{day} · <b style={hueVar(picked.n)}>{picked.name}</b></>
            : !onLog ? `No check-in · ${day}` : current ? 'How are you today?' : `How did you feel${day === 'Yesterday' ? ' yesterday' : ` on ${day}`}?`}</h3>
      <span className="tkmd-sub">{!onLog ? (picked ? `Checked in${current ? ' today' : ` · ${day}`}` : `No check-in${current ? ' yet today' : ` · ${day}`}`)
            : picked ? 'Latest check-in · Tap a face to add another' : 'Tap the face that fits'}{streak ? <> · <b>{streak} days in a row</b></> : null}</span>
    </div>
    <div className="tkmd-row" role="group" aria-label={`Mood for ${day}`}>
      {FACES.map((f) => {
            const on = picked?.n === f.n;
            return <button key={f.n} type="button" {...keepKeyboard} className={`tkmd-pick${on ? ' on' : ''}`} style={hueVar(f.n)} disabled={off} aria-pressed={on} aria-busy={pending?.day === today && pending.value === f.n && !pending.saved || undefined} aria-label={`${f.name} (${f.n} of 5)`} title={onLog ? `Log ${f.name.toLowerCase()}` : f.name} onClick={() => checkIn(f.n)}>
          <Face n={f.n}/><small>{f.name}</small>
        </button>;
        })}
    </div>
    <Week {...p} today={currentDay}/>
  </div>;
}
function Week({ sum, today, opts }: HeroProps) {
    const first = new Date(`${today}T12:00:00`);
    first.setDate(first.getDate() - 6);
    const from = localDay(first.getTime() / 1000);
    const week = sum.series.filter(d => d.day >= from && d.day <= today && d.count);
    const n = week.reduce((a, d) => a + d.count, 0);
    const avg = n ? week.reduce((a, d) => a + d.total, 0) / n : null;
    const summary = avg === null ? 'No check-ins in 7 days'
        : `7-day average ${avg.toLocaleString(undefined, { maximumFractionDigits: 1 })} of 5 · ${n.toLocaleString()} ${n === 1 ? 'check-in' : 'check-ins'}`;
    return <HealthWeek sum={sum} opts={opts} today={today} mode="faces" summary={summary}/>;
}

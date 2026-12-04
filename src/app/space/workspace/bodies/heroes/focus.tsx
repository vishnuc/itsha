'use client';
import type { CSSProperties } from "react";
import { fmtNum, fmtValue } from "../../tracker-format.ts";
import { mondayOf, weekdayOf } from "../../tracker-insights.ts";
import { Val } from "../tracker-kit.tsx";
import { tagHue } from "../tracker-views.tsx";
import type { HeroProps } from "./types.ts";
import { HealthWeek } from "./health-week.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import "./focus.css";
const PERIOD: Record<string, string> = { day: 'today', week: 'this week', month: 'this month', year: 'this year', total: 'in total' };
const C = 120, R = 90, W = 16, CIRC = 2 * Math.PI * R;
const f1 = (n: number) => n.toFixed(1);
function parts(mins: number): [
    number,
    string
][] {
    const m = Math.max(0, Math.round(mins));
    if (m < 60)
        return [[m, 'min']];
    return m % 60 ? [[Math.floor(m / 60), 'h'], [m % 60, 'm']] : [[m / 60, 'h']];
}
type Part = {
    key: string;
    label: string;
    value: number;
    hue: string;
};
export function FocusHero(p: HeroProps) {
    const { sum, opts, tags, today } = p;
    const monday = mondayOf(today);
    const goal = sum.goal && sum.goal.kind !== 'max' && sum.goal.kind !== 'reach' && sum.goal.target > 0 ? sum.goal : null;
    const period = goal ? PERIOD[goal.per] : 'this week';
    const idx = sum.series.map((d, i) => (d.day <= today && (goal && sum.window
        ? d.at >= sum.window.from && (!Number.isFinite(sum.window.to) || d.at < sum.window.to) : d.day >= monday) ? i : -1)).filter(i => i >= 0);
    const fromSeries = idx.reduce((a, i) => a + sum.series[i].total, 0);
    const value = goal && sum.progress !== null ? sum.progress : fromSeries;
    const daily = sum.tagDaily ?? {};
    const names = [...tags, ...Object.keys(daily).filter(t => !tags.includes(t))];
    const subjects: Part[] = names.map(t => ({ key: t, label: t, value: idx.reduce((a, i) => a + (daily[t]?.[i] ?? 0), 0), hue: tagHue(t, tags) }));
    const other = Math.max(0, value - subjects.reduce((a, s) => a + s.value, 0));
    const uncategorized: Part = { key: '', label: 'No subject', value: other, hue: 'var(--ws-faint)' };
    const segs = [...subjects.filter(s => s.value > 0), ...(other > .000001 ? [uncategorized] : [])];
    const target = goal?.target ?? null, left = target ? Math.max(0, target - value) : 0;
    const whole = Math.max(target ?? 0, value, 1), pct = target ? Math.round(value / target * 100) : null;
    const daysLeft = goal?.per === 'week' ? 7 - weekdayOf(today) : null;
    const label = `${fmtValue(value, opts)} ${period}${target ? ` of ${fmtValue(target, opts)}` : ''}`;
    return <div className="tkfo">
    <div className="tkfo-dialbox">
      <Dial segs={segs} whole={whole} label={label}/>
      <div className="tkfo-mid">
        <b className="tkfo-num">{parts(value).map(([n, u]) => <span key={u}>{fmtNum(n, 0)}<small>{u}</small></span>)}</b>
        <span className="tkfo-of">{target ? `of ${fmtValue(target, opts)} ${period}` : period}</span>
        {pct !== null && <span className={`tkfo-pct${pct >= 100 ? ' met' : ''}`}>{pct >= 100 ? 'Goal reached' : `${pct}%`}</span>}
      </div>
    </div>
    
    <div className="tkfo-stats">
      <span><small>Today</small><b><Val text={fmtValue(sum.today, opts)}/></b></span>
      {target ? <>{left > 0
                ? <span><small>Left</small><b><Val text={fmtValue(left, opts)}/></b></span>
                : <span className="good"><small>Past the goal</small><b><Val text={`+${fmtValue(value - target, opts)}`}/></b></span>}
        {daysLeft !== null && daysLeft > 1 && (left > 0
                ? <span title={`About this much on each of the ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left reaches the goal`}><small>Per day</small><b><Val text={fmtValue(Math.ceil(left / daysLeft), opts)}/></b></span>
                : <span><small>Days left</small><b>{daysLeft}</b></span>)}</>
            : <span><small>This week</small><b><Val text={fmtValue(sum.stats?.week ?? fromSeries, opts)}/></b></span>}
    </div>
    {subjects.length > 0 && <ul className="tkfo-subjects" aria-label={`Time per subject ${period}`}>
      {[...subjects, ...(other > .000001 ? [uncategorized] : [])].map(s => <li key={s.key || '-'} className={s.value ? '' : 'none'} style={{ ['--tkfo-hue' as string]: s.hue } as CSSProperties}>
        <button type="button" {...keepKeyboard} aria-pressed={p.site === s.key} onClick={() => p.onSite?.(s.key)}>
          <i aria-hidden="true"/><span>{s.label}</span><b>{fmtValue(s.value, opts)}</b>
        </button>
      </li>)}
    </ul>}
    <HealthWeek sum={sum} opts={opts} today={today} start={monday} summary={fmtValue(sum.stats?.week ?? 0, opts)}/>
  </div>;
}
function Dial({ segs, whole, label }: {
    segs: Part[];
    whole: number;
    label: string;
}) {
    const gap = segs.length > 1 ? 2.2 : 0;
    const ticks = Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * 2 * Math.PI, major = i % 5 === 0, r1 = R + W / 2 + 6, r2 = r1 + (major ? 8 : 4.5);
        return <line key={i} x1={f1(C + r1 * Math.sin(a))} y1={f1(C - r1 * Math.cos(a))} x2={f1(C + r2 * Math.sin(a))} y2={f1(C - r2 * Math.cos(a))} className={major ? 'tkfo-tick major' : 'tkfo-tick'}/>;
    });
    const starts = segs.map((_, i) => segs.slice(0, i).reduce((a, s) => a + (s.value / whole) * CIRC, 0));
    return <svg className="tkfo-dial" viewBox="0 0 240 240" role="img" aria-label={label}>
    {ticks}
    <circle cx={C} cy={C} r={R - W / 2 - 1} className="tkfo-face"/>
    <circle cx={C} cy={C} r={R} className="tkfo-track"/>
    {segs.map((s, i) => {
            const len = Math.max(0, (s.value / whole) * CIRC - gap);
            return <circle key={s.key || '-'} cx={C} cy={C} r={R} className="tkfo-seg" stroke={s.hue} strokeDasharray={`${f1(len)} ${f1(CIRC)}`} strokeDashoffset={f1(-starts[i])} transform={`rotate(-90 ${C} ${C})`}/>;
        })}
  </svg>;
}

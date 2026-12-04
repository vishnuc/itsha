'use client';
import { useId } from "react";
import { Val } from "../tracker-kit.tsx";
import { clock, dayName, fmtNum, fmtValue } from "../../tracker-format.ts";
import { mondayOf, paceOf } from "../../tracker-insights.ts";
import type { ToolOptions } from "../../tools.ts";
import type { Summary } from "../tracker-views.tsx";
import type { HeroProps } from "./types.ts";
import { HealthWeek } from "./health-week.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import "./counts.css";
const PERIOD: Record<string, string> = { day: 'today', week: 'this week', month: 'this month', year: 'this year', total: 'so far' };
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = (key: string, days: number) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() + days); return ymd(d); };
const dayTotal = (sum: Summary, key: string) => sum.series.find((d) => d.day === key)?.total ?? 0;
function Held({ text, ghosts, className }: {
    text: string;
    ghosts: string[];
    className: string;
}) {
    return <b className={`tkc-held ${className}`}><Val text={text}/>
    {ghosts.map((g) => <span key={g} className="tkc-ghost" aria-hidden="true"><Val text={g}/></span>)}</b>;
}
export function TallyHero({ sum, opts, today, step, tally, onTap }: HeroProps) {
    const whole = sum.goal?.per === 'total';
    const pending = tally - (whole ? sum.progress ?? sum.total : sum.today);
    const todayNow = sum.today + pending, by = Math.max(1, step);
    const goal = sum.goal, have = goal ? (goal.per === 'total' ? tally : (sum.progress ?? 0) + pending) : 0;
    const max = goal?.kind === 'max', f = goal && goal.target > 0 ? have / goal.target : 0;
    const state = !goal ? null : max ? (have > goal.target ? 'over' : 'under') : f >= 1 ? 'met' : 'going';
    const facts: {
        k: string;
        v: string;
    }[] = whole
        ? [{ k: 'Today', v: fmtValue(todayNow, opts) }, { k: 'This week', v: fmtValue((sum.stats?.week ?? 0) + pending, opts) }]
        : [{ k: 'Yesterday', v: fmtValue(dayTotal(sum, shift(today, -1)), opts) }, { k: 'This week', v: fmtValue((sum.stats?.week ?? 0) + pending, opts) }];
    if (sum.stats?.bestDay)
        facts.push({ k: 'Best day', v: fmtValue(Math.max(sum.stats.bestDay.value, todayNow), opts) });
    const minus = Math.min(by, todayNow);
    return <div className="tkc-tally" data-state={state ?? undefined}>
    <span className="tkc-kicker">{whole ? 'In total' : 'Today'}{opts.unit ? ` · ${opts.unit}` : ''}</span>
    <b className="tkc-tallynum" data-long={fmtValue(tally, opts, true).length > 7 || undefined} aria-live="polite">{fmtValue(tally, opts, true)}</b>
    {goal && <div className="tkc-goal">
      <span className="tkc-of">{max ? 'limit' : 'of'} {fmtValue(goal.target, opts)} {PERIOD[goal.per]}</span>
      <span className="tkc-line" role="img" aria-label={`${fmtValue(have, opts)} of ${fmtValue(goal.target, opts)} ${PERIOD[goal.per]}`}>
        <i style={{ width: `${clamp01(f) * 100}%` }}/>
        {state === 'met' && <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5"/><path d="M6 10.4l2.7 2.7L14.2 7.4"/></svg>}
      </span>
    </div>}
    {onTap && <div className="tkc-pad">
      <button type="button" className="tkc-minus" {...keepKeyboard} disabled={!onTap || todayNow <= 0} onClick={() => onTap?.(-minus)} aria-label={`Take ${fmtValue(minus || by, opts)} off`} title={`−${fmtNum(minus || by, 2)}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg></button>
      <button type="button" className="tkc-plus" {...keepKeyboard} disabled={!onTap} onClick={() => onTap?.(by)} aria-label={`Add ${fmtValue(by, opts)}`} title={`+${fmtNum(by, 2)}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
        {by > 1 && <small>+{fmtNum(by, 2)}</small>}</button>
      <span className="tkc-padspace" aria-hidden="true"/>
    </div>}
    <dl className="tkc-facts">{facts.map((x) => <div key={x.k}><dt>{x.k}</dt><dd><Val text={x.v}/></dd></div>)}</dl>
  </div>;
}
const CUPS = /cup|coffee|tea|glass|drink|can/i;
const ICON_MAX = 12;
export function LimitHero(p: HeroProps) {
    const { sum, opts, latestToday } = p;
    const goal = sum.goal;
    if (!goal)
        return null;
    const used = sum.progress ?? 0, target = goal.target, left = target - used;
    const state = used > target ? 'over' : used === target ? 'at' : 'under';
    const period = PERIOD[goal.per];
    const status = state === 'over' ? `Over by ${fmtValue(-left, opts)}` : state === 'at' ? `At the limit ${period}` : `${fmtValue(left, opts)} left ${period}`;
    const icons = target > 0 && target <= ICON_MAX;
    return <div className="tkc-limit" data-state={state}>
    <div className="tkc-limithead">
      <p className="tkc-used"><Held text={fmtValue(used, { ...opts, unit: '' })} ghosts={[...new Set([target, Math.max(0, target - 1)].map((v) => fmtValue(v, { ...opts, unit: '' })))]} className="tkc-usednum"/>
        <span>of {fmtValue(target, opts)}</span></p>
      <span className="tkc-status">{status}</span>
    </div>
    {icons ? <Tokens p={p} used={used} target={target}/>
            : <Meter p={p} used={used} target={target}/>}
    {goal.per === 'day' && <LimitWeek sum={sum} opts={opts} target={target} today={p.today}/>}
    
    <p className="tkc-note">{latestToday ? `Last logged at ${clock(latestToday.at)}` : 'Nothing logged today'}</p>
  </div>;
}
function Tokens({ p, used, target }: {
    p: HeroProps;
    used: number;
    target: number;
}) {
    const cup = CUPS.test(p.opts.unit ?? '');
    const slots = Math.ceil(target), over = Math.max(0, Math.ceil(used) - slots);
    const shownOver = Math.min(over, 6), extra = over - shownOver;
    return <div className="tkc-tokens" role="img" aria-label={`${fmtValue(used, p.opts)} of ${fmtValue(target, p.opts)}`}>
    {Array.from({ length: slots + shownOver }, (_, i) => {
            const f = clamp01(used - i);
            return <span key={i} className={`tkc-slot${f > 0 ? ' on' : ''}${i >= slots ? ' over' : ''}`} aria-hidden="true">{cup ? <Cup f={f}/> : <Token f={f}/>}</span>;
        })}
    {extra > 0 && <span className="tkc-more">+{extra}</span>}
  </div>;
}
function Cup({ f }: {
    f: number;
}) {
    const id = useId();
    const body = 'M6 9 H30 V28 Q30 37 21 37 H15 Q6 37 6 28 Z';
    return <svg viewBox="0 0 40 44" aria-hidden="true">
    <defs><clipPath id={id}><path d={body}/></clipPath></defs>
    <path d={body} className="tkc-cupglass"/>
    {f > 0 && <rect x="0" y={37 - 28 * f} width="40" height="40" className="tkc-cupfill" clipPath={`url(#${id})`}/>}
    <path d={body} className="tkc-cupline"/>
    <path d="M30 14 H33 Q37.5 14 37.5 19 V21 Q37.5 27 31 27 H30" className="tkc-cupline"/>
    <path d="M3 41 H33" className="tkc-cupline"/>
  </svg>;
}
function Token({ f }: {
    f: number;
}) {
    const id = useId();
    return <svg viewBox="0 0 40 40" aria-hidden="true">
    <defs><clipPath id={id}><rect x="4" y="4" width="32" height="32" rx="11"/></clipPath></defs>
    <rect x="4" y="4" width="32" height="32" rx="11" className="tkc-cupglass"/>
    {f > 0 && <rect x="0" y={36 - 32 * f} width="40" height="40" className="tkc-cupfill" clipPath={`url(#${id})`}/>}
    <rect x="4" y="4" width="32" height="32" rx="11" className="tkc-cupline"/>
  </svg>;
}
function Meter({ p, used, target }: {
    p: HeroProps;
    used: number;
    target: number;
}) {
    const { opts } = p;
    const scale = Math.max(target * 1.25, used) || 1, at = target / scale;
    return <div className="tkc-meter" role="img" aria-label={`${fmtValue(used, opts)} of ${fmtValue(target, opts)}`}>
    <span className="tkc-meterbar">
      <i style={{ width: `${(Math.min(used, target) / scale) * 100}%` }}/>
      {used > target && <i className="over" style={{ left: `${at * 100}%`, width: `${((used - target) / scale) * 100}%` }}/>}
      <b style={{ left: `${at * 100}%` }}/>
    </span>
    <span className="tkc-meterlabels"><small>0</small><small style={{ left: `${at * 100}%` }}>Limit {fmtValue(target, opts)}</small></span>
  </div>;
}
function LimitWeek({ sum, opts, target, today }: {
    sum: Summary;
    opts: ToolOptions;
    target: number;
    today: string;
}) {
    const days = sum.series.filter(d => d.day >= shift(today, -6) && d.day <= today && d.count > 0);
    const under = days.filter(d => d.total <= target).length;
    return <HealthWeek sum={sum} opts={opts} today={today} goal={target} summary={days.length ? `${under} of ${days.length} logged days within limit` : 'No days logged'}/>;
}
export function CollectionHero({ sum, opts, today, now }: HeroProps) {
    const goal = sum.goal;
    if (!goal)
        return null;
    const have = sum.progress ?? 0, target = goal.target, f = target > 0 ? have / target : 0, left = Math.max(0, target - have);
    const done = have >= target, pace = paceOf(sum, today);
    const w = sum.window, daysLeft = w && Number.isFinite(w.to) ? Math.max(0, Math.ceil((w.to - now) / 86400)) : null;
    const share = w && Number.isFinite(w.to) && w.to > w.from ? clamp01((new Date(`${today}T12:00:00`).getTime() / 1000 - w.from) / (w.to - w.from)) : null;
    const kicker = goal.per === 'year' && w ? `${new Date(w.from * 1000).getFullYear()} goal`
        : goal.per === 'month' && w ? `${new Date(w.from * 1000).toLocaleDateString([], { month: 'long' })} goal` : 'Goal';
    const headline = done ? 'Goal complete' : pace === null ? `${fmtValue(left, opts)} to go` : pace === 0 ? 'On pace'
        : `${fmtValue(Math.abs(pace), opts)} ${pace > 0 ? 'ahead of' : 'behind'} a steady pace`;
    const R = 50, C = 2 * Math.PI * R;
    const mark = share !== null && !done ? share * 2 * Math.PI - Math.PI / 2 : null;
    return <div className="tkc-coll" data-state={done ? 'done' : pace !== null && pace < 0 ? 'behind' : 'on'}>
    <div className="tkc-colltop">
      <div className="tkc-ring" role="img" aria-label={`${fmtValue(have, opts)} of ${fmtValue(target, opts)} ${PERIOD[goal.per]}${pace !== null && !done ? `; ${headline}` : ''}`}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r={R} className="tkc-rtrack"/>
          {f > 0 && <circle cx="60" cy="60" r={R} className="tkc-rarc" strokeDasharray={`${(C * clamp01(f)).toFixed(2)} ${C.toFixed(2)}`} transform="rotate(-90 60 60)"/>}
          {mark !== null && <g className="tkc-rpace"><title>Where a steady pace would be today</title>
            <line x1={60 + (R - 10) * Math.cos(mark)} y1={60 + (R - 10) * Math.sin(mark)} x2={60 + (R + 10) * Math.cos(mark)} y2={60 + (R + 10) * Math.sin(mark)}/></g>}
        </svg>
        <span className="tkc-ringmid"><b>{fmtValue(have, opts, true)}<small>/{fmtValue(target, opts, true)}</small></b>
          <span>{fmtValue(target, opts).replace(fmtValue(target, opts, true), '').trim() || 'done'}</span></span>
      </div>
      <div className="tkc-collwords">
        <span className="tkc-kicker">{kicker}</span>
        <b className="tkc-pace">{headline}</b>
        <span className="tkc-sub">{done ? `${fmtValue(have, opts, true)} of ${fmtValue(target, opts)}${have > target ? ` · ${fmtValue(have - target, opts)} extra` : ''}`
            : `${fmtValue(left, opts)} to go${daysLeft !== null ? ` · ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left` : ''}`}</span>
        
        {daysLeft !== null && <span className="tkc-sub">{done ? 'Goal reached in this period' : needed(left, daysLeft)}</span>}
        {share !== null && <span className={`tkc-legend${mark === null ? ' off' : ''}`} aria-hidden={mark === null}><i />Steady pace today</span>}
      </div>
    </div>
  </div>;
}
function needed(left: number, days: number): string {
    if (days <= 0)
        return 'The goal window ends today';
    const perDay = left / days;
    if (perDay >= 1)
        return `About ${fmtNum(perDay, perDay < 10 ? 1 : 0)} a day to finish`;
    if (perDay * 7 >= 1)
        return `About ${fmtNum(perDay * 7, 1)} a week to finish`;
    return `About one every ${Math.round(1 / perDay)} days to finish`;
}
export function TotalHero({ sum, opts, today }: HeroProps) {
    const streak = opts.modules?.includes('streaks');
    const range = sum.series.length, avg = range ? sum.total / range : 0;
    const best = sum.stats?.bestDay;
    return <div className="tkc-total">
    <div className="tkc-totaltop">
      <span className="tkc-kicker">Today</span>
      <b className="tkc-totalnum"><Val text={fmtValue(sum.today, opts)}/></b>
      {streak && <div className="tkc-row"><span className="tkc-streak">{sum.streak > 0 ? `${sum.streak}-day streak` : 'No streak yet'}</span></div>}
    </div>
    <HealthWeek sum={sum} opts={opts} today={today} start={mondayOf(today)} summary={fmtValue(sum.stats?.week ?? 0, opts)}/>
    <div className="tkc-tiles">
      <div className="tkc-tile"><small>Last {range} days</small><b><Val text={fmtValue(sum.total, opts)}/></b></div>
      <div className="tkc-tile"><small>Average per calendar day</small><b><Val text={fmtValue(Math.round(avg * 10) / 10, opts)}/></b></div>
      <div className="tkc-tile"><small>Best day</small><b>{best ? <Val text={fmtValue(best.value, opts)}/> : '–'}</b><span>{best ? dayName(best.day, today) : '\u00a0'}</span></div>
    </div>
  </div>;
}

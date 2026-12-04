'use client';
import { clock, dayName, fmtValue, localDay } from "../../tracker-format.ts";
import { HealthWeek } from "./health-week.tsx";
import { Val } from "../tracker-kit.tsx";
import type { Entry } from "../tracker-views.tsx";
import type { HeroProps } from "./types.ts";
import "./sleep.css";
const DAY = 1440;
const C = 130, R = 100, W = 15;
const minuteOf = (ts: number) => { const d = new Date(ts * 1000); return d.getHours() * 60 + d.getMinutes(); };
const at = (m: number, r: number) => { const a = (m / DAY) * 2 * Math.PI; return [C + r * Math.sin(a), C - r * Math.cos(a)] as const; };
const f1 = (n: number) => n.toFixed(1);
function arc(a: number, b: number, r: number) {
    const span = (((b - a) % DAY) + DAY) % DAY;
    const [x1, y1] = at(a, r), [x2, y2] = at(a + span, r);
    return `M${f1(x1)} ${f1(y1)} A${r} ${r} 0 ${span > DAY / 2 ? 1 : 0} 1 ${f1(x2)} ${f1(y2)}`;
}
const nightName = (e: Entry, today: string) => dayName(localDay(e.at), today);
export function SleepHero(p: HeroProps) {
    const { sum, opts, today } = p;
    const byTime = [...sum.entries, ...(sum.latest ? [sum.latest] : [])].filter((e) => e.value !== null).sort((a, b) => b.at - a.at);
    const night = byTime[0] ?? null;
    const goal = sum.goal?.per === 'day' && sum.goal.kind !== 'max' && sum.goal.target > 0 ? sum.goal.target : null;
    const mins = night?.value ?? 0;
    const pct = goal ? Math.round((mins / goal) * 100) : null;
    const mods = opts.modules ?? [];
    const times = mods.includes('duration') || !!night?.from, rated = mods.includes('rating') || !!night?.rating;
    const span = night?.from ? Math.max(0, Math.round((night.at - night.from) / 60)) : 0;
    const label = night
        ? `${nightName(night, today)}: ${fmtValue(mins, opts)} logged${night.from ? `, ${clock(night.from)} to ${clock(night.at)}` : ''}${pct !== null ? `, ${pct}% of ${fmtValue(goal!, opts)}` : ''}`
        : 'No sleep entries yet';
    return <div className="tksl">
    <div className="tksl-dialbox">
      <Dial night={night} span={span} label={label}/>
      <div className="tksl-mid">
        {night ? <>
          <span className="tksl-when">{nightName(night, today)}</span>
          <b className="tksl-num"><Val text={fmtValue(mins, opts)}/></b>
          {pct !== null && <span className="tksl-goal">{pct}% of your {fmtValue(goal!, opts)} goal</span>}
        </> : <>
          <span className="tksl-when">No sleep entries</span>
          <b className="tksl-num none">–</b>
          {goal !== null && <span className="tksl-goal">Goal {fmtValue(goal, opts)}</span>}
        </>}
      </div>
    </div>
    <p className="tksl-source">{night ? (night.from ? (span > DAY ? 'Logged interval · more than 24 hours' : 'Logged interval') : 'Duration only · no clock times') : p.onLog ? 'Enter clock times or a duration below' : 'No recorded sleep entries'}</p>
    
    {times || rated ? <div className="tksl-times">
      {times ? <>
        <span className="tksl-time"><Moon /><small>From</small><b>{night?.from ? clock(night.from) : '–'}</b></span>
        <span className="tksl-time"><Sun /><small>To</small><b>{night?.from ? clock(night.at) : '–'}</b></span>
      </> : null}
      {rated ? <span className="tksl-time rate"><span className="tksl-stars" role="img" aria-label={night?.rating ? `Rated ${night.rating} of 5` : 'Not rated'}>
        {[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= (night?.rating ?? 0) ? 'on' : ''} aria-hidden="true">★</i>)}</span><small>Rating</small></span> : null}
    </div> : null}
    <HealthWeek {...p} goal={goal} summary={weekAverage(sum, opts, today)}/>
  </div>;
}
function Dial({ night, span, label }: {
    night: Entry | null;
    span: number;
    label: string;
}) {
    const from = night?.from ? minuteOf(night.from) : null, to = night?.from ? minuteOf(night.at) : null;
    const ticks = Array.from({ length: 24 }, (_, h) => {
        const major = h % 6 === 0, [x1, y1] = at(h * 60, R + W / 2 + 5), [x2, y2] = at(h * 60, R + W / 2 + (major ? 14 : 10));
        return <line key={h} x1={f1(x1)} y1={f1(y1)} x2={f1(x2)} y2={f1(y2)} className={major ? 'tksl-tick major' : 'tksl-tick'}/>;
    });
    const hour = (h: number) => new Date(2024, 0, 1, h).toLocaleTimeString([], { hour: 'numeric' });
    return <svg className="tksl-dial" viewBox="0 0 260 260" role="img" aria-label={label}>
    <circle cx={C} cy={C} r={R} className="tksl-track"/>
    {ticks}
    <text x={C} y={C - R + W / 2 + 16} className="tksl-hour">{hour(0)}</text>
    <text x={C} y={C + R - W / 2 - 14} className="tksl-hour">{hour(12)}</text>
    {from !== null && span > 0 && <>
      {span >= DAY ? <circle cx={C} cy={C} r={R} className="tksl-arc"/> : <>
        <path d={arc(from, to!, R)} className="tksl-arc"/>
        <Cap m={from} kind="moon"/>
        <Cap m={to!} kind="sun"/>
      </>}
    </>}
  </svg>;
}
function Cap({ m, kind }: {
    m: number;
    kind: 'moon' | 'sun';
}) {
    const [x, y] = at(m, R);
    return <g className={`tksl-cap ${kind}`} transform={`translate(${f1(x)} ${f1(y)})`}>
    <circle r="12.5"/>
    {kind === 'moon' ? <path d="M2.6 -6.2 A6.6 6.6 0 1 0 6.3 3 A5.2 5.2 0 0 1 2.6 -6.2 Z" className="tksl-glyph"/>
            : <g className="tksl-glyph"><circle r="3.4"/>{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} x1="0" y1="-5.6" x2="0" y2="-7.6" transform={`rotate(${a})`}/>)}</g>}
  </g>;
}
const Moon = () => <svg className="tksl-ico" viewBox="-8 -8 16 16" aria-hidden="true"><path d="M2.6 -6.2 A6.6 6.6 0 1 0 6.3 3 A5.2 5.2 0 0 1 2.6 -6.2 Z"/></svg>;
const Sun = () => <svg className="tksl-ico sun" viewBox="-8 -8 16 16" aria-hidden="true"><circle r="3.2"/>{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} x1="0" y1="-5.2" x2="0" y2="-7.2" transform={`rotate(${a})`}/>)}</svg>;
function weekAverage(sum: HeroProps['sum'], opts: HeroProps['opts'], today: string) {
    const first = new Date(`${today}T12:00:00`);
    first.setDate(first.getDate() - 6);
    const from = localDay(first.getTime() / 1000);
    const logged = sum.series.filter(d => d.day >= from && d.day <= today && d.count > 0);
    if (!logged.length)
        return 'No logged days';
    const avg = logged.reduce((n, d) => n + d.total, 0) / logged.length;
    return `Average ${fmtValue(avg, opts)} · ${logged.length} logged ${logged.length === 1 ? 'day' : 'days'}`;
}

'use client';
import { useId, type CSSProperties } from "react";
import { fillKind, fmtValue } from "../../tracker-format.ts";
import { mondayOf } from "../../tracker-insights.ts";
import { HealthWeek } from "./health-week.tsx";
import { Val } from "../tracker-kit.tsx";
import type { HeroProps } from "./types.ts";
import "./fill.css";
const PERIOD: Record<string, string> = { day: 'today', week: 'this week', month: 'this month', year: 'this year', total: 'so far' };
export function FillHero(p: HeroProps) {
    const { sum, opts } = p;
    const goal = sum.goal;
    if (!goal)
        return null;
    const at = sum.progress ?? 0, pct = goal.target > 0 ? at / goal.target : 0, left = Math.max(0, goal.target - at);
    const kind = fillKind(opts);
    const pic = kind === 'water' ? <Bottle pct={pct}/> : <Dial pct={pct}/>;
    const label = `${Math.round(pct * 100)}% of ${fmtValue(goal.target, opts)} ${PERIOD[goal.per]}`;
    const streak = opts.modules?.includes('streaks') ? (sum.streak > 0 ? `${sum.streak}-day streak` : 'No streak yet') : null;
    const pctText = `${Math.round(pct * 100)}%`;
    return <div className="tkf" data-kind={kind}>
    <div className="tkf-top">
      <div className="tkf-pic" role="img" aria-label={label}>{pic}</div>
      <div className="tkf-words">
        <span className="tkf-pct">{pctText}</span>
        <b className="tkf-num"><Val text={fmtValue(at, opts)}/></b>
        <span className="tkf-of">of {fmtValue(goal.target, opts)} {PERIOD[goal.per]}</span>
        <Ghosted className={`tkf-left${left ? '' : ' done'}`} text={left ? `${fmtValue(left, opts)} to go` : 'Goal reached'} ghosts={[`${fmtValue(goal.target, opts)} to go`, 'Goal reached']}/>
        {streak && <span className="tkf-line"><span className="tkf-streak">{streak}</span></span>}
      </div>
    </div>
    {goal.per === 'day' || goal.per === 'week' ? <HealthWeek {...p} mode={goal.per === 'day' ? 'rings' : 'bars'} goal={goal.per === 'day' ? goal.target : null} start={goal.per === 'week' ? mondayOf(p.today) : undefined}/> : null}
  </div>;
}
function Ghosted({ text, ghosts, className }: {
    text: string;
    ghosts: string[];
    className?: string;
}) {
    return <span className={`tkf-stack${className ? ` ${className}` : ''}`}><span>{text}</span>
    {ghosts.map((g) => <span key={g} className="tkf-ghost" aria-hidden="true">{g}</span>)}</span>;
}
function Bottle({ pct }: {
    pct: number;
}) {
    const id = useId();
    const f = Math.max(0, Math.min(1, pct));
    const y = 150 - f * 116;
    const body = 'M40 12 H60 V22 Q60 28 68 32 Q86 40 86 60 V138 Q86 154 70 154 H30 Q14 154 14 138 V60 Q14 40 32 32 Q40 28 40 22 Z';
    const wave = (d: number) => `M${-100 + d} 0 q12.5 -2.2 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 V200 H${-100 + d} Z`;
    return <svg className="tkf-bottle" viewBox="0 0 100 160" aria-hidden="true">
    <defs><clipPath id={`${id}c`}><path d={body}/></clipPath></defs>
    <path d={body} className="tkf-glass"/>
    <g clipPath={`url(#${id}c)`}>
      <g className="tkf-level" style={{ transform: `translateY(${y}px)` } as CSSProperties}>
        <path d={wave(12)} fill="var(--tk-accent)"/>
      </g>
    </g>
    <path d={body} className="tkf-outline"/>
    <rect x="38" y="4" width="24" height="10" rx="3" className="tkf-cap"/>
  </svg>;
}
function Dial({ pct }: {
    pct: number;
}) {
    const R = 42, C = 2 * Math.PI * R, f = Math.max(0, pct);
    return <svg className="tkf-dial" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r={R} className="tkf-track"/>
    <circle cx="50" cy="50" r={R} className="tkf-arc" strokeDasharray={`${(C * Math.min(1, f)).toFixed(2)} ${C.toFixed(2)}`} transform="rotate(-90 50 50)"/>
    {f > 1 && <circle cx="50" cy="50" r={R} className="tkf-arc lap" strokeDasharray={`${(C * Math.min(1, f - 1)).toFixed(2)} ${C.toFixed(2)}`} transform="rotate(-90 50 50)"/>}
  </svg>;
}

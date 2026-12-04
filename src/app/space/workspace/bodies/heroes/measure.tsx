'use client';
import type { CSSProperties } from "react";
import { keepKeyboard } from "../../phone-viewport.ts";
import { clock, dayName, fmtChange, fmtValue, localDay } from "../../tracker-format.ts";
import { Spark, Val } from "../tracker-kit.tsx";
import { tagHue } from "../tracker-views.tsx";
import type { HeroProps } from "./types.ts";
import "./measure.css";
export function MeasureHero(p: HeroProps) {
    const { sum, opts, today } = p;
    const now = sum.latest?.value ?? null;
    const goal = sum.goal?.kind === 'reach' ? sum.goal : null;
    const st = sum.stats;
    const chip = (label: string, v: number | null | undefined) => {
        if (v === null || v === undefined)
            return <span className="tkm-chip" data-tone="flat"><small>{label}</small><span className="tkm-none">–</span></span>;
        return <span className="tkm-chip" data-tone="flat"><small>{label}</small>{v === 0 ? 'No change' : fmtChange(v, opts)}</span>;
    };
    const when = sum.latest ? `${dayName(localDay(sum.latest.at), today)} at ${clock(sum.latest.at)}` : null;
    if (now === null)
        return <div className="tkm">
    <div className="tkm-plain"><b className="tkm-num none">–</b><div className="tkm-spark"><div className="tkm-sparknone"/></div></div>
    <div className="tkm-chips">{chip('7 days', null)}{chip('30 days', null)}{chip('90 days', null)}</div>
    <p className="tkm-note">No readings yet{goal ? ` · goal ${fmtValue(goal.target, opts)}` : ''}</p>
  </div>;
    return <div className="tkm">
    {goal && sum.start !== null ? <Gauge p={p} now={now} start={sum.start} target={goal.target}/>
            : <div className="tkm-plain"><b className="tkm-num"><Val text={fmtValue(now, opts)}/></b>
          <div className="tkm-spark" role="img" aria-label="Recent logged readings"><Spark values={sum.series.slice(-30).map((d) => (d.count ? d.last : null))}/><small className="tkm-range">Recent logged readings</small></div></div>}
    <div className="tkm-chips">{chip('7 days', st?.change7)}{chip('30 days', st?.change30)}{chip('90 days', st?.change90)}</div>
    <p className="tkm-note">
      {when ? `Last logged ${/^(?:Today|Yesterday)\b/.test(when) ? when.charAt(0).toLowerCase() + when.slice(1) : when}` : 'No readings yet'}</p>
  </div>;
}
function Gauge({ p, now, start, target }: {
    p: HeroProps;
    now: number;
    start: number;
    target: number;
}) {
    const { sum, opts } = p;
    const span = start - target;
    const f = sum.reached ? 1 : span === 0 ? 0 : Math.max(0, Math.min(1, (start - now) / span));
    const R = 80, cx = 100, cy = 96, L = Math.PI * R;
    const angle = Math.PI * (1 - f), mx = cx + R * Math.cos(angle), my = cy - R * Math.sin(angle);
    const arc = `M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy}`;
    return <div className="tkm-gauge" role="img" aria-label={`${fmtValue(now, opts)}: ${Math.round(f * 100)}% of the way from ${fmtValue(start, opts)} to ${fmtValue(target, opts)}`}>
    <div className="tkm-dial">
      <svg viewBox="0 0 200 112" aria-hidden="true">
        <path d={arc} className="tkm-track"/>
        <path d={arc} className="tkm-arc" strokeDasharray={`${(L * f).toFixed(2)} ${L.toFixed(2)}`}/>
        <circle cx={mx} cy={my} r="9" className="tkm-mark"/>
      </svg>
      <div className="tkm-mid"><b className="tkm-num"><Val text={fmtValue(now, opts)}/></b></div>
    </div>
    <span className="tkm-togo">{sum.reached ? 'Goal reached' : `${fmtValue(sum.left ?? 0, opts)} to go`}</span>
    <div className="tkm-ends"><span><small>Start</small>{fmtValue(start, opts)}</span><span className="tkm-done"><small>Done</small>{Math.round(f * 100)}%</span><span><small>Goal</small>{fmtValue(target, opts)}</span></div>
  </div>;
}
export function SitesHero(p: HeroProps) {
    const { sum, opts, tags, site, onSite, today } = p;
    const by = new Map((sum.tagStats ?? []).map(t => [t.tag, t]));
    const names = [...new Set([...tags, ...(sum.tagStats ?? []).map(t => t.tag)])];
    const picked = site ?? names[0] ?? null;
    if (!names.length)
        return <div className="tkm"><p className="tkm-note">No measurement sites configured.</p></div>;
    return <div className="tkm-sites-wrap">
    <p className="tkm-selection">{p.onLog ? <>Logging to <b>{picked}</b></> : <>Selected site · <b>{picked}</b></>} · 30-day view</p>
    <div className="tkm-sites" role="group" aria-label="Measurement sites">
    {names.map(name => {
            const t = by.get(name), latest = t?.latest;
            const series = sum.tagSeries?.[name] ?? [];
            const on = name === picked;
            return <button key={name} type="button" {...keepKeyboard} aria-pressed={on} className={`tkm-site${on ? ' on' : ''}`} style={{ ['--tkk-hue' as string]: tagHue(name, tags) } as CSSProperties} onClick={() => onSite?.(name)}>
        <span className="tkm-site-name"><i aria-hidden="true"/>{name}</span>
        <b>{latest ? <Val text={fmtValue(latest.value, opts)}/> : <span className="tkm-none">No reading</span>}</b>
        <span className="tkm-site-foot"><span>{!latest ? (p.onLog ? 'Choose this site to log' : 'No entries') : t?.change === null || t?.change === undefined ? 'Not enough readings for a change' : t.change === 0 ? 'No change in 30 days' : `${fmtChange(t.change, opts)} in 30 days`}</span>
          <small>{latest ? dayName(localDay(latest.at), today) : 'Not measured yet'}</small></span>
        <Spark values={series.slice(-30).map(x => x.last)}/>
      </button>;
        })}
    </div>
  </div>;
}

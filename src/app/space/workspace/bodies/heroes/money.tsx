'use client';
import { useId, type CSSProperties } from "react";
import { isCurrency } from "../../tracker-format.ts";
import { formatMoney as fmtValue } from "../tracker-money.ts";
import { splitEmoji } from "../../tool-palette.ts";
import type { ToolOptions } from "../../tools.ts";
import { Donut } from "../tracker-kit.tsx";
import { tagHue, type Summary } from "../tracker-views.tsx";
import type { HeroProps } from "./types.ts";
import "./money.css";
const PERIOD: Record<string, string> = { day: 'today', week: 'this week', month: 'this month', year: 'this year', total: 'so far' };
const DAY = 86400;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const shortDate = (s: number, now: number) => {
    const d = new Date(s * 1000), y = new Date(now * 1000).getFullYear() !== d.getFullYear();
    return d.toLocaleDateString([], { day: 'numeric', month: 'short', ...(y ? { year: 'numeric' } : {}) });
};
const rangeWords = (n: number) => (n <= 1 ? 'today' : `the last ${n} days`);
const spentWord = (o: ToolOptions) => (o.value === 'amount' || isCurrency(o.unit ?? '') || !(o.unit ?? '').trim() ? 'spent' : 'used');
function MoneyVal({ text, className }: {
    text: string;
    className?: string;
}) {
    return <span className={`tkk-val${className ? ` ${className}` : ''}`}>{text}</span>;
}
function Big({ value, word, tone, ghost }: {
    value: string;
    word?: string;
    tone?: 'over' | 'good';
    ghost?: string;
}) {
    return <b className="tkmo-num" data-tone={tone}>
    {ghost ? <span className="tkmo-stack"><MoneyVal text={value}/><MoneyVal className="tkmo-ghost" text={ghost}/></span> : <MoneyVal text={value}/>}
    {word && <span className="tkmo-word">{word}</span>}</b>;
}
function Ghosted({ text, ghosts, className }: {
    text: string;
    ghosts: string[];
    className?: string;
}) {
    return <span className={`tkmo-stack${className ? ` ${className}` : ''}`}><span>{text}</span>
    {ghosts.map((g) => <span key={g} className="tkmo-ghost" aria-hidden="true">{g}</span>)}</span>;
}
function periodTags(sum: Summary, from: number, to: number) {
    const inside = sum.series.map((d) => d.at >= from && d.at < to);
    const rows = Object.entries(sum.tagDaily ?? {}).map(([tag, days]) => ({ tag, value: days.reduce((n, v, i) => n + (inside[i] ? v : 0), 0) }));
    return rows.filter((r) => r.value > 0.004).sort((a, b) => b.value - a.value);
}
export function BudgetHero({ sum, opts, tags, now }: HeroProps) {
    const goal = sum.goal;
    if (!goal)
        return null;
    const target = goal.target, spent = sum.progress ?? 0, left = sum.left ?? target - spent;
    const over = left < -0.004, atLimit = !over && Math.abs(left) <= 0.004 && target > 0;
    const used = target > 0 ? spent / target : 0;
    const win = sum.window;
    const elapsed = win && win.to > win.from ? clamp01((now - win.from) / (win.to - win.from)) : null;
    const daysLeft = win ? Math.max(1, Math.ceil((win.to - now) / DAY)) : 0;
    const projected = elapsed !== null && elapsed > 0.2 ? spent / elapsed : null;
    const risk = !over && !atLimit && projected !== null && projected > target;
    const ahead = elapsed !== null && elapsed > 0.2 ? target * elapsed - spent : null;
    const state = over ? 'over' : atLimit ? 'full' : risk ? 'risk' : 'ok';
    const period = PERIOD[goal.per];
    const allowance = daysLeft > 1 && goal.per !== 'day' && left > 0 ? Math.floor((left / daysLeft) * 100) / 100 : null;
    const chips = win && sum.tagDaily ? periodTags(sum, win.from, win.to).slice(0, 3) : [];
    const firstIn = win ? sum.series.find((d) => d.at >= win.from && d.at < win.to) : undefined;
    const partial = !!win && !!sum.series.length && sum.series[0].at > win.from;
    const chipsHead = partial && firstIn ? `Top since ${shortDate(firstIn.at, now)}` : `Top ${period}`;
    const bar = `${Math.round(used * 100)}% of ${fmtValue(target, opts)} net ${spentWord(opts)} ${period}`;
    return <div className="tkmo tkmo-budget" data-state={state}>
    <div className="tkmo-head">
      <Big value={fmtValue(Math.abs(left), opts)} word={over ? 'over' : 'left'} tone={over ? 'over' : undefined}/>
      <span className="tkmo-of">of {fmtValue(target, opts)} {period}</span>
    </div>

    <div className="tkmo-barwrap" role="img" aria-label={`${bar}${elapsed !== null ? `, ${Math.round(elapsed * 100)}% of the ${goal.per} gone` : ''}`}>
      {elapsed !== null && goal.per !== 'total' && <span className="tkmo-today" style={{ left: `clamp(22px, ${elapsed * 100}%, calc(100% - 22px))` } as CSSProperties} aria-hidden="true"><em>Today</em></span>}
      <div className="tkmo-bar" aria-hidden="true">
        <i style={{ width: `${clamp01(used) * 100}%` }} className={used > 0 ? undefined : 'none'}/>
      </div>
      <div className="tkmo-ends" aria-hidden="true">
        <span>{win && goal.per !== 'total' ? shortDate(win.from, now) : ''}</span><b>{Math.round(used * 100)}% net {spentWord(opts)}</b><span>{win && goal.per !== 'total' ? shortDate(win.to - 1, now) : ''}</span></div>
    </div>

    <div className="tkmo-facts">
      <span><small>{spentWord(opts) === 'spent' ? 'Net spent' : 'Net used'}</small><b>{fmtValue(spent, opts)}</b></span>
      {(allowance !== null || (win && goal.per !== 'day' && goal.per !== 'total')) && <span><small>Per day</small><b>{allowance !== null ? fmtValue(allowance, opts) : '–'}</b></span>}
      {win && goal.per !== 'day' && goal.per !== 'total' && <span><small>Days left</small><b>{daysLeft}</b></span>}
    </div>

    <p className="tkmo-pace" data-state={state}>
      {over ? `${fmtValue(-left, opts)} over the limit ${period}`
            : atLimit ? `Limit reached ${period}`
                : risk ? `Projected ${fmtValue(Math.round(projected!), opts)} by ${shortDate(win!.to - 1, now)}, ${fmtValue(Math.round(projected! - target), opts)} over`
                    : spent < 0 ? `${fmtValue(Math.abs(spent), opts)} net refunded ${period}`
                        : spent === 0 ? `No net ${spentWord(opts) === 'spent' ? 'spending' : 'usage'} ${period}`
                            : ahead !== null && ahead >= 0 ? `On pace, ${fmtValue(Math.round(ahead * 100) / 100, opts)} under the expected spend`
                                : allowance !== null ? `${fmtValue(allowance, opts)} a day for the ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`
                                    : `${fmtValue(left, opts)} available ${period}`}
    </p>

    
    {chips.length > 0 && <div className="tkmo-cats">
      <small className="tkmo-label">{chipsHead}</small>
      <ul>{chips.map((c) => {
                const { icon, label } = splitEmoji(c.tag);
                return <li key={c.tag} style={{ ['--tkk-hue' as string]: tagHue(c.tag, tags) } as CSSProperties} title={`${c.tag} · ${fmtValue(c.value, opts)}`}>
          {icon ? <span className="tkmo-ic" aria-hidden="true">{icon}</span> : <i aria-hidden="true"/>}
          <span className="tkmo-catname">{label}</span><b>{fmtValue(c.value, opts)}</b>
        </li>;
            })}</ul>
    </div>}
  </div>;
}
export function SavingsHero({ sum, opts, now, step, onLog, busy }: HeroProps) {
    const goal = sum.goal;
    const days = sum.series.slice(-30);
    if (!goal)
        return null;
    const saved = sum.progress ?? 0, target = goal.target, pct = target > 0 ? saved / target : 0;
    const left = Math.max(0, target - saved), done = target > 0 && saved >= target;
    const n = sum.series.length, added = sum.series.reduce((a, d) => a + d.total, 0);
    const perDay = n ? added / n : 0;
    const firstDepositDay = sum.series.find(d => d.count > 0)?.at;
    const historyReady = sum.count >= 3 && n >= 7 && firstDepositDay !== undefined && now - firstDepositDay >= 6 * DAY;
    const pace = !done && perDay > 0 && left > 0 && historyReady ? paceWords(saved, left, perDay, sum.window, now, opts) : null;
    const tap = onLog && step > 0 ? () => onLog(step) : undefined;
    const label = `${fmtValue(saved, opts)} saved, ${Math.round(pct * 100)}% of ${fmtValue(target, opts)}`;
    const jar = <Jar pct={pct} done={done}/>;
    const status = !sum.count ? (sum.latest || sum.entries?.length ? `No entries over ${rangeWords(n)}` : onLog ? 'Add your first entry below' : 'No entries yet') : pace ?? (done ? 'Target met' : perDay <= 0 ? 'Net deposits are not positive in this range' : !historyReady ? 'More history will build a pace estimate' : 'No near-term estimate');
    const maxDay = Math.max(...days.map((d) => Math.abs(d.total)), 0) || 1;
    return <div className="tkmo tkmo-save" data-state={done ? 'done' : 'ok'}>
    <div className="tkmo-row">
      {tap
            ? <button type="button" className="tkmo-pic" onClick={tap} disabled={busy} aria-label={`Add ${fmtValue(step, opts)} — ${label}`} title={`Add ${fmtValue(step, opts)}`}>
            {jar}<span className="tkmo-add" aria-hidden="true"><bdi dir="ltr">+{fmtValue(step, opts)}</bdi></span></button>
            : <div className="tkmo-pic" role="img" aria-label={label}>{jar}</div>}
      <div className="tkmo-words">
        <small className="tkmo-label">{goal.per === 'total' ? 'Saved' : `Saved ${PERIOD[goal.per]}`}</small>
        <Big value={fmtValue(saved, opts)} ghost={fmtValue(Math.max(saved, target), opts)}/>
        <Ghosted className="tkmo-of" text={`of ${fmtValue(target, opts)} · ${Math.round(pct * 100)}%`} ghosts={[`of ${fmtValue(target, opts)} · 100%`]}/>
        <Ghosted className={`tkmo-togo${done ? ' done' : ''}`} ghosts={[`${fmtValue(target, opts)} to go`, `${fmtValue(target, opts)} past the goal`]} text={done ? (saved > target ? `${fmtValue(Math.round((saved - target) * 100) / 100, opts)} past the goal` : 'Goal reached') : `${fmtValue(left, opts)} to go`}/>
        <span className="tkmo-line"><span className="tkmo-when">{status}</span></span>
      </div>
    </div>
    {days.length > 1 && sum.count > 0 && <div className="tkmo-deposits">
      <div className="tkmo-dbars" role="img" aria-label={`${fmtValue(added, opts)} net added over ${rangeWords(n)}${days.some(d => d.total < 0) ? "; muted bars are net withdrawals" : ""}`}>
        {days.map((d) => <i key={d.day} data-negative={d.total < 0 || undefined} title={`${d.day} · ${fmtValue(d.total, opts)}`} style={{ height: `${d.total !== 0 ? (Math.abs(d.total) / maxDay) * 100 : 0}%` }}/>)}
      </div>
      <span className="tkmo-dsum">{added !== 0
                ? <><b>{fmtValue(added, opts)}</b> net over {rangeWords(n)}{perDay > 0 ? ` · about ${fmtValue(Math.round(perDay * 7 * 100) / 100, opts)} a week` : ''}</>
                : `Net ${fmtValue(0, opts)} over ${rangeWords(n)}`}</span>
    </div>}
  </div>;
}
function paceWords(saved: number, left: number, perDay: number, win: Summary['window'], now: number, opts: ToolOptions): string | null {
    const reach = now + Math.ceil(left / perDay) * DAY;
    const day = (t: number) => shortDate(t, now).replace(/ /g, "\u00a0");
    if (win && reach > win.to)
        return `On pace for ${fmtValue(Math.round((saved + perDay * Math.max(0, (win.to - now) / DAY)) * 100) / 100, opts)} by ${day(win.to - 1)}`;
    return reach - now <= 3650 * DAY ? `At this rate, around ${day(reach)}` : null;
}
function Jar({ pct, done }: {
    pct: number;
    done: boolean;
}) {
    const id = useId();
    const f = clamp01(pct);
    const y = 142 - f * 100;
    const body = 'M32 30 H88 Q104 30 106 48 V128 Q106 144 90 144 H30 Q14 144 14 128 V48 Q16 30 32 30 Z';
    return <svg className="tkmo-jar" viewBox="0 0 120 150" aria-hidden="true">
    <defs><clipPath id={`${id}c`}><path d={body}/></clipPath></defs>
    <path d={body} className="tkmo-glass"/>
    <g clipPath={`url(#${id}c)`}>
      <g className="tkmo-level" style={{ transform: `translateY(${y}px)` } as CSSProperties}>
        <rect x="0" y="0" width="120" height="160" fill="var(--tk-accent)"/>
        {f > 0 && <rect x="0" y="0" width="120" height="2.5" className="tkmo-surface"/>}
      </g>
      <rect x="22" y="44" width="7" height="88" rx="3.5" className="tkmo-shine"/>
    </g>
    {[0.25, 0.5, 0.75].map((q) => <line key={q} x1="96" x2="104" y1={142 - q * 100} y2={142 - q * 100} className="tkmo-tick"/>)}
    <path d={body} className="tkmo-outline"/>
    <rect x="28" y="8" width="64" height="18" rx="5" className="tkmo-lid"/>
    {done && <g className="tkmo-badge"><circle cx="100" cy="20" r="13"/><path d="M94 20.5l4 4 8-9"/></g>}
  </svg>;
}
type Part = {
    key: string;
    label: string;
    icon: string | null;
    value: number;
    hue: string;
};
function spendParts(sum: Summary, tags: string[]): Part[] {
    const named = sum.tags.filter((t) => Math.abs(t.value) > 0.004).sort((a, b) => Math.abs(b.value) - Math.abs(a.value)), keep = named.length <= 6 ? 6 : 5;
    const top: Part[] = named.slice(0, keep).map((t) => ({ key: t.tag, ...splitEmoji(t.tag), value: t.value, hue: tagHue(t.tag, tags) }));
    const rest = named.slice(keep).reduce((n, t) => n + t.value, 0);
    if (Math.abs(rest) > 0.004)
        top.push({ key: '·other', label: `${named.length - keep} more`, icon: null, value: rest, hue: 'var(--ws-muted)' });
    const loose = sum.total - named.reduce((n, t) => n + t.value, 0);
    if (Math.abs(loose) > 0.004)
        top.push({ key: '·none', label: 'No category', icon: null, value: loose, hue: 'var(--ws-faint)' });
    return top;
}
export function SpendHero({ sum, opts, tags, onLog }: HeroProps) {
    const parts = spendParts(sum, tags);
    const n = sum.series.length, total = sum.total;
    const signed = parts.some(p => p.value < 0);
    const perDay = n ? total / n : 0;
    const range = rangeWords(n);
    const avgNote = sum.count > 0 ? (n > 1 ? `Net ${fmtValue(Math.round(perDay * 100) / 100, opts)} a day over ${range}` : null) : (sum.latest || sum.entries?.length ? `No entries over ${range}` : onLog ? 'Add your first entry below' : 'No entries yet');
    const st = sum.stats;
    const weekDiff = st && st.lastWeekSoFar !== undefined ? st.week - st.lastWeekSoFar : null;
    return <div className="tkmo tkmo-spend">
    <div className="tkmo-head">
      <small className="tkmo-label">Today</small>
      <Big value={fmtValue(Math.abs(sum.today), opts)} word={sum.today < 0 ? 'net refunded' : sum.today === 0 ? spentWord(opts) : `net ${spentWord(opts)}`}/>
      {avgNote && <span className="tkmo-of">{avgNote}</span>}
      {sum.count > 0 && st && n >= 7 && <span className="tkmo-week">Net this week <b>{fmtValue(st.week, opts)}</b>{weekDiff !== null && (st.week !== 0 || st.lastWeekSoFar !== 0) && <em data-dir={Math.abs(weekDiff) < 0.005 ? 'flat' : weekDiff > 0 ? 'up' : 'down'}>
        {Math.abs(weekDiff) < 0.005 ? 'Same as this time last week' : `${fmtValue(Math.abs(Math.round(weekDiff * 100) / 100), opts)} ${weekDiff > 0 ? 'more' : 'less'} than this time last week`}</em>}</span>}
    </div>
    {signed && <p className="tkmo-note">Category totals include refunds.</p>}
    {parts.length > 0
            ? <div className="tkmo-split">
          {!signed && <SpendRing parts={parts} total={total} opts={opts} range={range}/>}
          <ul className="tkmo-legend">{parts.map((p) => <li key={p.key} style={{ ['--tkk-hue' as string]: p.hue } as CSSProperties}>
            {p.icon ? <span className="tkmo-ic" aria-hidden="true">{p.icon}</span> : <i aria-hidden="true"/>}
            <span className="tkmo-catname">{p.label}</span><b>{fmtValue(p.value, opts)}</b>{!signed && total > 0 && <><small>{Math.round((p.value / total) * 100)}%</small>
            <u aria-hidden="true" style={{ width: `${(p.value / total) * 100}%` }}/></>}
          </li>)}</ul>
        </div>
            : null}
  </div>;
}
function SpendRing({ parts, total, opts, range }: {
    parts: Part[];
    total: number;
    opts: ToolOptions;
    range: string;
}) {
    const words = parts.map(p => `${p.label}: ${fmtValue(p.value, opts)}`).join(', ');
    return <div className="tkmo-ring" role="img" aria-label={`${fmtValue(total, opts)} over ${range}${words ? `: ${words}` : ''}`}>
    <Donut size={190} parts={parts} center={<><b><MoneyVal text={fmtValue(total, opts)}/></b><small>{range}</small></>}/>
  </div>;
}

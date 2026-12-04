'use client';
import type { ReactNode } from "react";
import { type ToolOptions } from "../tools.ts";
import { FACES, averageClock, dayName, faceOf, fmtChange, fmtMinutes, fmtValue, minutesClock, type TrackerLook } from "../tracker-format.ts";
import { dayValue, goalDays, pack, paceOf, weekPair, weekdayOf, weekdayPattern } from "../tracker-insights.ts";
import { hueHex, splitEmoji } from "../tool-palette.ts";
import { Card, Delta, HourStrip, Legend, MoodFace, Ring, Tile, Val, WeekBars } from "./tracker-kit.tsx";
import { logHue, tagHue, type Entry, type Summary } from "./tracker-views.tsx";
import { WEEKDAY_LETTERS, rangeWords } from "./tracker-history.tsx";
export type StatsProps = {
    sum: Summary;
    opts: ToolOptions;
    look: TrackerLook;
    days: number;
    today: string;
    tags: string[];
    entries: Entry[];
    timer?: boolean;
};
const WEEKDAY_LONG = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString([], { weekday: 'long' }));
const WEEKDAY_SHORT = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString([], { weekday: 'short' }));
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const vsLast = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : null);
export function StatsPage(p: StatsProps) {
    const { sum } = p;
    const empty = !sum.count && !sum.entries?.length;
    if (empty)
        return <div className="tkp"><Card><p className="tkp-empty">Nothing logged in {rangeWords(p.days)}, so there is nothing to count yet.</p></Card></div>;
    return <div className="tkp">
    <div className="tkk-tiles">{tiles(p)}</div>
    <div className="tkp-grid">{pack(cards(p)).map((c) => <div key={c.key} className={`tkp-cell${c.wide ? ' wide' : ''}`}>{c.node}</div>)}</div>
  </div>;
}
type Slot = {
    key: string;
    wide?: boolean;
    node: ReactNode;
};
function tiles(p: StatsProps): ReactNode[] {
    const { sum, opts, look, days, today, entries } = p;
    const st = sum.stats, fmt = (v: number) => fmtValue(v, opts);
    const n = sum.series.length || days, avg = sum.total / n;
    const streak = (label = 'Current streak') => <Tile key="streak" label={label} value={`${sum.streak} ${sum.streak === 1 ? 'day' : 'days'}`} sub={(sum.best ?? 0) > sum.streak ? `Best ${sum.best} ${sum.best === 1 ? 'day' : 'days'}` : sum.streak ? 'Longest so far' : undefined}/>;
    const best = st?.bestDay ? <Tile key="best" label="Best day" value={fmt(st.bestDay.value)} sub={dayName(st.bestDay.day, today)}/> : null;
    const week = st ? <Tile key="week" label="This week so far" value={fmt(st.week)} sub={deltaSub(st.week, st.lastWeekSoFar, look === 'limit' || look === 'budget' || look === 'spend' ? 'down' : 'up')}/> : null;
    const hits = goalDays(sum.series, sum.goal, sum.sums);
    if (p.timer) {
        const active = sum.series.filter((s) => s.count).length, avgSession = sum.count ? sum.total / sum.count : 0;
        return [
            <Tile key="total" label="Total time" value={fmt(sum.total)} sub={`in ${rangeWords(days)}`}/>,
            <Tile key="sessions" label="Sessions" value={String(sum.count)} sub={active ? `${Math.round((sum.count / active) * 10) / 10} a day you used it` : undefined}/>,
            <Tile key="avg" label="Average session" value={sum.count ? fmt(avgSession) : '–'} sub={sum.longest ? `Longest ${fmt(sum.longest)}` : undefined}/>,
            streak()
        ];
    }
    const parts = look === 'sites' ? (sum.tagStats ?? []).filter((t) => t.latest) : [];
    if (parts.length > 1) {
        const moved = parts.filter((t) => t.change);
        const net = Math.round(moved.reduce((a, t) => a + (t.change ?? 0), 0) * 100) / 100;
        const big = moved.reduce<(typeof parts)[number] | null>((b, t) => (!b || Math.abs(t.change!) > Math.abs(b.change!) ? t : b), null);
        const last = sum.latest ? localKey(sum.latest.at) : null, named = last === null ? '–' : dayName(last, today);
        const lastDay = last === null || named === 'Today' || named === 'Yesterday' ? named : new Date(`${last}T12:00:00`).toLocaleDateString([], { day: 'numeric', month: 'short' });
        return [
            <Tile key="net" label="Total change" value={moved.length ? fmtChange(net, opts) : '–'} sub={`across ${parts.length} ${parts.length === 1 ? "part" : "parts"}`}/>,
            <Tile key="big" label="Biggest change" value={big ? fmtChange(big.change, opts) : '–'} sub={big?.tag}/>,
            <Tile key="days" label="Days measured" value={sum.series.filter((s) => s.count).length} sub={`in ${rangeWords(days)}`}/>,
            <Tile key="last" label="Last measured" value={lastDay} sub={last === null ? undefined : `${parts.filter((t) => localKey(t.latest!.at) === last).length} of ${parts.length} ${parts.length === 1 ? "part" : "parts"}`}/>
        ];
    }
    switch (look) {
        case 'measure':
        case 'sites': return [
            <Tile key="latest" label="Latest" value={sum.latest?.value !== null && sum.latest ? fmt(sum.latest.value) : '–'} sub={sum.latest ? dayName(localKey(sum.latest.at), today) : undefined}/>,
            <Tile key="c30" label="30-day change" value={st?.change30 === null || !st ? '–' : fmtChange(st.change30, opts) || 'level'}/>,
            <Tile key="low" label="Lowest" value={st?.low ? fmt(st.low.value) : '–'} sub={st?.low ? dayName(localKey(st.low.at), today) : undefined}/>,
            <Tile key="high" label="Highest" value={st?.high ? fmt(st.high.value) : '–'} sub={st?.high ? dayName(localKey(st.high.at), today) : undefined}/>
        ];
        case 'sleep': {
            const nights = entries.filter((e) => e.from && e.value !== null);
            const bed = averageClock(nights.map((e) => e.from!)), wake = averageClock(nights.map((e) => e.at));
            const mins = nights.map((e) => e.value!);
            const longest = nights.reduce<(typeof nights)[number] | null>((a, e) => !a || e.value! > a.value! ? e : a, null);
            return [
                <Tile key="avg" label="Average night" value={mins.length ? fmtMinutes(mins.reduce((a, b) => a + b, 0) / mins.length) : '–'} sub={`${mins.length} ${mins.length === 1 ? "night" : "nights"} logged`}/>,
                <Tile key="bed" label="Usual bedtime" value={bed === null ? '–' : minutesClock(bed)}/>,
                <Tile key="wake" label="Usual wake-up" value={wake === null ? '–' : minutesClock(wake)}/>,
                longest ? <Tile key="best" label="Longest night" value={fmt(longest.value!)} sub={dayName(localKey(longest.at), today)}/> : <Tile key="best" label="Longest night" value="–"/>
            ];
        }
        case 'mood': {
            const faces = sum.series.filter((s) => s.count && s.last !== null).map((s) => s.last!);
            const m = faces.length ? faces.reduce((a, b) => a + b, 0) / faces.length : null, f = faceOf(m);
            const good = faces.filter((v) => v >= 4).length;
            return [
                <Tile key="avg" label="Average mood" value={f ? <><MoodFace n={f.n} className="tks-tileface"/>{m!.toFixed(1)}</> : '–'} sub={f?.name}/>,
                <Tile key="days" label="Days logged" value={faces.length} sub={`of ${sum.series.length}`}/>,
                <Tile key="good" label="Good days" value={`${pct(good, faces.length)}%`} sub="Good or great"/>,
                streak()
            ];
        }
        case 'habits': {
            const t = sum.tagStats ?? [], ticks = t.reduce((a, x) => a + x.total, 0), slots = t.length * sum.series.length || 1;
            const top = [...t].sort((a, b) => b.best - a.best)[0];
            return [
                <Tile key="rate" label="Completion" value={`${pct(ticks, slots)}%`} sub={`${ticks} of ${slots} ticks`}/>,
                <Tile key="today" label="Done today" value={`${t.filter((x) => x.done).length}/${t.length}`}/>,
                <Tile key="streak" label="Longest streak" value={top ? `${top.best} ${top.best === 1 ? "day" : "days"}` : '–'} sub={top ? splitEmoji(top.tag).label : undefined}/>,
                <Tile key="now" label="Running now" value={t.filter((x) => x.streak > 0).length} sub={t.filter((x) => x.streak > 0).length === 1 ? 'habit on a streak' : 'habits on a streak'}/>
            ];
        }
        case 'log': {
            const keys = sum.series.map((s) => s.day), counts = logCounts(sum, keys);
            const any = keys.filter((_, i) => Object.values(sum.tagDaily ?? {}).some((xs) => xs[i] > 0)).length;
            const last = [...sum.series].reverse().find((s) => s.count);
            return [
                <Tile key="days" label="Days logged" value={any} sub={`of ${keys.length}`}/>,
                <Tile key="top" label="Most logged" value={counts[0] ? splitEmoji(counts[0].t).label : '–'} sub={counts[0] ? `${counts[0].n} ${counts[0].n === 1 ? "day" : "days"}` : undefined}/>,
                <Tile key="items" label="Different items" value={counts.filter((c) => c.n).length}/>,
                <Tile key="last" label="Last logged" value={last ? dayName(last.day, today) : '–'}/>
            ];
        }
        case 'days': {
            const done = sum.series.filter((s) => s.count).length;
            return [
                <Tile key="done" label="Days done" value={done} sub={`of ${sum.series.length} · ${pct(done, sum.series.length)}%`}/>,
                streak(),
                <Tile key="best" label="Best streak" value={`${sum.best ?? 0} ${(sum.best ?? 0) === 1 ? "day" : "days"}`}/>,
                <Tile key="week" label="This week so far" value={st ? `${st.week} of ${weekdayOf(today) + 1}` : '–'} sub={st ? deltaSub(st.week, st.lastWeekSoFar, 'up') : undefined}/>
            ];
        }
        case 'budget': {
            const g = sum.goal!, spent = sum.progress ?? 0, left = sum.left ?? g.target - spent;
            const win = sum.window, now = Date.now() / 1000;
            const daysLeft = win ? Math.max(1, Math.ceil((win.to - now) / 86400)) : 1;
            const elapsed = win ? Math.max(0.03, Math.min(1, (now - win.from) / (win.to - win.from))) : 1;
            return [
                <Tile key="left" label={left >= 0 ? 'Left to spend' : 'Over budget'} value={fmt(Math.abs(left))} sub={`of ${fmt(g.target)}`}/>,
                <Tile key="spent" label="Spent so far" value={fmt(spent)} sub={`${pct(spent, g.target)}% of the budget`}/>,
                <Tile key="allow" label="Daily allowance" value={left > 0 ? fmt(Math.floor((left / daysLeft) * 100) / 100) : '–'} sub={`${daysLeft} ${daysLeft === 1 ? "day" : "days"} to go`}/>,
                <Tile key="proj" label="At this pace" value={fmt(Math.round(spent / elapsed))} sub={spent / elapsed > g.target ? 'Over by the end' : 'Under by the end'}/>
            ];
        }
        case 'savings': {
            const g = sum.goal, saved = sum.progress ?? sum.total, deposits = entries.filter((e) => (e.value ?? 0) > 0);
            const perDay = sum.total / n, togo = g ? Math.max(0, g.target - saved) : 0;
            const eta = g && togo > 0 && perDay > 0 ? new Date(Date.now() + (togo / perDay) * 86400000) : null;
            return [
                <Tile key="saved" label="Saved" value={fmt(saved)} sub={g ? `${pct(saved, g.target)}% of ${fmt(g.target)}` : undefined}/>,
                <Tile key="togo" label="To go" value={g ? fmt(togo) : '–'}/>,
                <Tile key="avg" label="Average deposit" value={deposits.length ? fmt(deposits.reduce((a, e) => a + (e.value ?? 0), 0) / deposits.length) : '–'} sub={`${deposits.length} ${deposits.length === 1 ? "deposit" : "deposits"}`}/>,
                <Tile key="eta" label="At this pace" value={!g ? '–' : togo <= 0 ? 'Reached' : eta ? eta.toLocaleDateString([], { month: 'short', year: 'numeric' }) : '–'} sub={togo > 0 && eta ? 'Goal reached by' : undefined}/>
            ];
        }
        case 'collection': {
            const g = sum.goal, have = sum.progress ?? sum.total, pace = paceOf(sum, today);
            const rated = entries.filter((e) => e.rating);
            return [
                <Tile key="have" label={g?.per === 'month' ? 'This month' : g?.per === 'year' ? 'This year' : 'So far'} value={fmt(have)} sub={g ? `of ${fmt(g.target)}` : undefined}/>,
                <Tile key="pace" label="Schedule" value={pace === null ? '–' : pace === 0 ? 'On track' : `${Math.abs(pace)} ${pace > 0 ? 'ahead' : 'behind'}`} sub={pace ? (pace > 0 ? 'of a steady pace' : 'a steady pace') : undefined}/>,
                <Tile key="rating" label="Average rating" value={rated.length ? `★ ${(rated.reduce((a, e) => a + (e.rating ?? 0), 0) / rated.length).toFixed(1)}` : '–'} sub={rated.length ? `${rated.length} rated` : undefined}/>,
                <Tile key="range" label={`In ${days === 365 ? 'the year' : `${days} days`}`} value={fmt(sum.total)}/>
            ];
        }
        case 'limit': {
            const worst = sum.series.reduce((m, s) => (s.total > m.total ? s : m), sum.series[0]);
            return [
                <Tile key="avg" label="Daily average" value={fmt(avg)} sub={sum.goal ? `Limit ${fmt(sum.goal.target)}` : undefined}/>,
                <Tile key="kept" label="Days under" value={hits ? `${hits.met} of ${hits.days}` : '–'} sub={hits ? `${pct(hits.met, hits.days)}%` : undefined}/>,
                <Tile key="worst" label="Most in a day" value={worst ? fmt(worst.total) : '–'} sub={worst?.count ? dayName(worst.day, today) : undefined}/>,
                week ?? <Tile key="w" label="This week so far" value="–"/>
            ];
        }
        default: {
            const first: ReactNode[] = [<Tile key="avg" label="Daily average" value={fmt(avg)} sub={`over ${rangeWords(days)}`}/>];
            if (hits && sum.goal?.per !== 'day')
                first.push(<Tile key="hits" label="Days at goal" value={`${hits.met} of ${hits.days}`} sub={`${pct(hits.met, hits.days)}%`}/>);
            else if (hits && week)
                first.push(week);
            else
                first.push(<Tile key="total" label="Total" value={fmt(sum.total)} sub={rangeWords(days)}/>);
            if (best)
                first.push(best);
            first.push(p.opts.modules?.includes('streaks') ? streak() : week && !first.includes(week) ? week : <Tile key="logged" label="Days logged" value={sum.series.filter((s) => s.count).length}/>);
            if (first.length < 4)
                first.push(<Tile key="days" label="Days logged" value={sum.series.filter((s) => s.count).length} sub={`of ${sum.series.length}`}/>);
            return first.slice(0, 4);
        }
    }
}
function deltaSub(now: number, before: number | undefined, good: 'up' | 'down'): ReactNode {
    const v = before === undefined ? null : vsLast(now, before);
    if (v === null)
        return 'Nothing to compare yet';
    return <Delta text={`${Math.abs(v)}% vs last week`} dir={v > 0 ? 'up' : v < 0 ? 'down' : 'flat'} good={good}/>;
}
function cards(p: StatsProps): Slot[] {
    const { sum, look, entries } = p;
    const out: Slot[] = [];
    const add = (key: string, ok: unknown, node: ReactNode, wide = false) => {
        if (ok)
            out.push({ key, wide, node });
    };
    const categories = !!sum.tagDaily && Object.keys(sum.tagDaily).length > 0 && sum.sums && look !== 'habits' && look !== 'log';
    if (look === 'measure') {
        add('change', sum.stats, <ChangeCard {...p}/>);
        add('reach', sum.goal?.kind === 'reach' && sum.progress !== null, <GoalReachCard {...p}/>);
    }
    add('sites', look === 'sites' && (sum.tagStats ?? []).some((t) => t.latest), <SitesCard {...p}/>, true);
    add('night', look === 'sleep' && entries.filter((e) => e.from && e.value !== null).length >= 2, <NightCard {...p}/>);
    add('mix', look === 'mood' && sum.series.some((s) => s.count && s.last !== null), <MoodMix {...p}/>);
    add('rates', look === 'habits' && (sum.tagStats ?? []).length > 0, <HabitRates {...p}/>);
    add('rates', look === 'log' && Object.keys(sum.tagDaily ?? {}).length > 0, <LogRates {...p}/>);
    add('pace', look === 'collection' && sum.goal, <PaceCard {...p}/>);
    add('goal', (look === 'savings' || look === 'budget') && sum.goal, <GoalRing {...p}/>);
    add('hits', sum.goal?.per === 'day' && sum.goal.kind !== 'reach' && look !== 'sleep' && goalDays(sum.series, sum.goal, sum.sums), <HitCard {...p}/>);
    add('week', sum.sums && look !== 'log' && look !== 'habits' && look !== 'collection' && sum.stats, <WeekCard {...p}/>);
    add('weekday', look !== 'measure' && look !== 'sites' && look !== 'collection' && weekdayValues(p).values.some((v) => v !== null && v > 0), <WeekdayCard {...p}/>);
    add('cats', categories && sum.tags.some((t) => t.value > 0), <CategoryCard {...p}/>);
    add('hours', sum.hours?.some((h) => h > 0) && look !== 'sleep', <HoursCard {...p}/>);
    add('big', (look === 'spend' || look === 'budget' || look === 'savings') && entries.some((e) => (e.value ?? 0) > 0), <BiggestCard {...p}/>);
    return out;
}
function HitCard({ sum, opts, days }: StatsProps) {
    const hits = goalDays(sum.series, sum.goal, sum.sums)!, g = sum.goal!;
    const limit = g.kind === 'max';
    const met = (d: (typeof sum.series)[number]) => (dayValue(d, sum.sums) ?? 0) >= g.target;
    const ordered = [...sum.series].sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : 0);
    if (ordered.length && !met(ordered[ordered.length - 1]))
        ordered.pop();
    let goalStreak = 0;
    for (let i = ordered.length - 1; i >= 0 && met(ordered[i]); i--)
        goalStreak++;
    return <Card title={limit ? 'Staying under' : 'Days at goal'}>
    <div className="tks-ringrow">
      <Ring pct={hits.met / (hits.days || 1)} size={96} thick={11}><b>{pct(hits.met, hits.days)}%</b><small>of days</small></Ring>
      <div className="tks-ringtext">
        <b>{hits.met} of {hits.days} {hits.days === 1 ? "day" : "days"}</b>
        <span>{limit ? `at or under ${fmtValue(g.target, opts)}` : `reached ${fmtValue(g.target, opts)}`} in {rangeWords(days)}</span>
        {!limit && goalStreak > 0 && <span>At goal <b>{goalStreak} {goalStreak === 1 ? 'day' : 'days'}</b> in a row</span>}
      </div>
    </div>
  </Card>;
}
function WeekCard({ sum, opts, today, look }: StatsProps) {
    const st = sum.stats!;
    const pair = weekPair(sum.series, sum.sums, today);
    const max = Math.max(...pair.now.map((v) => v ?? 0), ...pair.before.map((v) => v ?? 0), 0) || 1;
    const dow = weekdayOf(today), fewer = look === 'limit' || look === 'budget' || look === 'spend';
    const before = st.lastWeekSoFar, v = before === undefined ? null : vsLast(st.week, before);
    const days = dow === 6 ? 'All of last week' : dow === 0 ? `Last ${WEEKDAY_LONG[0]}` : `${WEEKDAY_SHORT[0]}–${WEEKDAY_SHORT[dow]} last week`;
    const haveBefore = pair.before.some((x) => x !== null);
    return <Card title="This week so far">
    <div className="tks-pair">
      <div><small>{dow === 0 ? 'Today' : `${WEEKDAY_SHORT[0]}–${WEEKDAY_SHORT[dow]}`}</small><b><Val text={fmtValue(st.week, opts)}/></b></div>
      {before !== undefined && <div><small>{days}</small><b className="muted"><Val text={fmtValue(before, opts)}/></b></div>}
      {v !== null && <Delta text={`${Math.abs(v)}%`} dir={v > 0 ? 'up' : v < 0 ? 'down' : 'flat'} good={fewer ? 'down' : 'up'}/>}
    </div>
    {haveBefore && <div className="tks-duo" aria-hidden="true">{pair.now.map((x, i) => <div key={i}>
      <span><i className="before" style={{ height: `${((pair.before[i] ?? 0) / max) * 100}%` }}/><i style={{ height: `${((x ?? 0) / max) * 100}%` }} className={x === null ? 'future' : i === dow ? 'today' : undefined}/></span>
      <small>{WEEKDAY_LETTERS[i]}</small>
    </div>)}</div>}
    {haveBefore && <p className="tkp-keys"><span><i className="tkh-swatch"/>This week</span><span><i className="tkh-swatch before"/>Last week</span><span><i className="tkh-swatch today"/>Today so far</span></p>}
  </Card>;
}
function weekdayValues({ sum, opts, look, tags }: StatsProps) {
    const habits = Math.max(1, (sum.tagStats ?? []).length || tags.length);
    const series = look === 'habits' ? sum.series.map((d) => ({ ...d, total: d.total / habits }))
        : look === 'log' ? sum.series.map((d) => ({ ...d, total: d.count ? 1 : 0 }))
            : look === 'sleep' ? sum.series.filter((d) => d.count) : sum.series;
    const values = weekdayPattern(series, sum.sums).map((w) => w.avg);
    const share = look === 'habits' || look === 'log' || look === 'days';
    const fmt = look === 'mood' ? (v: number) => faceOf(v)?.face ?? ''
        : share ? (v: number) => `${Math.round(v * 100)}%`
            : opts.value === 'minutes' ? (v: number) => (v >= 60 ? `${+(v / 60).toFixed(1)}h` : `${Math.round(v)}m`)
                : opts.value === 'amount' ? (v: number) => fmtValue(Math.round(v), opts)
                    : (v: number) => fmtValue(v, opts, true);
    return { values, fmt, spend: look === 'limit' || look === 'budget' || look === 'spend' };
}
function WeekdayCard(p: StatsProps) {
    const { look } = p;
    const { values, fmt, spend } = weekdayValues(p);
    const real = values.filter((v): v is number => v !== null);
    const top = real.length ? Math.max(...real) : null;
    const topDay = top === null ? null : WEEKDAY_LONG[values.indexOf(top)];
    const bare = look !== 'habits' && look !== 'log' && look !== 'days' && p.opts.value !== 'minutes' && p.opts.value !== 'amount';
    const word = look === 'mood' ? faceOf(top)?.name.toLowerCase() : top === null ? '' : bare ? fmtValue(top, p.opts) : fmt(top);
    const note = !topDay ? null
        : look === 'mood' ? <>Best on <b>{topDay}s</b> — {word} on average.</>
            : look === 'log' ? <>Logged most often on <b>{topDay}s</b>, {word} of them.</>
                : look === 'habits' || look === 'days' ? <>Most done on <b>{topDay}s</b>, {word} on average.</>
                    : spend ? <>Most on <b>{topDay}s</b>, {word} on average.</>
                        : <>Highest on <b>{topDay}s</b>, {word} on average.</>;
    return <Card title="By day of the week">
    <WeekBars values={values} fmt={fmt} labels={WEEKDAY_LETTERS} render={look === 'mood' ? (v) => <MoodFace n={v}/> : undefined}/>
    {note && <p className="tkp-note">{note}</p>}
  </Card>;
}
function HoursCard({ sum }: StatsProps) {
    const h = sum.hours!, peak = h.indexOf(Math.max(...h));
    return <Card title="Time of day">
    <HourStrip hours={h}/>
    <p className="tkp-note">Most often around <b>{new Date(2024, 0, 1, peak).toLocaleTimeString([], { hour: 'numeric' })}</b>.</p>
  </Card>;
}
function CategoryCard({ sum, opts, tags, days }: StatsProps) {
    const rows = sum.tags.filter((t) => t.value > 0);
    if (!rows.length)
        return null;
    const total = rows.reduce((a, t) => a + t.value, 0);
    const top = rows.slice(0, 6), other = rows.slice(6).reduce((a, t) => a + t.value, 0);
    return <Card title="By category" action={<span className="tks-meta"><Val text={fmtValue(total, opts)}/> in {days === 365 ? 'a year' : `${days} days`}</span>}>
    <Legend rows={[...top.map((t) => { const { icon, label } = splitEmoji(t.tag); return { key: t.tag, label, icon: icon ?? undefined, value: fmtValue(t.value, opts), share: t.value / total, hue: tagHue(t.tag, tags) }; }),
            ...(other > 0 ? [{ key: '__other', label: `${rows.length - 6} more`, value: fmtValue(other, opts), share: other / total, hue: 'var(--ws-faint)' }] : [])]}/>
  </Card>;
}
function BiggestCard({ entries, opts, tags, today, look, sum }: StatsProps) {
    const top = [...entries].filter((e) => (e.value ?? 0) > 0).sort((a, b) => (b.value ?? 0) - (a.value ?? 0)).slice(0, 4);
    if (!top.length)
        return null;
    const max = top[0].value ?? 1;
    return <Card title={sum.count > entries.length ? 'Biggest of the latest entries' : 'Biggest entries'}>
    <Legend rows={top.map((e) => {
            const tag = e.tag ? splitEmoji(e.tag) : null;
            return {
                key: e.id, label: <>{e.description || e.text || tag?.label || (look === 'savings' ? 'Deposit' : 'Spent')} <small className="tks-when">{dayName(localKey(e.at), today)}</small></>, icon: tag?.icon ?? undefined,
                value: fmtValue(e.value ?? 0, opts), share: (e.value ?? 0) / max, pct: false, hue: e.tag ? tagHue(e.tag, tags) : 'var(--tk-accent)'
            };
        })}/>
  </Card>;
}
function GoalRing({ sum, opts, look }: StatsProps) {
    const g = sum.goal;
    if (!g)
        return null;
    const done = sum.progress ?? 0, share = done / g.target;
    const over = look === 'budget' && done > g.target;
    return <Card title={look === 'budget' ? 'This month' : 'Goal'}>
    <div className="tks-ringrow">
      <Ring pct={share} size={96} thick={11} hue={over ? 'var(--ws-danger)' : undefined}><b>{Math.round(share * 100)}%</b><small>{look === 'budget' ? 'used' : 'saved'}</small></Ring>
      <div className="tks-ringtext">
        <b>{fmtValue(done, opts)} of {fmtValue(g.target, opts)}</b>
        <span>{look === 'budget' ? (over ? `${fmtValue(done - g.target, opts)} over the budget` : `${fmtValue(g.target - done, opts)} left to spend`) : done >= g.target ? `Goal reached, ${fmtValue(done - g.target, opts)} past it` : `${fmtValue(g.target - done, opts)} to go`}</span>
      </div>
    </div>
  </Card>;
}
function ChangeCard({ sum, opts }: StatsProps) {
    const st = sum.stats;
    if (!st)
        return null;
    const goal = sum.goal?.kind === 'reach' ? sum.goal : null, better = goal && sum.start !== null ? (goal.target < sum.start ? 'down' : 'up') : undefined;
    const cell = (label: string, v: number | null) => <div key={label}><small>{label}</small>
    {v === null ? <b className="muted">–</b> : <Delta text={fmtValue(Math.abs(v), opts)} dir={v > 0 ? 'up' : v < 0 ? 'down' : 'flat'} good={better}/>}</div>;
    return <Card title="Change">
    <div className="tks-changes">{cell('7 days', st.change7)}{cell('30 days', st.change30)}{cell('90 days', st.change90)}{cell('Since first', st.first && sum.latest?.value !== null && sum.latest ? sum.latest.value - st.first.value : null)}</div>
  </Card>;
}
function GoalReachCard({ sum, opts }: StatsProps) {
    const g = sum.goal?.kind === 'reach' ? sum.goal : null;
    if (!g || sum.progress === null)
        return null;
    const span = sum.start === null ? 0 : sum.start - g.target;
    const share = sum.reached ? 1 : span === 0 ? 0 : Math.max(0, Math.min(1, (sum.start! - sum.progress) / span));
    return <Card title="Goal">
    <div className="tks-ringrow">
      <Ring pct={share} size={96} thick={11}><b>{Math.round(share * 100)}%</b><small>of the way</small></Ring>
      <div className="tks-ringtext"><b>{sum.reached ? 'Goal reached' : `${fmtValue(sum.left ?? 0, opts)} to go`}</b>
        <span>From {sum.start === null ? '–' : fmtValue(sum.start, opts)} to {fmtValue(g.target, opts)}</span></div>
    </div>
  </Card>;
}
function SitesCard({ sum, opts, tags, today }: StatsProps) {
    const rows = (sum.tagStats ?? []).filter((t) => t.latest);
    if (!rows.length)
        return null;
    return <Card title="Each measurement">
    <ul className="tks-table">{rows.map((t) => <li key={t.tag} style={{ ['--tkk-hue' as string]: tagHue(t.tag, tags) }}>
      <i /><span>{t.tag}</span><b>{fmtValue(t.latest!.value, opts)}</b>
      {t.change ? <Delta text={fmtValue(Math.abs(t.change), opts)} dir={t.change > 0 ? 'up' : 'down'}/> : <small>–</small>}
      <small>{dayName(localKey(t.latest!.at), today)}</small>
    </li>)}</ul>
  </Card>;
}
function NightCard({ sum, entries }: StatsProps) {
    const nights = entries.filter((e) => e.from && e.value !== null);
    if (nights.length < 2)
        return null;
    const spread = (ts: number[]) => { const m = ts.map((t) => { const d = new Date(t * 1000); return (d.getHours() * 60 + d.getMinutes() + 720) % 1440; }); const mean = m.reduce((a, b) => a + b, 0) / m.length; return Math.round(Math.sqrt(m.reduce((a, b) => a + (b - mean) ** 2, 0) / m.length)); };
    const goal = sum.goal?.per === 'day' ? sum.goal.target : null;
    const reached = goal ? nights.filter((e) => (e.value ?? 0) >= goal).length : null;
    const rated = nights.filter((e) => e.rating);
    return <Card title="Your nights">
    <div className="tks-changes">
      <div><small>Bedtime varies by</small><b>± {fmtMinutes(spread(nights.map((e) => e.from!)))}</b></div>
      <div><small>Wake-up varies by</small><b>± {fmtMinutes(spread(nights.map((e) => e.at)))}</b></div>
      {goal && <div><small>Nights of {fmtMinutes(goal)}+</small><b>{reached} of {nights.length}</b></div>}
      {rated.length > 0 && <div><small>Average quality</small><b>★ {(rated.reduce((a, e) => a + (e.rating ?? 0), 0) / rated.length).toFixed(1)}</b></div>}
    </div>
  </Card>;
}
function MoodMix({ sum }: StatsProps) {
    const days = sum.series.filter((s) => s.count && s.last !== null).map((s) => Math.round(s.last!));
    if (!days.length)
        return null;
    const rows = [...FACES].reverse().map((f) => ({ f, n: days.filter((v) => v === f.n).length }));
    return <Card title="Mood mix" action={<span className="tks-meta">{days.length} {days.length === 1 ? "day" : "days"}</span>}>
    <Legend rows={rows.map((r) => ({ key: String(r.f.n), label: r.f.name, icon: <MoodFace n={r.f.n}/>, value: r.n, share: r.n / days.length, hue: hueHex(r.f.hue) ?? 'gray' }))}/>
  </Card>;
}
function HabitRates({ sum, tags }: StatsProps) {
    const n = sum.series.length || 1;
    const rows = (sum.tagStats ?? []).map((t) => ({ t, done: (sum.tagDaily?.[t.tag] ?? []).filter((v) => v > 0).length })).sort((a, b) => b.done - a.done);
    if (!rows.length)
        return null;
    return <Card title="Each habit">
    <Legend track rows={rows.map(({ t, done }) => {
            const { icon, label } = splitEmoji(t.tag);
            return {
                key: t.tag, label: <>{label}{t.streak > 1 ? <small className="tks-when"> · {t.streak}-day streak</small> : null}</>, icon: icon ?? undefined, value: `${done}/${n}`, share: done / n, hue: tagHue(t.tag, tags)
            };
        })}/>
  </Card>;
}
function logCounts(sum: Summary, keys: string[]) {
    return Object.entries(sum.tagDaily ?? {}).map(([t, xs]) => ({ t, n: keys.filter((_, i) => xs[i] > 0).length })).sort((a, b) => b.n - a.n);
}
function LogRates({ sum, tags }: StatsProps) {
    const keys = sum.series.map((s) => s.day), counts = logCounts(sum, keys);
    if (!counts.length)
        return null;
    return <Card title="How often">
    <Legend rows={counts.map((c) => { const { icon, label } = splitEmoji(c.t); return { key: c.t, label, icon: icon ?? undefined, value: `${c.n} ${c.n === 1 ? "day" : "days"}`, share: c.n / keys.length, hue: logHue(c.t, tags) }; })}/>
  </Card>;
}
function PaceCard({ sum, opts, today }: StatsProps) {
    const g = sum.goal;
    if (!g)
        return null;
    const have = sum.progress ?? 0, pace = paceOf(sum, today), share = have / g.target;
    return <Card title={g.per === 'year' ? 'Yearly challenge' : g.per === 'month' ? 'This month' : 'Goal'}>
    <div className="tks-ringrow">
      <Ring pct={share} size={104} thick={11}><b>{fmtValue(have, opts, true)}/{fmtValue(g.target, opts, true)}</b><small>{Math.round(share * 100)}%</small></Ring>
      <div className="tks-ringtext">
        <b>{have >= g.target ? 'Challenge complete' : pace === null ? `${fmtValue(g.target - have, opts)} to go` : pace === 0 ? 'Right on schedule' : `${fmtValue(Math.abs(pace), opts)} ${pace > 0 ? 'ahead of' : 'behind'} schedule`}</b>
        <span>{fmtValue(Math.max(0, g.target - have), opts)} left to reach {fmtValue(g.target, opts)}</span>
      </div>
    </div>
  </Card>;
}
const localKey = (ts: number) => { const d = new Date(ts * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

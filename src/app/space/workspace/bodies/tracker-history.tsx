'use client';
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { logValueName, logValueOf, type LogView, type ToolOptions } from "../tools.ts";
import { FACES, clock, dayName, faceOf, fmtMinutes, fmtValue, isCurrency, minutesClock, type TrackerLook } from "../tracker-format.ts";
import { bucketize, bucketMode, dayValue, daysBetween, goalDays, goalLine, grainFor, metGoal, niceCeil, smooth, type Bucket, type Grain } from "../tracker-insights.ts";
import { hueAt, hueHex, splitEmoji } from "../tool-palette.ts";
import { BarChart, Card, DotGrid, Headline, LineChart, MonthGrid, MoodFace, Seg, WeeksGrid, useScrub, type Bar, type Cell } from "./tracker-kit.tsx";
import { EntryList, logHue, tagHue, type Entry, type Summary } from "./tracker-views.tsx";
import ToolSearch from "./ToolSearch.tsx";
import "./tracker-pages.css";
export const RANGES = [
    { id: '7d', name: '7D', days: 7 }, { id: '30d', name: '30D', days: 30 },
    { id: '90d', name: '90D', days: 90 }, { id: '365d', name: '1Y', days: 365 }
] as const;
export type RangeId = (typeof RANGES)[number]['id'];
export const rangeDays = (id: RangeId) => RANGES.find((r) => r.id === id)?.days ?? 30;
export const rangeWords = (days: number) => (days === 365 ? 'the last year' : `the last ${days} days`);
const noon = (key: string) => new Date(`${key}T12:00:00`);
const fmtDate = (key: string, o: Intl.DateTimeFormatOptions) => noon(key).toLocaleDateString([], o);
export const WEEKDAY_LETTERS = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString([], { weekday: 'narrow' }));
export function axisFmt(o: ToolOptions, span = 100): (v: number) => string {
    const unit = (o.unit ?? logValueOf(o.value).unit ?? '').trim();
    const money = isCurrency(unit) ? unit : '';
    if (o.value === 'minutes' && (unit === 'min' || unit === 'mins' || !unit))
        return (v) => (v >= 90 ? `${+(v / 60).toFixed(v % 60 ? 1 : 0)}h` : `${Math.round(v)}m`);
    return (v) => {
        const a = Math.abs(v);
        const s = a >= 10000 ? `${Math.round(v / 1000)}k` : a >= 1000 ? `${+(v / 1000).toFixed(1)}k` : span < 8 ? `${+v.toFixed(1)}` : `${Math.round(v)}`;
        return money + s;
    };
}
export function niceMax(v: number, o: ToolOptions): number {
    if (o.value === 'minutes') {
        const step = v <= 60 ? 15 : v <= 240 ? 30 : 60;
        return Math.max(step, Math.ceil((v * 1.04) / step) * step);
    }
    const halves = (t: number) => t < 2 || Number.isInteger(t / 2);
    let top = niceCeil(v * 1.04);
    if (!halves(top) && halves(niceCeil(v)))
        top = niceCeil(v);
    while (!halves(top))
        top = niceCeil(top * 1.01);
    return top;
}
function xLabels(buckets: Bucket[], grain: Grain): (string | null)[] {
    const n = buckets.length;
    if (grain === 'day') {
        if (n <= 7)
            return buckets.map((b) => fmtDate(b.from, { weekday: 'short' }));
        if (n <= 14)
            return buckets.map((b) => fmtDate(b.from, { weekday: 'narrow' }));
        const k = Math.ceil(n / 7);
        return buckets.map((b, i) => ((n - 1 - i) % k === 0 ? String(Number(b.from.slice(8))) : null));
    }
    if (grain === 'week') {
        const k = Math.ceil(n / 5);
        return buckets.map((b, i) => ((n - 1 - i) % k === 0 ? fmtDate(b.from, { day: 'numeric', month: 'short' }) : null));
    }
    return buckets.map((b) => fmtDate(b.from, { month: 'narrow' }));
}
function bucketCaption(b: Bucket, grain: Grain, avg: boolean, today: string): string {
    if (grain === 'day')
        return dayName(b.from, today);
    const tail = avg ? ' · daily average' : '';
    return grain === 'week' ? `Week of ${fmtDate(b.from, { day: 'numeric', month: 'short' })}${tail}` : `${fmtDate(b.from, { month: 'long', year: 'numeric' })}${tail}`;
}
export type HistoryProps = {
    sum: Summary;
    opts: ToolOptions;
    look: TrackerLook;
    range: RangeId;
    onRange: (r: RangeId) => void;
    hideRange?: boolean;
    today: string;
    tags: string[];
    entries: Entry[];
    query: string;
    onQuery: (q: string) => void;
    onExport: () => void;
    onEdit?: (e: Entry) => void;
    onDrop?: (e: Entry) => void;
    entryContent?: ReactNode;
    site?: string | null;
    onSite?: (s: string) => void;
};
export function HistoryPage(p: HistoryProps) {
    const days = rangeDays(p.range);
    const view = (p.opts.view as LogView | undefined) ?? 'bars';
    const empty = !p.sum.count && !p.sum.entries?.length;
    return <div className="tkp">
    {!p.hideRange && <Seg value={p.range} options={RANGES} onChange={p.onRange} label="Range"/>}
    {empty ? <Card><p className="tkp-empty">Nothing logged in {rangeWords(days)}. Pick a longer range, or log something first.</p></Card>
            : <>{mainChart(p, days, view)}{secondCard(p, days, view)}</>}
    {p.entryContent ?? <EntriesCard {...p}/>}
  </div>;
}
function mainChart(p: HistoryProps, days: number, view: LogView): ReactNode {
    switch (p.look) {
        case 'measure': return <ReadingCard {...p} days={days}/>;
        case 'sites': return <SitesCard {...p} days={days}/>;
        case 'sleep': return days <= 31 && view !== 'trend' ? <NightsCard {...p} days={days}/> : <SumCard {...p} days={days}/>;
        case 'mood': return <MoodCard {...p} days={days}/>;
        case 'habits': return <HabitsCard {...p} days={days}/>;
        case 'log': return <LogCard {...p} days={days}/>;
        case 'days': return <CalendarCard {...p} days={days} main/>;
        case 'savings': return <SavedCard {...p} days={days}/>;
        case 'collection': return <ShelfCard {...p} days={days}/>;
        default: return view === 'calendar' ? <CalendarCard {...p} days={days} main/> : <SumCard {...p} days={days}/>;
    }
}
function secondCard(p: HistoryProps, days: number, view: LogView): ReactNode {
    const daily = p.sum.goal?.per === 'day' && p.sum.goal.kind !== 'reach';
    if (p.look === 'budget')
        return <PaceCard {...p} days={days}/>;
    if (p.look === 'collection' && days > 31)
        return <SumCard {...p} days={days}/>;
    if (p.sum.goal?.per === 'week' && p.sum.goal.kind !== 'reach' && p.sum.sums)
        return <WeeksCard {...p} days={days}/>;
    if (view !== 'calendar' && daily && (p.look === 'fill' || p.look === 'limit' || p.look === 'sleep'))
        return <CalendarCard {...p} days={days}/>;
    if (p.look === 'mood')
        return <MoodCalendar {...p} days={days}/>;
    return null;
}
function SumCard(p: HistoryProps & {
    days: number;
}) {
    const { sum, opts, look, days, today, tags } = p;
    const grain = grainFor(days), mode = look === 'sleep' ? 'logged' : bucketMode(sum.goal);
    const avgMode = mode !== 'sum' && grain !== 'day';
    const split = !!sum.tagDaily && Object.keys(sum.tagDaily).length > 0;
    const buckets = useMemo(() => bucketize(sum.series, sum.sums, grain, mode, split ? sum.tagDaily : undefined), [sum.series, sum.sums, sum.tagDaily, grain, mode, split]);
    const line = goalLine(sum.goal, grain, mode);
    const values = buckets.map((b) => b.value ?? 0);
    const max = niceMax(Math.max(...values, line ?? 0), opts);
    const scrub = useScrub(buckets.length);
    const order = split ? [...tags.filter((t) => sum.tagDaily![t]), ...Object.keys(sum.tagDaily!).filter((t) => !tags.includes(t))] : [];
    const bars: Bar[] = buckets.map((b) => ({
        key: b.key, value: b.value,
        tone: !b.logged || line === null ? undefined : sum.goal?.kind === 'max' ? (b.value !== null && b.value > line ? 'over' : undefined) : metGoal(b.value, line, sum.goal) ? 'met' : undefined,
        stack: split && b.stack ? order.filter((t) => b.stack![t]).map((t) => ({ hue: tagHue(t, tags), value: b.stack![t] })) : undefined,
    }));
    const todayAt = buckets.findIndex((b) => b.from <= today && today <= b.to);
    const picked = scrub.sel !== null ? buckets[scrub.sel] : null;
    const fmt = (v: number) => fmtValue(v, opts);
    const head = picked
        ? <Headline value={fmt(picked.value ?? 0)} caption={<>{bucketCaption(picked, grain, avgMode, today)}{picked.stack && Object.keys(picked.stack).length > 1 ? ` · ${topOf(picked.stack)}` : ''}</>}/>
        : sumHeadline(p, days);
    return <Card className="tkh-main">
    {head}
    <BarChart bars={bars} labels={xLabels(buckets, grain)} scrub={scrub} today={todayAt >= 0 ? todayAt : undefined} label={`${logValueName(opts.value, opts.unit)} over ${rangeWords(days)}`} axis={{ max, fmt: axisFmt(opts, max), goal: line, goalLabel: line !== null ? axisFmt(opts, max)(line) : undefined }}/>
    {split && <Keys tags={order} all={tags}/>}
    {look === 'sleep' && <p className="tkp-note">Hours slept each night{grain === 'day' ? '' : `, averaged per ${grain}`}.</p>}
  </Card>;
}
const topOf = (stack: Record<string, number>) => { const [t] = Object.entries(stack).sort((a, b) => b[1] - a[1])[0] ?? []; return t ? `most on ${splitEmoji(t).label}` : ''; };
function sumHeadline(p: HistoryProps & {
    days: number;
}, days: number): ReactNode {
    const { sum, opts, look } = p;
    const fmt = (v: number) => fmtValue(v, opts);
    const n = sum.series.length || days, avg = sum.total / n;
    const goal = sum.goal, hits = goalDays(sum.series, goal, sum.sums);
    if (look === 'sleep') {
        const nights = sum.series.filter((d) => d.count);
        const mean = nights.length ? nights.reduce((a, d) => a + d.total, 0) / nights.length : 0;
        const reached = goal ? nights.filter((d) => d.total >= goal.target).length : null;
        return <Headline value={fmt(mean)} unit="a night" caption={<>{nights.length} {nights.length === 1 ? "night" : "nights"} logged in {rangeWords(days)}{goal && reached !== null ? <> · <b>{reached} of {nights.length}</b> reached {fmt(goal.target)}</> : null}</>}/>;
    }
    if (look === 'limit' && goal && hits)
        return <Headline value={fmt(avg)} unit="a day" caption={<><b>{hits.met} of {hits.days}</b> days at or under {fmt(goal.target)}</>} tone={avg > goal.target ? 'bad' : undefined}/>;
    if (goal && hits)
        return <Headline value={fmt(avg)} unit="a day" caption={<><b>{hits.met} of {hits.days}</b> days reached {fmt(goal.target)}</>}/>;
    if (look === 'budget' || look === 'spend')
        return <Headline value={fmt(sum.total)} unit="spent" caption={<>{fmt(avg)} a day on average, over {rangeWords(days)}</>}/>;
    if (look === 'collection')
        return <Headline value={fmt(sum.total)} caption={<>in {rangeWords(days)}{goal ? <> · <b>{fmtValue(sum.progress ?? 0, opts)}</b> of {fmtValue(goal.target, opts)} {goal.per === 'year' ? 'this year' : goal.per === 'month' ? 'this month' : 'so far'}</> : null}</>}/>;
    if (goal && goal.per === 'week')
        return <Headline value={fmt(sum.total)} caption={<>in {rangeWords(days)} · {fmt(avg * 7)} a week on average</>}/>;
    return <Headline value={fmt(sum.total)} caption={<>in {rangeWords(days)} · {fmt(avg)} a day on average</>}/>;
}
function Keys({ tags, all }: {
    tags: string[];
    all: string[];
}) {
    return <div className="tkh-keys">{tags.map((t) => { const { icon, label } = splitEmoji(t); return <span key={t}><i style={{ background: tagHue(t, all) }}/>{icon ? `${icon} ` : ''}{label}</span>; })}</div>;
}
const firstLogged = (series: {
    day: string;
    count: number;
}[]) => series.find((d) => d.count)?.day ?? series.at(-1)?.day;
function fromFirst<T extends {
    value: number | null;
}>(points: T[]): T[] {
    const first = points.findIndex((x) => x.value !== null);
    return first <= 0 ? points : points.slice(Math.min(first, Math.max(0, points.length - 7)));
}
function readingAxis(values: number[], extra: (number | null)[] = []) {
    const all = [...values, ...extra.filter((v): v is number => v !== null)];
    const lo = Math.min(...all), hi = Math.max(...all);
    const pad = Math.max((hi - lo) * 0.15, Math.abs(hi) * 0.01, 0.5);
    const step = hi - lo + 2 * pad > 20 ? 5 : hi - lo + 2 * pad > 6 ? 1 : 0.5;
    return { min: Math.floor((lo - pad) / step) * step, max: Math.ceil((hi + pad) / step) * step };
}
function LineCard({ p, days, points, title, goal, better, moved, hue }: {
    p: HistoryProps;
    days: number;
    points: {
        key: string;
        value: number | null;
    }[];
    title?: ReactNode;
    goal?: number | null;
    better?: 'up' | 'down';
    moved?: number | null;
    hue?: string;
}) {
    const { opts, today } = p;
    const values = points.map((x) => x.value);
    const real = values.filter((v): v is number => v !== null);
    const scrub = useScrub(points.length);
    const trend = real.length > 6 ? smooth(values, days > 90 ? 0.12 : 0.3) : undefined;
    if (!real.length)
        return <Card>{title}<p className="tkp-empty">No readings in {rangeWords(days)}.</p></Card>;
    const { min, max } = readingAxis(real, [goal ?? null]);
    const fmt = (v: number) => fmtValue(v, opts);
    const first = real[0], last = real[real.length - 1], change = typeof moved === 'number' ? moved : last - first;
    const lo = Math.min(...real), hi = Math.max(...real);
    const pickedAt = scrub.sel, picked = pickedAt !== null ? points[pickedAt] : null;
    const dir = change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
    const tone = !better || dir === 'flat' ? undefined : dir === better ? 'good' : 'bad';
    const labels = points.map((x, i) => {
        const n = points.length, k = Math.ceil(n / 6);
        return (n - 1 - i) % k === 0 ? fmtDate(x.key, n > 120 ? { month: 'short' } : { day: 'numeric', month: 'short' }) : null;
    });
    return <Card className="tkh-main" style={hue ? { ['--tk-accent' as string]: hue } as CSSProperties : undefined}>
    {title}
    {picked
            ? <Headline value={picked.value === null ? '–' : fmt(picked.value)} caption={picked.value === null ? `${dayName(picked.key, today)} · no reading` : dayName(picked.key, today)}/>
            : <Headline value={fmt(last)} caption={<>Lowest <b>{fmt(lo)}</b> · Highest <b>{fmt(hi)}</b></>} chip={real.length > 1 || typeof moved === 'number' ? <em className="tkk-delta" data-tone={tone ?? 'flat'}><span aria-hidden="true">{dir === 'up' ? '↑' : dir === 'down' ? '↓' : '→'}</span>{fmtValue(Math.abs(change), opts)} in {days === 365 ? 'a year' : `${days} days`}</em> : undefined}/>}
    <LineChart points={values} trend={trend} labels={labels} scrub={scrub} label={`Readings over ${rangeWords(days)}`} axis={{ min, max, fmt: axisFmt(opts, max - min), goal: goal ?? null, goalLabel: goal !== null && goal !== undefined ? `Goal` : undefined }}/>
    {trend && <p className="tkp-keys"><span><i className="tkh-legend-line"/>Trend, which smooths out day-to-day swings</span></p>}
  </Card>;
}
function ReadingCard(p: HistoryProps & {
    days: number;
}) {
    const { sum } = p;
    const goal = sum.goal?.kind === 'reach' ? sum.goal : null;
    const better = goal && sum.start !== null ? (goal.target < sum.start ? 'down' : 'up') : undefined;
    const points = fromFirst(sum.series.map((s) => ({ key: s.day, value: s.count ? s.last : null })));
    const st = sum.stats, moved = p.days === 7 ? st?.change7 : p.days === 30 ? st?.change30 : p.days === 90 ? st?.change90 : null;
    return <LineCard p={p} days={p.days} points={points} goal={goal?.target ?? null} better={better} moved={moved}/>;
}
function SitesCard(p: HistoryProps & {
    days: number;
}) {
    const { sum, tags } = p;
    const sites = Object.keys(sum.tagSeries ?? {});
    const [own, setOwn] = useState<string | null>(null);
    const site = (p.site && sites.includes(p.site) ? p.site : null) ?? (own && sites.includes(own) ? own : null) ?? sites[0] ?? null;
    const pick = (s: string) => { setOwn(s); p.onSite?.(s); };
    const byDay = new Map((site ? sum.tagSeries?.[site] ?? [] : []).map((x) => [x.day, x.last]));
    const points = fromFirst(sum.series.map((s) => ({ key: s.day, value: byDay.get(s.day) ?? null })));
    const chips = <div className="tkh-chips" role="radiogroup" aria-label="Site">
    {sites.map((s) => <button key={s} type="button" role="radio" data-view-control aria-checked={s === site} className={s === site ? 'on' : undefined} style={{ ['--tkk-hue' as string]: tagHue(s, tags) }} onClick={() => pick(s)}><i />{s}</button>)}
  </div>;
    return <LineCard key={site ?? ''} p={p} days={p.days} points={points} title={chips} hue={site ? tagHue(site, tags) : undefined}/>;
}
const afterNoon = (ts: number) => { const d = new Date(ts * 1000); return (d.getHours() * 60 + d.getMinutes() + 720) % 1440; };
function NightsCard(p: HistoryProps & {
    days: number;
}) {
    const { sum, entries, today, days } = p;
    const nights = useMemo(() => {
        const byDay = new Map<string, Entry>();
        for (const e of entries)
            if (e.from && e.value !== null)
                byDay.set(localKey(e.at), e);
        return sum.series.slice(-days).map((s) => ({ key: s.day, e: byDay.get(s.day) ?? null }));
    }, [entries, sum.series, days]);
    const shown = nights.filter((n) => n.e);
    const scrub = useScrub(nights.length);
    if (!shown.length)
        return <SumCard {...p}/>;
    const beds = shown.map((n) => afterNoon(n.e!.from!)), wakes = shown.map((n) => afterNoon(n.e!.at));
    const lo = Math.max(0, Math.floor((Math.min(...beds) - 45) / 60) * 60), hi = Math.min(1440, Math.ceil((Math.max(...wakes) + 45) / 60) * 60);
    const y = (m: number) => ((m - lo) / (hi - lo)) * 100;
    const hours: number[] = [];
    for (let m = lo; m <= hi; m += (hi - lo) / 60 > 10 ? 180 : 120)
        hours.push(m);
    const avgMin = shown.reduce((a, n) => a + (n.e!.value ?? 0), 0) / shown.length;
    const mean = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
    const clockAt = (m: number) => minutesClock((m + 720) % 1440);
    const picked = scrub.sel !== null ? nights[scrub.sel] : null;
    const goal = sum.goal?.per === 'day' ? sum.goal.target : null;
    const n = nights.length;
    return <Card className="tkh-main tkh-night">
    {picked
            ? <Headline value={picked.e ? fmtMinutes(picked.e.value ?? 0) : '–'} caption={picked.e ? <>{dayName(picked.key, today)} · {clock(picked.e.from!)} – {clock(picked.e.at)}</> : `${dayName(picked.key, today)} · nothing logged`}/>
            : <Headline value={fmtMinutes(avgMin)} unit="a night" caption={<>Usually <b>{clockAt(mean(beds))}</b> to <b>{clockAt(mean(wakes))}</b>{goal ? <> · {shown.filter((x) => (x.e!.value ?? 0) >= goal).length} of {shown.length} {shown.length === 1 ? "night" : "nights"} reached {fmtMinutes(goal)}</> : null}</>}/>}
    <div className="tkk-chart">
      <div className="tkk-plot tkh-nights" role="slider" aria-label="Bedtime to waking, night by night" aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={scrub.sel ?? n - 1} {...scrub.bind}>
        <div className="tkk-grid" aria-hidden="true">{hours.map((m) => <i key={m} style={{ bottom: `${100 - y(m)}%` }}><span>{clockAt(m).replace(':00', '')}</span></i>)}</div>
        <div className={`tkh-nightbars${scrub.sel !== null ? ' picking' : ''}`} data-n={n > 14 ? 'some' : 'few'}>
          {nights.map((x, i) => <span key={x.key} className={`${i === scrub.sel ? 'sel' : ''}${x.key === today ? ' today' : ''}`}>
            {x.e && <i style={{ top: `${y(afterNoon(x.e.from!))}%`, bottom: `${100 - y(afterNoon(x.e.at))}%` }} data-short={goal && (x.e.value ?? 0) < goal ? '' : undefined}/>}
          </span>)}
        </div>
      </div>
      <div className="tkk-x" aria-hidden="true">{nights.map((x, i) => <span key={x.key} className={`${x.key === today ? 'today' : ''}${i === scrub.sel ? ' sel' : ''}`}>
        {n <= 7 ? fmtDate(x.key, { weekday: 'short' }) : n <= 14 ? fmtDate(x.key, { weekday: 'narrow' }) : (n - 1 - i) % Math.ceil(n / 7) === 0 ? Number(x.key.slice(8)) : ''}</span>)}</div>
    </div>
    {goal && <p className="tkp-keys"><span><i className="tkh-swatch"/>Reached {fmtMinutes(goal)}</span><span><i className="tkh-swatch short"/>Short of it</span></p>}
  </Card>;
}
const localKey = (ts: number) => { const d = new Date(ts * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function MoodCard(p: HistoryProps & {
    days: number;
}) {
    const { sum, today, days } = p;
    const points = fromFirst(sum.series.map((s) => ({ key: s.day, value: s.count ? s.last : null })));
    const values = points.map((x) => x.value);
    const real = values.filter((v): v is number => v !== null);
    const scrub = useScrub(points.length);
    const trend = real.length > 6 ? smooth(values, 0.25) : undefined;
    if (!real.length)
        return <Card><p className="tkp-empty">No days logged in {rangeWords(days)}.</p></Card>;
    const avg = real.reduce((a, b) => a + b, 0) / real.length, face = faceOf(avg);
    const counts = FACES.map((f) => ({ f, n: real.filter((v) => Math.round(v) === f.n).length }));
    const most = [...counts].sort((a, b) => b.n - a.n)[0];
    const picked = scrub.sel !== null ? points[scrub.sel] : null;
    const pf = picked?.value ? faceOf(picked.value) : null;
    const labels = points.map((x, i) => { const n = points.length, k = Math.ceil(n / 6); return (n - 1 - i) % k === 0 ? fmtDate(x.key, n > 120 ? { month: 'short' } : { day: 'numeric', month: 'short' }) : null; });
    return <Card className="tkh-main">
    {picked
            ? <Headline value={pf ? <><MoodFace n={pf.n} className="tkh-headface"/>{pf.name}</> : '–'} caption={pf ? dayName(picked.key, today) : `${dayName(picked.key, today)} · not logged`}/>
            : <Headline value={<>{face && <MoodFace n={face.n} className="tkh-headface"/>}{avg.toFixed(1)}</>} unit="average" caption={<>{real.length} {real.length === 1 ? "day" : "days"} logged · most often <b>{most.f.name.toLowerCase()}</b></>}/>}
    <LineChart points={values} trend={trend} labels={labels} scrub={scrub} label={`Mood over ${rangeWords(days)}`} area={false} dotHue={(v) => hueHex(faceOf(v)?.hue)} axis={{ min: 1, max: 5, fmt: (v) => faceOf(v)?.name ?? '', render: (v) => <MoodFace n={v}/> }}/>
    <div className="tkh-facebar" aria-label="How often each face">
      {counts.map(({ f, n }) => <span key={f.n} style={{ flexGrow: n || 0.0001, background: hueHex(f.hue) ?? undefined }} title={`${f.name}: ${n}`}>{n ? <MoodFace n={f.n} className="tkh-barface"/> : null}</span>)}
    </div>
  </Card>;
}
function MoodCalendar(p: HistoryProps & {
    days: number;
}) {
    const { sum, today, days } = p;
    const by = new Map(sum.series.filter((s) => s.count && s.last !== null).map((s) => [s.day, s.last!]));
    if (days > 120)
        return <Card title="Year in pixels"><YearPixels by={by} today={today}/></Card>;
    const cell = (k: string): Cell => { const v = by.get(k), f = v ? faceOf(v) : null; return f ? { mark: <MoodFace n={f.n} className="tkh-calface"/>, title: `${k} · ${f.name}` } : {}; };
    return <Card title="Calendar"><Months from={firstLogged(sum.series) ?? today} today={today} cell={cell}/></Card>;
}
function YearPixels({ by, today }: {
    by: Map<string, number>;
    today: string;
}) {
    const end = noon(today), months = Array.from({ length: 12 }, (_, i) => new Date(end.getFullYear(), end.getMonth() - 11 + i, 1));
    return <div className="tkh-pixels">
    <div className="tkh-pixcols">{months.map((m) => {
            const n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
            return <div key={m.getMonth()}><small>{m.toLocaleDateString([], { month: 'narrow' })}</small>
        {Array.from({ length: 31 }, (_, d) => {
                    const k = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`;
                    const v = d < n ? by.get(k) : undefined, f = v ? faceOf(v) : null;
                    return <i key={d} className={d >= n ? 'none' : k > today ? 'future' : undefined} style={f ? { background: hueHex(f.hue) ?? undefined } : undefined} title={f ? `${k} · ${f.name}` : k}/>;
                })}</div>;
        })}</div>
  </div>;
}
function HabitsCard(p: HistoryProps & {
    days: number;
}) {
    const { sum, tags, today, days } = p;
    const keys = sum.series.map((s) => s.day);
    const rows = (sum.tagStats ?? []).map((t) => {
        const xs = sum.tagDaily?.[t.tag] ?? [];
        const done = xs.filter((v) => v > 0).length;
        return { t, xs, done };
    });
    const ticks = rows.reduce((a, r) => a + r.done, 0), slots = rows.length * keys.length || 1;
    return <Card className="tkh-main">
    <Headline value={`${Math.round((ticks / slots) * 100)}%`} unit="done" caption={<><b>{ticks}</b> ticks across {rows.length} {rows.length === 1 ? "habit" : "habits"} in {rangeWords(days)}</>}/>
    <div className="tkh-habits">{rows.map(({ t, xs, done }) => {
            const { icon, label } = splitEmoji(t.tag), hue = tagHue(t.tag, tags);
            const at = new Map(keys.map((k, i) => [k, xs[i] ?? 0]));
            return <div key={t.tag} className="tkh-habit" style={{ ['--tkk-hue' as string]: hue }}>
        <header><span className="tkh-habit-ic" aria-hidden="true">{icon ?? label.slice(0, 1).toUpperCase()}</span><b>{label}</b>
          <small>{done}/{keys.length}{t.streak > 1 ? ` · ${t.streak}-day streak` : ''}</small></header>
        <DotGrid days={keys} hue={hue} today={today} level={(k) => ((at.get(k) ?? 0) > 0 ? 1 : null)}/>
      </div>;
        })}</div>
  </Card>;
}
function LogCard(p: HistoryProps & {
    days: number;
}) {
    const { sum, tags, today, days } = p;
    const keys = sum.series.map((s) => s.day);
    const index = new Map(keys.map((k, i) => [k, i]));
    const names = [...tags.filter((t) => sum.tagDaily?.[t]), ...Object.keys(sum.tagDaily ?? {}).filter((t) => !tags.includes(t))];
    const main = tags[0] ?? names[0];
    const on = (t: string, k: string) => (sum.tagDaily?.[t]?.[index.get(k) ?? -1] ?? 0) > 0;
    const loggedDays = keys.filter((k) => names.some((t) => on(t, k))).length;
    const counts = names.map((t) => ({ t, n: keys.filter((k) => on(t, k)).length })).sort((a, b) => b.n - a.n);
    const cell = (k: string): Cell => {
        if (!index.has(k))
            return {};
        const dots = names.filter((t) => t !== main && on(t, k)).map((t) => logHue(t, tags));
        return { ...(main && on(main, k) ? { fill: 'var(--tk-accent)' } : {}), dots, title: `${k}: ${names.filter((t) => on(t, k)).join(', ') || 'nothing'}` };
    };
    return <Card className="tkh-main">
    <Headline value={loggedDays} unit={loggedDays === 1 ? 'day logged' : 'days logged'} caption={counts[0]?.n ? <>Most often <b>{splitEmoji(counts[0].t).label}</b>, on {counts[0].n} {counts[0].n === 1 ? 'day' : 'days'} in {rangeWords(days)}</> : rangeWords(days)}/>
    <Months from={firstLogged(sum.series) ?? keys[0] ?? today} today={today} cell={cell}/>
    <div className="tkh-keys">{main && <span><i style={{ background: 'var(--tk-accent)' }}/>{splitEmoji(main).label}</span>}
      {names.filter((t) => t !== main).map((t) => <span key={t}><i className="dot" style={{ background: logHue(t, tags) }}/>{splitEmoji(t).label}</span>)}</div>
  </Card>;
}
function CalendarCard(p: HistoryProps & {
    days: number;
    main?: boolean;
}) {
    const { sum, opts, look, today, days } = p;
    const goal = sum.goal && sum.goal.kind !== 'reach' && sum.goal.per === 'day' ? sum.goal : null;
    const by = new Map(sum.series.map((s) => [s.day, s]));
    const max = Math.max(...sum.series.map((s) => dayValue(s, sum.sums) ?? 0), 0) || 1;
    const cell = (k: string): Cell => {
        const s = by.get(k);
        if (!s || !s.count)
            return {};
        const v = dayValue(s, sum.sums) ?? 0;
        const title = `${dayName(k, today)} · ${look === 'days' ? 'done' : fmtValue(v, opts)}`;
        if (look === 'days')
            return { level: 4, mark: <span className="tkh-tick">✓</span>, title };
        if (goal?.kind === 'max')
            return v > goal.target ? { fill: 'var(--ws-danger)', title } : { level: 2, title };
        if (goal)
            return { level: v >= goal.target ? 4 : Math.max(1, Math.ceil((v / goal.target) * 3)), title };
        return { level: Math.max(1, Math.ceil((v / max) * 4)), title };
    };
    const done = sum.series.filter((s) => s.count).length;
    const head = p.main && (look === 'days'
        ? <Headline value={done} unit={done === 1 ? 'day' : 'days'} caption={<>done in {rangeWords(days)}{sum.streak > 1 ? <> · <b>{sum.streak}</b> in a row now</> : null}{(sum.best ?? 0) > 1 ? ` · best run ${sum.best}` : ''}</>}/>
        : sumHeadline(p, days));
    return <Card title={p.main ? undefined : goal ? (goal.kind === 'max' ? 'Days over the limit' : 'Days at goal') : 'Calendar'} className={p.main ? 'tkh-main' : undefined}>
    {head}
    <Months from={firstLogged(sum.series) ?? today} today={today} cell={cell}/>
  </Card>;
}
function Months({ from, today, cell }: {
    from: string;
    today: string;
    cell: (k: string) => Cell;
}) {
    const span = Math.round((noon(today).getTime() - noon(from).getTime()) / 86400000) + 1;
    if (span <= 35)
        return <WeeksGrid from={from} today={today} cell={cell} weekdays={WEEKDAY_LETTERS}/>;
    const months: string[] = [];
    for (let d = noon(`${from.slice(0, 7)}-01`); d <= noon(today); d = new Date(d.getFullYear(), d.getMonth() + 1, 1, 12))
        months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    const inRange = (k: string) => k >= from && k <= today;
    return <div className="tkk-months" data-many={months.length > 4 ? '' : undefined}>
    {months.slice(-12).map((m) => <MonthGrid key={m} month={m} cell={cell} today={today} inRange={inRange} weekdays={WEEKDAY_LETTERS}/>)}
  </div>;
}
function SavedCard(p: HistoryProps & {
    days: number;
}) {
    const { sum, opts, today, days } = p;
    const inRange = sum.series.reduce((a, s) => a + s.total, 0);
    const goal = sum.goal && sum.goal.per === 'total' ? sum.goal : null;
    const before = goal ? (sum.progress ?? sum.total) - inRange : 0;
    const points = sum.series.reduce<{
        key: string;
        value: number;
        add: number;
    }[]>((acc, s) => {
        acc.push({ key: s.day, value: Math.round(((acc.at(-1)?.value ?? before) + s.total) * 100) / 100, add: s.total });
        return acc;
    }, []);
    const values = points.map((x) => x.value);
    const scrub = useScrub(points.length);
    const fmt = (v: number) => fmtValue(v, opts);
    const top = Math.max(...values, goal?.target ?? 0), bottom = Math.min(...values, 0);
    const picked = scrub.sel !== null ? points[scrub.sel] : null;
    const labels = points.map((x, i) => { const n = points.length, k = Math.ceil(n / 6); return (n - 1 - i) % k === 0 ? fmtDate(x.key, n > 120 ? { month: 'short' } : { day: 'numeric', month: 'short' }) : null; });
    return <Card className="tkh-main">
    {picked
            ? <Headline value={fmt(picked.value)} caption={<>{dayName(picked.key, today)}{picked.add ? <> · <b>+{fmt(picked.add)}</b> that day</> : null}</>}/>
            : <Headline value={fmt(values.at(-1) ?? 0)} unit={goal ? `of ${fmt(goal.target)}` : 'saved'} caption={<><b>+{fmt(inRange)}</b> in {rangeWords(days)}</>}/>}
    <LineChart points={values} labels={labels} scrub={scrub} dots={points.length <= 14} label={`Saved over ${rangeWords(days)}`} axis={{ min: bottom, max: niceCeil(top * 1.05), fmt: axisFmt(opts), goal: goal?.target ?? null, goalLabel: goal ? axisFmt(opts)(goal.target) : undefined }}/>
  </Card>;
}
function PaceCard(p: HistoryProps & {
    days: number;
}) {
    const { sum, opts, today } = p;
    const g = sum.goal, win = sum.window;
    const ok = !!g && g.kind === 'max' && !!win && Number.isFinite(win.to);
    const start = ok ? localKey(win!.from) : today, end = ok ? localKey(win!.to - 1) : today;
    const keys = daysBetween(start, end);
    const scrub = useScrub(keys.length);
    if (!ok || !g)
        return null;
    const by = new Map(sum.series.map((x) => [x.day, x.total]));
    const held = sum.series.filter((x) => x.day >= start && x.day <= today).reduce((a, x) => a + x.total, 0);
    const firstHeld = sum.series.find((x) => x.day >= start)?.day ?? today;
    const base = (sum.progress ?? 0) - held;
    const points = keys.map((k) => (k > today || k < firstHeld ? null
        : Math.round((base + keys.filter((d) => d >= firstHeld && d <= k).reduce((a, d) => a + (by.get(d) ?? 0), 0)) * 100) / 100));
    const guide = keys.map((_, i) => (g.target * (i + 1)) / keys.length);
    const fmt = (v: number) => fmtValue(v, opts);
    const spent = sum.progress ?? 0, at = Math.max(0, keys.indexOf(today)), pace = guide[at] ?? g.target;
    const ahead = spent - pace;
    const picked = scrub.sel;
    const labels = keys.map((k, i) => (i % 7 === 0 ? String(Number(k.slice(8))) : null));
    const top = niceCeil(Math.max(g.target, ...points.filter((v): v is number => v !== null)) * 1.05);
    return <Card title={`This ${g.per === 'week' ? 'week' : 'month'} so far`}>
    {picked !== null
            ? <Headline value={points[picked] === null ? '–' : fmt(points[picked]!)} caption={<>{dayName(keys[picked], today)} · a steady pace would be {fmt(guide[picked])}</>}/>
            : <Headline value={fmt(Math.abs(g.target - spent))} unit={spent > g.target ? 'over' : 'left'} tone={spent > g.target ? 'bad' : ahead > 0 ? 'warn' : undefined} caption={<>Spent <b>{fmt(spent)}</b> of {fmt(g.target)} · {ahead > 0 ? `${fmt(ahead)} ahead of a steady pace` : `${fmt(-ahead)} under a steady pace`}</>}/>}
    <LineChart points={points} guide={guide} labels={labels} scrub={scrub} dots={false} label="Spending this period against a steady pace" axis={{ min: 0, max: top, fmt: axisFmt(opts), goal: g.target, goalLabel: axisFmt(opts)(g.target) }}/>
    <p className="tkp-keys"><span><i className="tkh-legend-line"/>Spent so far</span><span><i className="tkh-legend-line guide"/>A steady pace to the limit</span></p>
  </Card>;
}
function WeeksCard(p: HistoryProps & {
    days: number;
}) {
    const { sum, opts, today, days } = p;
    const weeks = useMemo(() => bucketize(sum.series, sum.sums, 'week', 'sum'), [sum.series, sum.sums]);
    const g = sum.goal!, scrub = useScrub(weeks.length);
    const met = weeks.filter((w) => (w.value ?? 0) >= g.target).length;
    const now = weeks.findIndex((w) => w.from <= today && today <= w.to);
    const picked = scrub.sel !== null ? weeks[scrub.sel] : null;
    const bars: Bar[] = weeks.map((w) => ({ key: w.key, value: w.value, tone: (w.value ?? 0) >= g.target ? 'met' : undefined }));
    const weekTop = niceMax(Math.max(g.target, ...weeks.map((w) => w.value ?? 0)), opts);
    return <Card title="Weeks">
    {picked
            ? <Headline value={fmtValue(picked.value ?? 0, opts)} caption={`Week of ${fmtDate(picked.from, { day: 'numeric', month: 'short' })}${(picked.value ?? 0) >= g.target ? ' · goal reached' : ''}`}/>
            : <Headline value={`${met} of ${weeks.length}`} unit="weeks" caption={<>reached {fmtValue(g.target, opts)} in {rangeWords(days)}{now >= 0 ? <> · this week <b>{fmtValue(weeks[now].value ?? 0, opts)}</b></> : null}</>}/>}
    <BarChart bars={bars} labels={weeks.map((w, i) => ((weeks.length - 1 - i) % Math.ceil(weeks.length / 6) === 0 ? fmtDate(w.from, { day: 'numeric', month: 'short' }) : null))} scrub={scrub} today={now >= 0 ? now : undefined} label="Each week against the weekly goal" axis={{ max: weekTop, fmt: axisFmt(opts, weekTop), goal: g.target, goalLabel: axisFmt(opts, weekTop)(g.target) }}/>
  </Card>;
}
function ShelfCard(p: HistoryProps & {
    days: number;
}) {
    const { sum, opts, today, days } = p;
    const items = [...p.entries].filter((e) => (e.value ?? 0) > 0).sort((a, b) => a.at - b.at);
    const goal = sum.goal;
    const hash = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7);
    return <Card className="tkh-main">
    <Headline value={fmtValue(sum.total, opts)} caption={<>in {rangeWords(days)}{goal ? <> · <b>{fmtValue(sum.progress ?? 0, opts)}</b> of {fmtValue(goal.target, opts)} {goal.per === 'year' ? 'this year' : goal.per === 'month' ? 'this month' : 'so far'}</> : null}</>}/>
    {items.length ? <div className="tkh-shelf" role="list" aria-label="Collected">
      {items.slice(-24).map((e, i) => {
                const title = e.text?.trim() || fmtValue(e.value ?? 1, opts), h = hash(title + e.id);
                return <span key={e.id} role="listitem" className="tkh-spine" title={`${title} · ${dayName(localKey(e.at), today)}${e.rating ? ` · ${'★'.repeat(e.rating)}` : ''}`} style={{ ['--tkh-spine' as string]: hueAt(h + i).hex, height: `${74 + (h % 26)}%`, width: `${26 + (h % 9)}px` }}>
          {e.rating ? <small>{'★'.repeat(e.rating)}</small> : null}<b>{title}</b>
        </span>;
            })}
    </div> : <p className="tkp-empty">Nothing collected in {rangeWords(days)}.</p>}
  </Card>;
}
const PAGE = 40;
function EntriesCard(p: HistoryProps) {
    const [all, setAll] = useState(false);
    const shown = all ? p.entries : [...p.entries].sort((a, b) => b.at - a.at).slice(0, PAGE);
    const loaded = p.sum.entries?.length ?? 0, capped = p.sum.count > loaded;
    return <Card title={`Entries${p.query.trim() ? ` · ${p.entries.length} found` : capped ? ` · latest ${loaded} of ${p.sum.count}` : p.entries.length ? ` · ${p.entries.length}` : ''}`} className="tkh-entries" action={<button type="button" data-view-control className="tkh-link" disabled={!p.entries.length} title="Export the entries matching this search" onClick={p.onExport}>Export CSV</button>}>
    <ToolSearch value={p.query} onChange={p.onQuery} label="Search entries" count={p.entries.length}/>
    <EntryList entries={shown} o={p.opts} tags={p.tags} today={p.today} onEdit={p.onEdit} onDrop={p.onDrop}/>
    {!all && p.entries.length > PAGE && <button type="button" data-view-control className="tkh-more" onClick={() => setAll(true)}>Show all {p.entries.length}</button>}
  </Card>;
}

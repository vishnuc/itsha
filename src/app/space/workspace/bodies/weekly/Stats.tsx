"use client";
import { useMemo, useState, type ReactNode } from "react";
import { BarChart, Card, Delta, Donut, Headline, Legend, LineChart, MonthGrid, Seg, Tile, WeekBars, WeeksGrid, useScrub, type Cell } from "../tracker-kit.tsx";
import "../tracker-pages.css";
import { WIcon } from "../../WIcon.tsx";
import { CHROME } from "../../icons.ts";
import { recordInUnit } from "./training.ts";
import { COLOUR_HEX, DAY_SHORT, durationText, weightText, type HistoryRecord, type SetRow, type Workout } from "./model.ts";
export const RANGES = [
    { id: "7d", name: "7D", days: 7 }, { id: "30d", name: "30D", days: 30 },
    { id: "90d", name: "90D", days: 90 }, { id: "365d", name: "1Y", days: 365 }
] as const;
export type RangeId = (typeof RANGES)[number]["id"];
const daysOf = (id: RangeId) => RANGES.find((r) => r.id === id)?.days ?? 30;
const words = (days: number) => (days === 365 ? "the last year" : `the last ${days} days`);
const WEEKDAY_LETTERS = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString([], { weekday: "narrow" }));
type Metric = "workouts" | "volume" | "time" | "sets";
const METRICS: readonly {
    id: Metric;
    name: string;
}[] = [
    { id: "workouts", name: "Sessions" }, { id: "volume", name: "Volume" }, { id: "time", name: "Time" }, { id: "sets", name: "Sets" }
];
const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayKey = (at: number) => keyOf(new Date(at * 1000));
const noon = (key: string) => new Date(`${key}T12:00:00`);
const addDays = (key: string, n: number) => { const d = noon(key); d.setDate(d.getDate() + n); return keyOf(d); };
const mondayOf = (key: string) => addDays(key, -((noon(key).getDay() + 6) % 7));
const workRows = (r: HistoryRecord): SetRow[] => (r.setRows?.length ? r.setRows.filter((x) => !x.warm) : Array.from({ length: r.sets }, () => ({ reps: r.reps, weight: r.weight })));
export const volumeOf = (r: HistoryRecord) => (r.timed ? 0 : workRows(r).reduce((n, x) => n + x.reps * (x.weight ?? 0), 0));
export const secondsOf = (r: HistoryRecord) => r.seconds ?? (r.timed ? r.sets * (r.duration ?? 40) : workRows(r).reduce((n, row) => n + row.reps * 4, 0)) + Math.max(0, r.sets - 1) * (r.rest ?? 60);
const heaviest = (r: HistoryRecord) => (r.timed ? 0 : Math.max(0, ...workRows(r).map((x) => x.weight ?? 0)));
const oneRm = (r: HistoryRecord) => (r.timed ? 0 : Math.max(0, ...workRows(r).filter(x => x.reps >= 1 && x.reps <= 12).map((x) => (x.weight ?? 0) * (1 + x.reps / 30))));
const mostReps = (r: HistoryRecord) => Math.max(0, ...workRows(r).map((x) => x.reps));
type Session = {
    id: string;
    day: string;
    at: number;
    workoutId: string | null;
    name: string;
    records: HistoryRecord[];
    sets: number;
    volume: number;
    seconds: number;
};
function sessionsOf(records: HistoryRecord[]): Session[] {
    const by = new Map<string, Session>();
    for (const r of records) {
        const day = dayKey(r.at), id = `${day}|${r.workoutId ?? r.workout}`;
        const s = by.get(id) ?? { id, day, at: r.at, workoutId: r.workoutId, name: r.workout || "Workout", records: [], sets: 0, volume: 0, seconds: 0 };
        s.records.push(r);
        s.at = Math.max(s.at, r.at);
        s.sets += r.sets;
        s.volume += volumeOf(r);
        s.seconds += secondsOf(r);
        by.set(id, s);
    }
    return [...by.values()].sort((a, b) => b.at - a.at);
}
type Totals = {
    sessions: number;
    sets: number;
    volume: number;
    seconds: number;
};
const totalsOf = (ss: Session[]): Totals => ({ sessions: ss.length, sets: ss.reduce((n, s) => n + s.sets, 0), volume: ss.reduce((n, s) => n + s.volume, 0), seconds: ss.reduce((n, s) => n + s.seconds, 0) });
const valueOf = (t: Totals, m: Metric) => (m === "workouts" ? t.sessions : m === "sets" ? t.sets : m === "volume" ? t.volume : t.seconds / 60);
function weekStreak(days: Set<string>, today: string): {
    now: number;
    best: number;
} {
    const weeks = new Set([...days].map(mondayOf));
    if (!weeks.size)
        return { now: 0, best: 0 };
    let w = mondayOf(today), now = 0;
    if (!weeks.has(w))
        w = addDays(w, -7);
    while (weeks.has(w)) {
        now += 1;
        w = addDays(w, -7);
    }
    const sorted = [...weeks].sort();
    let best = 0, run = 0, prev = "";
    for (const k of sorted) {
        run = prev && addDays(prev, 7) === k ? run + 1 : 1;
        best = Math.max(best, run);
        prev = k;
    }
    return { now, best };
}
const big = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n)));
const minutesText = (sec: number) => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ""}`.trim() : `${m}m`; };
const metricText = (m: Metric, v: number, unit: string) => (m === "workouts" ? String(Math.round(v)) : m === "sets" ? String(Math.round(v)) : m === "volume" ? `${big(v)} ${unit}` : minutesText(v * 60));
const dayName = (key: string, today: string) => (key === today ? "Today" : key === addDays(today, -1) ? "Yesterday"
    : noon(key).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }));
function change(a: number, b: number): ReactNode {
    if (!b && !a)
        return null;
    if (!b)
        return <Delta text="new" dir="up" good="up"/>;
    const pct = Math.round(((a - b) / b) * 100);
    return <Delta text={`${Math.abs(pct)}% vs before`} dir={pct > 0 ? "up" : pct < 0 ? "down" : "flat"} good="up"/>;
}
function recordLine(r: HistoryRecord, unit: string): string {
    if (r.timed)
        return `${r.sets} × ${durationText(r.duration ?? 0)}`;
    const w = workRows(r), reps = w.every((x) => x.reps === w[0]?.reps) ? String(w[0]?.reps ?? r.reps) : w.map((x) => x.reps).join("/");
    const ws = w.map((x) => x.weight ?? 0).filter((x) => x > 0), lo = Math.min(...ws), hi = Math.max(...ws);
    return `${w.length} × ${reps}${ws.length ? ` · ${lo === hi ? weightText(lo) : `${weightText(lo)}–${weightText(hi)}`} ${unit}` : ""}`;
}
const colourOf = (workouts: Workout[], s: {
    workoutId: string | null;
    name: string;
}) => {
    const w = workouts.find((x) => x.id === s.workoutId) ?? workouts.find((x) => x.name === s.name);
    return (w?.colour && COLOUR_HEX[w.colour]) || "var(--tk-accent)";
};
function useRange(records: HistoryRecord[], range: RangeId) {
    return useMemo(() => {
        const today = keyOf(new Date()), days = daysOf(range), from = addDays(today, -(days - 1)), before = addDays(from, -days);
        const all = sessionsOf(records);
        const inRange = all.filter((s) => s.day >= from);
        const prior = all.filter((s) => s.day >= before && s.day < from);
        return { today, days, from, all, inRange, prior, cur: totalsOf(inRange), prev: totalsOf(prior) };
    }, [records, range]);
}
type RangeData = ReturnType<typeof useRange>;
type PageProps = {
    records: HistoryRecord[];
    workouts: Workout[];
    unit: string;
    range: RangeId;
    onRange: (r: RangeId) => void;
};
export function HistoryPage(input: PageProps) {
    const records = useMemo(() => input.records.map(r => recordInUnit(r, input.unit)), [input.records, input.unit]);
    const p = { ...input, records };
    const d = useRange(p.records, p.range);
    return (<div className="tkp wkw-tkp" data-workout-history="">
      <Seg value={p.range} options={RANGES} onChange={p.onRange} label="Range"/>
      {!d.inRange.length ? <Card><p className="tkp-empty">No workouts in {words(d.days)}. Finish an exercise on a workout’s page and it shows here.</p></Card> : <>
        <TrendCard d={d} unit={p.unit}/>
        <DaysCard d={d} workouts={p.workouts}/>
      </>}
      <p className="tkp-note">History appears when an exercise is fully logged. Time includes estimates where no stopwatch was used.</p>
      <SessionsCard key={p.range} sessions={d.inRange} workouts={p.workouts} unit={p.unit} today={d.today}/>
    </div>);
}
function bucketsOf(d: RangeData) {
    if (d.days <= 30)
        return Array.from({ length: d.days }, (_, i) => { const k = addDays(d.from, i); return { key: k, from: k, to: k }; });
    if (d.days <= 90) {
        const out: {
            key: string;
            from: string;
            to: string;
        }[] = [];
        for (let w = mondayOf(d.from); w <= d.today; w = addDays(w, 7))
            out.push({ key: w, from: w, to: addDays(w, 6) });
        return out;
    }
    const out: {
        key: string;
        from: string;
        to: string;
    }[] = [], t = noon(d.today);
    for (let i = 11; i >= 0; i--) {
        const a = new Date(t.getFullYear(), t.getMonth() - i, 1, 12), b = new Date(t.getFullYear(), t.getMonth() - i + 1, 0, 12);
        out.push({ key: keyOf(a).slice(0, 7), from: keyOf(a), to: keyOf(b) });
    }
    return out;
}
function TrendCard({ d, unit }: {
    d: RangeData;
    unit: string;
}) {
    const [metric, setMetric] = useState<Metric>("workouts");
    const buckets = bucketsOf(d);
    const values = buckets.map((b) => valueOf(totalsOf(d.inRange.filter((s) => s.day >= b.from && s.day <= b.to)), metric));
    const scrub = useScrub(buckets.length);
    const at = scrub.sel, max = Math.max(...values, 0);
    const grain = d.days <= 30 ? "day" : d.days <= 90 ? "week" : "month";
    const labels = buckets.map((b, i) => grain === "day"
        ? (buckets.length <= 7 ? noon(b.from).toLocaleDateString([], { weekday: "short" }) : (buckets.length - 1 - i) % 5 === 0 ? String(Number(b.from.slice(8))) : null)
        : grain === "week" ? ((buckets.length - 1 - i) % 3 === 0 ? noon(b.from).toLocaleDateString([], { day: "numeric", month: "short" }) : null)
            : noon(b.from).toLocaleDateString([], { month: "narrow" }));
    const total = valueOf(d.cur, metric), perWeek = (d.cur.sessions / d.days) * 7;
    const caption = at === null
        ? <>in {words(d.days)}{metric === "workouts" ? <> · <b>{perWeek.toFixed(perWeek < 10 ? 1 : 0)}</b> a week on average</> : <> · {d.cur.sessions} {d.cur.sessions === 1 ? "workout" : "workouts"}</>}</>
        : grain === "day" ? dayName(buckets[at].from, d.today)
            : grain === "week" ? `Week of ${noon(buckets[at].from).toLocaleDateString([], { day: "numeric", month: "short" })}`
                : noon(buckets[at].from).toLocaleDateString([], { month: "long", year: "numeric" });
    const todayAt = buckets.findIndex((b) => d.today >= b.from && d.today <= b.to);
    return (<Card className="tkh-main" action={<Seg value={metric} options={METRICS} onChange={setMetric} label="Measure"/>}>
      <Headline value={metricText(metric, at === null ? total : values[at], unit)} unit={metric === "workouts" ? ((at === null ? total : values[at]) === 1 ? "workout" : "workouts") : metric === "sets" ? "sets" : undefined} caption={caption}/>
      <BarChart bars={values.map((v, i) => ({ key: buckets[i].key, value: v }))} labels={labels} scrub={scrub} today={todayAt >= 0 ? todayAt : undefined} axis={{ max: metric === "workouts" || metric === "sets" ? Math.max(2, Math.ceil(max / 2) * 2) : max <= 0 ? 1 : max * 1.1, fmt: (v) => metricText(metric, v, unit) }} label={`${METRICS.find((m) => m.id === metric)?.name} over ${words(d.days)}`}/>
    </Card>);
}
function DaysCard({ d, workouts }: {
    d: RangeData;
    workouts: Workout[];
}) {
    const byDay = new Map<string, Session[]>();
    for (const s of d.all)
        byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
    const trained = [...byDay.keys()].filter((k) => k >= d.from).length;
    const streak = weekStreak(new Set(byDay.keys()), d.today);
    const top = Math.max(1, ...[...byDay.values()].map((ss) => ss.reduce((n, s) => n + s.sets, 0)));
    const cell = (k: string): Cell => {
        const ss = byDay.get(k);
        if (!ss)
            return {};
        const sets = ss.reduce((n, s) => n + s.sets, 0);
        return { level: Math.max(1, Math.min(4, Math.ceil((sets / top) * 4))), dots: ss.map((s) => colourOf(workouts, s)), title: ss.map((s) => s.name).join(", ") };
    };
    const months: string[] = [];
    for (let m = d.from.slice(0, 7); m <= d.today.slice(0, 7); m = keyOf(new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 1, 12)).slice(0, 7))
        months.push(m);
    return (<Card title="Days trained">
      <Headline value={String(trained)} unit={trained === 1 ? "day" : "days"} caption={<>in {words(d.days)}{streak.now ? <> · <b>{streak.now}</b> {streak.now === 1 ? "week" : "weeks"} in a row</> : null}{streak.best > streak.now ? ` · best ${streak.best}` : ""}</>}/>
      {d.days <= 35 ? <WeeksGrid from={d.from} today={d.today} cell={cell} weekdays={WEEKDAY_LETTERS}/>
            : <div className="tkk-months" data-many={months.length > 4 ? "" : undefined}>{months.slice(-12).map((m) => <MonthGrid key={m} month={m} cell={cell} today={d.today} inRange={(k) => k >= d.from} weekdays={WEEKDAY_LETTERS}/>)}</div>}
    </Card>);
}
function SessionsCard({ sessions, workouts, unit, today }: {
    sessions: Session[];
    workouts: Workout[];
    unit: string;
    today: string;
}) {
    const [shown, setShown] = useState(12);
    if (!sessions.length)
        return null;
    const list = sessions.slice(0, shown);
    const days = [...new Set(list.map((s) => s.day))];
    return (<Card title="Sessions" action={<small className="wkw-muted">{sessions.length}</small>}>
      <div className="wkw-hist">
        {days.map((day) => (<div key={day} className="wkw-hday" data-history-day={day}>
            <h4>{dayName(day, today)}</h4>
            {list.filter((s) => s.day === day).map((s) => (<div key={s.id} className="wkw-hsess" data-session={s.name}>
                <div className="wkw-hsesshead">
                  <i className="wkw-hdot" style={{ background: colourOf(workouts, s) }}/>
                  <b>{s.name}</b>
                  <small>{[minutesText(s.seconds), `${s.sets} ${s.sets === 1 ? "set" : "sets"}`, s.volume ? `${big(s.volume)} ${unit}` : null].filter(Boolean).join(" · ")}</small>
                </div>
                <ul>{s.records.map((r) => <li key={r.id}><span>{r.exercise}</span><small>{recordLine(r, unit)}</small></li>)}</ul>
              </div>))}
          </div>))}
      </div>
      {sessions.length > shown && <button type="button" className="wkw-softbtn wide" data-act="more-sessions" onClick={() => setShown((n) => n + 20)}>Show more</button>}
    </Card>);
}
export function StatsPage(input: PageProps) {
    const records = useMemo(() => input.records.map(r => recordInUnit(r, input.unit)), [input.records, input.unit]);
    const p = { ...input, records };
    const d = useRange(p.records, p.range);
    const allDays = useMemo(() => new Set(d.all.map((s) => s.day)), [d.all]);
    const streak = weekStreak(allDays, d.today);
    if (!d.inRange.length && !d.prior.length)
        return (<div className="tkp wkw-tkp" data-workout-stats="">
      <Seg value={p.range} options={RANGES} onChange={p.onRange} label="Range"/>
      <Card><p className="tkp-empty">Nothing finished in {words(d.days)}, so there is nothing to count yet.</p></Card>
    </div>);
    const cards: {
        key: string;
        wide?: boolean;
        node: ReactNode;
    }[] = [
        { key: "week", node: <WeekCard d={d} unit={p.unit}/> },
        { key: "days", node: <WeekdayCard d={d}/> },
        { key: "progress", wide: true, node: <ProgressCard d={d} unit={p.unit}/> },
        { key: "records", node: <RecordsCard d={d} unit={p.unit}/> },
        { key: "split", node: <SplitCard d={d} workouts={p.workouts} unit={p.unit}/> }
    ];
    return (<div className="tkp wkw-tkp" data-workout-stats="">
      <Seg value={p.range} options={RANGES} onChange={p.onRange} label="Range"/>
      <div className="tkk-tiles" data-stat-tiles="">
        <Tile label="Sessions" value={String(d.cur.sessions)} sub={change(d.cur.sessions, d.prev.sessions)}/>
        <Tile label="Volume" value={d.cur.volume ? `${big(d.cur.volume)} ${p.unit}` : "–"} sub={change(d.cur.volume, d.prev.volume)}/>
        <Tile label="Time" value={d.cur.seconds ? minutesText(d.cur.seconds) : "–"} sub={change(d.cur.seconds, d.prev.seconds)}/>
        <Tile label="Week streak" value={`${streak.now} ${streak.now === 1 ? "week" : "weeks"}`} sub={streak.best > streak.now ? `Best ${streak.best} weeks` : streak.now ? "Longest so far" : undefined}/>
      </div>
      <div className="tkp-grid">{cards.map((c) => <div key={c.key} className={`tkp-cell${c.wide ? " wide" : ""}`}>{c.node}</div>)}</div>
    </div>);
}
function WeekCard({ d, unit }: {
    d: RangeData;
    unit: string;
}) {
    const mon = mondayOf(d.today), span = Math.round((noon(d.today).getTime() - noon(mon).getTime()) / 86400000);
    const lastMon = addDays(mon, -7), lastTo = addDays(lastMon, span);
    const a = totalsOf(d.all.filter((s) => s.day >= mon)), b = totalsOf(d.all.filter((s) => s.day >= lastMon && s.day <= lastTo));
    const rows: [
        string,
        number,
        number,
        (v: number) => string
    ][] = [
        ["Workouts", a.sessions, b.sessions, String], ["Sets", a.sets, b.sets, String],
        ["Volume", a.volume, b.volume, (v) => (v ? `${big(v)} ${unit}` : "–")], ["Time", a.seconds, b.seconds, (v) => (v ? minutesText(v) : "–")]
    ];
    return (<Card title="This week so far">
      <div className="wkw-vs">
        <div className="wkw-vshead"><span /><small>This week</small><small>Last week</small></div>
        {rows.map(([label, x, y, f]) => (<div key={label} className="wkw-vsrow"><span>{label}</span><b>{f(x)}</b><small>{f(y)}</small></div>))}
      </div>
      <p className="tkp-note">Last week is counted to the same day, so the two weeks compare fairly.</p>
    </Card>);
}
function WeekdayCard({ d }: {
    d: RangeData;
}) {
    const counts = [1, 2, 3, 4, 5, 6, 7].map((wd) => d.inRange.filter((s) => ((noon(s.day).getDay() + 6) % 7) + 1 === wd).length);
    const top = counts.indexOf(Math.max(...counts));
    return (<Card title="Days you train">
      <WeekBars values={counts.map((c) => c)} fmt={(v) => String(v)} labels={[1, 2, 3, 4, 5, 6, 7].map((x) => DAY_SHORT[x])}/>
      <p className="tkp-note">{counts[top] ? <>Most often on <b>{DAY_SHORT[top + 1]}</b>, over {words(d.days)}.</> : `No workouts in ${words(d.days)}.`}</p>
    </Card>);
}
function ProgressCard({ d, unit }: {
    d: RangeData;
    unit: string;
}) {
    const recs = d.inRange.flatMap((s) => s.records).sort((a, b) => a.at - b.at);
    const counts = new Map<string, number>();
    for (const r of recs)
        counts.set(r.exercise, (counts.get(r.exercise) ?? 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name]) => name);
    const [pick, setPick] = useState<string | null>(null);
    const name = pick && top.includes(pick) ? pick : top[0];
    const mine = recs.filter((r) => r.exercise === name);
    const byWeight = mine.some((r) => heaviest(r) > 0);
    const points = mine.map((r) => (byWeight ? heaviest(r) : r.timed ? (r.duration ?? 0) : mostReps(r)));
    const scrub = useScrub(points.length);
    if (!name)
        return <Card title="Exercise progress"><p className="tkp-empty">Finish an exercise to see it grow here.</p></Card>;
    const fmt = (v: number) => (byWeight ? `${weightText(v)} ${unit}` : mine[0]?.timed ? durationText(Math.round(v)) : `${Math.round(v)} reps`);
    const at = scrub.sel, best = Math.max(...points), rm = Math.max(...mine.map(oneRm));
    const lo = Math.min(...points), hi = Math.max(...points), padV = (hi - lo) * 0.25 || Math.max(1, hi * 0.1);
    return (<Card title="Exercise progress" action={top.length > 1 ? (<span className="ws-select"><select className="wkw-pickex" aria-label="Exercise" data-progress-pick="" value={name} onChange={(e) => setPick(e.target.value)}>
        {top.map((t) => <option key={t} value={t}>{t}</option>)}
      </select><WIcon d={CHROME.chevron}/></span>) : undefined}>
      <Headline value={fmt(at === null ? points[points.length - 1] : points[at])} caption={at === null ? <>{byWeight ? "Heaviest set" : "Best set"}, last time · best <b>{fmt(best)}</b>{byWeight && rm > 0 ? <> · est. 1RM <b>{weightText(Math.round(rm * 2) / 2)} {unit}</b></> : null}</>
            : dayName(dayKey(mine[at].at), d.today)}/>
      <LineChart points={points} labels={mine.map((r, i) => (i === 0 || i === mine.length - 1 ? noon(dayKey(r.at)).toLocaleDateString([], { day: "numeric", month: "short" }) : null))} axis={{ min: Math.max(0, lo - padV), max: hi + padV, fmt }} scrub={scrub} label={`${name} over ${words(d.days)}`} dots={points.length <= 30}/>
      {byWeight && rm > 0 && <p className="tkp-note">Estimated 1RM uses Epley from working sets of 1–12 reps.</p>}
    </Card>);
}
function RecordsCard({ d, unit }: {
    d: RangeData;
    unit: string;
}) {
    const best = new Map<string, {
        w: number;
        at: number;
    }>();
    for (const r of d.inRange.flatMap((s) => s.records)) {
        const w = heaviest(r);
        if (w > 0 && w > (best.get(r.exercise)?.w ?? 0))
            best.set(r.exercise, { w, at: r.at });
    }
    const rows = [...best.entries()].sort((a, b) => b[1].w - a[1].w).slice(0, 6);
    const top = rows[0]?.[1].w ?? 1;
    return (<Card title="Best loads in range">
      {rows.length ? <Legend rows={rows.map(([name, b]) => ({ key: name, hue: "var(--tk-accent)", share: b.w / top, pct: false,
                label: <>{name}<small className="wkw-legendsub"> · {dayName(dayKey(b.at), d.today)}</small></>, value: `${weightText(b.w)} ${unit}` }))}/>
            : <p className="tkp-empty">No weighted sets in {words(d.days)}.</p>}
    </Card>);
}
function SplitCard({ d, workouts, unit }: {
    d: RangeData;
    workouts: Workout[];
    unit: string;
}) {
    const useVolume = d.cur.volume > 0;
    const by = new Map<string, {
        name: string;
        v: number;
        hue: string;
    }>();
    for (const s of d.inRange) {
        const k = s.workoutId ?? s.name, e = by.get(k) ?? { name: s.name, v: 0, hue: colourOf(workouts, s) };
        e.v += useVolume ? s.volume : s.sets;
        by.set(k, e);
    }
    const parts = [...by.entries()].sort((a, b) => b[1].v - a[1].v);
    const total = parts.reduce((n, [, e]) => n + e.v, 0) || 1;
    if (!parts.length)
        return <Card title="Where the work went"><p className="tkp-empty">No workouts in {words(d.days)}.</p></Card>;
    return (<Card title="Where the work went">
      <div className="wkw-split">
        <Donut parts={parts.map(([k, e]) => ({ key: k, value: e.v, hue: e.hue }))} size={128} thick={14} center={<><b>{useVolume ? big(total) : total}</b><small>{useVolume ? unit : "sets"}</small></>}/>
        <Legend rows={parts.slice(0, 5).map(([k, e]) => ({ key: k, label: e.name, value: useVolume ? `${big(e.v)} ${unit}` : `${e.v} sets`, share: e.v / total, hue: e.hue }))}/>
      </div>
    </Card>);
}

"use client";
import { useMemo, useState, type ReactNode } from "react";
import type { Item } from "../../items.ts";
import { formatDate } from "../../date-format.ts";
import { BarChart, Card, Delta, Headline, HourStrip, Legend, MonthGrid, Seg, Tile, WeekBars, WeeksGrid, useScrub, type Cell } from "../tracker-kit.tsx";
import "../tracker-pages.css";
import "./pages.css";
import { lengthOf } from "./shared.ts";
export const PLAN_RANGES = [
    { id: "7d", name: "7D", days: 7 }, { id: "30d", name: "30D", days: 30 },
    { id: "90d", name: "90D", days: 90 }, { id: "365d", name: "1Y", days: 365 }
] as const;
export type PlanRange = (typeof PLAN_RANGES)[number]["id"];
export type PlanLine = Item & {
    history?: number[];
    completionCount?: number;
};
export type PlanGroup = {
    key: string;
    name: string;
    hue: string | null;
};
export type PlanPagesProps = {
    lines: PlanLine[];
    groupOf?: (it: PlanLine) => PlanGroup | null;
    groupWord?: string;
    daily: boolean;
    repeats: boolean;
    range: PlanRange;
    onRange: (r: PlanRange) => void;
    fixedRange?: boolean;
    finished?: (it: PlanLine) => boolean;
};
export type PlanStatsProps = PlanPagesProps & {
    countdown?: boolean;
    now?: {
        label: string;
        done: number;
        total: number;
    } | null;
    planned?: {
        label: string;
        mins: number;
    } | null;
    byDay?: {
        key: string;
        label: string;
        done: number;
        total: number;
        today: boolean;
    }[] | null;
    subjects?: {
        name: string;
        n: number;
        mins: number;
    }[] | null;
};
const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayKey = (at: number) => keyOf(new Date(at * 1000));
const noon = (key: string) => new Date(`${key}T12:00:00`);
const addDays = (key: string, n: number) => { const d = noon(key); d.setDate(d.getDate() + n); return keyOf(d); };
const mondayOf = (key: string) => addDays(key, -((noon(key).getDay() + 6) % 7));
const daysOf = (id: PlanRange) => PLAN_RANGES.find((r) => r.id === id)?.days ?? 30;
const words = (days: number) => (days === 365 ? "the last year" : `the last ${days} days`);
const short = (key: string) => formatDate(noon(key), { day: "numeric", month: "short" });
const dayName = (key: string, today: string) => (key === today ? "Today" : key === addDays(today, -1) ? "Yesterday"
    : formatDate(noon(key), { weekday: "short", day: "numeric", month: "short" }));
const timeOf = (at: number) => formatDate(new Date(at * 1000), { hour: "numeric", minute: "2-digit" });
const WEEKDAY_LETTERS = Array.from({ length: 7 }, (_, i) => formatDate(new Date(2024, 0, 1 + i, 12), { weekday: "narrow" }));
const WEEKDAY_SHORT = Array.from({ length: 7 }, (_, i) => formatDate(new Date(2024, 0, 1 + i, 12), { weekday: "short" }));
const weekdayOf = (key: string) => (noon(key).getDay() + 6) % 7;
type Tick = {
    key: string;
    id: string;
    at: number;
    day: string;
    text: string;
    group: PlanGroup | null;
};
function ticksOf(lines: PlanLine[], groupOf?: (it: PlanLine) => PlanGroup | null): Tick[] {
    const seen = new Set<string>(), out: Tick[] = [];
    for (const it of lines) {
        const stamps = [...(it.history ?? []), ...(it.done && it.doneAt ? [it.doneAt] : [])];
        if (!stamps.length)
            continue;
        const group = groupOf?.(it) ?? null;
        for (const at of stamps) {
            const day = dayKey(at), key = `${it.id}|${day}`;
            if (seen.has(key))
                continue;
            seen.add(key);
            out.push({ key, id: it.id, at, day, text: it.text, group });
        }
    }
    return out.sort((a, b) => b.at - a.at);
}
function useTicks(lines: PlanLine[], groupOf: PlanPagesProps["groupOf"], range: PlanRange) {
    return useMemo(() => {
        const today = keyOf(new Date()), days = daysOf(range), from = addDays(today, -(days - 1)), before = addDays(from, -days);
        const all = ticksOf(lines, groupOf);
        return {
            today, days, from, all,
            inRange: all.filter((t) => t.day >= from),
            prior: all.filter((t) => t.day >= before && t.day < from),
            first: all.length ? all[all.length - 1].day : null,
        };
    }, [lines, groupOf, range]);
}
type Ticks = ReturnType<typeof useTicks>;
const daysIn = (ts: Tick[]) => new Set(ts.map((t) => t.day)).size;
function streakOf(days: Set<string>, today: string, daily: boolean): {
    now: number;
    best: number;
} {
    const units = daily ? days : new Set([...days].map(mondayOf));
    if (!units.size)
        return { now: 0, best: 0 };
    const step = daily ? 1 : 7;
    let k = daily ? today : mondayOf(today), now = 0;
    if (!units.has(k))
        k = addDays(k, -step);
    while (units.has(k)) {
        now += 1;
        k = addDays(k, -step);
    }
    let best = 0, run = 0, prev = "";
    for (const x of [...units].sort()) {
        run = prev && addDays(prev, step) === x ? run + 1 : 1;
        best = Math.max(best, run);
        prev = x;
    }
    return { now, best };
}
function change(a: number, b: number): ReactNode {
    if (!a && !b)
        return null;
    if (!b)
        return <Delta text="new" dir="up" good="up"/>;
    const pct = Math.round(((a - b) / b) * 100);
    return <Delta text={`${Math.abs(pct)}% vs before`} dir={pct > 0 ? "up" : pct < 0 ? "down" : "flat"} good="up"/>;
}
const accentOf = (t: {
    group: PlanGroup | null;
}) => t.group?.hue ?? "var(--tk-accent)";
export function PlannerHistoryPage(p: PlanPagesProps) {
    const d = useTicks(p.lines, p.groupOf, p.range);
    return (<div className="tkp pn-tkp" data-planner-history="">
      {!p.fixedRange && <Seg value={p.range} options={PLAN_RANGES} onChange={p.onRange} label="Range"/>}
      {!d.inRange.length ? <Card><p className="tkp-empty">{d.all.length ? `Nothing ticked in ${words(d.days)}. Pick a longer range.`
                : p.repeats ? "Nothing ticked yet. Each tick from now on is kept here, day by day."
                    : "Nothing ticked yet. A line you tick shows here on the day you ticked it."}</p></Card> : <>
        <TrendCard d={d} daily={p.daily}/>
        <DaysCard d={d} daily={p.daily}/>
      </>}
      <LogCard ticks={d.all} today={d.today}/>
    </div>);
}
function bucketsOf(d: Ticks) {
    if (d.days <= 30)
        return Array.from({ length: d.days }, (_, i) => { const k = addDays(d.from, i); return { key: k, from: k, to: k }; });
    const out: {
        key: string;
        from: string;
        to: string;
    }[] = [];
    if (d.days <= 90) {
        for (let w = mondayOf(d.from); w <= d.today; w = addDays(w, 7))
            out.push({ key: w, from: w, to: addDays(w, 6) });
        return out;
    }
    const t = noon(d.today);
    for (let i = 11; i >= 0; i--) {
        const a = new Date(t.getFullYear(), t.getMonth() - i, 1, 12), b = new Date(t.getFullYear(), t.getMonth() - i + 1, 0, 12);
        out.push({ key: keyOf(a).slice(0, 7), from: keyOf(a), to: keyOf(b) });
    }
    return out;
}
function TrendCard({ d, daily }: {
    d: Ticks;
    daily: boolean;
}) {
    const buckets = bucketsOf(d);
    const values = buckets.map((b) => d.inRange.filter((t) => t.day >= b.from && t.day <= b.to).length);
    const scrub = useScrub(buckets.length);
    const at = scrub.sel, max = Math.max(...values, 0);
    const grain = d.days <= 30 ? "day" : d.days <= 90 ? "week" : "month";
    const labels = buckets.map((b, i) => grain === "day"
        ? (buckets.length <= 7 ? formatDate(noon(b.from), { weekday: "short" }) : (buckets.length - 1 - i) % 5 === 0 ? String(Number(b.from.slice(8))) : null)
        : grain === "week" ? ((buckets.length - 1 - i) % 3 === 0 ? short(b.from) : null)
            : formatDate(noon(b.from), { month: "narrow" }));
    const total = d.inRange.length, avg = daily ? total / d.days : (total / d.days) * 7;
    const shown = at === null ? total : values[at];
    const caption = at === null
        ? <>in {words(d.days)} · <b>{avg.toFixed(avg < 10 ? 1 : 0)}</b> a {daily ? "day" : "week"} on average</>
        : grain === "day" ? dayName(buckets[at].from, d.today)
            : grain === "week" ? `Week of ${short(buckets[at].from)}`
                : formatDate(noon(buckets[at].from), { month: "long", year: "numeric" });
    const todayAt = buckets.findIndex((b) => d.today >= b.from && d.today <= b.to);
    return (<Card className="tkh-main">
      <Headline value={String(shown)} unit="done" caption={caption}/>
      <BarChart bars={values.map((v, i) => ({ key: buckets[i].key, value: v }))} labels={labels} scrub={scrub} today={todayAt >= 0 ? todayAt : undefined} axis={{ max: Math.max(2, Math.ceil(max / 2) * 2), fmt: (v) => String(Math.round(v)) }} label={`Lines done over ${words(d.days)}`}/>
    </Card>);
}
function DaysCard({ d, daily }: {
    d: Ticks;
    daily: boolean;
}) {
    const byDay = new Map<string, Tick[]>();
    for (const t of d.all)
        byDay.set(t.day, [...(byDay.get(t.day) ?? []), t]);
    const active = [...byDay.keys()].filter((k) => k >= d.from).length;
    const streak = streakOf(new Set(byDay.keys()), d.today, daily);
    const top = Math.max(1, ...[...byDay.values()].map((ts) => ts.length));
    const cell = (k: string): Cell => {
        const ts = byDay.get(k);
        if (!ts)
            return {};
        return { level: Math.max(1, Math.min(4, Math.ceil((ts.length / top) * 4))), dots: [...new Set(ts.map(accentOf))],
            title: `${dayName(k, d.today)}: ${ts.map((t) => t.text).join(", ")}` };
    };
    const months: string[] = [];
    for (let m = d.from.slice(0, 7); m <= d.today.slice(0, 7); m = keyOf(new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 1, 12)).slice(0, 7))
        months.push(m);
    const unit = daily ? (streak.now === 1 ? "day" : "days") : (streak.now === 1 ? "week" : "weeks");
    return (<Card title="Days you ticked">
      <Headline value={String(active)} unit={active === 1 ? "day" : "days"} caption={<>in {words(d.days)}{streak.now ? <> · <b>{streak.now}</b> {unit} in a row</> : null}{streak.best > streak.now ? ` · best ${streak.best}` : ""}</>}/>
      {d.days <= 35 ? <WeeksGrid from={d.from} today={d.today} cell={cell} weekdays={WEEKDAY_LETTERS}/>
            : <div className="tkk-months" data-many={months.length > 4 ? "" : undefined}>{months.slice(-12).map((m) => <MonthGrid key={m} month={m} cell={cell} today={d.today} inRange={(k) => k >= d.from} weekdays={WEEKDAY_LETTERS}/>)}</div>}
    </Card>);
}
function LogCard({ ticks, today }: {
    ticks: Tick[];
    today: string;
}) {
    const [shown, setShown] = useState(40);
    if (!ticks.length)
        return null;
    const list = ticks.slice(0, shown);
    const days = [...new Set(list.map((t) => t.day))];
    return (<Card title="Done" action={<small className="pn-tkp-count">{ticks.length}</small>}>
      <div className="pn-hist">
        {days.map((day) => (<div key={day} className="pn-hday" data-history-day={day}>
            <h4>{dayName(day, today)}</h4>
            <ul>{list.filter((t) => t.day === day).map((t) => (<li key={t.key} data-history-line={t.text}>
                <i style={{ background: accentOf(t) }} aria-hidden="true"/>
                <span>{t.text}</span>
                {t.group && <small>{t.group.name}</small>}
                <time dateTime={new Date(t.at * 1000).toISOString()}>{timeOf(t.at)}</time>
              </li>))}</ul>
          </div>))}
      </div>
      {ticks.length > shown && <button type="button" className="tkh-more" data-act="more-history" onClick={() => setShown((n) => n + 60)}>Show more</button>}
    </Card>);
}
export function PlannerStatsPage(p: PlanStatsProps) {
    const d = useTicks(p.lines, p.groupOf, p.range);
    if (p.countdown)
        return <CountdownStats lines={p.lines} today={d.today}/>;
    const streak = streakOf(new Set(d.all.map((t) => t.day)), d.today, p.daily);
    const active = daysIn(d.inRange), activeBefore = daysIn(d.prior);
    const unit = p.daily ? (streak.now === 1 ? "day" : "days") : (streak.now === 1 ? "week" : "weeks");
    const cards: {
        key: string;
        wide?: boolean;
        node: ReactNode;
    }[] = [];
    if (p.byDay?.length)
        cards.push({ key: "byday", node: <ByDayCard rows={p.byDay}/> });
    if (d.all.length) {
        cards.push({ key: "week", node: <WeekCard d={d}/> });
        cards.push({ key: "weekday", node: <WeekdayCard d={d}/> });
        const groups = groupRows(d.inRange);
        if (groups.length > 1)
            cards.push({ key: "groups", node: <GroupsCard rows={groups} title={p.groupWord ?? "By column"} d={d}/> });
        cards.push({ key: "kept", node: <KeptCard d={d} lines={p.lines}/> });
        if (d.inRange.length >= 3)
            cards.push({ key: "hours", node: <HoursCard d={d}/> });
    }
    if (p.subjects?.length)
        cards.push({ key: "subjects", node: <SubjectsCard rows={p.subjects}/> });
    if (p.lines.some((it) => it.dueAt))
        cards.push({ key: "dates", node: <DatesCard lines={p.lines} today={d.today} finished={p.finished}/> });
    if (cards.length % 2 === 1)
        cards[cards.length - 1].wide = true;
    return (<div className="tkp pn-tkp" data-planner-stats="">
      {!p.fixedRange && <Seg value={p.range} options={PLAN_RANGES} onChange={p.onRange} label="Range"/>}
      <div className="tkk-tiles" data-stat-tiles="">
        {p.now && <Tile label={p.now.label} value={p.now.total ? `${p.now.done}/${p.now.total}` : "–"} sub={p.now.total ? `${Math.round((p.now.done / p.now.total) * 100)}% done` : "Nothing planned"}/>}
        <Tile label="Done" value={String(d.inRange.length)} sub={change(d.inRange.length, d.prior.length)}/>
        <Tile label="Days active" value={String(active)} sub={change(active, activeBefore)}/>
        <Tile label={p.daily ? "Day streak" : "Week streak"} value={`${streak.now} ${unit}`} sub={streak.best > streak.now ? `Best ${streak.best}` : streak.now ? "Longest so far" : undefined}/>
        {p.planned && p.planned.mins > 0 && <Tile label={p.planned.label} value={lengthOf(p.planned.mins)} sub="from each line’s length"/>}
      </div>
      {!d.all.length && <Card><p className="tkp-empty">{p.repeats ? "No ticks recorded yet. Each tick from now on is kept, and these numbers fill in."
                : "Nothing ticked yet. Tick a line when it’s done and it counts here."}</p></Card>}
      {cards.length > 0 && <div className="tkp-grid">{cards.map((c) => <div key={c.key} className={`tkp-cell${c.wide ? " wide" : ""}`}>{c.node}</div>)}</div>}
      {d.first && <p className="tkp-note pn-tkp-foot">Counted from {short(d.first)}, the first tick on record{p.repeats ? "." : ". A line you untick leaves the count."}</p>}
    </div>);
}
function WeekCard({ d }: {
    d: Ticks;
}) {
    const mon = mondayOf(d.today), span = Math.round((noon(d.today).getTime() - noon(mon).getTime()) / 86400000);
    const lastMon = addDays(mon, -7), lastTo = addDays(lastMon, span);
    const a = d.all.filter((t) => t.day >= mon), b = d.all.filter((t) => t.day >= lastMon && t.day <= lastTo);
    const rows: [
        string,
        number,
        number
    ][] = [["Done", a.length, b.length], ["Days active", daysIn(a), daysIn(b)]];
    return (<Card title="This week so far">
      <div className="pn-vs">
        <div className="pn-vshead"><span /><small>This week</small><small>Last week</small></div>
        {rows.map(([label, x, y]) => <div key={label} className="pn-vsrow"><span>{label}</span><b>{x}</b><small>{y}</small></div>)}
      </div>
      <p className="tkp-note">Last week is counted to the same day, so the two weeks compare fairly.</p>
    </Card>);
}
function WeekdayCard({ d }: {
    d: Ticks;
}) {
    const counts = [0, 1, 2, 3, 4, 5, 6].map((wd) => d.inRange.filter((t) => weekdayOf(t.day) === wd).length);
    const top = counts.indexOf(Math.max(...counts));
    return (<Card title="Days you tick most">
      <WeekBars values={counts} fmt={(v) => String(v)} labels={WEEKDAY_SHORT}/>
      <p className="tkp-note">{counts[top] ? <>Most often on <b>{WEEKDAY_SHORT[top]}</b>, over {words(d.days)}.</> : `Nothing ticked in ${words(d.days)}.`}</p>
    </Card>);
}
function groupRows(ts: Tick[]) {
    const by = new Map<string, {
        group: PlanGroup;
        n: number;
    }>();
    for (const t of ts)
        if (t.group) {
            const e = by.get(t.group.key) ?? { group: t.group, n: 0 };
            e.n += 1;
            by.set(t.group.key, e);
        }
    return [...by.values()].sort((a, b) => b.n - a.n);
}
function GroupsCard({ rows, title, d }: {
    rows: {
        group: PlanGroup;
        n: number;
    }[];
    title: string;
    d: Ticks;
}) {
    const total = rows.reduce((n, r) => n + r.n, 0) || 1;
    return (<Card title={title}>
      <Legend rows={rows.slice(0, 8).map((r) => ({ key: r.group.key, label: r.group.name, value: String(r.n), share: r.n / total, hue: r.group.hue ?? "var(--tk-accent)" }))}/>
      <p className="tkp-note">Lines done in {words(d.days)}, by where they sit.</p>
    </Card>);
}
function KeptCard({ d, lines }: {
    d: Ticks;
    lines: PlanLine[];
}) {
    const by = new Map<string, {
        text: string;
        n: number;
        last: number;
        hue: string;
    }>();
    for (const t of d.inRange) {
        const e = by.get(t.id) ?? { text: t.text, n: 0, last: 0, hue: accentOf(t) };
        e.n += 1;
        e.last = Math.max(e.last, t.at);
        by.set(t.id, e);
    }
    const rows = [...by.entries()].sort((a, b) => b[1].n - a[1].n || b[1].last - a[1].last).slice(0, 6);
    const top = rows[0]?.[1].n ?? 1;
    const never = lines.filter((it) => !by.has(it.id)).length;
    return (<Card title="Most kept">
      {rows.length ? <Legend rows={rows.map(([id, e]) => ({ key: id, hue: e.hue, share: e.n / top, pct: false,
                label: <>{e.text}<small className="pn-tkp-sub"> · last {dayName(dayKey(e.last), d.today)}</small></>, value: `${e.n}×` }))}/>
            : <p className="tkp-empty">Nothing ticked in {words(d.days)}.</p>}
      {never > 0 && <p className="tkp-note">{never} of {lines.length} {lines.length === 1 ? "line" : "lines"} not ticked in {words(d.days)}.</p>}
    </Card>);
}
function HoursCard({ d }: {
    d: Ticks;
}) {
    const hours = Array.from({ length: 24 }, () => 0);
    for (const t of d.inRange)
        hours[new Date(t.at * 1000).getHours()] += 1;
    const peak = hours.indexOf(Math.max(...hours));
    return (<Card title="When you tick">
      <HourStrip hours={hours}/>
      <p className="tkp-note">Most ticks around <b>{formatDate(new Date(2024, 0, 1, peak), { hour: "numeric" })}</b>.</p>
    </Card>);
}
function ByDayCard({ rows }: {
    rows: NonNullable<PlanStatsProps["byDay"]>;
}) {
    return (<Card title="This week by day">
      <Legend track rows={rows.map((r) => ({ key: r.key, hue: "var(--tk-accent)", pct: false, share: r.total ? r.done / r.total : undefined,
            label: r.today ? <b>{r.label} · today</b> : r.label, value: r.total ? `${r.done}/${r.total}` : "–" }))}/>
      <p className="tkp-note">Done of planned, day by day.</p>
    </Card>);
}
function SubjectsCard({ rows }: {
    rows: NonNullable<PlanStatsProps["subjects"]>;
}) {
    const top = Math.max(1, ...rows.map((r) => r.mins || r.n));
    return (<Card title="By subject">
      <Legend rows={rows.slice(0, 10).map((r) => ({ key: r.name, hue: "var(--tk-accent)", pct: false, share: (r.mins || r.n) / top,
            label: <>{r.name}{r.mins > 0 && <small className="pn-tkp-sub"> · {lengthOf(r.mins)}</small>}</>, value: `${r.n} ${r.n === 1 ? "class" : "classes"}` }))}/>
      <p className="tkp-note">Classes a week, whatever period they sit in.</p>
    </Card>);
}
function DatesCard({ lines, today, finished }: {
    lines: PlanLine[];
    today: string;
    finished?: (it: PlanLine) => boolean;
}) {
    const over = (it: PlanLine) => it.done || !!finished?.(it);
    const open = lines.filter((it) => it.dueAt && !over(it)), soon = addDays(today, 7);
    const late = open.filter((it) => dayKey(it.dueAt!) < today).length;
    const week = open.filter((it) => { const k = dayKey(it.dueAt!); return k >= today && k <= soon; }).length;
    const later = open.length - late - week, done = lines.filter((it) => it.dueAt && over(it)).length;
    const total = late + week + later + done || 1;
    const bar = (n: number) => (n ? n / total : undefined);
    return (<Card title="Dates">
      <Legend rows={[
            { key: "late", label: "Past their date", value: String(late), share: bar(late), pct: false, hue: "var(--ws-danger, #e5484d)" },
            { key: "week", label: "In the next 7 days", value: String(week), share: bar(week), pct: false, hue: "var(--tk-accent)" },
            { key: "later", label: "Later", value: String(later), share: bar(later), pct: false, hue: "color-mix(in srgb, var(--tk-accent) 45%, transparent)" },
            { key: "done", label: "Done", value: String(done), share: bar(done), pct: false, hue: "var(--tk-good)" }
        ]}/>
    </Card>);
}
function CountdownStats({ lines, today }: {
    lines: PlanLine[];
    today: string;
}) {
    const endOf = (at: number) => { const x = new Date(at * 1000); x.setHours(23, 59, 59, 999); return x.getTime() / 1000; };
    const dated = lines.filter((it) => it.dueAt);
    const reached = dated.filter((it) => it.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
    const onTime = (it: PlanLine) => !!it.doneAt && it.doneAt <= endOf(it.dueAt!);
    const late = dated.filter((it) => !it.done && dayKey(it.dueAt!) < today);
    const upcoming = dated.filter((it) => !it.done && dayKey(it.dueAt!) >= today).sort((a, b) => a.dueAt! - b.dueAt!);
    const daysTo = (at: number) => Math.round((noon(dayKey(at)).getTime() - noon(today).getTime()) / 86400000);
    const inWords = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);
    const final = dated.reduce<PlanLine | null>((f, it) => (!f || it.dueAt! > f.dueAt! ? it : f), null);
    const left = final ? daysTo(final.dueAt!) : 0;
    return (<div className="tkp pn-tkp" data-planner-stats="">
      <div className="tkk-tiles" data-stat-tiles="">
        <Tile label="Reached" value={dated.length ? `${reached.length}/${dated.length}` : "–"} sub={reached.length ? `${reached.filter(onTime).length} on time` : "none yet"}/>
        <Tile label="Coming up" value={String(upcoming.length)} sub={upcoming[0] ? `next ${inWords(daysTo(upcoming[0].dueAt!))}` : "nothing dated"}/>
        <Tile label="Late" value={String(late.length)} sub={late.length ? "past their date" : "none"}/>
        <Tile label="Final date" value={!final ? "–" : final.done ? "Reached" : left < 0 ? "Late" : left === 0 ? "Today" : `${left} ${left === 1 ? "day" : "days"}`} sub={final ? final.text : "nothing dated"}/>
      </div>
      <div className="tkp-grid">
        <div className="tkp-cell"><Card title="Coming up">
          {upcoming.length ? <Legend rows={upcoming.slice(0, 8).map((it) => ({ key: it.id, hue: "var(--tk-accent)",
                label: <>{it.text}<small className="pn-tkp-sub"> · {short(dayKey(it.dueAt!))}</small></>, value: inWords(daysTo(it.dueAt!)) }))}/>
            : <p className="tkp-empty">Nothing dated ahead.</p>}
        </Card></div>
        <div className="tkp-cell"><Card title="Reached">
          {reached.length ? <Legend rows={reached.slice(0, 8).map((it) => {
                const over = it.doneAt ? Math.max(0, daysTo(it.doneAt) - daysTo(it.dueAt!)) : 0;
                return { key: it.id, hue: onTime(it) ? "var(--tk-good)" : "var(--tk-warn)",
                    label: <>{it.text}{it.doneAt ? <small className="pn-tkp-sub"> · {short(dayKey(it.doneAt))}</small> : null}</>,
                    value: onTime(it) ? "On time" : `${over} ${over === 1 ? "day" : "days"} late` };
            })}/> : <p className="tkp-empty">Tick a date when you reach it. It counts here, on time or late.</p>}
        </Card></div>
      </div>
    </div>);
}

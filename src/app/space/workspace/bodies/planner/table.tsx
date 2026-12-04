"use client";
import { useState, type CSSProperties } from "react";
import type { Item } from "../../items.ts";
import type { PlannerLookProps, PlannerRow } from "./types.ts";
import { PlannerTray } from "./core/index.ts";
import { Shopping } from "./week.tsx";
import { FULL_DAY, clock, dayMonth, hmOf, hueStyle, inkOn, isNow, lineHue, minOf } from "./shared.ts";
import "./core/core.css";
const cellLabel = (row: PlannerRow, col: string) => `${FULL_DAY[row.weekday] ?? row.label} · ${col}`;
export function MealMenu(p: PlannerLookProps) {
    const cols = p.grid.cols;
    const wide = p.width >= Math.max(620, 110 + cols.length * 150);
    const dish = (it: Item) => p.renderLine(it, { variant: "plan", tick: "end", className: "pm-dish" });
    const ideas = p.someday && (<PlannerTray title="Ideas" count={p.someday.length} emptyHint="No day yet" laneProps={p.laneProps(null, cols[0], "Ideas")} adder={p.renderAdder(null, cols[0], "Ideas", { text: "Add an idea" })}>
      {p.someday.map(dish)}
    </PlannerTray>);
    if (wide) {
        return p.renderPage(<>
        <div className="pm-table" style={{ ["--pm-cols" as string]: cols.length } as CSSProperties}>
          <div className="pm-thead">
            <span />
            {cols.map((c, i) => (<span key={c} style={hueStyle(p.slotHue(i))}>
                <i aria-hidden="true"/>
                {c}
              </span>))}
          </div>
          {p.rows.map((row) => {
                const d = p.dateOf(row);
                return (<div key={row.key} className={`pm-row${row.today ? " today" : ""}`}>
                <div className="pm-day">
                  <span className="pm-day-top">
                    <b>{row.weekday}</b>
                    <span className="pm-num">{d.getDate()}</span>
                  </span>
                  <small>{row.today ? "Today" : dayMonth(d)}</small>
                </div>
                {cols.map((c, i) => {
                        const lines = p.linesIn(row, c);
                        return (<div key={c} className={`pm-cell${lines.length ? " filled" : ""}`} style={hueStyle(p.slotHue(i))} {...p.laneProps(row, c, cellLabel(row, c))}>
                      {lines.map(dish)}
                      {p.renderAdder(row, c, cellLabel(row, c))}
                    </div>);
                    })}
              </div>);
            })}
        </div>
        {ideas}
        {p.modules.has("grocery") && (<Shopping p={p} dinners={p.rows.flatMap((r) => cols.flatMap((c) => p.linesIn(r, c)))}/>)}
      </>);
    }
    const overview = (<div className="pm-strip" aria-hidden="true">
      {p.rows.map((row) => (<span key={row.key} className={row.today ? "today" : undefined}>
          <b>{row.weekday.slice(0, 1)}</b>
          <i>
            {cols.map((c, i) => (<em key={c} className={p.linesIn(row, c).length ? "on" : undefined} style={hueStyle(p.slotHue(i))}/>))}
          </i>
        </span>))}
    </div>);
    return p.renderPage(<>
      <div className="pm-days">
        {p.rows.map((row) => (<section key={row.key} className={`pm-daycard${row.today ? " today" : ""}`}>
            <header>
              <b>{row.today ? `Today · ${row.weekday}` : FULL_DAY[row.weekday] ?? row.label}</b>
              <span>{dayMonth(p.dateOf(row))}</span>
            </header>
            {cols.map((c, i) => {
                const lines = p.linesIn(row, c);
                return (<div key={c} className="pm-slot" style={hueStyle(p.slotHue(i))} {...p.laneProps(row, c, cellLabel(row, c))}>
                  <span className="pm-slotname">
                    <i aria-hidden="true"/>
                    {c}
                  </span>
                  <div className="pm-slotlines">
                    {lines.map(dish)}
                    {p.renderAdder(row, c, cellLabel(row, c), lines.length ? {} : { text: `Add ${c.toLowerCase()}`, className: "pm-ask" })}
                  </div>
                </div>);
            })}
          </section>))}
      </div>
      {ideas}
      {p.modules.has("grocery") && (<Shopping p={p} dinners={p.rows.flatMap((r) => cols.flatMap((c) => p.linesIn(r, c)))}/>)}
    </>, overview);
}
export function RevisionGrid(p: PlannerLookProps) {
    const cols = p.grid.cols;
    const [picked, setPicked] = useState<string | null>(null);
    const wide = p.width >= Math.max(640, 110 + cols.length * 160);
    const counts = cols.map((c) => {
        const all = p.rows.flatMap((r) => p.linesIn(r, c));
        return { done: all.filter((i) => i.done).length, total: all.length };
    });
    const topic = (it: Item) => p.renderLine(it, { variant: "plan", tick: "start", className: "pg-topic" });
    const someday = p.someday && (<PlannerTray title="Someday" count={p.someday.length} emptyHint="No day yet" laneProps={p.laneProps(null, cols[0], "Someday")} adder={p.renderAdder(null, cols[0], "Someday", { text: "Add a topic" })}>
      {p.someday.map(topic)}
    </PlannerTray>);
    if (wide) {
        return p.renderPage(<>
        <div className="pg-table" style={{ ["--pg-cols" as string]: cols.length } as CSSProperties}>
          <div className="pg-thead">
            <span />
            {cols.map((c, i) => (<span key={c} className="pg-subject" style={hueStyle(p.slotHue(i))}>
                <b>{c}</b>
                {counts[i].total > 0 && (<small title="Done this week">
                    {counts[i].done}/{counts[i].total}
                  </small>)}
              </span>))}
          </div>
          {p.rows.map((row) => {
                const d = p.dateOf(row);
                return (<div key={row.key} className={`pg-row${row.today ? " today" : ""}`}>
                <div className="pg-day">
                  <span className="pg-day-top">
                    <b>{row.weekday}</b>
                    <span className="pg-num">{d.getDate()}</span>
                  </span>
                  <small>{row.today ? "Today" : dayMonth(d)}</small>
                </div>
                {cols.map((c, i) => (<div key={c} className="pg-cell" style={hueStyle(p.slotHue(i))} {...p.laneProps(row, c, cellLabel(row, c))}>
                    {p.linesIn(row, c).map(topic)}
                    {p.renderAdder(row, c, cellLabel(row, c))}
                  </div>))}
              </div>);
            })}
        </div>
        {someday}
      </>);
    }
    const day = p.rows.find((r) => r.key === picked) ?? p.rows.find((r) => r.today) ?? p.rows[0];
    return p.renderPage(<>
      <div className="pg-matrix" style={{ ["--pg-days" as string]: p.rows.length } as CSSProperties} role="group" aria-label="The week by subject">
        <div className="pg-mhead">
          <span />
          {p.rows.map((row) => (<button key={row.key} type="button" className={`pg-dayhead${row === day ? " on" : ""}${row.today ? " today" : ""}`} aria-pressed={row === day} aria-label={FULL_DAY[row.weekday] ?? row.label} onClick={() => setPicked(row.key)}>
              {row.weekday.slice(0, 1)}
            </button>))}
        </div>
        {cols.map((c, i) => (<div key={c} className="pg-mrow" style={hueStyle(p.slotHue(i))}>
            <span className="pg-mname">
              <b>{c}</b>
              <small>
                {counts[i].done}/{counts[i].total}
              </small>
            </span>
            {p.rows.map((row) => {
                const lines = p.linesIn(row, c);
                const state = !lines.length ? "free" : lines.every((l) => l.done) ? "done" : "planned";
                return (<button key={row.key} type="button" className={`pg-dot ${state}${row === day ? " on" : ""}`} onClick={() => setPicked(row.key)} aria-label={`${c}, ${FULL_DAY[row.weekday] ?? row.label}: ${state === "free" ? "nothing planned" : `${lines.filter((l) => l.done).length} of ${lines.length} done`}`}>
                  <i />
                </button>);
            })}
          </div>))}
      </div>
      <section className="pg-dayview" aria-label={FULL_DAY[day.weekday] ?? day.label}>
        <header>
          <b>{day.today ? "Today" : FULL_DAY[day.weekday] ?? day.label}</b>
          <span>{dayMonth(p.dateOf(day))}</span>
        </header>
        {cols.map((c, i) => (<div key={c} className="pg-subj" style={hueStyle(p.slotHue(i))}>
            <h5>
              <i />
              {c}
            </h5>
            <div className="pg-cell" {...p.laneProps(day, c, cellLabel(day, c))}>
              {p.linesIn(day, c).map(topic)}
              {p.renderAdder(day, c, cellLabel(day, c), { text: "Add" })}
            </div>
          </div>))}
      </section>
      {someday}
    </>);
}
export function Timetable(p: PlannerLookProps) {
    const periods = p.grid.cols;
    const [picked, setPicked] = useState<string | null>(null);
    const wide = p.width >= Math.max(660, 110 + periods.length * 108);
    const solid = (it: Item) => {
        const hue = lineHue(it);
        return { hue, style: { ["--pt-ink" as string]: inkOn(hue) } as CSSProperties };
    };
    const where = (it: Item) => [it.place, it.who].filter(Boolean).join(" · ") || null;
    const startOf = (c: string) => {
        const t = p.rows
            .flatMap((r) => p.linesIn(r, c))
            .map((it) => it.time)
            .filter((t): t is string => !!t)
            .sort()[0];
        return t ?? null;
    };
    if (wide) {
        return p.renderPage(<div className="pt-grid" style={{ ["--pt-cols" as string]: periods.length } as CSSProperties}>
        <div className="pt-head">
          <span />
          {periods.map((c) => {
                const t = startOf(c);
                return (<span key={c}>
                <b>{c}</b>
                {t && <small>{clock(t)}</small>}
              </span>);
            })}
        </div>
        {p.rows.map((row) => {
                const d = p.dateOf(row);
                return (<div key={row.key} className={`pt-row${row.today ? " today" : ""}`}>
              <div className="pt-day">
                <span className="pt-day-top">
                  <b>{row.weekday}</b>
                  <span className="pt-num">{d.getDate()}</span>
                </span>
                <small>{row.today ? "Today" : dayMonth(d)}</small>
              </div>
              {periods.map((c) => {
                        const lines = p.linesIn(row, c);
                        return (<div key={c} className="pt-cell" data-has-lines={lines.length > 0 || undefined} {...p.laneProps(row, c, `${FULL_DAY[row.weekday] ?? row.label} · period ${c}`)}>
                    {lines.map((it) => {
                                const s = solid(it);
                                return p.renderLine(it, {
                                    variant: "chip",
                                    hue: s.hue,
                                    style: s.style,
                                    sub: [
                                        it.time ? `${clock(it.time)}${it.mins ? `–${clock(hmOf(minOf(it.time) + it.mins))}` : ""}` : null,
                                        where(it)
                                    ]
                                        .filter(Boolean)
                                        .join(" · ") || null,
                                    className: row.today && isNow(it, p.nowMin) ? "now" : undefined,
                                });
                            })}
                    {p.renderAdder(row, c, `${FULL_DAY[row.weekday] ?? row.label} · period ${c}`)}
                  </div>);
                    })}
            </div>);
            })}
      </div>);
    }
    const todayRow = p.rows.find((r) => r.today);
    const lastEnd = todayRow
        ? Math.max(-1, ...periods
            .flatMap((c) => p.linesIn(todayRow, c))
            .filter((it) => it.time)
            .map((it) => minOf(it.time!) + (it.mins ?? 45)))
        : -1;
    const fallback = todayRow
        ? lastEnd >= 0 && p.nowMin >= lastEnd
            ? p.rows[(p.rows.indexOf(todayRow) + 1) % p.rows.length]
            : todayRow
        : p.rows[0];
    const day = p.rows.find((r) => r.key === picked) ?? fallback;
    const tabs = (<div className="pt-tabs" role="tablist" aria-label="Day">
      {p.rows.map((row) => (<button key={row.key} type="button" role="tab" aria-selected={row === day} className={row.today ? "today" : undefined} onClick={() => setPicked(row.key)}>
          {row.weekday}
        </button>))}
    </div>);
    return p.renderPage(<div className="pt-list">
      {periods.map((c) => {
            const lines = p.linesIn(day, c);
            const label = `${FULL_DAY[day.weekday] ?? day.label} · period ${c}`;
            return (<div key={c} className="pt-period" {...p.laneProps(day, c, label)}>
            <span className="pt-pn" aria-hidden="true">
              {c}
            </span>
            <div className="pt-bars" data-has-lines={lines.length > 0 || undefined}>
              {lines.map((it) => {
                    const s = solid(it);
                    const now = day.today && isNow(it, p.nowMin);
                    return p.renderLine(it, {
                        variant: "bar",
                        hue: s.hue,
                        style: s.style,
                        sub: where(it),
                        over: it.time ? `${clock(it.time)}${it.mins ? `–${clock(hmOf(minOf(it.time) + it.mins))}` : ""}` : null,
                        aside: now ? <span className="pt-now">Now</span> : undefined,
                        className: now ? "now" : undefined,
                    });
                })}
              {lines.length === 0 ? p.renderAdder(day, c, label, { text: "Free", className: "pt-free" }) : p.renderAdder(day, c, label)}
            </div>
          </div>);
        })}
    </div>, tabs);
}

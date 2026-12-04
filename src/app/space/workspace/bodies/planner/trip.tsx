"use client";
import { useState } from "react";
import type { PlannerLookProps } from "./types.ts";
import { PlannerTray } from "./core/index.ts";
import { dayMonth, lengthOf, spanOf } from "./shared.ts";
import "./core/core.css";
export function TripPlan(p: PlannerLookProps) {
    const [picked, setPicked] = useState<string | null>(null);
    const chosen = p.rows.find((r) => r.key === picked) ?? p.rows.find((r) => r.today) ?? p.rows[0];
    const narrow = p.width < 540;
    const visible = narrow ? p.rows.filter((r) => r === chosen) : p.rows;
    const days = narrow && (<div className="pq-days" role="group" aria-label="Trip day">
      {p.rows.map((r, i) => (<button key={r.key} type="button" aria-pressed={r === chosen} aria-current={r.today ? "date" : undefined} onClick={() => setPicked(r.key)}>
          <span>Day {i + 1}</span>
          <small>{dayMonth(p.dateOf(r))}</small>
        </button>))}
    </div>);
    return p.renderPage(<div className="pq-trip">
      {!p.tabbed && days}
      {visible.map((r) => {
            const dayIndex = p.rows.indexOf(r) + 1;
            const lines = p.grid.cols.flatMap((c) => p.linesIn(r, c));
            const mins = lines.reduce((n, it) => n + (it.mins ?? 0), 0);
            return (<section key={r.key} className={`pq-tripday${r.today ? " today" : ""}`}>
            <header>
              <div>
                <small className="pq-trip-badge">
                  Day {dayIndex}
                  {r.today ? " · Today" : ""}
                </small>
                <h3>{p.dateOf(r).toLocaleDateString([], { weekday: "long", day: "numeric", month: "short" })}</h3>
              </div>
              {mins > 0 && <span className="pq-trip-mins">{lengthOf(mins)} planned</span>}
            </header>
            {p.grid.cols.map((c) => (<div key={c} className="pq-stops" {...p.laneProps(r, c, `${r.label} ${r.sub} · ${c}`)}>
                {p.grid.cols.length > 1 && <h4>{c}</h4>}
                {p.linesIn(r, c).map((it) => p.renderLine(it, {
                        variant: "plan",
                        tick: "start",
                        over: it.time ? spanOf(it) : undefined,
                        sub: [it.place, it.who].filter(Boolean).join(" · ") || null,
                    }))}
                {p.renderAdder(r, c, `Day ${dayIndex}`, { text: "Add a stop" })}
              </div>))}
          </section>);
        })}
      {p.someday && (<PlannerTray title="Trip ideas" count={p.someday.length} emptyHint="No day yet" laneProps={p.laneProps(null, p.grid.cols[0], "Trip ideas")} adder={p.renderAdder(null, p.grid.cols[0], "Trip ideas", { text: "Add an idea" })}>
          {p.someday.map((it) => p.renderLine(it, { variant: "plan", tick: "start" }))}
        </PlannerTray>)}
    </div>, p.tabbed ? days : null);
}

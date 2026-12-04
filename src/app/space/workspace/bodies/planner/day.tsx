"use client";
import { Fragment, useState, type CSSProperties } from "react";
import type { Item } from "../../items.ts";
import { WIcon } from "../../WIcon.tsx";
import { CHROME } from "../../icons.ts";
import type { PlannerLookProps } from "./types.ts";
import { PlannerTray } from "./core/index.ts";
import { clock, hmOf, hueStyle, isNow, lengthOf, minOf, spanOf } from "./shared.ts";
import "./core/core.css";
const RING = "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16";
const SUNRISE = "M12 3v3M5.6 7.6l2 2M18.4 7.6l-2 2M3 17h18M7 17a5 5 0 0 1 10 0M8 21h8";
const partIcon = (name: string) => {
    const n = name.toLowerCase();
    return n.includes("morning") || n.includes("dawn")
        ? SUNRISE
        : n.includes("afternoon") || n.includes("midday")
            ? CHROME.sun
            : n.includes("evening") || n.includes("night") || n.includes("dusk")
                ? CHROME.moon
                : RING;
};
function partNow(cols: readonly string[], nowMin: number) {
    const want = nowMin < 300 ? "evening" : nowMin < 720 ? "morning" : nowMin < 1020 ? "afternoon" : "evening";
    return cols.find((c) => c.toLowerCase().includes(want)) ?? null;
}
export function DayPartsLook(p: PlannerLookProps) {
    const row = p.rows[0];
    const cols = p.grid.cols;
    const wide = p.width >= 720 && cols.length > 1;
    const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
    const current = row.today ? partNow(cols, p.nowMin) : null;
    const planned = cols.flatMap((c) => p.linesIn(row, c));
    const doneAll = planned.filter((it) => it.done).length;
    const timed = planned.filter((it) => it.time).sort((a, b) => minOf(a.time!) - minOf(b.time!));
    let until = -1;
    let overlaps = 0;
    for (const it of timed) {
        const start = minOf(it.time!);
        if (start < until)
            overlaps++;
        until = Math.max(until, start + (it.mins ?? 30));
    }
    const totalMins = planned.reduce((n, it) => n + (it.mins ?? 0), 0);
    const pct = planned.length ? Math.round((doneAll / planned.length) * 100) : 0;
    const nowClock = clock(hmOf(p.nowMin));
    const summary = planned.length > 0 && (<div className="pq-dayload">
      <div className="pp-summary-main">
        {p.modules.has("progress") && (<span className="pp-prog" aria-label={`${doneAll} of ${planned.length} done`}>
            <span className="pp-prog-track" aria-hidden="true">
              <i style={{ width: `${pct}%` }}/>
            </span>
            <b>
              {doneAll}/{planned.length}
            </b>
          </span>)}
        <span className="pp-summary-meta">
          {totalMins
            ? `${lengthOf(totalMins)} planned`
            : `${planned.length} ${planned.length === 1 ? "plan" : "plans"}`}
        </span>
      </div>
      {overlaps > 0 && (<small>
          {overlaps} {overlaps === 1 ? "time overlap" : "time overlaps"}
        </small>)}
    </div>);
    return p.renderPage(<>
      <div className={`pp${wide ? " wide" : ""}`} style={{ ["--pp-cols" as string]: cols.length } as CSSProperties}>
        {cols.map((c, i) => {
            const lines = p.linesIn(row, c);
            const done = lines.filter((l) => l.done).length;
            const isCurrentPart = c === current;
            const open = wide || !folded.has(c);
            const flip = () => setFolded((s) => {
                const n = new Set(s);
                if (n.has(c))
                    n.delete(c);
                else
                    n.add(c);
                return n;
            });
            const hasLiveItem = isCurrentPart && lines.some((it) => isNow(it, p.nowMin));
            const hasTimedInPart = isCurrentPart && lines.some((it) => !!it.time);
            let nowBeforeIndex = -1;
            if (isCurrentPart && !hasLiveItem && hasTimedInPart) {
                const firstAfter = lines.findIndex((it) => it.time && minOf(it.time) > p.nowMin);
                nowBeforeIndex = firstAfter === -1 ? lines.length : firstAfter;
            }
            return (<section key={c} className={`pp-part${isCurrentPart ? " now" : ""}${open ? " open" : ""}`} style={hueStyle(p.slotHue(i))} {...p.laneProps(row, c, c)}>
              {wide ? (<div className="pp-pill">
                  <WIcon d={partIcon(c)}/>
                  <b>{c}</b>
                  {isCurrentPart && (<span className="pp-now" title={`Current time ${nowClock}`}>
                      <i aria-hidden="true"/>
                      Now
                    </span>)}
                  <span className="pp-part-count">{lines.length ? `${done}/${lines.length}` : "0"}</span>
                </div>) : (<button type="button" className="pp-pill" aria-expanded={open} onClick={flip}>
                  <WIcon d={partIcon(c)}/>
                  <b>{c}</b>
                  {isCurrentPart && (<span className="pp-now" title={`Current time ${nowClock}`}>
                      <i aria-hidden="true"/>
                      Now
                    </span>)}
                  <span className="pp-part-count">{lines.length ? `${done}/${lines.length}` : "0"}</span>
                  <i className="pp-chev" aria-hidden="true">
                    <WIcon d={CHROME.forward}/>
                  </i>
                </button>)}
              {open && (<div className="pp-cards">
                  {!lines.length && !p.canEdit && <p className="pq-empty">Nothing planned.</p>}
                  {lines.map((it, idx) => {
                        const live = isCurrentPart && isNow(it, p.nowMin);
                        return (<Fragment key={it.id}>
                        {nowBeforeIndex === idx && (<div className="pp-nowline" aria-label={`Now, ${nowClock}`}>
                            <span>Now · {nowClock}</span>
                          </div>)}
                        {p.renderLine(it, {
                                variant: "plan",
                                tick: "start",
                                className: live ? "pp-live" : undefined,
                                aside: live ? <span className="pp-live-tag">Now</span> : undefined,
                            })}
                      </Fragment>);
                    })}
                  {nowBeforeIndex === lines.length && (<div className="pp-nowline" aria-label={`Now, ${nowClock}`}>
                      <span>Now · {nowClock}</span>
                    </div>)}
                  {p.renderAdder(row, c, c, {
                        text: lines.length ? "Add" : `Add to ${c.toLowerCase()}`,
                        className: "pp-ask",
                    })}
                </div>)}
            </section>);
        })}
      </div>
      {p.someday && (<PlannerTray title="Someday" count={p.someday.length} emptyHint="No day yet" laneProps={p.laneProps(null, cols[0], "Someday")} adder={p.renderAdder(null, cols[0], "Someday", { text: "Add an idea" })}>
          {p.someday.map((it) => p.renderLine(it, { variant: "plan", tick: "start" }))}
        </PlannerTray>)}
    </>, summary);
}
export function TimeRail(p: PlannerLookProps) {
    const row = p.rows[0];
    const slot = p.grid.cols[0];
    const lines = p.linesIn(row, slot);
    const timed = lines.filter((it) => it.time).sort((a, b) => minOf(a.time!) - minOf(b.time!));
    const untimed = lines.filter((it) => !it.time);
    const wide = p.width >= 760;
    type Piece = {
        gap: true;
        from: number;
        to: number;
    } | {
        gap: false;
        it: Item;
    };
    const pieces: Piece[] = [];
    let until: number | null = null;
    for (const it of timed) {
        const start = minOf(it.time!);
        const end = start + (it.mins ?? 30);
        if (until !== null && start - until >= 15)
            pieces.push({ gap: true, from: until, to: start });
        pieces.push({ gap: false, it });
        until = Math.max(until ?? 0, end);
    }
    const nextHour = hmOf(Math.min(23 * 60, (Math.floor(p.nowMin / 60) + 1) * 60));
    const label = row.label;
    return p.renderPage(<div className={`pr${wide ? " wide" : ""}`} {...p.laneProps(row, slot, label)}>
      <div className="pr-rail">
        {!timed.length && (<div className="pr-ghost">
            <span className="pr-ghostcap" aria-hidden="true"/>
            {p.renderAdder(row, slot, label, { text: "Block your first hour", time: nextHour, className: "pr-first" })}
          </div>)}
        {pieces.map((piece) => {
            if (piece.gap) {
                const nowHere = row.today && p.nowMin >= piece.from && p.nowMin < piece.to;
                return (<div key={`gap-${piece.from}`} className={`pr-gap${nowHere ? " now" : ""}`}>
                {p.renderAdder(row, slot, label, { text: `${clock(hmOf(piece.from))}`, time: hmOf(piece.from), className: "pr-free" })}
                <small>{lengthOf(piece.to - piece.from)} free</small>
              </div>);
            }
            const it = piece.it;
            const mins = it.mins ?? 30;
            const now = row.today && isNow(it, p.nowMin);
            return p.renderLine(it, {
                variant: "block",
                over: `${spanOf(it)}${it.mins ? ` (${lengthOf(it.mins)})` : ""}`,
                sub: null,
                style: { ["--pr-h" as string]: `${Math.max(40, Math.min(160, Math.round(mins * 1.1)))}px` } as CSSProperties,
                className: now ? "now" : undefined,
                aside: now ? <span className="pr-nowpill">Now</span> : undefined,
            });
        })}
        {timed.length > 0 &&
            until !== null &&
            until < 1440 &&
            p.renderAdder(row, slot, label, { text: `Add at ${clock(hmOf(until))}`, time: hmOf(until), className: "pr-after" })}
      </div>
      <section className="pr-inbox" aria-label="Anytime">
        <h4>
          Anytime<span>{untimed.length || ""}</span>
        </h4>
        <div className="pr-inbox-list">
          {untimed.map((it) => p.renderLine(it, { variant: "plan", tick: "start" }))}
        </div>
        {p.renderAdder(row, slot, label, { text: "Add without a time", className: "pr-anytime" })}
      </section>
    </div>);
}
type Tracked = Item & {
    history?: number[];
};
function lastWeek(steps: Tracked[], today: Date) {
    return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today);
        d.setDate(d.getDate() - (6 - i));
        const key = d.toDateString();
        const all = steps.length > 0 && steps.every((s) => (s.history ?? []).some((t) => new Date(t * 1000).toDateString() === key));
        return { key, all, label: d.toLocaleDateString([], { weekday: "short" }) };
    });
}
export function Routine(p: PlannerLookProps) {
    const row = p.rows[0];
    const cols = p.grid.cols;
    const wide = p.width >= 720 && cols.length > 1;
    const today = p.dateOf(row);
    return p.renderPage(<div className={`pu${wide ? " wide" : ""}`}>
      {cols.map((c, i) => {
            const steps = p.linesIn(row, c) as Tracked[];
            const total = steps.reduce((n, s) => n + (s.mins ?? 0), 0);
            const left = steps.filter((s) => !s.done).reduce((n, s) => n + (s.mins ?? 0), 0);
            const done = steps.filter((s) => s.done).length;
            const first = steps.find((s) => s.time)?.time ?? null;
            const start = first ? minOf(first) : null;
            let end = start ?? 0;
            if (start !== null)
                for (const s of steps)
                    end = Math.max(end, (s.time ? minOf(s.time) : end) + (s.mins ?? 0));
            const allDone = steps.length > 0 && done === steps.length;
            const started = done > 0 || (start !== null && p.nowMin >= start);
            const pill = !steps.length
                ? "Done at —"
                : allDone
                    ? "All done"
                    : started && left
                        ? `Done at ${clock(hmOf(p.nowMin + left))}`
                        : start !== null
                            ? `Done at ${clock(hmOf(end))}`
                            : total
                                ? `Takes ${lengthOf(total)}`
                                : `${steps.length - done} to go`;
            const week = lastWeek(steps, today);
            return (<section key={c} className={`pu-part${allDone ? " complete" : ""}`} style={hueStyle(p.slotHue(i))} {...p.laneProps(row, c, c)}>
            <header className="pu-head">
              <div>
                <b>{c}</b>
                <small>
                  {start !== null
                    ? `${clock(first!)}–${clock(hmOf(end))}`
                    : total
                        ? lengthOf(total)
                        : `${steps.length} ${steps.length === 1 ? "step" : "steps"}`}
                </small>
              </div>
              <span className="pu-count" title="Done today">
                {done}/{steps.length}
              </span>
            </header>
            <div className="pu-week" role="img" aria-label={`Every step ticked on ${week.filter((d) => d.all).length} of the last 7 days`}>
              {week.map((d) => (<i key={d.key} className={d.all ? "on" : undefined} title={d.label}/>))}
              <small>Fresh ticks each morning</small>
            </div>
            <div className="pu-steps">
              {steps.map((s, n) => p.renderLine(s, {
                    variant: "step",
                    index: n + 1,
                    sub: null,
                    aside: s.mins ? <span className="pu-mins">{lengthOf(s.mins)}</span> : undefined,
                }))}
              {p.renderAdder(row, c, c, { text: "Add a step", className: "pu-add" })}
            </div>
            <p className={`pu-pill${allDone ? " done" : ""}`}>
              {allDone && <WIcon d={CHROME.check}/>}
              {pill}
            </p>
          </section>);
        })}
    </div>);
}

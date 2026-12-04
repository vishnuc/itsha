"use client";
import { EditorNotice } from "../EditorNotice.tsx";
import { useState } from "react";
import { ButtonRow, Btn, SK, SkIcon } from "../studio/Studio.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { SetLogger } from "./SetLogger.tsx";
import { bestLoad, recordInUnit, recordRows } from "./training.ts";
import { DAYS, DAY_LETTER, DAY_NAME, clock, dayEyebrow, doneCount, isDone, lastText, localMidnight, need, rowsOf, setText, supersetAt, targetText, todayDay, trackLine, type Exercise, type HistoryRecord, type SetRow, type Workout } from "./model.ts";
import { IC, Icon, Menu } from "./ui.tsx";
import { MENU_ICON } from "../../icons.ts";
export type Timer = {
    base: number;
    start: number | null;
    manual: boolean;
};
export type TrackProps = {
    day: number;
    setDay: (d: number) => void;
    workouts: Workout[];
    unit: string;
    canEdit: boolean;
    blocked: boolean;
    single?: boolean;
    now: number;
    offset: number;
    rests: Record<string, number>;
    timers: Record<string, Timer>;
    pending: Record<string, boolean>;
    history: HistoryRecord[];
    onRest: (e: Exercise, seconds: number | null) => void;
    onTick: (w: Workout, e: Exercise, row?: SetRow) => Promise<boolean>;
    onStopwatch: (e: Exercise) => void;
    onEditWorkout: (w: Workout) => void;
    onEditExercise: (w: Workout, e: Exercise) => void;
    onResetExercise: (e: Exercise) => void;
    onDeleteExercise: (w: Workout, e: Exercise) => void;
    onTimer: (w: Workout) => void;
    onResetDay: () => void;
    onAssign: () => void;
    onNewForDay: () => void;
    last: (w: Workout, e: Exercise) => HistoryRecord | null;
};
export function TrackTab(p: TrackProps) {
    const list = p.single ? p.workouts : p.workouts.filter((w) => w.days.includes(p.day));
    const title = p.day === todayDay() ? "Today" : DAY_NAME[p.day];
    return (<div className="wkw-page wkw-track">
      <header className="wkw-dayhead">
        <div>
          <span className="wkw-eyebrow">{dayEyebrow(p.day)}</span>
          <h2 className="wkw-title" data-track-day="">{title}</h2>
        </div>
        {list.length > 0 && p.canEdit && (<button type="button" className="wkw-roundbtn soft" data-act="reset-day" aria-label={p.day === todayDay() ? "Reset today's progress" : `Reset ${DAY_NAME[p.day]}'s progress`} onClick={p.onResetDay}><Icon d={IC.reset}/></button>)}
      </header>

      {list.map((w) => <TrackWorkout key={w.id} w={w} {...p}/>)}

      {p.single ? null : list.length > 0 ? (p.canEdit && <button type="button" className="wkw-assignrow" data-act="assign" onClick={p.onAssign}>
          <span className="wkw-addic"><Icon d={IC.plus}/></span>Add a workout to {DAY_NAME[p.day]}</button>) : (<div className="wkw-emptystate">
          <span className="wkw-bigtile"><Icon d={IC.calendar}/></span>
          <h3>Rest day</h3>
          <p>Nothing scheduled for {DAY_NAME[p.day]}.<EditorNotice> Add a workout to train {p.day === todayDay() ? "today" : "on this day"}.</EditorNotice></p>
          {p.canEdit && <button type="button" className="wkw-primary" data-act="assign" onClick={p.onAssign}><Icon d={IC.plus}/>Add a workout</button>}
        </div>)}

      <TrackWeek day={p.day} setDay={p.setDay} workouts={p.workouts}/>
    </div>);
}
export function TrackWeek(p: Pick<TrackProps, "day" | "setDay" | "workouts"> & {
    fixed?: boolean;
}) {
    const count = (d: number) => p.workouts.filter((w) => w.days.includes(d)).length;
    return (<nav className={`wkw-week${p.fixed ? " wkw-week-fixed" : " wkw-week-inline"}`} data-bar-glass={p.fixed ? "" : undefined} aria-label="Days of the week">
        {DAYS.map((d) => {
            const n = count(d);
            return (<button key={d} type="button" data-week-day={d} aria-current={d === p.day ? "date" : undefined} aria-label={`${DAY_NAME[d]}, ${n ? `${n} ${n === 1 ? "workout" : "workouts"}` : "no workouts"}`} className={`${d === p.day ? "on" : ""}${n ? " has" : ""}`} onClick={() => p.setDay(d)}>
              <b>{DAY_LETTER[d]}</b>
              {n ? <span className="wkw-count">{n}</span> : <span className="wkw-dash"/>}
              <i />
            </button>);
        })}
      </nav>);
}
function TrackWorkout({ w, ...p }: TrackProps & {
    w: Workout;
}) {
    const done = w.exercises.filter((e) => isDone(e, p.day)).length, total = w.exercises.length;
    const frac = total ? done / total : 0;
    const t = p.timers[`${p.day}:${w.id}`];
    const all = total > 0 && done === total;
    const elapsed = t ? t.base + (t.start !== null ? p.now - t.start : 0) : 0;
    const off = p.single && !w.days.includes(p.day);
    return (<section className="wkw-tw" data-track-workout="" data-id={w.id}>
      {off && <div className="wkw-notplan">
        <span>Not on {DAY_NAME[p.day]}&apos;s plan</span>
        {p.canEdit && <button type="button" data-act="schedule-day" onClick={p.onAssign}><Icon d={IC.plus}/>Add {DAY_NAME[p.day]}</button>}
      </div>}
      <div className="wkw-twhead">
        <span className="wkw-ring" data-ring="" data-colour={w.colour ?? undefined} style={{ ["--p" as string]: frac }} aria-label={`${done} of ${total} ${total === 1 ? "exercise" : "exercises"} done`}>{done}/{total}</span>
        <b className="wkw-twname">{w.name || "Untitled workout"}</b>
        
        {(t || !all) && (<button type="button" className={`wkw-timerpill${!t ? " idle" : t.start !== null ? " run" : ""}${all && t ? " done" : ""}`} data-act="workout-timer" aria-label={!t ? "Start the workout timer" : all ? "Workout timer, done" : t.start !== null ? "Pause the workout timer" : "Resume the workout timer"} disabled={!p.canEdit || p.blocked || (all && !!t)} onClick={() => p.onTimer(w)}>
            <Icon d={all && t ? IC.check : t?.start != null ? IC.pause : IC.play} className={all && t ? undefined : t?.start != null ? undefined : "wkw-fill"}/>
            {t ? <span>{clock(elapsed / 1000)}{w.minutes ? ` / ${targetText(w.minutes)}` : ""}</span>
                : <span>Start{w.minutes ? <em> · {targetText(w.minutes)}</em> : null}</span>}
          </button>)}
        {p.canEdit && <button type="button" className="wkw-icbtn accent" aria-label={`Edit ${w.name}`} onClick={() => p.onEditWorkout(w)}><Icon d={IC.pencil}/></button>}
      </div>
      <SessionTotals w={w} day={p.day} unit={p.unit} all={all}/>
      {p.canEdit && <p className="stu-note">Logged reps and weights also become this workout’s targets.</p>}
      {w.exercises.map((e, i) => <TrackExercise key={e.id} w={w} e={e} ss={supersetAt(w.exercises, i)} {...p}/>)}
      {!w.exercises.length && <p className="wkw-empty-line">No exercises in this workout yet.</p>}
    </section>);
}
function SetRing({ n, all, finished }: {
    n: number;
    all: number;
    finished: boolean;
}) {
    const C = 2 * Math.PI * 15;
    return <span className={`wkw-setring${finished ? " on" : n > 0 ? " prog" : ""}`} data-sets={`${n}/${all}`} role="img" aria-label={finished ? "All sets done" : `${n} of ${all} sets done`}>
    {finished ? <Icon d={IC.check}/> : <>
      <svg className="wkw-setring-svg" viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="15" className="wkw-setring-bg"/>
        <circle cx="18" cy="18" r="15" className="wkw-setring-fg" strokeDasharray={`${(n / Math.max(1, all)) * C} ${C}`}/>
      </svg>
      <b>{n}/{all}</b>
    </>}
  </span>;
}
function SessionTotals({ w, day, unit, all }: {
    w: Workout;
    day: number;
    unit: string;
    all: boolean;
}) {
    let done = 0, total = 0, volume = 0;
    for (const e of w.exercises) {
        const rows = rowsOf(e), n = doneCount(e, day);
        total += e.timed ? e.sets : rows.filter(r => !r.warm).length;
        const completed = rows.slice(0, n).filter(r => !r.warm);
        done += e.timed ? n : completed.length;
        if (!e.timed)
            volume += completed.reduce((sum, r) => sum + r.reps * (r.weight ?? 0), 0);
    }
    return <div className="wkw-session" role="status"><div><small>{all ? "Workout complete" : "Working sets"}</small><b>{done} / {total}</b></div><div><small>Volume ({unit})</small><b>{volume.toLocaleString(undefined, { maximumFractionDigits: 2 })}</b></div></div>;
}
function TrackExercise({ w, e, ss, ...p }: TrackProps & {
    w: Workout;
    e: Exercise;
    ss?: "start" | "mid" | "end";
}) {
    const [focusNext, setFocusNext] = useState(false);
    const n = doneCount(e, p.day), all = need(e), finished = n >= all, started = n > 0 && !finished;
    const rows = rowsOf(e), previous = p.last(w, e), last = previous ? recordInUnit(previous, p.unit) : null;
    const busy = Object.values(p.pending).some(Boolean);
    const since = localMidnight();
    const prior = p.history.filter(r => !(r.exerciseId === e.id && r.day === p.day && r.at >= since));
    const best = bestLoad(prior, e, p.unit);
    const achieved = !e.timed && rows.slice(0, n).some(r => !r.warm && best > 0 && (r.weight ?? 0) > best);
    const restLeft = Math.max(0, Math.ceil(((p.rests[e.id] ?? 0) - p.now) / 1000));
    const log = e.log[String(p.day)], serverNow = (p.now + p.offset) / 1000;
    const watchSeconds = log?.start === undefined ? null : finished ? log.sets.reduce((a, b) => a + b, 0) : serverNow - log.start;
    const primary = w.exercises.find(x => !isDone(x, p.day))?.id === e.id;
    return <section className={`wkw-te${started ? " prog" : ""}${finished ? " fin" : ""}`} data-track-exercise="" data-id={e.id} data-done={finished ? "" : undefined} data-ss={ss} aria-label={`${e.name}, ${n} of ${all} sets done`}>
    <div className="wkw-terow">
      <SetRing n={n} all={all} finished={finished}/>
      <div className="wkw-tetext"><b>{ss === "start" && <em className="wkw-sstag">Superset</em>}{e.name}</b><span>{trackLine(e, p.unit)}</span></div>
      {p.canEdit && !busy && !p.blocked && <Menu label={`${e.name} options`} act="exercise-menu" items={[
                { label: "Edit targets", act: "edit", icon: MENU_ICON.edit, run: () => p.onEditExercise(w, e) },
                ...(n || log ? [{ label: "Reset progress", act: "reset", icon: IC.reset, run: () => p.onResetExercise(e) }] : []),
                { label: "Delete", act: "delete", icon: MENU_ICON.delete, danger: true, run: () => p.onDeleteExercise(w, e) }
            ]}/>}
    </div>
    {last && <span className="wkw-last" data-last=""><Icon d={IC.history}/>Last time · {lastText(last, p.unit)}</span>}
    {achieved && <span className="wkw-record"><Icon d={IC.chart}/>Load record · previous best {best.toLocaleString(undefined, { maximumFractionDigits: 2 })} {p.unit}</span>}
    {!e.timed && n > 0 && <div className="wkw-ledger" aria-label="Completed sets"><div className="wkw-ledger-head"><span>Set</span><span>{p.unit}</span><span>Reps</span><span /></div>{rows.slice(0, n).map((r, i) => <div key={i}><span>{r.warm ? "W" : rows.slice(0, i + 1).filter(x => !x.warm).length}</span><b>{r.weight ?? 0}</b><b>{r.reps}</b><SkIcon d={SK.check}/></div>)}</div>}
    {e.timed && n > 0 && <p className="wkw-summary">{n} of {all} rounds logged</p>}
    {!finished && p.canEdit && <SetLogger key={`${p.day}:${n}`} e={e} index={n} unit={p.unit} previous={last} busy={busy} blocked={p.blocked} primary={primary} focusOnMount={focusNext} onLog={row => { setFocusNext(document.activeElement instanceof HTMLInputElement); return p.onTick(w, e, row); }}/>}
    {finished && <span className="wkw-finished"><SkIcon d={SK.check}/>All sets logged</span>}
    <div className="wkw-ex-tools">
      {watchSeconds !== null ? <span className="wkw-watch" data-act="stopwatch"><Icon d={IC.stopwatch}/>{clock(watchSeconds)}</span> : !finished && p.canEdit ? <Btn tone="ghost" icon={SK.play} disabled={busy || p.blocked} {...keepKeyboard} onClick={() => p.onStopwatch(e)}>Time exercise</Btn> : null}
      {p.canEdit && !p.blocked && (restLeft > 0 ? <div className="wkw-rest-controls"><span role="timer" aria-label="Rest remaining">Rest {clock(restLeft)}</span>
        <ButtonRow align="end"><button type="button" {...keepKeyboard} aria-label="Shorten rest by 15 seconds" onClick={() => p.onRest(e, -15)}>−15s</button>
        <button type="button" {...keepKeyboard} aria-label="Extend rest by 15 seconds" onClick={() => p.onRest(e, 15)}>+15s</button>
        <button type="button" {...keepKeyboard} onClick={() => p.onRest(e, null)}>Skip</button></ButtonRow></div>
            : e.rest > 0 && !finished && <button type="button" className="wkw-use-last" {...keepKeyboard} onClick={() => p.onRest(e, e.rest)}><Icon d={IC.hourglass}/>Rest {clock(e.rest)}</button>)}
    </div>
    {last && <details className="wkw-ex-history"><summary>Previous session</summary><p>{new Date(last.at * 1000).toLocaleDateString(undefined, { dateStyle: "medium" })}</p><ol>{last.timed ? <li>{last.sets} rounds · {clock(last.duration ?? 0)} target</li> : recordRows(last).map((r, i) => <li key={i}>{setText(r, p.unit)}</li>)}</ol></details>}
  </section>;
}

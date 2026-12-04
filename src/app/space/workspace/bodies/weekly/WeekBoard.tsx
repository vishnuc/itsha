"use client";
import { useCallback, useRef, useState } from "react";
import { DAYS, DAY_LETTER, DAY_NAME, dayProgress, daysText, targetText, todayDay, weekDates, weekRange, type Workout } from "./model.ts";
import { DayPicker, IC, Icon, Menu, Sheet } from "./ui.tsx";
import { MENU_ICON } from "../../icons.ts";
import { useDayDrag } from "./useDayDrag.ts";
export function WeekBoard(p: {
    workouts: Workout[];
    canEdit: boolean;
    onNew: () => void;
    onEdit: (w: Workout) => void;
    onStart: (w: Workout, day: number) => void;
    onAdd: (day: number) => void;
    onRemoveFromDay: (w: Workout, day: number) => void;
    onChangeDays: (w: Workout) => void;
    onMove: (w: Workout, day: number, by: -1 | 1) => void;
    onDuplicate: (w: Workout) => void;
    onDelete: (w: Workout) => void;
    onMoveDay: (w: Workout, from: number | null, to: number, anchor?: string, below?: boolean) => void;
}) {
    const today = todayDay();
    const dates = weekDates();
    const sections = useRef<Record<number, HTMLElement | null>>({});
    const root = useRef<HTMLDivElement>(null);
    const { workouts, onMoveDay } = p;
    const isOn = useCallback((id: string, d: number) => !!workouts.find((w) => w.id === id)?.days.includes(d), [workouts]);
    const moveDay = useCallback((id: string, from: number | null, to: number, anchor?: string, below?: boolean) => {
        const w = workouts.find((x) => x.id === id);
        if (w)
            onMoveDay(w, from, to, anchor, below);
    }, [workouts, onMoveDay]);
    useDayDrag({ root, enabled: p.canEdit, isOn, onMove: moveDay });
    const onDay = (d: number) => p.workouts.filter((w) => w.days.includes(d));
    const loose = p.workouts.filter((w) => !w.days.length);
    let planned = 0, finished = 0;
    for (const d of DAYS)
        for (const w of onDay(d)) {
            planned += 1;
            if (dayProgress(w, d).finished)
                finished += 1;
        }
    const dayState = (d: number) => {
        const ws = onDay(d);
        if (!ws.length)
            return { state: "rest", frac: 0 };
        let sets = 0, total = 0, all = true;
        for (const w of ws) {
            const pr = dayProgress(w, d);
            sets += pr.sets;
            total += pr.totalSets;
            all &&= pr.finished;
        }
        return { state: all ? "done" : sets > 0 ? "part" : "todo", frac: total ? sets / total : 0 };
    };
    const summary = !planned ? "Nothing planned yet" : finished === planned ? "Week complete — well done!"
        : finished ? `${finished} of ${planned} workouts done` : `${planned} ${planned === 1 ? "workout" : "workouts"} planned`;
    const jump = (d: number) => sections.current[d]?.scrollIntoView({ behavior: "smooth", block: "start" });
    return (<div ref={root} className="wkw-page wkw-board" data-week-board="">
      <header className="wkw-head">
        <div>
          <span className="wkw-eyebrow">{weekRange()}</span>
          <h2 className="wkw-title">My Week</h2>
        </div>
      </header>

      <div className="wkw-weekcard" data-week-strip="">
        <div className="wkw-strip">
          {DAYS.map((d) => {
            const s = dayState(d);
            return (<button key={d} type="button" data-strip-day={d} data-state={s.state} aria-current={d === today ? "date" : undefined} aria-label={`${DAY_NAME[d]}: ${s.state === "rest" ? "rest day" : s.state === "done" ? "done" : `${Math.round(s.frac * 100)}% done`}`} className={d === today ? "today" : undefined} onClick={() => jump(d)}>
                <small>{DAY_LETTER[d]}</small>
                <span className="wkw-sring" style={{ ["--p" as string]: s.frac }}>
                  {s.state === "done" ? <Icon d={IC.check}/> : <b>{dates[d - 1].getDate()}</b>}
                </span>
              </button>);
        })}
        </div>
        <div className="wkw-weeksum">
          <span data-week-summary="">{summary}</span>
          {planned > 0 && <i className="wkw-weekbar" style={{ ["--p" as string]: finished / planned }}/>}
        </div>
      </div>

      {!p.workouts.length && !p.canEdit && <p className="wkw-empty-line">No workouts in this planner.</p>}
      {!p.workouts.length && p.canEdit && (<div className="wkw-intro" data-intro="">
          <span className="wkw-bigtile"><Icon d={IC.calendar}/></span>
          <div>
            <b>Plan your week</b>
            <p>Your workouts, sets and weights, ready on the days you train.</p>
            <div className="wkw-introacts">
              <button type="button" className="wkw-primary" data-act="create-workout" onClick={p.onNew}><Icon d={IC.plus}/>New workout</button>
            </div>
          </div>
        </div>)}

      <div className="wkw-days-grid">
        {DAYS.map((d) => {
            const list = onDay(d);
            const date = dates[d - 1];
            return (<section key={d} ref={(el) => { sections.current[d] = el; }} className={`wkw-day${d === today ? " today" : ""}${list.length ? "" : " rest"}`} data-day-section={d} aria-label={`${DAY_NAME[d]}${d === today ? ", today" : ""}`}>
              <div className="wkw-dayrow">
                <div className="wkw-dayname">
                  <b>{DAY_NAME[d]}</b>
                  <span>{date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                  {d === today && <em>Today</em>}
                </div>
                {p.canEdit && <button type="button" className="wkw-addbtn" data-act="add-to-day" aria-label={`Add a workout to ${DAY_NAME[d]}`} onClick={() => p.onAdd(d)}>
                  <Icon d={IC.plus}/><span>Add</span></button>}
              </div>
              {list.length ? (<div className="wkw-dcards">
                  {list.map((w, i) => <DayCard key={w.id} w={w} day={d} index={i} count={list.length} {...p}/>)}
                </div>) : (<button type="button" className="wkw-restrow" data-rest-day="" disabled={!p.canEdit} onClick={() => p.onAdd(d)}>
                  <Icon d={IC.moon}/><span>Rest day</span>{p.canEdit && <em>Add a workout</em>}
                </button>)}
            </section>);
        })}
      </div>

      {loose.length > 0 && (<section className="wkw-loose" data-unscheduled="">
          <div className="wkw-dayrow">
            <div className="wkw-dayname"><b>Not on any day</b><span>Give {loose.length === 1 ? "it" : "them"} a day to see {loose.length === 1 ? "it" : "them"} in your week</span></div>
          </div>
          <div className="wkw-dcards">
            {loose.map((w, i) => <DayCard key={w.id} w={w} day={null} index={i} count={loose.length} {...p}/>)}
          </div>
        </section>)}
    </div>);
}
function DayCard({ w, day, index, count, ...p }: Parameters<typeof WeekBoard>[0] & {
    w: Workout;
    day: number | null;
    index: number;
    count: number;
}) {
    const pr = day ? dayProgress(w, day) : null;
    const n = w.exercises.length;
    const names = w.exercises.map((e) => e.name);
    const preview = names.slice(0, 3).join(" · ") + (n > 3 ? ` · +${n - 3} more` : "");
    const metaParts = [`${n} ${n === 1 ? "exercise" : "exercises"}`, w.minutes ? targetText(w.minutes) : null, day ? null : daysText(w.days)].filter((x): x is string => !!x);
    const meta = metaParts.join(" · ");
    const state = pr?.finished ? "done" : pr?.started ? "part" : "todo";
    const primary = day !== null && day === todayDay() && p.workouts.find(x => x.days.includes(day) && !dayProgress(x, day).finished)?.id === w.id;
    const open = () => {
        if (p.canEdit)
            p.onEdit(w);
        else if (day)
            p.onStart(w, day);
    };
    const label = `${w.name || "Untitled workout"}${day ? ` on ${DAY_NAME[day]}` : ""}, ${meta}${pr ? `, ${pr.done} of ${pr.total} done` : ""}`;
    return (<div className="wkw-dcard" data-day-card="" data-id={w.id} data-day={day ?? undefined} data-state={state} data-colour={w.colour ?? undefined} role={p.canEdit || day ? "button" : "group"} tabIndex={p.canEdit || day ? 0 : undefined} aria-label={label} onClick={open} onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
                e.preventDefault();
                open();
            }
        }}>
      <span className="wkw-dtile" data-colour={w.colour ?? undefined} data-ring={pr?.started && !pr.finished ? "" : undefined} style={pr ? { ["--p" as string]: pr.totalSets ? pr.sets / pr.totalSets : 0 } : undefined}>
        {pr?.finished ? <Icon d={IC.check}/> : pr?.started ? <b>{pr.done}/{pr.total}</b> : <Icon d={/cardio|run|hiit|sprint|walk|bike|swim/i.test(w.name) ? IC.run : IC.dumbbell}/>}
      </span>
      <div className="wkw-dmain">
        <b className="wkw-dname">{w.name || "Untitled workout"}</b>
        
        <span className="wkw-dmeta">{metaParts.map((t, i) => <span key={i} className="wkw-dpart">{t}{i < metaParts.length - 1 ? " · " : ""}</span>)}</span>
        {preview && <span className="wkw-dprev">{preview}</span>}
      </div>
      <div className="wkw-dside">
        {day ? (<button type="button" className={`wkw-startbtn ${state}${primary ? " now" : ""}`} data-act="start" aria-label={`${state === "done" ? "Open" : state === "part" ? "Continue" : "Start"} ${w.name || "workout"} for ${DAY_NAME[day]}`} onClick={(e) => { e.stopPropagation(); p.onStart(w, day); }} onKeyDown={(e) => e.stopPropagation()}>
            <Icon d={state === "done" ? IC.check : IC.play} className={state === "done" ? undefined : "wkw-fill"}/><span>{state === "done" ? "Done" : state === "part" ? "Continue" : "Start"}</span>
          </button>) : p.canEdit && (<button type="button" className="wkw-startbtn todo" data-act="schedule" onClick={(e) => { e.stopPropagation(); p.onChangeDays(w); }} onKeyDown={(e) => e.stopPropagation()}>
            <Icon d={IC.calendar}/><span>Set days</span>
          </button>)}
        {p.canEdit && <Menu label={`${w.name || "Workout"} options`} act="card-menu" items={[
                { label: day ? "Change days…" : "Set days…", act: "change-days", icon: IC.calendar, run: () => p.onChangeDays(w) },
                ...(day ? [{ label: `Remove from ${DAY_NAME[day]}`, act: "remove-from-day", icon: IC.minusCircle, run: () => p.onRemoveFromDay(w, day) }] : []),
                ...(day && index > 0 ? [{ label: "Move up", act: "move-up", icon: MENU_ICON.moveUp, run: () => p.onMove(w, day, -1) }] : []),
                ...(day && index < count - 1 ? [{ label: "Move down", act: "move-down", icon: MENU_ICON.moveDown, run: () => p.onMove(w, day, 1) }] : []),
                { label: "Duplicate", act: "duplicate", icon: MENU_ICON.duplicate, run: () => p.onDuplicate(w) },
                { label: "Delete workout", act: "delete", icon: MENU_ICON.delete, danger: true, sep: true, run: () => p.onDelete(w) }
            ]}/>}
      </div>
    </div>);
}
export function AddToDaySheet({ day, workouts, onToggle, onNew, onClose, busy = false }: {
    day: number;
    workouts: Workout[];
    busy?: boolean;
    onToggle: (w: Workout) => void;
    onNew: () => void;
    onClose: () => void;
}) {
    return (<Sheet name="assign" title={`Add to ${DAY_NAME[day]}`} half onClose={onClose} right={<button type="button" className="wkw-bar-btn strong" data-act="close" onClick={onClose}>Done</button>}>
      <button type="button" className="wkw-newrow" data-act="assign-new" onClick={onNew}>
        <span className="wkw-bigtile sm"><Icon d={IC.plus}/></span>
        <span className="wkw-extext"><b>New workout</b><span className="wkw-summary">Name it and type its exercises</span></span>
        <Icon d={IC.chevron} className="wkw-chev"/>
      </button>
      {workouts.length > 0 && (<div className="wkw-field">
          <span className="wkw-label">Or pick from your workouts</span>
          {workouts.map((w) => {
                const on = w.days.includes(day);
                return (<button key={w.id} type="button" className="wkw-pickrow" data-assign-id={w.id} disabled={busy} aria-busy={busy} aria-pressed={on} onClick={() => onToggle(w)}>
                <span className={`wkw-circle${on ? " on" : ""}`}>{on && <Icon d={IC.check}/>}</span>
                <span className="wkw-extext"><b>{w.name || "Untitled workout"}</b>
                  <span className="wkw-summary">{w.exercises.length} {w.exercises.length === 1 ? "exercise" : "exercises"} · {daysText(w.days)}</span></span>
              </button>);
            })}
        </div>)}
    </Sheet>);
}
export function DaysSheet({ workout, all, onSave, onClose }: {
    workout: Workout;
    all: Workout[];
    onSave: (days: number[]) => Promise<boolean>;
    onClose: () => void;
}) {
    const [days, setDays] = useState<Set<number>>(() => new Set(workout.days));
    const [saving, setSaving] = useState(false), [failed, setFailed] = useState(false);
    const close = () => {
        if (!saving)
            onClose();
    };
    const others = all.filter((w) => w.id !== workout.id);
    const chosen = [...days].sort((a, b) => a - b);
    return (<Sheet name="days" title={workout.name || "Workout"} half onClose={close} left={<button type="button" className="wkw-bar-btn" data-act="cancel" disabled={saving} onClick={close}>Cancel</button>} right={<button type="button" className="wkw-bar-btn strong" data-act="save-days" disabled={saving} onClick={async () => {
                setSaving(true);
                setFailed(false);
                const ok = await onSave(chosen);
                setSaving(false);
                if (ok)
                    onClose();
                else
                    setFailed(true);
            }}>{saving ? "Saving…" : "Save"}</button>}>
      <fieldset className="wkw-settings-fields" disabled={saving}><div className="wkw-field">
        <span className="wkw-label">Repeat on</span>
        <DayPicker value={days} count={(d) => others.filter((w) => w.days.includes(d)).length} onToggle={(d) => setDays((s) => {
            const n = new Set(s);
            if (n.has(d))
                n.delete(d);
            else
                n.add(d);
            return n;
        })}/>
        <small className="wkw-hint">{chosen.length ? `Every ${chosen.map((d) => DAY_NAME[d]).join(", ")}.` : "On no day — it will wait under “Not on any day”."}</small>
      </div></fieldset>
      {failed && <p className="wkw-err" role="alert">Couldn’t change days. Your selection is kept here.</p>}
    </Sheet>);
}

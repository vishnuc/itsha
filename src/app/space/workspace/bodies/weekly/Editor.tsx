"use client";
import { inputSent, inputRefused, useUniversalReceiver } from "../../universal-input.tsx";
import { useRef, useState } from "react";
import BusyLabel from "../../BusyLabel.tsx";
import { offlineOr } from "../../tool-alert.tsx";
import { COLOURS, COLOUR_NAME, NEW_EXERCISE, TARGET_CHIPS, TARGET_STEPS, summary, supersetAt, type DraftExercise, type Workout } from "./model.ts";
import { ExerciseFields } from "./ExerciseSheet.tsx";
import { ChipPick, DayPicker, IC, Icon, Sheet, useConfirm } from "./ui.tsx";
import { useFieldErrors } from "../../field-errors.tsx";
import { ButtonRow, Notice } from "../studio/Studio.tsx";
import { ToolComposer, ToolComposerOptions } from "../ToolComposer.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
export type WorkoutDraft = {
    name: string;
    days: number[];
    minutes: number | null;
    colour: string | null;
    exercises: DraftExercise[];
};
let keySeq = 0;
const key = () => `x${++keySeq}`;
const cleanName = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 80);
export function Editor({ workout, from, startDay, unit, all, defaultRest = NEW_EXERCISE.rest, onSave, onDelete, onClose }: {
    workout: Workout | null;
    from?: Workout | null;
    startDay?: number | null;
    unit: string;
    all: Workout[];
    defaultRest?: number;
    onSave: (d: WorkoutDraft) => Promise<boolean>;
    onDelete?: () => Promise<boolean>;
    onClose: () => void;
}) {
    const base = workout ?? from ?? null;
    const [name, setName] = useState(workout ? workout.name : from ? `${from.name.slice(0, 73)} (copy)` : "");
    const [minutes, setMinutes] = useState<number>(base?.minutes ?? 0);
    const [colour, setColour] = useState<string | null>(base?.colour ?? null);
    const [days, setDays] = useState<Set<number>>(() => new Set(workout ? workout.days : startDay ? [startDay] : []));
    const [list, setList] = useState<DraftExercise[]>(() => (base?.exercises ?? []).map((e) => ({
        ...(workout ? { id: e.id } : {}), key: key(), name: e.name, sets: e.sets, reps: e.reps, weight: e.weight, rest: e.rest, timed: e.timed, duration: e.duration,
        setRows: e.setRows ?? null, link: e.link ?? false,
    })));
    const [text, setText] = useState("");
    const [nextOpts, setNextOpts] = useState<Pick<DraftExercise, "sets" | "reps" | "weight" | "rest" | "timed" | "duration" | "setRows">>(() => ({ sets: NEW_EXERCISE.sets, reps: NEW_EXERCISE.reps, weight: null, rest: defaultRest, timed: false, duration: NEW_EXERCISE.duration, setRows: null }));
    const [optsOpen, setOptsOpen] = useState(false);
    const [open, setOpen] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState("");
    const [removed, setRemoved] = useState<DraftExercise[] | null>(null);
    const [composing, setComposing] = useState(false);
    const [template, setTemplate] = useState("");
    const [invalid, setInvalid] = useState<Record<string, boolean>>({});
    const field = useRef<HTMLInputElement>(null);
    const { ask, node } = useConfirm();
    const pending = cleanName(text);
    const check = useFieldErrors({
        name: !name.trim() && "Enter a workout name.",
        exercises: !list.length && !pending && "Add at least one exercise.",
    });
    const others = all.filter((w) => w.id !== workout?.id);
    const fresh = (n: string): DraftExercise => ({ key: key(), name: n, ...NEW_EXERCISE, ...nextOpts, setRows: nextOpts.setRows ? nextOpts.setRows.map((r) => ({ ...r })) : null });
    const custom = nextOpts.sets !== NEW_EXERCISE.sets || nextOpts.reps !== NEW_EXERCISE.reps || !!nextOpts.weight || nextOpts.rest !== defaultRest || nextOpts.timed || !!nextOpts.setRows;
    const addNames = (raw: string, broadcast = false) => {
        if (Object.values(invalid).some(Boolean))
            return inputRefused("Check the set values first.");
        const names = raw.split(/\r?\n/).map(cleanName).filter(Boolean);
        if (!names.length)
            return inputRefused("Enter an exercise name.");
        setList((l) => [...l, ...names.map(fresh)]);
        setText("");
        if (!broadcast)
            field.current?.focus();
        return inputSent();
    };
    useUniversalReceiver({ text: setText, send: () => addNames(text, true),
        unavailable: saving ? "This workout is still saving." : undefined });
    const patch = (k: string, p: Partial<DraftExercise>) => setList((l) => l.map((y) => (y.key === k ? { ...y, ...p } : y)));
    const move = (i: number, by: -1 | 1) => setList((l) => {
        const j = i + by;
        if (j < 0 || j >= l.length)
            return l;
        const n = [...l];
        [n[i], n[j]] = [n[j], n[i]];
        const lo = Math.min(i, j);
        return n.map((x, k) => (k >= lo - 1 && k <= lo + 1 && x.link ? { ...x, link: false } : x));
    });
    const remove = async (x: DraftExercise) => {
        if (x.id && !(await ask({ title: "Remove this exercise?", message: `“${x.name}” will be removed from this workout when you save.`, action: "Remove" })))
            return;
        setRemoved(list.map(e => ({ ...e })));
        setInvalid(v => { const n = { ...v }; delete n[x.key]; return n; });
        setList((l) => {
            const i = l.findIndex((y) => y.key === x.key), n = l.filter((y) => y.key !== x.key);
            if (i > 0 && !x.link && n[i - 1]?.link)
                n[i - 1] = { ...n[i - 1], link: false };
            return n;
        });
        if (open === x.key)
            setOpen(null);
    };
    const save = async () => {
        if (saving || check.stop())
            return;
        if (Object.values(invalid).some(Boolean)) {
            setErr("Check the set values before saving.");
            return;
        }
        setSaving(true);
        setErr("");
        const exercises = (pending ? [...list, fresh(pending)] : list).map((x, i, a) => (i === a.length - 1 && x.link ? { ...x, link: false } : x));
        const ok = await onSave({ name, days: [...days].sort((a, b) => a - b), minutes: minutes > 0 ? minutes : null, colour, exercises });
        setSaving(false);
        if (ok)
            onClose();
        else
            setErr(offlineOr("Couldn’t save this workout. Check your connection and try again."));
    };
    return (<Sheet name="editor" title={workout ? "Edit Workout" : from ? "Duplicate Workout" : "New Workout"} onClose={() => {
            if (!saving)
                onClose();
        }} left={<button type="button" className="wkw-bar-btn" data-act="cancel" disabled={saving} onClick={onClose}>Cancel</button>} right={<button type="button" className="wkw-bar-btn strong" data-act="save" disabled={saving} onClick={() => void save()} {...keepKeyboard}><BusyLabel busy={saving} label="Save" busyLabel="Saving…"/></button>}>
      <fieldset className="wkw-settings-fields" aria-disabled={saving} aria-busy={saving} onBeforeInputCapture={event => {
            if (saving)
                event.preventDefault();
        }} onChangeCapture={event => {
            if (saving)
                event.stopPropagation();
        }} onClickCapture={event => {
            if (saving) {
                event.preventDefault();
                event.stopPropagation();
            }
        }}>
      {!base && all.length > 0 && <label className="wkw-field"><span className="wkw-label">Start from your workout</span><span className="ws-select"><select aria-label="Use an existing workout as a template" value={template} disabled={list.length > 0} onChange={e => {
                const source = all.find(w => w.id === e.target.value);
                setTemplate(e.target.value);
                if (!source)
                    return;
                setName(source.name);
                setMinutes(source.minutes ?? 0);
                setColour(source.colour);
                setRemoved(null);
                setInvalid({});
                setList(source.exercises.map(ex => ({ key: key(), name: ex.name, sets: ex.sets, reps: ex.reps, weight: ex.weight, rest: ex.rest, timed: ex.timed, duration: ex.duration, setRows: ex.setRows?.map(r => ({ ...r })) ?? null, link: ex.link })));
            }}><option value="">Choose a workout</option>{all.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select><Icon d={IC.chevron}/></span></label>}
      <label className="wkw-field">
        <span className="wkw-label">Workout name</span>
        <input name="workout-name" data-autofocus={workout ? undefined : ""} value={name} maxLength={80} placeholder="e.g. Leg Day, Push, Morning Run" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                field.current?.focus();
            }
        }} {...check.field("name")}/>
        {check.message("name")}
      </label>

      <div className="wkw-field">
        <span className="wkw-label">Color</span>
        <div className="wkw-colours" role="radiogroup" aria-label="Color">
          <button type="button" role="radio" aria-checked={!colour} data-colour-pick="none" aria-label="No color" title="No color" onClick={() => setColour(null)}/>
          {COLOURS.map((c) => <button key={c} type="button" role="radio" aria-checked={colour === c} data-colour-pick={c} data-colour={c} aria-label={COLOUR_NAME[c]} title={COLOUR_NAME[c]} onClick={() => setColour(c)}/>)}
        </div>
      </div>

      <div className="wkw-field">
        <span className="wkw-label">Repeat on</span>
        <DayPicker value={days} count={(d) => others.filter((w) => w.days.includes(d)).length} onToggle={(d) => setDays((s) => {
            const n = new Set(s);
            if (n.has(d))
                n.delete(d);
            else
                n.add(d);
            return n;
        })}/>
        <small className="wkw-hint">{days.size ? "Numbers show how many workouts each day holds." : "No day yet — it will wait under “Not on any day”."}</small>
      </div>

      <div className="wkw-field">
        <div className="wkw-label-row"><span className="wkw-label">Exercises</span>{list.length > 0 && <span className="wkw-label">{list.length}</span>}</div>
        <div className="wkw-exlist">
          {list.map((x, i) => {
            const isOpen = open === x.key, ss = supersetAt(list, i);
            return (<div key={x.key} className={`wkw-exrow${isOpen ? " open" : ""}`} data-exercise-row="" data-name={x.name} data-ss={ss}>
                <button type="button" className="wkw-exmain" data-act="edit-exercise" aria-expanded={isOpen} aria-label={`${x.name}: ${summary(x, unit)}${ss ? ", in a superset" : ""}`} onClick={() => {
                    if (open && invalid[open]) {
                        setErr("Check the open exercise’s set values first.");
                        return;
                    }
                    setOpen(isOpen ? null : x.key);
                }}>
                  <span className="wkw-exnum">{i + 1}</span>
                  <span className="wkw-extext"><b>{x.name}</b><span className="wkw-summary">{ss === "start" && <em className="wkw-sstag">Superset</em>}{summary(x, unit)}</span></span>
                  <Icon d={IC.chevron} className="wkw-exchev"/>
                </button>
                {isOpen && (<div className="wkw-exedit" data-exercise-edit="">
                    <label className="wkw-field">
                      <span className="wkw-label">Name</span>
                      <input name="exercise-rename" value={x.name} maxLength={80} onChange={(e) => patch(x.key, { name: e.target.value })} onBlur={() => patch(x.key, { name: cleanName(x.name) || "Exercise" })}/>
                    </label>
                    <ExerciseFields value={x} unit={unit} onValidityChange={valid => setInvalid(v => v[x.key] === !valid ? v : { ...v, [x.key]: !valid })} onChange={(p) => patch(x.key, p)}/>
                    <div className="wkw-exactions stu-row-buttons-split">
                      <ButtonRow>
                        <button type="button" className="danger" data-act="remove-exercise" onClick={() => void remove(x)}><Icon d={IC.trash}/>Remove</button>
                      </ButtonRow>
                      <ButtonRow align="end">
                        <button type="button" data-act="move-exercise-up" disabled={i === 0} onClick={() => move(i, -1)}><Icon d={IC.up}/>Up</button>
                        <button type="button" data-act="move-exercise-down" disabled={i === list.length - 1} onClick={() => move(i, 1)}><Icon d={IC.down}/>Down</button>
                        <button type="button" data-act="superset" aria-pressed={x.link} disabled={!x.link && i === list.length - 1} title={x.link ? "Stop joining it to the next exercise" : "Join it to the next exercise: no rest between them"} onClick={() => patch(x.key, { link: !x.link })}><Icon d={IC.link}/>{x.link ? "Unlink" : "Superset"}</button>
                        <button type="button" data-act="duplicate-exercise" onClick={() => setList((l) => [...l.slice(0, i + 1), { ...x, id: undefined, key: key(), link: false }, ...l.slice(i + 1)])}>
                          <Icon d={IC.copy}/>Duplicate</button>
                      </ButtonRow>
                    </div>
                  </div>)}
              </div>);
        })}
        </div>
        {removed && <Notice onDismiss={() => setRemoved(null)}>Exercise removed. <button type="button" className="stu-link" {...keepKeyboard} onClick={() => {
                setList(current => {
                    const next = [...current];
                    for (let i = 0; i < removed.length; i++)
                        if (!next.some(e => e.key === removed[i].key)) {
                            const before = removed[i - 1], after = removed[i + 1];
                            const predecessor = before ? next.findIndex(e => e.key === before.key) : -1;
                            const at = predecessor >= 0 ? predecessor + 1 : Math.min(i, next.length);
                            const restored = { ...removed[i], link: !!removed[i].link && next[at]?.key === after?.key };
                            next.splice(at, 0, restored);
                            if (before?.link && at > 0 && next[at - 1].key === before.key)
                                next[at - 1] = { ...next[at - 1], link: true };
                        }
                    return next;
                });
                setRemoved(null);
            }}>Undo</button></Notice>}
        <ToolComposer as="div" dock="inline" onComposingChange={setComposing}>
        <div className="wkw-quickadd">
          <span className="wkw-addic"><Icon d={IC.plus}/></span>
          <input name="exercise-name" value={text} maxLength={400} enterKeyHint="done" autoComplete="off" {...check.field("exercises", { ref: field })} placeholder={list.length ? "Add another exercise" : "Exercise name"} aria-label="Add an exercise" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                addNames(text);
            }
        }} onPaste={(e) => {
            const t = e.clipboardData.getData("text");
            if (/\r?\n/.test(t.trim())) {
                e.preventDefault();
                addNames(`${text}${t}`);
            }
        }}/>
          <button type="button" className={`wkw-qa-opts${custom ? " set" : ""}`} data-act="add-options" aria-expanded={optsOpen} aria-label={optsOpen ? "Hide the next exercise's sets" : "Sets, reps and weight for the next exercise"} title="Sets, reps and weight" {...keepKeyboard} onClick={() => { setOptsOpen(o => !o); field.current?.focus(); }}><Icon d={IC.sliders}/></button>
          <button type="button" className="wkw-small-primary" data-act="add-name" disabled={!pending} onClick={() => addNames(text)}>Add</button>
        </div>
        {check.message("exercises")}
        <ToolComposerOptions open={optsOpen && composing}>
          <div className="wkw-exedit wkw-qa-fields" data-add-options="">
            <div className="wkw-label-row"><span className="wkw-label">Next exercise</span><span className="wkw-summary">{summary(nextOpts, unit)}</span></div>
            <ExerciseFields value={nextOpts} unit={unit} onValidityChange={valid => setInvalid(v => v.next === !valid ? v : { ...v, next: !valid })} onChange={(p) => setNextOpts((o) => ({ ...o, ...p }))}/>
          </div>
        </ToolComposerOptions>
        </ToolComposer>
        <small className="wkw-hint">{optsOpen && composing ? "Each exercise you add gets these sets — change them any time." : list.length ? "Tap an exercise to change its sets." : `New exercises start at ${summary(nextOpts, unit)}.`}</small>
      </div>

      <div className="wkw-field">
        <span className="wkw-label">Workout timer</span>
        <div className="wkw-card">
          <ChipPick label="Target" value={minutes} chips={TARGET_CHIPS} steps={TARGET_STEPS} attr="data-minutes" text={(n) => (n ? `${n} min` : "Off")} onChange={setMinutes}/>
        </div>
        <small className="wkw-hint">On Track, a timer counts up toward this.</small>
      </div>

      </fieldset>
      {err && <p className="wkw-err" role="alert">{err}</p>}
      {workout && onDelete && (<button type="button" className="wkw-danger" data-act="delete-workout" disabled={saving} onClick={async () => {
                const label = workout.name.trim() ? `“${workout.name}”` : "This workout";
                if (!(await ask({ title: "Delete this workout?", message: `${label} will be removed from every day it is on. This can't be undone.`, action: "Delete" })))
                    return;
                if (await onDelete())
                    onClose();
                else
                    setErr(offlineOr("Couldn’t delete this workout. Try again."));
            }}>Delete workout</button>)}
      {node}
    </Sheet>);
}

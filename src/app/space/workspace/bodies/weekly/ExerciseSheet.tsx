"use client";
import { useEffect, useState } from "react";
import { DURATION_CHIPS, REST_CHIPS, durationText, restText, rowsOf, secondSteps, summary, type Exercise, type SetRow } from "./model.ts";
import { Btn, Notice } from "../studio/Studio.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { settingsFromRows } from "./training.ts";
import { ChipPick, IC, Icon, Sheet, Stepper } from "./ui.tsx";
type Settings = Pick<Exercise, "sets" | "reps" | "weight" | "rest" | "timed" | "duration" | "setRows">;
const cleanNum = (raw: string) => Number(raw.replace(",", ".").trim());
export function ExerciseFields({ value, unit, onChange, onValidityChange }: {
    value: Settings;
    unit: string;
    onChange: (patch: Partial<Settings>) => void;
    onValidityChange?: (valid: boolean) => void;
}) {
    const [typing, setTyping] = useState<Record<string, string>>({});
    const [removed, setRemoved] = useState<{
        row: SetRow;
        index: number;
    } | null>(null);
    const invalid = Object.entries(typing).some(([key, raw]) => {
        const n = cleanNum(raw);
        return key.endsWith(":reps") ? !raw.trim() || !Number.isInteger(n) || n < 1 || n > 200 : !!raw.trim() && (!Number.isFinite(n) || n < 0 || n > 5000);
    });
    useEffect(() => { onValidityChange?.(!invalid); }, [invalid, onValidityChange]);
    const rows = rowsOf(value);
    const workCount = rows.filter((r) => !r.warm).length;
    const commit = (next: SetRow[]) => onChange(settingsFromRows(next));
    const edit = (i: number, key: "reps" | "weight", raw: string) => {
        setTyping((t) => ({ ...t, [`${i}:${key}`]: raw }));
        const n = cleanNum(raw);
        if (key === "reps") {
            if (Number.isInteger(n) && n >= 1 && n <= 200)
                commit(rows.map((r, k) => (k === i ? { ...r, reps: n } : r)));
        }
        else if (!raw.trim() || n === 0)
            commit(rows.map((r, k) => (k === i ? { ...r, weight: null } : r)));
        else if (Number.isFinite(n) && n > 0 && n <= 5000)
            commit(rows.map((r, k) => (k === i ? { ...r, weight: Math.round(n * 100) / 100 } : r)));
    };
    const leave = (i: number, key: string) => setTyping((t) => { const n = { ...t }; delete n[`${i}:${key}`]; return n; });
    let setNo = 0;
    return (<>
      {invalid && <p className="wkw-err" role="alert">Use 1–200 reps and a weight from 0 to 5,000.</p>}
      <div className="wkw-seg" role="tablist" aria-label="Exercise type">
        <button type="button" role="tab" data-mode="sets" aria-selected={!value.timed} className={!value.timed ? "on" : undefined} onClick={() => onChange({ timed: false })}>
          <Icon d={IC.repeat}/>Sets &amp; Reps</button>
        <button type="button" role="tab" data-mode="time" aria-selected={value.timed} className={value.timed ? "on" : undefined} onClick={() => onChange({ timed: true })}>
          <Icon d={IC.timer}/>Time</button>
      </div>
      {!value.timed ? (<div className="wkw-card wkw-sets" data-set-table="">
          <div className="wkw-sethead" aria-hidden="true"><span>Set</span><span>Reps</span><span>{unit}</span><span /></div>
          {rows.map((r, i) => {
                const label = r.warm ? "W" : String(++setNo);
                const lastWorking = !r.warm && workCount === 1;
                return (<div key={i} className={`wkw-setrow${r.warm ? " warm" : ""}`} data-set-row={i + 1} data-warm={r.warm ? "" : undefined}>
                <button type="button" className="wkw-setno" data-act="toggle-warm" aria-pressed={!!r.warm} disabled={lastWorking} aria-label={r.warm ? `Warm-up set ${i + 1}: make it a working set` : `Set ${setNo}: make it a warm-up`} title={r.warm ? "Warm-up — tap to make it a working set" : "Tap to make it a warm-up"} onClick={() => commit(rows.map((x, k) => (k === i ? { ...x, warm: !x.warm || undefined } : x)))}>{label}</button>
                <input name={`set-${i + 1}-reps`} inputMode="numeric" aria-label={`Set ${i + 1} reps`} value={typing[`${i}:reps`] ?? String(r.reps)} onChange={(e) => edit(i, "reps", e.target.value)} onBlur={() => leave(i, "reps")} onFocus={(e) => e.currentTarget.select()}/>
                <input name={`set-${i + 1}-weight`} inputMode="decimal" placeholder="—" aria-label={`Set ${i + 1} weight in ${unit}`} value={typing[`${i}:weight`] ?? (r.weight ? String(r.weight) : "")} onChange={(e) => edit(i, "weight", e.target.value)} onBlur={() => leave(i, "weight")} onFocus={(e) => e.currentTarget.select()}/>
                <button type="button" className="wkw-setx" data-act="remove-set" aria-label={`Remove set ${i + 1}`} disabled={rows.length === 1 || lastWorking} onClick={() => { setRemoved({ row: { ...r }, index: i }); setTyping({}); commit(rows.filter((_, k) => k !== i)); }}><Icon d={IC.close}/></button>
              </div>);
            })}
          <div className="wkw-setfoot">
            <button type="button" data-act="add-set" disabled={rows.length >= 20} onClick={() => { const last = [...rows].reverse().find((x) => !x.warm) ?? rows[rows.length - 1]; commit([...rows, { reps: last.reps, weight: last.weight ?? null }]); }}>
              <Icon d={IC.plus}/>Add set</button>
            <small>Tap a set’s number to make it a warm-up</small>
          </div>
        </div>) : (<div className="wkw-card">
          <Stepper name="rounds" label="Rounds" value={value.sets} min={1} max={30} onChange={(n) => onChange({ sets: n })} show={(n) => `${n}×`}/>
          <ChipPick label="Duration" value={value.duration} chips={DURATION_CHIPS} steps={secondSteps(7200, 30)} text={durationText} attr="data-duration" onChange={(n) => onChange({ duration: n })}/>
        </div>)}
      {removed && <Notice onDismiss={() => setRemoved(null)}>Set removed. <button type="button" className="stu-link" disabled={rows.length >= 20} {...keepKeyboard} onClick={() => { setTyping({}); const restored = [...rows]; restored.splice(Math.min(removed.index, restored.length), 0, removed.row); commit(restored); setRemoved(null); }}>Undo</button></Notice>}
      <div className="wkw-card">
        <ChipPick label="Rest between sets" value={value.rest} chips={REST_CHIPS} steps={secondSteps(900)} text={restText} attr="data-rest" onChange={(n) => onChange({ rest: n })}/>
      </div>
    </>);
}
export function ExerciseSheet({ name, value, unit, onChange, onClose }: {
    name: string;
    value: Settings;
    unit: string;
    onChange: (patch: Settings) => Promise<boolean>;
    onClose: () => void;
}) {
    const [draft, setDraft] = useState<Settings>(() => ({ ...value, setRows: value.setRows?.map(r => ({ ...r })) ?? null }));
    const [saving, setSaving] = useState(false), [error, setError] = useState(false), [valid, setValid] = useState(true);
    const close = () => {
        if (!saving)
            onClose();
    };
    const save = async () => {
        if (saving || !valid)
            return;
        setSaving(true);
        setError(false);
        const ok = await onChange({ sets: draft.sets, reps: draft.reps, weight: draft.weight, rest: draft.rest, timed: draft.timed, duration: draft.duration, setRows: draft.setRows });
        setSaving(false);
        if (ok)
            onClose();
        else
            setError(true);
    };
    return <Sheet name="exercise" title={name} half onClose={close} left={<button type="button" className="wkw-bar-btn" disabled={saving} onClick={close}>Cancel</button>} footer={<Btn tone="primary" wide disabled={saving || !valid} {...keepKeyboard} onClick={() => void save()}>{saving ? "Saving…" : "Save targets"}</Btn>}>
    <div className="wkw-exhead"><span className="wkw-tile"><Icon d={draft.timed ? IC.run : IC.dumbbell}/></span><div><b>{name}</b><span className="wkw-summary">{summary(draft, unit)}</span></div></div>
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
        }}><ExerciseFields value={draft} unit={unit} onValidityChange={setValid} onChange={patch => setDraft(d => ({ ...d, ...patch }))}/></fieldset>
    {error && <p className="wkw-err" role="alert">Couldn’t save. Your changes are kept here.</p>}
    <p className="wkw-foot">Targets apply on every scheduled day. Logged sets also update these targets.</p>
  </Sheet>;
}

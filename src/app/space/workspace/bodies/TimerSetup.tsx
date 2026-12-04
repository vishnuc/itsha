"use client";
import { useEffect, useId, useRef, useState } from "react";
import Choice from "../Choice.tsx";
import { keepKeyboard, keepKeyboardSurface } from "../phone-viewport.ts";
import { TIMER_MAX_SECONDS, timerLength, fmtSeconds, type TimerMode, type ToolOptions } from "../tools.ts";
import { ButtonRow, Btn, SK } from "./studio/Studio.tsx";
import { TIMER_MODE_NAMES, TIMER_ROUTINES } from "./timer-routines.ts";
type Field = "minutes" | "seconds" | "work" | "rest" | "focus" | "break" | "rounds";
type Values = Record<Field, string>;
export type TimerSetupDraft = {
    values: Values;
    mode: TimerMode;
    baseline: ToolOptions;
};
const valuesOf = (o: ToolOptions): Values => ({
    minutes: String(Math.floor((o.seconds ?? 300) / 60)), seconds: String((o.seconds ?? 300) % 60),
    work: String(o.work ?? 20), rest: String(o.rest ?? 10), focus: String((o.focus ?? 1500) / 60),
    break: String((o.break ?? 300) / 60), rounds: String(o.rounds ?? (o.mode === "intervals" ? 8 : 4)),
});
export default function TimerSetup({ opts, onChange, draftRef }: {
    opts: ToolOptions;
    draftRef: {
        current: TimerSetupDraft | null;
    };
    onChange: (patch: Record<string, unknown>) => Promise<boolean>;
}) {
    const [values, setValues] = useState(() => draftRef.current?.values ?? valuesOf(opts));
    const [mode, setMode] = useState<TimerMode>(draftRef.current?.mode ?? opts.mode ?? "countdown");
    const [dirty, setDirty] = useState(!!draftRef.current), [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Partial<Record<Field | "total", string>>>({});
    const baseline = useRef(draftRef.current?.baseline ?? opts), form = useRef<HTMLFormElement>(null), id = useId();
    const live = useRef(true), draftVersion = useRef(0);
    useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
    useEffect(() => {
        if (dirty || saving)
            return;
        baseline.current = opts;
        setValues(valuesOf(opts));
        setMode(opts.mode ?? "countdown");
    }, [opts, dirty, saving]);
    useEffect(() => {
        draftRef.current = dirty ? { values, mode, baseline: baseline.current } : null;
    }, [dirty, values, mode, draftRef]);
    const selectMode = (next: TimerMode) => {
        draftVersion.current += 1;
        setMode(next);
        setDirty(true);
        setErrors({});
        if (next !== mode && (next === "cycles" || next === "intervals"))
            setValues(v => ({ ...v, rounds: next === "cycles" ? "4" : "8" }));
    };
    const fields: Field[] = mode === "countdown" ? ["minutes", "seconds"] : mode === "intervals" ? ["work", "rest", "rounds"] : mode === "cycles" ? ["focus", "break", "rounds"] : [];
    const labels: Record<Field, string> = { minutes: "Minutes", seconds: "Seconds", work: "Work", rest: "Rest", focus: "Focus", break: "Break", rounds: "Rounds" };
    const limits: Record<Field, [
        number,
        number,
        string
    ]> = { minutes: [0, 1440, "whole minutes, 0–1440"], seconds: [0, 59, "whole seconds, 0–59"], work: [1, 86400, "whole seconds, 1–86400"], rest: [1, 86400, "whole seconds, 1–86400"], focus: [1 / 60, 1440, "minutes, up to 1440"], break: [1 / 60, 1440, "minutes, from 1 second up to 1440 minutes"], rounds: [1, 99, "whole rounds, 1–99"] };
    const parsed: ToolOptions = { mode, seconds: Number(values.minutes) * 60 + Number(values.seconds), work: Number(values.work), rest: Number(values.rest), focus: Math.round(Number(values.focus) * 60), break: Math.round(Number(values.break) * 60), rounds: Number(values.rounds) };
    const total = timerLength(parsed);
    const save = async () => {
        if (saving)
            return;
        const nextErrors: typeof errors = {};
        fields.forEach(key => {
            const raw = values[key].trim(), n = Number(raw), [min, max, hint] = limits[key];
            if (!raw || !Number.isFinite(n) || n < min || n > max || (!["focus", "break"].includes(key) && !Number.isInteger(n)))
                nextErrors[key] = `Enter ${hint}.`;
        });
        if (!Object.keys(nextErrors).length && total !== null && (total < 1 || total > TIMER_MAX_SECONDS))
            nextErrors.total = "The full session must be between 1 second and 24 hours.";
        setErrors(nextErrors);
        if (Object.keys(nextErrors).length) {
            const field = form.current?.querySelector<HTMLElement>(`[name="${Object.keys(nextErrors)[0]}"]`);
            if (!document.documentElement.hasAttribute("data-ws-touch") || !form.current?.contains(document.activeElement))
                field?.focus({ preventScroll: true });
            (field ?? form.current?.querySelector("[role=alert]"))?.scrollIntoView({ block: "nearest" });
            return;
        }
        const keys = mode === "countdown" ? ["seconds"] as const : mode === "intervals" ? ["work", "rest", "rounds"] as const : mode === "cycles" ? ["focus", "break", "rounds"] as const : [];
        const patch: Record<string, unknown> = {};
        if (mode !== baseline.current.mode)
            patch.mode = mode;
        keys.forEach(key => {
            if (parsed[key] !== baseline.current[key])
                patch[key] = parsed[key];
        });
        const submittedVersion = draftVersion.current, submittedValues = values;
        setSaving(true);
        const accepted = await onChange(patch);
        if (accepted && draftVersion.current === submittedVersion && (!draftRef.current || draftRef.current.values === submittedValues))
            draftRef.current = null;
        if (!live.current)
            return;
        setSaving(false);
        if (accepted && draftVersion.current === submittedVersion)
            setDirty(false);
    };
    return <form className="wm-setup stu" ref={form} noValidate {...keepKeyboardSurface} onSubmit={event => { event.preventDefault(); void save(); }}>
    <Choice label="Start from" value="" disabled={saving} onChange={key => {
            const routine = TIMER_ROUTINES.find(r => r.id === key);
            if (!routine)
                return;
            draftVersion.current += 1;
            const next = { ...opts, ...routine.options };
            setValues(valuesOf(next));
            setMode(next.mode ?? "countdown");
            setDirty(true);
            setErrors({});
        }}><option value="">Choose a routine</option>{TIMER_ROUTINES.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</Choice>
    <Choice label="Mode" value={mode} disabled={saving} onChange={value => selectMode(value as TimerMode)}>
      {Object.entries(TIMER_MODE_NAMES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </Choice>
    {fields.map(key => <div className="wm-field" key={key}>
      <label className="wm-setrow stu-numrow" htmlFor={`${id}-${key}`}><span>{labels[key]}</span>
        <input id={`${id}-${key}`} name={key} className="wm-setin stu-num" inputMode={key === "focus" || key === "break" ? "decimal" : "numeric"} autoComplete="off" value={values[key]} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${id}-${key}-error` : undefined} onChange={e => { draftVersion.current += 1; setValues(v => ({ ...v, [key]: e.target.value })); setDirty(true); setErrors(old => ({ ...old, [key]: undefined, total: undefined })); }}/>
        <small>{key === "focus" || key === "break" ? "min" : key === "work" || key === "rest" ? "sec" : ""}</small>
      </label>{errors[key] && <p className="wm-field-error stu-numrow-note error" id={`${id}-${key}-error`}>{errors[key]}</p>}
    </div>)}
    <p className="wm-setting-note">{mode === "stopwatch" ? "Counts active time until you stop." : Number.isFinite(total) && total! > 0 ? `${fmtSeconds(total!)} total${mode === "cycles" || mode === "intervals" ? ", including the final rest." : "."}` : "Set the session length."}</p>
    {errors.total && <p className="wm-field-error" role="alert">{errors.total}</p>}
    <div className="wm-setup-actions"><ButtonRow><Btn {...keepKeyboard} tone="primary" icon={SK.check} type="submit" disabled={saving}>{saving ? "Saving…" : "Save timer"}</Btn>
      <Btn {...keepKeyboard} tone="ghost" icon={SK.reset} disabled={saving || !dirty} onClick={() => { setValues(valuesOf(opts)); setMode(opts.mode ?? "countdown"); setDirty(false); setErrors({}); }}>Reset changes</Btn></ButtonRow>
      <span role="status">{dirty ? "Unsaved changes" : ""}</span></div>
  </form>;
}

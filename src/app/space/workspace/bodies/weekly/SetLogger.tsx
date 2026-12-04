"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Btn, SK, SkIcon } from "../studio/Studio.tsx";
import { KeyboardAwareComposer } from "../../KeyboardAwareComposer.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { clock, rowsOf, setText, weightText, type Exercise, type HistoryRecord, type SetRow } from "./model.ts";
import { recordRows } from "./training.ts";
import { Plates } from "./Plates.tsx";
export function SetLogger({ e, index, unit, previous, busy, blocked, primary, focusOnMount, onLog }: {
    e: Exercise;
    index: number;
    unit: string;
    previous: HistoryRecord | null;
    busy: boolean;
    blocked: boolean;
    primary: boolean;
    focusOnMount: boolean;
    onLog: (row?: SetRow) => Promise<boolean>;
}) {
    const root = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        if (focusOnMount)
            root.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    }, [focusOnMount]);
    const row = rowsOf(e)[index], [reps, setReps] = useState(""), [weight, setWeight] = useState("");
    const [plates, setPlates] = useState(false), [error, setError] = useState("");
    const [portalHost, setPortalHost] = useState<Element | null>(null);
    useEffect(() => {
        if (plates)
            setPortalHost(root.current?.closest(".wkw") ?? null);
    }, [plates]);
    const repValue = reps.trim() ? Number(reps.trim()) : row.reps;
    const load = weight.trim() ? Number(weight.replace(",", ".").trim()) : row.weight ?? 0;
    const valid = Number.isInteger(repValue) && repValue >= 1 && repValue <= 200 && Number.isFinite(load) && load >= 0 && load <= 5000;
    const workIndex = rowsOf(e).slice(0, index).filter(r => !r.warm).length;
    const last = !row.warm && previous && !previous.timed ? recordRows(previous)[workIndex] : undefined;
    return <div ref={root} className="wkw-log" aria-busy={busy}>
    <div className="wkw-log-caption"><b>{e.timed ? `Round ${index + 1}` : row.warm ? `Warm-up ${index + 1}` : `Set ${workIndex + 1}`}</b>
      {e.timed ? <span>{clock(e.duration)} target</span> : last ? <button type="button" className="wkw-use-last" disabled={busy} {...keepKeyboard} aria-label={`Use previous ${setText(last, unit)}`} onClick={() => { setReps(String(last.reps)); setWeight(weightText(last.weight ?? 0)); setError(""); }}><SkIcon d={SK.reset}/>{setText(last, unit)}</button> : <span>{row.warm ? "Warm-up" : "No previous set"}</span>}
    </div>
    <KeyboardAwareComposer dock="inline" className={`wkw-log-inputs${e.timed ? " timed" : ""}`} onSubmit={async (ev) => {
            ev.preventDefault();
            if (busy || blocked)
                return;
            if (!e.timed && !valid) {
                setError("Use 1–200 reps and a weight from 0 to 5,000.");
                return;
            }
            setError("");
            const ok = await onLog(e.timed ? undefined : { ...row, reps: repValue, weight: load ? Math.round(load * 100) / 100 : null });
            if (!ok)
                setError("Set not confirmed. Your values are kept; reload the planner before retrying.");
        }}>
      {!e.timed && <>
        <label><span>{unit}</span><input inputMode="decimal" aria-label={`${e.name} set ${index + 1} weight in ${unit}`} placeholder={String(row.weight ?? 0)} value={weight} onChange={ev => {
                if (!busy)
                    setWeight(ev.target.value);
            }} onFocus={ev => ev.currentTarget.select()}/></label>
        <label><span>Reps</span><input inputMode="numeric" aria-label={`${e.name} set ${index + 1} reps`} placeholder={String(row.reps)} value={reps} onChange={ev => {
                if (!busy)
                    setReps(ev.target.value);
            }} onFocus={ev => ev.currentTarget.select()}/></label>
      </>}
      <Btn type="submit" icon={SK.check} tone={primary ? "primary" : undefined} disabled={busy || blocked} {...keepKeyboard}>{busy ? "Saving…" : e.timed ? "Log round" : "Log set"}</Btn>
    </KeyboardAwareComposer>
    {!e.timed && <div className="wkw-log-foot"><span>Blank uses target · 0 = bodyweight</span><button type="button" disabled={busy} {...keepKeyboard} onClick={() => setPlates(true)}>Plates</button></div>}
    {error && <p className="wkw-err" role="alert">{error}</p>}
    {plates && portalHost && createPortal(<Plates unit={unit} weight={Number.isFinite(load) ? load : 0} onUse={n => setWeight(weightText(n))} onClose={() => setPlates(false)}/>, portalHost)}
  </div>;
}

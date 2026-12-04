"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { currentNamespace, subscribeNamespace } from "../persist.ts";
import { csvText, csvTime, downloadText } from "../tool-experience.ts";
import { timerIsPaused, timerRunElapsed, timerRunId, type TimerRun } from "../tools.ts";
import { Btn, SK } from "./studio/Studio.tsx";
type LapSession = {
    id: string;
    at: number;
    laps: number[];
};
const LAP_EVENT = "itsha-timer-laps";
const MAX_LAPS = 200, MAX_SESSIONS = 8;
const stamp = (n: number) => `${Math.floor(n / 3600) ? `${Math.floor(n / 3600)}:` : ""}${String(Math.floor(n % 3600 / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
function read(key: string): LapSession[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
        if (!Array.isArray(value))
            return [];
        return value.slice(-MAX_SESSIONS).flatMap((s: LapSession) => {
            if (!s || typeof s.id !== "string" || !Number.isFinite(s.at) || !Array.isArray(s.laps))
                return [];
            let previous = 0;
            const laps = s.laps.slice(0, MAX_LAPS).filter(n => {
                if (!Number.isSafeInteger(n) || n <= previous)
                    return false;
                previous = n;
                return true;
            });
            return [{ id: s.id, at: s.at, laps }];
        });
    }
    catch {
        return [];
    }
}
export default function TimerLaps(props: {
    inRef: string;
    run: TimerRun | null;
    canEdit: boolean;
}) {
    const namespace = useSyncExternalStore(subscribeNamespace, currentNamespace, () => "");
    return <LapList key={`${namespace}:${props.inRef}`} {...props} storageKey={`${namespace}timer_laps_v1:${encodeURIComponent(props.inRef)}`} namespace={namespace}/>;
}
function LapList({ storageKey, namespace, run, canEdit }: {
    storageKey: string;
    namespace: string;
    run: TimerRun | null;
    canEdit: boolean;
}) {
    const [sessions, setSessions] = useState<LapSession[]>([]), [ready, setReady] = useState(false);
    const [storageError, setStorageError] = useState(false), [selected, setSelected] = useState("");
    useEffect(() => {
        const sync = () => { setSessions(read(storageKey)); setReady(true); };
        sync();
        const changed = (event: Event) => {
            if (event instanceof StorageEvent ? event.key === storageKey : (event as CustomEvent<string>).detail === storageKey)
                sync();
        };
        window.addEventListener("storage", changed);
        window.addEventListener(LAP_EVENT, changed);
        return () => { window.removeEventListener("storage", changed); window.removeEventListener(LAP_EVENT, changed); };
    }, [storageKey]);
    const runId = run ? timerRunId(run) : null;
    const current = runId ? sessions.find(s => s.id === runId) : sessions.find(s => s.id === selected) ?? sessions.at(-1);
    const laps = current?.laps ?? [];
    const splits = laps.map((total, i) => total - (laps[i - 1] ?? 0));
    const fastest = Math.min(...splits), slowest = Math.max(...splits);
    const fastestAt = splits.indexOf(fastest), slowestAt = splits.indexOf(slowest);
    const add = () => {
        if (!run || timerIsPaused(run) || !canEdit || !ready || namespace !== currentNamespace())
            return;
        const saved = read(storageKey);
        const source = storageError ? sessions : saved;
        const existing = source.find(s => s.id === timerRunId(run)) ?? { id: timerRunId(run), at: run.at, laps: [] };
        const total = Math.floor(timerRunElapsed(run, Date.now() / 1000));
        if (total <= (existing.laps.at(-1) ?? 0) || existing.laps.length >= MAX_LAPS)
            return;
        const next = [...source.filter(s => s.id !== existing.id), { ...existing, laps: [...existing.laps, total] }].slice(-MAX_SESSIONS);
        setSessions(next);
        try {
            localStorage.setItem(storageKey, JSON.stringify(next));
            setStorageError(false);
            window.dispatchEvent(new CustomEvent(LAP_EVENT, { detail: storageKey }));
        }
        catch {
            setStorageError(true);
        }
    };
    const exportLaps = () => {
        if (!current)
            return;
        downloadText("stopwatch-laps.csv", csvText([["Started at", "Lap", "Split seconds", "Total seconds"], ...laps.map((total, i) => [csvTime(current.at), i + 1, splits[i], total])]), "text/csv;charset=utf-8");
    };
    return <section className="wm-laps" aria-label="Stopwatch laps">
    <div className="wm-laps-head"><h3>{run ? "Laps" : "Saved laps"}</h3>
      {run && canEdit && <Btn icon="M6 20V4h12l-3 4 3 4H6" disabled={!ready || timerIsPaused(run) || laps.length >= MAX_LAPS} onClick={add}>Lap</Btn>}
      {!!laps.length && <Btn icon={SK.export} tone="ghost" onClick={exportLaps} data-view-control>Export</Btn>}
    </div>
    {!run && sessions.length > 1 && <label className="wm-lap-select">Session<select value={current?.id ?? ""} onChange={e => setSelected(e.target.value)}>
      {[...sessions].reverse().map(s => <option key={s.id} value={s.id}>{new Date(s.at * 1000).toLocaleString()} · {s.laps.length} {s.laps.length === 1 ? "lap" : "laps"}</option>)}
    </select></label>}
    <p className="wm-lap-note" role="status">{storageError ? "Laps are in memory only. Export them before leaving." : laps.length >= MAX_LAPS ? "200 laps saved. Stop to begin another session." : "Laps stay in this browser. The latest 8 sessions are kept."}</p>
    {!laps.length ? <p className="wm-lap-empty">{run ? "Tap Lap to mark a split. Minimum 1 second." : "Start the stopwatch to record laps."}</p> : <>
      <div className="wm-lap-columns" aria-hidden="true"><span>Lap</span><span>Split</span><span>Total</span></div>
      <ol className="wm-lap-list">{laps.map((total, i) => ({ total, i, split: splits[i] })).reverse().map(({ total, i, split }) => <li key={i}><span>{String(i + 1).padStart(2, "0")}{splits.length > 1 && fastest !== slowest && (i === fastestAt || i === slowestAt) && <small>{i === fastestAt ? "Fastest" : "Slowest"}</small>}</span><b>{stamp(split)}</b><span>{stamp(total)}</span></li>)}</ol>
    </>}
  </section>;
}

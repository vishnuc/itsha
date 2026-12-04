"use client";
import PanelLoader from "../../PanelLoader.tsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useWidget } from "../../widget-context.tsx";
import { visibleInterval } from "../../visible-work.ts";
import { loadTrouble, offlineOr, useMessageCard, useTrouble } from "../../tool-alert.tsx";
import { toolOf } from "../../modules.ts";
import { instanceOf, legacyRef, type ToolOptions } from "../../tools.ts";
import { listKey, notifyList, subscribeList } from "../../list-sync.ts";
import { rememberTrack } from "../../tool-names.ts";
import { WIcon } from "../../WIcon.tsx";
import { CHROME } from "../../icons.ts";
import { isPublicView } from "../../public/public-mode.ts";
import { useToolPrefs } from "../../tool-prefs.ts";
import { act, tz } from "../tools-api.ts";
import { ToolFrame } from "../ToolFrame.tsx";
import { ToolSaveStatus, useToolOptions } from "../useToolOptions.tsx";
import { AddToDaySheet, DaysSheet, WeekBoard } from "./WeekBoard.tsx";
import { TrackTab, TrackWeek, type Timer } from "./TrackTab.tsx";
import { Editor, type WorkoutDraft } from "./Editor.tsx";
import { ExerciseSheet } from "./ExerciseSheet.tsx";
import { tone } from "./feedback.ts";
import { Notice } from "../studio/Studio.tsx";
import { settingsFromRows } from "./training.ts";
import { DAY_NAME, isDone, localMidnight, need, rowsOf, thisMonday, todayDay, type Exercise, type HistoryRecord, type SetRow, type Workout } from "./model.ts";
import { useConfirm } from "./ui.tsx";
import { HistoryPage, StatsPage, type RangeId } from "./Stats.tsx";
import "./weekly.css";
import "./quality.css";
type Back = {
    page: "week";
} | {
    page: "track";
    id: string;
};
type View = Back | {
    page: "stats" | "history";
    id: string | null;
    from: Back;
};
export default function WeeklyWorkoutBody({ wkey, trackId }: {
    wkey: string;
    trackId?: string;
}) {
    const widget = useWidget();
    const canEdit = widget?.canEdit ?? true;
    const toolId = instanceOf(wkey);
    const inRef = toolOf(wkey) ?? legacyRef("workout");
    const prefs = useToolPrefs().workout;
    const { opts, receiveOptions, configure, status, version } = useToolOptions("workout", inRef, { layout: "weekly", unit: "kg" });
    const unit = opts.unit === "lb" ? "lb" : "kg";
    const [workouts, setWorkouts] = useState<Workout[] | null>(null);
    const [history, setHistory] = useState<HistoryRecord[]>([]);
    const [offset, setOffset] = useState(0);
    const [loadFailed, setLoadFailed] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    useMessageCard(err, () => setErr(null));
    const loadCard = useTrouble("load"), everLoaded = useRef(false);
    const [view, setView] = useState<View>(() => (trackId ? { page: "track", id: trackId } : { page: "week" }));
    const [day, setDay] = useState<number>(() => todayDay());
    const [rests, setRests] = useState<Record<string, number>>({});
    const [timers, setTimers] = useState<Record<string, Timer>>({});
    const [now, setNow] = useState(() => Date.now());
    const [editor, setEditor] = useState<{
        workout: Workout | null;
        startDay: number | null;
        from?: Workout;
    } | null>(null);
    const [exEdit, setExEdit] = useState<{
        wid: string;
        eid: string;
    } | null>(null);
    const [addDay, setAddDay] = useState<number | null>(null);
    const [daysFor, setDaysFor] = useState<Workout | null>(null);
    const [range, setRange] = useState<RangeId>("30d");
    const { ask, node: confirmNode } = useConfirm();
    const root = useRef<HTMLDivElement>(null);
    const [pending, setPending] = useState<Record<string, boolean>>({});
    const logging = useRef(new Set<string>());
    const dayWrites = useRef(new Set<string>());
    const [writeFailed, setWriteFailed] = useState(false);
    const [undoDays, setUndoDays] = useState<{
        workout: Workout;
        days: number[];
        order?: string[];
    } | null>(null);
    const [reload, setReload] = useState(0);
    const [writeCount, setWriteCount] = useState(0);
    const writing = useRef(0), queued = useRef(false), writeVersion = useRef(0);
    const queue = useRef<Promise<unknown>>(Promise.resolve());
    const alive = useRef(true);
    const autoChecked = useRef<string | null>(null);
    const syncKey = useMemo(() => listKey("workout", inRef), [inRef]);
    const origin = useRef<string | null>(null);
    const refresh = useCallback(() => {
        if (writing.current > 0) {
            queued.current = true;
            return;
        }
        setReload((n) => n + 1);
    }, []);
    const enqueue = useCallback(<T,>(run: () => Promise<T>): Promise<T> => {
        writeVersion.current += 1;
        writing.current += 1;
        setWriteCount(n => n + 1);
        const next = queue.current.then(run, run);
        queue.current = next.catch(() => null);
        return next.finally(() => {
            writing.current = Math.max(0, writing.current - 1);
            setWriteCount(n => Math.max(0, n - 1));
            if (!writing.current) {
                notifyList(syncKey, origin.current);
                if (queued.current) {
                    queued.current = false;
                    setReload((n) => n + 1);
                }
            }
        });
    }, [syncKey]);
    const write = useCallback((body: {
        do?: string;
        data: Record<string, unknown>;
    }, fail: string) => enqueue(async () => {
        if (!canEdit)
            return null;
        const r = await act({ do: body.do ?? "update", tool: "workout", in: inRef, data: body.data });
        if (!r && alive.current) {
            setErr(offlineOr(fail));
            setWriteFailed(true);
            queued.current = true;
        }
        return r;
    }), [enqueue, inRef, canEdit]);
    useEffect(() => { const sub = subscribeList(syncKey, refresh, widget?.id); origin.current = sub.origin; return () => { origin.current = null; sub.off(); }; }, [syncKey, refresh, widget?.id]);
    const active = widget?.active ?? true;
    const wasActive = useRef(active);
    useEffect(() => {
        const back = active && !wasActive.current;
        wasActive.current = active;
        if (!back)
            return;
        const t = window.setTimeout(refresh, 0);
        return () => window.clearTimeout(t);
    }, [active, refresh]);
    useEffect(() => {
        alive.current = true;
        const ctl = new AbortController(), v = writeVersion.current, ov = version.current;
        act({ do: "read", tool: "workout", in: inRef, data: { tz: tz() } }, ctl.signal).then((r) => {
            if (!alive.current || ctl.signal.aborted || v !== writeVersion.current)
                return;
            if (writing.current) {
                queued.current = true;
                return;
            }
            if (!r) {
                if (!everLoaded.current)
                    setLoadFailed(true);
                if (!everLoaded.current)
                    loadCard({ text: loadTrouble("planner"), retry: refresh });
                return;
            }
            everLoaded.current = true;
            setLoadFailed(false);
            loadCard(null);
            const rows = (r.data.workouts as Workout[]) ?? [];
            setWorkouts(rows);
            if (toolId)
                for (const w of rows)
                    rememberTrack(`${toolId}~w_${w.id}`, w.name || "Workout");
            setHistory((r.data.history as HistoryRecord[]) ?? []);
            if (typeof r.data.now === "number")
                setOffset(r.data.now * 1000 - Date.now());
            const t = r.data.tool as {
                options?: ToolOptions;
            } | undefined;
            if (t?.options)
                receiveOptions(t.options, ov);
            setErr(null);
            setWriteFailed(false);
            const monday = thisMonday();
            if (autoChecked.current !== monday && canEdit && t?.options && t.options.autoReset !== false) {
                autoChecked.current = monday;
                if (t.options.weekStart !== monday) {
                    if (t.options.weekStart)
                        setWorkouts((ws) => ws && ws.map((w) => ({ ...w, exercises: w.exercises.map((e) => ({ ...e, ticks: {}, log: {} })) })));
                    void write({ data: { reset: "week", weekStart: monday } }, "Couldn’t start the new week. Reload to try again.")
                        .then((r) => {
                        const next = (r as {
                            data?: {
                                tool?: {
                                    options?: ToolOptions;
                                };
                            };
                        } | null)?.data?.tool?.options;
                        if (next && alive.current)
                            receiveOptions(next, ov);
                    });
                }
            }
        });
        return () => { alive.current = false; ctl.abort(); };
    }, [inRef, reload, receiveOptions, version, canEdit, write, configure, trackId, toolId, loadCard, refresh]);
    const patchExercise = (eid: string, fn: (e: Exercise) => Exercise) => setWorkouts((ws) => ws && ws.map((w) => ({ ...w, exercises: w.exercises.map((e) => (e.id === eid ? fn(e) : e)) })));
    const replaceExercise = (e: Exercise) => patchExercise(e.id, () => e);
    const anyRunning = active && (Object.values(timers).some(t => t.start !== null) || Object.keys(rests).length > 0 || (view.page === "track" && !!workouts?.some(w => w.exercises.some(e => e.log[String(day)]?.start !== undefined && !isDone(e, day)))));
    const restsRef = useRef(rests), prefsRef = useRef(prefs);
    useEffect(() => { restsRef.current = rests; prefsRef.current = prefs; }, [rests, prefs]);
    useEffect(() => {
        if (!anyRunning)
            return;
        return visibleInterval(() => {
            const at = Date.now();
            setNow(at);
            const over = Object.entries(restsRef.current).filter(([, end]) => end <= at);
            if (!over.length)
                return;
            if (over.some(([, end]) => at - end < 2000) && prefsRef.current.restSound)
                tone("rest");
            setRests((r) => {
                const n = { ...r };
                for (const [id] of over)
                    delete n[id];
                return n;
            });
        }, 1000, true);
    }, [anyRunning]);
    const freezeTimer = (k: string, at: number) => setTimers((ts) => { const t = ts[k]; return t && t.start !== null ? { ...ts, [k]: { base: t.base + at - t.start, start: null, manual: false } } : ts; });
    const resumeTimer = (k: string, at: number) => setTimers((ts) => { const t = ts[k]; return t && t.start === null && !t.manual && t.base > 0 ? { ...ts, [k]: { ...t, start: at } } : ts; });
    const saveWorkout = async (d: WorkoutDraft, w: Workout | null): Promise<boolean> => {
        if (!canEdit || logging.current.size)
            return false;
        const exercises = d.exercises.map((x) => ({ ...(x.id ? { id: x.id } : {}), name: x.name, sets: x.sets, reps: x.reps, weight: x.weight, rest: x.rest, timed: x.timed, duration: x.duration,
            setRows: x.setRows ?? null, link: !!x.link }));
        const r = w
            ? await write({ data: { match: w.id, baseDays: w.days, name: d.name, days: d.days, minutes: d.minutes ?? 0, colour: d.colour ?? null, exercises } }, "Couldn’t save that workout.")
            : await write({ do: "add", data: { workout: { name: d.name, days: d.days, minutes: d.minutes, colour: d.colour ?? null, exercises } } }, "Couldn’t add that workout.");
        const saved = r?.data.workout as Workout | undefined;
        if (!saved)
            return false;
        if (toolId)
            rememberTrack(`${toolId}~w_${saved.id}`, saved.name || "Workout");
        setWorkouts((ws) => (ws ?? []).some((x) => x.id === saved.id) ? (ws ?? []).map((x) => (x.id === saved.id ? saved : x)) : [...(ws ?? []), saved]);
        return true;
    };
    const deleteWorkout = async (w: Workout): Promise<boolean> => {
        if (!canEdit || logging.current.size)
            return false;
        const r = await write({ do: "remove", data: { match: w.id } }, "Couldn’t delete that workout.");
        if (!r)
            return false;
        setWorkouts((ws) => ws && ws.filter((x) => x.id !== w.id));
        return true;
    };
    const askDeleteWorkout = async (w: Workout) => {
        const label = w.name.trim() ? `“${w.name}”` : "This workout";
        if (await ask({ title: "Delete this workout?", message: `${label} will be removed from every day it is on. This can't be undone.`, action: "Delete" }))
            void deleteWorkout(w);
    };
    const moveInDay = (w: Workout, d: number, by: -1 | 1) => {
        if (!canEdit || logging.current.size || !workouts)
            return;
        const inDay = workouts.filter((x) => x.days.includes(d));
        const other = inDay[inDay.findIndex((x) => x.id === w.id) + by];
        if (!other)
            return;
        const next = [...workouts], i = next.findIndex((x) => x.id === w.id), j = next.findIndex((x) => x.id === other.id);
        [next[i], next[j]] = [next[j], next[i]];
        setWorkouts(next);
        void write({ data: { order: next.map((x) => x.id) } }, "Couldn’t move that workout.");
    };
    const tick = async (w: Workout, e: Exercise, row?: SetRow): Promise<boolean> => {
        if (!canEdit || writeFailed || logging.current.size > 0 || writing.current > 0)
            return false;
        const all = need(e), n = Math.min(all, e.ticks[String(day)] ?? 0), tickDay = day;
        if (n >= all)
            return false;
        logging.current.add(e.id);
        setPending(p => ({ ...p, [e.id]: true }));
        try {
            const result = await enqueue(async () => {
                if (row && !e.timed) {
                    const rows = rowsOf(e), next = rows.map((r, i) => i === n ? row : r);
                    if (JSON.stringify(next) !== JSON.stringify(rows)) {
                        const saved = await act({ do: "update", tool: "workout", in: inRef, data: { match: e.id, ...settingsFromRows(next) } });
                        if (!saved?.data.exercise)
                            return null;
                    }
                }
                const r = await act({ do: "update", tool: "workout", in: inRef, data: { match: e.id, tick: tickDay } });
                if (!r?.data.exercise)
                    return null;
                return { exercise: r.data.exercise as Exercise, record: r.data.record as HistoryRecord | null | undefined };
            });
            if (!result) {
                setWriteFailed(true);
                setErr(offlineOr("That set was not confirmed. Reload the planner before trying again."));
                return false;
            }
            replaceExercise(result.exercise);
            if (result.record)
                setHistory(h => h.some(r => r.id === result.record!.id) ? h : [...h, result.record!]);
            const at = Date.now(), finished = isDone(result.exercise, tickDay);
            const workoutDone = finished && w.exercises.every(x => x.id === e.id || isDone(x, tickDay));
            tone(workoutDone ? "workout" : finished ? "exercise" : "set");
            if (workoutDone)
                freezeTimer(`${tickDay}:${w.id}`, at);
            const i = w.exercises.findIndex(x => x.id === e.id), straightOn = e.link && i < w.exercises.length - 1;
            setRests(r => {
                const next = { ...r };
                delete next[e.id];
                if (!workoutDone && !straightOn && e.rest > 0 && prefs.autoRest)
                    next[e.id] = at + e.rest * 1000;
                return next;
            });
            setNow(at);
            return true;
        }
        finally {
            logging.current.delete(e.id);
            setPending(p => { const next = { ...p }; delete next[e.id]; return next; });
        }
    };
    const adjustRest = (e: Exercise, seconds: number | null) => {
        if (!canEdit)
            return;
        const at = Date.now();
        setRests(r => {
            const next = { ...r };
            if (seconds === null)
                delete next[e.id];
            else {
                const end = Math.max(at, r[e.id] ?? at) + seconds * 1000;
                if (end <= at)
                    delete next[e.id];
                else
                    next[e.id] = Math.min(at + 900000, end);
            }
            return next;
        });
        setNow(at);
    };
    const stopwatch = (e: Exercise) => {
        if (!canEdit || logging.current.size > 0)
            return;
        const d = String(day);
        if (e.log[d]?.start !== undefined)
            return;
        patchExercise(e.id, (x) => ({ ...x, log: { ...x.log, [d]: { start: (Date.now() + offset) / 1000, sets: [] } } }));
        setNow(Date.now());
        void write({ data: { match: e.id, start: day } }, "Couldn’t start the timer.").then((r) => {
            const s = r?.data.exercise as Exercise | undefined;
            if (s)
                replaceExercise(s);
        });
    };
    const editExercise = async (eid: string, patch: Partial<Exercise>): Promise<boolean> => {
        if (!canEdit || logging.current.size > 0)
            return false;
        const r = await write({ data: { match: eid, ...patch } }, "Couldn’t save that exercise.");
        const saved = r?.data.exercise as Exercise | undefined;
        if (!saved)
            return false;
        replaceExercise(saved);
        return true;
    };
    const resetExercise = async (e: Exercise) => {
        if (!canEdit || logging.current.size || !(await ask({ title: "Reset this exercise?", message: `Clears every set and its timer for ${DAY_NAME[day]}. The latest matching history record from today is removed.`, action: "Reset" })))
            return;
        const d = String(day);
        const owner = workouts?.find((w) => w.exercises.some((x) => x.id === e.id));
        if (owner)
            resumeTimer(`${day}:${owner.id}`, Date.now());
        patchExercise(e.id, (x) => { const ticks = { ...x.ticks }, log = { ...x.log }; delete ticks[d]; delete log[d]; return { ...x, ticks, log }; });
        setRests((r) => { const m = { ...r }; delete m[e.id]; return m; });
        const since = localMidnight();
        setHistory((h) => {
            const i = [...h].reverse().findIndex((r) => r.exerciseId === e.id && r.at >= since);
            if (i < 0)
                return h;
            const k = h.length - 1 - i;
            return [...h.slice(0, k), ...h.slice(k + 1)];
        });
        void write({ data: { reset: day, match: e.id, since } }, "Couldn’t reset that exercise.");
    };
    const deleteExercise = async (w: Workout, e: Exercise) => {
        if (!canEdit || logging.current.size)
            return;
        if (!(await ask({ title: "Delete this exercise?", message: `“${e.name}” will be removed from “${w.name}” — it disappears from every day this workout is scheduled. This can't be undone.`, action: "Delete" })))
            return;
        setWorkouts((ws) => ws && ws.map((x) => (x.id === w.id ? { ...x, exercises: x.exercises.filter((y) => y.id !== e.id) } : x)));
        setRests((r) => { const m = { ...r }; delete m[e.id]; return m; });
        const remaining = w.exercises.filter(y => y.id !== e.id);
        if (remaining.length && remaining.every(y => isDone(y, day)))
            freezeTimer(`${day}:${w.id}`, Date.now());
        else
            resumeTimer(`${day}:${w.id}`, Date.now());
        void write({ do: "remove", data: { match: e.id } }, "Couldn’t delete that exercise.");
    };
    const resetDay = async () => {
        if (!canEdit || logging.current.size)
            return;
        const today = day === todayDay();
        const only = view.page === "track" ? workouts?.find((w) => w.id === view.id) : undefined;
        const whose = only ? `of “${only.name}” ` : "";
        if (!(await ask({ title: "Reset progress?", message: `Unchecks every set ${whose}for ${today ? "today" : DAY_NAME[day]} so you can start over. Your analytics history is kept.`, action: "Reset" })))
            return;
        const d = String(day);
        setWorkouts((ws) => ws && ws.map((w) => (only && w.id !== only.id ? w : { ...w, exercises: w.exercises.map((e) => { const ticks = { ...e.ticks }, log = { ...e.log }; delete ticks[d]; delete log[d]; return { ...e, ticks, log }; }) })));
        setRests((r) => (only ? Object.fromEntries(Object.entries(r).filter(([id]) => !only.exercises.some((e) => e.id === id))) : {}));
        setTimers((ts) => Object.fromEntries(Object.entries(ts).filter(([k]) => !(only ? k === `${day}:${only.id}` : k.startsWith(`${day}:`)))));
        void write({ data: { reset: day, ...(only ? { match: only.id } : {}) } }, "Couldn’t reset the day.");
    };
    const lastOf = (_w: Workout, e: Exercise): HistoryRecord | null => {
        const since = localMidnight(), name = e.name.trim().toLowerCase();
        for (let i = history.length - 1; i >= 0; i--) {
            const r = history[i];
            if (r.exerciseId !== e.id && r.exercise.trim().toLowerCase() !== name)
                continue;
            if (r.day === day && r.at >= since)
                continue;
            return r;
        }
        return null;
    };
    const openTrack = (w: Workout, d: number) => { setNow(Date.now()); setDay(d); setView({ page: "track", id: w.id }); };
    const resetWeek = async () => {
        if (!canEdit || logging.current.size)
            return;
        if (!(await ask({ title: "Reset this week's progress?", message: "Clears every day's ticks and timers. Workout history and analytics are kept.", action: "Reset" })))
            return;
        setWorkouts((ws) => ws && ws.map((w) => ({ ...w, exercises: w.exercises.map((e) => ({ ...e, ticks: {}, log: {} })) })));
        setRests({});
        setTimers({});
        void write({ data: { reset: "week" } }, "Couldn’t reset the week.");
    };
    const setDaysOf = async (w: Workout, days: number[], offerUndo = true): Promise<boolean> => {
        if (!canEdit || logging.current.size || dayWrites.current.has(w.id))
            return false;
        dayWrites.current.add(w.id);
        try {
            const next = [...new Set(days)].sort((a, b) => a - b);
            const r = await write({ data: { match: w.id, baseDays: w.days, days: next } }, "Couldn’t change that workout's days. Reload before trying again.");
            const saved = r?.data.workout as Workout | undefined;
            if (!saved)
                return false;
            setWorkouts(ws => ws && ws.map(x => x.id === saved.id ? saved : x));
            if (offerUndo)
                setUndoDays({ workout: saved, days: w.days });
            return true;
        }
        finally {
            dayWrites.current.delete(w.id);
        }
    };
    const toggleDayOf = (w: Workout, d: number) => setDaysOf(w, w.days.includes(d) ? w.days.filter((x) => x !== d) : [...w.days, d]);
    const dropOnDay = async (w: Workout, from: number | null, to: number, anchor?: string, below = false) => {
        if (!canEdit || !workouts || logging.current.size || writing.current)
            return;
        const original = workouts.map(row => row.id), next = original.filter(id => id !== w.id);
        const index = anchor ? next.indexOf(anchor) : -1;
        if (anchor && index < 0)
            return;
        next.splice(index < 0 ? next.length : index + Number(below), 0, w.id);
        const days = [...w.days.filter(day => day !== from), to].filter((day, index, all) => all.indexOf(day) === index).sort((a, b) => a - b);
        if (from !== to && !await setDaysOf(w, days, false))
            return;
        setUndoDays({ workout: { ...w, days }, days: w.days, order: original });
        if (next.some((id, index) => id !== original[index])) {
            const result = await write({ data: { order: next } }, 'Couldn’t save that workout’s position.');
            if (!result) {
                refresh();
                return;
            }
            setWorkouts(rows => rows && [...next.map(id => rows.find(row => row.id === id)).filter((row): row is Workout => !!row), ...rows.filter(row => !next.includes(row.id))]);
        }
    };
    const onTimer = (w: Workout) => {
        if (!canEdit)
            return;
        const k = `${day}:${w.id}`, at = Date.now();
        setTimers((ts) => {
            const t = ts[k];
            if (!t)
                return { ...ts, [k]: { base: 0, start: at, manual: false } };
            if (t.start !== null)
                return { ...ts, [k]: { base: t.base + at - t.start, start: null, manual: true } };
            return { ...ts, [k]: { ...t, start: at, manual: false } };
        });
        setNow(at);
    };
    const list = workouts ?? [];
    const edited = exEdit ? list.find((w) => w.id === exEdit.wid)?.exercises.find((e) => e.id === exEdit.eid) : undefined;
    const settings = (<div className="wkw-settings">
      <label className="wkw-setrow">
        <span>Weights in<small>Changes target labels; existing targets are not converted. History is converted for display.</small></span>
        <span className="ws-select"><select value={unit} disabled={!canEdit} onChange={(e) => void configure({ unit: e.target.value }, canEdit, () => { })}>
          <option value="kg">kg</option><option value="lb">lb</option>
        </select><WIcon d={CHROME.chevron}/></span>
      </label>
      <label className="wkw-setrow">
        <span>Auto-reset each week<small>{opts.autoReset !== false ? "Progress clears when a new week starts." : "Progress stays until you reset it."}</small></span>
        <span className="pl-switch"><input type="checkbox" role="switch" checked={opts.autoReset !== false} disabled={!canEdit} onChange={(e) => void configure({ autoReset: e.target.checked, weekStart: thisMonday() }, canEdit, () => { })}/><i /></span>
      </label>
      {canEdit && <button type="button" className="wkw-danger" data-act="reset-week" onClick={() => void resetWeek()}>Reset This Week&apos;s Progress</button>}
      <ToolSaveStatus status={status}/>
    </div>);
    const trackW = view.page === "track" ? list.find((w) => w.id === view.id) ?? null : null;
    const statsW = (view.page === "stats" || view.page === "history") && view.id ? list.find((w) => w.id === view.id) ?? null : null;
    const page = view.page === "track" && !trackW && workouts !== null ? "week" : view.page;
    const week: Back = { page: "week" };
    const here: Back = page === "track" && trackW ? { page: "track", id: trackW.id } : week;
    const tool = (act: string, label: string, d: string, run: () => void, on?: boolean, title = label) => (<button type="button" className="tf-tool" data-act={act} {...(on === undefined ? {} : { "data-view-control": "", "aria-pressed": on })} aria-label={label} title={title} onClick={run}><WIcon d={d}/></button>);
    const togglePage = (to: "history" | "stats") => {
        if (view.page === to)
            setView(view.from);
        else
            setView({ page: to, id: view.page === "stats" || view.page === "history" ? view.id : page === "track" && trackW ? trackW.id : null, from: view.page === "stats" || view.page === "history" ? view.from : here });
    };
    const pageTool = (to: "history" | "stats", label: string, d: string) => tool(to, label, d, () => togglePage(to), page === to, page === to ? `Close ${label.toLowerCase()}` : label);
    const newWorkout = page === "week" && canEdit && tool("new-workout", "New workout", CHROME.plus, () => setEditor({ workout: null, startDay: null }));
    const aside = <>
    {newWorkout}
    {pageTool("history", "History", CHROME.history)}
    {pageTool("stats", "Stats", CHROME.stats)}
  </>;
    return (<ToolFrame kind="workout" toolId={toolId} settings={settings} aside={aside} mobilePrimary={newWorkout} mobileItems={(["history", "stats"] as const).map(id => ({ label: id === "history" ? "History" : "Stats", icon: CHROME[id], checked: page === id, onSelect: () => togglePage(id) }))} title={page === "track" ? trackW?.name || "Workout" : (page === "stats" || page === "history") && statsW ? statsW.name : undefined} onBack={page === "week" ? undefined : () => setView(view.page === "stats" || view.page === "history" ? view.from : week)} onHome={page === "week" ? undefined : () => setView(week)}>
      <div ref={root} className="wkw stu" data-bar-root="" data-mode={trackId ? "track" : "library"} data-page={page} data-workout={page === "track" ? trackW?.id : undefined}>
        {writeFailed && <Notice tone="error">Some changes were not confirmed. <button type="button" className="stu-link" onClick={refresh}>Reload planner</button></Notice>}
        {undoDays && <Notice onDismiss={() => setUndoDays(null)}>Days changed. <button type="button" className="stu-link" onClick={async () => {
                const undo = undoDays;
                setUndoDays(null);
                if (!await setDaysOf(undo.workout, undo.days, false))
                    return;
                if (undo.order && await write({ data: { order: undo.order } }, 'Couldn’t restore the workout order.')) {
                    const order = undo.order;
                    setWorkouts(rows => rows && [...order.map(id => rows.find(row => row.id === id)).filter((row): row is Workout => !!row), ...rows.filter(row => !order.includes(row.id))]);
                }
            }}>Undo</button></Notice>}
        <div className="wkw-scroll" data-track={workouts !== null && page === "track" && !!trackW || undefined} data-bar-scroll={isPublicView() ? undefined : "full"}>
          {workouts === null ? (loadFailed ? <div className="wkw-wait" role="status"><button type="button" className="wkw-softbtn" onClick={refresh}>Retry loading workouts</button></div> : <PanelLoader name="workouts"/>) : (view.page === "stats" || view.page === "history") ? (<div className="wkw-tk">
              {(() => {
                const pr = { records: view.id ? history.filter((r) => r.workoutId === view.id) : history, workouts: list, unit, range, onRange: setRange };
                return view.page === "stats" ? <StatsPage {...pr}/> : <HistoryPage {...pr}/>;
            })()}
            </div>) : page === "track" && trackW ? (<TrackTab day={day} setDay={setDay} workouts={[trackW]} single unit={unit} canEdit={canEdit} blocked={writeFailed} now={now} offset={offset} rests={rests} timers={timers} pending={{ ...pending, queue: writeCount > 0 }} history={history} onRest={adjustRest} onTick={tick} onStopwatch={stopwatch} onEditWorkout={(w) => {
                if (!writing.current)
                    setEditor({ workout: w, startDay: null });
            }} onEditExercise={(w, e) => {
                if (!writing.current)
                    setExEdit({ wid: w.id, eid: e.id });
            }} onResetExercise={(e) => void resetExercise(e)} onDeleteExercise={(w, e) => void deleteExercise(w, e)} onTimer={onTimer} onResetDay={() => void resetDay()} onAssign={() => toggleDayOf(trackW, day)} onNewForDay={() => setEditor({ workout: null, startDay: day })} last={lastOf}/>) : (<WeekBoard workouts={list} canEdit={canEdit} onNew={() => setEditor({ workout: null, startDay: null })} onEdit={(w) => canEdit && setEditor({ workout: w, startDay: null })} onStart={openTrack} onAdd={setAddDay} onRemoveFromDay={(w, d) => setDaysOf(w, w.days.filter((x) => x !== d))} onChangeDays={setDaysFor} onMove={moveInDay} onDuplicate={(w) => setEditor({ workout: null, startDay: null, from: w })} onDelete={(w) => void askDeleteWorkout(w)} onMoveDay={(w, from, to, anchor, below) => { void dropOnDay(w, from, to, anchor, below); }}/>)}
        </div>
        {workouts !== null && page === "track" && trackW && <TrackWeek fixed day={day} setDay={setDay} workouts={[trackW]}/>}
        {editor && <Editor workout={editor.workout} from={editor.from} startDay={editor.startDay} unit={unit} all={list} defaultRest={prefs.rest} onSave={(d) => saveWorkout(d, editor.workout)} onDelete={editor.workout ? () => deleteWorkout(editor.workout!) : undefined} onClose={() => setEditor(null)}/>}
        {edited && exEdit && <ExerciseSheet name={edited.name} unit={unit} value={edited} onClose={() => setExEdit(null)} onChange={(patch) => editExercise(edited.id, patch)}/>}
        {addDay !== null && <AddToDaySheet day={addDay} workouts={list} busy={writeCount > 0} onToggle={(w) => toggleDayOf(w, addDay)} onClose={() => setAddDay(null)} onNew={() => { setAddDay(null); setEditor({ workout: null, startDay: addDay }); }}/>}
        {daysFor && <DaysSheet workout={daysFor} all={list} onSave={(d) => setDaysOf(daysFor, d)} onClose={() => setDaysFor(null)}/>}
        {confirmNode}
      </div>
    </ToolFrame>);
}

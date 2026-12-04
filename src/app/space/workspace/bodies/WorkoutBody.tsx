"use client";
import { inputSent, inputRefused, useUniversalReceiver } from "../universal-input.tsx";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDragIntent } from "../useDragIntent.ts";
import { isPublicView } from "../public/public-mode.ts";
import { useWidget } from "../widget-context.tsx";
import { visibleInterval } from "../visible-work.ts";
import { ToolComposer as KeyboardAwareComposer } from "./ToolComposer.tsx";
import { isOffline, loadTrouble, offlineOr, useMessageCard, useTrouble } from "../tool-alert.tsx";
import PanelLoader from "../PanelLoader.tsx";
import { WIcon } from "../WIcon.tsx";
import { CHROME, MENU_ICON } from "../icons.ts";
import { MenuIcon } from "../MenuIcon.tsx";
import { toolOf } from "../modules.ts";
import { BAR, REST_DEFAULT, fmtSeconds, instanceOf, legacyRef, mainSection, platesFor, type ToolOptions, type WorkoutUnit } from "../tools.ts";
import { listKey, notifyList, subscribeList } from "../list-sync.ts";
import { listDragScroll } from "../list-reorder.ts";
import { createDragCursor, createDragGhost, dragInsertionIndex } from "../drag-preview.ts";
import { act, dragAct, tz, type Reply } from "./tools-api.ts";
import "./workout.css";
import "./workout-v2.css";
import { ToolFrame } from "./ToolFrame.tsx";
import { csvText, csvTime, downloadText, matchesQuery } from "../tool-experience.ts";
import { ToolSaveStatus, useToolOptions } from "./useToolOptions.tsx";
import { EditorNotice } from "./EditorNotice.tsx";
import { subscribeTools } from "../tools-store.ts";
import { barWeight, playChime, useToolPrefs } from "../tool-prefs.ts";
import { listDropAt, positionTreeCopy, readDropHint, readPanelAt, showTreeDropError, showTreeDropMessage, useTreeDrag } from "./useTreeDrag.ts";
import { isOverSpaceCarryChrome, registerSpaceDrag } from "../space-drag-hover.ts";
import { useTouchDragSurfaces } from "../useTouchDragSurfaces.ts";
import type { TreeDrop } from "../tree-drag.ts";
import { currentNamespace } from "../persist.ts";
import { scopeLocalDraftKey, useLocalDraft, writeLocalDraft } from "../draft-store.ts";
import BusyLabel from "../BusyLabel.tsx";
import { boundPanelPopover } from "../panel-popover.ts";
import { ButtonRow } from "./studio/Studio.tsx";
type Set = {
    id: string;
    reps: number | null;
    weight: number | null;
    tag: string;
    done: boolean;
};
const NEXT_TAG: Record<string, string> = { normal: "warmup", warmup: "failure", failure: "normal" };
const TAG_MARK: Record<string, string> = { warmup: "W", failure: "F", normal: "" };
type Exercise = {
    id: string;
    text: string;
    section: string;
    rest: number;
    sets: Set[];
};
type Plan = {
    section: string;
    exercises: Exercise[];
}[];
type Session = {
    id: string;
    at: number;
    value: number | null;
    sets?: number;
    reps?: number;
    vol?: number;
    day?: string;
};
type Past = {
    at: number;
    w: number;
    s: number;
    r: number;
    v: number;
};
const ICON_PLUS = "M12 5v14M5 12h14";
const ICON_TICK = "M4 12l5 5L20 6";
export function workoutMoveSteps(from: number, to: number, length: number): ("up" | "down")[] {
    if (![from, to, length].every(Number.isInteger) || length < 1 || from < 0 || from >= length)
        return [];
    const target = Math.max(0, Math.min(length - 1, to));
    const step = target > from ? "down" : "up";
    return Array.from({ length: Math.abs(target - from) }, () => step);
}
export function workoutReordered(ids: readonly string[], from: number, to: number): string[] {
    const next = [...ids];
    if (!Number.isInteger(from) || from < 0 || from >= next.length)
        return next;
    const [moved] = next.splice(from, 1);
    next.splice(Math.max(0, Math.min(next.length, to)), 0, moved);
    return next;
}
export function workoutDropIndex(rows: readonly {
    top: number;
    bottom: number;
}[], from: number, y: number): number {
    if (!Number.isFinite(y) || !Number.isInteger(from) || from < 0 || from >= rows.length)
        return -1;
    let slot = 0;
    for (let index = 0; index < rows.length; index++) {
        const row = rows[index];
        if (index === from || !Number.isFinite(row.top) || !Number.isFinite(row.bottom))
            continue;
        if (y > (row.top + row.bottom) / 2)
            slot++;
    }
    return slot;
}
export default function WorkoutBody({ wkey }: {
    wkey: string;
}) {
    const [composing, setComposing] = useState(false);
    const widget = useWidget();
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const canEdit = widget?.canEdit ?? true;
    const [loadedIdentity, setLoadedIdentity] = useState<{
        wkey: string;
        id: string;
    } | null>(null);
    const toolId = instanceOf(wkey) ?? (loadedIdentity?.wkey === wkey ? loadedIdentity.id : null);
    const prefs = useToolPrefs().workout;
    const prefsRef = useRef(prefs);
    useEffect(() => { prefsRef.current = prefs; }, [prefs]);
    const [toolName, setToolName] = useState("Workout");
    useEffect(() => subscribeTools((st) => {
        const t = st.tools.find((x) => x.id === toolId);
        if (t)
            setToolName(t.name);
    }), [toolId]);
    const inRef = toolOf(wkey) ?? legacyRef("workout");
    const draftPrefix = scopeLocalDraftKey(`${currentNamespace()}workout_draft_${JSON.stringify([widget?.id ?? null, inRef])}`);
    const options = useToolOptions("workout", inRef, { unit: "kg", rest: REST_DEFAULT, sections: ["Main"] });
    const { opts, receiveOptions, version: optionsVersion, pending: optionsPending } = options;
    const [plan, setPlan] = useState<Plan>([]);
    const [run, setRun] = useState<{
        id?: string;
        at: number;
    } | null>(null);
    const runRef = useRef<{
        id?: string;
        at: number;
    } | null>(null);
    useEffect(() => { runRef.current = run; }, [run]);
    const [sessions, setSessions] = useState<Session[]>([]);
    const [doneNow, setDoneNow] = useState({ count: 0, reps: 0, vol: 0 });
    const [totalSets, setTotalSets] = useState(0);
    const [history, setHistory] = useState<Record<string, Past[]>>({});
    const [plates, setPlates] = useState<string | null>(null);
    const [editing, setEditing] = useState<string | null>(null);
    const [tab, setTab] = useState<"plan" | "history">("plan");
    const addDraft = useLocalDraft(`${draftPrefix}:add`, "", value => typeof value === "string" ? value : null);
    const draft = addDraft.value, setDraft = addDraft.change;
    const [section, setSection] = useState<string | null>(null);
    const [err, setErr] = useState<string | null>(null);
    useMessageCard(err, () => setErr(null));
    const loadCard = useTrouble("load"), everLoaded = useRef(false);
    const [loaded, setLoaded] = useState(false);
    const [sending, setSending] = useState(false);
    const [reordering, setReordering] = useState(false);
    const busy = sending || reordering;
    const query = "";
    const [removing, setRemoving] = useState<string | null>(null);
    const [confirmFinish, setConfirmFinish] = useState(false);
    const [moveNotice, setMoveNotice] = useState<{
        text: string;
        error: boolean;
    } | null>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
    const [rest, setRest] = useState<{
        until: number;
        of: number;
    } | null>(null);
    const alive = useRef(true);
    const unit = opts.unit === "lb" ? "lb" : "kg";
    const sections = useMemo(() => (opts.sections?.length ? opts.sections : ["Main"]), [opts.sections]);
    const byDay = (opts.modules ?? []).includes("days") && sections.length > 1;
    const [pickedDay, setPickedDay] = useState<string | null>(null);
    const [reload, setReload] = useState(0);
    const syncKey = useMemo(() => listKey("workout", inRef), [inRef]);
    const origin = useRef<string | null>(null);
    const writing = useRef(false);
    const writeVersion = useRef(0);
    const holding = useRef(false);
    const incomingHolds = useRef(0);
    const refresh = useCallback(() => {
        if (!writing.current && !holding.current && !incomingHolds.current)
            setReload((n) => n + 1);
    }, []);
    useEffect(() => {
        const sub = subscribeList(syncKey, refresh, widget?.id);
        origin.current = sub.origin;
        return () => { origin.current = null; sub.off(); };
    }, [syncKey, refresh, widget?.id]);
    useEffect(() => {
        alive.current = true;
        const ctl = new AbortController();
        const version = writeVersion.current;
        const settingsVersion = optionsVersion.current;
        const read = async () => {
            for (let attempt = 0; attempt < 3; attempt++) {
                if (attempt && isOffline())
                    return null;
                if (attempt)
                    await new Promise((done) => setTimeout(done, 1500 * attempt));
                if (ctl.signal.aborted)
                    return null;
                const r = await act({ do: "read", tool: "workout", in: inRef, data: { tz: tz() } }, ctl.signal);
                if (r)
                    return r;
            }
            return null;
        };
        void read().then((r) => {
            if (!alive.current || ctl.signal.aborted || version !== writeVersion.current || writing.current || incomingHolds.current)
                return;
            if (r) {
                const t = r.data.tool as {
                    id?: string;
                    options?: ToolOptions;
                } | undefined;
                if (t?.id)
                    setLoadedIdentity({ wkey, id: t.id });
                if (t?.options)
                    receiveOptions(t.options, settingsVersion);
                setPlan((r.data.plan as Plan) ?? []);
                setRun((r.data.run as {
                    id?: string;
                    at: number;
                } | null) ?? null);
                setSessions((r.data.sessions as Session[]) ?? []);
                setDoneNow((r.data.done as typeof doneNow) ?? { count: 0, reps: 0, vol: 0 });
                setTotalSets(Number(r.data.totalSets) || 0);
                setHistory((r.data.history as Record<string, Past[]>) ?? {});
                setNow(Math.floor(Date.now() / 1000));
                setLoaded(true);
                everLoaded.current = true;
                loadCard(null);
            }
            else if (!everLoaded.current)
                loadCard({ text: loadTrouble("workout"), retry: refresh });
        });
        return () => { alive.current = false; ctl.abort(); };
    }, [inRef, reload, receiveOptions, optionsVersion, loadCard, refresh]);
    const clockVisible = widget?.visible ?? widget?.active ?? true;
    useEffect(() => {
        if (!clockVisible || !run && !rest)
            return;
        return visibleInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000, true);
    }, [run, rest, clockVisible]);
    useEffect(() => {
        if (!rest)
            return;
        const id = window.setTimeout(() => {
            setRest(null);
            if (prefsRef.current.restSound)
                playChime();
        }, Math.max(0, rest.until * 1000 - Date.now()));
        return () => window.clearTimeout(id);
    }, [rest]);
    const queue = useRef<Promise<unknown>>(Promise.resolve());
    const send = useCallback((body: Record<string, unknown>, what: string): Promise<Reply | null> => {
        if (!canEdit || optionsPending.current)
            return Promise.resolve(null);
        const run = async () => {
            writeVersion.current += 1;
            writing.current = true;
            setSending(true);
            let refusal = "";
            const r = await act({ tool: "workout", in: inRef, ...body }, undefined, message => { refusal = message; });
            writing.current = false;
            setSending(false);
            if (!alive.current)
                return null;
            if (r) {
                if (body.do === "start") {
                    runRef.current = (r.data.run as {
                        id?: string;
                        at: number;
                    }) ?? null;
                    setRun(runRef.current);
                    setNow(Math.floor(Date.now() / 1000));
                    setPlan(p => p.map(g => ({ ...g, exercises: g.exercises.map(e => ({ ...e, sets: e.sets.map(s => ({ ...s, done: false })) })) })));
                    setDoneNow({ count: 0, reps: 0, vol: 0 });
                }
                if (body.do === "stop") {
                    runRef.current = null;
                    setRun(null);
                    setRest(null);
                    setConfirmFinish(false);
                }
                notifyList(syncKey, origin.current);
                refresh();
                setErr(null);
            }
            else
                setErr(refusal || offlineOr(`Couldn’t ${what}. Check your connection and try again.`));
            return r;
        };
        const next = queue.current.then(run, run);
        queue.current = next.catch(() => null);
        return next;
    }, [canEdit, inRef, syncKey, refresh, optionsPending]);
    const norm = (s2: string) => s2.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const pastOf = (ex: Exercise): Past[] => history[norm(ex.text)] ?? [];
    const everBest = (ex: Exercise) => Math.max(0, ...pastOf(ex).map((p) => p.w));
    const retag = useCallback(async (ex: Exercise, st: Set) => {
        if (!canEdit)
            return;
        const next = NEXT_TAG[st.tag] ?? "normal";
        setPlan((p) => p.map((g) => ({ ...g, exercises: g.exercises.map((e) => e.id !== ex.id ? e
                : { ...e, sets: e.sets.map((s2) => s2.id === st.id ? { ...s2, tag: next } : s2) }) })));
        const saved = await send({ do: "update", data: { under: ex.id, match: st.id, tag: next } }, "change that");
        if (!saved)
            setPlan((p) => p.map((g) => ({ ...g, exercises: g.exercises.map((e) => e.id !== ex.id ? e : { ...e, sets: e.sets.map((s) => s.id === st.id ? { ...s, tag: st.tag } : s) }) })));
    }, [canEdit, send]);
    const tick = useCallback(async (ex: Exercise, st: Set) => {
        if (!canEdit)
            return;
        setPlan((p) => p.map((g) => ({ ...g, exercises: g.exercises.map((e) => e.id !== ex.id ? e
                : { ...e, sets: e.sets.map((s) => s.id === st.id ? { ...s, done: !st.done } : s) }) })));
        if (!st.done && ex.rest > 0 && prefsRef.current.autoRest)
            setRest({ until: Math.floor(Date.now() / 1000) + ex.rest, of: ex.rest });
        const saved = await send({ do: "done", data: { under: ex.id, match: st.id, done: !st.done } }, "tick that");
        if (!saved) {
            setRest(null);
            setPlan((p) => p.map((g) => ({ ...g, exercises: g.exercises.map((e) => e.id !== ex.id ? e : { ...e, sets: e.sets.map((s) => s.id === st.id ? { ...s, done: st.done } : s) }) })));
        }
    }, [canEdit, send]);
    const addExercise = async () => {
        if (!canEdit)
            return inputRefused("This app is read-only.");
        const text = draft.replace(/\s+/g, " ").trim();
        if (!text)
            return inputRefused("Enter an exercise name.");
        const saved = await send({ do: "add", data: { under: section ?? shownDay ?? mainSection(sections), items: [{ text, sets: 3 }] } }, "add that");
        if (saved) {
            addDraft.clear(draft);
            addDraft.display(current => current === draft ? "" : current);
        }
        return saved ? inputSent() : inputRefused("Could not add that exercise. Your draft is kept in this app.");
    };
    useUniversalReceiver({ text: setDraft, send: addExercise });
    const moveToDay = async (ex: Exercise, day: string) => {
        setPlan((p) => p.map((g) => g.section === ex.section ? { ...g, exercises: g.exercises.filter((e) => e.id !== ex.id) }
            : g.section === day ? { ...g, exercises: [...g.exercises, { ...ex, section: day }] } : g));
        const r = await send({ do: "update", data: { match: ex.id, section: day, base: { text: ex.text, section: ex.section, rest: ex.rest } } }, `move ${ex.text} to ${day}`);
        setMoveNotice(r ? { text: `Moved ${ex.text} to ${day}.`, error: false } : { text: `Couldn’t move ${ex.text}. It may have changed elsewhere — refresh and try again.`, error: true });
        if (!r)
            refresh();
    };
    type Say = (notice: {
        text: string;
        error: boolean;
    }) => void;
    const copyToWorkout = async (ex: Exercise, target: {
        id: string;
        name: string;
        day: string;
    }, say: Say = setMoveNotice) => {
        const r = await dragAct({ do: "add", tool: "workout", in: target.id, data: { under: target.day || undefined, items: [{ text: ex.text, rest: ex.rest, section: target.day || undefined,
                        children: ex.sets.map((st) => ({ reps: st.reps ?? undefined, value: st.weight ?? undefined, tag: st.tag })) }] } });
        if (r)
            notifyList(listKey("workout", target.id));
        say(r ? { text: `Copied ${ex.text} to ${target.name}${target.day ? ` · ${target.day}` : ""}.`, error: false } : { text: `Couldn’t copy ${ex.text} to ${target.name}. Try again.`, error: true });
    };
    const copyToList = async (ex: Exercise, target: {
        id: string;
        name: string;
        kind: string;
        placement: Record<string, unknown>;
        target: TreeDrop;
        copyAt?: number | null;
        valid: () => boolean;
    }, say: Say = setMoveNotice) => {
        if (!target.valid())
            return;
        const working = ex.sets.filter((st) => st.tag !== "warmup"), reps = working[0]?.reps;
        const text = `${ex.text}${working.length ? ` · ${working.length} × ${reps ?? "?"}` : ""}`;
        const p = target.placement as {
            day?: string;
            slot?: string;
            section?: string;
            at?: number | null;
        };
        const r = await dragAct({ do: "add", tool: target.kind, in: target.id, data: { items: [{ text, day: p.day, slot: p.slot, section: p.section, at: target.copyAt !== undefined ? target.copyAt : p.at }], tz: tz() } });
        const placed = r ? await positionTreeCopy(target, target.target, r.data) : false;
        if (r)
            notifyList(listKey(target.kind as "todo", target.id));
        say(r ? { text: placed ? `Copied ${ex.text} to ${target.name}.` : `Copied ${ex.text} to ${target.name}, but its position could not be saved.`, error: !placed } : { text: `Couldn’t copy ${ex.text} to ${target.name}. Try again.`, error: true });
    };
    const leave = useRef({ moveToDay, copyToWorkout, copyToList });
    useLayoutEffect(() => { leave.current = { moveToDay, copyToWorkout, copyToList }; });
    const moveExerciseTo = async (exercise: Exercise, toIndex: number) => {
        if (!canEdit || writing.current || holding.current || optionsPending.current || query.trim())
            return;
        const group = plan.find(block => block.section === exercise.section);
        if (!group)
            return;
        const before = group.exercises.map(row => row.id), from = before.indexOf(exercise.id);
        const to = Math.max(0, Math.min(before.length - 1, toIndex));
        const steps = workoutMoveSteps(from, to, before.length);
        if (!steps.length)
            return;
        const wanted = workoutReordered(before, from, to);
        const reorder = (blocks: Plan, ids: string[]) => blocks.map(block => {
            if (block.section !== exercise.section)
                return block;
            const byId = new Map(block.exercises.map(row => [row.id, row]));
            if (byId.size !== ids.length || ids.some(id => !byId.has(id)))
                return block;
            return { ...block, exercises: ids.map(id => byId.get(id)!) };
        });
        const focusBefore = document.activeElement;
        holding.current = true;
        setReordering(true);
        setPlan(current => reorder(current, wanted));
        setMoveNotice({ text: "Saving exercise order…", error: false });
        let order = before, done = 0;
        for (const step of steps) {
            const saved = await send({ do: "update", data: { match: exercise.id, move: step, section: exercise.section, order } }, "save the exercise order");
            if (!alive.current) {
                holding.current = false;
                return;
            }
            if (!saved)
                break;
            done++;
            const receipt = saved.data.order, at = order.indexOf(exercise.id);
            order = Array.isArray(receipt) && receipt.length === order.length && receipt.every(value => typeof value === "string")
                ? receipt as string[] : workoutReordered(order, at, at + (step === "down" ? 1 : -1));
        }
        holding.current = false;
        setReordering(false);
        if (done === steps.length) {
            setMoveNotice({ text: steps.length === 1 ? `Moved ${exercise.text} ${steps[0]} in ${exercise.section}.`
                    : `Moved ${exercise.text} to position ${to + 1} of ${before.length} in ${exercise.section}.`, error: false });
        }
        else {
            if (!done)
                setPlan(current => current.map(block => block.section !== exercise.section || JSON.stringify(block.exercises.map(row => row.id)) !== JSON.stringify(wanted)
                    ? block : reorder([block], before)[0]));
            setErr(null);
            setMoveNotice({ text: done
                    ? `${exercise.text} moved ${done} of ${steps.length} ${steps.length === 1 ? "place" : "places"}. The order below is the one that saved.`
                    : "This move could not be confirmed. Check the latest order before trying again.", error: true });
        }
        refresh();
        if (document.activeElement === focusBefore || document.activeElement === document.body) {
            requestAnimationFrame(() => {
                const target = Array.from(bodyRef.current?.querySelectorAll<HTMLDivElement>("[data-exercise-id]") ?? [])
                    .find(element => element.dataset.exerciseId === exercise.id);
                const held = focusBefore instanceof HTMLElement && target?.contains(focusBefore) ? focusBefore : null;
                held?.focus({ preventScroll: true });
                if (document.activeElement !== held)
                    target?.focus({ preventScroll: true });
                target?.scrollIntoView({ block: "nearest", behavior: "instant" });
            });
        }
    };
    const moveExercise = (exercise: Exercise, direction: "up" | "down") => {
        const group = plan.find(block => block.section === exercise.section);
        const from = group ? group.exercises.findIndex(row => row.id === exercise.id) : -1;
        const to = from + (direction === "up" ? -1 : 1);
        if (from < 0 || to < 0 || to >= (group?.exercises.length ?? 0))
            return;
        return moveExerciseTo(exercise, to);
    };
    const dragSession = useRef<{
        cancel: () => void;
        keepOnUnmount: () => boolean;
    } | null>(null);
    const dragIntent = useDragIntent();
    useTouchDragSurfaces(bodyRef, canEdit && !run, '[data-exercise-id]');
    const [dragId, setDragId] = useState<string | null>(null);
    const [dropAt, setDropAt] = useState<{
        id: string;
        below: boolean;
    } | null>(null);
    const commit = useRef(moveExerciseTo);
    useLayoutEffect(() => { commit.current = moveExerciseTo; });
    useEffect(() => () => {
        const drag = dragSession.current;
        if (drag && !drag.keepOnUnmount())
            drag.cancel();
    }, []);
    useEffect(() => { dragIntent.cancel(); dragSession.current?.cancel(); }, [canEdit, query, dragIntent.cancel]);
    const startDrag = (exercise: Exercise, handle: HTMLElement, event?: React.PointerEvent<HTMLElement>) => {
        const body = bodyRef.current;
        if (!canEdit || busy || writing.current || holding.current || optionsPending.current || query.trim()
            || exercise.id.startsWith('tmp_') || !body || dragSession.current || (event && (event.button !== 0 || !event.isPrimary)))
            return;
        const row = handle.closest<HTMLElement>("[data-exercise-id]");
        const group = row?.closest<HTMLElement>("[data-section]");
        if (!row || !group || !body.contains(row))
            return;
        const rowsOf = () => Array.from(group.querySelectorAll<HTMLElement>("[data-exercise-id]"));
        const ids = rowsOf().map(element => element.dataset.exerciseId ?? "");
        const from = ids.indexOf(exercise.id);
        if (from < 0)
            return;
        const keyboard = !event, touch = event?.pointerType === "touch", pointerId = event?.pointerId;
        handle.focus({ preventScroll: true });
        const sourceRect = row.getBoundingClientRect();
        const startX = event?.clientX ?? sourceRect.left + 28, startY = event?.clientY ?? sourceRect.top + 20;
        const footprint = { above: startY - sourceRect.top, below: sourceRect.bottom - startY };
        const preview = createDragGhost({ stationary: true });
        const cursor = createDragCursor(row, exercise.text);
        let x = startX, y = startY, slot = from;
        let active = false, ended = false, frame = 0, last = 0;
        let detached = false;
        const blockScroll = (e: TouchEvent) => {
            if (e.cancelable)
                e.preventDefault();
        };
        let releaseActivity: (() => void) | undefined, unregisterDrag: (() => void) | undefined;
        let waitingDrop: {
            event: PointerEvent;
            pane: Element;
            deadline: number;
        } | null = null;
        const show = () => {
            const items = rowsOf().map(element => ({ id: element.dataset.exerciseId ?? '', rect: element.getBoundingClientRect(),
                label: plan.flatMap(block => block.exercises).find(item => item.id === element.dataset.exerciseId)?.text ?? 'Exercise' }));
            const source = items.find(item => item.id === exercise.id);
            const rest = items.filter(item => item.id !== exercise.id), neighbour = rest[slot] ?? rest.at(-1) ?? source;
            const top = neighbour ? (rest[slot] ? neighbour.rect.top - 5 : neighbour.rect.bottom + 5) : 0;
            preview.render(body, neighbour ? [{ id: 'carry:0', label: exercise.text, moving: true, depth: 0,
                    rect: { left: neighbour.rect.left, right: neighbour.rect.right, top, bottom: top + 2 } }] : []);
            const anchor = keyboard ? items[slot]?.rect : null;
            cursor.show(anchor ? anchor.left + 28 : x, anchor ? anchor.top + 20 : y, slot === from ? 'Current position' : `${keyboard ? 'Space to place' : 'Release to place'} · ${exercise.section} · Position ${slot + 1} of ${ids.length}`, touch);
        };
        const mark = (next: number) => {
            slot = Math.max(0, Math.min(ids.length - 1, next));
            const peers = ids.filter((_, index) => index !== from);
            setDropAt(!keyboard && slot === from ? null
                : slot < peers.length ? { id: peers[slot], below: false } : { id: peers[peers.length - 1], below: true });
            if (keyboard)
                setMoveNotice({ text: `${exercise.text}: position ${slot + 1} of ${ids.length} in ${exercise.section}. ↑ / ↓ to move, Space to drop, Escape to cancel.`, error: false });
            show();
        };
        type Outside = {
            kind: "day";
            day: string;
            el: HTMLElement;
        } | {
            kind: "copy";
            id: string;
            name: string;
            day: string;
            el: HTMLElement;
        } | {
            kind: "list";
            id: string;
            name: string;
            tool: string;
            placement: Record<string, unknown>;
            el: HTMLElement;
            list: NonNullable<ReturnType<typeof listDropAt>>;
        };
        const own = body.closest<HTMLElement>(".wk");
        let outside: Outside | null = null;
        const aim = (next: Outside | null) => {
            if (outside?.el !== next?.el)
                outside?.el.removeAttribute("data-drop-target");
            outside = next;
        };
        const outsideAt = (): Outside | null => {
            const hit = document.elementFromPoint(x, y) as HTMLElement | null;
            const tab = hit?.closest<HTMLElement>(".wk-days button[data-day]");
            if (tab && own?.contains(tab) && tab.dataset.day && tab.dataset.day !== exercise.section)
                return { kind: "day", day: tab.dataset.day, el: tab };
            const other = hit?.closest<HTMLElement>(".wk[data-workout-id]");
            if (other && other !== own && other.dataset.workoutId)
                return { kind: "copy", id: other.dataset.workoutId, name: other.dataset.workoutName ?? "that workout", day: other.dataset.workoutDay ?? "", el: other };
            const list = listDropAt(x, y);
            if (list && list.id !== toolId)
                return { kind: "list", id: list.id, name: list.name, tool: list.kind, placement: list.placement, el: list.el, list };
            return null;
        };
        const paint = () => {
            if (!detached && (!row.isConnected || !body.isConnected)) {
                finish(false);
                return;
            }
            if (!keyboard) {
                const o = outsideAt();
                aim(o);
                if (o) {
                    setDropAt(null);
                    preview.clear();
                    if (o.kind === 'list')
                        preview.render(o.list.root, o.list.preview);
                    else {
                        const group = o.kind === 'copy' ? o.el.querySelector<HTMLElement>(`.wk-group[data-section="${CSS.escape(o.day)}"]`) : null;
                        const last = group?.querySelectorAll<HTMLElement>('[data-exercise-id]');
                        const end = last?.length ? last[last.length - 1] : null;
                        const box = (end ?? o.el).getBoundingClientRect(), top = end ? box.bottom + 4 : box.bottom - 2;
                        preview.render(o.kind === 'day' ? own ?? body : o.el, [{ id: 'carry:0', label: exercise.text, moving: true, depth: 0, rect: { left: box.left + 4, right: box.right - 4, top, bottom: top + 2 } }]);
                    }
                    const where = o.kind === "list" ? [o.placement.day, o.placement.slot, o.placement.section].filter((v) => typeof v === "string" && v).join(" · ") : o.kind === "copy" ? o.day : "";
                    cursor.show(x, y, o.kind === "day" ? `Release to move to ${o.day}` : `Release to copy to ${o.name}${where ? ` · ${where}` : ""}`, touch);
                    return;
                }
                if (readPanelAt(x, y)) {
                    setDropAt(null);
                    preview.clear();
                    cursor.show(x, y, readDropHint(), touch);
                    return;
                }
                if (detached || isOverSpaceCarryChrome(x, y)) {
                    setDropAt(null);
                    preview.clear();
                    cursor.show(x, y, "Drag over the list", touch);
                    return;
                }
            }
            const next = dragInsertionIndex(rowsOf().filter(element => element !== row).map(element => element.getBoundingClientRect()), y, from, slot, footprint);
            if (next !== slot)
                mark(next);
            else
                show();
        };
        const animate = (time: number) => {
            if (ended || !active)
                return;
            if (waitingDrop) {
                if (!waitingDrop.pane.isConnected || document.elementFromPoint(x, y)?.closest("[data-tw-tid]") !== waitingDrop.pane || time > waitingDrop.deadline) {
                    finish(false);
                    setMoveNotice({ text: "The destination could not load. Your original exercise is kept.", error: true });
                    return;
                }
                paint();
                if (outside) {
                    const release = waitingDrop.event;
                    waitingDrop = null;
                    finish(true, release);
                    return;
                }
                cursor.show(x, y, "Opening destination…", touch);
            }
            const port = outside?.kind === 'list' ? (outside.list.root.querySelector<HTMLElement>('.tc-days') ?? outside.list.root)
                : outside?.kind === 'copy' ? outside.el.querySelector<HTMLElement>('.wk-body') ?? body : body;
            const bounds = port.getBoundingClientRect(), previous = port.scrollTop;
            if (x >= bounds.left && x <= bounds.right) {
                const delta = listDragScroll(y, bounds, last ? time - last : 16);
                if (delta)
                    port.scrollTop = Math.max(0, Math.min(Math.max(0, port.scrollHeight - port.clientHeight), port.scrollTop + delta));
            }
            last = time;
            if (port.scrollTop !== previous)
                paint();
            if (!ended)
                frame = requestAnimationFrame(animate);
        };
        const activate = () => {
            if (ended || active)
                return;
            active = true;
            holding.current = true;
            if (!keyboard) {
                releaseActivity = widget?.retainActivity?.();
                unregisterDrag = registerSpaceDrag({
                    beforeSwitch: () => {
                        if (ended || !active)
                            return false;
                        detached = true;
                        aim(null);
                        preview.clear();
                        setDropAt(null);
                        handle.removeEventListener("lostpointercapture", onCancel);
                        try {
                            if (pointerId !== undefined && handle.hasPointerCapture(pointerId))
                                handle.releasePointerCapture(pointerId);
                        }
                        catch { }
                        body.removeEventListener("scroll", onScroll);
                        if (touch)
                            window.addEventListener("touchmove", blockScroll, { capture: true, passive: false });
                        return true;
                    },
                    beforeTabSwitch: () => {
                        handle.removeEventListener("lostpointercapture", onCancel);
                        try {
                            if (pointerId !== undefined && handle.hasPointerCapture(pointerId))
                                handle.releasePointerCapture(pointerId);
                        }
                        catch { }
                        return !ended;
                    },
                    afterSwitch: (_space, point) => {
                        if (!ended) {
                            x = point.x;
                            y = point.y;
                            paint();
                        }
                    },
                    onEnd: reason => {
                        if (reason === "cancel")
                            finish(false);
                    },
                });
            }
            if (touch) {
                try {
                    navigator.vibrate?.(12);
                }
                catch { }
            }
            setDragId(exercise.id);
            mark(from);
            if (!keyboard) {
                paint();
                frame = requestAnimationFrame(animate);
            }
        };
        const onMove = (e: PointerEvent) => {
            if (ended || e.pointerId !== pointerId)
                return;
            e.preventDefault();
            e.stopPropagation();
            x = e.clientX;
            y = e.clientY;
            const travelled = Math.hypot(x - startX, y - startY);
            if (!active && touch && travelled > 8) {
                finish(false);
                return;
            }
            if (!active && !touch && travelled >= 5)
                activate();
            if (active)
                paint();
        };
        const finish = (drop: boolean, e?: PointerEvent) => {
            if (ended || (e && e.pointerId !== pointerId))
                return;
            if (drop && e && active)
                onMove(e);
            if (ended)
                return;
            if (drop && e && active && !outside) {
                const pane = document.elementFromPoint(x, y)?.closest("[data-tw-tid]");
                if (pane?.querySelector(".twl") && pane !== body.closest("[data-tw-tid]")) {
                    waitingDrop = { event: e, pane, deadline: performance.now() + 20000 };
                    window.removeEventListener("pointermove", onMove, true);
                    return;
                }
            }
            ended = true;
            unregisterDrag?.();
            cancelAnimationFrame(frame);
            window.removeEventListener("pointermove", onMove, true);
            window.removeEventListener("pointerup", onUp, true);
            window.removeEventListener("pointercancel", onCancel, true);
            window.removeEventListener("keydown", onKey, true);
            window.removeEventListener("blur", onStop);
            window.removeEventListener("resize", onStop);
            document.removeEventListener("visibilitychange", onHidden);
            body.removeEventListener("scroll", onScroll);
            handle.removeEventListener("lostpointercapture", onCancel);
            window.removeEventListener("touchmove", blockScroll, true);
            preview.clear();
            cursor.clear();
            const out = outside as Outside | null;
            aim(null);
            dragSession.current = null;
            setDragId(null);
            setDropAt(null);
            try {
                if (pointerId !== undefined && handle.hasPointerCapture(pointerId))
                    handle.releasePointerCapture(pointerId);
            }
            catch { }
            holding.current = false;
            if (!active) {
                releaseActivity?.();
                return;
            }
            if (drop && out) {
                const destination = out.kind === "day" ? null : out.id;
                const say = detached && destination ? (notice: {
                    text: string;
                    error: boolean;
                }) => (notice.error ? showTreeDropError : showTreeDropMessage)(destination, notice.text) : undefined;
                void (out.kind === "day" ? leave.current.moveToDay(exercise, out.day) : out.kind === "copy" ? leave.current.copyToWorkout(exercise, out, say)
                    : leave.current.copyToList(exercise, { id: out.id, name: out.name, kind: out.tool, placement: out.placement, target: out.list.target, copyAt: out.list.copyAt, valid: out.list.valid }, say))
                    .catch(error => {
                    const text = error instanceof Error ? error.message : "Could not save that drop.";
                    if (!detached)
                        setMoveNotice({ text, error: true });
                    if (out.kind !== "day")
                        showTreeDropError(out.id, text);
                })
                    .finally(() => {
                    releaseActivity?.();
                    if (!detached)
                        refresh();
                    if (out.kind !== "day")
                        notifyList(listKey(out.kind === "copy" ? "workout" : out.tool, out.id));
                });
                return;
            }
            releaseActivity?.();
            if (detached)
                return;
            if (!keyboard && isOverSpaceCarryChrome(x, y)) {
                setMoveNotice({ text: `Move canceled. ${exercise.text} stayed in place.`, error: false });
                refresh();
                return;
            }
            const bounds = group.getBoundingClientRect();
            if (!keyboard && (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom)) {
                setMoveNotice({ text: `Move canceled. ${exercise.text} stayed in place.`, error: false });
                refresh();
                return;
            }
            if (!drop || slot === from) {
                setMoveNotice({ text: `${exercise.text} stayed in place.`, error: false });
                refresh();
                return;
            }
            const settled = rowsOf().map(element => element.dataset.exerciseId ?? "");
            if (settled.length !== ids.length || settled.some((value, index) => value !== ids[index])) {
                setMoveNotice({ text: "This workout changed while you were dragging. Check the order before moving it again.", error: true });
                refresh();
                return;
            }
            void commit.current(exercise, slot);
        };
        const onUp = (e: PointerEvent) => finish(true, e);
        const onCancel = (e: PointerEvent) => finish(false, e);
        const onStop = () => finish(false);
        const onHidden = () => {
            if (document.hidden)
                finish(false);
        };
        const onScroll = () => {
            if (active && !keyboard)
                paint();
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                finish(false);
                return;
            }
            if (!keyboard)
                return;
            if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                finish(true);
                return;
            }
            if (e.key === "Tab") {
                finish(false);
                return;
            }
            if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key))
                return;
            e.preventDefault();
            e.stopPropagation();
            mark(e.key === "Home" ? 0 : e.key === "End" ? ids.length - 1 : slot + (e.key === "ArrowUp" ? -1 : 1));
            rowsOf()[slot]?.scrollIntoView({ block: "nearest", behavior: "instant" });
            show();
        };
        dragSession.current = { cancel: () => finish(false), keepOnUnmount: () => detached && !ended };
        window.addEventListener("pointermove", onMove, { capture: true, passive: false });
        window.addEventListener("pointerup", onUp, true);
        window.addEventListener("pointercancel", onCancel, true);
        window.addEventListener("keydown", onKey, true);
        window.addEventListener("blur", onStop);
        window.addEventListener("resize", onStop);
        document.addEventListener("visibilitychange", onHidden);
        body.addEventListener("scroll", onScroll, { passive: true });
        handle.addEventListener("lostpointercapture", onCancel);
        if (keyboard)
            activate();
        else {
            try {
                handle.setPointerCapture(pointerId!);
            }
            catch {
                finish(false);
                return;
            }
            activate();
        }
    };
    const elapsed = run ? Math.max(0, now - run.at) : 0;
    const restLeft = rest ? Math.max(0, rest.until - now) : 0;
    const lastDay = [...sessions].reverse().find((sn) => sn.day && sections.includes(sn.day))?.day;
    const nextDay = byDay ? sections[lastDay ? (sections.indexOf(lastDay) + 1) % sections.length : 0] : null;
    const shownDay = byDay ? (pickedDay && sections.includes(pickedDay) ? pickedDay : nextDay) : null;
    useTreeDrag({ root: bodyRef, enabled: canEdit && loaded && (widget?.active ?? true), scope: syncKey,
        tool: toolId ? { id: toolId, name: toolName, kind: "workout", refresh, paint: () => { }, remove: () => { } } : undefined,
        whole: "As a new exercise", wholePlacement: { section: shownDay ?? mainSection(sections) }, ownDrops: false,
        blocked: () => writing.current || holding.current || incomingHolds.current > 0 || optionsPending.current > 0,
        onStart: () => { incomingHolds.current++; writeVersion.current++; }, onEnd: () => { incomingHolds.current = Math.max(0, incomingHolds.current - 1); refresh(); }, onDrop: async () => false,
    });
    const dayGroup = shownDay ? plan.find((g) => g.section === shownDay) ?? null : null;
    const daySets = dayGroup ? dayGroup.exercises.reduce((n, e) => n + e.sets.length, 0) : totalSets;
    const dayDone = dayGroup ? dayGroup.exercises.reduce((n, e) => n + e.sets.filter((st) => st.done).length, 0) : doneNow.count;
    const pct = daySets ? Math.round((dayDone / daySets) * 100) : 0;
    const shownPlan = plan.filter(g => !shownDay || g.section === shownDay).map(g => ({ ...g, exercises: g.exercises.filter(ex => matchesQuery(query, ex.text, g.section)) })).filter(g => g.exercises.length || (shownDay && g.section === shownDay && !query.trim()));
    const finish = async () => {
        if (runRef.current && !runRef.current.id)
            await queue.current;
        const r = runRef.current;
        return !!r && !!(await send({ do: "stop", data: { runId: r.id ?? `${r.at}:null`, ...(shownDay ? { day: shownDay } : {}) } }, "finish this session"));
    };
    const startNow = async () => {
        if (runRef.current)
            return;
        const was = { plan, doneNow };
        setSummary(null);
        runRef.current = { at: unixNow() };
        setRun(runRef.current);
        setNow(runRef.current.at);
        setPlan((p) => p.map((g) => ({ ...g, exercises: g.exercises.map((e) => ({ ...e, sets: e.sets.map((st) => ({ ...st, done: false })) })) })));
        setDoneNow({ count: 0, reps: 0, vol: 0 });
        if (!(await send({ do: "start", data: {} }, "start"))) {
            runRef.current = null;
            setRun(null);
            setPlan(was.plan);
            setDoneNow(was.doneNow);
        }
    };
    const shownExercises = shownPlan.flatMap((g) => g.exercises);
    const working = (st: Set) => st.tag !== "warmup";
    const liveVol = shownExercises.reduce((n, ex) => n + ex.sets.filter((st) => st.done && working(st)).reduce((m, st) => m + (st.weight ?? 0) * (st.reps ?? 0), 0), 0);
    const estMin = Math.max(5, Math.round(shownExercises.reduce((n, ex) => n + ex.sets.length * (ex.rest + 40), 0) / 60 / 5) * 5);
    const lastOf = (ex: Exercise): Past | null => pastOf(ex).at(-1) ?? null;
    const topWorking = (ex: Exercise) => Math.max(0, ...ex.sets.filter(working).map((st) => st.weight ?? 0));
    const nextUp = shownExercises.flatMap((ex) => ex.sets.filter((st) => !st.done).map((st) => ({ ex, st })))[0] ?? null;
    const current = run ? nextUp?.st.id ?? null : null;
    const num = (n: number) => (Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 2 }));
    const shortDate = (t: number) => new Date(t * 1000).toLocaleDateString([], { day: "numeric", month: "short" });
    const saveSet = async (ex: Exercise, st: Set, patch: {
        weight?: number;
        reps?: number;
    }, basePatch: {
        weight?: number | null;
        reps?: number | null;
    }) => {
        const next = { ...st, ...patch };
        const paint = (s2: Set) => setPlan((p) => p.map((g) => ({ ...g, exercises: g.exercises.map((e) => e.id !== ex.id ? e : { ...e, sets: e.sets.map((x) => x.id === st.id ? s2 : x) }) })));
        paint(next);
        const saved = await send({ do: "update", data: { under: ex.id, match: st.id, reps: next.reps ?? 0, weight: next.weight ?? 0, tag: st.tag, base: { reps: st.reps, weight: st.weight, tag: st.tag, ...basePatch } } }, "save this set");
        if (!saved)
            paint(st);
        return !!saved;
    };
    const addSet = (ex: Exercise) => void send({ do: "add", data: { under: ex.id, items: [{ reps: ex.sets[ex.sets.length - 1]?.reps ?? 8, value: ex.sets[ex.sets.length - 1]?.weight ?? undefined }] } }, "add a set");
    const [summary, setSummary] = useState<{
        secs: number;
        sets: number;
        vol: number;
        prs: number;
        day: string | null;
    } | null>(null);
    const finishNow = async () => {
        const done = shownExercises.flatMap((ex) => ex.sets.filter((st) => st.done).map((st) => ({ ex, st })));
        const prs = shownExercises.filter((ex) => everBest(ex) > 0 && ex.sets.some((st) => st.done && working(st) && (st.weight ?? 0) > everBest(ex))).length;
        const snapshot = { secs: elapsed, sets: done.length, vol: liveVol, prs, day: shownDay };
        if (await finish())
            setSummary(snapshot);
    };
    const lifts = [...new Set(sessions.flatMap((sn) => ((sn as Session & {
            ex?: {
                n: string;
            }[];
        }).ex ?? []).map((e) => e.n)))];
    const [chartLift, setChartLift] = useState<string | null>(null);
    const shownLift = chartLift && lifts.includes(chartLift) ? chartLift : lifts[0] ?? null;
    const liftPoints = shownLift ? (history[norm(shownLift)] ?? []) : [];
    const settings = run ? <p className="ww-empty">Finish the current session before changing program settings.</p>
        : <><WorkoutSetup key={JSON.stringify([opts.unit, opts.rest, opts.sections])} opts={opts} busy={options.slow} onSave={(patch) => void options.configure(patch, canEdit && !run, () => { notifyList(syncKey, origin.current); refresh(); })}/><ToolSaveStatus status={options.status}/></>;
    if (!loaded)
        return <ToolFrame kind="workout" toolId={toolId} settings={settings}><PanelLoader name="this workout" delay/></ToolFrame>;
    return (<ToolFrame kind="workout" toolId={toolId} settings={settings} onBack={mobileHeader && !run && tab === "history" ? () => setTab("plan") : undefined} mobilePrimary={run && canEdit ? <button type="button" className="tf-create" onClick={() => {
                if (dayDone < daySets)
                    setConfirmFinish(v => !v);
                else
                    void finishNow();
            }}>Finish</button> : undefined} mobileItems={!run ? [
            { label: "History", icon: CHROME.history, checked: tab === "history", onSelect: () => setTab(tab === "history" ? "plan" : "history") },
            ...(byDay && tab === "plan" ? [{ label: "Program day", submenu: sections.map(sc => ({
                        label: sc === nextDay ? `${sc} (next)` : sc, checked: sc === shownDay, onSelect: () => setPickedDay(sc),
                    })) }] : [])
        ] : []}>
    <div className="wk" data-run={run ? "" : undefined} data-workout-id={canEdit && toolId ? toolId : undefined} data-workout-name={toolName} data-workout-day={shownDay ?? mainSection(sections)} style={{ ["--tk-accent" as string]: "var(--ws-primary)" } as React.CSSProperties}>
      {run ? <>
        <div className="wk-session" role="group" aria-label="Session">
          <div className="wk-sm"><small>{shownDay ?? "Workout"}</small><b className="wk-clock">{fmtSeconds(elapsed)}</b></div>
          <div className="wk-sm"><small>Sets</small><b>{dayDone}<span>/{daySets}</span></b></div>
          <div className="wk-sm"><small>Volume</small><b>{num(Math.round(liveVol))}<span> {unit}</span></b></div>
          {!mobileHeader && canEdit && <button type="button" className="wk-finish" onClick={() => {
                    if (dayDone < daySets)
                        setConfirmFinish((v) => !v);
                    else
                        void finishNow();
                }}>Finish</button>}
        </div>
        <div className="wk-progress" aria-hidden="true"><i style={{ width: `${pct}%` }}/></div>
        {confirmFinish && <div className="wk-confirm" role="group" aria-label="Finish session">
          <p>{dayDone ? `Save ${dayDone} completed ${dayDone === 1 ? "set" : "sets"} and finish? Unticked sets are not logged.` : "Finish without logging? No sets are ticked yet."}</p>
          <ButtonRow><button type="button" onClick={() => setConfirmFinish(false)}>Keep training</button>
          <button type="button" className="wk-primary" onClick={() => void finishNow()}>Finish session</button></ButtonRow>
        </div>}
      </> : !mobileHeader && <div className="wk-top">
        <div className="wk-seg" role="tablist" aria-label="View">
          <button type="button" role="tab" data-view-control aria-selected={tab === "plan"} onClick={() => setTab("plan")}>Plan</button>
          <button type="button" role="tab" data-view-control aria-selected={tab === "history"} onClick={() => setTab("history")}>History</button>
        </div>
        {byDay && tab === "plan" && <div className="wk-days" role="tablist" aria-label="Program day">
          {sections.map((sc) => <button key={sc} type="button" role="tab" data-day={sc} aria-selected={sc === shownDay} onClick={() => setPickedDay(sc)}>{sc}{sc === nextDay && <small>Next</small>}</button>)}
        </div>}
      </div>}

      <div className="wk-stage" data-rest={!!rest || undefined}>
      <div className={`wk-body${dragId ? " wk-reordering" : ""}`} ref={bodyRef}>
        {summary && !run && tab === "plan" && <section className="wk-summary" role="status">
          <div><small>Workout complete{summary.day ? ` · ${summary.day}` : ""}</small>
            <p><b>{fmtSeconds(summary.secs)}</b> · <b>{summary.sets}</b> sets · <b>{num(Math.round(summary.vol))}</b> {unit}{summary.prs ? <> · <b>{summary.prs}</b> {summary.prs === 1 ? "record" : "records"}</> : null}</p></div>
          <button type="button" onClick={() => setSummary(null)}>Done</button>
        </section>}

        {tab === "history" ? <div className="wk-hist">
          {sessions.length ? <>
            <section className="wk-card"><header><h3>Consistency</h3><small>{weekStreak(sessions)} {weekStreak(sessions) === 1 ? "week" : "weeks"} in a row</small></header>
              <div className="wk-consist"><WeekGrid sessions={sessions}/><Frequency sessions={sessions} now={now}/></div></section>
            {shownLift && <section className="wk-card"><header><h3>Progress</h3><small>Top working set, per session</small></header>
              {lifts.length > 1 && <div className="wk-chips" role="radiogroup" aria-label="Exercise">{lifts.slice(0, 8).map((n) => <button key={n} type="button" role="radio" aria-checked={n === shownLift} onClick={() => setChartLift(n)}>{n}</button>)}</div>}
              <LiftChart points={liftPoints} unit={unit}/>
            </section>}
            <section className="wk-card"><header><h3>Sessions</h3><small>{sessions.length}</small></header>
              <ul className="wk-sessions">{[...sessions].reverse().slice(0, 30).map((sn) => {
                    const exs = (sn as Session & {
                        ex?: {
                            n: string;
                            w: number;
                            s: number;
                            r: number;
                        }[];
                    }).ex ?? [];
                    return <li key={sn.id}>
                  <div className="wk-snhead"><b>{new Date(sn.at * 1000).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}</b>{sn.day && <span>{sn.day}</span>}</div>
                  {exs.length > 0 && <ul className="wk-snex">{exs.slice(0, 5).map((e) => <li key={e.n}><span>{e.n}</span><b>{e.s} × {Math.round(e.r / Math.max(1, e.s))}{e.w ? ` · ${num(e.w)} ${unit}` : ""}</b></li>)}</ul>}
                  <p className="wk-snfoot">{fmtSeconds(sn.value ?? 0)} · {sn.sets ?? 0} sets{sn.vol ? ` · ${num(sn.vol)} ${unit}` : ""}</p>
                </li>;
                })}</ul>
              <button type="button" className="wk-link" onClick={() => downloadText("workout-sessions.csv", csvText([["Finished at", "Seconds", "Sets", "Reps", "Volume", "Unit"], ...sessions.map((sn) => [csvTime(sn.at), sn.value, sn.sets, sn.reps, sn.vol, unit])]), "text/csv;charset=utf-8")}>Export CSV</button>
            </section>
          </> : <p className="wk-empty">No sessions yet.<EditorNotice><small>Start a workout, tick your sets as you go, then Finish — that is a session.</small></EditorNotice></p>}
        </div>
            : plan.every((g) => !g.exercises.length) ? <p className="wk-empty">No exercises yet.<EditorNotice><small>Add one below. It starts with three sets; tap a set’s number to make it a warm-up.</small></EditorNotice></p>
                : <>
          {!run && shownExercises.length > 0 && <section className="wk-next">
            <div className="wk-nextwords"><small>{byDay ? (shownDay === nextDay ? "Up next" : "Program day") : "Workout"}</small>
              <b>{shownDay ?? `${shownExercises.length} ${shownExercises.length === 1 ? "exercise" : "exercises"}`}</b>
              <span>{shownExercises.length} {shownExercises.length === 1 ? "exercise" : "exercises"} · {daySets} sets · about {estMin} min</span></div>
            {canEdit && <button type="button" className="wk-start" disabled={!daySets} onClick={() => void startNow()}>Start</button>}
          </section>}
          {shownPlan.map((g) => (<div key={g.section} className="wk-group" data-section={g.section}>
              {sections.length > 1 && !byDay && <h3 className="wk-sec">{g.section}</h3>}
              {g.exercises.map((ex, exerciseIndex) => {
                            const last = lastOf(ex), up = !!last && topWorking(ex) > last.w;
                            const prSet = run ? ex.sets.filter((st) => st.done && working(st) && (st.weight ?? 0) > everBest(ex) && everBest(ex) > 0)
                                .reduce<Set | null>((b, st) => (!b || (st.weight ?? 0) > (b.weight ?? 0) ? st : b), null)?.id : undefined;
                            return <article key={ex.id} className="wk-ex" data-exercise-id={ex.id} tabIndex={canEdit ? 0 : undefined} data-dragging={dragId === ex.id ? "true" : undefined} data-drop={dropAt?.id === ex.id ? (dropAt.below ? "after" : "before") : undefined} role="group" aria-label={`${ex.text}, exercise ${exerciseIndex + 1} in ${g.section}`} aria-keyshortcuts={canEdit ? "Space Enter ArrowUp ArrowDown Home End Escape Alt+ArrowUp Alt+ArrowDown" : undefined} onPointerDown={canEdit && !run && editing !== ex.id ? event => {
                                    if (ex.id.startsWith('tmp_') || event.pointerType === 'touch' && event.currentTarget.closest('.tw-mobile') && (event.clientX <= 40 || event.clientX >= window.innerWidth - 40))
                                        return;
                                    const handle = event.currentTarget;
                                    dragIntent.press(event, () => startDrag(ex, handle, event));
                                } : undefined} onClickCapture={event => {
                                    if (dragIntent.consumeClick()) {
                                        event.preventDefault();
                                        event.stopPropagation();
                                    }
                                }} onKeyDown={(event) => {
                                    if (canEdit && !run && editing !== ex.id && event.target === event.currentTarget && (event.key === " " || event.key === "Enter")) {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        startDrag(ex, event.currentTarget);
                                        return;
                                    }
                                    if (!canEdit || event.nativeEvent.isComposing || !event.altKey || event.ctrlKey || event.metaKey || !["ArrowUp", "ArrowDown"].includes(event.key)
                                        || (event.target as HTMLElement).closest("input,textarea,select,[contenteditable=true]"))
                                        return;
                                    event.preventDefault();
                                    event.stopPropagation();
                                    void moveExercise(ex, event.key === "ArrowUp" ? "up" : "down");
                                }}>
                  <header className="wk-exhead">
                    <div className="wk-exname">
                      <b>{ex.text}</b>
                      <small>{last ? <>Last {num(last.w)} × {Math.round(last.r / Math.max(1, last.s))}{up && <span className="wk-up" title="Heavier than last time"> ↑</span>} · {shortDate(last.at)}</> : "No previous"} · Rest {fmtSeconds(ex.rest)}</small>
                    </div>
                    {canEdit && <ExMenu label={`${ex.text} options`} items={[
                                        { label: editing === ex.id ? "Close the editor" : "Edit exercise", icon: editing === ex.id ? MENU_ICON.close : MENU_ICON.edit, onSelect: () => setEditing(editing === ex.id ? null : ex.id) },
                                        { label: plates === ex.id ? "Hide plates" : "Plates per side", icon: MENU_ICON.plates, onSelect: () => setPlates(plates === ex.id ? null : ex.id) },
                                        { label: "Move up", icon: MENU_ICON.moveUp, disabled: exerciseIndex === 0, onSelect: () => void moveExercise(ex, "up") },
                                        { label: "Move down", icon: MENU_ICON.moveDown, disabled: exerciseIndex === g.exercises.length - 1, onSelect: () => void moveExercise(ex, "down") },
                                        { label: "Remove exercise", icon: MENU_ICON.delete, danger: true, onSelect: () => setRemoving(ex.id) }
                                    ]}/>}
                  </header>
                  {canEdit && removing === ex.id && <div className="wk-confirm" role="group" aria-label={`Confirm removing ${ex.text}`}>
                    <p>Remove {ex.text} and its {ex.sets.length} {ex.sets.length === 1 ? "set" : "sets"}? Saved session history stays.</p>
                    <ButtonRow><button type="button" onClick={() => setRemoving(null)}>Keep exercise</button>
                    <button type="button" className="wk-danger" onClick={async () => {
                                        if (await send({ do: "remove", data: { match: ex.id } }, "remove this exercise"))
                                            setRemoving(null);
                                    }}>Remove exercise</button></ButtonRow>
                  </div>}
                  <div className={`wk-table${run ? " run" : ""}`} role="table" aria-label={`${ex.text} sets`}>
                    <div className="wk-thead" role="row"><span role="columnheader">Set</span><span role="columnheader">{unit}</span><span role="columnheader">Reps</span>{run && <span role="columnheader" aria-label="Done"><WIcon d={ICON_TICK}/></span>}</div>
                    {ex.sets.map((st, i) => {
                                    const ever = everBest(ex), isPr = st.id === prSet;
                                    return <div key={st.id} role="row" data-set-id={st.id} className={`wk-set${st.done ? " done" : ""}${current === st.id ? " current" : ""}${st.tag !== "normal" ? ` t-${st.tag}` : ""}`}>
                        <button type="button" className="wk-setn" disabled={!canEdit} title={`${TAG_NAME[st.tag] ?? "Set"} — tap to change the type`} aria-label={`Set ${i + 1}, ${TAG_NAME[st.tag] ?? "working set"}. Change type`} onClick={() => void retag(ex, st)}>{TAG_MARK[st.tag] || i + 1}</button>
                        <NumCell draftKey={`${draftPrefix}:${st.id}:weight`} value={st.weight} label={`Set ${i + 1} weight in ${unit}`} disabled={!canEdit} onCommit={(v, base) => saveSet(ex, st, { weight: v }, { weight: base })}/>
                        <NumCell draftKey={`${draftPrefix}:${st.id}:reps`} value={st.reps} label={`Set ${i + 1} reps`} integer disabled={!canEdit} onCommit={(v, base) => saveSet(ex, st, { reps: v }, { reps: base })}/>
                        {run && <button type="button" className="wk-tick" aria-pressed={st.done} disabled={!canEdit} aria-label={`${ex.text}, set ${i + 1}: ${st.done ? "done" : "not done"}`} onClick={() => void tick(ex, st)}><WIcon d={ICON_TICK}/></button>}
                        {isPr && <span className="wk-pr" title={`Beats your best of ${num(ever)} ${unit}`} aria-label="Personal record"><WIcon d={ICON_TROPHY}/></span>}
                      </div>;
                                })}
                  </div>
                  {plates === ex.id && <Plates ex={ex} unit={unit} bar={barWeight(prefs.bar, unit)}/>}
                  {canEdit && <button type="button" className="wk-addset" onClick={() => addSet(ex)}><WIcon d={ICON_PLUS}/>Add set</button>}
                  {canEdit && editing === ex.id && <ExerciseEditor key={ex.id} draftPrefix={draftPrefix} exercise={ex} sections={sections} unit={unit} busy={false} send={send}/>}
                </article>;
                        })}
            </div>))}
        </>}
      </div>

      {rest && <div className="wk-rest" role="status">
        <div className="wk-restrow">
          <span>Rest</span><b>{Math.floor(restLeft / 60)}:{String(restLeft % 60).padStart(2, "0")}</b><small>of {fmtSeconds(rest.of)}</small>
          <ButtonRow align="end"><button type="button" title="Fifteen seconds less" onClick={() => setRest((r) => r && ({ ...r, until: Math.max(Math.floor(Date.now() / 1000), r.until - 15) }))}>−15</button>
          <button type="button" title="Fifteen seconds more" onClick={() => setRest((r) => r && ({ ...r, until: r.until + 15 }))}>+15</button>
          <button type="button" className="wk-skip" onClick={() => setRest(null)}>Skip</button></ButtonRow>
        </div>
        <i className="wk-restbar" style={{ width: `${rest.of ? (restLeft / rest.of) * 100 : 0}%` }}/>
        {nextUp && <small className="wk-restnext">Next: {nextUp.ex.text} · set {nextUp.ex.sets.findIndex((st) => st.id === nextUp.st.id) + 1}{nextUp.st.weight ? ` · ${num(nextUp.st.weight)} ${unit}` : ""}{nextUp.st.reps ? ` × ${nextUp.st.reps}` : ""}</small>}
      </div>}
      </div>

      {moveNotice && <p className={`wk-order${moveNotice.error ? " error" : ""}`} role={moveNotice.error ? "alert" : "status"}>{moveNotice.text}</p>}
      {canEdit && tab === "plan" && <KeyboardAwareComposer onComposingChange={setComposing} className="wk-add" data-alert-above="" onSubmit={(e) => { e.preventDefault(); void addExercise(); }}>
        <WIcon d={ICON_PLUS}/>
        <input className="wk-input" value={draft} placeholder="Add an exercise…" aria-label="Exercise" onChange={(e) => setDraft(e.target.value)}/>
        {composing && sections.length > 1 && !byDay && <span className="ws-select"><select className="wk-sel" aria-label="Block" value={section ?? mainSection(sections)} onChange={(e) => setSection(e.target.value)}>
          {sections.map((sc) => <option key={sc} value={sc}>{sc}</option>)}</select><WIcon d={CHROME.chevron}/></span>}
        <button type="submit" className="wk-addbtn" disabled={!draft.trim()}>Add</button>
      </KeyboardAwareComposer>}
    </div>
    </ToolFrame>);
}
const ICON_TROPHY = "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3";
const ICON_MORE = "M5 12h.01M12 12h.01M19 12h.01";
const TAG_NAME: Record<string, string> = { warmup: "Warm-up set", failure: "Set to failure", normal: "Working set" };
function NumCell({ draftKey, value, label, onCommit, disabled, integer = false }: {
    draftKey: string;
    value: number | null;
    label: string;
    onCommit: (v: number, base: number | null) => Promise<boolean>;
    disabled?: boolean;
    integer?: boolean;
}) {
    const shown = value === null ? "" : String(value);
    const stored = useLocalDraft(draftKey, { text: shown, base: value }, candidate => {
        const v = candidate as {
            text?: unknown;
            base?: unknown;
        } | null;
        return v && typeof v.text === "string" && (v.base === null || typeof v.base === "number") ? { text: v.text, base: v.base } : null;
    });
    const draft = stored.value.text;
    const dirty = draft !== (stored.value.base === null ? "" : String(stored.value.base));
    const skipBlur = useRef(false);
    const [from, setFrom] = useState(shown);
    if (from !== shown) {
        setFrom(shown);
        if (!dirty)
            stored.display({ text: shown, base: value });
    }
    const commit = async () => {
        if (disabled)
            return;
        const n = Number(draft.replace(",", "."));
        if (!draft.trim() || !Number.isFinite(n) || n < 0 || (integer && !Number.isInteger(n)))
            return;
        const submitted = stored.value;
        if (n === value && submitted.base === value || await onCommit(n, submitted.base)) {
            stored.clear(submitted);
            stored.display(current => {
                const next = { text: current.text, base: n };
                if (current.text !== submitted.text)
                    writeLocalDraft(draftKey, next);
                return next;
            });
        }
    };
    return <input className="wk-num" inputMode={integer ? "numeric" : "decimal"} aria-label={label} value={draft} placeholder="–" disabled={disabled} onChange={(e) => stored.change({ ...stored.value, text: e.target.value })} onBlur={() => {
            if (skipBlur.current)
                skipBlur.current = false;
            else
                void commit();
        }} onKeyDown={(e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                (e.target as HTMLInputElement).blur();
            }
            else if (e.key === "Escape") {
                skipBlur.current = true;
                stored.clear();
                stored.display({ text: shown, base: value });
                (e.target as HTMLInputElement).blur();
            }
        }}/>;
}
function ExMenu({ label, items }: {
    label: string;
    items: {
        label: string;
        icon: string;
        onSelect: () => void;
        disabled?: boolean;
        danger?: boolean;
    }[];
}) {
    const id = useId(), pop = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
    const place = () => {
        const p = pop.current, t = trigger.current;
        if (!p || !t)
            return;
        const bounds = boundPanelPopover(p, t);
        const r = t.getBoundingClientRect(), box = p.getBoundingClientRect();
        p.style.left = `${Math.max(bounds.left, Math.min(r.right - box.width, bounds.right - box.width))}px`;
        p.style.top = `${r.bottom + 4 + box.height <= window.innerHeight - 8 ? r.bottom + 4 : Math.max(8, r.top - box.height - 4)}px`;
    };
    return <>
    <button ref={trigger} type="button" className="wk-more" aria-label={label} aria-haspopup="menu" aria-controls={id} onClick={() => { pop.current?.showPopover(); place(); }}><WIcon d={ICON_MORE}/></button>
    <div ref={pop} id={id} popover="auto" role="menu" aria-label={label} className="wk-menu">
      {items.map((it) => <button key={it.label} type="button" role="menuitem" disabled={it.disabled} className={it.danger ? "danger" : undefined} onClick={() => { pop.current?.hidePopover(); it.onSelect(); }}><MenuIcon d={it.icon}/>{it.label}</button>)}
    </div>
  </>;
}
function weekStreak(sessions: readonly Session[]): number {
    const weeks = new Set(sessions.map((sn) => mondayOf(sn.at)));
    let n = 0, w = mondayOf(Date.now() / 1000);
    if (!weeks.has(w))
        w -= 7 * 86400000;
    while (weeks.has(w)) {
        n++;
        w -= 7 * 86400000;
    }
    return n;
}
const unixNow = () => Math.floor(Date.now() / 1000);
const mondayOf = (t: number) => { const d = new Date(t * 1000); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
function Frequency({ sessions, now }: {
    sessions: readonly Session[];
    now: number;
}) {
    const thisWeek = mondayOf(now), from = thisWeek - 11 * 7 * 86400000;
    const recent = sessions.filter((sn) => mondayOf(sn.at) >= from);
    const weeks = recent.length ? Math.round((thisWeek - Math.max(from, mondayOf(Math.min(...recent.map((sn) => sn.at))))) / (7 * 86400000)) + 1 : 1;
    const avg = recent.length / weeks;
    return <dl className="wk-freq">
    <div><dt>This week</dt><dd>{sessions.filter((sn) => mondayOf(sn.at) === thisWeek).length}</dd></div>
    <div><dt>A week, on average</dt><dd>{avg.toLocaleString(undefined, { maximumFractionDigits: 1 })}</dd></div>
    <div><dt>Sessions in all</dt><dd>{sessions.length.toLocaleString()}</dd></div>
  </dl>;
}
function WeekGrid({ sessions }: {
    sessions: readonly Session[];
}) {
    const days = new Set(sessions.map((sn) => new Date(sn.at * 1000).toDateString()));
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const start = new Date(today);
    start.setDate(today.getDate() - ((today.getDay() + 6) % 7) - 11 * 7);
    const cells = Array.from({ length: 12 * 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
    return <div className="wk-weekgrid">
    <div className="wk-wkdays" aria-hidden="true"><span>M</span><span /><span>W</span><span /><span>F</span><span /><span /></div>
    <div className="wk-weeks" role="img" aria-label={`${days.size} training days in the last twelve weeks`}>
      {cells.map((d) => <i key={d.toDateString()} className={`${days.has(d.toDateString()) ? "on" : ""}${d > today ? " future" : ""}${d.toDateString() === today.toDateString() ? " today" : ""}`} title={d.toLocaleDateString()}/>)}
    </div>
  </div>;
}
function LiftChart({ points, unit }: {
    points: readonly Past[];
    unit: WorkoutUnit;
}) {
    const pts = points.filter((p) => p.w > 0).slice(-20);
    if (pts.length < 2)
        return <p className="wk-empty small">Two sessions of this lift draw its line.</p>;
    const ws = pts.map((p) => p.w), lo = Math.min(...ws), hi = Math.max(...ws), pad = (hi - lo || hi || 1) * 0.15;
    const min = Math.max(0, lo - pad), max = hi + pad, W = 300, H = 110;
    const x = (i: number) => 8 + (i / (pts.length - 1)) * (W - 16), y = (v: number) => H - 10 - ((v - min) / (max - min)) * (H - 20);
    const best = pts.reduce((a, b) => (b.w > a.w ? b : a));
    const reps = Math.round(best.r / Math.max(1, best.s));
    const e1rm = reps > 0 && reps <= 12 ? Math.round((best.w * (1 + reps / 30)) / (unit === "kg" ? 2.5 : 5)) * (unit === "kg" ? 2.5 : 5) : null;
    const last = pts[pts.length - 1], first = pts[0], change = last.w - first.w;
    return <div className="wk-chart">
    <p className="wk-chartread"><b>{last.w.toLocaleString()} {unit}</b><span>{change === 0 ? "level" : `${change > 0 ? "▲" : "▼"} ${Math.abs(change).toLocaleString()} ${unit}`} over {pts.length} {pts.length === 1 ? "session" : "sessions"}</span></p>
    <div className="wk-plot">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <line className="wk-best" x1="0" x2={W} y1={y(best.w)} y2={y(best.w)}/>
        <polyline className="wk-line" points={pts.map((p, i) => `${x(i).toFixed(1)},${y(p.w).toFixed(1)}`).join(" ")} vectorEffect="non-scaling-stroke"/>
        
        {pts.map((p, i) => <line key={i} className={`wk-dot${p === best ? " best" : ""}`} x1={x(i)} x2={x(i)} y1={y(p.w)} y2={y(p.w)} vectorEffect="non-scaling-stroke"/>)}
      </svg>
      <span className="wk-bestlabel" style={{ top: `${(y(best.w) / H) * 100}%` }}>Best {best.w.toLocaleString()}</span>
    </div>
    <div className="wk-xaxis" aria-hidden="true"><span>{new Date(first.at * 1000).toLocaleDateString([], { day: "numeric", month: "short" })}</span><span>{new Date(last.at * 1000).toLocaleDateString([], { day: "numeric", month: "short" })}</span></div>
    <p className="wk-chartfoot">Best {best.w.toLocaleString()} {unit} × {reps}{e1rm ? ` · est. one-rep max ${e1rm.toLocaleString()} ${unit} (Epley)` : ""}</p>
  </div>;
}
type WorkoutSend = (body: Record<string, unknown>, what: string) => Promise<Reply | null>;
type ExerciseDraft = {
    text: string;
    section: string;
    rest: string;
};
const exerciseDraft = (ex: Exercise): ExerciseDraft => ({ text: ex.text, section: ex.section, rest: String(ex.rest) });
const isExerciseDraft = (value: unknown): value is ExerciseDraft => {
    const v = value as Partial<ExerciseDraft> | null;
    return !!v && typeof v.text === "string" && typeof v.section === "string" && typeof v.rest === "string";
};
function ExerciseEditor({ draftPrefix, exercise, sections, unit, busy, send }: {
    draftPrefix: string;
    exercise: Exercise;
    sections: string[];
    unit: WorkoutUnit;
    busy: boolean;
    send: WorkoutSend;
}) {
    const incoming = exerciseDraft(exercise);
    const key = `${draftPrefix}:${exercise.id}:edit`;
    const stored = useLocalDraft(key, { base: incoming, draft: incoming }, value => {
        const v = value as {
            base?: unknown;
            draft?: unknown;
        } | null;
        return v && isExerciseDraft(v.base) && isExerciseDraft(v.draft) ? { base: v.base, draft: v.draft } : null;
    });
    const { base, draft } = stored.value;
    const setDraft = (next: ExerciseDraft) => stored.change(current => ({ ...current, draft: next }));
    const [remote, setRemote] = useState(JSON.stringify(incoming));
    const dirty = JSON.stringify(draft) !== JSON.stringify(base);
    if (remote !== JSON.stringify(incoming)) {
        setRemote(JSON.stringify(incoming));
        if (!dirty)
            stored.display({ base: incoming, draft: incoming });
    }
    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        const submitted = stored.value;
        const r = await send({ do: "update", data: { match: exercise.id, text: draft.text, section: draft.section, rest: Number(draft.rest), base: { text: base.text, section: base.section, rest: Number(base.rest) } } }, "save this exercise; it may have changed elsewhere");
        if (r) {
            stored.clear(submitted);
            stored.display(current => {
                const next = { base: submitted.draft, draft: current.draft };
                if (JSON.stringify(current.draft) !== JSON.stringify(submitted.draft))
                    writeLocalDraft(key, next);
                return next;
            });
        }
    };
    return <div className="ww-editor">
    <form className="ww-exform" onSubmit={save}>
      <label className="ww-editname">Exercise<input aria-label="Exercise name" value={draft.text} maxLength={300} required disabled={busy} onChange={e => setDraft({ ...draft, text: e.target.value })}/></label>
      <label>Block<span className="ws-select"><select aria-label="Exercise block" value={draft.section} disabled={busy} onChange={e => setDraft({ ...draft, section: e.target.value })}>{sections.map(section => <option key={section}>{section}</option>)}</select><WIcon d={CHROME.chevron}/></span></label>
      <label>Rest (sec)<input aria-label="Exercise rest seconds" type="number" min="0" max="900" step="1" required value={draft.rest} disabled={busy} onChange={e => setDraft({ ...draft, rest: e.target.value })}/></label>
      <ButtonRow className="ww-editactions"><button type="submit" disabled={busy || !dirty}>Save exercise</button><button type="button" disabled={busy || !dirty} onClick={() => { stored.clear(); stored.display({ base: incoming, draft: incoming }); }}>Reset</button></ButtonRow>
    </form>
    {exercise.sets.map((set, index) => <SetEditor key={set.id} draftPrefix={draftPrefix} set={set} index={index} exerciseId={exercise.id} unit={unit} busy={busy} send={send}/>)}
    {!exercise.sets.length && <p className="ww-editor-empty">Add a set with ＋ above.</p>}
  </div>;
}
type SetDraft = {
    reps: string;
    weight: string;
    tag: string;
};
const setDraftOf = (set: Set): SetDraft => ({ reps: String(set.reps ?? 8), weight: String(set.weight ?? 0), tag: set.tag });
const isSetDraft = (value: unknown): value is SetDraft => {
    const v = value as Partial<SetDraft> | null;
    return !!v && typeof v.reps === "string" && typeof v.weight === "string" && typeof v.tag === "string";
};
function SetEditor({ draftPrefix, set, index, exerciseId, unit, busy, send }: {
    draftPrefix: string;
    set: Set;
    index: number;
    exerciseId: string;
    unit: WorkoutUnit;
    busy: boolean;
    send: WorkoutSend;
}) {
    const incoming = setDraftOf(set);
    const originalNow = { reps: set.reps, weight: set.weight, tag: set.tag };
    const key = `${draftPrefix}:${set.id}:edit`;
    const stored = useLocalDraft(key, { base: incoming, draft: incoming, original: originalNow }, value => {
        const v = value as {
            base?: unknown;
            draft?: unknown;
            original?: Partial<typeof originalNow>;
        } | null;
        const o = v?.original;
        return v && isSetDraft(v.base) && isSetDraft(v.draft) && o && (o.reps === null || typeof o.reps === "number") && (o.weight === null || typeof o.weight === "number") && typeof o.tag === "string"
            ? { base: v.base, draft: v.draft, original: { reps: o.reps, weight: o.weight, tag: o.tag } } : null;
    });
    const { base, draft, original } = stored.value;
    const setDraft = (next: SetDraft) => stored.change(current => ({ ...current, draft: next }));
    const [remote, setRemote] = useState(JSON.stringify(incoming));
    const dirty = JSON.stringify(draft) !== JSON.stringify(base);
    if (remote !== JSON.stringify(incoming)) {
        setRemote(JSON.stringify(incoming));
        if (!dirty)
            stored.display({ base: incoming, draft: incoming, original: originalNow });
    }
    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        const submitted = stored.value;
        const r = await send({ do: "update", data: { under: exerciseId, match: set.id, reps: Number(draft.reps), weight: Number(draft.weight), tag: draft.tag, base: original } }, "save this set; it may have changed elsewhere");
        if (r) {
            stored.clear(submitted);
            stored.display(current => {
                const next = { base: submitted.draft, draft: current.draft, original: { reps: Number(submitted.draft.reps), weight: Number(submitted.draft.weight), tag: submitted.draft.tag } };
                if (JSON.stringify(current.draft) !== JSON.stringify(submitted.draft))
                    writeLocalDraft(key, next);
                return next;
            });
        }
    };
    return <form className="ww-setform" onSubmit={save}>
    <strong>Set {index + 1}</strong>
    <label>Reps<input aria-label={`Set ${index + 1} reps`} type="number" min="1" max="1000" step="1" required value={draft.reps} disabled={busy} onChange={e => setDraft({ ...draft, reps: e.target.value })}/></label>
    <label>{unit}<input aria-label={`Set ${index + 1} weight in ${unit}`} type="number" min="0" step="any" required value={draft.weight} disabled={busy} onChange={e => setDraft({ ...draft, weight: e.target.value })}/></label>
    <label>Type<span className="ws-select"><select aria-label={`Set ${index + 1} type`} value={draft.tag} disabled={busy} onChange={e => setDraft({ ...draft, tag: e.target.value })}><option value="normal">Normal</option><option value="warmup">Warm-up</option><option value="failure">Failure</option></select><WIcon d={CHROME.chevron}/></span></label>
    <div className="ww-editactions stu-row-buttons-split">
      <ButtonRow><button type="button" className="ww-remove" disabled={busy} aria-label={`Remove set ${index + 1}`} onClick={() => {
            void send({ do: "remove", data: { under: exerciseId, match: set.id } }, "remove this set").then(saved => {
                if (saved)
                    stored.clear();
            });
        }}>Remove</button></ButtonRow>
      <ButtonRow align="end"><button type="submit" disabled={busy || !dirty}>Save set</button><button type="button" disabled={busy || !dirty} onClick={() => { stored.clear(); stored.display({ base: incoming, draft: incoming, original: originalNow }); }}>Reset</button></ButtonRow>
    </div>
  </form>;
}
function WorkoutSetup({ opts, busy, onSave }: {
    opts: ToolOptions;
    busy: boolean;
    onSave: (options: ToolOptions) => void;
}) {
    const [unit, setUnit] = useState(opts.unit === "lb" ? "lb" : "kg");
    const [rest, setRest] = useState(String(opts.rest ?? REST_DEFAULT));
    const [sections, setSections] = useState((opts.sections ?? ["Main"]).join(", "));
    return <form className="tool-home-create" onSubmit={e => { e.preventDefault(); onSave({ unit, rest: Number(rest), sections: sections.split(",").map(s => s.trim()).filter(Boolean).slice(0, 6) }); }}>
    <label>Weight unit<span className="ws-select"><select className="tf-in" value={unit} onChange={e => setUnit(e.target.value)}><option value="kg">kg</option><option value="lb">lb</option></select><WIcon d={CHROME.chevron}/></span></label>
    <small>Changing units does not convert existing weights.</small>
    <label>Default rest (seconds)<input className="tf-in" type="number" min="0" max="900" required value={rest} onChange={e => setRest(e.target.value)}/></label>
    <small>Used for new exercises.</small>
    <label>Sections<input className="tf-in" required maxLength={150} value={sections} onChange={e => setSections(e.target.value)}/></label>
    <small>Comma separated, up to six. Existing exercises stay saved.</small>
    <button className="tf-go" disabled={busy}><BusyLabel busy={busy} label="Save options" busyLabel="Saving…"/></button>
  </form>;
}
function Plates({ ex, unit, bar = BAR[unit] }: {
    ex: Exercise;
    unit: WorkoutUnit;
    bar?: number;
}) {
    const top = Math.max(0, ...ex.sets.filter((s) => s.tag !== "warmup").map((s) => s.weight ?? 0));
    const p = platesFor(top, unit, bar);
    if (!p)
        return <div className="ww-plates">Set a weight above the {bar}{unit} bar to see the plates.</div>;
    return (<div className="ww-plates">
      <b>{top}{unit}</b> = bar {p.bar} + {p.each} a side:
      {p.plates.map((x) => <i key={x.plate}>{x.n}×{x.plate}</i>)}
      {p.short > 0 && <em>{p.short} short</em>}
    </div>);
}

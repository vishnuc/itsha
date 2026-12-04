"use client";
import { shownToolCopy, rememberToolCopy } from "../tab-read-cache.ts";
import { isPublicView } from "../public/public-mode.ts";
import { spaceAccess } from "../space-access.ts";
import { Suspense, lazy, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { useWidget } from "../widget-context.tsx";
import { navbarMotionRoot, afterBoardMotion, boardObserverPriority } from "../board-motion.ts";
import { loadTrouble, offlineOr, useMessageCard, useTrouble, useOnline } from "../tool-alert.tsx";
import { toolOf } from "../modules.ts";
import { fmtSeconds, instanceOf, legacyRef, timerLength, timerPhase, timerRunElapsed, timerRunDeadline, timerRunId, timerIsPaused, TIMER_MAX_SECONDS, timerFaceOf, timerCountDirectionOf, type TimerFace, type TimerCountDirection, type TimerMode, type TimerPhase, type TimerRun, type ToolOptions } from "../tools.ts";
import { listKey, notifyList, subscribeList } from "../list-sync.ts";
import { useToolPreset } from "../tools-store.ts";
import { act, timeZone, tz } from "./tools-api.ts";
import "./timer.css";
import { ToolFrame } from "./ToolFrame.tsx";
import { SLOW_SAVE_MS, ToolSaveStatus, useToolOptions } from "./useToolOptions.tsx";
import { csvText, csvTime, downloadText } from "../tool-experience.ts";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
import type { RangeId } from "./tracker-history.tsx";
import { type ToolMoreItem } from "./ToolMoreMenu.tsx";
import type { Entry, Summary } from "./tracker-views.tsx";
import PanelLoader from "../PanelLoader.tsx";
import { useToolPrefs } from "../tool-prefs.ts";
import { widgetLabel } from "../tool-names.ts";
import { setTimerTitle } from "../tab-title.ts";
import { keepKeyboard } from "../phone-viewport.ts";
import { Btn, IconBtn, SK } from "./studio/Studio.tsx";
import Setup, { type TimerSetupDraft } from "./TimerSetup.tsx";
import Choice from "../Choice.tsx";
import TimerLaps from "./timer-laps.tsx";
import { TIMER_MODE_NAMES, timerQuickChoices } from "./timer-routines.ts";
import { TimerFaceDigits, TimerFacePicker } from "./TimerFaces.tsx";
import { TimerFullscreen, requestTimerFullscreen, timerFullscreenStyle } from "./TimerFullscreen.tsx";
const TimerPages = lazy(() => import("./timer-pages.tsx"));
const localKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
let audio: AudioContext | null = null;
const sounding = new Map<string, Set<OscillatorNode>>(), soundRevision = new Map<string, number>();
function hush(owner: string) {
    soundRevision.set(owner, (soundRevision.get(owner) ?? 0) + 1);
    sounding.get(owner)?.forEach(node => {
        try {
            node.stop();
        }
        catch { }
    });
    sounding.delete(owner);
}
function playSound(owner: string, render: (ctx: AudioContext) => void) {
    try {
        const Ctx = window.AudioContext ?? (window as unknown as {
            webkitAudioContext?: typeof AudioContext;
        }).webkitAudioContext;
        if (!Ctx)
            return;
        if (!audio || audio.state === "closed")
            audio = new Ctx();
        const ctx = audio, asked = Date.now(), version = soundRevision.get(owner) ?? 0;
        void ctx.resume().then(() => {
            if (ctx.state === "running" && Date.now() - asked < 1500 && (soundRevision.get(owner) ?? 0) === version)
                render(ctx);
        }).catch(() => { });
    }
    catch { }
}
function connectTone(ctx: AudioContext, owner: string, hz: number, peak: number, at: number, fade: number) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + .02);
    gain.gain.exponentialRampToValueAtTime(.0001, at + fade);
    osc.connect(gain).connect(ctx.destination);
    const nodes = sounding.get(owner) ?? new Set<OscillatorNode>();
    nodes.add(osc);
    sounding.set(owner, nodes);
    osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
        nodes.delete(osc);
        if (!nodes.size && sounding.get(owner) === nodes)
            sounding.delete(owner);
    };
    osc.start(at);
    osc.stop(at + fade + .02);
}
function beep(times = 2, hz = 880, owner = "timer") {
    playSound(owner, ctx => {
        for (let i = 0; i < times; i++)
            connectTone(ctx, owner, hz, .22, ctx.currentTime + i * .28, .24);
    });
}
function bell(times = 1, owner = "timer") {
    playSound(owner, ctx => {
        for (let i = 0; i < times; i++) {
            for (const [ratio, peak, fade] of [[1, .2, 5], [2.71, .07, 3], [5.15, .03, 1.6]] as const) {
                connectTone(ctx, owner, 330 * ratio, peak, ctx.currentTime + i * 2.4, fade);
            }
        }
    });
}
function meditationBells(): readonly [
    number,
    number
] {
    if (typeof document !== "undefined" && document.documentElement.dataset.autobotNiche === "meditation") {
        const [start, end] = (document.documentElement.dataset.autobotBells ?? "").split(",").map(Number);
        if (start >= 1 && start <= 2 && end >= 1 && end <= 3 && Number.isInteger(start) && Number.isInteger(end))
            return [start, end];
    }
    return [1, 3];
}
const bellCountLabel = (n: number) => n === 1 ? "One bell" : n === 2 ? "Two bells" : "Three bells";
const MODE_NAME = TIMER_MODE_NAMES;
const DIAL_MIN = 120;
const DIAL_TIGHT = 88;
const DIAL_ROOMY = 150;
type Run = TimerRun | null;
const typingTarget = (target: EventTarget | null) => target instanceof HTMLElement && !!target.closest("input,textarea,select,[contenteditable=true]");
const controlTarget = (target: EventTarget | null) => target instanceof Element && !!target.closest("button,a,[role=button],summary");
function stepPreset(seconds: number, dir: 1 | -1, choices: number[]): number | null {
    const at = choices.indexOf(seconds);
    if (at >= 0) {
        const next = at + dir;
        return next >= 0 && next < choices.length ? choices[next] : null;
    }
    const ordered = dir === 1 ? choices : [...choices].reverse();
    return ordered.find((s) => (dir === 1 ? s > seconds : s < seconds)) ?? null;
}
function stepMinute(seconds: number, dir: 1 | -1): number | null {
    const next = dir === 1 ? Math.floor(seconds / 60) * 60 + 60 : Math.ceil(seconds / 60) * 60 - 60;
    return next >= 60 && next <= TIMER_MAX_SECONDS ? next : null;
}
const clock = (s: number) => {
    const n = Math.max(0, Math.round(s));
    const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), sec = n % 60;
    const pad = (x: number) => String(x).padStart(2, "0");
    return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
};
function timerClock(initial: number) {
    let now = initial;
    const listeners = new Set<() => void>();
    return {
        read: () => now,
        subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
        set(next: number) {
            if (next !== now) {
                now = next;
                listeners.forEach(fn => fn());
            }
        },
    };
}
type TimerClock = ReturnType<typeof timerClock>;
function shownSeconds(mode: TimerMode, phase: TimerPhase, elapsed: number, direction: TimerCountDirection) {
    return mode === "stopwatch" ? elapsed : direction === "elapsed" ? Math.max(0, phase.length - phase.left) : phase.left;
}
function TimerDigits({ source, run, options, mode, face, direction }: {
    source: TimerClock;
    run: Run;
    options: ToolOptions;
    mode: TimerMode;
    face: TimerFace;
    direction: TimerCountDirection;
}) {
    const now = useSyncExternalStore(source.subscribe, source.read, source.read);
    const elapsed = run ? timerRunElapsed(run, now) : 0;
    const phase = timerPhase(options, elapsed);
    const done = !!run && run.until !== null && elapsed >= run.until - run.at;
    const seconds = done && direction === "remaining" && mode !== "stopwatch" ? 0 : shownSeconds(mode, phase, elapsed, direction);
    const progress = mode === "stopwatch" || !phase.length ? null : done ? 1 : 1 - phase.left / phase.length;
    return <TimerFaceDigits face={face} seconds={seconds} classic={clock(seconds)} progress={progress} rest={!!run && phase.phase === "rest"} description={mode === "stopwatch" || direction === "elapsed" ? "elapsed" : "remaining"}/>;
}
export default function TimerBody({ wkey }: {
    wkey: string;
}) {
    const widget = useWidget();
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const audioOwner = widget?.id ?? wkey;
    useEffect(() => () => hush(audioOwner), [audioOwner]);
    const toolId = instanceOf(wkey);
    const inRef = toolOf(wkey) ?? legacyRef("timer");
    const [firstCopy] = useState(() => shownToolCopy("timer", inRef)?.data ?? null);
    const [awaitingRead, setAwaitingRead] = useState(!!firstCopy);
    const awaitingReadRef = useRef(awaitingRead);
    awaitingReadRef.current = awaitingRead;
    const canEdit = !awaitingRead && !isPublicView() && (widget?.canEdit ?? true);
    const canConfigure = canEdit && !widget?.foreign && spaceAccess().access === "owner";
    const storedPreset = useToolPreset(toolId) ?? (inRef.startsWith("preset:") ? inRef.slice(7) : null);
    const options = useToolOptions("timer", inRef, (firstCopy?.tool as {
        options?: ToolOptions;
    } | undefined)?.options ?? { mode: "countdown", seconds: 300 });
    const { opts, receiveOptions, version: optionsVersion, settled: optionsSettled } = options;
    const preset = storedPreset === "custom" ? opts.basedOn ?? storedPreset : storedPreset;
    const calm = preset === "meditation";
    const [run, setRun] = useState<Run>(() => (firstCopy?.run as Run) ?? null);
    const [today, setToday] = useState(() => Number(firstCopy?.today) || 0);
    const [count, setCount] = useState(() => Number(firstCopy?.count) || 0);
    const [loaded, setLoaded] = useState(!!firstCopy);
    const [loadFailed, setLoadFailed] = useState(false);
    const [sessions, setSessions] = useState<{
        at: number;
        value: number | null;
    }[]>(() => (firstCopy?.sessions as {
        at: number;
        value: number | null;
    }[]) ?? []);
    const [recentOpen, setRecentOpen] = useState(false);
    const recentId = useId();
    const [page, setPage] = useState<"main" | "history" | "stats">("main");
    const [range, setRange] = useState<RangeId>("30d");
    const [pages, setPages] = useState<Summary | null>(null);
    const [pagesFailed, setPagesFailed] = useState(false);
    const [removed, setRemoved] = useState<Entry | null>(null);
    const [restoring, setRestoring] = useState(false);
    const restoringRef = useRef(false), removing = useRef(new Set<string>());
    const undoBefore = useRef<Set<string> | null>(null);
    const [undoUncertain, setUndoUncertain] = useState(false);
    const [savedSession, setSavedSession] = useState<number | null>(null);
    const online = useOnline();
    useEffect(() => {
        if (!removed || restoring || undoUncertain)
            return;
        const timeout = window.setTimeout(() => setRemoved(null), 8000);
        return () => window.clearTimeout(timeout);
    }, [removed, restoring, undoUncertain]);
    const [query, setQuery] = useState("");
    const [err, setErr] = useState<string | null>(null);
    useMessageCard(err, () => setErr(null));
    const loadCard = useTrouble("load"), pagesCard = useTrouble("pages"), everLoaded = useRef(!!firstCopy);
    const [busy, setBusy] = useState(false);
    const setupDraft = useRef<TimerSetupDraft | null>(null);
    const [transition, setTransition] = useState<"pause" | "resume" | null>(null);
    const transitionTimer = useRef(0);
    useEffect(() => () => window.clearTimeout(transitionTimer.current), []);
    const starting = useRef(false);
    const tprefs = useToolPrefs().timer;
    const [soundPick, setSoundPick] = useState<boolean | null>(null);
    const sound = soundPick ?? tprefs.sound;
    const [audioBlocked, setAudioBlocked] = useState(false);
    const [alertInfoOpen, setAlertInfoOpen] = useState(false);
    const alertHintId = useId();
    const [now, setParentNow] = useState(() => Math.floor(Date.now() / 1000));
    const [displayClock] = useState(() => timerClock(now));
    const [fullStyle, setFullStyle] = useState<ReturnType<typeof timerFullscreenStyle> | null>(null);
    const fullElement = useRef<HTMLDivElement>(null);
    const fullOpener = useRef<HTMLButtonElement | null>(null);
    const setNow = useCallback((time: number) => { displayClock.set(time); setParentNow(time); }, [displayClock]);
    const openFull = (event: React.MouseEvent<HTMLButtonElement>) => {
        fullOpener.current = event.currentTarget;
        const style = timerFullscreenStyle(event.currentTarget);
        flushSync(() => { setFullStyle(style); setNow(Math.floor(Date.now() / 1000)); });
        requestTimerFullscreen(fullElement.current);
    };
    const exitFull = useCallback(() => {
        setFullStyle(null);
        requestAnimationFrame(() => fullOpener.current?.focus({ preventScroll: true }));
    }, []);
    const clockVisible = !!fullStyle || (widget?.visible ?? widget?.active ?? true);
    const clockVisibleRef = useRef(clockVisible);
    clockVisibleRef.current = clockVisible;
    useEffect(() => {
        if (clockVisible && !document.hidden)
            setNow(Math.floor(Date.now() / 1000));
    }, [clockVisible, setNow]);
    const alive = useRef(true);
    const mode: TimerMode = opts.mode ?? "countdown";
    const face = timerFaceOf(opts.face);
    const direction = timerCountDirectionOf(opts.countDirection);
    const directionRef = useRef(direction);
    directionRef.current = direction;
    const quickChoices = useMemo(() => timerQuickChoices(mode, preset), [mode, preset]);
    const unlock = () => {
        if (calm)
            bell(0, audioOwner);
        else
            beep(0, 880, audioOwner);
        if (!audio) {
            setAudioBlocked(true);
            return;
        }
        void audio.resume().then(() => setAudioBlocked(audio?.state !== "running"), () => setAudioBlocked(true));
    };
    const root = useRef<HTMLDivElement>(null);
    const refocus = useRef(false);
    const keepFocus = useCallback(() => { refocus.current = !!(fullElement.current ?? root.current)?.contains(document.activeElement); }, []);
    useLayoutEffect(() => {
        if (!refocus.current)
            return;
        refocus.current = false;
        const target = fullElement.current ?? root.current;
        if (target && !target.contains(document.activeElement))
            target.focus({ preventScroll: true });
    }, [run]);
    const body = useRef<HTMLDivElement>(null);
    const fitDial = useCallback(() => {
        const el = body.current, box = root.current;
        if (!el || !el.clientWidth)
            return;
        const dial = el.querySelector<HTMLElement>(".wm-dial"), action = el.querySelector<HTMLElement>(".wm-controls");
        if (!dial || !action)
            return;
        if (el.style.getPropertyValue("--wm-dial-max"))
            el.style.removeProperty("--wm-dial-max");
        if (box?.hasAttribute("data-tight"))
            box.removeAttribute("data-tight");
        const clear = el.closest(".tw.tw-mobile:not(.tw-public) .widget-host[data-bar-active]") ? parseFloat(getComputedStyle(el).scrollPaddingBottom) || 0 : 0;
        const over = () => {
            return action.getBoundingClientRect().bottom + el.scrollTop - el.getBoundingClientRect().top - el.clientHeight + clear + 8;
        };
        const shrink = (floor: number) => {
            const by = over();
            if (by <= 0)
                return false;
            el.style.setProperty("--wm-dial-max", `${Math.max(floor, Math.floor(dial.getBoundingClientRect().width - by * dial.offsetWidth / Math.max(1, dial.offsetHeight)))}px`);
            return true;
        };
        const all = el.scrollHeight - el.clientHeight;
        if (all <= 0 && over() <= 0)
            return;
        const roomy = Math.floor(dial.getBoundingClientRect().width - all * dial.offsetWidth / Math.max(1, dial.offsetHeight));
        if (all > 0 && roomy >= DIAL_ROOMY) {
            el.style.setProperty("--wm-dial-max", `${roomy}px`);
            return;
        }
        if (shrink(DIAL_MIN) && box && over() > 0) {
            box.setAttribute("data-tight", "");
            el.style.removeProperty("--wm-dial-max");
            shrink(DIAL_TIGHT);
        }
    }, []);
    const [reload, setReload] = useState(0);
    const syncKey = useMemo(() => listKey("timer", inRef), [inRef]);
    const origin = useRef<string | null>(null);
    const writing = useRef(false);
    const queued = useRef(false);
    const writeVersion = useRef(0);
    const refresh = useCallback(() => {
        if (writing.current) {
            queued.current = true;
            return;
        }
        setReload((n) => n + 1);
    }, []);
    const finishWrite = useCallback(() => {
        writing.current = false;
        if (!alive.current)
            return;
        setBusy(false);
        if (queued.current) {
            queued.current = false;
            setReload(n => n + 1);
        }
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
        act({ do: "read", tool: "timer", in: inRef, data: { tz: tz() } }, ctl.signal).then((r) => {
            if (!alive.current || ctl.signal.aborted || version !== writeVersion.current || writing.current || starting.current)
                return;
            if (r) {
                const t = r.data.tool as {
                    options?: ToolOptions;
                } | undefined;
                if (t?.options)
                    receiveOptions(t.options, settingsVersion);
                setRun((r.data.run as Run) ?? null);
                setToday(Number(r.data.today) || 0);
                setCount(Number(r.data.count) || 0);
                setLoaded(true);
                setLoadFailed(false);
                setAwaitingRead(false);
                rememberToolCopy("timer", inRef, r.data);
                setSessions((r.data.sessions as {
                    at: number;
                    value: number | null;
                }[]) ?? []);
                setNow(Math.floor(Date.now() / 1000));
                everLoaded.current = true;
                loadCard(null);
            }
            else if (!everLoaded.current || awaitingReadRef.current) {
                if (!everLoaded.current)
                    setLoadFailed(true);
                loadCard({ text: loadTrouble("timer"), retry: refresh });
            }
        });
        return () => { alive.current = false; ctl.abort(); };
    }, [inRef, reload, receiveOptions, optionsVersion, loadCard, refresh]);
    useEffect(() => {
        if (page === "main")
            return;
        setPages(null);
        setPagesFailed(false);
        const ctl = new AbortController();
        act({ do: "read", tool: "timer", in: inRef, data: { tz: tz(), timeZone: timeZone(), range, insights: true } }, ctl.signal).then((r) => {
            if (ctl.signal.aborted)
                return;
            if (r?.data.pages) {
                setPages(r.data.pages as Summary);
                pagesCard(null);
            }
            else {
                setPagesFailed(true);
                pagesCard({ text: loadTrouble("history"), retry: refresh });
            }
        });
        return () => { ctl.abort(); pagesCard(null); };
    }, [page, range, inRef, reload, pagesCard, refresh]);
    const exportRange = (entries: Entry[]) => {
        const rows = entries.map((e) => [csvTime(e.at), Math.round((e.value ?? 0) * 60)]);
        downloadText("timer-sessions.csv", csvText([["Finished at", "Seconds"], ...rows]), "text/csv;charset=utf-8");
    };
    const dropSession = async (e: Entry) => {
        if (!canEdit || removing.current.has(e.id) || restoringRef.current || removing.current.size)
            return;
        removing.current.add(e.id);
        const r = await act({ do: "remove", tool: "timer", in: inRef, data: { match: e.id } });
        removing.current.delete(e.id);
        if (!alive.current)
            return;
        if (!r) {
            setErr(offlineOr("Couldn’t remove that session. Try again."));
            return;
        }
        const receipt = r.data.entry as Entry | undefined;
        undoBefore.current = null;
        setUndoUncertain(false);
        setRemoved(receipt ?? { ...e, value: (e.value ?? 0) * 60 });
        notifyList(syncKey, origin.current);
        refresh();
    };
    const restoreSession = async () => {
        if (!removed || restoringRef.current || !canEdit)
            return;
        restoringRef.current = true;
        setRestoring(true);
        const before = await act({ do: "read", tool: "timer", in: inRef, data: { tz: tz() } });
        if (!alive.current) {
            restoringRef.current = false;
            return;
        }
        const rows = before?.data.sessions as Entry[] | undefined;
        let restored = false;
        if (rows && undoBefore.current) {
            restored = rows.some(e => !undoBefore.current!.has(e.id) && e.at === removed.at && e.value === removed.value && e.tag === removed.tag);
        }
        if (!restored && rows && !undoUncertain) {
            undoBefore.current = new Set(rows.map(e => e.id));
            const r = await act({ do: "add", tool: "timer", in: inRef, data: { seconds: removed.value, at: removed.at, tag: removed.tag } });
            restored = !!r;
            if (!restored && alive.current)
                setUndoUncertain(true);
        }
        restoringRef.current = false;
        if (!alive.current)
            return;
        setRestoring(false);
        if (restored) {
            setRemoved(null);
            setUndoUncertain(false);
            notifyList(syncKey, origin.current);
            refresh();
        }
        else
            setErr(offlineOr(rows ? "Couldn’t confirm Undo. Check history, or use Check undo to look for the restored session." : "Couldn’t read history. Try Undo again when connected."));
    };
    const pageIcon = (id: "history" | "stats", name: string) => <button type="button" data-view-control className="tf-tool" aria-pressed={page === id} aria-label={name} title={page === id ? `Close ${name.toLowerCase()}` : name} onClick={() => setPage(page === id ? "main" : id)}><WIcon d={CHROME[id]}/></button>;
    const paused = !!run && timerIsPaused(run);
    const elapsed = run ? timerRunElapsed(run, now) : 0;
    const countdownSeconds = run && mode === "countdown" && run.until !== null ? run.until - run.at : opts.seconds;
    const { work, rest, focus, break: breakSeconds, rounds } = opts;
    const clockOptions = useMemo(() => ({ mode, seconds: countdownSeconds, work, rest, focus, break: breakSeconds, rounds }), [mode, countdownSeconds, work, rest, focus, breakSeconds, rounds]);
    const phase: TimerPhase = timerPhase(clockOptions, elapsed);
    const whole = timerLength(clockOptions);
    const complete = !!run && run.until !== null && elapsed >= run.until - run.at;
    const ticking = !!run && !paused && !complete;
    const wantsWake = !awaitingRead && ticking && (tprefs.awake || !!fullStyle);
    useEffect(() => {
        if (!wantsWake)
            return;
        type Lock = {
            release: () => Promise<void>;
        };
        const wake = (navigator as Navigator & {
            wakeLock?: {
                request: (kind: "screen") => Promise<Lock>;
            };
        }).wakeLock;
        if (!wake)
            return;
        let lock: Lock | null = null, live = true, pending = false;
        const take = () => {
            if (document.visibilityState !== "visible") {
                void lock?.release().catch(() => { });
                lock = null;
                return;
            }
            if (pending || lock)
                return;
            pending = true;
            wake.request("screen").then((l) => {
                if (live && document.visibilityState === "visible")
                    lock = l;
                else
                    void l.release().catch(() => { });
                (l as Lock & EventTarget).addEventListener?.("release", () => {
                    if (lock === l)
                        lock = null;
                }, { once: true });
            }, () => { }).finally(() => { pending = false; });
        };
        take();
        document.addEventListener("visibilitychange", take);
        return () => { live = false; document.removeEventListener("visibilitychange", take); void lock?.release().catch(() => { }); };
    }, [wantsWake]);
    const titleElapsed = run ? timerRunElapsed(run, displayClock.read()) : 0;
    const tabTitle = !awaitingRead && ticking && tprefs.tabTitle ? `${clock(shownSeconds(mode, timerPhase(clockOptions, titleElapsed), titleElapsed, direction))} · ${widgetLabel(toolId ? `timer:${toolId}` : "timer", MODE_NAME[mode])}` : null;
    const titleOwner = widget?.id ?? wkey;
    useEffect(() => { setTimerTitle(titleOwner, tabTitle); }, [titleOwner, tabTitle]);
    useEffect(() => () => setTimerTitle(titleOwner, null), [titleOwner]);
    const start = async () => {
        if (!canEdit || !loaded || writing.current || starting.current)
            return;
        unlock();
        if (sound) {
            if (calm)
                bell(meditationBells()[0], audioOwner);
            else
                beep(1, 740, audioOwner);
        }
        setErr(null);
        setBusy(true);
        starting.current = true;
        const saved = await optionsSettled();
        starting.current = false;
        if (!alive.current) {
            setBusy(false);
            return;
        }
        if (!saved) {
            setBusy(false);
            return;
        }
        writeVersion.current += 1;
        writing.current = true;
        const r = await act({ do: "start", tool: "timer", in: inRef, data: {} });
        finishWrite();
        if (!alive.current)
            return;
        if (r) {
            const startedTool = r.data.tool as {
                options?: ToolOptions;
            } | undefined;
            if (startedTool?.options)
                receiveOptions(startedTool.options, optionsVersion.current);
            keepFocus();
            setSavedSession(null);
            setRun((r.data.run as Run) ?? null);
            setNow(Math.floor(Date.now() / 1000));
            notifyList(syncKey, origin.current);
        }
        else {
            setErr(offlineOr("Couldn’t start the timer. It may already be running in another window."));
            refresh();
        }
    };
    const stop = useCallback(async () => {
        if (!canEdit || !run || writing.current)
            return;
        writeVersion.current += 1;
        writing.current = true;
        setErr(null);
        setBusy(true);
        await optionsSettled();
        const r = await act({ do: "stop", tool: "timer", in: inRef, data: { runId: timerRunId(run), revision: run.revision ?? 0 } });
        finishWrite();
        if (!alive.current)
            return;
        if (r) {
            keepFocus();
            setRun(null);
            setSavedSession((r.data.entry as Entry | undefined)?.value ?? timerRunElapsed(run, Date.now() / 1000));
            notifyList(syncKey, origin.current);
            refresh();
        }
        else {
            setErr(offlineOr("Couldn’t confirm Stop. Refreshing the current session; try again if needed."));
            refresh();
        }
    }, [canEdit, run, inRef, syncKey, refresh, finishWrite, keepFocus, optionsSettled]);
    const pauseOrResume = async () => {
        if (!canEdit || !run || writing.current)
            return;
        const verb = timerIsPaused(run) ? "resume" : "pause";
        writeVersion.current += 1;
        writing.current = true;
        setBusy(true);
        setErr(null);
        window.clearTimeout(transitionTimer.current);
        transitionTimer.current = window.setTimeout(() => setTransition(verb), SLOW_SAVE_MS);
        if (verb === "resume") {
            unlock();
            if (sound && !calm)
                beep(1, 740, audioOwner);
        }
        await optionsSettled();
        const r = await act({ do: verb, tool: "timer", in: inRef, data: { runId: timerRunId(run), revision: run.revision ?? 0 } });
        window.clearTimeout(transitionTimer.current);
        finishWrite();
        if (!alive.current)
            return;
        setTransition(null);
        if (r) {
            const currentTool = r.data.tool as {
                options?: ToolOptions;
            } | undefined;
            if (currentTool?.options)
                receiveOptions(currentTool.options, optionsVersion.current);
            setRun((r.data.run as Run) ?? null);
            setNow(Math.floor(Date.now() / 1000));
            notifyList(syncKey, origin.current);
        }
        else {
            setErr(offlineOr(`Couldn’t confirm ${verb === "pause" ? "Pause" : "Resume"}. Refreshing the shared timer; try again if needed.`));
            refresh();
        }
    };
    const alarmed = useRef(new Set<string>()), attempted = useRef(new Set<string>());
    useEffect(() => {
        if (awaitingRead || !run || timerIsPaused(run))
            return;
        const deadline = timerRunDeadline(run), runId = timerRunId(run);
        const attempt = `${runId}:${run.revision ?? 0}`;
        let previous = Math.floor(Date.now() / 1000);
        let previousPhase = timerPhase(clockOptions, timerRunElapsed(run, previous));
        let previousCount = "", first = true;
        const tick = () => {
            const t = Math.floor(Date.now() / 1000);
            const elapsedAt = timerRunElapsed(run, t);
            const at = timerPhase(clockOptions, elapsedAt);
            const key = `${at.round}:${at.phase}`;
            const done = deadline !== null && t >= deadline;
            const afterShown = shownSeconds(mode, at, elapsedAt, directionRef.current);
            if ((!document.hidden && clockVisibleRef.current) || done) {
                displayClock.set(t);
                const beforeShown = shownSeconds(mode, previousPhase, timerRunElapsed(run, previous), directionRef.current);
                if (first || done || key !== `${previousPhase.round}:${previousPhase.phase}` ||
                    (clock(beforeShown).length > 5) !== (clock(afterShown).length > 5))
                    setParentNow(t);
            }
            if (tprefs.tabTitle && (!document.hidden || done))
                setTimerTitle(titleOwner, done ? null : `${clock(afterShown)} · ${widgetLabel(toolId ? `timer:${toolId}` : "timer", MODE_NAME[mode])}`);
            first = false;
            const fresh = t - previous >= 0 && t - previous <= 2;
            if (fresh && sound && canEdit && !calm && tprefs.phaseSound && `${previousPhase.round}:${previousPhase.phase}` !== key && !at.done)
                beep(1, at.phase === "work" ? 740 : 520, audioOwner);
            const second = `${key}:${at.left}`;
            if (fresh && sound && canEdit && !calm && tprefs.countIn && mode !== "stopwatch" && at.left > 0 && at.left <= 3 && previousCount !== second) {
                previousCount = second;
                beep(1, 520, audioOwner);
            }
            previous = t;
            previousPhase = at;
            if (deadline !== null && t >= deadline) {
                if (!alarmed.current.has(runId)) {
                    alarmed.current.add(runId);
                    if (sound && canEdit && t - deadline <= 60) {
                        if (calm)
                            bell(meditationBells()[1], audioOwner);
                        else
                            beep(3, 880, audioOwner);
                    }
                }
                if (canEdit && online && !attempted.current.has(attempt) && !writing.current) {
                    attempted.current.add(attempt);
                    void stop();
                }
            }
        };
        let id = 0;
        const schedule = () => {
            clearTimeout(id);
            const time = Date.now();
            if (deadline !== null && Math.floor(time / 1000) >= deadline &&
                (!canEdit || !online || attempted.current.has(attempt)))
                return;
            const phaseCues = sound && canEdit && !calm && mode !== "stopwatch" && (tprefs.phaseSound || tprefs.countIn);
            if (document.hidden && !phaseCues && deadline === null)
                return;
            const nextSecond = 1000 - time % 1000 + 5;
            const delay = document.hidden && !phaseCues && deadline !== null && time < deadline * 1000
                ? deadline * 1000 - time + 5 : nextSecond;
            id = window.setTimeout(() => { tick(); schedule(); }, delay);
        };
        const visibility = () => {
            if (!document.hidden) {
                first = true;
                tick();
            }
            schedule();
        };
        tick();
        schedule();
        document.addEventListener("visibilitychange", visibility);
        window.addEventListener("pageshow", visibility);
        return () => { window.clearTimeout(id); document.removeEventListener("visibilitychange", visibility); window.removeEventListener("pageshow", visibility); };
    }, [awaitingRead, run, stop, clockOptions, canEdit, sound, tprefs.phaseSound, tprefs.countIn, tprefs.tabTitle, mode, calm, audioOwner, online, displayClock, titleOwner, toolId]);
    useEffect(() => {
        const visible = () => {
            if (document.visibilityState === "visible") {
                setNow(Math.floor(Date.now() / 1000));
                refresh();
            }
        };
        document.addEventListener("visibilitychange", visible);
        window.addEventListener("pageshow", visible);
        window.addEventListener("online", visible);
        return () => { document.removeEventListener("visibilitychange", visible); window.removeEventListener("pageshow", visible); window.removeEventListener("online", visible); };
    }, [refresh]);
    const configure = (patch: Record<string, unknown>) => options.configure(patch, canConfigure && !run && !writing.current && !starting.current, () => notifyList(syncKey, origin.current));
    const configurePresentation = (patch: Pick<ToolOptions, "face" | "countDirection">) => options.configure(patch, canConfigure && loaded && !writing.current && !starting.current, () => notifyList(syncKey, origin.current));
    const configureFace = (next: TimerFace) => configurePresentation({ face: next });
    const toggleSound = () => {
        if (!sound) {
            unlock();
            if (calm)
                bell(1, audioOwner);
            else
                beep(1, 740, audioOwner);
        }
        else
            hush(audioOwner);
        setAlertInfoOpen(false);
        setSoundPick(!sound);
    };
    const shortcut = (e: React.KeyboardEvent) => {
        if (e.repeat || e.nativeEvent.isComposing || e.metaKey || e.ctrlKey || e.altKey)
            return;
        if (typingTarget(e.target))
            return;
        const key = e.key.toLowerCase();
        const take = () => { e.preventDefault(); e.stopPropagation(); };
        if (key === "m" && !fullStyle) {
            take();
            toggleSound();
            return;
        }
        if (!canEdit)
            return;
        if (key === " " || key === "enter") {
            if (controlTarget(e.target) || busy)
                return;
            if (run) {
                take();
                if (complete)
                    void stop();
                else
                    void pauseOrResume();
                return;
            }
            take();
            void start();
            return;
        }
        if (key === "s") {
            if (!run || busy)
                return;
            take();
            void stop();
            return;
        }
        if (key === "arrowleft" || key === "arrowright") {
            if (fullStyle || run || mode !== "countdown" || !canConfigure)
                return;
            const next = stepPreset(opts.seconds ?? 0, key === "arrowright" ? 1 : -1, quickChoices.map(c => c.options.seconds ?? 0));
            if (next === null)
                return;
            take();
            void configure({ seconds: next });
        }
    };
    const week = useMemo(() => {
        const out: {
            day: string;
            label: string;
            secs: number;
            today: boolean;
        }[] = [];
        const midnight = new Date();
        midnight.setHours(0, 0, 0, 0);
        for (let i = 6; i >= 0; i--) {
            const d = new Date(midnight);
            d.setDate(d.getDate() - i);
            const from = Math.floor(d.getTime() / 1000);
            const nextDay = new Date(d);
            nextDay.setDate(nextDay.getDate() + 1);
            const to = Math.floor(nextDay.getTime() / 1000);
            out.push({
                day: localKey(d),
                label: d.toLocaleDateString([], { weekday: "narrow" }),
                secs: sessions.filter((x) => x.at >= from && x.at < to).reduce((n, x) => n + (x.value ?? 0), 0),
                today: i === 0,
            });
        }
        return out;
    }, [sessions]);
    const weekMax = Math.max(...week.map((d) => d.secs), 1);
    const weekTotal = week.reduce((n, d) => n + d.secs, 0);
    const phaseName = complete ? "Finished" : phase.phase === "rest" ? (mode === "cycles" ? "Break" : "Rest") : mode === "cycles" ? "Focus" : mode === "intervals" ? "Work" : calm ? "Meditation" : MODE_NAME[mode];
    const phaseStatus = run ? `${paused ? "Paused · " : ""}${phaseName}${phase.rounds > 1 ? ` · Round ${phase.round} of ${phase.rounds}` : ""}` : "Ready";
    const stepKey = canConfigure && !run && !busy ? (mode === "countdown" ? "seconds" : mode === "cycles" ? "focus" : null) : null;
    const stepFrom = stepKey === "focus" ? opts.focus ?? 1500 : opts.seconds ?? 300;
    const less = stepKey ? stepMinute(stepFrom, -1) : null;
    const more = stepKey ? stepMinute(stepFrom, 1) : null;
    const step = (e: React.MouseEvent<HTMLButtonElement>, next: number | null, dir: 1 | -1) => {
        if (next === null || !stepKey)
            return;
        if (stepMinute(next, dir) === null && e.currentTarget === document.activeElement)
            root.current?.focus({ preventScroll: true });
        void configure({ [stepKey]: next });
    };
    const running = !!run;
    useLayoutEffect(() => {
        const el = body.current, box = root.current;
        if (!el || !box)
            return;
        const shell = navbarMotionRoot(el);
        const head = box.querySelector<HTMLElement>(".wm-head");
        let lastFit = "";
        const geometry = () => {
            const { width, height } = box.getBoundingClientRect();
            if (!width || !height)
                return "";
            const clear = el.closest(".tw.tw-mobile:not(.tw-public) .widget-host[data-bar-active]") ? getComputedStyle(el).scrollPaddingBottom : "";
            return [width, height, head?.offsetHeight, clear].join(":");
        };
        const fit = () => {
            if (body.current !== el || !el.isConnected)
                return;
            const before = geometry();
            if (!before || before === lastFit)
                return;
            fitDial();
            lastFit = before;
        };
        const cancelFit = afterBoardMotion(shell, fit, 1);
        if (typeof ResizeObserver === "undefined")
            return cancelFit;
        const observer = new ResizeObserver(() => { cancelFit(); fit(); });
        boardObserverPriority(observer, -.5, true);
        observer.observe(box);
        if (head)
            observer.observe(head);
        return () => { cancelFit(); observer.disconnect(); };
    }, [fitDial, page, loaded, mode, face, direction, canEdit, running, mobileHeader, recentOpen]);
    const timerControls = canEdit && (run ? <>
    {!complete && <Btn {...keepKeyboard} className="wm-btn" tone="primary" icon={paused ? SK.play : SK.pause} disabled={busy} aria-keyshortcuts="Space Enter" onClick={() => void pauseOrResume()}>
      {transition === "pause" ? "Pausing…" : transition === "resume" ? "Resuming…" : paused ? "Resume" : "Pause"}
    </Btn>}
    <Btn {...keepKeyboard} className="wm-btn" tone={complete ? "primary" : undefined} icon={complete ? SK.check : SK.stop} disabled={busy} aria-keyshortcuts="S" onClick={() => void stop()}>{complete ? busy ? "Saving session…" : "Save session" : "Stop"}</Btn>
  </> : <Btn {...keepKeyboard} className="wm-btn" tone="primary" icon={SK.play} disabled={busy || !loaded} aria-keyshortcuts="Space Enter" onClick={() => void start()}>{savedSession !== null ? "Start again" : "Start"}</Btn>);
    const fullButton = <IconBtn {...keepKeyboard} data-view-control className="wm-full-open wm-cluster-button" icon={CHROME.expand} label="Full screen" onClick={openFull}/>;
    const fullView = fullStyle && <TimerFullscreen host={fullElement} style={fullStyle} label={`${MODE_NAME[mode]} timer`} phase={phaseStatus} face={face} onFaceChange={canConfigure ? next => void configureFace(next) : undefined} faceDisabled={busy} onClose={exitFull} onShortcut={shortcut} error={err ?? (options.status === "failed" ? "Couldn’t save timer settings. Try again." : null)} controls={timerControls}>
    <TimerDigits source={displayClock} run={run} options={clockOptions} mode={mode} face={face} direction={direction}/>
  </TimerFullscreen>;
    if (isPublicView())
        return <div className="public-timer stu" aria-label={`${MODE_NAME[mode]} timer`} aria-busy={!loaded} inert={!!fullStyle}>
    {!loaded ? <p className="mk-note" role="status">{loadFailed ? loadTrouble("timer") : "Loading timer…"}</p> : <>
      <div className="public-timer-face">
        <div className="wm-head">{fullButton}</div>
        <div className="wm-dial" data-face={face}>
          <div className="wm-time" role="timer" aria-live="off"><TimerDigits source={displayClock} run={run} options={clockOptions} mode={mode} face={face} direction={direction}/></div></div>
      </div>
      {!run && <dl className="public-timer-summary">
        <div><dt>Today</dt><dd>{fmtSeconds(today)}</dd></div>
        <div><dt>Last 7 days</dt><dd>{fmtSeconds(weekTotal)}</dd></div>
        <div><dt>Total sessions</dt><dd>{count.toLocaleString()}</dd></div>
      </dl>}
    </>}
    {fullView}
  </div>;
    const alertHint = audioBlocked ? "Audio is blocked. Enable sound to hear timer alerts." : `Keep this browser open for alerts.${calm ? ` ${bellCountLabel(meditationBells()[0])} to begin, ${["", "one", "two", "three"][meditationBells()[1]]} to finish.` : ""}`;
    const mobileItems: ToolMoreItem[] = [
        ...(["history", "stats"] as const).map(id => ({ label: id === "history" ? "History" : "Stats", icon: CHROME[id], checked: page === id, onSelect: () => setPage(page === id ? "main" : id) })),
        ...(page === "history" && pages ? [{ label: "Range", submenu: (["7d", "30d", "90d", "365d"] as const).map(id => ({
                    label: id === "365d" ? "Last year" : `Last ${id.slice(0, -1)} days`, checked: range === id,
                    onSelect: () => { setPages(null); setPagesFailed(false); setRange(id); },
                })) }] : [])
    ];
    return (<ToolFrame kind="timer" toolId={toolId} mobileItems={mobileItems} aside={<>{pageIcon("history", "History")}{pageIcon("stats", "Stats")}</>} onBack={page === "main" ? undefined : () => setPage("main")} onHome={page === "main" ? undefined : () => setPage("main")} settings={canConfigure && loaded ? <>
        <TimerFacePicker face={face} disabled={busy} onChange={next => void configureFace(next)}/>
        {mode !== "stopwatch" && <div className="wm-display-settings wm-setup stu"><Choice label="Show time" value={direction} disabled={busy} onChange={value => void configurePresentation({ countDirection: timerCountDirectionOf(value) })}>
          <option value="remaining">Remaining</option><option value="elapsed">Elapsed</option>
        </Choice></div>}
        {run ? <div className="wm-locked-settings stu"><WIcon d={CHROME.info}/><span>Stop the current session to change the mode or duration.</span>
          {canEdit && <Btn {...keepKeyboard} className="wm-btn" disabled={busy} onClick={() => void stop()}>Stop session</Btn>}
        </div> : <Setup opts={opts} onChange={configure} draftRef={setupDraft}/>}
        <ToolSaveStatus status={options.status}/>
      </> : undefined}>
    {!loaded && page === "main" && (loadFailed ? <div className="wm-page-error stu"><p>{loadTrouble("timer")}</p><Btn onClick={() => { setLoadFailed(false); refresh(); }}>Try again</Btn></div> : <PanelLoader name="timer" delay/>)}
    {removed && <div className="wm-undo stu" role="status"><span>Session removed</span><Btn {...keepKeyboard} icon={SK.undo} disabled={restoring} onClick={() => void restoreSession()}>{restoring ? "Checking…" : undoUncertain ? "Check undo" : "Undo"}</Btn><IconBtn {...keepKeyboard} icon={SK.close} label="Dismiss undo" disabled={restoring} onClick={() => setRemoved(null)}/></div>}
    
    {page !== "main" ? (<div className="wm-pages wm-tk" data-bar-scroll="full" key={page}>
        {pages ? <Suspense fallback={<PanelLoader name={page === "history" ? "history" : "stats"} delay/>}>
          <TimerPages page={page} sum={pages} range={range} onRange={next => { setPages(null); setPagesFailed(false); setRange(next); }} today={localKey()} query={query} onQuery={setQuery} hideRange={mobileHeader} onExport={exportRange} onDrop={canEdit ? (e) => void dropSession(e) : undefined}/>
        </Suspense> : pagesFailed ? <div className="wm-page-error stu"><p>Couldn’t load {page === "history" ? "history" : "stats"}.</p><Btn onClick={refresh}>Try again</Btn></div> : <PanelLoader name={page === "history" ? "history" : "stats"} delay/>}
      </div>) : (<div className="wm stu" data-running={running || undefined} data-bar-root="" ref={root} tabIndex={0} role="group" aria-label={`${MODE_NAME[mode]} timer`} aria-busy={!loaded} inert={!!fullStyle} style={loaded ? undefined : { display: "none" }} aria-keyshortcuts={canEdit ? "Space Enter S M ArrowLeft ArrowRight" : "M"} onKeyDown={shortcut}>
      <div className="wm-head" data-bar-glass="">
        {sound && canEdit && mode !== "stopwatch" && <>
          <IconBtn {...keepKeyboard} data-view-control className="wm-alert-info" icon={CHROME.info} label={audioBlocked ? "Enable sound" : "Alert information"} title={alertHint} aria-describedby={alertHintId} aria-expanded={audioBlocked ? undefined : alertInfoOpen} onClick={() => audioBlocked ? unlock() : setAlertInfoOpen(open => !open)} onBlur={() => setAlertInfoOpen(false)}/>
          <span id={alertHintId} className={alertInfoOpen && !audioBlocked ? "wm-alert-tip" : "wm-sr-only"} role="tooltip">{alertHint}</span>
        </>}
        <IconBtn {...keepKeyboard} data-view-control className="wm-sound wm-cluster-button" icon={sound ? SK.sound : "M3 9h4l5-5v16l-5-5H3zM17 9l5 6M22 9l-5 6"} pressed={!sound} aria-keyshortcuts="M" label={sound ? "Sound on" : "Sound off"} onClick={toggleSound}/>
        {fullButton}
      </div>

      <div className="wm-body" data-bar-scroll="full" ref={body}>
        <span className="wm-sr-only" role="status">{phaseStatus}</span>
        {!run && (mode === "cycles" || mode === "intervals") && <p className="wm-sequence">{fmtSeconds(mode === "cycles" ? opts.focus ?? 1500 : opts.work ?? 20)} {mode === "cycles" ? "focus" : "work"}<span> · {fmtSeconds(mode === "cycles" ? opts.break ?? 300 : opts.rest ?? 10)} {mode === "cycles" ? "break" : "rest"}</span></p>}
        <div className="wm-dial-row">
          {stepKey && <button type="button" {...keepKeyboard} className="wm-step" aria-label="1 minute less" title="1 minute less" disabled={less === null} onClick={(e) => step(e, less, -1)}><WIcon d={SK.minus}/><small>1 min</small></button>}
          <div data-face={face} className={`wm-dial${run ? " live" : ""}${paused ? " paused" : ""}${run && phase.phase === "rest" ? " rest" : ""}`}>
            <div className="wm-time" role="timer" aria-live="off">
              <TimerDigits source={displayClock} run={run} options={clockOptions} mode={mode} face={face} direction={direction}/>
            </div>
          </div>
          {stepKey && <button type="button" {...keepKeyboard} className="wm-step" aria-label="1 minute more" title="1 minute more" disabled={more === null} onClick={(e) => step(e, more, 1)}><WIcon d={SK.plus}/><small>1 min</small></button>}
        </div>

        {!run && whole !== null && (mode !== "countdown" || direction === "elapsed") && <span className="wm-idle-length">{fmtSeconds(Math.min(TIMER_MAX_SECONDS, whole))} total</span>}
        {canEdit && <div className="wm-controls">{timerControls}</div>}
        {!run && savedSession !== null && <span className="wm-run-status" role="status">{fmtSeconds(savedSession)} saved to history</span>}
        
        {mode === "stopwatch" && <TimerLaps inRef={inRef} run={run} canEdit={canEdit}/>}

        {canConfigure && !run && !!quickChoices.length && (<div className="wm-presets" role="group" aria-label="Timer routines">
            {quickChoices.map(choice => {
                    const selected = Object.entries(choice.options).every(([key, value]) => opts[key as keyof ToolOptions] === value);
                    return <button key={choice.id} {...keepKeyboard} type="button" className={`wm-f${selected ? " on" : ""}`} disabled={busy} aria-pressed={selected} onClick={() => void configure(choice.options)}>{choice.name.replace(/^(Pomodoro|Focus|Intervals|Tabata) · /, "")}</button>;
                })}
          </div>)}
        
        {!run && (!loaded ? <p className="wm-history wm-history-none" aria-hidden="true" style={{ visibility: "hidden" }}>Recent sessions</p>
                : !sessions.length ? <p className="wm-history wm-history-none">No sessions yet</p>
                    : <div className="wm-history">
          <button {...keepKeyboard} className="wm-history-toggle" type="button" data-view-control aria-expanded={recentOpen} aria-controls={recentId} onClick={() => setRecentOpen(open => !open)}><WIcon d={CHROME.chevron}/><span>Recent sessions · {sessions.length}</span></button>
          <div id={recentId} hidden={!recentOpen}>
            <Btn {...keepKeyboard} data-view-control onClick={() => downloadText("timer-sessions.csv", csvText([["Finished at", "Seconds"], ...sessions.map(s => [csvTime(s.at), s.value])]), "text/csv;charset=utf-8")}>Export loaded sessions</Btn>
            <ol>{[...sessions].reverse().map((s, index) => <li key={`${s.at}:${index}`}><time dateTime={new Date(s.at * 1000).toISOString()}>{new Date(s.at * 1000).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</time><b>{fmtSeconds(s.value ?? 0)}</b></li>)}</ol>
          </div>
        </div>)}
      </div>

      
      
      {!run && <><div className="wm-week" data-bar-glass="" role="img" aria-label={week.map(d => `${d.label}: ${fmtSeconds(d.secs)}`).join(", ")}>
        {week.map((d) => (<span key={d.day} className="wm-wbar" title={`${d.label} · ${d.secs ? fmtSeconds(d.secs) : "nothing"}`}>
            <i style={{ height: `${Math.max(2, (d.secs / weekMax) * 100)}%` }}/>
            <small className={d.today ? "on" : ""}>{d.label}</small>
          </span>))}
      </div>

      <div className="wm-foot" data-bar-glass="">
        
        <span role="status">{options.slow ? "Saving…" : today ? `${fmtSeconds(today)} today` : "Nothing today"}</span>
        
        <span>{count ? `${weekTotal ? `${fmtSeconds(weekTotal)} in 7 days · ` : ""}${count} ${count === 1 ? "session" : "sessions"} in all` : ""}</span>
      </div></>}
    </div>)}
    {fullView}
    </ToolFrame>);
}

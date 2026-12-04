"use client";
import { visibleInterval } from "../../visible-work.ts";
import AlertStatus from "./AlertStatus.tsx";
import { EditorNotice } from "../EditorNotice.tsx";
import { AlertPicker, RepeatDetails, OccurrenceHistory } from "./options.tsx";
import { alertLeads, scheduleWords, type ReminderItem as Item, type RepeatRule } from "./schedule.ts";
import { inputImageFile, inputSent, inputQueued, inputRefused, useUniversalReceiver } from "../../universal-input.tsx";
import { isGuest, openGate } from "../../../../../local/adapters/unit_ea991d43e61385a6.ts";
import { cachedList, rememberList, queueListAdd, subscribeListQueue, takeListRejection } from "../../list-add-queue.ts";
import { me as listAccount } from "../../../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { compareReminders, moveReminder } from "../../reminder-order.ts";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { toolOf } from "../../modules.ts";
import { instanceOf, legacyRef, reminderDefaults, type ToolOptions } from "../../tools.ts";
import { ToolSaveStatus, useToolOptions } from "../useToolOptions.tsx";
import { ReminderSettings } from "../../KindSettings.tsx";
import { parseWhen, parseWhenFirst } from "../../items.ts";
import { listKey, notifyList, subscribeList } from "../../list-sync.ts";
import { act, dragAct, tz } from "../tools-api.ts";
import { useLocalDraft } from "../../draft-store.ts";
import { currentNamespace } from "../../persist.ts";
import { useUndo } from "../undo.tsx";
import { ToolFrame } from "../ToolFrame.tsx";
import { isPublicView } from "../../public/public-mode.ts";
import { useWidget, focusToolForDrag } from "../../widget-context.tsx";
import { isOffline, loadTrouble, offlineOr, useMessageCard, useTrouble } from "../../tool-alert.tsx";
import { WIcon } from "../../WIcon.tsx";
import { CHROME, MENU_ICON } from "../../icons.ts";
import { MenuIcon } from "../../MenuIcon.tsx";
import { positionPanelPopover } from "../../panel-popover.ts";
import { DateTimeField } from "../../DateTimeField.tsx";
import { toYmd } from "../../DatePicker.tsx";
import ToolSearch from "../ToolSearch.tsx";
import { ToolHeaderSearch, type ToolMoreItem } from "../ToolMoreMenu.tsx";
import { positionTreeCopy, useTreeDrag, type TreeDestination, type TreeDragOptions } from "../useTreeDrag.ts";
import type { TreeDrop } from "../../tree-drag.ts";
import { isSharedSpace, whoIs } from "../../space-access.ts";
import { REMINDER_REPEATS, REPEAT_WORDS, REMINDER_EVERY_MAX, everyOf, isReminderRepeat, repeatText, takesEvery, type ReminderRepeat } from "../../list-data.ts";
import { csvText, csvTime, downloadText } from "../../tool-experience.ts";
import { GROUP_ORDER, GROUP_TITLE, groupOf, shortWhen, snoozeChoices, readReminder, splitTimes, toLocalInput, fromLocalInput, whenText, clockOf, hasClock, hmParts, dayOnly, dayStateOf, dayWords, type DayState, type Group } from "./when.ts";
import { daysUntil, countdown, figureOf, leadWords, nicheOf, readExtras, since, summaryOf, yearWords, type Niche } from "./niches.ts";
import { playChime, useToolPrefs } from "../../tool-prefs.ts";
import { setDueCount } from "../../tab-title.ts";
import { ReminderCalendar, type ReminderRowDrag } from "./calendar.tsx";
import "./reminders.css";
import PanelLoader from "../../PanelLoader.tsx";
import ListImages, { uploadListPicture } from "../ListImages.tsx";
import { ToolComposer as KeyboardAwareComposer, ToolComposerOptions } from "../ToolComposer.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { useFieldErrors } from "../../field-errors.tsx";
import { once, revealSoon } from "../reveal.ts";
import { ButtonRow } from "../studio/Studio.tsx";
const HOLD_MS = 1200;
const REPEAT_ICON = "M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3";
const SNOOZE_ICON = "M12 7v5l3 2M5 3 2 6M19 3l3 3M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z";
const MORE_ICON = "M5 12h.01M12 12h.01M19 12h.01";
const SKIP_ICON = "M7 12h10";
const VIEW_ICONS = { list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01", calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2" } as const;
type Tool = {
    id: string;
    name: string;
    preset: string;
};
const slotOf = (it: Item, now: number) => it.anchor ?? it.dueAt ?? it.doneAt ?? now;
export default function RemindersBody({ wkey }: {
    wkey: string;
}) {
    const toolId = instanceOf(wkey);
    const [attaching, setAttaching] = useState<string | null>(null);
    const attachImages = (id: string) => {
        if (isGuest()) {
            openGate("signup", "pictures");
            return;
        }
        setAttaching(id);
    };
    const inRef = toolOf(wkey) ?? legacyRef("reminders");
    const widget = useWidget();
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const canEdit = widget?.canEdit ?? true;
    const active = widget?.active ?? true;
    const local_3e860f41a5ea = isSharedSpace();
    const [firstCopy] = useState(() => !isPublicView() && !isGuest() && listAccount() && inRef ? cachedList(listAccount(), "reminder", inRef) : null);
    const firstTool = firstCopy?.tool as (Tool & {
        options?: ToolOptions;
    }) | undefined;
    const [items, setItems] = useState<Item[] | null>(() => firstCopy ? (firstCopy.items as Item[]).filter(it => !it.parentId) : null);
    const [tool, setTool] = useState<Tool | null>(() => firstTool?.id ? firstTool : null);
    const { opts, receiveOptions, configure: saveOptions, status: optionStatus, version: optionVersion } = useToolOptions("reminder", inRef, firstTool?.options ?? {});
    const imagesOn = !!opts.features?.includes("images");
    const [err, setErr] = useState<string | null>(null);
    useMessageCard(err, () => setErr(null));
    const loadCard = useTrouble("load"), everLoaded = useRef(!!firstCopy);
    const niche = nicheOf(tool?.preset);
    const [nowS, setNowS] = useState(() => Math.floor(Date.now() / 1000));
    const [query, setQuery] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const searchToggle = useRef<HTMLButtonElement>(null);
    const [editing, setEditing] = useState<string | null>(null);
    const [doneOpen, setDoneOpen] = useState(false);
    const [ticked, setTicked] = useState<ReadonlyMap<string, boolean>>(new Map());
    const [holding, setHolding] = useState<ReadonlySet<string>>(new Set());
    const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
    const prefs = useToolPrefs().reminder;
    const [mh, mm] = hmParts(prefs.morning);
    const morningOf = (day: Date) => { const d = new Date(day); d.setHours(mh, mm, 0, 0); return Math.floor(d.getTime() / 1000); };
    const viewKey = `itsha_reminders_view_${inRef}`;
    const [view, setViewState] = useState<"list" | "calendar">(() => {
        try {
            const v = localStorage.getItem(viewKey);
            return v === "calendar" || v === "list" ? v : prefs.view;
        }
        catch {
            return prefs.view;
        }
    });
    const setView = (v: "list" | "calendar") => {
        setViewState(v);
        try {
            localStorage.setItem(viewKey, v);
        }
        catch { }
    };
    const [month, setMonth] = useState(() => new Date());
    const [pickedDay, setPickedDay] = useState<{
        key: string;
        day: Date;
    } | null>(null);
    const { arm: armUndo, node: undoNode } = useUndo();
    const alive = useRef(true), writeLock = useRef(false), writeVersion = useRef(0), held = useRef(0);
    const listRef = useRef<HTMLDivElement>(null);
    const draftRef = useRef("");
    const queueAccount = listAccount(), queueTool = tool?.id ?? inRef ?? "";
    const [reload, setReload] = useState(0);
    const refresh = useCallback(() => setReload((n) => n + 1), []);
    const syncKey = useMemo(() => listKey("reminder", inRef), [inRef]);
    const origin = useRef<string | null>(null);
    useEffect(() => { const sub = subscribeList(syncKey, refresh, widget?.id); origin.current = sub.origin; return () => { origin.current = null; sub.off(); }; }, [syncKey, refresh, widget?.id]);
    useEffect(() => {
        alive.current = true;
        const ctl = new AbortController(), version = writeVersion.current, optionsRead = optionVersion.current;
        const cached = !everLoaded.current && !isPublicView() && !isGuest() && queueAccount ? cachedList(queueAccount, "reminder", queueTool) : null;
        if (cached && !everLoaded.current) {
            setItems(old => [...(cached.items as Item[]), ...(old ?? []).filter(row => row.id.startsWith("tmp_"))]);
            const t = cached.tool as Tool & {
                options?: ToolOptions;
            };
            if (t?.id)
                setTool(t);
            if (t?.options)
                receiveOptions(t.options, optionsRead);
            everLoaded.current = true;
        }
        void (async () => {
            let r = null;
            for (let attempt = 0; attempt < 3 && !r && !ctl.signal.aborted; attempt++) {
                if (attempt && isOffline())
                    break;
                if (attempt)
                    await new Promise((done) => setTimeout(done, 1500 * attempt));
                r = await act({ do: "read", tool: "reminder", in: inRef, data: { tz: tz() } }, ctl.signal);
            }
            if (ctl.signal.aborted || !alive.current || writeLock.current || held.current > 0 || version !== writeVersion.current)
                return;
            if (!r) {
                if (!everLoaded.current)
                    loadCard({ text: loadTrouble("reminder list"), retry: () => setReload(n => n + 1) });
                return;
            }
            everLoaded.current = true;
            loadCard(null);
            const server = ((r.data.items as Item[]) ?? []).filter(it => !it.parentId);
            const receipts = new Set(server.map(row => row.clientRequestId).filter(Boolean));
            setItems(old => [...server, ...(old ?? []).filter(row => row.id.startsWith("tmp_") && !receipts.has(row.clientRequestId))]);
            setTicked(new Map());
            const t = r.data.tool as {
                id?: string;
                name?: string;
                preset?: string;
                options?: ToolOptions;
            } | undefined;
            if (t?.id)
                setTool({ id: t.id, name: t.name ?? "Reminders", preset: t.preset ?? "reminders" });
            if (!isPublicView() && !isGuest() && queueAccount) {
                rememberList(queueAccount, "reminder", t?.id ?? queueTool, r.data);
                if (inRef !== t?.id)
                    rememberList(queueAccount, "reminder", inRef, r.data);
            }
            if (t?.options)
                receiveOptions(t.options, optionsRead);
            setErr(null);
        })();
        return () => { alive.current = false; ctl.abort(); };
    }, [inRef, reload, loadCard, receiveOptions, optionVersion]);
    useEffect(() => {
        const tick = () => setNowS(Math.floor(Date.now() / 1000));
        if (!active)
            return;
        const stop = visibleInterval(tick, 30000, true);
        const seen = () => {
            if (!document.hidden)
                tick();
        };
        window.addEventListener("focus", seen);
        return () => { stop(); window.removeEventListener("focus", seen); };
    }, [active]);
    const queue = useRef<Promise<unknown>>(Promise.resolve());
    const write = useCallback((body: Record<string, unknown>, failure: string) => {
        if (!canEdit)
            return Promise.resolve(null);
        const run = async () => {
            writeVersion.current += 1;
            writeLock.current = true;
            let refusal = "";
            const r = await act({ tool: "reminder", in: inRef, ...body }, undefined, message => { refusal = message; });
            writeLock.current = false;
            if (!alive.current)
                return null;
            if (r) {
                notifyList(syncKey, origin.current);
                refresh();
                setErr(null);
            }
            else
                setErr(refusal || offlineOr(failure));
            return r;
        };
        const next = queue.current.then(run, run);
        queue.current = next.catch(() => null);
        return next;
    }, [canEdit, inRef, syncKey, refresh]);
    const all = useMemo(() => (items ?? []).map((it) => (ticked.has(it.id) ? { ...it, done: ticked.get(it.id)! } : it)), [items, ticked]);
    const q = query.trim().toLowerCase();
    const shown = useMemo(() => (q ? all.filter((it) => [it.text, it.notes, it.amount, it.dose].filter(Boolean).join(" ").toLowerCase().includes(q)) : all), [all, q]);
    const routine = niche.id === "daily" || niche.id === "medicine";
    const day = useMemo(() => {
        if (!routine)
            return null;
        const d0 = new Date(nowS * 1000);
        d0.setHours(0, 0, 0, 0);
        const d1 = new Date(d0);
        d1.setDate(d1.getDate() + 1);
        const s0 = d0.getTime() / 1000, s1 = d1.getTime() / 1000;
        const stateOf = new Map<string, DayState>();
        for (const raw of items ?? []) {
            const base = dayStateOf(raw, s0, s1, nowS), t = ticked.get(raw.id);
            const state = t === true ? (base === "late" || base === "next" ? "done" : base) : t === false ? dayStateOf({ ...raw, done: false }, s0, s1, nowS) : base;
            if (state)
                stateOf.set(raw.id, state);
        }
        const states = [...stateOf.values()], n = (k: DayState) => states.filter((x) => x === k).length;
        const rows = shown.filter((it) => stateOf.has(it.id)).sort(compareReminders);
        return { s0, s1, stateOf, rows, done: n("done"), skipped: n("skipped"), left: n("late") + n("next"), total: states.length };
    }, [routine, items, ticked, shown, nowS]);
    const grouped = useMemo(() => {
        const out = new Map<Group, Item[]>(GROUP_ORDER.map((g) => [g, []]));
        for (const it of shown) {
            if (day?.stateOf.has(it.id))
                continue;
            const g = holding.has(it.id) ? groupOf({ ...it, done: false }, nowS) : groupOf(it, nowS);
            out.get(g)!.push(it);
        }
        for (const [g, list] of out)
            list.sort(g === "done" ? (a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0) : compareReminders);
        return out;
    }, [shown, nowS, holding, day]);
    const overdue = grouped.get("overdue")!, today = grouped.get("today")!;
    const restoreUndo = async (token: unknown) => typeof token === "string" && !!(await write({ do: "update", data: { undo: token } }, "Couldn’t undo that. The reminder may have changed elsewhere."));
    const tick = async (it: Item) => {
        if (it.id.startsWith("tmp_"))
            return;
        if (it.done && it.repeat) {
            await write({ do: "update", data: { match: it.id, undoOccurrence: true } }, "Couldn’t restore the last occurrence. It may have changed elsewhere.");
            return;
        }
        const next = !it.done;
        if (next) {
            setHolding((s) => new Set(s).add(it.id));
            window.setTimeout(() => setHolding((s) => { const n = new Set(s); n.delete(it.id); return n; }), HOLD_MS);
        }
        setTicked((m) => new Map(m).set(it.id, next));
        const r = await write({ do: "done", data: { match: it.id, done: next, expectedAt: it.dueAt ?? undefined, tz: tz() } }, "Couldn’t save that. Try again.");
        if (!r) {
            setTicked((m) => { const n = new Map(m); n.delete(it.id); return n; });
            return;
        }
        if (!next || typeof r.data.undo !== "string")
            return;
        const moved = (r.data.item as Item | undefined)?.dueAt;
        const repeating = !!it.repeat && !!moved && moved !== it.dueAt;
        armUndo({ text: repeating ? `${niche.done} · next ${shortWhen(moved!, nowS)}` : `${niche.done}: ${it.text}`, run: async () => restoreUndo(r.data.undo) });
    };
    const moveTo = async (it: Item, at: number, snooze: boolean) => {
        if (it.id.startsWith("tmp_"))
            return false;
        setItems((xs) => (xs ?? []).map((x) => (x.id === it.id ? { ...x, dueAt: at } : x)));
        const r = await write({ do: "update", data: { match: it.id, at, expectedAt: it.dueAt, ...(snooze ? { snooze: true } : {}) } }, "Couldn’t move that reminder. Try again.");
        if (r && typeof r.data.undo === "string")
            armUndo({ text: `${snooze ? "Snoozed" : "Moved"} to ${shortWhen(at, nowS)}`, run: async () => restoreUndo(r.data.undo) });
        else
            refresh();
        return !!r;
    };
    const rescheduleAll = async (at: number) => {
        const late = overdue.filter(it => !it.id.startsWith("tmp_")).map((it) => ({ id: it.id, at: it.dueAt }));
        setItems((xs) => (xs ?? []).map((x) => (late.some((l) => l.id === x.id) ? { ...x, dueAt: at } : x)));
        const results = await Promise.all(late.map((l) => write({ do: "update", data: { match: l.id, at, expectedAt: l.at, snooze: true } }, "Couldn’t reschedule them all. Try again.")));
        const moved = results.filter((r): r is NonNullable<typeof r> => !!r);
        if (moved.length !== late.length)
            refresh();
        if (moved.length)
            armUndo({ text: `Moved ${moved.length} to ${shortWhen(at, nowS)}`, run: async () => {
                    const back = await Promise.all(moved.map(r => restoreUndo(r.data.undo)));
                    return back.every(Boolean);
                } });
    };
    const skip = async (it: Item) => {
        if (!it.repeat || !it.dueAt || it.id.startsWith("tmp_"))
            return;
        const r = await write({ do: "done", data: { match: it.id, skip: true, expectedAt: it.dueAt, tz: tz() } }, "Couldn’t skip that. Try again.");
        const moved = (r?.data.item as Item | undefined)?.dueAt;
        if (r && typeof r.data.undo === "string")
            armUndo({ text: moved && moved !== it.dueAt ? `Skipped · next ${shortWhen(moved, nowS)}` : "Skipped final occurrence", run: () => restoreUndo(r.data.undo) });
    };
    const undoToday = async (it: Item) => {
        if (it.id.startsWith("tmp_") || !day)
            return;
        if (!(await write({ do: "update", data: { match: it.id, undoOccurrence: true } }, "Couldn’t restore that occurrence. It may have changed elsewhere.")))
            refresh();
    };
    const remove = async (it: Item) => {
        setItems((xs) => (xs ?? []).filter((x) => x.id !== it.id));
        setEditing(null);
        const r = await write({ do: "remove", data: { match: it.id } }, "Couldn’t delete that reminder. Try again.");
        if (!r) {
            refresh();
            return;
        }
        if (typeof r.data.undo === "string")
            armUndo({ text: `Deleted: ${it.text}`, run: () => restoreUndo(r.data.undo) });
    };
    const save = async (it: Item, patch: Patch) => {
        setItems((xs) => (xs ?? []).map((x) => (x.id === it.id ? { ...x, ...(patch.text ? { text: patch.text } : {}), ...(patch.at !== undefined ? { dueAt: patch.at } : {}),
            ...(patch.repeat !== undefined ? { repeat: patch.repeat } : {}), ...(patch.every !== undefined ? { every: patch.every ?? undefined } : {}),
            ...(patch.lead !== undefined ? { lead: patch.lead || undefined } : {}), ...(patch.leads !== undefined ? { leads: patch.leads, lead: Math.max(0, ...patch.leads) } : {}),
            ...(patch.repeatRule !== undefined ? { repeatRule: patch.repeatRule ?? undefined, seriesCount: 0 } : {}), ...(patch.dose !== undefined ? { dose: patch.dose ?? undefined } : {}), ...(patch.amount !== undefined ? { amount: patch.amount || undefined } : {}),
            ...(patch.year !== undefined ? { year: patch.year ?? undefined } : {}), ...(patch.notes !== undefined ? { notes: patch.notes } : {}) } : x)));
        const r = await write({ do: "update", data: { match: it.id, ...patch, ...(patch.at !== undefined ? { expectedAt: it.dueAt } : {}), ...(patch.repeat !== undefined ? { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } : {}) } }, "Couldn’t save that reminder. It may have changed elsewhere — try again.");
        if (!r)
            refresh();
        return !!r;
    };
    const draftPrefix = `${currentNamespace()}reminder_input_${JSON.stringify([widget?.id ?? wkey, inRef])}`;
    const textDraft = useLocalDraft(`${draftPrefix}:text`, "", value => typeof value === "string" ? value : null);
    const draft = textDraft.value, setDraft = textDraft.change;
    const imageDraft = useLocalDraft<string[]>(`${draftPrefix}:images`, [], value => Array.isArray(value) && value.every(image => typeof image === "string") ? value : null);
    const draftImages = imageDraft.value, setDraftImages = imageDraft.change;
    draftRef.current = draft;
    const whenDraft = useLocalDraft(`${draftPrefix}:when`, "", value => typeof value === "string" ? value : null);
    const when = whenDraft.value, setWhen = whenDraft.change;
    const defaults = reminderDefaults(tool?.preset ?? "reminders", opts);
    const presetRepeat = defaults.repeat === "once" ? "" : defaults.repeat;
    const [repeatPick, setRepeatPick] = useState<{
        repeat: string;
        every: number;
    } | null>(null);
    const repeat = repeatPick?.repeat ?? presetRepeat, repeatEvery = repeatPick?.every ?? 1;
    const [leadPick, setLeadPick] = useState<number | null>(null);
    const lead = leadPick ?? defaults.lead;
    const [multiLeads, setMultiLeads] = useState<number[] | null>(null);
    const selectedLeads = multiLeads ?? (lead ? [lead] : []);
    const literalDraft = useLocalDraft(`${draftPrefix}:literal`, false, value => typeof value === "boolean" ? value : null);
    const literal = literalDraft.value, setLiteral = literalDraft.change;
    const [composing, setComposing] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const madeRef = useRef<{
        request: string;
        id: string;
    } | null>(null);
    useEffect(() => {
        if (isGuest() || !queueAccount || !queueTool)
            return;
        return subscribeListQueue(queueAccount, "reminder", queueTool, state => {
            if (listAccount() !== queueAccount)
                return;
            if (state.accepted?.length) {
                writeVersion.current += 1;
                refresh();
            }
            setItems(old => {
                const accepted = state.accepted ?? [], ids = new Set(accepted.map(row => row.id));
                if (old === null && !accepted.length && !state.jobs.length)
                    return old;
                const confirmed = [...(old ?? []).filter(row => !row.id.startsWith("tmp_o_") && !ids.has(row.id)), ...accepted];
                const receipts = new Set(confirmed.map(row => row.clientRequestId).filter(Boolean));
                return [...confirmed, ...state.jobs.filter(job => !receipts.has(job.id)).flatMap(job => job.rows ?? [job.row])];
            });
            const refused = state.rejected?.[0];
            if (refused && !draftRef.current && takeListRejection(refused)) {
                const text = String(refused.restore?.text ?? (refused.rows ?? [refused.row]).map(row => row.text).join("\n"));
                draftRef.current = text;
                setDraft(text);
                if (Array.isArray(refused.restore?.images))
                    setDraftImages(refused.restore.images.filter((image): image is string => typeof image === "string"));
                setWhen(String(refused.restore?.when ?? ""));
                setLiteral(!!refused.restore?.literal);
                if (typeof refused.restore?.repeat === "string")
                    setRepeatPick({ repeat: refused.restore.repeat, every: Number(refused.restore.every) || 1 });
                if (typeof refused.restore?.lead === "number")
                    setLeadPick(refused.restore.lead);
                if (Array.isArray(refused.restore?.leads))
                    setMultiLeads(refused.restore.leads as number[]);
            }
            if (state.error || refused)
                setErr(state.error ?? refused!.refused!);
            else if (state.jobs.length && isOffline())
                setErr("Offline. Your saved changes will sync once you’re online.");
            else
                setErr(null);
        });
    }, [queueAccount, queueTool]);
    const extras = literal ? { text: draft, amount: null, year: null } : readExtras(niche, draft);
    const lines = (literal || when ? [extras.text] : splitTimes(extras.text)).map((line) => readReminder(line, nowS, literal, (t, n, first) => {
        if (when)
            return null;
        const ago = t.match(first ? /^yesterday[,:]?\s+(.+)$/i : /^(.+?)\s+yesterday$/i);
        if (ago) {
            const d = new Date(n);
            d.setDate(d.getDate() - 1);
            return { text: ago[1].trim(), at: morningOf(d), phrase: "yesterday" };
        }
        const r = (first ? parseWhenFirst : parseWhen)(t, n, true);
        if (!r || hasClock(r.phrase))
            return r;
        const day = (first ? parseWhenFirst : parseWhen)(t, n, false);
        const today = day && day.phrase === r.phrase && new Date(day.at * 1000).toDateString() === n.toDateString();
        return { ...r, at: morningOf(new Date((today ? day : r).at * 1000)) };
    }));
    const read = lines[0];
    const heard = read.at !== null ? { at: read.at, phrase: read.phrase ?? "" } : null;
    const times = lines.length > 1 ? lines.map((l) => l.at).filter((a): a is number => a !== null) : [];
    const said = { text: read.text, repeat: read.repeat, every: read.every };
    const datedOnce = !repeatPick && !read.repeat && !!read.phrase && ["daily", "weekdays", "weekly", "biweekly"].includes(presetRepeat)
        && /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)|\b\d{1,2}(?:st|nd|rd|th)\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\b/i.test(read.phrase);
    const lineRepeat = datedOnce ? "" : repeat;
    const add = async (broadcast = false) => {
        const text = said.text.trim();
        if (!text || !canEdit)
            return inputRefused(!canEdit ? "This app is read-only." : "Enter a reminder.");
        if (lines.length > 6) {
            setErr("Add up to six times at once.");
            return inputRefused("Add up to six times at once.");
        }
        const onDay = view === "calendar" && pickedDay ? morningOf(pickedDay.day) : null;
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const nine = (() => {
            const d = new Date(nowS * 1000);
            d.setHours(mh, mm, 0, 0);
            if (d.getTime() / 1000 <= nowS)
                d.setDate(d.getDate() + 1);
            return Math.floor(d.getTime() / 1000);
        })();
        const items = lines.map((l) => {
            const rep = l.repeat ?? (isReminderRepeat(lineRepeat) ? lineRepeat : null);
            const every = l.repeat ? l.every : everyOf(rep, repeatEvery);
            const at = l.at ?? fromLocalInput(when) ?? onDay ?? (rep ? nine : null);
            return { text: l.text.trim() || text, ...(imagesOn && draftImages.length ? { images: draftImages } : {}), at, repeat: rep, timeZone: zone, ...(every > 1 ? { every } : {}), ...(at ? { leads: selectedLeads, lead: Math.max(0, ...selectedLeads) } : {}),
                ...(extras.amount ? { amount: extras.amount } : {}), ...(extras.year ? { year: extras.year } : {}) };
        });
        const typed = draft, typedWhen = when, typedLiteral = literal;
        const requestId = crypto.randomUUID(), guest = isGuest();
        const pending: Item[] = items.map((line, index) => ({ ...line, id: `${guest ? "tmp_" : "tmp_o_"}${requestId}${index ? ":" + index : ""}`,
            clientRequestId: requestId, kind: "reminder", dueAt: line.at, done: false, doneAt: null,
            qty: null, section: null, day: null, slot: null, parentId: null, priority: null, position: Date.now() / 1000 + index / 1000, createdAt: nowS }));
        const request = { do: "add", tool: "reminder", in: queueTool, data: { items, tz: tz() } };
        try {
            if (!guest)
                queueListAdd(queueAccount, "reminder", queueTool, request, pending[0], pending, { text: typed, when: typedWhen || (onDay ? toLocalInput(onDay) : ""), literal: typedLiteral, repeat: lineRepeat, every: repeatEvery, lead, leads: selectedLeads, images: draftImages });
            else {
                held.current += 1;
                writeVersion.current += 1;
                setItems(old => [...(old ?? []), ...pending]);
            }
        }
        catch (error) {
            setErr(error instanceof Error ? error.message : "Your input is kept.");
            return inputRefused(error instanceof Error ? error.message : "Your input is kept.");
        }
        draftRef.current = "";
        setDraft("");
        setWhen("");
        setLiteral(false);
        if (!broadcast)
            input.current?.focus({ preventScroll: true });
        if (view === "list" && once(requestId))
            revealSoon(() => listRef.current?.querySelector<HTMLElement>(`.rm-row[data-id*="${requestId}"]`)
                ?? (madeRef.current?.request === requestId ? listRef.current?.querySelector<HTMLElement>(`.rm-row[data-id="${CSS.escape(madeRef.current.id)}"]`) : null));
        if (!guest) {
            setDraftImages([]);
            return inputQueued();
        }
        const r = await act(request);
        held.current = Math.max(0, held.current - 1);
        const made = (r?.data.items as Item[]) ?? [], ids = new Set([...pending, ...made].map(row => row.id));
        if (made[0])
            madeRef.current = { request: requestId, id: made[0].id };
        setItems(old => [...(old ?? []).filter(row => !ids.has(row.id)), ...made]);
        if (r) {
            setDraftImages([]);
            notifyList(syncKey, origin.current);
        }
        else {
            setDraft(d => d || typed);
            setWhen(w => w || typedWhen);
            setLiteral(typedLiteral);
            setErr("Couldn’t add that reminder. Your input is kept.");
        }
        return r ? inputSent() : inputRefused("Could not add that reminder. Your input is kept in this app.");
    };
    useUniversalReceiver({ text: value => { setDraft(value); setLiteral(false); }, send: () => add(true),
        image: imagesOn ? async (image) => {
            if (!image) {
                setDraftImages([]);
                return;
            }
            if (isGuest()) {
                openGate("signup", "pictures");
                throw Error("Sign in to attach pictures to reminders.");
            }
            if (!tool)
                throw Error("This reminder list is still loading.");
            try {
                setDraftImages([await uploadListPicture("reminder", tool.id, await inputImageFile(image))]);
            }
            catch (error) {
                setErr(error instanceof Error ? error.message : "Could not attach the image.");
                throw error;
            }
        } : undefined, unavailable: items === null ? "This reminder list is still loading." : undefined, });
    const tryExample = (text: string) => { setDraft(text); setLiteral(false); input.current?.focus({ preventScroll: true }); };
    const copyOut = async (id: string, target: TreeDrop, destination: TreeDestination): Promise<boolean> => {
        const it = all.find((x) => x.id === id);
        if (!it || !destination.valid())
            return false;
        const p = target.placement as {
            day?: string;
            slot?: string;
            section?: string;
            at?: number | null;
        };
        destination.hold();
        try {
            const line = destination.kind === "planner" ? { text: it.text, day: p.day, slot: p.slot, section: p.section, at: p.at !== undefined ? p.at : it.dueAt }
                : destination.kind === "note" ? { text: it.text }
                    : { text: it.text, at: it.dueAt ?? undefined, section: p.section, day: p.day, slot: p.slot };
            const r = await dragAct({ do: "add", tool: destination.kind, in: destination.id, data: { items: [{ ...line, ...(destination.copyAt !== undefined ? { at: destination.copyAt } : {}) }], tz: tz() } });
            const made = ((r.data.items as {
                id?: string;
            }[] | undefined)?.[0] ?? (r.data.item as {
                id?: string;
            } | undefined) ?? (r.data.pages as {
                id?: string;
            }[] | undefined)?.[0])?.id;
            if (made)
                (destination.offerUndo ?? armUndo)({ text: `Copied to ${destination.name}`, run: async () => {
                        const back = await act({ do: "remove", tool: destination.kind, in: destination.id, data: { match: made } });
                        destination.refresh();
                        return !!back;
                    } });
            const placed = await positionTreeCopy(destination, target, r.data);
            if (!placed)
                setErr(`Copied to ${destination.name}, but its position could not be saved. Use Undo before trying again.`);
            return placed;
        }
        finally {
            destination.release();
            destination.refresh();
        }
    };
    const dragOptions: Omit<TreeDragOptions, "root"> = {
        maxDepth: 1,
        tool: tool ? { id: tool.id, name: tool.name, kind: "reminder", refresh, paint: () => { }, remove: () => { } } : undefined,
        onTransfer: copyOut, ownDrops: true, undo: armUndo,
        copyAtTarget: target => all.find(row => row.id === target.id)?.dueAt,
        acceptDrop: (id, target) => {
            const source = all.find(row => row.id === id), anchor = all.find(row => row.id === target.id);
            return !!source && !!anchor && !source.done && !holding.size && groupOf(source, nowS) === groupOf(anchor, nowS);
        },
        onFocus: () => {
            if (widget)
                focusToolForDrag(widget.id);
        },
        enabled: canEdit && !!tool && active, scope: `${syncKey}:${query}`,
        blocked: () => writeLock.current, onStart: () => { held.current += 1; writeVersion.current += 1; }, onEnd: () => { held.current = Math.max(0, held.current - 1); refresh(); },
        onDrop: async (id, target) => {
            const source = all.find(row => row.id === id), anchor = all.find(row => row.id === target.id);
            if (!source || !anchor || source.done || holding.size || groupOf(source, nowS) !== groupOf(anchor, nowS))
                return false;
            const group = groupOf(source, nowS);
            const changed = moveReminder(all.filter(row => !row.id.startsWith("tmp_") && groupOf(row, nowS) === group), id, target.id, target.below);
            if (!changed)
                return false;
            setItems(old => (old ?? []).map(row => changed.find(next => next.id === row.id) ?? row));
            const result = await write({ do: "update", data: { match: id, [target.below ? "after" : "before"]: target.id, reminderOrder: true,
                    orderGroup: group, expectedAt: source.dueAt, orderTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, tz: tz() } }, "Couldn’t move that reminder. Try again.");
            if (!result)
                setItems(old => (old ?? []).map(row => changed.some(next => next.id === row.id) ? all.find(before => before.id === row.id) ?? row : row));
            return !!result;
        },
    };
    const treeDrag = useTreeDrag({ ...dragOptions, root: listRef, enabled: dragOptions.enabled && (view === "list" || !all.length) });
    const dueNow = active ? all.filter((it) => !it.done && it.dueAt && it.dueAt <= nowS && it.dueAt > nowS - 3600 && !dismissed.has(`${it.id}:${it.dueAt}`)) : [];
    const heardDue = useRef<Set<string> | null>(null);
    const dueKeys = dueNow.map((it) => `${it.id}:${it.dueAt}`).join(",");
    useEffect(() => {
        const keys = dueKeys ? dueKeys.split(",") : [];
        if (heardDue.current && prefs.dueSound && keys.some((k) => !heardDue.current!.has(k)))
            playChime();
        if (heardDue.current && isGuest() && typeof Notification !== "undefined" && Notification.permission === "granted") {
            for (const it of dueNow)
                if (!heardDue.current.has(`${it.id}:${it.dueAt}`)) {
                    try {
                        new Notification(it.text, { tag: `${it.id}:${it.dueAt}` });
                    }
                    catch { }
                }
        }
        if (items !== null)
            heardDue.current = new Set([...(heardDue.current ?? []), ...keys]);
    }, [dueKeys, prefs.dueSound, items]);
    const dueTotal = items === null ? 0 : all.filter((it) => !it.done && it.dueAt && it.dueAt < (() => { const d = new Date(nowS * 1000); d.setHours(24, 0, 0, 0); return d.getTime() / 1000; })()).length;
    useEffect(() => { setDueCount(syncKey, prefs.tabCount ? dueTotal : 0); }, [syncKey, prefs.tabCount, dueTotal]);
    useEffect(() => () => setDueCount(syncKey, 0), [syncKey]);
    const next = shown.filter((it) => !it.done && !!it.dueAt && it.dueAt >= nowS)
        .reduce<Item | null>((a, b) => (!a || (b.dueAt ?? 0) < (a.dueAt ?? 0) ? b : a), null);
    const summary = day ? null : summaryOf(niche, all, nowS);
    const doneWord = niche.done.toLowerCase();
    const row = (it: Item, rowDrag: ReminderRowDrag = treeDrag, day?: DayState) => {
        const rowReady = canEdit && !it.id.startsWith("tmp_");
        const endedSkipped = it.done && !!it.repeat && it.occurrenceLog?.at(-1)?.state === "skipped";
        const marked = day === "done" || day === "skipped", done = !endedSkipped && day !== "skipped" && (it.done || day === "done");
        const w = endedSkipped ? { text: "Series ended · skipped", tone: "plain" } : day ? dayWords(it, day, nowS, niche.done) : whenText(it, nowS, !!niche.dateOnly), soon = !done && !marked && !!it.dueAt && it.dueAt - nowS < 3600;
        const who = local_3e860f41a5ea ? whoIs((it.done ? it.doneBy : null) ?? it.by ?? null) : null;
        const usual = !!it.repeat && it.repeat === niche.repeat && (it.every ?? 1) <= 1 && !it.repeatRule;
        const showRep = !!it.repeat && !(day && usual);
        const clockAt = day ? (marked ? slotOf(it, nowS) : it.dueAt) : null;
        const clock = clockAt && !dayOnly(clockAt) ? clockOf(clockAt) : null;
        const g = groupOf(it, nowS);
        const count = !it.done && it.dueAt && !niche.figure && (g === "coming" || ((g === "week" || g === "later") && niche.countdown)) ? countdown(it.dueAt, nowS) : null;
        const lastAt = it.history?.length ? it.history[it.history.length - 1] : null;
        const last = !day && !it.done && it.repeat && lastAt ? (niche.since ? `${niche.last} ${since(lastAt, nowS, clockOf)}`
            : new Date(lastAt * 1000).toDateString() === new Date(nowS * 1000).toDateString() ? `${niche.last} ${clockOf(lastAt)}` : null) : null;
        const age = yearWords(it);
        const repWords = scheduleWords(it);
        const hasMeta = !!(clock || w.text || count || age || showRep || (it.lead && !done) || last || (it.anchor && !done));
        return <li key={it.id} className={`rm-row${done ? " done" : ""}${day === "skipped" ? " skipped" : ""}${day ? " rm-dayrow" : ""}${editing === it.id ? " open" : ""}`} data-list-row="" data-id={it.id} data-list-depth="0" data-list-done={it.done ? "true" : undefined} data-list-drag-surface="" tabIndex={canEdit && editing !== it.id ? 0 : undefined} aria-label={it.text} onKeyDown={canEdit ? e => {
                if (e.target === e.currentTarget)
                    rowDrag.keyGrab(e, it.id);
            } : undefined} onPointerDown={canEdit && editing !== it.id ? (e) => rowDrag.drag(e, it.id) : undefined} onClickCapture={(e) => {
                if (rowDrag.consumeClick()) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }}>
      <div className="rm-line" data-list-card="">
        <button type="button" className="rm-tick" aria-pressed={done} aria-label={`${it.text}: ${day === "skipped" || endedSkipped ? "skipped" : done ? doneWord : `not ${doneWord}`}`} disabled={!canEdit || it.id.startsWith("tmp_")} onClick={() => void (marked && it.repeat ? undoToday(it) : tick(it))}>{done ? <WIcon d={CHROME.check}/> : day === "skipped" || endedSkipped ? <WIcon d={SKIP_ICON}/> : null}</button>
        <div className="rm-main" role={rowReady ? "button" : undefined} tabIndex={rowReady ? 0 : undefined} aria-expanded={rowReady ? editing === it.id : undefined} onPointerDown={canEdit && editing !== it.id ? e => rowDrag.pull(e, it.id) : undefined} onClick={() => canEdit && !it.id.startsWith("tmp_") && setEditing(editing === it.id ? null : it.id)} onKeyDown={(e) => {
                if (rowReady && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    setEditing(editing === it.id ? null : it.id);
                }
            }}>
          <span className="rm-text" data-list-text="">{it.text}</span>
          {hasMeta && <span className="rm-meta">
            {clock && <time className="rm-clock">{clock}</time>}
            {w.text && <time className={`rm-when ${w.tone}`}>{w.text}</time>}
            {count && <span className="rm-count">{count}</span>}
            {age && <span className="rm-age">{age}</span>}
            {showRep && (usual ? <span className="rm-rep usual" role="img" aria-label={repWords} title={repWords}><WIcon d={REPEAT_ICON}/></span>
                    : <span className="rm-rep"><WIcon d={REPEAT_ICON}/>{repWords}</span>)}
            {!!alertLeads(it).length && !done && <span className="rm-early" role="img" aria-label={`Early alerts: ${alertLeads(it).map(leadWords).join(", ")}`} title={`Early alerts: ${alertLeads(it).map(leadWords).join(", ")}`}><WIcon d={CHROME.bell}/></span>}
            {last && <span className="rm-last">{last}</span>}
            {it.anchor && !done && <span className="rm-snoozed">snoozed · usually {clockOf(it.anchor)}</span>}
          </span>}
          {it.dose && <span className="rm-note">Dose: {it.dose}</span>}
          {niche.id === "documents" && !it.done && it.dueAt && daysUntil(it.dueAt, nowS) <= 30 && <span className={`rm-expiry${daysUntil(it.dueAt, nowS) < 0 ? " expired" : ""}`}>{daysUntil(it.dueAt, nowS) < 0 ? "Expired" : "Expires"} · {figureOf(it.dueAt, nowS)}</span>}
          {it.notes && <span className="rm-note">{it.notes}</span>}
        </div>
        {it.amount && <span className="rm-amt">{it.amount}</span>}
        {niche.figure && !it.done && it.dueAt && it.dueAt > nowS && <span className="rm-fig">{figureOf(it.dueAt, nowS)}</span>}
        {who && <span className="rm-by" title={`${it.done && it.doneBy ? "Ticked by" : "Added by"} ${who.name}`}>{who.initial}</span>}
        {rowReady && !it.done && !done && !marked && <span className={`rm-acts${soon ? " soon" : ""}`}>
          <Snooze label={`Snooze ${it.text}`} now={nowS} morning={prefs.morning} onPick={(at) => void moveTo(it, at, true)}/>
          <RowMenu label={`${it.text} options`} items={[
                    { label: "Edit", icon: MENU_ICON.edit, onSelect: () => setEditing(it.id) },
                    ...(imagesOn ? [{ label: "Attach images", icon: MENU_ICON.images, onSelect: () => attachImages(it.id) }] : []),
                    ...(it.repeat && it.dueAt ? [{ label: "Skip this time", icon: MENU_ICON.skip, onSelect: () => void skip(it) }] : []),
                    { label: "Delete", icon: MENU_ICON.delete, danger: true, onSelect: () => void remove(it) }
                ]}/>
        </span>}
      </div>
      {imagesOn && (it.images?.length || attaching === it.id) && tool && <ListImages kind="reminder" tool={tool.id} images={it.images} editing={attaching === it.id} onClose={() => setAttaching(null)} onChange={canEdit ? async (images) => {
                    const saved = await write({ do: "update", data: { match: it.id, images } }, "Could not save these images.");
                    if (saved)
                        setItems(rows => rows?.map(row => row.id === it.id ? { ...row, images } : row) ?? null);
                    return !!saved;
                } : undefined}/>}
      {(niche.id === "medicine" || niche.id === "bills" || niche.id === "care") && <OccurrenceHistory it={it} word={niche.done} title={niche.id === "medicine" ? "Dose log" : niche.id === "bills" ? "Payment log" : "Care log"}/>}
      {editing === it.id && canEdit && <Editor key={it.id} it={it} niche={niche} onCancel={() => setEditing(null)} onSave={(p) => save(it, p)} onDelete={() => void remove(it)} attachments={imagesOn && tool ? <ListImages kind="reminder" tool={tool.id} images={it.images} editing onChange={async (images) => {
                        const saved = await write({ do: "update", data: { match: it.id, images } }, "Could not save these images.");
                        if (saved)
                            setItems(rows => rows?.map(row => row.id === it.id ? { ...row, images } : row) ?? null);
                        return !!saved;
                    }}/> : undefined}/>}
    </li>;
    };
    const csv = () => downloadText(`${(tool?.name ?? "reminders").replace(/[^\w-]+/g, "-")}.csv`, csvText([["Reminder", "When", "Repeat", "Early reminder", "Amount", "Note", "Done"], ...all.map((it) => [it.text, csvTime(it.dueAt),
            scheduleWords(it), alertLeads(it).map(leadWords).join("; "), it.amount ?? "", it.notes ?? "", it.done ? "yes" : ""])]), "text/csv;charset=utf-8");
    const settings = <div className="tk-set"><ReminderSettings o={opts} preset={tool?.preset ?? "reminders"} setOptions={(p) => void saveOptions(p, canEdit, () => notifyList(syncKey, origin.current))}/>
    <button type="button" className="rm-sort-time" onClick={() => {
            const before = items;
            setItems(old => (old ?? []).map(row => ({ ...row, reminderOrder: undefined })));
            void write({ do: "update", data: { reminderOrder: "time" } }, "Couldn’t sort by time. Try again.").then(result => {
                if (!result)
                    setItems(old => (old ?? []).map(row => ({ ...row, reminderOrder: before?.find(item => item.id === row.id)?.reminderOrder })));
            });
        }}>Sort by time</button><ToolSaveStatus status={optionStatus}/></div>;
    const searchable = all.length > 6;
    const mobileSearchable = searchable || searchOpen || !!query;
    const closeSearch = () => { setSearchOpen(false); setQuery(""); searchToggle.current?.focus({ preventScroll: true }); };
    const views = !!all.length && <>
    <div className="todo-views rm-views" role="radiogroup" aria-label="Reminders view">
      {(["list", "calendar"] as const).map((id) => <button key={id} type="button" data-view-control role="radio" aria-checked={view === id} title={id === "list" ? "List view" : "Calendar view"} className={view === id ? "on" : undefined} onClick={() => setView(id)}>
        <WIcon d={VIEW_ICONS[id]}/><span>{id === "list" ? "List" : "Calendar"}</span></button>)}
    </div>
    {searchable && <button ref={searchToggle} type="button" data-view-control className="tf-tool rm-search-toggle" aria-expanded={searchOpen} aria-label={searchOpen ? "Close reminder search" : "Search reminders"} title={searchOpen ? "Close search" : "Search reminders"} onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}><WIcon d="M21 21l-5-5M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14"/></button>}
  </>;
    const mobileItems: ToolMoreItem[] = [
        ...(mobileSearchable ? [{ label: "Search", icon: CHROME.search, onSelect: () => setSearchOpen(true) }] : []),
        ...(all.length ? [{ label: "View", submenu: (["list", "calendar"] as const).map(id => ({ label: id === "list" ? "List" : "Calendar", icon: VIEW_ICONS[id], checked: view === id, onSelect: () => setView(id) })) }] : []),
        ...(all.length ? [{ label: "Export CSV", icon: CHROME.download, onSelect: csv }] : [])
    ];
    const dayDate = new Date(nowS * 1000).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
    return <ToolFrame kind="reminder" toolId={toolId} renameId={tool?.id} title={tool?.name} settings={canEdit ? settings : undefined} aside={views || undefined} mobileItems={mobileItems} mobileSearch={mobileSearchable && (searchOpen || !!query) ? <ToolHeaderSearch label="Search reminders" value={query} onChange={setQuery} count={shown.length} onClose={closeSearch}/> : undefined}>
    <div className="rm" data-calendar={view === "calendar" || undefined} data-bar-root={!isPublicView() && view === "list" ? "" : undefined} data-readonly={!canEdit || undefined}>
      {!mobileHeader && searchable && (searchOpen || !!query) && <ToolSearch value={query} onChange={setQuery} label="Search reminders" count={shown.length} autoFocus onClose={closeSearch}>
        <button type="button" className="rm-csv" onClick={csv}>Export CSV</button>
      </ToolSearch>}
      <AlertStatus />
      {dueNow.length > 0 && !(day && view === "list") && <section className="rm-due" data-bar-glass={!isPublicView() && view === "list" ? "" : undefined} aria-label="Due now">
        <header><b>{dueNow.length === 1 ? "Due now" : `${dueNow.length} due now`}</b>
          <button type="button" className="rm-link" onClick={() => setDismissed((s) => {
                const n = new Set(s);
                for (const it of dueNow)
                    n.add(`${it.id}:${it.dueAt}`);
                return n;
            })}>Dismiss</button></header>
        <ul>{dueNow.slice(0, 3).map((it) => <li key={it.id}>
          <span>{it.text}<small>{clockOf(it.dueAt!)}</small></span>
          {canEdit && <><button type="button" className="rm-duebtn" onClick={() => void tick(it)}>{niche.done}</button>
            <Snooze label={`Snooze ${it.text}`} now={nowS} morning={prefs.morning} onPick={(at) => void moveTo(it, at, true)} text="Snooze"/>
            {it.repeat && <button type="button" className="rm-duebtn" onClick={() => void skip(it)}>Skip</button>}</>}
        </li>)}</ul>
        {dueNow.length > 3 && <p>{dueNow.length - 3} more in the list.</p>}
      </section>}
      <div className="rm-stage">
        <div className={`rm-scroll${view === "calendar" ? " rm-calendar-scroll" : ""}`} data-bar-scroll={isPublicView() ? undefined : view === "list" ? "full" : "safe"} ref={listRef} data-list-lane="reminders" data-placement="{}" data-lane-label={tool?.name ?? "Reminders"}>
          {items === null ? <PanelLoader name={tool?.name ?? "reminders"} delay/>
            : !all.length ? <div className="rm-empty"><span className="rm-empty-ic"><WIcon d={niche.icon}/></span><b>No {niche.noun?.[1] ?? "reminders"} yet</b><EditorNotice><span>{niche.empty}</span></EditorNotice>
              {canEdit && <Examples niche={niche} onPick={tryExample}/>}</div>
                : q && !shown.length ? <div className="rm-empty" role="status"><b>No matching {niche.noun?.[1] ?? "reminders"}</b><span>Try another search.</span></div>
                    : <>
              {view === "calendar" ? <ReminderCalendar items={shown} now={nowS} month={month} picked={pickedDay?.key ?? null} onMonth={setMonth} onPick={(key, day) => setPickedDay({ key, day })} canEdit={canEdit} dateOnly={!!niche.dateOnly} doneWord={niche.done} row={row} drag={dragOptions} newReminderAt={morningOf} onClose={() => setEditing(null)} onAddOn={day => {
                                const key = day ? toYmd(day) : "";
                                setPickedDay(day ? { key, day } : null);
                                setWhen(day ? toLocalInput(morningOf(day)) : "");
                                input.current?.focus();
                            }} onMove={(it, day) => {
                                const at = new Date(day), previous = it.dueAt ? new Date(it.dueAt * 1000) : null;
                                at.setHours(previous?.getHours() ?? mh, previous?.getMinutes() ?? mm, previous?.getSeconds() ?? 0, 0);
                                return moveTo(it, Math.floor(at.getTime() / 1000), false);
                            }}/> : <>
              {summary && <p className="rm-sum">{summary}</p>}
              {!overdue.length && !today.length && !day?.total && next && <p className="rm-clear">Nothing due today. Next: <b>{next.text}</b>{yearWords(next) ? ` (${yearWords(next)!.toLowerCase()})` : ""}, {niche.dateOnly ? countdown(next.dueAt!, nowS) : shortWhen(next.dueAt!, nowS)}.</p>}
              {day && day.total > 0 && <section className="rm-group g-today rm-day" aria-label="Today" data-list-lane="today" data-placement="{}" data-lane-label="Today">
                <header className="rm-dayhead">
                  <div className="rm-dayline">
                    <h4>Today<small>{dayDate}</small></h4>
                    <b className="rm-dayof">{day.left ? `${day.done} of ${day.total} ${doneWord}` : day.skipped ? `${day.done} ${doneWord} · ${day.skipped} skipped` : `All ${doneWord}`}</b>
                  </div>
                  <span className={`rm-daybar${day.total > 16 ? " many" : ""}`} role="img" aria-label={`${day.done} of ${day.total} ${doneWord}${day.skipped ? `, ${day.skipped} skipped` : ""}`}>
                    {[...Array<DayState>(day.done).fill("done"), ...Array<DayState>(day.skipped).fill("skipped"), ...Array<DayState>(day.left).fill("next")].map((k, i) => <i key={i} data-s={k}/>)}
                  </span>
                  {!day.left && <p className="rm-dayall"><WIcon d={CHROME.check}/><span>All {day.skipped ? `${doneWord} or skipped` : doneWord} for today.{next && <> Next: <b>{next.text}</b>, {shortWhen(next.dueAt!, nowS)}.</>}</span></p>}
                </header>
                {day.rows.length > 0 && <ul>{day.rows.map((it) => row(it, treeDrag, day.stateOf.get(it.id)))}</ul>}
              </section>}
              {GROUP_ORDER.map((g) => {
                                const list = grouped.get(g)!;
                                if (!list.length || (g === "done" && !prefs.showDone && !q))
                                    return null;
                                const open = g !== "done" || doneOpen || !!q;
                                return <section key={g} className={`rm-group g-${g}`} aria-label={GROUP_TITLE[g]} data-list-lane={g} data-placement="{}" data-lane-label={GROUP_TITLE[g]}>
                  <header>
                    {g === "done" ? <button type="button" className="rm-fold" aria-expanded={open} onClick={() => setDoneOpen((v) => !v)}>
                      <WIcon d={CHROME.forward}/>{GROUP_TITLE[g]}<span>{list.length}</span></button>
                                        : <h4>{GROUP_TITLE[g]}<span>{list.length}</span></h4>}
                    {g === "overdue" && canEdit && <Reschedule now={nowS} morning={prefs.morning} onPick={(at) => void rescheduleAll(at)}/>}
                  </header>
                  {open && <ul>{list.map(it => row(it))}</ul>}
                </section>;
                            })}
              </>}
            </>}
        </div>
        {undoNode && <div className="rm-toast" data-reveal-cover="">{undoNode}</div>}
      </div>
      {canEdit && <KeyboardAwareComposer onComposingChange={setComposing} className={`rm-add${composing ? " open" : ""}`} data-bar-glass={!isPublicView() && view === "list" ? "" : undefined} data-alert-above="" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        {imagesOn && draftImages.length > 0 && tool && <ListImages kind="reminder" tool={tool.id} images={draftImages} editing onChange={images => { setDraftImages(images); return true; }}/>}
        <div className="rm-addrow">
          <WIcon d={CHROME.plus}/>
          <input ref={input} value={draft} onChange={(e) => { setDraft(e.target.value); setLiteral(false); }} onFocus={() => setComposing(true)} maxLength={300} placeholder={niche.placeholder} aria-label="New reminder"/>
          {(composing || !!draft.trim()) && <button type="submit" {...keepKeyboard} className="rm-addbtn" disabled={!draft.trim()}>Add</button>}
        </div>
        <ToolComposerOptions open={composing}><div className="rm-chips">
          {times.length > 1 ? <button type="button" className="rm-heard" title="Understood several times, one reminder each — click to keep them as words" onClick={() => setLiteral(true)}>
            <WIcon d={CHROME.clock}/>{times.length} {times.length === 1 ? "reminder" : "reminders"} · {times.map((t) => clockOf(t)).join(", ")}<i aria-hidden="true">×</i></button>
                : heard && <button type="button" className="rm-heard" title={`Understood “${heard.phrase}” — click to keep it as words`} onClick={() => setLiteral(true)}>
            <WIcon d={CHROME.clock}/>{shortWhen(heard.at, nowS)}<i aria-hidden="true">×</i></button>}
          {extras.amount && <button type="button" className="rm-heard" title="Understood as the amount — click to keep it in the words" onClick={() => setLiteral(true)}>
            {extras.amount}<i aria-hidden="true">×</i></button>}
          {extras.year && <button type="button" className="rm-heard" title="Understood as the year it counts from — click to keep it in the words" onClick={() => setLiteral(true)}>
            {/anniversar|wedding|married|together|since/i.test(draft) ? "Since" : "Born"} {extras.year}<i aria-hidden="true">×</i></button>}
          {!heard && !when && view === "calendar" && pickedDay && <span className="rm-onday">On {pickedDay.day.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })} · {clockOf(morningOf(pickedDay.day))}</span>}
          {!heard && <DateTimeField value={when} onChange={setWhen} label="When" placeholder={view === "calendar" && pickedDay ? "Another time" : "When"} clearable className="rm-whenpick" refocus={input}/>}
          <RepeatPick pill value={said.repeat ? { repeat: said.repeat, every: said.every } : { repeat: lineRepeat, every: repeatEvery }} disabled={!!said.repeat} onChange={(r, every) => setRepeatPick({ repeat: r, every })}/>
          <details className="rm-composer-alerts"><summary><WIcon d={CHROME.bell}/>{selectedLeads.length ? `${selectedLeads.length} early ${selectedLeads.length === 1 ? "alert" : "alerts"}` : "Early alerts"}</summary><AlertPicker value={selectedLeads} onChange={v => { setMultiLeads(v); setLeadPick(Math.max(0, ...v)); }}/></details>
        </div></ToolComposerOptions>
      </KeyboardAwareComposer>}
    </div>
  </ToolFrame>;
}
function RowMenu({ label, items }: {
    label: string;
    items: {
        label: string;
        icon: string;
        onSelect: () => void;
        danger?: boolean;
    }[];
}) {
    const id = useId(), pop = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
    return <>
    <button ref={trigger} type="button" className="rm-icon" aria-label={label} aria-haspopup="menu" aria-controls={id} onClick={() => { pop.current?.showPopover(); place(pop.current, trigger.current); }}><WIcon d={MORE_ICON}/></button>
    <div ref={pop} id={id} popover="auto" role="menu" aria-label={label} className="rm-menu">
      {items.map((it) => <button key={it.label} type="button" role="menuitem" className={it.danger ? "danger" : undefined} onClick={() => { pop.current?.hidePopover(); it.onSelect(); }}><MenuIcon d={it.icon}/>{it.label}</button>)}
    </div>
  </>;
}
function place(p: HTMLElement | null, t: HTMLElement | null) {
    if (!p || !t)
        return;
    const host = t.closest<HTMLElement>(".tw-panel, .tw-float")?.getBoundingClientRect(), r = t.getBoundingClientRect();
    const middle = host && host.width > 0 ? host.left + host.width / 2 : window.innerWidth / 2;
    positionPanelPopover(p, t, { align: r.left + r.width / 2 < middle ? "start" : "end", gap: 4 });
}
function Snooze({ label, now, onPick, text, morning }: {
    label: string;
    now: number;
    onPick: (at: number) => void;
    text?: string;
    morning?: string;
}) {
    const id = useId(), pop = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
    const [custom, setCustom] = useState("");
    const [expired, setExpired] = useState(false);
    const selected = fromLocalInput(custom);
    const check = useFieldErrors({ at: !selected ? "Pick a day and time first." : selected <= now ? "Pick a future time." : false });
    const pick = (at: number) => { pop.current?.hidePopover(); onPick(at); };
    return <>
    <button ref={trigger} type="button" className={text ? "rm-duebtn" : "rm-icon rm-snooze"} aria-label={label} title="Snooze" aria-haspopup="menu" aria-controls={id} onClick={() => { setCustom(""); setExpired(false); check.reset(); pop.current?.showPopover(); place(pop.current, trigger.current); }}>{text ?? <WIcon d={SNOOZE_ICON}/>}</button>
    <div ref={pop} id={id} popover="auto" role="menu" aria-label={label} className="rm-menu rm-snoozemenu">
      <p className="rm-menuhead">Snooze until</p>
      {snoozeChoices(now, morning).map((c) => <button key={c.label} type="button" role="menuitem" onClick={() => pick(c.at)}>
        <MenuIcon d={c.label === "Tomorrow" ? MENU_ICON.tomorrow : MENU_ICON.later}/><span>{c.label}</span><small>{shortWhen(c.at, now)}</small></button>)}
      <div className="rm-menupick">
        <span className="ws-field-group" role="group" aria-label="Snooze until" {...check.field("at")}><DateTimeField value={custom} onChange={v => { setCustom(v); setExpired(false); }} label="Snooze until" placeholder="Pick a time"/></span>
        <button type="button" className="rm-menusave" onClick={() => {
            if (check.stop())
                return;
            const at = fromLocalInput(custom);
            if (at && at <= Date.now() / 1000) {
                setExpired(true);
                return;
            }
            if (at)
                pick(at);
        }}>Snooze</button>
        {check.message("at")}
        {expired && selected && selected > now && <span className="ws-field-error" role="alert">Pick a future time.</span>}
      </div>
    </div>
  </>;
}
function Reschedule({ now, onPick, morning = "09:00" }: {
    now: number;
    onPick: (at: number) => void;
    morning?: string;
}) {
    const hour = Math.ceil((now + 60) / 3600) * 3600;
    const [mh, mm] = hmParts(morning);
    const t9 = new Date(now * 1000);
    t9.setDate(t9.getDate() + 1);
    t9.setHours(mh, mm, 0, 0);
    const id = useId(), pop = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
    const [custom, setCustom] = useState("");
    const [expired, setExpired] = useState(false);
    const selected = fromLocalInput(custom);
    const check = useFieldErrors({ at: !selected ? "Pick a day and time first." : selected <= now ? "Pick a future time." : false });
    const pick = (at: number) => { pop.current?.hidePopover(); onPick(at); };
    return <>
    <button ref={trigger} type="button" className="rm-link" aria-haspopup="menu" aria-controls={id} onClick={() => { setCustom(""); setExpired(false); check.reset(); pop.current?.showPopover(); place(pop.current, trigger.current); }}>Reschedule</button>
    <div ref={pop} id={id} popover="auto" role="menu" aria-label="Reschedule every overdue reminder" className="rm-menu rm-snoozemenu">
      <p className="rm-menuhead">Move all overdue to</p>
      <button type="button" role="menuitem" onClick={() => pick(hour)}><MenuIcon d={MENU_ICON.later}/><span>Next hour</span><small>{clockOf(hour)}</small></button>
      <button type="button" role="menuitem" onClick={() => pick(t9.getTime() / 1000)}><MenuIcon d={MENU_ICON.tomorrow}/><span>Tomorrow</span><small>{shortWhen(t9.getTime() / 1000, now)}</small></button>
      <div className="rm-menupick">
        <span className="ws-field-group" role="group" aria-label="Reschedule to" {...check.field("at")}><DateTimeField value={custom} onChange={v => { setCustom(v); setExpired(false); }} label="Reschedule to" placeholder="Pick a time"/></span>
        <button type="button" className="rm-menusave" onClick={() => {
            if (check.stop())
                return;
            const at = fromLocalInput(custom);
            if (at && at <= Date.now() / 1000) {
                setExpired(true);
                return;
            }
            if (at)
                pick(at);
        }}>Move</button>
        {check.message("at")}
        {expired && selected && selected > now && <span className="ws-field-error" role="alert">Pick a future time.</span>}
      </div>
    </div>
  </>;
}
type Patch = {
    text?: string;
    at?: number | null;
    repeat?: ReminderRepeat | null;
    every?: number | null;
    lead?: number | null;
    amount?: string | null;
    year?: number | null;
    notes?: string;
    leads?: number[];
    dose?: string | null;
    repeatRule?: RepeatRule | null;
};
function RepeatPick({ value, onChange, disabled, pill }: {
    value: {
        repeat: string;
        every: number;
    };
    onChange: (repeat: string, every: number) => void;
    disabled?: boolean;
    pill?: boolean;
}) {
    const custom = value.every > 1 && takesEvery(value.repeat);
    const [open, setOpen] = useState(custom);
    const isCustom = (open || custom) && (takesEvery(value.repeat) || !value.repeat);
    const showEvery = isCustom && !disabled;
    const unit = takesEvery(value.repeat) ? value.repeat : "daily";
    const select = <select aria-label="Repeat" value={isCustom ? "custom" : value.repeat} disabled={disabled} onChange={(e) => {
            const v = e.target.value;
            if (v === "custom") {
                setOpen(true);
                onChange(unit, Math.max(2, value.every));
            }
            else {
                setOpen(false);
                onChange(v, 1);
            }
        }}>
    <option value="">Never</option>
    {REMINDER_REPEATS.map((r) => <option key={r} value={r}>{REPEAT_WORDS[r]}</option>)}
    <option value="custom">{custom ? repeatText(value.repeat as ReminderRepeat, value.every) : "Custom…"}</option>
  </select>;
    const every = showEvery && <span className="rm-every">
    <span aria-hidden="true">every</span>
    <input type="number" inputMode="numeric" min={1} max={REMINDER_EVERY_MAX} value={value.every} aria-label="Repeat every" disabled={disabled} onChange={(e) => onChange(unit, Math.min(REMINDER_EVERY_MAX, Math.max(1, Math.round(Number(e.target.value) || 1))))}/>
    <span className="ws-select"><select aria-label="Repeat unit" value={unit} disabled={disabled} onChange={(e) => onChange(e.target.value, value.every)}>
      <option value="daily">{value.every === 1 ? "day" : "days"}</option><option value="weekly">{value.every === 1 ? "week" : "weeks"}</option>
      <option value="monthly">{value.every === 1 ? "month" : "months"}</option><option value="yearly">{value.every === 1 ? "year" : "years"}</option>
    </select><WIcon d={CHROME.chevron}/></span>
  </span>;
    return pill ? <><label className="rm-repeatpick"><WIcon d={REPEAT_ICON}/>{select}<WIcon d={CHROME.chevron} className="rm-pickchev"/></label>{every}</> : <span className="rm-edrep"><span className="ws-select">{select}<WIcon d={CHROME.chevron}/></span>{every}</span>;
}
function Examples({ niche, onPick }: {
    niche: Niche;
    onPick: (text: string) => void;
}) {
    return <div className="rm-examples" role="group" aria-label="Examples">
    {niche.examples.map((x) => <button key={x} type="button" className="rm-ex" onPointerDown={(e) => e.preventDefault()} onClick={() => onPick(x)}>{x}</button>)}
  </div>;
}
function Editor({ it, niche, onSave, onCancel, onDelete, attachments }: {
    it: Item;
    niche: Niche;
    onSave: (p: Patch) => Promise<boolean>;
    onCancel: () => void;
    onDelete: () => void;
    attachments?: ReactNode;
}) {
    const [busy, setBusy] = useState(false);
    const revision = useRef(0);
    const [text, setText] = useState(it.text), [when, setWhen] = useState(toLocalInput(it.dueAt));
    const [rep, setRep] = useState({ repeat: it.repeat ?? "", every: it.every ?? 1 });
    const [leads, setLeads] = useState(alertLeads(it)), [notes, setNotes] = useState(it.notes ?? "");
    const [rule, setRule] = useState<RepeatRule>(it.repeatRule ?? {}), [dose, setDose] = useState(it.dose ?? "");
    const [amount, setAmount] = useState(it.amount ?? ""), [year, setYear] = useState(it.year ? String(it.year) : "");
    const yearOk = !year.trim() || (/^\d{4}$/.test(year.trim()) && Number(year) >= 1900 && Number(year) <= 2100);
    const check = useFieldErrors({
        text: !text.trim() && "Enter what to be reminded of.",
        year: !yearOk && "Enter a year from 1900 to 2100, or leave it empty.",
        at: !!rep.repeat && !when && "Choose the first occurrence.",
        end: !!rep.repeat && rule.endDate !== undefined && (!rule.endDate || (!!when && rule.endDate < when.slice(0, 10))) && "Choose an end date on or after the first occurrence.",
    });
    const submit = async () => {
        if (busy || check.stop())
            return;
        const p: Patch = {};
        const t = text.replace(/\s+/g, " ").trim();
        if (t && t !== it.text)
            p.text = t;
        const at = fromLocalInput(when);
        if (at !== (it.dueAt ?? null))
            p.at = at;
        const r = isReminderRepeat(rep.repeat) ? rep.repeat : null;
        if (r !== (it.repeat ?? null))
            p.repeat = r;
        const every = everyOf(r, rep.every);
        if (every !== (it.every ?? 1))
            p.every = every > 1 ? every : null;
        if (JSON.stringify(leads) !== JSON.stringify(alertLeads(it)))
            p.leads = leads;
        if (dose.trim() !== (it.dose ?? ""))
            p.dose = dose.trim() || null;
        if (r !== (it.repeat ?? null) || JSON.stringify(rule) !== JSON.stringify(it.repeatRule ?? {}))
            p.repeatRule = r && Object.values(rule).some(v => v !== undefined) ? rule : null;
        const a = amount.replace(/\s+/g, " ").trim();
        if (a !== (it.amount ?? ""))
            p.amount = a || null;
        const y = /^\d{4}$/.test(year.trim()) && Number(year) >= 1900 && Number(year) <= 2100 ? Number(year) : null;
        if (y !== (it.year ?? null))
            p.year = y;
        if (notes !== (it.notes ?? ""))
            p.notes = notes;
        if (!Object.keys(p).length) {
            onCancel();
            return;
        }
        const version = revision.current;
        setBusy(true);
        try {
            const saved = await onSave(p);
            if (saved && revision.current === version)
                onCancel();
        }
        finally {
            setBusy(false);
        }
    };
    const anniversary = /anniversar|wedding|married|together/i.test(text);
    return <form className="rm-editor" noValidate onInputCapture={() => { revision.current++; }} onChangeCapture={() => { revision.current++; }} onPointerDownCapture={() => {
            if (busy)
                revision.current++;
        }} onSubmit={(e) => { e.preventDefault(); void submit(); }} onKeyDown={(e) => {
            if (e.key === "Escape") {
                e.stopPropagation();
                onCancel();
            }
        }}>
    <fieldset className="rm-editor-fields" aria-busy={busy}>
    <input className="rm-edtext" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} aria-label="Reminder" autoFocus {...check.field("text")}/>
    {check.message("text")}
    <div className="rm-edrow">
      <div className="rm-edfield" {...check.field("at")}><span>When</span><DateTimeField value={when} onChange={setWhen} label="When" placeholder="No date" clearable/>{check.message("at")}</div>
      <div className="rm-edfield"><span>Repeat</span><RepeatPick value={rep} onChange={(repeat, every) => {
            setRep({ repeat, every });
            if (!repeat)
                setRule({});
            else if (repeat !== rep.repeat)
                setRule(old => ({ ...old, weekdays: undefined, ordinal: undefined, afterCompletion: undefined }));
        }}/></div>

      {(niche.field === "amount" || !!it.amount) && <label className="rm-edfield rm-edshort"><span>Amount</span>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} maxLength={24} placeholder="e.g. $1,200"/></label>}
      {(niche.field === "year" || !!it.year) && <label className="rm-edfield rm-edshort"><span>{anniversary ? "Since (year)" : "Born (year)"}</span>
        <input value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" placeholder={anniversary ? "e.g. 2015" : "e.g. 1990"} {...check.field("year")}/>{check.message("year")}</label>}
    </div>
    <RepeatDetails repeat={rep.repeat} value={rule} onChange={setRule} care={niche.id === "care"}/>
    <span {...check.field("end")}>{check.message("end")}</span>
    <AlertPicker value={leads} onChange={setLeads}/>
    {!when && <p className="rm-scope">Choose a date and time to receive alerts.</p>}
    {niche.id === "medicine" && <label className="rm-edfield"><span>Dose</span><input value={dose} onChange={e => setDose(e.target.value)} maxLength={120} placeholder="e.g. 1 tablet · 500 mg"/></label>}
    <label className="rm-edfield rm-ednote"><span>{niche.note}</span>
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={6000} rows={2} placeholder="Optional"/></label>
    {attachments && <div className="rm-edfield"><span>Images</span>{attachments}</div>}
    <div className="rm-edfoot stu-row-buttons-split">
      <ButtonRow><button type="button" className="rm-del" onClick={onDelete}>Delete</button></ButtonRow>
      <ButtonRow align="end">
        <button type="button" onClick={onCancel}>Cancel</button>
        <button type="submit" className="rm-save" disabled={busy} aria-busy={busy} {...keepKeyboard}>Save</button>
      </ButtonRow>
    </div>
    </fieldset>
  </form>;
}

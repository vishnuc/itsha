"use client";
import { shownToolCopy, rememberToolCopy } from "../tab-read-cache.ts";
import { visibleInterval } from "../visible-work.ts";
import { inputSent, inputRefused, useUniversalReceiver } from "../universal-input.tsx";
import { lazy, Suspense, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject, type CSSProperties } from "react";
import BusyLabel from "../BusyLabel.tsx";
import { toolOf } from "../modules.ts";
import { instanceOf, legacyRef, logValueOf, presetIn, type ToolOptions } from "../tools.ts";
import { knownTool } from "../tools-store.ts";
import { listKey, notifyList, subscribeList } from "../list-sync.ts";
import { act, timeZone, tz } from "./tools-api.ts";
import { useUndo } from "./undo.tsx";
import "./tracker.css";
import { type ToolMoreItem } from "./ToolMoreMenu.tsx";
import { ToolFrame } from "./ToolFrame.tsx";
import { useWidget } from "../widget-context.tsx";
import { isPublicView } from "../public/public-mode.ts";
import { isOffline, loadTrouble, offlineOr, useMessageCard, useTrouble } from "../tool-alert.tsx";
import { csvText, csvTime, downloadText, matchesQuery } from "../tool-experience.ts";
import { ToolSaveStatus, useToolOptions } from "./useToolOptions.tsx";
import TrackerSettings from "../TrackerSettings.tsx";
import { trackerText, trackerTextPatch } from "../tool-create.ts";
import { FACES, faceOf, fmtMinutes, fmtValue, localCurrency, localDay, lookHue, trackerLook, trackerShape } from "../tracker-format.ts";
import { readableColor } from "../color-contrast.ts";
import { hueHex, splitEmoji, toolColor } from "../tool-palette.ts";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
import { DatePicker } from "../DatePicker.tsx";
import { TimePicker } from "../TimePicker.tsx";
import { MoodFace, Seg } from "./tracker-kit.tsx";
import { formatMoney, moneyUnit, parseMoney } from "./tracker-money.ts";
import { entryHue, type Entry, type Summary } from "./tracker-views.tsx";
import { HistoryPage, RANGES, rangeDays, type RangeId } from "./tracker-history.tsx";
import { StatsPage } from "./tracker-stats.tsx";
import { HEROES } from "./heroes/index.ts";
import PanelLoader from "../PanelLoader.tsx";
import { useToolPrefs } from "../tool-prefs.ts";
import { playDoneSound } from "../todo-prefs.ts";
import { ToolComposer as KeyboardAwareComposer, ToolComposerOptions } from "./ToolComposer.tsx";
import { currentNamespace } from "../persist.ts";
import { clearLocalDraft, useLocalDraft } from "../draft-store.ts";
import { useIsBoardOwner } from "../space-access.ts";
import { keepKeyboard } from "../phone-viewport.ts";
import { KeyboardAwareComposer as EditorSheet } from "../KeyboardAwareComposer.tsx";
import { revealSoon } from "./reveal.ts";
import { scrollport, useTabbedScrollUnder } from "../compose-foot.ts";
import LogJournal from "./tracker-log-journal.tsx";
import { logDateError, logInputNumber, logValueError, parseLogNumber } from "./tracker-log-model.ts";
import { ButtonRow } from "./studio/Studio.tsx";
import { withSharedMediaStyles } from "./shared-style-loaders.ts";
const ExpenseHistory = lazy(() => withSharedMediaStyles(() => import("./tracker-expenses.tsx")));
const MoneySignedHistory = lazy(() => withSharedMediaStyles(() => import("./tracker-expenses.tsx")).then(m => ({ default: m.MoneySignedHistory })));
const ExpenseSettings = lazy(() => withSharedMediaStyles(() => import("./tracker-expenses.tsx")).then(m => ({ default: m.ExpenseSettings })));
type EntryDraft = {
    amount: string;
    note: string;
    tag: string | null;
    at: string;
    rating: number;
    span: {
        from: string;
        to: string;
    };
    description: string;
    payer: string;
};
const EMPTY_ENTRY_DRAFT: EntryDraft = { amount: "", note: "", tag: null, at: "", rating: 0, span: { from: "", to: "" }, description: "", payer: "" };
function parseEntryDraft(value: unknown): EntryDraft | null {
    if (!value || typeof value !== "object")
        return null;
    const d = value as Partial<EntryDraft>;
    return typeof d.amount === "string" && typeof d.note === "string" && (d.tag === null || typeof d.tag === "string")
        && typeof d.at === "string" && typeof d.rating === "number" && Number.isFinite(d.rating)
        && typeof d.span?.from === "string" && typeof d.span?.to === "string" ? { ...d, description: typeof d.description === "string" ? d.description : "", payer: typeof d.payer === "string" ? d.payer : "" } as EntryDraft : null;
}
const localInput = (ts: number) => { const d = new Date(ts * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const hhmm = (ts: number) => { const d = new Date(ts * 1000); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const noonAgo = (daysAgo: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - daysAgo); return Math.floor(d.getTime() / 1000); };
export function spanOf(from: string, to: string, end: Date): {
    from: number;
    at: number;
} | null {
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(from) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(to) || from === to || !Number.isFinite(end.getTime()))
        return null;
    const at = new Date(end);
    at.setHours(+to.slice(0, 2), +to.slice(3), 0, 0);
    const start = new Date(at);
    start.setHours(+from.slice(0, 2), +from.slice(3), 0, 0);
    if (start >= at)
        start.setDate(start.getDate() - 1);
    const s = Math.floor(start.getTime() / 1000), a = Math.floor(at.getTime() / 1000);
    return a > s ? { from: s, at: a } : null;
}
function drawnAhead(s: Summary, ahead: number, today: string): Summary {
    return { ...s, today: s.today + ahead, total: s.total + ahead, count: s.count + 1,
        progress: s.progress === null ? null : s.progress + ahead, left: s.left === null ? null : s.left - ahead,
        series: s.series.map((d) => (d.day === today ? { ...d, total: d.total + ahead, count: d.count + 1 } : d)) };
}
const lastOptions = new Map<string, ToolOptions>();
const TRACKER_DEFAULTS: ToolOptions = { value: "count", view: "bars" };
function firstOptions(inRef: string): ToolOptions {
    const last = lastOptions.get(inRef);
    if (last)
        return last;
    const preset = knownTool(inRef)?.preset;
    const template = preset ? presetIn("tracker", preset)?.options : undefined;
    return template ? { ...TRACKER_DEFAULTS, ...template } : TRACKER_DEFAULTS;
}
export default function TrackerBody({ wkey }: {
    wkey: string;
}) {
    const toolId = instanceOf(wkey);
    const inRef = toolOf(wkey) ?? legacyRef("tracker");
    const widget = useWidget();
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const canEdit = widget?.canEdit ?? true;
    const [firstCopy] = useState(() => shownToolCopy("tracker", inRef));
    const [seed] = useState(() => (firstCopy?.data.tool as {
        options?: ToolOptions;
    } | undefined)?.options ?? firstOptions(inRef));
    const options = useToolOptions("tracker", inRef, seed);
    const { opts, receiveOptions, version: optionsVersion, pending: optionsPending } = options;
    const [composing, setComposing] = useState(false);
    const entryInput = useRef<HTMLInputElement>(null);
    const [sum, setSum] = useState<Summary | null>(() => firstCopy ? firstCopy.data as unknown as Summary : null);
    const [summaryReadFor, setSummaryReadFor] = useState<string | null>(firstCopy?.range ?? null);
    const [entriesReadFor, setEntriesReadFor] = useState<string | null>(null);
    const [historyFailed, setHistoryFailed] = useState(false);
    const peopleId = useId();
    const known = !!sum || seed !== TRACKER_DEFAULTS;
    useEffect(() => {
        if (sum)
            lastOptions.set(inRef, opts);
    }, [inRef, opts, sum]);
    const [range, setRange] = useState<RangeId>("30d");
    const draftKey = `${currentNamespace()}tracker_entry_${widget?.id ?? wkey}_${inRef}`;
    const legacyExpenseKey = `${currentNamespace()}expense_${widget?.id ?? wkey}_${inRef}`;
    const [legacyExpense] = useState(() => {
        try {
            if (localStorage.getItem(draftKey) !== null)
                return null;
            const value = JSON.parse(localStorage.getItem(legacyExpenseKey) ?? "null") as Record<string, unknown> | null;
            if (!value || !["date", "description", "category", "amount", "payer", "note"].every(key => typeof value[key] === "string"))
                return null;
            return { original: value, draft: { ...EMPTY_ENTRY_DRAFT, amount: value.amount as string, description: value.description as string,
                    payer: value.payer as string, note: value.note as string, tag: (value.category as string) || null, at: value.date ? `${value.date}T12:00` : "" } };
        }
        catch {
            return null;
        }
    });
    const entryDraft = useLocalDraft(draftKey, legacyExpense?.draft ?? EMPTY_ENTRY_DRAFT, parseEntryDraft);
    const { amount: draft, tag, note, at, rating, span, description, payer } = entryDraft.value;
    const setDraft = (amount: string) => entryDraft.change(d => ({ ...d, amount }));
    const setTag = (tag: string | null) => entryDraft.change(d => ({ ...d, tag }));
    const setNote = (note: string) => entryDraft.change(d => ({ ...d, note }));
    const setAt = (at: string) => entryDraft.change(d => ({ ...d, at }));
    const setRating = (rating: number) => entryDraft.change(d => ({ ...d, rating }));
    const setSpan = (span: EntryDraft["span"]) => entryDraft.change(d => ({ ...d, span }));
    const [err, setErr] = useState<string | null>(null);
    useMessageCard(err, () => setErr(null));
    const loadCard = useTrouble("load"), everLoaded = useRef(!!firstCopy);
    const [writingEntry, setBusy] = useState(false);
    const submittingEntries = useRef(new Set<string>());
    const busy = writingEntry || options.status === "saving";
    const [noteOpen, setNoteOpen] = useState(() => !!note);
    const [whenOpen, setWhenOpen] = useState(() => !!at);
    const [editing, setEditing] = useState<Entry | null>(null);
    const [query, setQuery] = useState("");
    const [page, setPage] = useState<"main" | "history" | "stats">("main");
    const [site, setSite] = useState<string | null>(null);
    const writeLock = useRef(false);
    const writeVersion = useRef(0);
    const tallyPending = useRef(0);
    const tallyTimer = useRef<number | null>(null);
    const [tallyShown, setTallyShownState] = useState(0);
    const tallyDrawn = useRef(0);
    const setTallyShown = useCallback((next: number | ((value: number) => number)) => {
        const value = typeof next === "function" ? next(tallyDrawn.current) : next;
        tallyDrawn.current = value;
        setTallyShownState(value);
    }, []);
    const [ahead, setAhead] = useState(0);
    const { arm: armUndo, node: undoNode } = useUndo();
    const alive = useRef(true);
    const spec = logValueOf(opts.value);
    const money = opts.value === "amount";
    const displayOptions = useMemo(() => opts.value === "amount" && !opts.unit ? { ...opts, unit: localCurrency() } : opts, [opts]);
    const [historyTable, setHistoryTable] = useState<boolean | null>(null);
    const table = money && (historyTable ?? opts.layout !== "standard");
    const tags = useMemo(() => opts.tags ?? [], [opts.tags]);
    const modules = useMemo(() => new Set(opts.modules ?? []), [opts.modules]);
    const shape = trackerShape(opts);
    const quick = modules.has("quick") ? (opts.quick?.length ? opts.quick : [...spec.quick]) : [];
    const step = quick.length ? quick[Math.floor((quick.length - 1) / 2)] : opts.value === "count" || opts.value === "yesno" ? 1 : 0;
    const categories = modules.has("categories") && tags.length > 0;
    const sited = !spec.sums && categories;
    const siteNames = sited ? [...new Set([...tags, ...(sum?.tagStats ?? []).map(t => t.tag)])] : [];
    const shownSite = sited ? [site, tag, ...siteNames].find(t => t != null && siteNames.includes(t)) ?? null : null;
    const days = rangeDays(range);
    const look = trackerLook(opts);
    const logJournal = !money && look !== "habits" && look !== "tally";
    const tickLog = look === "log" || look === "days";
    const journalOn = !money;
    const textJournal = opts.value === "count" && opts.view === "list" && modules.has("notes") && !opts.goal && !modules.has("tally");
    const collection = look === "collection";
    const accent = hueHex(lookHue(look, opts)) ?? undefined;
    const [text, setText] = useState(() => trackerText(opts));
    const optsKey = JSON.stringify([opts.unit, opts.goal, opts.tags, opts.quick]);
    const [textFor, setTextFor] = useState(optsKey);
    if (textFor !== optsKey) {
        setTextFor(optsKey);
        setText(trackerText(opts));
    }
    const [nowS, setNowS] = useState(() => Math.floor(Date.now() / 1000));
    useEffect(() => {
        if (!(widget?.visible ?? widget?.active ?? true))
            return;
        return visibleInterval(() => setNowS(Math.floor(Date.now() / 1000)), 60000, true);
    }, [widget?.visible, widget?.active]);
    const [reload, setReload] = useState(0);
    const syncKey = useMemo(() => listKey("tracker", inRef), [inRef]);
    const origin = useRef<string | null>(null);
    const refresh = useCallback(() => setReload((n) => n + 1), []);
    const clockDay = localDay(nowS), lastClockDay = useRef(clockDay);
    useEffect(() => {
        if (lastClockDay.current !== clockDay) {
            lastClockDay.current = clockDay;
            refresh();
        }
    }, [clockDay, refresh]);
    useEffect(() => {
        const sub = subscribeList(syncKey, refresh, widget?.id);
        origin.current = sub.origin;
        return () => { origin.current = null; sub.off(); };
    }, [syncKey, refresh, widget?.id]);
    const tablePage = table && page === "history";
    const healthMain = page === "main" && ["fill", "measure", "sites", "sleep", "mood", "log", "days", "habits", "tally", "limit", "collection", "total", "focus"].includes(look);
    const mainFrom = new Date(nowS * 1000);
    mainFrom.setDate(mainFrom.getDate() - 29);
    const datedMoodOutsideRange = healthMain && look === "mood" && at && at.slice(0, 10) < localDay(mainFrom.getTime() / 1000);
    const fullMain = page === "main" && (look === "habits" || (look === "focus" && ["month", "year", "total"].includes(opts.goal?.per ?? "")));
    const readRange = tablePage || datedMoodOutsideRange || fullMain ? "all" : healthMain ? "30d" : range;
    const pagedRead = page !== "main";
    useEffect(() => {
        alive.current = true;
        const ctl = new AbortController();
        setHistoryFailed(false);
        const version = writeVersion.current, settingsVersion = optionsVersion.current;
        const read = async () => {
            for (let attempt = 0; attempt < 3; attempt++) {
                if (attempt && isOffline())
                    return null;
                if (attempt)
                    await new Promise((done) => setTimeout(done, 1500 * attempt));
                if (ctl.signal.aborted)
                    return null;
                const r = await act({ do: "read", tool: "tracker", in: inRef, data: { range: readRange, tz: tz(), timeZone: timeZone(), insights: true, ...(pagedRead ? { offset: 0, limit: 100 } : {}) } }, ctl.signal);
                if (r) {
                    if (!pagedRead)
                        return r;
                    const entries = [...(r.data.entries as Entry[] ?? [])];
                    let pagination = r.data.pagination as {
                        has_more: boolean;
                        next_offset: number | null;
                        total: number;
                    } | undefined;
                    const total = pagination?.total ?? (typeof r.data.count === "number" ? r.data.count : undefined);
                    let offset = 0, complete = true;
                    while (pagination?.has_more && !ctl.signal.aborted) {
                        const next = pagination.next_offset;
                        if (next === null || next <= offset) {
                            complete = false;
                            break;
                        }
                        offset = next;
                        const page = await act({ do: "read", tool: "tracker", in: inRef, data: { range: readRange, tz: tz(), offset, limit: 100 } }, ctl.signal);
                        if (!page) {
                            complete = false;
                            break;
                        }
                        entries.push(...(page.data.entries as Entry[] ?? []));
                        pagination = page.data.pagination as typeof pagination;
                        if (!pagination || pagination.total !== total) {
                            complete = false;
                            break;
                        }
                    }
                    const unique = [...new Map(entries.map(e => [e.id, e])).values()];
                    if (complete && (total === undefined || unique.length === total) && !ctl.signal.aborted)
                        return { ...r, data: { ...r.data, entries: unique } };
                }
            }
            return null;
        };
        void read().then((r) => {
            if (ctl.signal.aborted || !alive.current || writeLock.current || version !== writeVersion.current)
                return;
            if (r) {
                setSum(r.data as unknown as Summary);
                if (!pagedRead)
                    rememberToolCopy("tracker", inRef, r.data, readRange);
                setSummaryReadFor(readRange);
                setEntriesReadFor(pagedRead ? readRange : null);
                setAhead(0);
                setTallyShown(tallyPending.current);
                setNowS(Math.floor(Date.now() / 1000));
                const t = r.data.tool as {
                    options?: ToolOptions;
                } | undefined;
                if (t?.options)
                    receiveOptions(t.options, settingsVersion);
                everLoaded.current = true;
                loadCard(null);
            }
            else if (!everLoaded.current || pagedRead || journalOn) {
                if (pagedRead)
                    setHistoryFailed(true);
                loadCard({ text: loadTrouble("tracker"), retry: refresh });
            }
        });
        return () => { alive.current = false; ctl.abort(); };
    }, [inRef, readRange, pagedRead, reload, receiveOptions, optionsVersion, loadCard, refresh, journalOn]);
    const queue = useRef<Promise<unknown>>(Promise.resolve());
    const write = useCallback((body: Record<string, unknown>, failure: string) => {
        if (!canEdit || optionsPending.current)
            return Promise.resolve(null);
        const run = async () => {
            writeVersion.current += 1;
            writeLock.current = true;
            setErr(null);
            setBusy(true);
            const r = await act({ tool: "tracker", in: inRef, ...body });
            writeLock.current = false;
            setBusy(false);
            if (!alive.current)
                return r;
            if (r) {
                notifyList(syncKey, origin.current);
                refresh();
            }
            else
                setErr(offlineOr(failure));
            return r;
        };
        const next = queue.current.then(run, run);
        queue.current = next.catch(() => null);
        return next;
    }, [canEdit, inRef, syncKey, refresh, optionsPending]);
    const trackerSound = useToolPrefs().tracker.sound;
    const markingDays = useRef(new Set<string>());
    const log = async (value: number | null, extra: {
        tag?: string | null;
        text?: string;
        at?: number;
        from?: number;
        rating?: number;
    } = {}) => {
        const invalid = value === null ? null : logValueError(value, opts);
        if (invalid) {
            setErr(invalid);
            return false;
        }
        const when = extra.at ?? (at ? Math.floor(new Date(at).getTime() / 1000) : undefined);
        if (when !== undefined) {
            const error = logDateError(when);
            if (error) {
                setErr(error);
                return false;
            }
        }
        if (extra.from !== undefined && (!Number.isFinite(extra.from) || extra.from < 946684800 || extra.from >= (when ?? Date.now() / 1000) || (when ?? Date.now() / 1000) - extra.from > 259200)) {
            setErr("Choose a start before the end, within three days.");
            return false;
        }
        const submitted = entryDraft.value;
        const entry = { value: value ?? undefined, tag: extra.tag === undefined ? (tag ?? (sited ? shownSite ?? tags[0] : null)) : extra.tag, text: extra.text ?? (note.trim() || undefined),
            at: when, from: extra.from, rating: extra.rating ?? (modules.has("rating") && rating ? rating : undefined),
            ...(money ? { description: description.trim() || undefined, payer: payer.trim() || undefined } : {}) };
        if (opts.value === "yesno" && sum?.entries.some(e => (entry.tag ? e.tag === entry.tag : true) && localDay(e.at) === localDay(when ?? Date.now() / 1000))) {
            setErr("That day is already marked. Edit its entry to change the note.");
            return false;
        }
        const markingKey = opts.value === "yesno" ? JSON.stringify([localDay(when ?? Date.now() / 1000), entry.tag ?? null]) : null;
        if (markingKey && markingDays.current.has(markingKey)) {
            setErr("That day is still saving. Your note is kept.");
            return false;
        }
        if (trackerSound)
            playDoneSound();
        const early = spec.sums && value !== null && value > 0 && when === undefined && extra.from === undefined
            && canEdit && !optionsPending.current ? value : 0;
        if (early)
            setAhead((a) => a + early);
        if (markingKey)
            markingDays.current.add(markingKey);
        const r = await write({ do: "add", data: { entries: [entry], tz: tz() } }, "Couldn’t save that. Check your connection and try again.")
            .finally(() => {
            if (markingKey)
                markingDays.current.delete(markingKey);
        });
        if (!r) {
            if (early)
                setAhead((a) => a - early);
            return false;
        }
        entryDraft.clear(submitted);
        if (legacyExpense)
            clearLocalDraft(legacyExpenseKey, legacyExpense.original);
        entryDraft.display(current => JSON.stringify(current) === JSON.stringify(submitted)
            ? { ...current, amount: "", note: "", rating: 0, description: "", payer: "", at: "" } : current);
        const made = (r.data.entries as Entry[] | undefined)?.[0];
        if (made)
            armUndo({ text: `Logged ${made.value === null ? "a note" : opts.value === "yesno" ? splitEmoji(made.tag ?? "").label || "it" : money ? formatMoney(made.value, opts) : shape === "faces" ? faceOf(made.value)?.name ?? fmtValue(made.value, opts) : fmtValue(made.value, opts)}`, run: async () => {
                    return !!await write({ do: "remove", data: { match: made.id } }, "Couldn’t undo that entry. Try again.");
                } });
        return true;
    };
    const removing = useRef(new Set<string>());
    const drop = async (e: Entry) => {
        if (removing.current.has(e.id))
            return false;
        removing.current.add(e.id);
        const r = await write({ do: "remove", data: { match: e.id } }, "Couldn’t remove that entry. Try again.");
        removing.current.delete(e.id);
        if (!r)
            return false;
        const removed = (r.data.entry as Entry | undefined) ?? e;
        armUndo({ text: `Removed ${removed.value === null ? "a note" : money ? formatMoney(removed.value, opts) : fmtValue(removed.value, opts)}`, run: async () => {
                const back = await write({ do: "add", data: { entries: [{ value: removed.value, tag: removed.tag ?? undefined, text: removed.text ?? undefined, at: removed.at, from: removed.from ?? undefined, rating: removed.rating ?? undefined, description: removed.description ?? undefined, payer: removed.payer ?? undefined }], tz: tz() } }, "Couldn’t restore that entry. Try again.");
                return !!back;
            } });
        return true;
    };
    const todayKey = localDay(nowS);
    const latestToday = useMemo(() => [...(sum?.entries ?? [])].sort((a, b) => b.at - a.at).find((e) => localDay(e.at) === todayKey && e.at <= nowS) ?? null, [sum, todayKey, nowS]);
    const tallyRow = useRef<Entry | null>(null);
    const tallyFlushing = useRef(false);
    const tallyDay = useRef(todayKey);
    const tallyAt = useRef<number | null>(null);
    useLayoutEffect(() => {
        if (!tallyFlushing.current) {
            tallyRow.current = latestToday;
        }
    }, [latestToday, sum]);
    const flushRef = useRef<() => Promise<void>>(async () => { });
    const flush = async () => {
        tallyTimer.current = null;
        const delta = tallyPending.current;
        if (!delta)
            return;
        if (writeLock.current || tallyFlushing.current) {
            tallyTimer.current = window.setTimeout(() => void flushRef.current(), 300);
            return;
        }
        tallyFlushing.current = true;
        tallyPending.current = 0;
        const when = tallyAt.current ?? Math.floor(Date.now() / 1000);
        tallyAt.current = null;
        const failure = "Couldn’t save the count. Check your connection and try again.";
        const row = tallyRow.current && localDay(tallyRow.current.at) === localDay(when) ? tallyRow.current : null;
        const correction = !row || (row.value ?? 0) + delta < 0;
        const erase = !correction && row && (row.value ?? 0) + delta === 0 && !row.text && !row.tag && !row.rating && !row.from;
        try {
            const r = correction ? await write({ do: "add", data: { entries: [{ value: delta, at: when }], tz: tz() } }, failure)
                : erase ? await write({ do: "remove", data: { match: row!.id } }, failure)
                    : await write({ do: "update", data: { match: row!.id, inc: delta, tz: tz() } }, failure);
            if (!r) {
                setTallyShown(x => x - delta);
                return;
            }
            const made = (r.data.entries as Entry[] | undefined)?.[0];
            const updated = r.data.entry as Entry | undefined;
            tallyRow.current = correction ? made ?? null : erase ? null : updated ?? row;
            armUndo({ text: `Count ${delta > 0 ? '+' : ''}${fmtValue(delta, opts)}`, run: async () => {
                    if (made)
                        return !!await write({ do: "update", data: { match: made.id, inc: -delta, tz: tz() } }, "Couldn’t undo that count. Try again.");
                    if (erase && row)
                        return !!await write({ do: "add", data: { entries: [{ value: row.value, at: row.at }], tz: tz() } }, "Couldn’t restore that count. Try again.");
                    return !!await write({ do: "update", data: { match: row!.id, inc: -delta, tz: tz() } }, "Couldn’t undo that count. Refresh and try again.");
                } });
        }
        finally {
            tallyFlushing.current = false;
        }
    };
    useLayoutEffect(() => { flushRef.current = flush; });
    useEffect(() => () => {
        if (tallyTimer.current) {
            window.clearTimeout(tallyTimer.current);
            void flushRef.current();
        }
    }, []);
    const tap = (d: number) => {
        if (!canEdit || optionsPending.current || !Number.isFinite(d))
            return;
        if (tallyDay.current !== todayKey) {
            if (tallyPending.current || tallyFlushing.current) {
                void flushRef.current();
                setErr("Saving the previous day. Try again in a moment.");
                return;
            }
            tallyDay.current = todayKey;
            tallyRow.current = null;
            refresh();
            setErr("A new day has started. Refreshing the count.");
            return;
        }
        const shownToday = (sum?.today ?? 0) + tallyDrawn.current;
        if (d < 0 && shownToday + d < 0)
            return;
        if (d > 0 && trackerSound)
            playDoneSound();
        if (!tallyAt.current)
            tallyAt.current = Math.floor(Date.now() / 1000);
        tallyPending.current += d;
        setTallyShown((x) => x + d);
        if (tallyTimer.current)
            window.clearTimeout(tallyTimer.current);
        tallyTimer.current = window.setTimeout(() => void flushRef.current(), 450);
    };
    const toggleHabit = async (t: string | null, daysAgo: number, on: boolean): Promise<boolean> => {
        if (!canEdit || optionsPending.current)
            return false;
        const day = localDay(noonAgo(daysAgo));
        const key = JSON.stringify([day, t]);
        if (markingDays.current.has(key))
            return false;
        markingDays.current.add(key);
        try {
            if (on) {
                const matches = (e: Entry) => (t === null || (e.tag ?? null) === t) && localDay(e.at) === day;
                let rows = (sum?.entries ?? []).filter(matches);
                const dayIndex = sum?.series.findIndex(d => d.day === day) ?? -1;
                const expected = t === null ? sum?.series.find(d => d.day === day)?.count ?? 1 : look === "habits" ? Math.max(1, sum?.tagDaily?.[t]?.[dayIndex] ?? 1) : 1;
                if (!rows.length || rows.length < expected) {
                    const found = new Map<string, Entry>();
                    let offset = 0, total: number | undefined;
                    for (;;) {
                        const r = await act({ do: "read", tool: "tracker", in: inRef, data: { range: daysAgo < 7 ? "7d" : "all", tz: tz(), offset, limit: 100 } });
                        if (!r) {
                            setErr(offlineOr("Couldn’t load that day. Try again."));
                            return false;
                        }
                        for (const entry of r.data.entries as Entry[] ?? [])
                            if (matches(entry))
                                found.set(entry.id, entry);
                        const p = r.data.pagination as {
                            total: number;
                            has_more: boolean;
                            next_offset: number | null;
                        } | undefined;
                        if (!p || (total !== undefined && p.total !== total)) {
                            setErr("Entries changed while loading. Try again.");
                            refresh();
                            return false;
                        }
                        total = p.total;
                        if (!p.has_more)
                            break;
                        if (p.next_offset === null || p.next_offset <= offset) {
                            setErr("That day couldn’t load completely. Try again.");
                            return false;
                        }
                        offset = p.next_offset;
                    }
                    rows = [...found.values()];
                }
                if (!rows.length) {
                    setErr("That entry has changed. Refreshing the tracker.");
                    refresh();
                    return false;
                }
                if (rows.length === 1)
                    return await drop(rows[0]);
                const removed: Entry[] = [];
                for (const row of rows) {
                    const r = await write({ do: "remove", data: { match: row.id } }, "Couldn’t finish clearing that day. Try again.");
                    if (!r)
                        break;
                    removed.push((r.data.entry as Entry | undefined) ?? row);
                }
                if (removed.length)
                    armUndo({ text: `Cleared ${removed.length} ${removed.length === 1 ? "entry" : "entries"}`, run: async () => !!await write({ do: "add", data: { entries: removed.map(e => ({ value: e.value, tag: e.tag, text: e.text, at: e.at, from: e.from, rating: e.rating })), tz: tz() } }, "Couldn’t restore that day. Try again.") });
                return removed.length === rows.length;
            }
            if (trackerSound)
                playDoneSound();
            const r = await write({ do: "add", data: { entries: [{ value: 1, tag: t ?? undefined, at: daysAgo ? noonAgo(daysAgo) : undefined }], tz: tz() } }, "Couldn’t save that. Check your connection and try again.");
            const made = (r?.data.entries as Entry[] | undefined)?.[0];
            if (made)
                armUndo({ text: "Day marked", run: async () => !!await write({ do: "remove", data: { match: made.id } }, "Couldn’t undo that mark. Try again.") });
            return !!r;
        }
        finally {
            markingDays.current.delete(key);
        }
    };
    const configure = async (patch: Record<string, unknown>) => {
        return await options.configure(patch, canEdit, () => { notifyList(syncKey, origin.current); refresh(); });
    };
    const owner = useIsBoardOwner();
    const canAddHabit = canEdit && owner && !widget?.foreign && look === "habits";
    const habitNameDraft = useLocalDraft<string>(`${draftKey}_habit`, "", value => typeof value === "string" ? value : null);
    const habitDraft = habitNameDraft.value;
    const setHabitDraft = (next: string | ((current: string) => string)) => habitNameDraft.change(current => typeof next === "function" ? next(current) : next);
    const addingHabit = useRef(false);
    const habitInput = useRef<HTMLInputElement>(null);
    const root = useRef<HTMLDivElement>(null);
    const trackerScrollUnder = !isPublicView();
    const tabbedTracker = useTabbedScrollUnder(root, trackerScrollUnder);
    const scroller = useRef<HTMLDivElement>(null), editOpener = useRef<Element | null>(null);
    const editingId = editing?.id;
    useLayoutEffect(() => {
        const box = scroller.current, from = editOpener.current;
        if (!editingId || !box || !from?.isConnected || !box.contains(from))
            return;
        const row = from.closest("tr, li, article") ?? from, r = row.getBoundingClientRect(), b = tabbedTracker ? scrollport(box) : box.getBoundingClientRect();
        const sheet = root.current?.querySelector(".tk-editor")?.getBoundingClientRect();
        const bottom = sheet && sheet.top < b.bottom && sheet.top > b.top ? sheet.top : b.bottom;
        if (r.bottom > bottom)
            box.scrollTop += Math.min(r.bottom - bottom + 8, r.top - b.top - 8);
        else if (r.top < b.top)
            box.scrollTop -= b.top - r.top + 8;
    }, [editingId, tabbedTracker]);
    const habitRow = (name: string) => () => root.current?.querySelector<HTMLElement>(`[data-habit="${CSS.escape(name)}"]`);
    const addHabit = async (broadcast = false) => {
        const name = habitDraft.replace(/,/g, " ").replace(/\s+/g, " ").trim().slice(0, 24);
        if (!canAddHabit)
            return inputRefused("Only the owner can add habits.");
        if (!name)
            return inputRefused("Enter a habit name.");
        const same = [...tags, ...(sum?.tagStats ?? []).map((s) => s.tag)].find((t) => t.toLowerCase() === name.toLowerCase());
        if (same) {
            setErr(`${splitEmoji(same).label} is already on this list.`);
            revealSoon(habitRow(same));
            return inputRefused("That habit is already on this list.");
        }
        if (tags.length >= 12) {
            setErr("A tracker holds up to 12 habits.");
            return inputRefused("A tracker holds up to 12 habits.");
        }
        if (addingHabit.current || optionsPending.current)
            return inputRefused("A habit is still saving. Your input is kept.");
        addingHabit.current = true;
        const submittedName = habitDraft;
        if (!broadcast)
            habitInput.current?.focus({ preventScroll: true });
        const saved = await configure({ tags: [...tags, name] }).finally(() => { addingHabit.current = false; });
        if (!saved) {
            setHabitDraft(current => current || name);
            return inputRefused("Could not save that habit. Your input is kept.");
        }
        habitNameDraft.clear(submittedName);
        habitNameDraft.display(current => current === submittedName ? "" : current);
        revealSoon(habitRow(name));
        return inputSent();
    };
    const quickAmount = quick.length > 0 && !money && !collection && !tickLog && !textJournal && !modules.has("duration");
    const quickNumber = quickAmount ? parseLogNumber(draft) : null;
    const submit = async () => {
        if (!canEdit || optionsPending.current)
            return inputRefused(!canEdit ? "This app is read-only." : "This tracker is still saving its settings.");
        if (shape === "faces") {
            setErr("Choose a mood face in this app to log this note.");
            return inputRefused("Choose a mood face in this app to log this note.");
        }
        const typed = tickLog ? "" : draft.trim(), n = money ? parseMoney(typed) : parseLogNumber(typed);
        if (quickAmount && (n === null || n <= 0)) {
            setErr("Enter a positive number.");
            return inputRefused("Enter a positive number.");
        }
        const end = at ? new Date(at) : new Date();
        if (at && !Number.isFinite(end.getTime())) {
            setErr("Choose a valid date for this entry.");
            return inputRefused("Choose a valid date for this entry.");
        }
        const window = !typed && modules.has("duration") ? spanOf(spanShown.from, spanShown.to, end) : null;
        if (!typed && modules.has("duration") && (spanShown.from || spanShown.to) && !window) {
            const message = "Choose different start and end times, or enter minutes.";
            setErr(message);
            return inputRefused(message);
        }
        if (typed && (n === null || logValueError(n, opts))) {
            const message = money ? "Enter an amount with up to two decimal places." : logValueError(n, opts)!;
            setErr(message);
            return inputRefused(message);
        }
        if (typed && n !== null && Math.abs(n) > 1e9) {
            setErr("Enter a number between −1,000,000,000 and 1,000,000,000.");
            return inputRefused("That number is too large.");
        }
        if (!typed && !window && !tickLog && !collection && (money || !note.trim())) {
            const message = modules.has("duration") ? "Enter minutes, or different start and end times." : "Enter a number or a note.";
            setErr(message);
            return inputRefused(message);
        }
        if (tickLog && categories && !tag) {
            setErr("Choose a category for this entry.");
            return inputRefused("Choose a category for this entry.");
        }
        if ((at || window) && logDateError(window?.at ?? end.getTime() / 1000)) {
            setErr("Choose a date from 2000 through now.");
            return inputRefused("Choose a date from 2000 through now.");
        }
        const signature = JSON.stringify(entryDraft.value);
        if (submittingEntries.current.has(signature))
            return inputRefused("This entry is already saving.");
        submittingEntries.current.add(signature);
        try {
            const saved = await log(tickLog ? 1 : typed ? n : collection ? 1 : null, { at: window?.at ?? (at ? Math.floor(end.getTime() / 1000) : undefined), from: window?.from });
            return saved ? inputSent() : inputRefused("Could not log that entry. Your input is kept in this app.");
        }
        finally {
            submittingEntries.current.delete(signature);
        }
    };
    useUniversalReceiver({ enabled: canAddHabit || logJournal || (shape !== "habits" && shape !== "check"), text: canAddHabit ? setHabitDraft : textJournal || shape === "faces" || tickLog || collection ? setNote : setDraft, send: canAddHabit ? () => addHabit(true) : submit,
        unavailable: !known ? "This tracker is still loading." : undefined });
    const lastSpan = useMemo(() => [...(sum?.entries ?? [])].filter(e => e.from).sort((a, b) => b.at - a.at)[0], [sum]);
    const spanShown = span.from || span.to ? span
        : lastSpan?.from ? { from: hhmm(lastSpan.from), to: hhmm(lastSpan.at) }
            : opts.value === "minutes" && opts.goal?.target === 480 ? { from: "23:00", to: "07:00" } : span;
    const spanEnd = at ? new Date(at) : new Date(nowS * 1000);
    const spanWin = spanOf(spanShown.from, spanShown.to, spanEnd);
    const spanLen = spanWin ? Math.round((spanWin.at - spanWin.from) / 60) : null;
    const shownEntries = useMemo(() => (sum?.entries ?? []).filter((e) => matchesQuery(query, e.value, e.tag, e.description, e.payer, e.text, new Date(e.at * 1000).toLocaleString())), [sum, query]);
    const exportEntries = () => downloadText(`tracker-${readRange}.csv`, csvText(opts.value === "amount" ? [
        ["Date", "Description", "Category", "Amount", "Paid by", "Note", "Currency"],
        ...shownEntries.map(e => [localDay(e.at), e.description, e.tag, e.value, e.payer, e.text, moneyUnit(opts)])
    ] : [
        ["Date", "Value", "Unit", "Category", "Note", "Start", "Rating"],
        ...shownEntries.map((e) => [csvTime(e.at), e.value, opts.unit || spec.unit, e.tag, e.text, csvTime(e.from), e.rating ?? ""])
    ]), "text/csv;charset=utf-8");
    const Hero = HEROES[look];
    const shown = useMemo(() => sum && (!healthMain || summaryReadFor === readRange)
        ? (ahead ? drawnAhead(sum, ahead, todayKey) : sum) : null, [sum, ahead, todayKey, healthMain, summaryReadFor, readRange]);
    const hero = !shown ? <div className="tk-hero tk-hero-plain" aria-busy="true"/>
        : <Hero sum={shown} opts={displayOptions} look={look} tags={tags} today={look === "mood" && at && Number.isFinite(new Date(at).getTime()) ? localDay(new Date(at).getTime() / 1000) : todayKey} now={nowS} busy={false} step={step} latestToday={latestToday} tally={(opts.goal?.per === "total" ? shown.progress ?? shown.total : shown.today) + tallyShown} onLog={canEdit ? (v) => log(v) : undefined} onTap={canEdit ? (d) => tap(d) : undefined} onToggle={canEdit ? (t, d, on) => toggleHabit(t, d, on) : undefined} site={look === "focus" ? canEdit ? tag : site : shownSite} onSite={(t) => {
                setSite(t);
                if (canEdit)
                    setTag(t);
            }}/>;
    const heroIsInput = shape === "habits" || shape === "check";
    const reuseEntry = (entry: Entry) => {
        if (draft.trim() || note.trim() || at || span.from || span.to) {
            setErr("Finish your current entry before using another.");
            return;
        }
        entryDraft.change(d => ({ ...d, amount: entry.value === null ? "" : logInputNumber(entry.value), note: entry.text ?? "", tag: entry.tag,
            at: "", rating: entry.rating ?? 0, span: { from: "", to: "" } }));
        setNoteOpen(!!entry.text);
        go("main");
        requestAnimationFrame(() => entryInput.current?.focus({ preventScroll: true }));
    };
    const empty = shown && !shown.count && !shown.latest && !(shown.entries?.length);
    const go = (to: typeof page) => { setEditing(null); setPage(to); };
    const statsOn = modules.has("stats");
    const shownPage = page === "stats" && !statsOn ? "main" : page;
    const pageIcon = (id: "history" | "stats", name: string) => <button type="button" data-view-control className="tf-tool" aria-pressed={page === id} aria-label={name} title={page === id ? `Close ${name.toLowerCase()}` : name} onClick={() => go(page === id ? "main" : id)}><WIcon d={CHROME[id]}/></button>;
    const historyLayout = money && <div className="tk-history-layout"><Seg value={table ? "table" : "standard"} options={[{ id: "standard", name: "Range charts" }, { id: "table", name: "By month" }]} label="History layout" onChange={layout => setHistoryTable(layout === "table")}/></div>;
    const mobileItems: ToolMoreItem[] = [
        ...(["history", "stats"] as const).filter(id => id === "history" || statsOn || !known).map(id => ({
            label: id === "history" ? "History" : "Stats", icon: CHROME[id], checked: page === id, onSelect: () => go(page === id ? "main" : id),
        })),
        ...(shownPage === "history" && sum && money ? [{ label: "History layout", submenu: [
                    { label: "Range charts", checked: !table, onSelect: () => setHistoryTable(false) },
                    { label: "By month", checked: table, onSelect: () => setHistoryTable(true) }
                ] }] : []),
        ...(shownPage === "history" && sum && !table ? [{ label: "Range", submenu: RANGES.map(r => ({
                    label: r.days === 365 ? "Last year" : `Last ${r.days} days`, checked: range === r.id, onSelect: () => setRange(r.id),
                })) }] : [])
    ];
    return (<ToolFrame kind="tracker" toolId={toolId} mobileItems={mobileItems} aside={<>{pageIcon("history", "History")}{(statsOn || !known) && pageIcon("stats", "Stats")}</>} onBack={editing ? () => setEditing(null) : shownPage === "main" ? undefined : () => go("main")} onHome={shownPage === "main" ? undefined : () => go("main")} settings={<div className="tk-set" data-money={money || undefined}>
      {opts.value === "amount" && <Suspense fallback={null}><ExpenseSettings opts={opts} canEdit={canEdit} busy={busy} onOptions={configure}/></Suspense>}
      <TrackerSettings o={opts} text={text} setOptions={(p) => void configure(p)} setText={(k, v) => setText((t) => ({ ...t, [k]: v }))} commit={(k) => {
                const p = trackerTextPatch(k, text, opts);
                if (p)
                    void configure(p);
            }}/>
      <ToolSaveStatus status={options.status}/>
    </div>}>
    <div className="tk" ref={root} data-bar-root={trackerScrollUnder ? "" : undefined} data-log-journal={logJournal || undefined} data-shape={shape} data-look={look} data-page={shownPage} data-quick={quick.length > 0 || undefined} style={accent ? ({ ["--tk-accent" as string]: toolColor(accent), ["--tk-accent-ink" as string]: readableColor(accent, "var(--tk-accent-surface)") } as CSSProperties) : undefined}>
      
      {!mobileHeader && tabbedTracker && shownPage === "history" && sum && <div className="tk-history-head" data-bar-glass="">
        {historyLayout}
        {!table && <div className="tk-history-range"><Seg value={range} options={RANGES} onChange={setRange} label="Range"/></div>}
      </div>}
      
      <div className="tk-stage">
      
      <div className="tk-scroll" data-bar-scroll={trackerScrollUnder ? "full" : undefined} key={shownPage} ref={scroller} onClickCapture={(e) => {
            if (e.target instanceof Element && !e.target.closest("[role=menu], [popover]"))
                editOpener.current = e.target;
        }}>
        
        {shownPage === "main" && !shown ? <PanelLoader name="this tracker" delay/>
            : shownPage === "main" ? <div className="tk-main">
          {!textJournal && hero}
          {money && look === "spend" && !!shown?.count && shown.stats && <p className="tk-month-total">Net this month <b>{formatMoney(shown.stats.month, displayOptions)}</b></p>}
          {empty && !money && <p className="tk-empty">{!canEdit ? "No entries yet." : shape === "habits" ? "Tick a habit the moment you do it — tap a past day to fill it in."
                        : shape === "check" ? "Tap the button on the days you do it."
                            : shape === "faces" ? "Choose a face whenever you want to check in."
                                : shape === "tally" ? "Tap + each time it happens."
                                    : opts.goal ? `Log your first entry below — the goal is ${fmtValue(opts.goal.target, opts)}.`
                                        : textJournal ? "No entries yet. Write your first entry below."
                                            : "Nothing logged yet. Add your first entry below."}</p>}
          {journalOn && shown && <LogJournal ratingLabel={collection ? "Rating" : undefined} entries={shown.entries} opts={displayOptions} tags={tags} today={todayKey} onHistory={() => go("history")} onEdit={canEdit ? setEditing : undefined} onDrop={canEdit ? e => void drop(e) : undefined} onReuse={canEdit && opts.value !== "yesno" ? reuseEntry : undefined}/>}
        </div>
                : !sum ? <PanelLoader name="this tracker" delay/>
                    : shownPage === "history" ? <>
          {!mobileHeader && !tabbedTracker && historyLayout}
          {entriesReadFor !== readRange ? (historyFailed ? <div className="tk-empty"><p>History couldn’t load.</p><button type="button" className="tk-link" onClick={refresh}>Try again</button></div> : <PanelLoader name="entry history" delay/>) : table ? <Suspense fallback={<PanelLoader name="expense history" delay/>}><ExpenseHistory entries={sum.entries ?? []} opts={opts} today={todayKey} onEdit={canEdit ? setEditing : undefined} onDrop={canEdit ? drop : undefined} onReuse={canEdit ? (entry) => {
                                if (draft.trim() || description.trim() || payer.trim() || note.trim()) {
                                    setErr("Finish your current entry before using another.");
                                    return;
                                }
                                entryDraft.change(d => ({ ...d, amount: entry.value === null ? "" : String(entry.value), description: entry.description ?? "", payer: entry.payer ?? "", tag: entry.tag, note: entry.text ?? "", at: "", rating: entry.rating ?? 0, span: { from: "", to: "" } }));
                                go("main");
                                requestAnimationFrame(() => entryInput.current?.focus({ preventScroll: true }));
                            } : undefined}/></Suspense>
                            : money && sum.entries.some(e => (e.value ?? 0) < 0) ? <Suspense fallback={<PanelLoader name="money history" delay/>}><MoneySignedHistory sum={sum} opts={displayOptions} range={range} onRange={setRange} hideRange={tabbedTracker || mobileHeader} today={todayKey} entries={shownEntries} query={query} onQuery={setQuery} onExport={exportEntries} onEdit={canEdit ? setEditing : undefined} onDrop={canEdit ? e => void drop(e) : undefined}/></Suspense>
                                : <HistoryPage sum={sum} opts={displayOptions} look={look} range={range} onRange={setRange} hideRange={tabbedTracker || mobileHeader} today={todayKey} tags={tags} entries={shownEntries} query={query} onQuery={setQuery} onExport={exportEntries} site={shownSite} onSite={(t) => {
                                        setSite(t);
                                        if (canEdit)
                                            setTag(t);
                                    }} entryContent={journalOn ? <LogJournal ratingLabel={collection ? "Rating" : undefined} entries={shownEntries} opts={displayOptions} tags={tags} today={todayKey} onHistory={() => go("history")} history={{ query, onQuery: setQuery, onExport: exportEntries }} onEdit={canEdit ? setEditing : undefined} onDrop={canEdit ? e => void drop(e) : undefined} onReuse={canEdit && opts.value !== "yesno" ? reuseEntry : undefined}/> : undefined} onEdit={canEdit ? setEditing : undefined} onDrop={canEdit ? (e) => void drop(e) : undefined}/>}
        </>
                        : entriesReadFor !== readRange ? (historyFailed ? <div className="tk-empty"><p>Stats couldn’t load.</p><button type="button" className="tk-link" onClick={refresh}>Try again</button></div> : <PanelLoader name="entry stats" delay/>)
                            : <StatsPage sum={sum} opts={displayOptions} look={look} days={days} today={todayKey} tags={tags} entries={sum.entries ?? []}/>}
      </div>
      {undoNode && (shownPage !== "main" || !known || !canEdit || editing || heroIsInput && !tickLog) && <div className="tk-toast">{undoNode}</div>}
      </div>

      {editing && canEdit && <EntryEditor key={editing.id} draftKey={`${draftKey}_edit_${editing.id}`} entry={editing} tags={tags} o={opts} now={localInput(nowS)} onCancel={() => setEditing(current => current?.id === editing.id ? null : current)} onSave={async (data) => {
                const r = await write({ do: "update", data: { match: editing.id, ...data, tz: tz() } }, "Couldn’t save that entry. Check the value and try again.");
                const before = r?.data.before as Entry | undefined;
                if (before) {
                    const prior = Object.fromEntries(Object.keys(data).map(key => [key, before[key as keyof Entry] ?? null]));
                    armUndo({ text: "Entry updated", run: async () => !!await write({ do: "update", data: { match: before.id, ...prior, tz: tz() } }, "Couldn’t undo that edit. Try again.") });
                }
                return !!r;
            }}/>}

      {known && canAddHabit && shownPage === "main" && <KeyboardAwareComposer onComposingChange={setComposing} className={`tk-add tk-habitadd${composing ? " open" : ""}`} data-bar-glass={trackerScrollUnder ? "" : undefined} data-alert-above="" onSubmit={(e) => { e.preventDefault(); addHabit(); }}>
        <div className="tk-row">
          <WIcon d={CHROME.plus}/>
          <label className="tk-input-reach"><input ref={habitInput} className="tk-input" value={habitDraft} maxLength={24} enterKeyHint="done" aria-label="New habit" disabled={tags.length >= 12} placeholder={tags.length >= 12 ? "A tracker holds up to 12 habits" : "Add a habit…"} onChange={(e) => setHabitDraft(e.target.value)}/></label>
          {(composing || !!habitDraft.trim()) && <button type="submit" {...keepKeyboard} className="tk-go" disabled={!habitDraft.trim()}>Add</button>}
        </div>
      </KeyboardAwareComposer>}
      {known && canEdit && (!heroIsInput || tickLog) && shownPage === "main" && !editing && <KeyboardAwareComposer onComposingChange={setComposing} className="tk-add" data-bar-glass={trackerScrollUnder ? "" : undefined} data-alert-above="" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        
        {logJournal && at && <p className="tk-log-date">Logging for {new Date(modules.has("duration") && !draft.trim() && spanWin ? spanWin.at * 1000 : at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>}
        {(categories || (money && !!tag)) && <ToolComposerOptions open={composing}><div className="tk-chips" role="radiogroup" aria-label="Category">
          {[...new Set([...tags, ...(money && tag ? [tag] : [])])].map((t) => {
                    const { icon, label: name } = splitEmoji(t);
                    const selected = (sited ? shownSite : tag) === t;
                    return <button key={t} type="button" role="radio" aria-checked={selected} className={`tk-chip-btn${selected ? " on" : ""}`} style={{ ["--tk-hue" as string]: entryHue(t, tags, opts) }} onClick={() => {
                            setTag(sited ? t : tag === t ? null : t);
                            if (sited)
                                setSite(t);
                        }}>{icon ? <span aria-hidden="true">{icon}</span> : <i aria-hidden="true"/>}{name}</button>;
                })}
        </div></ToolComposerOptions>}
        {shape !== "faces" && (quick.length > 0 || collection) && <div className="tk-chips tk-quick">
          {(collection && !quick.length ? [1] : quick).map((q) => <button key={q} type="button" {...keepKeyboard} className="tk-qbtn" onClick={() => void log(q)}>{spec.sums ? "+" : ""}{money ? formatMoney(q, opts) : fmtValue(q, opts)}</button>)}
          <button type="button" {...keepKeyboard} className="tk-undo" disabled={!latestToday} onClick={() => {
                    if (latestToday)
                        void drop(latestToday);
                }} title={latestToday ? `Remove the last entry${latestToday.value === null ? "" : `, ${fmtValue(latestToday.value, opts)}`} at ${new Date(latestToday.at * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "No entry to undo"}>
            <WIcon d={CHROME.undo}/><span>Undo last</span></button>
        </div>}
        {shape !== "faces" && modules.has("duration") && <ToolComposerOptions open={composing}><div className="tk-span">
          <span className="tk-spanfield">From <TimePicker value={spanShown.from} onChange={(v) => setSpan({ ...spanShown, from: v })} label="Start time" presets={BEDTIMES} className="tk-timepick" refocus={entryInput}/></span>
          <span className="tk-spanfield">To <TimePicker value={spanShown.to} onChange={(v) => setSpan({ ...spanShown, to: v })} label="End time" presets={WAKE_TIMES} className="tk-timepick" refocus={entryInput}/></span>
          <b>{spanLen !== null ? `= ${fmtMinutes(spanLen)}` : ""}</b>
        </div></ToolComposerOptions>}
        <div className="tk-row">
          {money && <span className="tk-money-unit" title={moneyUnit(opts)}>{moneyUnit(opts)}</span>}
          <label className="tk-input-reach">
          {textJournal && <input ref={entryInput} className="tk-input" value={note} maxLength={300} aria-label="Journal entry" placeholder="What would you like to record?" onChange={e => setNote(e.target.value)}/>}
          {!textJournal && shape !== "faces" && !tickLog && !collection && <input ref={entryInput} className="tk-input" value={draft} inputMode="decimal" aria-label={money ? `Amount in ${moneyUnit(opts)}` : `Value${opts.unit || spec.unit ? ` in ${opts.unit || spec.unit}` : ""}`} maxLength={40} placeholder={money ? (look === "savings" ? "Deposit or −withdrawal…" : "Expense or −refund…") : modules.has("duration") ? (composing ? "or minutes…" : "Add minutes…") : `Add ${opts.unit || spec.unit || "a number"}…`} onFocus={() => armUndo(null)} onChange={(e) => setDraft(e.target.value)}/>}
          {collection && <input ref={entryInput} className="tk-input" value={note} maxLength={300} aria-label="Completed item title or note" placeholder="Title or note (optional)…" onChange={e => setNote(e.target.value)}/>}
          {(shape === "faces" || tickLog) && <input ref={entryInput} className="tk-input" value={note} maxLength={300} aria-label="Note" placeholder={tickLog ? "Add a note (optional)" : "Note, then choose a mood"} onChange={(e) => setNote(e.target.value)}/>}
          </label>
          {!textJournal && logJournal && shape !== "faces" && !tickLog && !collection && <span className="tk-input-unit">{opts.unit || spec.unit}</span>}
          {!logJournal && composing && modules.has("rating") && shape !== "faces" && <span className="tk-rate" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n === 1 ? "" : "s"}`} className={n <= rating ? "on" : ""} onClick={() => setRating(rating === n ? 0 : n)}><WIcon d={CHROME.star}/></button>)}
          </span>}
          {!logJournal && composing && (modules.has("notes") || money) && shape !== "faces" && <button type="button" className={`tk-icon${noteOpen ? " on" : ""}`} title="Add a note to this entry" aria-label="Add a note" aria-pressed={noteOpen} onClick={() => setNoteOpen((v) => !v)}><WIcon d={CHROME.pencil}/></button>}
          {!logJournal && composing && shape !== "faces" && <button type="button" className={`tk-icon${whenOpen || at ? " on" : ""}`} title="Log for another time" aria-label="Log for another time" aria-pressed={whenOpen} onClick={() => setWhenOpen((v) => !v)}><WIcon d={CHROME.clock}/></button>}
          {shape !== "faces" && <button type="submit" {...keepKeyboard} className="tk-go" disabled={quickAmount ? quickNumber === null || quickNumber <= 0 : !tickLog && !collection && !draft.trim() && spanLen === null && !note.trim()}>Add</button>}
          {undoNode && !composing && <div className="tk-toast tk-toast-field" onPointerDown={e => {
                    if (e.target instanceof Element && !e.target.closest("button"))
                        entryInput.current?.focus({ preventScroll: true });
                }}>{undoNode}</div>}
        </div>
        {collection && <ToolComposerOptions open={composing}><div className="tk-log-options"><label>Number completed <input className="tk-input" inputMode="decimal" value={draft} placeholder="1" maxLength={40} aria-label="Number completed" onChange={e => setDraft(e.target.value)}/></label></div></ToolComposerOptions>}
        {logJournal && <ToolComposerOptions open={composing}><div className="tk-log-options">
          {textJournal && <label>Number (optional)<input className="tk-input" inputMode="decimal" value={draft} placeholder="Optional" maxLength={40} aria-label="Optional entry number" onChange={e => setDraft(e.target.value)}/></label>}
          {modules.has("rating") && shape !== "faces" && <span className="tk-rate" role="radiogroup" aria-label={collection ? "Rating" : "Quality"}>
            {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" {...keepKeyboard} role="radio" aria-checked={rating === n} aria-label={`${collection ? "Rating" : "Quality"} ${n} of 5`} className={n <= rating ? "on" : ""} onClick={() => setRating(rating === n ? 0 : n)}><WIcon d={CHROME.star}/></button>)}
          </span>}
          {!textJournal && shape !== "faces" && !tickLog && !collection && <button type="button" {...keepKeyboard} className={`tk-link${noteOpen ? " on" : ""}`} aria-pressed={noteOpen} onClick={() => setNoteOpen(v => !v)}>Note</button>}
          <button type="button" {...keepKeyboard} className={`tk-link${whenOpen ? " on" : ""}`} aria-pressed={whenOpen} onClick={() => setWhenOpen(v => !v)}>Date & time</button>
          {modules.has("duration") && draft.trim() && <span className="tk-sub">Using typed minutes</span>}
        </div></ToolComposerOptions>}
        {money && <ToolComposerOptions open={composing}><div className="tk-money-fields">
          <label>Description<input className="tk-input" aria-label="Entry description" placeholder={look === "savings" ? "e.g. Monthly deposit" : "e.g. Groceries"} maxLength={120} value={description} onChange={e => entryDraft.change(d => ({ ...d, description: e.target.value }))}/></label>
          <label>Paid by<input className="tk-input" aria-label="Entry paid by" placeholder="Optional" maxLength={40} list={peopleId} value={payer} onChange={e => entryDraft.change(d => ({ ...d, payer: e.target.value }))}/></label>
          <datalist id={peopleId}>{(opts.payers ?? []).map(person => <option key={person} value={person}/>)}</datalist>
        </div></ToolComposerOptions>}
        {!textJournal && noteOpen && shape !== "faces" && !tickLog && !collection && <ToolComposerOptions open={composing}><input className="tk-input tk-note" value={note} maxLength={300} placeholder="A note for this entry…" aria-label="Note" onChange={(e) => setNote(e.target.value)}/></ToolComposerOptions>}
        {whenOpen && <ToolComposerOptions open={composing}><div className="tk-when"><span>When</span><WhenField refocus={entryInput} value={at} onChange={setAt} label="Entry date" base={localInput(nowS)} now={localInput(nowS)}/>{at && <button type="button" {...keepKeyboard} className="tk-link" onClick={() => setAt("")}>Now</button>}</div></ToolComposerOptions>}
      </KeyboardAwareComposer>}
    </div>
    </ToolFrame>);
}
function WhenField({ value, onChange, label, base, now, optional = false, refocus }: {
    value: string;
    onChange: (value: string) => void;
    label: string;
    base: string;
    now: string;
    optional?: boolean;
    refocus?: RefObject<HTMLInputElement | null>;
}) {
    const shown = value || (optional ? "" : base);
    const day = shown.slice(0, 10), time = shown.slice(11, 16);
    const set = (d: string, t: string) => onChange(`${d || base.slice(0, 10)}T${t || base.slice(11, 16)}`);
    return <span className="tk-whenfield">
    <DatePicker past value={day} onChange={(d) => (d ? set(d, time) : onChange(""))} label={label} placeholder="None" clearable={optional} className="tk-daypick" refocus={refocus}/>
    <TimePicker past value={time} onChange={(t) => set(day, t)} label={`${label}, time`} placeholder="Time" className="tk-timepick" refocus={refocus} latest={day === now.slice(0, 10) ? now.slice(11, 16) : undefined}/>
  </span>;
}
const BEDTIMES = ["21:00", "22:00", "23:00", "00:00"] as const;
const WAKE_TIMES = ["06:00", "07:00", "08:00", "09:00"] as const;
function EntryEditor({ entry, tags, o, now, draftKey, onCancel, onSave }: {
    entry: Entry;
    tags: string[];
    o: ToolOptions;
    now: string;
    draftKey: string;
    onCancel: () => void;
    onSave: (data: Record<string, unknown>) => Promise<boolean>;
}) {
    const draft = useLocalDraft<EntryDraft>(draftKey, { amount: entry.value === null ? "" : o.value === "amount" ? String(entry.value) : logInputNumber(entry.value),
        note: entry.text ?? "", tag: entry.tag, at: localInput(entry.at), span: { from: entry.from ? localInput(entry.from) : "", to: "" },
        rating: entry.rating ?? 0, description: entry.description ?? "", payer: entry.payer ?? "" }, parseEntryDraft);
    const { amount: value, note, at, rating, description, payer } = draft.value;
    const tag = draft.value.tag ?? "", from = draft.value.span.from;
    const setValue = (amount: string) => draft.change(d => ({ ...d, amount }));
    const setNote = (note: string) => draft.change(d => ({ ...d, note }));
    const setTag = (tag: string) => draft.change(d => ({ ...d, tag }));
    const setAt = (at: string) => draft.change(d => ({ ...d, at }));
    const setFrom = (from: string) => draft.change(d => ({ ...d, span: { ...d.span, from } }));
    const setRating = (rating: number) => draft.change(d => ({ ...d, rating }));
    const setDescription = (description: string) => draft.change(d => ({ ...d, description }));
    const setPayer = (payer: string) => draft.change(d => ({ ...d, payer }));
    const baseline = useRef(entry);
    const peopleId = useId();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const signature = JSON.stringify([value, note, tag, at, from, rating, description, payer]);
    const latest = useRef(signature);
    latest.current = signature;
    const modules = new Set(o.modules ?? []);
    const faces = trackerShape(o) === "faces";
    const timed = o.value === "minutes" && !!from;
    const endForMath = at === localInput(baseline.current.at) ? baseline.current.at : new Date(at).getTime() / 1000;
    const startForMath = baseline.current.from && from === localInput(baseline.current.from) ? baseline.current.from : new Date(from).getTime() / 1000;
    const spanMinutes = timed ? Math.round((endForMath - startForMath) / 60) : null;
    const save = async () => {
        if (busy)
            return;
        const saved = baseline.current;
        const timeChanged = from !== (saved.from ? localInput(saved.from) : "") || at !== localInput(saved.at);
        if (o.value === "yesno" && (at !== localInput(saved.at) || tag !== (saved.tag ?? ""))) {
            setError("To change a marked day or category, delete this entry and add it again.");
            return;
        }
        const derived = timed && timeChanged ? spanMinutes : null;
        const n = derived ?? (saved.value !== null && value === logInputNumber(saved.value) ? saved.value : o.value === "amount" ? parseMoney(value) : parseLogNumber(value)), when = at === localInput(saved.at) ? saved.at : new Date(at).getTime() / 1000;
        if (!Number.isFinite(when) || (at !== localInput(saved.at) && (when < 946684800 || when > new Date(now).getTime() / 1000))) {
            setError("Choose a date from 2000 through now.");
            return;
        }
        if ((value.trim() || derived !== null) && n !== saved.value) {
            const invalid = logValueError(n, o);
            if (invalid) {
                setError(invalid);
                return;
            }
        }
        if (!value.trim() && derived === null && saved.value !== null) {
            setError("Enter a value. To delete this entry, use its delete button.");
            return;
        }
        if (!value.trim() && derived === null && saved.value === null && !note.trim()) {
            setError("Keep a note or enter a value.");
            return;
        }
        const patch: Record<string, unknown> = {};
        if ((value.trim() || derived !== null) && n !== saved.value)
            patch.value = n;
        if (note !== (saved.text ?? ""))
            patch.text = note;
        if (tag !== (saved.tag ?? ""))
            patch.tag = tag || null;
        if (description !== (saved.description ?? ""))
            patch.description = description || null;
        if (payer !== (saved.payer ?? ""))
            patch.payer = payer || null;
        if (at !== localInput(saved.at))
            patch.at = Math.floor(when);
        const f = from === (saved.from ? localInput(saved.from) : "") ? saved.from ?? null : from ? Math.floor(new Date(from).getTime() / 1000) : null;
        if (f !== null && (!Number.isFinite(f) || f < 946684800 || f >= when || when - f > 259200)) {
            setError("Choose a start before the end, within three days.");
            return;
        }
        if (f !== (saved.from ?? null) || (f !== null && at !== localInput(saved.at)))
            patch.from = f;
        if ((rating || null) !== (saved.rating ?? null))
            patch.rating = rating || null;
        if (!Object.keys(patch).length) {
            draft.clear();
            onCancel();
            return;
        }
        const submitted = signature;
        const submittedDraft = draft.value;
        setError("");
        setBusy(true);
        try {
            if (await onSave(patch)) {
                draft.clear(submittedDraft);
                baseline.current = { ...saved, ...patch } as Entry;
                if (latest.current === submitted)
                    onCancel();
                else
                    setError("Saved. Your newer edits are kept here.");
            }
            else
                setError("Couldn’t save this entry. Your edits are kept here.");
        }
        finally {
            setBusy(false);
        }
    };
    return <EditorSheet dock="bottom" className="tk-editor" data-bar-glass="" aria-label="Edit entry" onSubmit={(e) => { e.preventDefault(); void save(); }}>
    
    
    {faces && <div className="tk-editfield"><span>Mood</span><div className="tk-editfaces" role="radiogroup" aria-label="Edit entry mood">
      {FACES.map(f => <button key={f.n} type="button" {...keepKeyboard} role="radio" aria-checked={value === String(f.n)} aria-label={`${f.name} (${f.n} of 5)`} className={`tk-editface${value === String(f.n) ? " on" : ""}`} onClick={() => setValue(String(f.n))}><MoodFace n={f.n}/><small>{f.name}</small></button>)}
    </div></div>}
    {o.value !== "yesno" && !faces && <label>{o.value === "amount" ? "Amount" : `Value${o.unit || logValueOf(o.value).unit ? ` (${o.unit || logValueOf(o.value).unit})` : ""}`}<input aria-label="Edit entry value" inputMode="decimal" readOnly={timed || (o.value as string) === "yesno"} value={timed && spanMinutes !== null && Number.isFinite(spanMinutes) ? String(spanMinutes) : value} onChange={(e) => setValue(e.target.value)}/>
      {timed && <small>Calculated from start and end. Clear Started to enter minutes.</small>}</label>}
    {(o.value === "amount" || entry.description || entry.payer) && <>
      <label>Description<input aria-label="Edit expense description" value={description} maxLength={120} onChange={e => setDescription(e.target.value)}/></label>
      <label>Paid by<input aria-label="Edit expense paid by" value={payer} maxLength={40} list={peopleId} onChange={e => setPayer(e.target.value)}/></label>
      <datalist id={peopleId}>{(o.payers ?? []).map(p => <option key={p} value={p}/>)}</datalist>
    </>}
    
    {(modules.has("duration") || entry.from) && <div className="tk-editfield"><span>Started</span><WhenField value={from} onChange={setFrom} label="Entry start" base={at} now={now} optional/></div>}
    {o.value === "yesno" ? <p className="tk-sub">{entry.tag ? `${entry.tag} · ` : ""}{new Date(entry.at * 1000).toLocaleString([], { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}<br />To change the day or category, delete and add again.</p>
            : <div className="tk-editfield"><span>{entry.from || modules.has("duration") ? "Ended" : "When"}</span><WhenField value={at} onChange={setAt} label="Entry date" base={at} now={now}/></div>}
    
    {o.value !== "yesno" && (!!tags.length || entry.tag) && <div className="tk-editfield"><span>Category</span><div className="tk-chips tk-editchips" role="radiogroup" aria-label="Edit entry category">
      {[...new Set([...tags, ...(entry.tag ? [entry.tag] : [])])].map((t) => {
                const { icon, label: name } = splitEmoji(t);
                return <button key={t} type="button" role="radio" aria-checked={tag === t} className={`tk-chip-btn${tag === t ? " on" : ""}`} style={{ ["--tk-hue" as string]: entryHue(t, tags, o) }} onClick={() => setTag(tag === t ? "" : t)}>
        {icon ? <span aria-hidden="true">{icon}</span> : <i aria-hidden="true"/>}{name}</button>;
            })}
    </div></div>}
    {(modules.has("rating") || entry.rating) && <div className="tk-editfield"><span>Rating</span><span className="tk-rate" role="radiogroup" aria-label="Edit entry rating">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n === 1 ? "" : "s"}`} className={n <= rating ? "on" : ""} onClick={() => setRating(rating === n ? 0 : n)}><WIcon d={CHROME.star}/></button>)}</span></div>}
    <label>Note{o.value === "amount" ? <input aria-label="Edit entry note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)}/> : <textarea aria-label="Edit entry note" value={note} maxLength={Math.max(300, entry.text?.length ?? 0)} onChange={e => setNote(e.target.value)} rows={3}/>}</label>
    {error && <p role="status">{error}</p>}
    <ButtonRow align="end" className="tk-editor-actions"><button type="button" {...keepKeyboard} disabled={busy} onClick={() => { draft.clear(); onCancel(); }}>Cancel</button><button {...keepKeyboard} disabled={busy}><BusyLabel busy={busy} label="Save" busyLabel="Saving…"/></button></ButtonRow>
  </EditorSheet>;
}
